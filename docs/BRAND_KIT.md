# TKM LELAM — Brand Identity & Design System Specification

## 1. Dual Brand Architecture

TKM LELAM operates with **two distinct, clearly separated brand identities**:

1. **TKM LELAM (`TKM ലേലം`) — Product Brand (Primary Authority)**
   - **Tagline:** `REGISTER. BID. BUILD YOUR XI.`
   - **Malayalam Expression:** `കളി തുടങ്ങട്ടെ.`
   - **Logo:** Angular geometric shield crest integrating `T`, `K`, and `M` pitch geometry (`src/components/brand/TkmLelamLogo.tsx`).
   - **Governs:** All product surfaces, navigation headers, tournament dashboards, live auction room, player cards, and public viewer pages.
   - **Naming Rule:** Always `TKM LELAM` (never alternative spellings).

2. **Equipo Kromium — Parent Developer Brand (Secondary Attribution)**
   - **Attribution:** `A PRODUCT BY EQUIPO KROMIUM.`
   - **Tagline:** `Build • Open • Share`
   - **Logo:** Slanted geometric ribbon `K` mark (`src/components/brand/EquipoKromiumLogo.tsx`).
   - **Governs:** Developer attribution in the footer, `/about` page, product credits, and developer announcements. Never replaces the TKM LELAM product logo.

## 2. Design Tokens (`src/brand/tokens.ts` & `src/app/globals.css`)

- **Primary Purple:** `#6C4DFF` (`--tkm-purple`)
- **Secondary Purple:** `#A78BFA` (`--tkm-purple-secondary`)
- **Lavender:** `#D1C4FF` (`--tkm-lavender`)
- **Deep Background:** `#0A0A0F` (`--tkm-bg`)
- **Surface:** `#12121A` (`--tkm-surface`)
- **Elevated Surface:** `#191923` (`--tkm-elevated`)
- **Border:** `#292936` (`--tkm-border`)
- **Primary White:** `#F5F5F7` (`--tkm-white`)
- **Muted Text:** `#9292A3` (`--tkm-muted`)
- **Semantic Status:** Success `#27C98A`, Warning `#F2B84B`, Danger `#F06464`

## 3. Typography

- **Primary UI & Display:** `Sora` (`next/font/google`), `tabular-nums` enabled for live bids, purse amounts, and countdowns.
- **Malayalam Accent:** `Noto Sans Malayalam`, applied selectively for cultural identity (`TKM ലേലം`, `കളി തുടങ്ങട്ടെ.`).
- **Monospace:** `JetBrains Mono` for invite codes, lot numbers, and audit logs.

## 4. Motion Principles (`src/brand/motion.ts`)

- Animate `transform` and `opacity` exclusively for 60fps performance on mid-range mobile devices.
- Durations: `120ms` (instant), `180ms` (snappy bid feedback), `260ms` (standard transitions), `400ms` (player card reveal).
- Strict `prefers-reduced-motion` compliance via `<MotionConfig reducedMotion="user">` and CSS media query overrides.
