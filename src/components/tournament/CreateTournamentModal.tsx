'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { Plus, Trophy } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import { FormField, Input, Select, Textarea } from '@/components/ui/Input';
import { useToast } from '@/components/ui/Toast';

export function CreateTournamentModal({
  disabled = false,
  buttonLabel = 'Create Tournament',
  defaultPurseValue = 100000,
}: {
  disabled?: boolean;
  buttonLabel?: string;
  defaultPurseValue?: number;
}) {
  const router = useRouter();
  const { pushToast } = useToast();
  const [open, setOpen] = React.useState(false);
  const [submitting, setSubmitting] = React.useState(false);

  const [name, setName] = React.useState('');
  const [season, setSeason] = React.useState('2026');
  const [slug, setSlug] = React.useState('');
  const [venue, setVenue] = React.useState('TKMCE Main Ground, Kollam');
  const [auctionDate, setAuctionDate] = React.useState('');
  const [description, setDescription] = React.useState('');
  const [defaultPurse, setDefaultPurse] = React.useState(String(defaultPurseValue));
  const [minSquadSize, setMinSquadSize] = React.useState('11');
  const [maxSquadSize, setMaxSquadSize] = React.useState('15');
  const [basePriceDefault, setBasePriceDefault] = React.useState('5000');
  const [countdownSeconds, setCountdownSeconds] = React.useState('30');
  const [registrationStatus, setRegistrationStatus] = React.useState<'draft' | 'open' | 'closed'>('open');
  const [publicationStatus, setPublicationStatus] = React.useState<'draft' | 'published' | 'archived'>('published');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await fetch('/api/tournaments/create', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name,
          season,
          slug: slug || undefined,
          venue,
          auctionDate: auctionDate || undefined,
          description,
          defaultPurse: Number(defaultPurse),
          minSquadSize: Number(minSquadSize),
          maxSquadSize: Number(maxSquadSize),
          basePriceDefault: Number(basePriceDefault),
          countdownSeconds: Number(countdownSeconds),
          registrationStatus,
          publicationStatus,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        pushToast({ tone: 'error', title: 'Could not create tournament', description: json.error });
        return;
      }

      pushToast({
        tone: 'success',
        title: `Created ${json.tournament.name}`,
        description: 'Redirecting to your Tournament Admin workspace...',
      });
      setOpen(false);
      router.push(`/tournament/${json.tournament.slug}/admin`);
      router.refresh();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <Button
        onClick={() => setOpen(true)}
        disabled={disabled}
        leftIcon={<Plus className="h-4 w-4" />}
      >
        {buttonLabel}
      </Button>

      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        title="Create Tournament"
        description="Launch your own football auction tournament. Tournament Admins may run 1 active tournament at a time."
        maxWidthClass="max-w-2xl"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <FormField id="cta-name" label="Tournament Name" required>
              <Input
                id="cta-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="TKM Champions League"
                required
              />
            </FormField>
            <FormField id="cta-season" label="Season" required>
              <Input
                id="cta-season"
                value={season}
                onChange={(e) => setSeason(e.target.value)}
                placeholder="2026"
                required
              />
            </FormField>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <FormField id="cta-slug" label="URL Slug (optional)" hint="Auto-generated if empty">
              <Input
                id="cta-slug"
                value={slug}
                onChange={(e) => setSlug(e.target.value)}
                placeholder="tkm-champions-league-2026"
              />
            </FormField>
            <FormField id="cta-date" label="Scheduled Auction Date & Time">
              <Input
                id="cta-date"
                type="datetime-local"
                value={auctionDate}
                onChange={(e) => setAuctionDate(e.target.value)}
              />
            </FormField>
          </div>

          <FormField id="cta-venue" label="Venue">
            <Input
              id="cta-venue"
              value={venue}
              onChange={(e) => setVenue(e.target.value)}
            />
          </FormField>

          <FormField id="cta-desc" label="Description">
            <Textarea
              id="cta-desc"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Inter-department football championship & live player auction."
            />
          </FormField>

          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            <FormField id="cta-purse" label="Team Purse (₹)" required>
              <Input
                id="cta-purse"
                type="number"
                value={defaultPurse}
                onChange={(e) => setDefaultPurse(e.target.value)}
                required
              />
            </FormField>
            <FormField id="cta-min" label="Min Squad" required>
              <Input
                id="cta-min"
                type="number"
                value={minSquadSize}
                onChange={(e) => setMinSquadSize(e.target.value)}
                required
              />
            </FormField>
            <FormField id="cta-max" label="Max Squad" required>
              <Input
                id="cta-max"
                type="number"
                value={maxSquadSize}
                onChange={(e) => setMaxSquadSize(e.target.value)}
                required
              />
            </FormField>
            <FormField id="cta-timer" label="Timer (sec)" required>
              <Input
                id="cta-timer"
                type="number"
                min={10}
                max={300}
                value={countdownSeconds}
                onChange={(e) => setCountdownSeconds(e.target.value)}
                required
              />
            </FormField>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <FormField id="cta-base" label="Base Price (₹)" required>
              <Input
                id="cta-base"
                type="number"
                value={basePriceDefault}
                onChange={(e) => setBasePriceDefault(e.target.value)}
                required
              />
            </FormField>
            <FormField id="cta-reg" label="Registration">
              <Select
                id="cta-reg"
                value={registrationStatus}
                onChange={(e) => setRegistrationStatus(e.target.value as 'draft' | 'open' | 'closed')}
              >
                <option value="open">Open</option>
                <option value="draft">Draft</option>
                <option value="closed">Closed</option>
              </Select>
            </FormField>
            <FormField id="cta-pub" label="Visibility">
              <Select
                id="cta-pub"
                value={publicationStatus}
                onChange={(e) => setPublicationStatus(e.target.value as 'draft' | 'published' | 'archived')}
              >
                <option value="published">Published</option>
                <option value="draft">Draft</option>
              </Select>
            </FormField>
          </div>

          <div className="flex justify-end gap-3 border-t border-[#292936] pt-3">
            <Button type="button" variant="ghost" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" isLoading={submitting} leftIcon={<Trophy className="h-4 w-4" />}>
              Launch Tournament
            </Button>
          </div>
        </form>
      </Dialog>
    </>
  );
}
