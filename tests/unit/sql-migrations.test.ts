import fs from 'node:fs';
import path from 'node:path';
import { describe, it, expect } from 'vitest';

const migrationsDir = path.resolve(__dirname, '../../supabase/migrations');

describe('Supabase Migrations & Security Invariants', () => {
  const m1 = fs.readFileSync(path.join(migrationsDir, '0001_initial_schema.sql'), 'utf8');
  const m2 = fs.readFileSync(path.join(migrationsDir, '0002_rpc_and_security.sql'), 'utf8');
  const m4 = fs.readFileSync(path.join(migrationsDir, '0004_auction_control_rpc.sql'), 'utf8');
  const m7 = fs.readFileSync(path.join(migrationsDir, '0007_tournament_admin_creation_limit.sql'), 'utf8');
  const m8 = fs.readFileSync(path.join(migrationsDir, '0008_public_player_registration.sql'), 'utf8');
  const m9 = fs.readFileSync(path.join(migrationsDir, '0009_passwordless_team_pass.sql'), 'utf8');
  const m10 = fs.readFileSync(path.join(migrationsDir, '0010_auction_timer_controls.sql'), 'utf8');
  const m11 = fs.readFileSync(path.join(migrationsDir, '0011_auctioneer_floor_bid.sql'), 'utf8');

  const requiredTables = [
    'profiles',
    'tournaments',
    'tournament_admins',
    'teams',
    'team_members',
    'team_join_codes',
    'players',
    'player_cards',
    'auctions',
    'auction_players',
    'bids',
    'purchases',
    'audit_logs',
  ];

  it('defines all 13 core database entities with RLS enabled', () => {
    for (const table of requiredTables) {
      expect(m1).toContain(`CREATE TABLE IF NOT EXISTS public.${table}`);
      expect(m1).toContain(`ALTER TABLE public.${table} ENABLE ROW LEVEL SECURITY`);
    }
  });

  it('implements atomic SECURITY DEFINER RPCs with FOR UPDATE locking', () => {
    expect(m2).toContain('CREATE OR REPLACE FUNCTION public.claim_team_with_code');
    expect(m2).toContain('CREATE OR REPLACE FUNCTION public.place_auction_bid');
    expect(m2).toContain('CREATE OR REPLACE FUNCTION public.mark_player_sold');
    expect(m2).toContain('CREATE OR REPLACE FUNCTION public.mark_player_unsold');
    expect(m2).toContain('CREATE OR REPLACE FUNCTION public.undo_last_auction_transaction');
    expect(m4).toContain('CREATE OR REPLACE FUNCTION public.control_auction');
    expect(m2).toContain('FOR UPDATE');
  });

  it('enforces single owner per tournament and prevents duplicate active purchases', () => {
    expect(m1).toContain('uq_teams_owner_per_tournament');
    expect(m1).toContain('uq_active_purchase_per_player');
  });

  it('enforces 1 active tournament limit per Tournament Admin with advisory lock', () => {
    expect(m7).toContain('CREATE OR REPLACE FUNCTION public.create_tournament_as_admin');
    expect(m7).toContain('pg_advisory_xact_lock');
    expect(m7).toContain('at most 1 active tournament at a time');
  });

  it('defines public player self-registration RPC restricted to open tournaments', () => {
    expect(m8).toContain('CREATE OR REPLACE FUNCTION public.register_player_for_tournament');
    expect(m8).toContain('SECURITY DEFINER');
    expect(m8).toContain("registration_status <> 'open'");
  });

  it('defines passwordless Team Pass claim, verify, and atomic bid RPCs', () => {
    expect(m9).toContain('CREATE TABLE IF NOT EXISTS public.team_pass_sessions');
    expect(m9).toContain('CREATE OR REPLACE FUNCTION public.claim_team_with_pass');
    expect(m9).toContain('CREATE OR REPLACE FUNCTION public.verify_team_pass');
    expect(m9).toContain('CREATE OR REPLACE FUNCTION public.place_auction_bid_with_pass');
    expect(m9).toContain('GRANT EXECUTE ON FUNCTION public.claim_team_with_pass(text, text, text) TO anon, authenticated');
  });

  it('defines live auction timer adjustment RPC (set_duration & extend_current)', () => {
    expect(m10).toContain('CREATE OR REPLACE FUNCTION public.update_auction_timer');
    expect(m10).toContain('set_duration');
    expect(m10).toContain('extend_current');
  });

  it('defines admin stage floor bid RPC with admin guard', () => {
    expect(m11).toContain('CREATE OR REPLACE FUNCTION public.place_auction_bid_by_admin');
    expect(m11).toContain('is_tournament_admin');
    expect(m11).toContain("'auctioneer'");
  });
});
