import { NextResponse, type NextRequest } from 'next/server';
import {
  fetchB2ObjectBytes,
  isValidB2ObjectKey,
} from '@/lib/services/object-storage';
import { getBackblazeB2Config } from '@/lib/env';

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const key = searchParams.get('key') ?? '';

  if (!isValidB2ObjectKey(key)) {
    return NextResponse.json({ error: 'Invalid storage object key.' }, { status: 400 });
  }

  const cfg = getBackblazeB2Config();
  if (!cfg.configured) {
    return NextResponse.json(
      { error: 'Backblaze B2 credentials are not configured.' },
      { status: 503 }
    );
  }

  try {
    const obj = await fetchB2ObjectBytes(key);
    if (!obj) {
      return NextResponse.json({ error: 'Object not found.' }, { status: 404 });
    }

    return new NextResponse(new Uint8Array(obj.buffer), {
      status: 200,
      headers: {
        'Content-Type': obj.contentType,
        'Cache-Control': 'public, max-age=31536000, immutable',
        'X-Storage-Provider': 'backblaze-b2',
      },
    });
  } catch {
    return NextResponse.json({ error: 'Failed to retrieve object from Backblaze B2.' }, { status: 502 });
  }
}
