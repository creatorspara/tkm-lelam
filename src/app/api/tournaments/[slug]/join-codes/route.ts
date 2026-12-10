import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { requireTournamentAdminBySlug } from '@/lib/auth/tournament-guard';
import { generateSecureJoinCode } from '@/lib/security/join-codes';

const CreateCodeSchema = z.object({
  teamId: z.string().uuid(),
  expiresInHours: z.number().int().min(1).max(720).default(72),
});

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ slug: string }> }
) {
  const { slug } = await context.params;
  const guard = await requireTournamentAdminBySlug(slug);
  if (!guard.ok) return guard.response;

  const body = await request.json().catch(() => null);
  const parsed = CreateCodeSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid join code request.' }, { status: 400 });
  }

  const { data: team } = await guard.adminClient
    .from('teams')
    .select('id, name, owner_user_id, status')
    .eq('id', parsed.data.teamId)
    .eq('tournament_id', guard.tournament.id)
    .maybeSingle();

  if (!team) {
    return NextResponse.json({ error: 'Team not found in this tournament.' }, { status: 404 });
  }

  if (team.owner_user_id || team.status !== 'unclaimed') {
    return NextResponse.json(
      { error: 'Team already has an owner. Revoke ownership first to issue a transfer code.' },
      { status: 409 }
    );
  }

  const { plainCode, prefix, codeHash } = generateSecureJoinCode();
  const expiresAt = new Date(Date.now() + parsed.data.expiresInHours * 3600_000).toISOString();

  const { data: record, error } = await guard.adminClient
    .from('team_join_codes')
    .insert({
      tournament_id: guard.tournament.id,
      team_id: team.id,
      code_hash: codeHash,
      code_prefix: prefix,
      expires_at: expiresAt,
      created_by: guard.userId,
    })
    .select('id, team_id, code_prefix, expires_at, created_at')
    .single();

  if (error || !record) {
    return NextResponse.json({ error: error?.message ?? 'Failed to generate code.' }, { status: 400 });
  }

  await guard.adminClient.from('audit_logs').insert({
    tournament_id: guard.tournament.id,
    actor_user_id: guard.userId,
    actor_role: 'tournament_admin',
    action: 'join_code.generated',
    entity_type: 'team_join_code',
    entity_id: record.id,
    metadata: { teamId: team.id, prefix },
  });

  // Return plainCode ONCE to the admin; DB holds only SHA-256 hash
  return NextResponse.json({ code: record, plainCode }, { status: 201 });
}

export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ slug: string }> }
) {
  const { slug } = await context.params;
  const guard = await requireTournamentAdminBySlug(slug);
  if (!guard.ok) return guard.response;

  const { searchParams } = new URL(request.url);
  const codeId = searchParams.get('id');
  if (!codeId) {
    return NextResponse.json({ error: 'Missing code id.' }, { status: 400 });
  }

  const { error } = await guard.adminClient
    .from('team_join_codes')
    .update({ revoked_at: new Date().toISOString() })
    .eq('id', codeId)
    .eq('tournament_id', guard.tournament.id);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  await guard.adminClient.from('audit_logs').insert({
    tournament_id: guard.tournament.id,
    actor_user_id: guard.userId,
    actor_role: 'tournament_admin',
    action: 'join_code.revoked',
    entity_type: 'team_join_code',
    entity_id: codeId,
  });

  return NextResponse.json({ revoked: true });
}
