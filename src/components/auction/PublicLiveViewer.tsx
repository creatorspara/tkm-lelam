'use client';

import * as React from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Radio,
  Trophy,
  Gavel,
  Maximize2,
  Minimize2,
  Calendar,
  Volume2,
  VolumeX,
  SlidersHorizontal,
  Megaphone,
} from 'lucide-react';
import type { AuctionRow, BidRow, PurchaseRow } from '@/types/database';
import type { LotWithPlayer } from '@/components/auction/AuctioneerConsole';
import { useAuctionRealtime, type AuctionBroadcastEvent } from '@/hooks/useAuctionRealtime';
import { AuctionCountdown } from '@/components/auction/AuctionCountdown';
import { AuctionLivePopup, type LivePopupNotice } from '@/components/auction/AuctionLivePopup';
import { playAuctionTone } from '@/lib/utils/auction-sound';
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
  const [popupNotice, setPopupNotice] = React.useState<LivePopupNotice | null>(null);
  const [isFullscreen, setIsFullscreen] = React.useState(false);
  const [clockOffsetMs, setClockOffsetMs] = React.useState(0);
  const [stageFocusMode, setStageFocusMode] = React.useState(false);
  const [showBidStream, setShowBidStream] = React.useState(true);
  const [showRecentResults, setShowRecentResults] = React.useState(true);
  const [soundEnabled, setSoundEnabled] = React.useState(true);
  const [showOptionsBar, setShowOptionsBar] = React.useState(false);
  const [stageTicker, setStageTicker] = React.useState('');

  const popupTimerRef = React.useRef<number | null>(null);
  const lastBidSignatureRef = React.useRef<string>(
    `${initialAuction?.current_highest_bid ?? 0}:${initialAuction?.current_highest_team_id ?? ''}`
  );
  const lastCountdownRef = React.useRef<string | null>(initialAuction?.countdown_ends_at ?? null);

  const showPopup = React.useCallback((notice: LivePopupNotice, durationMs = 3800) => {
    setPopupNotice(notice);
    if (popupTimerRef.current) window.clearTimeout(popupTimerRef.current);
    popupTimerRef.current = window.setTimeout(() => {
      setPopupNotice(null);
    }, durationMs);
  }, []);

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
    const nextTeams: PublicTeamSummary[] = json.teams ?? teams;
    if (json.auction) {
      const nextA = json.auction as AuctionRow;
      const sig = `${nextA.current_highest_bid}:${nextA.current_highest_team_id ?? ''}`;
      if (nextA.current_highest_bid > 0 && nextA.current_highest_team_id && sig !== lastBidSignatureRef.current) {
        const prevEnds = lastCountdownRef.current ? Date.parse(lastCountdownRef.current) : 0;
        const nextEnds = nextA.countdown_ends_at ? Date.parse(nextA.countdown_ends_at) : 0;
        const extended = prevEnds > 0 && nextEnds > prevEnds + 1500;
        lastBidSignatureRef.current = sig;
        const tm = nextTeams.find((t) => t.id === nextA.current_highest_team_id);
        if (tm) {
          if (soundEnabled) playAuctionTone('bid');
          showPopup({
            id: `bid-${sig}-${Date.now()}`,
            kind: 'highest_bid',
            teamName: tm.name,
            teamShortCode: tm.short_code,
            teamColor: tm.primary_color,
            amount: nextA.current_highest_bid,
            extendedLabel: extended ? 'Timer Extended' : undefined,
          });
        }
      }
      lastCountdownRef.current = nextA.countdown_ends_at;
      setAuction(nextA);
    }
    if (json.teams) setTeams(json.teams);
    if (json.lots) setLots(json.lots);
    if (json.bids) setBids(json.bids);
    if (json.purchases) setPurchases(json.purchases);
  }, [tournament.slug, teams, soundEnabled, showPopup]);

  const handleBroadcast = React.useCallback(
    (ev: AuctionBroadcastEvent) => {
      if (ev.type === 'SOLD' || ev.type === 'UNSOLD') {
        if (soundEnabled) playAuctionTone(ev.type === 'SOLD' ? 'sold' : 'unsold');
        setAnnouncement(ev);
        setTimeout(() => setAnnouncement(null), 4000);
        return;
      }

      if (ev.type === 'STAGE_MESSAGE' && ev.message) {
        setStageTicker(ev.message);
        showPopup(
          {
            id: `msg-${ev.timestamp}`,
            kind: 'stage_message',
            message: ev.message,
          },
          5500
        );
        return;
      }

      if (ev.type === 'BID_PLACED' && ev.price && ev.teamId) {
        const sig = `${ev.price}:${ev.teamId}`;
        const prevEnds = lastCountdownRef.current ? Date.parse(lastCountdownRef.current) : 0;
        const nextEnds = ev.countdownEndsAt ? Date.parse(ev.countdownEndsAt) : 0;
        const extended = Boolean(ev.bidExtended) || (prevEnds > 0 && nextEnds > prevEnds + 1500);
        lastBidSignatureRef.current = sig;
        if (ev.countdownEndsAt) lastCountdownRef.current = ev.countdownEndsAt;

        const tm = teams.find((t) => t.id === ev.teamId);
        if (soundEnabled) playAuctionTone('bid');
        showPopup({
          id: `bid-${sig}-${ev.timestamp}`,
          kind: 'highest_bid',
          teamName: ev.teamName ?? tm?.name ?? 'Team',
          teamShortCode: ev.teamShortCode ?? tm?.short_code,
          teamColor: ev.teamColor ?? tm?.primary_color,
          amount: ev.price,
          extendedLabel: extended ? 'Timer Extended' : undefined,
        });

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
        if (soundEnabled) playAuctionTone('timer');
        if (ev.countdownEndsAt) lastCountdownRef.current = ev.countdownEndsAt;
        showPopup({
          id: `timer-${ev.timestamp}`,
          kind: 'timer_extended',
          message: ev.message ?? `Bid timer set to ${ev.timerSeconds ?? 30}s`,
        });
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
    },
    [teams, soundEnabled, showPopup]
  );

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
      <AuctionLivePopup notice={popupNotice} />

      {/* Custom Pre-Auction / Stage Ticker Banner */}
      {stageTicker && (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-[#6C4DFF]/50 bg-[#6C4DFF]/15 px-5 py-3 text-sm font-semibold text-[#F5F5F7]">
          <div className="flex items-center gap-2.5">
            <Megaphone className="h-4 w-4 text-[#A78BFA] shrink-0" />
            <span>{stageTicker}</span>
          </div>
          <button
            type="button"
            onClick={() => setStageTicker('')}
            className="text-xs text-[#9292A3] hover:text-[#F5F5F7] cursor-pointer"
          >
            Clear
          </button>
        </div>
      )}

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

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => setShowOptionsBar((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#292936] bg-[#0A0A0F] px-3 py-2 text-xs font-semibold text-[#D1C4FF] hover:border-[#6C4DFF] cursor-pointer"
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              Screen Options
            </button>
            <button
              type="button"
              onClick={() => setSoundEnabled((s) => !s)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#292936] bg-[#0A0A0F] px-3 py-2 text-xs font-semibold text-[#D1C4FF] hover:border-[#6C4DFF] cursor-pointer"
              aria-label="Toggle live audio chimes"
            >
              {soundEnabled ? <Volume2 className="h-3.5 w-3.5 text-[#27C98A]" /> : <VolumeX className="h-3.5 w-3.5 text-[#9292A3]" />}
            </button>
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

        {/* Live Screen Customization Bar */}
        {showOptionsBar && (
          <div className="relative z-10 mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-[#292936]/80 pt-4 text-xs">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setStageFocusMode((v) => !v)}
                className={
                  stageFocusMode
                    ? 'rounded-lg border border-[#6C4DFF] bg-[#6C4DFF]/20 px-3 py-1.5 font-semibold text-[#D1C4FF] cursor-pointer'
                    : 'rounded-lg border border-[#292936] bg-[#0A0A0F] px-3 py-1.5 text-[#9292A3] cursor-pointer'
                }
              >
                {stageFocusMode ? 'Stage Focus: ON' : 'Stage Focus Mode'}
              </button>
              <button
                type="button"
                onClick={() => setShowBidStream((v) => !v)}
                className={
                  showBidStream
                    ? 'rounded-lg border border-[#27C98A]/50 bg-[#27C98A]/10 px-3 py-1.5 font-semibold text-[#27C98A] cursor-pointer'
                    : 'rounded-lg border border-[#292936] bg-[#0A0A0F] px-3 py-1.5 text-[#9292A3] cursor-pointer'
                }
              >
                Bid Stream {showBidStream ? 'ON' : 'OFF'}
              </button>
              <button
                type="button"
                onClick={() => setShowRecentResults((v) => !v)}
                className={
                  showRecentResults
                    ? 'rounded-lg border border-[#27C98A]/50 bg-[#27C98A]/10 px-3 py-1.5 font-semibold text-[#27C98A] cursor-pointer'
                    : 'rounded-lg border border-[#292936] bg-[#0A0A0F] px-3 py-1.5 text-[#9292A3] cursor-pointer'
                }
              >
                Squads & Results {showRecentResults ? 'ON' : 'OFF'}
              </button>
            </div>

            <div className="flex flex-1 max-w-md items-center gap-2">
              <input
                type="text"
                value={stageTicker}
                onChange={(e) => setStageTicker(e.target.value)}
                placeholder="Type an on-screen banner (e.g. Auction starts at 5 PM)"
                className="w-full rounded-lg border border-[#292936] bg-[#0A0A0F] px-3 py-1.5 text-xs text-[#F5F5F7] placeholder:text-[#6B6B7D]"
              />
            </div>
          </div>
        )}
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

                {showBidStream && !stageFocusMode && (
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
                )}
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
      {showRecentResults && !stageFocusMode && (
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
      )}
    </div>
  );
}
