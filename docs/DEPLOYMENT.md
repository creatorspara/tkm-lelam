# TKM LELAM — Supabase & Vercel Deployment Guide

## 1. Supabase Setup

1. Create a dedicated Supabase project (PostgreSQL 17 recommended).
2. Run the SQL migrations in order in the Supabase SQL Editor (or via Supabase CLI):
   - `supabase/migrations/0001_initial_schema.sql`
   - `supabase/migrations/0002_rpc_and_security.sql`
   - `supabase/migrations/0003_storage_and_realtime.sql`
   - `supabase/migrations/0004_auction_control_rpc.sql`
3. In **Supabase Authentication → URL Configuration**:
   - Set **Site URL** to your production URL (e.g., `https://tkm-lelam.vercel.app`).
   - Add Redirect URLs:
     - `http://localhost:3000/auth/callback`
     - `https://your-domain.vercel.app/auth/callback`
4. In **Supabase Authentication → Providers → Email**:
   - Ensure **Confirm email** is enabled (required for Team Owner verification before claiming teams).
   - Enable **TOTP MFA** under Authentication → Multi-Factor for Super Admin & Tournament Admin security.
5. Bootstrap the first **Super Admin** after signing up:
   ```sql
   UPDATE public.profiles
   SET platform_role = 'super_admin'
   WHERE email = 'your-super-admin@tkmce.ac.in';
   ```

## 2. Environment Variables (Vercel & Local)

Copy `.env.example` to `.env.local` for local development, and set the same variables in **Vercel → Project Settings → Environment Variables**:

- `NEXT_PUBLIC_APP_URL` — Production origin URL
- `NEXT_PUBLIC_SUPABASE_URL` — Supabase Project URL
- `NEXT_PUBLIC_SUPABASE_ANON_KEY` — Supabase Anon Public Key
- `SUPABASE_SERVICE_ROLE_KEY` — Server-only Service Role Key (**never prefix with `NEXT_PUBLIC_`**)
- `JOIN_CODE_PEPPER` — 32+ char random secret for hashing team join codes
- `REMOVE_BG_API_KEY` *(optional)* — remove.bg API key for automated cutout PNGs
- `BG_REMOVAL_ENDPOINT` / `BG_REMOVAL_API_KEY` *(optional)* — Custom background removal service

## 3. Vercel Deployment

1. Import the repository into Vercel (Framework Preset: **Next.js**).
2. Confirm Node.js runtime is 22+ / 24 LTS.
3. Deploy — Next.js App Router, `src/proxy.ts`, and `ImageResponse` PNG card endpoints run natively on Vercel Fluid Compute.
4. Recommended monitoring: Enable **Vercel Speed Insights**, **Vercel Analytics**, and **Sentry** (`@sentry/nextjs`) for production error tracking.
