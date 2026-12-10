'use client';

import * as React from 'react';
import Link from 'next/link';
import { Upload, CheckCircle2, UserPlus, Sparkles, Download } from 'lucide-react';
import { compressImageFileInBrowser } from '@/lib/utils/client-image-compress';
import { PlayerCard, type PlayerCardData } from '@/components/cards/PlayerCard';
import { downloadPlayerCardPng } from '@/lib/cards/canvas-card-exporter';
import { PLAYER_CARD_THEMES, type PlayerCardThemeId } from '@/brand/tokens';
import {
  CARD_BACKGROUND_PRESETS,
  THEME_DEFAULT_BACKGROUND,
  type CardBackgroundPresetId,
} from '@/lib/cards/card-presets';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/Card';
import { FormField, Input, Select } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { useToast } from '@/components/ui/Toast';
import { cn, formatCurrencyINR } from '@/lib/utils';

const POSITIONS = [
  { id: 'GK', label: 'GK · Goalkeeper' },
  { id: 'DEF', label: 'DEF · Defender' },
  { id: 'MID', label: 'MID · Midfielder' },
  { id: 'FWD', label: 'FWD · Forward' },
] as const;

export function PlayerSelfRegisterForm({
  tournament,
}: {
  tournament: {
    id: string;
    slug: string;
    name: string;
    season: string;
    venue: string | null;
    base_price_default: number;
  };
}) {
  const { pushToast } = useToast();
  const [fullName, setFullName] = React.useState('');
  const [department, setDepartment] = React.useState('CSE');
  const [academicYear, setAcademicYear] = React.useState('S7 B.Tech');
  const [position, setPosition] = React.useState<'GK' | 'DEF' | 'MID' | 'FWD'>('MID');
  const [jerseyNumber, setJerseyNumber] = React.useState('10');
  const [pac, setPac] = React.useState('80');
  const [sho, setSho] = React.useState('78');
  const [dri, setDri] = React.useState('82');
  const [phy, setPhy] = React.useState('76');

  const [photoFile, setPhotoFile] = React.useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = React.useState<string | null>(null);
  const [previewTheme, setPreviewTheme] = React.useState<PlayerCardThemeId>('tournament_edition');
  const [bgPreset, setBgPreset] = React.useState<CardBackgroundPresetId>('epic_stadium');
  const [downloadingCard, setDownloadingCard] = React.useState(false);
  const [compressing, setCompressing] = React.useState(false);
  const [submitting, setSubmitting] = React.useState(false);
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null);
  const [submittedPlayer, setSubmittedPlayer] = React.useState<{
    full_name: string;
    photo_original_url: string | null;
  } | null>(null);

  React.useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const handlePhotoSelect = async (rawFile: File) => {
    if (!rawFile.type.startsWith('image/')) {
      setErrorMsg('Please select a valid image file (PNG, JPG, WEBP, AVIF, GIF, etc.).');
      return;
    }
    setErrorMsg(null);
    setCompressing(true);
    try {
      const webpFile = await compressImageFileInBrowser(rawFile, {
        maxDimension: 1024,
        quality: 0.84,
      });
      setPhotoFile(webpFile);
      if (previewUrl) URL.revokeObjectURL(previewUrl);
      setPreviewUrl(URL.createObjectURL(webpFile));
    } finally {
      setCompressing(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSubmitting(true);
    try {
      const fd = new FormData();
      fd.append('fullName', fullName);
      fd.append('department', department);
      fd.append('academicYear', academicYear);
      fd.append('jerseyNumber', jerseyNumber);
      fd.append('position', position);
      if (pac) fd.append('pac', pac);
      if (sho) fd.append('sho', sho);
      if (dri) fd.append('dri', dri);
      if (phy) fd.append('phy', phy);
      if (photoFile) {
        fd.append('photo', photoFile);
      }

      const res = await fetch(`/api/tournaments/${tournament.slug}/register-player`, {
        method: 'POST',
        body: fd,
      });
      const json = await res.json();
      if (!res.ok) {
        setErrorMsg(json.error ?? 'Registration failed.');
        return;
      }

      setSubmittedPlayer(json.player);
      pushToast({
        tone: 'success',
        title: 'Registered for Auction Pool!',
        description: `${fullName} added to ${tournament.name}.`,
      });
    } catch {
      setErrorMsg('Network error while submitting registration.');
    } finally {
      setSubmitting(false);
    }
  };

  const previewPlayer: PlayerCardData = {
    id: submittedPlayer ? 'registered-preview' : 'live-reg-preview',
    fullName: fullName.trim() || 'Your Name',
    department,
    academicYear,
    jerseyNumber: Number(jerseyNumber) || 10,
    position,
    basePrice: tournament.base_price_default,
    photoUrl: submittedPlayer?.photo_original_url || previewUrl,
    stats: {
      pac: Number(pac) || undefined,
      sho: Number(sho) || undefined,
      dri: Number(dri) || undefined,
      phy: Number(phy) || undefined,
    },
    tournamentName: tournament.name,
    status: 'in_pool',
  };

  const handleDownloadPreviewCard = async () => {
    setDownloadingCard(true);
    try {
      await downloadPlayerCardPng({
        player: previewPlayer,
        theme: previewTheme,
        customization: { backgroundPreset: bgPreset, showFrame: true },
      });
    } finally {
      setDownloadingCard(false);
    }
  };

  if (submittedPlayer) {
    return (
      <Card className="mx-auto max-w-xl border-[#27C98A]/45 bg-[#12121A]">
        <CardContent className="p-8 text-center space-y-5">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#27C98A]/15 text-[#27C98A]">
            <CheckCircle2 className="h-6 w-6" />
          </div>
          <div className="space-y-1">
            <Badge variant="success">Registered in Auction Pool</Badge>
            <h2 className="mt-2 text-2xl font-bold text-[#F5F5F7]">
              You&apos;re in, {submittedPlayer.full_name}!
            </h2>
            <p className="text-xs text-[#9292A3]">
              Your profile and compressed WebP portrait are queued in{' '}
              <strong className="text-[#F5F5F7]">{tournament.name}</strong>.{' '}
              <span className="font-malayalam text-[#D1C4FF]">കളി തുടങ്ങട്ടെ.</span>
            </p>
          </div>

          <div className="flex justify-center">
            <PlayerCard
              size="sm"
              theme={previewTheme}
              customization={{ backgroundPreset: bgPreset }}
              player={previewPlayer}
            />
          </div>

          <div className="flex flex-wrap justify-center gap-3 pt-2">
            <Button
              type="button"
              variant="success"
              isLoading={downloadingCard}
              leftIcon={<Download className="h-4 w-4" />}
              onClick={handleDownloadPreviewCard}
            >
              Download Card PNG
            </Button>
            <Link href={`/tournaments/${tournament.slug}`}>
              <Button variant="secondary">View Tournament Pool</Button>
            </Link>
            <Link href={`/tournaments/${tournament.slug}/live`}>
              <Button>Watch Live Auction</Button>
            </Link>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 items-start">
      <Card className="lg:col-span-7">
        <CardHeader>
          <div>
            <div className="flex items-center gap-2">
              <Badge variant="purple">Player Self-Registration</Badge>
              <Badge variant="success">Registration Open</Badge>
            </div>
            <CardTitle className="mt-2 text-xl">
              Register for {tournament.name} ({tournament.season})
            </CardTitle>
            <CardDescription>
              Submit your details and portrait photo once. Any photo format is automatically compressed to WebP and stored securely for the auction.
            </CardDescription>
          </div>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            {errorMsg && (
              <div
                role="alert"
                className="rounded-xl border border-[#F06464]/45 bg-[#F06464]/10 p-3.5 text-xs text-[#F06464]"
              >
                {errorMsg}
              </div>
            )}

            <FormField id="reg-name" label="Full Name" required>
              <Input
                id="reg-name"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="e.g. N. Abhilash"
                required
              />
            </FormField>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <FormField id="reg-dept" label="Department" required>
                <Select
                  id="reg-dept"
                  value={department}
                  onChange={(e) => setDepartment(e.target.value)}
                >
                  <option value="CSE">CSE</option>
                  <option value="ECE">ECE</option>
                  <option value="MECH">MECH</option>
                  <option value="CIVIL">CIVIL</option>
                  <option value="EEE">EEE</option>
                  <option value="CHEM">CHEM</option>
                  <option value="ARCH">ARCH</option>
                  <option value="MCA">MCA</option>
                </Select>
              </FormField>
              <FormField id="reg-year" label="Academic Year" required>
                <Select
                  id="reg-year"
                  value={academicYear}
                  onChange={(e) => setAcademicYear(e.target.value)}
                >
                  <option value="S1/S2 B.Tech">S1/S2 B.Tech</option>
                  <option value="S3/S4 B.Tech">S3/S4 B.Tech</option>
                  <option value="S5/S6 B.Tech">S5/S6 B.Tech</option>
                  <option value="S7/S8 B.Tech">S7/S8 B.Tech</option>
                  <option value="PG / M.Tech / MCA">PG / M.Tech / MCA</option>
                </Select>
              </FormField>
              <FormField id="reg-jersey" label="Preferred Jersey #" required>
                <Input
                  id="reg-jersey"
                  type="number"
                  min={0}
                  max={99}
                  value={jerseyNumber}
                  onChange={(e) => setJerseyNumber(e.target.value)}
                  required
                />
              </FormField>
            </div>

            <div className="space-y-1.5">
              <span className="block text-xs font-semibold uppercase tracking-[0.06em] text-[#D1C4FF]">
                Playing Position <span className="text-[#F06464]">*</span>
              </span>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {POSITIONS.map((pos) => (
                  <button
                    key={pos.id}
                    type="button"
                    onClick={() => setPosition(pos.id)}
                    className={
                      position === pos.id
                        ? 'rounded-xl border border-[#6C4DFF] bg-[#6C4DFF]/20 px-3 py-2.5 text-xs font-semibold text-[#F5F5F7] cursor-pointer'
                        : 'rounded-xl border border-[#292936] bg-[#0A0A0F] px-3 py-2.5 text-xs text-[#9292A3] hover:text-[#F5F5F7] cursor-pointer'
                    }
                  >
                    {pos.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Optional Self-Assessed Card Ratings */}
            <div className="space-y-1.5">
              <span className="block text-xs font-semibold uppercase tracking-[0.06em] text-[#D1C4FF]">
                Player Attributes (Optional · 1-99)
              </span>
              <div className="grid grid-cols-4 gap-2">
                <FormField id="reg-pac" label="PAC">
                  <Input id="reg-pac" type="number" min={1} max={99} value={pac} onChange={(e) => setPac(e.target.value)} />
                </FormField>
                <FormField id="reg-sho" label="SHO">
                  <Input id="reg-sho" type="number" min={1} max={99} value={sho} onChange={(e) => setSho(e.target.value)} />
                </FormField>
                <FormField id="reg-dri" label="DRI">
                  <Input id="reg-dri" type="number" min={1} max={99} value={dri} onChange={(e) => setDri(e.target.value)} />
                </FormField>
                <FormField id="reg-phy" label="PHY">
                  <Input id="reg-phy" type="number" min={1} max={99} value={phy} onChange={(e) => setPhy(e.target.value)} />
                </FormField>
              </div>
            </div>

            {/* Portrait Photo Upload with Automatic WebP Compression */}
            <div className="space-y-1.5">
              <span className="block text-xs font-semibold uppercase tracking-[0.06em] text-[#D1C4FF]">
                Player Portrait Photo (Auto-Compressed to WebP)
              </span>
              <label className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-[#6C4DFF]/50 bg-[#0A0A0F] px-4 py-5 text-center transition-colors hover:border-[#6C4DFF]">
                <Upload className="h-5 w-5 text-[#A78BFA]" />
                <span className="text-xs font-semibold text-[#F5F5F7]">
                  {compressing
                    ? 'Compressing image to WebP...'
                    : photoFile
                      ? `${photoFile.name} (${Math.max(1, Math.round(photoFile.size / 1024))} KB WebP ready)`
                      : 'Upload portrait photo (PNG, JPG, WEBP, AVIF, GIF, etc.)'}
                </span>
                <span className="text-[11px] text-[#9292A3]">
                  Automatically resized and converted to lightweight WebP before saving to Backblaze B2
                </span>
                <input
                  type="file"
                  accept="image/*"
                  className="sr-only"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) void handlePhotoSelect(f);
                  }}
                />
              </label>
            </div>

            <div className="flex items-center justify-between rounded-xl border border-[#292936] bg-[#0A0A0F] px-4 py-3 text-xs">
              <span className="text-[#9292A3]">Tournament Starting Base Price</span>
              <span className="font-bold tabular-nums text-[#27C98A]">
                {formatCurrencyINR(tournament.base_price_default)}
              </span>
            </div>

            <Button
              type="submit"
              size="lg"
              isLoading={submitting || compressing}
              className="w-full"
              leftIcon={<UserPlus className="h-4 w-4" />}
            >
              Complete Player Registration
            </Button>
          </form>
        </CardContent>
      </Card>

      {/* Live Player Card Preview */}
      <div className="lg:col-span-5 flex flex-col items-center gap-4">
        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.12em] text-[#A78BFA]">
          <Sparkles className="h-3.5 w-3.5" />
          Live Auction Card Preview
        </div>
        <PlayerCard
          size="lg"
          theme={previewTheme}
          customization={{ backgroundPreset: bgPreset }}
          interactive={false}
          player={previewPlayer}
        />

        <div className="flex flex-wrap justify-center gap-1.5">
          {(Object.keys(PLAYER_CARD_THEMES) as PlayerCardThemeId[]).map((tid) => (
            <button
              key={tid}
              type="button"
              onClick={() => {
                setPreviewTheme(tid);
                setBgPreset(THEME_DEFAULT_BACKGROUND[tid]);
              }}
              className={cn(
                'rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition cursor-pointer',
                previewTheme === tid
                  ? 'border-[#6C4DFF] bg-[#6C4DFF]/20 text-[#D1C4FF]'
                  : 'border-[#292936] bg-[#0A0A0F] text-[#9292A3] hover:text-[#F5F5F7]'
              )}
            >
              {PLAYER_CARD_THEMES[tid].label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap justify-center gap-1.5">
          {(Object.keys(CARD_BACKGROUND_PRESETS) as CardBackgroundPresetId[]).map((bid) => (
            <button
              key={bid}
              type="button"
              onClick={() => setBgPreset(bid)}
              className={cn(
                'rounded-md border px-2 py-0.5 text-[10px] font-medium transition cursor-pointer',
                bgPreset === bid
                  ? 'border-[#A78BFA] bg-[#191923] text-[#F5F5F7]'
                  : 'border-[#292936] bg-[#0A0A0F] text-[#9292A3]'
              )}
            >
              {CARD_BACKGROUND_PRESETS[bid].label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap justify-center gap-2">
          <Button
            type="button"
            variant="secondary"
            size="sm"
            isLoading={downloadingCard}
            leftIcon={<Download className="h-3.5 w-3.5" />}
            onClick={handleDownloadPreviewCard}
          >
            Download PNG
          </Button>
          <Link href="/card-creator">
            <Button type="button" variant="outline" size="sm">
              Open Full Studio
            </Button>
          </Link>
        </div>
      </div>
    </div>
  );
}
