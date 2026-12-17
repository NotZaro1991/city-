import type {
  ActiveSpecialStatus,
  DynamicAuctionResultRecord,
  DynamicSealedAuctionState,
  LuckyEventKind,
  LuckyEventResultRecord,
  PendingLuckyEventPrompt,
  PlayerInventoryItem,
} from './luckyAuctionCatalog.ts';
import type { PlayerPublicIdentityBadge } from './profileCatalog.ts';
import type {
  FinancialDecisionRecord,
  FinancialGoalId,
  PlayerFinancialIntelligenceSnapshot,
} from './financialIntelligenceTypes.ts';

export type DistrictType =
  | 'commercial'
  | 'financial'
  | 'industrial'
  | 'residential'
  | 'tourism'
  | 'technology'
  | 'special';

export type CityDistrictId =
  | 'financial'
  | 'commercial'
  | 'residential'
  | 'industrial'
  | 'technology'
  | 'tourism'
  | 'public_services'
  | 'landmark';

export type MapFilterMode =
  | 'all'
  | 'my_properties'
  | 'competitor_properties'
  | 'available_properties'
  | 'businesses'
  | 'companies'
  | 'takeover_targets'
  | 'auctions'
  | 'under_construction'
  | `district:${CityDistrictId}`;

export type TileType =
  | 'start'
  | 'property'
  | 'business_hub'
  | 'bank'
  | 'stock_exchange'
  | 'auction'
  | 'lucky_wheel'
  | 'event_card'
  | 'tax'
  | 'rest_lounge'
  | 'bonus';

export type PropertyCategory =
  | 'land_plot'
  | 'commercial_building'
  | 'office_tower'
  | 'shopping_mall'
  | 'hotel_resort'
  | 'industrial_factory'
  | 'premium_estate'
  | 'transit_infra';

export type PropertyGroupId =
  | 'emerald_land'
  | 'amber_commerce'
  | 'transit_network'
  | 'rose_retail'
  | 'orange_industry'
  | 'coral_hospitality'
  | 'indigo_tech_office'
  | 'cyan_waterfront'
  | 'gold_financial'
  | 'crimson_premium';

export type BusinessCategory =
  | 'retail'
  | 'food'
  | 'real_estate'
  | 'industrial'
  | 'technology'
  | 'finance'
  | 'energy'
  | 'entertainment';

export type EconomicState = 'boom' | 'stable' | 'slowdown' | 'recession' | 'recovery';

export type AIDifficulty = 'beginner' | 'normal' | 'advanced' | 'expert' | 'tycoon_master';

export type AIStrategy =
  | 'conservative'
  | 'aggressive'
  | 'real_estate'
  | 'industrial'
  | 'technology'
  | 'diversified';

export type ArchitectureCategory =
  | 'empty_land'
  | 'residential_house'
  | 'townhouse'
  | 'commercial_building'
  | 'office_tower'
  | 'hotel_resort'
  | 'shopping_mall'
  | 'industrial_factory'
  | 'premium_skyscraper';

// ==========================================
// PLAYER RANK BADGES (INDEPENDENT OF COLOR)
// ==========================================
export type PlayerRankTier = 'bronze' | 'silver' | 'gold' | 'platinum' | 'diamond' | 'legend';

// ==========================================
// AUTHORITATIVE CHARACTER MOVEMENT TYPES
// ==========================================
export type MovementControllerState =
  | 'IDLE'
  | 'ROLLING_DICE'
  | 'MOVEMENT_QUEUED'
  | 'MOVING'
  | 'LANDING'
  | 'LANDING_EVENT'
  | 'TURN_COMPLETED'
  | 'ERROR_RECOVERY';

export interface MovementRecord {
  sequenceId: number;
  turnId: string;
  round: number;
  playerId: string;
  dice: [number, number];
  steps: number;
  fromTile: number;
  toTile: number;
  toTileId: string;
  path: number[];
  passedStart: boolean;
  landingEventId: string | null;
  createdAt: number;
}

// ==========================================
// 3D HUMAN AVATAR, FASHION & WARDROBE TYPES
// ==========================================
export type AvatarGender = 'male' | 'female';
export type AvatarBuild = 'slim' | 'standard' | 'athletic';
export type AvatarAnimState =
  | 'idle'
  | 'move'
  | 'run'
  | 'turn'
  | 'dice_roll'
  | 'landing'
  | 'purchase'
  | 'victory'
  | 'defeat'
  | 'greeting'
  | 'fashion_pose';

