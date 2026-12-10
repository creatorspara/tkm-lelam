'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  LayoutDashboard,
  FileText,
  Users,
  KeyRound,
  UserPlus,
  CreditCard,
  Sliders,
  Gavel,
  CheckCircle2,
  XCircle,
  Shield,
  History,
  Download,
  Settings,
  Plus,
  Upload,
  Copy,
  Trash2,
  RotateCcw,
  ExternalLink,
} from 'lucide-react';
import type {
  TournamentRow,
  TeamRow,
  PlayerRow,
  PlayerCardRow,
  AuctionRow,
  BidRow,
  PurchaseRow,
} from '@/types/database';
import type { PlayerCardThemeId } from '@/brand/tokens';
import { PLAYER_CARD_THEMES } from '@/brand/tokens';
import { parseBulkPlayersCsv, SAMPLE_PLAYERS_CSV } from '@/lib/domain/auction-rules';
import { compressImageFileInBrowser } from '@/lib/utils/client-image-compress';
import { AuctioneerConsole, type LotWithPlayer } from '@/components/auction/AuctioneerConsole';
import { PlayerCard } from '@/components/cards/PlayerCard';
import { Tabs } from '@/components/ui/Tabs';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { FormField, Input, Select, Textarea } from '@/components/ui/Input';
import {
  TableContainer,
  TableHead,
  TableBody,
  TableRow,
  TableHeaderCell,
  TableCell,
} from '@/components/ui/Table';
import { EmptyState } from '@/components/ui/States';
import { useToast } from '@/components/ui/Toast';
import { formatCurrencyINR } from '@/lib/utils';

export interface JoinCodeSummary {
  id: string;
  team_id: string;
  code_prefix: string;
  expires_at: string;
  used_count: number;
  revoked_at: string | null;
  created_at: string;
}

export interface TournamentAdminWorkspaceProps {
  tournament: TournamentRow;
  teams: TeamRow[];
  joinCodes: JoinCodeSummary[];
  players: PlayerRow[];
  playerCards: PlayerCardRow[];
  auction: AuctionRow | null;
  lots: LotWithPlayer[];
  bids: BidRow[];
  purchases: PurchaseRow[];
  bgRemovalProvider: string;
  storageProvider: string;
}

