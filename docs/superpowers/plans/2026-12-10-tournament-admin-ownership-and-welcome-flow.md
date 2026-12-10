# TKM LELAM — Tournament Admin Self-Service, Moderation & Live Auction Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task after user approval.

**Goal:** Shift tournament creation to Tournament Admins (strictly limited to 1 active tournament at a time), focus Super Admin on platform moderation & safety, add `"Welcome, [Team Name]"` greeting on team code entry & auction console, add `.csv` file upload for players, and enhance auction scheduling + projector live screen.

**Architecture:** Database-enforced 1-active-tournament-per-admin rule via a `SECURITY DEFINER` PostgreSQL RPC (`create_tournament_as_admin`), moderation-first Super Admin console, client+server CSV file import reusing `parseBulkPlayersCsv`, branded `"Welcome, [Team Name]"` states in `/join` and `/tournament/[slug]/team`, and fullscreen projector mode on `/tournaments/[slug]/live`.

**Tech Stack:** Next.js 16 (App Router), TypeScript, Tailwind CSS v4, Motion, Supabase PostgreSQL + RLS + Realtime, Vitest + Testing Library.

---

## Global Constraints

- Always use `TKM LELAM` (`TKM ലേലം`), `REGISTER. BID. BUILD YOUR XI.`, `കളി തുടങ്ങട്ടെ.`, and `A PRODUCT BY EQUIPO KROMIUM.`.
- Preserve multi-tournament isolation and server-side authorization; never enforce limits only in UI.
- All new schema/RPC changes must be mirrored in `supabase/migrations/` and applied to Supabase project `adbcvimcxnepjosqhvda`.

## Review Focus

- **Concurrent 1-Tournament Limit Race:** A Tournament Admin clicking "Create Tournament" twice rapidly must never end up with 2 active tournaments; serialize in PostgreSQL (`pg_advisory_xact_lock` / row lock inside `create_tournament_as_admin`).
- **Archived/Completed Lifecycle Reset:** Once a Tournament Admin's tournament is `completed` or `archived`, they must be allowed to create their next single active tournament.
- **CSV File Edge Cases:** Handle UTF-8 BOM, `\r\n` vs `\n`, quoted cells, empty trailing lines, and files > 1 MB safely before hitting the API.
- **Team Welcome Privacy:** `/api/join/validate` must greet `"Welcome, Real Madrid"` only for valid unclaimed codes without leaking other teams' codes or owner PII.
- **Projector Fullscreen Compatibility:** Fullscreen button on `/tournaments/[slug]/live` must degrade cleanly if browser fullscreen API is blocked.

---

### Task 1: Database RPC & Schema Updates for 1-Active-Tournament Limit

**Files:**
- Create: `supabase/migrations/0007_tournament_admin_creation_limit.sql`
- Modify: `tests/unit/sql-migrations.test.ts`

**Details:**
- Create `public.create_tournament_as_admin(...)` (`SECURITY DEFINER`, `SET search_path = public`, `GRANT EXECUTE TO authenticated`):
  - Takes `p_name`, `p_season`, `p_slug`, `p_description`, `p_venue`, `p_auction_date`, `p_default_purse`, `p_max_squad_size`, `p_min_squad_size`, `p_base_price_default`, `p_countdown_seconds`, `p_publication_status`.
  - Acquires `pg_advisory_xact_lock(hashtext(v_user_id::text))` to prevent concurrent double-creation races.
  - Rejects if caller is suspended.
  - Unless `public.is_super_admin()` is true, counts active tournaments administered by `auth.uid()` where `t.status = 'active' AND t.publication_status <> 'archived'`. If count >= 1, raises `'Tournament Admins can manage at most 1 active tournament at a time. Complete or archive your current tournament first.'`.
  - Inserts into `public.tournaments`, `public.tournament_admins`, `public.auctions`, and `public.audit_logs`, returning the new tournament JSON.
- Update `0007` and apply via `supabase_mcp:apply_migration` to `adbcvimcxnepjosqhvda`.

### Task 2: Tournament Admin Creation API & Dashboard Quota UX

**Files:**
- Create: `src/app/api/tournaments/create/route.ts`
- Create: `src/components/tournament/CreateTournamentModal.tsx`
- Modify: `src/app/dashboard/page.tsx`

