import type { BidIncrementRule, PlayerPosition } from '@/types/database';

export interface BidValidationInput {
  auctionStatus: 'not_started' | 'live' | 'paused' | 'completed';
  lotStatus: 'queued' | 'live' | 'sold' | 'unsold' | 'skipped' | null;
  startingPrice: number;
  currentHighestBid: number;
  currentHighestTeamId: string | null;
  bidAmount: number;
  biddingTeamId: string;
  biddingTeamRemainingPurse: number;
  biddingTeamCurrentSquadCount: number;
  biddingTeamMaxSquadSize: number;
  incrementRules: BidIncrementRule[];
  defaultIncrement: number;
  countdownEndsAtMs?: number | null;
  nowMs?: number;
}

export interface BidValidationResult {
  valid: boolean;
  reason?: string;
  minimumRequiredBid: number;
}

export function resolveBidIncrement(
  currentAmount: number,
  rules: BidIncrementRule[] | null | undefined,
  fallbackIncrement: number
): number {
  if (!rules || rules.length === 0) return Math.max(1, fallbackIncrement);
  for (const rule of rules) {
    if (rule.upTo === null || currentAmount < rule.upTo) {
      return Math.max(1, rule.increment);
    }
  }
  return Math.max(1, fallbackIncrement);
}

export function computeNextMinimumBid(input: {
  startingPrice: number;
  currentHighestBid: number;
  currentHighestTeamId: string | null;
  incrementRules?: BidIncrementRule[];
  defaultIncrement: number;
}): number {
  if (!input.currentHighestTeamId) {
    return Math.max(0, input.startingPrice);
  }
  const inc = resolveBidIncrement(
    input.currentHighestBid,
    input.incrementRules,
    input.defaultIncrement
  );
  return input.currentHighestBid + inc;
}

export function validateBidAttempt(input: BidValidationInput): BidValidationResult {
  const minRequired = computeNextMinimumBid({
    startingPrice: input.startingPrice,
    currentHighestBid: input.currentHighestBid,
    currentHighestTeamId: input.currentHighestTeamId,
    incrementRules: input.incrementRules,
    defaultIncrement: input.defaultIncrement,
  });

  if (input.auctionStatus !== 'live') {
    return {
      valid: false,
      reason: 'Auction is not currently live.',
      minimumRequiredBid: minRequired,
    };
  }

  if (input.lotStatus !== 'live') {
    return {
      valid: false,
      reason: 'No active player lot is open for bidding.',
      minimumRequiredBid: minRequired,
    };
  }

  if (
    typeof input.countdownEndsAtMs === 'number' &&
    typeof input.nowMs === 'number' &&
    input.countdownEndsAtMs < input.nowMs
  ) {
    return {
      valid: false,
      reason: 'Bidding countdown has elapsed.',
      minimumRequiredBid: minRequired,
    };
  }

  if (input.currentHighestTeamId === input.biddingTeamId) {
    return {
      valid: false,
      reason: 'Your team already holds the highest bid.',
      minimumRequiredBid: minRequired,
    };
  }

  if (!Number.isFinite(input.bidAmount) || input.bidAmount < minRequired) {
    return {
      valid: false,
      reason: `Bid must be at least ₹${minRequired.toLocaleString('en-IN')}.`,
      minimumRequiredBid: minRequired,
    };
  }

  if (input.biddingTeamRemainingPurse < input.bidAmount) {
    return {
      valid: false,
      reason: 'Insufficient remaining purse for this bid.',
      minimumRequiredBid: minRequired,
    };
  }

  if (input.biddingTeamCurrentSquadCount >= input.biddingTeamMaxSquadSize) {
    return {
      valid: false,
      reason: `Squad limit (${input.biddingTeamMaxSquadSize}) already reached.`,
      minimumRequiredBid: minRequired,
    };
  }

  return {
    valid: true,
    minimumRequiredBid: minRequired,
  };
}

export interface ParsedBulkPlayer {
  fullName: string;
  department: string;
  academicYear: string;
  jerseyNumber: number;
  position: PlayerPosition;
  basePrice: number;
}

const VALID_POSITIONS = new Set<PlayerPosition>(['GK', 'DEF', 'MID', 'FWD']);

export const SAMPLE_PLAYERS_CSV = [
  'full_name,department,academic_year,jersey_number,position,base_price',
  'S. Rahul,CSE,S7 B.Tech,10,MID,10000',
  'N. Abhilash,MECH,S5 B.Tech,11,FWD,12000',
  'A. Farhan,ECE,S7 B.Tech,1,GK,8000',
  'K. Vishnu,CIVIL,S3 B.Tech,4,DEF,7500',
].join('\n');

function splitCsvRow(line: string): string[] {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      result.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

/**
 * Parses CSV lines: full_name,department,academic_year,jersey_number,position,base_price
 */
export function parseBulkPlayersCsv(csvText: string): {
  players: ParsedBulkPlayer[];
  errors: Array<{ line: number; message: string }>;
} {
  const sanitized = csvText.replace(/^\uFEFF/, '');
  const lines = sanitized
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0);

  const players: ParsedBulkPlayer[] = [];
  const errors: Array<{ line: number; message: string }> = [];

  lines.forEach((line, index) => {
    const lineNum = index + 1;
    // Skip header row
    if (
      index === 0 &&
      line.toLowerCase().includes('full_name') &&
      line.toLowerCase().includes('position')
    ) {
      return;
    }

    const parts = splitCsvRow(line);
    if (parts.length < 5) {
      errors.push({
        line: lineNum,
        message: 'Expected at least 5 comma-separated columns: full_name,department,academic_year,jersey_number,position[,base_price]',
      });
      return;
    }

    const [fullName, department, academicYear, jerseyRaw, positionRaw, basePriceRaw] = parts;
    const jerseyNumber = Number.parseInt(jerseyRaw, 10);
    const position = positionRaw.toUpperCase() as PlayerPosition;
    const basePrice = basePriceRaw ? Number.parseInt(basePriceRaw, 10) : 5000;

    if (!fullName || !department || !academicYear) {
      errors.push({ line: lineNum, message: 'Name, department, and academic year are required.' });
      return;
    }
    if (!Number.isInteger(jerseyNumber) || jerseyNumber < 0 || jerseyNumber > 99) {
      errors.push({ line: lineNum, message: `Invalid jersey number "${jerseyRaw}". Must be 0-99.` });
      return;
    }
    if (!VALID_POSITIONS.has(position)) {
      errors.push({ line: lineNum, message: `Invalid position "${positionRaw}". Use GK, DEF, MID, or FWD.` });
      return;
    }
    if (!Number.isInteger(basePrice) || basePrice < 0) {
      errors.push({ line: lineNum, message: `Invalid base price "${basePriceRaw}".` });
      return;
    }

    players.push({
      fullName,
      department,
      academicYear,
      jerseyNumber,
      position,
      basePrice,
    });
  });

  return { players, errors };
}
