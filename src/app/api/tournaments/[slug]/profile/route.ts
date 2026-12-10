import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { requireTournamentAdminBySlug } from '@/lib/auth/tournament-guard';

const UpdateProfileSchema = z.object({
  name: z.string().min(3).max(120).optional(),
  season: z.string().min(2).max(40).optional(),
  description: z.string().max(1000).nullable().optional(),
  venue: z.string().max(120).nullable().optional(),
  auction_date: z.string().nullable().optional(),
  logo_url: z.string().url().nullable().optional().or(z.literal('')),
  default_purse: z.number().int().min(1000).optional(),
  max_squad_size: z.number().int().min(1).max(30).optional(),
  min_squad_size: z.number().int().min(1).max(30).optional(),
  base_price_default: z.number().int().min(0).optional(),
  countdown_seconds: z.number().int().min(10).max(300).optional(),
  extend_on_late_bid_seconds: z.number().int().min(0).max(60).optional(),
  bid_increment_default: z.number().int().min(100).optional(),
  registration_status: z.enum(['draft', 'open', 'closed']).optional(),
  publication_status: z.enum(['draft', 'published', 'archived']).optional(),
  status: z.enum(['active', 'completed']).optional(),
});

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ slug: string }> }
) {
  const { slug } = await context.params;
  const guard = await requireTournamentAdminBySlug(slug);
  if (!guard.ok) return guard.response;

  const body = await request.json().catch(() => null);
  const parsed = UpdateProfileSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Validation failed.', issues: parsed.error.flatten().fieldErrors },
      { status: 400 }
    );
  }

  const { bid_increment_default, ...tournamentPatch } = parsed.data;
  if (tournamentPatch.logo_url === '') tournamentPatch.logo_url = null;
  if (tournamentPatch.auction_date === '') {
    tournamentPatch.auction_date = null;
  } else if (tournamentPatch.auction_date) {
    const dt = new Date(tournamentPatch.auction_date);
    if (Number.isNaN(dt.getTime())) {
      return NextResponse.json({ error: 'Invalid auction date/time.' }, { status: 400 });
    }
    tournamentPatch.auction_date = dt.toISOString();
  }

  if (Object.keys(tournamentPatch).length > 0) {
    const { error } = await guard.adminClient
      .from('tournaments')
      .update(tournamentPatch)
      .eq('id', guard.tournament.id);

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
  }

  // Sync auction timer & increment defaults if updated
  const auctionPatch: Record<string, unknown> = {};
  if (parsed.data.countdown_seconds !== undefined) {
    auctionPatch.timer_seconds = parsed.data.countdown_seconds;
  }
  if (parsed.data.extend_on_late_bid_seconds !== undefined) {
    auctionPatch.extension_seconds = parsed.data.extend_on_late_bid_seconds;
  }
  if (bid_increment_default !== undefined) {
    auctionPatch.bid_increment_default = bid_increment_default;
  }
  if (Object.keys(auctionPatch).length > 0) {
    await guard.adminClient
      .from('auctions')
      .update(auctionPatch)
      .eq('tournament_id', guard.tournament.id);
  }

  await guard.adminClient.from('audit_logs').insert({
    tournament_id: guard.tournament.id,
    actor_user_id: guard.userId,
    actor_role: 'tournament_admin',
    action: 'tournament.profile_updated',
    entity_type: 'tournament',
    entity_id: guard.tournament.id,
    metadata: parsed.data,
  });

  return NextResponse.json({ updated: true });
}
