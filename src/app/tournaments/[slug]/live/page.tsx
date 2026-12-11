import { Suspense } from 'react';
import Link from 'next/link';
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
      <div className="flex min-h-dvh items-center justify-center p-6">
        <EmptyState
          title="Live Auction Feed Ready"
          description="Configure Supabase environment variables to connect this live auction room to PostgreSQL and Supabase Realtime."
          action={<Link href="/tournaments"><Button variant="secondary">Browse Tournaments</Button></Link>}
        />
      </div>
    );
  }

  const { data: tournament } = await supabase
    .from('tournaments')
    .select('id, slug, name, season, venue, auction_date, stage_music_url, publication_status, status')
    .eq('slug', slug)
    .maybeSingle();

  if (!tournament || tournament.publication_status !== 'published' || tournament.status === 'suspended') {
    return (
      <div className="flex min-h-dvh items-center justify-center p-6">
        <EmptyState
          title="Public Broadcast Unavailable"
          description="This tournament is not currently published or has been suspended."
          action={<Link href="/tournaments"><Button variant="secondary">View Published Tournaments</Button></Link>}
        />
      </div>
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
      .select('id, name, short_code, primary_color, max_squad_size, initial_purse, remaining_purse')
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
    <main id="main-content" className="min-h-dvh lg:h-dvh lg:overflow-hidden bg-[#0A0A0F] text-[#F5F5F7]">
      <Suspense fallback={<Skeleton className="h-dvh w-full rounded-none" />}>
        <LiveViewerLoader params={params} />
      </Suspense>
    </main>
  );
}
