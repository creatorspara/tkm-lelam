import { ImageResponse } from 'next/og';
import { type NextRequest } from 'next/server';
import { createSupabaseAdminClient } from '@/lib/supabase/admin';
import { createSupabasePublicClient } from '@/lib/supabase/public';
import { resolveImageUrlForCardRenderer } from '@/lib/services/object-storage';
import type { PlayerCardThemeId } from '@/brand/tokens';
import {
  CARD_BACKGROUND_PRESETS,
  THEME_DEFAULT_BACKGROUND,
  THEME_FRAME_COLORS,
  computeOverallRating,
  computeStarRating,
} from '@/lib/cards/card-presets';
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
  const themeId = ((card.theme as PlayerCardThemeId) || 'classic_purple');
  const frameColors = THEME_FRAME_COLORS[themeId] ?? THEME_FRAME_COLORS.classic_purple;
  const bgPreset =
    CARD_BACKGROUND_PRESETS[THEME_DEFAULT_BACKGROUND[themeId] ?? 'violet_prism'];

  const rawPhoto = player.photo_cutout_url || player.photo_original_url;
  const photo = await resolveImageUrlForCardRenderer(rawPhoto);
  const stats = player.stats ?? {};
  const ovr = computeOverallRating(stats);
  const stars = computeStarRating(ovr);

  return new ImageResponse(
    (
      <div
        style={{
          width: '720px',
          height: '1020px',
          display: 'flex',
          flexDirection: 'column',
          position: 'relative',
          background: frameColors.frameOuterBg,
          borderRadius: '42px',
          border: `7px solid ${frameColors.bevelPrimary}`,
          color: '#F5F5F7',
          fontFamily: 'sans-serif',
          overflow: 'hidden',
          padding: '44px',
        }}
      >
        {/* Top corner emerald/accent bars */}
        <div
          style={{
            position: 'absolute',
            top: 0,
            left: '28px',
            width: '150px',
            height: '8px',
            background: frameColors.cornerAccent,
            display: 'flex',
          }}
        />
        <div
          style={{
            position: 'absolute',
            top: 0,
            right: '28px',
            width: '150px',
            height: '8px',
            background: frameColors.cornerAccent,
            display: 'flex',
          }}
        />

        {/* Framed Stadium Portrait Window (240:340 matching geometry) */}
        <div
          style={{
            display: 'flex',
            position: 'relative',
            width: '100%',
            height: '580px',
            marginTop: '14px',
            borderRadius: '10px',
            border: `5px solid ${frameColors.bevelPrimary}`,
            background: `radial-gradient(circle at 50% 35%, ${bgPreset.canvasStops[0]} 0%, ${bgPreset.canvasStops[1]} 48%, ${bgPreset.canvasStops[2]} 100%)`,
            overflow: 'hidden',
            alignItems: 'flex-end',
            justifyContent: 'center',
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
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                width: '100%',
                height: '100%',
                fontSize: 132,
                fontWeight: 900,
                color: 'rgba(255,255,255,0.22)',
              }}
            >
              #{player.jersey_number}
            </div>
          )}

          {/* Top-Left OVR + Position Stack */}
          <div
            style={{
              position: 'absolute',
              top: '14px',
              left: '20px',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
            }}
          >
            <span
              style={{
                fontSize: 92,
                fontWeight: 900,
                lineHeight: 0.9,
                color: '#FFFFFF',
                textShadow: '0 4px 12px rgba(0,0,0,0.9)',
              }}
            >
              {ovr}
            </span>
            <span
              style={{
                fontSize: 34,
                fontWeight: 800,
                marginTop: '6px',
                color: '#FFFFFF',
                letterSpacing: '0.08em',
              }}
            >
              {player.position}
            </span>
          </div>

          {/* Lower-Portrait Bold Nameplate */}
          <div
            style={{
              position: 'absolute',
              bottom: '12px',
              left: 0,
              right: 0,
              display: 'flex',
              justifyContent: 'center',
              paddingLeft: '20px',
              paddingRight: '20px',
            }}
          >
            <span
              style={{
                fontSize: 54,
                fontWeight: 900,
                color: '#FFFFFF',
                textTransform: 'uppercase',
                letterSpacing: '0.03em',
                textShadow: '0 4px 14px rgba(0,0,0,0.95)',
              }}
            >
              {player.full_name}
            </span>
          </div>
        </div>

        {/* Lower Filigree Metadata + Stats Band */}
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            marginTop: '22px',
            borderTop: `3px solid ${frameColors.filigreeColor}`,
            borderBottom: `3px solid ${frameColors.filigreeColor}`,
            paddingTop: '14px',
            paddingBottom: '14px',
            gap: '12px',
          }}
        >
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              fontSize: 22,
            }}
          >
            <span style={{ color: '#D1C4FF', fontWeight: 800 }}>
              {player.department} · {player.academic_year}
            </span>
            <span style={{ color: '#F5F5F7', fontWeight: 700 }}>
              {player.position} · #{player.jersey_number}
            </span>
          </div>

          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              fontSize: 26,
            }}
          >
            <span style={{ fontWeight: 800 }}>
              BASE {formatCurrencyINR(player.base_price)}
            </span>
            {player.sold_price ? (
              <span style={{ fontWeight: 800, color: '#27C98A' }}>
                SOLD {formatCurrencyINR(player.sold_price)}
              </span>
            ) : (
              <span style={{ color: '#9292A3', fontSize: 20 }}>
                {tournament?.name ?? 'TKM LELAM'}
              </span>
            )}
          </div>

          <div
            style={{
              display: 'flex',
              justifyContent: 'space-around',
              borderTop: '1px solid rgba(255,255,255,0.14)',
              paddingTop: '10px',
            }}
          >
            {(['pac', 'sho', 'dri', 'phy'] as const).map((k) => (
              <div
                key={k}
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                }}
              >
                <span style={{ fontSize: 16, color: '#9292A3', textTransform: 'uppercase' }}>
                  {k}
                </span>
                <span style={{ fontSize: 26, fontWeight: 900 }}>{stats[k] ?? '--'}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Stepped Bottom Pedestal Badges & 5 Stars */}
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            marginTop: 'auto',
            paddingTop: '14px',
            gap: '10px',
          }}
        >
          <div style={{ display: 'flex', gap: '24px', alignItems: 'center' }}>
            <div
              style={{
                display: 'flex',
                width: '54px',
                height: '54px',
                borderRadius: '14px',
                border: `4px solid ${frameColors.hexPrimary}`,
                background: frameColors.pedestalBg,
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: 26,
                fontWeight: 900,
                color: frameColors.hexPrimary,
              }}
            >
              T
            </div>
            <div
              style={{
                display: 'flex',
                width: '54px',
                height: '54px',
                borderRadius: '14px',
                border: `4px solid ${frameColors.hexSecondary}`,
                background: frameColors.pedestalBg,
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: 22,
                fontWeight: 800,
                color: '#E4E4E7',
              }}
            >
              #{player.jersey_number}
            </div>
          </div>

          <div style={{ display: 'flex', gap: '10px', fontSize: 24, color: frameColors.starColor }}>
            {Array.from({ length: 5 }).map((_, i) => (
              <span key={i} style={{ opacity: i < stars ? 1 : 0.25 }}>
                ★
              </span>
            ))}
          </div>
        </div>
      </div>
    ),
    { width: 720, height: 1020 }
  );
}
