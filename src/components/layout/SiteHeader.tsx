'use client';

import * as React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Menu, X, Gavel, Trophy, KeyRound, ShieldCheck, Palette, LogIn, Sparkles } from 'lucide-react';
import { TkmLelamLogo } from '@/components/brand/TkmLelamLogo';
import { Button } from '@/components/ui/Button';
import { cn } from '@/lib/utils';

const NAV_LINKS = [
  { href: '/tournaments', label: 'Tournaments', icon: Trophy },
  { href: '/card-creator', label: 'Card Creator', icon: Sparkles },
  { href: '/join', label: 'Join Team', icon: KeyRound },
  { href: '/brand', label: 'Brand Kit', icon: Palette },
  { href: '/about', label: 'About', icon: Gavel },
];

function NavLinks({
  platformRole,
}: {
  platformRole?: 'super_admin' | 'user' | null;
}) {
  const pathname = usePathname();
  return (
    <nav aria-label="Main navigation" className="hidden md:flex items-center gap-1">
      {NAV_LINKS.map((item) => {
        const active =
          pathname === item.href ||
          (item.href !== '/' && pathname?.startsWith(item.href));
        return (
          <Link
            key={item.href}
            href={item.href}
            className={cn(
              'rounded-lg px-3.5 py-2 text-xs font-medium transition-colors',
              active
                ? 'bg-[#6C4DFF]/15 text-[#F5F5F7] border border-[#6C4DFF]/35'
                : 'text-[#9292A3] hover:text-[#F5F5F7] hover:bg-[#191923]'
            )}
          >
            {item.label}
          </Link>
        );
      })}
      {platformRole === 'super_admin' && (
        <Link
          href="/admin"
          className={cn(
            'inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors',
            pathname?.startsWith('/admin')
              ? 'bg-[#6C4DFF]/20 text-[#D1C4FF] border border-[#6C4DFF]/45'
              : 'text-[#A78BFA] hover:bg-[#191923]'
          )}
        >
          <ShieldCheck className="h-3.5 w-3.5" />
          Super Admin
        </Link>
      )}
    </nav>
  );
}

export function SiteHeader({
  userEmail,
  platformRole,
  activeTeamPass,
}: {
  userEmail?: string | null;
  platformRole?: 'super_admin' | 'user' | null;
  activeTeamPass?: {
    tournamentSlug: string;
    teamName: string;
    shortCode: string;
  } | null;
}) {
  const [mobileOpen, setMobileOpen] = React.useState(false);

  return (
    <header className="sticky top-0 z-40 border-b border-[#292936]/90 bg-[#0A0A0F]/85 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <Link
          href="/"
          className="inline-flex items-center rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6C4DFF]"
          aria-label="TKM LELAM Home"
        >
          <TkmLelamLogo variant="primary" size="sm" />
        </Link>

        {/* Desktop Nav */}
        <React.Suspense
          fallback={
            <nav aria-label="Main navigation" className="hidden md:flex items-center gap-1">
              {NAV_LINKS.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  className="rounded-lg px-3.5 py-2 text-xs font-medium text-[#9292A3]"
                >
                  {item.label}
                </Link>
              ))}
            </nav>
          }
        >
          <NavLinks platformRole={platformRole} />
        </React.Suspense>

        {/* Right Actions */}
        <div className="hidden md:flex items-center gap-2.5">
          {activeTeamPass && (
            <Link href={`/tournament/${activeTeamPass.tournamentSlug}/team`}>
              <Button variant="success" size="sm">
                Bid: {activeTeamPass.shortCode}
              </Button>
            </Link>
          )}
          {userEmail ? (
            <>
              <Link href="/dashboard">
                <Button variant="secondary" size="sm">
                  Workspace
                </Button>
              </Link>
              <form action="/api/auth/logout" method="post">
                <Button type="submit" variant="ghost" size="sm">
                  Sign out
                </Button>
              </form>
            </>
          ) : (
            <>
              <Link href="/login">
                <Button variant="ghost" size="sm" leftIcon={<LogIn className="h-3.5 w-3.5" />}>
                  Sign in
                </Button>
              </Link>
              <Link href="/join">
                <Button variant="primary" size="sm">
                  Claim Team
                </Button>
              </Link>
            </>
          )}
        </div>

        {/* Mobile Menu Trigger */}
        <button
          type="button"
          onClick={() => setMobileOpen((prev) => !prev)}
          aria-expanded={mobileOpen}
          aria-label="Toggle navigation menu"
          className="md:hidden inline-flex h-10 w-10 items-center justify-center rounded-lg border border-[#292936] bg-[#12121A] text-[#F5F5F7] cursor-pointer"
        >
          {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="md:hidden border-t border-[#292936] bg-[#12121A] px-4 py-4 space-y-2">
          {NAV_LINKS.map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className="flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium text-[#F5F5F7] hover:bg-[#191923]"
              >
                <Icon className="h-4 w-4 text-[#A78BFA]" />
                {item.label}
              </Link>
            );
          })}
          {platformRole === 'super_admin' && (
            <Link
              href="/admin"
              onClick={() => setMobileOpen(false)}
              className="flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-semibold text-[#D1C4FF] hover:bg-[#191923]"
            >
              <ShieldCheck className="h-4 w-4 text-[#6C4DFF]" />
              Super Admin Console
            </Link>
          )}
          <div className="pt-3 border-t border-[#292936] flex flex-col gap-2">
            {activeTeamPass && (
              <Link
                href={`/tournament/${activeTeamPass.tournamentSlug}/team`}
                onClick={() => setMobileOpen(false)}
              >
                <Button variant="success" className="w-full">
                  Open Bidding Desk ({activeTeamPass.teamName})
                </Button>
              </Link>
            )}
            {userEmail ? (
              <>
                <Link href="/dashboard" onClick={() => setMobileOpen(false)}>
                  <Button variant="primary" className="w-full">
                    Open Workspace
                  </Button>
                </Link>
                <form action="/api/auth/logout" method="post">
                  <Button type="submit" variant="outline" className="w-full">
                    Sign out ({userEmail})
                  </Button>
                </form>
              </>
            ) : (
              <>
                <Link href="/join" onClick={() => setMobileOpen(false)}>
                  <Button variant="primary" className="w-full">
                    Claim Team with Code
                  </Button>
                </Link>
                <Link href="/login" onClick={() => setMobileOpen(false)}>
                  <Button variant="outline" className="w-full">
                    Sign in
                  </Button>
                </Link>
              </>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
