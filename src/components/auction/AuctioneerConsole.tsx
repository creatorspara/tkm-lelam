'use client';

import * as React from 'react';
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
import { PlayerCard } from '@/components/cards/PlayerCard';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { EmptyState } from '@/components/ui/States';
import { useToast } from '@/components/ui/Toast';
import { formatCurrencyINR } from '@/lib/utils';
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
  const [clockOffsetMs, setClockOffsetMs] = React.useState(0);
  const [customSeconds, setCustomSeconds] = React.useState(
    String(initialAuction?.timer_seconds ?? tournament.countdown_seconds ?? 30)
  );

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

  const handleBroadcast = React.useCallback((ev: AuctionBroadcastEvent) => {
    if (ev.type === 'SOLD' || ev.type === 'UNSOLD') {
      setAnnouncement(ev);
      setTimeout(() => setAnnouncement(null), 3500);
      return;
    }

    if (ev.type === 'BID_PLACED' && ev.price && ev.teamId) {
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
    }
  }, [initialAuction, initialTeams, initialLots, initialBids]);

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

  const runControl = async (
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
      | 'extend_timer',
    opts?: { lotId?: string; seconds?: number }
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
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        pushToast({ tone: 'error', title: 'Action rejected', description: json.error });
        return;
      }

      if (action === 'mark_sold' && currentPlayer && highestTeam) {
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
        const ev: AuctionBroadcastEvent = {
          type: 'UNSOLD',
          playerName: currentPlayer.full_name,
          timestamp: Date.now(),
        };
        setAnnouncement(ev);
        setTimeout(() => setAnnouncement(null), 3000);
        void sendAnnouncement(ev);
      } else if (
        (action === 'set_timer' || action === 'extend_timer') &&
        json.result
      ) {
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
  };

  return (
    <div className="space-y-6">
      {/* Control Header */}
      <Card>
        <CardHeader className="flex-col sm:flex-row sm:items-center">
          <div className="space-y-1">
            <div className="flex items-center gap-2.5">
              <Badge variant={auction?.status === 'live' ? 'live' : auction?.status === 'paused' ? 'warning' : 'default'}>
                {auction?.status ?? 'not_started'}
              </Badge>
              <span className="inline-flex items-center gap-1.5 text-[11px] text-[#9292A3]">
                <Radio className={connected ? 'h-3.5 w-3.5 text-[#27C98A]' : 'h-3.5 w-3.5 text-[#9292A3]'} />
                {connected ? 'Realtime Connected' : 'Connecting Realtime...'}
              </span>
            </div>
            <CardTitle className="text-lg">Auctioneer Live Control Desk</CardTitle>
            <CardDescription>
              {queuedLots.length} queued lots remaining · Base increment {formatCurrencyINR(auction?.bid_increment_default ?? 1000)}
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
          </div>
        </CardHeader>

        {/* Live Bid Timer Controls */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#292936]/80 px-5 py-3 bg-[#0A0A0F]/60">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#D1C4FF]">
              <Timer className="h-3.5 w-3.5 text-[#6C4DFF]" />
              Bid Timer ({auction?.timer_seconds ?? 30}s / lot)
            </span>
            {(auction?.status === 'live' || auction?.status === 'paused') && (
              <>
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  isLoading={busyAction === 'extend_timer'}
                  leftIcon={<Plus className="h-3 w-3" />}
                  onClick={() => runControl('extend_timer', { seconds: 15 })}
                >
                  +15s
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  isLoading={busyAction === 'extend_timer'}
                  leftIcon={<Plus className="h-3 w-3" />}
                  onClick={() => runControl('extend_timer', { seconds: 30 })}
                >
                  +30s
                </Button>
              </>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {[15, 30, 45, 60, 90].map((secs) => (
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
              <Button
                type="submit"
                size="sm"
                variant="outline"
                isLoading={busyAction === 'set_timer'}
              >
                Set
              </Button>
            </form>
          </div>
        </div>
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
          {/* Player Card Column */}
          <div className="lg:col-span-4 flex justify-center">
            <PlayerCard
              size="lg"
              theme="classic_purple"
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

          {/* Bidding & Resolution Column */}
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
                      Base Price: {formatCurrencyINR(currentLot.starting_price)}
                    </p>
                  </div>

                  <AuctionCountdown
                    countdownEndsAt={auction?.countdown_ends_at ?? null}
                    pausedRemainingSeconds={auction?.paused_remaining_seconds ?? null}
                    status={auction?.status ?? 'not_started'}
                    clockOffsetMs={clockOffsetMs}
                  />
                </div>

                {/* Highest Bidding Team */}
                <div className="rounded-xl border border-[#292936] bg-[#0A0A0F] p-4 flex items-center justify-between gap-4">
                  {highestTeam ? (
                    <div className="flex items-center gap-3">
                      <div
                        className="flex h-10 w-10 items-center justify-center rounded-xl text-xs font-bold text-white"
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
                      Awaiting opening bid from Team Owners...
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

                {/* Bid History */}
                <div className="space-y-2">
                  <h4 className="text-xs font-semibold uppercase tracking-wider text-[#D1C4FF]">
                    Live Bid Log ({lotBids.length})
                  </h4>
                  <div className="max-h-48 overflow-y-auto divide-y divide-[#292936]/70 rounded-xl border border-[#292936] bg-[#0A0A0F]/80">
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
        <EmptyState
          title="No Player Currently on the Block"
          description={
            queuedLots.length > 0
              ? `${queuedLots.length} players are queued. Click "Next Player" to present the next lot.`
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
      )}
    </div>
  );
}