export function TournamentAdminWorkspace({
  tournament,
  teams,
  joinCodes,
  players,
  playerCards,
  auction,
  lots,
  bids,
  purchases,
  bgRemovalProvider,
  storageProvider,
}: TournamentAdminWorkspaceProps) {
  const router = useRouter();
  const { pushToast } = useToast();
  const [activeTab, setActiveTab] = React.useState(
    auction?.status === 'live' || auction?.status === 'paused' ? 'live' : 'overview'
  );
  const [busy, setBusy] = React.useState(false);
  const [nowTimestamp] = React.useState(() => Date.now());

  // Profile & Config Form
  const [tName, setTName] = React.useState(tournament.name);
  const [tSeason, setTSeason] = React.useState(tournament.season);
  const [tVenue, setTVenue] = React.useState(tournament.venue ?? '');
  const [tAuctionDate, setTAuctionDate] = React.useState(() => {
    if (!tournament.auction_date) return '';
    const d = new Date(tournament.auction_date);
    if (Number.isNaN(d.getTime())) return '';
    return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
  });
  const [tDesc, setTDesc] = React.useState(tournament.description ?? '');
  const [tRegStatus, setTRegStatus] = React.useState(tournament.registration_status);
  const [tPubStatus, setTPubStatus] = React.useState(tournament.publication_status);
  const [tBasePrice, setTBasePrice] = React.useState(String(tournament.base_price_default));
  const [tCountdown, setTCountdown] = React.useState(String(tournament.countdown_seconds));
  const [tExtension, setTExtension] = React.useState(String(tournament.extend_on_late_bid_seconds));
  const [tIncrement, setTIncrement] = React.useState(String(auction?.bid_increment_default ?? 1000));

  // Team Form
  const [teamName, setTeamName] = React.useState('');
  const [teamShort, setTeamShort] = React.useState('');
  const [teamColor, setTeamColor] = React.useState('#6C4DFF');
  const [teamPurse, setTeamPurse] = React.useState(String(tournament.default_purse));

  // Join Code Form
  const [codeTeamId, setCodeTeamId] = React.useState(teams[0]?.id ?? '');
  const [latestGeneratedCode, setLatestGeneratedCode] = React.useState<{
    plainCode: string;
    teamName: string;
  } | null>(null);

  // Player Registration Form
  const [pName, setPName] = React.useState('');
  const [pDept, setPDept] = React.useState('CSE');
  const [pYear, setPYear] = React.useState('S7 B.Tech');
  const [pJersey, setPJersey] = React.useState('10');
  const [pPosition, setPPosition] = React.useState<'GK' | 'DEF' | 'MID' | 'FWD'>('MID');
  const [pBasePrice, setPBasePrice] = React.useState(String(tournament.base_price_default));
  const [pPac, setPPac] = React.useState('82');
  const [pSho, setPSho] = React.useState('78');
  const [pDri, setPDri] = React.useState('84');
  const [pPhy, setPPhy] = React.useState('76');
  const [bulkCsv, setBulkCsv] = React.useState('');
  const [playerSearch, setPlayerSearch] = React.useState('');
  const [playerFilterPos, setPlayerFilterPos] = React.useState('ALL');
  const [uploadingPlayerId, setUploadingPlayerId] = React.useState<string | null>(null);

  // Player Card Generator
  const [cardTheme, setCardTheme] = React.useState<PlayerCardThemeId>('classic_purple');

  const refresh = () => router.refresh();

  const saveProfileOrConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await fetch(`/api/tournaments/${tournament.slug}/profile`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: tName,
          season: tSeason,
          venue: tVenue,
          auction_date: tAuctionDate ? new Date(tAuctionDate).toISOString() : null,
          description: tDesc,
          registration_status: tRegStatus,
          publication_status: tPubStatus,
          base_price_default: Number(tBasePrice),
          countdown_seconds: Number(tCountdown),
          extend_on_late_bid_seconds: Number(tExtension),
          bid_increment_default: Number(tIncrement),
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        pushToast({ tone: 'error', title: 'Save failed', description: json.error });
        return;
      }
      pushToast({ tone: 'success', title: 'Tournament configuration saved' });
      refresh();
    } finally {
      setBusy(false);
    }
  };

  const createTeam = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await fetch(`/api/tournaments/${tournament.slug}/teams`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: teamName,
          shortCode: teamShort,
          primaryColor: teamColor,
          initialPurse: Number(teamPurse),
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        pushToast({ tone: 'error', title: 'Team creation failed', description: json.error });
        return;
      }
      pushToast({ tone: 'success', title: `Team "${json.team.name}" created` });
      setTeamName('');
      setTeamShort('');
      refresh();
    } finally {
      setBusy(false);
    }
  };

  const teamAction = async (
    teamId: string,
    action: 'suspend' | 'activate' | 'revoke_owner'
  ) => {
    const res = await fetch(`/api/tournaments/${tournament.slug}/teams`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ teamId, action }),
    });
    if (!res.ok) {
      pushToast({ tone: 'error', title: 'Team action failed' });
      return;
    }
    pushToast({ tone: 'success', title: 'Team updated' });
    refresh();
  };

  const generateJoinCode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!codeTeamId) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/tournaments/${tournament.slug}/join-codes`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ teamId: codeTeamId, expiresInHours: 72 }),
      });
      const json = await res.json();
      if (!res.ok) {
        pushToast({ tone: 'error', title: 'Code generation failed', description: json.error });
        return;
      }
      const targetTeam = teams.find((t) => t.id === codeTeamId);
      setLatestGeneratedCode({
        plainCode: json.plainCode,
        teamName: targetTeam?.name ?? 'Team',
      });
      pushToast({
        tone: 'success',
        title: 'One-time code generated',
        description: 'Copy it now — the plaintext code is shown only once.',
      });
      refresh();
    } finally {
      setBusy(false);
    }
  };

  const revokeJoinCode = async (codeId: string) => {
    const res = await fetch(
      `/api/tournaments/${tournament.slug}/join-codes?id=${encodeURIComponent(codeId)}`,
      { method: 'DELETE' }
    );
    if (!res.ok) {
      pushToast({ tone: 'error', title: 'Failed to revoke code' });
      return;
    }
    pushToast({ tone: 'info', title: 'Code revoked' });
    refresh();
  };

  const registerPlayer = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await fetch(`/api/tournaments/${tournament.slug}/players`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fullName: pName,
          department: pDept,
          academicYear: pYear,
          jerseyNumber: Number(pJersey),
          position: pPosition,
          basePrice: Number(pBasePrice),
          stats: {
            pac: Number(pPac),
            sho: Number(pSho),
            dri: Number(pDri),
            phy: Number(pPhy),
          },
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        pushToast({ tone: 'error', title: 'Registration failed', description: json.error });
        return;
      }
      pushToast({ tone: 'success', title: `Registered ${json.player.full_name}` });
      setPName('');
      refresh();
    } finally {
      setBusy(false);
    }
  };

  const importBulkCsv = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await fetch(`/api/tournaments/${tournament.slug}/players/bulk`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ csvText: bulkCsv }),
      });
      const json = await res.json();
      if (!res.ok) {
        pushToast({
          tone: 'error',
          title: 'CSV import failed',
          description: json.rowErrors?.[0]?.message ?? json.error,
        });
        return;
      }
      pushToast({ tone: 'success', title: `Imported ${json.count} players` });
      setBulkCsv('');
      refresh();
    } finally {
      setBusy(false);
    }
  };

  const uploadPlayerPhoto = async (playerId: string, rawFile: File) => {
    setUploadingPlayerId(playerId);
    try {
      const compressedFile = await compressImageFileInBrowser(rawFile, {
        maxDimension: 1024,
        quality: 0.84,
      });
      const fd = new FormData();
      fd.append('playerId', playerId);
      fd.append('file', compressedFile);
      const res = await fetch(`/api/tournaments/${tournament.slug}/players/upload`, {
        method: 'POST',
        body: fd,
      });
      const json = await res.json();
      if (!res.ok) {
        pushToast({ tone: 'error', title: 'Upload failed', description: json.error });
        return;
      }
      pushToast({
        tone: json.bgRemovalStatus === 'completed' ? 'success' : 'info',
        title: 'Photo compressed to WebP & stored in B2',
        description: json.message,
      });
      refresh();
    } finally {
      setUploadingPlayerId(null);
    }
  };

  const generateAllCards = async (targetIds?: string[]) => {
    const ids = targetIds ?? players.map((p) => p.id);
    if (ids.length === 0) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/tournaments/${tournament.slug}/cards/generate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ playerIds: ids, theme: cardTheme }),
      });
      const json = await res.json();
      if (!res.ok) {
        pushToast({ tone: 'error', title: 'Card generation failed', description: json.error });
        return;
      }
      pushToast({
        tone: 'success',
        title: `Generated ${json.cards.length} player cards`,
        description: `Theme: ${PLAYER_CARD_THEMES[cardTheme].label}`,
      });
      refresh();
    } finally {
      setBusy(false);
    }
  };

  const requeuePlayer = async (playerId: string) => {
    const res = await fetch(`/api/tournaments/${tournament.slug}/players`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ playerId, requeueUnsold: true }),
    });
    if (res.ok) {
      pushToast({ tone: 'success', title: 'Player returned to auction pool' });
      refresh();
    }
  };

  const filteredPlayers = players.filter((p) => {
    const matchesSearch =
      p.full_name.toLowerCase().includes(playerSearch.toLowerCase()) ||
      p.department.toLowerCase().includes(playerSearch.toLowerCase());
    const matchesPos = playerFilterPos === 'ALL' || p.position === playerFilterPos;
    return matchesSearch && matchesPos;
  });

  const soldPlayers = players.filter((p) => p.auction_status === 'sold');
  const unsoldPlayers = players.filter((p) => p.auction_status === 'unsold');

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#292936] pb-5">
        <div>
          <div className="flex items-center gap-2">
            <Badge variant="purple">Tournament Admin Workspace</Badge>
            <Badge variant={tournament.publication_status === 'published' ? 'success' : 'warning'}>
              {tournament.publication_status}
            </Badge>
          </div>
          <h1 className="mt-2 text-2xl font-bold text-[#F5F5F7]">
            {tournament.name} · {tournament.season}
          </h1>
          <p className="text-xs text-[#9292A3]">{tournament.venue || 'TKM College of Engineering'}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            variant={activeTab === 'live' ? 'primary' : 'success'}
            size="sm"
            leftIcon={<Gavel className="h-3.5 w-3.5" />}
            onClick={() => setActiveTab('live')}
          >
            Auctioneer Console
          </Button>
          <Link href={`/tournaments/${tournament.slug}/live`} target="_blank">
            <Button variant="outline" size="sm" rightIcon={<ExternalLink className="h-3.5 w-3.5" />}>
              Public Live Screen
            </Button>
          </Link>
          <a href={`/api/tournaments/${tournament.slug}/reports/export`}>
            <Button variant="secondary" size="sm" leftIcon={<Download className="h-3.5 w-3.5" />}>
              Export CSV Report
            </Button>
          </a>
        </div>
      </div>

      {/* 14-Section Workspace Navigation */}
      <Tabs
        layoutId="tournament-admin-tabs"
        activeTab={activeTab}
        onChange={setActiveTab}
        tabs={[
          { id: 'overview', label: '1. Overview', icon: <LayoutDashboard className="h-3.5 w-3.5" /> },
          { id: 'profile', label: '2. Profile', icon: <FileText className="h-3.5 w-3.5" /> },
          { id: 'teams', label: '3. Teams', icon: <Users className="h-3.5 w-3.5" />, badge: teams.length },
          { id: 'codes', label: '4. Join Codes', icon: <KeyRound className="h-3.5 w-3.5" /> },
          { id: 'players', label: '5. Players', icon: <UserPlus className="h-3.5 w-3.5" />, badge: players.length },
          { id: 'cards', label: '6. Cards', icon: <CreditCard className="h-3.5 w-3.5" />, badge: playerCards.length },
          { id: 'config', label: '7. Auction Config', icon: <Sliders className="h-3.5 w-3.5" /> },
          { id: 'live', label: '8. Live Auction', icon: <Gavel className="h-3.5 w-3.5" /> },
          { id: 'sold', label: '9. Sold', icon: <CheckCircle2 className="h-3.5 w-3.5" />, badge: soldPlayers.length },
          { id: 'unsold', label: '10. Unsold', icon: <XCircle className="h-3.5 w-3.5" />, badge: unsoldPlayers.length },
          { id: 'squads', label: '11. Squads', icon: <Shield className="h-3.5 w-3.5" /> },
          { id: 'history', label: '12. History', icon: <History className="h-3.5 w-3.5" /> },
          { id: 'reports', label: '13. Reports', icon: <Download className="h-3.5 w-3.5" /> },
          { id: 'settings', label: '14. Settings', icon: <Settings className="h-3.5 w-3.5" /> },
        ]}
      />

      {/* 1. OVERVIEW */}
      {activeTab === 'overview' && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            {[
              { label: 'Teams', value: `${teams.filter((t) => t.status === 'active').length}/${teams.length} Claimed` },
              { label: 'Players Registered', value: players.length },
              { label: 'Players Sold', value: soldPlayers.length },
              {
                label: 'Total Spend',
                value: formatCurrencyINR(purchases.reduce((s, p) => s + Number(p.purchase_price), 0)),
              },
            ].map((item) => (
              <Card key={item.label}>
                <CardContent className="p-4">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-[#9292A3]">
                    {item.label}
                  </p>
                  <p className="mt-2 text-2xl font-bold tabular-nums text-[#F5F5F7]">
                    {item.value}
                  </p>
                </CardContent>
              </Card>
            ))}
          </div>

          <Card>
            <CardHeader>
              <div>
                <CardTitle>Quick Launch Checklist</CardTitle>
                <CardDescription>Prepare your tournament for live bidding.</CardDescription>
              </div>
              <Button onClick={() => setActiveTab('live')} leftIcon={<Gavel className="h-4 w-4" />}>
                Open Live Auction Desk
              </Button>
            </CardHeader>
            <CardContent className="grid grid-cols-1 gap-3 sm:grid-cols-3 text-xs">
              <div className="rounded-xl border border-[#292936] bg-[#0A0A0F] p-4">
                <p className="font-semibold text-[#D1C4FF]">1. Create Teams &amp; Issue Codes</p>
                <p className="mt-1 text-[#9292A3]">Pre-create franchises and send single-use join codes to owners.</p>
              </div>
              <div className="rounded-xl border border-[#292936] bg-[#0A0A0F] p-4">
                <p className="font-semibold text-[#D1C4FF]">2. Register Players &amp; Cards</p>
                <p className="mt-1 text-[#9292A3]">Import players via CSV or form, upload photos, and render PNG cards.</p>
              </div>
              <div className="rounded-xl border border-[#292936] bg-[#0A0A0F] p-4">
                <p className="font-semibold text-[#D1C4FF]">3. Run Live Auction</p>
                <p className="mt-1 text-[#9292A3]">Present lots, monitor real-time bids, and settle purchases atomically.</p>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* 2. TOURNAMENT PROFILE */}
      {activeTab === 'profile' && (
        <Card className="max-w-2xl">
          <CardHeader>
            <div>
              <CardTitle>Tournament Profile</CardTitle>
              <CardDescription>Public identity, venue, and registration visibility.</CardDescription>
            </div>
          </CardHeader>
          <CardContent>
            <form onSubmit={saveProfileOrConfig} className="space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <FormField id="tp-name" label="Tournament Name" required>
                  <Input id="tp-name" value={tName} onChange={(e) => setTName(e.target.value)} required />
                </FormField>
                <FormField id="tp-season" label="Season" required>
                  <Input id="tp-season" value={tSeason} onChange={(e) => setTSeason(e.target.value)} required />
                </FormField>
              </div>
            <FormField id="tp-venue" label="Venue">
                <Input id="tp-venue" value={tVenue} onChange={(e) => setTVenue(e.target.value)} />
              </FormField>
              <FormField id="tp-auction-date" label="Scheduled Auction Date & Time">
                <Input
                  id="tp-auction-date"
                  type="datetime-local"
                  value={tAuctionDate}
                  onChange={(e) => setTAuctionDate(e.target.value)}
                />
              </FormField>
              <div className="rounded-xl border border-[#292936] bg-[#0A0A0F] p-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold text-[#F5F5F7]">Tournament Crest / Logo</p>
                  <p className="text-[11px] text-[#9292A3]">
                    Stored in heavy object storage ({storageProvider}).
                  </p>
                </div>
                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#292936] bg-[#191923] px-3 py-2 text-xs font-medium text-[#F5F5F7] hover:border-[#6C4DFF]">
                  <Upload className="h-3.5 w-3.5 text-[#A78BFA]" />
                  Upload Logo
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp,image/svg+xml"
                    className="sr-only"
                    onChange={async (e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      const fd = new FormData();
                      fd.append('assetType', 'tournament_logo');
                      fd.append('file', file);
                      const res = await fetch(`/api/tournaments/${tournament.slug}/assets/upload`, {
                        method: 'POST',
                        body: fd,
                      });
                      const json = await res.json();
                      if (!res.ok) {
                        pushToast({ tone: 'error', title: 'Logo upload failed', description: json.error });
                        return;
                      }
                      pushToast({
                        tone: 'success',
                        title: 'Tournament logo uploaded',
                        description: `Stored via ${json.provider}`,
                      });
                      refresh();
                    }}
                  />
                </label>
              </div>
              <FormField id="tp-desc" label="Description">
                <Textarea id="tp-desc" value={tDesc} onChange={(e) => setTDesc(e.target.value)} />
              </FormField>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <FormField id="tp-reg" label="Registration Status">
                  <Select
                    id="tp-reg"
                    value={tRegStatus}
                    onChange={(e) => setTRegStatus(e.target.value as 'draft' | 'open' | 'closed')}
                  >
                    <option value="draft">Draft</option>
                    <option value="open">Open</option>
                    <option value="closed">Closed</option>
                  </Select>
                </FormField>
                <FormField id="tp-pub" label="Publication Status">
                  <Select
                    id="tp-pub"
                    value={tPubStatus}
                    onChange={(e) => setTPubStatus(e.target.value as 'draft' | 'published' | 'archived')}
                  >
                    <option value="draft">Draft</option>
                    <option value="published">Published</option>
                    <option value="archived">Archived</option>
                  </Select>
                </FormField>
              </div>
              <Button type="submit" isLoading={busy}>
                Save Profile
              </Button>
            </form>
          </CardContent>
        </Card>
      )}

      {/* 3. TEAM MANAGEMENT */}
      {activeTab === 'teams' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <Card className="lg:col-span-4">
            <CardHeader>
              <div>
                <CardTitle>Create Franchise Team</CardTitle>
                <CardDescription>Teams are pre-created here and claimed once via code.</CardDescription>
              </div>
            </CardHeader>
            <CardContent>
              <form onSubmit={createTeam} className="space-y-4">
                <FormField id="tm-name" label="Team Name" required>
                  <Input
                    id="tm-name"
                    value={teamName}
                    onChange={(e) => setTeamName(e.target.value)}
                    placeholder="e.g. Kaira Dagha"
                    required
                  />
                </FormField>
                <div className="grid grid-cols-2 gap-3">
                  <FormField id="tm-short" label="Short Code" required>
                    <Input
                      id="tm-short"
                      maxLength={8}
                      value={teamShort}
                      onChange={(e) => setTeamShort(e.target.value.toUpperCase())}
                      placeholder="KDFC"
                      required
                    />
                  </FormField>
                  <FormField id="tm-color" label="Accent Color" required>
                    <Input
                      id="tm-color"
                      type="color"
                      value={teamColor}
                      onChange={(e) => setTeamColor(e.target.value)}
                      className="p-1"
                    />
                  </FormField>
                </div>
                <FormField id="tm-purse" label="Initial Purse (₹)" required>
                  <Input
                    id="tm-purse"
                    type="number"
                    value={teamPurse}
                    onChange={(e) => setTeamPurse(e.target.value)}
                    required
                  />
                </FormField>
                <Button type="submit" isLoading={busy} className="w-full" leftIcon={<Plus className="h-4 w-4" />}>
                  Add Team
                </Button>
              </form>
            </CardContent>
          </Card>

          <div className="lg:col-span-8">
            <TableContainer>
              <TableHead>
                <tr>
                  <TableHeaderCell>Team</TableHeaderCell>
                  <TableHeaderCell>Purse Remaining</TableHeaderCell>
                  <TableHeaderCell>Status</TableHeaderCell>
                  <TableHeaderCell>Controls</TableHeaderCell>
                </tr>
              </TableHead>
              <TableBody>
                {teams.map((t) => (
                  <TableRow key={t.id}>
                    <TableCell>
                      <div className="flex items-center gap-3">
                        <span
                          className="flex h-8 w-8 items-center justify-center rounded-lg text-[11px] font-bold text-white"
                          style={{ backgroundColor: t.primary_color }}
                        >
                          {t.short_code}
                        </span>
                        <span className="font-semibold text-[#F5F5F7]">{t.name}</span>
                      </div>
                    </TableCell>
                    <TableCell className="tabular-nums">
                      {formatCurrencyINR(t.remaining_purse)} / {formatCurrencyINR(t.initial_purse)}
                    </TableCell>
                    <TableCell>
                      <Badge
                        variant={
                          t.status === 'active'
                            ? 'success'
                            : t.status === 'unclaimed'
                              ? 'warning'
                              : 'danger'
                        }
                      >
                        {t.status}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <div className="flex flex-wrap gap-2">
                        {t.owner_user_id && (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => teamAction(t.id, 'revoke_owner')}
                          >
                            Reset Owner
                          </Button>
                        )}
                        <Button
                          size="sm"
                          variant={t.status === 'suspended' ? 'success' : 'danger'}
                          onClick={() =>
                            teamAction(t.id, t.status === 'suspended' ? 'activate' : 'suspend')
                          }
                        >
                          {t.status === 'suspended' ? 'Activate' : 'Suspend'}
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </TableContainer>
          </div>
        </div>
      )}

      {/* 4. JOIN CODES */}
      {activeTab === 'codes' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <Card className="lg:col-span-5">
            <CardHeader>
              <div>
                <CardTitle>Generate Single-Use Join Code</CardTitle>
                <CardDescription>
                  Codes are SHA-256 hashed in the database. Copy the generated code immediately.
                </CardDescription>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <form onSubmit={generateJoinCode} className="space-y-4">
                <FormField id="jc-team" label="Target Unclaimed Team" required>
                  <Select
                    id="jc-team"
                    value={codeTeamId}
                    onChange={(e) => setCodeTeamId(e.target.value)}
                    required
                  >
                    {teams.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name} ({t.status})
                      </option>
                    ))}
                  </Select>
                </FormField>
                <Button type="submit" isLoading={busy} disabled={teams.length === 0} className="w-full">
                  Generate Cryptographic Code
                </Button>
              </form>

              {latestGeneratedCode && (
                <div className="rounded-xl border border-[#27C98A]/50 bg-[#27C98A]/10 p-4 space-y-2">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-[#27C98A]">
                    One-Time Code for {latestGeneratedCode.teamName}
                  </p>
                  <div className="flex items-center justify-between gap-2 rounded-lg bg-[#0A0A0F] px-3 py-2">
                    <code className="font-mono text-base font-bold text-[#F5F5F7]">
                      {latestGeneratedCode.plainCode}
                    </code>
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => {
                        void navigator.clipboard.writeText(latestGeneratedCode.plainCode);
                        pushToast({ tone: 'success', title: 'Copied invitation code' });
                      }}
                      leftIcon={<Copy className="h-3.5 w-3.5" />}
                    >
                      Copy
                    </Button>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          <div className="lg:col-span-7">
            <TableContainer>
              <TableHead>
                <tr>
                  <TableHeaderCell>Prefix</TableHeaderCell>
                  <TableHeaderCell>Team</TableHeaderCell>
                  <TableHeaderCell>Status</TableHeaderCell>
                  <TableHeaderCell>Expires</TableHeaderCell>
                  <TableHeaderCell>Action</TableHeaderCell>
                </tr>
              </TableHead>
              <TableBody>
                {joinCodes.map((c) => {
                  const tm = teams.find((t) => t.id === c.team_id);
                  const state = c.revoked_at
                    ? 'Revoked'
                    : c.used_count >= 1
                      ? 'Consumed'
                      : new Date(c.expires_at).getTime() < nowTimestamp
                        ? 'Expired'
                        : 'Active';
                  return (
                    <TableRow key={c.id}>
                      <TableCell className="font-mono text-xs text-[#D1C4FF]">
                        {c.code_prefix}••••
                      </TableCell>
                      <TableCell>{tm?.name ?? c.team_id}</TableCell>
                      <TableCell>
                        <Badge
                          variant={
                            state === 'Active'
                              ? 'success'
                              : state === 'Consumed'
                                ? 'purple'
                                : 'danger'
                          }
                        >
                          {state}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-xs text-[#9292A3]">
                        {new Date(c.expires_at).toLocaleDateString()}
                      </TableCell>
                      <TableCell>
                        {state === 'Active' && (
                          <Button
                            size="sm"
                            variant="danger"
                            onClick={() => revokeJoinCode(c.id)}
                            leftIcon={<Trash2 className="h-3.5 w-3.5" />}
                          >
                            Revoke
                          </Button>
                        )}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </TableContainer>
          </div>
        </div>
      )}

      {/* 5. PLAYER REGISTRATION */}
      {activeTab === 'players' && (
        <div className="space-y-6">
          <Card className="border-[#6C4DFF]/35 bg-[#12121A]">
            <CardContent className="flex flex-wrap items-center justify-between gap-4 p-4">
              <div>
                <p className="text-xs font-semibold text-[#F5F5F7]">
                  Public Player Self-Registration Link
                </p>
                <p className="text-[11px] text-[#9292A3]">
                  Share this link so players can register themselves with WebP-compressed portraits stored in Backblaze B2 (Registration status: <strong className="text-[#D1C4FF]">{tournament.registration_status}</strong>).
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => {
                    const url = `${window.location.origin}/tournaments/${tournament.slug}/register`;
                    void navigator.clipboard.writeText(url);
                    pushToast({ tone: 'success', title: 'Registration link copied!', description: url });
                  }}
                  leftIcon={<Copy className="h-3.5 w-3.5" />}
                >
                  Copy Player Registration Link
                </Button>
                <Link href={`/tournaments/${tournament.slug}/register`} target="_blank">
                  <Button size="sm" variant="outline" rightIcon={<ExternalLink className="h-3.5 w-3.5" />}>
                    Open Form
                  </Button>
                </Link>
              </div>
            </CardContent>
          </Card>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <Card className="lg:col-span-6">
              <CardHeader>
                <div>
                  <CardTitle>Register Individual Player</CardTitle>
                  <CardDescription>Automatically queued into the tournament auction pool.</CardDescription>
                </div>
              </CardHeader>
              <CardContent>
                <form onSubmit={registerPlayer} className="space-y-3">
                  <FormField id="pl-name" label="Full Name" required>
                    <Input id="pl-name" value={pName} onChange={(e) => setPName(e.target.value)} placeholder="N. Abhilash" required />
                  </FormField>
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                    <FormField id="pl-dept" label="Department" required>
                      <Input id="pl-dept" value={pDept} onChange={(e) => setPDept(e.target.value)} required />
                    </FormField>
                    <FormField id="pl-year" label="Academic Year" required>
                      <Input id="pl-year" value={pYear} onChange={(e) => setPYear(e.target.value)} required />
                    </FormField>
                    <FormField id="pl-jersey" label="Jersey #" required>
                      <Input id="pl-jersey" type="number" min={0} max={99} value={pJersey} onChange={(e) => setPJersey(e.target.value)} required />
                    </FormField>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <FormField id="pl-pos" label="Position" required>
                      <Select id="pl-pos" value={pPosition} onChange={(e) => setPPosition(e.target.value as 'GK' | 'DEF' | 'MID' | 'FWD')}>
                        <option value="GK">GK</option>
                        <option value="DEF">DEF</option>
                        <option value="MID">MID</option>
                        <option value="FWD">FWD</option>
                      </Select>
                    </FormField>
                    <FormField id="pl-base" label="Base Price (₹)" required>
                      <Input id="pl-base" type="number" value={pBasePrice} onChange={(e) => setPBasePrice(e.target.value)} required />
                    </FormField>
                  </div>
                  <div className="grid grid-cols-4 gap-2">
                    <FormField id="st-pac" label="PAC"><Input id="st-pac" type="number" min={1} max={99} value={pPac} onChange={(e) => setPPac(e.target.value)} /></FormField>
                    <FormField id="st-sho" label="SHO"><Input id="st-sho" type="number" min={1} max={99} value={pSho} onChange={(e) => setPSho(e.target.value)} /></FormField>
                    <FormField id="st-dri" label="DRI"><Input id="st-dri" type="number" min={1} max={99} value={pDri} onChange={(e) => setPDri(e.target.value)} /></FormField>
                    <FormField id="st-phy" label="PHY"><Input id="st-phy" type="number" min={1} max={99} value={pPhy} onChange={(e) => setPPhy(e.target.value)} /></FormField>
                  </div>
                  <Button type="submit" isLoading={busy} leftIcon={<UserPlus className="h-4 w-4" />}>
                    Register Player
                  </Button>
                </form>
              </CardContent>
            </Card>

            <Card className="lg:col-span-6">
              <CardHeader className="flex-col sm:flex-row sm:items-center">
                <div>
                  <CardTitle>Bulk CSV Import (.csv File or Paste)</CardTitle>
                  <CardDescription>
                    Columns: <code>full_name,department,academic_year,jersey_number,position,base_price</code>
                  </CardDescription>
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    const blob = new Blob([SAMPLE_PLAYERS_CSV], { type: 'text/csv;charset=utf-8;' });
                    const url = URL.createObjectURL(blob);
                    const a = document.createElement('a');
                    a.href = url;
                    a.download = 'tkm-lelam-players-sample.csv';
                    a.click();
                    URL.revokeObjectURL(url);
                  }}
                  leftIcon={<Download className="h-3.5 w-3.5" />}
                >
                  Download Sample CSV
                </Button>
              </CardHeader>
              <CardContent className="space-y-4">
                <label className="flex cursor-pointer flex-col items-center justify-center gap-1.5 rounded-xl border border-dashed border-[#6C4DFF]/45 bg-[#0A0A0F] px-4 py-4 text-center transition-colors hover:border-[#6C4DFF]">
                  <Upload className="h-5 w-5 text-[#A78BFA]" />
                  <span className="text-xs font-semibold text-[#F5F5F7]">
                    Click to upload a <code>.csv</code> file
                  </span>
                  <span className="text-[11px] text-[#9292A3]">
                    Or paste CSV rows directly below
                  </span>
                  <input
                    type="file"
                    accept=".csv,text/csv"
                    className="sr-only"
                    onChange={async (e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      if (file.size > 1024 * 1024) {
                        pushToast({ tone: 'error', title: 'CSV file exceeds 1 MB limit.' });
                        return;
                      }
                      const text = await file.text();
                      setBulkCsv(text);
                      const parsed = parseBulkPlayersCsv(text);
                      pushToast({
                        tone: parsed.errors.length > 0 ? 'warning' : 'success',
                        title: `Loaded ${file.name}`,
                        description:
                          parsed.errors.length > 0
                            ? `${parsed.players.length} valid rows, ${parsed.errors.length} error(s) detected.`
                            : `${parsed.players.length} players ready to import.`,
                      });
                    }}
                  />
                </label>

                <form onSubmit={importBulkCsv} className="space-y-3">
                  <Textarea
                    rows={5}
                    value={bulkCsv}
                    onChange={(e) => setBulkCsv(e.target.value)}
                    placeholder={`S. Rahul,CSE,S7 B.Tech,10,MID,10000\nN. Abhilash,MECH,S5 B.Tech,11,FWD,12000`}
                    className="font-mono text-xs"
                  />
                  {bulkCsv.trim().length > 0 && (() => {
                    const preview = parseBulkPlayersCsv(bulkCsv);
                    return (
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="text-[#27C98A]">
                          {preview.players.length} valid player(s) parsed
                        </span>
                        {preview.errors.length > 0 && (
                          <span className="text-[#F06464]">
                            Line {preview.errors[0].line}: {preview.errors[0].message}
                          </span>
                        )}
                      </div>
                    );
                  })()}
                  <Button type="submit" isLoading={busy} variant="secondary" leftIcon={<Upload className="h-4 w-4" />}>
                    Import Players
                  </Button>
                </form>
              </CardContent>
            </Card>
          </div>

          {/* Search & Table */}
          <div className="flex flex-wrap items-center gap-3">
            <Input
              placeholder="Search player name or department..."
              value={playerSearch}
              onChange={(e) => setPlayerSearch(e.target.value)}
              className="max-w-xs"
            />
            <Select
              value={playerFilterPos}
              onChange={(e) => setPlayerFilterPos(e.target.value)}
              className="w-36"
            >
              <option value="ALL">All Positions</option>
              <option value="GK">GK</option>
              <option value="DEF">DEF</option>
              <option value="MID">MID</option>
              <option value="FWD">FWD</option>
            </Select>
          </div>

          <TableContainer>
            <TableHead>
              <tr>
                <TableHeaderCell>Player</TableHeaderCell>
                <TableHeaderCell>Position</TableHeaderCell>
                <TableHeaderCell>Base Price</TableHeaderCell>
                <TableHeaderCell>Photo / Cutout</TableHeaderCell>
                <TableHeaderCell>Status</TableHeaderCell>
              </tr>
            </TableHead>
            <TableBody>
              {filteredPlayers.map((p) => (
                <TableRow key={p.id}>
                  <TableCell>
                    <p className="font-semibold text-[#F5F5F7]">
                      #{p.jersey_number} {p.full_name}
                    </p>
                    <p className="text-xs text-[#9292A3]">
                      {p.department} · {p.academic_year}
                    </p>
                  </TableCell>
                  <TableCell><Badge variant="purple">{p.position}</Badge></TableCell>
                  <TableCell className="tabular-nums">{formatCurrencyINR(p.base_price)}</TableCell>
                  <TableCell>
                    <div className="flex items-center gap-2">
                      <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#292936] bg-[#191923] px-2.5 py-1.5 text-xs font-medium text-[#F5F5F7] hover:border-[#6C4DFF]">
                        <Upload className="h-3.5 w-3.5 text-[#A78BFA]" />
                        {uploadingPlayerId === p.id ? 'Uploading...' : 'Upload Photo'}
                        <input
                          type="file"
                          accept="image/*"
                          className="sr-only"
                          onChange={(e) => {
                            const f = e.target.files?.[0];
                            if (f) void uploadPlayerPhoto(p.id, f);
                          }}
                        />
                      </label>
                      <Badge
                        variant={
                          p.bg_removal_status === 'completed'
                            ? 'success'
                            : p.bg_removal_status === 'fallback'
                              ? 'warning'
                              : 'default'
                        }
                      >
                        {p.bg_removal_status}
                      </Badge>
                    </div>
                  </TableCell>
                  <TableCell>
                    <Badge variant={p.auction_status === 'sold' ? 'success' : p.auction_status === 'unsold' ? 'danger' : 'default'}>
                      {p.auction_status}
                    </Badge>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </TableContainer>
        </div>
      )}

      {/* 6. PLAYER CARDS */}
      {activeTab === 'cards' && (
        <div className="space-y-6">
          <Card>
            <CardHeader className="flex-col sm:flex-row sm:items-center">
              <div>
                <CardTitle>Automatic Player Card Studio</CardTitle>
                <CardDescription>
                  Select a TKM LELAM card theme, generate database assets, and export high-resolution PNGs. Background removal adapter: <code>{bgRemovalProvider}</code>.
                </CardDescription>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Select
                  value={cardTheme}
                  onChange={(e) => setCardTheme(e.target.value as PlayerCardThemeId)}
                  className="w-48"
                >
                  {(Object.keys(PLAYER_CARD_THEMES) as PlayerCardThemeId[]).map((id) => (
                    <option key={id} value={id}>
                      {PLAYER_CARD_THEMES[id].label}
                    </option>
                  ))}
                </Select>
                <Button isLoading={busy} onClick={() => generateAllCards()}>
                  Generate All Cards ({players.length})
                </Button>
              </div>
            </CardHeader>
          </Card>

          {players.length === 0 ? (
            <EmptyState
              title="No players registered"
              description="Register players first to generate exportable TKM LELAM player cards."
            />
          ) : (
            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3 justify-items-center">
              {players.map((p) => {
                const existingCard = playerCards.find(
                  (c) => c.player_id === p.id && c.theme === cardTheme
                );
                return (
                  <div key={p.id} className="flex flex-col items-center gap-3">
                    <PlayerCard
                      theme={cardTheme}
                      player={{
                        id: p.id,
                        fullName: p.full_name,
                        department: p.department,
                        academicYear: p.academic_year,
                        jerseyNumber: p.jersey_number,
                        position: p.position,
                        basePrice: p.base_price,
                        soldPrice: p.sold_price,
                        photoUrl: p.photo_cutout_url || p.photo_original_url,
                        stats: p.stats,
                        tournamentName: tournament.name,
                        status: p.auction_status,
                      }}
                    />
                    <div className="flex items-center gap-2">
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => generateAllCards([p.id])}
                      >
                        {existingCard ? 'Regenerate' : 'Save Card'}
                      </Button>
                      {existingCard && (
                        <a
                          href={`/api/cards/${existingCard.id}/png`}
                          download={`${p.full_name.replace(/\s+/g, '-')}-${cardTheme}.png`}
                        >
                          <Button size="sm" variant="primary" leftIcon={<Download className="h-3.5 w-3.5" />}>
                            Export PNG
                          </Button>
                        </a>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* 7. AUCTION CONFIGURATION */}
      {activeTab === 'config' && (
        <Card className="max-w-xl">
          <CardHeader>
            <div>
              <CardTitle>Auction Rules &amp; Timer Configuration</CardTitle>
              <CardDescription>Configure bidding increments, lot countdowns, and late-bid extensions.</CardDescription>
            </div>
          </CardHeader>
          <CardContent>
            <form onSubmit={saveProfileOrConfig} className="space-y-4">
              <FormField id="ac-date" label="Scheduled Auction Start Date & Time">
                <Input
                  id="ac-date"
                  type="datetime-local"
                  value={tAuctionDate}
                  onChange={(e) => setTAuctionDate(e.target.value)}
                />
              </FormField>
              <FormField id="ac-base" label="Default Base Price (₹)">
                <Input id="ac-base" type="number" value={tBasePrice} onChange={(e) => setTBasePrice(e.target.value)} />
              </FormField>
              <FormField id="ac-inc" label="Minimum Bid Increment (₹)">
                <Input id="ac-inc" type="number" value={tIncrement} onChange={(e) => setTIncrement(e.target.value)} />
              </FormField>
              <div className="grid grid-cols-2 gap-4">
                <FormField id="ac-timer" label="Lot Countdown (seconds)">
                  <Input id="ac-timer" type="number" min={10} max={300} value={tCountdown} onChange={(e) => setTCountdown(e.target.value)} />
                </FormField>
                <FormField id="ac-ext" label="Late-Bid Extension (seconds)">
                  <Input id="ac-ext" type="number" min={0} max={60} value={tExtension} onChange={(e) => setTExtension(e.target.value)} />
                </FormField>
              </div>
              <Button type="submit" isLoading={busy}>
                Save Auction Config
              </Button>
            </form>
          </CardContent>
        </Card>
      )}

      {/* 8. LIVE AUCTION */}
      {activeTab === 'live' && (
        <AuctioneerConsole
          tournament={tournament}
          initialAuction={auction}
          initialTeams={teams}
          initialLots={lots}
          initialBids={bids}
          onMutated={refresh}
        />
      )}

      {/* 9. SOLD PLAYERS */}
      {activeTab === 'sold' && (
        <TableContainer>
          <TableHead>
            <tr>
              <TableHeaderCell>Player</TableHeaderCell>
              <TableHeaderCell>Position</TableHeaderCell>
              <TableHeaderCell>Winning Team</TableHeaderCell>
              <TableHeaderCell>Sold Price</TableHeaderCell>
            </tr>
          </TableHead>
          <TableBody>
            {soldPlayers.map((p) => {
              const tm = teams.find((t) => t.id === p.sold_to_team_id);
              return (
                <TableRow key={p.id}>
                  <TableCell className="font-semibold">{p.full_name}</TableCell>
                  <TableCell><Badge variant="purple">{p.position}</Badge></TableCell>
                  <TableCell>{tm?.name ?? 'Team'}</TableCell>
                  <TableCell className="font-bold tabular-nums text-[#27C98A]">
                    {formatCurrencyINR(p.sold_price)}
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </TableContainer>
      )}

      {/* 10. UNSOLD PLAYERS */}
      {activeTab === 'unsold' && (
        <TableContainer>
          <TableHead>
            <tr>
              <TableHeaderCell>Player</TableHeaderCell>
              <TableHeaderCell>Department</TableHeaderCell>
              <TableHeaderCell>Base Price</TableHeaderCell>
              <TableHeaderCell>Action</TableHeaderCell>
            </tr>
          </TableHead>
          <TableBody>
            {unsoldPlayers.map((p) => (
              <TableRow key={p.id}>
                <TableCell className="font-semibold">{p.full_name}</TableCell>
                <TableCell>{p.department}</TableCell>
                <TableCell className="tabular-nums">{formatCurrencyINR(p.base_price)}</TableCell>
                <TableCell>
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => requeuePlayer(p.id)}
                    leftIcon={<RotateCcw className="h-3.5 w-3.5" />}
                  >
                    Re-queue to Pool
                  </Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </TableContainer>
      )}

      {/* 11. SQUAD MANAGEMENT */}
      {activeTab === 'squads' && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {teams.map((tm) => {
            const roster = players.filter((p) => p.sold_to_team_id === tm.id);
            return (
              <Card key={tm.id}>
                <CardHeader>
                  <div>
                    <CardTitle>{tm.name}</CardTitle>
                    <CardDescription>
                      {roster.length} / {tm.max_squad_size} Players · Remaining {formatCurrencyINR(tm.remaining_purse)}
                    </CardDescription>
                  </div>
                  <Badge variant="purple">{tm.short_code}</Badge>
                </CardHeader>
                <CardContent>
                  {roster.length === 0 ? (
                    <p className="text-xs text-[#9292A3]">No players signed yet.</p>
                  ) : (
                    <ul className="divide-y divide-[#292936]/60 text-xs">
                      {roster.map((r) => (
                        <li key={r.id} className="flex items-center justify-between py-2">
                          <span>
                            <strong>{r.full_name}</strong> ({r.position})
                          </span>
                          <span className="font-bold tabular-nums text-[#27C98A]">
                            {formatCurrencyINR(r.sold_price)}
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* 12. AUCTION HISTORY */}
      {activeTab === 'history' && (
        <TableContainer>
          <TableHead>
            <tr>
              <TableHeaderCell>Time</TableHeaderCell>
              <TableHeaderCell>Player</TableHeaderCell>
              <TableHeaderCell>Team</TableHeaderCell>
              <TableHeaderCell>Bid Amount</TableHeaderCell>
            </tr>
          </TableHead>
          <TableBody>
            {bids.map((b) => {
              const pl = players.find((p) => p.id === b.player_id);
              const tm = teams.find((t) => t.id === b.team_id);
              return (
                <TableRow key={b.id}>
                  <TableCell className="text-xs text-[#9292A3]">
                    {new Date(b.created_at).toLocaleString()}
                  </TableCell>
                  <TableCell>{pl?.full_name ?? b.player_id}</TableCell>
                  <TableCell>{tm?.name ?? b.team_id}</TableCell>
                  <TableCell className="font-bold tabular-nums">{formatCurrencyINR(b.amount)}</TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </TableContainer>
      )}

      {/* 13. REPORTS */}
      {activeTab === 'reports' && (
        <Card className="max-w-xl">
          <CardHeader>
            <div>
              <CardTitle>Tournament Auction Reports</CardTitle>
              <CardDescription>Download complete player valuations, winning teams, and squad balances.</CardDescription>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-xs text-[#9292A3]">
              Includes all {players.length} registered players, their auction status, winning franchise, and final hammer prices.
            </p>
            <a href={`/api/tournaments/${tournament.slug}/reports/export`}>
              <Button leftIcon={<Download className="h-4 w-4" />}>
                Download Complete CSV Report
              </Button>
            </a>
          </CardContent>
        </Card>
      )}

      {/* 14. SETTINGS */}
      {activeTab === 'settings' && (
        <Card className="max-w-xl">
          <CardHeader>
            <div>
              <CardTitle>Workspace Settings &amp; Security</CardTitle>
              <CardDescription>Tournament isolation, MFA security, and background removal adapter status.</CardDescription>
            </div>
          </CardHeader>
          <CardContent className="space-y-4 text-xs text-[#9292A3]">
            <p>
              Tournament ID: <code className="text-[#D1C4FF]">{tournament.id}</code>
            </p>
            <p>
              Background Removal Provider: <code className="text-[#D1C4FF]">{bgRemovalProvider}</code>
            </p>
            <p>
              Heavy Object Storage: <code className="text-[#D1C4FF]">{storageProvider}</code>
            </p>
            <div className="flex flex-wrap gap-2 pt-2">
              <Link href="/settings/security">
                <Button variant="secondary" size="sm">
                  Manage Administrator MFA
                </Button>
              </Link>
              {tournament.status === 'active' && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={async () => {
                    const res = await fetch(`/api/tournaments/${tournament.slug}/profile`, {
                      method: 'PATCH',
                      headers: { 'Content-Type': 'application/json' },
                      body: JSON.stringify({ status: 'completed' }),
                    });
                    if (res.ok) {
                      pushToast({
                        tone: 'success',
                        title: 'Tournament marked Completed',
                        description: 'Your active tournament quota slot is now free.',
                      });
                      refresh();
                    }
                  }}
                >
                  Mark Tournament Completed
                </Button>
              )}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
