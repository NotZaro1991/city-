import type {
  AchievementDef,
  AIDifficulty,
  AIStrategy,
  BoardTile,
  BusinessCategory,
  BusinessEventCard,
  BusinessTemplate,
  CityDistrictId,
  DistrictType,
  EconomicState,
  GameRulesConfig,
  LedgerEntry,
  MatchState,
  MissionDef,
  PlayerRankTier,
  PropertyCategory,
  PropertyGroupId,
  ShareholdingThresholdsConfig,
  StockCompany,
  TileType,
  WheelReward,
} from './types.ts';
import { getDefaultBuildingModelForTile } from './buildingCatalog.ts';
import type { LuckyEventKind } from './luckyAuctionCatalog.ts';

export const DEFAULT_SHAREHOLDING_THRESHOLDS: ShareholdingThresholdsConfig = {
  minorityMaxPct: 25,
  significantMinPct: 25,
  controlMinPct: 50,
  strongControlMinPct: 75,
  fullOwnershipPct: 100,
  takeoverCooldownRounds: 2,
  defenseDurationRounds: 2,
  defenseCostRate: 0.12,
  maxLboLeverageRatio: 0.7,
  lboInterestSpread: 0.035,
  lboTermRounds: 10,
  offerExpirationRounds: 3,
  minAcquisitionCashRatio: 0.25,
};

export const DEFAULT_GAME_RULES: GameRulesConfig = {
  minPlayers: 2,
  maxPlayers: 10,
  startingCapital: 1_000_000,
  boardSize: 60,
  maxRounds: 50,
  unlimitedRounds: false,
  turnTimerSec: 60,
  baseTaxRate: 0.12,
  baseInterestRate: 0.06,
  inflationTarget: 0.025,
  passStartBonus: 120_000,
  sandboxMode: false,
  doublesGrantExtraRoll: true,
  maxConsecutiveDoubles: 3,
  excessiveDoublesPenalty: 'audit_fee',
  bankruptcyRule: 'transfer_to_auction',
  takeoverThresholds: { ...DEFAULT_SHAREHOLDING_THRESHOLDS },
};

// 8 Primary Player Identity Colors (Red, Blue, Green, Gold, Purple, Cyan, Pink, Silver) + 2 extra for 9–10P rooms
export const PLAYER_COLORS = [
  '#EF4444', // 1. แดง (Red)
  '#3B82F6', // 2. น้ำเงิน (Blue)
  '#22C55E', // 3. เขียว (Green)
  '#F5C84C', // 4. ทอง (Gold)
  '#A855F7', // 5. ม่วง (Purple)
  '#06B6D4', // 6. ฟ้าคราม (Cyan)
  '#EC4899', // 7. ชมพู (Pink)
  '#CBD5E1', // 8. เงิน (Silver)
  '#FB923C', // 9. ส้มอำพัน (Amber - 9P fallback)
  '#818CF8', // 10. คราม (Indigo - 10P fallback)
];

export const PLAYER_COLOR_META: { hex: string; nameTh: string; nameEn: string }[] = [
  { hex: '#EF4444', nameTh: 'แดง', nameEn: 'Red' },
  { hex: '#3B82F6', nameTh: 'น้ำเงิน', nameEn: 'Blue' },
  { hex: '#22C55E', nameTh: 'เขียว', nameEn: 'Green' },
  { hex: '#F5C84C', nameTh: 'ทอง', nameEn: 'Gold' },
  { hex: '#A855F7', nameTh: 'ม่วง', nameEn: 'Purple' },
  { hex: '#06B6D4', nameTh: 'ฟ้าคราม', nameEn: 'Cyan' },
  { hex: '#EC4899', nameTh: 'ชมพู', nameEn: 'Pink' },
  { hex: '#CBD5E1', nameTh: 'เงิน', nameEn: 'Silver' },
  { hex: '#FB923C', nameTh: 'ส้มอำพัน', nameEn: 'Amber' },
  { hex: '#818CF8', nameTh: 'คราม', nameEn: 'Indigo' },
];

export const RANK_BADGE_META: Record<
  PlayerRankTier,
  { tier: PlayerRankTier; labelTh: string; labelEn: string; color: string; bgClass: string; borderClass: string; icon: string }
> = {
  bronze: {
    tier: 'bronze',
    labelTh: 'บรอนซ์',
    labelEn: 'Bronze',
    color: '#CD7F32',
    bgClass: 'bg-[#CD7F32]/20 text-[#F4B878]',
    borderClass: 'border-[#CD7F32]/50',
    icon: '🥉',
  },
  silver: {
    tier: 'silver',
    labelTh: 'ซิลเวอร์',
    labelEn: 'Silver',
    color: '#CBD5E1',
    bgClass: 'bg-[#CBD5E1]/20 text-[#E2E8F0]',
    borderClass: 'border-[#CBD5E1]/50',
    icon: '🥈',
  },
  gold: {
    tier: 'gold',
    labelTh: 'โกลด์',
    labelEn: 'Gold',
    color: '#F5C84C',
    bgClass: 'bg-[#F5C84C]/20 text-[#FDE68A]',
    borderClass: 'border-[#F5C84C]/55',
    icon: '🥇',
  },
  platinum: {
    tier: 'platinum',
    labelTh: 'แพลทินัม',
    labelEn: 'Platinum',
    color: '#38BDF8',
    bgClass: 'bg-[#38BDF8]/20 text-[#BAE6FD]',
    borderClass: 'border-[#38BDF8]/55',
    icon: '💠',
  },
  diamond: {
    tier: 'diamond',
    labelTh: 'ไดมอนด์',
    labelEn: 'Diamond',
    color: '#A855F7',
    bgClass: 'bg-[#A855F7]/20 text-[#E9D5FF]',
    borderClass: 'border-[#A855F7]/55',
    icon: '💎',
  },
  legend: {
    tier: 'legend',
    labelTh: 'เลเจนด์',
    labelEn: 'Legend',
    color: '#F97316',
    bgClass: 'bg-gradient-to-r from-[#F5C84C]/25 to-[#F97316]/25 text-[#FEF08A]',
    borderClass: 'border-[#F5C84C]/80',
    icon: '👑',
  },
};

export function computePlayerRank(netWorth: number, wins = 0, xp = 0): PlayerRankTier {
  const score = netWorth / 1_000_000 + wins * 1.4 + xp / 1500;
  if (score >= 12) return 'legend';
  if (score >= 7.5) return 'diamond';
  if (score >= 4.5) return 'platinum';
  if (score >= 2.6) return 'gold';
  if (score >= 1.5) return 'silver';
  return 'bronze';
}

export const PROPERTY_CATEGORY_META: Record<
  PropertyCategory,
  {
    id: PropertyCategory;
    labelTh: string;
    labelEn: string;
    constructionCostRate: number;
    descriptionTh: string;
    descriptionEn: string;
  }
> = {
  land_plot: {
    id: 'land_plot',
    labelTh: 'ที่ดินเปล่าและที่อยู่อาศัย',
    labelEn: 'Land Plot & Residential',
    constructionCostRate: 0.42,
    descriptionTh: 'ที่ดินพร้อมพัฒนาโครงการบ้านพักอาศัย คอนโดมิเนียม และอาคารชุด',
    descriptionEn: 'Development land for residential estates and luxury condominiums',
  },
  commercial_building: {
    id: 'commercial_building',
    labelTh: 'อาคารพาณิชย์',
    labelEn: 'Commercial Building',
    constructionCostRate: 0.48,
    descriptionTh: 'อาคารพาณิชย์และโฮมออฟฟิศทำเลค้าขาย รายได้ค่าเช่าสม่ำเสมอ',
    descriptionEn: 'Retail shophouses and home offices with steady commercial foot traffic',
  },
  office_tower: {
    id: 'office_tower',
    labelTh: 'สำนักงานและอาคารธุรกิจ',
    labelEn: 'Office & Business Tower',
    constructionCostRate: 0.55,
    descriptionTh: 'อาคารสำนักงานเกรดเอสำหรับบริษัทเทคโนโลยีและสถาบันการเงิน',
    descriptionEn: 'Grade-A corporate office towers for finance and technology firms',
  },
  shopping_mall: {
    id: 'shopping_mall',
    labelTh: 'ห้างสรรพสินค้า',
    labelEn: 'Shopping Mall',
    constructionCostRate: 0.6,
    descriptionTh: 'ศูนย์การค้าขนาดใหญ่และแฟล็กชิปสโตร์ที่สร้างรายได้ค้าปลีกสูง',
    descriptionEn: 'Major retail destinations and flagship lifestyle malls',
  },
  hotel_resort: {
    id: 'hotel_resort',
    labelTh: 'โรงแรมและรีสอร์ต',
    labelEn: 'Hotel & Resort',
    constructionCostRate: 0.62,
    descriptionTh: 'โรงแรมหรู รีสอร์ตริมอ่าว และมารีน่าเรือสำราญที่เติบโตตามการท่องเที่ยว',
    descriptionEn: 'Luxury hotels, coastal resorts, and cruise marinas',
  },
  industrial_factory: {
    id: 'industrial_factory',
    labelTh: 'โรงงานอุตสาหกรรม',
    labelEn: 'Industrial Factory',
    constructionCostRate: 0.5,
    descriptionTh: 'โรงงานอัตโนมัติ ท่าเรือขนส่ง และโรงไฟฟ้าพลังงานสะอาด',
    descriptionEn: 'Automated manufacturing plants, cargo ports, and clean energy hubs',
  },
  premium_estate: {
    id: 'premium_estate',
    labelTh: 'อสังหาริมทรัพย์ระดับพรีเมียม',
    labelEn: 'Premium Trophy Estate',
    constructionCostRate: 0.72,
    descriptionTh: 'แลนด์มาร์กและคฤหาสน์ทรงคุณค่าระดับเรือธง มูลค่าเพิ่มและค่าเช่าสูงสุด',
    descriptionEn: 'Ultra-prime flagship landmarks and trophy skyscrapers',
  },
  transit_infra: {
    id: 'transit_infra',
    labelTh: 'สถานีขนส่งและโครงสร้างพื้นฐาน',
    labelEn: 'Transit & Infrastructure',
    constructionCostRate: 0.46,
    descriptionTh: 'สถานีรถไฟฟ้า รถไฟความเร็วสูง ศูนย์โลจิสติกส์ และท่าอากาศยานนานาชาติ',
    descriptionEn: 'Rail hubs, high-speed transit, logistics terminals, and international airports',
  },
};

export const PROPERTY_GROUP_META: Record<
  PropertyGroupId,
  { id: PropertyGroupId; nameTh: string; nameEn: string; color: string; accent: string }
> = {
  emerald_land: {
    id: 'emerald_land',
    nameTh: 'กลุ่มที่ดินสวนพฤกษา',
    nameEn: 'Emerald Land Group',
    color: '#10B981',
    accent: '#6EE7B7',
  },
  amber_commerce: {
    id: 'amber_commerce',
    nameTh: 'กลุ่มพาณิชย์ถนนเมเปิล',
    nameEn: 'Amber Commerce Group',
    color: '#F59E0B',
    accent: '#FDE68A',
  },
  transit_network: {
    id: 'transit_network',
    nameTh: 'กลุ่มโครงข่ายคมนาคมมหานคร',
    nameEn: 'Metro Transit Network',
    color: '#0EA5E9',
    accent: '#7DD3FC',
  },
  rose_retail: {
    id: 'rose_retail',
    nameTh: 'กลุ่มศูนย์การค้าแฟล็กชิป',
    nameEn: 'Rose Flagship Retail',
    color: '#EC4899',
    accent: '#F9A8D4',
  },
  orange_industry: {
    id: 'orange_industry',
    nameTh: 'กลุ่มนิคมอุตสาหกรรมท่าเรือ',
    nameEn: 'Harbor Industry Group',
    color: '#EA580C',
    accent: '#FDBA74',
  },
  coral_hospitality: {
    id: 'coral_hospitality',
    nameTh: 'กลุ่มโรงแรมและรีสอร์ตชายฝั่ง',
    nameEn: 'Coastal Hospitality Group',
    color: '#F43F5E',
    accent: '#FDA4AF',
  },
  indigo_tech_office: {
    id: 'indigo_tech_office',
    nameTh: 'กลุ่มอาคารสำนักงานเทคโนโลยี',
    nameEn: 'Tech Office Corridor',
    color: '#6366F1',
    accent: '#A5B4FC',
  },
  cyan_waterfront: {
    id: 'cyan_waterfront',
    nameTh: 'กลุ่มคอนโดหรูริมอ่าว',
    nameEn: 'Waterfront Luxury Residences',
    color: '#06B6D4',
    accent: '#67E8F9',
  },
  gold_financial: {
    id: 'gold_financial',
    nameTh: 'กลุ่มศูนย์กลางการเงินมหานคร',
    nameEn: 'Metropolitan Financial Core',
    color: '#D4AF37',
    accent: '#FDE047',
  },
  crimson_premium: {
    id: 'crimson_premium',
    nameTh: 'กลุ่มแลนด์มาร์กจักรพรรดิ',
    nameEn: 'Imperial Trophy Landmarks',
    color: '#B91C1C',
    accent: '#FCA5A5',
  },
};

