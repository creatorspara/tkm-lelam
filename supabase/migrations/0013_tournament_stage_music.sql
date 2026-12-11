-- ============================================================================
-- TKM LELAM — 0013 Tournament Stage / Break Music URL (Backblaze B2)
-- ============================================================================

ALTER TABLE public.tournaments
  ADD COLUMN IF NOT EXISTS stage_music_url text;
