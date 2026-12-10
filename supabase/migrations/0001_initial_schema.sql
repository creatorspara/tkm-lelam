-- ============================================================================
-- TKM LELAM — 0001 Initial Relational Schema & Row Level Security
-- Multi-tournament football auction & tournament management database
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ----------------------------------------------------------------------------
-- ENUMS
-- ----------------------------------------------------------------------------
DO $$ BEGIN
  CREATE TYPE public.platform_role AS ENUM ('super_admin', 'user');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.tournament_registration_status AS ENUM ('draft', 'open', 'closed');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.tournament_publication_status AS ENUM ('draft', 'published', 'archived');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.tournament_lifecycle_status AS ENUM ('active', 'suspended', 'completed');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.team_status AS ENUM ('unclaimed', 'active', 'suspended');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.team_member_role AS ENUM ('owner', 'manager');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.player_position AS ENUM ('GK', 'DEF', 'MID', 'FWD');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.bg_removal_status AS ENUM ('pending', 'processing', 'completed', 'fallback', 'failed');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.player_auction_status AS ENUM ('registered', 'in_pool', 'live', 'sold', 'unsold');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.card_theme AS ENUM ('classic_purple', 'premium_black', 'tournament_edition');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.auction_status AS ENUM ('not_started', 'live', 'paused', 'completed');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.auction_lot_status AS ENUM ('queued', 'live', 'sold', 'unsold', 'skipped');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.bid_source AS ENUM ('owner', 'admin_proxy');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- ----------------------------------------------------------------------------
-- UPDATED_AT TRIGGER HELPER
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

-- ----------------------------------------------------------------------------
-- 1. PROFILES
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email text NOT NULL UNIQUE,
  full_name text,
  avatar_url text,
  platform_role public.platform_role NOT NULL DEFAULT 'user',
  mfa_enabled boolean NOT NULL DEFAULT false,
  is_suspended boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TRIGGER trg_profiles_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Auto-create profile on Supabase Auth user creation
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, email, full_name)
  VALUES (
    NEW.id,
    COALESCE(NEW.email, ''),
    COALESCE(NEW.raw_user_meta_data->>'full_name', split_part(COALESCE(NEW.email, ''), '@', 1))
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- ----------------------------------------------------------------------------
-- 2. TOURNAMENTS
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.tournaments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE,
  name text NOT NULL,
  season text NOT NULL DEFAULT '2026',
  description text,
  logo_url text,
  venue text DEFAULT 'TKMCE Ground, Kollam',
  auction_date timestamptz,
  default_purse bigint NOT NULL DEFAULT 100000 CHECK (default_purse >= 0),
  max_squad_size integer NOT NULL DEFAULT 15 CHECK (max_squad_size BETWEEN 1 AND 30),
  min_squad_size integer NOT NULL DEFAULT 11 CHECK (min_squad_size BETWEEN 1 AND 30),
  base_price_default bigint NOT NULL DEFAULT 5000 CHECK (base_price_default >= 0),
  bid_increment_rules jsonb NOT NULL DEFAULT '[{"upTo": 20000, "increment": 1000}, {"upTo": 50000, "increment": 2500}, {"upTo": null, "increment": 5000}]'::jsonb,
  countdown_seconds integer NOT NULL DEFAULT 30 CHECK (countdown_seconds BETWEEN 10 AND 300),
  extend_on_late_bid_seconds integer NOT NULL DEFAULT 10 CHECK (extend_on_late_bid_seconds BETWEEN 0 AND 60),
  registration_status public.tournament_registration_status NOT NULL DEFAULT 'draft',
  publication_status public.tournament_publication_status NOT NULL DEFAULT 'draft',
  status public.tournament_lifecycle_status NOT NULL DEFAULT 'active',
  created_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT chk_squad_bounds CHECK (min_squad_size <= max_squad_size)
);

