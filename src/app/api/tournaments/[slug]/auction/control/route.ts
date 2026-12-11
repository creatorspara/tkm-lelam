import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { requireTournamentAdminBySlug } from '@/lib/auth/tournament-guard';

const ControlSchema = z.object({
  action: z.enum([
    'start',
    'pause',
    'resume',
    'next_player',
    'mark_sold',
    'mark_unsold',
    'undo_last',
    'complete',
    'set_timer',
    'extend_timer',
    'floor_bid',
    'start_break',
    'end_break',
  ]),
  lotId: z.string().uuid().optional(),
  seconds: z.number().int().min(5).max(300).optional(),
  teamId: z.string().uuid().optional(),
  amount: z.number().int().positive().optional(),
});

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ slug: string }> }
) {
  const { slug } = await context.params;
  const guard = await requireTournamentAdminBySlug(slug);
  if (!guard.ok) return guard.response;

  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return NextResponse.json({ error: 'Supabase not configured.' }, { status: 503 });
  }

  const body = await request.json().catch(() => null);
  const parsed = ControlSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid auction control action.' }, { status: 400 });
  }

  const { data: auction } = await guard.adminClient
    .from('auctions')
    .select('id')
    .eq('tournament_id', guard.tournament.id)
    .maybeSingle();

  if (!auction) {
    return NextResponse.json({ error: 'Auction record not found for tournament.' }, { status: 404 });
  }

  const { action, lotId, seconds, teamId, amount } = parsed.data;

  if (action === 'floor_bid') {
    if (!teamId || !amount) {
      return NextResponse.json(
        { error: 'Target team and bid amount are required for floor bids.' },
        { status: 400 }
      );
    }
    const { data, error } = await supabase.rpc('place_auction_bid_by_admin', {
      p_auction_id: auction.id,
      p_team_id: teamId,
      p_amount: amount,
    });
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    return NextResponse.json({ outcome: 'floor_bid', bid: data });
  }

  if (action === 'set_timer') {
    const { data, error } = await supabase.rpc('update_auction_timer', {
      p_auction_id: auction.id,
      p_mode: 'set_duration',
      p_seconds: seconds ?? 30,
    });
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    return NextResponse.json({ outcome: 'timer_updated', result: data });
  }

  if (action === 'extend_timer') {
    const { data, error } = await supabase.rpc('update_auction_timer', {
      p_auction_id: auction.id,
      p_mode: 'extend_current',
      p_seconds: seconds ?? 15,
    });
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    return NextResponse.json({ outcome: 'timer_extended', result: data });
  }

  if (action === 'mark_sold') {
    const { data, error } = await supabase.rpc('mark_player_sold', {
      p_auction_id: auction.id,
    });
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    return NextResponse.json({ outcome: 'sold', result: data });
  }

  if (action === 'mark_unsold') {
    const { data, error } = await supabase.rpc('mark_player_unsold', {
      p_auction_id: auction.id,
    });
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    return NextResponse.json({ outcome: 'unsold', result: data });
  }

  if (action === 'start_break' || action === 'end_break') {
    const { data, error } = await supabase.rpc('set_auction_break_mode', {
      p_auction_id: auction.id,
      p_is_break: action === 'start_break',
    });
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    return NextResponse.json({ outcome: action, result: data });
  }

  if (action === 'undo_last') {
    const { data, error } = await supabase.rpc('undo_last_auction_transaction', {
      p_auction_id: auction.id,
    });
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    return NextResponse.json({ outcome: 'undone', result: data });
  }

  const { data, error } = await supabase.rpc('control_auction', {
    p_auction_id: auction.id,
    p_action: action,
    p_lot_id: lotId ?? null,
  });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  if (action === 'next_player' || action === 'resume') {
    await guard.adminClient
      .from('auctions')
      .update({ is_break: false })
      .eq('id', auction.id);
  }

  return NextResponse.json({ outcome: action, result: data });
}
