import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { TkmLelamLogo } from '@/components/brand/TkmLelamLogo';
import { EquipoKromiumLogo } from '@/components/brand/EquipoKromiumLogo';
import { PlayerCard } from '@/components/cards/PlayerCard';
import { PRODUCT_BRAND, DEVELOPER_BRAND } from '@/brand/tokens';

describe('Dual Brand Identity & Player Card Components', () => {
  it('enforces official product name TKM LELAM and distinct developer brand Equipo Kromium', () => {
    expect(PRODUCT_BRAND.name).toBe('TKM LELAM');
    expect(PRODUCT_BRAND.malayalamName).toBe('TKM ലേലം');
    expect(PRODUCT_BRAND.tagline).toBe('REGISTER. BID. BUILD YOUR XI.');
    expect(PRODUCT_BRAND.developerCredit).toBe('A PRODUCT BY EQUIPO KROMIUM.');
    expect(DEVELOPER_BRAND.name).toBe('Equipo Kromium');

    render(
      <div>
        <TkmLelamLogo variant="primary" />
        <EquipoKromiumLogo variant="horizontal" />
      </div>
    );

    expect(screen.getByText('TKM LELAM')).toBeInTheDocument();
    expect(screen.getByText('ലേലം')).toBeInTheDocument();
    expect(screen.getByText(/Equipo/)).toBeInTheDocument();
    expect(screen.getByText(/Kromium/)).toBeInTheDocument();
  });

  it('renders PlayerCard across all 3 TKM LELAM themes', () => {
    const basePlayer = {
      id: 'p1',
      fullName: 'N. Abhilash',
      department: 'MECH',
      academicYear: 'S7 B.Tech',
      jerseyNumber: 11,
      position: 'FWD' as const,
      basePrice: 12000,
      soldPrice: 35000,
      soldTeamName: 'Kaira Dagha',
      status: 'sold' as const,
      tournamentName: 'TKM Super Cup 2026',
      stats: { pac: 89, sho: 84, dri: 85, phy: 78 },
    };

    const { rerender } = render(<PlayerCard player={basePlayer} theme="classic_purple" />);
    expect(screen.getByText('N. Abhilash')).toBeInTheDocument();
    expect(screen.getByText('FWD · #11')).toBeInTheDocument();
    expect(screen.getByText('SOLD')).toBeInTheDocument();

    rerender(<PlayerCard player={basePlayer} theme="premium_black" />);
    expect(screen.getByText('MECH')).toBeInTheDocument();

    rerender(<PlayerCard player={basePlayer} theme="tournament_edition" />);
    expect(screen.getByText('Kaira Dagha')).toBeInTheDocument();
  });
});
