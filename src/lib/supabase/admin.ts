import 'server-only';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { getSupabasePublicEnv } from '@/lib/env';
import { createSupabaseServerClient } from './server';

/**
 * Strictly server-only service-role Supabase client.
 * NEVER import this module in any client component.
 */
export function createSupabaseAdminClient(): SupabaseClient | null {
  const env = getSupabasePublicEnv();
  if (!env || !env.serviceRoleKey) return null;

  return createClient(env.url, env.serviceRoleKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}

/**
 * Uses the service-role client when configured, otherwise falls back to the
 * authenticated user's SSR client (which executes under strict Supabase RLS).
 */
export async function createSupabasePrivilegedClient(): Promise<SupabaseClient | null> {
  return createSupabaseAdminClient() ?? (await createSupabaseServerClient());
}
