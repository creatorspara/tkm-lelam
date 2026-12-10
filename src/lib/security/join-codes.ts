import crypto from 'node:crypto';

const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

/**
 * Generates a cryptographically secure, human-readable one-time join code:
 * e.g. TKM-7F4K-9M2P
 */
export function generateSecureJoinCode(): {
  plainCode: string;
  prefix: string;
  codeHash: string;
} {
  const bytes = crypto.randomBytes(8);
  let chars = '';
  for (let i = 0; i < 8; i++) {
    chars += ALPHABET[bytes[i] % ALPHABET.length];
  }
  const plainCode = `TKM-${chars.slice(0, 4)}-${chars.slice(4, 8)}`;
  const prefix = plainCode.slice(0, 8);
  const codeHash = hashJoinCode(plainCode);
  return { plainCode, prefix, codeHash };
}

/**
 * Normalizes user-entered codes (case-insensitive, trims spaces).
 */
export function normalizeJoinCode(raw: string): string {
  const clean = raw.toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (clean.startsWith('TKM') && clean.length === 11) {
    return `TKM-${clean.slice(3, 7)}-${clean.slice(7, 11)}`;
  }
  return raw.trim().toUpperCase();
}

/**
 * Hashes join codes with SHA-256 + optional server pepper so raw codes are never stored.
 */
export function hashJoinCode(plainCode: string): string {
  const normalized = normalizeJoinCode(plainCode);
  const pepper = process.env.JOIN_CODE_PEPPER ?? '';
  return crypto
    .createHash('sha256')
    .update(`${pepper}:${normalized}`)
    .digest('hex');
}
