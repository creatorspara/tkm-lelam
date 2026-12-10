'use client';

import * as React from 'react';
import { ShieldCheck, Key, CheckCircle2, Trash2 } from 'lucide-react';
import { createSupabaseBrowserClient } from '@/lib/supabase/client';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input, FormField } from '@/components/ui/Input';
import { Badge } from '@/components/ui/Badge';
import { useToast } from '@/components/ui/Toast';

interface TotpFactor {
  id: string;
  friendly_name?: string;
  status: string;
}

export function MfaSecuritySettings({ userEmail }: { userEmail: string }) {
  const { pushToast } = useToast();
  const [factors, setFactors] = React.useState<TotpFactor[]>([]);
  const [enrolling, setEnrolling] = React.useState<{
    factorId: string;
    qrSvg: string;
    secret: string;
  } | null>(null);
  const [verifyCode, setVerifyCode] = React.useState('');
  const [loading, setLoading] = React.useState(false);

  const loadFactors = React.useCallback(async () => {
    const supabase = createSupabaseBrowserClient();
    if (!supabase) return;
    const { data } = await supabase.auth.mfa.listFactors();
    setFactors((data?.totp as TotpFactor[]) ?? []);
  }, []);

  React.useEffect(() => {
    let active = true;
    const supabase = createSupabaseBrowserClient();
    if (!supabase) return;
    void supabase.auth.mfa.listFactors().then(({ data }) => {
      if (active) {
        setFactors((data?.totp as TotpFactor[]) ?? []);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  const startEnroll = async () => {
    const supabase = createSupabaseBrowserClient();
    if (!supabase) return;
    setLoading(true);
    try {
      const { data, error } = await supabase.auth.mfa.enroll({
        factorType: 'totp',
        friendlyName: `TKM LELAM (${userEmail})`,
      });
      if (error || !data) {
        pushToast({
          tone: 'error',
          title: 'MFA enrollment failed',
          description: error?.message ?? 'Unable to enroll TOTP factor.',
        });
        return;
      }
      setEnrolling({
        factorId: data.id,
        qrSvg: data.totp.qr_code,
        secret: data.totp.secret,
      });
    } finally {
      setLoading(false);
    }
  };

  const confirmEnroll = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!enrolling) return;
    const supabase = createSupabaseBrowserClient();
    if (!supabase) return;

    setLoading(true);
    try {
      const { data: challenge, error: chErr } = await supabase.auth.mfa.challenge({
        factorId: enrolling.factorId,
      });
      if (chErr || !challenge) {
        pushToast({ tone: 'error', title: 'Challenge error', description: chErr?.message });
        return;
      }

      const { error: verErr } = await supabase.auth.mfa.verify({
        factorId: enrolling.factorId,
        challengeId: challenge.id,
        code: verifyCode.trim(),
      });
      if (verErr) {
        pushToast({ tone: 'error', title: 'Invalid code', description: verErr.message });
        return;
      }

      setEnrolling(null);
      setVerifyCode('');
      await loadFactors();
      pushToast({ tone: 'success', title: 'Two-factor authentication enabled' });
    } finally {
      setLoading(false);
    }
  };

  const removeFactor = async (factorId: string) => {
    const supabase = createSupabaseBrowserClient();
    if (!supabase) return;
    setLoading(true);
    try {
      const { error } = await supabase.auth.mfa.unenroll({ factorId });
      if (error) {
        pushToast({ tone: 'error', title: 'Unenroll failed', description: error.message });
        return;
      }
      await loadFactors();
      pushToast({ tone: 'info', title: 'MFA factor removed' });
    } finally {
      setLoading(false);
    }
  };

  return (
    <Card className="max-w-2xl">
      <CardHeader>
        <div>
          <CardTitle className="flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-[#6C4DFF]" />
            Administrator MFA Security
          </CardTitle>
          <CardDescription>
            Protect Super Admin and Tournament Admin accounts with TOTP two-factor authentication.
          </CardDescription>
        </div>
        {factors.some((f) => f.status === 'verified') ? (
          <Badge variant="success">MFA Active</Badge>
        ) : (
          <Badge variant="warning">Recommended</Badge>
        )}
      </CardHeader>
      <CardContent className="space-y-5">
        {factors.length > 0 && (
          <div className="space-y-2">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-[#D1C4FF]">
              Enrolled Factors
            </h4>
            {factors.map((f) => (
              <div
                key={f.id}
                className="flex items-center justify-between rounded-xl border border-[#292936] bg-[#0A0A0F] px-4 py-3"
              >
                <div className="flex items-center gap-3">
                  <CheckCircle2 className="h-4 w-4 text-[#27C98A]" />
                  <div>
                    <p className="text-sm font-medium text-[#F5F5F7]">
                      {f.friendly_name || 'Authenticator App'}
                    </p>
                    <p className="text-[11px] text-[#9292A3] uppercase">{f.status}</p>
                  </div>
                </div>
                <Button
                  size="sm"
                  variant="danger"
                  onClick={() => removeFactor(f.id)}
                  leftIcon={<Trash2 className="h-3.5 w-3.5" />}
                >
                  Remove
                </Button>
              </div>
            ))}
          </div>
        )}

        {enrolling ? (
          <form onSubmit={confirmEnroll} className="space-y-4 rounded-xl border border-[#6C4DFF]/40 bg-[#0A0A0F] p-5">
            <p className="text-xs text-[#9292A3]">
              Scan this QR code with Google Authenticator, 1Password, or Authy, then enter the 6-digit verification code.
            </p>
            <div className="flex flex-col items-center gap-3 sm:flex-row">
              <div className="rounded-xl bg-white p-2">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={enrolling.qrSvg} alt="TOTP MFA QR Code" className="h-36 w-36" />
              </div>
              <div className="space-y-2 text-xs">
                <span className="text-[#9292A3]">Manual setup secret:</span>
                <code className="block rounded-lg border border-[#292936] bg-[#12121A] px-3 py-2 font-mono text-[#D1C4FF] select-all">
                  {enrolling.secret}
                </code>
              </div>
            </div>
            <FormField id="totp-verify" label="Verification Code" required>
              <Input
                id="totp-verify"
                inputMode="numeric"
                maxLength={6}
                placeholder="000000"
                value={verifyCode}
                onChange={(e) => setVerifyCode(e.target.value)}
                required
              />
            </FormField>
            <div className="flex gap-2">
              <Button type="submit" isLoading={loading}>
                Verify &amp; Activate MFA
              </Button>
              <Button type="button" variant="ghost" onClick={() => setEnrolling(null)}>
                Cancel
              </Button>
            </div>
          </form>
        ) : (
          <Button
            onClick={startEnroll}
            isLoading={loading}
            leftIcon={<Key className="h-4 w-4" />}
          >
            Enroll Authenticator App (TOTP)
          </Button>
        )}
      </CardContent>
    </Card>
  );
}
