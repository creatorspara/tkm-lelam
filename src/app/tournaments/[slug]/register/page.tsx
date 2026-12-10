import { Suspense } from 'react';
import Link from 'next/link';
import { SiteHeaderServer } from '@/components/layout/SiteHeaderServer';
import { SiteFooter } from '@/components/layout/SiteFooter';
import { createSupabasePublicClient } from '@/lib/supabase/public';
import { PlayerSelfRegisterForm } from '@/components/tournament/PlayerSelfRegisterForm';
import { EmptyState, Skeleton } from '@/components/ui/States';
import { Button } from '@/components/ui/Button';

async function RegisterLoader({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const supabase = createSupabasePublicClient();
  if (!supabase) {
    return (
      <EmptyState
        title="Supabase Configuration Required"
        description="Configure Supabase environment variables to load tournament registration."
      />
    );
  }

  const { data: tournament } = await supabase
    .from('tournaments')
    .select('id, slug, name, season, venue, base_price_default, registration_status, publication_status, status')
    .eq('slug', slug)
    .maybeSingle();

  if (!tournament || tournament.publication_status !== 'published' || tournament.status !== 'active') {
    return (
      <EmptyState
        title="Tournament Not Available"
        description="This tournament is not published or is currently inactive."
        action={
          <Link href="/tournaments">
            <Button variant="secondary">Browse Tournaments</Button>
          </Link>
        }
      />
    );
  }

  if (tournament.registration_status !== 'open') {
    return (
      <EmptyState
        title="Player Registration Closed"
        description={`Registration for ${tournament.name} is currently marked as "${tournament.registration_status}".`}
        action={
          <Link href={`/tournaments/${tournament.slug}`}>
            <Button variant="secondary">View Tournament Overview</Button>
          </Link>
        }
      />
    );
  }

  return <PlayerSelfRegisterForm tournament={tournament} />;
}

export default function PlayerSelfRegisterPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  return (
    <div className="flex min-h-screen flex-col bg-[#0A0A0F]">
      <SiteHeaderServer />
      <main id="main-content" className="mx-auto w-full max-w-6xl flex-1 px-4 py-10 sm:px-6 lg:px-8 bg-pitch-geometry">
        <Suspense fallback={<Skeleton className="h-[540px] w-full" />}>
          <RegisterLoader params={params} />
        </Suspense>
      </main>
      <SiteFooter />
    </div>
  );
}
