'use client';

import * as React from 'react';
import { motion } from 'motion/react';
import { User } from 'lucide-react';
import { cn, formatCurrencyINR } from '@/lib/utils';
import {
  PLAYER_CARD_THEMES,
  type PlayerCardThemeId,
} from '@/brand/tokens';
import {
  CARD_BACKGROUND_PRESETS,
  CARD_FONT_OPTIONS,
  THEME_DEFAULT_BACKGROUND,
  THEME_FRAME_COLORS,
  computeOverallRating,
  computeStarRating,
  type CardBackgroundPresetId,
  type CardFontStyleId,
} from '@/lib/cards/card-presets';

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
  secondPhotoUrl?: string | null;
  stats?: PlayerCardStats | null;
  ovr?: number | null;
  stars?: number | null;
  tournamentName?: string;
  status?: 'registered' | 'in_pool' | 'live' | 'sold' | 'unsold';
}

export interface PlayerCardStudioCustomization {
  backgroundPreset?: CardBackgroundPresetId;
  customBackgroundUrl?: string | null;
  showFrame?: boolean;
  fontStyle?: CardFontStyleId;
  nameColor?: string;
  nameSizePct?: number; // 50 - 750 (default 400 -> 8.8cqw)
  ratingSizePct?: number; // 50 - 250 (default 140)
  positionSizePct?: number; // 50 - 200 (default 100)
  imageScale?: number; // 0.5 - 2.5 (default 1)
  imageX?: number; // px offset
  imageY?: number; // px offset
  imageFlipX?: boolean;
  imageFit?: 'contain' | 'cover';
  secondImageScale?: number;
  secondImageX?: number;
  secondImageY?: number;
  secondImageFlipX?: boolean;
  ratingX?: number;
  ratingY?: number;
  nameX?: number;
  nameY?: number;
  minimalShowcase?: boolean;
}

export interface PlayerCardDragHandlers {
  onPointerDownLayer?: (
    layer: 'primary' | 'secondary' | 'rating' | 'name',
    e: React.PointerEvent<HTMLElement>
  ) => void;
}

function BackgroundVectorArt({
  pattern,
  glowColor,
}: {
  pattern: 'stadium' | 'prism' | 'floodlight' | 'pitch' | 'halftone' | 'derby';
  glowColor: string;
}) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 240 340"
      className="pointer-events-none absolute inset-0 h-full w-full"
      preserveAspectRatio="none"
    >
      {/* Floodlight radial burst */}
      <circle cx="120" cy="112" r="96" fill={glowColor} fillOpacity="0.16" />
      <circle cx="120" cy="112" r="56" fill={glowColor} fillOpacity="0.18" />

      {pattern === 'stadium' || pattern === 'pitch' ? (
        <g stroke="#FFFFFF" strokeOpacity="0.18" fill="none" strokeWidth="0.9">
          {/* Perspective stadium pitch arc & tiers */}
          <ellipse cx="120" cy="168" rx="92" ry="26" />
          <line x1="28" y1="168" x2="212" y2="168" />
          <circle cx="120" cy="168" r="14" />
          <path d="M24 72 Q120 42 216 72" strokeOpacity="0.22" />
          <path d="M24 90 Q120 62 216 90" strokeOpacity="0.15" />
          <path d="M24 108 Q120 82 216 108" strokeOpacity="0.1" />
        </g>
      ) : null}

      {pattern === 'prism' || pattern === 'derby' || pattern === 'floodlight' ? (
        <g stroke={glowColor} strokeOpacity="0.24" strokeWidth="1.2">
          <line x1="120" y1="112" x2="0" y2="0" />
          <line x1="120" y1="112" x2="240" y2="0" />
          <line x1="120" y1="112" x2="0" y2="120" />
          <line x1="120" y1="112" x2="240" y2="120" />
          <line x1="120" y1="112" x2="30" y2="230" />
          <line x1="120" y1="112" x2="210" y2="230" />
          <polygon
            points="120,38 198,112 120,188 42,112"
            fill="none"
            strokeOpacity="0.22"
          />
        </g>
      ) : null}

      {pattern === 'halftone' ? (
        <g fill={glowColor} fillOpacity="0.22">
          {Array.from({ length: 8 }).map((_, row) =>
            Array.from({ length: 10 }).map((__, col) => (
              <circle
                key={`${row}-${col}`}
                cx={24 + col * 21}
                cy={28 + row * 24}
                r={((row + col) % 3) + 1.1}
              />
            ))
          )}
        </g>
      ) : null}
    </svg>
  );
}

