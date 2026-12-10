import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { getAuthSessionContext } from '@/lib/auth/session';
import { createSupabasePrivilegedClient } from '@/lib/supabase/admin';

const UpdateTournamentSchema = z.object({
  status: z.enum(['active', 'suspended', 'completed']).optional(),
  publication_status: z.enum(['draft', 'published', 'archived']).optional(),
  registration_status: z.enum(['draft', 'open', 'closed']).optional(),
});

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getAuthSessionContext();
  if (!session.user || session.profile?.platform_role !== 'super_admin' || session.profile.is_suspended) {
    return NextResponse.json({ error: 'Super Admin access required.' }, { status: 403 });
  }

  const { id } = await context.params;
  const body = await request.json().catch(() => null);
  const parsed = UpdateTournamentSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid update payload.' }, { status: 400 });
  }

  const admin = await createSupabasePrivilegedClient();
  if (!admin) {
    return NextResponse.json({ error: 'Supabase admin client is not configured.' }, { status: 503 });
  }

  const { data: updated, error } = await admin
    .from('tournaments')
    .update(parsed.data)
    .eq('id', id)
    .select('*')
    .single();

  if (error || !updated) {
    return NextResponse.json({ error: error?.message ?? 'Tournament update failed.' }, { status: 400 });
  }

  await admin.from('audit_logs').insert({
    tournament_id: id,
    actor_user_id: session.user.id,
    actor_role: 'super_admin',
    action: 'tournament.updated_by_super_admin',
    entity_type: 'tournament',
    entity_id: id,
    metadata: parsed.data,
  });

  return NextResponse.json({ tournament: updated });
}
