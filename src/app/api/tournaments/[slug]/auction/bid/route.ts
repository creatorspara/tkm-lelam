import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { createSupabasePublicClient } from '@/lib/supabase/public';
import { createSupabasePrivilegedClient } from '@/lib/supabase/admin';
import {
  getVerifiedTeamPassFromCookies,
  hashTeamPassToken,
} from '@/lib/auth/team-pass';
import { checkRateLimit } from '@/lib/security/rate-limit';

const BidSchema = z.object({
  amount: z.number().int().positive(),
});

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ slug: string }> }
) {
  const { slug } = await context.params;
  const supabase = (await createSupabaseServerClient()) ?? createSupabasePublicClient();
  const admin = await createSupabasePrivilegedClient();
  if (!supabase || !admin) {
    return NextResponse.json({ error: 'Supabase not configured.' }, { status: 503 });
  }

  const teamPass = await getVerifiedTeamPassFromCookies();
  const hasPassForSlug = teamPass && teamPass.tournamentSlug === slug;

  const {
    data: { user },
  } = await supabase.auth.getUser().catch(() => ({ data: { user: null } }));

  if (!hasPassForSlug && !user) {
    return NextResponse.json(
      { error: 'Team code pass required to place bids. Enter your team code at /join.' },
      { status: 401 }
    );
  }

  const rateKey = hasPassForSlug
    ? `bid:${slug}:team:${teamPass.teamId}`
    : `bid:${slug}:user:${user!.id}`;
  const rl = checkRateLimit(rateKey, 12, 10_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: 'Bid rate limit reached. Slow down slightly.' },
      { status: 429 }
    );
  }

  const body = await request.json().catch(() => null);
  const parsed = BidSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Bid amount must be a positive integer.' }, { status: 400 });
  }

  const { data: tournament } = await admin
    .from('tournaments')
    .select('id, status')
    .eq('slug', slug)
    .maybeSingle();

  if (!tournament || tournament.status === 'suspended') {
    return NextResponse.json({ error: 'Tournament unavailable.' }, { status: 404 });
  }

  const { data: auction } = await admin
    .from('auctions')
    .select('id')
    .eq('tournament_id', tournament.id)
    .maybeSingle();

  if (!auction) {
    return NextResponse.json({ error: 'Auction not initialized.' }, { status: 404 });
  }

  const { data, error } = hasPassForSlug
    ? await supabase.rpc('place_auction_bid_with_pass', {
        p_auction_id: auction.id,
        p_team_id: teamPass.teamId,
        p_pass_token_hash: hashTeamPassToken(teamPass.passToken),
        p_amount: parsed.data.amount,
      })
    : await supabase.rpc('place_auction_bid', {
        p_auction_id: auction.id,
        p_amount: parsed.data.amount,
      });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  return NextResponse.json({ placed: true, bid: data });
}
