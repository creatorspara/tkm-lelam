import { Suspense } from 'react';
import Link from 'next/link';
import { Radio, Users, CreditCard, UserPlus } from 'lucide-react';
import { SiteHeaderServer } from '@/components/layout/SiteHeaderServer';
import { SiteFooter } from '@/components/layout/SiteFooter';
import { createSupabasePublicClient } from '@/lib/supabase/public';
import { PlayerCard } from '@/components/cards/PlayerCard';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { EmptyState, Skeleton } from '@/components/ui/States';
import { formatCurrencyINR } from '@/lib/utils';

async function TournamentDetailLoader({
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
        description="Configure Supabase environment variables to view tournament rosters and results."
      />
    );
  }

  const { data: tournament } = await supabase
    .from('tournaments')
    .select('id, slug, name, season, description, venue, max_squad_size, registration_status, publication_status, status')
    .eq('slug', slug)
    .maybeSingle();

  if (!tournament || tournament.publication_status !== 'published' || tournament.status === 'suspended') {
    return (
      <EmptyState
        title="Tournament Not Published"
        description="This tournament is private, archived, or suspended."
        action={<Link href="/tournaments"><Button variant="secondary">All Tournaments</Button></Link>}
      />
    );
  }

  const [{ data: teams }, { data: players }, { data: auction }] = await Promise.all([
    supabase
      .from('teams')
      .select('id, name, short_code, primary_color, max_squad_size')
      .eq('tournament_id', tournament.id)
      .order('name'),
    supabase
      .from('players')
      .select('id, full_name, department, academic_year, jersey_number, position, base_price, sold_price, sold_to_team_id, auction_status, photo_cutout_url, photo_original_url, stats')
      .eq('tournament_id', tournament.id)
      .order('full_name'),
    supabase.from('auctions').select('status').eq('tournament_id', tournament.id).maybeSingle(),
  ]);

  const teamMap = new Map((teams ?? []).map((t) => [t.id, t]));

  return (
    <div className="space-y-10">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#292936] pb-6">
        <div className="space-y-1.5">
          <div className="flex items-center gap-2">
            <Badge variant="purple">Season {tournament.season}</Badge>
            <Badge variant={auction?.status === 'live' ? 'live' : 'default'}>
              {auction?.status ?? 'not_started'}
            </Badge>
          </div>
          <h1 className="text-3xl font-bold text-[#F5F5F7]">{tournament.name}</h1>
          <p className="max-w-2xl text-sm text-[#9292A3]">
            {tournament.description || 'Official TKM LELAM tournament & auction.'}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {tournament.registration_status === 'open' && (
            <Link href={`/tournaments/${tournament.slug}/register`}>
              <Button size="lg" variant="secondary" leftIcon={<UserPlus className="h-4 w-4" />}>
                Register as Player
              </Button>
            </Link>
          )}
          <Link href={`/tournaments/${tournament.slug}/live`}>
            <Button size="lg" leftIcon={<Radio className="h-4 w-4" />}>
              Watch Live Auction
            </Button>
          </Link>
        </div>
      </div>

      {/* Franchises */}
      <section className="space-y-4">
        <h2 className="flex items-center gap-2 text-lg font-bold text-[#F5F5F7]">
          <Users className="h-5 w-5 text-[#A78BFA]" />
          Registered Franchises ({teams?.length ?? 0})
        </h2>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {(teams ?? []).map((tm) => {
            const roster = (players ?? []).filter((p) => p.sold_to_team_id === tm.id);
            return (
              <Card key={tm.id}>
                <CardHeader>
                  <div className="flex items-center gap-3">
                    <span
                      className="flex h-9 w-9 items-center justify-center rounded-lg text-xs font-bold text-white"
                      style={{ backgroundColor: tm.primary_color }}
                    >
                      {tm.short_code}
                    </span>
                    <CardTitle className="text-sm">{tm.name}</CardTitle>
                  </div>
                </CardHeader>
                <CardContent className="text-xs text-[#9292A3] space-y-1">
                  <p>
                    Signed: <strong className="text-[#F5F5F7]">{roster.length}</strong> / {tm.max_squad_size}
                  </p>
                  {roster.slice(0, 3).map((r) => (
                    <p key={r.id} className="truncate text-[#D1C4FF]">
                      • {r.full_name} ({formatCurrencyINR(r.sold_price)})
                    </p>
                  ))}
                </CardContent>
              </Card>
            );
          })}
        </div>
      </section>

      {/* Player Cards */}
      <section className="space-y-4">
        <h2 className="flex items-center gap-2 text-lg font-bold text-[#F5F5F7]">
          <CreditCard className="h-5 w-5 text-[#A78BFA]" />
          Player Pool ({players?.length ?? 0})
        </h2>
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4 justify-items-center">
          {(players ?? []).map((p) => {
            const tm = p.sold_to_team_id ? teamMap.get(p.sold_to_team_id) : null;
            return (
              <PlayerCard
                key={p.id}
                size="sm"
                theme="classic_purple"
                player={{
                  id: p.id,
                  fullName: p.full_name,
                  department: p.department,
                  academicYear: p.academic_year,
                  jerseyNumber: p.jersey_number,
                  position: p.position,
                  basePrice: p.base_price,
                  soldPrice: p.sold_price,
                  soldTeamName: tm?.name,
                  photoUrl: p.photo_cutout_url || p.photo_original_url,
                  stats: p.stats as Record<string, number> | null,
                  tournamentName: tournament.name,
                  status: p.auction_status,
                }}
              />
            );
          })}
        </div>
      </section>
    </div>
  );
}

export default function TournamentPublicDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  return (
    <div className="flex min-h-screen flex-col bg-[#0A0A0F]">
      <SiteHeaderServer />
      <main id="main-content" className="mx-auto w-full max-w-7xl flex-1 px-4 py-10 sm:px-6 lg:px-8">
        <Suspense fallback={<Skeleton className="h-[460px] w-full" />}>
          <TournamentDetailLoader params={params} />
        </Suspense>
      </main>
      <SiteFooter />
    </div>
  );
}
