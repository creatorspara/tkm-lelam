import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { createSupabaseAdminClient } from '@/lib/supabase/admin';
import { hashJoinCode, normalizeJoinCode } from '@/lib/security/join-codes';
import { checkRateLimit } from '@/lib/security/rate-limit';

const ValidateSchema = z.object({
  code: z.string().min(6).max(32),
});

export async function POST(request: NextRequest) {
  const ip = request.headers.get('x-forwarded-for') ?? 'local';
  const rl = checkRateLimit(`join-validate:${ip}`, 15, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: 'Too many code validation attempts. Please wait a minute.' },
      { status: 429 }
    );
  }

  const body = await request.json().catch(() => null);
  const parsed = ValidateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Please enter a valid invitation code (e.g. TKM-XXXX-XXXX).' },
      { status: 400 }
    );
  }

  const admin = createSupabaseAdminClient();
  if (!admin) {
    return NextResponse.json(
      { error: 'Supabase service credentials are not configured on the server.' },
      { status: 503 }
    );
  }

  const normalized = normalizeJoinCode(parsed.data.code);
  const codeHash = hashJoinCode(normalized);

  const { data: codeRow, error: codeErr } = await admin
    .from('team_join_codes')
    .select('id, tournament_id, team_id, expires_at, used_count, max_uses, consumed_at, revoked_at')
    .eq('code_hash', codeHash)
    .maybeSingle();

  if (codeErr || !codeRow) {
    return NextResponse.json({ error: 'Invalid invitation code.' }, { status: 404 });
  }

  if (codeRow.revoked_at) {
    return NextResponse.json({ error: 'This invitation code has been revoked.' }, { status: 410 });
  }

  if (codeRow.used_count >= codeRow.max_uses || codeRow.consumed_at) {
    return NextResponse.json({ error: 'This invitation code has already been consumed.' }, { status: 410 });
  }

  if (new Date(codeRow.expires_at).getTime() < Date.now()) {
    return NextResponse.json({ error: 'This invitation code has expired.' }, { status: 410 });
  }

  const [{ data: team }, { data: tournament }] = await Promise.all([
    admin
      .from('teams')
      .select('id, name, short_code, primary_color, initial_purse, max_squad_size, owner_user_id, status')
      .eq('id', codeRow.team_id)
      .maybeSingle(),
    admin
      .from('tournaments')
      .select('id, slug, name, season, status')
      .eq('id', codeRow.tournament_id)
      .maybeSingle(),
  ]);

  if (!team || !tournament) {
    return NextResponse.json({ error: 'Associated team or tournament not found.' }, { status: 404 });
  }

  if (tournament.status === 'suspended') {
    return NextResponse.json({ error: 'This tournament is currently suspended.' }, { status: 403 });
  }

  if (team.owner_user_id || team.status !== 'unclaimed') {
    return NextResponse.json({ error: 'This team already has an active owner.' }, { status: 409 });
  }

  return NextResponse.json({
    valid: true,
    normalizedCode: normalized,
    expiresAt: codeRow.expires_at,
    tournament: {
      id: tournament.id,
      slug: tournament.slug,
      name: tournament.name,
      season: tournament.season,
    },
    team: {
      id: team.id,
      name: team.name,
      shortCode: team.short_code,
      primaryColor: team.primary_color,
      initialPurse: team.initial_purse,
      maxSquadSize: team.max_squad_size,
    },
  });
}
