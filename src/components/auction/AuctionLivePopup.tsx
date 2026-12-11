'use client';

import * as React from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Gavel, Timer, Megaphone } from 'lucide-react';
import { formatCurrencyINR } from '@/lib/utils';

export interface LivePopupNotice {
  id: string;
  kind: 'highest_bid' | 'timer_extended' | 'stage_message';
  teamName?: string;
  teamShortCode?: string;
  teamColor?: string;
  amount?: number;
  extendedLabel?: string;
  message?: string;
}

export function AuctionLivePopup({ notice }: { notice: LivePopupNotice | null }) {
  return (
    <div className="pointer-events-none fixed top-20 right-4 left-4 z-50 flex justify-center sm:left-auto sm:right-6 sm:justify-end">
      <AnimatePresence mode="wait">
        {notice && (
          <motion.div
            key={notice.id}
            initial={{ opacity: 0, y: -18, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -14, scale: 0.96 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            role="status"
            aria-live="polite"
            className="pointer-events-auto flex w-full max-w-md items-center gap-3.5 rounded-2xl border border-[#6C4DFF]/60 bg-[#12121A]/95 p-4 shadow-[0_18px_48px_rgba(0,0,0,0.65)] backdrop-blur-md"
          >
            {notice.kind === 'highest_bid' && (
              <>
                <div
                  className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-white/15 text-xs font-extrabold text-white shadow"
                  style={{ backgroundColor: notice.teamColor || '#6C4DFF' }}
                >
                  {notice.teamShortCode || <Gavel className="h-5 w-5" />}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#27C98A]">
                      Highest Bid
                    </span>
                    {notice.extendedLabel && (
                      <span className="inline-flex items-center gap-1 rounded-full border border-[#F2B84B]/45 bg-[#F2B84B]/15 px-2 py-0.5 text-[10px] font-bold text-[#F2B84B]">
                        <Timer className="h-2.5 w-2.5" />
                        {notice.extendedLabel}
                      </span>
                    )}
                  </div>
                  <p className="mt-0.5 truncate text-sm font-bold text-[#F5F5F7]">
                    {notice.teamName} holds the highest bid
                  </p>
                  {typeof notice.amount === 'number' && notice.amount > 0 && (
                    <p className="text-xs font-extrabold tabular-nums text-[#27C98A]">
                      {formatCurrencyINR(notice.amount)}
                    </p>
                  )}
                </div>
              </>
            )}

            {notice.kind === 'timer_extended' && (
              <>
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[#F2B84B]/40 bg-[#F2B84B]/15 text-[#F2B84B]">
                  <Timer className="h-5 w-5" />
                </div>
                <div className="min-w-0 flex-1">
                  <span className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#F2B84B]">
                    Bid Timer Updated
                  </span>
                  <p className="mt-0.5 text-sm font-bold text-[#F5F5F7]">
                    {notice.message || 'Auction countdown updated'}
                  </p>
                </div>
              </>
            )}

            {notice.kind === 'stage_message' && (
              <>
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[#6C4DFF]/45 bg-[#6C4DFF]/20 text-[#D1C4FF]">
                  <Megaphone className="h-5 w-5" />
                </div>
                <div className="min-w-0 flex-1">
                  <span className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#A78BFA]">
                    Stage Announcement
                  </span>
                  <p className="mt-0.5 text-sm font-bold text-[#F5F5F7]">
                    {notice.message}
                  </p>
                </div>
              </>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
