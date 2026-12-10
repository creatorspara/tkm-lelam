-- ============================================================================
-- TKM LELAM — 0009 Passwordless Team Pass (Enter Auction Without Account)
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.team_pass_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tournament_id uuid NOT NULL REFERENCES public.tournaments(id) ON DELETE CASCADE,
  team_id uuid NOT NULL UNIQUE REFERENCES public.teams(id) ON DELETE CASCADE,
  pass_token_hash text NOT NULL,
  manager_name text,
  claimed_by_user_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.team_pass_sessions ENABLE ROW LEVEL SECURITY;

-- Allow only tournament admins to manage/revoke active team passes directly
DROP POLICY IF EXISTS team_pass_sessions_admin_manage ON public.team_pass_sessions;
CREATE POLICY team_pass_sessions_admin_manage ON public.team_pass_sessions
  FOR ALL USING (public.is_tournament_admin(tournament_id))
  WITH CHECK (public.is_tournament_admin(tournament_id));

CREATE TRIGGER trg_team_pass_sessions_updated_at
  BEFORE UPDATE ON public.team_pass_sessions
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 1. ATOMIC TEAM CLAIM VIA INVITATION CODE (NO USER ACCOUNT REQUIRED)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.claim_team_with_pass(
  p_code_hash text,
  p_pass_token_hash text,
  p_manager_name text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id uuid := auth.uid();
  v_code public.team_join_codes%ROWTYPE;
  v_team public.teams%ROWTYPE;
  v_tournament public.tournaments%ROWTYPE;
  v_manager text;
BEGIN
  IF p_pass_token_hash IS NULL OR length(trim(p_pass_token_hash)) < 16 THEN
    RAISE EXCEPTION 'Invalid team pass token.';
  END IF;

  -- Lock join code row to guarantee single-use atomicity
  SELECT * INTO v_code
  FROM public.team_join_codes
  WHERE code_hash = p_code_hash
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Invalid team invitation code.';
  END IF;

  IF v_code.revoked_at IS NOT NULL THEN
    RAISE EXCEPTION 'This invitation code has been revoked.';
  END IF;

  IF v_code.used_count >= v_code.max_uses OR v_code.consumed_at IS NOT NULL THEN
    RAISE EXCEPTION 'This invitation code has already been used.';
  END IF;

  IF v_code.expires_at < now() THEN
    RAISE EXCEPTION 'This invitation code has expired.';
  END IF;

  SELECT * INTO v_tournament
  FROM public.tournaments
  WHERE id = v_code.tournament_id;

  IF NOT FOUND OR v_tournament.status = 'suspended' THEN
    RAISE EXCEPTION 'Tournament is unavailable or suspended.';
  END IF;

  -- Lock target team row
  SELECT * INTO v_team
  FROM public.teams
  WHERE id = v_code.team_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Associated team no longer exists.';
  END IF;

  IF v_team.owner_user_id IS NOT NULL OR v_team.status <> 'unclaimed' THEN
    RAISE EXCEPTION 'This team has already entered the auction.';
  END IF;

  v_manager := COALESCE(NULLIF(trim(COALESCE(p_manager_name, '')), ''), v_team.name || ' Desk');

  -- Consume invitation code permanently
  UPDATE public.team_join_codes
  SET used_count = 1,
      consumed_at = now(),
      consumed_by = v_user_id
  WHERE id = v_code.id;

  -- Activate team (account link is optional)
  UPDATE public.teams
  SET owner_user_id = v_user_id,
      status = 'active'
  WHERE id = v_team.id;

  INSERT INTO public.team_pass_sessions (
    tournament_id, team_id, pass_token_hash, manager_name, claimed_by_user_id
  ) VALUES (
    v_code.tournament_id, v_team.id, p_pass_token_hash, v_manager, v_user_id
  )
  ON CONFLICT (team_id)
  DO UPDATE SET
    pass_token_hash = EXCLUDED.pass_token_hash,
    manager_name = EXCLUDED.manager_name,
    claimed_by_user_id = EXCLUDED.claimed_by_user_id,
    updated_at = now();

  IF v_user_id IS NOT NULL THEN
    INSERT INTO public.team_members (tournament_id, team_id, user_id, role, is_active)
    VALUES (v_code.tournament_id, v_team.id, v_user_id, 'owner', true)
    ON CONFLICT (team_id, user_id)
    DO UPDATE SET is_active = true, revoked_at = NULL, role = 'owner';
  END IF;

  INSERT INTO public.audit_logs (
    tournament_id, actor_user_id, actor_role, action, entity_type, entity_id, metadata
  ) VALUES (
    v_code.tournament_id,
    v_user_id,
    'team_owner',
    'team.claimed_with_pass',
    'team',
    v_team.id::text,
    jsonb_build_object('code_id', v_code.id, 'team_name', v_team.name, 'manager_name', v_manager)
  );

  RETURN jsonb_build_object(
    'tournament_id', v_tournament.id,
    'tournament_slug', v_tournament.slug,
    'team_id', v_team.id,
    'team_name', v_team.name,
    'short_code', v_team.short_code,
    'initial_purse', v_team.initial_purse,
    'manager_name', v_manager
  );
END;
$$;

REVOKE ALL ON FUNCTION public.claim_team_with_pass(text, text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.claim_team_with_pass(text, text, text) TO anon, authenticated;

-- ----------------------------------------------------------------------------
-- 2. VERIFY TEAM PASS SESSION FOR TEAM DESK ACCESS
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.verify_team_pass(
  p_tournament_slug text,
  p_team_id uuid,
  p_pass_token_hash text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_team public.teams%ROWTYPE;
  v_session public.team_pass_sessions%ROWTYPE;
  v_tournament public.tournaments%ROWTYPE;
BEGIN
  SELECT * INTO v_tournament
  FROM public.tournaments
  WHERE slug = p_tournament_slug AND status <> 'suspended';

  IF NOT FOUND THEN
    RETURN NULL;
  END IF;

  SELECT s.* INTO v_session
  FROM public.team_pass_sessions s
  WHERE s.tournament_id = v_tournament.id
    AND s.team_id = p_team_id
    AND s.pass_token_hash = p_pass_token_hash;

  IF NOT FOUND THEN
    RETURN NULL;
  END IF;

  SELECT t.* INTO v_team
  FROM public.teams t
  WHERE t.id = p_team_id
    AND t.tournament_id = v_tournament.id
    AND t.status = 'active';

  IF NOT FOUND THEN
    RETURN NULL;
  END IF;

  RETURN jsonb_build_object(
    'team', to_jsonb(v_team),
    'manager_name', v_session.manager_name
  );
END;
$$;

REVOKE ALL ON FUNCTION public.verify_team_pass(text, uuid, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.verify_team_pass(text, uuid, text) TO anon, authenticated;

-- ----------------------------------------------------------------------------
-- 3. ATOMIC BID PLACEMENT VIA PASSWORDLESS TEAM PASS OR AUTH OWNER
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.place_auction_bid_with_pass(
  p_auction_id uuid,
  p_team_id uuid,
  p_pass_token_hash text,
  p_amount bigint
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id uuid := auth.uid();
  v_auction public.auctions%ROWTYPE;
  v_lot public.auction_players%ROWTYPE;
  v_team public.teams%ROWTYPE;
  v_tournament public.tournaments%ROWTYPE;
  v_session public.team_pass_sessions%ROWTYPE;
  v_squad_count integer;
  v_required_min_amount bigint;
  v_new_countdown timestamptz;
  v_bid_id uuid;
BEGIN
  SELECT * INTO v_auction
  FROM public.auctions
  WHERE id = p_auction_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Auction not found.';
  END IF;

  IF v_auction.status <> 'live' THEN
    RAISE EXCEPTION 'Auction is not currently live.';
  END IF;

  IF v_auction.current_auction_player_id IS NULL THEN
    RAISE EXCEPTION 'No player is currently on the auction block.';
  END IF;

  SELECT * INTO v_tournament
  FROM public.tournaments
  WHERE id = v_auction.tournament_id;

  IF v_tournament.status = 'suspended' THEN
    RAISE EXCEPTION 'Tournament is suspended.';
  END IF;

  IF v_auction.countdown_ends_at IS NOT NULL AND v_auction.countdown_ends_at < now() THEN
    RAISE EXCEPTION 'Bidding countdown has elapsed for this lot.';
  END IF;

  SELECT * INTO v_lot
  FROM public.auction_players
  WHERE id = v_auction.current_auction_player_id
  FOR UPDATE;

  IF NOT FOUND OR v_lot.status <> 'live' THEN
    RAISE EXCEPTION 'Current player lot is no longer accepting bids.';
  END IF;

  SELECT * INTO v_team
  FROM public.teams
  WHERE id = p_team_id
    AND tournament_id = v_auction.tournament_id
    AND status = 'active'
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Active team not found in this tournament.';
  END IF;

  -- Authorize either via signed Team Pass token hash or authenticated team owner
  SELECT * INTO v_session
  FROM public.team_pass_sessions
  WHERE team_id = v_team.id
    AND tournament_id = v_auction.tournament_id
    AND pass_token_hash = p_pass_token_hash;

  IF NOT FOUND AND (v_user_id IS NULL OR v_team.owner_user_id IS DISTINCT FROM v_user_id) THEN
    RAISE EXCEPTION 'Team pass invalid or expired. Re-join with your team code.';
  END IF;

  IF v_auction.current_highest_team_id = v_team.id THEN
    RAISE EXCEPTION 'Your team already holds the highest bid.';
  END IF;

  IF v_auction.current_highest_team_id IS NULL THEN
    v_required_min_amount := GREATEST(v_lot.starting_price, 0);
  ELSE
    v_required_min_amount := v_auction.current_highest_bid + v_auction.bid_increment_default;
  END IF;

  IF p_amount < v_required_min_amount THEN
    RAISE EXCEPTION 'Bid must be at least %.', v_required_min_amount;
  END IF;

  IF v_team.remaining_purse < p_amount THEN
    RAISE EXCEPTION 'Insufficient team purse remaining (% available).', v_team.remaining_purse;
  END IF;

  SELECT COUNT(*) INTO v_squad_count
  FROM public.purchases
  WHERE team_id = v_team.id
    AND undone_at IS NULL;

  IF v_squad_count >= v_team.max_squad_size THEN
    RAISE EXCEPTION 'Team has already reached maximum squad size (%).', v_team.max_squad_size;
  END IF;

  INSERT INTO public.bids (
    auction_id, tournament_id, auction_player_id, player_id, team_id,
    bidder_user_id, amount, bid_source
  ) VALUES (
    v_auction.id, v_auction.tournament_id, v_lot.id, v_lot.player_id, v_team.id,
    v_user_id, p_amount, 'owner'
  )
  RETURNING id INTO v_bid_id;

  v_new_countdown := v_auction.countdown_ends_at;
  IF v_auction.extension_seconds > 0 AND v_auction.countdown_ends_at IS NOT NULL THEN
    IF v_auction.countdown_ends_at - now() < make_interval(secs => v_auction.extension_seconds) THEN
      v_new_countdown := now() + make_interval(secs => v_auction.extension_seconds);
    END IF;
  END IF;

  UPDATE public.auctions
  SET current_highest_bid = p_amount,
      current_highest_team_id = v_team.id,
      countdown_ends_at = v_new_countdown
  WHERE id = v_auction.id;

  RETURN jsonb_build_object(
    'bid_id', v_bid_id,
    'auction_id', v_auction.id,
    'team_id', v_team.id,
    'amount', p_amount,
    'countdown_ends_at', v_new_countdown
  );
END;
$$;

REVOKE ALL ON FUNCTION public.place_auction_bid_with_pass(uuid, uuid, text, bigint) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.place_auction_bid_with_pass(uuid, uuid, text, bigint) TO anon, authenticated;
