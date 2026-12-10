import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { getAuthSessionContext } from '@/lib/auth/session';
import { createSupabasePrivilegedClient } from '@/lib/supabase/admin';

const UpdateUserSchema = z.object({
  userId: z.string().uuid(),
  platform_role: z.enum(['super_admin', 'user']).optional(),
  is_suspended: z.boolean().optional(),
});

export async function PATCH(request: NextRequest) {
  const session = await getAuthSessionContext();
  if (!session.user || session.profile?.platform_role !== 'super_admin') {
    return NextResponse.json({ error: 'Super Admin access required.' }, { status: 403 });
  }

  const body = await request.json().catch(() => null);
  const parsed = UpdateUserSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid user update payload.' }, { status: 400 });
  }

  if (parsed.data.userId === session.user.id && parsed.data.is_suspended === true) {
    return NextResponse.json({ error: 'You cannot suspend your own Super Admin account.' }, { status: 400 });
  }

  const admin = await createSupabasePrivilegedClient();
  if (!admin) {
    return NextResponse.json({ error: 'Supabase admin client not configured.' }, { status: 503 });
  }

  const updates: Record<string, unknown> = {};
  if (parsed.data.platform_role !== undefined) updates.platform_role = parsed.data.platform_role;
  if (parsed.data.is_suspended !== undefined) updates.is_suspended = parsed.data.is_suspended;

  const { data: updated, error } = await admin
    .from('profiles')
    .update(updates)
    .eq('id', parsed.data.userId)
    .select('*')
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  await admin.from('audit_logs').insert({
    actor_user_id: session.user.id,
    actor_role: 'super_admin',
    action: 'user.updated',
    entity_type: 'profile',
    entity_id: parsed.data.userId,
    metadata: updates,
  });

  return NextResponse.json({ profile: updated });
}
