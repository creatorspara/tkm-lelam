import { NextResponse, type NextRequest } from 'next/server';
import { requireTournamentAdminBySlug } from '@/lib/auth/tournament-guard';
import { compressImageToWebp } from '@/lib/services/image-compression';
import { uploadHeavyObject } from '@/lib/services/object-storage';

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

  const assetType = String(formData.get('assetType') ?? 'tournament_logo');
  const teamId = String(formData.get('teamId') ?? '');
  const file = formData.get('file');

  if (!(file instanceof File)) {
    return NextResponse.json({ error: 'Image file is required.' }, { status: 400 });
  }

  if (!file.type.startsWith('image/')) {
    return NextResponse.json(
      { error: 'Unsupported file type. Upload an image file.' },
      { status: 400 }
    );
  }

  if (file.size > MAX_BYTES) {
    return NextResponse.json({ error: 'Logo exceeds 8 MB maximum upload limit.' }, { status: 400 });
  }

  const rawBytes = Buffer.from(await file.arrayBuffer());
  const isSvg = file.type === 'image/svg+xml';

  let uploadBuffer: Buffer = rawBytes;
  let contentType: string = file.type;
  let ext = 'svg';

  if (!isSvg) {
    try {
      const compressed = await compressImageToWebp(rawBytes, {
        maxWidth: 768,
        maxHeight: 768,
        quality: 86,
      });
      uploadBuffer = compressed.buffer;
      contentType = 'image/webp';
      ext = 'webp';
    } catch {
      return NextResponse.json(
        { error: 'Unable to process image format. Try PNG, JPG, WEBP, or SVG.' },
        { status: 400 }
      );
    }
  }

  const key =
    assetType === 'team_logo' && teamId
      ? `tournaments/${guard.tournament.id}/teams/${teamId}/logo-${Date.now()}.${ext}`
      : `tournaments/${guard.tournament.id}/logo-${Date.now()}.${ext}`;

  try {
    const uploaded = await uploadHeavyObject({
      key,
      buffer: uploadBuffer,
      contentType,
    });

    if (assetType === 'team_logo' && teamId) {
      await guard.adminClient
        .from('teams')
        .update({ logo_url: uploaded.url })
        .eq('id', teamId)
        .eq('tournament_id', guard.tournament.id);
    } else {
      await guard.adminClient
        .from('tournaments')
        .update({ logo_url: uploaded.url })
        .eq('id', guard.tournament.id);
    }

    return NextResponse.json({
      url: uploaded.url,
      provider: uploaded.provider,
      key: uploaded.key,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Backblaze B2 upload failed.' },
      { status: 503 }
    );
  }
}