/** Single source of truth for property upgrade cost (varies authentically by propertyCategory) */
export function getPropertyUpgradeCost(
  tile: Pick<BoardTile, 'purchasePrice' | 'developmentLevel' | 'propertyCategory' | 'constructionCostRate'>
): number {
  const baseRate =
    tile.constructionCostRate ??
    (tile.propertyCategory ? PROPERTY_CATEGORY_META[tile.propertyCategory]?.constructionCostRate : undefined) ??
    0.45;
  return Math.round(tile.purchasePrice * (baseRate + tile.developmentLevel * 0.14));
}

/** Total historical construction investment put into a tile across its levels */
export function getPropertyDevelopmentInvestment(
  tile: Pick<BoardTile, 'purchasePrice' | 'developmentLevel' | 'propertyCategory' | 'constructionCostRate'>
): number {
  const baseRate =
    tile.constructionCostRate ??
    (tile.propertyCategory ? PROPERTY_CATEGORY_META[tile.propertyCategory]?.constructionCostRate : undefined) ??
    0.45;
  let total = 0;
  for (let lv = 0; lv < tile.developmentLevel; lv++) {
    total += Math.round(tile.purchasePrice * (baseRate + lv * 0.14));
  }
  return total;
}

/** Canonical resale / liquidation value matching server engine liquidation math */
export function getPropertyResaleValue(
  tile: Pick<BoardTile, 'purchasePrice' | 'marketValue' | 'developmentLevel' | 'isMortgaged'>
): number {
  return Math.round(
    (tile.marketValue + tile.developmentLevel * tile.purchasePrice * 0.25) * (tile.isMortgaged ? 0.35 : 0.78)
  );
}

/** Rent multiplier schedule for levels 0..5 */
export const PROPERTY_RENT_LEVEL_MULTIPLIERS = [1.0, 1.6, 2.3, 3.1, 4.0, 5.0] as const;

export function getPropertyRentAtLevel(
  tile: Pick<BoardTile, 'baseRent'>,
  level: number,
  hasGroupMonopoly = false
): number {
  const lv = Math.max(0, Math.min(5, Math.floor(level)));
  const mult = PROPERTY_RENT_LEVEL_MULTIPLIERS[lv] ?? 1.0;
  return Math.round(tile.baseRent * mult * (hasGroupMonopoly ? 1.35 : 1.0));
}

/** Canonical estimated income per round combining rent potential & attached operating businesses */
export function getPropertyEstimatedRoundIncome(state: MatchState, tile: BoardTile): number {
  if (tile.tileType !== 'property' || tile.isMortgaged) return 0;
  const groupPeers = tile.propertyGroup
    ? state.tiles.filter((t) => t.tileType === 'property' && t.propertyGroup === tile.propertyGroup)
    : state.tiles.filter((t) => t.tileType === 'property' && t.district === tile.district);
  const hasMonopoly =
    Boolean(tile.ownerId) && groupPeers.length > 0 && groupPeers.every((t) => t.ownerId === tile.ownerId);
  const rentPerVisit = getPropertyRentAtLevel(tile, tile.developmentLevel, hasMonopoly);
  const bizIncome = state.businesses
    .filter((b) => b.tileIndex === tile.index)
    .reduce((sum, b) => sum + Math.max(0, b.lastReport.netProfit), 0);
  // Expected rent yield per round + net profit from operating businesses on this property
  return Math.round(rentPerVisit * 0.45 + bizIncome);
}

export const PROPERTY_TIER_META: Record<
  number,
  { level: number; name: string; shortName: string; multiplier: string; description: string }
> = {
  0: {
    level: 0,
    name: 'ที่ดินเปล่า',
    shortName: 'ที่ดินเปล่า',
    multiplier: '1.0x',
    description: 'แปลงที่ดินพร้อมถือครอง รอการซื้อโฉนดเพื่อเริ่มต้นพัฒนา',
  },
  1: {
    level: 1,
    name: 'ร้านค้าบูติก',
    shortName: 'ระดับ 1',
    multiplier: '1.6x',
    description: 'อาคารพาณิชย์ชั้นแรกพร้อมกระจกโชว์สินค้าและป้ายย่านธุรกิจ',
  },
  2: {
    level: 2,
    name: 'อาคารพาณิชย์ทวินวิง',
    shortName: 'ระดับ 2',
    multiplier: '2.3x',
    description: 'ขยายพื้นที่เช่าหลายชั้นพร้อมหน้าต่างเรืองแสงและกันสาดหรู',
  },
  3: {
    level: 3,
    name: 'อาคารสำนักงานมิดไรส์',
    shortName: 'ระดับ 3',
    multiplier: '3.1x',
    description: 'อาคารสำนักงานระดับพรีเมียมพร้อมชั้นล็อบบี้และดาดฟ้าเรืองแสง',
  },
  4: {
    level: 4,
    name: 'อาคารสูงไฮไรส์ทาวเวอร์',
    shortName: 'ระดับ 4',
    multiplier: '4.0x',
    description: 'ตึกสูงสถาปัตยกรรมลดหลั่นพร้อมเสาอากาศสื่อสารและแสงไฟยามค่ำ',
  },
  5: {
    level: 5,
    name: 'ตึกระฟ้าแลนด์มาร์ก',
    shortName: 'ระดับ 5',
    multiplier: '5.0x',
    description: 'ตึกระฟ้ากระจกขั้นสูงสุดพร้อมยอดมงกุฎทองคำหมุนเรืองแสง ค่าเช่าสูงสุด 5 เท่า',
  },
};

export const ECONOMIC_STATE_LABELS: Record<EconomicState, string> = {
  boom: 'เฟื่องฟู',
  stable: 'ทรงตัว',
  slowdown: 'ชะลอตัว',
  recession: 'ถดถอย',
  recovery: 'ฟื้นตัว',
};

export const AI_DIFFICULTY_LABELS: Record<AIDifficulty, string> = {
  beginner: 'เริ่มต้น',
  normal: 'มาตรฐาน',
  advanced: 'ขั้นสูง',
  expert: 'ผู้เชี่ยวชาญ',
  tycoon_master: 'เจ้าสัวระดับปรมาจารย์',
};

export const AI_STRATEGY_LABELS: Record<AIStrategy, string> = {
  conservative: 'อนุรักษ์นิยม',
  aggressive: 'รุกขยายกิจการ',
  real_estate: 'เจ้าพ่ออสังหาฯ',
  industrial: 'อุตสาหกรรมหนัก',
  technology: 'ผู้นำเทคโนโลยี',
  diversified: 'กระจายความเสี่ยง',
};

export const TILE_TYPE_LABELS: Record<TileType, string> = {
  start: 'จุดเริ่มต้น',
  property: 'อสังหาริมทรัพย์',
  event_card: 'การ์ดเหตุการณ์ธุรกิจ',
  lucky_wheel: 'วงล้อแห่งโชคลาภ',
  bank: 'ธนาคารกลาง',
  stock_exchange: 'ตลาดหลักทรัพย์',
  auction: 'หอประมูล',
  tax: 'สำนักงานภาษี',
  business_hub: 'ศูนย์บ่มเพาะธุรกิจ',
  rest_lounge: 'เลานจ์ผู้บริหาร',
  bonus: 'จัตุรัสโบนัสธุรกิจ',
};

export const LEDGER_TYPE_LABELS: Record<LedgerEntry['type'], string> = {
  starting_capital: 'ทุนเริ่มต้น',
  property_buy: 'ซื้อโฉนดที่ดิน',
  property_sell: 'ขายอสังหาฯ',
  property_upgrade: 'อัปเกรดอาคาร',
  rent: 'ค่าเช่า',
  business_setup: 'เปิดกิจการ',
  business_ops: 'บริหารกิจการ',
  business_profit: 'กำไรสุทธิกิจการ',
  tax: 'ภาษี',
  bank_deposit: 'ฝากเงินธนาคาร',
  bank_withdraw: 'ถอนเงินธนาคาร',
  loan_disburse: 'รับเงินกู้',
  loan_repay: 'ชำระเงินกู้',
  mortgage: 'จำนอง/ไถ่ถอน',
  stock_buy: 'ซื้อหุ้น',
  stock_sell: 'ขายหุ้น',
  stock_dividend: 'เงินปันผลหุ้น',
  stock_ipo: 'ระดมทุน IPO',
  auction: 'ประมูลทรัพย์สิน',
  wheel: 'วงล้อโชคลาภ',
  event_card: 'การ์ดเหตุการณ์',
  trade: 'ซื้อขายระหว่างผู้เล่น',
  pass_start: 'โบนัสครบรอบกระดาน',
  corporate_takeover: 'ควบรวมและซื้อกิจการ',
  corporate_dividend: 'เงินปันผลบริษัท',
  corporate_mgmt: 'บริหารจัดการองค์กร',
};

export const DISTRICT_META: Record<
  DistrictType,
  { label: string; color: string; accent: string; description: string }
> = {
  commercial: {
    label: 'ย่านพาณิชยกรรม',
    color: '#2563EB',
    accent: '#60A5FA',
    description: 'ถนนช้อปปิ้งยอดนิยม บูติกหรู และศูนย์การค้าเรือธงที่มีลูกค้าหนาแน่น',
  },
  financial: {
    label: 'ย่านการเงิน',
    color: '#D4AF37',
    accent: '#F5D061',
    description: 'ศูนย์กลางตึกระฟ้า ธนาคารพาณิชย์ และสำนักงานใหญ่ระดับประเทศ',
  },
  industrial: {
    label: 'ย่านอุตสาหกรรมท่าเรือ',
    color: '#EA580C',
    accent: '#FB923C',
    description: 'ท่าเรือน้ำลึก ศูนย์โลจิสติกส์ โรงงานอัตโนมัติ และโครงข่ายพลังงาน',
  },
  residential: {
    label: 'ย่านที่อยู่อาศัย',
    color: '#059669',
    accent: '#34D399',
    description: 'คอนโดมิเนียมริมน้ำ เพนต์เฮาส์หรู และรายได้ค่าเช่าที่มั่นคงต่อเนื่อง',
  },
  tourism: {
    label: 'ย่านมารีน่าและท่องเที่ยว',
    color: '#0891B2',
    accent: '#22D3EE',
    description: 'เกาะรีสอร์ต ท่าเรือสำราญ โรงแรมหรู และแหล่งบันเทิงระดับโลก',
  },
  technology: {
    label: 'ย่านเทคโนโลยี',
    color: '#4F46E5',
    accent: '#818CF8',
    description: 'ห้องปฏิบัติการ AI ศูนย์ข้อมูลขนาดใหญ่ และแคมปัสซอฟต์แวร์ล้ำสมัย',
  },
  special: {
    label: 'ศูนย์กลางมหานคร',
    color: '#475569',
    accent: '#94A3B8',
    description: 'จัตุรัสตลาดกลาง กรมธนารักษ์ และแลนด์มาร์กสำคัญของเมือง',
  },
};

export interface MegaCityDistrictInfo {
  id: CityDistrictId;
  nameTh: string;
  nameEn: string;
  color: string;
  accent: string;
  lightingAccent: string;
  architectureIdentityTh: string;
  architectureIdentityEn: string;
  valuationMultiplier: number;
  descriptionTh: string;
  descriptionEn: string;
}