CREATE INDEX IF NOT EXISTS idx_tournaments_pub_status ON public.tournaments(publication_status, status);
CREATE TRIGGER trg_tournaments_updated_at
  BEFORE UPDATE ON public.tournaments
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 3. TOURNAMENT ADMINS
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.tournament_admins (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tournament_id uuid NOT NULL REFERENCES public.tournaments(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  assigned_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tournament_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_tournament_admins_user ON public.tournament_admins(user_id) WHERE is_active = true;

-- ----------------------------------------------------------------------------
-- 4. TEAMS
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.teams (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tournament_id uuid NOT NULL REFERENCES public.tournaments(id) ON DELETE CASCADE,
  name text NOT NULL,
  short_code text NOT NULL,
  logo_url text,
  primary_color text NOT NULL DEFAULT '#6C4DFF',
  initial_purse bigint NOT NULL CHECK (initial_purse >= 0),
  remaining_purse bigint NOT NULL CHECK (remaining_purse >= 0),
  max_squad_size integer NOT NULL DEFAULT 15 CHECK (max_squad_size BETWEEN 1 AND 30),
  owner_user_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  status public.team_status NOT NULL DEFAULT 'unclaimed',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tournament_id, name),
  UNIQUE (tournament_id, short_code),
  CONSTRAINT chk_remaining_purse_lte_initial CHECK (remaining_purse <= initial_purse)
);

-- Enforce: One team owner can own at most ONE active team per tournament
CREATE UNIQUE INDEX IF NOT EXISTS uq_teams_owner_per_tournament
  ON public.teams(tournament_id, owner_user_id)
  WHERE owner_user_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_teams_tournament ON public.teams(tournament_id);
CREATE TRIGGER trg_teams_updated_at
  BEFORE UPDATE ON public.teams
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 5. TEAM MEMBERS
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.team_members (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tournament_id uuid NOT NULL REFERENCES public.tournaments(id) ON DELETE CASCADE,
  team_id uuid NOT NULL REFERENCES public.teams(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  role public.team_member_role NOT NULL DEFAULT 'owner',
  is_active boolean NOT NULL DEFAULT true,
  joined_at timestamptz NOT NULL DEFAULT now(),
  revoked_at timestamptz,
  UNIQUE (team_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_team_members_user ON public.team_members(user_id) WHERE is_active = true;

-- ----------------------------------------------------------------------------
-- 6. TEAM JOIN CODES (Hashed single-use cryptographic codes)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.team_join_codes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tournament_id uuid NOT NULL REFERENCES public.tournaments(id) ON DELETE CASCADE,
  team_id uuid NOT NULL REFERENCES public.teams(id) ON DELETE CASCADE,
  code_hash text NOT NULL UNIQUE,
  code_prefix text NOT NULL,
  expires_at timestamptz NOT NULL,
  max_uses integer NOT NULL DEFAULT 1 CHECK (max_uses = 1),
  used_count integer NOT NULL DEFAULT 0 CHECK (used_count BETWEEN 0 AND 1),
  consumed_at timestamptz,
  consumed_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  revoked_at timestamptz,
  created_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_join_codes_team ON public.team_join_codes(team_id);

-- ----------------------------------------------------------------------------
-- 7. PLAYERS
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.players (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tournament_id uuid NOT NULL REFERENCES public.tournaments(id) ON DELETE CASCADE,
  full_name text NOT NULL,
  department text NOT NULL,
  academic_year text NOT NULL,
  jersey_number integer NOT NULL CHECK (jersey_number BETWEEN 0 AND 99),
  position public.player_position NOT NULL,
  base_price bigint NOT NULL DEFAULT 5000 CHECK (base_price >= 0),
  photo_original_url text,
  photo_cutout_url text,
  bg_removal_status public.bg_removal_status NOT NULL DEFAULT 'pending',
  stats jsonb DEFAULT '{}'::jsonb,
  auction_status public.player_auction_status NOT NULL DEFAULT 'registered',
  sold_to_team_id uuid REFERENCES public.teams(id) ON DELETE SET NULL,
  sold_price bigint CHECK (sold_price >= 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_players_tournament_status ON public.players(tournament_id, auction_status);
CREATE TRIGGER trg_players_updated_at
  BEFORE UPDATE ON public.players
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 8. PLAYER CARDS
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.player_cards (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tournament_id uuid NOT NULL REFERENCES public.tournaments(id) ON DELETE CASCADE,
  player_id uuid NOT NULL REFERENCES public.players(id) ON DELETE CASCADE,
  theme public.card_theme NOT NULL DEFAULT 'classic_purple',
  card_image_url text,
  card_metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  version integer NOT NULL DEFAULT 1,
  generated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (player_id, theme)
);

CREATE INDEX IF NOT EXISTS idx_player_cards_tournament ON public.player_cards(tournament_id);

-- ----------------------------------------------------------------------------
-- 9. AUCTIONS
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.auctions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tournament_id uuid NOT NULL UNIQUE REFERENCES public.tournaments(id) ON DELETE CASCADE,
  status public.auction_status NOT NULL DEFAULT 'not_started',
  current_auction_player_id uuid,
  current_highest_bid bigint NOT NULL DEFAULT 0 CHECK (current_highest_bid >= 0),
  current_highest_team_id uuid REFERENCES public.teams(id) ON DELETE SET NULL,
  countdown_ends_at timestamptz,
  paused_remaining_seconds integer,
  bid_increment_default bigint NOT NULL DEFAULT 1000 CHECK (bid_increment_default > 0),
  timer_seconds integer NOT NULL DEFAULT 30 CHECK (timer_seconds BETWEEN 10 AND 300),
  extension_seconds integer NOT NULL DEFAULT 10 CHECK (extension_seconds BETWEEN 0 AND 60),
  started_at timestamptz,
  ended_at timestamptz,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TRIGGER trg_auctions_updated_at
  BEFORE UPDATE ON public.auctions
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 10. AUCTION PLAYERS (Ordered Lots)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.auction_players (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  auction_id uuid NOT NULL REFERENCES public.auctions(id) ON DELETE CASCADE,
  tournament_id uuid NOT NULL REFERENCES public.tournaments(id) ON DELETE CASCADE,
  player_id uuid NOT NULL REFERENCES public.players(id) ON DELETE CASCADE,
  lot_order integer NOT NULL CHECK (lot_order >= 1),
  status public.auction_lot_status NOT NULL DEFAULT 'queued',
  starting_price bigint NOT NULL DEFAULT 5000 CHECK (starting_price >= 0),
  final_price bigint CHECK (final_price >= 0),
  winning_team_id uuid REFERENCES public.teams(id) ON DELETE SET NULL,
  presented_at timestamptz,
  resolved_at timestamptz,
  UNIQUE (auction_id, player_id)
);

CREATE INDEX IF NOT EXISTS idx_auction_players_order ON public.auction_players(auction_id, lot_order);

-- Add FK from auctions.current_auction_player_id now that auction_players exists
ALTER TABLE public.auctions
  DROP CONSTRAINT IF EXISTS fk_auctions_current_lot;
ALTER TABLE public.auctions
  ADD CONSTRAINT fk_auctions_current_lot
  FOREIGN KEY (current_auction_player_id)
  REFERENCES public.auction_players(id)
  ON DELETE SET NULL;

-- ----------------------------------------------------------------------------
-- 11. BIDS (Immutable ledger)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.bids (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  auction_id uuid NOT NULL REFERENCES public.auctions(id) ON DELETE CASCADE,
  tournament_id uuid NOT NULL REFERENCES public.tournaments(id) ON DELETE CASCADE,
  auction_player_id uuid NOT NULL REFERENCES public.auction_players(id) ON DELETE CASCADE,
  player_id uuid NOT NULL REFERENCES public.players(id) ON DELETE CASCADE,
  team_id uuid NOT NULL REFERENCES public.teams(id) ON DELETE CASCADE,
  bidder_user_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  amount bigint NOT NULL CHECK (amount > 0),
  bid_source public.bid_source NOT NULL DEFAULT 'owner',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_bids_lot_created ON public.bids(auction_player_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_bids_tournament ON public.bids(tournament_id, created_at DESC);

-- ----------------------------------------------------------------------------
-- 12. PURCHASES
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.purchases (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  auction_id uuid NOT NULL REFERENCES public.auctions(id) ON DELETE CASCADE,
  tournament_id uuid NOT NULL REFERENCES public.tournaments(id) ON DELETE CASCADE,
  auction_player_id uuid NOT NULL REFERENCES public.auction_players(id) ON DELETE CASCADE,
  player_id uuid NOT NULL REFERENCES public.players(id) ON DELETE CASCADE,
  team_id uuid NOT NULL REFERENCES public.teams(id) ON DELETE CASCADE,
  purchase_price bigint NOT NULL CHECK (purchase_price >= 0),
  purchased_at timestamptz NOT NULL DEFAULT now(),
  undone_at timestamptz,
  undone_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL
);

-- Prevent duplicate active purchase for the same player in a tournament
CREATE UNIQUE INDEX IF NOT EXISTS uq_active_purchase_per_player
  ON public.purchases(tournament_id, player_id)
  WHERE undone_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_purchases_team ON public.purchases(team_id) WHERE undone_at IS NULL;

-- ----------------------------------------------------------------------------
-- 13. AUDIT LOGS
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.audit_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tournament_id uuid REFERENCES public.tournaments(id) ON DELETE SET NULL,
  actor_user_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  actor_role text NOT NULL DEFAULT 'system',
  action text NOT NULL,
  entity_type text NOT NULL,
  entity_id text,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  ip_address text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_audit_logs_created ON public.audit_logs(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_audit_logs_tournament ON public.audit_logs(tournament_id, created_at DESC);

-- ----------------------------------------------------------------------------
-- PLATFORM SETTINGS (Super Admin configuration)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.platform_settings (
  key text PRIMARY KEY,
  value jsonb NOT NULL DEFAULT '{}'::jsonb,
  updated_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- ----------------------------------------------------------------------------
-- AUTHORIZATION HELPER FUNCTIONS
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.is_super_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid()
      AND platform_role = 'super_admin'
      AND is_suspended = false
  );
$$;

CREATE OR REPLACE FUNCTION public.is_tournament_admin(p_tournament_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT public.is_super_admin() OR EXISTS (
    SELECT 1 FROM public.tournament_admins ta
    JOIN public.profiles p ON p.id = ta.user_id
    WHERE ta.tournament_id = p_tournament_id
      AND ta.user_id = auth.uid()
      AND ta.is_active = true
      AND p.is_suspended = false
  );
$$;

CREATE OR REPLACE FUNCTION public.is_team_owner(p_team_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.teams t
    WHERE t.id = p_team_id
      AND t.owner_user_id = auth.uid()
      AND t.status = 'active'
  );
$$;

CREATE OR REPLACE FUNCTION public.is_published_tournament(p_tournament_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.tournaments t
    WHERE t.id = p_tournament_id
      AND t.publication_status = 'published'
      AND t.status <> 'suspended'
  );
$$;

-- ----------------------------------------------------------------------------
-- ROW LEVEL SECURITY (RLS) POLICIES
-- ----------------------------------------------------------------------------
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tournaments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tournament_admins ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.teams ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.team_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.team_join_codes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.players ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.player_cards ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.auctions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.auction_players ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bids ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.purchases ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.platform_settings ENABLE ROW LEVEL SECURITY;

-- PROFILES
CREATE POLICY profiles_select_own_or_super ON public.profiles
  FOR SELECT USING (id = auth.uid() OR public.is_super_admin());

CREATE POLICY profiles_update_own_safe ON public.profiles
  FOR UPDATE USING (id = auth.uid() OR public.is_super_admin())
  WITH CHECK (
    public.is_super_admin()
    OR (
      id = auth.uid()
      AND platform_role = (SELECT platform_role FROM public.profiles WHERE id = auth.uid())
      AND is_suspended = (SELECT is_suspended FROM public.profiles WHERE id = auth.uid())
    )
  );

-- TOURNAMENTS
CREATE POLICY tournaments_select_policy ON public.tournaments
  FOR SELECT USING (
    (publication_status = 'published' AND status <> 'suspended')
    OR public.is_tournament_admin(id)
    OR EXISTS (
      SELECT 1 FROM public.teams tm
      WHERE tm.tournament_id = tournaments.id AND tm.owner_user_id = auth.uid()
    )
  );

CREATE POLICY tournaments_insert_super ON public.tournaments
  FOR INSERT WITH CHECK (public.is_super_admin());

CREATE POLICY tournaments_update_admin_or_super ON public.tournaments
  FOR UPDATE USING (public.is_tournament_admin(id))
  WITH CHECK (public.is_tournament_admin(id));

CREATE POLICY tournaments_delete_super ON public.tournaments
  FOR DELETE USING (public.is_super_admin());

-- TOURNAMENT ADMINS
CREATE POLICY tournament_admins_select ON public.tournament_admins
  FOR SELECT USING (user_id = auth.uid() OR public.is_super_admin());

CREATE POLICY tournament_admins_manage_super ON public.tournament_admins
  FOR ALL USING (public.is_super_admin()) WITH CHECK (public.is_super_admin());

-- TEAMS
CREATE POLICY teams_select_policy ON public.teams
  FOR SELECT USING (
    public.is_published_tournament(tournament_id)
    OR public.is_tournament_admin(tournament_id)
    OR owner_user_id = auth.uid()
  );

CREATE POLICY teams_manage_admin ON public.teams
  FOR ALL USING (public.is_tournament_admin(tournament_id))
  WITH CHECK (public.is_tournament_admin(tournament_id));

-- TEAM MEMBERS (Private to team owner and tournament admins)
CREATE POLICY team_members_select ON public.team_members
  FOR SELECT USING (
    user_id = auth.uid()
    OR public.is_team_owner(team_id)
    OR public.is_tournament_admin(tournament_id)
  );

CREATE POLICY team_members_manage_admin ON public.team_members
  FOR ALL USING (public.is_tournament_admin(tournament_id))
  WITH CHECK (public.is_tournament_admin(tournament_id));

-- TEAM JOIN CODES (Strictly hidden from public & team owners!)
CREATE POLICY join_codes_admin_only ON public.team_join_codes
  FOR ALL USING (public.is_tournament_admin(tournament_id))
  WITH CHECK (public.is_tournament_admin(tournament_id));

-- PLAYERS
CREATE POLICY players_select_policy ON public.players
  FOR SELECT USING (
    public.is_published_tournament(tournament_id)
    OR public.is_tournament_admin(tournament_id)
    OR EXISTS (
      SELECT 1 FROM public.teams tm
      WHERE tm.tournament_id = players.tournament_id AND tm.owner_user_id = auth.uid()
    )
  );

CREATE POLICY players_manage_admin ON public.players
  FOR ALL USING (public.is_tournament_admin(tournament_id))
  WITH CHECK (public.is_tournament_admin(tournament_id));

-- PLAYER CARDS
CREATE POLICY player_cards_select_policy ON public.player_cards
  FOR SELECT USING (
    public.is_published_tournament(tournament_id)
    OR public.is_tournament_admin(tournament_id)
    OR EXISTS (
      SELECT 1 FROM public.teams tm
      WHERE tm.tournament_id = player_cards.tournament_id AND tm.owner_user_id = auth.uid()
    )
  );

CREATE POLICY player_cards_manage_admin ON public.player_cards
  FOR ALL USING (public.is_tournament_admin(tournament_id))
  WITH CHECK (public.is_tournament_admin(tournament_id));

-- AUCTIONS
CREATE POLICY auctions_select_policy ON public.auctions
  FOR SELECT USING (
    public.is_published_tournament(tournament_id)
    OR public.is_tournament_admin(tournament_id)
    OR EXISTS (
      SELECT 1 FROM public.teams tm
      WHERE tm.tournament_id = auctions.tournament_id AND tm.owner_user_id = auth.uid()
    )
  );

CREATE POLICY auctions_manage_admin ON public.auctions
  FOR ALL USING (public.is_tournament_admin(tournament_id))
  WITH CHECK (public.is_tournament_admin(tournament_id));

-- AUCTION PLAYERS
CREATE POLICY auction_players_select_policy ON public.auction_players
  FOR SELECT USING (
    public.is_published_tournament(tournament_id)
    OR public.is_tournament_admin(tournament_id)
    OR EXISTS (
      SELECT 1 FROM public.teams tm
      WHERE tm.tournament_id = auction_players.tournament_id AND tm.owner_user_id = auth.uid()
    )
  );

CREATE POLICY auction_players_manage_admin ON public.auction_players
  FOR ALL USING (public.is_tournament_admin(tournament_id))
  WITH CHECK (public.is_tournament_admin(tournament_id));

-- BIDS (Immutable ledger: SELECT allowed, direct INSERT/UPDATE/DELETE disallowed; bids go through atomic RPC!)
CREATE POLICY bids_select_policy ON public.bids
  FOR SELECT USING (
    public.is_published_tournament(tournament_id)
    OR public.is_tournament_admin(tournament_id)
    OR EXISTS (
      SELECT 1 FROM public.teams tm
      WHERE tm.tournament_id = bids.tournament_id AND tm.owner_user_id = auth.uid()
    )
  );

-- PURCHASES (Read allowed; mutations strictly via SECURITY DEFINER RPCs)
CREATE POLICY purchases_select_policy ON public.purchases
  FOR SELECT USING (
    public.is_published_tournament(tournament_id)
    OR public.is_tournament_admin(tournament_id)
    OR EXISTS (
      SELECT 1 FROM public.teams tm
      WHERE tm.tournament_id = purchases.tournament_id AND tm.owner_user_id = auth.uid()
    )
  );

-- AUDIT LOGS
CREATE POLICY audit_logs_select_policy ON public.audit_logs
  FOR SELECT USING (
    public.is_super_admin()
    OR (tournament_id IS NOT NULL AND public.is_tournament_admin(tournament_id))
  );

-- PLATFORM SETTINGS
CREATE POLICY platform_settings_select ON public.platform_settings
  FOR SELECT USING (true);

CREATE POLICY platform_settings_manage_super ON public.platform_settings
  FOR ALL USING (public.is_super_admin()) WITH CHECK (public.is_super_admin());

-- PUBLIC SAFE TEAM VIEW (Excludes owner_user_id for privacy)
CREATE OR REPLACE VIEW public.public_tournament_teams
WITH (security_invoker = true) AS
SELECT
  t.id,
  t.tournament_id,
  t.name,
  t.short_code,
  t.logo_url,
  t.primary_color,
  t.max_squad_size,
  t.status
FROM public.teams t
JOIN public.tournaments tr ON tr.id = t.tournament_id
WHERE tr.publication_status = 'published' AND tr.status <> 'suspended';
