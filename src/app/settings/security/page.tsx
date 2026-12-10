import { Suspense } from 'react';
import { redirect } from 'next/navigation';
import { SiteHeaderServer } from '@/components/layout/SiteHeaderServer';
import { SiteFooter } from '@/components/layout/SiteFooter';
import { getAuthSessionContext } from '@/lib/auth/session';
import { MfaSecuritySettings } from '@/components/auth/MfaSecuritySettings';
import { Skeleton } from '@/components/ui/States';

async function SecurityContent() {
  const session = await getAuthSessionContext();
  if (!session.user) {
    redirect('/login?next=/settings/security');
  }
  return <MfaSecuritySettings userEmail={session.user.email} />;
}

export default function SecuritySettingsPage() {
  return (
    <div className="flex min-h-screen flex-col bg-[#0A0A0F]">
      <SiteHeaderServer />
      <main id="main-content" className="mx-auto w-full max-w-4xl flex-1 px-4 py-10 sm:px-6">
        <h1 className="mb-6 text-2xl font-bold text-[#F5F5F7]">Account Security &amp; MFA</h1>
        <Suspense fallback={<Skeleton className="h-64 w-full max-w-2xl" />}>
          <SecurityContent />
        </Suspense>
      </main>
      <SiteFooter />
    </div>
  );
}
