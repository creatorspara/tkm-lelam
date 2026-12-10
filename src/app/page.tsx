import { Suspense } from 'react';
import { SiteHeaderServer } from '@/components/layout/SiteHeaderServer';
import { SiteFooter } from '@/components/layout/SiteFooter';
import { createSupabasePublicClient } from '@/lib/supabase/public';
import { HomeShowcase, type HomeTournamentPreview } from '@/components/home/HomeShowcase';

async function HomeWithData() {
  let publishedTournaments: HomeTournamentPreview[] = [];
  const supabase = createSupabasePublicClient();
  if (supabase) {
    const { data } = await supabase
      .from('tournaments')
      .select('id, slug, name, season, venue, status')
      .eq('publication_status', 'published')
      .neq('status', 'suspended')
      .order('created_at', { ascending: false })
      .limit(6);
    publishedTournaments = (data as HomeTournamentPreview[]) ?? [];
  }

  return <HomeShowcase publishedTournaments={publishedTournaments} />;
}

export default function HomePage() {
  return (
    <div className="flex min-h-screen flex-col bg-[#0A0A0F]">
      <SiteHeaderServer />
      <main id="main-content" className="flex-1">
        <Suspense fallback={<HomeShowcase publishedTournaments={[]} />}>
          <HomeWithData />
        </Suspense>
      </main>
      <SiteFooter />
    </div>
  );
}
