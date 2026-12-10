import { Suspense } from 'react';
import Link from 'next/link';
import { SiteHeaderServer } from '@/components/layout/SiteHeaderServer';
import { SiteFooter } from '@/components/layout/SiteFooter';
import { getAuthSessionContext } from '@/lib/auth/session';
import {
  getVerifiedTeamPassFromCookies,
  hashTeamPassToken,
} from '@/lib/auth/team-pass';
import { createSupabasePrivilegedClient } from '@/lib/supabase/admin';
import { createSupabasePublicClient } from '@/lib/supabase/public';
import { TeamOwnerWorkspace } from '@/components/tournament/TeamOwnerWorkspace';
import type { LotWithPlayer } from '@/components/auction/AuctioneerConsole';
import { EmptyState, Skeleton } from '@/components/ui/States';
import { Button } from '@/components/ui/Button';
import type {
  TournamentRow,
  TeamRow,
  AuctionRow,
  BidRow,
  PurchaseRow,
} from '@/types/database';

async function TeamWorkspaceLoader({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const [session, teamPass] = await Promise.all([
    getAuthSessionContext(),
    getVerifiedTeamPassFromCookies(),
  ]);

  if (!session.configured) {
    return (
      <EmptyState
        title="Supabase Not Configured"
        description="Configure Supabase environment variables to access the Team Bidding console."
      />
    );
  }

  const admin = (await createSupabasePrivilegedClient()) ?? createSupabasePublicClient();
  if (!admin) {
    return <EmptyState title="Supabase Client Unavailable" description="Configure Supabase environment variables." />;
  }

  const { data: tournament } = await admin
    .from('tournaments')
    .select('*')
    .eq('slug', slug)
    .maybeSingle();

  if (!tournament || tournament.status === 'suspended') {
    return (
      <EmptyState
        title="Tournament Unavailable"
        description="This tournament does not exist or has been suspended."
        action={<Link href="/tournaments"><Button variant="secondary">Browse Tournaments</Button></Link>}
      />
    );
  }

  let myTeam: TeamRow | null = null;
  let managerName: string | null = null;

  // 1. Passwordless Team Pass Cookie (preferred fast auction desk entry)
  if (teamPass && teamPass.tournamentSlug === slug) {
    const { data: passVerification } = await admin.rpc('verify_team_pass', {
      p_tournament_slug: slug,
      p_team_id: teamPass.teamId,
      p_pass_token_hash: hashTeamPassToken(teamPass.passToken),
    });

    const verified = passVerification as {
      team?: TeamRow;
      manager_name?: string | null;
    } | null;

    if (verified?.team) {
      myTeam = verified.team;
      managerName = verified.manager_name ?? teamPass.managerName;
    }
  }

  // 2. Fallback to authenticated owner account if linked
  if (!myTeam && session.user) {
    const { data: ownedTeam } = await admin
      .from('teams')
      .select('*')
      .eq('tournament_id', tournament.id)
      .eq('owner_user_id', session.user.id)
      .eq('status', 'active')
      .maybeSingle();

    if (ownedTeam) {
      myTeam = ownedTeam as TeamRow;
    }
  }

  if (!myTeam) {
    return (
      <EmptyState
        title="Enter Your Team Code to Bid"
        description="No account is needed to bid at this auction. Enter the single-use invitation code issued by your Tournament Admin to open your team desk."
        action={<Link href="/join"><Button>Enter Team Code (No Account Needed)</Button></Link>}
      />
    );
  }

  const [
    { data: allTeams },
    { data: auction },
    { data: lots },
    { data: bids },
    { data: purchases },
  ] = await Promise.all([
    admin
      .from('teams')
      .select('id, name, short_code, primary_color, remaining_purse, initial_purse')
      .eq('tournament_id', tournament.id),
    admin.from('auctions').select('*').eq('tournament_id', tournament.id).maybeSingle(),
    admin
      .from('auction_players')
      .select('*, players(*)')
      .eq('tournament_id', tournament.id)
      .order('lot_order', { ascending: true }),
    admin
      .from('bids')
      .select('*')
      .eq('tournament_id', tournament.id)
      .order('created_at', { ascending: false })
      .limit(50),
    admin
      .from('purchases')
      .select('*')
      .eq('tournament_id', tournament.id)
      .is('undone_at', null),
  ]);

  return (
    <TeamOwnerWorkspace
      tournament={tournament as TournamentRow}
      initialTeam={myTeam}
      managerName={managerName}
      initialAllTeams={(allTeams as Array<Pick<TeamRow, 'id' | 'name' | 'short_code' | 'primary_color'>>) ?? []}
      initialAuction={(auction as AuctionRow | null) ?? null}
      initialLots={(lots as unknown as LotWithPlayer[]) ?? []}
      initialBids={(bids as BidRow[]) ?? []}
      initialPurchases={(purchases as PurchaseRow[]) ?? []}
    />
  );
}

export default function TeamOwnerPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  return (
    <div className="flex min-h-screen flex-col bg-[#0A0A0F]">
      <SiteHeaderServer />
      <main id="main-content" className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6 lg:px-8">
        <Suspense fallback={<Skeleton className="h-[500px] w-full" />}>
          <TeamWorkspaceLoader params={params} />
        </Suspense>
      </main>
      <SiteFooter />
    </div>
  );
}
