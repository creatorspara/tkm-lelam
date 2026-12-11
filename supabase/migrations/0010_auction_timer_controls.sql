-- ============================================================================
-- TKM LELAM — 0010 Live Auction Timer Controls (Extend & Set Duration)
-- ============================================================================

CREATE OR REPLACE FUNCTION public.update_auction_timer(
  p_auction_id uuid,
  p_mode text,
  p_seconds integer
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id uuid := auth.uid();
  v_auction public.auctions%ROWTYPE;
  v_new_countdown timestamptz;
  v_new_paused integer;
  v_new_timer integer;
BEGIN
  SELECT * INTO v_auction
  FROM public.auctions
  WHERE id = p_auction_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Auction not found.';
  END IF;

  IF NOT public.is_tournament_admin(v_auction.tournament_id) THEN
    RAISE EXCEPTION 'Only Tournament Admins can change the auction timer.';
  END IF;

  IF p_mode = 'set_duration' THEN
    IF p_seconds IS NULL OR p_seconds < 10 OR p_seconds > 300 THEN
      RAISE EXCEPTION 'Bid timer duration must be between 10 and 300 seconds.';
    END IF;

    v_new_timer := p_seconds;
    v_new_countdown := CASE
      WHEN v_auction.status = 'live' AND v_auction.current_auction_player_id IS NOT NULL
      THEN now() + make_interval(secs => p_seconds)
      ELSE v_auction.countdown_ends_at
    END;
    v_new_paused := CASE
      WHEN v_auction.status = 'paused' AND v_auction.current_auction_player_id IS NOT NULL
      THEN p_seconds
      ELSE v_auction.paused_remaining_seconds
    END;

    UPDATE public.auctions
    SET timer_seconds = v_new_timer,
        countdown_ends_at = v_new_countdown,
        paused_remaining_seconds = v_new_paused
    WHERE id = v_auction.id;

    UPDATE public.tournaments
    SET countdown_seconds = v_new_timer
    WHERE id = v_auction.tournament_id;

  ELSIF p_mode = 'extend_current' THEN
    IF p_seconds IS NULL OR p_seconds < 5 OR p_seconds > 120 THEN
      RAISE EXCEPTION 'Timer extension must be between 5 and 120 seconds.';
    END IF;

    v_new_timer := v_auction.timer_seconds;
    IF v_auction.status = 'live' THEN
      v_new_countdown := GREATEST(COALESCE(v_auction.countdown_ends_at, now()), now()) + make_interval(secs => p_seconds);
      v_new_paused := NULL;
    ELSIF v_auction.status = 'paused' THEN
      v_new_countdown := NULL;
      v_new_paused := LEAST(300, COALESCE(v_auction.paused_remaining_seconds, v_auction.timer_seconds) + p_seconds);
    ELSE
      RAISE EXCEPTION 'Auction must be live or paused to extend the current timer.';
    END IF;

    UPDATE public.auctions
    SET countdown_ends_at = v_new_countdown,
        paused_remaining_seconds = v_new_paused
    WHERE id = v_auction.id;

  ELSE
    RAISE EXCEPTION 'Unsupported timer mode: %', p_mode;
  END IF;

  INSERT INTO public.audit_logs (
    tournament_id, actor_user_id, actor_role, action, entity_type, entity_id, metadata
  ) VALUES (
    v_auction.tournament_id,
    v_user_id,
    'tournament_admin',
    'auction.timer_updated',
    'auction',
    v_auction.id::text,
    jsonb_build_object('mode', p_mode, 'seconds', p_seconds, 'timer_seconds', v_new_timer)
  );

  RETURN jsonb_build_object(
    'timer_seconds', v_new_timer,
    'countdown_ends_at', v_new_countdown,
    'paused_remaining_seconds', v_new_paused,
    'status', v_auction.status
  );
END;
$$;

REVOKE ALL ON FUNCTION public.update_auction_timer(uuid, text, integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.update_auction_timer(uuid, text, integer) TO authenticated;
