export interface SupabaseEnvConfig {
  url: string;
  anonKey: string;
  serviceRoleKey?: string;
}

export function isSupabaseConfigured(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  );
}

export function getSupabasePublicEnv(): SupabaseEnvConfig | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anonKey) return null;
  return {
    url,
    anonKey,
    serviceRoleKey: process.env.SUPABASE_SERVICE_ROLE_KEY,
  };
}

export interface BgRemovalConfig {
  provider: 'removebg' | 'custom' | 'unconfigured';
  apiKey?: string;
  endpoint?: string;
}

export function getBgRemovalConfig(): BgRemovalConfig {
  if (process.env.BG_REMOVAL_ENDPOINT) {
    return {
      provider: 'custom',
      endpoint: process.env.BG_REMOVAL_ENDPOINT,
      apiKey: process.env.BG_REMOVAL_API_KEY,
    };
  }
  if (process.env.REMOVE_BG_API_KEY) {
    return {
      provider: 'removebg',
      apiKey: process.env.REMOVE_BG_API_KEY,
    };
  }
  return { provider: 'unconfigured' };
}

export function getAppUrl(): string {
  if (process.env.NEXT_PUBLIC_APP_URL) {
    return process.env.NEXT_PUBLIC_APP_URL.replace(/\/$/, '');
  }
  if (process.env.VERCEL_URL) {
    return `https://${process.env.VERCEL_URL}`;
  }
  return 'http://localhost:3000';
}
