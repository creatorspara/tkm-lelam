import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { getAuthSessionContext } from '@/lib/auth/session';
import { createSupabasePrivilegedClient } from '@/lib/supabase/admin';
import { slugify } from '@/lib/utils';

const CreateTournamentSchema = z.object({
  name: z.string().min(3).max(120),
  season: z.string().min(2).max(40),
  slug: z.string().min(2).max(80).optional(),
  description: z.string().max(1000).optional(),
  logoUrl: z.string().url().optional().or(z.literal('')),
  venue: z.string().max(120).optional(),
  defaultPurse: z.number().int().min(1000).default(100000),
  maxSquadSize: z.number().int().min(1).max(30).default(15),
  minSquadSize: z.number().int().min(1).max(30).default(11),
  basePriceDefault: z.number().int().min(0).default(5000),
  countdownSeconds: z.number().int().min(10).max(300).default(30),
  registrationStatus: z.enum(['draft', 'open', 'closed']).default('open'),
  publicationStatus: z.enum(['draft', 'published', 'archived']).default('published'),
  adminEmail: z.string().email().optional().or(z.literal('')),
});

export async function POST(request: NextRequest) {
  const session = await getAuthSessionContext();
  if (!session.user || session.profile?.platform_role !== 'super_admin' || session.profile.is_suspended) {
    return NextResponse.json({ error: 'Super Admin access required.' }, { status: 403 });
  }

  const body = await request.json().catch(() => null);
  const parsed = CreateTournamentSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Validation failed.', issues: parsed.error.flatten().fieldErrors },
      { status: 400 }
    );
  }

  const admin = await createSupabasePrivilegedClient();
  if (!admin) {
    return NextResponse.json({ error: 'Supabase client is not configured.' }, { status: 503 });
  }

  const data = parsed.data;
  if (data.minSquadSize > data.maxSquadSize) {
    return NextResponse.json(
      { error: 'Minimum squad size cannot exceed maximum squad size.' },
      { status: 400 }
    );
  }

  const resolvedSlug = slugify(data.slug || `${data.name}-${data.season}`);

  const { data: tournament, error: tErr } = await admin
    .from('tournaments')
    .insert({
      name: data.name.trim(),
      season: data.season.trim(),
      slug: resolvedSlug,
      description: data.description?.trim() || null,
      logo_url: data.logoUrl?.trim() || null,
      venue: data.venue?.trim() || 'TKMCE Ground, Kollam',
      default_purse: data.defaultPurse,
      max_squad_size: data.maxSquadSize,
      min_squad_size: data.minSquadSize,
      base_price_default: data.basePriceDefault,
      countdown_seconds: data.countdownSeconds,
      registration_status: data.registrationStatus,
      publication_status: data.publicationStatus,
      status: 'active',
      created_by: session.user.id,
    })
    .select('*')
    .single();

  if (tErr || !tournament) {
    return NextResponse.json(
      { error: tErr?.message ?? 'Failed to create tournament.' },
      { status: 400 }
    );
  }

  // Initialize the tournament's auction state row
  await admin.from('auctions').insert({
    tournament_id: tournament.id,
    status: 'not_started',
    timer_seconds: data.countdownSeconds,
    bid_increment_default: 1000,
    extension_seconds: 10,
  });

  // Optionally assign Tournament Admin by email if provided
  let assignedAdminEmail: string | null = null;
  if (data.adminEmail && data.adminEmail.trim().length > 0) {
    const { data: targetProfile } = await admin
      .from('profiles')
      .select('id, email')
      .eq('email', data.adminEmail.trim().toLowerCase())
      .maybeSingle();

    if (targetProfile) {
      await admin.from('tournament_admins').upsert(
        {
          tournament_id: tournament.id,
          user_id: targetProfile.id,
          assigned_by: session.user.id,
          is_active: true,
        },
        { onConflict: 'tournament_id,user_id' }
      );
      assignedAdminEmail = targetProfile.email;
    }
  }

  await admin.from('audit_logs').insert({
    tournament_id: tournament.id,
    actor_user_id: session.user.id,
    actor_role: 'super_admin',
    action: 'tournament.created',
    entity_type: 'tournament',
    entity_id: tournament.id,
    metadata: {
      name: tournament.name,
      slug: tournament.slug,
      assignedAdminEmail,
    },
  });

  return NextResponse.json(
    {
      tournament,
      assignedAdminWarning:
        data.adminEmail && !assignedAdminEmail
          ? `Tournament created, but no registered user matched "${data.adminEmail}". Assign them once they sign up.`
          : null,
    },
    { status: 201 }
  );
}
