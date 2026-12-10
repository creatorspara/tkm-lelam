import { describe, it, expect, vi, afterEach } from 'vitest';
import {
  generateOpaquePassToken,
  hashTeamPassToken,
  parseAndVerifyTeamPassCookie,
  signTeamPassCookie,
} from '@/lib/auth/team-pass';

describe('Passwordless Team Pass Security', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('signs and verifies HMAC-SHA256 team pass cookies cleanly', () => {
    vi.stubEnv('JOIN_CODE_PEPPER', 'test_pepper_for_team_pass');
    const passToken = generateOpaquePassToken();
    const cookieVal = signTeamPassCookie({
      teamId: '68cb8247-0f7b-4f48-b8b6-2dddbadfed29',
      tournamentId: '0b50bda7-f0f3-4179-b09e-1607a0b9731e',
      tournamentSlug: 'tkm-super-cup-2026',
      teamName: 'Real Madrid TKM',
      shortCode: 'RMD',
      managerName: 'Roshan',
      passToken,
    });

    const verified = parseAndVerifyTeamPassCookie(cookieVal);
    expect(verified).not.toBeNull();
    expect(verified?.teamName).toBe('Real Madrid TKM');
    expect(verified?.tournamentSlug).toBe('tkm-super-cup-2026');
    expect(hashTeamPassToken(passToken)).toHaveLength(64);
  });

  it('rejects tampered team pass cookies', () => {
    vi.stubEnv('JOIN_CODE_PEPPER', 'test_pepper_for_team_pass');
    const cookieVal = signTeamPassCookie({
      teamId: 'team-1',
      tournamentId: 'tour-1',
      tournamentSlug: 'cup-2026',
      teamName: 'Thunder FC',
      shortCode: 'THU',
      managerName: 'Captain',
      passToken: generateOpaquePassToken(),
    });

    const tampered = `${cookieVal.slice(0, -3)}xxx`;
    expect(parseAndVerifyTeamPassCookie(tampered)).toBeNull();
    expect(parseAndVerifyTeamPassCookie(undefined)).toBeNull();
  });
});
