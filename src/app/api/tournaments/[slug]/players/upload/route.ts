import { NextResponse, type NextRequest } from 'next/server';
import { requireTournamentAdminBySlug } from '@/lib/auth/tournament-guard';
import { removePlayerPhotoBackground } from '@/lib/services/background-removal';
import { uploadHeavyObject } from '@/lib/services/object-storage';

const ALLOWED_MIME = new Set(['image/png', 'image/jpeg', 'image/webp']);
const MAX_BYTES = 8 * 1024 * 1024;

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ slug: string }> }
) {
  const { slug } = await context.params;
  const guard = await requireTournamentAdminBySlug(slug);
  if (!guard.ok) return guard.response;

  const formData = await request.formData().catch(() => null);
  if (!formData) {
    return NextResponse.json({ error: 'Multipart form data expected.' }, { status: 400 });
  }

  const playerId = String(formData.get('playerId') ?? '');
  const file = formData.get('file');

  if (!playerId || !(file instanceof File)) {
    return NextResponse.json({ error: 'playerId and file are required.' }, { status: 400 });
  }

  if (!ALLOWED_MIME.has(file.type)) {
    return NextResponse.json(
      { error: 'Unsupported file type. Upload PNG, JPG, or WEBP.' },
      { status: 400 }
    );
  }

  if (file.size > MAX_BYTES) {
    return NextResponse.json(
      { error: 'Image exceeds 8 MB maximum upload limit.' },
      { status: 400 }
    );
  }

  const { data: player } = await guard.adminClient
    .from('players')
    .select('id')
    .eq('id', playerId)
    .eq('tournament_id', guard.tournament.id)
    .maybeSingle();

  if (!player) {
    return NextResponse.json({ error: 'Player not found in this tournament.' }, { status: 404 });
  }

  const bytes = Buffer.from(await file.arrayBuffer());
  const ext = file.type === 'image/png' ? 'png' : file.type === 'image/webp' ? 'webp' : 'jpg';
  const originalKey = `players/${guard.tournament.id}/${playerId}/original-${Date.now()}.${ext}`;

  let originalUpload;
  try {
    originalUpload = await uploadHeavyObject({
      key: originalKey,
      buffer: bytes,
      contentType: file.type,
      supabaseClient: guard.adminClient,
      supabaseBucket: 'player-photos',
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Object storage upload failed.' },
      { status: 500 }
    );
  }

  // Run configurable background removal
  const bgResult = await removePlayerPhotoBackground(bytes, `${playerId}.${ext}`);
  let cutoutUrl: string | null = null;

  if (bgResult.status === 'completed' && bgResult.cutoutBuffer) {
    const cutoutKey = `players/${guard.tournament.id}/${playerId}/cutout-${Date.now()}.png`;
    try {
      const cutoutUpload = await uploadHeavyObject({
        key: cutoutKey,
        buffer: bgResult.cutoutBuffer,
        contentType: 'image/png',
        supabaseClient: guard.adminClient,
        supabaseBucket: 'player-photos',
      });
      cutoutUrl = cutoutUpload.url;
    } catch {
      cutoutUrl = null;
    }
  }

  await guard.adminClient
    .from('players')
    .update({
      photo_original_url: originalUpload.url,
      photo_cutout_url: cutoutUrl,
      bg_removal_status: bgResult.status,
    })
    .eq('id', playerId);

  return NextResponse.json({
    photoOriginalUrl: originalUpload.url,
    photoCutoutUrl: cutoutUrl,
    storageProvider: originalUpload.provider,
    bgRemovalStatus: bgResult.status,
    bgRemovalProvider: bgResult.provider,
    message: `${bgResult.message} Stored via ${originalUpload.provider}.`,
  });
}
