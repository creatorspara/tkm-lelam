import * as React from 'react';
import { cn } from '@/lib/utils';

export type BadgeVariant =
  | 'default'
  | 'purple'
  | 'success'
  | 'warning'
  | 'danger'
  | 'live';

const BADGE_CLASSES: Record<BadgeVariant, string> = {
  default: 'bg-[#191923] text-[#9292A3] border-[#292936]',
  purple: 'bg-[#6C4DFF]/15 text-[#D1C4FF] border-[#6C4DFF]/40',
  success: 'bg-[#27C98A]/15 text-[#27C98A] border-[#27C98A]/35',
  warning: 'bg-[#F2B84B]/15 text-[#F2B84B] border-[#F2B84B]/35',
  danger: 'bg-[#F06464]/15 text-[#F06464] border-[#F06464]/35',
  live: 'bg-[#F06464]/20 text-[#F5F5F7] border-[#F06464]/60',
};

export function Badge({
  variant = 'default',
  className,
  children,
  ...props
}: React.HTMLAttributes<HTMLSpanElement> & { variant?: BadgeVariant }) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-[0.06em] whitespace-nowrap',
        BADGE_CLASSES[variant],
        className
      )}
      {...props}
    >
      {variant === 'live' && (
        <span className="relative flex h-2 w-2" aria-hidden="true">
          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#F06464] opacity-75" />
          <span className="relative inline-flex rounded-full h-2 w-2 bg-[#F06464]" />
        </span>
      )}
      {children}
    </span>
  );
}
