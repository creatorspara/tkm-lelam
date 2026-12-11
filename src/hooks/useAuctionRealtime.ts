'use client';

import * as React from 'react';
import { createSupabaseBrowserClient } from '@/lib/supabase/client';

export interface AuctionBroadcastEvent {
  type:
    | 'SOLD'
    | 'UNSOLD'
    | 'UNDO'
    | 'LOT_CHANGED'
    | 'BID_PLACED'
    | 'TIMER_UPDATED'
    | 'BREAK_TOGGLED'
    | 'STAGE_MESSAGE'
    | 'SYNC_STATE';
  playerName?: string;
  teamId?: string;
  teamName?: string;
  teamShortCode?: string;
  teamColor?: string;
  price?: number;
  bidExtended?: boolean;
  message?: string;
  bidId?: string;
  lotId?: string;
  playerId?: string;
  countdownEndsAt?: string | null;
  pausedRemainingSeconds?: number | null;
  timerSeconds?: number;
  status?: string;
  isBreak?: boolean;
  timestamp: number;
}

/**
 * Low-latency realtime engine combining:
 * 1) Stable single-mount Supabase Broadcast channel (~30ms peer updates)
 * 2) Coalesced Postgres Changes listeners (120ms debounce)
 * 3) Foreground tab wakeup + adaptive fallback polling when live
 */
export function useAuctionRealtime({
  tournamentId,
  auctionId,
  isLive = true,
  onSyncNeeded,
  onBroadcast,
}: {
  tournamentId: string;
  auctionId?: string;
  isLive?: boolean;
  onSyncNeeded: () => Promise<void> | void;
  onBroadcast?: (event: AuctionBroadcastEvent) => void;
}) {
  const [connected, setConnected] = React.useState(false);

  const onSyncRef = React.useRef(onSyncNeeded);
  const onBroadcastRef = React.useRef(onBroadcast);

  React.useEffect(() => {
    onSyncRef.current = onSyncNeeded;
    onBroadcastRef.current = onBroadcast;
  }, [onSyncNeeded, onBroadcast]);

  const inFlightRef = React.useRef(false);
  const queuedRef = React.useRef(false);
  const debounceTimerRef = React.useRef<number | null>(null);

  const runCoalescedSync = React.useCallback(async (immediate = false) => {
    const execute = async () => {
      if (inFlightRef.current) {
        queuedRef.current = true;
        return;
      }
      inFlightRef.current = true;
      try {
        await onSyncRef.current();
      } finally {
        inFlightRef.current = false;
        if (queuedRef.current) {
          queuedRef.current = false;
          void execute();
        }
      }
    };

    if (immediate) {
      if (debounceTimerRef.current) {
        window.clearTimeout(debounceTimerRef.current);
        debounceTimerRef.current = null;
      }
      void execute();
      return;
    }

    if (debounceTimerRef.current) {
      window.clearTimeout(debounceTimerRef.current);
    }
    debounceTimerRef.current = window.setTimeout(() => {
      debounceTimerRef.current = null;
      void execute();
    }, 110);
  }, []);

  const channelRef = React.useRef<ReturnType<
    NonNullable<ReturnType<typeof createSupabaseBrowserClient>>['channel']
  > | null>(null);

  // Subscribe ONCE per tournamentId (refs prevent WebSocket teardown on re-render)
  React.useEffect(() => {
    const supabase = createSupabaseBrowserClient();
    if (!supabase || !tournamentId) return;

    const channelName = `tkm-auction:${tournamentId}`;
    const channel = supabase
      .channel(channelName, {
        config: {
          broadcast: { self: false, ack: false },
        },
      })
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'auctions',
          filter: `tournament_id=eq.${tournamentId}`,
        },
        () => {
          void runCoalescedSync(false);
        }
      )
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'bids',
          filter: `tournament_id=eq.${tournamentId}`,
        },
        () => {
          void runCoalescedSync(false);
        }
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'purchases',
          filter: `tournament_id=eq.${tournamentId}`,
        },
        () => {
          void runCoalescedSync(false);
        }
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'teams',
          filter: `tournament_id=eq.${tournamentId}`,
        },
        () => {
          void runCoalescedSync(false);
        }
      )
      .on('broadcast', { event: 'auction_announcement' }, ({ payload }) => {
        if (onBroadcastRef.current && payload) {
          onBroadcastRef.current(payload as AuctionBroadcastEvent);
        }
        // Broadcast carries optimistic delta; follow with coalesced authoritative sync
        void runCoalescedSync(false);
      })
      .subscribe((status) => {
        const isSub = status === 'SUBSCRIBED';
        setConnected(isSub);
        if (isSub) {
          void runCoalescedSync(true);
        }
      });

    channelRef.current = channel;

    return () => {
      if (debounceTimerRef.current) {
        window.clearTimeout(debounceTimerRef.current);
        debounceTimerRef.current = null;
      }
      setConnected(false);
      void supabase.removeChannel(channel);
      channelRef.current = null;
    };
  }, [tournamentId, auctionId, runCoalescedSync]);

  // Foreground tab / window wakeup resync
  React.useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState === 'visible') {
        void runCoalescedSync(true);
      }
    };
    const onFocus = () => {
      void runCoalescedSync(true);
    };
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('focus', onFocus);
    return () => {
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('focus', onFocus);
    };
  }, [runCoalescedSync]);

  // Self-healing fallback poll when live (faster if WebSocket is reconnecting)
  React.useEffect(() => {
    if (!isLive) return;
    const intervalMs = connected ? 8000 : 2500;
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void runCoalescedSync(true);
      }
    }, intervalMs);
    return () => window.clearInterval(timer);
  }, [isLive, connected, runCoalescedSync]);

  const sendAnnouncement = React.useCallback(async (event: AuctionBroadcastEvent) => {
    if (!channelRef.current) return;
    await channelRef.current.send({
      type: 'broadcast',
      event: 'auction_announcement',
      payload: event,
    });
  }, []);

  return { connected, sendAnnouncement };
}
