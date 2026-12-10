import { describe, it, expect } from 'vitest';
import { isValidB2ObjectKey, uploadHeavyObject } from '@/lib/services/object-storage';
import { getBackblazeB2Config } from '@/lib/env';

describe('Backblaze B2 Object Storage Security & Config', () => {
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
});
