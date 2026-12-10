import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { createSupabasePublicClient } from '@/lib/supabase/public';
import { hashJoinCode, normalizeJoinCode } from '@/lib/security/join-codes';
import { checkRateLimit } from '@/lib/security/rate-limit';

const ValidateSchema = z.object({
  code: z.string().min(6).max(32),
});

export async function POST(request: NextRequest) {
  const ip = request.headers.get('x-forwarded-for') ?? 'local';
  const rl = checkRateLimit(`join-validate:${ip}`, 15, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: 'Too many code validation attempts. Please wait a minute.' },
      { status: 429 }
    );
  }

  const body = await request.json().catch(() => null);
  const parsed = ValidateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Please enter a valid invitation code (e.g. TKM-XXXX-XXXX).' },
      { status: 400 }
    );
  }

  const supabase = createSupabasePublicClient();
  if (!supabase) {
    return NextResponse.json(
      { error: 'Supabase is not configured.' },
      { status: 503 }
    );
  }

  const normalized = normalizeJoinCode(parsed.data.code);
  const codeHash = hashJoinCode(normalized);

  const { data, error } = await supabase.rpc('validate_team_join_code', {
    p_code_hash: codeHash,
  });

  if (error || !data) {
    return NextResponse.json(
      { error: error?.message ?? 'Unable to validate invitation code.' },
      { status: 500 }
    );
  }

  const result = data as {
    valid: boolean;
    status?: number;
    error?: string;
    expiresAt?: string;
    tournament?: unknown;
    team?: unknown;
  };

  if (!result.valid) {
    return NextResponse.json(
      { error: result.error ?? 'Invalid invitation code.' },
      { status: result.status ?? 400 }
    );
  }

  return NextResponse.json({
    valid: true,
    normalizedCode: normalized,
    expiresAt: result.expiresAt,
    tournament: result.tournament,
    team: result.team,
  });
}
