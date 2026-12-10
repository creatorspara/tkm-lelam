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

export interface BackblazeB2Config {
  configured: boolean;
  endpoint: string;
  region: string;
  bucketName: string;
  keyId?: string;
  applicationKey?: string;
  publicBaseUrl?: string;
}

function cleanEnvValue(value: string | undefined): string | undefined {
  if (!value) return undefined;
  let trimmed = value.trim();
  if (
    trimmed.length >= 2 &&
    ((trimmed.startsWith('"') && trimmed.endsWith('"')) ||
      (trimmed.startsWith("'") && trimmed.endsWith("'")))
  ) {
    trimmed = trimmed.slice(1, -1).trim();
  }
  return trimmed || undefined;
}

export function getBackblazeB2Config(): BackblazeB2Config {
  const rawEndpoint =
    cleanEnvValue(process.env.B2_S3_ENDPOINT) || 'https://s3.ca-east-006.backblazeb2.com';
  const endpoint = rawEndpoint.startsWith('http')
    ? rawEndpoint.replace(/\/$/, '')
    : `https://${rawEndpoint.replace(/\/$/, '')}`;
  const region = cleanEnvValue(process.env.B2_REGION) || 'ca-east-006';
  const bucketName = cleanEnvValue(process.env.B2_BUCKET_NAME) || 'tkm-lelam';
  const keyId = cleanEnvValue(process.env.B2_KEY_ID);
  const applicationKey = cleanEnvValue(process.env.B2_APPLICATION_KEY);
  const publicBaseUrl = cleanEnvValue(process.env.B2_PUBLIC_BASE_URL)?.replace(/\/$/, '');

  return {
    configured: Boolean(keyId && applicationKey && bucketName && endpoint),
    endpoint,
    region,
    bucketName,
    keyId,
    applicationKey,
    publicBaseUrl,
  };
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
