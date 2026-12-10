import { Suspense } from 'react';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { SiteHeaderServer } from '@/components/layout/SiteHeaderServer';
import { SiteFooter } from '@/components/layout/SiteFooter';
import { getAuthSessionContext, verifyTournamentAdminAccess } from '@/lib/auth/session';
import { createSupabasePrivilegedClient } from '@/lib/supabase/admin';
import { getBgRemovalConfig, getBackblazeB2Config } from '@/lib/env';
import {
  TournamentAdminWorkspace,
  type JoinCodeSummary,
} from '@/components/tournament/TournamentAdminWorkspace';
import type { LotWithPlayer } from '@/components/auction/AuctioneerConsole';
import { EmptyState, Skeleton } from '@/components/ui/States';
import { Button } from '@/components/ui/Button';
import type {
  TournamentRow,
  TeamRow,
  PlayerRow,
  PlayerCardRow,
  AuctionRow,
  BidRow,
  PurchaseRow,
} from '@/types/database';

async function AdminWorkspaceLoader({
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
        description="Configure Supabase environment variables to access the Tournament Admin workspace."
      />
    );
  }
  if (!session.user) {
    redirect(`/login?next=/tournament/${slug}/admin`);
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

  if (!tournament) {
    return (
      <EmptyState
        title="Tournament Not Found"
        description={`No tournament exists with slug "${slug}".`}
        action={<Link href="/dashboard"><Button variant="secondary">Back to Dashboard</Button></Link>}
      />
    );
  }

  const access = await verifyTournamentAdminAccess(tournament.id);
  if (!access.allowed) {
    return (
      <EmptyState
        title="Access Denied"
        description="You are not assigned as an administrator for this tournament. Cross-tournament access is strictly isolated."
        action={<Link href="/dashboard"><Button variant="secondary">Back to Dashboard</Button></Link>}
      />
    );
  }

  const [
    { data: teams },
    { data: joinCodes },
    { data: players },
    { data: playerCards },
    { data: auction },
    { data: lots },
    { data: bids },
    { data: purchases },
  ] = await Promise.all([
    admin.from('teams').select('*').eq('tournament_id', tournament.id).order('name'),
    admin
      .from('team_join_codes')
      .select('id, team_id, code_prefix, expires_at, used_count, revoked_at, created_at')
      .eq('tournament_id', tournament.id)
      .order('created_at', { ascending: false }),
    admin.from('players').select('*').eq('tournament_id', tournament.id).order('created_at', { ascending: false }),
    admin.from('player_cards').select('*').eq('tournament_id', tournament.id),
    admin.from('auctions').select('*').eq('tournament_id', tournament.id).maybeSingle(),
    admin.from('auction_players').select('*, players(*)').eq('tournament_id', tournament.id).order('lot_order', { ascending: true }),
    admin.from('bids').select('*').eq('tournament_id', tournament.id).order('created_at', { ascending: false }).limit(100),
    admin.from('purchases').select('*').eq('tournament_id', tournament.id).is('undone_at', null).order('purchased_at', { ascending: false }),
  ]);

  return (
    <TournamentAdminWorkspace
      tournament={tournament as TournamentRow}
      teams={(teams as TeamRow[]) ?? []}
      joinCodes={(joinCodes as JoinCodeSummary[]) ?? []}
      players={(players as PlayerRow[]) ?? []}
      playerCards={(playerCards as PlayerCardRow[]) ?? []}
      auction={(auction as AuctionRow | null) ?? null}
      lots={(lots as unknown as LotWithPlayer[]) ?? []}
      bids={(bids as BidRow[]) ?? []}
      purchases={(purchases as PurchaseRow[]) ?? []}
      bgRemovalProvider={getBgRemovalConfig().provider}
      storageProvider={getBackblazeB2Config().configured ? `Backblaze B2 (${getBackblazeB2Config().bucketName})` : `Backblaze B2 (${getBackblazeB2Config().bucketName} — keys pending)`}
    />
  );
}

export default function TournamentAdminPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  return (
    <div className="flex min-h-screen flex-col bg-[#0A0A0F]">
      <SiteHeaderServer />
      <main id="main-content" className="mx-auto w-full max-w-7xl flex-1 px-4 py-8 sm:px-6 lg:px-8">
        <Suspense fallback={<Skeleton className="h-[520px] w-full" />}>
          <AdminWorkspaceLoader params={params} />
        </Suspense>
      </main>
      <SiteFooter />
    </div>
  );
}
