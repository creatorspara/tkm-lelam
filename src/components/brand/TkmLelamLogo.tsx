import * as React from 'react';
import { cn } from '@/lib/utils';

export type TkmLogoVariant =
  | 'primary'
  | 'monogram'
  | 'wordmark'
  | 'malayalam-lockup'
  | 'app-icon';

export type TkmLogoTone = 'brand' | 'white' | 'dark' | 'purple';

interface TkmLelamLogoProps {
  variant?: TkmLogoVariant;
  tone?: TkmLogoTone;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  showTagline?: boolean;
  className?: string;
}

const MARK_SIZES: Record<'sm' | 'md' | 'lg' | 'xl', number> = {
  sm: 28,
  md: 36,
  lg: 48,
  xl: 64,
};

/**
 * Original TKM LELAM Shield Crest Monogram:
 * Angular geometric shield combining T-crest crossbar, K-chevron wing,
 * and M-pitch center split — representing football team building and ascending bids.
 */
export function TkmLelamCrest({
  size = 36,
  tone = 'brand',
  className,
}: {
  size?: number;
  tone?: TkmLogoTone;
  className?: string;
}) {
  const uid = React.useId().replace(/:/g, '');
  const gradId = `tkm-crest-grad-${uid}`;

  const primaryFill =
    tone === 'white'
      ? '#F5F5F7'
      : tone === 'dark'
        ? '#0A0A0F'
        : tone === 'purple'
          ? '#6C4DFF'
          : `url(#${gradId})`;

  const secondaryFill =
    tone === 'white'
      ? '#D8D8E2'
      : tone === 'dark'
        ? '#292936'
        : tone === 'purple'
          ? '#A78BFA'
          : '#A78BFA';

  const highlightFill =
    tone === 'white'
      ? '#FFFFFF'
      : tone === 'dark'
        ? '#0A0A0F'
        : '#D1C4FF';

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
        <linearGradient id={gradId} x1="8" y1="6" x2="56" y2="58" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#8B6EFF" />
          <stop offset="55%" stopColor="#6C4DFF" />
          <stop offset="100%" stopColor="#4F32D6" />
        </linearGradient>
      </defs>
      {/* Top T-Bar Crown */}
      <path
        d="M10 8H54L49 16.5H36.5V31.5L32 36L27.5 31.5V16.5H15L10 8Z"
        fill={primaryFill}
      />
      {/* Left Shield Rib (T / M Wing) */}
      <path
        d="M11 19.5L22.5 23V43.5L30 50.5V57.5L13.5 44.5C11.9 43.2 11 41.3 11 39.2V19.5Z"
        fill={primaryFill}
      />
      {/* Right Shield Rib (K / Ascending Bid Chevron) */}
      <path
        d="M53 19.5L41.5 23V43.5L34 50.5V57.5L50.5 44.5C52.1 43.2 53 41.3 53 39.2V19.5Z"
        fill={secondaryFill}
      />
      {/* Center Diamond Pitch Core */}
      <path
        d="M32 38.5L38.5 45L32 51.5L25.5 45L32 38.5Z"
        fill={highlightFill}
      />
    </svg>
  );
}

export function TkmLelamLogo({
  variant = 'primary',
  tone = 'brand',
  size = 'md',
  showTagline = false,
  className,
}: TkmLelamLogoProps) {
  const markSize = MARK_SIZES[size];
  const textColor =
    tone === 'dark' ? 'text-[#0A0A0F]' : 'text-[#F5F5F7]';
  const subColor =
    tone === 'dark'
      ? 'text-[#3B3B4D]'
      : tone === 'white'
        ? 'text-[#D8D8E2]'
        : 'text-[#A78BFA]';

  if (variant === 'monogram') {
    return (
      <span className={cn('inline-flex items-center justify-center', className)}>
        <TkmLelamCrest size={markSize} tone={tone} />
        <span className="sr-only">TKM LELAM</span>
      </span>
    );
  }

  if (variant === 'app-icon') {
    return (
      <span
        className={cn(
          'inline-flex items-center justify-center rounded-xl border border-[#292936] bg-[#12121A] shadow-[0_0_24px_rgba(108,77,255,0.22)]',
          tone === 'dark' && 'bg-[#F5F5F7] border-[#D8D8E2]',
          className
        )}
        style={{ width: markSize + 14, height: markSize + 14 }}
      >
        <TkmLelamCrest size={Math.round(markSize * 0.86)} tone={tone} />
        <span className="sr-only">TKM LELAM App Icon</span>
      </span>
    );
  }

  if (variant === 'wordmark') {
    return (
      <span className={cn('inline-flex flex-col leading-none', className)}>
        <span
          className={cn(
            'font-bold tracking-[-0.03em] uppercase',
            size === 'sm' && 'text-base',
            size === 'md' && 'text-lg',
            size === 'lg' && 'text-2xl',
            size === 'xl' && 'text-3xl',
            textColor
          )}
        >
          TKM LELAM
        </span>
        {showTagline && (
          <span className={cn('mt-1 text-[10px] font-semibold tracking-[0.12em] uppercase', subColor)}>
            REGISTER. BID. BUILD YOUR XI.
          </span>
        )}
      </span>
    );
  }

  if (variant === 'malayalam-lockup') {
    return (
      <span className={cn('inline-flex items-center gap-3', className)}>
        <TkmLelamCrest size={markSize} tone={tone} />
        <span className="flex flex-col leading-tight">
          <span
            className={cn(
              'font-malayalam font-bold tracking-tight',
              size === 'sm' && 'text-base',
              size === 'md' && 'text-lg',
              size === 'lg' && 'text-2xl',
              size === 'xl' && 'text-3xl',
              textColor
            )}
          >
            TKM ലേലം
          </span>
          <span className={cn('text-[11px] font-semibold tracking-[0.14em] uppercase', subColor)}>
            TKM LELAM
          </span>
        </span>
      </span>
    );
  }

  // Primary horizontal lockup
  return (
    <span className={cn('inline-flex items-center gap-3', className)}>
      <TkmLelamCrest size={markSize} tone={tone} />
      <span className="flex flex-col leading-none">
        <span className="flex items-baseline gap-2">
          <span
            className={cn(
              'font-bold tracking-[-0.03em] uppercase',
              size === 'sm' && 'text-base',
              size === 'md' && 'text-lg',
              size === 'lg' && 'text-2xl',
              size === 'xl' && 'text-3xl',
              textColor
            )}
          >
            TKM LELAM
          </span>
          <span
            className={cn(
              'font-malayalam font-semibold',
              size === 'sm' && 'text-xs',
              size === 'md' && 'text-sm',
              size === 'lg' && 'text-base',
              size === 'xl' && 'text-lg',
              subColor
            )}
          >
            ലേലം
          </span>
        </span>
        {showTagline && (
          <span className="mt-1 text-[10px] font-semibold tracking-[0.12em] text-[#9292A3] uppercase">
            Football Auction &amp; Tournament Management
          </span>
        )}
      </span>
    </span>
  );
}