export const MEGA_CITY_DISTRICTS: Record<CityDistrictId, MegaCityDistrictInfo> = {
  financial: {
    id: 'financial',
    nameTh: 'ย่านการเงิน',
    nameEn: 'Financial District',
    color: '#D4AF37',
    accent: '#F5D061',
    lightingAccent: '#FDE68A',
    architectureIdentityTh: 'ตึกระฟ้ากระจก ธนาคารกลาง และหอคอยสำนักงานใหญ่',
    architectureIdentityEn: 'Glass skyscrapers, central banks, and headquarters towers',
    valuationMultiplier: 1.25,
    descriptionTh: 'ศูนย์กลางตลาดทุน สถาบันการเงิน และอาณาจักรองค์กรระดับประเทศ',
    descriptionEn: 'Capital markets hub, banking institutions, and flagship corporate towers',
  },
  commercial: {
    id: 'commercial',
    nameTh: 'ย่านพาณิชยกรรม',
    nameEn: 'Commercial District',
    color: '#2563EB',
    accent: '#60A5FA',
    lightingAccent: '#93C5FD',
    architectureIdentityTh: 'ห้างสรรพสินค้า แฟล็กชิปบูติก และถนนช้อปปิ้งใจกลางเมือง',
    architectureIdentityEn: 'Shopping malls, flagship retail boutiques, and high-street arcades',
    valuationMultiplier: 1.12,
    descriptionTh: 'แหล่งจับจ่ายและศูนย์การค้าที่มีกำลังซื้อหมุนเวียนตลอดวัน',
    descriptionEn: 'High-footfall retail corridors and flagship commercial centers',
  },
  residential: {
    id: 'residential',
    nameTh: 'ย่านที่อยู่อาศัย',
    nameEn: 'Residential District',
    color: '#059669',
    accent: '#34D399',
    lightingAccent: '#6EE7B7',
    architectureIdentityTh: 'คอนโดมิเนียมริมน้ำ วิลล่าสวน และอพาร์ตเมนต์ระดับพรีเมียม',
    architectureIdentityEn: 'Waterfront condominiums, garden villas, and executive apartments',
    valuationMultiplier: 1.05,
    descriptionTh: 'โซนที่พักอาศัยร่มรื่นที่ให้กระแสรายได้ค่าเช่าอย่างสม่ำเสมอ',
    descriptionEn: 'Lush residential enclaves delivering reliable recurring rental yield',
  },
  industrial: {
    id: 'industrial',
    nameTh: 'ย่านอุตสาหกรรม',
    nameEn: 'Industrial District',
    color: '#EA580C',
    accent: '#FB923C',
    lightingAccent: '#FDBA74',
    architectureIdentityTh: 'ท่าเรือน้ำลึก ศูนย์โลจิสติกส์ และโรงงานผลิตพลังงานอัตโนมัติ',
    architectureIdentityEn: 'Deep-water port, logistics hubs, and automated manufacturing plants',
    valuationMultiplier: 1.08,
    descriptionTh: 'ฐานการผลิต ขนส่งสินค้า และโครงสร้างพื้นฐานพลังงานของมหานคร',
    descriptionEn: 'Production, freight logistics, and energy backbone of the metropolis',
  },
  technology: {
    id: 'technology',
    nameTh: 'ย่านเทคโนโลยี',
    nameEn: 'Technology District',
    color: '#4F46E5',
    accent: '#818CF8',
    lightingAccent: '#A5B4FC',
    architectureIdentityTh: 'แคมปัส AI ศูนย์ข้อมูลไฮเปอร์สเกล และสถาปัตยกรรมกระจกโค้งล้ำสมัย',
    architectureIdentityEn: 'AI campuses, hyperscale data centers, and futuristic glass architecture',
    valuationMultiplier: 1.22,
    descriptionTh: 'คลัสเตอร์นวัตกรรมซอฟต์แวร์ ปัญญาประดิษฐ์ และศูนย์วิจัยระดับโลก',
    descriptionEn: 'High-growth software, artificial intelligence, and R&D innovation cluster',
  },
  tourism: {
    id: 'tourism',
    nameTh: 'ย่านท่องเที่ยว',
    nameEn: 'Tourism District',
    color: '#0891B2',
    accent: '#22D3EE',
    lightingAccent: '#67E8F9',
    architectureIdentityTh: 'มารีน่าเรือสำราญ รีสอร์ตชายฝั่ง โรงแรมหรู และสวนสนุกริมอ่าว',
    architectureIdentityEn: 'Cruise marinas, coastal resorts, luxury hotels, and bayfront attractions',
    valuationMultiplier: 1.16,
    descriptionTh: 'จุดหมายปลายทางระดับโลกที่ดึงดูดนักเดินทางและผู้ลงทุนต่างชาติ',
    descriptionEn: 'Premier waterfront destination attracting global hospitality demand',
  },
  public_services: {
    id: 'public_services',
    nameTh: 'ย่านบริการสาธารณะ',
    nameEn: 'Public Services District',
    color: '#64748B',
    accent: '#94A3B8',
    lightingAccent: '#CBD5E1',
    architectureIdentityTh: 'สำนักงานเทศบาล กรมภาษี เลานจ์บริหาร และจัตุรัสบริการสาธารณะ',
    architectureIdentityEn: 'Civic halls, tax authority, municipal transit, and public plazas',
    valuationMultiplier: 1.0,
    descriptionTh: 'โครงสร้างพื้นฐานภาครัฐ การจัดเก็บภาษี และศูนย์บริการพลเมือง',
    descriptionEn: 'Civic administration, taxation hubs, and municipal services',
  },
  landmark: {
    id: 'landmark',
    nameTh: 'ย่านแลนด์มาร์ก',
    nameEn: 'Landmark District',
    color: '#B45309',
    accent: '#F59E0B',
    lightingAccent: '#FDE68A',
    architectureIdentityTh: 'จัตุรัสเริ่มต้นมหานคร หอประมูลประวัติศาสตร์ คฤหาสน์โลรองต์ และมงกุฎมหาเศรษฐี',
    architectureIdentityEn: 'Grand Start Plaza, Metropolitan Auction Hall, Laurent Mansion, and Crown Spire',
    valuationMultiplier: 1.32,
    descriptionTh: 'จุดสัญลักษณ์ทรงเกียรติและทรัพย์สินระดับเรือธงที่มีมูลค่าสูงสุดของเมือง',
    descriptionEn: 'Iconic civic monuments and ultra-prime trophy properties of the city',
  },
};

export const MEGA_CITY_DISTRICT_ORDER: CityDistrictId[] = [
  'financial',
  'commercial',
  'residential',
  'industrial',
  'technology',
  'tourism',
  'public_services',
  'landmark',
];

/**
 * Maps any of the 60 Grand Metropolitan board tiles to one of the 8 Mega Business City districts.
 */
export function getTileCityDistrict(
  tile: Pick<BoardTile, 'index' | 'district' | 'tileType'> & { propertyCategory?: PropertyCategory }
): CityDistrictId {
  // Iconic landmark tiles across corners & ultra-prime trophy plots
  if (
    tile.index === 0 ||
    tile.index === 15 ||
    tile.index === 44 ||
    tile.index === 58 ||
    tile.index === 59 ||
    tile.propertyCategory === 'premium_estate'
  ) {
    return 'landmark';
  }
  // Civic / municipal / public service & bonus tiles
  if (
    tile.tileType === 'tax' ||
    tile.tileType === 'rest_lounge' ||
    tile.tileType === 'event_card' ||
    tile.tileType === 'lucky_wheel' ||
    tile.tileType === 'bonus'
  ) {
    return 'public_services';
  }
  switch (tile.district) {
    case 'financial':
      return 'financial';
    case 'commercial':
      return 'commercial';
    case 'residential':
      return 'residential';
    case 'industrial':
      return 'industrial';
    case 'technology':
      return 'technology';
    case 'tourism':
      return 'tourism';
    default:
      return 'public_services';
  }
}

export const BUSINESS_CATEGORY_META: Record<
  BusinessCategory,
  { label: string; color: string }
> = {
  retail: { label: 'ค้าปลีก', color: '#3B82F6' },
  food: { label: 'อาหารและบริการ', color: '#F59E0B' },
  real_estate: { label: 'อสังหาริมทรัพย์', color: '#10B981' },
  industrial: { label: 'อุตสาหกรรม', color: '#F97316' },
  technology: { label: 'เทคโนโลยี', color: '#6366F1' },
  finance: { label: 'การเงิน', color: '#D4AF37' },
  energy: { label: 'พลังงาน', color: '#14B8A6' },
  entertainment: { label: 'บันเทิง', color: '#EC4899' },
};

interface TileSeed {
  name: string;
  nameEn: string;
  district: DistrictType;
  tileType: TileType;
  propertyCategory?: PropertyCategory;
  propertyGroup?: PropertyGroupId;
  price: number;
  rent: number;
  slots: number;
  luckyEventKind?: LuckyEventKind;
}

/**
 * NEW PROFESSIONAL 60-TILE METROPOLITAN BUSINESS BOARD (15 tiles/side; corners at 0, 15, 30, 45)
 * Configurable master catalog covering all 11 tile categories with zero duplicates.
 */
