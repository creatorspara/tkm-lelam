-- ============================================================================
-- TKM LELAM — 0002 Atomic RPCs for Team Claiming & Live Auction Engine
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. ATOMIC TEAM CLAIM WITH ONE-TIME JOIN CODE
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.claim_team_with_code(p_code_hash text)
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
  v_existing_owned uuid;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required to claim a team.';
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
    RAISE EXCEPTION 'This team already has an active owner.';
  END IF;

  -- Ensure user does not already own another team in the same tournament
  SELECT id INTO v_existing_owned
  FROM public.teams
  WHERE tournament_id = v_code.tournament_id
    AND owner_user_id = v_user_id
  LIMIT 1;

  IF v_existing_owned IS NOT NULL THEN
    RAISE EXCEPTION 'You already own a team in this tournament.';
  END IF;

  -- Atomically consume code and assign team owner
  UPDATE public.team_join_codes
  SET used_count = 1,
      consumed_at = now(),
      consumed_by = v_user_id
  WHERE id = v_code.id;

  UPDATE public.teams
  SET owner_user_id = v_user_id,
      status = 'active'
  WHERE id = v_team.id;

  INSERT INTO public.team_members (tournament_id, team_id, user_id, role, is_active)
  VALUES (v_code.tournament_id, v_team.id, v_user_id, 'owner', true)
  ON CONFLICT (team_id, user_id)
  DO UPDATE SET is_active = true, revoked_at = NULL, role = 'owner';

  INSERT INTO public.audit_logs (tournament_id, actor_user_id, actor_role, action, entity_type, entity_id, metadata)
  VALUES (
    v_code.tournament_id,
    v_user_id,
    'team_owner',
    'team.claimed_via_code',
    'team',
    v_team.id::text,
    jsonb_build_object('code_id', v_code.id, 'team_name', v_team.name)
  );

  RETURN jsonb_build_object(
    'tournament_id', v_tournament.id,
    'tournament_slug', v_tournament.slug,
    'team_id', v_team.id,
    'team_name', v_team.name
  );
END;
$$;

-- ----------------------------------------------------------------------------
-- 2. ATOMIC PLACE AUCTION BID
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.place_auction_bid(p_auction_id uuid, p_amount bigint)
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
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required to place bids.';
  END IF;

  -- Lock auction row to serialize concurrent bids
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

  -- Lock active lot
  SELECT * INTO v_lot
  FROM public.auction_players
  WHERE id = v_auction.current_auction_player_id
  FOR UPDATE;

  IF NOT FOUND OR v_lot.status <> 'live' THEN
    RAISE EXCEPTION 'Current player lot is no longer accepting bids.';
  END IF;

  -- Resolve caller's active team in this tournament
  SELECT * INTO v_team
  FROM public.teams
  WHERE tournament_id = v_auction.tournament_id
    AND owner_user_id = v_user_id
    AND status = 'active'
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Only an active Team Owner in this tournament can place bids.';
  END IF;

  IF v_auction.current_highest_team_id = v_team.id THEN
    RAISE EXCEPTION 'Your team already holds the highest bid.';
  END IF;

  -- Validate minimum valid bid
  IF v_auction.current_highest_team_id IS NULL THEN
    v_required_min_amount := GREATEST(v_lot.starting_price, 0);
  ELSE
    v_required_min_amount := v_auction.current_highest_bid + v_auction.bid_increment_default;
  END IF;

  IF p_amount < v_required_min_amount THEN
    RAISE EXCEPTION 'Bid must be at least %.', v_required_min_amount;
  END IF;

  -- Validate team purse
  IF v_team.remaining_purse < p_amount THEN
    RAISE EXCEPTION 'Insufficient team purse remaining (% available).', v_team.remaining_purse;
  END IF;

  -- Validate squad capacity
  SELECT COUNT(*) INTO v_squad_count
  FROM public.purchases
  WHERE team_id = v_team.id
    AND undone_at IS NULL;

  IF v_squad_count >= v_team.max_squad_size THEN
    RAISE EXCEPTION 'Team has already reached maximum squad size (%).', v_team.max_squad_size;
  END IF;

  -- Insert immutable bid record
  INSERT INTO public.bids (
    auction_id,
    tournament_id,
    auction_player_id,
    player_id,
    team_id,
    bidder_user_id,
    amount,
    bid_source
  ) VALUES (
    v_auction.id,
    v_auction.tournament_id,
    v_lot.id,
    v_lot.player_id,
    v_team.id,
    v_user_id,
    p_amount,
    'owner'
  )
  RETURNING id INTO v_bid_id;

  -- Extend countdown if within late-bid extension window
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
    'amount', p_amount,
    'team_id', v_team.id,
    'team_name', v_team.name,
    'countdown_ends_at', v_new_countdown
  );
