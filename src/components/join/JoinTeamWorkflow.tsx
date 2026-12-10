'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { KeyRound, ShieldCheck, CheckCircle2, ArrowRight, Users } from 'lucide-react';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/Card';
import { FormField, Input } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { useToast } from '@/components/ui/Toast';
import { formatCurrencyINR } from '@/lib/utils';
import { LoginForm, SignupForm } from '@/components/auth/AuthForms';

interface ValidatedTeamPreview {
  normalizedCode: string;
  expiresAt: string;
  tournament: {
    id: string;
    slug: string;
    name: string;
    season: string;
  };
  team: {
    id: string;
    name: string;
    shortCode: string;
    primaryColor: string;
    initialPurse: number;
    maxSquadSize: number;
  };
}

export function JoinTeamWorkflow({
  initialCode = '',
  authenticatedEmail,
}: {
  initialCode?: string;
  authenticatedEmail: string | null;
}) {
  const router = useRouter();
  const { pushToast } = useToast();
  const [code, setCode] = React.useState(initialCode);
  const [validating, setValidating] = React.useState(false);
  const [claiming, setClaiming] = React.useState(false);
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null);
  const [preview, setPreview] = React.useState<ValidatedTeamPreview | null>(null);
  const [authMode, setAuthMode] = React.useState<'signup' | 'login'>('signup');

  const validateCode = React.useCallback(async (targetCode: string) => {
    setErrorMsg(null);
    setValidating(true);
    try {
      const res = await fetch('/api/join/validate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: targetCode }),
      });
      const json = await res.json();
      if (!res.ok) {
        setPreview(null);
        setErrorMsg(json.error ?? 'Unable to validate code.');
        return;
      }
      setPreview(json);
    } catch {
      setErrorMsg('Network error while validating invitation code.');
    } finally {
      setValidating(false);
    }
  }, []);

  React.useEffect(() => {
    if (initialCode.trim().length < 6) return;
    let active = true;
    void fetch('/api/join/validate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code: initialCode }),
    })
      .then(async (res) => {
        const json = await res.json();
        if (!active) return;
        if (!res.ok) {
          setPreview(null);
          setErrorMsg(json.error ?? 'Unable to validate code.');
        } else {
          setPreview(json);
        }
      })
      .catch(() => {
        if (active) setErrorMsg('Network error while validating invitation code.');
      });
    return () => {
      active = false;
    };
  }, [initialCode]);

  const handleClaim = async () => {
    if (!preview) return;
    setClaiming(true);
    setErrorMsg(null);
    try {
      const res = await fetch('/api/join/claim', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: preview.normalizedCode }),
      });
      const json = await res.json();
      if (!res.ok) {
        setErrorMsg(json.error ?? 'Failed to claim team ownership.');
        return;
      }
      pushToast({
        tone: 'success',
        title: `Welcome, ${preview.team.name}!`,
        description: 'Invitation code permanently consumed. Entering your auction desk.',
      });
      router.push(`/tournament/${json.result.tournament_slug}/team`);
      router.refresh();
    } catch {
      setErrorMsg('Network error while claiming team.');
    } finally {
      setClaiming(false);
    }
  };

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="text-center space-y-2">
        <Badge variant="purple">One-Time Team Invitation</Badge>
        <h1 className="text-2xl font-bold tracking-tight text-[#F5F5F7] sm:text-3xl">
          Claim Your Team Ownership
        </h1>
        <p className="mx-auto max-w-xl text-sm text-[#9292A3]">
          Enter the single-use invitation code issued by your Tournament Admin. Each franchise has exactly one verified owner account.
        </p>
      </div>

      {/* Step 1: Enter & Validate Invitation Code */}
      <Card>
        <CardHeader>
          <div>
            <CardTitle className="flex items-center gap-2">
              <KeyRound className="h-4 w-4 text-[#6C4DFF]" />
              Step 1 · Enter Team Invitation Code
            </CardTitle>
            <CardDescription>
              Single-use cryptographic code (format: TKM-XXXX-XXXX).
            </CardDescription>
          </div>
          {preview && <Badge variant="success">Code Verified</Badge>}
        </CardHeader>
        <CardContent className="space-y-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void validateCode(code);
            }}
            className="flex flex-col gap-3 sm:flex-row sm:items-end"
          >
            <FormField id="join-code-input" label="Invitation Code" className="flex-1" required>
              <Input
                id="join-code-input"
                value={code}
                onChange={(e) => setCode(e.target.value.toUpperCase())}
                placeholder="TKM-7F4K-9M2P"
                className="font-mono uppercase tracking-wider"
                required
              />
            </FormField>
            <Button type="submit" isLoading={validating} className="sm:mb-0.5">
              Verify Code
            </Button>
          </form>

          {errorMsg && (
            <div role="alert" className="rounded-xl border border-[#F06464]/45 bg-[#F06464]/10 p-3.5 text-xs text-[#F06464]">
              {errorMsg}
            </div>
          )}

          {preview && (
            <div className="rounded-xl border border-[#27C98A]/45 bg-[#0A0A0F] p-5 space-y-4">
              <div className="rounded-xl border border-[#6C4DFF]/35 bg-[#6C4DFF]/10 px-4 py-3">
                <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#D1C4FF]">
                  Auction Invitation Verified · കളി തുടങ്ങട്ടെ.
                </p>
                <h2 className="mt-1 text-2xl font-extrabold tracking-tight text-[#F5F5F7]">
                  Welcome, {preview.team.name}
                </h2>
                <p className="mt-0.5 text-xs text-[#9292A3]">
                  You are joining the <strong className="text-[#F5F5F7]">{preview.tournament.name} ({preview.tournament.season})</strong> live player auction.
                </p>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <div
                    className="flex h-12 w-12 items-center justify-center rounded-xl border border-white/10 text-sm font-bold text-white"
                    style={{ backgroundColor: preview.team.primaryColor }}
                  >
                    {preview.team.shortCode}
                  </div>
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-[#A78BFA]">
                      Franchise Ready
                    </p>
                    <h3 className="text-base font-bold text-[#F5F5F7]">{preview.team.name}</h3>
                  </div>
                </div>
                <Badge variant="success">Unclaimed Team</Badge>
              </div>

              <div className="grid grid-cols-2 gap-3 border-t border-[#292936] pt-3 text-xs">
                <div>
                  <span className="text-[#9292A3]">Allocated Purse</span>
                  <p className="font-bold tabular-nums text-[#F5F5F7]">
                    {formatCurrencyINR(preview.team.initialPurse)}
                  </p>
                </div>
                <div>
                  <span className="text-[#9292A3]">Max Squad Size</span>
                  <p className="font-bold tabular-nums text-[#F5F5F7]">
                    {preview.team.maxSquadSize} Players
                  </p>
                </div>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Step 2: Account Verification & Claim */}
      {preview && (
        <Card>
          <CardHeader>
            <div>
              <CardTitle className="flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 text-[#6C4DFF]" />
                Step 2 · Verify Owner Identity &amp; Claim
              </CardTitle>
              <CardDescription>
                Claiming permanently consumes this code and links your verified account to {preview.team.name}.
              </CardDescription>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            {authenticatedEmail ? (
              <div className="flex flex-col items-start justify-between gap-4 rounded-xl border border-[#292936] bg-[#0A0A0F] p-5 sm:flex-row sm:items-center">
                <div className="flex items-center gap-3">
                  <CheckCircle2 className="h-5 w-5 text-[#27C98A]" />
                  <div>
                    <p className="text-xs text-[#9292A3]">Signed in as</p>
                    <p className="text-sm font-semibold text-[#F5F5F7]">{authenticatedEmail}</p>
                  </div>
                </div>
                <Button
                  size="lg"
                  isLoading={claiming}
                  onClick={handleClaim}
                  rightIcon={<ArrowRight className="h-4 w-4" />}
                >
                  Claim {preview.team.name}
                </Button>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="flex items-center justify-between rounded-xl border border-[#292936] bg-[#0A0A0F] px-4 py-3 text-xs">
                  <span className="inline-flex items-center gap-2 text-[#9292A3]">
                    <Users className="h-4 w-4 text-[#A78BFA]" />
                    Create or sign in to your verified account to claim this team.
                  </span>
                  <div className="flex gap-2">
                    <Button
                      size="sm"
                      variant={authMode === 'signup' ? 'primary' : 'ghost'}
                      onClick={() => setAuthMode('signup')}
                    >
                      New Account
                    </Button>
                    <Button
                      size="sm"
                      variant={authMode === 'login' ? 'primary' : 'ghost'}
                      onClick={() => setAuthMode('login')}
                    >
                      Sign In
                    </Button>
                  </div>
                </div>
                <div className="flex justify-center">
                  {authMode === 'signup' ? (
                    <SignupForm
                      nextPath={`/join?code=${encodeURIComponent(preview.normalizedCode)}`}
                      onSignedUp={() => router.refresh()}
                    />
                  ) : (
                    <LoginForm
                      nextPath={`/join?code=${encodeURIComponent(preview.normalizedCode)}`}
                    />
                  )}
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
