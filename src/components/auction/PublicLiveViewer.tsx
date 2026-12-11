'use client';

import * as React from 'react';
import Link from 'next/link';
import { AnimatePresence, motion } from 'motion/react';
import {
  Radio,
  Trophy,
  Gavel,
  Maximize2,
  Minimize2,
  Volume2,
  VolumeX,
  SlidersHorizontal,
  Megaphone,
  ArrowLeft,
  MapPin,
  PauseCircle,
} from 'lucide-react';
import type { AuctionRow, BidRow, PurchaseRow } from '@/types/database';
import type { LotWithPlayer } from '@/components/auction/AuctioneerConsole';
import { useAuctionRealtime, type AuctionBroadcastEvent } from '@/hooks/useAuctionRealtime';
import { AuctionCountdown } from '@/components/auction/AuctionCountdown';
import { AuctionLivePopup, type LivePopupNotice } from '@/components/auction/AuctionLivePopup';
import { playAuctionTone } from '@/lib/utils/auction-sound';
import { PlayerCard } from '@/components/cards/PlayerCard';
import { TkmLelamLogo } from '@/components/brand/TkmLelamLogo';
import { EquipoKromiumLogo } from '@/components/brand/EquipoKromiumLogo';
import { PitchGeometryBackdrop, DynamicChevronBackdrop } from '@/components/brand/Patterns';
import { Badge } from '@/components/ui/Badge';
import { EmptyState } from '@/components/ui/States';
import { cn, formatCurrencyINR } from '@/lib/utils';
import { auctionOutcomeBanner } from '@/brand/motion';
import { BroadcastStageSlide, type DynamicSlideKind } from '@/components/auction/BroadcastStageSlides';

type BroadcastSlide =
  | { id: string; type: 'html'; src: string; title: string }
  | { id: string; type: 'dynamic'; kind: DynamicSlideKind };

const SPONSOR_LOOPS: readonly BroadcastSlide[] = [
  { id: 'brand', type: 'html', src: '/media/sponsor-loop.html', title: 'TKM LELAM Broadcast Brand Loop' },
  { id: 'host', type: 'html', src: '/media/host-auction-loop.html', title: 'TKM LELAM Host Your Auction Loop' },
  { id: 'cards', type: 'html', src: '/media/player-cards-loop.html', title: 'TKM LELAM Automated Player Cards Loop' },
  { id: 'ek', type: 'html', src: '/media/equipo-kromium-loop.html', title: 'TKM LELAM by Equipo Kromium Loop' },
  { id: 'engine', type: 'html', src: '/media/live-engine-loop.html', title: 'TKM LELAM Realtime Auction Engine Loop' },
  { id: 'ml', type: 'html', src: '/media/malayalam-hype-loop.html', title: 'TKM ലേലം Malayalam Broadcast Loop' },
  { id: 'guide', type: 'html', src: '/media/bidding-guide-qr-loop.html', title: 'TKM LELAM Bidding Guide Loop' },
  { id: 'dyn-leaderboard', type: 'dynamic', kind: 'leaderboard' },
  { id: 'dyn-top-buys', type: 'dynamic', kind: 'top_buys' },
  { id: 'dyn-up-next', type: 'dynamic', kind: 'up_next' },
];

