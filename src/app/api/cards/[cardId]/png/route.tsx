import { ImageResponse } from 'next/og';
import { type NextRequest } from 'next/server';
import { createSupabaseAdminClient } from '@/lib/supabase/admin';
import { createSupabasePublicClient } from '@/lib/supabase/public';
import { resolveImageUrlForCardRenderer } from '@/lib/services/object-storage';
import { PLAYER_CARD_THEMES, type PlayerCardThemeId } from '@/brand/tokens';
import { formatCurrencyINR } from '@/lib/utils';

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ cardId: string }> }
) {
  const { cardId } = await context.params;
  const client = createSupabaseAdminClient() ?? createSupabasePublicClient();
  if (!client) {
    return new Response('Supabase not configured', { status: 503 });
  }

  const { data: card } = await client
    .from('player_cards')
    .select('*, players(*), tournaments(name, season)')
    .eq('id', cardId)
    .maybeSingle();

  if (!card || !card.players) {
    return new Response('Player card not found', { status: 404 });
  }

  const player = card.players as {
    full_name: string;
    department: string;
    academic_year: string;
    jersey_number: number;
    position: string;
    base_price: number;
    sold_price: number | null;
    photo_cutout_url: string | null;
    photo_original_url: string | null;
    stats: Record<string, number> | null;
  };
  const tournament = card.tournaments as { name: string; season: string } | null;
  const theme = PLAYER_CARD_THEMES[(card.theme as PlayerCardThemeId) || 'classic_purple'];
  const rawPhoto = player.photo_cutout_url || player.photo_original_url;
  const photo = await resolveImageUrlForCardRenderer(rawPhoto);
  const stats = player.stats ?? {};

  return new ImageResponse(
    (
      <div
        style={{
          width: '640px',
          height: '900px',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          padding: '36px',
          background: theme.frameGradient,
          border: `4px solid ${theme.borderColor}`,
          borderRadius: '32px',
          color: '#F5F5F7',
          fontFamily: 'sans-serif',
        }}
      >
        {/* Top Brand & Position */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div style={{ display: 'flex', flexDirection: 'column' }}>
            <span style={{ fontSize: 18, fontWeight: 800, letterSpacing: '0.16em', color: '#D1C4FF' }}>
              TKM LELAM
            </span>
            <span style={{ fontSize: 12, color: '#9292A3', marginTop: 4 }}>
              {tournament?.name ?? 'TKM TOURNAMENT'} · {tournament?.season ?? '2026'}
            </span>
          </div>
          <div
            style={{
              display: 'flex',
              padding: '10px 18px',
              borderRadius: '12px',
              backgroundColor: theme.badgeBg,
              color: theme.secondaryAccent,
              fontSize: 20,
              fontWeight: 800,
            }}
          >
            {player.position} · #{player.jersey_number}
          </div>
        </div>

        {/* Portrait Box */}
        <div
          style={{
            display: 'flex',
            height: '440px',
            width: '100%',
            alignItems: 'center',
            justifyContent: 'center',
            borderRadius: '24px',
            backgroundColor: 'rgba(10,10,15,0.72)',
            border: '2px solid rgba(255,255,255,0.1)',
            overflow: 'hidden',
          }}
        >
          {photo ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={photo}
              alt={player.full_name}
              style={{ width: '100%', height: '100%', objectFit: 'contain' }}
            />
          ) : (
            <div style={{ display: 'flex', fontSize: 96, fontWeight: 800, color: theme.accentColor }}>
              #{player.jersey_number}
            </div>
          )}
        </div>

        {/* Identity & Price */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          <div style={{ display: 'flex', flexDirection: 'column', borderBottom: '2px solid rgba(255,255,255,0.12)', paddingBottom: '14px' }}>
            <span style={{ fontSize: 38, fontWeight: 800, textTransform: 'uppercase', letterSpacing: '-0.02em' }}>
              {player.full_name}
            </span>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 8, fontSize: 20, color: '#9292A3' }}>
              <span style={{ color: '#D1C4FF', fontWeight: 700 }}>{player.department}</span>
              <span>{player.academic_year}</span>
            </div>
          </div>

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div style={{ display: 'flex', flexDirection: 'column' }}>
              <span style={{ fontSize: 13, color: '#9292A3', textTransform: 'uppercase' }}>Base Price</span>
              <span style={{ fontSize: 28, fontWeight: 800 }}>{formatCurrencyINR(player.base_price)}</span>
            </div>
            {player.sold_price ? (
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end' }}>
                <span style={{ fontSize: 13, color: '#27C98A', textTransform: 'uppercase' }}>Sold Price</span>
                <span style={{ fontSize: 28, fontWeight: 800, color: '#27C98A' }}>
                  {formatCurrencyINR(player.sold_price)}
                </span>
              </div>
            ) : null}
          </div>

          {/* Stats row */}
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-around',
              borderRadius: '14px',
              backgroundColor: 'rgba(10,10,15,0.65)',
              border: '1px solid rgba(255,255,255,0.1)',
              padding: '12px',
            }}
          >
            {(['pac', 'sho', 'dri', 'phy'] as const).map((k) => (
              <div key={k} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                <span style={{ fontSize: 12, color: '#9292A3', textTransform: 'uppercase' }}>{k}</span>
                <span style={{ fontSize: 22, fontWeight: 800 }}>{stats[k] ?? '--'}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    ),
    { width: 640, height: 900 }
  );
}
