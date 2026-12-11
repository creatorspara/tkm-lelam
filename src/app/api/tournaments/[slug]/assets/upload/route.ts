import { NextResponse, type NextRequest } from 'next/server';
import { requireTournamentAdminBySlug } from '@/lib/auth/tournament-guard';
import { compressImageToWebp } from '@/lib/services/image-compression';
import { uploadHeavyObject } from '@/lib/services/object-storage';

const MAX_IMAGE_BYTES = 8 * 1024 * 1024;
const MAX_AUDIO_BYTES = 15 * 1024 * 1024;

const AUDIO_EXT_MAP: Record<string, string> = {
  'audio/mpeg': 'mp3',
  'audio/mp3': 'mp3',
  'audio/mp4': 'm4a',
  'audio/x-m4a': 'm4a',
  'audio/wav': 'wav',
  'audio/x-wav': 'wav',
  'audio/ogg': 'ogg',
  'audio/webm': 'webm',
};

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
    return NextResponse.json({ error: 'File is required.' }, { status: 400 });
  }

  if (assetType === 'stage_music') {
    const extFromName = file.name.split('.').pop()?.toLowerCase() ?? '';
    const isAudioMime = file.type.startsWith('audio/');
    const allowedExts = ['mp3', 'm4a', 'wav', 'ogg', 'webm'];
    if (!isAudioMime && !allowedExts.includes(extFromName)) {
      return NextResponse.json(
        { error: 'Unsupported audio format. Upload MP3, M4A, WAV, OGG, or WEBM.' },
        { status: 400 }
      );
    }

    if (file.size > MAX_AUDIO_BYTES) {
      return NextResponse.json(
        { error: 'Stage song exceeds 15 MB maximum upload limit.' },
        { status: 400 }
      );
    }

    const rawBytes = Buffer.from(await file.arrayBuffer());
    const ext = AUDIO_EXT_MAP[file.type] ?? (allowedExts.includes(extFromName) ? extFromName : 'mp3');
    const contentType = isAudioMime ? file.type : `audio/${ext === 'mp3' ? 'mpeg' : ext}`;
    const key = `tournaments/${guard.tournament.id}/audio/stage-music-${Date.now()}.${ext}`;

    try {
      const uploaded = await uploadHeavyObject({
        key,
        buffer: rawBytes,
        contentType,
      });

      await guard.adminClient
        .from('tournaments')
        .update({ stage_music_url: uploaded.url })
        .eq('id', guard.tournament.id);

      return NextResponse.json({
        url: uploaded.url,
        provider: uploaded.provider,
        key: uploaded.key,
      });
    } catch (err) {
      return NextResponse.json(
        { error: err instanceof Error ? err.message : 'Backblaze B2 audio upload failed.' },
        { status: 503 }
      );
    }
  }

  if (!file.type.startsWith('image/')) {
    return NextResponse.json(
      { error: 'Unsupported file type. Upload an image file.' },
      { status: 400 }
    );
  }

  if (file.size > MAX_IMAGE_BYTES) {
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

export async function DELETE(
  _request: NextRequest,
  context: { params: Promise<{ slug: string }> }
) {
  const { slug } = await context.params;
  const guard = await requireTournamentAdminBySlug(slug);
  if (!guard.ok) return guard.response;

  await guard.adminClient
    .from('tournaments')
    .update({ stage_music_url: null })
    .eq('id', guard.tournament.id);

  return NextResponse.json({ cleared: true });
}
