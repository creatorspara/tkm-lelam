import 'server-only';
import { NextResponse } from 'next/server';
import { createSupabasePrivilegedClient } from '@/lib/supabase/admin';
import { verifyTournamentAdminAccess } from '@/lib/auth/session';
import type { TournamentRow } from '@/types/database';

export async function requireTournamentAdminBySlug(slug: string): Promise<
  | {
      ok: true;
      tournament: TournamentRow;
      userId: string;
      adminClient: NonNullable<Awaited<ReturnType<typeof createSupabasePrivilegedClient>>>;
    }
  | { ok: false; response: NextResponse }
> {
  const adminClient = await createSupabasePrivilegedClient();
  if (!adminClient) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: 'Supabase credentials are not configured.' },
        { status: 503 }
      ),
    };
  }

  const { data: tournament, error } = await adminClient
    .from('tournaments')
    .select('*')
    .eq('slug', slug)
    .maybeSingle();

  if (error || !tournament) {
    return {
      ok: false,
      response: NextResponse.json({ error: 'Tournament not found.' }, { status: 404 }),
    };
  }

  const auth = await verifyTournamentAdminAccess(tournament.id);
  if (!auth.allowed || !auth.userId) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: 'Unauthorized: You do not administer this tournament.' },
        { status: 403 }
      ),
    };
  }

  return {
    ok: true,
    tournament: tournament as TournamentRow,
    userId: auth.userId,
    adminClient,
  };
}
