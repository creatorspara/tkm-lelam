import { NextResponse } from 'next/server';
import {
  isSupabaseConfigured,
  getBgRemovalConfig,
  getBackblazeB2Config,
} from '@/lib/env';

export async function GET() {
  const bg = getBgRemovalConfig();
  const b2 = getBackblazeB2Config();

  return NextResponse.json({
    status: 'ok',
    product: 'TKM LELAM',
    developer: 'Equipo Kromium',
    integrations: {
      supabaseConfigured: isSupabaseConfigured(),
      objectStorageProvider: b2.configured ? 'backblaze_b2' : 'supabase_storage',
      b2Bucket: b2.bucketName,
      b2Endpoint: b2.endpoint,
      backgroundRemovalProvider: bg.provider,
    },
  });
}