export type FashionSlot =
  | 'headwear'
  | 'hairstyle'
  | 'upper'
  | 'lower'
  | 'shoes'
  | 'glasses'
  | 'neck'
  | 'back'
  | 'hand'
  | 'aura';

export type FashionShopCategory =
  | 'fashion'
  | 'premium'
  | 'character'
  | 'accessories'
  | 'seasonal'
  | 'limited';

export type FashionDepartment =
  | 'executive_boutique'
  | 'luxury_fashion'
  | 'premium_shoes'
  | 'jewelry_accessories'
  | 'hair_studio'
  | 'royal_collection'
  | 'limited_gallery';

export type ItemRarity = 'common' | 'rare' | 'epic' | 'legendary' | 'mythic' | 'limited';

export type SignatureCharacterId =
  | 'pinstripe_ceo'
  | 'crimson_heiress'
  | 'street_maverick'
  | 'royal_monarch';

export interface AvatarConfig {
  gender: AvatarGender;
  build: AvatarBuild;
  skinTone: string;
  faceStyle: 'confident' | 'friendly' | 'sharp' | 'royal';
  hairStyle: string;
  hairColor: string;
  headwear: string | null;
  upper: string;
  lower: string;
  shoes: string;
  glasses: string | null;
  neck: string | null;
  back: string | null;
  hand: string | null;
  aura: string | null;
  premiumCollection?: string | null;
  signatureModel?: SignatureCharacterId | null;
}

export interface FashionItemDef {
  id: string;
  nameTh: string;
  nameEn: string;
  descriptionTh: string;
  descriptionEn: string;
  slot: FashionSlot;
  shopCategory: FashionShopCategory;
  department?: FashionDepartment;
  rarity: ItemRarity;
  price: number; // In-game cosmetic Style Coins (zero pay-to-win)
  discountPercent?: number;
  color: string;
  accentColor?: string;
  styleKey: string;
  silhouette?: string;
  materialStyle?: 'matte' | 'silk' | 'metallic' | 'leather' | 'neon' | 'velvet' | 'wool';
  trimStyle?: string;
  outfitNumber?: number;
  collectionTag?: string;
  featured?: 'daily' | 'weekly';
  unlockRequirement?: {
    id: string;
    labelTh: string;
    labelEn: string;
    metric: 'properties' | 'businesses' | 'wins' | 'netWorth' | 'matches';
    target: number;
  };
}

export interface OutfitPreset {
  id: string;
  name: string;
  avatar: AvatarConfig;
  savedAt: number;
}

export interface FashionPurchaseRecord {
  id: string;
  itemId: string;
  itemNameTh: string;
  itemNameEn: string;
  pricePaid: number;
  originalPrice: number;
  discountPercent: number;
  purchasedAt: number;
}

export interface PlayerWardrobeState {
  styleCoins: number;
  ownedItemIds: string[];
  claimedRewardIds: string[];
  equipped: AvatarConfig;
  presets: OutfitPreset[];
  purchaseHistory?: FashionPurchaseRecord[];
}

// ==========================================
// GAME SETTINGS & SAVE SLOT TYPES
// ==========================================
export type GraphicsQuality = 'low' | 'medium' | 'high' | 'ultra';
export type AppLanguage = 'th' | 'en';
export type TextSizePreset = 'small' | 'standard' | 'large' | 'xlarge';

export interface GameSettings {
  graphics: GraphicsQuality;
  resolutionScale: number; // 0.75 | 1 | 1.25 | 1.5
  fullscreen: boolean;
  vsync: boolean;
  fpsLimit: 30 | 60 | 120;
  musicVolume: number; // 0..100
  sfxVolume: number; // 0..100
  ambientVolume: number; // 0..100
  animationsEnabled: boolean;
  cameraZoomSpeed: number; // 0.5..2.0
  cameraRotateEnabled: boolean;
  cameraAutoFollow: boolean;
  cameraCinematicDice: boolean;
  cameraLocked: boolean;
  notificationsEnabled: boolean;
  autoSaveEnabled: boolean;
  language: AppLanguage;
  textSize: TextSizePreset;
  clearTextMode: boolean;
  uiScale: number; // 0.9 | 1 | 1.1 | 1.2
  ttsEnabled: boolean;
  ttsVolume: number; // 0..100
  ttsRate: number; // 0.7..1.4
  highContrast: boolean;
  reducedMotion: boolean;
  lowBandwidthMode: boolean;
  allowSpectators: boolean;
  analyticsOptIn: boolean;
}

