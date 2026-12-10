-- ============================================================================
-- TKM LELAM — 0003 Storage Buckets & Supabase Realtime Publication
-- ============================================================================

-- Create Storage Buckets
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES
  ('tournament-assets', 'tournament-assets', true, 5242880, ARRAY['image/png', 'image/jpeg', 'image/webp', 'image/svg+xml']),
  ('player-photos', 'player-photos', true, 8388608, ARRAY['image/png', 'image/jpeg', 'image/webp']),
  ('player-cards', 'player-cards', true, 8388608, ARRAY['image/png', 'image/webp'])
ON CONFLICT (id) DO NOTHING;

-- Storage RLS Policies
CREATE POLICY "Public read tournament assets"
  ON storage.objects FOR SELECT
  USING (bucket_id IN ('tournament-assets', 'player-photos', 'player-cards'));

CREATE POLICY "Authenticated upload player and tournament assets"
  ON storage.objects FOR INSERT
  WITH CHECK (
    bucket_id IN ('tournament-assets', 'player-photos', 'player-cards')
    AND auth.role() = 'authenticated'
  );

CREATE POLICY "Authenticated update own or admin assets"
  ON storage.objects FOR UPDATE
  USING (
    bucket_id IN ('tournament-assets', 'player-photos', 'player-cards')
    AND auth.role() = 'authenticated'
  );

-- Enable Realtime on core live auction tables
DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.auctions;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.auction_players;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.bids;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.purchases;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.teams;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
