import { NextResponse, type NextRequest } from 'next/server';
import { requireTournamentAdminBySlug } from '@/lib/auth/tournament-guard';

function escapeCsv(val: unknown): string {
  const s = String(val ?? '');
  if (s.includes(',') || s.includes('"') || s.includes('\n')) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ slug: string }> }
) {
  const { slug } = await context.params;
  const guard = await requireTournamentAdminBySlug(slug);
  if (!guard.ok) return guard.response;

  const [{ data: players }, { data: teams }] = await Promise.all([
    guard.adminClient
      .from('players')
      .select('*')
      .eq('tournament_id', guard.tournament.id)
      .order('full_name'),
    guard.adminClient
      .from('teams')
      .select('id, name')
      .eq('tournament_id', guard.tournament.id),
  ]);

  const teamMap = new Map((teams ?? []).map((t) => [t.id, t.name]));

  const headers = [
    'Player Name',
    'Department',
    'Academic Year',
    'Jersey',
    'Position',
    'Base Price',
    'Auction Status',
    'Sold Team',
    'Sold Price',
  ];

  const lines = [
    headers.join(','),
    ...(players ?? []).map((p) =>
      [
        escapeCsv(p.full_name),
        escapeCsv(p.department),
        escapeCsv(p.academic_year),
        escapeCsv(p.jersey_number),
        escapeCsv(p.position),
        escapeCsv(p.base_price),
        escapeCsv(p.auction_status),
        escapeCsv(p.sold_to_team_id ? teamMap.get(p.sold_to_team_id) ?? '' : ''),
        escapeCsv(p.sold_price ?? ''),
      ].join(',')
    ),
  ];

  return new NextResponse(lines.join('\n'), {
    status: 200,
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="${guard.tournament.slug}-auction-report.csv"`,
    },
  });
}
