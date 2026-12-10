import crypto from 'node:crypto';
import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { createSupabasePublicClient } from '@/lib/supabase/public';
import { compressImageToWebp } from '@/lib/services/image-compression';
import { uploadHeavyObject } from '@/lib/services/object-storage';
import { removePlayerPhotoBackground } from '@/lib/services/background-removal';
import { checkRateLimit } from '@/lib/security/rate-limit';

const RegisterSchema = z.object({
  fullName: z.string().min(2).max(100),
  department: z.string().min(1).max(60),
  academicYear: z.string().min(1).max(40),
  jerseyNumber: z.coerce.number().int().min(0).max(99),
  position: z.enum(['GK', 'DEF', 'MID', 'FWD']),
  pac: z.coerce.number().int().min(1).max(99).optional(),
  sho: z.coerce.number().int().min(1).max(99).optional(),
  dri: z.coerce.number().int().min(1).max(99).optional(),
  phy: z.coerce.number().int().min(1).max(99).optional(),
});

const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ slug: string }> }
) {
  const { slug } = await context.params;
  const ip = request.headers.get('x-forwarded-for') ?? 'local';
  const rl = checkRateLimit(`player-self-reg:${slug}:${ip}`, 8, 300_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: 'Too many registration submissions. Please wait a few minutes.' },
      { status: 429 }
    );
  }

  const supabase = createSupabasePublicClient();
  if (!supabase) {
    return NextResponse.json({ error: 'Supabase is not configured.' }, { status: 503 });
  }

  // Verify tournament is published, active, and open for registration BEFORE uploading media
  const { data: tournament } = await supabase
    .from('tournaments')
    .select('id, slug, name, registration_status, publication_status, status')
    .eq('slug', slug)
    .maybeSingle();

  if (!tournament || tournament.publication_status !== 'published' || tournament.status !== 'active') {
    return NextResponse.json(
      { error: 'Tournament not found or unavailable for public registration.' },
      { status: 404 }
    );
  }

  if (tournament.registration_status !== 'open') {
    return NextResponse.json(
      { error: `Player registration is currently ${tournament.registration_status}.` },
      { status: 403 }
    );
  }

  const formData = await request.formData().catch(() => null);
  if (!formData) {
    return NextResponse.json({ error: 'Multipart form data expected.' }, { status: 400 });
  }

  const parsed = RegisterSchema.safeParse({
    fullName: formData.get('fullName'),
    department: formData.get('department'),
    academicYear: formData.get('academicYear'),
    jerseyNumber: formData.get('jerseyNumber'),
    position: formData.get('position'),
    pac: formData.get('pac') || undefined,
    sho: formData.get('sho') || undefined,
    dri: formData.get('dri') || undefined,
    phy: formData.get('phy') || undefined,
  });

  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Please fill out all required player fields accurately.' },
      { status: 400 }
    );
  }

  const file = formData.get('photo');
  const playerId = crypto.randomUUID();

  let photoOriginalUrl: string | null = null;
  let photoCutoutUrl: string | null = null;
  let bgRemovalStatus: 'pending' | 'processing' | 'completed' | 'fallback' | 'failed' = 'fallback';
  let compressionInfo: { originalBytes: number; compressedBytes: number } | null = null;

  if (file instanceof File && file.size > 0) {
    if (!file.type.startsWith('image/')) {
      return NextResponse.json(
        { error: 'Invalid file type. Please upload an image file.' },
        { status: 400 }
      );
    }
    if (file.size > MAX_UPLOAD_BYTES) {
      return NextResponse.json(
        { error: 'Image exceeds 10 MB upload limit.' },
        { status: 400 }
      );
    }

    const rawBytes = Buffer.from(await file.arrayBuffer());
    let compressed;
    try {
      compressed = await compressImageToWebp(rawBytes, {
        maxWidth: 1024,
        maxHeight: 1024,
        quality: 82,
      });
    } catch {
      return NextResponse.json(
        { error: 'Unable to decode uploaded image. Try PNG, JPG, or WEBP.' },
        { status: 400 }
      );
    }

    compressionInfo = {
      originalBytes: compressed.originalBytes,
      compressedBytes: compressed.compressedBytes,
    };

    const photoKey = `players/${tournament.id}/${playerId}/photo-${Date.now()}.webp`;
    try {
      const uploaded = await uploadHeavyObject({
        key: photoKey,
        buffer: compressed.buffer,
        contentType: 'image/webp',
      });
      photoOriginalUrl = uploaded.url;
    } catch (err) {
      return NextResponse.json(
        {
          error:
            err instanceof Error
              ? err.message
              : 'Failed to store player photo in Backblaze B2.',
        },
        { status: 503 }
      );
    }

    const bgResult = await removePlayerPhotoBackground(
      compressed.buffer,
      `${playerId}.webp`
    );
    bgRemovalStatus = bgResult.status;

    if (bgResult.status === 'completed' && bgResult.cutoutBuffer) {
      try {
        const cutoutWebp = await compressImageToWebp(bgResult.cutoutBuffer, {
          maxWidth: 1024,
          maxHeight: 1024,
          quality: 86,
        });
        const cutoutUpload = await uploadHeavyObject({
          key: `players/${tournament.id}/${playerId}/cutout-${Date.now()}.webp`,
          buffer: cutoutWebp.buffer,
          contentType: 'image/webp',
        });
        photoCutoutUrl = cutoutUpload.url;
      } catch {
        photoCutoutUrl = null;
      }
    }
  }

  const stats: Record<string, number> = {};
  if (parsed.data.pac) stats.pac = parsed.data.pac;
  if (parsed.data.sho) stats.sho = parsed.data.sho;
  if (parsed.data.dri) stats.dri = parsed.data.dri;
  if (parsed.data.phy) stats.phy = parsed.data.phy;

  const { data: registered, error } = await supabase.rpc('register_player_for_tournament', {
    p_tournament_slug: slug,
    p_player_id: playerId,
    p_full_name: parsed.data.fullName.trim(),
    p_department: parsed.data.department.trim(),
    p_academic_year: parsed.data.academicYear.trim(),
    p_jersey_number: parsed.data.jerseyNumber,
    p_position: parsed.data.position,
    p_photo_original_url: photoOriginalUrl,
    p_photo_cutout_url: photoCutoutUrl,
    p_bg_removal_status: bgRemovalStatus,
    p_stats: stats,
  });

  if (error || !registered) {
    return NextResponse.json(
      { error: error?.message ?? 'Unable to register player.' },
      { status: 400 }
    );
  }

  return NextResponse.json(
    {
      registered: true,
      player: registered,
      compression: compressionInfo,
      storageProvider: 'backblaze_b2',
    },
    { status: 201 }
  );
}
