'use client';

import * as React from 'react';
import Link from 'next/link';
import { createSupabaseBrowserClient } from '@/lib/supabase/client';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/Card';
import { FormField, Input } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';
import { useToast } from '@/components/ui/Toast';
import { SiteHeader } from '@/components/layout/SiteHeader';
import { SiteFooter } from '@/components/layout/SiteFooter';

export default function ForgotPasswordPage() {
  const { pushToast } = useToast();
  const [email, setEmail] = React.useState('');
  const [sent, setSent] = React.useState(false);
  const [loading, setLoading] = React.useState(false);
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const supabase = createSupabaseBrowserClient();
    if (!supabase) {
      setErrorMsg('Supabase is not configured.');
      return;
    }

    setLoading(true);
    setErrorMsg(null);
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: `${window.location.origin}/auth/callback?next=/reset-password`,
      });
      if (error) {
        setErrorMsg(error.message);
        return;
      }
      setSent(true);
      pushToast({ tone: 'success', title: 'Password reset link sent' });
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
              <CardTitle>Password Recovery</CardTitle>
              <CardDescription>Receive a secure recovery link for your TKM LELAM account.</CardDescription>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            {errorMsg && (
              <div role="alert" className="rounded-lg border border-[#F06464]/40 bg-[#F06464]/10 p-3 text-xs text-[#F06464]">
                {errorMsg}
              </div>
            )}
            {sent ? (
              <div className="space-y-4 text-xs text-[#9292A3]">
                <p>
                  If an account exists for <strong className="text-[#F5F5F7]">{email}</strong>, a recovery link has been dispatched.
                </p>
                <Link href="/login">
                  <Button variant="secondary" className="w-full">
                    Back to Sign In
                  </Button>
                </Link>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-4">
                <FormField id="recover-email" label="Email Address" required>
                  <Input
                    id="recover-email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@tkmce.ac.in"
                    required
                  />
                </FormField>
                <Button type="submit" isLoading={loading} className="w-full">
                  Send Recovery Link
                </Button>
              </form>
            )}
          </CardContent>
        </Card>
      </main>
      <SiteFooter />
    </div>
  );
}
