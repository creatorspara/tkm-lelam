-- ============================================================================
-- TKM LELAM — 0012 Auction Break Time / Promo Stage Mode
-- ============================================================================

ALTER TABLE public.auctions
  ADD COLUMN IF NOT EXISTS is_break boolean NOT NULL DEFAULT false;

CREATE OR REPLACE FUNCTION public.set_auction_break_mode(
  p_auction_id uuid,
  p_is_break boolean
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id uuid := auth.uid();
  v_auction public.auctions%ROWTYPE;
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
    RAISE EXCEPTION 'Only Tournament Admins can toggle Break Time.';
  END IF;

  IF p_is_break THEN
    IF v_auction.status = 'live' AND v_auction.current_auction_player_id IS NOT NULL THEN
      IF v_auction.countdown_ends_at IS NOT NULL THEN
        v_remaining_secs := GREATEST(0, CEIL(EXTRACT(EPOCH FROM (v_auction.countdown_ends_at - now())))::integer);
      ELSE
        v_remaining_secs := v_auction.timer_seconds;
      END IF;

      UPDATE public.auctions
      SET is_break = true,
          status = 'paused',
          paused_remaining_seconds = v_remaining_secs,
          countdown_ends_at = NULL
      WHERE id = v_auction.id;
    ELSE
      UPDATE public.auctions
      SET is_break = true
      WHERE id = v_auction.id;
    END IF;

    INSERT INTO public.audit_logs (
      tournament_id, actor_user_id, actor_role, action, entity_type, entity_id
    ) VALUES (
      v_auction.tournament_id, v_user_id, 'tournament_admin', 'auction.break_started', 'auction', v_auction.id::text
    );

    RETURN jsonb_build_object('is_break', true);
  ELSE
    IF v_auction.status = 'paused' AND v_auction.current_auction_player_id IS NOT NULL THEN
      v_remaining_secs := COALESCE(v_auction.paused_remaining_seconds, v_auction.timer_seconds);
      UPDATE public.auctions
      SET is_break = false,
          status = 'live',
          countdown_ends_at = now() + make_interval(secs => GREATEST(5, v_remaining_secs)),
          paused_remaining_seconds = NULL
      WHERE id = v_auction.id;
    ELSE
      UPDATE public.auctions
      SET is_break = false
      WHERE id = v_auction.id;
    END IF;

    INSERT INTO public.audit_logs (
      tournament_id, actor_user_id, actor_role, action, entity_type, entity_id
    ) VALUES (
      v_auction.tournament_id, v_user_id, 'tournament_admin', 'auction.break_ended', 'auction', v_auction.id::text
    );

    RETURN jsonb_build_object('is_break', false);
  END IF;
END;
$$;
