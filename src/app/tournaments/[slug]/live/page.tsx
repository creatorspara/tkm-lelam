import { Suspense } from 'react';
import Link from 'next/link';
import { SiteHeaderServer } from '@/components/layout/SiteHeaderServer';
import { SiteFooter } from '@/components/layout/SiteFooter';
import { createSupabasePublicClient } from '@/lib/supabase/public';
import { PublicLiveViewer, type PublicTeamSummary } from '@/components/auction/PublicLiveViewer';
import type { LotWithPlayer } from '@/components/auction/AuctioneerConsole';
import { EmptyState, Skeleton } from '@/components/ui/States';
import { Button } from '@/components/ui/Button';
import type { AuctionRow, BidRow, PurchaseRow } from '@/types/database';

async function LiveViewerLoader({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const supabase = createSupabasePublicClient();
  if (!supabase) {
    return (
      <EmptyState
        title="Live Auction Feed Ready"
        description="Configure Supabase environment variables to connect this live auction room to PostgreSQL and Supabase Realtime."
        action={<Link href="/tournaments"><Button variant="secondary">Browse Tournaments</Button></Link>}
      />
    );
  }

  const { data: tournament } = await supabase
    .from('tournaments')
    .select('id, slug, name, season, venue, auction_date, publication_status, status')
    .eq('slug', slug)
    .maybeSingle();

  if (!tournament || tournament.publication_status !== 'published' || tournament.status === 'suspended') {
    return (
      <EmptyState
        title="Public Broadcast Unavailable"
        description="This tournament is not currently published or has been suspended."
        action={<Link href="/tournaments"><Button variant="secondary">View Published Tournaments</Button></Link>}
      />
    );
  }

  const [
    { data: auction },
    { data: teams },
    { data: lots },
    { data: bids },
    { data: purchases },
  ] = await Promise.all([
    supabase.from('auctions').select('*').eq('tournament_id', tournament.id).maybeSingle(),
    supabase
      .from('teams')
      .select('id, name, short_code, primary_color, max_squad_size')
      .eq('tournament_id', tournament.id)
      .order('name'),
    supabase
      .from('auction_players')
      .select('*, players(*)')
      .eq('tournament_id', tournament.id)
      .order('lot_order', { ascending: true }),
    supabase
      .from('bids')
      .select('id, auction_id, tournament_id, auction_player_id, player_id, team_id, bidder_user_id, amount, bid_source, created_at')
      .eq('tournament_id', tournament.id)
      .order('created_at', { ascending: false })
      .limit(25),
    supabase
      .from('purchases')
      .select('id, auction_id, tournament_id, auction_player_id, player_id, team_id, purchase_price, purchased_at, undone_at, undone_by')
      .eq('tournament_id', tournament.id)
      .is('undone_at', null)
      .order('purchased_at', { ascending: false }),
  ]);

  return (
    <PublicLiveViewer
      tournament={tournament}
      initialAuction={(auction as AuctionRow | null) ?? null}
      initialTeams={(teams as PublicTeamSummary[]) ?? []}
      initialLots={(lots as unknown as LotWithPlayer[]) ?? []}
      initialBids={(bids as BidRow[]) ?? []}
      initialPurchases={(purchases as PurchaseRow[]) ?? []}
    />
  );
}

export default function PublicLiveAuctionPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  return (
    <div className="flex min-h-screen flex-col bg-[#0A0A0F]">
      <SiteHeaderServer />
      <main id="main-content" className="mx-auto w-full max-w-7xl flex-1 px-4 py-8 sm:px-6 lg:px-8">
        <Suspense fallback={<Skeleton className="h-[540px] w-full" />}>
          <LiveViewerLoader params={params} />
        </Suspense>
      </main>
      <SiteFooter />
    </div>
  );
}
