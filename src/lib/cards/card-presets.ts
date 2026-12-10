import type { PlayerCardThemeId } from '@/brand/tokens';

export type CardBackgroundPresetId =
  | 'epic_stadium'
  | 'violet_prism'
  | 'obsidian_floodlight'
  | 'emerald_pitch'
  | 'cyber_halftone'
  | 'crimson_derby';

export type CardFontStyleId = 'stencil' | 'bold' | 'sans' | 'malayalam';

export interface CardBackgroundPreset {
  id: CardBackgroundPresetId;
  label: string;
  seriesTag: string;
  baseGradient: string;
  canvasStops: [string, string, string];
  glowColor: string;
  pattern: 'stadium' | 'prism' | 'floodlight' | 'pitch' | 'halftone' | 'derby';
}

export const CARD_BACKGROUND_PRESETS: Record<CardBackgroundPresetId, CardBackgroundPreset> = {
  epic_stadium: {
    id: 'epic_stadium',
    label: 'Epic Arena (Gold Sepia)',
    seriesTag: 'EPIC EDITION',
    baseGradient:
      'radial-gradient(circle at 50% 34%, rgba(232,198,136,0.52) 0%, rgba(122,95,60,0.45) 38%, rgba(20,17,15,0.96) 82%)',
    canvasStops: ['#9E8460', '#4A3C2C', '#14110F'],
    glowColor: '#F2B84B',
    pattern: 'stadium',
  },
  violet_prism: {
    id: 'violet_prism',
    label: 'TKM Prism Burst',
    seriesTag: 'CLASSIC PURPLE',
    baseGradient:
      'radial-gradient(circle at 50% 34%, rgba(167,139,250,0.55) 0%, rgba(108,77,255,0.38) 38%, rgba(10,10,15,0.98) 82%)',
    canvasStops: ['#6C4DFF', '#261860', '#0A0A0F'],
    glowColor: '#A78BFA',
    pattern: 'prism',
  },
  obsidian_floodlight: {
    id: 'obsidian_floodlight',
    label: 'Obsidian Floodlight',
    seriesTag: 'SIGNATURE BLACK',
    baseGradient:
      'radial-gradient(circle at 50% 26%, rgba(220,224,240,0.28) 0%, rgba(44,44,62,0.48) 42%, rgba(7,7,11,0.99) 85%)',
    canvasStops: ['#454860', '#1B1B27', '#08080D'],
    glowColor: '#D1C4FF',
    pattern: 'floodlight',
  },
  emerald_pitch: {
    id: 'emerald_pitch',
    label: 'Midnight Pitch',
    seriesTag: 'SHOWTIME PITCH',
    baseGradient:
      'radial-gradient(circle at 50% 35%, rgba(39,201,138,0.46) 0%, rgba(14,72,54,0.62) 45%, rgba(7,16,13,0.98) 88%)',
    canvasStops: ['#27C98A', '#0E4836', '#07100D'],
    glowColor: '#27C98A',
    pattern: 'pitch',
  },
  cyber_halftone: {
    id: 'cyber_halftone',
    label: 'Cyber Halftone Matrix',
    seriesTag: 'VAR 0000_F02',
    baseGradient:
      'radial-gradient(circle at 50% 34%, rgba(56,189,248,0.38) 0%, rgba(108,77,255,0.32) 45%, rgba(9,10,18,0.99) 86%)',
    canvasStops: ['#22D3EE', '#3B288C', '#090A12'],
    glowColor: '#38BDF8',
    pattern: 'halftone',
  },
  crimson_derby: {
    id: 'crimson_derby',
    label: 'Matchday Crimson',
    seriesTag: 'DERBY ICON',
    baseGradient:
      'radial-gradient(circle at 50% 34%, rgba(240,100,100,0.45) 0%, rgba(108,34,76,0.5) 42%, rgba(12,8,14,0.98) 86%)',
    canvasStops: ['#F06464', '#5A1B40', '#0C080E'],
    glowColor: '#F06464',
    pattern: 'derby',
  },
};

