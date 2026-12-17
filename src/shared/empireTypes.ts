export type PersistentAssetType =
  | 'house'
  | 'condominium'
  | 'land'
  | 'hotel'
  | 'company'
  | 'factory'
  | 'stock'
  | 'bond'
  | 'luxury_asset'
  | 'collectible';

export type OwnershipStatus = 'active' | 'mortgaged' | 'listed' | 'sold';

export type CityDistrictId =
  | 'residential'
  | 'financial'
  | 'commercial'
  | 'industrial'
  | 'luxury'
  | 'tourism';

export type AchievementMilestoneKey =
  | 'first_property'
  | 'first_business'
  | 'first_million'
  | 'first_hotel'
  | 'empire_100m'
  | 'billionaire_status'
  | 'business_empire_legend';

export type VisualModelId =
  | 'villa_modern'
  | 'mansion_estate'
  | 'condo_glass_tower'
  | 'sky_penthouse_tower'
  | 'prime_land_park'
  | 'waterfront_land'
  | 'boutique_hotel'
  | 'grand_resort_hotel'
  | 'tech_corp_hq'
  | 'global_bank_tower'
  | 'smart_factory_plant'
  | 'clean_energy_gigafactory'
  | 'stock_exchange_obelisk'
  | 'sovereign_bond_vault'
  | 'hypercar_gallery'
  | 'superyacht_marina'
  | 'royal_art_pavilion'
  | 'celestial_crown_monument';

export interface AssetHistoryEvent {
  event_id: string;
  event_type: 'acquired' | 'upgraded' | 'revalued' | 'sold';
  timestamp: string;
  amount: number;
  level_after: number;
  note: string;
}

/** Collection 1: players */
export interface EmpirePlayerRecord {
  player_id: string;
  display_name: string;
  treasury_cash: number;
  total_liabilities: number;
  lifetime_earnings: number;
  sessions_played: number;
  created_at: string;
  updated_at: string;
}

/** Collection 2: persistent_assets */
export interface PersistentAssetRecord {
  asset_id: string;
  owner_id: string;
  catalog_id: string;
  name_th: string;
  name_en: string;
  asset_type: PersistentAssetType;
  district: CityDistrictId;
  purchase_price: number;
  current_value: number;
  income: number;
  expenses: number;
  purchase_date: string;
  ownership_status: OwnershipStatus;
  asset_level: number; // 1..5
  visual_model_id: VisualModelId;
  quantity: number;
  risk_weight: number; // 0.05..0.95
  history: AssetHistoryEvent[];
}

/** Collection 3: businesses */
export interface EmpireBusinessRecord {
  business_id: string;
  owner_id: string;
  asset_id: string;
  name_th: string;
  name_en: string;
  sector: string;
  parent_business_id: string | null;
  ownership_pct: number; // 1..100
  revenue: number;
  operating_expenses: number;
  valuation: number;
  dividends_per_cycle: number;
  performance_score: number; // 0..100
  employees: number;
  created_at: string;
}

/** Collection 4: property_ownership */
export interface PropertyOwnershipRecord {
  deed_id: string;
  asset_id: string;
  owner_id: string;
  district: CityDistrictId;
  occupancy_pct: number;
  rental_income: number;
  maintenance_cost: number;
  upgrade_count: number;
  purchase_history: AssetHistoryEvent[];
  last_upgraded_at: string | null;
}

/** Collection 5: investment_portfolios */
export interface InvestmentPortfolioRecord {
  holding_id: string;
  owner_id: string;
  asset_id: string;
  instrument_type: 'stock' | 'bond';
  ticker: string;
  name_th: string;
  shares: number;
  avg_cost: number;
  current_price: number;
  dividend_yield_pct: number;
  coupon_income: number;
  risk_rating: 'low' | 'medium' | 'high';
  purchased_at: string;
}

/** Collection 6: financial_transactions */
export interface FinancialTransactionRecord {
  tx_id: string;
  owner_id: string;
  idempotency_key: string;
  tx_type:
    | 'purchase'
    | 'sell'
    | 'upgrade'
    | 'yield_collection'
    | 'subsidiary_creation'
    | 'match_reward'
    | 'debt_repay'
    | 'backup_restore';
  amount: number;
  balance_after: number;
  asset_id: string | null;
  description: string;
  timestamp: string;
}

/** Collection 7: empire_valuations */
export interface EmpireValuationSnapshot {
  valuation_id: string;
  owner_id: string;
  timestamp: string;
  treasury_cash: number;
  total_assets: number;
  total_liabilities: number;
  net_worth: number;
  total_income: number;
  total_expenses: number;
  net_profit: number;
  roi_pct: number;
  asset_growth_pct: number;
  risk_exposure_pct: number;
}

/** Collection 8: achievements */
export interface EmpireAchievementRecord {
  achievement_id: string;
  owner_id: string;
  milestone_key: AchievementMilestoneKey;
  title_th: string;
  title_en: string;
  description_th: string;
  target_value: number;
  current_value: number;
  unlocked: boolean;
  unlocked_at: string | null;
  tier: 'bronze' | 'silver' | 'gold' | 'platinum' | 'legend';
}

/** Collection 9: game_sessions */
export interface GameSessionLinkRecord {
  session_id: string;
  owner_id: string;
  room_code: string;
  match_name: string;
  started_at: string;
  ended_at: string | null;
  status: 'active' | 'completed';
  final_net_worth: number;
  reward_transferred: number;
  persistent_assets_preserved_count: number;
}

/** Collection 10: city_visual_instances */
export interface CityVisualInstanceRecord {
  instance_id: string;
  owner_id: string;
  asset_id: string;
  district: CityDistrictId;
  visual_model_id: VisualModelId;
  asset_level: number;
  plot_index: number;
  pos_x: number;
  pos_z: number;
  rotation_y: number;
  accent_color: string;
  label_th: string;
  placed_at: string;
}

export interface EmpireCatalogItem {
  catalog_id: string;
  name_th: string;
  name_en: string;
  asset_type: PersistentAssetType;
  district: CityDistrictId;
  visual_model_id: VisualModelId;
  base_price: number;
  base_income: number;
  base_expenses: number;
  risk_weight: number;
  accent_color: string;
  description_th: string;
  sector?: string;
  ticker?: string;
  dividend_yield_pct?: number;
  max_level: number;
}

export interface EmpireFullSnapshot {
  player: EmpirePlayerRecord;
  persistent_assets: PersistentAssetRecord[];
  businesses: EmpireBusinessRecord[];
  property_ownership: PropertyOwnershipRecord[];
  investment_portfolios: InvestmentPortfolioRecord[];
  financial_transactions: FinancialTransactionRecord[];
  empire_valuations: EmpireValuationSnapshot[];
  achievements: EmpireAchievementRecord[];
  game_sessions: GameSessionLinkRecord[];
  city_visual_instances: CityVisualInstanceRecord[];
  latest_valuation: EmpireValuationSnapshot;
}

export interface EmpireBackupPayload {
  version: 1;
  exported_at: string;
  owner_id: string;
  player: EmpirePlayerRecord;
  persistent_assets: PersistentAssetRecord[];
  businesses: EmpireBusinessRecord[];
  property_ownership: PropertyOwnershipRecord[];
  investment_portfolios: InvestmentPortfolioRecord[];
  financial_transactions: FinancialTransactionRecord[];
  empire_valuations: EmpireValuationSnapshot[];
  achievements: EmpireAchievementRecord[];
  game_sessions: GameSessionLinkRecord[];
  city_visual_instances: CityVisualInstanceRecord[];
}