export const BOARD_60_SEEDS: TileSeed[] = [
  // =========================================================================
  // SIDE 0 (0..14) — South Grand Boulevard: Start, Land Plots, Transit South, Commercial & Malls
  // =========================================================================
  { name: 'จัตุรัสเริ่มต้นมหานคร', nameEn: 'Grand Metropolis Start', district: 'special', tileType: 'start', price: 0, rent: 0, slots: 0 },
  { name: 'ที่ดินริมคลองสาทร', nameEn: 'Sathorn Canal Land Plot', district: 'residential', tileType: 'property', propertyCategory: 'land_plot', propertyGroup: 'emerald_land', price: 140_000, rent: 16_000, slots: 2 },
  { name: 'หมู่บ้านสวนพฤกษา', nameEn: 'Botanic Garden Estate', district: 'residential', tileType: 'property', propertyCategory: 'land_plot', propertyGroup: 'emerald_land', price: 155_000, rent: 18_000, slots: 2 },
  { name: 'ที่ดินพัฒนาวิวสวนหลวง', nameEn: 'Royal Park Land Plot', district: 'residential', tileType: 'property', propertyCategory: 'land_plot', propertyGroup: 'emerald_land', price: 170_000, rent: 20_000, slots: 3 },
  { name: 'การ์ดเหตุการณ์ธุรกิจ', nameEn: 'Business Event Desk', district: 'special', tileType: 'event_card', price: 0, rent: 0, slots: 0 },
  { name: 'สถานีรถไฟฟ้าสายใต้', nameEn: 'South Metro Rail Hub', district: 'commercial', tileType: 'property', propertyCategory: 'transit_infra', propertyGroup: 'transit_network', price: 240_000, rent: 28_000, slots: 3 },
  { name: 'อาคารพาณิชย์ถนนเมเปิล', nameEn: 'Maple Avenue Shophouse', district: 'commercial', tileType: 'property', propertyCategory: 'commercial_building', propertyGroup: 'amber_commerce', price: 185_000, rent: 21_000, slots: 2 },
  { name: 'ธนาคารพาณิชย์มหานคร', nameEn: 'Metro Commercial Bank', district: 'financial', tileType: 'bank', price: 0, rent: 0, slots: 0 },
  { name: 'โฮมออฟฟิศพรอมเมอนาด', nameEn: 'Promenade Home Office', district: 'commercial', tileType: 'property', propertyCategory: 'commercial_building', propertyGroup: 'amber_commerce', price: 205_000, rent: 24_000, slots: 3 },
  { name: 'คอมมูนิตี้มอลล์เดอะพาร์ค', nameEn: 'The Park Community Arcade', district: 'commercial', tileType: 'property', propertyCategory: 'commercial_building', propertyGroup: 'amber_commerce', price: 225_000, rent: 26_000, slots: 3 },
  { name: 'วงล้อแห่งโชคลาภ VIP', nameEn: 'VIP Fortune Wheel', district: 'special', tileType: 'lucky_wheel', luckyEventKind: 'vip_fortune_wheel', price: 0, rent: 0, slots: 0 },
  { name: 'สำนักงานภาษีเทศบาล', nameEn: 'Municipal Tax Bureau', district: 'special', tileType: 'tax', price: 0, rent: 0, slots: 0 },
  { name: 'อาคารพาณิชย์อาร์เคดคราวน์', nameEn: 'Crown Commercial Arcade', district: 'commercial', tileType: 'property', propertyCategory: 'commercial_building', propertyGroup: 'amber_commerce', price: 245_000, rent: 29_000, slots: 3 },
  { name: 'ศูนย์การค้าแกรนด์บูเลอวาร์ด', nameEn: 'Grand Boulevard Mall', district: 'commercial', tileType: 'property', propertyCategory: 'shopping_mall', propertyGroup: 'rose_retail', price: 265_000, rent: 32_000, slots: 3 },
  { name: 'แกลเลอรีมอลล์รอยัลพลาซ่า', nameEn: 'Royal Plaza Gallery Mall', district: 'commercial', tileType: 'property', propertyCategory: 'shopping_mall', propertyGroup: 'rose_retail', price: 285_000, rent: 35_000, slots: 3 },

  // =========================================================================
  // SIDE 1 (15..29) — West Harbor & Bayfront: Auction, Industrial Factories, Transit West & Resorts
  // =========================================================================
  { name: 'หอประมูลมหานคร', nameEn: 'Metropolitan Auction Hall', district: 'special', tileType: 'auction', price: 0, rent: 0, slots: 0 },
  { name: 'ท่าเรือขนส่งสินค้าพอร์ตไซด์', nameEn: 'Portside Cargo Terminal', district: 'industrial', tileType: 'property', propertyCategory: 'industrial_factory', propertyGroup: 'orange_industry', price: 295_000, rent: 36_000, slots: 3 },
  { name: 'นิคมโรงงานยานยนต์เอเปกซ์', nameEn: 'Apex Automotive Plant', district: 'industrial', tileType: 'property', propertyCategory: 'industrial_factory', propertyGroup: 'orange_industry', price: 315_000, rent: 38_000, slots: 3 },
  { name: 'โรงงานเซมิคอนดักเตอร์ไททัน', nameEn: 'Titan Semiconductor Fab', district: 'industrial', tileType: 'property', propertyCategory: 'industrial_factory', propertyGroup: 'orange_industry', price: 335_000, rent: 41_000, slots: 3 },
  { name: 'พายุฝนทองคำมหานคร', nameEn: 'Golden Rain Plaza', district: 'special', tileType: 'bonus', luckyEventKind: 'golden_rain', price: 0, rent: 0, slots: 0 },
  { name: 'ศูนย์โลจิสติกส์และสถานีขนส่งตะวันตก', nameEn: 'West Logistics & Transit Hub', district: 'industrial', tileType: 'property', propertyCategory: 'transit_infra', propertyGroup: 'transit_network', price: 345_000, rent: 42_000, slots: 3 },
  { name: 'โรงไฟฟ้าพลังงานสะอาดโซลาริส', nameEn: 'Solaris Clean Energy Plant', district: 'industrial', tileType: 'property', propertyCategory: 'industrial_factory', propertyGroup: 'orange_industry', price: 360_000, rent: 44_000, slots: 4 },
  { name: 'ศูนย์บ่มเพาะการค้าและส่งออก', nameEn: 'Global Trade Incubator', district: 'commercial', tileType: 'business_hub', price: 0, rent: 0, slots: 0 },
  { name: 'โรงงานอุตสาหกรรมอาหารโกลบอล', nameEn: 'Global Food Processing Hub', district: 'industrial', tileType: 'property', propertyCategory: 'industrial_factory', propertyGroup: 'orange_industry', price: 375_000, rent: 46_000, slots: 4 },
  { name: 'ลอตเตอรี่ธุรกิจพันล้าน', nameEn: 'Business Lottery Plaza', district: 'special', tileType: 'event_card', luckyEventKind: 'business_lottery', price: 0, rent: 0, slots: 0 },
  { name: 'รีสอร์ตอ่าวสีคราม', nameEn: 'Azure Bay Luxury Resort', district: 'tourism', tileType: 'property', propertyCategory: 'hotel_resort', propertyGroup: 'coral_hospitality', price: 400_000, rent: 49_000, slots: 4 },
  { name: 'โรงแรมริมทะเลพาราไดซ์เบย์', nameEn: 'Paradise Bay Grand Hotel', district: 'tourism', tileType: 'property', propertyCategory: 'hotel_resort', propertyGroup: 'coral_hospitality', price: 420_000, rent: 52_000, slots: 4 },
  { name: 'สำนักงานภาษีศุลกากร', nameEn: 'Maritime Customs Tax', district: 'special', tileType: 'tax', price: 0, rent: 0, slots: 0 },
  { name: 'มารีน่าเรือสำราญแปซิฟิก', nameEn: 'Pacific Cruise Marina', district: 'tourism', tileType: 'property', propertyCategory: 'hotel_resort', propertyGroup: 'coral_hospitality', price: 445_000, rent: 55_000, slots: 4 },
  { name: 'เมกะมอลล์ริมอ่าวซันเซ็ต', nameEn: 'Sunset Bayfront Mega Mall', district: 'tourism', tileType: 'property', propertyCategory: 'shopping_mall', propertyGroup: 'rose_retail', price: 465_000, rent: 58_000, slots: 4 },

  // =========================================================================
  // SIDE 2 (30..44) — North Innovation & Skyline: Stock Exchange, Tech Offices, High-Speed Rail & Waterfront
  // =========================================================================
  { name: 'ตลาดหลักทรัพย์สากล', nameEn: 'Global Stock Exchange', district: 'financial', tileType: 'stock_exchange', price: 0, rent: 0, slots: 0 },
  { name: 'อาคารสำนักงานควอนตัมพลาซ่า', nameEn: 'Quantum Software Plaza', district: 'technology', tileType: 'property', propertyCategory: 'office_tower', propertyGroup: 'indigo_tech_office', price: 480_000, rent: 60_000, slots: 4 },
  { name: 'ศูนย์ข้อมูลคลาวด์คอร์ทาวเวอร์', nameEn: 'CloudCore Data Tower', district: 'technology', tileType: 'property', propertyCategory: 'office_tower', propertyGroup: 'indigo_tech_office', price: 505_000, rent: 63_000, slots: 4 },
  { name: 'แคมปัสสำนักงานนิวรอลไดนามิกส์', nameEn: 'Neural Dynamics Campus', district: 'technology', tileType: 'property', propertyCategory: 'office_tower', propertyGroup: 'indigo_tech_office', price: 525_000, rent: 66_000, slots: 4 },
  { name: 'กล่องสุ่มลับมหาเศรษฐี', nameEn: 'Millionaire Mystery Box', district: 'special', tileType: 'lucky_wheel', luckyEventKind: 'millionaire_mystery_box', price: 0, rent: 0, slots: 0 },
  { name: 'สถานีรถไฟความเร็วสูงสายเหนือ', nameEn: 'North High-Speed Rail Station', district: 'technology', tileType: 'property', propertyCategory: 'transit_infra', propertyGroup: 'transit_network', price: 535_000, rent: 68_000, slots: 4 },
  { name: 'อาคารไฮเปอเรียน AI เซ็นเตอร์', nameEn: 'Hyperion AI Center', district: 'technology', tileType: 'property', propertyCategory: 'office_tower', propertyGroup: 'indigo_tech_office', price: 555_000, rent: 70_000, slots: 4 },
  { name: 'ศูนย์สตาร์ตอัปเอ็นเตอร์ไพรส์', nameEn: 'Enterprise Startup Hub', district: 'technology', tileType: 'business_hub', price: 0, rent: 0, slots: 0 },
  { name: 'คอนโดหรูริมอ่าวเอลีท', nameEn: 'Elite Waterfront Condominium', district: 'residential', tileType: 'property', propertyCategory: 'land_plot', propertyGroup: 'cyan_waterfront', price: 575_000, rent: 73_000, slots: 4 },
  { name: 'การ์ดเหตุการณ์นวัตกรรม', nameEn: 'Innovation Event Desk', district: 'special', tileType: 'event_card', price: 0, rent: 0, slots: 0 },
  { name: 'เพนต์เฮาส์สกายการ์เดน', nameEn: 'Sky Garden Penthouse Estate', district: 'residential', tileType: 'property', propertyCategory: 'land_plot', propertyGroup: 'cyan_waterfront', price: 595_000, rent: 76_000, slots: 4 },
  { name: 'ศูนย์การค้าแฟล็กชิป ดี-ออร์', nameEn: 'D-Or Luxury Flagship Mall', district: 'commercial', tileType: 'property', propertyCategory: 'shopping_mall', propertyGroup: 'rose_retail', price: 620_000, rent: 79_000, slots: 4 },
  { name: 'กรมภาษีสินค้าฟุ่มเฟือย', nameEn: 'Luxury Excise Tax Office', district: 'special', tileType: 'tax', price: 0, rent: 0, slots: 0 },
  { name: 'โรงแรมสตาร์ไลท์แกรนด์พาเลซ', nameEn: 'Starlight Grand Palace Hotel', district: 'tourism', tileType: 'property', propertyCategory: 'hotel_resort', propertyGroup: 'coral_hospitality', price: 645_000, rent: 83_000, slots: 5 },
  { name: 'คฤหาสน์ประวัติศาสตร์โลรองต์', nameEn: 'Laurent Historical Mansion', district: 'tourism', tileType: 'property', propertyCategory: 'premium_estate', propertyGroup: 'crimson_premium', price: 680_000, rent: 88_000, slots: 5 },

  // =========================================================================
  // SIDE 3 (45..59) — East Financial Core & Crown District: Central Bank, Towers, Airport & Ultra-Prime
  // =========================================================================
  { name: 'ธนาคารกลางมหานคร', nameEn: 'Metropolitan Central Bank', district: 'financial', tileType: 'bank', price: 0, rent: 0, slots: 0 },
  { name: 'สเตอร์ลิง แคปิตอล ทาวเวอร์', nameEn: 'Sterling Capital Tower', district: 'financial', tileType: 'property', propertyCategory: 'office_tower', propertyGroup: 'gold_financial', price: 700_000, rent: 92_000, slots: 5 },
  { name: 'อาคารสำนักงานใหญ่เมอริเดียน', nameEn: 'Meridian Financial HQ', district: 'financial', tileType: 'property', propertyCategory: 'office_tower', propertyGroup: 'gold_financial', price: 730_000, rent: 96_000, slots: 5 },
  { name: 'หอการค้าและตึกตลาดทุน', nameEn: 'Capital Exchange Tower', district: 'financial', tileType: 'property', propertyCategory: 'office_tower', propertyGroup: 'gold_financial', price: 760_000, rent: 100_000, slots: 5 },
  { name: 'ห้องนิรภัยลับมหาเศรษฐี', nameEn: 'Millionaire Vault Plaza', district: 'special', tileType: 'bonus', luckyEventKind: 'millionaire_vault', price: 0, rent: 0, slots: 0 },
  { name: 'ท่าอากาศยานนานาชาติมหานคร', nameEn: 'Metropolis International Airport', district: 'financial', tileType: 'property', propertyCategory: 'transit_infra', propertyGroup: 'transit_network', price: 790_000, rent: 105_000, slots: 5 },
  { name: 'เน็กซัส คอร์ปอเรต ทาวเวอร์', nameEn: 'Nexus Corporate Tower', district: 'financial', tileType: 'property', propertyCategory: 'office_tower', propertyGroup: 'gold_financial', price: 820_000, rent: 110_000, slots: 5 },
  { name: 'หอประมูลทรัพย์สินหลวง', nameEn: 'Imperial Estate Auction', district: 'special', tileType: 'auction', price: 0, rent: 0, slots: 0 },
  { name: 'ศูนย์การค้าอิมพีเรียล ลักชัวรี มอลล์', nameEn: 'Imperial Luxury Shopping Mall', district: 'commercial', tileType: 'property', propertyCategory: 'shopping_mall', propertyGroup: 'gold_financial', price: 850_000, rent: 114_000, slots: 5 },
  { name: 'ห้องค้าหลักทรัพย์อินไซเดอร์', nameEn: 'Stock Market Insider Desk', district: 'special', tileType: 'event_card', luckyEventKind: 'stock_market_lucky', price: 0, rent: 0, slots: 0 },
  { name: 'เลานจ์รับรองผู้บริหารระดับสูง', nameEn: 'Executive Reserve Lounge', district: 'special', tileType: 'rest_lounge', price: 0, rent: 0, slots: 0 },
  { name: 'โรงแรมอิมพีเรียล แกรนด์ สกาย', nameEn: 'Imperial Grand Sky Hotel', district: 'tourism', tileType: 'property', propertyCategory: 'hotel_resort', propertyGroup: 'crimson_premium', price: 890_000, rent: 120_000, slots: 5 },
  { name: 'สำนักงานภาษีกำไรจากทุน', nameEn: 'Capital Gains Tax Office', district: 'special', tileType: 'tax', price: 0, rent: 0, slots: 0 },
  { name: 'หอคอยกองทุนความมั่งคั่ง', nameEn: 'Sovereign Wealth Spire', district: 'financial', tileType: 'property', propertyCategory: 'premium_estate', propertyGroup: 'crimson_premium', price: 960_000, rent: 132_000, slots: 5 },
  { name: 'แลนด์มาร์กมงกุฎมหาเศรษฐี', nameEn: 'Tycoon Crown Landmark', district: 'financial', tileType: 'property', propertyCategory: 'premium_estate', propertyGroup: 'crimson_premium', price: 1_050_000, rent: 148_000, slots: 5 },
];

