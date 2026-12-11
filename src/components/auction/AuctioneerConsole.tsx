'use client';

import * as React from 'react';
import Link from 'next/link';
import { AnimatePresence, motion } from 'motion/react';
import {
  Play,
  Pause,
  SkipForward,
  CheckCircle2,
  XCircle,
  RotateCcw,
  Radio,
  Gavel,
  Timer,
  Plus,
  Volume2,
  VolumeX,
  ExternalLink,
  Hand,
  Users,
  Coffee,
  Music,
  Trash2,
} from 'lucide-react';
import type {
  AuctionRow,
  AuctionPlayerRow,
  PlayerRow,
  TeamRow,
  BidRow,
  TournamentRow,
} from '@/types/database';
import { useAuctionRealtime, type AuctionBroadcastEvent } from '@/hooks/useAuctionRealtime';
import { AuctionCountdown } from './AuctionCountdown';
import { AuctionLivePopup, type LivePopupNotice } from './AuctionLivePopup';
import { PlayerCard } from '@/components/cards/PlayerCard';
import { computeNextMinimumBid } from '@/lib/domain/auction-rules';
import { playAuctionTone } from '@/lib/utils/auction-sound';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { EmptyState } from '@/components/ui/States';
import { useToast } from '@/components/ui/Toast';
import { cn, formatCurrencyINR } from '@/lib/utils';
import { auctionOutcomeBanner } from '@/brand/motion';

export type LotWithPlayer = AuctionPlayerRow & { players: PlayerRow | null };

