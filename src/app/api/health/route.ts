import { NextResponse } from 'next/server';
import { isSupabaseConfigured, getBgRemovalConfig } from '@/lib/env';

export async function GET() {
  const bg = getBgRemovalConfig();
  return NextResponse.json({
    status: 'ok',
    product: 'TKM LELAM',
    developer: 'Equipo Kromium',
    integrations: {
      supabaseConfigured: isSupabaseConfigured(),
      backgroundRemovalProvider: bg.provider,
    },
  });
}
