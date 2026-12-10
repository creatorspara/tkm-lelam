import 'server-only';
import crypto from 'node:crypto';
import {
  S3Client,
  PutObjectCommand,
  GetObjectCommand,
} from '@aws-sdk/client-s3';
import { getBackblazeB2Config } from '@/lib/env';

const ALLOWED_KEY_PREFIXES = ['players/', 'cards/', 'tournaments/'] as const;

export function isValidB2ObjectKey(key: string): boolean {
  if (!key || key.includes('..') || key.startsWith('/') || key.includes('\\')) {
    return false;
  }
  return ALLOWED_KEY_PREFIXES.some((prefix) => key.startsWith(prefix));
}

/**
 * Backblaze S3-compatible API rejects Master Application Keys (short ~12-char hex IDs)
 * with `Malformed Access Key Id`, whereas Backblaze's Native B2 API accepts BOTH
 * Master Application Keys and standard scoped Application Keys (`005...`).
 */
export function isLikelyB2MasterKey(keyId: string): boolean {
  const trimmed = keyId.trim();
  return /^[0-9a-f]{10,16}$/i.test(trimmed);
}

function isMalformedKeyError(error: unknown): boolean {
  const message =
    error instanceof Error ? error.message : typeof error === 'string' ? error : '';
  return /malformed access key|invalidaccesskeyid/i.test(message);
}

function encodeB2FileName(key: string): string {
  return key
    .split('/')
    .map((segment) => encodeURIComponent(segment))
    .join('/');
}

interface B2AuthorizeResponse {
  accountId: string;
  apiUrl: string;
  authorizationToken: string;
  downloadUrl: string;
  allowed?: {
    bucketId?: string | null;
    bucketName?: string | null;
  };
}

let cachedB2Auth: {
  cacheKey: string;
  auth: B2AuthorizeResponse;
  bucketId?: string;
  expiresAt: number;
} | null = null;

async function authorizeB2Native(
  keyId: string,
  applicationKey: string,
  forceRefresh = false
): Promise<B2AuthorizeResponse> {
  const cacheKey = `${keyId}:${applicationKey.slice(0, 6)}`;
  if (!forceRefresh && cachedB2Auth && cachedB2Auth.cacheKey === cacheKey && Date.now() < cachedB2Auth.expiresAt) {
    return cachedB2Auth.auth;
  }

  const credentials = Buffer.from(`${keyId}:${applicationKey}`, 'utf8').toString('base64');
  const res = await fetch('https://api.backblazeb2.com/b2api/v2/b2_authorize_account', {
    method: 'GET',
    headers: {
      Authorization: `Basic ${credentials}`,
    },
    cache: 'no-store',
  });

  if (!res.ok) {
    const body = await res.text().catch(() => '');
    throw new Error(`Backblaze B2 authorization failed (${res.status}): ${body || res.statusText}`);
  }

  const auth = (await res.json()) as B2AuthorizeResponse;
  cachedB2Auth = {
    cacheKey,
    auth,
    bucketId: auth.allowed?.bucketId ?? undefined,
    expiresAt: Date.now() + 25 * 60 * 1000,
  };
  return auth;
}

async function resolveNativeBucketId(
  auth: B2AuthorizeResponse,
  bucketName: string
): Promise<string> {
  if (auth.allowed?.bucketId) return auth.allowed.bucketId;
  if (cachedB2Auth?.bucketId && cachedB2Auth.auth.accountId === auth.accountId) {
    return cachedB2Auth.bucketId;
  }

  const res = await fetch(`${auth.apiUrl}/b2api/v2/b2_list_buckets`, {
    method: 'POST',
    headers: {
      Authorization: auth.authorizationToken,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      accountId: auth.accountId,
      bucketName,
    }),
    cache: 'no-store',
  });

  if (!res.ok) {
    const body = await res.text().catch(() => '');
    throw new Error(`Backblaze B2 bucket lookup failed (${res.status}): ${body || res.statusText}`);
  }

  const data = (await res.json()) as {
    buckets?: Array<{ bucketId: string; bucketName: string }>;
  };
  const match = data.buckets?.find((b) => b.bucketName === bucketName) ?? data.buckets?.[0];
  if (!match?.bucketId) {
    throw new Error(`Backblaze B2 bucket "${bucketName}" was not found.`);
  }

  if (cachedB2Auth) {
    cachedB2Auth.bucketId = match.bucketId;
  }
  return match.bucketId;
}

