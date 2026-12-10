# TKM LELAM (`TKM ലേലം`)

> **REGISTER. BID. BUILD YOUR XI.** · `കളി തുടങ്ങട്ടെ.`  
> **A PRODUCT BY EQUIPO KROMIUM.**

TKM LELAM is a centralized, multi-tournament football auction and tournament management platform built for **TKM College of Engineering** using Next.js 16 (App Router), TypeScript, Tailwind CSS, Motion, and Supabase (PostgreSQL, Auth, Realtime, Storage).

## Key Features

- **Dual Brand System (`/brand`, `/about`):** Independent TKM LELAM product design tokens (`#6C4DFF`, `#0A0A0F`, Sora + Noto Sans Malayalam) paired with Equipo Kromium developer attribution.
- **4-Role Access Control & Isolation:** Super Admin (`/admin`), Tournament Admin (`/tournament/[slug]/admin`), Team Owner (`/tournament/[slug]/team`), and Public Live Viewer (`/tournaments/[slug]/live`).
- **One-Time Cryptographic Join Codes (`/join`):** Single-use SHA-256 hashed codes with atomic PostgreSQL claiming (`1 team = 1 active owner`).
- **Automated Player Card Studio:** Individual & bulk CSV player registration, configurable background-removal upload pipeline, and 3 export-ready PNG card themes (`Classic Purple`, `Premium Black`, `Tournament Edition`) via `/api/cards/[cardId]/png`.
- **Atomic Real-Time Auction Engine:** Row-locked PostgreSQL RPCs (`place_auction_bid`, `mark_player_sold`, `mark_player_unsold`, `undo_last_auction_transaction`, `control_auction`) synchronized via Supabase Realtime.

## Local Development

```bash
cp .env.example .env.local
npm install
npm run dev
```

## Verification Commands

```bash
npm test
npm run typecheck
npm run lint
npm run build
```

See [docs/BRAND_KIT.md](docs/BRAND_KIT.md), [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md), and [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) for full documentation.
