'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  LayoutDashboard,
  Trophy,
  UserCog,
  Users,
  ScrollText,
  Settings,
  Plus,
  ExternalLink,
  Ban,
  CheckCircle2,
  Trash2,
} from 'lucide-react';
import type {
  TournamentRow,
  ProfileRow,
  AuditLogRow,
} from '@/types/database';
import { Tabs } from '@/components/ui/Tabs';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Dialog } from '@/components/ui/Dialog';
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

export interface AdminAssignmentItem {
  id: string;
  tournament_id: string;
  user_id: string;
  is_active: boolean;
  tournaments?: { name: string; slug: string } | null;
  profiles?: { email: string; full_name: string | null } | null;
}

export interface SuperAdminConsoleProps {
  tournaments: TournamentRow[];
  admins: AdminAssignmentItem[];
  users: ProfileRow[];
  auditLogs: AuditLogRow[];
  stats: {
    activeTournaments: number;
    totalTeams: number;
    totalPlayers: number;
    totalBids: number;
    totalSpend: number;
  };
  platformConfig: {
    defaultPurse: number;
    defaultMaxSquad: number;
    bgRemovalProvider: string;
  };
}

export function SuperAdminConsole({
  tournaments,
  admins,
  users,
  auditLogs,
  stats,
  platformConfig,
}: SuperAdminConsoleProps) {
  const router = useRouter();
  const { pushToast } = useToast();
  const [activeTab, setActiveTab] = React.useState('overview');
  const [createOpen, setCreateOpen] = React.useState(false);
  const [submitting, setSubmitting] = React.useState(false);

  // Create Tournament form state
  const [name, setName] = React.useState('');
  const [season, setSeason] = React.useState('2026');
  const [slug, setSlug] = React.useState('');
  const [description, setDescription] = React.useState('');
  const [logoUrl, setLogoUrl] = React.useState('');
  const [venue, setVenue] = React.useState('TKMCE Main Ground, Kollam');
  const [defaultPurse, setDefaultPurse] = React.useState(String(platformConfig.defaultPurse));
  const [maxSquadSize, setMaxSquadSize] = React.useState(String(platformConfig.defaultMaxSquad));
  const [minSquadSize, setMinSquadSize] = React.useState('11');
  const [basePriceDefault, setBasePriceDefault] = React.useState('5000');
  const [countdownSeconds, setCountdownSeconds] = React.useState('30');
  const [registrationStatus, setRegistrationStatus] = React.useState<'draft' | 'open' | 'closed'>('open');
  const [publicationStatus, setPublicationStatus] = React.useState<'draft' | 'published' | 'archived'>('published');
  const [adminEmail, setAdminEmail] = React.useState('');

  // Assign Admin form state
  const [assignTournamentId, setAssignTournamentId] = React.useState(tournaments[0]?.id ?? '');
  const [assignEmail, setAssignEmail] = React.useState('');

  // Settings state
  const [settingDefaultPurse, setSettingDefaultPurse] = React.useState(String(platformConfig.defaultPurse));
  const [settingMaxSquad, setSettingMaxSquad] = React.useState(String(platformConfig.defaultMaxSquad));

  const handleCreateTournament = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await fetch('/api/admin/tournaments', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name,
          season,
          slug: slug || undefined,
          description,
          logoUrl,
          venue,
          defaultPurse: Number(defaultPurse),
          maxSquadSize: Number(maxSquadSize),
          minSquadSize: Number(minSquadSize),
          basePriceDefault: Number(basePriceDefault),
          countdownSeconds: Number(countdownSeconds),
          registrationStatus,
          publicationStatus,
          adminEmail,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        pushToast({ tone: 'error', title: 'Create failed', description: json.error });
        return;
      }
      pushToast({
        tone: json.assignedAdminWarning ? 'warning' : 'success',
        title: `Tournament "${json.tournament.name}" created`,
        description: json.assignedAdminWarning ?? 'Ready for teams, players, and live auction.',
      });
      setCreateOpen(false);
      setName('');
      setSlug('');
      setDescription('');
      setAdminEmail('');
      router.refresh();
    } finally {
      setSubmitting(false);
    }
  };

  const updateTournament = async (
    id: string,
    patch: { status?: string; publication_status?: string }
  ) => {
    const res = await fetch(`/api/admin/tournaments/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(patch),
    });
    const json = await res.json();
    if (!res.ok) {
      pushToast({ tone: 'error', title: 'Update failed', description: json.error });
      return;
    }
    pushToast({ tone: 'success', title: 'Tournament updated' });
    router.refresh();
  };

  const handleAssignAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await fetch('/api/admin/assign-admin', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ tournamentId: assignTournamentId, email: assignEmail }),
      });
      const json = await res.json();
      if (!res.ok) {
        pushToast({ tone: 'error', title: 'Assignment failed', description: json.error });
        return;
      }
      pushToast({ tone: 'success', title: 'Tournament Admin assigned', description: assignEmail });
      setAssignEmail('');
      router.refresh();
    } finally {
      setSubmitting(false);
    }
  };

  const revokeAdmin = async (assignmentId: string) => {
    const res = await fetch(`/api/admin/assign-admin?id=${encodeURIComponent(assignmentId)}`, {
      method: 'DELETE',
    });
    if (!res.ok) {
      pushToast({ tone: 'error', title: 'Failed to revoke admin' });
      return;
    }
    pushToast({ tone: 'info', title: 'Admin access revoked' });
    router.refresh();
  };

  const updateUser = async (userId: string, patch: { is_suspended?: boolean; platform_role?: 'super_admin' | 'user' }) => {
    const res = await fetch('/api/admin/users', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId, ...patch }),
    });
    const json = await res.json();
    if (!res.ok) {
      pushToast({ tone: 'error', title: 'User update failed', description: json.error });
      return;
    }
    pushToast({ tone: 'success', title: 'User updated' });
    router.refresh();
  };

  const saveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch('/api/admin/settings', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        key: 'defaults',
        value: {
          defaultPurse: Number(settingDefaultPurse),
          defaultMaxSquad: Number(settingMaxSquad),
        },
      }),
    });
    if (!res.ok) {
      pushToast({ tone: 'error', title: 'Failed to save platform settings' });
      return;
    }
    pushToast({ tone: 'success', title: 'Platform settings saved' });
    router.refresh();
  };

  return (
    <div className="space-y-6">
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <Badge variant="purple">Platform Moderation &amp; Safety</Badge>
          <h1 className="mt-2 text-2xl font-bold text-[#F5F5F7]">
            TKM LELAM Super Admin Moderation
          </h1>
          <p className="text-xs text-[#9292A3]">
            Monitor platform health, moderate unusual activity, suspend flagged tournaments or users, or host an official auction.
          </p>
        </div>
        <Button
          variant="secondary"
          onClick={() => setCreateOpen(true)}
          leftIcon={<Plus className="h-4 w-4" />}
        >
          Create Official Tournament
        </Button>
      </div>

      {/* Navigation Tabs */}
      <Tabs
        layoutId="super-admin-tabs"
        activeTab={activeTab}
        onChange={setActiveTab}
        tabs={[
          { id: 'overview', label: 'Moderation Overview', icon: <LayoutDashboard className="h-3.5 w-3.5" /> },
          { id: 'tournaments', label: 'Moderate Tournaments', icon: <Trophy className="h-3.5 w-3.5" />, badge: tournaments.length },
          { id: 'admins', label: 'Admins', icon: <UserCog className="h-3.5 w-3.5" />, badge: admins.filter((a) => a.is_active).length },
          { id: 'users', label: 'Moderate Users', icon: <Users className="h-3.5 w-3.5" />, badge: users.length },
          { id: 'audit', label: 'Incident & Audit Logs', icon: <ScrollText className="h-3.5 w-3.5" /> },
          { id: 'settings', label: 'Platform Settings', icon: <Settings className="h-3.5 w-3.5" /> },
        ]}
      />

      {/* OVERVIEW TAB */}
      {activeTab === 'overview' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
            {[
              { label: 'Active Tournaments', value: stats.activeTournaments },
              { label: 'Total Teams', value: stats.totalTeams },
              { label: 'Registered Players', value: stats.totalPlayers },
              { label: 'Live Bids Recorded', value: stats.totalBids },
              { label: 'Total Auction Volume', value: formatCurrencyINR(stats.totalSpend) },
            ].map((kpi) => (
              <Card key={kpi.label}>
                <CardContent className="p-4">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-[#9292A3]">
                    {kpi.label}
                  </p>
                  <p className="mt-2 text-2xl font-bold tabular-nums text-[#F5F5F7]">
                    {kpi.value}
                  </p>
                </CardContent>
              </Card>
            ))}
          </div>

          <Card>
            <CardHeader>
              <div>
                <CardTitle>Recent Platform Activity</CardTitle>
                <CardDescription>Immutable audit trail across all tournaments and roles.</CardDescription>
              </div>
              <Button variant="ghost" size="sm" onClick={() => setActiveTab('audit')}>
                View all logs →
              </Button>
            </CardHeader>
            <CardContent>
              {auditLogs.length === 0 ? (
                <EmptyState
                  title="No activity logged yet"
                  description="Tournament creations, team claims, and auction settlements appear here automatically."
                />
              ) : (
                <div className="divide-y divide-[#292936]/60">
                  {auditLogs.slice(0, 8).map((log) => (
                    <div key={log.id} className="flex items-center justify-between gap-4 py-2.5 text-xs">
                      <div className="min-w-0">
                        <span className="font-mono font-semibold text-[#D1C4FF]">{log.action}</span>
                        <span className="ml-2 text-[#9292A3]">
                          ({log.actor_role}) · {log.entity_type}
                        </span>
                      </div>
                      <span className="shrink-0 text-[#6B6B7D]">
                        {new Date(log.created_at).toLocaleString()}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {/* TOURNAMENTS TAB */}
      {activeTab === 'tournaments' && (
        <TableContainer>
          <TableHead>
            <tr>
              <TableHeaderCell>Tournament</TableHeaderCell>
              <TableHeaderCell>Season</TableHeaderCell>
              <TableHeaderCell>Default Purse</TableHeaderCell>
              <TableHeaderCell>Publication</TableHeaderCell>
              <TableHeaderCell>Status</TableHeaderCell>
              <TableHeaderCell>Actions</TableHeaderCell>
            </tr>
          </TableHead>
          <TableBody>
            {tournaments.length === 0 ? (
              <TableRow>
                <TableCell colSpan={6} className="text-center py-8 text-[#9292A3]">
                  No tournaments created yet. Click &ldquo;Create Tournament&rdquo; to launch the first tournament.
                </TableCell>
              </TableRow>
            ) : (
              tournaments.map((t) => (
                <TableRow key={t.id}>
                  <TableCell>
                    <div>
                      <p className="font-semibold text-[#F5F5F7]">{t.name}</p>
                      <p className="text-xs font-mono text-[#9292A3]">/{t.slug}</p>
                    </div>
                  </TableCell>
                  <TableCell>{t.season}</TableCell>
                  <TableCell className="tabular-nums">{formatCurrencyINR(t.default_purse)}</TableCell>
                  <TableCell>
                    <Badge variant={t.publication_status === 'published' ? 'purple' : 'default'}>
                      {t.publication_status}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <Badge variant={t.status === 'active' ? 'success' : t.status === 'suspended' ? 'danger' : 'warning'}>
                      {t.status}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <div className="flex flex-wrap gap-2">
                      <Link href={`/tournament/${t.slug}/admin`}>
                        <Button size="sm" variant="secondary" rightIcon={<ExternalLink className="h-3 w-3" />}>
                          Manage
                        </Button>
                      </Link>
                      {t.publication_status !== 'published' ? (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => updateTournament(t.id, { publication_status: 'published' })}
                        >
                          Publish
                        </Button>
                      ) : (
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => updateTournament(t.id, { publication_status: 'draft' })}
                        >
                          Unpublish
                        </Button>
                      )}
                      {t.status !== 'suspended' ? (
                        <Button
                          size="sm"
                          variant="danger"
                          onClick={() => updateTournament(t.id, { status: 'suspended' })}
                          leftIcon={<Ban className="h-3 w-3" />}
                        >
                          Suspend
                        </Button>
                      ) : (
                        <Button
                          size="sm"
                          variant="success"
                          onClick={() => updateTournament(t.id, { status: 'active' })}
                          leftIcon={<CheckCircle2 className="h-3 w-3" />}
                        >
                          Reactivate
                        </Button>
                      )}
                    </div>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </TableContainer>
      )}

      {/* ADMINISTRATORS TAB */}
      {activeTab === 'admins' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <Card className="lg:col-span-4">
            <CardHeader>
              <div>
                <CardTitle>Assign Tournament Admin</CardTitle>
                <CardDescription>Delegate isolated control of a specific tournament.</CardDescription>
              </div>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleAssignAdmin} className="space-y-4">
                <FormField id="assign-tourney" label="Tournament" required>
                  <Select
                    id="assign-tourney"
                    value={assignTournamentId}
                    onChange={(e) => setAssignTournamentId(e.target.value)}
                    required
                  >
                    {tournaments.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name} ({t.season})
                      </option>
                    ))}
                  </Select>
                </FormField>
                <FormField id="assign-email" label="User Email" required>
                  <Input
                    id="assign-email"
                    type="email"
                    value={assignEmail}
                    onChange={(e) => setAssignEmail(e.target.value)}
                    placeholder="admin@tkmce.ac.in"
                    required
                  />
                </FormField>
                <Button type="submit" isLoading={submitting} className="w-full" disabled={tournaments.length === 0}>
                  Assign Admin
                </Button>
              </form>
            </CardContent>
          </Card>

          <div className="lg:col-span-8">
            <TableContainer>
              <TableHead>
                <tr>
                  <TableHeaderCell>Administrator</TableHeaderCell>
                  <TableHeaderCell>Tournament</TableHeaderCell>
                  <TableHeaderCell>Status</TableHeaderCell>
                  <TableHeaderCell>Action</TableHeaderCell>
                </tr>
              </TableHead>
              <TableBody>
                {admins.map((a) => (
                  <TableRow key={a.id}>
                    <TableCell>
                      <p className="font-medium text-[#F5F5F7]">{a.profiles?.full_name || 'User'}</p>
                      <p className="text-xs text-[#9292A3]">{a.profiles?.email}</p>
                    </TableCell>
                    <TableCell>{a.tournaments?.name ?? a.tournament_id}</TableCell>
                    <TableCell>
                      <Badge variant={a.is_active ? 'success' : 'default'}>
                        {a.is_active ? 'Active' : 'Revoked'}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      {a.is_active && (
                        <Button
                          size="sm"
                          variant="danger"
                          onClick={() => revokeAdmin(a.id)}
                          leftIcon={<Trash2 className="h-3.5 w-3.5" />}
                        >
                          Revoke
                        </Button>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </TableContainer>
          </div>
        </div>
      )}

      {/* USERS TAB */}
      {activeTab === 'users' && (
        <TableContainer>
          <TableHead>
            <tr>
              <TableHeaderCell>User</TableHeaderCell>
              <TableHeaderCell>Role</TableHeaderCell>
              <TableHeaderCell>Status</TableHeaderCell>
              <TableHeaderCell>Actions</TableHeaderCell>
            </tr>
          </TableHead>
          <TableBody>
            {users.map((u) => (
              <TableRow key={u.id}>
                <TableCell>
                  <p className="font-medium text-[#F5F5F7]">{u.full_name || 'Unnamed'}</p>
                  <p className="text-xs text-[#9292A3]">{u.email}</p>
                </TableCell>
                <TableCell>
                  <Badge variant={u.platform_role === 'super_admin' ? 'purple' : 'default'}>
                    {u.platform_role}
                  </Badge>
                </TableCell>
                <TableCell>
                  <Badge variant={u.is_suspended ? 'danger' : 'success'}>
                    {u.is_suspended ? 'Suspended' : 'Active'}
                  </Badge>
                </TableCell>
                <TableCell>
                  <div className="flex flex-wrap gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() =>
                        updateUser(u.id, {
                          platform_role: u.platform_role === 'super_admin' ? 'user' : 'super_admin',
                        })
                      }
                    >
                      {u.platform_role === 'super_admin' ? 'Demote to User' : 'Promote Super Admin'}
                    </Button>
                    <Button
                      size="sm"
                      variant={u.is_suspended ? 'success' : 'danger'}
                      onClick={() => updateUser(u.id, { is_suspended: !u.is_suspended })}
                    >
                      {u.is_suspended ? 'Unsuspend' : 'Suspend'}
                    </Button>
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </TableContainer>
      )}

      {/* AUDIT LOGS TAB */}
      {activeTab === 'audit' && (
        <TableContainer>
          <TableHead>
            <tr>
              <TableHeaderCell>Timestamp</TableHeaderCell>
              <TableHeaderCell>Action</TableHeaderCell>
              <TableHeaderCell>Actor Role</TableHeaderCell>
              <TableHeaderCell>Entity</TableHeaderCell>
              <TableHeaderCell>Details</TableHeaderCell>
            </tr>
          </TableHead>
          <TableBody>
            {auditLogs.map((log) => (
              <TableRow key={log.id}>
                <TableCell className="text-xs text-[#9292A3] whitespace-nowrap">
                  {new Date(log.created_at).toLocaleString()}
                </TableCell>
                <TableCell className="font-mono text-xs text-[#D1C4FF]">{log.action}</TableCell>
                <TableCell>
                  <Badge>{log.actor_role}</Badge>
                </TableCell>
                <TableCell className="text-xs text-[#9292A3]">{log.entity_type}</TableCell>
                <TableCell className="max-w-xs truncate font-mono text-[11px] text-[#9292A3]">
                  {JSON.stringify(log.metadata)}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </TableContainer>
      )}

      {/* PLATFORM SETTINGS TAB */}
      {activeTab === 'settings' && (
        <Card className="max-w-xl">
          <CardHeader>
            <div>
              <CardTitle>Platform Defaults &amp; Integrations</CardTitle>
              <CardDescription>Configure global defaults for new tournaments and verify external services.</CardDescription>
            </div>
          </CardHeader>
          <CardContent className="space-y-6">
            <form onSubmit={saveSettings} className="space-y-4">
              <FormField id="set-purse" label="Default Team Purse (INR)">
                <Input
                  id="set-purse"
                  type="number"
                  value={settingDefaultPurse}
                  onChange={(e) => setSettingDefaultPurse(e.target.value)}
                />
              </FormField>
              <FormField id="set-squad" label="Default Max Squad Size">
                <Input
                  id="set-squad"
                  type="number"
                  value={settingMaxSquad}
                  onChange={(e) => setSettingMaxSquad(e.target.value)}
                />
              </FormField>
              <Button type="submit">Save Defaults</Button>
            </form>

            <div className="rounded-xl border border-[#292936] bg-[#0A0A0F] p-4 space-y-2 text-xs">
              <p className="font-semibold text-[#F5F5F7]">Background Removal Provider Status</p>
              <p className="text-[#9292A3]">
                Active adapter:{' '}
                <span className="font-mono text-[#D1C4FF]">{platformConfig.bgRemovalProvider}</span>
              </p>
              {platformConfig.bgRemovalProvider === 'unconfigured' && (
                <p className="text-[#F2B84B]">
                  Set <code>REMOVE_BG_API_KEY</code> or <code>BG_REMOVAL_ENDPOINT</code> in server environment variables to enable automated cutout generation.
                </p>
              )}
            </div>
          </CardContent>
        </Card>
      )}

      {/* CREATE TOURNAMENT MODAL */}
      <Dialog
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Create New Tournament"
        description="Provision an isolated tournament workspace with teams, players, cards, and live auction."
        maxWidthClass="max-w-2xl"
      >
        <form onSubmit={handleCreateTournament} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <FormField id="ct-name" label="Tournament Name" required>
              <Input
                id="ct-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="CSE Super Cup"
                required
              />
            </FormField>
            <FormField id="ct-season" label="Season" required>
              <Input
                id="ct-season"
                value={season}
                onChange={(e) => setSeason(e.target.value)}
                placeholder="2026"
                required
              />
            </FormField>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <FormField id="ct-slug" label="URL Slug (optional)" hint="Auto-generated if blank">
              <Input
                id="ct-slug"
                value={slug}
                onChange={(e) => setSlug(e.target.value)}
                placeholder="cse-super-cup-2026"
              />
            </FormField>
            <FormField id="ct-venue" label="Venue">
              <Input
                id="ct-venue"
                value={venue}
                onChange={(e) => setVenue(e.target.value)}
              />
            </FormField>
          </div>

          <FormField id="ct-desc" label="Description">
            <Textarea
              id="ct-desc"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Inter-department 11s football championship at TKM College of Engineering."
            />
          </FormField>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <FormField id="ct-logo" label="Tournament Logo URL (optional)">
              <Input
                id="ct-logo"
                type="url"
                value={logoUrl}
                onChange={(e) => setLogoUrl(e.target.value)}
                placeholder="https://..."
              />
            </FormField>
            <FormField id="ct-admin" label="Assign Admin Email (optional)">
              <Input
                id="ct-admin"
                type="email"
                value={adminEmail}
                onChange={(e) => setAdminEmail(e.target.value)}
                placeholder="coordinator@tkmce.ac.in"
              />
            </FormField>
          </div>

          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            <FormField id="ct-purse" label="Default Purse (₹)" required>
              <Input
                id="ct-purse"
                type="number"
                value={defaultPurse}
                onChange={(e) => setDefaultPurse(e.target.value)}
                required
              />
            </FormField>
            <FormField id="ct-min" label="Min Squad" required>
              <Input
                id="ct-min"
                type="number"
                value={minSquadSize}
                onChange={(e) => setMinSquadSize(e.target.value)}
                required
              />
            </FormField>
            <FormField id="ct-max" label="Max Squad" required>
              <Input
                id="ct-max"
                type="number"
                value={maxSquadSize}
                onChange={(e) => setMaxSquadSize(e.target.value)}
                required
              />
            </FormField>
            <FormField id="ct-timer" label="Timer (sec)" required>
              <Input
                id="ct-timer"
                type="number"
                value={countdownSeconds}
                onChange={(e) => setCountdownSeconds(e.target.value)}
                required
              />
            </FormField>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <FormField id="ct-base" label="Default Base Price (₹)" required>
              <Input
                id="ct-base"
                type="number"
                value={basePriceDefault}
                onChange={(e) => setBasePriceDefault(e.target.value)}
                required
              />
            </FormField>
            <FormField id="ct-reg" label="Registration Status">
              <Select
                id="ct-reg"
                value={registrationStatus}
                onChange={(e) => setRegistrationStatus(e.target.value as 'draft' | 'open' | 'closed')}
              >
                <option value="draft">Draft</option>
                <option value="open">Open</option>
                <option value="closed">Closed</option>
              </Select>
            </FormField>
            <FormField id="ct-pub" label="Publication Status">
              <Select
                id="ct-pub"
                value={publicationStatus}
                onChange={(e) => setPublicationStatus(e.target.value as 'draft' | 'published' | 'archived')}
              >
                <option value="draft">Draft</option>
                <option value="published">Published</option>
                <option value="archived">Archived</option>
              </Select>
            </FormField>
          </div>

          <div className="flex justify-end gap-3 pt-2 border-t border-[#292936]">
            <Button type="button" variant="ghost" onClick={() => setCreateOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" isLoading={submitting}>
              Create Tournament
            </Button>
          </div>
        </form>
      </Dialog>
    </div>
  );
}
