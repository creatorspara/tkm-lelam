# TKM LELAM — System Architecture & Decisions

## Overview

TKM LELAM (`TKM ലേലം`) is a multi-tournament football auction and tournament management platform built for **TKM College of Engineering** (`A PRODUCT BY EQUIPO KROMIUM.`).

## Stack

- **Frontend & Server:** Next.js 16 (App Router, `cacheComponents: true`, `proxy.ts`), React 19, TypeScript (`strict: true`), Tailwind CSS v4, Motion (`motion/react`).
- **Database, Auth, Realtime, Storage:** PostgreSQL + Supabase Auth (email verification + TOTP MFA) + Supabase Realtime (Postgres Changes & Broadcast) + Supabase Storage.
- **Validation & Testing:** Zod, Vitest, Testing Library.

## Multi-Tournament Isolation & Security Model

1. **Row Level Security (RLS):** Every domain table (`tournaments`, `tournament_admins`, `teams`, `team_members`, `team_join_codes`, `players`, `player_cards`, `auctions`, `auction_players`, `bids`, `purchases`, `audit_logs`) has RLS enabled in `supabase/migrations/0001_initial_schema.sql`.
2. **Server-Side Authorization:** Every API route uses `getAuthSessionContext()` or `requireTournamentAdminBySlug()` before reading or mutating tournament data.
3. **One-Time Cryptographic Join Codes:** Plaintext codes (`TKM-XXXX-XXXX`) are generated with `crypto.randomBytes`, displayed once to the Tournament Admin, and stored solely as SHA-256 hashes (`JOIN_CODE_PEPPER`). Claiming runs inside PostgreSQL `claim_team_with_code` with `FOR UPDATE` locking, enforcing `1 team = 1 active owner` and single-use consumption.
4. **Atomic Live Auction Engine:** Concurrent bids, hammer sales (`mark_player_sold`), unsold resolutions (`mark_player_unsold`), lot transitions (`control_auction`), and undo (`undo_last_auction_transaction`) run inside `SECURITY DEFINER` PostgreSQL transactions with row locks (`FOR UPDATE`) so simultaneous bids never race or corrupt team purses.
5. **Immutable Bid Ledger & Audit Trail:** `bids` cannot be updated or deleted via RLS; every administrative and financial transition appends to `audit_logs`.

## Configurable Background Removal Boundary

`src/lib/services/background-removal.ts` abstracts background removal behind `REMOVE_BG_API_KEY` (remove.bg) or `BG_REMOVAL_ENDPOINT`. When neither is configured, the upload endpoint stores the original image safely in Supabase Storage and marks `bg_removal_status = 'fallback'`, surfacing the exact status to the admin UI without faking background removal.
