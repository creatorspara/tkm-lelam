-- ============================================================================
-- TKM LELAM — 0008 Public Player Self-Registration RPC
-- ============================================================================

CREATE OR REPLACE FUNCTION public.register_player_for_tournament(
  p_tournament_slug text,
  p_player_id uuid,
  p_full_name text,
  p_department text,
  p_academic_year text,
  p_jersey_number integer,
  p_position public.player_position,
  p_photo_original_url text DEFAULT NULL,
  p_photo_cutout_url text DEFAULT NULL,
  p_bg_removal_status public.bg_removal_status DEFAULT 'fallback',
  p_stats jsonb DEFAULT '{}'::jsonb
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_tournament public.tournaments%ROWTYPE;
  v_auction public.auctions%ROWTYPE;
  v_next_order integer;
  v_player public.players%ROWTYPE;
  v_duplicate_id uuid;
BEGIN
  SELECT * INTO v_tournament
  FROM public.tournaments
  WHERE slug = p_tournament_slug
  LIMIT 1;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Tournament not found.';
  END IF;

  IF v_tournament.publication_status <> 'published' OR v_tournament.status <> 'active' THEN
    RAISE EXCEPTION 'This tournament is not accepting public registrations right now.';
  END IF;

  IF v_tournament.registration_status <> 'open' THEN
    RAISE EXCEPTION 'Player registration is currently % for this tournament.', v_tournament.registration_status;
  END IF;

  IF p_jersey_number < 0 OR p_jersey_number > 99 THEN
    RAISE EXCEPTION 'Jersey number must be between 0 and 99.';
  END IF;

  -- Prevent duplicate self-registration with identical name + department + academic year
  SELECT id INTO v_duplicate_id
  FROM public.players
  WHERE tournament_id = v_tournament.id
    AND lower(full_name) = lower(trim(p_full_name))
    AND lower(department) = lower(trim(p_department))
    AND lower(academic_year) = lower(trim(p_academic_year))
  LIMIT 1;

  IF v_duplicate_id IS NOT NULL THEN
    RAISE EXCEPTION 'A player with this name, department, and academic year is already registered in this tournament.';
  END IF;

  INSERT INTO public.players (
    id,
    tournament_id,
    full_name,
    department,
    academic_year,
    jersey_number,
    position,
    base_price,
    photo_original_url,
    photo_cutout_url,
    bg_removal_status,
    stats,
    auction_status
  ) VALUES (
    p_player_id,
    v_tournament.id,
    trim(p_full_name),
    trim(p_department),
    trim(p_academic_year),
    p_jersey_number,
    p_position,
    v_tournament.base_price_default,
    p_photo_original_url,
    p_photo_cutout_url,
    p_bg_removal_status,
    COALESCE(p_stats, '{}'::jsonb),
    'in_pool'
  )
  RETURNING * INTO v_player;

  SELECT * INTO v_auction
  FROM public.auctions
  WHERE tournament_id = v_tournament.id
  LIMIT 1;

  IF FOUND THEN
    SELECT COALESCE(MAX(lot_order), 0) + 1 INTO v_next_order
    FROM public.auction_players
    WHERE auction_id = v_auction.id;

    INSERT INTO public.auction_players (
      auction_id,
      tournament_id,
      player_id,
      lot_order,
      starting_price,
      status
    ) VALUES (
      v_auction.id,
      v_tournament.id,
      v_player.id,
      v_next_order,
      v_tournament.base_price_default,
      'queued'
    );
  END IF;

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
    auth.uid(),
    'player_self_registration',
    'player.self_registered',
    'player',
    v_player.id::text,
    jsonb_build_object(
      'fullName', v_player.full_name,
      'department', v_player.department,
      'position', v_player.position
    )
  );

  RETURN to_jsonb(v_player);
END;
$$;

REVOKE ALL ON FUNCTION public.register_player_for_tournament(
  text, uuid, text, text, text, integer, public.player_position, text, text, public.bg_removal_status, jsonb
) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION public.register_player_for_tournament(
  text, uuid, text, text, text, integer, public.player_position, text, text, public.bg_removal_status, jsonb
) TO anon, authenticated;
