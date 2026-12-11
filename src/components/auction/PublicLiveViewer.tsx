'use client';

import * as React from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Radio, Trophy, Gavel, Maximize2, Minimize2, Calendar } from 'lucide-react';
import type { AuctionRow, BidRow, PurchaseRow } from '@/types/database';
import type { LotWithPlayer } from '@/components/auction/AuctioneerConsole';
import { useAuctionRealtime, type AuctionBroadcastEvent } from '@/hooks/useAuctionRealtime';
import { AuctionCountdown } from '@/components/auction/AuctionCountdown';
import { PlayerCard } from '@/components/cards/PlayerCard';
import { PitchGeometryBackdrop } from '@/components/brand/Patterns';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { EmptyState } from '@/components/ui/States';
import { formatCurrencyINR } from '@/lib/utils';
import { auctionOutcomeBanner } from '@/brand/motion';

export interface PublicTeamSummary {
  id: string;
  name: string;
  short_code: string;
  primary_color: string;
  max_squad_size: number;
}

export function PublicLiveViewer({
  tournament,
  initialAuction,
  initialTeams,
  initialLots,
  initialBids,
  initialPurchases,
}: {
  tournament: {
    id: string;
    slug: string;
    name: string;
    season: string;
    venue: string | null;
    auction_date?: string | null;
  };
  initialAuction: AuctionRow | null;
  initialTeams: PublicTeamSummary[];
  initialLots: LotWithPlayer[];
  initialBids: BidRow[];
  initialPurchases: PurchaseRow[];
}) {
  const [auction, setAuction] = React.useState(initialAuction);
  const [teams, setTeams] = React.useState(initialTeams);
  const [lots, setLots] = React.useState(initialLots);
  const [bids, setBids] = React.useState(initialBids);
  const [purchases, setPurchases] = React.useState(initialPurchases);
  const [announcement, setAnnouncement] = React.useState<AuctionBroadcastEvent | null>(null);
  const [isFullscreen, setIsFullscreen] = React.useState(false);
  const [clockOffsetMs, setClockOffsetMs] = React.useState(0);

  React.useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const toggleProjectorMode = async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      // Fullscreen may be blocked in embedded previews; ignore gracefully
    }
  };

  const syncState = React.useCallback(async () => {
    const res = await fetch(`/api/tournaments/${tournament.slug}/auction/state`, {
      cache: 'no-store',
    });
    if (!res.ok) return;
    const json = await res.json();
    if (json.serverNow) {
      setClockOffsetMs(Date.parse(json.serverNow) - Date.now());
    }
    if (json.auction) setAuction(json.auction);
    if (json.teams) setTeams(json.teams);
    if (json.lots) setLots(json.lots);
    if (json.bids) setBids(json.bids);
    if (json.purchases) setPurchases(json.purchases);
  }, [tournament.slug]);

  const handleBroadcast = React.useCallback((ev: AuctionBroadcastEvent) => {
    if (ev.type === 'SOLD' || ev.type === 'UNSOLD') {
      setAnnouncement(ev);
      setTimeout(() => setAnnouncement(null), 4000);
      return;
    }

    if (ev.type === 'BID_PLACED' && ev.price && ev.teamId) {
      setAuction((prev) =>
        prev
          ? {
              ...prev,
              current_highest_bid: ev.price!,
              current_highest_team_id: ev.teamId!,
              countdown_ends_at: ev.countdownEndsAt ?? prev.countdown_ends_at,
            }
          : prev
      );
    } else if (ev.type === 'TIMER_UPDATED') {
      setAuction((prev) =>
        prev
          ? {
              ...prev,
              timer_seconds: ev.timerSeconds ?? prev.timer_seconds,
              countdown_ends_at:
                ev.countdownEndsAt !== undefined
                  ? ev.countdownEndsAt
                  : prev.countdown_ends_at,
              paused_remaining_seconds:
                ev.pausedRemainingSeconds !== undefined
                  ? ev.pausedRemainingSeconds
                  : prev.paused_remaining_seconds,
            }
          : prev
      );
    }
  }, []);

  const { connected } = useAuctionRealtime({
    tournamentId: tournament.id,
    auctionId: auction?.id,
    isLive: auction?.status === 'live',
    onSyncNeeded: syncState,
    onBroadcast: handleBroadcast,
  });

  const currentLot = lots.find((l) => l.id === auction?.current_auction_player_id) ?? null;
  const currentPlayer = currentLot?.players ?? null;
  const highestTeam = teams.find((t) => t.id === auction?.current_highest_team_id) ?? null;
  const recentSold = purchases.slice(0, 6);

  return (
    <div className="space-y-8">
      {/* Projector-Ready Live Broadcast Banner */}
      <section className="relative overflow-hidden rounded-2xl border border-[#292936] bg-[#12121A] p-6 sm:p-8">
        <PitchGeometryBackdrop className="absolute inset-0 h-full w-full opacity-40" />
        <div className="relative z-10 flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2.5">
              <Badge variant={auction?.status === 'live' ? 'live' : 'purple'}>
                {auction?.status === 'live' ? 'LIVE AUCTION' : auction?.status ?? 'SCHEDULED'}
              </Badge>
              <span className="inline-flex items-center gap-1.5 text-xs text-[#9292A3]">
                <Radio className={connected ? 'h-3.5 w-3.5 text-[#27C98A]' : 'h-3.5 w-3.5 text-[#9292A3]'} />
                {connected ? 'Realtime Feed Active' : 'Connecting...'}
              </span>
            </div>
            <h1 className="text-2xl font-bold tracking-tight text-[#F5F5F7] sm:text-4xl">
              {tournament.name} · {tournament.season}
            </h1>
            <p className="text-xs text-[#9292A3] sm:text-sm">
              {tournament.venue ?? 'TKM College of Engineering'}
              {tournament.auction_date && (
                <span className="ml-2 inline-flex items-center gap-1 text-[#A78BFA]">
                  · <Calendar className="h-3.5 w-3.5" /> {new Date(tournament.auction_date).toLocaleString()}
                </span>
              )}
              {' '}· <span className="font-malayalam text-[#D1C4FF]">കളി തുടങ്ങട്ടെ.</span>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={toggleProjectorMode}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#292936] bg-[#0A0A0F] px-3.5 py-2.5 text-xs font-semibold text-[#D1C4FF] hover:border-[#6C4DFF] cursor-pointer"
            >
              {isFullscreen ? (
                <>
                  <Minimize2 className="h-4 w-4" /> Exit Projector
                </>
              ) : (
                <>
                  <Maximize2 className="h-4 w-4" /> Projector Fullscreen
                </>
              )}
            </button>
            <AuctionCountdown
              countdownEndsAt={auction?.countdown_ends_at ?? null}
              pausedRemainingSeconds={auction?.paused_remaining_seconds ?? null}
              status={auction?.status ?? 'not_started'}
              clockOffsetMs={clockOffsetMs}
              className="text-2xl sm:text-3xl px-5 py-3"
            />
          </div>
        </div>
      </section>

      {/* SOLD / UNSOLD Announcement Banner */}
      <AnimatePresence>
        {announcement && (
          <motion.div
            variants={auctionOutcomeBanner}
            initial="hidden"
            animate="visible"
            exit="exit"
            className={
              announcement.type === 'SOLD'
                ? 'rounded-2xl border-2 border-[#27C98A] bg-[#27C98A]/15 p-6 text-center shadow-[0_0_40px_rgba(39,201,138,0.2)]'
                : 'rounded-2xl border-2 border-[#F06464] bg-[#F06464]/15 p-6 text-center'
            }
          >
            <p className="text-xs font-bold uppercase tracking-[0.24em] text-[#D1C4FF]">
              {announcement.type === 'SOLD' ? 'SOLD · OFFICIAL HAMMER' : 'UNSOLD'}
            </p>
            <p className="mt-2 text-2xl font-extrabold text-[#F5F5F7] sm:text-3xl">
              {announcement.playerName}
              {announcement.type === 'SOLD' && announcement.teamName
                ? ` → ${announcement.teamName} (${formatCurrencyINR(announcement.price)})`
                : ''}
            </p>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Center Stage */}
      {currentLot && currentPlayer ? (
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 items-start">
          <div className="lg:col-span-4 flex justify-center">
            <PlayerCard
              size="lg"
              theme="classic_purple"
              interactive={false}
              player={{
                id: currentPlayer.id,
                fullName: currentPlayer.full_name,
                department: currentPlayer.department,
                academicYear: currentPlayer.academic_year,
                jerseyNumber: currentPlayer.jersey_number,
                position: currentPlayer.position,
                basePrice: currentLot.starting_price,
                photoUrl: currentPlayer.photo_cutout_url || currentPlayer.photo_original_url,
                stats: currentPlayer.stats,
                tournamentName: tournament.name,
                status: 'live',
              }}
            />
          </div>

          <div className="lg:col-span-8 space-y-6">
            <Card elevated>
              <CardContent className="p-6 sm:p-8 space-y-6">
                <div>
                  <span className="text-xs font-semibold uppercase tracking-[0.14em] text-[#A78BFA]">
                    Lot #{currentLot.lot_order} · Current Valuation
                  </span>
                  <p className="mt-2 text-5xl font-extrabold tabular-nums tracking-tight text-[#F5F5F7] sm:text-6xl">
                    {auction && auction.current_highest_bid > 0
                      ? formatCurrencyINR(auction.current_highest_bid)
                      : formatCurrencyINR(currentLot.starting_price)}
                  </p>
                </div>

                <div className="rounded-xl border border-[#292936] bg-[#0A0A0F] p-5 flex items-center justify-between">
                  {highestTeam ? (
                    <div className="flex items-center gap-4">
                      <div
                        className="flex h-12 w-12 items-center justify-center rounded-xl text-sm font-bold text-white"
                        style={{ backgroundColor: highestTeam.primary_color }}
                      >
                        {highestTeam.short_code}
                      </div>
                      <div>
                        <p className="text-xs font-semibold uppercase tracking-wider text-[#27C98A]">
                          Highest Bidding Team
                        </p>
                        <p className="text-xl font-bold text-[#F5F5F7]">{highestTeam.name}</p>
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-center gap-3 text-sm text-[#9292A3]">
                      <Gavel className="h-5 w-5 text-[#A78BFA]" />
                      Bidding open at base price {formatCurrencyINR(currentLot.starting_price)}
                    </div>
                  )}
                </div>

                <div className="space-y-2">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-[#D1C4FF]">
                    Live Bid Stream
                  </h3>
                  <div className="divide-y divide-[#292936]/70 rounded-xl border border-[#292936] bg-[#0A0A0F]/70">
                    {bids
                      .filter((b) => b.auction_player_id === currentLot.id)
                      .slice(0, 6)
                      .map((b, i) => {
                        const t = teams.find((x) => x.id === b.team_id);
                        return (
                          <div key={b.id} className="flex items-center justify-between px-4 py-2.5 text-sm">
                            <span className="font-medium text-[#F5F5F7]">
                              {i === 0 ? '★ ' : ''}
                              {t?.name ?? 'Team'}
                            </span>
                            <span className="font-bold tabular-nums text-[#27C98A]">
                              {formatCurrencyINR(b.amount)}
                            </span>
                          </div>
                        );
                      })}
                    {bids.filter((b) => b.auction_player_id === currentLot.id).length === 0 && (
                      <p className="px-4 py-3 text-xs text-[#9292A3]">Awaiting first bid...</p>
                    )}
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      ) : (
        <EmptyState
          icon={<Trophy className="h-5 w-5" />}
          title={auction?.status === 'completed' ? 'Auction Completed' : 'Auction Stage Ready'}
          description="Published lots and live hammer results update automatically in real time."
        />
      )}

      {/* Published Results & Teams */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Recent Confirmed Signings</CardTitle>
          </CardHeader>
          <CardContent className="divide-y divide-[#292936]/70">
            {recentSold.length === 0 ? (
              <p className="text-xs text-[#9292A3]">No confirmed purchases yet.</p>
            ) : (
              recentSold.map((p) => {
                const pl = lots.find((l) => l.player_id === p.player_id)?.players;
                const tm = teams.find((t) => t.id === p.team_id);
                return (
                  <div key={p.id} className="flex items-center justify-between py-2.5 text-xs">
                    <div>
                      <span className="font-semibold text-[#F5F5F7]">{pl?.full_name ?? 'Player'}</span>
                      <span className="ml-2 text-[#9292A3]">→ {tm?.name ?? 'Team'}</span>
                    </div>
                    <span className="font-bold tabular-nums text-[#27C98A]">
                      {formatCurrencyINR(p.purchase_price)}
                    </span>
                  </div>
                );
              })
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Participating Franchises</CardTitle>
          </CardHeader>
          <CardContent className="grid grid-cols-2 gap-3">
            {teams.map((t) => {
              const count = purchases.filter((p) => p.team_id === t.id).length;
              return (
                <div
                  key={t.id}
                  className="flex items-center justify-between rounded-xl border border-[#292936] bg-[#0A0A0F] px-3 py-2.5 text-xs"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className="h-3 w-3 shrink-0 rounded-full"
                      style={{ backgroundColor: t.primary_color }}
                    />
                    <span className="truncate font-semibold text-[#F5F5F7]">{t.name}</span>
                  </div>
                  <span className="shrink-0 tabular-nums text-[#9292A3]">
                    {count}/{t.max_squad_size}
                  </span>
                </div>
              );
            })}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
