import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { JoinTeamWorkflow } from '@/components/join/JoinTeamWorkflow';
import { TeamOwnerWorkspace } from '@/components/tournament/TeamOwnerWorkspace';

vi.mock('next/navigation', () => ({
  useRouter: () => ({
    push: vi.fn(),
    refresh: vi.fn(),
  }),
}));

describe('Team Join Greeting & Team Owner Welcome Banner', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('displays "Welcome, Real Madrid" when a valid team code is verified on /join', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          valid: true,
          normalizedCode: 'TKM-REAL-2026',
          expiresAt: new Date(Date.now() + 86_400_000).toISOString(),
          tournament: {
            id: 't-1',
            slug: 'tkm-super-cup-2026',
            name: 'TKM Super Cup',
            season: '2026',
          },
          team: {
            id: 'team-rm',
            name: 'Real Madrid',
            shortCode: 'RMA',
            primaryColor: '#6C4DFF',
            initialPurse: 100000,
            maxSquadSize: 15,
          },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      )
    );

    render(<JoinTeamWorkflow authenticatedEmail={null} />);

    const input = screen.getByLabelText(/Invitation Code/i);
    fireEvent.change(input, { target: { value: 'TKM-REAL-2026' } });
    fireEvent.click(screen.getByRole('button', { name: /Verify Code/i }));

    await waitFor(() => {
      expect(screen.getByText('Welcome, Real Madrid')).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /Enter Auction Room/i })).toBeInTheDocument();
    });
  });

  it('displays "Welcome, Real Madrid" in the Team Owner auction console', () => {
    render(
      <TeamOwnerWorkspace
        tournament={{
          id: 't-1',
          slug: 'tkm-super-cup-2026',
          name: 'TKM Super Cup',
          season: '2026',
          description: null,
          logo_url: null,
          venue: 'TKMCE Ground',
          auction_date: null,
          default_purse: 100000,
          max_squad_size: 15,
          min_squad_size: 11,
          base_price_default: 5000,
          bid_increment_rules: [],
          countdown_seconds: 30,
          extend_on_late_bid_seconds: 10,
          registration_status: 'open',
          publication_status: 'published',
          status: 'active',
          created_by: null,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        }}
        initialTeam={{
          id: 'team-rm',
          tournament_id: 't-1',
          name: 'Real Madrid',
          short_code: 'RMA',
          logo_url: null,
          primary_color: '#6C4DFF',
          initial_purse: 100000,
          remaining_purse: 100000,
          max_squad_size: 15,
          owner_user_id: 'u-1',
          status: 'active',
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        }}
        initialAllTeams={[]}
        initialAuction={null}
        initialLots={[]}
        initialBids={[]}
        initialPurchases={[]}
      />
    );

    expect(screen.getByText('Welcome, Real Madrid')).toBeInTheDocument();
  });
});
