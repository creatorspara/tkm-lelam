'use client';

import * as React from 'react';
import { createSupabaseBrowserClient } from '@/lib/supabase/client';

export interface AuctionBroadcastEvent {
  type: 'SOLD' | 'UNSOLD' | 'UNDO' | 'LOT_CHANGED';
  playerName?: string;
  teamName?: string;
  price?: number;
  timestamp: number;
}

/**
 * Subscribes cleanly to Supabase Realtime Postgres Changes + Broadcast
 * for a single tournament's live auction, cleaning up channels on unmount.
 */
export function useAuctionRealtime({
  tournamentId,
  auctionId,
  onSyncNeeded,
  onBroadcast,
}: {
  tournamentId: string;
  auctionId?: string;
  onSyncNeeded: () => void;
  onBroadcast?: (event: AuctionBroadcastEvent) => void;
}) {
  const [connected, setConnected] = React.useState(false);

  const channelRef = React.useRef<ReturnType<
    NonNullable<ReturnType<typeof createSupabaseBrowserClient>>['channel']
  > | null>(null);

  React.useEffect(() => {
    const supabase = createSupabaseBrowserClient();
    if (!supabase || !tournamentId) return;

    const channelName = `tkm-auction:${tournamentId}`;
    const channel = supabase
      .channel(channelName)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'auctions',
          filter: `tournament_id=eq.${tournamentId}`,
        },
        () => {
          onSyncNeeded();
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
          onSyncNeeded();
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
          onSyncNeeded();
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
          onSyncNeeded();
        }
      )
      .on('broadcast', { event: 'auction_announcement' }, ({ payload }) => {
        if (onBroadcast && payload) {
          onBroadcast(payload as AuctionBroadcastEvent);
        }
        onSyncNeeded();
      })
      .subscribe((status) => {
        setConnected(status === 'SUBSCRIBED');
      });

    channelRef.current = channel;

    return () => {
      setConnected(false);
      void supabase.removeChannel(channel);
      channelRef.current = null;
    };
  }, [tournamentId, auctionId, onSyncNeeded, onBroadcast]);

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
