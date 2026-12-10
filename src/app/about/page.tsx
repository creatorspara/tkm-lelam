import Link from 'next/link';
import { Code2, ShieldCheck, Layers, Zap } from 'lucide-react';
import { SiteHeaderServer } from '@/components/layout/SiteHeaderServer';
import { SiteFooter } from '@/components/layout/SiteFooter';
import { TkmLelamLogo } from '@/components/brand/TkmLelamLogo';
import { EquipoKromiumLogo } from '@/components/brand/EquipoKromiumLogo';
import { DynamicChevronBackdrop } from '@/components/brand/Patterns';
import { PRODUCT_BRAND, DEVELOPER_BRAND } from '@/brand/tokens';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';

export default function AboutPage() {
  return (
    <div className="flex min-h-screen flex-col bg-[#0A0A0F]">
      <SiteHeaderServer />
      <main id="main-content" className="mx-auto w-full max-w-6xl flex-1 space-y-12 px-4 py-12 sm:px-6 lg:px-8">
        {/* Product Overview */}
        <section className="relative overflow-hidden rounded-2xl border border-[#292936] bg-[#12121A] p-8 sm:p-10">
          <DynamicChevronBackdrop className="absolute inset-0 h-full w-full opacity-50" />
          <div className="relative z-10 space-y-5">
            <Badge variant="purple">Platform Overview</Badge>
            <TkmLelamLogo variant="primary" size="xl" showTagline />
            <p className="max-w-3xl text-sm leading-relaxed text-[#9292A3] sm:text-base">
              <strong className="text-[#F5F5F7]">{PRODUCT_BRAND.name}</strong> (<span className="font-malayalam">{PRODUCT_BRAND.malayalamName}</span>) is a real-world multi-tournament football auction and squad management platform engineered for {PRODUCT_BRAND.institution}. It replaces spreadsheets and chaotic manual shout-outs with atomic real-time bidding, one-time cryptographic team invitations, and automatic sports player card generation.
            </p>
            <div className="flex flex-wrap gap-3">
              <Link href="/tournaments">
                <Button>Explore Tournaments</Button>
              </Link>
              <Link href="/brand">
                <Button variant="secondary">View Dual Brand Kit</Button>
              </Link>
            </div>
          </div>
        </section>

        {/* Equipo Kromium Developer Brand Section */}
        <section className="rounded-2xl border border-[#6C4DFF]/40 bg-[#110F1D] p-8 sm:p-10 space-y-6">
          <div className="flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
            <div className="space-y-3">
              <span className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#A78BFA]">
                {PRODUCT_BRAND.developerCredit}
              </span>
              <EquipoKromiumLogo variant="horizontal" size="lg" showTagline />
            </div>
            <Badge variant="purple">{DEVELOPER_BRAND.tagline}</Badge>
          </div>
          <p className="max-w-3xl text-sm leading-relaxed text-[#D1C4FF]/85">
            {DEVELOPER_BRAND.description} Equipo Kromium provides the engineering standards, geometric clarity, and architectural discipline powering TKM LELAM while preserving TKM LELAM&apos;s independent product identity.
          </p>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            {DEVELOPER_BRAND.philosophy.map((item) => (
              <div
                key={item}
                className="rounded-xl border border-[#292936] bg-[#0A0A0F]/80 p-4 text-xs text-[#F5F5F7]"
              >
                {item}
              </div>
            ))}
          </div>
        </section>

        {/* Engineering Pillars */}
        <section className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-4">
          {[
            {
              icon: Zap,
              title: 'Atomic Realtime Bidding',
              desc: 'PostgreSQL row-level locking serializes concurrent bids and deducts purses in a single transaction.',
            },
            {
              icon: ShieldCheck,
              title: 'Zero-Trust Isolation',
              desc: 'Row Level Security isolates every tournament, admin delegation, and single-use SHA-256 join code.',
            },
            {
              icon: Layers,
              title: 'Automated Card Studio',
              desc: 'Configurable background removal + 3 TKM LELAM card themes with high-res PNG export.',
            },
            {
              icon: Code2,
              title: 'Modern Full-Stack',
              desc: 'Next.js App Router, strict TypeScript, Tailwind CSS, Supabase Auth/Realtime/Storage, and Vercel.',
            },
          ].map((pillar) => {
            const Icon = pillar.icon;
            return (
              <Card key={pillar.title}>
                <CardHeader>
                  <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#6C4DFF]/15 text-[#A78BFA]">
                    <Icon className="h-4 w-4" />
                  </div>
                  <CardTitle className="text-sm">{pillar.title}</CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-xs leading-relaxed text-[#9292A3]">{pillar.desc}</p>
                </CardContent>
              </Card>
            );
          })}
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
