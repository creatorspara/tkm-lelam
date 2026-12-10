import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { requireTournamentAdminBySlug } from '@/lib/auth/tournament-guard';

const CreateTeamSchema = z.object({
  name: z.string().min(2).max(80),
  shortCode: z.string().min(2).max(8),
  primaryColor: z.string().regex(/^#[0-9A-Fa-f]{6}$/).default('#6C4DFF'),
  initialPurse: z.number().int().min(1000).optional(),
  maxSquadSize: z.number().int().min(1).max(30).optional(),
});

const PatchTeamSchema = z.object({
  teamId: z.string().uuid(),
  action: z.enum(['suspend', 'activate', 'revoke_owner', 'update_purse']),
  remainingPurse: z.number().int().min(0).optional(),
});

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ slug: string }> }
) {
  const { slug } = await context.params;
  const guard = await requireTournamentAdminBySlug(slug);
  if (!guard.ok) return guard.response;

  const body = await request.json().catch(() => null);
  const parsed = CreateTeamSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid team details.' }, { status: 400 });
  }

  const purse = parsed.data.initialPurse ?? guard.tournament.default_purse;
  const maxSquad = parsed.data.maxSquadSize ?? guard.tournament.max_squad_size;

  const { data: team, error } = await guard.adminClient
    .from('teams')
    .insert({
      tournament_id: guard.tournament.id,
      name: parsed.data.name.trim(),
      short_code: parsed.data.shortCode.trim().toUpperCase(),
      primary_color: parsed.data.primaryColor,
      initial_purse: purse,
      remaining_purse: purse,
      max_squad_size: maxSquad,
      status: 'unclaimed',
    })
    .select('*')
    .single();

  if (error || !team) {
    return NextResponse.json({ error: error?.message ?? 'Unable to create team.' }, { status: 400 });
  }

  await guard.adminClient.from('audit_logs').insert({
    tournament_id: guard.tournament.id,
    actor_user_id: guard.userId,
    actor_role: 'tournament_admin',
    action: 'team.created',
    entity_type: 'team',
    entity_id: team.id,
    metadata: { name: team.name, shortCode: team.short_code },
  });

  return NextResponse.json({ team }, { status: 201 });
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ slug: string }> }
) {
  const { slug } = await context.params;
  const guard = await requireTournamentAdminBySlug(slug);
  if (!guard.ok) return guard.response;

  const body = await request.json().catch(() => null);
  const parsed = PatchTeamSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid team action.' }, { status: 400 });
  }

  const { teamId, action, remainingPurse } = parsed.data;

  // Enforce strict tournament isolation
  const { data: existing } = await guard.adminClient
    .from('teams')
    .select('*')
    .eq('id', teamId)
    .eq('tournament_id', guard.tournament.id)
    .maybeSingle();

  if (!existing) {
    return NextResponse.json({ error: 'Team not found in this tournament.' }, { status: 404 });
  }

  if (action === 'revoke_owner') {
    await guard.adminClient
      .from('teams')
      .update({ owner_user_id: null, status: 'unclaimed' })
      .eq('id', teamId);
    await guard.adminClient
      .from('team_members')
      .update({ is_active: false, revoked_at: new Date().toISOString() })
      .eq('team_id', teamId);
    await guard.adminClient
      .from('team_pass_sessions')
      .delete()
      .eq('team_id', teamId);
  } else if (action === 'suspend') {
    await guard.adminClient.from('teams').update({ status: 'suspended' }).eq('id', teamId);
  } else if (action === 'activate') {
    await guard.adminClient
      .from('teams')
      .update({ status: existing.owner_user_id ? 'active' : 'unclaimed' })
      .eq('id', teamId);
  } else if (action === 'update_purse' && remainingPurse !== undefined) {
    if (remainingPurse > existing.initial_purse) {
      return NextResponse.json(
        { error: 'Remaining purse cannot exceed initial purse.' },
        { status: 400 }
      );
    }
    await guard.adminClient
      .from('teams')
      .update({ remaining_purse: remainingPurse })
      .eq('id', teamId);
  }

  await guard.adminClient.from('audit_logs').insert({
    tournament_id: guard.tournament.id,
    actor_user_id: guard.userId,
    actor_role: 'tournament_admin',
    action: `team.${action}`,
    entity_type: 'team',
    entity_id: teamId,
  });

  return NextResponse.json({ updated: true });
}
