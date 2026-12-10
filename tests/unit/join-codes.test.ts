import { describe, it, expect, beforeEach } from 'vitest';
import {
  generateSecureJoinCode,
  normalizeJoinCode,
  hashJoinCode,
} from '@/lib/security/join-codes';
import { checkRateLimit, resetRateLimitStore } from '@/lib/security/rate-limit';

describe('Join Code Cryptography & Rate Limiting', () => {
  beforeEach(() => {
    resetRateLimitStore();
  });

  it('generates formatted cryptographic join codes and matching hashes', () => {
    const first = generateSecureJoinCode();
    const second = generateSecureJoinCode();

    expect(first.plainCode).toMatch(/^TKM-[A-Z0-9]{4}-[A-Z0-9]{4}$/);
    expect(second.plainCode).toMatch(/^TKM-[A-Z0-9]{4}-[A-Z0-9]{4}$/);
    expect(first.plainCode).not.toBe(second.plainCode);
    expect(first.codeHash).toHaveLength(64);
    expect(first.codeHash).toBe(hashJoinCode(first.plainCode));
  });

  it('normalizes lowercase and punctuation-stripped codes consistently', () => {
    const generated = generateSecureJoinCode();
    const compact = generated.plainCode.replace(/-/g, '').toLowerCase();
    expect(normalizeJoinCode(compact)).toBe(generated.plainCode);
    expect(hashJoinCode(compact)).toBe(generated.codeHash);
  });

  it('enforces sliding-window rate limits per key', () => {
    expect(checkRateLimit('test:1', 2, 10_000).allowed).toBe(true);
    expect(checkRateLimit('test:1', 2, 10_000).allowed).toBe(true);
    const blocked = checkRateLimit('test:1', 2, 10_000);
    expect(blocked.allowed).toBe(false);
    expect(blocked.remaining).toBe(0);
    expect(checkRateLimit('test:2', 2, 10_000).allowed).toBe(true);
  });
});
