import { Suspense } from 'react';
import { SiteHeaderServer } from '@/components/layout/SiteHeaderServer';
import { SiteFooter } from '@/components/layout/SiteFooter';
import { getAuthSessionContext } from '@/lib/auth/session';
import { JoinTeamWorkflow } from '@/components/join/JoinTeamWorkflow';
import { Skeleton } from '@/components/ui/States';

async function JoinContent({
  searchParams,
}: {
  searchParams: Promise<{ code?: string }>;
}) {
  const [params, session] = await Promise.all([
    searchParams,
    getAuthSessionContext(),
  ]);

  return (
    <JoinTeamWorkflow
      initialCode={params.code ?? ''}
      authenticatedEmail={session.user?.email ?? null}
    />
  );
}

export default function JoinPage({
  searchParams,
}: {
  searchParams: Promise<{ code?: string }>;
}) {
  return (
    <div className="flex min-h-screen flex-col bg-[#0A0A0F]">
      <SiteHeaderServer />
      <main id="main-content" className="flex-1 px-4 py-12 sm:px-6 lg:px-8 bg-pitch-geometry">
        <Suspense fallback={<Skeleton className="mx-auto h-96 max-w-3xl" />}>
          <JoinContent searchParams={searchParams} />
        </Suspense>
      </main>
      <SiteFooter />
    </div>
  );
}
