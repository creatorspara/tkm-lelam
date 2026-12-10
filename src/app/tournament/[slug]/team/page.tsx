import { Suspense } from 'react';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { SiteHeaderServer } from '@/components/layout/SiteHeaderServer';
import { SiteFooter } from '@/components/layout/SiteFooter';
import { getAuthSessionContext } from '@/lib/auth/session';
import { createSupabasePrivilegedClient } from '@/lib/supabase/admin';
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
  const session = await getAuthSessionContext();
  if (!session.configured) {
    return (
      <EmptyState
        title="Supabase Not Configured"
        description="Configure Supabase environment variables to access the Team Owner console."
      />
    );
  }
  if (!session.user) {
    redirect(`/login?next=/tournament/${slug}/team`);
  }

  const admin = await createSupabasePrivilegedClient();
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
        action={<Link href="/dashboard"><Button variant="secondary">Back to Dashboard</Button></Link>}
      />
    );
  }

  const { data: myTeam } = await admin
    .from('teams')
    .select('*')
    .eq('tournament_id', tournament.id)
    .eq('owner_user_id', session.user.id)
    .eq('status', 'active')
    .maybeSingle();

  if (!myTeam) {
    return (
      <EmptyState
        title="No Active Team Owned in This Tournament"
        description="Claim your franchise using a single-use invitation code from the Tournament Admin."
        action={<Link href="/join"><Button>Claim Team Code</Button></Link>}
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
      .select('id, name, short_code, primary_color')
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
      initialTeam={myTeam as TeamRow}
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
