import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { hashJoinCode } from '@/lib/security/join-codes';
import { checkRateLimit } from '@/lib/security/rate-limit';

const ClaimSchema = z.object({
  code: z.string().min(6).max(32),
});

export async function POST(request: NextRequest) {
  const ip = request.headers.get('x-forwarded-for') ?? 'local';
  const rl = checkRateLimit(`join-claim:${ip}`, 10, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: 'Too many claim attempts. Please wait a minute.' },
      { status: 429 }
    );
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return NextResponse.json({ error: 'Supabase is not configured.' }, { status: 503 });
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json(
      { error: 'Please sign in and verify your email before claiming a team.' },
      { status: 401 }
    );
  }

  if (!user.email_confirmed_at) {
    return NextResponse.json(
      { error: 'Email verification is required before claiming team ownership.' },
      { status: 403 }
    );
  }

  const body = await request.json().catch(() => null);
  const parsed = ClaimSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid invitation code format.' }, { status: 400 });
  }

  const codeHash = hashJoinCode(parsed.data.code);
  const { data, error } = await supabase.rpc('claim_team_with_code', {
    p_code_hash: codeHash,
  });

  if (error) {
    return NextResponse.json(
      { error: error.message || 'Unable to claim team with this code.' },
      { status: 400 }
    );
  }

  return NextResponse.json({ claimed: true, result: data });
}
