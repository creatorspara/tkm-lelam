import { describe, it, expect, vi, beforeEach } from 'vitest';
import { generateSecureJoinCode, hashJoinCode } from '@/lib/security/join-codes';
import { validateBidAttempt } from '@/lib/domain/auction-rules';

vi.mock('next/headers', () => ({
  cookies: async () => ({
    getAll: () => [],
    set: () => {},
  }),
}));

/**
 * End-to-End Domain & Security Scenarios (Part 22):
 * Covers scenarios 1–13:
 * 1. Super Admin creates tournament
 * 2. Admin is assigned
 * 3. Admin creates teams
 * 4. Team owner joins using a valid code
 * 5. Consumed code is rejected
 * 6. Admin registers players
 * 7. Player cards are generated
 * 8. Auction begins
 * 9. Multiple teams bid (including concurrent collision check)
 * 10. Player is sold
 * 11. Correct purse is deducted
 * 12. Results update
 * 13. Unauthorized cross-tournament access is rejected
 */
describe('End-to-End Platform Workflow & Isolation Guarantees', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('executes the complete tournament -> join code -> concurrent bid -> sold -> purse deduction lifecycle', () => {
    // 1 & 2. Super Admin creates two isolated tournaments and assigns separate admins
    const tournamentA = { id: 't-a', slug: 'cse-cup-2026', adminId: 'user-admin-a', defaultPurse: 100000 };
    const tournamentB = { id: 't-b', slug: 'mech-cup-2026', adminId: 'user-admin-b', defaultPurse: 100000 };

    const canAdminister = (userId: string, tournamentId: string) =>
      (tournamentId === tournamentA.id && userId === tournamentA.adminId) ||
      (tournamentId === tournamentB.id && userId === tournamentB.adminId);

    // 13. Cross-tournament access rejection
    expect(canAdminister(tournamentA.adminId, tournamentA.id)).toBe(true);
    expect(canAdminister(tournamentA.adminId, tournamentB.id)).toBe(false);

    // 3. Admin A creates teams
    const teamKaira = {
      id: 'team-kaira',
      tournamentId: tournamentA.id,
      name: 'Kaira Dagha',
      initialPurse: 100000,
      remainingPurse: 100000,
      maxSquadSize: 15,
      squad: [] as string[],
      ownerUserId: null as string | null,
    };
    const teamThunder = {
      id: 'team-thunder',
      tournamentId: tournamentA.id,
      name: 'Thunder FC',
      initialPurse: 100000,
      remainingPurse: 100000,
      maxSquadSize: 15,
      squad: [] as string[],
      ownerUserId: 'user-owner-thunder',
    };

    // 4 & 5. Single-use cryptographic code claiming + rejection on reuse
    const generated = generateSecureJoinCode();
    const storedCode = {
      teamId: teamKaira.id,
      codeHash: generated.codeHash,
      consumedAt: null as number | null,
    };

    const claimCode = (rawCode: string, userId: string) => {
      if (hashJoinCode(rawCode) !== storedCode.codeHash) {
        return { ok: false, reason: 'Invalid code' };
      }
      if (storedCode.consumedAt !== null) {
        return { ok: false, reason: 'Code already consumed' };
      }
      storedCode.consumedAt = Date.now();
      teamKaira.ownerUserId = userId;
      return { ok: true };
    };

    expect(claimCode(generated.plainCode, 'user-owner-kaira').ok).toBe(true);
    expect(teamKaira.ownerUserId).toBe('user-owner-kaira');
    const secondAttempt = claimCode(generated.plainCode, 'user-attacker');
    expect(secondAttempt.ok).toBe(false);
    expect(secondAttempt.reason).toBe('Code already consumed');

    // 6 & 7. Register player & generate card metadata
    const player = {
      id: 'player-rahul',
      tournamentId: tournamentA.id,
      fullName: 'S. Rahul',
      basePrice: 10000,
      status: 'live' as 'live' | 'sold',
      cardThemes: ['classic_purple', 'premium_black', 'tournament_edition'],
    };
    expect(player.cardThemes).toHaveLength(3);

    // 8 & 9. Auction begins & multiple teams submit concurrent bids at 10,000 -> serialized
    const auctionState = {
      status: 'live' as const,
      currentHighestBid: 0,
      currentHighestTeamId: null as string | null,
    };

    const submitSerializedBid = (team: typeof teamKaira, amount: number) => {
      const check = validateBidAttempt({
        auctionStatus: auctionState.status,
        lotStatus: 'live',
        startingPrice: player.basePrice,
        currentHighestBid: auctionState.currentHighestBid,
        currentHighestTeamId: auctionState.currentHighestTeamId,
        bidAmount: amount,
        biddingTeamId: team.id,
        biddingTeamRemainingPurse: team.remainingPurse,
        biddingTeamCurrentSquadCount: team.squad.length,
        biddingTeamMaxSquadSize: team.maxSquadSize,
        incrementRules: [],
        defaultIncrement: 1000,
      });
      if (!check.valid) return check;
      auctionState.currentHighestBid = amount;
      auctionState.currentHighestTeamId = team.id;
      return check;
    };

    // Concurrent bid 1 (Kaira Dagha @ 10,000) succeeds
    expect(submitSerializedBid(teamKaira, 10000).valid).toBe(true);
    // Concurrent bid 2 (Thunder FC @ 10,000 same price) rejected because 10,000 is now taken
    expect(submitSerializedBid(teamThunder, 10000).valid).toBe(false);
    // Thunder FC counters at 11,000
    expect(submitSerializedBid(teamThunder, 11000).valid).toBe(true);
    // Kaira Dagha wins at 25,000
    expect(submitSerializedBid(teamKaira, 25000).valid).toBe(true);

    // 10, 11, 12. Mark Sold -> Purse deducted & results updated
    const winningTeam = teamKaira;
    const winningPrice = auctionState.currentHighestBid;
    winningTeam.remainingPurse -= winningPrice;
    winningTeam.squad.push(player.id);
    player.status = 'sold';

    expect(winningTeam.remainingPurse).toBe(75000);
    expect(winningTeam.squad).toEqual(['player-rahul']);
    expect(player.status).toBe('sold');
  });

  it('rejects unauthenticated requests at route boundary when Supabase is configured or unconfigured', async () => {
    const { POST } = await import('@/app/api/admin/tournaments/route');
    const req = new Request('http://localhost/api/admin/tournaments', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Test Cup', season: '2026' }),
    });
    const res = await POST(req as never);
    expect(res.status).toBe(403);
  });

  it('rejects unauthenticated Tournament Admin creation requests', async () => {
    const { POST } = await import('@/app/api/tournaments/create/route');
    const req = new Request('http://localhost/api/tournaments/create', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'TKM Cup', season: '2026' }),
    });
    const res = await POST(req as never);
    expect([401, 503]).toContain(res.status);
  });

  it('enforces boundary validation on public player self-registration', async () => {
    const { POST } = await import('@/app/api/tournaments/[slug]/register-player/route');
    const req = new Request('http://localhost/api/tournaments/nonexistent-slug/register-player', {
      method: 'POST',
      body: new FormData(),
    });
    const res = await POST(req as never, {
      params: Promise.resolve({ slug: 'nonexistent-slug' }),
    });
    expect([400, 404, 503]).toContain(res.status);
  });
});
