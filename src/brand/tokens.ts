export const PRODUCT_BRAND = {
  name: 'TKM LELAM',
  malayalamName: 'TKM ലേലം',
  tagline: 'REGISTER. BID. BUILD YOUR XI.',
  malayalamExpression: 'കളി തുടങ്ങട്ടെ.',
  subtitle: 'Football Auction & Tournament Management',
  developerCredit: 'A PRODUCT BY EQUIPO KROMIUM.',
  institution: 'TKM College of Engineering',
  secondaryTaglines: [
    'Every Team Has a Story. Every Player Has a Price.',
    'One Platform. Multiple Tournaments. Infinite Drama.',
    'Auction. Squad. Glory.',
  ],
} as const;

export const DEVELOPER_BRAND = {
  name: 'Equipo Kromium',
  tagline: 'Build • Open • Share',
  description:
    'A student-led developer team building open source software for a stronger, more open tech community.',
  attribution: 'A PRODUCT BY EQUIPO KROMIUM.',
  philosophy: [
    'Geometric precision & restrained gradients',
    'High-contrast dark interfaces engineered for clarity',
    'Open, maintainable, community-driven software',
  ],
} as const;

export const BRAND_COLORS = {
  // Primary Product & Developer Accent
  primaryPurple: '#6C4DFF',
  primaryPurpleHover: '#7C61FF',
  primaryPurpleActive: '#5B3CE6',
  secondaryPurple: '#A78BFA',
  lavender: '#D1C4FF',

  // Dark Obsidian Surfaces
  deepBackground: '#0A0A0F',
  surface: '#12121A',
  elevatedSurface: '#191923',
  hoverSurface: '#21212E',

  // Borders & Text
  border: '#292936',
  borderSubtle: '#1E1E29',
  primaryWhite: '#F5F5F7',
  mutedText: '#9292A3',
  subtleText: '#6B6B7D',

  // Functional Semantic Colors
  success: '#27C98A',
  successSurface: 'rgba(39, 201, 138, 0.14)',
  warning: '#F2B84B',
  warningSurface: 'rgba(242, 184, 75, 0.14)',
  danger: '#F06464',
  dangerSurface: 'rgba(240, 100, 100, 0.14)',

  // Light Mode Reference (for printable reports & light-surface logo usage)
  lightBackground: '#F5F5F7',
  lightSurface: '#FFFFFF',
  lightInk: '#0A0A0F',
} as const;

export type PlayerCardThemeId =
  | 'classic_purple'
  | 'premium_black'
  | 'tournament_edition';

export interface PlayerCardThemeSpec {
  id: PlayerCardThemeId;
  label: string;
  description: string;
  frameBg: string;
  frameGradient: string;
  accentColor: string;
  secondaryAccent: string;
  borderColor: string;
  textColor: string;
  mutedColor: string;
  badgeBg: string;
}

export const PLAYER_CARD_THEMES: Record<PlayerCardThemeId, PlayerCardThemeSpec> = {
  classic_purple: {
    id: 'classic_purple',
    label: 'Classic Purple',
    description: 'Signature TKM LELAM electric purple crest with deep obsidian contrast.',
    frameBg: '#12121A',
    frameGradient: 'linear-gradient(155deg, #2A1B6E 0%, #12121A 48%, #0A0A0F 100%)',
    accentColor: '#6C4DFF',
    secondaryAccent: '#D1C4FF',
    borderColor: '#6C4DFF',
    textColor: '#F5F5F7',
    mutedColor: '#A78BFA',
    badgeBg: 'rgba(108, 77, 255, 0.22)',
  },
  premium_black: {
    id: 'premium_black',
    label: 'Premium Black',
    description: 'Stealth carbon obsidian finish with platinum borders and restrained lavender edge.',
    frameBg: '#0A0A0F',
    frameGradient: 'linear-gradient(160deg, #1E1E2B 0%, #0D0D14 55%, #06060A 100%)',
    accentColor: '#A78BFA',
    secondaryAccent: '#F5F5F7',
    borderColor: '#3A3A4D',
    textColor: '#F5F5F7',
    mutedColor: '#9292A3',
    badgeBg: 'rgba(245, 245, 247, 0.1)',
  },
  tournament_edition: {
    id: 'tournament_edition',
    label: 'Tournament Edition',
    description: 'Championship gold-amber and purple pitch geometry for marquee tournament lots.',
    frameBg: '#14121D',
    frameGradient: 'linear-gradient(150deg, #2D1F4F 0%, #16141F 52%, #241A10 100%)',
    accentColor: '#F2B84B',
    secondaryAccent: '#D1C4FF',
    borderColor: '#F2B84B',
    textColor: '#F5F5F7',
    mutedColor: '#F2B84B',
    badgeBg: 'rgba(242, 184, 75, 0.16)',
  },
};

