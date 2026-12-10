import 'server-only';
import {
  S3Client,
  PutObjectCommand,
  GetObjectCommand,
} from '@aws-sdk/client-s3';
import type { SupabaseClient } from '@supabase/supabase-js';
import { getBackblazeB2Config } from '@/lib/env';

const ALLOWED_KEY_PREFIXES = ['players/', 'cards/', 'tournaments/'] as const;

export function isValidB2ObjectKey(key: string): boolean {
  if (!key || key.includes('..') || key.startsWith('/') || key.includes('\\')) {
    return false;
  }
  return ALLOWED_KEY_PREFIXES.some((prefix) => key.startsWith(prefix));
}

function createB2S3Client(): S3Client | null {
  const cfg = getBackblazeB2Config();
  if (!cfg.configured || !cfg.keyId || !cfg.applicationKey) return null;

  return new S3Client({
    endpoint: cfg.endpoint,
    region: cfg.region,
    forcePathStyle: true,
    credentials: {
      accessKeyId: cfg.keyId,
      secretAccessKey: cfg.applicationKey,
    },
  });
}

export interface UploadHeavyObjectResult {
  provider: 'backblaze_b2' | 'supabase_storage';
  key: string;
  url: string;
}

export async function uploadHeavyObject(params: {
  key: string;
  buffer: Buffer;
  contentType: string;
  supabaseClient?: SupabaseClient | null;
  supabaseBucket?: 'player-photos' | 'player-cards' | 'tournament-assets';
}): Promise<UploadHeavyObjectResult> {
  if (!isValidB2ObjectKey(params.key)) {
    throw new Error('Invalid object storage key path.');
  }

  const b2Config = getBackblazeB2Config();
  const s3 = createB2S3Client();

  if (s3 && b2Config.configured) {
    await s3.send(
      new PutObjectCommand({
        Bucket: b2Config.bucketName,
        Key: params.key,
        Body: params.buffer,
        ContentType: params.contentType,
        CacheControl: 'public, max-age=31536000, immutable',
      })
    );

    const url = b2Config.publicBaseUrl
      ? `${b2Config.publicBaseUrl}/${params.key}`
      : `/api/storage/b2?key=${encodeURIComponent(params.key)}`;

    return {
      provider: 'backblaze_b2',
      key: params.key,
      url,
    };
  }

  if (!params.supabaseClient || !params.supabaseBucket) {
    throw new Error(
      'Neither Backblaze B2 credentials nor Supabase Storage fallback are available.'
    );
  }

  const { error } = await params.supabaseClient.storage
    .from(params.supabaseBucket)
    .upload(params.key, params.buffer, {
      contentType: params.contentType,
      upsert: true,
    });

  if (error) {
    throw new Error(`Supabase Storage upload failed: ${error.message}`);
  }

  const { data } = params.supabaseClient.storage
    .from(params.supabaseBucket)
    .getPublicUrl(params.key);

  return {
    provider: 'supabase_storage',
    key: params.key,
    url: data.publicUrl,
  };
}

export async function fetchB2ObjectBytes(key: string): Promise<{
  buffer: Buffer;
  contentType: string;
} | null> {
  if (!isValidB2ObjectKey(key)) return null;

  const b2Config = getBackblazeB2Config();
  const s3 = createB2S3Client();
  if (!s3 || !b2Config.configured) return null;

  const res = await s3.send(
    new GetObjectCommand({
      Bucket: b2Config.bucketName,
      Key: key,
    })
  );

  if (!res.Body) return null;
  const bytes = await res.Body.transformToByteArray();
  return {
    buffer: Buffer.from(bytes),
    contentType: res.ContentType || 'application/octet-stream',
  };
}

/**
 * Resolves stored `/api/storage/b2?key=...` private B2 proxy URLs into inline data URIs
 * for server-side PNG card rendering (`next/og` ImageResponse).
 */
export async function resolveImageUrlForCardRenderer(
  url: string | null | undefined
): Promise<string | null> {
  if (!url) return null;
  if (url.startsWith('/api/storage/b2?')) {
    const parsed = new URL(url, 'http://localhost');
    const key = parsed.searchParams.get('key');
    if (!key) return null;
    const obj = await fetchB2ObjectBytes(key).catch(() => null);
    if (!obj) return null;
    return `data:${obj.contentType};base64,${obj.buffer.toString('base64')}`;
  }
  return url;
}
