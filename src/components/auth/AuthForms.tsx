'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ShieldCheck, MailCheck, ArrowRight, KeyRound } from 'lucide-react';
import { createSupabaseBrowserClient } from '@/lib/supabase/client';
import { isSupabaseConfigured } from '@/lib/env';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/Card';
import { FormField, Input } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { useToast } from '@/components/ui/Toast';

export function LoginForm({ nextPath = '/dashboard' }: { nextPath?: string }) {
  const router = useRouter();
  const { pushToast } = useToast();
  const [email, setEmail] = React.useState('');
  const [password, setPassword] = React.useState('');
  const [mfaCode, setMfaCode] = React.useState('');
  const [mfaFactorId, setMfaFactorId] = React.useState<string | null>(null);
  const [loading, setLoading] = React.useState(false);
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null);

  const configured = isSupabaseConfigured();

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    const supabase = createSupabaseBrowserClient();
    if (!supabase) {
      setErrorMsg('Supabase is not configured. Add NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY to .env.local.');
      return;
    }

    setLoading(true);
    try {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) {
        setErrorMsg(error.message);
        return;
      }

      // Check if user has enrolled MFA factors requiring verification
      const { data: aalData } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
      if (aalData && aalData.nextLevel === 'aal2' && aalData.currentLevel !== 'aal2') {
        const { data: factors } = await supabase.auth.mfa.listFactors();
        const verifiedTotp = factors?.totp?.find((f) => f.status === 'verified');
        if (verifiedTotp) {
          setMfaFactorId(verifiedTotp.id);
          pushToast({
            tone: 'info',
            title: 'Two-factor verification required',
            description: 'Enter the 6-digit code from your authenticator app.',
          });
          return;
        }
      }

      pushToast({ tone: 'success', title: 'Signed in to TKM LELAM' });
      router.push(nextPath);
      router.refresh();
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyMfa = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!mfaFactorId) return;
    const supabase = createSupabaseBrowserClient();
    if (!supabase) return;

    setLoading(true);
    setErrorMsg(null);
    try {
      const { data: challenge, error: challengeErr } = await supabase.auth.mfa.challenge({
        factorId: mfaFactorId,
      });
      if (challengeErr || !challenge) {
        setErrorMsg(challengeErr?.message ?? 'Unable to start MFA challenge.');
        return;
      }

      const { error: verifyErr } = await supabase.auth.mfa.verify({
        factorId: mfaFactorId,
        challengeId: challenge.id,
        code: mfaCode.trim(),
      });
      if (verifyErr) {
        setErrorMsg(verifyErr.message);
        return;
      }

      pushToast({ tone: 'success', title: 'MFA verified' });
      router.push(nextPath);
      router.refresh();
    } finally {
      setLoading(false);
    }
  };

  return (
    <Card className="w-full max-w-md border-[#292936] bg-[#12121A]">
      <CardHeader>
        <div>
          <CardTitle className="text-xl">
            {mfaFactorId ? 'Authenticator Verification' : 'Sign in to TKM LELAM'}
          </CardTitle>
          <CardDescription>
            {mfaFactorId
              ? 'Privileged administrator verification via TOTP.'
              : 'Access your tournament admin console, team owner desk, or auction workspace.'}
          </CardDescription>
        </div>
        <Badge variant="purple">Secure Auth</Badge>
      </CardHeader>
      <CardContent className="space-y-5">
        {!configured && (
          <div className="rounded-xl border border-[#F2B84B]/40 bg-[#F2B84B]/10 p-3.5 text-xs text-[#F2B84B]">
            Supabase credentials are not configured yet. Configure <code>.env.local</code> using <code>.env.example</code> to enable live authentication.
          </div>
        )}

        {errorMsg && (
          <div role="alert" className="rounded-xl border border-[#F06464]/45 bg-[#F06464]/10 p-3 text-xs text-[#F06464]">
            {errorMsg}
          </div>
        )}

        {mfaFactorId ? (
          <form onSubmit={handleVerifyMfa} className="space-y-4">
            <FormField id="mfa-code" label="6-Digit Authenticator Code" required>
              <Input
                id="mfa-code"
                inputMode="numeric"
                maxLength={6}
                placeholder="123456"
                value={mfaCode}
                onChange={(e) => setMfaCode(e.target.value)}
                required
              />
            </FormField>
            <Button
              type="submit"
              isLoading={loading}
              className="w-full"
              leftIcon={<ShieldCheck className="h-4 w-4" />}
            >
              Verify &amp; Continue
            </Button>
          </form>
        ) : (
          <form onSubmit={handleLogin} className="space-y-4">
            <FormField id="login-email" label="Email Address" required>
              <Input
                id="login-email"
                type="email"
                autoComplete="email"
                placeholder="you@tkmce.ac.in"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </FormField>
            <FormField id="login-password" label="Password" required>
              <Input
                id="login-password"
                type="password"
                autoComplete="current-password"
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
            </FormField>
            <div className="flex items-center justify-between text-xs">
              <Link href="/forgot-password" className="text-[#A78BFA] hover:text-[#D1C4FF]">
                Forgot password?
              </Link>
              <Link href="/join" className="inline-flex items-center gap-1 text-[#D1C4FF] hover:underline">
                <KeyRound className="h-3 w-3" /> Have a team code?
              </Link>
            </div>
            <Button
              type="submit"
              isLoading={loading}
              className="w-full"
              rightIcon={<ArrowRight className="h-4 w-4" />}
            >
              Sign In
            </Button>
          </form>
        )}

        <p className="border-t border-[#292936] pt-4 text-center text-xs text-[#9292A3]">
          New team owner or coordinator?{' '}
          <Link href="/signup" className="font-semibold text-[#D1C4FF] hover:underline">
            Create an account
          </Link>
        </p>
      </CardContent>
    </Card>
  );
}

