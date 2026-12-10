import { Suspense } from 'react';
import Link from 'next/link';
import { Trophy, Radio, ArrowRight, Calendar, MapPin, UserPlus } from 'lucide-react';
import { SiteHeaderServer } from '@/components/layout/SiteHeaderServer';
import { SiteFooter } from '@/components/layout/SiteFooter';
import { createSupabasePublicClient } from '@/lib/supabase/public';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { EmptyState, Skeleton } from '@/components/ui/States';

async function TournamentsList() {
  const supabase = createSupabasePublicClient();
  if (!supabase) {
    return (
      <EmptyState
        icon={<Trophy className="h-5 w-5" />}
        title="Connect Supabase to Load Live Tournaments"
        description="Configure NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY in .env.local, then run migrations in supabase/migrations/."
        action={
          <Link href="/brand">
            <Button variant="secondary">Inspect TKM LELAM Brand Kit</Button>
          </Link>
        }
      />
    );
  }

  const { data: tournaments } = await supabase
    .from('tournaments')
    .select('id, slug, name, season, description, venue, auction_date, status, registration_status, publication_status')
    .eq('publication_status', 'published')
    .neq('status', 'suspended')
    .order('created_at', { ascending: false });

  if (!tournaments || tournaments.length === 0) {
    return (
      <EmptyState
        icon={<Trophy className="h-5 w-5" />}
        title="No Published Tournaments Yet"
        description="Super Admins can create and publish tournaments from the Super Admin Console."
        action={
          <Link href="/admin">
            <Button>Open Super Admin Console</Button>
          </Link>
        }
      />
    );
  }

  return (
    <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
      {tournaments.map((t) => (
        <Card key={t.id} interactive className="flex flex-col justify-between">
          <CardHeader>
            <div>
              <span className="text-[11px] font-semibold uppercase tracking-wider text-[#A78BFA]">
                Season {t.season}
              </span>
              <CardTitle className="mt-1 text-lg">{t.name}</CardTitle>
              <CardDescription className="line-clamp-2 mt-1">
                {t.description || 'Official TKM LELAM football tournament & auction.'}
              </CardDescription>
            </div>
            <Badge variant={t.status === 'active' ? 'success' : 'default'}>{t.status}</Badge>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-1.5 text-xs text-[#9292A3]">
              {t.venue && (
                <p className="flex items-center gap-2">
                  <MapPin className="h-3.5 w-3.5 text-[#A78BFA]" />
                  {t.venue}
                </p>
              )}
              {t.auction_date && (
                <p className="flex items-center gap-2">
                  <Calendar className="h-3.5 w-3.5 text-[#A78BFA]" />
                  {new Date(t.auction_date).toLocaleDateString()}
                </p>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-2 pt-2">
              <Link href={`/tournaments/${t.slug}`} className="flex-1">
                <Button variant="secondary" size="sm" className="w-full" rightIcon={<ArrowRight className="h-3.5 w-3.5" />}>
                  Overview
                </Button>
              </Link>
              {t.registration_status === 'open' && (
                <Link href={`/tournaments/${t.slug}/register`}>
                  <Button variant="outline" size="sm" leftIcon={<UserPlus className="h-3.5 w-3.5" />}>
                    Register
                  </Button>
                </Link>
              )}
              <Link href={`/tournaments/${t.slug}/live`}>
                <Button variant="primary" size="sm" leftIcon={<Radio className="h-3.5 w-3.5" />}>
                  Live
                </Button>
              </Link>
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}

export default function TournamentsDirectoryPage() {
  return (
    <div className="flex min-h-screen flex-col bg-[#0A0A0F]">
      <SiteHeaderServer />
      <main id="main-content" className="mx-auto w-full max-w-7xl flex-1 space-y-8 px-4 py-10 sm:px-6 lg:px-8">
        <div className="space-y-2 border-b border-[#292936] pb-6">
          <Badge variant="purple">Multi-Tournament Platform</Badge>
          <h1 className="text-3xl font-bold tracking-tight text-[#F5F5F7]">
            Published Tournaments
          </h1>
          <p className="text-sm text-[#9292A3]">
            Browse active football auctions, team rosters, and public live auction rooms across TKM College of Engineering.
          </p>
        </div>
        <Suspense fallback={<Skeleton className="h-64 w-full" />}>
          <TournamentsList />
        </Suspense>
      </main>
      <SiteFooter />
    </div>
  );
}
