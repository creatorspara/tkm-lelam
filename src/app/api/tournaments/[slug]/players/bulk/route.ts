import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { requireTournamentAdminBySlug } from '@/lib/auth/tournament-guard';
import { parseBulkPlayersCsv } from '@/lib/domain/auction-rules';

const BulkSchema = z.object({
  csvText: z.string().min(5).max(200_000),
});

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ slug: string }> }
) {
  const { slug } = await context.params;
  const guard = await requireTournamentAdminBySlug(slug);
  if (!guard.ok) return guard.response;

  const body = await request.json().catch(() => null);
  const parsed = BulkSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'CSV input is required.' }, { status: 400 });
  }

  const { players: parsedPlayers, errors } = parseBulkPlayersCsv(parsed.data.csvText);
  if (errors.length > 0) {
    return NextResponse.json(
      { error: 'CSV contains invalid rows.', rowErrors: errors },
      { status: 400 }
    );
  }

  if (parsedPlayers.length === 0) {
    return NextResponse.json({ error: 'No player rows found in CSV.' }, { status: 400 });
  }

  const rows = parsedPlayers.map((p) => ({
    tournament_id: guard.tournament.id,
    full_name: p.fullName,
    department: p.department,
    academic_year: p.academicYear,
    jersey_number: p.jerseyNumber,
    position: p.position,
    base_price: p.basePrice,
    auction_status: 'in_pool',
  }));

  const { data: inserted, error } = await guard.adminClient
    .from('players')
    .insert(rows)
    .select('id, base_price');

  if (error || !inserted) {
    return NextResponse.json({ error: error?.message ?? 'Bulk insert failed.' }, { status: 400 });
  }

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

    const startOrder = (count ?? 0) + 1;
    const queueRows = inserted.map((p, idx) => ({
      auction_id: auction.id,
      tournament_id: guard.tournament.id,
      player_id: p.id,
      lot_order: startOrder + idx,
      starting_price: p.base_price,
      status: 'queued',
    }));
    await guard.adminClient.from('auction_players').insert(queueRows);
  }

  await guard.adminClient.from('audit_logs').insert({
    tournament_id: guard.tournament.id,
    actor_user_id: guard.userId,
    actor_role: 'tournament_admin',
    action: 'player.bulk_registered',
    entity_type: 'player',
    metadata: { count: inserted.length },
  });

  return NextResponse.json({ count: inserted.length }, { status: 201 });
}