async function uploadHeavyObjectNative(params: {
  key: string;
  buffer: Buffer;
  contentType: string;
  keyId: string;
  applicationKey: string;
  bucketName: string;
}): Promise<void> {
  const attempt = async (forceRefresh: boolean) => {
    const auth = await authorizeB2Native(params.keyId, params.applicationKey, forceRefresh);
    const bucketId = await resolveNativeBucketId(auth, params.bucketName);

    const urlRes = await fetch(`${auth.apiUrl}/b2api/v2/b2_get_upload_url`, {
      method: 'POST',
      headers: {
        Authorization: auth.authorizationToken,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ bucketId }),
      cache: 'no-store',
    });

    if (urlRes.status === 401 && !forceRefresh) {
      return attempt(true);
    }
    if (!urlRes.ok) {
      const body = await urlRes.text().catch(() => '');
      throw new Error(`Backblaze B2 get_upload_url failed (${urlRes.status}): ${body || urlRes.statusText}`);
    }

    const uploadSpec = (await urlRes.json()) as {
      uploadUrl: string;
      authorizationToken: string;
    };

    const sha1Hex = crypto.createHash('sha1').update(params.buffer).digest('hex');

    const uploadRes = await fetch(uploadSpec.uploadUrl, {
      method: 'POST',
      headers: {
        Authorization: uploadSpec.authorizationToken,
        'X-Bz-File-Name': encodeB2FileName(params.key),
        'Content-Type': params.contentType,
        'X-Bz-Content-Sha1': sha1Hex,
        'X-Bz-Info-b2-cache-control': encodeURIComponent('public, max-age=31536000, immutable'),
      },
      body: new Uint8Array(params.buffer),
      cache: 'no-store',
    });

    if (!uploadRes.ok) {
      const body = await uploadRes.text().catch(() => '');
      throw new Error(`Backblaze B2 upload failed (${uploadRes.status}): ${body || uploadRes.statusText}`);
    }
  };

  await attempt(false);
}

async function fetchB2ObjectNative(params: {
  key: string;
  keyId: string;
  applicationKey: string;
  bucketName: string;
}): Promise<{ buffer: Buffer; contentType: string } | null> {
  const attempt = async (forceRefresh: boolean): Promise<{ buffer: Buffer; contentType: string } | null> => {
    const auth = await authorizeB2Native(params.keyId, params.applicationKey, forceRefresh);
    const targetUrl = `${auth.downloadUrl}/file/${encodeURIComponent(params.bucketName)}/${encodeB2FileName(params.key)}`;

    const res = await fetch(targetUrl, {
      method: 'GET',
      headers: {
        Authorization: auth.authorizationToken,
      },
      cache: 'no-store',
    });

    if (res.status === 401 && !forceRefresh) {
      return attempt(true);
    }
    if (res.status === 404) {
      return null;
    }
    if (!res.ok) {
      const body = await res.text().catch(() => '');
      throw new Error(`Backblaze B2 download failed (${res.status}): ${body || res.statusText}`);
    }

    const bytes = Buffer.from(await res.arrayBuffer());
    return {
      buffer: bytes,
      contentType: res.headers.get('content-type') || 'application/octet-stream',
    };
  };

  return attempt(false);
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
  provider: 'backblaze_b2';
  key: string;
  url: string;
}

/**
 * Uploads heavy media objects (player portraits, cutouts, logos, cards) exclusively to Backblaze B2.
 * Supports both S3-compatible scoped App Keys and Backblaze Master Application Keys via Native B2 API.
 */
export async function uploadHeavyObject(params: {
  key: string;
  buffer: Buffer;
  contentType: string;
}): Promise<UploadHeavyObjectResult> {
  if (!isValidB2ObjectKey(params.key)) {
    throw new Error('Invalid object storage key path.');
  }

  const b2Config = getBackblazeB2Config();
  const s3 = createB2S3Client();

  if (!s3 || !b2Config.configured || !b2Config.keyId || !b2Config.applicationKey) {
    throw new Error(
      'Backblaze B2 is not configured. Set B2_KEY_ID and B2_APPLICATION_KEY in environment variables.'
    );
  }

  if (isLikelyB2MasterKey(b2Config.keyId)) {
    await uploadHeavyObjectNative({
      key: params.key,
      buffer: params.buffer,
      contentType: params.contentType,
      keyId: b2Config.keyId,
      applicationKey: b2Config.applicationKey,
      bucketName: b2Config.bucketName,
    });
  } else {
    try {
      await s3.send(
        new PutObjectCommand({
          Bucket: b2Config.bucketName,
          Key: params.key,
          Body: params.buffer,
          ContentType: params.contentType,
          CacheControl: 'public, max-age=31536000, immutable',
        })
      );
    } catch (error) {
      if (isMalformedKeyError(error)) {
        await uploadHeavyObjectNative({
          key: params.key,
          buffer: params.buffer,
          contentType: params.contentType,
          keyId: b2Config.keyId,
          applicationKey: b2Config.applicationKey,
          bucketName: b2Config.bucketName,
        });
      } else {
        throw error;
      }
    }
  }

  const url = b2Config.publicBaseUrl
    ? `${b2Config.publicBaseUrl}/${params.key}`
    : `/api/storage/b2?key=${encodeURIComponent(params.key)}`;

  return {
    provider: 'backblaze_b2',
    key: params.key,
    url,
  };
}

export async function fetchB2ObjectBytes(key: string): Promise<{
  buffer: Buffer;
  contentType: string;
} | null> {
  if (!isValidB2ObjectKey(key)) return null;

  const b2Config = getBackblazeB2Config();
  const s3 = createB2S3Client();
  if (!s3 || !b2Config.configured || !b2Config.keyId || !b2Config.applicationKey) return null;

  if (isLikelyB2MasterKey(b2Config.keyId)) {
    return fetchB2ObjectNative({
      key,
      keyId: b2Config.keyId,
      applicationKey: b2Config.applicationKey,
      bucketName: b2Config.bucketName,
    });
  }

  try {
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
  } catch (error) {
    if (isMalformedKeyError(error)) {
      return fetchB2ObjectNative({
        key,
        keyId: b2Config.keyId,
        applicationKey: b2Config.applicationKey,
        bucketName: b2Config.bucketName,
      });
    }
    throw error;
  }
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
