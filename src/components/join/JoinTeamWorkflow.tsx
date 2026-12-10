'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { KeyRound, ShieldCheck, ArrowRight, Sparkles } from 'lucide-react';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/Card';
import { FormField, Input } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { useToast } from '@/components/ui/Toast';
import { formatCurrencyINR } from '@/lib/utils';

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
  authenticatedEmail?: string | null;
}) {
  const router = useRouter();
  const { pushToast } = useToast();
  const [code, setCode] = React.useState(initialCode);
  const [managerName, setManagerName] = React.useState('');
  const [validating, setValidating] = React.useState(false);
  const [claiming, setClaiming] = React.useState(false);
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null);
  const [preview, setPreview] = React.useState<ValidatedTeamPreview | null>(null);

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

  const handleClaim = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!preview) return;
    setClaiming(true);
    setErrorMsg(null);
    try {
      const res = await fetch('/api/join/claim', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          code: preview.normalizedCode,
          managerName: managerName.trim() || undefined,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setErrorMsg(json.error ?? 'Failed to enter team auction desk.');
        return;
      }
      pushToast({
        tone: 'success',
        title: `Welcome, ${preview.team.name}!`,
        description: 'Invitation code verified. Entering your live bidding console.',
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
        <Badge variant="purple">No Account Required · Instant Team Entry</Badge>
        <h1 className="text-2xl font-bold tracking-tight text-[#F5F5F7] sm:text-3xl">
          Enter Auction with Team Code
        </h1>
        <p className="mx-auto max-w-xl text-sm text-[#9292A3]">
          Teams joining the auction do not need to create an account or verify an email. Enter the single-use team code issued by your Tournament Admin to start bidding immediately.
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
                placeholder="TKM-REAL-2026"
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
                <Badge variant="success">Ready to Enter</Badge>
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

      {/* Step 2: Instant Passwordless Entry */}
      {preview && (
        <Card>
          <CardHeader>
            <div>
              <CardTitle className="flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 text-[#27C98A]" />
                Step 2 · Instant Team Pass (No Account Needed)
              </CardTitle>
              <CardDescription>
                Entering consumes this one-time code and issues a secure bidding pass on this device for {preview.team.name}.
              </CardDescription>
            </div>
            <Badge variant="purple" className="gap-1">
              <Sparkles className="h-3 w-3" /> Guest Bidding Pass
            </Badge>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleClaim} className="space-y-4">
              <FormField
                id="team-manager-name"
                label="Captain / Representative Name (Optional)"
                hint={
                  authenticatedEmail
                    ? `Active session detected (${authenticatedEmail}) — optional.`
                    : 'Shown on your bidding desk only. No email or password required.'
                }
              >
                <Input
                  id="team-manager-name"
                  value={managerName}
                  onChange={(e) => setManagerName(e.target.value)}
                  placeholder={`e.g. ${preview.team.name} Captain`}
                  maxLength={60}
                />
              </FormField>

              <div className="flex flex-col items-start justify-between gap-4 rounded-xl border border-[#292936] bg-[#0A0A0F] p-5 sm:flex-row sm:items-center">
                <div className="space-y-0.5 text-xs text-[#9292A3]">
                  <p className="font-semibold text-[#F5F5F7]">
                    Ready to bid for {preview.team.name}
                  </p>
                  <p>Code {preview.normalizedCode} locks this device as the active team desk.</p>
                </div>
                <Button
                  type="submit"
                  size="lg"
                  isLoading={claiming}
                  rightIcon={<ArrowRight className="h-4 w-4" />}
                >
                  Enter Auction Room
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
