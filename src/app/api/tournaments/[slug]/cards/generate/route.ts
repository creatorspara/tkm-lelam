import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { requireTournamentAdminBySlug } from '@/lib/auth/tournament-guard';

const GenerateSchema = z.object({
  playerIds: z.array(z.string().uuid()).min(1).max(200),
  theme: z.enum(['classic_purple', 'premium_black', 'tournament_edition']).default('classic_purple'),
});

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ slug: string }> }
) {
  const { slug } = await context.params;
  const guard = await requireTournamentAdminBySlug(slug);
  if (!guard.ok) return guard.response;

  const body = await request.json().catch(() => null);
  const parsed = GenerateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid card generation request.' }, { status: 400 });
  }

  const { data: players, error } = await guard.adminClient
    .from('players')
    .select('*')
    .eq('tournament_id', guard.tournament.id)
    .in('id', parsed.data.playerIds);

  if (error || !players || players.length === 0) {
    return NextResponse.json({ error: 'No matching players found.' }, { status: 404 });
  }

  const generatedCards = [];

  for (const player of players) {
    const { data: card, error: upsertErr } = await guard.adminClient
      .from('player_cards')
      .upsert(
        {
          tournament_id: guard.tournament.id,
          player_id: player.id,
          theme: parsed.data.theme,
          card_metadata: {
            fullName: player.full_name,
            department: player.department,
            academicYear: player.academic_year,
            jerseyNumber: player.jersey_number,
            position: player.position,
            basePrice: player.base_price,
            stats: player.stats,
            tournamentName: guard.tournament.name,
            season: guard.tournament.season,
          },
          generated_at: new Date().toISOString(),
        },
        { onConflict: 'player_id,theme' }
      )
      .select('*')
      .single();

    if (!upsertErr && card) {
      const pngUrl = `/api/cards/${card.id}/png`;
      await guard.adminClient
        .from('player_cards')
        .update({ card_image_url: pngUrl })
        .eq('id', card.id);
      generatedCards.push({ ...card, card_image_url: pngUrl });
    }
  }

  await guard.adminClient.from('audit_logs').insert({
    tournament_id: guard.tournament.id,
    actor_user_id: guard.userId,
    actor_role: 'tournament_admin',
    action: 'player_cards.generated',
    entity_type: 'player_card',
    metadata: { count: generatedCards.length, theme: parsed.data.theme },
  });

  return NextResponse.json({ cards: generatedCards }, { status: 201 });
}