export function createInitialBoardTiles(): BoardTile[] {
  let deedCounter = 0;
  return BOARD_60_SEEDS.map((seed, index) => {
    const isProp = seed.tileType === 'property';
    if (isProp) deedCounter += 1;
    const deedNumber = isProp ? `DEED-${String(deedCounter).padStart(3, '0')}` : undefined;
    const groupMeta = seed.propertyGroup ? PROPERTY_GROUP_META[seed.propertyGroup] : undefined;
    const catMeta = seed.propertyCategory ? PROPERTY_CATEGORY_META[seed.propertyCategory] : undefined;

    return {
      index,
      id: `tile_${index.toString().padStart(2, '0')}`,
      deedNumber,
      name: seed.name,
      nameEn: seed.nameEn,
      district: seed.district,
      tileType: seed.tileType,
      luckyEventKind: seed.luckyEventKind,
      propertyCategory: seed.propertyCategory,
      propertyGroup: seed.propertyGroup,
      groupColor: groupMeta?.color,
      constructionCostRate: catMeta?.constructionCostRate,
      purchasePrice: seed.price,
      marketValue: seed.price,
      baseRent: seed.rent,
      taxRate: seed.district === 'financial' ? 0.14 : seed.district === 'industrial' ? 0.1 : 0.12,
      buildingSlots: seed.slots,
      developmentLevel: 0,
      buildingModelId: isProp ? getDefaultBuildingModelForTile(index, seed.district, seed.price) : undefined,
      ownerId: null,
      isMortgaged: false,
      luxuryScore: Math.min(100, Math.round(30 + (seed.price / 1_050_000) * 68)),
      securityScore: Math.min(100, Math.round(45 + (seed.slots / 5) * 48)),
      fameScore: Math.min(100, Math.round(25 + (seed.price / 1_050_000) * 72)),
      history: [
        {
          round: 0,
          event: isProp
            ? `รังวัดและออกเอกสารโฉนดเลขที่ ${deedNumber} เข้าสู่ทะเบียนกรมที่ดินมหานคร`
            : 'เปิดใช้งานจุดสำคัญประจำเขตมหานครอย่างเป็นทางการ',
          actor: 'กรมที่ดินมหานคร',
        },
      ],
    };
  });
}

export const BUSINESS_TEMPLATES: BusinessTemplate[] = [
  // ค้าปลีก
  {
    id: 'retail_convenience',
    name: 'ร้านสะดวกซื้อ 24 ชม.',
    category: 'retail',
    setupCost: 90_000,
    baseRevenue: 44_000,
    baseOperatingCost: 8_000,
    salaryPerEmployee: 2_500,
    baseEmployees: 4,
    maxEmployees: 12,
    rawMaterialUnitCost: 90,
    rawMaterialsPerRound: 60,
    utilitiesCost: 2_400,
    maintenanceCost: 1_800,
    allowedDistricts: ['commercial', 'residential', 'tourism', 'financial'],
    description: 'ค้าปลีกหมุนเวียนไว ยอดขายมั่นคงแม้ในช่วงเศรษฐกิจชะลอตัว',
  },
  {
    id: 'retail_supermarket',
    name: 'เมโทร ซูเปอร์มาร์เก็ต',
    category: 'retail',
    setupCost: 220_000,
    baseRevenue: 96_000,
    baseOperatingCost: 18_000,
    salaryPerEmployee: 3_000,
    baseEmployees: 8,
    maxEmployees: 24,
    rawMaterialUnitCost: 120,
    rawMaterialsPerRound: 110,
    utilitiesCost: 5_200,
    maintenanceCost: 4_000,
    allowedDistricts: ['commercial', 'residential'],
    description: 'ซูเปอร์มาร์เก็ตขนาดใหญ่ประจำย่าน สร้างกระแสเงินสดสม่ำเสมอ',
  },
  {
    id: 'retail_mall',
    name: 'ศูนย์การค้าแฟล็กชิปมอลล์',
    category: 'retail',
    setupCost: 480_000,
    baseRevenue: 195_000,
    baseOperatingCost: 36_000,
    salaryPerEmployee: 3_500,
    baseEmployees: 14,
    maxEmployees: 40,
    rawMaterialUnitCost: 150,
    rawMaterialsPerRound: 140,
    utilitiesCost: 11_000,
    maintenanceCost: 9_500,
    allowedDistricts: ['commercial', 'financial', 'tourism'],
    description: 'ห้างสรรพสินค้าหรูหลายชั้น รองรับกำลังซื้อระดับไฮเอนด์',
  },
  // อาหารและบริการ
  {
    id: 'food_cafe',
    name: 'คาเฟ่กาแฟคราฟต์',
    category: 'food',
    setupCost: 85_000,
    baseRevenue: 42_000,
    baseOperatingCost: 7_200,
    salaryPerEmployee: 2_400,
    baseEmployees: 4,
    maxEmployees: 10,
    rawMaterialUnitCost: 85,
    rawMaterialsPerRound: 55,
    utilitiesCost: 2_200,
    maintenanceCost: 1_600,
    allowedDistricts: ['commercial', 'residential', 'tourism', 'technology'],
    description: 'ร้านกาแฟพิเศษกำไรสูง มีลูกค้าประจำเหนียวแน่นในย่านชุมชน',
  },
  {
    id: 'food_bakery',
    name: 'เบเกอรี่และพาทิสเซอรีหรู',
    category: 'food',
    setupCost: 115_000,
    baseRevenue: 54_000,
    baseOperatingCost: 9_500,
    salaryPerEmployee: 2_600,
    baseEmployees: 5,
    maxEmployees: 14,
    rawMaterialUnitCost: 95,
    rawMaterialsPerRound: 70,
    utilitiesCost: 2_800,
    maintenanceCost: 2_000,
    allowedDistricts: ['commercial', 'residential', 'tourism'],
    description: 'ร้านขนมอบสูตรพรีเมียม ทำกำไรได้ดีจากการซื้อซ้ำของลูกค้า',
  },
  {
    id: 'food_restaurant',
    name: 'ภัตตาคารไฟน์ไดนิ่ง',
    category: 'food',
    setupCost: 210_000,
    baseRevenue: 98_000,
    baseOperatingCost: 19_000,
    salaryPerEmployee: 3_400,
    baseEmployees: 8,
    maxEmployees: 22,
    rawMaterialUnitCost: 140,
    rawMaterialsPerRound: 95,
    utilitiesCost: 4_800,
    maintenanceCost: 3_800,
    allowedDistricts: ['commercial', 'financial', 'tourism'],
    description: 'ห้องอาหารระดับผู้บริหาร เติบโตโดดเด่นยามเศรษฐกิจเฟื่องฟูและท่องเที่ยวคึกคัก',
  },
  {
    id: 'food_factory',
    name: 'โรงงานอาหารอัตโนมัติ',
    category: 'food',
    setupCost: 340_000,
    baseRevenue: 148_000,
    baseOperatingCost: 28_000,
    salaryPerEmployee: 3_100,
    baseEmployees: 12,
    maxEmployees: 30,
    rawMaterialUnitCost: 115,
    rawMaterialsPerRound: 170,
    utilitiesCost: 8_400,
    maintenanceCost: 6_500,
    allowedDistricts: ['industrial', 'commercial'],
    description: 'สายการผลิตอาหารสำเร็จรูปกำลังผลิตสูง ส่งตรงสู่ห้างสรรพสินค้าทั่วเมือง',
  },
  // อสังหาริมทรัพย์
  {
    id: 're_apartments',
    name: 'อาคารอพาร์ตเมนต์ให้เช่า',
    category: 'real_estate',
    setupCost: 190_000,
    baseRevenue: 78_000,
    baseOperatingCost: 12_000,
    salaryPerEmployee: 2_800,
    baseEmployees: 4,
    maxEmployees: 12,
    rawMaterialUnitCost: 70,
    rawMaterialsPerRound: 30,
    utilitiesCost: 4_200,
    maintenanceCost: 5_000,
    allowedDistricts: ['residential', 'commercial'],
    description: 'กระแสรายได้ค่าเช่าที่อยู่อาศัยมั่นคง ลดความผันผวนจากซัพพลายเชน',
  },
  {
    id: 're_condo',
    name: 'คอนโดมิเนียมสกายไลน์',
    category: 'real_estate',
    setupCost: 320_000,
    baseRevenue: 132_000,
    baseOperatingCost: 20_000,
    salaryPerEmployee: 3_200,
    baseEmployees: 6,
    maxEmployees: 18,
    rawMaterialUnitCost: 80,
    rawMaterialsPerRound: 40,
    utilitiesCost: 6_400,
    maintenanceCost: 7_200,
    allowedDistricts: ['residential', 'tourism', 'financial'],
    description: 'ที่พักอาศัยระดับลักชัวรี เรียกเก็บค่าเช่าในอัตราระดับท็อป',
  },
  {
    id: 're_office',
    name: 'อาคารสำนักงานเกรดเอ',
    category: 'real_estate',
    setupCost: 440_000,
    baseRevenue: 184_000,
    baseOperatingCost: 30_000,
    salaryPerEmployee: 3_600,
    baseEmployees: 10,
    maxEmployees: 28,
    rawMaterialUnitCost: 90,
    rawMaterialsPerRound: 45,
    utilitiesCost: 9_800,
    maintenanceCost: 8_800,
    allowedDistricts: ['financial', 'commercial', 'technology'],
    description: 'อาคารสำนักงานใจกลางธุรกิจ ปล่อยเช่าพื้นที่แก่องค์กรข้ามชาติ',
  },
  {
    id: 're_hotel',
    name: 'โรงแรมแกรนด์ลักชัวรี',
    category: 'real_estate',
    setupCost: 520_000,
    baseRevenue: 222_000,
    baseOperatingCost: 40_000,
    salaryPerEmployee: 3_500,
    baseEmployees: 14,
    maxEmployees: 36,
    rawMaterialUnitCost: 110,
    rawMaterialsPerRound: 85,
    utilitiesCost: 11_500,
    maintenanceCost: 10_200,
    allowedDistricts: ['tourism', 'financial', 'commercial'],
    description: 'โรงแรมหรูระดับ 5 ดาว ทำกำไรพุ่งทะยานเมื่อภาคการท่องเที่ยวขยายตัว',
  },
  // อุตสาหกรรม
  {
    id: 'ind_warehouse',
    name: 'คลังสินค้าโลจิสติกส์อัจฉริยะ',
    category: 'industrial',
    setupCost: 180_000,
    baseRevenue: 82_000,
    baseOperatingCost: 15_000,
    salaryPerEmployee: 2_900,
    baseEmployees: 6,
    maxEmployees: 20,
    rawMaterialUnitCost: 95,
    rawMaterialsPerRound: 80,
    utilitiesCost: 4_500,
    maintenanceCost: 4_200,
    allowedDistricts: ['industrial', 'commercial'],
    description: 'ศูนย์กระจายสินค้าอัตโนมัติ เชื่อมต่อห่วงโซ่อุปทานทั่วเมือง',
  },
  {
    id: 'ind_factory',
    name: 'โรงงานผลิตความแม่นยำสูง',
    category: 'industrial',
    setupCost: 360_000,
    baseRevenue: 162_000,
    baseOperatingCost: 30_000,
    salaryPerEmployee: 3_400,
    baseEmployees: 12,
    maxEmployees: 34,
    rawMaterialUnitCost: 135,
    rawMaterialsPerRound: 160,
    utilitiesCost: 9_500,
    maintenanceCost: 8_000,
    allowedDistricts: ['industrial', 'technology'],
    description: 'โรงงานอุตสาหกรรมกำลังผลิตสูง แปรผันตามดัชนีราคาวัตถุดิบ',
  },
  {
    id: 'ind_automotive',
    name: 'กิกะแฟกทอรียานยนต์ไฟฟ้า',
    category: 'industrial',
    setupCost: 560_000,
    baseRevenue: 248_000,
    baseOperatingCost: 48_000,
    salaryPerEmployee: 4_000,
    baseEmployees: 16,
    maxEmployees: 42,
    rawMaterialUnitCost: 160,
    rawMaterialsPerRound: 210,
    utilitiesCost: 14_000,
    maintenanceCost: 12_000,
    allowedDistricts: ['industrial'],
    description: 'สายการผลิตรถยนต์ไฟฟ้ายุคใหม่ที่มีศักยภาพสร้างรายได้มหาศาล',
  },
  // เทคโนโลยี
  {
    id: 'tech_software',
    name: 'สตูดิโอซอฟต์แวร์องค์กร',
    category: 'technology',
    setupCost: 240_000,
    baseRevenue: 118_000,
    baseOperatingCost: 18_000,
    salaryPerEmployee: 4_800,
    baseEmployees: 7,
    maxEmployees: 22,
    rawMaterialUnitCost: 60,
    rawMaterialsPerRound: 25,
    utilitiesCost: 4_200,
    maintenanceCost: 3_200,
    allowedDistricts: ['technology', 'financial', 'commercial'],
    description: 'บริษัทพัฒนาซอฟต์แวร์ B2B อัตรากำไรสูงและใช้วัตถุดิบน้อย',
  },
  {
    id: 'tech_ai',
    name: 'ศูนย์วิจัยปัญญาประดิษฐ์อัตโนมัติ',
    category: 'technology',
    setupCost: 460_000,
    baseRevenue: 218_000,
    baseOperatingCost: 34_000,
    salaryPerEmployee: 5_800,
    baseEmployees: 10,
    maxEmployees: 30,
    rawMaterialUnitCost: 120,
    rawMaterialsPerRound: 50,
    utilitiesCost: 12_500,
    maintenanceCost: 7_500,
    allowedDistricts: ['technology', 'financial'],
    description: 'องค์กร AI แถวหน้าของอุตสาหกรรม สร้างอัตรากำไรสูงสุดในตลาด',
  },
  {
    id: 'tech_datacenter',
    name: 'ศูนย์ข้อมูลไฮเปอร์สเกล',
    category: 'technology',
    setupCost: 540_000,
    baseRevenue: 244_000,
    baseOperatingCost: 38_000,
    salaryPerEmployee: 4_600,
    baseEmployees: 9,
    maxEmployees: 24,
    rawMaterialUnitCost: 100,
    rawMaterialsPerRound: 40,
    utilitiesCost: 18_500,
    maintenanceCost: 11_000,
    allowedDistricts: ['technology', 'industrial'],
    description: 'โครงสร้างพื้นฐานประมวลผลคลาวด์ สร้างรายได้ประจำต่อเนื่อง',
  },
  // การเงิน
  {
    id: 'fin_insurance',
    name: 'บริษัทประกันภัยมหานคร',
    category: 'finance',
    setupCost: 280_000,
    baseRevenue: 126_000,
    baseOperatingCost: 21_000,
    salaryPerEmployee: 4_200,
    baseEmployees: 8,
    maxEmployees: 22,
    rawMaterialUnitCost: 50,
    rawMaterialsPerRound: 20,
    utilitiesCost: 3_800,
    maintenanceCost: 3_400,
    allowedDistricts: ['financial', 'commercial'],
    description: 'ธุรกิจรับประกันภัยองค์กร สร้างกระแสเงินสดจากเบี้ยประกันสม่ำเสมอ',
  },
  {
    id: 'fin_bank',
    name: 'ธนาคารพาณิชย์เอกชน',
    category: 'finance',
    setupCost: 490_000,
    baseRevenue: 220_000,
    baseOperatingCost: 38_000,
    salaryPerEmployee: 5_000,
    baseEmployees: 12,
    maxEmployees: 32,
    rawMaterialUnitCost: 60,
    rawMaterialsPerRound: 25,
    utilitiesCost: 6_500,
    maintenanceCost: 6_200,
    allowedDistricts: ['financial'],
    description: 'สถาบันสินเชื่อระดับองค์กร ได้รับประโยชน์โดยตรงเมื่ออัตราดอกเบี้ยสูง',
  },
  {
    id: 'fin_investment',
    name: 'บริษัทจัดการกองทุนความมั่งคั่ง',
    category: 'finance',
    setupCost: 620_000,
    baseRevenue: 278_000,
    baseOperatingCost: 48_000,
    salaryPerEmployee: 6_000,
    baseEmployees: 12,
    maxEmployees: 30,
    rawMaterialUnitCost: 65,
    rawMaterialsPerRound: 25,
    utilitiesCost: 7_200,
    maintenanceCost: 7_000,
    allowedDistricts: ['financial', 'technology'],
    description: 'กองทุนบริหารสินทรัพย์ระดับสถาบัน ทวีคูณผลตอบแทนในภาวะตลาดขาขึ้น',
  },
  // พลังงาน
  {
    id: 'eng_ev',
    name: 'เครือข่ายสถานีชาร์จรถไฟฟ้า',
    category: 'energy',
    setupCost: 165_000,
    baseRevenue: 74_000,
    baseOperatingCost: 12_500,
    salaryPerEmployee: 2_800,
    baseEmployees: 4,
    maxEmployees: 12,
    rawMaterialUnitCost: 85,
    rawMaterialsPerRound: 45,
    utilitiesCost: 6_200,
    maintenanceCost: 3_600,
    allowedDistricts: ['commercial', 'industrial', 'residential', 'technology'],
    description: 'ลานชาร์จรถไฟฟ้าความเร็วสูง รองรับการเดินทางยุคใหม่กลางเมือง',
  },
  {
    id: 'eng_solar',
    name: 'ฟาร์มพลังงานแสงอาทิตย์ชายฝั่ง',
    category: 'energy',
    setupCost: 330_000,
    baseRevenue: 146_000,
    baseOperatingCost: 22_000,
    salaryPerEmployee: 3_500,
    baseEmployees: 6,
    maxEmployees: 18,
    rawMaterialUnitCost: 80,
    rawMaterialsPerRound: 35,
    utilitiesCost: 3_000,
    maintenanceCost: 6_800,
    allowedDistricts: ['industrial', 'tourism', 'residential'],
    description: 'โรงไฟฟ้าพลังงานสะอาด ทำรายได้พุ่งสูงเมื่อราคาพลังงานปรับตัวขึ้น',
  },
  // บันเทิง
  {
    id: 'ent_cinema',
    name: 'โรงภาพยนตร์ไอแมกซ์ พาวิลเลียน',
    category: 'entertainment',
    setupCost: 230_000,
    baseRevenue: 108_000,
    baseOperatingCost: 20_000,
    salaryPerEmployee: 2_900,
    baseEmployees: 9,
    maxEmployees: 24,
    rawMaterialUnitCost: 90,
    rawMaterialsPerRound: 65,
    utilitiesCost: 6_400,
    maintenanceCost: 4_800,
    allowedDistricts: ['tourism', 'commercial', 'residential'],
    description: 'ศูนย์รวมความบันเทิงและโรงภาพยนตร์ระดับพรีเมียม ดึงดูดผู้เข้าชมตลอดสัปดาห์',
  },
  {
    id: 'ent_themepark',
    name: 'สวนสนุกมหานคร',
    category: 'entertainment',
    setupCost: 580_000,
    baseRevenue: 262_000,
    baseOperatingCost: 52_000,
    salaryPerEmployee: 3_400,
    baseEmployees: 18,
    maxEmployees: 48,
    rawMaterialUnitCost: 120,
    rawMaterialsPerRound: 110,
    utilitiesCost: 15_500,
    maintenanceCost: 14_000,
    allowedDistricts: ['tourism'],
    description: 'แลนด์มาร์กท่องเที่ยวระดับภูมิภาค สร้างรายได้จากนักท่องเที่ยวอย่างมหาศาล',
  },
];

