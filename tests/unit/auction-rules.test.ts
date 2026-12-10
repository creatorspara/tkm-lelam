import { describe, it, expect } from 'vitest';
import {
  computeNextMinimumBid,
  validateBidAttempt,
  parseBulkPlayersCsv,
  SAMPLE_PLAYERS_CSV,
} from '@/lib/domain/auction-rules';

describe('Auction Domain Rules & CSV Import', () => {
  const rules = [
    { upTo: 20000, increment: 1000 },
    { upTo: 50000, increment: 2500 },
    { upTo: null, increment: 5000 },
  ];

  it('computes starting price when no highest bidder exists', () => {
    expect(
      computeNextMinimumBid({
        startingPrice: 10000,
        currentHighestBid: 0,
        currentHighestTeamId: null,
        incrementRules: rules,
        defaultIncrement: 1000,
      })
    ).toBe(10000);
  });

  it('applies tiered bid increments based on current highest bid', () => {
    expect(
      computeNextMinimumBid({
        startingPrice: 10000,
        currentHighestBid: 15000,
        currentHighestTeamId: 'team-1',
        incrementRules: rules,
        defaultIncrement: 1000,
      })
    ).toBe(16000);

    expect(
      computeNextMinimumBid({
        startingPrice: 10000,
        currentHighestBid: 25000,
        currentHighestTeamId: 'team-1',
        incrementRules: rules,
        defaultIncrement: 1000,
      })
    ).toBe(27500);
  });

  it('rejects bids that exceed team purse, squad cap, or duplicate highest bidder', () => {
    const selfOutbid = validateBidAttempt({
      auctionStatus: 'live',
      lotStatus: 'live',
      startingPrice: 10000,
      currentHighestBid: 15000,
      currentHighestTeamId: 'team-a',
      bidAmount: 16000,
      biddingTeamId: 'team-a',
      biddingTeamRemainingPurse: 80000,
      biddingTeamCurrentSquadCount: 3,
      biddingTeamMaxSquadSize: 15,
      incrementRules: rules,
      defaultIncrement: 1000,
    });
    expect(selfOutbid.valid).toBe(false);

    const lowPurse = validateBidAttempt({
      auctionStatus: 'live',
      lotStatus: 'live',
      startingPrice: 10000,
      currentHighestBid: 15000,
      currentHighestTeamId: 'team-a',
      bidAmount: 16000,
      biddingTeamId: 'team-b',
      biddingTeamRemainingPurse: 12000,
      biddingTeamCurrentSquadCount: 3,
      biddingTeamMaxSquadSize: 15,
      incrementRules: rules,
      defaultIncrement: 1000,
    });
    expect(lowPurse.valid).toBe(false);

    const fullSquad = validateBidAttempt({
      auctionStatus: 'live',
      lotStatus: 'live',
      startingPrice: 10000,
      currentHighestBid: 15000,
      currentHighestTeamId: 'team-a',
      bidAmount: 16000,
      biddingTeamId: 'team-b',
      biddingTeamRemainingPurse: 80000,
      biddingTeamCurrentSquadCount: 15,
      biddingTeamMaxSquadSize: 15,
      incrementRules: rules,
      defaultIncrement: 1000,
    });
    expect(fullSquad.valid).toBe(false);
  });

  it('parses valid bulk CSV player rows and flags invalid positions', () => {
    const csv = [
      'full_name,department,academic_year,jersey_number,position,base_price',
      'S. Rahul,CSE,S7,10,MID,10000',
      'N. Abhilash,MECH,S5,11,FWD,12000',
    ].join('\n');

    const ok = parseBulkPlayersCsv(csv);
    expect(ok.errors).toHaveLength(0);
    expect(ok.players).toHaveLength(2);
    expect(ok.players[0].position).toBe('MID');

    const bad = parseBulkPlayersCsv('A. Test,ECE,S3,99,STRIKER,5000');
    expect(bad.errors).toHaveLength(1);
    expect(bad.players).toHaveLength(0);

    // UTF-8 BOM + quoted name + sample CSV validation
    const bomQuoted = '\uFEFF"Abhilash, N.",MECH,S7,11,FWD,12000';
    const parsedBom = parseBulkPlayersCsv(bomQuoted);
    expect(parsedBom.errors).toHaveLength(0);
    expect(parsedBom.players[0].fullName).toBe('Abhilash, N.');

    const sampleParsed = parseBulkPlayersCsv(SAMPLE_PLAYERS_CSV);
    expect(sampleParsed.errors).toHaveLength(0);
    expect(sampleParsed.players.length).toBeGreaterThanOrEqual(3);
  });
});