END;
$$;

-- ----------------------------------------------------------------------------
-- 3. ATOMIC MARK PLAYER SOLD
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.mark_player_sold(p_auction_id uuid)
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
  v_purchase_id uuid;
BEGIN
  SELECT * INTO v_auction
  FROM public.auctions
  WHERE id = p_auction_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Auction not found.';
  END IF;

  IF NOT public.is_tournament_admin(v_auction.tournament_id) THEN
    RAISE EXCEPTION 'Only Tournament Admins can mark a player sold.';
  END IF;

  IF v_auction.current_auction_player_id IS NULL THEN
    RAISE EXCEPTION 'No active player lot on the block.';
  END IF;

  IF v_auction.current_highest_team_id IS NULL OR v_auction.current_highest_bid <= 0 THEN
    RAISE EXCEPTION 'Cannot mark player sold without an active winning bid.';
  END IF;

  SELECT * INTO v_lot
  FROM public.auction_players
  WHERE id = v_auction.current_auction_player_id
  FOR UPDATE;

  IF NOT FOUND OR v_lot.status <> 'live' THEN
    RAISE EXCEPTION 'Current lot is not live.';
  END IF;

  SELECT * INTO v_team
  FROM public.teams
  WHERE id = v_auction.current_highest_team_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Winning team not found.';
  END IF;

  IF v_team.remaining_purse < v_auction.current_highest_bid THEN
    RAISE EXCEPTION 'Winning team no longer has sufficient purse.';
  END IF;

  -- Deduct team purse
  UPDATE public.teams
  SET remaining_purse = remaining_purse - v_auction.current_highest_bid
  WHERE id = v_team.id;

  -- Record purchase (unique index prevents duplicate active purchase for same player)
  INSERT INTO public.purchases (
    auction_id,
    tournament_id,
    auction_player_id,
    player_id,
    team_id,
    purchase_price
  ) VALUES (
    v_auction.id,
    v_auction.tournament_id,
    v_lot.id,
    v_lot.player_id,
    v_team.id,
    v_auction.current_highest_bid
  )
  RETURNING id INTO v_purchase_id;

  -- Update lot & player
  UPDATE public.auction_players
  SET status = 'sold',
      final_price = v_auction.current_highest_bid,
      winning_team_id = v_team.id,
      resolved_at = now()
  WHERE id = v_lot.id;

  UPDATE public.players
  SET auction_status = 'sold',
      sold_to_team_id = v_team.id,
      sold_price = v_auction.current_highest_bid
  WHERE id = v_lot.player_id;

  -- Reset current auction slot for next player
  UPDATE public.auctions
  SET current_auction_player_id = NULL,
      current_highest_bid = 0,
      current_highest_team_id = NULL,
      countdown_ends_at = NULL,
      paused_remaining_seconds = NULL
  WHERE id = v_auction.id;

  INSERT INTO public.audit_logs (tournament_id, actor_user_id, actor_role, action, entity_type, entity_id, metadata)
  VALUES (
    v_auction.tournament_id,
    v_user_id,
    'tournament_admin',
    'auction.player_sold',
    'purchase',
    v_purchase_id::text,
    jsonb_build_object(
      'player_id', v_lot.player_id,
      'team_id', v_team.id,
      'team_name', v_team.name,
      'price', v_auction.current_highest_bid
    )
  );

  RETURN jsonb_build_object(
    'purchase_id', v_purchase_id,
    'player_id', v_lot.player_id,
    'team_id', v_team.id,
    'team_name', v_team.name,
    'price', v_auction.current_highest_bid
  );
END;
$$;

