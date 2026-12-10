import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { getAuthSessionContext } from '@/lib/auth/session';
import { createSupabasePrivilegedClient } from '@/lib/supabase/admin';

const SettingsSchema = z.object({
  key: z.string().min(2).max(64),
  value: z.record(z.string(), z.unknown()),
});

export async function PUT(request: NextRequest) {
  const session = await getAuthSessionContext();
  if (!session.user || session.profile?.platform_role !== 'super_admin') {
    return NextResponse.json({ error: 'Super Admin access required.' }, { status: 403 });
  }

  const body = await request.json().catch(() => null);
  const parsed = SettingsSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid settings payload.' }, { status: 400 });
  }

  const admin = await createSupabasePrivilegedClient();
  if (!admin) {
    return NextResponse.json({ error: 'Supabase admin client not configured.' }, { status: 503 });
  }

  const { error } = await admin.from('platform_settings').upsert({
    key: parsed.data.key,
    value: parsed.data.value,
    updated_by: session.user.id,
  });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  await admin.from('audit_logs').insert({
    actor_user_id: session.user.id,
    actor_role: 'super_admin',
    action: 'platform_settings.updated',
    entity_type: 'platform_settings',
    entity_id: parsed.data.key,
    metadata: parsed.data.value,
  });

  return NextResponse.json({ saved: true });
}
