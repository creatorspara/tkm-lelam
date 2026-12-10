import * as React from 'react';
import { cn } from '@/lib/utils';

/**
 * Subtle isometric football pitch geometry backdrop for hero and live auction stages.
 */
export function PitchGeometryBackdrop({ className }: { className?: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 1200 600"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={cn(
        'pointer-events-none select-none opacity-25',
        className
      )}
      preserveAspectRatio="xMidYMid slice"
    >
      <g stroke="#6C4DFF" strokeOpacity="0.28" strokeWidth="1.2">
        <rect x="80" y="60" width="1040" height="480" rx="4" />
        <line x1="600" y1="60" x2="600" y2="540" />
        <circle cx="600" cy="300" r="88" />
        <circle cx="600" cy="300" r="4" fill="#A78BFA" fillOpacity="0.5" />
        <rect x="80" y="180" width="140" height="240" />
        <rect x="80" y="235" width="56" height="130" />
        <rect x="980" y="180" width="140" height="240" />
        <rect x="1064" y="235" width="56" height="130" />
      </g>
    </svg>
  );
}

/**
 * Dynamic chevron architectural pattern derived from TKM LELAM shield lines.
 */
export function DynamicChevronBackdrop({ className }: { className?: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 800 400"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={cn('pointer-events-none select-none opacity-30', className)}
      preserveAspectRatio="xMidYMid slice"
    >
      <g stroke="#A78BFA" strokeOpacity="0.16" strokeWidth="1.5">
        <path d="M120 380L400 110L680 380" />
        <path d="M180 380L400 170L620 380" />
        <path d="M240 380L400 230L560 380" />
        <path d="M60 320L400 -10L740 320" />
      </g>
    </svg>
  );
}