**Details:**
- Add `POST /api/tournaments/create` validating input with Zod (including optional `auctionDate` ISO timestamp), calling `supabase.rpc('create_tournament_as_admin', ...)`, and returning `201` with the created tournament (or `409 Conflict` when the 1-active-tournament limit is reached).
- Extract reusable `CreateTournamentModal` component and surface **"Create Tournament (1 Active Limit)"** directly on `/dashboard`:
  - Shows active tournament count (`0 / 1 Active` -> enabled button; `1 / 1 Active` -> clear status notice explaining they can create another once the current tournament is completed/archived).

### Task 3: Refocus Super Admin Console on Platform Moderation

**Files:**
- Modify: `src/components/admin/SuperAdminConsole.tsx`
- Modify: `src/app/dashboard/page.tsx`

**Details:**
- Reframe `/admin` around **Platform Moderation & Incident Governance**:
  - Highlight **Moderation Queue / Unusual Activity & Audit Logs**, **Suspend / Unsuspend Tournaments**, **Unpublish Flagged Tournaments**, and **Suspend / Reinstate Users**.
  - Keep optional Super Admin tournament creation (for platform-wide/official auctions) clearly labeled secondary to moderation (`"Create Official Tournament"`).

### Task 4: `"Welcome, [Team Name]"` Join Flow & Team Console Greeting

**Files:**
- Modify: `src/components/join/JoinTeamWorkflow.tsx`
- Modify: `src/components/tournament/TeamOwnerWorkspace.tsx`

**Details:**
- On `/join` (`JoinTeamWorkflow.tsx`), as soon as `/api/join/validate` verifies a code (e.g., for `Real Madrid`), render a prominent hero welcome card:
  - **`Welcome, Real Madrid`** (`Welcome to the [Tournament Name] Auction · കളി തുടങ്ങട്ടെ.`)
  - Show allocated purse, max squad size, and the step to verify/sign in and claim ownership.
- On `/tournament/[slug]/team` (`TeamOwnerWorkspace.tsx`), update the Team Owner banner heading to **`Welcome, {team.name}`** (`Welcome, Real Madrid`).

### Task 5: `.csv` File Upload & Sample Template for Player Registration

**Files:**
- Modify: `src/lib/domain/auction-rules.ts` (handle UTF-8 BOM + quoted CSV fields cleanly)
- Modify: `src/components/tournament/TournamentAdminWorkspace.tsx`

**Details:**
- In `5. Players` tab of `TournamentAdminWorkspace.tsx`:
  - Add a **Upload `.csv` File** dropzone / file input alongside the paste-CSV textarea.
  - Parse selected `.csv` file immediately in-browser using `parseBulkPlayersCsv()`, showing a live preview count (`Ready to import X players` or exact row errors) before submitting to `/api/tournaments/[slug]/players/bulk`.
  - Add a **"Download Sample CSV"** button generating `tkm-lelam-players-sample.csv`.

### Task 6: Auction Date/Time Scheduling & Projector Live Screen

**Files:**
- Modify: `src/app/api/tournaments/[slug]/profile/route.ts` (accept `auction_date`)
- Modify: `src/components/tournament/TournamentAdminWorkspace.tsx` (add `Auction Date & Time` picker in `2. Profile` and `7. Auction Config`, plus quick **"Complete / Archive Tournament"** action in `14. Settings` so admins can free their 1-tournament slot when finished!)
- Modify: `src/components/auction/PublicLiveViewer.tsx` and `src/app/tournaments/[slug]/live/page.tsx`

**Details:**
- Display scheduled `auction_date` on `/tournaments`, `/tournaments/[slug]`, and `/tournaments/[slug]/live`.
- Enhance `PublicLiveViewer.tsx` with a **"Fullscreen Projector Mode"** button (`document.documentElement.requestFullscreen()`), enlarged live lot & bid stage, and live ticker for auditorium projection.

### Task 7: Automated Tests, Build Verification & Live Deployment

**Files:**
- Modify: `tests/unit/auction-rules.test.ts` (UTF-8 BOM / quoted CSV tests)
- Modify: `tests/unit/sql-migrations.test.ts` (verify `0007` RPC & advisory lock)
- Create/Modify: `tests/components/join-welcome.test.tsx` (verify `"Welcome, Real Madrid"` renders upon code verification and in `TeamOwnerWorkspace`)
- Modify: `tests/integration/workflows.test.ts` (test 1-active-tournament enforcement & reset after completion)

**Details:**
- Run `npm test`, `npm run typecheck`, `npm run lint`, and `npm run build`.
- Commit and push to `creatorspara/tkm-lelam`, verify Vercel deployment `READY`, and confirm live routes.
