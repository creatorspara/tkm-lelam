export type PlatformRole = 'super_admin' | 'user';
export type TournamentRegistrationStatus = 'draft' | 'open' | 'closed';
export type TournamentPublicationStatus = 'draft' | 'published' | 'archived';
export type TournamentLifecycleStatus = 'active' | 'suspended' | 'completed';
export type TeamStatus = 'unclaimed' | 'active' | 'suspended';
export type PlayerPosition = 'GK' | 'DEF' | 'MID' | 'FWD';
export type BgRemovalStatus = 'pending' | 'processing' | 'completed' | 'fallback' | 'failed';
export type PlayerAuctionStatus = 'registered' | 'in_pool' | 'live' | 'sold' | 'unsold';
export type CardTheme = 'classic_purple' | 'premium_black' | 'tournament_edition';
export type AuctionStatus = 'not_started' | 'live' | 'paused' | 'completed';
export type AuctionLotStatus = 'queued' | 'live' | 'sold' | 'unsold' | 'skipped';

export interface BidIncrementRule {
  upTo: number | null;
  increment: number;
}

export interface ProfileRow {
  id: string;
  email: string;
  full_name: string | null;
  avatar_url: string | null;
  platform_role: PlatformRole;
  mfa_enabled: boolean;
  is_suspended: boolean;
  created_at: string;
  updated_at: string;
}

export interface TournamentRow {
  id: string;
  slug: string;
  name: string;
  season: string;
  description: string | null;
  logo_url: string | null;
  stage_music_url?: string | null;
  venue: string | null;
  auction_date: string | null;
  default_purse: number;
  max_squad_size: number;
  min_squad_size: number;
  base_price_default: number;
  bid_increment_rules: BidIncrementRule[];
  countdown_seconds: number;
  extend_on_late_bid_seconds: number;
  registration_status: TournamentRegistrationStatus;
  publication_status: TournamentPublicationStatus;
  status: TournamentLifecycleStatus;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface TeamRow {
  id: string;
  tournament_id: string;
  name: string;
  short_code: string;
  logo_url: string | null;
  primary_color: string;
  initial_purse: number;
  remaining_purse: number;
  max_squad_size: number;
  owner_user_id: string | null;
  status: TeamStatus;
  created_at: string;
  updated_at: string;
}

export interface PlayerRow {
  id: string;
  tournament_id: string;
  full_name: string;
  department: string;
  academic_year: string;
  jersey_number: number;
  position: PlayerPosition;
  base_price: number;
  photo_original_url: string | null;
  photo_cutout_url: string | null;
  bg_removal_status: BgRemovalStatus;
  stats: Record<string, number> | null;
  auction_status: PlayerAuctionStatus;
  sold_to_team_id: string | null;
  sold_price: number | null;
  created_at: string;
  updated_at: string;
}

export interface PlayerCardRow {
  id: string;
  tournament_id: string;
  player_id: string;
  theme: CardTheme;
  card_image_url: string | null;
  card_metadata: Record<string, unknown>;
  version: number;
  generated_at: string;
}

export interface AuctionRow {
  id: string;
  tournament_id: string;
  status: AuctionStatus;
  current_auction_player_id: string | null;
  current_highest_bid: number;
  current_highest_team_id: string | null;
  countdown_ends_at: string | null;
  paused_remaining_seconds: number | null;
  is_break?: boolean;
  bid_increment_default: number;
  timer_seconds: number;
  extension_seconds: number;
  started_at: string | null;
  ended_at: string | null;
  updated_at: string;
}

export interface AuctionPlayerRow {
  id: string;
  auction_id: string;
  tournament_id: string;
  player_id: string;
  lot_order: number;
  status: AuctionLotStatus;
  starting_price: number;
  final_price: number | null;
  winning_team_id: string | null;
  presented_at: string | null;
  resolved_at: string | null;
}

export interface BidRow {
  id: string;
  auction_id: string;
  tournament_id: string;
  auction_player_id: string;
  player_id: string;
  team_id: string;
  bidder_user_id: string | null;
  amount: number;
  bid_source: 'owner' | 'admin_proxy';
  created_at: string;
}

export interface PurchaseRow {
  id: string;
  auction_id: string;
  tournament_id: string;
  auction_player_id: string;
  player_id: string;
  team_id: string;
  purchase_price: number;
  purchased_at: string;
  undone_at: string | null;
  undone_by: string | null;
}

export interface AuditLogRow {
  id: string;
  tournament_id: string | null;
  actor_user_id: string | null;
  actor_role: string;
  action: string;
  entity_type: string;
  entity_id: string | null;
  metadata: Record<string, unknown>;
  ip_address: string | null;
  created_at: string;
}
