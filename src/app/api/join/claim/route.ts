import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { createSupabasePublicClient } from '@/lib/supabase/public';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { hashJoinCode } from '@/lib/security/join-codes';
import {
  TEAM_PASS_COOKIE_NAME,
  generateOpaquePassToken,
  hashTeamPassToken,
  signTeamPassCookie,
} from '@/lib/auth/team-pass';
import { checkRateLimit } from '@/lib/security/rate-limit';

const ClaimSchema = z.object({
  code: z.string().min(6).max(32),
  managerName: z.string().trim().max(60).optional(),
});

export async function POST(request: NextRequest) {
  const ip = request.headers.get('x-forwarded-for') ?? 'local';
  const rl = checkRateLimit(`join-claim:${ip}`, 15, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: 'Too many claim attempts. Please wait a minute.' },
      { status: 429 }
    );
  }

  const supabase = (await createSupabaseServerClient()) ?? createSupabasePublicClient();
  if (!supabase) {
    return NextResponse.json({ error: 'Supabase is not configured.' }, { status: 503 });
  }

  const body = await request.json().catch(() => null);
  const parsed = ClaimSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid invitation code format.' }, { status: 400 });
  }

  const codeHash = hashJoinCode(parsed.data.code);
  const passToken = generateOpaquePassToken();
  const passTokenHash = hashTeamPassToken(passToken);

  const { data, error } = await supabase.rpc('claim_team_with_pass', {
    p_code_hash: codeHash,
    p_pass_token_hash: passTokenHash,
    p_manager_name: parsed.data.managerName || null,
  });

  if (error || !data) {
    return NextResponse.json(
      { error: error?.message || 'Unable to claim team with this code.' },
      { status: 400 }
    );
  }

  const claimedResult = data as {
    tournament_id: string;
    tournament_slug: string;
    team_id: string;
    team_name: string;
    short_code: string;
    manager_name: string;
  };

  const signedCookie = signTeamPassCookie({
    teamId: claimedResult.team_id,
    tournamentId: claimedResult.tournament_id,
    tournamentSlug: claimedResult.tournament_slug,
    teamName: claimedResult.team_name,
    shortCode: claimedResult.short_code,
    managerName: claimedResult.manager_name,
    passToken,
  });

  const response = NextResponse.json({
    claimed: true,
    result: claimedResult,
  });

  response.cookies.set(TEAM_PASS_COOKIE_NAME, signedCookie, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 7 * 24 * 60 * 60,
  });

  return response;
}