export function createInitialStocks(): StockCompany[] {
  const seeds: Omit<StockCompany, 'prevPrice' | 'history' | 'founderId' | 'majorityOwnerId'>[] = [
    { id: 'stk_tec', symbol: 'TEC', name: 'เทค ไททันส์', category: 'technology', subsidiaries: 40, price: 3600, peRatio: 15.0, sharesOutstanding: 300_000, dividendYield: 0.024 },
    { id: 'stk_lux', symbol: 'LUX', name: 'ลักซอร์ กรุ๊ป', category: 'retail', subsidiaries: 30, price: 2400, peRatio: 12.5, sharesOutstanding: 260_000, dividendYield: 0.028 },
    { id: 'stk_aer', symbol: 'AER', name: 'แอโร ไดนามิกส์', category: 'industrial', subsidiaries: 15, price: 1750, peRatio: 10.4, sharesOutstanding: 220_000, dividendYield: 0.022 },
    { id: 'stk_glb', symbol: 'GLB', name: 'โกลบอล คอร์ปอเรชัน', category: 'finance', subsidiaries: 25, price: 1250, peRatio: 9.8, sharesOutstanding: 400_000, dividendYield: 0.032 },
    { id: 'stk_omg', symbol: 'OMG', name: 'โอเมก้า เฮลท์ฟู้ด', category: 'food', subsidiaries: 20, price: 900, peRatio: 11.2, sharesOutstanding: 350_000, dividendYield: 0.026 },
    { id: 'stk_hld', symbol: 'HLD', name: 'โฮลดิ้ง ทาวเวอร์', category: 'real_estate', subsidiaries: 8, price: 700, peRatio: 8.6, sharesOutstanding: 280_000, dividendYield: 0.038 },
    { id: 'stk_phm', symbol: 'PHM', name: 'ฟาร์มา พลัส ไบโอเทค', category: 'technology', subsidiaries: 9, price: 650, peRatio: 10.1, sharesOutstanding: 240_000, dividendYield: 0.021 },
    { id: 'stk_qnt', symbol: 'QNT', name: 'ควอนตัม ซอฟต์แวร์', category: 'technology', subsidiaries: 6, price: 550, peRatio: 13.8, sharesOutstanding: 200_000, dividendYield: 0.018 },
    { id: 'stk_urb', symbol: 'URB', name: 'เออร์เบิน เอ็กซ์แพนชัน', category: 'real_estate', subsidiaries: 12, price: 450, peRatio: 8.3, sharesOutstanding: 320_000, dividendYield: 0.036 },
    { id: 'stk_ter', symbol: 'TER', name: 'เทอร์ร่า เอ็นเนอร์จี', category: 'energy', subsidiaries: 5, price: 380, peRatio: 9.2, sharesOutstanding: 310_000, dividendYield: 0.034 },
    { id: 'stk_net', symbol: 'NET', name: 'เน็ตเวิร์ก เอ็นเตอร์เทนเมนต์', category: 'entertainment', subsidiaries: 7, price: 300, peRatio: 8.9, sharesOutstanding: 290_000, dividendYield: 0.025 },
  ];

  return seeds.map((s) => ({
    ...s,
    prevPrice: s.price,
    history: [
      Math.round(s.price * 0.94),
      Math.round(s.price * 0.97),
      Math.round(s.price * 0.96),
      Math.round(s.price * 0.99),
      s.price,
    ],
    founderId: null,
    majorityOwnerId: null,
  }));
}

export const WHEEL_REWARDS: WheelReward[] = [
  { id: 'wh_grant', label: 'ทุนสนับสนุนธุรกิจ +฿150K', type: 'cash_bonus', amount: 150_000, description: 'คณะกรรมการพัฒนาเศรษฐกิจมหานครมอบทุนสนับสนุนแบบไม่คืนทุน', color: '#D4AF37' },
  { id: 'wh_tax', label: 'ยกเว้นภาษี 2 รอบ', type: 'tax_holiday', amount: 2, description: 'ได้รับสิทธิพิเศษยกเว้นภาษีเทศบาลและภาษีกิจการต่อเนื่อง 2 รอบ', color: '#10B981' },
  { id: 'wh_rent', label: 'ค่าเช่าพุ่ง +35% (3 รอบ)', type: 'rent_boost', amount: 3, description: 'อสังหาริมทรัพย์ทั้งหมดของคุณเก็บค่าเช่าเพิ่มขึ้น 35% เป็นเวลา 3 รอบ', color: '#3B82F6' },
  { id: 'wh_stock', label: 'โบนัสหุ้นบลูชิป 50 หุ้น', type: 'stock_grant', amount: 50, description: 'รับโบนัสหุ้นผู้บริหารจำนวน 50 หุ้นจากบริษัทจดทะเบียนในตลาด', color: '#6366F1' },
  { id: 'wh_upgrade', label: 'อัปเกรดอาคารฟรี 1 ระดับ', type: 'free_upgrade', amount: 1, description: 'อัปเกรดระดับพัฒนาอสังหาฯ ของคุณฟรี 1 ขั้น (หรือรับเงินสด ฿90K)', color: '#14B8A6' },
  { id: 'wh_audit', label: 'ค่าธรรมเนียมตรวจสอบ -฿65K', type: 'audit_fee', amount: -65_000, description: 'หักค่าธรรมเนียมการตรวจสอบมาตรฐานองค์กรจากคลังบริษัท', color: '#EF4444' },
  { id: 'wh_mkt', label: 'กระแสแบรนด์ไวรัล +15', type: 'marketing_surge', amount: 15, description: 'ทุกกิจการของคุณได้รับชื่อเสียงและความพึงพอใจลูกค้าเพิ่มขึ้น +15', color: '#EC4899' },
  { id: 'wh_credit', label: 'อันดับเครดิต AAA +45', type: 'credit_boost', amount: 45, description: 'สถาบันจัดอันดับความน่าเชื่อถือปรับเพิ่มคะแนนเครดิตของคุณ +45 คะแนน', color: '#F59E0B' },
];

