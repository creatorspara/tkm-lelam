import { NextResponse, type NextRequest } from 'next/server';
import { requireTournamentAdminBySlug } from '@/lib/auth/tournament-guard';
import { removePlayerPhotoBackground } from '@/lib/services/background-removal';
import { compressImageToWebp } from '@/lib/services/image-compression';
import { uploadHeavyObject } from '@/lib/services/object-storage';

const MAX_BYTES = 10 * 1024 * 1024;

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

  if (!file.type.startsWith('image/')) {
    return NextResponse.json(
      { error: 'Unsupported file type. Upload an image file.' },
      { status: 400 }
    );
  }

  if (file.size > MAX_BYTES) {
    return NextResponse.json(
      { error: 'Image exceeds 10 MB maximum upload limit.' },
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

  const originalKey = `players/${guard.tournament.id}/${playerId}/original-${Date.now()}.webp`;

  let originalUpload;
  try {
    originalUpload = await uploadHeavyObject({
      key: originalKey,
      buffer: compressed.buffer,
      contentType: 'image/webp',
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Object storage upload failed.' },
      { status: 500 }
    );
  }

  const bgResult = await removePlayerPhotoBackground(compressed.buffer, `${playerId}.webp`);
  let cutoutUrl: string | null = null;

  if (bgResult.status === 'completed' && bgResult.cutoutBuffer) {
    const cutoutKey = `players/${guard.tournament.id}/${playerId}/cutout-${Date.now()}.webp`;
    try {
      const cutoutWebp = await compressImageToWebp(bgResult.cutoutBuffer, {
        maxWidth: 1024,
        maxHeight: 1024,
        quality: 86,
      });
      const cutoutUpload = await uploadHeavyObject({
        key: cutoutKey,
        buffer: cutoutWebp.buffer,
        contentType: 'image/webp',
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
    compression: {
      originalBytes: compressed.originalBytes,
      compressedBytes: compressed.compressedBytes,
    },
    bgRemovalStatus: bgResult.status,
    bgRemovalProvider: bgResult.provider,
    message: `Compressed to WebP (${Math.round(compressed.compressedBytes / 1024)} KB) & stored via ${originalUpload.provider}.`,
  });
}
