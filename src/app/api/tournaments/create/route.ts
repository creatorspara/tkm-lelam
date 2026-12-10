import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { slugify } from '@/lib/utils';

const CreateTournamentAdminSchema = z.object({
  name: z.string().min(3).max(120),
  season: z.string().min(2).max(40),
  slug: z.string().min(2).max(80).optional(),
  description: z.string().max(1000).optional(),
  logoUrl: z.string().url().optional().or(z.literal('')),
  venue: z.string().max(120).optional(),
  auctionDate: z.string().optional().or(z.literal('')),
  defaultPurse: z.number().int().min(1000).default(100000),
  maxSquadSize: z.number().int().min(1).max(30).default(15),
  minSquadSize: z.number().int().min(1).max(30).default(11),
  basePriceDefault: z.number().int().min(0).default(5000),
  countdownSeconds: z.number().int().min(10).max(300).default(30),
  registrationStatus: z.enum(['draft', 'open', 'closed']).default('open'),
  publicationStatus: z.enum(['draft', 'published', 'archived']).default('published'),
});

export async function POST(request: NextRequest) {
  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return NextResponse.json({ error: 'Supabase is not configured.' }, { status: 503 });
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
  }

  const body = await request.json().catch(() => null);
  const parsed = CreateTournamentAdminSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Validation failed.', issues: parsed.error.flatten().fieldErrors },
      { status: 400 }
    );
  }

  const d = parsed.data;
  if (d.minSquadSize > d.maxSquadSize) {
    return NextResponse.json(
      { error: 'Minimum squad size cannot exceed maximum squad size.' },
      { status: 400 }
    );
  }

  const resolvedSlug = slugify(d.slug || `${d.name}-${d.season}`);
  let auctionDateIso: string | null = null;
  if (d.auctionDate && d.auctionDate.trim().length > 0) {
    const dt = new Date(d.auctionDate);
    if (Number.isNaN(dt.getTime())) {
      return NextResponse.json({ error: 'Invalid auction date/time.' }, { status: 400 });
    }
    auctionDateIso = dt.toISOString();
  }

  const { data: tournament, error } = await supabase.rpc('create_tournament_as_admin', {
    p_name: d.name.trim(),
    p_season: d.season.trim(),
    p_slug: resolvedSlug,
    p_description: d.description?.trim() || null,
    p_logo_url: d.logoUrl?.trim() || null,
    p_venue: d.venue?.trim() || 'TKMCE Ground, Kollam',
    p_auction_date: auctionDateIso,
    p_default_purse: d.defaultPurse,
    p_max_squad_size: d.maxSquadSize,
    p_min_squad_size: d.minSquadSize,
    p_base_price_default: d.basePriceDefault,
    p_countdown_seconds: d.countdownSeconds,
    p_registration_status: d.registrationStatus,
    p_publication_status: d.publicationStatus,
  });

  if (error || !tournament) {
    const msg = error?.message ?? 'Unable to create tournament.';
    const isLimit = msg.toLowerCase().includes('at most 1 active tournament');
    return NextResponse.json({ error: msg }, { status: isLimit ? 409 : 400 });
  }

  return NextResponse.json({ tournament }, { status: 201 });
}
