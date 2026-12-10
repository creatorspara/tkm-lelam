import { Suspense } from 'react';
import { getAuthSessionContext } from '@/lib/auth/session';
import { getVerifiedTeamPassFromCookies } from '@/lib/auth/team-pass';
import { SiteHeader } from './SiteHeader';

async function HeaderWithSession() {
  const [session, teamPass] = await Promise.all([
    getAuthSessionContext(),
    getVerifiedTeamPassFromCookies(),
  ]);
  return (
    <SiteHeader
      userEmail={session.user?.email ?? null}
      platformRole={session.profile?.platform_role ?? null}
      activeTeamPass={
        teamPass
          ? {
              tournamentSlug: teamPass.tournamentSlug,
              teamName: teamPass.teamName,
              shortCode: teamPass.shortCode,
            }
          : null
      }
    />
  );
}

export function SiteHeaderServer() {
  return (
    <Suspense fallback={<SiteHeader userEmail={null} platformRole={null} />}>
      <HeaderWithSession />
    </Suspense>
  );
}
