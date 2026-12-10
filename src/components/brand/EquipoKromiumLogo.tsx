import * as React from 'react';
import { cn } from '@/lib/utils';

interface EquipoKromiumLogoProps {
  variant?: 'horizontal' | 'monogram' | 'wordmark';
  tone?: 'brand' | 'white';
  size?: 'sm' | 'md' | 'lg';
  showTagline?: boolean;
  className?: string;
}

/**
 * Equipo Kromium Developer Brand Mark:
 * Geometric slanted ribbon K mark — distinct from the TKM LELAM shield crest.
 * Used exclusively for developer attribution, About page, Footer, and credits.
 */
export function EquipoKromiumMark({
  size = 24,
  tone = 'brand',
  className,
}: {
  size?: number;
  tone?: 'brand' | 'white';
  className?: string;
}) {
  const uid = React.useId().replace(/:/g, '');
  const gradId = `ek-grad-${uid}`;
  const fillPrimary = tone === 'white' ? '#F5F5F7' : `url(#${gradId})`;
  const fillAccent = tone === 'white' ? '#D1C4FF' : '#8B6EFF';

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={cn('shrink-0', className)}
    >
      <defs>
        <linearGradient id={gradId} x1="10" y1="10" x2="54" y2="54" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#7C5CFF" />
          <stop offset="100%" stopColor="#5834EB" />
        </linearGradient>
      </defs>
      {/* Left slanted parallel pillar */}
      <path d="M10 38L30 12H42L22 38H10Z" fill={fillPrimary} />
      {/* Base bar */}
      <path d="M10 44L17 35H29L20 47L10 44Z" fill={fillAccent} />
      {/* Upper right chevron arm */}
      <path d="M29 33L46 14H56L38 35L29 33Z" fill={fillPrimary} />
      {/* Lower right chevron leg */}
      <path d="M27 36L39 34L54 52H41L27 36Z" fill={fillPrimary} />
    </svg>
  );
}

export function EquipoKromiumLogo({
  variant = 'horizontal',
  tone = 'brand',
  size = 'sm',
  showTagline = false,
  className,
}: EquipoKromiumLogoProps) {
  const markSize = size === 'sm' ? 22 : size === 'md' ? 30 : 40;

  if (variant === 'monogram') {
    return (
      <span className={cn('inline-flex items-center justify-center', className)}>
        <EquipoKromiumMark size={markSize} tone={tone} />
        <span className="sr-only">Equipo Kromium</span>
      </span>
    );
  }

  if (variant === 'wordmark') {
    return (
      <span className={cn('inline-flex flex-col leading-none', className)}>
        <span className="text-sm font-semibold tracking-tight text-[#F5F5F7]">
          Equipo <span className="font-bold">Kromium</span>
        </span>
        {showTagline && (
          <span className="mt-1 text-[10px] tracking-[0.22em] text-[#9292A3] uppercase">
            Build • Open • Share
          </span>
        )}
      </span>
    );
  }

  return (
    <span className={cn('inline-flex items-center gap-2.5', className)}>
      <EquipoKromiumMark size={markSize} tone={tone} />
      <span className="flex flex-col leading-none">
        <span
          className={cn(
            'font-semibold tracking-tight text-[#F5F5F7]',
            size === 'sm' && 'text-sm',
            size === 'md' && 'text-base',
            size === 'lg' && 'text-xl'
          )}
        >
          Equipo <span className="font-bold">Kromium</span>
        </span>
        {showTagline && (
          <span className="mt-1 text-[10px] tracking-[0.2em] text-[#9292A3] uppercase">
            Build • Open • Share
          </span>
        )}
      </span>
    </span>
  );
}