export interface LocalSaveSlot {
  slotId: string;
  slotName: string;
  roomCode: string;
  matchName: string;
  round: number;
  maxRounds: number;
  playerCount: number;
  netWorth: number;
  cash: number;
  isAutoSave: boolean;
  savedAt: number;
  stateData: MatchState;
}

// ==========================================
// CORE MATCH, PROPERTY, BUSINESS & FINANCE
// ==========================================
export type ExcessiveDoublesPenalty = 'fine' | 'skip_turn' | 'audit_fee' | 'none';
export type BankruptcyRule = 'eliminate' | 'transfer_to_auction' | 'spectator' | 'rehabilitate';

export interface ShareholdingThresholdsConfig {
  minorityMaxPct: number; // default <25%
  significantMinPct: number; // default 25%
  controlMinPct: number; // default 50%
  strongControlMinPct: number; // default 75%
  fullOwnershipPct: number; // default 100%
  takeoverCooldownRounds: number; // default 2
  defenseDurationRounds: number; // default 2
  defenseCostRate: number; // default 0.12 of valuation
  maxLboLeverageRatio: number; // default 0.70 (up to 70% financed via acquisition loan)
  lboInterestSpread: number; // default 0.035
  lboTermRounds: number; // default 10
  offerExpirationRounds: number; // default 3
  minAcquisitionCashRatio: number; // default 0.25 for LBO
}

export interface GameRulesConfig {
  minPlayers: number;
  maxPlayers: number;
  startingCapital: number;
  boardSize: number;
  maxRounds: number; // 0 when unlimitedRounds is true, else 10..500
  unlimitedRounds?: boolean;
  turnTimerSec: number;
  baseTaxRate: number;
  baseInterestRate: number;
  inflationTarget: number;
  passStartBonus: number;
  sandboxMode: boolean;
  doublesGrantExtraRoll?: boolean;
  maxConsecutiveDoubles?: number;
  excessiveDoublesPenalty?: ExcessiveDoublesPenalty;
  bankruptcyRule?: BankruptcyRule;
  takeoverThresholds?: ShareholdingThresholdsConfig;
}

export interface PropertyHistoryEntry {
  round: number;
  event: string;
  actor: string;
}

export interface BoardTile {
  index: number;
  id: string;
  deedNumber?: string; // Unique official Property Deed ID (e.g. DEED-001 .. DEED-039)
  name: string;
  nameEn?: string;
  district: DistrictType;
  tileType: TileType;
  luckyEventKind?: LuckyEventKind;
  propertyCategory?: PropertyCategory;
  propertyGroup?: PropertyGroupId;
  groupColor?: string;
  constructionCostRate?: number; // Category-specific construction multiplier
  purchasePrice: number;
  marketValue: number;
  baseRent: number;
  taxRate: number;
  buildingSlots: number;
  developmentLevel: number; // 0 = empty land plot, 1..5 = developed tiers
  buildingModelId?: string; // One of 50 architectural miniature models
  ownerId: string | null;
  isMortgaged: boolean;
  luxuryScore: number;
  securityScore: number;
  fameScore: number;
  history: PropertyHistoryEntry[];
  priceHistory?: number[];
}

export interface BusinessTemplate {
  id: string;
  name: string;
  category: BusinessCategory;
  setupCost: number;
  baseRevenue: number;
  baseOperatingCost: number;
  salaryPerEmployee: number;
  baseEmployees: number;
  maxEmployees: number;
  rawMaterialUnitCost: number;
  rawMaterialsPerRound: number;
  utilitiesCost: number;
  maintenanceCost: number;
  allowedDistricts: DistrictType[];
  description: string;
}

export interface BusinessFinancialReport {
  round: number;
  revenue: number;
  operatingCost: number;
  salary: number;
  rawMaterialsCost: number;
  utilities: number;
  marketing: number;
  maintenance: number;
  tax: number;
  netProfit: number;
}

export interface BusinessInstance {
  id: string;
  templateId: string;
  name: string;
  category: BusinessCategory;
  ownerId: string;
  tileIndex: number;
  level: number; // 1..5
  employees: number;
  maxEmployees: number;
  inventory: number;
  maxInventory: number;
  rawMaterials: number;
  marketingBudget: number;
  maintenanceHealth: number; // 0..100
  customerSatisfaction: number; // 0..100
  reputation: number; // 0..100
  marketShare: number; // 0..100
  lastReport: BusinessFinancialReport;
}