export const TYPOGRAPHY_SCALE = [
  { role: 'Display', spec: 'clamp(2.25rem, 4.5vw, 3.75rem) / 700 / -0.03em', font: 'Sora', sample: 'REGISTER. BID. BUILD YOUR XI.' },
  { role: 'Heading 1', spec: '2rem / 700 / -0.025em', font: 'Sora', sample: 'CSE Super Cup 2026' },
  { role: 'Heading 2', spec: '1.5rem / 600 / -0.02em', font: 'Sora', sample: 'Live Auction Console' },
  { role: 'Heading 3', spec: '1.125rem / 600 / -0.015em', font: 'Sora', sample: 'Squad Composition' },
  { role: 'Body', spec: '0.9375rem / 400 / 1.6', font: 'Sora', sample: 'Centralized football auction and tournament management.' },
  { role: 'Numeric / Purse', spec: 'tabular-nums / 700 / -0.02em', font: 'Sora', sample: '₹42,500' },
  { role: 'Malayalam Accent', spec: '1rem - 1.5rem / 600', font: 'Noto Sans Malayalam', sample: 'TKM ലേലം · കളി തുടങ്ങട്ടെ.' },
  { role: 'Metadata / Badge', spec: '0.75rem / 600 / +0.06em uppercase', font: 'Sora', sample: 'LOT #14 · MIDFIELDER' },
] as const;

export const COLOR_SWATCHES = [
  { name: 'Primary Purple', hex: '#6C4DFF', token: '--tkm-purple', usage: 'Primary CTAs, active bid state, crest glow' },
  { name: 'Secondary Purple', hex: '#A78BFA', token: '--tkm-purple-secondary', usage: 'Secondary highlights, active tabs, icons' },
  { name: 'Lavender', hex: '#D1C4FF', token: '--tkm-lavender', usage: 'High-emphasis tags, gradient edges' },
  { name: 'Deep Background', hex: '#0A0A0F', token: '--tkm-bg', usage: 'Primary canvas background' },
  { name: 'Surface', hex: '#12121A', token: '--tkm-surface', usage: 'Cards, panels, navigation bars' },
  { name: 'Elevated Surface', hex: '#191923', token: '--tkm-elevated', usage: 'Modals, dropdowns, active auction panels' },
  { name: 'Border', hex: '#292936', token: '--tkm-border', usage: '1px structural hairlines & dividers' },
  { name: 'Primary White', hex: '#F5F5F7', token: '--tkm-white', usage: 'Primary text & monochrome light logo' },
  { name: 'Muted Text', hex: '#9292A3', token: '--tkm-muted', usage: 'Secondary metadata, labels, timestamps' },
  { name: 'Success', hex: '#27C98A', token: '--tkm-success', usage: 'SOLD badges, valid join codes, purse positive' },
  { name: 'Warning', hex: '#F2B84B', token: '--tkm-warning', usage: 'Countdown urgency, paused state, pending' },
  { name: 'Danger', hex: '#F06464', token: '--tkm-danger', usage: 'UNSOLD state, critical errors, revocation' },
] as const;
