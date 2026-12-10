import 'server-only';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import type { ProfileRow } from '@/types/database';

export interface AuthSessionContext {
  configured: boolean;
  user: { id: string; email: string } | null;
  profile: ProfileRow | null;
  aal: 'aal1' | 'aal2' | null;
}

export async function getAuthSessionContext(): Promise<AuthSessionContext> {
  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return { configured: false, user: null, profile: null, aal: null };
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { configured: true, user: null, profile: null, aal: null };
  }

  const [{ data: profile }, { data: aalData }] = await Promise.all([
    supabase
      .from('profiles')
      .select('*')
      .eq('id', user.id)
      .maybeSingle(),
    supabase.auth.mfa.getAuthenticatorAssuranceLevel(),
  ]);

  return {
    configured: true,
    user: { id: user.id, email: user.email ?? '' },
    profile: (profile as ProfileRow | null) ?? null,
    aal: (aalData?.currentLevel as 'aal1' | 'aal2' | undefined) ?? null,
  };
}

export async function verifyTournamentAdminAccess(
  tournamentId: string
): Promise<{ allowed: boolean; userId?: string; isSuperAdmin?: boolean }> {
  const ctx = await getAuthSessionContext();
  if (!ctx.user || !ctx.profile || ctx.profile.is_suspended) {
    return { allowed: false };
  }

  if (ctx.profile.platform_role === 'super_admin') {
    return { allowed: true, userId: ctx.user.id, isSuperAdmin: true };
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) return { allowed: false };

  const { data } = await supabase
    .from('tournament_admins')
    .select('id')
    .eq('tournament_id', tournamentId)
    .eq('user_id', ctx.user.id)
    .eq('is_active', true)
    .maybeSingle();

  return { allowed: Boolean(data), userId: ctx.user.id, isSuperAdmin: false };
}
