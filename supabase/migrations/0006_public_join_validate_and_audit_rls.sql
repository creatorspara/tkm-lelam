-- ============================================================================
-- TKM LELAM — 0006 Safe Join Code Validation RPC & Authenticated Audit Insert
-- ============================================================================

-- Allow authenticated Super Admins and Tournament Admins to record audit logs
CREATE POLICY audit_logs_insert_admins ON public.audit_logs
  FOR INSERT
  WITH CHECK (
    public.is_super_admin()
    OR (tournament_id IS NOT NULL AND public.is_tournament_admin(tournament_id))
  );

-- Safe read-only validation RPC for one-time join codes (returns no private owner data)
CREATE OR REPLACE FUNCTION public.validate_team_join_code(p_code_hash text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_code public.team_join_codes%ROWTYPE;
  v_team public.teams%ROWTYPE;
  v_tournament public.tournaments%ROWTYPE;
BEGIN
  SELECT * INTO v_code
  FROM public.team_join_codes
  WHERE code_hash = p_code_hash
  LIMIT 1;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('valid', false, 'status', 404, 'error', 'Invalid invitation code.');
  END IF;

  IF v_code.revoked_at IS NOT NULL THEN
    RETURN jsonb_build_object('valid', false, 'status', 410, 'error', 'This invitation code has been revoked.');
  END IF;

  IF v_code.used_count >= v_code.max_uses OR v_code.consumed_at IS NOT NULL THEN
    RETURN jsonb_build_object('valid', false, 'status', 410, 'error', 'This invitation code has already been consumed.');
  END IF;

  IF v_code.expires_at < now() THEN
    RETURN jsonb_build_object('valid', false, 'status', 410, 'error', 'This invitation code has expired.');
  END IF;

  SELECT * INTO v_tournament
  FROM public.tournaments
  WHERE id = v_code.tournament_id;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('valid', false, 'status', 404, 'error', 'Associated tournament not found.');
  END IF;

  IF v_tournament.status = 'suspended' THEN
    RETURN jsonb_build_object('valid', false, 'status', 403, 'error', 'This tournament is currently suspended.');
  END IF;

  SELECT * INTO v_team
  FROM public.teams
  WHERE id = v_code.team_id;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('valid', false, 'status', 404, 'error', 'Associated team not found.');
  END IF;

  IF v_team.owner_user_id IS NOT NULL OR v_team.status <> 'unclaimed' THEN
    RETURN jsonb_build_object('valid', false, 'status', 409, 'error', 'This team already has an active owner.');
  END IF;

  RETURN jsonb_build_object(
    'valid', true,
    'expiresAt', v_code.expires_at,
    'tournament', jsonb_build_object(
      'id', v_tournament.id,
      'slug', v_tournament.slug,
      'name', v_tournament.name,
      'season', v_tournament.season
    ),
    'team', jsonb_build_object(
      'id', v_team.id,
      'name', v_team.name,
      'shortCode', v_team.short_code,
      'primaryColor', v_team.primary_color,
      'initialPurse', v_team.initial_purse,
      'maxSquadSize', v_team.max_squad_size
    )
  );
END;
$$;

REVOKE ALL ON FUNCTION public.validate_team_join_code(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.validate_team_join_code(text) TO anon, authenticated;
