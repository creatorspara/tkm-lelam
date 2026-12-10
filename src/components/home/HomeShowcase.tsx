'use client';

import * as React from 'react';
import Link from 'next/link';
import { motion } from 'motion/react';
import {
  Gavel,
  Trophy,
  KeyRound,
  ShieldCheck,
  CreditCard,
  Radio,
  ArrowRight,
  Users,
} from 'lucide-react';
import { PRODUCT_BRAND, PLAYER_CARD_THEMES, type PlayerCardThemeId } from '@/brand/tokens';
import { staggerContainer, fadeUpItem, cardReveal } from '@/brand/motion';
import { TkmLelamLogo } from '@/components/brand/TkmLelamLogo';
import { PitchGeometryBackdrop } from '@/components/brand/Patterns';
import { PlayerCard } from '@/components/cards/PlayerCard';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';

export interface HomeTournamentPreview {
  id: string;
  slug: string;
  name: string;
  season: string;
  venue: string | null;
  status: string;
}

export function HomeShowcase({
  publishedTournaments,
}: {
  publishedTournaments: HomeTournamentPreview[];
}) {
  const [cardTheme, setCardTheme] = React.useState<PlayerCardThemeId>('classic_purple');

  return (
    <motion.div
      variants={staggerContainer}
      initial="hidden"
      animate="visible"
      className="space-y-20 pb-16"
    >
      {/* HERO SECTION */}
      <section className="relative overflow-hidden border-b border-[#292936] bg-[#0A0A0F]">
        <PitchGeometryBackdrop className="absolute inset-0 h-full w-full opacity-35" />
        <div className="relative z-10 mx-auto grid max-w-7xl grid-cols-1 items-center gap-12 px-4 py-14 sm:px-6 lg:grid-cols-12 lg:px-8 lg:py-20">
          <motion.div variants={fadeUpItem} className="space-y-6 lg:col-span-7">
            <div className="flex flex-wrap items-center gap-3">
              <Badge variant="purple">TKM College of Engineering</Badge>
              <span className="font-malayalam text-sm font-semibold text-[#D1C4FF]">
                {PRODUCT_BRAND.malayalamExpression}
              </span>
            </div>

            <TkmLelamLogo variant="primary" size="lg" />

            <h1 className="text-4xl font-extrabold tracking-[-0.03em] text-[#F5F5F7] sm:text-5xl lg:text-6xl leading-[1.06]">
              {PRODUCT_BRAND.tagline}
            </h1>

            <p className="max-w-xl text-sm leading-relaxed text-[#9292A3] sm:text-base">
              {PRODUCT_BRAND.name} (<span className="font-malayalam">{PRODUCT_BRAND.malayalamName}</span>) is a centralized, multi-tournament football auction platform — featuring single-use team join codes, automated sports player cards, and atomic real-time bidding.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <Link href="/tournaments">
                <Button size="lg" rightIcon={<ArrowRight className="h-4 w-4" />}>
                  Browse Tournaments
                </Button>
              </Link>
              <Link href="/join">
                <Button size="lg" variant="secondary" leftIcon={<KeyRound className="h-4 w-4" />}>
                  Claim Team with Code
                </Button>
              </Link>
              <Link href="/dashboard">
                <Button size="lg" variant="outline">
                  Open Workspace
                </Button>
              </Link>
            </div>

            <p className="pt-2 text-[11px] font-semibold tracking-[0.14em] text-[#6B6B7D] uppercase">
              {PRODUCT_BRAND.developerCredit}
            </p>
          </motion.div>

          {/* Interactive Product Preview Column */}
          <motion.div
            variants={cardReveal}
            className="flex flex-col items-center gap-4 lg:col-span-5"
          >
            <PlayerCard
              theme={cardTheme}
              size="md"
              player={{
                id: 'hero-preview',
                fullName: 'S. Rahul',
                department: 'CSE',
                academicYear: 'S7 B.Tech',
                jerseyNumber: 10,
                position: 'MID',
                basePrice: 10000,
                soldPrice: 42500,
                soldTeamName: 'Mech Warriors FC',
                status: 'sold',
                tournamentName: 'TKM Super Cup 2026',
                stats: { pac: 86, sho: 82, dri: 88, phy: 75 },
              }}
            />
            <div className="flex flex-wrap justify-center gap-1.5">
              {(Object.keys(PLAYER_CARD_THEMES) as PlayerCardThemeId[]).map((themeId) => (
                <button
                  key={themeId}
                  type="button"
                  onClick={() => setCardTheme(themeId)}
                  className={
                    cardTheme === themeId
                      ? 'rounded-full border border-[#6C4DFF] bg-[#6C4DFF]/20 px-3 py-1 text-[11px] font-semibold text-[#F5F5F7] cursor-pointer'
                      : 'rounded-full border border-[#292936] bg-[#12121A] px-3 py-1 text-[11px] text-[#9292A3] hover:text-[#F5F5F7] cursor-pointer'
                  }
                >
                  {PLAYER_CARD_THEMES[themeId].label}
                </button>
              ))}
            </div>
          </motion.div>
        </div>
      </section>

      {/* PUBLISHED TOURNAMENTS SECTION */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <Badge variant="purple">Live &amp; Upcoming</Badge>
            <h2 className="mt-2 text-2xl font-bold text-[#F5F5F7]">
              Active College Tournaments
            </h2>
          </div>
          <Link href="/tournaments" className="text-xs font-semibold text-[#A78BFA] hover:text-[#D1C4FF]">
            View all tournaments →
          </Link>
        </div>

        {publishedTournaments.length > 0 ? (
          <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
            {publishedTournaments.map((t) => (
              <Card key={t.id} interactive>
                <CardHeader>
                  <div>
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-[#A78BFA]">
                      Season {t.season}
                    </span>
                    <CardTitle className="mt-1">{t.name}</CardTitle>
                    <CardDescription>{t.venue ?? 'TKMCE Ground'}</CardDescription>
                  </div>
                  <Badge variant="success">{t.status}</Badge>
                </CardHeader>
                <CardContent className="flex items-center gap-2 pt-4">
                  <Link href={`/tournaments/${t.slug}`} className="flex-1">
                    <Button variant="secondary" size="sm" className="w-full">
                      Details
                    </Button>
                  </Link>
                  <Link href={`/tournaments/${t.slug}/live`}>
                    <Button size="sm" leftIcon={<Radio className="h-3.5 w-3.5" />}>
                      Live
                    </Button>
                  </Link>
                </CardContent>
              </Card>
            ))}
          </div>
        ) : (
          <Card className="border-dashed border-[#292936] bg-[#12121A]/70">
            <CardContent className="flex flex-col items-center justify-between gap-4 p-6 sm:flex-row">
              <div className="flex items-center gap-4">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#6C4DFF]/15 text-[#A78BFA]">
                  <Trophy className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-sm font-semibold text-[#F5F5F7]">
                    Ready for your first tournament launch
                  </h3>
                  <p className="text-xs text-[#9292A3]">
                    No published tournaments found in the connected database yet. Create and publish one from the Super Admin Console.
                  </p>
                </div>
              </div>
              <Link href="/admin">
                <Button size="sm">Open Super Admin</Button>
              </Link>
            </CardContent>
          </Card>
        )}
      </section>

      {/* ROLE WORKFLOWS GRID */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 space-y-6">
        <div>
          <Badge variant="purple">4-Role Architecture</Badge>
          <h2 className="mt-2 text-2xl font-bold text-[#F5F5F7]">
            Built for Every Stakeholder on Matchday
          </h2>
        </div>

        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-4">
          {[
            {
              icon: ShieldCheck,
              role: 'Super Admin',
              href: '/admin',
              desc: 'Create isolated tournaments, delegate Tournament Admins, monitor audit logs, and configure global defaults.',
            },
            {
              icon: Gavel,
              role: 'Tournament Admin',
              href: '/dashboard',
              desc: 'Register teams & players, issue single-use join codes, generate PNG cards, and run the live auctioneer desk.',
            },
            {
              icon: Users,
              role: 'Team Owner',
              href: '/join',
              desc: 'Claim your franchise with a cryptographic code, track purse limits, and place one-tap mobile bids.',
            },
            {
              icon: CreditCard,
              role: 'Public Viewer',
              href: '/tournaments',
              desc: 'Watch real-time bidding on mobile or auditorium projectors with instant SOLD/UNSOLD reveals.',
            },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <Card key={item.role} interactive>
                <CardHeader>
                  <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#6C4DFF]/15 text-[#A78BFA]">
                    <Icon className="h-4 w-4" />
                  </div>
                  <CardTitle>{item.role}</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <p className="text-xs leading-relaxed text-[#9292A3]">{item.desc}</p>
                  <Link href={item.href} className="inline-flex items-center gap-1 text-xs font-semibold text-[#D1C4FF] hover:underline">
                    Open portal <ArrowRight className="h-3 w-3" />
                  </Link>
                </CardContent>
              </Card>
            );
          })}
        </div>
      </section>
    </motion.div>
  );
}
