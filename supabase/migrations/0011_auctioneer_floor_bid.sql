-- ============================================================================
-- TKM LELAM — 0011 Auctioneer Floor Bid RPC (for Verbal/Stage Bids)
-- ============================================================================

CREATE OR REPLACE FUNCTION public.place_auction_bid_by_admin(
  p_auction_id uuid,
  p_team_id uuid,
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

  IF NOT public.is_tournament_admin(v_auction.tournament_id) THEN
    RAISE EXCEPTION 'Only Tournament Admins can place floor bids.';
  END IF;

  IF v_auction.status <> 'live' THEN
    RAISE EXCEPTION 'Auction must be live to record a floor bid.';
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
    AND status <> 'suspended'
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Target team not found or suspended.';
  END IF;

  IF v_auction.current_highest_team_id = v_team.id THEN
    RAISE EXCEPTION 'This team already holds the highest bid.';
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
    v_user_id, p_amount, 'auctioneer'
  )
  RETURNING id INTO v_bid_id;

  v_new_countdown := v_auction.countdown_ends_at;
  IF v_auction.extension_seconds > 0 THEN
    IF v_auction.countdown_ends_at IS NULL OR v_auction.countdown_ends_at - now() < make_interval(secs => v_auction.extension_seconds) THEN
      v_new_countdown := now() + make_interval(secs => GREATEST(10, v_auction.extension_seconds));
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

REVOKE ALL ON FUNCTION public.place_auction_bid_by_admin(uuid, uuid, bigint) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.place_auction_bid_by_admin(uuid, uuid, bigint) TO authenticated;
