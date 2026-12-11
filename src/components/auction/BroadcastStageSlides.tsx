'use client';

import * as React from 'react';
import { Trophy, Sparkles, Clock } from 'lucide-react';
import type { PurchaseRow } from '@/types/database';
import type { LotWithPlayer } from '@/components/auction/AuctioneerConsole';
import type { PublicTeamSummary } from '@/components/auction/PublicLiveViewer';
import { PitchGeometryBackdrop, DynamicChevronBackdrop } from '@/components/brand/Patterns';
import { TkmLelamLogo } from '@/components/brand/TkmLelamLogo';
import { formatCurrencyINR } from '@/lib/utils';

export type DynamicSlideKind = 'leaderboard' | 'top_buys' | 'up_next';

export function BroadcastStageSlide({
  kind,
  tournamentName,
  tournamentSeason,
  teams,
  lots,
  purchases,
}: {
  kind: DynamicSlideKind;
  tournamentName: string;
  tournamentSeason: string;
  teams: PublicTeamSummary[];
  lots: LotWithPlayer[];
  purchases: PurchaseRow[];
}) {
  const soldLots = React.useMemo(
    () =>
      lots
        .filter((l) => l.status === 'sold' && l.players && (l.final_price ?? 0) > 0)
        .sort((a, b) => (b.final_price ?? 0) - (a.final_price ?? 0))
        .slice(0, 4),
    [lots]
  );

  const queuedLots = React.useMemo(
    () =>
      lots
        .filter((l) => l.status === 'queued' && l.players)
        .sort((a, b) => a.lot_order - b.lot_order)
        .slice(0, 4),
    [lots]
  );

  const poolStars = React.useMemo(
    () =>
      lots
        .filter((l) => l.status === 'queued' && l.players)
        .sort((a, b) => b.starting_price - a.starting_price)
        .slice(0, 4),
    [lots]
  );

  return (
    <div className="relative flex h-full w-full flex-col justify-between overflow-hidden bg-[#0A0A0F] px-8 py-10 sm:px-14 lg:px-20 lg:py-14">
      <PitchGeometryBackdrop className="pointer-events-none absolute inset-0 h-full w-full opacity-20" />
      <DynamicChevronBackdrop className="pointer-events-none absolute inset-x-0 bottom-0 h-72 w-full opacity-15" />

      {/* Top Broadcast Header */}
      <div className="relative z-10 flex items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <TkmLelamLogo variant="monogram" size="md" />
          <div>
            <p className="text-[11px] font-extrabold uppercase tracking-[0.22em] text-[#A78BFA]">
              {tournamentName} · {tournamentSeason}
            </p>
            <h2 className="text-2xl font-extrabold tracking-tight text-[#F5F5F7] sm:text-3xl lg:text-4xl">
              {kind === 'leaderboard' && 'Franchise Purse & Squad Standings'}
              {kind === 'top_buys' &&
                (soldLots.length > 0 ? 'Top Signings So Far' : 'Featured Marquee Pool Stars')}
              {kind === 'up_next' && 'Up Next in the Auction Pool'}
            </h2>
          </div>
        </div>

        <div className="hidden sm:inline-flex items-center gap-2 rounded-full border border-[#6C4DFF]/40 bg-[#12121A]/90 px-4 py-2 text-xs font-bold uppercase tracking-[0.18em] text-[#D1C4FF]">
          {kind === 'leaderboard' && <Trophy className="h-4 w-4 text-[#A78BFA]" />}
          {kind === 'top_buys' && <Sparkles className="h-4 w-4 text-[#27C98A]" />}
          {kind === 'up_next' && <Clock className="h-4 w-4 text-[#F2B84B]" />}
          <span>Live Tournament Feed</span>
        </div>
      </div>

      {/* Main Slide Body */}
      <div className="relative z-10 my-auto py-6">
        {kind === 'leaderboard' && (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-2 xl:grid-cols-4">
            {teams.slice(0, 8).map((team) => {
              const squadCount = purchases.filter((p) => p.team_id === team.id).length;
              const initialPurse = team.initial_purse ?? 0;
              const remainingPurse = team.remaining_purse ?? 0;
              const pursePct =
                initialPurse > 0 ? Math.max(0, Math.min(100, (remainingPurse / initialPurse) * 100)) : 100;

              return (
                <div
                  key={team.id}
                  className="rounded-2xl border border-[#292936] bg-[#12121A]/90 p-5 shadow-[0_18px_50px_-20px_rgba(0,0,0,0.85)]"
                  style={{ borderTop: `3px solid ${team.primary_color || '#6C4DFF'}` }}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className="inline-flex h-10 w-10 items-center justify-center rounded-xl text-xs font-extrabold text-[#F5F5F7]"
                      style={{ backgroundColor: team.primary_color || '#6C4DFF' }}
                    >
                      {team.short_code}
                    </span>
                    <span className="rounded-md border border-[#292936] bg-[#0A0A0F] px-2.5 py-1 text-xs font-bold tabular-nums text-[#D1C4FF]">
                      {squadCount} / {team.max_squad_size} XI
                    </span>
                  </div>
                  <p className="mt-3 truncate text-lg font-extrabold text-[#F5F5F7]">{team.name}</p>
                  <p className="mt-1 text-[11px] font-semibold uppercase tracking-[0.16em] text-[#9292A3]">
                    Remaining Purse
                  </p>
                  <p className="mt-0.5 text-2xl font-extrabold tabular-nums text-[#27C98A]">
                    {initialPurse > 0 ? formatCurrencyINR(remainingPurse) : `${squadCount} Signed`}
                  </p>
                  <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-[#191923]">
                    <div
                      className="h-full rounded-full transition-all duration-500"
                      style={{
                        width: `${pursePct}%`,
                        backgroundColor: team.primary_color || '#6C4DFF',
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {kind === 'top_buys' && (
          <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
            {(soldLots.length > 0 ? soldLots : poolStars).map((lot, idx) => {
              const p = lot.players!;
              const winningTeam = teams.find((t) => t.id === lot.winning_team_id);
              const price = lot.final_price ?? lot.starting_price;
              return (
                <div
                  key={lot.id}
                  className="flex flex-col justify-between rounded-2xl border border-[#292936] bg-[#12121A]/90 p-5 shadow-[0_18px_50px_-20px_rgba(0,0,0,0.85)]"
                >
                  <div>
                    <div className="flex items-center justify-between">
                      <span className="rounded-md bg-[#6C4DFF]/20 px-2.5 py-1 text-[11px] font-extrabold text-[#D1C4FF]">
                        #{idx + 1} · {p.position}
                      </span>
                      <span className="text-xs font-bold text-[#9292A3]">#{p.jersey_number}</span>
                    </div>
                    <p className="mt-4 truncate text-2xl font-extrabold text-[#F5F5F7]">
                      {p.full_name}
                    </p>
                    <p className="mt-1 text-xs font-medium text-[#9292A3]">
                      {p.department} · {p.academic_year}
                    </p>
                  </div>

                  <div className="mt-6 border-t border-[#292936] pt-4">
                    <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#9292A3]">
                      {winningTeam ? `Signed by ${winningTeam.name}` : 'Base Valuation'}
                    </p>
                    <p className="mt-1 text-3xl font-extrabold tabular-nums text-[#27C98A]">
                      {formatCurrencyINR(price)}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {kind === 'up_next' && (
          <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
            {queuedLots.length > 0 ? (
              queuedLots.map((lot) => {
                const p = lot.players!;
                return (
                  <div
                    key={lot.id}
                    className="flex flex-col justify-between rounded-2xl border border-[#292936] bg-[#12121A]/90 p-5 shadow-[0_18px_50px_-20px_rgba(0,0,0,0.85)]"
                  >
                    <div>
                      <div className="flex items-center justify-between">
                        <span className="rounded-md border border-[#F2B84B]/40 bg-[#F2B84B]/15 px-2.5 py-1 text-[11px] font-extrabold text-[#F2B84B]">
                          LOT #{lot.lot_order}
                        </span>
                        <span className="text-xs font-bold text-[#D1C4FF]">
                          {p.position} · #{p.jersey_number}
                        </span>
                      </div>
                      <p className="mt-4 truncate text-2xl font-extrabold text-[#F5F5F7]">
                        {p.full_name}
                      </p>
                      <p className="mt-1 text-xs font-medium text-[#9292A3]">
                        {p.department} · {p.academic_year}
                      </p>
                    </div>
                    <div className="mt-6 border-t border-[#292936] pt-4">
                      <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#9292A3]">
                        Starting Base Price
                      </p>
                      <p className="mt-1 text-2xl font-extrabold tabular-nums text-[#D1C4FF]">
                        {formatCurrencyINR(lot.starting_price)}
                      </p>
                    </div>
                  </div>
                );
              })
            ) : (
              <div className="col-span-full rounded-2xl border border-[#292936] bg-[#12121A]/80 p-10 text-center">
                <p className="text-xl font-bold text-[#F5F5F7]">
                  All queued players have been presented.
                </p>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Bottom Spacer for Overlay Pill */}
      <div className="h-16" />
    </div>
  );
}
