import { NextResponse, type NextRequest } from 'next/server';
import { createSupabasePrivilegedClient } from '@/lib/supabase/admin';
import { createSupabasePublicClient } from '@/lib/supabase/public';
import { getAuthSessionContext, verifyTournamentAdminAccess } from '@/lib/auth/session';
import { getVerifiedTeamPassFromCookies } from '@/lib/auth/team-pass';

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ slug: string }> }
) {
  const { slug } = await context.params;
  const admin = (await createSupabasePrivilegedClient()) ?? createSupabasePublicClient();
  if (!admin) {
    return NextResponse.json({ error: 'Supabase not configured.' }, { status: 503 });
  }

  const { data: tournament } = await admin
    .from('tournaments')
    .select(
      'id, slug, name, season, venue, stage_music_url, default_purse, max_squad_size, min_squad_size, base_price_default, bid_increment_rules, countdown_seconds, extend_on_late_bid_seconds, publication_status, status'
    )
    .eq('slug', slug)
    .maybeSingle();

  if (!tournament || tournament.status === 'suspended') {
    return NextResponse.json({ error: 'Tournament unavailable.' }, { status: 404 });
  }

  const [session, teamPass] = await Promise.all([
    getAuthSessionContext(),
    getVerifiedTeamPassFromCookies(),
  ]);
  const passTeamId =
    teamPass && teamPass.tournamentSlug === slug ? teamPass.teamId : null;
  const adminCheck = session.user
    ? await verifyTournamentAdminAccess(tournament.id)
    : { allowed: false };

  if (tournament.publication_status !== 'published' && !adminCheck.allowed) {
    // Allow team owner or guest Team Pass holder of that tournament even if draft
    let isTeamOwnerInTournament = Boolean(passTeamId);
    if (!isTeamOwnerInTournament && session.user) {
      const { data: ownTeam } = await admin
        .from('teams')
        .select('id')
        .eq('tournament_id', tournament.id)
        .eq('owner_user_id', session.user.id)
        .maybeSingle();
      isTeamOwnerInTournament = Boolean(ownTeam);
    }
    if (!isTeamOwnerInTournament) {
      return NextResponse.json({ error: 'Tournament is not published.' }, { status: 403 });
    }
  }

  const [
    { data: auction },
    { data: teams },
    { data: lots },
    { data: bids },
    { data: purchases },
  ] = await Promise.all([
    admin.from('auctions').select('*').eq('tournament_id', tournament.id).maybeSingle(),
    admin
      .from('teams')
      .select('id, name, short_code, logo_url, primary_color, initial_purse, remaining_purse, max_squad_size, owner_user_id, status')
      .eq('tournament_id', tournament.id)
      .order('name'),
    admin
      .from('auction_players')
      .select('*, players(*)')
      .eq('tournament_id', tournament.id)
      .order('lot_order', { ascending: true }),
    admin
      .from('bids')
      .select('id, auction_player_id, player_id, team_id, amount, created_at')
      .eq('tournament_id', tournament.id)
      .order('created_at', { ascending: false })
      .limit(30),
    admin
      .from('purchases')
      .select('id, player_id, team_id, purchase_price, purchased_at')
      .eq('tournament_id', tournament.id)
      .is('undone_at', null)
      .order('purchased_at', { ascending: false }),
  ]);

  // Sanitize teams for public viewers (never leak owner_user_id; purse only visible to participants/admins)
  const myTeamId =
    passTeamId ??
    (session.user
      ? (teams ?? []).find((t) => t.owner_user_id === session.user?.id)?.id ?? null
      : null);
  const canSeeFinancials = adminCheck.allowed || Boolean(myTeamId);

  const sanitizedTeams = (teams ?? []).map((t) => ({
    id: t.id,
    name: t.name,
    short_code: t.short_code,
    logo_url: t.logo_url,
    primary_color: t.primary_color,
    max_squad_size: t.max_squad_size,
    status: t.status,
    initial_purse: canSeeFinancials ? t.initial_purse : null,
    remaining_purse: canSeeFinancials || t.id === myTeamId ? t.remaining_purse : null,
    is_my_team: t.id === myTeamId,
  }));

  return NextResponse.json({
    serverNow: new Date().toISOString(),
    tournament,
    auction,
    teams: sanitizedTeams,
    lots: lots ?? [],
    bids: bids ?? [],
    purchases: purchases ?? [],
    myTeamId,
  });
}
