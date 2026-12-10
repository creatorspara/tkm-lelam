import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { requireTournamentAdminBySlug } from '@/lib/auth/tournament-guard';

const PlayerStatsSchema = z
  .object({
    pac: z.number().int().min(1).max(99).optional(),
    sho: z.number().int().min(1).max(99).optional(),
    pas: z.number().int().min(1).max(99).optional(),
    dri: z.number().int().min(1).max(99).optional(),
    def: z.number().int().min(1).max(99).optional(),
    phy: z.number().int().min(1).max(99).optional(),
  })
  .optional();

const CreatePlayerSchema = z.object({
  fullName: z.string().min(2).max(100),
  department: z.string().min(1).max(60),
  academicYear: z.string().min(1).max(40),
  jerseyNumber: z.number().int().min(0).max(99),
  position: z.enum(['GK', 'DEF', 'MID', 'FWD']),
  basePrice: z.number().int().min(0).optional(),
  stats: PlayerStatsSchema,
  addToAuctionQueue: z.boolean().default(true),
});

const PatchPlayerSchema = z.object({
  playerId: z.string().uuid(),
  fullName: z.string().min(2).max(100).optional(),
  department: z.string().min(1).max(60).optional(),
  academicYear: z.string().min(1).max(40).optional(),
  jerseyNumber: z.number().int().min(0).max(99).optional(),
  position: z.enum(['GK', 'DEF', 'MID', 'FWD']).optional(),
  basePrice: z.number().int().min(0).optional(),
  stats: PlayerStatsSchema,
  requeueUnsold: z.boolean().optional(),
});

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ slug: string }> }
) {
  const { slug } = await context.params;
  const guard = await requireTournamentAdminBySlug(slug);
  if (!guard.ok) return guard.response;

  const body = await request.json().catch(() => null);
  const parsed = CreatePlayerSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid player registration payload.' }, { status: 400 });
  }

  const basePrice = parsed.data.basePrice ?? guard.tournament.base_price_default;

  const { data: player, error } = await guard.adminClient
    .from('players')
    .insert({
      tournament_id: guard.tournament.id,
      full_name: parsed.data.fullName.trim(),
      department: parsed.data.department.trim(),
      academic_year: parsed.data.academicYear.trim(),
      jersey_number: parsed.data.jerseyNumber,
      position: parsed.data.position,
      base_price: basePrice,
      stats: parsed.data.stats ?? {},
      auction_status: parsed.data.addToAuctionQueue ? 'in_pool' : 'registered',
    })
    .select('*')
    .single();

  if (error || !player) {
    return NextResponse.json({ error: error?.message ?? 'Unable to register player.' }, { status: 400 });
  }

  if (parsed.data.addToAuctionQueue) {
    const { data: auction } = await guard.adminClient
      .from('auctions')
      .select('id')
      .eq('tournament_id', guard.tournament.id)
      .maybeSingle();

    if (auction) {
      const { count } = await guard.adminClient
        .from('auction_players')
        .select('id', { count: 'exact', head: true })
        .eq('auction_id', auction.id);

      await guard.adminClient.from('auction_players').insert({
        auction_id: auction.id,
        tournament_id: guard.tournament.id,
        player_id: player.id,
        lot_order: (count ?? 0) + 1,
        starting_price: basePrice,
        status: 'queued',
      });
    }
  }

  await guard.adminClient.from('audit_logs').insert({
    tournament_id: guard.tournament.id,
    actor_user_id: guard.userId,
    actor_role: 'tournament_admin',
    action: 'player.registered',
    entity_type: 'player',
    entity_id: player.id,
    metadata: { fullName: player.full_name, position: player.position },
  });

  return NextResponse.json({ player }, { status: 201 });
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ slug: string }> }
) {
  const { slug } = await context.params;
  const guard = await requireTournamentAdminBySlug(slug);
  if (!guard.ok) return guard.response;

  const body = await request.json().catch(() => null);
  const parsed = PatchPlayerSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid player update payload.' }, { status: 400 });
  }

  const { playerId, requeueUnsold, ...rest } = parsed.data;
  const updates: Record<string, unknown> = {};
  if (rest.fullName !== undefined) updates.full_name = rest.fullName.trim();
  if (rest.department !== undefined) updates.department = rest.department.trim();
  if (rest.academicYear !== undefined) updates.academic_year = rest.academicYear.trim();
  if (rest.jerseyNumber !== undefined) updates.jersey_number = rest.jerseyNumber;
  if (rest.position !== undefined) updates.position = rest.position;
  if (rest.basePrice !== undefined) updates.base_price = rest.basePrice;
  if (rest.stats !== undefined) updates.stats = rest.stats;

  if (requeueUnsold) {
    updates.auction_status = 'in_pool';
    await guard.adminClient
      .from('auction_players')
      .update({ status: 'queued', resolved_at: null })
      .eq('player_id', playerId)
      .eq('tournament_id', guard.tournament.id);
  }

  const { data: updated, error } = await guard.adminClient
    .from('players')
    .update(updates)
    .eq('id', playerId)
    .eq('tournament_id', guard.tournament.id)
    .select('*')
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  return NextResponse.json({ player: updated });
}

export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ slug: string }> }
) {
  const { slug } = await context.params;
  const guard = await requireTournamentAdminBySlug(slug);
  if (!guard.ok) return guard.response;

  const { searchParams } = new URL(request.url);
  const playerId = searchParams.get('id');
  if (!playerId) {
    return NextResponse.json({ error: 'Missing player id.' }, { status: 400 });
  }

  const { data: existing } = await guard.adminClient
    .from('players')
    .select('auction_status')
    .eq('id', playerId)
    .eq('tournament_id', guard.tournament.id)
    .maybeSingle();

  if (!existing) {
    return NextResponse.json({ error: 'Player not found.' }, { status: 404 });
  }
  if (existing.auction_status === 'sold' || existing.auction_status === 'live') {
    return NextResponse.json(
      { error: 'Cannot delete a player that is currently live or already sold.' },
      { status: 409 }
    );
  }

  await guard.adminClient
    .from('players')
    .delete()
    .eq('id', playerId)
    .eq('tournament_id', guard.tournament.id);

  return NextResponse.json({ deleted: true });
}
