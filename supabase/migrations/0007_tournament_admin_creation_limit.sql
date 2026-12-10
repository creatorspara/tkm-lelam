-- ============================================================================
-- TKM LELAM — 0007 Tournament Admin Self-Service Creation (Max 1 Active)
-- ============================================================================

CREATE OR REPLACE FUNCTION public.create_tournament_as_admin(
  p_name text,
  p_season text,
  p_slug text,
  p_description text DEFAULT NULL,
  p_logo_url text DEFAULT NULL,
  p_venue text DEFAULT 'TKMCE Ground, Kollam',
  p_auction_date timestamptz DEFAULT NULL,
  p_default_purse bigint DEFAULT 100000,
  p_max_squad_size integer DEFAULT 15,
  p_min_squad_size integer DEFAULT 11,
  p_base_price_default bigint DEFAULT 5000,
  p_countdown_seconds integer DEFAULT 30,
  p_registration_status public.tournament_registration_status DEFAULT 'open',
  p_publication_status public.tournament_publication_status DEFAULT 'published'
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id uuid := auth.uid();
  v_profile public.profiles%ROWTYPE;
  v_active_count integer;
  v_tournament public.tournaments%ROWTYPE;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required to create a tournament.';
  END IF;

  SELECT * INTO v_profile
  FROM public.profiles
  WHERE id = v_user_id;

  IF NOT FOUND OR v_profile.is_suspended THEN
    RAISE EXCEPTION 'Account is inactive or suspended.';
  END IF;

  -- Serialize concurrent creation requests per user
  PERFORM pg_advisory_xact_lock(hashtext(v_user_id::text));

  IF p_min_squad_size > p_max_squad_size THEN
    RAISE EXCEPTION 'Minimum squad size cannot exceed maximum squad size.';
  END IF;

  -- Enforce 1 active tournament at a time for Tournament Admins
  -- (Super Admins can create official tournaments without hitting the 1-tournament cap)
  IF v_profile.platform_role <> 'super_admin' THEN
    SELECT COUNT(*) INTO v_active_count
    FROM public.tournament_admins ta
    JOIN public.tournaments t ON t.id = ta.tournament_id
    WHERE ta.user_id = v_user_id
      AND ta.is_active = true
      AND t.status = 'active'
      AND t.publication_status <> 'archived';

    IF v_active_count >= 1 THEN
      RAISE EXCEPTION 'Tournament Admins can manage at most 1 active tournament at a time. Complete or archive your active tournament first.';
    END IF;
  END IF;

  INSERT INTO public.tournaments (
    slug,
    name,
    season,
    description,
    logo_url,
    venue,
    auction_date,
    default_purse,
    max_squad_size,
    min_squad_size,
    base_price_default,
    countdown_seconds,
    registration_status,
    publication_status,
    status,
    created_by
  ) VALUES (
    p_slug,
    trim(p_name),
    trim(p_season),
    NULLIF(trim(COALESCE(p_description, '')), ''),
    NULLIF(trim(COALESCE(p_logo_url, '')), ''),
    COALESCE(NULLIF(trim(COALESCE(p_venue, '')), ''), 'TKMCE Ground, Kollam'),
    p_auction_date,
    p_default_purse,
    p_max_squad_size,
    p_min_squad_size,
    p_base_price_default,
    p_countdown_seconds,
    p_registration_status,
    p_publication_status,
    'active',
    v_user_id
  )
  RETURNING * INTO v_tournament;

  INSERT INTO public.tournament_admins (
    tournament_id,
    user_id,
    assigned_by,
    is_active
  ) VALUES (
    v_tournament.id,
    v_user_id,
    v_user_id,
    true
  );

  INSERT INTO public.auctions (
    tournament_id,
    status,
    timer_seconds,
    bid_increment_default,
    extension_seconds
  ) VALUES (
    v_tournament.id,
    'not_started',
    p_countdown_seconds,
    1000,
    10
  );

  INSERT INTO public.audit_logs (
    tournament_id,
    actor_user_id,
    actor_role,
    action,
    entity_type,
    entity_id,
    metadata
  ) VALUES (
    v_tournament.id,
    v_user_id,
    CASE WHEN v_profile.platform_role = 'super_admin' THEN 'super_admin' ELSE 'tournament_admin' END,
    'tournament.created',
    'tournament',
    v_tournament.id::text,
    jsonb_build_object('name', v_tournament.name, 'slug', v_tournament.slug)
  );

  RETURN to_jsonb(v_tournament);
END;
$$;

REVOKE ALL ON FUNCTION public.create_tournament_as_admin(
  text, text, text, text, text, text, timestamptz, bigint, integer, integer, bigint, integer, public.tournament_registration_status, public.tournament_publication_status
) FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION public.create_tournament_as_admin(
  text, text, text, text, text, text, timestamptz, bigint, integer, integer, bigint, integer, public.tournament_registration_status, public.tournament_publication_status
) TO authenticated;
