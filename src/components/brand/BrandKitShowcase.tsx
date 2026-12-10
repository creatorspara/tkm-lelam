'use client';

import * as React from 'react';
import { motion } from 'motion/react';
import { Copy, Check, Gavel, Shield, Timer, Users, CreditCard, TrendingUp, Network, Shirt } from 'lucide-react';
import {
  PRODUCT_BRAND,
  DEVELOPER_BRAND,
  COLOR_SWATCHES,
  TYPOGRAPHY_SCALE,
  PLAYER_CARD_THEMES,
  type PlayerCardThemeId,
} from '@/brand/tokens';
import { staggerContainer, fadeUpItem } from '@/brand/motion';
import { TkmLelamLogo } from '@/components/brand/TkmLelamLogo';
import { EquipoKromiumLogo } from '@/components/brand/EquipoKromiumLogo';
import { PitchGeometryBackdrop, DynamicChevronBackdrop } from '@/components/brand/Patterns';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { PlayerCard } from '@/components/cards/PlayerCard';
import { useToast } from '@/components/ui/Toast';

const ICONOGRAPHY_SET = [
  { label: 'Pitch / Venue', icon: Shield },
  { label: 'Live Auction', icon: Gavel },
  { label: 'Countdown Timer', icon: Timer },
  { label: 'Squad Roster', icon: Users },
  { label: 'Player Card', icon: CreditCard },
  { label: 'Purse & Valuation', icon: TrendingUp },
  { label: 'Tournament Structure', icon: Network },
  { label: 'Team Kit', icon: Shirt },
];

