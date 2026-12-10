import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { getAuthSessionContext } from '@/lib/auth/session';
import { createSupabasePrivilegedClient } from '@/lib/supabase/admin';

const AssignSchema = z.object({
  tournamentId: z.string().uuid(),
  email: z.string().email(),
});

export async function POST(request: NextRequest) {
  const session = await getAuthSessionContext();
  if (!session.user || session.profile?.platform_role !== 'super_admin') {
    return NextResponse.json({ error: 'Super Admin access required.' }, { status: 403 });
  }

  const body = await request.json().catch(() => null);
  const parsed = AssignSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Valid tournament ID and admin email required.' }, { status: 400 });
  }

  const admin = await createSupabasePrivilegedClient();
  if (!admin) {
    return NextResponse.json({ error: 'Supabase admin client not configured.' }, { status: 503 });
  }

  const { data: userProfile } = await admin
    .from('profiles')
    .select('id, email, full_name')
    .eq('email', parsed.data.email.trim().toLowerCase())
    .maybeSingle();

  if (!userProfile) {
    return NextResponse.json(
      { error: `No registered account found for ${parsed.data.email}. Ask them to sign up first.` },
      { status: 404 }
    );
  }

  const { error } = await admin.from('tournament_admins').upsert(
    {
      tournament_id: parsed.data.tournamentId,
      user_id: userProfile.id,
      assigned_by: session.user.id,
      is_active: true,
    },
    { onConflict: 'tournament_id,user_id' }
  );

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  await admin.from('audit_logs').insert({
    tournament_id: parsed.data.tournamentId,
    actor_user_id: session.user.id,
    actor_role: 'super_admin',
    action: 'tournament_admin.assigned',
    entity_type: 'tournament_admin',
    entity_id: userProfile.id,
    metadata: { email: userProfile.email },
  });

  return NextResponse.json({ assigned: true, profile: userProfile });
}

export async function DELETE(request: NextRequest) {
  const session = await getAuthSessionContext();
  if (!session.user || session.profile?.platform_role !== 'super_admin') {
    return NextResponse.json({ error: 'Super Admin access required.' }, { status: 403 });
  }

  const { searchParams } = new URL(request.url);
  const assignmentId = searchParams.get('id');
  if (!assignmentId) {
    return NextResponse.json({ error: 'Missing assignment id.' }, { status: 400 });
  }

  const admin = await createSupabasePrivilegedClient();
  if (!admin) {
    return NextResponse.json({ error: 'Supabase admin client not configured.' }, { status: 503 });
  }

  const { error } = await admin
    .from('tournament_admins')
    .update({ is_active: false })
    .eq('id', assignmentId);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  await admin.from('audit_logs').insert({
    actor_user_id: session.user.id,
    actor_role: 'super_admin',
    action: 'tournament_admin.revoked',
    entity_type: 'tournament_admin',
    entity_id: assignmentId,
  });

  return NextResponse.json({ revoked: true });
}
