-- ============================================================================
-- TKM LELAM — 0005 Security Hardening for Function Search Path & RPC Grants
-- ============================================================================

ALTER FUNCTION public.set_updated_at() SET search_path = public;

REVOKE ALL ON FUNCTION public.claim_team_with_code(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.claim_team_with_code(text) TO authenticated;

REVOKE ALL ON FUNCTION public.place_auction_bid(uuid, bigint) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.place_auction_bid(uuid, bigint) TO authenticated;

REVOKE ALL ON FUNCTION public.mark_player_sold(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.mark_player_sold(uuid) TO authenticated;

REVOKE ALL ON FUNCTION public.mark_player_unsold(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.mark_player_unsold(uuid) TO authenticated;

REVOKE ALL ON FUNCTION public.undo_last_auction_transaction(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.undo_last_auction_transaction(uuid) TO authenticated;

REVOKE ALL ON FUNCTION public.control_auction(uuid, text, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.control_auction(uuid, text, uuid) TO authenticated;