export function PlayerCard({
  player,
  theme = 'classic_purple',
  size = 'md',
  interactive = true,
  customization,
  dragHandlers,
  className,
}: {
  player: PlayerCardData;
  theme?: PlayerCardThemeId;
  size?: 'sm' | 'md' | 'lg' | 'studio';
  interactive?: boolean;
  customization?: PlayerCardStudioCustomization;
  dragHandlers?: PlayerCardDragHandlers;
  className?: string;
}) {
  const spec = PLAYER_CARD_THEMES[theme] ?? PLAYER_CARD_THEMES.classic_purple;
  const frameColors = THEME_FRAME_COLORS[theme] ?? THEME_FRAME_COLORS.classic_purple;
  const uid = React.useId().replace(/:/g, '');

  const showFrame = customization?.showFrame ?? true;
  const bgPresetId =
    customization?.backgroundPreset ?? THEME_DEFAULT_BACKGROUND[theme] ?? 'violet_prism';
  const bgPreset =
    CARD_BACKGROUND_PRESETS[bgPresetId] ?? CARD_BACKGROUND_PRESETS.violet_prism;

  const ovr = computeOverallRating(player.stats, player.ovr);
  const starCount =
    typeof player.stars === 'number' && player.stars >= 1 && player.stars <= 5
      ? Math.round(player.stars)
      : computeStarRating(ovr);

  const fontStyleId = customization?.fontStyle ?? 'stencil';
  const fontFamily =
    CARD_FONT_OPTIONS.find((f) => f.id === fontStyleId)?.fontFamily ??
    'var(--font-stencil), sans-serif';

  const nameColor = customization?.nameColor || '#FFFFFF';
  const nameSizeCqw = Math.max(
    4.6,
    Math.min(16.5, ((customization?.nameSizePct ?? 330) / 400) * 8.6)
  );
  const ratingScale = Math.max(0.5, Math.min(2.2, (customization?.ratingSizePct ?? 120) / 120));
  const positionScale = Math.max(0.55, Math.min(1.85, (customization?.positionSizePct ?? 100) / 100));

  const stats = player.stats ?? {};
  const statPairs = [
    { label: 'PAC', value: stats.pac },
    { label: 'SHO', value: stats.sho },
    { label: 'DRI', value: stats.dri },
    { label: 'PHY', value: stats.phy },
  ].filter((item) => typeof item.value === 'number');

  const sizeClasses =
    size === 'sm'
      ? 'w-[216px]'
      : size === 'lg'
        ? 'w-full max-w-[332px]'
        : size === 'studio'
          ? 'w-full max-w-[376px]'
          : 'w-full max-w-[280px]';

  const draggable = Boolean(dragHandlers?.onPointerDownLayer);

  return (
    <motion.article
      whileHover={interactive && !draggable ? { y: -4 } : undefined}
      transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
      style={{
        aspectRatio: '240 / 340',
        containerType: 'inline-size',
      }}
      className={cn(
        'card-preview relative mx-auto overflow-hidden rounded-[14px] bg-[#0A0A0F] shadow-[0_22px_56px_rgba(0,0,0,0.68)] select-none',
        sizeClasses,
        className
      )}
    >
      {/* LAYER 1 (z-1): Background / Stadium Action Backdrop */}
      <div
        className="absolute inset-0 z-[1]"
        style={{
          backgroundColor: frameColors.frameOuterBg,
          backgroundImage: customization?.customBackgroundUrl
            ? undefined
            : bgPreset.baseGradient,
        }}
      >
        {customization?.customBackgroundUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={customization.customBackgroundUrl}
            alt="Card background"
            className="h-full w-full object-cover"
          />
        ) : (
          <BackgroundVectorArt
            pattern={bgPreset.pattern}
            glowColor={bgPreset.glowColor}
          />
        )}
      </div>

      {/* LAYER 2 (z-2): Primary & Optional Secondary Player Photo Layer */}
      <div
        className={cn(
          'absolute inset-x-[8.5%] top-[7.8%] h-[54.5%] z-[2] flex items-end justify-center overflow-hidden',
          !showFrame && 'inset-x-0 top-0 h-[82%]'
        )}
      >
        {player.secondPhotoUrl && (
          <div
            onPointerDown={
              draggable
                ? (e) => dragHandlers?.onPointerDownLayer?.('secondary', e)
                : undefined
            }
            style={{
              transform: `translate(${customization?.secondImageX ?? -24}px, ${customization?.secondImageY ?? 8}px) scale(${customization?.secondImageScale ?? 0.92}) ${customization?.secondImageFlipX ? 'scaleX(-1)' : ''}`,
            }}
            className={cn(
              'pointer-events-auto absolute inset-0 flex items-end justify-center opacity-75',
              draggable && 'cursor-move'
            )}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={player.secondPhotoUrl}
              alt={`${player.fullName} secondary cutout`}
              className="pointer-events-none h-full w-full object-contain object-bottom"
            />
          </div>
        )}

        <div
          onPointerDown={
            draggable
              ? (e) => dragHandlers?.onPointerDownLayer?.('primary', e)
              : undefined
          }
          style={{
            transform: `translate(${customization?.imageX ?? 0}px, ${customization?.imageY ?? 0}px) scale(${customization?.imageScale ?? 1}) ${customization?.imageFlipX ? 'scaleX(-1)' : ''}`,
          }}
          className={cn(
            'relative flex h-full w-full items-end justify-center',
            draggable ? 'pointer-events-auto cursor-move' : 'pointer-events-none'
          )}
        >
          {player.photoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={player.photoUrl}
              alt={`${player.fullName} portrait`}
              className={cn(
                'pointer-events-none h-full w-full drop-shadow-[0_10px_22px_rgba(0,0,0,0.65)]',
                customization?.imageFit === 'cover'
                  ? 'object-cover object-top'
                  : 'object-contain object-bottom'
              )}
            />
          ) : (
            <div className="flex h-full w-full flex-col items-center justify-center text-white/35">
              <User className="h-[34cqw] w-[34cqw]" />
            </div>
          )}
        </div>
      </div>

      {/* LAYER 3 (z-3): eFootball-Inspired Chamfered Trading Card Frame Overlay SVG */}
      {showFrame && (
        <svg
          aria-hidden="true"
          viewBox="0 0 240 340"
          preserveAspectRatio="none"
          className="pointer-events-none absolute inset-0 z-[3] h-full w-full"
        >
          <defs>
            <linearGradient id={`bevel-${uid}`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor={frameColors.bevelPrimary} />
              <stop offset="50%" stopColor={frameColors.bevelSecondary} />
              <stop offset="100%" stopColor={frameColors.bevelPrimary} />
            </linearGradient>
            <mask id={`win-mask-${uid}`}>
              <rect x="0" y="0" width="240" height="340" fill="white" />
              <rect x="21" y="26" width="198" height="184" rx="2" fill="black" />
            </mask>
          </defs>

          {/* Outer matte obsidian frame surrounding the transparent portrait window */}
          <rect
            x="0"
            y="0"
            width="240"
            height="340"
            fill={frameColors.frameOuterBg}
            fillOpacity="0.93"
            mask={`url(#win-mask-${uid})`}
          />

          {/* Subtle vertical texture stripes on lower card apron */}
          <g stroke="#FFFFFF" strokeOpacity="0.035" strokeWidth="1" mask={`url(#win-mask-${uid})`}>
            <line x1="40" y1="212" x2="40" y2="338" />
            <line x1="80" y1="212" x2="80" y2="338" />
            <line x1="160" y1="212" x2="160" y2="338" />
            <line x1="200" y1="212" x2="200" y2="338" />
          </g>

          {/* Inner Portrait Box Metallic Border */}
          <rect
            x="21"
            y="26"
            width="198"
            height="184"
            rx="2"
            fill="none"
            stroke={`url(#bevel-${uid})`}
            strokeWidth="2.2"
          />

          {/* Ornate Geometric Filigree Border Framing the Window (Left/Right/Top/Bottom) */}
          <g stroke={frameColors.filigreeColor} strokeOpacity="0.62" fill="none" strokeWidth="1">
            <rect x="15" y="20" width="210" height="196" rx="2" strokeDasharray="5 3" />
            {/* Top-center TKM miniature emblem */}
            <path d="M111 10 L120 5 L129 10 L124 18 L116 18 Z" fill={frameColors.bevelPrimary} fillOpacity="0.85" />
            {/* Bottom-center circular medallion on portrait sill */}
            <circle cx="120" cy="210" r="11" fill={frameColors.frameOuterBg} stroke={frameColors.bevelPrimary} strokeWidth="1.4" />
            <circle cx="120" cy="210" r="8" fill="none" stroke={frameColors.bevelSecondary} strokeWidth="0.7" />
          </g>

          {/* Outer Stepped Chamfered Card Edge Frame */}
          <path
            d="M8 2 L232 2 L238 8 L238 110 L234 116 L234 224 L238 230 L238 332 L232 338 L8 338 L2 332 L2 230 L6 224 L6 116 L2 110 L2 8 Z"
            fill="none"
            stroke={`url(#bevel-${uid})`}
            strokeWidth="2.4"
          />

          {/* Vibrant Side Corner Accent Strips (top & bottom edges like Epic card) */}
          <path d="M10 3.5 L62 3.5 L56 7 L12 7 Z" fill={frameColors.cornerAccent} />
          <path d="M230 3.5 L178 3.5 L184 7 L228 7 Z" fill={frameColors.cornerAccent} />
          <path d="M3.5 292 L7 298 L7 328 L3.5 332 Z" fill={frameColors.cornerAccent} />
          <path d="M236.5 292 L233 298 L233 328 L236.5 332 Z" fill={frameColors.cornerAccent} />

          {/* Two Architectural Horizontal Divider Bars Framing Auction / Stat Strip */}
          <g stroke={frameColors.filigreeColor} strokeWidth="1">
            <line x1="28" y1="227" x2="212" y2="227" strokeOpacity="0.85" />
            <line x1="34" y1="230" x2="206" y2="230" strokeOpacity="0.45" />
            <line x1="28" y1="282" x2="212" y2="282" strokeOpacity="0.85" />
            <line x1="34" y1="285" x2="206" y2="285" strokeOpacity="0.45" />
          </g>

          {/* Bottom Stepped Trapezoidal Pedestal */}
          <path
            d="M52 338 L66 300 L76 292 L164 292 L174 300 L188 338 Z"
            fill={frameColors.pedestalBg}
            stroke={`url(#bevel-${uid})`}
            strokeWidth="2"
          />
          {/* Left & Right stepped pedestal ribs */}
          <path d="M40 338 L58 312 L62 312 L48 338" fill="none" stroke={frameColors.bevelSecondary} strokeWidth="1.2" />
          <path d="M200 338 L182 312 L178 312 L192 338" fill="none" stroke={frameColors.bevelSecondary} strokeWidth="1.2" />

          {/* Dual Hexagonal Crests inside Bottom Pedestal */}
          <g transform="translate(103, 310)">
            <polygon
              points="0,-10 9,-5 9,5 0,10 -9,5 -9,-5"
              fill={frameColors.pedestalBg}
              stroke={frameColors.hexPrimary}
              strokeWidth="2"
            />
            <text
              x="0"
              y="3.2"
              textAnchor="middle"
              fill={frameColors.hexPrimary}
              fontSize="8.5"
              fontWeight="800"
            >
              T
            </text>
          </g>
          <g transform="translate(137, 310)">
            <polygon
              points="0,-10 9,-5 9,5 0,10 -9,5 -9,-5"
              fill={frameColors.pedestalBg}
              stroke={frameColors.hexSecondary}
              strokeWidth="1.8"
            />
            <text
              x="0"
              y="3"
              textAnchor="middle"
              fill="#D4D4D8"
              fontSize="7"
              fontWeight="700"
            >
              {player.jerseyNumber}
            </text>
          </g>

          {/* 5-Star Tier Row */}
          {Array.from({ length: 5 }).map((_, idx) => {
            const cx = 92 + idx * 14;
            const cy = 329;
            const filled = idx < starCount;
            return (
              <polygon
                key={idx}
                points={`${cx},${cy - 4.2} ${cx + 1.3},${cy - 1.3} ${cx + 4.4},${cy - 1} ${cx + 2},${cy + 1.1} ${cx + 2.7},${cy + 4.1} ${cx},${cy + 2.4} ${cx - 2.7},${cy + 4.1} ${cx - 2},${cy + 1.1} ${cx - 4.4},${cy - 1} ${cx - 1.3},${cy - 1.3}`}
                fill={filled ? frameColors.starColor : '#27272A'}
                stroke={filled ? frameColors.starColor : '#3F3F46'}
                strokeWidth="0.4"
              />
            );
          })}
        </svg>
      )}

      {/* LAYER 4A (z-4): Top-Left Stencil OVR + Position Stack */}
      <div
        onPointerDown={
          draggable ? (e) => dragHandlers?.onPointerDownLayer?.('rating', e) : undefined
        }
        style={{
          transformOrigin: 'top left',
          transform: `translate(${customization?.ratingX ?? 0}px, ${customization?.ratingY ?? 0}px) scale(${ratingScale})`,
          textShadow: '0 2px 4px rgba(0, 0, 0, 0.9), 0 0 8px rgba(0, 0, 0, 0.55)',
        }}
        className={cn(
          'absolute top-[5%] left-[6.5%] z-[4] flex flex-col items-center leading-none',
          draggable ? 'pointer-events-auto cursor-move' : 'pointer-events-none'
        )}
      >
        <span
          className="font-card-stencil text-[14cqw] leading-[0.88] tracking-tight text-white"
        >
          {ovr}
        </span>
        <span
          style={{ transform: `scale(${positionScale})`, transformOrigin: 'top center' }}
          className="mt-[1.2cqw] text-[5.4cqw] font-extrabold tracking-[0.06em] text-white uppercase"
        >
          {player.position}
        </span>
      </div>

      {/* Top-Right Status Badge (SOLD / ON BLOCK) */}
      <div className="pointer-events-none absolute top-[5.2%] right-[6.8%] z-[4] flex flex-col items-end gap-1">
        {player.status === 'sold' && (
          <span className="rounded-md bg-[#27C98A] px-[2.4cqw] py-[0.8cqw] text-[3.3cqw] font-extrabold tracking-wider text-[#0A0A0F] uppercase shadow">
            SOLD
          </span>
        )}
        {player.status === 'live' && (
          <span className="rounded-md bg-[#F06464] px-[2.4cqw] py-[0.8cqw] text-[3.3cqw] font-extrabold tracking-wider text-[#F5F5F7] uppercase shadow">
            ON BLOCK
          </span>
        )}
      </div>

      {/* LAYER 4B (z-4): Bold Lower-Portrait Player Nameplate */}
      <div
        onPointerDown={
          draggable ? (e) => dragHandlers?.onPointerDownLayer?.('name', e) : undefined
        }
        style={{
          bottom: showFrame ? '38.5%' : '10%',
          transform: `translate(${customization?.nameX ?? 0}px, ${customization?.nameY ?? 0}px)`,
        }}
        className={cn(
          'absolute inset-x-0 z-[4] px-[5%] text-center',
          draggable ? 'pointer-events-auto cursor-move' : 'pointer-events-none'
        )}
      >
        <h4
          style={{
            fontFamily,
            color: nameColor,
            fontSize: `${nameSizeCqw}cqw`,
            textShadow: '0 2px 6px rgba(0, 0, 0, 0.95), 0 0 8px rgba(0, 0, 0, 0.65)',
          }}
          className="truncate font-normal leading-none tracking-[0.02em] uppercase"
        >
          {player.fullName}
        </h4>
      </div>

      {/* LAYER 4C (z-4): Auction Metadata + Stats Band Between Filigree Dividers */}
      {showFrame && !customization?.minimalShowcase && (
        <div className="pointer-events-none absolute inset-x-[12.5%] top-[68.2%] z-[4] flex h-[13.5%] flex-col justify-between text-center">
          <div className="flex items-center justify-between gap-1 text-[3.3cqw] leading-none text-[#A1A1B5]">
            <span className="truncate font-bold text-[#D1C4FF]">
              {player.department}
            </span>
            <span className="font-semibold text-white/80">
              {player.position} · #{player.jerseyNumber}
            </span>
          </div>

          <div className="flex items-center justify-between gap-1 text-[3.3cqw] leading-none">
            <span className="truncate text-[3.1cqw] font-semibold text-[#F5F5F7] tabular-nums">
              {formatCurrencyINR(player.basePrice)}
            </span>
            {typeof player.soldPrice === 'number' && player.soldPrice > 0 ? (
              <span className="truncate text-[3.1cqw] font-bold text-[#27C98A] tabular-nums">
                {player.soldTeamName
                  ? player.soldTeamName
                  : formatCurrencyINR(player.soldPrice)}
              </span>
            ) : (
              <span className="truncate text-[2.9cqw] text-[#9292A3]">
                {player.tournamentName ?? player.academicYear}
              </span>
            )}
          </div>

          {statPairs.length > 0 && (
            <div className="grid grid-cols-4 gap-1 border-t border-white/10 pt-[0.9cqw] text-center leading-none">
              {statPairs.map((stat) => (
                <div key={stat.label} className="flex flex-col items-center">
                  <span className="text-[2.6cqw] font-semibold tracking-wider text-[#9292A3]">
                    {stat.label}
                  </span>
                  <span className="text-[3.4cqw] font-bold tabular-nums text-[#F5F5F7]">
                    {stat.value}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Hidden accessible helper when soldTeamName needs to remain discoverable if minimalShowcase is false */}
      {!showFrame && player.soldTeamName && (
        <span className="sr-only">{player.soldTeamName}</span>
      )}

      {/* LAYER 5 (z-5): Subtle Corner Watermark */}
      <span className="pointer-events-none absolute right-[4.6%] bottom-[6.2%] z-[5] text-[2.7cqw] font-semibold tracking-wider text-white/30">
        {spec.id === 'tournament_edition' ? 'TKM LELAM' : 'TKM LELAM'}
      </span>
    </motion.article>
  );
}
