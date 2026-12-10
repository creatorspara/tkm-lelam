import { describe, it, expect, vi, afterEach } from 'vitest';
import {
  isLikelyB2MasterKey,
  isValidB2ObjectKey,
  uploadHeavyObject,
} from '@/lib/services/object-storage';
import { getBackblazeB2Config } from '@/lib/env';

describe('Backblaze B2 Object Storage Security & Config', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });
  it('accepts valid scoped object keys under players/, cards/, and tournaments/', () => {
    expect(isValidB2ObjectKey('players/t-1/p-1/original-123.png')).toBe(true);
    expect(isValidB2ObjectKey('cards/t-1/p-1/classic_purple.png')).toBe(true);
    expect(isValidB2ObjectKey('tournaments/t-1/logo-123.webp')).toBe(true);
  });

  it('rejects path traversal and disallowed key prefixes', () => {
    expect(isValidB2ObjectKey('')).toBe(false);
    expect(isValidB2ObjectKey('/players/t-1/p-1.png')).toBe(false);
    expect(isValidB2ObjectKey('players/../secrets/key.txt')).toBe(false);
    expect(isValidB2ObjectKey('players\\t-1\\p-1.png')).toBe(false);
    expect(isValidB2ObjectKey('private/admin-dump.json')).toBe(false);
  });

  it('defaults Backblaze B2 endpoint, region, and bucket name cleanly', () => {
    const cfg = getBackblazeB2Config();
    expect(cfg.endpoint).toBe('https://s3.ca-east-006.backblazeb2.com');
    expect(cfg.region).toBe('ca-east-006');
    expect(cfg.bucketName).toBe('tkm-lelam');
  });

  it('requires Backblaze B2 credentials instead of falling back to Supabase Storage', async () => {
    await expect(
      uploadHeavyObject({
        key: 'players/t-1/p-1/test.png',
        buffer: Buffer.from('img'),
        contentType: 'image/png',
      })
    ).rejects.toThrow(/Backblaze B2 is not configured/i);
  });

  it('detects 12-char Backblaze Master Application Key IDs vs scoped S3 App Keys', () => {
    expect(isLikelyB2MasterKey('526401428c79')).toBe(true);
    expect(isLikelyB2MasterKey('005526401428c790000000001')).toBe(false);
  });

  it('uploads via Native B2 API cleanly when Master Application Key is configured', async () => {
    vi.stubEnv('B2_KEY_ID', ' 526401428c79 ');
    vi.stubEnv('B2_APPLICATION_KEY', ' K005secret_master_key_example ');
    vi.stubEnv('B2_BUCKET_NAME', 'tkm-lelam');

    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            accountId: 'acc123',
            apiUrl: 'https://api006.backblazeb2.com',
            authorizationToken: 'auth_tok',
            downloadUrl: 'https://f006.backblazeb2.com',
          }),
          { status: 200 }
        )
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            buckets: [{ bucketId: 'bkt123', bucketName: 'tkm-lelam' }],
          }),
          { status: 200 }
        )
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            uploadUrl: 'https://pod.backblazeb2.com/upload',
            authorizationToken: 'upl_tok',
          }),
          { status: 200 }
        )
      )
      .mockResolvedValueOnce(new Response(JSON.stringify({ fileId: 'f1' }), { status: 200 }));

    vi.stubGlobal('fetch', fetchMock);

    const res = await uploadHeavyObject({
      key: 'players/t-1/p-1/photo.webp',
      buffer: Buffer.from('webp-bytes'),
      contentType: 'image/webp',
    });

    expect(res.provider).toBe('backblaze_b2');
    expect(res.url).toBe('/api/storage/b2?key=players%2Ft-1%2Fp-1%2Fphoto.webp');
    expect(fetchMock).toHaveBeenCalledTimes(4);

    const uploadCallInit = fetchMock.mock.calls[3]?.[1] as RequestInit | undefined;
    const uploadHeaders = uploadCallInit?.headers as Record<string, string> | undefined;
    expect(uploadHeaders?.['X-Bz-Info-b2-cache-control']).toBe(
      'public%2C%20max-age%3D31536000%2C%20immutable'
    );
  });
});
