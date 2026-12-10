-- ============================================================================
-- TKM LELAM — 0004 Atomic Auction Lifecycle Control RPC
-- ============================================================================

CREATE OR REPLACE FUNCTION public.control_auction(
  p_auction_id uuid,
  p_action text,
  p_lot_id uuid DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id uuid := auth.uid();
  v_auction public.auctions%ROWTYPE;
  v_next_lot public.auction_players%ROWTYPE;
  v_remaining_secs integer;
BEGIN
  SELECT * INTO v_auction
  FROM public.auctions
  WHERE id = p_auction_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Auction not found.';
  END IF;

  IF NOT public.is_tournament_admin(v_auction.tournament_id) THEN
    RAISE EXCEPTION 'Only Tournament Admins can control the auction.';
  END IF;

  IF p_action = 'start' THEN
    IF v_auction.status = 'live' THEN
      RETURN jsonb_build_object('status', 'live', 'message', 'Auction is already live.');
    END IF;

    UPDATE public.auctions
    SET status = 'live',
        started_at = COALESCE(started_at, now())
    WHERE id = v_auction.id;

    INSERT INTO public.audit_logs (tournament_id, actor_user_id, actor_role, action, entity_type, entity_id)
    VALUES (v_auction.tournament_id, v_user_id, 'tournament_admin', 'auction.started', 'auction', v_auction.id::text);

    RETURN jsonb_build_object('status', 'live');

  ELSIF p_action = 'pause' THEN
    IF v_auction.status <> 'live' THEN
      RAISE EXCEPTION 'Only a live auction can be paused.';
    END IF;

    IF v_auction.countdown_ends_at IS NOT NULL THEN
      v_remaining_secs := GREATEST(0, CEIL(EXTRACT(EPOCH FROM (v_auction.countdown_ends_at - now())))::integer);
    ELSE
      v_remaining_secs := v_auction.timer_seconds;
    END IF;

    UPDATE public.auctions
    SET status = 'paused',
        paused_remaining_seconds = v_remaining_secs,
        countdown_ends_at = NULL
    WHERE id = v_auction.id;

    INSERT INTO public.audit_logs (tournament_id, actor_user_id, actor_role, action, entity_type, entity_id)
    VALUES (v_auction.tournament_id, v_user_id, 'tournament_admin', 'auction.paused', 'auction', v_auction.id::text);

    RETURN jsonb_build_object('status', 'paused', 'paused_remaining_seconds', v_remaining_secs);

  ELSIF p_action = 'resume' THEN
    IF v_auction.status <> 'paused' THEN
      RAISE EXCEPTION 'Only a paused auction can be resumed.';
    END IF;

    v_remaining_secs := COALESCE(v_auction.paused_remaining_seconds, v_auction.timer_seconds);

    UPDATE public.auctions
    SET status = 'live',
        countdown_ends_at = CASE
          WHEN v_auction.current_auction_player_id IS NOT NULL
          THEN now() + make_interval(secs => GREATEST(5, v_remaining_secs))
          ELSE NULL
        END,
        paused_remaining_seconds = NULL
    WHERE id = v_auction.id;

    INSERT INTO public.audit_logs (tournament_id, actor_user_id, actor_role, action, entity_type, entity_id)
    VALUES (v_auction.tournament_id, v_user_id, 'tournament_admin', 'auction.resumed', 'auction', v_auction.id::text);

    RETURN jsonb_build_object('status', 'live');

  ELSIF p_action = 'next_player' THEN
    IF v_auction.status = 'not_started' THEN
      UPDATE public.auctions SET status = 'live', started_at = COALESCE(started_at, now()) WHERE id = v_auction.id;
    ELSIF v_auction.status <> 'live' THEN
      RAISE EXCEPTION 'Auction must be live to present the next player.';
    END IF;

    IF v_auction.current_auction_player_id IS NOT NULL THEN
      RAISE EXCEPTION 'Resolve the current player (Mark Sold or Unsold) before advancing.';
    END IF;

    IF p_lot_id IS NOT NULL THEN
      SELECT * INTO v_next_lot
      FROM public.auction_players
      WHERE id = p_lot_id
        AND auction_id = v_auction.id
        AND status = 'queued'
      FOR UPDATE;
    ELSE
      SELECT * INTO v_next_lot
      FROM public.auction_players
      WHERE auction_id = v_auction.id
        AND status = 'queued'
      ORDER BY lot_order ASC
      LIMIT 1
      FOR UPDATE;
    END IF;

    IF NOT FOUND THEN
      UPDATE public.auctions
      SET status = 'completed',
          ended_at = now(),
          current_auction_player_id = NULL
      WHERE id = v_auction.id;

      INSERT INTO public.audit_logs (tournament_id, actor_user_id, actor_role, action, entity_type, entity_id)
      VALUES (v_auction.tournament_id, v_user_id, 'tournament_admin', 'auction.completed', 'auction', v_auction.id::text);

      RETURN jsonb_build_object('status', 'completed', 'message', 'All queued lots resolved.');
    END IF;

    UPDATE public.auction_players
    SET status = 'live',
        presented_at = now()
    WHERE id = v_next_lot.id;

    UPDATE public.players
    SET auction_status = 'live'
    WHERE id = v_next_lot.player_id;

    UPDATE public.auctions
    SET current_auction_player_id = v_next_lot.id,
        current_highest_bid = 0,
        current_highest_team_id = NULL,
        countdown_ends_at = now() + make_interval(secs => v_auction.timer_seconds),
        paused_remaining_seconds = NULL
    WHERE id = v_auction.id;

    INSERT INTO public.audit_logs (tournament_id, actor_user_id, actor_role, action, entity_type, entity_id, metadata)
    VALUES (
      v_auction.tournament_id,
      v_user_id,
      'tournament_admin',
      'auction.lot_presented',
      'auction_player',
      v_next_lot.id::text,
      jsonb_build_object('player_id', v_next_lot.player_id, 'lot_order', v_next_lot.lot_order)
    );

    RETURN jsonb_build_object(
      'status', 'live',
      'lot_id', v_next_lot.id,
      'player_id', v_next_lot.player_id,
      'starting_price', v_next_lot.starting_price
    );

  ELSIF p_action = 'complete' THEN
    UPDATE public.auctions
    SET status = 'completed',
        ended_at = now(),
        countdown_ends_at = NULL
    WHERE id = v_auction.id;

    INSERT INTO public.audit_logs (tournament_id, actor_user_id, actor_role, action, entity_type, entity_id)
    VALUES (v_auction.tournament_id, v_user_id, 'tournament_admin', 'auction.completed', 'auction', v_auction.id::text);

    RETURN jsonb_build_object('status', 'completed');

  ELSE
    RAISE EXCEPTION 'Unsupported auction action: %', p_action;
  END IF;
END;
$$;
