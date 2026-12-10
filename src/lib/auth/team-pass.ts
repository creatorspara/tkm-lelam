import 'server-only';
import crypto from 'node:crypto';
import { cookies } from 'next/headers';

export const TEAM_PASS_COOKIE_NAME = 'tkm_team_pass';
const TEAM_PASS_TTL_MS = 7 * 24 * 60 * 60 * 1000;

export interface TeamPassCookiePayload {
  teamId: string;
  tournamentId: string;
  tournamentSlug: string;
  teamName: string;
  shortCode: string;
  managerName: string;
  passToken: string;
  exp: number;
}

function getSigningSecret(): string {
  return (
    process.env.JOIN_CODE_PEPPER?.trim() ||
    process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() ||
    'tkm-lelam-team-pass-dev-secret'
  );
}

export function hashTeamPassToken(passToken: string): string {
  const secret = getSigningSecret();
  return crypto
    .createHash('sha256')
    .update(`${secret}:team-pass:${passToken}`)
    .digest('hex');
}

export function generateOpaquePassToken(): string {
  return crypto.randomBytes(32).toString('hex');
}

export function signTeamPassCookie(
  payload: Omit<TeamPassCookiePayload, 'exp'>
): string {
  const full: TeamPassCookiePayload = {
    ...payload,
    exp: Date.now() + TEAM_PASS_TTL_MS,
  };
  const encoded = Buffer.from(JSON.stringify(full), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', getSigningSecret())
    .update(encoded)
    .digest('base64url');
  return `${encoded}.${sig}`;
}

export function parseAndVerifyTeamPassCookie(
  rawCookie: string | undefined
): TeamPassCookiePayload | null {
  if (!rawCookie) return null;
  const parts = rawCookie.split('.');
  if (parts.length !== 2) return null;

  const [encoded, sig] = parts;
  if (!encoded || !sig) return null;

  const expectedSig = crypto
    .createHmac('sha256', getSigningSecret())
    .update(encoded)
    .digest('base64url');

  const sigBuf = Buffer.from(sig, 'utf8');
  const expBuf = Buffer.from(expectedSig, 'utf8');
  if (sigBuf.length !== expBuf.length) return null;
  if (!crypto.timingSafeEqual(sigBuf, expBuf)) return null;

  try {
    const parsed = JSON.parse(
      Buffer.from(encoded, 'base64url').toString('utf8')
    ) as TeamPassCookiePayload;
    if (
      !parsed.teamId ||
      !parsed.tournamentSlug ||
      !parsed.passToken ||
      typeof parsed.exp !== 'number' ||
      parsed.exp < Date.now()
    ) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export async function getVerifiedTeamPassFromCookies(): Promise<TeamPassCookiePayload | null> {
  try {
    const store = await cookies();
    const raw = store.get(TEAM_PASS_COOKIE_NAME)?.value;
    return parseAndVerifyTeamPassCookie(raw);
  } catch {
    return null;
  }
}