-- ----------------------------------------------------------------------------
-- 4. ATOMIC MARK PLAYER UNSOLD
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.mark_player_unsold(p_auction_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id uuid := auth.uid();
  v_auction public.auctions%ROWTYPE;
  v_lot public.auction_players%ROWTYPE;
BEGIN
  SELECT * INTO v_auction
  FROM public.auctions
  WHERE id = p_auction_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Auction not found.';
  END IF;

  IF NOT public.is_tournament_admin(v_auction.tournament_id) THEN
    RAISE EXCEPTION 'Only Tournament Admins can mark a player unsold.';
  END IF;

  IF v_auction.current_auction_player_id IS NULL THEN
    RAISE EXCEPTION 'No active player lot on the block.';
  END IF;

  SELECT * INTO v_lot
  FROM public.auction_players
  WHERE id = v_auction.current_auction_player_id
  FOR UPDATE;

  UPDATE public.auction_players
  SET status = 'unsold',
      resolved_at = now()
  WHERE id = v_lot.id;

  UPDATE public.players
  SET auction_status = 'unsold',
      sold_to_team_id = NULL,
      sold_price = NULL
  WHERE id = v_lot.player_id;

  UPDATE public.auctions
  SET current_auction_player_id = NULL,
      current_highest_bid = 0,
      current_highest_team_id = NULL,
      countdown_ends_at = NULL,
      paused_remaining_seconds = NULL
  WHERE id = v_auction.id;

  INSERT INTO public.audit_logs (tournament_id, actor_user_id, actor_role, action, entity_type, entity_id, metadata)
  VALUES (
    v_auction.tournament_id,
    v_user_id,
    'tournament_admin',
    'auction.player_unsold',
    'auction_player',
    v_lot.id::text,
    jsonb_build_object('player_id', v_lot.player_id)
  );

  RETURN jsonb_build_object('player_id', v_lot.player_id, 'status', 'unsold');
END;
$$;

-- ----------------------------------------------------------------------------
-- 5. ATOMIC UNDO LAST AUCTION TRANSACTION
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.undo_last_auction_transaction(p_auction_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id uuid := auth.uid();
  v_auction public.auctions%ROWTYPE;
  v_purchase public.purchases%ROWTYPE;
BEGIN
  SELECT * INTO v_auction
  FROM public.auctions
  WHERE id = p_auction_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Auction not found.';
  END IF;

  IF NOT public.is_tournament_admin(v_auction.tournament_id) THEN
    RAISE EXCEPTION 'Only Tournament Admins can undo transactions.';
  END IF;

  SELECT * INTO v_purchase
  FROM public.purchases
  WHERE auction_id = p_auction_id
    AND undone_at IS NULL
  ORDER BY purchased_at DESC
  LIMIT 1
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'No active purchase transaction available to undo.';
  END IF;

  -- Refund purse
  UPDATE public.teams
  SET remaining_purse = remaining_purse + v_purchase.purchase_price
  WHERE id = v_purchase.team_id;

  -- Mark purchase undone (preserve immutable history)
  UPDATE public.purchases
  SET undone_at = now(),
      undone_by = v_user_id
  WHERE id = v_purchase.id;

  -- Return player & lot back to pool
  UPDATE public.players
  SET auction_status = 'in_pool',
      sold_to_team_id = NULL,
      sold_price = NULL
  WHERE id = v_purchase.player_id;

  UPDATE public.auction_players
  SET status = 'queued',
      final_price = NULL,
      winning_team_id = NULL,
      resolved_at = NULL
  WHERE id = v_purchase.auction_player_id;

  INSERT INTO public.audit_logs (tournament_id, actor_user_id, actor_role, action, entity_type, entity_id, metadata)
  VALUES (
    v_auction.tournament_id,
    v_user_id,
    'tournament_admin',
    'auction.transaction_undone',
    'purchase',
    v_purchase.id::text,
    jsonb_build_object(
      'player_id', v_purchase.player_id,
      'team_id', v_purchase.team_id,
      'refunded_amount', v_purchase.purchase_price
    )
  );

  RETURN jsonb_build_object(
    'undone_purchase_id', v_purchase.id,
    'player_id', v_purchase.player_id,
    'refunded_amount', v_purchase.purchase_price
  );
END;
$$;