export const THEME_DEFAULT_BACKGROUND: Record<PlayerCardThemeId, CardBackgroundPresetId> = {
  classic_purple: 'violet_prism',
  premium_black: 'obsidian_floodlight',
  tournament_edition: 'epic_stadium',
};

export const CARD_POSITIONS = [
  'GK',
  'CB',
  'LB',
  'RB',
  'DMF',
  'CMF',
  'AMF',
  'LMF',
  'RMF',
  'LWF',
  'RWF',
  'CF',
  'SS',
  'DEF',
  'MID',
  'FWD',
] as const;

export const CARD_FONT_OPTIONS: Array<{
  id: CardFontStyleId;
  label: string;
  fontFamily: string;
}> = [
  { id: 'stencil', label: 'Athletic Stencil', fontFamily: 'var(--font-stencil), sans-serif' },
  { id: 'bold', label: 'TKM Sora Bold', fontFamily: 'var(--font-sora), sans-serif' },
  { id: 'sans', label: 'Clean Sans', fontFamily: 'var(--font-sora), system-ui, sans-serif' },
  { id: 'malayalam', label: 'Malayalam + Sora', fontFamily: 'var(--font-malayalam), var(--font-sora), sans-serif' },
];

export interface FrameColorsSpec {
  frameOuterBg: string;
  bevelPrimary: string;
  bevelSecondary: string;
  cornerAccent: string;
  filigreeColor: string;
  pedestalBg: string;
  hexPrimary: string;
  hexSecondary: string;
  starColor: string;
}

export const THEME_FRAME_COLORS: Record<PlayerCardThemeId, FrameColorsSpec> = {
  classic_purple: {
    frameOuterBg: '#100E1B',
    bevelPrimary: '#A78BFA',
    bevelSecondary: '#6C4DFF',
    cornerAccent: '#27C98A',
    filigreeColor: '#8B74E8',
    pedestalBg: '#0B0914',
    hexPrimary: '#6C4DFF',
    hexSecondary: '#4B5563',
    starColor: '#F2B84B',
  },
  premium_black: {
    frameOuterBg: '#0E0E14',
    bevelPrimary: '#D1D5DB',
    bevelSecondary: '#6B7280',
    cornerAccent: '#A78BFA',
    filigreeColor: '#9CA3AF',
    pedestalBg: '#09090D',
    hexPrimary: '#A78BFA',
    hexSecondary: '#52525B',
    starColor: '#F5F5F7',
  },
  tournament_edition: {
    frameOuterBg: '#171513',
    bevelPrimary: '#D4A857',
    bevelSecondary: '#8A6B32',
    cornerAccent: '#16A34A',
    filigreeColor: '#B58F4B',
    pedestalBg: '#0D0C0B',
    hexPrimary: '#22D3EE',
    hexSecondary: '#52525B',
    starColor: '#FACC15',
  },
};

export function computeOverallRating(
  stats?: { pac?: number; sho?: number; pas?: number; dri?: number; def?: number; phy?: number } | null,
  explicitOvr?: number | null
): number {
  if (typeof explicitOvr === 'number' && Number.isFinite(explicitOvr)) {
    return Math.min(999, Math.max(1, Math.round(explicitOvr)));
  }
  if (!stats) return 85;
  const nums = [stats.pac, stats.sho, stats.pas, stats.dri, stats.def, stats.phy].filter(
    (v): v is number => typeof v === 'number' && Number.isFinite(v) && v > 0
  );
  if (nums.length === 0) return 85;
  const mean = nums.reduce((sum, n) => sum + n, 0) / nums.length;
  return Math.min(99, Math.max(50, Math.round(mean)));
}

export function computeStarRating(ovr: number): number {
  if (ovr >= 90) return 5;
  if (ovr >= 82) return 4;
  if (ovr >= 74) return 3;
  if (ovr >= 65) return 2;
  return 1;
}