export function BrandKitShowcase() {
  const { pushToast } = useToast();
  const [copiedHex, setCopiedHex] = React.useState<string | null>(null);
  const [previewTheme, setPreviewTheme] = React.useState<PlayerCardThemeId>('classic_purple');

  const copyColor = async (hex: string, name: string) => {
    try {
      await navigator.clipboard.writeText(hex);
      setCopiedHex(hex);
      pushToast({
        tone: 'success',
        title: `Copied ${name}`,
        description: `${hex} copied to clipboard.`,
      });
      setTimeout(() => setCopiedHex(null), 1600);
    } catch {
      pushToast({
        tone: 'info',
        title: name,
        description: `Token value: ${hex}`,
      });
    }
  };

  return (
    <motion.div
      variants={staggerContainer}
      initial="hidden"
      animate="visible"
      className="mx-auto max-w-7xl space-y-12 px-4 py-10 sm:px-6 lg:px-8"
    >
      {/* Header Banner */}
      <motion.section
        variants={fadeUpItem}
        className="relative overflow-hidden rounded-2xl border border-[#292936] bg-[#12121A] p-8 sm:p-10"
      >
        <PitchGeometryBackdrop className="absolute inset-0 h-full w-full" />
        <div className="relative z-10 flex flex-col justify-between gap-8 lg:flex-row lg:items-center">
          <div className="space-y-4">
            <Badge variant="purple">Official Dual-Brand System</Badge>
            <TkmLelamLogo variant="primary" size="xl" showTagline />
            <p className="max-w-2xl text-sm leading-relaxed text-[#9292A3]">
              <strong className="text-[#F5F5F7]">{PRODUCT_BRAND.name}</strong> (<span className="font-malayalam">{PRODUCT_BRAND.malayalamName}</span>) is the primary product identity governing every tournament workspace, player card, and live auction room. Built by <strong className="text-[#F5F5F7]">{DEVELOPER_BRAND.name}</strong>.
            </p>
            <div className="flex flex-wrap items-center gap-4 pt-1">
              <span className="text-xs font-semibold tracking-[0.14em] text-[#D1C4FF] uppercase">
                {PRODUCT_BRAND.tagline}
              </span>
              <span className="text-[#292936]">•</span>
              <span className="font-malayalam text-sm font-semibold text-[#A78BFA]">
                {PRODUCT_BRAND.malayalamExpression}
              </span>
            </div>
          </div>

          <div className="rounded-xl border border-[#292936] bg-[#0A0A0F]/90 p-5 lg:w-80 space-y-3">
            <span className="block text-[10px] font-semibold uppercase tracking-[0.16em] text-[#A78BFA]">
              {PRODUCT_BRAND.developerCredit}
            </span>
            <EquipoKromiumLogo variant="horizontal" size="md" showTagline />
            <p className="text-xs text-[#9292A3] leading-relaxed">
              {DEVELOPER_BRAND.description}
            </p>
          </div>
        </div>
      </motion.section>

      {/* Logo Variations */}
      <motion.section variants={fadeUpItem} className="space-y-4">
        <div>
          <h2 className="text-xl font-bold text-[#F5F5F7]">1. Logo Identity &amp; Variations</h2>
          <p className="text-xs text-[#9292A3]">
            Independent geometric T-K-M shield crest, distinct from Equipo Kromium&apos;s slanted K mark.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <Card>
            <CardHeader>
              <CardTitle>Primary Horizontal</CardTitle>
              <Badge variant="purple">Dark Surface</Badge>
            </CardHeader>
            <CardContent className="flex h-28 items-center justify-center bg-[#0A0A0F]/60">
              <TkmLelamLogo variant="primary" size="lg" />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Malayalam Lockup</CardTitle>
              <Badge variant="purple">Cultural</Badge>
            </CardHeader>
            <CardContent className="flex h-28 items-center justify-center bg-[#0A0A0F]/60">
              <TkmLelamLogo variant="malayalam-lockup" size="lg" />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Compact Monogram &amp; App Icon</CardTitle>
              <Badge>Iconography</Badge>
            </CardHeader>
            <CardContent className="flex h-28 items-center justify-center gap-6 bg-[#0A0A0F]/60">
              <TkmLelamLogo variant="monogram" size="lg" />
              <TkmLelamLogo variant="app-icon" size="lg" />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Monochrome White</CardTitle>
              <Badge>High Contrast</Badge>
            </CardHeader>
            <CardContent className="flex h-28 items-center justify-center bg-[#0A0A0F]/60">
              <TkmLelamLogo variant="primary" tone="white" size="md" />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Purple Brand Lockup</CardTitle>
              <Badge variant="purple">Accent</Badge>
            </CardHeader>
            <CardContent className="flex h-28 items-center justify-center bg-[#0A0A0F]/60">
              <TkmLelamLogo variant="primary" tone="purple" size="md" />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Light Surface Lockup</CardTitle>
              <Badge>Print / Docs</Badge>
            </CardHeader>
            <CardContent className="flex h-28 items-center justify-center rounded-b-xl bg-[#F5F5F7]">
              <TkmLelamLogo variant="primary" tone="dark" size="md" />
            </CardContent>
          </Card>
        </div>
      </motion.section>

      {/* Color System */}
      <motion.section variants={fadeUpItem} className="space-y-4">
        <div>
          <h2 className="text-xl font-bold text-[#F5F5F7]">2. Product Colour System</h2>
          <p className="text-xs text-[#9292A3]">
            Click any swatch to copy its hex token. Engineered for WCAG 2.2 AA legibility on dark surfaces.
          </p>
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {COLOR_SWATCHES.map((swatch) => (
            <button
              key={swatch.token}
              type="button"
              onClick={() => copyColor(swatch.hex, swatch.name)}
              className="group flex flex-col overflow-hidden rounded-xl border border-[#292936] bg-[#12121A] text-left transition-colors hover:border-[#6C4DFF]/60 cursor-pointer"
            >
              <div
                className="h-16 w-full border-b border-[#292936]"
                style={{ backgroundColor: swatch.hex }}
              />
              <div className="p-3.5 space-y-1">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-[#F5F5F7]">{swatch.name}</span>
                  <span className="inline-flex items-center gap-1 font-mono text-[11px] text-[#D1C4FF]">
                    {swatch.hex}
                    {copiedHex === swatch.hex ? (
                      <Check className="h-3 w-3 text-[#27C98A]" />
                    ) : (
                      <Copy className="h-3 w-3 opacity-50 group-hover:opacity-100" />
                    )}
                  </span>
                </div>
                <p className="text-[11px] text-[#9292A3]">{swatch.usage}</p>
              </div>
            </button>
          ))}
        </div>
      </motion.section>

      {/* Typography & Patterns */}
      <motion.section variants={fadeUpItem} className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-7">
          <CardHeader>
            <div>
              <CardTitle>3. Typography System</CardTitle>
              <CardDescription>Sora (primary geometric UI) + Noto Sans Malayalam (selective cultural accent).</CardDescription>
            </div>
          </CardHeader>
          <CardContent className="divide-y divide-[#292936]/70">
            {TYPOGRAPHY_SCALE.map((row) => (
              <div key={row.role} className="py-3 first:pt-0 last:pb-0 space-y-1">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="font-semibold text-[#A78BFA] uppercase tracking-wider">{row.role}</span>
                  <span className="font-mono text-[#9292A3]">{row.font} · {row.spec}</span>
                </div>
                <p
                  className={
                    row.font === 'Noto Sans Malayalam'
                      ? 'font-malayalam text-lg font-semibold text-[#F5F5F7]'
                      : row.role === 'Display'
                        ? 'text-xl font-bold tracking-tight text-[#F5F5F7]'
                        : row.role === 'Numeric / Purse'
                          ? 'text-2xl font-bold tabular-nums text-[#F5F5F7]'
                          : 'text-sm text-[#F5F5F7]'
                  }
                >
                  {row.sample}
                </p>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card className="lg:col-span-5">
          <CardHeader>
            <div>
              <CardTitle>4. Graphic Language &amp; Iconography</CardTitle>
              <CardDescription>Pitch geometry, chevron patterns, and minimal functional icons.</CardDescription>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div className="relative h-28 overflow-hidden rounded-xl border border-[#292936] bg-[#0A0A0F] p-3">
                <PitchGeometryBackdrop className="absolute inset-0 h-full w-full opacity-60" />
                <span className="relative z-10 text-[10px] font-semibold uppercase tracking-wider text-[#D1C4FF]">
                  Pitch Geometry
                </span>
              </div>
              <div className="relative h-28 overflow-hidden rounded-xl border border-[#292936] bg-[#0A0A0F] p-3">
                <DynamicChevronBackdrop className="absolute inset-0 h-full w-full opacity-70" />
                <span className="relative z-10 text-[10px] font-semibold uppercase tracking-wider text-[#D1C4FF]">
                  Dynamic Chevron
                </span>
              </div>
            </div>
            <div className="grid grid-cols-4 gap-2">
              {ICONOGRAPHY_SET.map(({ label, icon: Icon }) => (
                <div
                  key={label}
                  className="flex flex-col items-center justify-center gap-1.5 rounded-lg border border-[#292936] bg-[#0A0A0F]/60 p-2.5 text-center"
                >
                  <Icon className="h-4 w-4 text-[#A78BFA]" />
                  <span className="text-[10px] text-[#9292A3] leading-tight">{label}</span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </motion.section>

      {/* Player Card Themes */}
      <motion.section variants={fadeUpItem} className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-xl font-bold text-[#F5F5F7]">5. Football Player Card System</h2>
            <p className="text-xs text-[#9292A3]">
              Three original TKM LELAM themes generated automatically upon player registration.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {(Object.keys(PLAYER_CARD_THEMES) as PlayerCardThemeId[]).map((themeId) => (
              <Button
                key={themeId}
                size="sm"
                variant={previewTheme === themeId ? 'primary' : 'secondary'}
                onClick={() => setPreviewTheme(themeId)}
              >
                {PLAYER_CARD_THEMES[themeId].label}
              </Button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-6 md:grid-cols-3 justify-items-center rounded-2xl border border-[#292936] bg-[#12121A] p-6">
          {(Object.keys(PLAYER_CARD_THEMES) as PlayerCardThemeId[]).map((themeId) => (
            <div key={themeId} className="flex flex-col items-center gap-3">
              <PlayerCard
                theme={themeId}
                player={{
                  id: `sample-${themeId}`,
                  fullName: themeId === 'classic_purple' ? 'N. Abhilash' : themeId === 'premium_black' ? 'S. Rahul' : 'A. Farhan',
                  department: themeId === 'classic_purple' ? 'MECH' : themeId === 'premium_black' ? 'CSE' : 'ECE',
                  academicYear: 'S7 B.Tech',
                  jerseyNumber: themeId === 'classic_purple' ? 11 : themeId === 'premium_black' ? 10 : 7,
                  position: themeId === 'classic_purple' ? 'FWD' : themeId === 'premium_black' ? 'MID' : 'GK',
                  basePrice: 12000,
                  soldPrice: themeId === previewTheme ? 42500 : undefined,
                  soldTeamName: themeId === previewTheme ? 'Mech Warriors FC' : undefined,
                  status: themeId === previewTheme ? 'sold' : 'in_pool',
                  tournamentName: 'TKM Super Cup 2026',
                  stats: { pac: 89, sho: 84, dri: 85, phy: 78 },
                }}
              />
              <span className="text-xs font-medium text-[#9292A3]">
                {PLAYER_CARD_THEMES[themeId].label}
              </span>
            </div>
          ))}
        </div>
      </motion.section>
    </motion.div>
  );
}
