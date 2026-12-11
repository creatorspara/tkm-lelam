'use client';

import * as React from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { useRouter } from 'next/navigation';
import { Gavel, Users, Wallet, History, ListFilter, Radio, ShieldCheck, LogOut } from 'lucide-react';
import type {
  TournamentRow,
  TeamRow,
  PlayerRow,
  AuctionRow,
  BidRow,
  PurchaseRow,
} from '@/types/database';
import type { LotWithPlayer } from '@/components/auction/AuctioneerConsole';
import { useAuctionRealtime, type AuctionBroadcastEvent } from '@/hooks/useAuctionRealtime';
import { AuctionCountdown } from '@/components/auction/AuctionCountdown';
import { AuctionLivePopup, type LivePopupNotice } from '@/components/auction/AuctionLivePopup';
import { PlayerCard } from '@/components/cards/PlayerCard';
import { computeNextMinimumBid, validateBidAttempt } from '@/lib/domain/auction-rules';
import { Tabs } from '@/components/ui/Tabs';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { EmptyState } from '@/components/ui/States';
import { useToast } from '@/components/ui/Toast';
import { formatCurrencyINR } from '@/lib/utils';
import { auctionOutcomeBanner } from '@/brand/motion';

export function TeamOwnerWorkspace({
  tournament,
  initialTeam,
  managerName,
  initialAllTeams,
  initialAuction,
  initialLots,
  initialBids,
  initialPurchases,
}: {
  tournament: TournamentRow;
  initialTeam: TeamRow;
  managerName?: string | null;
  initialAllTeams: Array<Pick<TeamRow, 'id' | 'name' | 'short_code' | 'primary_color'>>;
  initialAuction: AuctionRow | null;
  initialLots: LotWithPlayer[];
  initialBids: BidRow[];
  initialPurchases: PurchaseRow[];
}) {
  const router = useRouter();
  const { pushToast } = useToast();
  const [activeTab, setActiveTab] = React.useState('bid');
  const [team, setTeam] = React.useState<TeamRow>(initialTeam);
  const [allTeams, setAllTeams] = React.useState(initialAllTeams);
  const [auction, setAuction] = React.useState<AuctionRow | null>(initialAuction);
  const [lots, setLots] = React.useState<LotWithPlayer[]>(initialLots);
  const [bids, setBids] = React.useState<BidRow[]>(initialBids);
  const [purchases, setPurchases] = React.useState<PurchaseRow[]>(initialPurchases);
  const [bidding, setBidding] = React.useState(false);
  const [extraBump, setExtraBump] = React.useState(0);
  const [announcement, setAnnouncement] = React.useState<AuctionBroadcastEvent | null>(null);
  const [popupNotice, setPopupNotice] = React.useState<LivePopupNotice | null>(null);
  const [clockOffsetMs, setClockOffsetMs] = React.useState(0);
  const popupTimerRef = React.useRef<number | null>(null);

  const showPopup = React.useCallback((notice: LivePopupNotice, durationMs = 3400) => {
    setPopupNotice(notice);
    if (popupTimerRef.current) window.clearTimeout(popupTimerRef.current);
    popupTimerRef.current = window.setTimeout(() => {
      setPopupNotice(null);
    }, durationMs);
  }, []);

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
    if (json.lots) setLots(json.lots);
    if (json.bids) setBids(json.bids);
    if (json.purchases) setPurchases(json.purchases);
    if (json.teams) {
      setAllTeams(json.teams);
      const mine = json.teams.find((t: TeamRow) => t.id === initialTeam.id);
      if (mine) {
        setTeam((prev) => ({
          ...prev,
          remaining_purse: mine.remaining_purse ?? prev.remaining_purse,
        }));
      }
    }
  }, [tournament.slug, initialTeam.id]);

  const handleBroadcast = React.useCallback((ev: AuctionBroadcastEvent) => {
    if (ev.type === 'SOLD' || ev.type === 'UNSOLD') {
      setAnnouncement(ev);
      setTimeout(() => setAnnouncement(null), 3500);
      return;
    }

    if (ev.type === 'STAGE_MESSAGE' && ev.message) {
      showPopup({
        id: `msg-${ev.timestamp}`,
        kind: 'stage_message',
        message: ev.message,
      }, 5000);
      return;
    }

    if (ev.type === 'BID_PLACED' && ev.price && ev.teamId) {
      const tm = allTeams.find((t) => t.id === ev.teamId);
      showPopup({
        id: `bid-${ev.price}-${ev.timestamp}`,
        kind: 'highest_bid',
        teamName: ev.teamName ?? tm?.name ?? 'Team',
        teamShortCode: ev.teamShortCode ?? tm?.short_code,
        teamColor: ev.teamColor ?? tm?.primary_color,
        amount: ev.price,
        extendedLabel: ev.bidExtended ? 'Timer Extended' : undefined,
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
  }, [allTeams, showPopup]);

  const { connected, sendAnnouncement } = useAuctionRealtime({
    tournamentId: tournament.id,
    auctionId: auction?.id,
    isLive: auction?.status === 'live',
    onSyncNeeded: syncState,
    onBroadcast: handleBroadcast,
  });

  const currentLot = lots.find((l) => l.id === auction?.current_auction_player_id) ?? null;
  const currentPlayer = currentLot?.players ?? null;
  const highestTeam = allTeams.find((t) => t.id === auction?.current_highest_team_id) ?? null;

  const myPurchases = purchases.filter((p) => p.team_id === team.id);
  const mySquadPlayers = myPurchases
    .map((p) => {
      const lot = lots.find((l) => l.player_id === p.player_id);
      return lot?.players ? { ...lot.players, paidPrice: p.purchase_price } : null;
    })
    .filter(Boolean) as Array<PlayerRow & { paidPrice: number }>;

  const minNextBid = currentLot
    ? computeNextMinimumBid({
        startingPrice: currentLot.starting_price,
        currentHighestBid: auction?.current_highest_bid ?? 0,
        currentHighestTeamId: auction?.current_highest_team_id ?? null,
        incrementRules: tournament.bid_increment_rules,
        defaultIncrement: auction?.bid_increment_default ?? 1000,
      })
    : 0;

  const targetBidAmount = minNextBid + extraBump;

  const bidCheck = validateBidAttempt({
    auctionStatus: auction?.status ?? 'not_started',
    lotStatus: currentLot?.status ?? null,
    startingPrice: currentLot?.starting_price ?? 0,
    currentHighestBid: auction?.current_highest_bid ?? 0,
    currentHighestTeamId: auction?.current_highest_team_id ?? null,
    bidAmount: targetBidAmount,
    biddingTeamId: team.id,
    biddingTeamRemainingPurse: team.remaining_purse,
    biddingTeamCurrentSquadCount: mySquadPlayers.length,
    biddingTeamMaxSquadSize: team.max_squad_size,
    incrementRules: tournament.bid_increment_rules,
    defaultIncrement: auction?.bid_increment_default ?? 1000,
  });

  const placeBid = async () => {
    if (!bidCheck.valid) {
      pushToast({ tone: 'warning', title: 'Bid blocked', description: bidCheck.reason });
      return;
    }
    setBidding(true);
    try {
      const res = await fetch(`/api/tournaments/${tournament.slug}/auction/bid`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ amount: targetBidAmount }),
      });
      const json = await res.json();
      if (!res.ok) {
        pushToast({ tone: 'error', title: 'Bid rejected', description: json.error });
        return;
      }
      setExtraBump(0);
      if (json.bid) {
        setAuction((prev) =>
          prev
            ? {
                ...prev,
                current_highest_bid: json.bid.amount ?? targetBidAmount,
                current_highest_team_id: team.id,
                countdown_ends_at: json.bid.countdown_ends_at ?? prev.countdown_ends_at,
              }
            : prev
        );
        void sendAnnouncement({
          type: 'BID_PLACED',
          price: json.bid.amount ?? targetBidAmount,
          teamId: team.id,
          teamName: team.name,
          teamShortCode: team.short_code,
          teamColor: team.primary_color,
          countdownEndsAt: json.bid.countdown_ends_at ?? auction?.countdown_ends_at,
          bidExtended:
            Boolean(json.bid.countdown_ends_at) &&
            json.bid.countdown_ends_at !== auction?.countdown_ends_at,
          timestamp: Date.now(),
        });
      }
      pushToast({
        tone: 'success',
        title: `Bid placed: ${formatCurrencyINR(targetBidAmount)}`,
      });
      await syncState();
    } finally {
      setBidding(false);
    }
  };

  const pursePct =
    team.initial_purse > 0
      ? Math.max(0, Math.min(100, Math.round((team.remaining_purse / team.initial_purse) * 100)))
      : 0;

  const positionBreakdown = {
    GK: mySquadPlayers.filter((p) => p.position === 'GK').length,
    DEF: mySquadPlayers.filter((p) => p.position === 'DEF').length,
    MID: mySquadPlayers.filter((p) => p.position === 'MID').length,
    FWD: mySquadPlayers.filter((p) => p.position === 'FWD').length,
  };

  const availablePool = lots
    .filter((l) => l.status === 'queued' || l.status === 'live')
    .map((l) => l.players)
    .filter(Boolean) as PlayerRow[];

  const myBidHistory = bids.filter((b) => b.team_id === team.id);

  return (
    <div className="space-y-6">
      <AuctionLivePopup notice={popupNotice} />

      {/* Team Identity & Purse Banner */}
      <Card className="border-[#6C4DFF]/35 bg-[#12121A]">
        <CardContent className="p-5 sm:p-6">
          <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex items-center gap-4">
              <div
                className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl border border-white/15 text-base font-extrabold text-white shadow-lg"
                style={{ backgroundColor: team.primary_color }}
              >
                {team.short_code}
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant="purple">Team Bidding Desk</Badge>
                  {managerName && (
                    <Badge variant="success">{managerName}</Badge>
                  )}
                  <span className="inline-flex items-center gap-1 text-[11px] text-[#9292A3]">
                    <Radio className={connected ? 'h-3 w-3 text-[#27C98A]' : 'h-3 w-3 text-[#9292A3]'} />
                    {connected ? 'Live Sync' : 'Syncing'}
                  </span>
                  <button
                    type="button"
                    onClick={async () => {
                      await fetch('/api/join/leave', { method: 'POST' });
                      router.push('/join');
                      router.refresh();
                    }}
                    className="inline-flex items-center gap-1 rounded-md border border-[#292936] bg-[#0A0A0F] px-2 py-0.5 text-[10px] font-medium text-[#9292A3] hover:text-[#F5F5F7] cursor-pointer"
                  >
                    <LogOut className="h-2.5 w-2.5" />
                    Switch Team
                  </button>
                </div>
                <h1 className="mt-1 text-xl font-bold text-[#F5F5F7] sm:text-2xl">
                  Welcome, {team.name}
                </h1>
                <p className="text-xs text-[#9292A3]">
                  {tournament.name} · {tournament.season} · <span className="font-malayalam text-[#D1C4FF]">കളി തുടങ്ങട്ടെ.</span>
                </p>
              </div>
            </div>

            {/* Purse & Squad KPIs */}
            <div className="grid grid-cols-3 gap-3 sm:gap-5">
              <div className="rounded-xl border border-[#292936] bg-[#0A0A0F] px-3.5 py-2.5">
                <span className="block text-[10px] font-semibold uppercase tracking-wider text-[#9292A3]">
                  Initial Purse
                </span>
                <span className="mt-0.5 block text-sm font-bold tabular-nums text-[#F5F5F7] sm:text-base">
                  {formatCurrencyINR(team.initial_purse)}
                </span>
              </div>
              <div className="rounded-xl border border-[#27C98A]/35 bg-[#0A0A0F] px-3.5 py-2.5">
                <span className="block text-[10px] font-semibold uppercase tracking-wider text-[#27C98A]">
                  Remaining
                </span>
                <span className="mt-0.5 block text-sm font-bold tabular-nums text-[#27C98A] sm:text-base">
                  {formatCurrencyINR(team.remaining_purse)}
                </span>
              </div>
              <div className="rounded-xl border border-[#292936] bg-[#0A0A0F] px-3.5 py-2.5">
                <span className="block text-[10px] font-semibold uppercase tracking-wider text-[#9292A3]">
                  Squad
                </span>
                <span className="mt-0.5 block text-sm font-bold tabular-nums text-[#F5F5F7] sm:text-base">
                  {mySquadPlayers.length} / {team.max_squad_size}
                </span>
              </div>
            </div>
          </div>

          <div className="mt-4 h-1.5 w-full overflow-hidden rounded-full bg-[#0A0A0F]">
            <div
              className="h-full rounded-full bg-[#6C4DFF] transition-all duration-300"
              style={{ width: `${pursePct}%` }}
            />
          </div>
        </CardContent>
      </Card>

      {/* Navigation Tabs */}
      <Tabs
        layoutId="team-owner-tabs"
        activeTab={activeTab}
        onChange={setActiveTab}
        tabs={[
          { id: 'bid', label: 'Live Bidding', icon: <Gavel className="h-3.5 w-3.5" /> },
          { id: 'squad', label: 'My Squad', icon: <Users className="h-3.5 w-3.5" />, badge: mySquadPlayers.length },
          { id: 'pool', label: 'Available Players', icon: <ListFilter className="h-3.5 w-3.5" />, badge: availablePool.length },
          { id: 'history', label: 'Bid History', icon: <History className="h-3.5 w-3.5" />, badge: myBidHistory.length },
        ]}
      />

      {/* Announcement */}
      <AnimatePresence>
        {announcement && (
          <motion.div
            variants={auctionOutcomeBanner}
            initial="hidden"
            animate="visible"
            exit="exit"
            className={
              announcement.type === 'SOLD'
                ? 'rounded-xl border border-[#27C98A] bg-[#27C98A]/15 p-4 text-center'
                : 'rounded-xl border border-[#F06464] bg-[#F06464]/15 p-4 text-center'
            }
          >
            <p className="text-xs font-bold uppercase tracking-widest text-[#D1C4FF]">
              {announcement.type}
            </p>
            <p className="mt-1 text-base font-bold text-[#F5F5F7]">
              {announcement.playerName}{' '}
              {announcement.teamName ? `→ ${announcement.teamName} (${formatCurrencyINR(announcement.price)})` : ''}
            </p>
          </motion.div>
        )}
      </AnimatePresence>

      {/* LIVE BIDDING TAB */}
      {activeTab === 'bid' && (
        <>
          {currentLot && currentPlayer ? (
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              <div className="lg:col-span-5 flex justify-center">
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

              <div className="lg:col-span-7 space-y-5">
                <Card elevated>
                  <CardContent className="p-5 sm:p-6 space-y-5">
                    <div className="flex flex-wrap items-center justify-between gap-4">
                      <div>
                        <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#A78BFA]">
                          {auction?.current_highest_team_id ? 'Current Highest Bid' : 'Opening Base Price'}
                        </span>
                        <p className="mt-1 text-4xl font-extrabold tabular-nums text-[#F5F5F7]">
                          {auction && auction.current_highest_bid > 0
                            ? formatCurrencyINR(auction.current_highest_bid)
                            : formatCurrencyINR(currentLot.starting_price)}
                        </p>
                        <p className="mt-1 text-xs text-[#9292A3]">
                          Leading:{' '}
                          <strong className={highestTeam?.id === team.id ? 'text-[#27C98A]' : 'text-[#F5F5F7]'}>
                            {highestTeam
                              ? highestTeam.id === team.id
                                ? `${highestTeam.name} (YOU)`
                                : highestTeam.name
                              : 'No bids yet'}
                          </strong>
                        </p>
                      </div>

                      <AuctionCountdown
                        countdownEndsAt={auction?.countdown_ends_at ?? null}
                        pausedRemainingSeconds={auction?.paused_remaining_seconds ?? null}
                        status={auction?.status ?? 'not_started'}
                        clockOffsetMs={clockOffsetMs}
                      />
                    </div>

                    {/* Mobile-First One-Tap Bidding Controls */}
                    <div className="rounded-2xl border border-[#292936] bg-[#0A0A0F] p-4 space-y-4">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-[#9292A3]">Quick Bump</span>
                        <span className="font-mono text-[#D1C4FF]">
                          Min Next: {formatCurrencyINR(minNextBid)}
                        </span>
                      </div>
                      <div className="grid grid-cols-4 gap-2">
                        {[0, 1000, 2500, 5000].map((bump) => (
                          <Button
                            key={bump}
                            size="sm"
                            variant={extraBump === bump ? 'primary' : 'secondary'}
                            onClick={() => setExtraBump(bump)}
                          >
                            {bump === 0 ? 'Min' : `+${bump / 1000}k`}
                          </Button>
                        ))}
                      </div>

                      <Button
                        size="xl"
                        variant={highestTeam?.id === team.id ? 'success' : 'primary'}
                        disabled={!bidCheck.valid}
                        isLoading={bidding}
                        onClick={placeBid}
                        className="w-full text-base font-bold tracking-tight"
                        leftIcon={
                          highestTeam?.id === team.id ? (
                            <ShieldCheck className="h-5 w-5" />
                          ) : (
                            <Gavel className="h-5 w-5" />
                          )
                        }
                      >
                        {highestTeam?.id === team.id
                          ? 'YOU HOLD HIGHEST BID'
                          : `PLACE BID · ${formatCurrencyINR(targetBidAmount)}`}
                      </Button>

                      {!bidCheck.valid && highestTeam?.id !== team.id && (
                        <p className="text-center text-xs text-[#F2B84B]">{bidCheck.reason}</p>
                      )}
                    </div>

                    {/* Recent Activity */}
                    <div className="space-y-2">
                      <h4 className="text-xs font-semibold uppercase tracking-wider text-[#D1C4FF]">
                        Lot Activity
                      </h4>
                      <div className="max-h-40 overflow-y-auto divide-y divide-[#292936]/70 rounded-xl border border-[#292936] bg-[#0A0A0F]/80">
                        {bids
                          .filter((b) => b.auction_player_id === currentLot.id)
                          .slice(0, 8)
                          .map((b) => {
                            const t = allTeams.find((x) => x.id === b.team_id);
                            return (
                              <div key={b.id} className="flex items-center justify-between px-3.5 py-2 text-xs">
                                <span className={b.team_id === team.id ? 'font-semibold text-[#D1C4FF]' : 'text-[#F5F5F7]'}>
                                  {t?.name ?? 'Team'} {b.team_id === team.id ? '(You)' : ''}
                                </span>
                                <span className="font-bold tabular-nums text-[#27C98A]">
                                  {formatCurrencyINR(b.amount)}
                                </span>
                              </div>
                            );
                          })}
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </div>
            </div>
          ) : (
            <EmptyState
              title="Waiting for Auctioneer"
              description="No player is currently on the block. This screen updates automatically the instant the next lot is presented."
            />
          )}
        </>
      )}

      {/* MY SQUAD TAB */}
      {activeTab === 'squad' && (
        <div className="space-y-5">
          <div className="grid grid-cols-4 gap-3">
            {(['GK', 'DEF', 'MID', 'FWD'] as const).map((pos) => (
              <Card key={pos}>
                <CardContent className="p-4 text-center">
                  <span className="text-xs font-semibold text-[#A78BFA]">{pos}</span>
                  <p className="mt-1 text-2xl font-bold tabular-nums text-[#F5F5F7]">
                    {positionBreakdown[pos]}
                  </p>
                </CardContent>
              </Card>
            ))}
          </div>
          {mySquadPlayers.length === 0 ? (
            <EmptyState
              title="No signings yet"
              description="Players you win during the live auction appear in your squad automatically."
            />
          ) : (
            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3 justify-items-center">
              {mySquadPlayers.map((p) => (
                <PlayerCard
                  key={p.id}
                  theme="classic_purple"
                  player={{
                    id: p.id,
                    fullName: p.full_name,
                    department: p.department,
                    academicYear: p.academic_year,
                    jerseyNumber: p.jersey_number,
                    position: p.position,
                    basePrice: p.base_price,
                    soldPrice: p.paidPrice,
                    soldTeamName: team.name,
                    photoUrl: p.photo_cutout_url || p.photo_original_url,
                    stats: p.stats,
                    tournamentName: tournament.name,
                    status: 'sold',
                  }}
                />
              ))}
            </div>
          )}
        </div>
      )}

      {/* AVAILABLE PLAYERS TAB */}
      {activeTab === 'pool' && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {availablePool.map((p) => (
            <Card key={p.id}>
              <CardHeader>
                <div>
                  <CardTitle className="text-sm">{p.full_name}</CardTitle>
                  <CardDescription>
                    #{p.jersey_number} · {p.department} ({p.academic_year})
                  </CardDescription>
                </div>
                <Badge variant="purple">{p.position}</Badge>
              </CardHeader>
              <CardContent className="flex items-center justify-between pt-3 text-xs">
                <span className="text-[#9292A3]">Base Price</span>
                <span className="font-bold tabular-nums text-[#F5F5F7]">
                  {formatCurrencyINR(p.base_price)}
                </span>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* BID HISTORY TAB */}
      {activeTab === 'history' && (
        <Card>
          <CardHeader>
            <div>
              <CardTitle className="flex items-center gap-2">
                <Wallet className="h-4 w-4 text-[#A78BFA]" />
                Your Franchise Bid History
              </CardTitle>
              <CardDescription>Every immutable bid placed by {team.name}.</CardDescription>
            </div>
          </CardHeader>
          <CardContent className="divide-y divide-[#292936]/70">
            {myBidHistory.length === 0 ? (
              <p className="py-4 text-xs text-[#9292A3]">No bids placed yet.</p>
            ) : (
              myBidHistory.map((b) => {
                const pl = lots.find((l) => l.player_id === b.player_id)?.players;
                return (
                  <div key={b.id} className="flex items-center justify-between py-2.5 text-xs">
                    <div>
                      <p className="font-semibold text-[#F5F5F7]">{pl?.full_name ?? 'Player'}</p>
                      <p className="text-[#6B6B7D]">{new Date(b.created_at).toLocaleString()}</p>
                    </div>
                    <span className="font-bold tabular-nums text-[#D1C4FF]">
                      {formatCurrencyINR(b.amount)}
                    </span>
                  </div>
                );
              })
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