export type LoanProductType = 'emergency' | 'business' | 'property' | 'bridge' | 'refinance';

export interface LoanRecord {
  id: string;
  loanType?: LoanProductType;
  principal: number;
  remainingBalance: number;
  interestRate: number;
  roundsRemaining: number;
  paymentPerRound: number;
  createdRound: number;
  latePenaltyCount?: number;
}

export interface StockCandle {
  round: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

export interface StockCompany {
  id: string;
  symbol: string;
  name: string;
  category: BusinessCategory;
  subsidiaries: number;
  price: number;
  prevPrice: number;
  history: number[];
  candles?: StockCandle[];
  peRatio: number;
  sharesOutstanding: number;
  dividendYield: number;
  founderId: string | null;
  majorityOwnerId: string | null;
}

export interface StockHolding {
  companyId: string;
  shares: number;
  avgBuyPrice: number;
  realizedProfit?: number;
}

export interface AuctionBid {
  playerId: string;
  playerName: string;
  amount: number;
  timestamp: number;
}

export interface ActiveAuction {
  id: string;
  assetType: 'property' | 'business';
  assetId: string;
  assetName: string;
  tileIndex: number;
  sellerId: string | null;
  startingBid: number;
  currentBid: number;
  highestBidderId: string | null;
  highestBidderName: string | null;
  endsAt: number;
  bids: AuctionBid[];
  status: 'active' | 'settled';
}

export interface TradeOffer {
  id: string;
  fromPlayerId: string;
  toPlayerId: string;
  propertyTileIndex: number;
  offeredCash: number;
  marketValue: number;
  status: 'pending' | 'accepted' | 'rejected' | 'blocked_collusion';
  createdAt: number;
}

export interface WheelReward {
  id: string;
  label: string;
  type: 'cash_bonus' | 'tax_holiday' | 'rent_boost' | 'stock_grant' | 'free_upgrade' | 'audit_fee' | 'marketing_surge' | 'credit_boost';
  amount: number;
  description: string;
  color: string;
}

export type RandomActivityKind = 'lucky_wheel' | 'business_lottery' | 'mystery_box';

export interface RandomEventHistoryEntry {
  id: string;
  round: number;
  playerId: string;
  playerName: string;
  activity: RandomActivityKind;
  rewardTitle: string;
  cashDelta: number;
  styleCoinsDelta?: number;
  timestamp: number;
}

export interface BusinessEventCard {
  id: string;
  title: string;
  category: 'macro' | 'sector' | 'corporate' | 'tax' | 'opportunity';
  description: string;
  cashDelta?: number;
  affectedSector?: BusinessCategory;
  macroShift?: Partial<Pick<EconomySnapshot, 'inflation' | 'interestRate' | 'gdpGrowth' | 'consumerConfidence' | 'tourismDemand' | 'rawMaterialPriceIndex' | 'energyPriceIndex'>>;
  newState?: EconomicState;
}

export type SpecialTileEventCategory =
  | 'lucky'
  | 'unlucky'
  | 'tax'
  | 'bank'
  | 'auction'
  | 'investment'
  | 'economic'
  | 'reward'
  | 'mystery';

export interface SpecialTileEventRecord {
  id: string;
  round: number;
  tileIndex: number;
  tileName: string;
  playerId: string;
  playerName: string;
  category: SpecialTileEventCategory;
  titleTh: string;
  titleEn: string;
  descriptionTh: string;
  descriptionEn: string;
  resultTh: string;
  resultEn: string;
  cashDelta: number;
  accentColor: string;
  acknowledged: boolean;
  triggeredAt: number;
}

export interface DoubleRollOutcome {
  playerId: string;
  playerName: string;
  dice: [number, number];
  sum: number;
  consecutiveCount: number;
  grantedExtraRoll: boolean;
  penaltyTriggered: boolean;
  penaltyDescription?: string;
  rolledAt: number;
}

export interface FinancialDistressState {
  active: boolean;
  shortfallAmount: number;
  requiredPayment: number;
  enteredRound: number;
  deadlineRound: number;
  reason: string;
  emergencyLoanEligible: boolean;
}

export interface BankruptcyRecord {
  id: string;
  playerId: string;
  playerName: string;
  round: number;
  finalCash: number;
  totalDebt: number;
  liquidatedAssetsCount: number;
  outcome: BankruptcyRule;
  timestamp: number;
}

export type LiquidationMethod =
  | 'market_sale'
  | 'quick_sale'
  | 'auction'
  | 'mortgage'
  | 'business_sale'
  | 'stock_sale';

export interface LiquidationRecord {
  id: string;
  playerId: string;
  playerName: string;
  round: number;
  method: LiquidationMethod;
  assetType: 'property' | 'business' | 'stock';
  assetName: string;
  purchasePrice: number;
  developmentInvestment: number;
  marketValuation: number;
  mortgageBalance: number;
  salePrice: number;
  netProceeds: number;
  profitLoss: number;
  timestamp: number;
}

export interface EconomySnapshot {
  state: EconomicState;
  inflation: number;
  interestRate: number;
  gdpGrowth: number;
  supplyDemandIndex: number;
  consumerConfidence: number;
  rawMaterialPriceIndex: number;
  energyPriceIndex: number;
  employmentRate: number;
  tourismDemand: number;
  competitionIndex: number;
  categoryMultipliers: Record<BusinessCategory, number>;
  headline: string;
  history: {
    round: number;
    gdpGrowth: number;
    inflation: number;
    interestRate: number;
    state: EconomicState;
  }[];
}

export interface LedgerEntry {
  id: string;
  idempotencyKey: string;
  round: number;
  timestamp: number;
  playerId: string;
  playerName: string;
  counterparty: string;
  type:
    | 'starting_capital'
    | 'pass_start'
    | 'property_buy'
    | 'property_sell'
    | 'property_upgrade'
    | 'mortgage'
    | 'rent'
    | 'business_setup'
    | 'business_profit'
    | 'business_ops'
    | 'bank_deposit'
    | 'bank_withdraw'
    | 'loan_disburse'
    | 'loan_repay'
    | 'stock_buy'
    | 'stock_sell'
    | 'stock_dividend'
    | 'stock_ipo'
    | 'auction'
    | 'tax'
    | 'wheel'
    | 'event_card'
    | 'trade'
    | 'corporate_takeover'
    | 'corporate_dividend'
    | 'corporate_mgmt';
  amount: number;
  balanceAfter: number;
  description: string;
}

// ==========================================
// CORPORATE TAKEOVER & ACQUISITION SYSTEM
// ==========================================
export type ControlTier =
  | 'none'
  | 'minority'
  | 'significant'
  | 'controlling'
  | 'strong_controlling'
  | 'full_ownership';

export type CorporateStrategy =
  | 'balanced'
  | 'aggressive_growth'
  | 'cost_optimization'
  | 'premium_brand'
  | 'dividend_focus';

export type TakeoverMethod = 'friendly' | 'hostile' | 'lbo' | 'competitive';

export interface CorporateOwnershipLogEntry {
  round: number;
  timestamp: number;
  method: TakeoverMethod | 'founding' | 'share_trade' | 'management' | 'merger';
  actorId: string;
  actorName: string;
  previousOwnerId: string | null;
  newOwnerId: string | null;
  amount: number;
  sharesTransferred: number;
  summary: string;
}

export interface CorporateEntity {
  id: string;
  businessId: string;
  tileIndex: number;
  cityDistrict: CityDistrictId;
  name: string;
  originalName: string;
  brandColor: string;
  brandTagline: string;
  category: BusinessCategory;
  ownerId: string; // Controlling shareholder / operator
  founderId: string;
  totalShares: number; // e.g., 10_000 shares
  availableMarketShares: number; // Free float purchasable on open market
  shareholders: Record<string, number>; // playerId -> shares held (sum + availableMarketShares === totalShares)
  sharePrice: number;
  valuation: number;
  totalAssets: number;
  liabilities: number;
  revenue: number;
  operatingExpenses: number;
  netProfit: number;
  cashFlow: number;
  outstandingLoans: number;
  marketShare: number;
  branches: number;
  facilityLevel: number; // 1..5
  strategy: CorporateStrategy;
  appointedManager: string;
  operatingBudgetMultiplier: number; // 0.8..1.35
  dividendPayoutRatio: number; // 0..0.6
  defenseShieldUntilRound: number;
  takeoverCooldownUntilRound: number;
  mergedSubsidiaries: string[];
  lockedByTxId: string | null;
  createdRound: number;
  ownershipHistory: CorporateOwnershipLogEntry[];
}

export interface TakeoverValuationBreakdown {
  companyId: string;
  fairValue: number;
  netAssetValue: number;
  earningsValue: number;
  cashFlowValue: number;
  debtAdjustment: number;
  growthPremium: number;
  marketDemandMultiplier: number;
  strategicValue: number;
  proposedPrice: number;
  premiumDiscountPct: number;
  expectedAnnualReturnPct: number;
  paybackRounds: number;
  postAcquisitionLiabilities: number;
  requiredCash: number;
  lboLoanAmount: number;
  lboPaymentPerRound: number;
  lboRiskLevel: 'low' | 'moderate' | 'high' | 'critical';
}

export interface TakeoverOffer {
  id: string;
  companyId: string;
  companyName: string;
  method: 'friendly' | 'lbo';
  buyerId: string;
  buyerName: string;
  sellerId: string;
  sellerName: string;
  offeredPrice: number;
  cashPortion: number;
  loanPortion: number;
  sharesRequested: number;
  sharePctRequested: number;
  fairValueAtOffer: number;
  premiumPct: number;
  negotiationRound: number;
  message: string;
  status: 'pending' | 'countered' | 'accepted' | 'rejected' | 'expired' | 'cancelled';
  createdRound: number;
  expiresRound: number;
  createdAt: number;
  updatedAt: number;
}

export interface TakeoverAuctionBid {
  playerId: string;
  playerName: string;
  amount: number;
  lboLoanPortion: number;
  timestamp: number;
}

export interface TakeoverAuction {
  id: string;
  companyId: string;
  companyName: string;
  tileIndex: number;
  targetOwnerId: string;
  initiatorId: string;
  startingBid: number;
  currentBid: number;
  minIncrement: number;
  highestBidderId: string | null;
  highestBidderName: string | null;
  highestBidderLoanPortion: number;
  bids: TakeoverAuctionBid[];
  status: 'active' | 'settled' | 'cancelled';
  startedRound: number;
  endsAt: number;
}

export interface TakeoverTransactionRecord {
  id: string;
  round: number;
  timestamp: number;
  companyId: string;
  companyName: string;
  method: TakeoverMethod | 'defense' | 'management' | 'merger' | 'divestiture';
  buyerId: string;
  buyerName: string;
  sellerId: string | null;
  sellerName: string | null;
  amount: number;
  loanAmount: number;
  sharesTransferred: number;
  newOwnershipPct: number;
  summary: string;
}

export interface TakeoverCinematicEvent {
  id: string;
  round: number;
  timestamp: number;
  companyId: string;
  companyName: string;
  tileIndex: number;
  method: TakeoverMethod;
  buyerId: string;
  buyerName: string;
  buyerColor: string;
  previousOwnerName: string;
  amount: number;
  ownershipPct: number;
}

export interface EmpireHistoryPoint {
  round: number;
  cash: number;
  totalAssets: number;
  totalLiabilities: number;
  netWorth: number;
  revenue: number;
  expenses: number;
  netProfit: number;
  propertiesCount: number;
  businessesCount: number;
}

export interface AuditAlert {
  id: string;
  timestamp: number;
  round: number;
  category: 'anti_collusion' | 'economy' | 'match_recovery' | 'security';
  severity: 'info' | 'warning' | 'critical';
  message: string;
  involvedPlayerIds: string[];
}

export interface ChatMessage {
  id: string;
  senderId: string;
  senderName: string;
  senderColor: string;
  senderBadge?: PlayerPublicIdentityBadge | null;
  text: string;
  emote?: string;
  timestamp: number;
}

export interface PlayerState {
  id: string;
  userId: string | null;
  name: string;
  color: string;
  colorIndex?: number;
  rankTier?: PlayerRankTier;
  avatarIndex: number;
  avatar?: AvatarConfig;
  equippedDiceId?: string;
  animState?: AvatarAnimState;
  animUpdatedAt?: number;
  lastRandomActivityRound?: number;
  isAI: boolean;
  aiDifficulty?: AIDifficulty;
  aiStrategy?: AIStrategy;
  isHost: boolean;
  isReady: boolean;
  isConnected: boolean;
  disconnectedAt: number | null;
  isSpectator: boolean;
  isBankrupt: boolean;
  financialDistress?: FinancialDistressState | null;
  position: number; // 0..47
  currentTileId?: string;
  movementState?: MovementControllerState;
  cash: number;
  depositBalance: number;
  creditScore: number; // 300..850
  hasInsurance: boolean;
  taxHolidayRounds: number;
  rentBoostRounds: number;
  loans: LoanRecord[];
  holdings: Record<string, StockHolding>;
  netWorth: number;
  lastRoundProfit: number;
  lapsCompleted: number;
  consecutiveDoubles: number;
  profileKey?: string;
  equippedTitleId?: string;
  profileBadge?: PlayerPublicIdentityBadge | null;
  specialStatuses?: ActiveSpecialStatus[];
  auctionInventory?: PlayerInventoryItem[];
  escrowLockedCash?: number;
}

export interface MatchState {
  roomCode: string;
  matchId: string;
  matchName: string;
  phase: 'lobby' | 'playing' | 'finished';
  round: number;
  rules: GameRulesConfig;
  turnIndex: number;
  turnPhase: 'awaiting_roll' | 'awaiting_action' | 'resolving';
  turnDeadline: number;
  lastDice: [number, number] | null;
  lastDiceRollAt: number;
  lastDoubleEvent?: DoubleRollOutcome | null;
  movementSequence?: number;
  lastMovement?: MovementRecord | null;
  movementHistory?: MovementRecord[];
  players: PlayerState[];
  spectators: { id: string; name: string }[];
  tiles: BoardTile[];
  businesses: BusinessInstance[];
  stocks: StockCompany[];
  economy: EconomySnapshot;
  activeAuction: ActiveAuction | null;
  pendingTrades: TradeOffer[];
  activeWheelResult: { playerId: string; reward: WheelReward; rolledAt: number } | null;
  activeEventCard: { playerId: string; card: BusinessEventCard; drawnAt: number } | null;
  activeSpecialEvent?: SpecialTileEventRecord | null;
  specialEventHistory?: SpecialTileEventRecord[];
  randomEventHistory?: RandomEventHistoryEntry[];
  pendingLuckyEvent?: PendingLuckyEventPrompt | null;
  lastLuckyEventResult?: LuckyEventResultRecord | null;
  luckyRewardHistory?: LuckyEventResultRecord[];
  dynamicAuction?: DynamicSealedAuctionState | null;
  dynamicAuctionHistory?: DynamicAuctionResultRecord[];
  lastDynamicAuctionRound?: number;
  bankruptcyRecords?: BankruptcyRecord[];
  liquidationRecords?: LiquidationRecord[];
  ledger: LedgerEntry[];
  auditAlerts: AuditAlert[];
  chat: ChatMessage[];
  corporations?: CorporateEntity[];
  takeoverOffers?: TakeoverOffer[];
  activeTakeoverAuction?: TakeoverAuction | null;
  takeoverHistory?: TakeoverTransactionRecord[];
  lastTakeoverEvent?: TakeoverCinematicEvent | null;
  empireHistory?: Record<string, EmpireHistoryPoint[]>;
  financialGoals?: Record<string, FinancialGoalId>;
  financialHistoryLog?: Record<string, FinancialDecisionRecord[]>;
  dismissedFinancialAlerts?: Record<string, string[]>;
  financialIntelligence?: Record<string, PlayerFinancialIntelligenceSnapshot>;
  winnerId: string | null;
  createdAt: number;
  updatedAt: number;
  processedIdempotencyKeys: string[];
  collusionTracker: Record<string, number>;
}

export interface AchievementDef {
  id: string;
  name: string;
  category: 'real_estate' | 'business' | 'finance' | 'multiplayer' | 'tycoon';
  tier: 'bronze' | 'silver' | 'gold' | 'platinum';
  description: string;
  xpReward: number;
}

export interface MissionDef {
  id: string;
  cadence: 'daily' | 'weekly' | 'seasonal';
  title: string;
  target: number;
  xpReward: number;
}

export interface EconomySimulationReport {
  playerCount: number;
  roundsSimulated: number;
  durationMs: number;
  finalInflation: number;
  finalState: EconomicState;
  bankruptcies: number;
  minNetWorth: number;
  maxNetWorth: number;
  medianNetWorth: number;
  giniCoefficient: number;
  ledgerEntriesCount: number;
  ledgerIntegrityPass: boolean;
  runawayWealthDetected: boolean;
  standings: { name: string; strategy: string; difficulty: string; netWorth: number; businesses: number; properties: number; bankrupt: boolean }[];
}
