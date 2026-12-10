import { Suspense } from 'react';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { SiteHeaderServer } from '@/components/layout/SiteHeaderServer';
import { SiteFooter } from '@/components/layout/SiteFooter';
import { getAuthSessionContext } from '@/lib/auth/session';
import { createSupabasePrivilegedClient } from '@/lib/supabase/admin';
import { getBgRemovalConfig } from '@/lib/env';
import { SuperAdminConsole, type AdminAssignmentItem } from '@/components/admin/SuperAdminConsole';
import { EmptyState, Skeleton } from '@/components/ui/States';
import { Button } from '@/components/ui/Button';
import type { TournamentRow, ProfileRow, AuditLogRow } from '@/types/database';

async function SuperAdminContent() {
  const session = await getAuthSessionContext();
  if (!session.configured) {
    return (
      <EmptyState
        title="Supabase Configuration Required"
        description="Configure Supabase environment variables to load the Super Admin Control Plane."
      />
    );
  }

  if (!session.user) {
    redirect('/login?next=/admin');
  }

  if (session.profile?.platform_role !== 'super_admin' || session.profile.is_suspended) {
    return (
      <EmptyState
        title="Super Admin Authorization Required"
        description="Your account does not hold the super_admin role. Contact a platform administrator."
        action={
          <Link href="/dashboard">
            <Button variant="secondary">Return to Workspace</Button>
          </Link>
        }
      />
    );
  }

  const admin = await createSupabasePrivilegedClient();
  if (!admin) {
    return (
      <EmptyState
        title="Supabase Client Unavailable"
        description="Configure Supabase environment variables to enable Super Admin operations."
      />
    );
  }

  const [
    { data: tournaments },
    { data: admins },
    { data: users },
    { data: auditLogs },
    { count: teamCount },
    { count: playerCount },
    { count: bidCount },
    { data: purchases },
    { data: defaultsRow },
  ] = await Promise.all([
    admin.from('tournaments').select('*').order('created_at', { ascending: false }),
    admin
      .from('tournament_admins')
      .select('id, tournament_id, user_id, is_active, tournaments(name, slug), profiles!tournament_admins_user_id_fkey(email, full_name)')
      .order('created_at', { ascending: false }),
    admin.from('profiles').select('*').order('created_at', { ascending: false }),
    admin.from('audit_logs').select('*').order('created_at', { ascending: false }).limit(100),
    admin.from('teams').select('id', { count: 'exact', head: true }),
    admin.from('players').select('id', { count: 'exact', head: true }),
    admin.from('bids').select('id', { count: 'exact', head: true }),
    admin.from('purchases').select('purchase_price').is('undone_at', null),
    admin.from('platform_settings').select('value').eq('key', 'defaults').maybeSingle(),
  ]);

  const totalSpend = (purchases ?? []).reduce(
    (sum, item) => sum + Number(item.purchase_price ?? 0),
    0
  );
  const defaults = (defaultsRow?.value as { defaultPurse?: number; defaultMaxSquad?: number } | null) ?? {};

  return (
    <SuperAdminConsole
      tournaments={(tournaments as TournamentRow[]) ?? []}
      admins={(admins as unknown as AdminAssignmentItem[]) ?? []}
      users={(users as ProfileRow[]) ?? []}
      auditLogs={(auditLogs as AuditLogRow[]) ?? []}
      stats={{
        activeTournaments: (tournaments ?? []).filter((t) => t.status === 'active').length,
        totalTeams: teamCount ?? 0,
        totalPlayers: playerCount ?? 0,
        totalBids: bidCount ?? 0,
        totalSpend,
      }}
      platformConfig={{
        defaultPurse: defaults.defaultPurse ?? 100000,
        defaultMaxSquad: defaults.defaultMaxSquad ?? 15,
        bgRemovalProvider: getBgRemovalConfig().provider,
      }}
    />
  );
}

export default function SuperAdminPage() {
  return (
    <div className="flex min-h-screen flex-col bg-[#0A0A0F]">
      <SiteHeaderServer />
      <main id="main-content" className="mx-auto w-full max-w-7xl flex-1 px-4 py-8 sm:px-6 lg:px-8">
        <Suspense fallback={<Skeleton className="h-96 w-full" />}>
          <SuperAdminContent />
        </Suspense>
      </main>
      <SiteFooter />
    </div>
  );
}
