'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { createSupabaseBrowserClient } from '@/lib/supabase/client';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/Card';
import { FormField, Input } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';
import { useToast } from '@/components/ui/Toast';
import { SiteHeader } from '@/components/layout/SiteHeader';
import { SiteFooter } from '@/components/layout/SiteFooter';

export default function ResetPasswordPage() {
  const router = useRouter();
  const { pushToast } = useToast();
  const [password, setPassword] = React.useState('');
  const [loading, setLoading] = React.useState(false);
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null);

  const handleUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    const supabase = createSupabaseBrowserClient();
    if (!supabase) {
      setErrorMsg('Supabase is not configured.');
      return;
    }

    setLoading(true);
    setErrorMsg(null);
    try {
      const { error } = await supabase.auth.updateUser({ password });
      if (error) {
        setErrorMsg(error.message);
        return;
      }
      pushToast({ tone: 'success', title: 'Password updated successfully' });
      router.push('/dashboard');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col bg-[#0A0A0F]">
      <SiteHeader />
      <main id="main-content" className="flex flex-1 items-center justify-center px-4 py-12">
        <Card className="w-full max-w-md">
          <CardHeader>
            <div>
              <CardTitle>Set New Password</CardTitle>
              <CardDescription>Choose a strong password for your account.</CardDescription>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            {errorMsg && (
              <div role="alert" className="rounded-lg border border-[#F06464]/40 bg-[#F06464]/10 p-3 text-xs text-[#F06464]">
                {errorMsg}
              </div>
            )}
            <form onSubmit={handleUpdate} className="space-y-4">
              <FormField id="new-pass" label="New Password" hint="Minimum 8 characters" required>
                <Input
                  id="new-pass"
                  type="password"
                  minLength={8}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />
              </FormField>
              <Button type="submit" isLoading={loading} className="w-full">
                Update Password
              </Button>
            </form>
          </CardContent>
        </Card>
      </main>
      <SiteFooter />
    </div>
  );
}