export const BUSINESS_EVENT_CARDS: BusinessEventCard[] = [
  {
    id: 'ev_tech_boom',
    title: 'การก้าวกระโดดของโครงสร้างพื้นฐาน AI',
    category: 'sector',
    description: 'องค์กรทั่วเมืองเร่งลงทุนระบบคลาวด์และ AI หนุนรายได้กลุ่มเทคโนโลยีและ GDP พุ่งสูง',
    affectedSector: 'technology',
    macroShift: { gdpGrowth: 0.012, consumerConfidence: 6 },
    newState: 'boom',
  },
  {
    id: 'ev_rate_hike',
    title: 'ธนาคารกลางปรับขึ้นอัตราดอกเบี้ยนโยบาย',
    category: 'macro',
    description: 'คณะกรรมการนโยบายการเงินปรับขึ้นดอกเบี้ยเพื่อควบคุมเงินเฟ้อให้สมดุล',
    macroShift: { interestRate: 0.015, inflation: -0.008 },
    newState: 'slowdown',
  },
  {
    id: 'ev_tourism_festival',
    title: 'มหกรรมท่องเที่ยวมารีน่าระดับโลก',
    category: 'sector',
    description: 'นักท่องเที่ยวต่างชาติหลั่งไหลเข้าย่านมารีน่า หนุนธุรกิจโรงแรมและบันเทิงคึกคัก',
    affectedSector: 'entertainment',
    macroShift: { tourismDemand: 0.18, consumerConfidence: 5 },
    newState: 'boom',
  },
  {
    id: 'ev_supply_squeeze',
    title: 'คอขวดซัพพลายเชนท่าเรือขนส่ง',
    category: 'macro',
    description: 'ความล่าช้าในการขนส่งทำให้ต้นทุนวัตถุดิบในภาคการผลิตและค้าปลีกปรับตัวสูงขึ้น',
    affectedSector: 'industrial',
    macroShift: { rawMaterialPriceIndex: 0.14, inflation: 0.009 },
    newState: 'slowdown',
  },
  {
    id: 'ev_green_subsidy',
    title: 'กฎหมายสนับสนุนพลังงานสะอาด',
    category: 'opportunity',
    description: 'สภามหานครมอบเงินคืนภาษีเพื่อความยั่งยืน คุณได้รับโบนัสเงินสด ฿95,000',
    cashDelta: 95_000,
    affectedSector: 'energy',
    macroShift: { energyPriceIndex: -0.1 },
    newState: 'recovery',
  },
  {
    id: 'ev_credit_crunch',
    title: 'ภาวะสินเชื่อตึงตัวระดับภูมิภาค',
    category: 'macro',
    description: 'สถาบันการเงินคุมเข้มการปล่อยสินเชื่อ ทำให้การจับจ่ายชะลอตัวชั่วคราว',
    macroShift: { gdpGrowth: -0.018, consumerConfidence: -10, interestRate: 0.01 },
    newState: 'recession',
  },
  {
    id: 'ev_stimulus',
    title: 'มาตรการกระตุ้นโครงสร้างพื้นฐานมหานคร',
    category: 'macro',
    description: 'โครงการรถไฟฟ้าและปรับปรุงท่าเรือปลุกเศรษฐกิจให้ฟื้นตัวและเพิ่มการจ้างงาน',
    macroShift: { gdpGrowth: 0.015, consumerConfidence: 9, interestRate: -0.01 },
    newState: 'recovery',
  },
  {
    id: 'ev_dividend_windfall',
    title: 'ส่วนแบ่งกำไรพันธมิตรเชิงกลยุทธ์',
    category: 'corporate',
    description: 'ดีลร่วมทุนทางธุรกิจปิดสัญญาได้เร็วกว่ากำหนด รับเงินสดทันที ฿110,000',
    cashDelta: 110_000,
  },
  {
    id: 'ev_compliance_fine',
    title: 'การตรวจสอบมาตรฐานความปลอดภัยอาคาร',
    category: 'tax',
    description: 'ค่าปรับปรุงความปลอดภัยอาคารตามข้อบังคับ ฿70,000 (ยกเว้นหากมีประกันความเสี่ยง)',
    cashDelta: -70_000,
  },
  {
    id: 'ev_retail_surge',
    title: 'เทศกาลช้อปปิ้งครั้งใหญ่ประจำปี',
    category: 'sector',
    description: 'ศูนย์การค้าและร้านอาหารย่านใจกลางเมืองมียอดผู้ใช้บริการสูงเป็นประวัติการณ์',
    affectedSector: 'retail',
    macroShift: { consumerConfidence: 8 },
    newState: 'boom',
  },
  {
    id: 'ev_energy_spike',
    title: 'ความต้องการใช้ไฟฟ้าพุ่งสูงสุดตามฤดูกาล',
    category: 'sector',
    description: 'ราคาพลังงานปรับตัวสูงขึ้น ผู้ผลิตพลังงานกำไรโต ขณะที่โรงงานมีต้นทุนค่าไฟเพิ่ม',
    affectedSector: 'energy',
    macroShift: { energyPriceIndex: 0.16 },
    newState: 'stable',
  },
  {
    id: 'ev_housing_boom',
    title: 'กระแสย้ายถิ่นฐานสู่ใจกลางมหานคร',
    category: 'sector',
    description: 'ผู้เชี่ยวชาญรุ่นใหม่หลั่งไหลเข้าเมือง ดันอัตราการเช่าอสังหาริมทรัพย์พุ่งสูง',
    affectedSector: 'real_estate',
    macroShift: { gdpGrowth: 0.01, consumerConfidence: 5 },
    newState: 'stable',
  },
];

// เหรียญความสำเร็จ 50 รายการ ครอบคลุม 5 หมวด
export const ACHIEVEMENTS_50: AchievementDef[] = [
  // อสังหาริมทรัพย์ (10)
  { id: 'ach_re_01', name: 'โฉนดใบแรก', category: 'real_estate', tier: 'bronze', description: 'ซื้อโฉนดอสังหาริมทรัพย์แปลงแรกในเมือง', xpReward: 100 },
  { id: 'ach_re_02', name: 'ผู้พัฒนาศิลาฤกษ์', category: 'real_estate', tier: 'bronze', description: 'อัปเกรดอสังหาริมทรัพย์ใดก็ได้ขึ้นสู่ระดับ 2', xpReward: 120 },
  { id: 'ach_re_03', name: 'สถาปนิกแห่งเส้นขอบฟ้า', category: 'real_estate', tier: 'silver', description: 'อัปเกรดอสังหาริมทรัพย์ขึ้นสู่ตึกระฟ้าสูงสุด ระดับ 5', xpReward: 250 },
  { id: 'ach_re_04', name: 'เจ้าพ่อประจำย่าน', category: 'real_estate', tier: 'silver', description: 'ถือครองอสังหาริมทรัพย์ 3 แปลงในย่านเดียวกัน', xpReward: 300 },
  { id: 'ach_re_05', name: 'บารอนอสังหาริมทรัพย์', category: 'real_estate', tier: 'gold', description: 'ถือครองโฉนดที่ดินพร้อมกัน 6 แปลง', xpReward: 450 },
  { id: 'ach_re_06', name: 'ผู้ครองมงกุฎแลนด์มาร์ก', category: 'real_estate', tier: 'gold', description: 'เป็นเจ้าของแลนด์มาร์กมงกุฎมหาเศรษฐี หรือหอคอยกองทุนความมั่งคั่ง', xpReward: 500 },
  { id: 'ach_re_07', name: 'เจ้าแห่งค้อนประมูล', category: 'real_estate', tier: 'silver', description: 'ชนะการประมูลอสังหาริมทรัพย์แข่งขัน', xpReward: 280 },
  { id: 'ach_re_08', name: 'โฉนดปลอดภาระ', category: 'real_estate', tier: 'bronze', description: 'ไถ่ถอนอสังหาริมทรัพย์ที่จำนองกลับมาใช้งานได้ปกติ', xpReward: 150 },
  { id: 'ach_re_09', name: 'นักเก็บค่าเช่ามือทอง', category: 'real_estate', tier: 'silver', description: 'เก็บค่าเช่าสะสมครบ ฿250,000 ภายในหนึ่งแมตช์', xpReward: 320 },
  { id: 'ach_re_10', name: 'ผูกขาดมหานคร', category: 'real_estate', tier: 'platinum', description: 'เป็นเจ้าของอสังหาริมทรัพย์ 10 แปลงขึ้นไปในแมตช์เดียว', xpReward: 800 },

  // ธุรกิจ (10)
  { id: 'ach_biz_01', name: 'เปิดกิจการปฐมฤกษ์', category: 'business', tier: 'bronze', description: 'เปิดตัวธุรกิจแรกของคุณบนกระดาน', xpReward: 100 },
  { id: 'ach_biz_02', name: 'ผู้สร้างงานแห่งเมือง', category: 'business', tier: 'bronze', description: 'จ้างพนักงานรวม 20 คนขึ้นไปในเครือธุรกิจของคุณ', xpReward: 160 },
  { id: 'ach_biz_03', name: 'ปรมาจารย์ซัพพลายเชน', category: 'business', tier: 'bronze', description: 'เติมสต็อกวัตถุดิบเพื่อรักษาการผลิตที่ 100%', xpReward: 140 },
  { id: 'ach_biz_04', name: 'ชื่อเสียงระดับห้าดาว', category: 'business', tier: 'silver', description: 'สร้างชื่อเสียงกิจการใดก็ได้ให้ถึง 95 คะแนนขึ้นไป', xpReward: 260 },
  { id: 'ach_biz_05', name: 'ผู้สร้างกลุ่มธุรกิจครบวงจร', category: 'business', tier: 'silver', description: 'ดำเนินธุรกิจครอบคลุม 3 หมวดหมู่ที่แตกต่างกัน', xpReward: 320 },
  { id: 'ach_biz_06', name: 'แฟล็กชิประดับ 5', category: 'business', tier: 'gold', description: 'อัปเกรดกิจการใดก็ได้ขึ้นสู่ระดับ 5', xpReward: 450 },
  { id: 'ach_biz_07', name: 'ผู้บุกเบิกเทคโนโลยี', category: 'business', tier: 'silver', description: 'ก่อตั้งศูนย์วิจัย AI หรือศูนย์ข้อมูลไฮเปอร์สเกล', xpReward: 300 },
  { id: 'ach_biz_08', name: 'วิสัยทัศน์พลังงานสีเขียว', category: 'business', tier: 'silver', description: 'เปิดดำเนินการฟาร์มโซลาร์หรือสถานีชาร์จรถไฟฟ้า', xpReward: 260 },
  { id: 'ach_biz_09', name: 'เครื่องจักรผลิตเงินสด', category: 'business', tier: 'gold', description: 'ทำกำไรสุทธิจากธุรกิจมากกว่า ฿300,000 ในรอบเดียว', xpReward: 500 },
  { id: 'ach_biz_10', name: 'จักรวรรดิอุตสาหกรรม', category: 'business', tier: 'platinum', description: 'บริหารกิจการที่เปิดใช้งานพร้อมกัน 6 แห่ง', xpReward: 750 },

  // การเงินและตลาดหุ้น (10)
  { id: 'ach_fin_01', name: 'คำสั่งซื้อหุ้นแรก', category: 'finance', tier: 'bronze', description: 'ซื้อหุ้นบริษัทจดทะเบียนในตลาดหลักทรัพย์สากล', xpReward: 100 },
  { id: 'ach_fin_02', name: 'นักเก็บเกี่ยวปันผล', category: 'finance', tier: 'bronze', description: 'รับเงินปันผลหุ้นเมื่อสรุปรอบบัญชี', xpReward: 140 },
  { id: 'ach_fin_03', name: 'เงินสำรองมั่นคง', category: 'finance', tier: 'bronze', description: 'ฝากเงินเข้าบัญชีออมทรัพย์ธนาคารครบ ฿250,000', xpReward: 150 },
  { id: 'ach_fin_04', name: 'บริหารหนี้อย่างชาญฉลาด', category: 'finance', tier: 'silver', description: 'กู้ยืมเงินธุรกิจและชำระคืนครบเต็มจำนวน', xpReward: 250 },
  { id: 'ach_fin_05', name: 'นักบริหารความเสี่ยง', category: 'finance', tier: 'bronze', description: 'เปิดใช้งานกรมธรรม์ประกันภัยความเสี่ยงองค์กร', xpReward: 120 },
  { id: 'ach_fin_06', name: 'ระฆังเปิดตลาด IPO', category: 'finance', tier: 'gold', description: 'นำบริษัทโฮลดิ้งของคุณเข้าจดทะเบียน IPO ในตลาดหุ้น', xpReward: 500 },
  { id: 'ach_fin_07', name: 'เข้าซื้อกิจการแบบเทกโอเวอร์', category: 'finance', tier: 'gold', description: 'เข้าถือหุ้นใหญ่ (>50%) ในบริษัทจดทะเบียน', xpReward: 600 },
  { id: 'ach_fin_08', name: 'เกียรติยศเครดิต AAA', category: 'finance', tier: 'silver', description: 'ทำคะแนนเครดิตให้ถึง 800 คะแนนขึ้นไป', xpReward: 300 },
  { id: 'ach_fin_09', name: 'ผู้รอดชีวิตจากเศรษฐกิจถดถอย', category: 'finance', tier: 'silver', description: 'ปิดรอบในภาวะเศรษฐกิจถดถอยด้วยกำไรสุทธิเป็นบวก', xpReward: 350 },
  { id: 'ach_fin_10', name: 'วาฬแห่งตลาดหลักทรัพย์', category: 'finance', tier: 'platinum', description: 'ถือพอร์ตหุ้นมูลค่ารวมเกิน ฿2,000,000', xpReward: 800 },

  // มัลติเพลเยอร์และสังคม (10)
  { id: 'ach_mp_01', name: 'เปิดตัวสู่ห้องประชุมใหญ่', category: 'multiplayer', tier: 'bronze', description: 'เล่นจบแมตช์เต็มรูปแบบครั้งแรก', xpReward: 150 },
  { id: 'ach_mp_02', name: 'พันธมิตรห้องส่วนตัว', category: 'multiplayer', tier: 'bronze', description: 'สร้างหรือเข้าร่วมห้องส่วนตัวด้วยรหัสห้อง', xpReward: 140 },
  { id: 'ach_mp_03', name: 'นักเจรจาที่เป็นธรรม', category: 'multiplayer', tier: 'silver', description: 'ซื้อขายแลกเปลี่ยนอสังหาฯ ระหว่างผู้เล่นสำเร็จ', xpReward: 240 },
  { id: 'ach_mp_04', name: 'การทูตบนกระดาน', category: 'multiplayer', tier: 'bronze', description: 'ส่งข้อความหรืออิโมตในแชตระหว่างแมตช์', xpReward: 80 },
  { id: 'ach_mp_05', name: 'ศึกประชัน 6 มหาเศรษฐี', category: 'multiplayer', tier: 'gold', description: 'แข่งขันในแมตช์ที่มีผู้เล่น 6 คนขึ้นไป', xpReward: 420 },
  { id: 'ach_mp_06', name: 'สุดยอดการประชุม 10 ผู้เล่น', category: 'multiplayer', tier: 'platinum', description: 'เข้าร่วมการแข่งขันระดับสูงสุด 10 ผู้เล่นพร้อมกัน', xpReward: 700 },
  { id: 'ach_mp_07', name: 'ผู้บริหารคืนสนาม', category: 'multiplayer', tier: 'gold', description: 'เชื่อมต่อกลับเข้าห้องหรือกู้คืนแมตช์ที่บันทึกไว้แล้วเล่นต่อ', xpReward: 350 },
  { id: 'ach_mp_08', name: 'ผู้พิชิต AI ขั้นสูง', category: 'multiplayer', tier: 'silver', description: 'เอาชนะคู่แข่ง AI ระดับขั้นสูงขึ้นไป', xpReward: 320 },
  { id: 'ach_mp_09', name: 'เหนือชั้นกว่าปรมาจารย์', category: 'multiplayer', tier: 'platinum', description: 'คว้าชัยชนะเหนือคู่แข่ง AI ระดับเจ้าสัวปรมาจารย์', xpReward: 900 },
  { id: 'ach_mp_10', name: 'บัญชีขาวสะอาด', category: 'multiplayer', tier: 'silver', description: 'จบแมตช์โดยไม่มีคำเตือนด้านการสมรู้ร่วมคิด', xpReward: 250 },

  // หมุดหมายเจ้าสัว (10)
  { id: 'ach_ty_01', name: 'สโมสรสองล้าน', category: 'tycoon', tier: 'bronze', description: 'ทำมูลค่าทรัพย์สินสุทธิถึง ฿2,000,000 ในแมตช์', xpReward: 150 },
  { id: 'ach_ty_02', name: 'ราชวงศ์ห้าล้าน', category: 'tycoon', tier: 'silver', description: 'ทำมูลค่าทรัพย์สินสุทธิถึง ฿5,000,000 ในแมตช์', xpReward: 350 },
  { id: 'ach_ty_03', name: 'มหาเศรษฐีสิบล้าน', category: 'tycoon', tier: 'gold', description: 'ทำมูลค่าทรัพย์สินสุทธิถึง ฿10,000,000 ในแมตช์', xpReward: 650 },
  { id: 'ach_ty_04', name: 'นักหมุนวงล้อนำโชค', category: 'tycoon', tier: 'bronze', description: 'หมุนวงล้อแห่งโชคลาภบนกระดาน', xpReward: 100 },
  { id: 'ach_ty_05', name: 'ครบรอบมหานคร', category: 'tycoon', tier: 'bronze', description: 'เดินครบรอบกระดาน 60 ช่องเต็มหนึ่งรอบ', xpReward: 120 },
  { id: 'ach_ty_06', name: 'ทอยลูกเต๋าดับเบิ้ล', category: 'tycoon', tier: 'silver', description: 'ทอยลูกเต๋า 2 ลูกออกหน้าเดียวกันเพื่อรับสิทธิ์เดินซ้ำ', xpReward: 180 },
  { id: 'ach_ty_07', name: 'ชัยชนะครั้งแรก', category: 'tycoon', tier: 'silver', description: 'คว้าอันดับ 1 เมื่อจบการแข่งขัน', xpReward: 400 },
  { id: 'ach_ty_08', name: 'แชมป์ต่อเนื่อง', category: 'tycoon', tier: 'gold', description: 'คว้าชัยชนะสะสมครบ 5 แมตช์ตลอดเส้นทางอาชีพ', xpReward: 650 },
  { id: 'ach_ty_09', name: 'เจ้าสัวมากประสบการณ์', category: 'tycoon', tier: 'gold', description: 'อัปเลเวลผู้เล่นถึงเลเวล 10', xpReward: 550 },
  { id: 'ach_ty_10', name: 'มหาเศรษฐีผู้ครองเมือง', category: 'tycoon', tier: 'platinum', description: 'ปลดล็อกเหรียญความสำเร็จครบ 25 เหรียญขึ้นไป', xpReward: 1200 },
];

