import { Suspense } from 'react';
import { getAuthSessionContext } from '@/lib/auth/session';
import { SiteHeader } from './SiteHeader';

async function HeaderWithSession() {
  const session = await getAuthSessionContext();
  return (
    <SiteHeader
      userEmail={session.user?.email ?? null}
      platformRole={session.profile?.platform_role ?? null}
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
