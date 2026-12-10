import { NextResponse, type NextRequest } from 'next/server';
import { requireTournamentAdminBySlug } from '@/lib/auth/tournament-guard';
import { uploadHeavyObject } from '@/lib/services/object-storage';

const ALLOWED_MIME = new Set(['image/png', 'image/jpeg', 'image/webp', 'image/svg+xml']);
const MAX_BYTES = 5 * 1024 * 1024;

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

  if (!ALLOWED_MIME.has(file.type)) {
    return NextResponse.json(
      { error: 'Unsupported file type. Upload PNG, JPG, WEBP, or SVG.' },
      { status: 400 }
    );
  }

  if (file.size > MAX_BYTES) {
    return NextResponse.json({ error: 'Logo exceeds 5 MB maximum upload limit.' }, { status: 400 });
  }

  const bytes = Buffer.from(await file.arrayBuffer());
  const ext =
    file.type === 'image/png'
      ? 'png'
      : file.type === 'image/webp'
        ? 'webp'
        : file.type === 'image/svg+xml'
          ? 'svg'
          : 'jpg';

  const key =
    assetType === 'team_logo' && teamId
      ? `tournaments/${guard.tournament.id}/teams/${teamId}/logo-${Date.now()}.${ext}`
      : `tournaments/${guard.tournament.id}/logo-${Date.now()}.${ext}`;

  try {
    const uploaded = await uploadHeavyObject({
      key,
      buffer: bytes,
      contentType: file.type,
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