export interface PublicTeamSummary {
  id: string;
  name: string;
  short_code: string;
  primary_color: string;
  max_squad_size: number;
  initial_purse?: number;
  remaining_purse?: number;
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
    stage_music_url?: string | null;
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
  const [showBottomTicker, setShowBottomTicker] = React.useState(true);
  const [soundEnabled, setSoundEnabled] = React.useState(true);
  const [showOptionsBar, setShowOptionsBar] = React.useState(false);
  const [stageTicker, setStageTicker] = React.useState('');
  const [stageMusicUrl, setStageMusicUrl] = React.useState<string | null>(
    tournament.stage_music_url ?? null
  );
  const [audioAutoplayBlocked, setAudioAutoplayBlocked] = React.useState(false);
  const [sponsorSlideIndex, setSponsorSlideIndex] = React.useState(0);
  const stageAudioRef = React.useRef<HTMLAudioElement | null>(null);
  const slideDeckRef = React.useRef<number[]>([]);
  const wasSponsorStageRef = React.useRef(false);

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
      // Fullscreen may be blocked in embedded previews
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
    if (json.tournament && json.tournament.stage_music_url !== undefined) {
      setStageMusicUrl(json.tournament.stage_music_url ?? null);
    }
    const nextTeams: PublicTeamSummary[] = json.teams ?? teams;
    if (json.auction) {
      const nextA = json.auction as AuctionRow;
      const sig = `${nextA.current_highest_bid}:${nextA.current_highest_team_id ?? ''}`;
      if (
        nextA.current_highest_bid > 0 &&
        nextA.current_highest_team_id &&
        sig !== lastBidSignatureRef.current
      ) {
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
        setTimeout(() => setAnnouncement(null), 4200);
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
        const extended =
          Boolean(ev.bidExtended) || (prevEnds > 0 && nextEnds > prevEnds + 1500);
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
      } else if (ev.type === 'BREAK_TOGGLED') {
        setAuction((prev) =>
          prev
            ? {
                ...prev,
                is_break: Boolean(ev.isBreak),
              }
            : prev
        );
        showPopup({
          id: `break-${ev.timestamp}`,
          kind: 'timer_extended',
          message: ev.isBreak
            ? 'Break Time — Broadcast Sponsor Stage Active'
            : 'Break Ended — Returning to Live Auction',
        });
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
  const lotBids = currentLot
    ? bids.filter((b) => b.auction_player_id === currentLot.id)
    : [];
  const resolvedCount = lots.filter((l) => l.status === 'sold' || l.status === 'unsold').length;
  const showSponsorStage =
    Boolean(auction?.is_break) ||
    ((!currentLot || !currentPlayer) && auction?.status !== 'completed');

  React.useEffect(() => {
    const advanceDeck = () => {
      setSponsorSlideIndex((current) => {
        if (slideDeckRef.current.length === 0) {
          const fresh = SPONSOR_LOOPS.map((_, i) => i);
          for (let i = fresh.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [fresh[i], fresh[j]] = [fresh[j], fresh[i]];
          }
          // Ensure first slide of new deck is never the same as the current slide
          if (fresh.length > 1 && fresh[0] === current) {
            [fresh[0], fresh[fresh.length - 1]] = [fresh[fresh.length - 1], fresh[0]];
          }
          slideDeckRef.current = fresh;
        }
        return slideDeckRef.current.shift() ?? 0;
      });
    };

    if (!showSponsorStage) {
      wasSponsorStageRef.current = false;
      return;
    }

    let enterTimer: number | null = null;
    if (!wasSponsorStageRef.current) {
      wasSponsorStageRef.current = true;
      enterTimer = window.setTimeout(advanceDeck, 0);
    }

    const interval = window.setInterval(advanceDeck, 12000);
    return () => {
      if (enterTimer !== null) window.clearTimeout(enterTimer);
      window.clearInterval(interval);
    };
  }, [showSponsorStage]);

  React.useEffect(() => {
    const audio = stageAudioRef.current;
    if (!audio) return;

    if (showSponsorStage && soundEnabled && stageMusicUrl) {
      audio.volume = 0.65;
      const playPromise = audio.play();
      if (playPromise && typeof playPromise.then === 'function') {
        playPromise
          .then(() => {
            setAudioAutoplayBlocked(false);
          })
          .catch(() => {
            setAudioAutoplayBlocked(true);
          });
      }
    } else {
      audio.pause();
      if (!showSponsorStage) {
        audio.currentTime = 0;
      }
    }
  }, [showSponsorStage, soundEnabled, stageMusicUrl]);

  return (
    <div className="relative flex min-h-dvh lg:h-dvh w-full flex-col overflow-x-hidden lg:overflow-hidden bg-[#0A0A0F]">
      {stageMusicUrl && (
        <audio ref={stageAudioRef} src={stageMusicUrl} loop preload="auto" />
      )}
      {/* Full-Screen Broadcast Sponsor Loop Takeover (Idle / Stage Ready / Break Time) */}
      <AnimatePresence>
        {showSponsorStage && (
          <motion.div
            key="sponsor-full-stage"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.35 }}
            className="fixed inset-0 z-30 h-dvh w-screen overflow-hidden bg-[#050508]"
          >
            <AnimatePresence mode="wait">
              {(() => {
                const activeSlide = SPONSOR_LOOPS[sponsorSlideIndex % SPONSOR_LOOPS.length];
                if (activeSlide.type === 'html') {
                  return (
                    <motion.iframe
                      key={activeSlide.id}
                      src={activeSlide.src}
                      title={activeSlide.title}
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                      transition={{ duration: 0.6 }}
                      className="h-full w-full border-0 pointer-events-none"
                    />
                  );
                }
                return (
                  <motion.div
                    key={activeSlide.id}
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.6 }}
                    className="h-full w-full"
                  >
                    <BroadcastStageSlide
                      kind={activeSlide.kind}
                      tournamentName={tournament.name}
                      tournamentSeason={tournament.season}
                      teams={teams}
                      lots={lots}
                      purchases={purchases}
                    />
                  </motion.div>
                );
              })()}
            </AnimatePresence>

            {/* Unobtrusive Top-Right Projector Controls (dims when idle) */}
            <div
              className={cn(
                'absolute right-4 top-4 z-40 flex items-center gap-2 transition-opacity duration-200 hover:opacity-100',
                audioAutoplayBlocked && stageMusicUrl && soundEnabled ? 'opacity-100' : 'opacity-35'
              )}
            >
              {stageMusicUrl && (
                <button
                  type="button"
                  onClick={() => {
                    if (audioAutoplayBlocked && stageAudioRef.current) {
                      setSoundEnabled(true);
                      void stageAudioRef.current
                        .play()
                        .then(() => setAudioAutoplayBlocked(false))
                        .catch(() => {});
                    } else {
                      setSoundEnabled((v) => !v);
                    }
                  }}
                  className={cn(
                    'inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-[11px] font-semibold backdrop-blur-md',
                    audioAutoplayBlocked && soundEnabled
                      ? 'border-[#F2B84B] bg-[#F2B84B]/20 text-[#F2B84B] animate-pulse'
                      : 'border-[#292936] bg-[#0A0A0F]/80 text-[#F5F5F7] hover:border-[#6C4DFF]'
                  )}
                >
                  {soundEnabled ? (
                    <>
                      <Volume2 className="h-3.5 w-3.5" />
                      <span>{audioAutoplayBlocked ? 'Enable Stage Audio' : 'Stage Audio ON'}</span>
                    </>
                  ) : (
                    <>
                      <VolumeX className="h-3.5 w-3.5 text-[#9292A3]" />
                      <span>Audio Muted</span>
                    </>
                  )}
                </button>
              )}
              <button
                type="button"
                onClick={toggleProjectorMode}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#6C4DFF]/50 bg-[#0A0A0F]/80 px-3 py-1.5 text-[11px] font-semibold text-[#F5F5F7] backdrop-blur-md hover:bg-[#6C4DFF]"
              >
                {isFullscreen ? (
                  <>
                    <Minimize2 className="h-3.5 w-3.5" />
                    <span>Exit Fullscreen</span>
                  </>
                ) : (
                  <>
                    <Maximize2 className="h-3.5 w-3.5" />
                    <span>Presentation</span>
                  </>
                )}
              </button>
              <Link
                href={`/tournaments/${tournament.slug}`}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#292936] bg-[#0A0A0F]/80 px-2.5 py-1.5 text-[11px] font-semibold text-[#9292A3] backdrop-blur-md hover:text-[#F5F5F7] hover:border-[#6C4DFF]"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>Exit</span>
              </Link>
            </div>

            {/* Subtle Bottom Broadcast Stage Status Pill */}
            <div className="pointer-events-none absolute inset-x-0 bottom-0 flex flex-col items-center justify-end bg-gradient-to-t from-[#050508]/85 via-[#050508]/35 to-transparent px-6 pb-6 pt-16 text-center">
              <div className="inline-flex items-center gap-2 rounded-full border border-[#6C4DFF]/40 bg-[#12121A]/80 px-4 py-1.5 backdrop-blur-md">
                <span
                  className={cn(
                    'h-2 w-2 rounded-full animate-pulse',
                    auction?.is_break ? 'bg-[#F2B84B]' : 'bg-[#6C4DFF]'
                  )}
                />
                <span className="text-xs font-extrabold uppercase tracking-[0.18em] text-[#F5F5F7]">
                  {auction?.is_break
                    ? 'Break Time · Intermission'
                    : 'Auction Broadcast Stage Ready'}
                </span>
              </div>
              <p className="mt-2 max-w-2xl text-xs font-medium text-[#D1C4FF]/80 sm:text-sm">
                {auction?.is_break
                  ? 'The auctioneer has paused the stage for a short break. Live bidding resumes shortly.'
                  : 'When the Auctioneer presents the next player, their trading card, live valuation, and countdown appear here automatically.'}
              </p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
      {/* Subtle Brand Architectural Backdrops */}
      <PitchGeometryBackdrop className="pointer-events-none absolute inset-0 h-full w-full opacity-20" />
      <DynamicChevronBackdrop className="pointer-events-none absolute inset-x-0 bottom-0 h-64 w-full opacity-15" />

      {/* Live Bid / Extension / Stage Notice Popup */}
      <AuctionLivePopup notice={popupNotice} />

      {/* =================================================================== */}
      {/* ZONE A — COMPACT BROADCAST HEADER (~58px)                           */}
      {/* =================================================================== */}
      <header className="relative z-20 shrink-0 border-b border-[#292936] bg-[#12121A]/95 backdrop-blur-md">
        <div className="mx-auto flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 sm:px-6 lg:px-8">
          {/* Brand + Tournament Identity */}
          <div className="flex items-center gap-4 min-w-0">
            <Link
              href={`/tournaments/${tournament.slug}`}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#292936] bg-[#0A0A0F] px-2.5 py-1.5 text-[11px] font-semibold text-[#9292A3] hover:text-[#F5F5F7] hover:border-[#6C4DFF]"
              title="Exit Live Broadcast"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Exit</span>
            </Link>

            <TkmLelamLogo variant="monogram" size="sm" />

            <div className="hidden sm:block h-5 w-px bg-[#292936]" />

            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h1 className="truncate text-sm font-bold tracking-tight text-[#F5F5F7] sm:text-base">
                  {tournament.name} · {tournament.season}
                </h1>
              </div>
              {tournament.venue && (
                <p className="hidden md:flex items-center gap-1 truncate text-[11px] text-[#9292A3]">
                  <MapPin className="h-3 w-3 text-[#A78BFA]" />
                  {tournament.venue}
                </p>
              )}
            </div>
          </div>

          {/* Center Status & Lot Counter */}
          <div className="flex items-center gap-2.5">
            <Badge
              variant={
                auction?.is_break
                  ? 'warning'
                  : auction?.status === 'live'
                    ? 'live'
                    : auction?.status === 'paused'
                      ? 'warning'
                      : auction?.status === 'completed'
                        ? 'success'
                        : 'purple'
              }
            >
              {auction?.is_break
                ? 'BREAK TIME'
                : auction?.status === 'live'
                  ? 'LIVE AUCTION'
                  : auction?.status === 'paused'
                    ? 'PAUSED'
                    : auction?.status === 'completed'
                      ? 'COMPLETED'
                      : 'SCHEDULED'}
            </Badge>

            {currentLot && (
              <span className="rounded-md border border-[#292936] bg-[#0A0A0F] px-2.5 py-1 text-[11px] font-bold tabular-nums text-[#D1C4FF]">
                LOT #{currentLot.lot_order} / {lots.length}
              </span>
            )}

            <span className="hidden xl:inline-flex items-center gap-1.5 text-[11px] font-medium text-[#9292A3]">
              <Radio
                className={
                  connected ? 'h-3.5 w-3.5 text-[#27C98A]' : 'h-3.5 w-3.5 text-[#F2B84B]'
                }
              />
              {connected ? 'Realtime Feed' : 'Syncing'}
            </span>
          </div>

          {/* Right Broadcast Controls */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowOptionsBar((v) => !v)}
              className={cn(
                'inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition cursor-pointer',
                showOptionsBar
                  ? 'border-[#6C4DFF] bg-[#6C4DFF]/20 text-[#D1C4FF]'
                  : 'border-[#292936] bg-[#0A0A0F] text-[#9292A3] hover:text-[#F5F5F7]'
              )}
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              <span className="hidden md:inline">Options</span>
            </button>

            <button
              type="button"
              onClick={() => setSoundEnabled((s) => !s)}
              className="inline-flex items-center justify-center rounded-lg border border-[#292936] bg-[#0A0A0F] p-1.5 text-[#D1C4FF] hover:border-[#6C4DFF] cursor-pointer"
              aria-label="Toggle sound chimes"
            >
              {soundEnabled ? (
                <Volume2 className="h-4 w-4 text-[#27C98A]" />
              ) : (
                <VolumeX className="h-4 w-4 text-[#9292A3]" />
              )}
            </button>

            <button
              type="button"
              onClick={toggleProjectorMode}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#6C4DFF]/50 bg-[#6C4DFF]/15 px-3 py-1.5 text-xs font-semibold text-[#F5F5F7] hover:bg-[#6C4DFF]/25 cursor-pointer"
            >
              {isFullscreen ? (
                <>
                  <Minimize2 className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Exit Fullscreen</span>
                </>
              ) : (
                <>
                  <Maximize2 className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Presentation</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Collapsible Broadcast Options Bar */}
        {showOptionsBar && (
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#292936] bg-[#0A0A0F] px-4 py-2.5 text-xs sm:px-6 lg:px-8">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setStageFocusMode((v) => !v)}
                className={cn(
                  'rounded-md border px-2.5 py-1 font-semibold cursor-pointer',
                  stageFocusMode
                    ? 'border-[#6C4DFF] bg-[#6C4DFF]/20 text-[#D1C4FF]'
                    : 'border-[#292936] bg-[#12121A] text-[#9292A3]'
                )}
              >
                Stage Focus: {stageFocusMode ? 'ON' : 'OFF'}
              </button>
              <button
                type="button"
                onClick={() => setShowBidStream((v) => !v)}
                className={cn(
                  'rounded-md border px-2.5 py-1 font-semibold cursor-pointer',
                  showBidStream
                    ? 'border-[#27C98A]/50 bg-[#27C98A]/10 text-[#27C98A]'
                    : 'border-[#292936] bg-[#12121A] text-[#9292A3]'
                )}
              >
                Bid Feed: {showBidStream ? 'ON' : 'OFF'}
              </button>
              <button
                type="button"
                onClick={() => setShowBottomTicker((v) => !v)}
                className={cn(
                  'rounded-md border px-2.5 py-1 font-semibold cursor-pointer',
                  showBottomTicker
                    ? 'border-[#27C98A]/50 bg-[#27C98A]/10 text-[#27C98A]'
                    : 'border-[#292936] bg-[#12121A] text-[#9292A3]'
                )}
              >
                Bottom Ticker: {showBottomTicker ? 'ON' : 'OFF'}
              </button>
            </div>

            <div className="flex flex-1 max-w-md items-center gap-2">
              <input
                type="text"
                value={stageTicker}
                onChange={(e) => setStageTicker(e.target.value)}
                placeholder="Type pre-auction or stage notice banner..."
                className="w-full rounded-md border border-[#292936] bg-[#12121A] px-2.5 py-1 text-xs text-[#F5F5F7] placeholder:text-[#6B6B7D]"
              />
              {stageTicker && (
                <button
                  type="button"
                  onClick={() => setStageTicker('')}
                  className="text-[11px] text-[#9292A3] hover:text-[#F5F5F7] cursor-pointer"
                >
                  Clear
                </button>
              )}
            </div>
          </div>
        )}
      </header>

      {/* Optional Custom Pre-Auction / Stage Announcement Ribbon */}
      {stageTicker && (
        <div className="relative z-20 shrink-0 border-b border-[#6C4DFF]/40 bg-[#6C4DFF]/15 px-6 py-2 text-center text-xs sm:text-sm font-semibold text-[#F5F5F7]">
          <span className="inline-flex items-center gap-2">
            <Megaphone className="h-4 w-4 text-[#A78BFA]" />
            {stageTicker}
          </span>
        </div>
      )}

      {/* Dramatic SOLD / UNSOLD Broadcast Overlay */}
      <AnimatePresence>
        {announcement && (
          <motion.div
            variants={auctionOutcomeBanner}
            initial="hidden"
            animate="visible"
            exit="exit"
            className="pointer-events-none fixed inset-0 z-40 flex items-center justify-center bg-[#0A0A0F]/80 backdrop-blur-sm p-6"
          >
            <div
              className={cn(
                'w-full max-w-2xl rounded-2xl border-2 px-8 py-10 text-center shadow-2xl',
                announcement.type === 'SOLD'
                  ? 'border-[#27C98A] bg-[#12121A]'
                  : 'border-[#F06464] bg-[#12121A]'
              )}
            >
              <p
                className={cn(
                  'text-sm font-extrabold uppercase tracking-[0.28em]',
                  announcement.type === 'SOLD' ? 'text-[#27C98A]' : 'text-[#F06464]'
                )}
              >
                {announcement.type === 'SOLD'
                  ? 'SOLD · കളി തുടങ്ങട്ടെ'
                  : 'UNSOLD · RETURNED TO POOL'}
              </p>
              <h2 className="mt-3 text-4xl font-extrabold tracking-tight text-[#F5F5F7] sm:text-5xl">
                {announcement.playerName}
              </h2>
              {announcement.type === 'SOLD' && announcement.teamName && (
                <p className="mt-4 text-2xl font-bold text-[#D1C4FF] sm:text-3xl">
                  {announcement.teamName} ·{' '}
                  <span className="tabular-nums text-[#27C98A]">
                    {formatCurrencyINR(announcement.price)}
                  </span>
                </p>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* =================================================================== */}
      {/* ZONES B & C — MAIN SINGLE-SCREEN BROADCAST ARENA                     */}
      {/* =================================================================== */}
      <div className="relative z-10 mx-auto flex w-full max-w-[1720px] flex-1 min-h-0 flex-col justify-center px-4 py-4 sm:px-6 lg:px-10 lg:py-5">
        {currentLot && currentPlayer && !auction?.is_break ? (
          <div className="grid h-full min-h-0 grid-cols-1 items-center gap-6 lg:grid-cols-12 lg:gap-10">
            {/* ZONE B — PLAYER SHOWCASE (5 Columns) */}
            <section
              aria-label="Current Player Showcase"
              className="flex h-full min-h-0 flex-col items-center justify-center lg:col-span-5"
            >
              <div className="relative flex flex-col items-center justify-center">
                {/* Controlled radial stadium spotlight behind collectible card */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute -inset-6 rounded-full opacity-55"
                  style={{
                    background:
                      'radial-gradient(circle, rgba(108,77,255,0.22) 0%, rgba(10,10,15,0) 70%)',
                  }}
                />

                <motion.div
                  key={currentPlayer.id}
                  initial={{ opacity: 0, scale: 0.96, y: 10 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
                  className="relative z-10 w-[260px] sm:w-[300px] lg:w-[min(360px,42vh)]"
                >
                  <PlayerCard
                    size="studio"
                    theme="tournament_edition"
                    interactive={false}
                    player={{
                      id: currentPlayer.id,
                      fullName: currentPlayer.full_name,
                      department: currentPlayer.department,
                      academicYear: currentPlayer.academic_year,
                      jerseyNumber: currentPlayer.jersey_number,
                      position: currentPlayer.position,
                      basePrice: currentLot.starting_price,
                      photoUrl:
                        currentPlayer.photo_cutout_url || currentPlayer.photo_original_url,
                      stats: currentPlayer.stats,
                      tournamentName: tournament.name,
                      status: 'live',
                    }}
                  />
                </motion.div>

                {/* Crisp Metadata Strip below card */}
                <div className="relative z-10 mt-3 flex flex-wrap items-center justify-center gap-2 text-xs">
                  <span className="rounded-md border border-[#292936] bg-[#12121A] px-2.5 py-1 font-bold text-[#F5F5F7]">
                    {currentPlayer.position} · #{currentPlayer.jersey_number}
                  </span>
                  <span className="rounded-md border border-[#292936] bg-[#12121A] px-2.5 py-1 font-medium text-[#D1C4FF]">
                    {currentPlayer.department} · {currentPlayer.academic_year}
                  </span>
                  <span className="rounded-md border border-[#292936] bg-[#12121A] px-2.5 py-1 font-bold tabular-nums text-[#9292A3]">
                    BASE {formatCurrencyINR(currentLot.starting_price)}
                  </span>
                </div>
              </div>
            </section>

            {/* ZONE C — LIVE BIDDING ARENA (7 Columns) */}
            <section
              aria-label="Live Bidding Arena"
              className="flex h-full min-h-0 flex-col justify-center gap-4 lg:col-span-7 lg:gap-5"
            >
              {/* 1. Valuation + Countdown Split */}
              <div className="grid grid-cols-1 gap-4 rounded-2xl border border-[#292936] bg-[#12121A]/95 p-5 sm:grid-cols-12 sm:items-center sm:p-6">
                <div className="sm:col-span-7">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold uppercase tracking-[0.16em] text-[#A78BFA]">
                      {auction?.current_highest_team_id
                        ? 'Current Highest Bid'
                        : 'Opening Base Price'}
                    </span>
                    {auction?.status === 'paused' && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-[#F2B84B]/15 px-2 py-0.5 text-[10px] font-bold text-[#F2B84B]">
                        <PauseCircle className="h-3 w-3" /> PAUSED
                      </span>
                    )}
                  </div>
                  <motion.p
                    key={auction?.current_highest_bid ?? currentLot.starting_price}
                    initial={{ opacity: 0.7, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.18 }}
                    className="mt-1 font-extrabold tabular-nums tracking-tight text-[#F5F5F7] text-4xl sm:text-5xl xl:text-6xl"
                  >
                    {auction && auction.current_highest_bid > 0
                      ? formatCurrencyINR(auction.current_highest_bid)
                      : formatCurrencyINR(currentLot.starting_price)}
                  </motion.p>
                </div>

                <div className="flex flex-col items-start sm:items-end sm:col-span-5">
                  <span className="mb-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#9292A3]">
                    Lot Countdown
                  </span>
                  <AuctionCountdown
                    countdownEndsAt={auction?.countdown_ends_at ?? null}
                    pausedRemainingSeconds={auction?.paused_remaining_seconds ?? null}
                    status={auction?.status ?? 'not_started'}
                    clockOffsetMs={clockOffsetMs}
                    className="px-5 py-3 text-3xl sm:text-4xl"
                  />
                </div>
              </div>

              {/* 2. Highest Bidding Team Banner */}
              <motion.div
                key={highestTeam?.id ?? 'awaiting'}
                initial={{ opacity: 0.8, scale: 0.99 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ duration: 0.2 }}
                className="relative overflow-hidden rounded-2xl border border-[#292936] bg-[#12121A]/95 p-5"
              >
                {highestTeam && (
                  <div
                    aria-hidden="true"
                    className="absolute inset-y-0 left-0 w-1.5"
                    style={{ backgroundColor: highestTeam.primary_color }}
                  />
                )}
                {highestTeam ? (
                  <div className="flex items-center justify-between gap-4 pl-2">
                    <div className="flex items-center gap-4 min-w-0">
                      <div
                        className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl border border-white/15 text-base font-extrabold text-white shadow"
                        style={{ backgroundColor: highestTeam.primary_color }}
                      >
                        {highestTeam.short_code}
                      </div>
                      <div className="min-w-0">
                        <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#27C98A]">
                          Highest Bidding Team
                        </span>
                        <h2 className="truncate text-2xl font-extrabold tracking-tight text-[#F5F5F7] sm:text-3xl">
                          {highestTeam.name}
                        </h2>
                      </div>
                    </div>
                    <div className="hidden sm:block text-right">
                      <span className="text-[10px] font-semibold uppercase tracking-wider text-[#9292A3]">
                        Leading Bid
                      </span>
                      <p className="text-lg font-extrabold tabular-nums text-[#27C98A]">
                        {formatCurrencyINR(auction?.current_highest_bid ?? 0)}
                      </p>
                    </div>
                  </div>
                ) : (
                  <div className="flex items-center gap-3 text-sm text-[#9292A3] sm:text-base">
                    <Gavel className="h-5 w-5 text-[#A78BFA]" />
                    Bidding open at base price {formatCurrencyINR(currentLot.starting_price)} — awaiting first bid
                  </div>
                )}
              </motion.div>

              {/* 3. Live Bid Stream (Bounded Internal Scroll Only) */}
              {showBidStream && !stageFocusMode && (
                <div className="flex min-h-0 flex-1 flex-col rounded-2xl border border-[#292936] bg-[#12121A]/90 overflow-hidden">
                  <div className="flex items-center justify-between border-b border-[#292936] px-5 py-2.5">
                    <h3 className="text-xs font-bold uppercase tracking-[0.12em] text-[#D1C4FF]">
                      Live Bid Activity ({lotBids.length})
                    </h3>
                    <span className="text-[11px] text-[#9292A3]">
                      {resolvedCount}/{lots.length} Lots Resolved
                    </span>
                  </div>
                  <div className="flex-1 overflow-y-auto divide-y divide-[#292936]/60 px-2">
                    {lotBids.length === 0 ? (
                      <p className="px-3 py-5 text-center text-xs text-[#9292A3]">
                        No bids placed for this player yet.
                      </p>
                    ) : (
                      lotBids.slice(0, 7).map((b, i) => {
                        const t = teams.find((x) => x.id === b.team_id);
                        return (
                          <div
                            key={b.id}
                            className={cn(
                              'flex items-center justify-between rounded-lg px-3 py-2 text-sm',
                              i === 0 && 'bg-[#6C4DFF]/10'
                            )}
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <span
                                className="h-2.5 w-2.5 shrink-0 rounded-full"
                                style={{ backgroundColor: t?.primary_color || '#6C4DFF' }}
                              />
                              <span className="truncate font-semibold text-[#F5F5F7]">
                                {t?.name ?? 'Team'}
                              </span>
                              {i === 0 && (
                                <Badge variant="success" className="text-[9px] px-1.5 py-0">
                                  LEADING
                                </Badge>
                              )}
                            </div>
                            <div className="flex items-center gap-3 shrink-0">
                              <span className="font-bold tabular-nums text-[#27C98A]">
                                {formatCurrencyINR(b.amount)}
                              </span>
                              <span className="hidden sm:inline text-[11px] text-[#6B6B7D]">
                                {new Date(b.created_at).toLocaleTimeString()}
                              </span>
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              )}
            </section>
          </div>
        ) : (
          <EmptyState
            icon={<Trophy className="h-6 w-6" />}
            title="Auction Completed"
            description="All queued lots have been resolved for this tournament."
          />
        )}
      </div>

      {/* =================================================================== */}
      {/* BOTTOM BROADCAST TICKER + SUBTLE EQUIPO KROMIUM ATTRIBUTION          */}
      {/* =================================================================== */}
      {showBottomTicker && !stageFocusMode && (
        <footer className="relative z-20 shrink-0 border-t border-[#292936] bg-[#12121A]/95 px-4 py-2 sm:px-6 lg:px-8">
          <div className="mx-auto flex max-w-[1720px] flex-wrap items-center justify-between gap-3">
            {/* Compact Franchise Squad Count Chips */}
            <div className="flex flex-wrap items-center gap-2 overflow-x-auto">
              {teams.map((t) => {
                const count = purchases.filter((p) => p.team_id === t.id).length;
                const isLead = highestTeam?.id === t.id;
                return (
                  <div
                    key={t.id}
                    className={cn(
                      'inline-flex items-center gap-2 rounded-lg border px-2.5 py-1 text-[11px]',
                      isLead
                        ? 'border-[#27C98A]/60 bg-[#27C98A]/10 text-[#F5F5F7]'
                        : 'border-[#292936] bg-[#0A0A0F] text-[#9292A3]'
                    )}
                  >
                    <span
                      className="h-2 w-2 rounded-full"
                      style={{ backgroundColor: t.primary_color }}
                    />
                    <span className="font-bold text-[#F5F5F7]">{t.short_code}</span>
                    <span className="tabular-nums">
                      {count}/{t.max_squad_size}
                    </span>
                  </div>
                );
              })}
            </div>

            {/* Subtle Parent Developer Attribution */}
            <div className="flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.14em] text-[#6B6B7D]">
              <EquipoKromiumLogo variant="monogram" size="sm" />
              <span>A PRODUCT BY EQUIPO KROMIUM.</span>
            </div>
          </div>
        </footer>
      )}
    </div>
  );
}
