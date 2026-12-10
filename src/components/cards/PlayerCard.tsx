'use client';

import * as React from 'react';
import { motion } from 'motion/react';
import { User } from 'lucide-react';
import { cn, formatCurrencyINR } from '@/lib/utils';
import {
  PLAYER_CARD_THEMES,
  type PlayerCardThemeId,
} from '@/brand/tokens';
import { TkmLelamCrest } from '@/components/brand/TkmLelamLogo';

export interface PlayerCardStats {
  pac?: number;
  sho?: number;
  pas?: number;
  dri?: number;
  def?: number;
  phy?: number;
}

export interface PlayerCardData {
  id: string;
  fullName: string;
  department: string;
  academicYear: string;
  jerseyNumber: number | string;
  position: 'GK' | 'DEF' | 'MID' | 'FWD' | string;
  basePrice: number;
  soldPrice?: number | null;
  soldTeamName?: string | null;
  photoUrl?: string | null;
  stats?: PlayerCardStats | null;
  tournamentName?: string;
  status?: 'registered' | 'in_pool' | 'live' | 'sold' | 'unsold';
}

export function PlayerCard({
  player,
  theme = 'classic_purple',
  size = 'md',
  interactive = true,
  className,
}: {
  player: PlayerCardData;
  theme?: PlayerCardThemeId;
  size?: 'sm' | 'md' | 'lg';
  interactive?: boolean;
  className?: string;
}) {
  const spec = PLAYER_CARD_THEMES[theme];
  const stats = player.stats ?? {};
  const displayStats = [
    { label: 'PAC', value: stats.pac },
    { label: 'SHO', value: stats.sho },
    { label: 'DRI', value: stats.dri },
    { label: 'PHY', value: stats.phy },
  ].filter((item) => typeof item.value === 'number');

  const sizeClasses =
    size === 'sm'
      ? 'w-[220px] p-3.5 rounded-2xl'
      : size === 'lg'
        ? 'w-full max-w-[340px] p-5 rounded-3xl'
        : 'w-full max-w-[280px] p-4 rounded-2xl';

  return (
    <motion.article
      whileHover={interactive ? { y: -4 } : undefined}
      transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
      style={{
        background: spec.frameGradient,
        borderColor: spec.borderColor,
      }}
      className={cn(
        'relative overflow-hidden border shadow-[0_18px_48px_rgba(0,0,0,0.55)] select-none',
        sizeClasses,
        className
      )}
    >
      {/* Subtle geometric chevron accent in card background */}
      <svg
        aria-hidden="true"
        viewBox="0 0 280 380"
        fill="none"
        className="pointer-events-none absolute inset-0 h-full w-full opacity-20"
      >
        <path
          d="M0 70L140 16L280 70"
          stroke={spec.accentColor}
          strokeWidth="1.2"
        />
        <path
          d="M24 310L140 245L256 310"
          stroke={spec.secondaryAccent}
          strokeOpacity="0.4"
          strokeWidth="1"
        />
        <rect
          x="10"
          y="10"
          width="260"
          height="360"
          rx="14"
          stroke={spec.secondaryAccent}
          strokeOpacity="0.16"
        />
      </svg>

      {/* Top Metadata Bar */}
      <div className="relative z-10 flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <TkmLelamCrest size={18} />
          <span className="text-[10px] font-bold tracking-[0.14em] text-[#D1C4FF] uppercase">
            TKM LELAM
          </span>
        </div>
        <span
          style={{
            backgroundColor: spec.badgeBg,
            color: spec.secondaryAccent,
          }}
          className="rounded-md px-2 py-0.5 text-[10px] font-bold tracking-[0.1em] uppercase"
        >
          {player.position} · #{player.jerseyNumber}
        </span>
      </div>

      {/* Portrait Cutout Stage */}
      <div className="relative z-10 mt-3 flex flex-col items-center">
        <div
          className="relative flex h-36 w-full items-end justify-center overflow-hidden rounded-xl border border-white/10 bg-[#0A0A0F]/65"
        >
          <div
            className="pointer-events-none absolute inset-x-0 bottom-0 h-16"
            style={{
              background: `linear-gradient(to top, ${spec.accentColor}30, transparent)`,
            }}
          />
          {player.photoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={player.photoUrl}
              alt={`${player.fullName} portrait`}
              className="relative z-10 h-full w-full object-contain object-bottom"
            />
          ) : (
            <div className="relative z-10 flex h-full w-full flex-col items-center justify-center text-[#9292A3]">
              <User className="h-14 w-14 opacity-45" />
            </div>
          )}

          {player.status === 'sold' && (
            <span className="absolute right-2 top-2 z-20 rounded-md bg-[#27C98A] px-2 py-0.5 text-[10px] font-bold tracking-wider text-[#0A0A0F] uppercase">
              SOLD
            </span>
          )}
          {player.status === 'live' && (
            <span className="absolute right-2 top-2 z-20 rounded-md bg-[#F06464] px-2 py-0.5 text-[10px] font-bold tracking-wider text-[#F5F5F7] uppercase">
              ON BLOCK
            </span>
          )}
        </div>
      </div>

      {/* Player Identity */}
      <div className="relative z-10 mt-3 border-b border-white/10 pb-2.5">
        {player.tournamentName && (
          <p className="truncate text-[10px] font-semibold tracking-[0.12em] text-[#9292A3] uppercase">
            {player.tournamentName}
          </p>
        )}
        <h4 className="mt-0.5 truncate text-base font-bold tracking-tight text-[#F5F5F7] uppercase">
          {player.fullName}
        </h4>
        <div className="mt-1 flex items-center justify-between text-[11px] text-[#9292A3]">
          <span className="font-medium text-[#D1C4FF]">{player.department}</span>
          <span>{player.academicYear}</span>
        </div>
      </div>

      {/* Valuation Strip */}
      <div className="relative z-10 mt-2.5 flex items-center justify-between gap-2 text-xs">
        <div>
          <span className="block text-[10px] uppercase tracking-[0.08em] text-[#9292A3]">
            Base Price
          </span>
          <span className="font-bold tabular-nums text-[#F5F5F7]">
            {formatCurrencyINR(player.basePrice)}
          </span>
        </div>
        {typeof player.soldPrice === 'number' && player.soldPrice > 0 && (
          <div className="text-right">
            <span className="block text-[10px] uppercase tracking-[0.08em] text-[#27C98A]">
              {player.soldTeamName ? player.soldTeamName : 'Sold Price'}
            </span>
            <span className="font-bold tabular-nums text-[#27C98A]">
              {formatCurrencyINR(player.soldPrice)}
            </span>
          </div>
        )}
      </div>

      {/* Optional Stats Strip */}
      {displayStats.length > 0 && (
        <div className="relative z-10 mt-3 grid grid-cols-4 gap-1.5 rounded-lg border border-white/10 bg-[#0A0A0F]/60 px-2 py-1.5 text-center">
          {displayStats.map((stat) => (
            <div key={stat.label}>
              <span className="block text-[9px] font-semibold tracking-wider text-[#9292A3]">
                {stat.label}
              </span>
              <span className="text-xs font-bold tabular-nums text-[#F5F5F7]">
                {stat.value}
              </span>
            </div>
          ))}
        </div>
      )}
    </motion.article>
  );
}