export function AuctioneerConsole({
  tournament,
  initialAuction,
  initialTeams,
  initialLots,
  initialBids,
  onMutated,
}: {
  tournament: TournamentRow;
  initialAuction: AuctionRow | null;
  initialTeams: TeamRow[];
  initialLots: LotWithPlayer[];
  initialBids: BidRow[];
  onMutated: () => void;
}) {
  const { pushToast } = useToast();
  const [liveSnapshot, setLiveSnapshot] = React.useState<{
    auction: AuctionRow | null;
    teams: TeamRow[];
    lots: LotWithPlayer[];
    bids: BidRow[];
  } | null>(null);
  const [busyAction, setBusyAction] = React.useState<string | null>(null);
  const [announcement, setAnnouncement] = React.useState<AuctionBroadcastEvent | null>(null);
  const [popupNotice, setPopupNotice] = React.useState<LivePopupNotice | null>(null);
  const [clockOffsetMs, setClockOffsetMs] = React.useState(0);
  const [soundEnabled, setSoundEnabled] = React.useState(true);
  const [stageMessageInput, setStageMessageInput] = React.useState('');
  const [customSeconds, setCustomSeconds] = React.useState(
    String(initialAuction?.timer_seconds ?? tournament.countdown_seconds ?? 30)
  );
  const [floorTeamId, setFloorTeamId] = React.useState(initialTeams[0]?.id ?? '');
  const [floorBump, setFloorBump] = React.useState(0);
  const [stageMusicUrl, setStageMusicUrl] = React.useState<string | null>(
    tournament.stage_music_url ?? null
  );
  const [uploadingMusic, setUploadingMusic] = React.useState(false);
  const musicInputRef = React.useRef<HTMLInputElement | null>(null);

  const popupTimerRef = React.useRef<number | null>(null);
  const showPopup = React.useCallback((notice: LivePopupNotice, durationMs = 3600) => {
    setPopupNotice(notice);
    if (popupTimerRef.current) window.clearTimeout(popupTimerRef.current);
    popupTimerRef.current = window.setTimeout(() => {
      setPopupNotice(null);
    }, durationMs);
  }, []);

  const auction = liveSnapshot?.auction ?? initialAuction;
  const teams = liveSnapshot?.teams ?? initialTeams;
  const lots = liveSnapshot?.lots ?? initialLots;
  const bids = liveSnapshot?.bids ?? initialBids;

  const syncState = React.useCallback(async () => {
    const res = await fetch(`/api/tournaments/${tournament.slug}/auction/state`, {
      cache: 'no-store',
    });
    if (!res.ok) return;
    const json = await res.json();
    if (json.serverNow) {
      setClockOffsetMs(Date.parse(json.serverNow) - Date.now());
    }
    setLiveSnapshot({
      auction: json.auction ?? initialAuction,
      teams: json.teams ?? initialTeams,
      lots: json.lots ?? initialLots,
      bids: json.bids ?? initialBids,
    });
  }, [tournament.slug, initialAuction, initialTeams, initialLots, initialBids]);

  const handleBroadcast = React.useCallback(
    (ev: AuctionBroadcastEvent) => {
      if (ev.type === 'SOLD' || ev.type === 'UNSOLD') {
        if (soundEnabled) {
          playAuctionTone(ev.type === 'SOLD' ? 'sold' : 'unsold');
        }
        setAnnouncement(ev);
        setTimeout(() => setAnnouncement(null), 3500);
        return;
      }

      if (ev.type === 'BID_PLACED' && ev.price && ev.teamId) {
        if (soundEnabled) playAuctionTone('bid');
        const tm = (liveSnapshot?.teams ?? initialTeams).find((t) => t.id === ev.teamId);
        showPopup({
          id: `bid-${ev.price}-${ev.timestamp}`,
          kind: 'highest_bid',
          teamName: ev.teamName ?? tm?.name ?? 'Team',
          teamShortCode: ev.teamShortCode ?? tm?.short_code,
          teamColor: ev.teamColor ?? tm?.primary_color,
          amount: ev.price,
          extendedLabel: ev.bidExtended ? 'Timer Extended' : undefined,
        });
        setLiveSnapshot((prev) => {
          const baseAuction = prev?.auction ?? initialAuction;
          if (!baseAuction) return prev;
          return {
            auction: {
              ...baseAuction,
              current_highest_bid: ev.price!,
              current_highest_team_id: ev.teamId!,
              countdown_ends_at: ev.countdownEndsAt ?? baseAuction.countdown_ends_at,
            },
            teams: prev?.teams ?? initialTeams,
            lots: prev?.lots ?? initialLots,
            bids: prev?.bids ?? initialBids,
          };
        });
      } else if (ev.type === 'TIMER_UPDATED') {
        if (soundEnabled) playAuctionTone('timer');
        setLiveSnapshot((prev) => {
          const baseAuction = prev?.auction ?? initialAuction;
          if (!baseAuction) return prev;
          return {
            auction: {
              ...baseAuction,
              timer_seconds: ev.timerSeconds ?? baseAuction.timer_seconds,
              countdown_ends_at:
                ev.countdownEndsAt !== undefined
                  ? ev.countdownEndsAt
                  : baseAuction.countdown_ends_at,
              paused_remaining_seconds:
                ev.pausedRemainingSeconds !== undefined
                  ? ev.pausedRemainingSeconds
                  : baseAuction.paused_remaining_seconds,
            },
            teams: prev?.teams ?? initialTeams,
            lots: prev?.lots ?? initialLots,
            bids: prev?.bids ?? initialBids,
          };
        });
      } else if (ev.type === 'BREAK_TOGGLED') {
        setLiveSnapshot((prev) => {
          const baseAuction = prev?.auction ?? initialAuction;
          if (!baseAuction) return prev;
          return {
            auction: {
              ...baseAuction,
              is_break: Boolean(ev.isBreak),
            },
            teams: prev?.teams ?? initialTeams,
            lots: prev?.lots ?? initialLots,
            bids: prev?.bids ?? initialBids,
          };
        });
      }
    },
    [initialAuction, initialTeams, initialLots, initialBids, soundEnabled]
  );

  const { connected, sendAnnouncement } = useAuctionRealtime({
    tournamentId: tournament.id,
    auctionId: auction?.id,
    isLive: auction?.status === 'live',
    onSyncNeeded: syncState,
    onBroadcast: handleBroadcast,
  });

  const currentLot = lots.find((l) => l.id === auction?.current_auction_player_id) ?? null;
  const currentPlayer = currentLot?.players ?? null;
  const highestTeam = teams.find((t) => t.id === auction?.current_highest_team_id) ?? null;
  const queuedLots = lots.filter((l) => l.status === 'queued');
  const lotBids = currentLot
    ? bids.filter((b) => b.auction_player_id === currentLot.id)
    : [];

  const minNextBid = currentLot
    ? computeNextMinimumBid({
        startingPrice: currentLot.starting_price,
        currentHighestBid: auction?.current_highest_bid ?? 0,
        currentHighestTeamId: auction?.current_highest_team_id ?? null,
        incrementRules: tournament.bid_increment_rules,
        defaultIncrement: auction?.bid_increment_default ?? 1000,
      })
    : 0;

  const floorBidAmount = minNextBid + floorBump;

  const runControl = React.useCallback(
    async (
      action:
        | 'start'
        | 'pause'
        | 'resume'
        | 'next_player'
        | 'mark_sold'
        | 'mark_unsold'
        | 'undo_last'
        | 'complete'
        | 'set_timer'
        | 'extend_timer'
        | 'floor_bid'
        | 'start_break'
        | 'end_break',
      opts?: { lotId?: string; seconds?: number; teamId?: string; amount?: number }
    ) => {
      setBusyAction(action);
      try {
        const res = await fetch(`/api/tournaments/${tournament.slug}/auction/control`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action,
            lotId: opts?.lotId,
            seconds: opts?.seconds,
            teamId: opts?.teamId,
            amount: opts?.amount,
          }),
        });
        const json = await res.json();
        if (!res.ok) {
          pushToast({ tone: 'error', title: 'Action rejected', description: json.error });
          return;
        }

        if (action === 'mark_sold' && currentPlayer && highestTeam) {
          if (soundEnabled) playAuctionTone('sold');
          const ev: AuctionBroadcastEvent = {
            type: 'SOLD',
            playerName: currentPlayer.full_name,
            teamName: highestTeam.name,
            price: auction?.current_highest_bid ?? 0,
            timestamp: Date.now(),
          };
          setAnnouncement(ev);
          setTimeout(() => setAnnouncement(null), 3500);
          void sendAnnouncement(ev);
        } else if (action === 'mark_unsold' && currentPlayer) {
          if (soundEnabled) playAuctionTone('unsold');
          const ev: AuctionBroadcastEvent = {
            type: 'UNSOLD',
            playerName: currentPlayer.full_name,
            timestamp: Date.now(),
          };
          setAnnouncement(ev);
          setTimeout(() => setAnnouncement(null), 3000);
          void sendAnnouncement(ev);
        } else if (action === 'floor_bid' && json.bid) {
          if (soundEnabled) playAuctionTone('bid');
          setFloorBump(0);
          const teamObj = teams.find((t) => t.id === (opts?.teamId ?? floorTeamId));
          void sendAnnouncement({
            type: 'BID_PLACED',
            price: json.bid.amount,
            teamId: json.bid.team_id,
            teamName: teamObj?.name,
            teamShortCode: teamObj?.short_code,
            teamColor: teamObj?.primary_color,
            countdownEndsAt: json.bid.countdown_ends_at,
            timestamp: Date.now(),
          });
        } else if (
          (action === 'set_timer' || action === 'extend_timer') &&
          json.result
        ) {
          if (soundEnabled) playAuctionTone('timer');
          if (json.result.timer_seconds) {
            setCustomSeconds(String(json.result.timer_seconds));
          }
          void sendAnnouncement({
            type: 'TIMER_UPDATED',
            timerSeconds: json.result.timer_seconds,
            countdownEndsAt: json.result.countdown_ends_at,
            pausedRemainingSeconds: json.result.paused_remaining_seconds,
            status: json.result.status,
            timestamp: Date.now(),
          });
        } else if (action === 'start_break' || action === 'end_break') {
          void sendAnnouncement({
            type: 'BREAK_TOGGLED',
            isBreak: action === 'start_break',
            timestamp: Date.now(),
          });
        } else {
          void sendAnnouncement({
            type: 'SYNC_STATE',
            timestamp: Date.now(),
          });
        }

        pushToast({ tone: 'success', title: `Auction: ${action.replace('_', ' ')}` });
        await syncState();
        onMutated();
      } finally {
        setBusyAction(null);
      }
    },
    [
      tournament.slug,
      currentPlayer,
      highestTeam,
      auction?.current_highest_bid,
      soundEnabled,
      teams,
      floorTeamId,
      sendAnnouncement,
      pushToast,
      syncState,
      onMutated,
    ]
  );

  // Keyboard shortcuts for fast stage operation
  React.useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT')
      ) {
        return;
      }
      if (busyAction) return;

      if (e.code === 'Space') {
        e.preventDefault();
        if (auction?.status === 'live') void runControl('pause');
        else if (auction?.status === 'paused') void runControl('resume');
      } else if (e.key === 'e' || e.key === 'E') {
        if (auction?.status === 'live' || auction?.status === 'paused') {
          void runControl('extend_timer', { seconds: 15 });
        }
      } else if (e.key === 'n' || e.key === 'N') {
        if (!currentLot && queuedLots.length > 0 && auction?.status !== 'paused') {
          void runControl('next_player');
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [auction?.status, busyAction, currentLot, queuedLots.length, runControl]);

  return (
    <div className="space-y-6">
      <AuctionLivePopup notice={popupNotice} />

      {/* Control Header */}
      <Card>
        <CardHeader className="flex-col sm:flex-row sm:items-center">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2.5">
              <Badge
                variant={
                  auction?.status === 'live'
                    ? 'live'
                    : auction?.status === 'paused'
                      ? 'warning'
                      : 'default'
                }
              >
                {auction?.status ?? 'not_started'}
              </Badge>
              <span className="inline-flex items-center gap-1.5 text-[11px] text-[#9292A3]">
                <Radio
                  className={
                    connected ? 'h-3.5 w-3.5 text-[#27C98A]' : 'h-3.5 w-3.5 text-[#9292A3]'
                  }
                />
                {connected ? 'Realtime Sub-50ms Sync' : 'Fallback Sync Active'}
              </span>
              <button
                type="button"
                onClick={() => setSoundEnabled((s) => !s)}
                className="inline-flex items-center gap-1 rounded-md border border-[#292936] bg-[#0A0A0F] px-2 py-0.5 text-[10px] font-medium text-[#D1C4FF] hover:border-[#6C4DFF] cursor-pointer"
              >
                {soundEnabled ? (
                  <>
                    <Volume2 className="h-3 w-3 text-[#27C98A]" /> Audio ON
                  </>
                ) : (
                  <>
                    <VolumeX className="h-3 w-3 text-[#9292A3]" /> Muted
                  </>
                )}
              </button>
            </div>
            <CardTitle className="text-lg">Auctioneer Live Control Desk</CardTitle>
            <CardDescription>
              {queuedLots.length} queued lots remaining · Increment{' '}
              {formatCurrencyINR(auction?.bid_increment_default ?? 1000)} · Shortcuts: [Space] Pause/Resume · [E] +15s · [N] Next Player
            </CardDescription>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {auction?.status !== 'live' && auction?.status !== 'paused' && (
              <Button
                variant="primary"
                isLoading={busyAction === 'start'}
                onClick={() => runControl('start')}
                leftIcon={<Play className="h-4 w-4" />}
              >
                Start Auction
              </Button>
            )}
            {auction?.status === 'live' && (
              <Button
                variant="warning"
                isLoading={busyAction === 'pause'}
                onClick={() => runControl('pause')}
                leftIcon={<Pause className="h-4 w-4" />}
              >
                Pause
              </Button>
            )}
            {auction?.status === 'paused' && (
              <Button
                variant="success"
                isLoading={busyAction === 'resume'}
                onClick={() => runControl('resume')}
                leftIcon={<Play className="h-4 w-4" />}
              >
                Resume
              </Button>
            )}
            <Button
              variant="primary"
              disabled={Boolean(currentLot) || queuedLots.length === 0 || auction?.status === 'paused'}
              isLoading={busyAction === 'next_player'}
              onClick={() => runControl('next_player')}
              leftIcon={<SkipForward className="h-4 w-4" />}
            >
              Next Player
            </Button>
            <Button
              variant="outline"
              isLoading={busyAction === 'undo_last'}
              onClick={() => runControl('undo_last')}
              leftIcon={<RotateCcw className="h-4 w-4" />}
            >
              Undo Last
            </Button>
            <Button
              variant={auction?.is_break ? 'warning' : 'secondary'}
              isLoading={busyAction === 'start_break' || busyAction === 'end_break'}
              onClick={() => runControl(auction?.is_break ? 'end_break' : 'start_break')}
              leftIcon={<Coffee className="h-4 w-4" />}
            >
              {auction?.is_break ? 'End Break' : 'Break Time'}
            </Button>
            <Link href={`/tournaments/${tournament.slug}/live`} target="_blank">
              <Button variant="ghost" size="sm" rightIcon={<ExternalLink className="h-3.5 w-3.5" />}>
                Projector
              </Button>
            </Link>
          </div>
        </CardHeader>

        {/* Live Bid Timer Controls Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#292936]/80 px-5 py-3 bg-[#0A0A0F]/60">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#D1C4FF]">
              <Timer className="h-3.5 w-3.5 text-[#6C4DFF]" />
              Bid Time ({auction?.timer_seconds ?? 30}s default)
            </span>
            {(auction?.status === 'live' || auction?.status === 'paused') && (
              <>
                {[10, 15, 30, 60].map((addSecs) => (
                  <Button
                    key={addSecs}
                    type="button"
                    size="sm"
                    variant="secondary"
                    isLoading={busyAction === 'extend_timer'}
                    leftIcon={<Plus className="h-3 w-3 text-[#27C98A]" />}
                    onClick={() => runControl('extend_timer', { seconds: addSecs })}
                  >
                    {addSecs}s
                  </Button>
                ))}
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  isLoading={busyAction === 'set_timer'}
                  onClick={() =>
                    runControl('set_timer', { seconds: auction?.timer_seconds ?? 30 })
                  }
                >
                  Reset Clock
                </Button>
              </>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {[15, 30, 45, 60, 90, 120].map((secs) => (
              <button
                key={secs}
                type="button"
                disabled={busyAction !== null}
                onClick={() => runControl('set_timer', { seconds: secs })}
                className={
                  auction?.timer_seconds === secs
                    ? 'rounded-lg border border-[#6C4DFF] bg-[#6C4DFF]/20 px-2.5 py-1 text-[11px] font-bold text-[#D1C4FF] cursor-pointer'
                    : 'rounded-lg border border-[#292936] bg-[#12121A] px-2.5 py-1 text-[11px] font-medium text-[#9292A3] hover:text-[#F5F5F7] cursor-pointer'
                }
              >
                {secs}s
              </button>
            ))}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const val = Number(customSeconds);
                if (Number.isFinite(val) && val >= 10 && val <= 300) {
                  void runControl('set_timer', { seconds: Math.round(val) });
                }
              }}
              className="flex items-center gap-1.5 ml-1"
            >
              <input
                type="number"
                min={10}
                max={300}
                value={customSeconds}
                onChange={(e) => setCustomSeconds(e.target.value)}
                aria-label="Custom bid timer seconds"
                className="w-16 rounded-lg border border-[#292936] bg-[#12121A] px-2 py-1 text-xs font-bold tabular-nums text-[#F5F5F7]"
              />
              <Button type="submit" size="sm" variant="outline" isLoading={busyAction === 'set_timer'}>
                Set
              </Button>
            </form>
          </div>
        </div>

        {/* Stage / Break Song (Backblaze B2) */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#292936]/80 px-5 py-2.5 bg-[#0A0A0F]/40">
          <div className="flex items-center gap-2 text-xs text-[#9292A3]">
            <Music className="h-3.5 w-3.5 text-[#A78BFA]" />
            <span className="font-semibold text-[#D1C4FF]">Break / Stage Song (B2):</span>
            {stageMusicUrl ? (
              <span className="inline-flex items-center gap-1.5 rounded-md border border-[#27C98A]/40 bg-[#27C98A]/10 px-2 py-0.5 text-[11px] font-semibold text-[#27C98A]">
                Ready · Loops on Sponsor Overlay
              </span>
            ) : (
              <span>No audio uploaded (optional)</span>
            )}
          </div>
          <div className="flex items-center gap-2">
            <input
              ref={musicInputRef}
              type="file"
              accept="audio/mpeg,audio/mp3,audio/mp4,audio/x-m4a,audio/wav,audio/ogg,audio/webm,.mp3,.m4a,.wav,.ogg"
              className="hidden"
              onChange={async (e) => {
                const file = e.target.files?.[0];
                e.target.value = '';
                if (!file) return;
                setUploadingMusic(true);
                try {
                  const fd = new FormData();
                  fd.append('assetType', 'stage_music');
                  fd.append('file', file);
                  const res = await fetch(`/api/tournaments/${tournament.slug}/assets/upload`, {
                    method: 'POST',
                    body: fd,
                  });
                  const json = await res.json().catch(() => ({}));
                  if (!res.ok) {
                    pushToast({
                      tone: 'error',
                      title: json.error ?? 'Stage song upload failed',
                    });
                    return;
                  }
                  setStageMusicUrl(json.url ?? null);
                  pushToast({
                    tone: 'success',
                    title: 'Stage song uploaded to Backblaze B2',
                  });
                  void sendAnnouncement({ type: 'SYNC_STATE', timestamp: Date.now() });
                  onMutated();
                } finally {
                  setUploadingMusic(false);
                }
              }}
            />
            <Button
              type="button"
              size="sm"
              variant="secondary"
              isLoading={uploadingMusic}
              leftIcon={<Music className="h-3.5 w-3.5" />}
              onClick={() => musicInputRef.current?.click()}
            >
              {stageMusicUrl ? 'Replace Song' : 'Upload Song (MP3/WAV)'}
            </Button>
            {stageMusicUrl && (
              <Button
                type="button"
                size="sm"
                variant="ghost"
                disabled={uploadingMusic}
                leftIcon={<Trash2 className="h-3.5 w-3.5 text-[#F06464]" />}
                onClick={async () => {
                  setUploadingMusic(true);
                  try {
                    const res = await fetch(`/api/tournaments/${tournament.slug}/assets/upload`, {
                      method: 'DELETE',
                    });
                    if (res.ok) {
                      setStageMusicUrl(null);
                      pushToast({ tone: 'info', title: 'Stage song removed' });
                      void sendAnnouncement({ type: 'SYNC_STATE', timestamp: Date.now() });
                      onMutated();
                    }
                  } finally {
                    setUploadingMusic(false);
                  }
                }}
              >
                Remove
              </Button>
            )}
          </div>
        </div>

        {/* Stage Projector Message Broadcast Bar */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!stageMessageInput.trim()) return;
            const msg = stageMessageInput.trim();
            void sendAnnouncement({
              type: 'STAGE_MESSAGE',
              message: msg,
              timestamp: Date.now(),
            });
            showPopup({
              id: `stage-${Date.now()}`,
              kind: 'stage_message',
              message: `Sent to Projector: ${msg}`,
            });
            setStageMessageInput('');
          }}
          className="flex flex-wrap items-center gap-2 border-t border-[#292936]/70 px-5 py-2.5 bg-[#0A0A0F]/40"
        >
          <input
            type="text"
            value={stageMessageInput}
            onChange={(e) => setStageMessageInput(e.target.value)}
            placeholder="Send announcement to Live Screen (e.g. Auction starts in 5 mins!)"
            className="flex-1 min-w-[220px] rounded-lg border border-[#292936] bg-[#12121A] px-3 py-1.5 text-xs text-[#F5F5F7] placeholder:text-[#6B6B7D]"
          />
          <Button type="submit" size="sm" variant="secondary">
            Announce on Live Screen
          </Button>
        </form>
      </Card>

      {/* SOLD / UNSOLD Announcement Overlay */}
      <AnimatePresence>
        {announcement && (
          <motion.div
            variants={auctionOutcomeBanner}
            initial="hidden"
            animate="visible"
            exit="exit"
            className={
              announcement.type === 'SOLD'
                ? 'rounded-2xl border border-[#27C98A] bg-[#27C98A]/15 px-6 py-4 text-center'
                : 'rounded-2xl border border-[#F06464] bg-[#F06464]/15 px-6 py-4 text-center'
            }
          >
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#D1C4FF]">
              {announcement.type === 'SOLD' ? 'PLAYER SOLD · കളി തുടങ്ങട്ടെ' : 'PLAYER UNSOLD'}
            </p>
            <p className="mt-1 text-xl font-bold text-[#F5F5F7]">
              {announcement.playerName}
              {announcement.type === 'SOLD' && announcement.teamName
                ? ` → ${announcement.teamName} (${formatCurrencyINR(announcement.price)})`
                : ''}
            </p>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Main Live Stage */}
      {currentLot && currentPlayer ? (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Player Card + Up Next Column */}
          <div className="lg:col-span-4 space-y-5">
            <div className="flex justify-center">
              <PlayerCard
                size="lg"
                theme="tournament_edition"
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

            {queuedLots.length > 0 && (
              <Card>
                <CardHeader className="py-3">
                  <CardTitle className="text-xs uppercase tracking-wider text-[#D1C4FF]">
                    Up Next Queue ({queuedLots.length})
                  </CardTitle>
                </CardHeader>
                <CardContent className="divide-y divide-[#292936]/70 p-0">
                  {queuedLots.slice(0, 4).map((q) => (
                    <div key={q.id} className="flex items-center justify-between px-4 py-2.5 text-xs">
                      <div className="min-w-0">
                        <p className="truncate font-semibold text-[#F5F5F7]">
                          #{q.lot_order} · {q.players?.full_name ?? 'Player'}
                        </p>
                        <p className="text-[11px] text-[#9292A3]">
                          {q.players?.position} · {q.players?.department} ·{' '}
                          {formatCurrencyINR(q.starting_price)}
                        </p>
                      </div>
                      <Badge variant="default">Queued</Badge>
                    </div>
                  ))}
                </CardContent>
              </Card>
            )}
          </div>

          {/* Bidding, Floor Bid & Resolution Column */}
          <div className="lg:col-span-8 space-y-5">
            <Card elevated>
              <CardContent className="p-6 space-y-6">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#A78BFA]">
                      Lot #{currentLot.lot_order} · Current Highest Bid
                    </span>
                    <p className="mt-1 text-4xl font-extrabold tabular-nums text-[#F5F5F7] sm:text-5xl">
                      {auction && auction.current_highest_bid > 0
                        ? formatCurrencyINR(auction.current_highest_bid)
                        : formatCurrencyINR(currentLot.starting_price)}
                    </p>
                    <p className="mt-1 text-xs text-[#9292A3]">
                      Base Price: {formatCurrencyINR(currentLot.starting_price)} · Min Next Bid:{' '}
                      <strong className="text-[#D1C4FF]">{formatCurrencyINR(minNextBid)}</strong>
                    </p>
                  </div>

                  <div className="flex flex-col items-end gap-2">
                    <AuctionCountdown
                      countdownEndsAt={auction?.countdown_ends_at ?? null}
                      pausedRemainingSeconds={auction?.paused_remaining_seconds ?? null}
                      status={auction?.status ?? 'not_started'}
                      clockOffsetMs={clockOffsetMs}
                      className="text-2xl px-4 py-2.5"
                    />
                    {(auction?.status === 'live' || auction?.status === 'paused') && (
                      <div className="flex gap-1.5">
                        <button
                          type="button"
                          onClick={() => runControl('extend_timer', { seconds: 15 })}
                          className="rounded-md border border-[#292936] bg-[#0A0A0F] px-2 py-0.5 text-[11px] font-semibold text-[#27C98A] hover:border-[#27C98A] cursor-pointer"
                        >
                          +15s
                        </button>
                        <button
                          type="button"
                          onClick={() => runControl('extend_timer', { seconds: 30 })}
                          className="rounded-md border border-[#292936] bg-[#0A0A0F] px-2 py-0.5 text-[11px] font-semibold text-[#27C98A] hover:border-[#27C98A] cursor-pointer"
                        >
                          +30s
                        </button>
                      </div>
                    )}
                  </div>
                </div>

                {/* Highest Bidding Team + Hammer Controls */}
                <div className="rounded-xl border border-[#292936] bg-[#0A0A0F] p-4 flex flex-wrap items-center justify-between gap-4">
                  {highestTeam ? (
                    <div className="flex items-center gap-3">
                      <div
                        className="flex h-11 w-11 items-center justify-center rounded-xl text-xs font-bold text-white"
                        style={{ backgroundColor: highestTeam.primary_color }}
                      >
                        {highestTeam.short_code}
                      </div>
                      <div>
                        <p className="text-[11px] uppercase tracking-wider text-[#27C98A] font-semibold">
                          Leading Franchise
                        </p>
                        <p className="text-base font-bold text-[#F5F5F7]">{highestTeam.name}</p>
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-center gap-2 text-sm text-[#9292A3]">
                      <Gavel className="h-4 w-4 text-[#A78BFA]" />
                      Awaiting opening bid from Teams or Stage...
                    </div>
                  )}

                  <div className="flex flex-wrap gap-2">
                    <Button
                      variant="success"
                      size="lg"
                      disabled={!highestTeam || (auction?.current_highest_bid ?? 0) <= 0}
                      isLoading={busyAction === 'mark_sold'}
                      onClick={() => runControl('mark_sold')}
                      leftIcon={<CheckCircle2 className="h-4 w-4" />}
                    >
                      Mark Sold
                    </Button>
                    <Button
                      variant="danger"
                      size="lg"
                      isLoading={busyAction === 'mark_unsold'}
                      onClick={() => runControl('mark_unsold')}
                      leftIcon={<XCircle className="h-4 w-4" />}
                    >
                      Mark Unsold
                    </Button>
                  </div>
                </div>

                {/* Auctioneer Floor Bid Desk (for Verbal / Stage Paddle Bids) */}
                {teams.length > 0 && auction?.status === 'live' && (
                  <div className="rounded-xl border border-[#6C4DFF]/30 bg-[#0A0A0F]/90 p-4 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#D1C4FF]">
                        <Hand className="h-3.5 w-3.5 text-[#6C4DFF]" />
                        Stage Floor Bid (On Behalf of Team)
                      </span>
                      <div className="flex gap-1.5">
                        {[0, 1000, 2500, 5000].map((bump) => (
                          <button
                            key={bump}
                            type="button"
                            onClick={() => setFloorBump(bump)}
                            className={cn(
                              'rounded-md border px-2 py-0.5 text-[11px] font-semibold cursor-pointer',
                              floorBump === bump
                                ? 'border-[#6C4DFF] bg-[#6C4DFF]/20 text-[#D1C4FF]'
                                : 'border-[#292936] bg-[#12121A] text-[#9292A3]'
                            )}
                          >
                            {bump === 0 ? 'Min' : `+${bump / 1000}k`}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                      {teams.map((tm) => {
                        const selected = floorTeamId === tm.id;
                        const isLeading = highestTeam?.id === tm.id;
                        return (
                          <button
                            key={tm.id}
                            type="button"
                            disabled={isLeading}
                            onClick={() => setFloorTeamId(tm.id)}
                            className={cn(
                              'flex items-center gap-2 rounded-lg border px-2.5 py-2 text-left text-xs transition cursor-pointer disabled:opacity-45',
                              selected
                                ? 'border-[#6C4DFF] bg-[#6C4DFF]/20 text-[#F5F5F7]'
                                : 'border-[#292936] bg-[#12121A] text-[#9292A3] hover:text-[#F5F5F7]'
                            )}
                          >
                            <span
                              className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-[10px] font-bold text-white"
                              style={{ backgroundColor: tm.primary_color }}
                            >
                              {tm.short_code}
                            </span>
                            <span className="truncate font-semibold">{tm.name}</span>
                          </button>
                        );
                      })}
                    </div>

                    <Button
                      type="button"
                      variant="primary"
                      size="md"
                      className="w-full"
                      disabled={!floorTeamId || highestTeam?.id === floorTeamId}
                      isLoading={busyAction === 'floor_bid'}
                      leftIcon={<Gavel className="h-4 w-4" />}
                      onClick={() =>
                        runControl('floor_bid', {
                          teamId: floorTeamId,
                          amount: floorBidAmount,
                        })
                      }
                    >
                      Record Floor Bid · {formatCurrencyINR(floorBidAmount)} for{' '}
                      {teams.find((t) => t.id === floorTeamId)?.name ?? 'Selected Team'}
                    </Button>
                  </div>
                )}

                {/* Bid History */}
                <div className="space-y-2">
                  <h4 className="text-xs font-semibold uppercase tracking-wider text-[#D1C4FF]">
                    Live Bid Log ({lotBids.length})
                  </h4>
                  <div className="max-h-44 overflow-y-auto divide-y divide-[#292936]/70 rounded-xl border border-[#292936] bg-[#0A0A0F]/80">
                    {lotBids.length === 0 ? (
                      <p className="p-4 text-xs text-[#9292A3]">No bids placed for this lot yet.</p>
                    ) : (
                      lotBids.map((b, idx) => {
                        const team = teams.find((t) => t.id === b.team_id);
                        return (
                          <div key={b.id} className="flex items-center justify-between px-4 py-2.5 text-xs">
                            <div className="flex items-center gap-2.5">
                              {idx === 0 && <Badge variant="purple">Highest</Badge>}
                              <span className="font-semibold text-[#F5F5F7]">
                                {team?.name ?? 'Team'}
                              </span>
                            </div>
                            <div className="flex items-center gap-3">
                              <span className="font-bold tabular-nums text-[#27C98A]">
                                {formatCurrencyINR(b.amount)}
                              </span>
                              <span className="text-[#6B6B7D]">
                                {new Date(b.created_at).toLocaleTimeString()}
                              </span>
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          <EmptyState
            title="No Player Currently on the Block"
            description={
              queuedLots.length > 0
                ? `${queuedLots.length} players are queued. Click "Present Next Player" or pick any player below.`
                : 'All queued lots have been resolved. Register or re-queue unsold players to continue.'
            }
            action={
              queuedLots.length > 0 ? (
                <Button
                  onClick={() => runControl('next_player')}
                  isLoading={busyAction === 'next_player'}
                  leftIcon={<SkipForward className="h-4 w-4" />}
                >
                  Present Next Player
                </Button>
              ) : undefined
            }
          />

          {queuedLots.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle className="text-sm">Pick Specific Queued Lot to Present</CardTitle>
              </CardHeader>
              <CardContent className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {queuedLots.slice(0, 9).map((q) => (
                  <div
                    key={q.id}
                    className="flex items-center justify-between rounded-xl border border-[#292936] bg-[#0A0A0F] p-3 text-xs"
                  >
                    <div className="min-w-0 pr-2">
                      <p className="truncate font-bold text-[#F5F5F7]">
                        #{q.lot_order} · {q.players?.full_name ?? 'Player'}
                      </p>
                      <p className="text-[11px] text-[#9292A3]">
                        {q.players?.position} · {formatCurrencyINR(q.starting_price)}
                      </p>
                    </div>
                    <Button
                      size="sm"
                      variant="secondary"
                      disabled={auction?.status === 'paused'}
                      isLoading={busyAction === 'next_player'}
                      onClick={() => runControl('next_player', { lotId: q.id })}
                    >
                      Bring Now
                    </Button>
                  </div>
                ))}
              </CardContent>
            </Card>
          )}
        </div>
      )}

      {/* Live Team Purse & Squad Tracker Strip */}
      {teams.length > 0 && (
        <Card>
          <CardHeader className="py-3.5">
            <CardTitle className="flex items-center gap-2 text-xs uppercase tracking-wider text-[#D1C4FF]">
              <Users className="h-3.5 w-3.5 text-[#6C4DFF]" />
              Live Franchise Purse Standings
            </CardTitle>
          </CardHeader>
          <CardContent className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {teams.map((tm) => {
              const isLeading = highestTeam?.id === tm.id;
              const pct =
                tm.initial_purse > 0
                  ? Math.max(0, Math.min(100, Math.round((tm.remaining_purse / tm.initial_purse) * 100)))
                  : 0;
              return (
                <div
                  key={tm.id}
                  className={cn(
                    'rounded-xl border p-3.5 space-y-2 transition-colors',
                    isLeading
                      ? 'border-[#27C98A] bg-[#27C98A]/10'
                      : 'border-[#292936] bg-[#0A0A0F]'
                  )}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-[10px] font-bold text-white"
                        style={{ backgroundColor: tm.primary_color }}
                      >
                        {tm.short_code}
                      </span>
                      <span className="truncate text-xs font-bold text-[#F5F5F7]">
                        {tm.name}
                      </span>
                    </div>
                    {isLeading && <Badge variant="success">Leading</Badge>}
                  </div>
                  <div className="flex items-baseline justify-between text-xs">
                    <span className="text-[#9292A3]">Purse Left</span>
                    <span className="font-bold tabular-nums text-[#27C98A]">
                      {formatCurrencyINR(tm.remaining_purse)}
                    </span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#191923]">
                    <div
                      className="h-full rounded-full bg-[#6C4DFF] transition-all duration-300"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
