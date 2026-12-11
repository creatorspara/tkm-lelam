'use client';

import * as React from 'react';
import { Timer } from 'lucide-react';
import { cn } from '@/lib/utils';

export function AuctionCountdown({
  countdownEndsAt,
  pausedRemainingSeconds,
  status,
  clockOffsetMs = 0,
  className,
}: {
  countdownEndsAt: string | null;
  pausedRemainingSeconds: number | null;
  status: string;
  clockOffsetMs?: number;
  className?: string;
}) {
  const [liveRemaining, setLiveRemaining] = React.useState<number>(() => {
    if (status === 'live' && countdownEndsAt) {
      return Math.max(
        0,
        Math.ceil((new Date(countdownEndsAt).getTime() - (Date.now() + clockOffsetMs)) / 1000)
      );
    }
    return 0;
  });

  React.useEffect(() => {
    if (status !== 'live' || !countdownEndsAt) return;

    const tick = () => {
      const diff = Math.max(
        0,
        Math.ceil((new Date(countdownEndsAt).getTime() - (Date.now() + clockOffsetMs)) / 1000)
      );
      setLiveRemaining(diff);
    };
    const initialTimer = window.setTimeout(tick, 0);
    const interval = window.setInterval(tick, 250);
    return () => {
      window.clearTimeout(initialTimer);
      window.clearInterval(interval);
    };
  }, [countdownEndsAt, status, clockOffsetMs]);

  const secondsLeft =
    status === 'paused'
      ? pausedRemainingSeconds ?? 0
      : status === 'live' && countdownEndsAt
        ? liveRemaining
        : 0;

  const mins = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const secs = String(secondsLeft % 60).padStart(2, '0');
  const urgent = status === 'live' && secondsLeft > 0 && secondsLeft <= 8;

  return (
    <div
      aria-live="off"
      className={cn(
        'inline-flex items-center gap-2 rounded-xl border px-3.5 py-2 font-mono text-lg font-bold tabular-nums transition-colors',
        urgent
          ? 'border-[#F06464]/70 bg-[#F06464]/15 text-[#F06464]'
          : status === 'paused'
            ? 'border-[#F2B84B]/50 bg-[#F2B84B]/15 text-[#F2B84B]'
            : 'border-[#292936] bg-[#0A0A0F] text-[#F5F5F7]',
        className
      )}
    >
      <Timer className="h-4 w-4 shrink-0" />
      <span>
        {mins}:{secs}
      </span>
    </div>
  );
}
