import 'server-only';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { getSupabasePublicEnv } from '@/lib/env';

/**
 * Stateless public Supabase client using the publishable/anon key (respects RLS).
 * Safe for public tournament pages and read-only public views without cookies or service role.
 */
export function createSupabasePublicClient(): SupabaseClient | null {
  const env = getSupabasePublicEnv();
  if (!env) return null;

  return createClient(env.url, env.anonKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}
