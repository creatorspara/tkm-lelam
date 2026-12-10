import { Suspense } from 'react';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { ShieldCheck, Trophy, Users, KeyRound, ArrowRight, Lock } from 'lucide-react';
import { SiteHeaderServer } from '@/components/layout/SiteHeaderServer';
import { SiteFooter } from '@/components/layout/SiteFooter';
import { getAuthSessionContext } from '@/lib/auth/session';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { CreateTournamentModal } from '@/components/tournament/CreateTournamentModal';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { EmptyState, Skeleton } from '@/components/ui/States';
import { formatCurrencyINR } from '@/lib/utils';

async function WorkspaceContent() {
  const session = await getAuthSessionContext();
  if (!session.configured) {
    return (
      <EmptyState
        title="Supabase Configuration Pending"
        description="Configure NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY to access your TKM LELAM workspace."
        action={
          <Link href="/brand">
            <Button variant="secondary">Explore Brand Kit</Button>
          </Link>
        }
      />
    );
  }

  if (!session.user) {
    redirect('/login?next=/dashboard');
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) return null;

  const [{ data: adminLinks }, { data: ownedTeams }] = await Promise.all([
    supabase
      .from('tournament_admins')
      .select('tournament_id, tournaments(id, slug, name, season, status, publication_status)')
      .eq('user_id', session.user.id)
      .eq('is_active', true),
    supabase
      .from('teams')
      .select('id, name, short_code, primary_color, remaining_purse, initial_purse, tournaments(id, slug, name, season)')
      .eq('owner_user_id', session.user.id),
  ]);

  const isSuperAdmin = session.profile?.platform_role === 'super_admin';
  const activeAdminTournaments = (adminLinks ?? []).filter((row) => {
    const t = row.tournaments as unknown as {
      status: string;
      publication_status: string;
    } | null;
    return t && t.status === 'active' && t.publication_status !== 'archived';
  });
  const reachedTournamentLimit = !isSuperAdmin && activeAdminTournaments.length >= 1;

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#292936] pb-6">
        <div>
          <Badge variant="purple">Authenticated Workspace</Badge>
          <h1 className="mt-2 text-2xl font-bold text-[#F5F5F7]">
            Welcome, {session.profile?.full_name || session.user.email}
          </h1>
          <p className="text-xs text-[#9292A3]">{session.user.email}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/settings/security">
            <Button variant="outline" size="sm" leftIcon={<Lock className="h-3.5 w-3.5" />}>
              Security &amp; MFA ({session.aal === 'aal2' ? 'AAL2' : 'AAL1'})
            </Button>
          </Link>
          <Link href="/join">
            <Button variant="secondary" size="sm" leftIcon={<KeyRound className="h-3.5 w-3.5" />}>
              Claim Team Code
            </Button>
          </Link>
        </div>
      </div>

      {/* Super Admin Card */}
      {isSuperAdmin && (
        <Card className="border-[#6C4DFF]/50 bg-[#141225]">
          <CardHeader>
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#6C4DFF] text-white">
                <ShieldCheck className="h-5 w-5" />
              </div>
              <div>
                <CardTitle>Super Admin Moderation Console</CardTitle>
                <CardDescription>
                  Moderate unusual activity, suspend/unpublish flagged tournaments, inspect audit logs, or run an official auction.
                </CardDescription>
              </div>
            </div>
            <Link href="/admin">
              <Button rightIcon={<ArrowRight className="h-4 w-4" />}>
                Open Super Admin
              </Button>
            </Link>
          </CardHeader>
        </Card>
      )}

      {/* Assigned Tournament Admin Workspaces */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold uppercase tracking-[0.1em] text-[#D1C4FF]">
              Tournament Administration
            </h2>
            <p className="text-xs text-[#9292A3]">
              {isSuperAdmin
                ? 'Super Admin account: unlimited official tournaments.'
                : `Active Tournament Quota: ${activeAdminTournaments.length} / 1 at a time`}
            </p>
          </div>
          <CreateTournamentModal
            disabled={reachedTournamentLimit}
            buttonLabel={
              reachedTournamentLimit ? 'Active Limit Reached (1/1)' : 'Create My Tournament'
            }
          />
        </div>
        {reachedTournamentLimit && (
          <div className="rounded-xl border border-[#F2B84B]/40 bg-[#F2B84B]/10 px-4 py-3 text-xs text-[#F2B84B]">
            You currently have 1 active tournament. Mark it Completed or Archived inside its Settings tab before creating another.
          </div>
        )}
        {adminLinks && adminLinks.length > 0 ? (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {adminLinks.map((row) => {
              const t = row.tournaments as unknown as {
                id: string;
                slug: string;
                name: string;
                season: string;
                status: string;
                publication_status: string;
              } | null;
              if (!t) return null;
              return (
                <Card key={t.id} interactive>
                  <CardHeader>
                    <div>
                      <CardTitle className="flex items-center gap-2">
                        <Trophy className="h-4 w-4 text-[#A78BFA]" />
                        {t.name}
                      </CardTitle>
                      <CardDescription>Season {t.season} · {t.publication_status}</CardDescription>
                    </div>
                    <Badge variant={t.status === 'active' ? 'success' : 'warning'}>{t.status}</Badge>
                  </CardHeader>
                  <CardContent className="flex items-center justify-between pt-4">
                    <Link href={`/tournaments/${t.slug}/live`} className="text-xs text-[#9292A3] hover:text-[#F5F5F7]">
                      Public Live View →
                    </Link>
                    <Link href={`/tournament/${t.slug}/admin`}>
                      <Button size="sm">Manage Tournament</Button>
                    </Link>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        ) : (
          <p className="text-xs text-[#9292A3]">
            You are not currently assigned as a Tournament Admin.
          </p>
        )}
      </section>

      {/* Owned Teams */}
      <section className="space-y-3">
        <h2 className="text-sm font-semibold uppercase tracking-[0.1em] text-[#D1C4FF]">
          Your Team Franchises
        </h2>
        {ownedTeams && ownedTeams.length > 0 ? (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {ownedTeams.map((team) => {
              const tr = team.tournaments as unknown as {
                slug: string;
                name: string;
                season: string;
              } | null;
              if (!tr) return null;
              return (
                <Card key={team.id} interactive>
                  <CardHeader>
                    <div className="flex items-center gap-3">
                      <div
                        className="flex h-10 w-10 items-center justify-center rounded-xl text-xs font-bold text-white"
                        style={{ backgroundColor: team.primary_color }}
                      >
                        {team.short_code}
                      </div>
                      <div>
                        <CardTitle>{team.name}</CardTitle>
                        <CardDescription>
                          {tr.name} ({tr.season})
                        </CardDescription>
                      </div>
                    </div>
                    <Badge variant="success">Owner</Badge>
                  </CardHeader>
                  <CardContent className="flex items-center justify-between pt-4">
                    <div>
                      <span className="text-[11px] text-[#9292A3]">Remaining Purse</span>
                      <p className="text-base font-bold tabular-nums text-[#27C98A]">
                        {formatCurrencyINR(team.remaining_purse)}
                      </p>
                    </div>
                    <Link href={`/tournament/${tr.slug}/team`}>
                      <Button size="sm" leftIcon={<Users className="h-3.5 w-3.5" />}>
                        Open Bid Console
                      </Button>
                    </Link>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        ) : (
          <EmptyState
            title="No claimed teams yet"
            description="Have an invitation code from your Tournament Admin? Claim your franchise to enter the live auction."
            action={
              <Link href="/join">
                <Button size="sm" leftIcon={<KeyRound className="h-4 w-4" />}>
                  Enter Join Code
                </Button>
              </Link>
            }
          />
        )}
      </section>
    </div>
  );
}

export default function DashboardPage() {
  return (
    <div className="flex min-h-screen flex-col bg-[#0A0A0F]">
      <SiteHeaderServer />
      <main id="main-content" className="mx-auto w-full max-w-6xl flex-1 px-4 py-10 sm:px-6 lg:px-8">
        <Suspense fallback={<Skeleton className="h-80 w-full" />}>
          <WorkspaceContent />
        </Suspense>
      </main>
      <SiteFooter />
    </div>
  );
}