export function SignupForm({
  nextPath = '/dashboard',
  onSignedUp,
}: {
  nextPath?: string;
  onSignedUp?: () => void;
}) {
  const { pushToast } = useToast();
  const [fullName, setFullName] = React.useState('');
  const [email, setEmail] = React.useState('');
  const [password, setPassword] = React.useState('');
  const [loading, setLoading] = React.useState(false);
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null);
  const [verificationSent, setVerificationSent] = React.useState(false);

  const handleSignup = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    const supabase = createSupabaseBrowserClient();
    if (!supabase) {
      setErrorMsg('Supabase is not configured. Configure .env.local first.');
      return;
    }

    setLoading(true);
    try {
      const redirectTo = `${window.location.origin}/auth/callback?next=${encodeURIComponent(nextPath)}`;
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          emailRedirectTo: redirectTo,
          data: { full_name: fullName.trim() },
        },
      });

      if (error) {
        setErrorMsg(error.message);
        return;
      }

      if (data.session) {
        pushToast({ tone: 'success', title: 'Account created and signed in' });
        onSignedUp?.();
      } else {
        setVerificationSent(true);
        pushToast({
          tone: 'info',
          title: 'Verification email sent',
          description: 'Please confirm your email address to activate your account.',
        });
      }
    } finally {
      setLoading(false);
    }
  };

  if (verificationSent) {
    return (
      <Card className="w-full max-w-md border-[#27C98A]/40 bg-[#12121A]">
        <CardContent className="py-8 text-center space-y-4">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#27C98A]/15 text-[#27C98A]">
            <MailCheck className="h-6 w-6" />
          </div>
          <h3 className="text-lg font-semibold text-[#F5F5F7]">Check your inbox</h3>
          <p className="text-xs leading-relaxed text-[#9292A3]">
            We sent a verification link to <strong className="text-[#F5F5F7]">{email}</strong>. Click the link to verify your email and return automatically to complete your setup.
          </p>
          <Link href="/login">
            <Button variant="secondary" size="sm">
              Return to Sign In
            </Button>
          </Link>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="w-full max-w-md border-[#292936] bg-[#12121A]">
      <CardHeader>
        <div>
          <CardTitle className="text-xl">Create TKM LELAM Account</CardTitle>
          <CardDescription>
            Verified email is required before claiming team ownership.
          </CardDescription>
        </div>
        <Badge variant="purple">Email Verified</Badge>
      </CardHeader>
      <CardContent className="space-y-4">
        {errorMsg && (
          <div role="alert" className="rounded-xl border border-[#F06464]/45 bg-[#F06464]/10 p-3 text-xs text-[#F06464]">
            {errorMsg}
          </div>
        )}
        <form onSubmit={handleSignup} className="space-y-4">
          <FormField id="signup-name" label="Full Name" required>
            <Input
              id="signup-name"
              placeholder="e.g. Arjun Menon"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              required
            />
          </FormField>
          <FormField id="signup-email" label="Email Address" required>
            <Input
              id="signup-email"
              type="email"
              autoComplete="email"
              placeholder="arjun@tkmce.ac.in"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </FormField>
          <FormField id="signup-password" label="Password" hint="Minimum 8 characters" required>
            <Input
              id="signup-password"
              type="password"
              minLength={8}
              autoComplete="new-password"
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </FormField>
          <Button type="submit" isLoading={loading} className="w-full">
            Create Account
          </Button>
        </form>
        <p className="border-t border-[#292936] pt-4 text-center text-xs text-[#9292A3]">
          Already registered?{' '}
          <Link href="/login" className="font-semibold text-[#D1C4FF] hover:underline">
            Sign in
          </Link>
        </p>
      </CardContent>
    </Card>
  );
}