export const MISSIONS_CATALOG: MissionDef[] = [
  { id: 'm_daily_1', cadence: 'daily', title: 'ซื้อโฉนดอสังหาริมทรัพย์ 2 แปลง', target: 2, xpReward: 180 },
  { id: 'm_daily_2', cadence: 'daily', title: 'ส่งคำสั่งซื้อขายหุ้นครบ 3 ครั้ง', target: 3, xpReward: 160 },
  { id: 'm_weekly_1', cadence: 'weekly', title: 'เปิดกิจการ 4 แห่งใน 2 หมวดธุรกิจ', target: 4, xpReward: 520 },
  { id: 'm_weekly_2', cadence: 'weekly', title: 'ทำมูลค่าทรัพย์สินสุทธิสูงสุดถึง ฿3,000,000', target: 3_000_000, xpReward: 600 },
  { id: 'm_season_1', cadence: 'seasonal', title: 'ชนะ 3 แมตช์ และเปิด IPO บริษัท 1 แห่ง', target: 4, xpReward: 1800 },
];

export const PLAYER_TITLES = [
  { id: 'ผู้ก่อตั้งธุรกิจ', minLevel: 1 },
  { id: 'เจ้าสัวประจำย่าน', minLevel: 3 },
  { id: 'นักกลยุทธ์การลงทุน', minLevel: 6 },
  { id: 'กรรมการบริหาร', minLevel: 10 },
  { id: 'มหาเศรษฐีผู้ครองเมือง', minLevel: 15 },
];

export const PROFILE_FRAMES = [
  { id: 'obsidian-gold', label: 'ทองคำออบซิเดียน', borderClass: 'border-[#D4AF37]' },
  { id: 'cobalt-steel', label: 'เหล็กกล้าโคบอลต์', borderClass: 'border-[#38BDF8]' },
  { id: 'emerald-vault', label: 'ห้องนิรภัยมรกต', borderClass: 'border-[#34D399]' },
  { id: 'imperial-crown', label: 'มงกุฎจักรพรรดิ', borderClass: 'border-[#F5C84C]' },
];

export function formatCurrency(amount: number): string {
  const sign = amount < 0 ? '-' : '';
  const abs = Math.abs(Math.round(amount));
  if (abs >= 1_000_000_000) return `${sign}฿${(abs / 1_000_000_000).toFixed(2)}B`;
  if (abs >= 1_000_000) return `${sign}฿${(abs / 1_000_000).toFixed(2)}M`;
  return `${sign}฿${abs.toLocaleString('th-TH')}`;
}

export function formatExactCurrency(amount: number): string {
  const sign = amount < 0 ? '-' : '';
  return `${sign}฿${Math.abs(Math.round(amount)).toLocaleString('th-TH')}`;
}

export type ParcelOwnershipStatus = 'owned_mine' | 'available' | 'owned_rival' | 'auction' | 'special';

export interface ParcelOwnershipVisual {
  status: ParcelOwnershipStatus;
  hex: string;
  hexNum: number;
  labelTh: string;
  labelEn: string;
}

export const PARCEL_STATUS_VISUALS: Record<ParcelOwnershipStatus, ParcelOwnershipVisual> = {
  owned_mine: {
    status: 'owned_mine',
    hex: '#00FF9D',
    hexNum: 0x00ff9d,
    labelTh: 'ทรัพย์สินของฉัน',
    labelEn: 'Player-Owned',
  },
  available: {
    status: 'available',
    hex: '#FFD166',
    hexNum: 0xffd166,
    labelTh: 'ว่างพร้อมซื้อ',
    labelEn: 'Available',
  },
  owned_rival: {
    status: 'owned_rival',
    hex: '#FF3B5C',
    hexNum: 0xff3b5c,
    labelTh: 'คู่แข่งถือครอง',
    labelEn: 'Competitor',
  },
  auction: {
    status: 'auction',
    hex: '#00D8FF',
    hexNum: 0x00d8ff,
    labelTh: 'กำลังประมูล',
    labelEn: 'Auction',
  },
  special: {
    status: 'special',
    hex: '#818CF8',
    hexNum: 0x818cf8,
    labelTh: 'พื้นที่พิเศษ',
    labelEn: 'Special Zone',
  },
};

export function getPropertyCategoryShortTag(tile: BoardTile): string {
  if (tile.tileType !== 'property') {
    const specialMap: Record<string, string> = {
      start: 'START',
      auction: 'AUCTION',
      stock_exchange: 'EXCHANGE',
      bank: 'BANK HQ',
      tax: 'TAX',
      lucky_wheel: 'WHEEL',
      event_card: 'EVENT',
      bonus: 'DIVIDEND',
      business_hub: 'BIZ HUB',
      rest_lounge: 'VIP',
    };
    return specialMap[tile.tileType] || 'METRO';
  }
  const catMap: Record<string, string> = {
    land_plot: 'LAND',
    commercial_building: 'COMM',
    office_tower: 'OFFICE',
    shopping_mall: 'MALL',
    hotel_resort: 'HOTEL',
    industrial_factory: 'INDUS',
    premium_estate: 'ESTATE',
    transit_infra: 'TRANSIT',
  };
  return (tile.propertyCategory && catMap[tile.propertyCategory]) || 'REALTY';
}

export function getParcelOwnershipStatus(
  state: MatchState,
  tile: BoardTile,
  viewerPlayerId?: string | null
): ParcelOwnershipVisual {
  if (tile.tileType !== 'property') return PARCEL_STATUS_VISUALS.special;
  const isAuction =
    (state.activeAuction?.status === 'active' && state.activeAuction.tileIndex === tile.index) ||
    (state.activeTakeoverAuction?.status === 'active' && state.activeTakeoverAuction.tileIndex === tile.index);
  if (isAuction) return PARCEL_STATUS_VISUALS.auction;
  if (!tile.ownerId) return PARCEL_STATUS_VISUALS.available;
  if (viewerPlayerId && tile.ownerId === viewerPlayerId) return PARCEL_STATUS_VISUALS.owned_mine;
  return PARCEL_STATUS_VISUALS.owned_rival;
}

export function getPropertyLandSizeSqm(tile: BoardTile): number {
  if (tile.tileType !== 'property') return 1800;
  const categoryBase: Record<string, number> = {
    land_plot: 920,
    commercial_building: 1180,
    office_tower: 1650,
    shopping_mall: 2450,
    hotel_resort: 2200,
    industrial_factory: 2850,
    premium_estate: 2600,
    transit_infra: 2100,
  };
  const base = (tile.propertyCategory && categoryBase[tile.propertyCategory]) || 1250;
  const priceScale = Math.round((tile.purchasePrice / 1000) * 1.4);
  const slotBonus = Math.max(0, tile.buildingSlots - 1) * 180;
  return Math.round((base + priceScale + slotBonus) / 10) * 10;
}

