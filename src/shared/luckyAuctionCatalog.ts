import type { ItemRarity } from './profileCatalog.ts';

// ==========================================
// 1. 6 LUCKY EVENT TYPES ON THE BOARD
// ==========================================
export type LuckyEventKind =
  | 'vip_fortune_wheel'
  | 'business_lottery'
  | 'millionaire_mystery_box'
  | 'golden_rain'
  | 'stock_market_lucky'
  | 'millionaire_vault';

export type SpecialStatusType =
  | 'GOLD_BOOST'
  | 'TAX_FREE'
  | 'RENT_BOOST'
  | 'VIP_LUCKY'
  | 'STOCK_MASTER'
  | 'BUSINESS_SHIELD';

export interface ActiveSpecialStatus {
  id: string;
  type: SpecialStatusType;
  labelTh: string;
  labelEn: string;
  icon: string;
  color: string;
  magnitudePct: number; // e.g., 15 for +15%
  remainingRounds: number;
  totalRounds: number;
  sourceName: string;
  appliedAt: number;
}

export interface LuckyRewardOption {
  id: string;
  labelTh: string;
  labelEn: string;
  weightPct: number; // MUST sum to exactly 100 per event!
  kind:
    | 'cash_bonus'
    | 'free_upgrade_or_stock'
    | 'tax_or_rent_privilege'
    | 'other_vip_reward'
    | 'fashion_coin'
    | 'vip_credit'
    | 'rent_boost_2r'
    | 'tax_free_2r'
    | 'gold_rain_surge'
    | 'stock_grant_surge'
    | 'status_buff'
    | 'vault_jackpot';
  cashAmount: number;
  styleCoins?: number;
  statusGrant?: {
    type: SpecialStatusType;
    rounds: number;
    magnitudePct: number;
  };
  isJackpot?: boolean;
  accentColor: string;
  descriptionTh: string;
}

export interface LuckyEventDefinition {
  kind: LuckyEventKind;
  nameTh: string;
  nameEn: string;
  subtitleTh: string;
  entryFee: number;
  icon: string;
  themeColor: string;
  secondaryColor: string;
  vfxType: 'wheel_spin' | 'lottery_draw' | 'mystery_box' | 'golden_rain' | 'stock_surge' | 'vault_crack';
  rewards: LuckyRewardOption[];
}

export const LUCKY_EVENTS_6: Record<LuckyEventKind, LuckyEventDefinition> = {
  vip_fortune_wheel: {
    kind: 'vip_fortune_wheel',
    nameTh: 'วงล้อแห่งโชคลาภ VIP',
    nameEn: 'VIP Fortune Wheel',
    subtitleTh: 'หมุนวงล้อเศรษฐีระดับ VIP ลุ้นโบนัสเงินสด อัปเกรดฟรี หรือสิทธิ์ลดภาษี',
    entryFee: 15_000,
    icon: '🎡',
    themeColor: '#FFD700',
    secondaryColor: '#A020F0',
    vfxType: 'wheel_spin',
    rewards: [
      { id: 'wheel_cash', labelTh: 'โบนัสเงินสด +฿85,000', labelEn: 'Cash Bonus +฿85,000', weightPct: 35, kind: 'cash_bonus', cashAmount: 85_000, accentColor: '#FFD700', descriptionTh: 'รับเงินสดโบนัสพิเศษเข้าบัญชีทันที' },
      { id: 'wheel_upg_stock', labelTh: 'อัปเกรดอาคารฟรี / รับหุ้น VIP', labelEn: 'Free Upgrade / Stock Grant', weightPct: 25, kind: 'free_upgrade_or_stock', cashAmount: 0, accentColor: '#00F5FF', descriptionTh: 'อัปเกรดโฉนดฟรี 1 ระดับ หรือรับหุ้นพรีเมียม 25 หุ้น' },
      { id: 'wheel_tax_rent', labelTh: 'สิทธิ์ลดภาษี & บูสต์ค่าเช่า VIP', labelEn: 'Tax / Rent Privilege', weightPct: 25, kind: 'tax_or_rent_privilege', cashAmount: 25_000, statusGrant: { type: 'RENT_BOOST', rounds: 5, magnitudePct: 18 }, accentColor: '#10B981', descriptionTh: 'รับโบนัส +฿25,000 และสถานะ RENT BOOST นาน 5 รอบ' },
      { id: 'wheel_other', labelTh: 'รางวัลพิเศษเจ้าสัว +฿45,000 & VIP LUCKY', labelEn: 'VIP Special Package', weightPct: 15, kind: 'other_vip_reward', cashAmount: 45_000, styleCoins: 180, statusGrant: { type: 'VIP_LUCKY', rounds: 5, magnitudePct: 15 }, accentColor: '#FF28C8', descriptionTh: 'รับเงินสด +฿45,000 เหรียญแฟชั่น +180 และสถานะ VIP LUCKY' },
    ],
  },
  business_lottery: {
    kind: 'business_lottery',
    nameTh: 'ลอตเตอรี่ธุรกิจพันล้าน',
    nameEn: 'Business Lottery',
    subtitleTh: 'ลุ้นรางวัลใหญ่ Jackpot ฿450,000 รางวัลที่ 2 ฿120,000 เลขท้าย หรือเหรียญแฟชั่น',
    entryFee: 25_000,
    icon: '🎟️',
    themeColor: '#FF28C8',
    secondaryColor: '#FFD700',
    vfxType: 'lottery_draw',
    rewards: [
      { id: 'lotto_jackpot', labelTh: 'JACKPOT รางวัลที่ 1! ฿450,000', labelEn: 'Jackpot ฿450,000', weightPct: 6, kind: 'cash_bonus', cashAmount: 450_000, isJackpot: true, accentColor: '#FFD700', descriptionTh: 'แจ็คพอตแตก! รับเงินรางวัลสูงสุด ฿450,000 เข้าบัญชีทันที' },
      { id: 'lotto_second', labelTh: 'รางวัลที่ 2 มหาเศรษฐี ฿120,000', labelEn: 'Second Prize ฿120,000', weightPct: 16, kind: 'cash_bonus', cashAmount: 120_000, isJackpot: true, accentColor: '#FF28C8', descriptionTh: 'ถูกรางวัลที่ 2 รับเงินสด ฿120,000 ทันที' },
      { id: 'lotto_last', labelTh: 'รางวัลเลขท้ายนำโชค ฿45,000', labelEn: 'Last Digits ฿45,000', weightPct: 33, kind: 'cash_bonus', cashAmount: 45_000, accentColor: '#00F5FF', descriptionTh: 'ถูกรางวัลเลขท้าย รับเงินสด ฿45,000 คืนกำไร' },
      { id: 'lotto_fashion', labelTh: 'เหรียญแฟชั่นพรีเมียม +350 เหรียญ', labelEn: 'Fashion Coin +350', weightPct: 45, kind: 'fashion_coin', cashAmount: 0, styleCoins: 350, accentColor: '#C084FC', descriptionTh: 'รับเหรียญแฟชั่น +350 เหรียญ พร้อมคะแนนเครดิต +12' },
    ],
  },
  millionaire_mystery_box: {
    kind: 'millionaire_mystery_box',
    nameTh: 'กล่องสุ่มลับมหาเศรษฐี',
    nameEn: 'Millionaire Mystery Box',
    subtitleTh: 'เปิดกล่องนิรภัย 3D ลุ้นทุนลับ ฿280,000 เครดิต VIP หรือบัฟพิเศษ',
    entryFee: 40_000,
    icon: '🎁',
    themeColor: '#A020F0',
    secondaryColor: '#00F5FF',
    vfxType: 'mystery_box',
    rewards: [
      { id: 'mbox_capital', labelTh: 'ทุนลับมหาเศรษฐี ฿280,000', labelEn: 'Secret Capital ฿280,000', weightPct: 14, kind: 'cash_bonus', cashAmount: 280_000, isJackpot: true, accentColor: '#FFD700', descriptionTh: 'ค้นพบทุนสำรองลับในกล่อง รับทันที ฿280,000!' },
      { id: 'mbox_credit', labelTh: 'เครดิต VIP +฿65,000 & คะแนนเครดิต +25', labelEn: 'VIP Credit +฿65,000', weightPct: 28, kind: 'vip_credit', cashAmount: 65_000, accentColor: '#00F5FF', descriptionTh: 'รับเงินเครดิต VIP +฿65,000 และอัปคะแนนเครดิต +25' },
      { id: 'mbox_rent', labelTh: 'บูสต์ค่าเช่าพิเศษ 2 รอบ (+35%)', labelEn: 'Rent Boost 2 Rounds', weightPct: 33, kind: 'rent_boost_2r', cashAmount: 20_000, statusGrant: { type: 'RENT_BOOST', rounds: 2, magnitudePct: 35 }, accentColor: '#10B981', descriptionTh: 'รับสิทธิ์เพิ่มค่าเช่า +35% นาน 2 รอบ พร้อมโบนัส +฿20,000' },
      { id: 'mbox_tax', labelTh: 'ยกเว้นภาษีเต็มรูปแบบ 2 รอบ', labelEn: 'Tax Free 2 Rounds', weightPct: 25, kind: 'tax_free_2r', cashAmount: 15_000, statusGrant: { type: 'TAX_FREE', rounds: 2, magnitudePct: 100 }, accentColor: '#38BDF8', descriptionTh: 'เปิดโล่ TAX FREE ยกเว้นภาษี 2 รอบ พร้อมโบนัส +฿15,000' },
    ],
  },
  golden_rain: {
    kind: 'golden_rain',
    nameTh: 'พายุฝนทองคำมหานคร',
    nameEn: 'Golden Rain',
    subtitleTh: 'กิจกรรมโบนัสฟรี! เหรียญทองโปรยปรายกลางเมืองพร้อมบัฟ GOLD BOOST',
    entryFee: 0,
    icon: '🪙',
    themeColor: '#FDE047',
    secondaryColor: '#F59E0B',
    vfxType: 'golden_rain',
    rewards: [
      { id: 'rain_mega', labelTh: 'พายุทองคำมหาศาล +฿220,000 & GOLD BOOST', labelEn: 'Mega Golden Rain +฿220,000', weightPct: 15, kind: 'gold_rain_surge', cashAmount: 220_000, isJackpot: true, statusGrant: { type: 'GOLD_BOOST', rounds: 6, magnitudePct: 15 }, accentColor: '#FFD700', descriptionTh: 'ฝนทองคำถล่มเมือง! รับ ฿220,000 + GOLD BOOST 6 รอบ' },
      { id: 'rain_rich', labelTh: 'ฝนเหรียญทอง +฿130,000 & GOLD BOOST', labelEn: 'Rich Golden Shower +฿130,000', weightPct: 35, kind: 'gold_rain_surge', cashAmount: 130_000, statusGrant: { type: 'GOLD_BOOST', rounds: 5, magnitudePct: 12 }, accentColor: '#F59E0B', descriptionTh: 'รับเหรียญทองรวม ฿130,000 + GOLD BOOST 5 รอบ' },
      { id: 'rain_steady', labelTh: 'ละอองทองนำโชค +฿75,000', labelEn: 'Golden Drizzle +฿75,000', weightPct: 50, kind: 'gold_rain_surge', cashAmount: 75_000, accentColor: '#FDE68A', descriptionTh: 'เก็บเกี่ยวรายได้ทองคำพิเศษ +฿75,000 ทันที' },
    ],
  },
  stock_market_lucky: {
    kind: 'stock_market_lucky',
    nameTh: 'ห้องค้าหลักทรัพย์อินไซเดอร์',
    nameEn: 'Stock Market',
    subtitleTh: 'เปิดดีลพิเศษตลาดหลักทรัพย์ ลุ้นหุ้นฟรี ปันผลด่วน หรือบัฟ STOCK MASTER',
    entryFee: 20_000,
    icon: '📈',
    themeColor: '#00F5FF',
    secondaryColor: '#10B981',
    vfxType: 'stock_surge',
    rewards: [
      { id: 'stk_bull', labelTh: 'ตลาดกระทิงพุ่งแรง! +฿180,000 & STOCK MASTER', labelEn: 'Bull Run Surge +฿180,000', weightPct: 18, kind: 'stock_grant_surge', cashAmount: 180_000, isJackpot: true, statusGrant: { type: 'STOCK_MASTER', rounds: 6, magnitudePct: 15 }, accentColor: '#10B981', descriptionTh: 'ทำกำไรตลาดขาขึ้น +฿180,000 พร้อมสถานะ STOCK MASTER 6 รอบ' },
      { id: 'stk_shares', labelTh: 'จัดสรรหุ้นบลูชิพ +40 หุ้น & STOCK MASTER', labelEn: 'Blue-Chip Allocation +40 Shares', weightPct: 32, kind: 'free_upgrade_or_stock', cashAmount: 30_000, statusGrant: { type: 'STOCK_MASTER', rounds: 5, magnitudePct: 10 }, accentColor: '#00F5FF', descriptionTh: 'รับหุ้นบริษัทชั้นนำฟรี +40 หุ้น พร้อมบัฟ STOCK MASTER 5 รอบ' },
      { id: 'stk_div', labelTh: 'ปันผลพิเศษนอกรอบ +฿70,000', labelEn: 'Special Dividend +฿70,000', weightPct: 30, kind: 'cash_bonus', cashAmount: 70_000, accentColor: '#38BDF8', descriptionTh: 'รับเงินปันผลเร่งด่วนเข้าพอร์ตทันที +฿70,000' },
      { id: 'stk_shield', labelTh: 'ประกันพอร์ตธุรกิจ BUSINESS SHIELD 5 รอบ', labelEn: 'Business Shield 5 Rounds', weightPct: 20, kind: 'status_buff', cashAmount: 25_000, statusGrant: { type: 'BUSINESS_SHIELD', rounds: 5, magnitudePct: 100 }, accentColor: '#818CF8', descriptionTh: 'เปิดโล่ป้องกันเหตุการณ์ร้ายนาน 5 รอบ + โบนัส ฿25,000' },
    ],
  },
  millionaire_vault: {
    kind: 'millionaire_vault',
    nameTh: 'ห้องนิรภัยลับมหาเศรษฐี',
    nameEn: 'Millionaire Vault',
    subtitleTh: 'ปลดล็อกรหัสตู้เซฟทองคำ ลุ้นรางวัลแจ็คพอตสูงสุด ฿550,000 และชุดบัฟราชา',
    entryFee: 50_000,
    icon: '🔐',
    themeColor: '#FFD700',
    secondaryColor: '#FF28C8',
    vfxType: 'vault_crack',
    rewards: [
      { id: 'vault_grand', labelTh: 'GRAND VAULT JACKPOT! ฿550,000', labelEn: 'Grand Vault ฿550,000', weightPct: 10, kind: 'vault_jackpot', cashAmount: 550_000, isJackpot: true, statusGrant: { type: 'GOLD_BOOST', rounds: 8, magnitudePct: 15 }, accentColor: '#FFD700', descriptionTh: 'เจาะตู้เซฟใหญ่สำเร็จ! รับ ฿550,000 + GOLD BOOST 8 รอบ' },
      { id: 'vault_royal', labelTh: 'ชุดสมบัติราชวงศ์ ฿210,000 + VIP LUCKY', labelEn: 'Royal Treasury ฿210,000', weightPct: 25, kind: 'cash_bonus', cashAmount: 210_000, isJackpot: true, statusGrant: { type: 'VIP_LUCKY', rounds: 6, magnitudePct: 20 }, accentColor: '#FF28C8', descriptionTh: 'เปิดกล่องสมบัติราชวงศ์ รับ ฿210,000 + VIP LUCKY 6 รอบ' },
      { id: 'vault_bars', labelTh: 'ทองคำสำรอง ฿95,000 + BUSINESS SHIELD', labelEn: 'Gold Reserves ฿95,000', weightPct: 35, kind: 'cash_bonus', cashAmount: 95_000, statusGrant: { type: 'BUSINESS_SHIELD', rounds: 6, magnitudePct: 100 }, accentColor: '#00F5FF', descriptionTh: 'รับทองคำสำรองมูลค่า ฿95,000 + โล่ป้องกันกิจการ 6 รอบ' },
      { id: 'vault_key', labelTh: 'เงินคืนทุน +฿55,000 & เหรียญแฟชั่น +220', labelEn: 'Vault Rebate +฿55,000', weightPct: 30, kind: 'cash_bonus', cashAmount: 55_000, styleCoins: 220, accentColor: '#C084FC', descriptionTh: 'รับเงินคืนทุนพร้อมกำไร ฿55,000 และเหรียญแฟชั่น +220' },
    ],
  },
};

export const LUCKY_EVENT_ORDER: LuckyEventKind[] = [
  'vip_fortune_wheel',
  'business_lottery',
  'millionaire_mystery_box',
  'golden_rain',
  'stock_market_lucky',
  'millionaire_vault',
];

// ==========================================
// 2. SPECIAL STATUS DEFINITIONS (6 TYPES)
// ==========================================
export const SPECIAL_STATUS_META: Record<
  SpecialStatusType,
  { labelTh: string; labelEn: string; icon: string; color: string; bgClass: string; descriptionTh: string }
> = {
  GOLD_BOOST: {
    labelTh: 'GOLD BOOST',
    labelEn: 'Gold Boost',
    icon: '🪙',
    color: '#FFD700',
    bgClass: 'bg-amber-950/85 border-[#FFD700]/70 text-[#FEF08A]',
    descriptionTh: 'เพิ่มรายได้ทองและกระแสเงินสดจากกิจการและโบนัสรอบเมือง',
  },
  TAX_FREE: {
    labelTh: 'TAX FREE',
    labelEn: 'Tax Free',
    icon: '🛡️',
    color: '#38BDF8',
    bgClass: 'bg-sky-950/85 border-sky-400/70 text-sky-200',
    descriptionTh: 'ลดภาระภาษีหรือยกเว้นภาษีเทศบาลและภาษีกิจการ',
  },
  RENT_BOOST: {
    labelTh: 'RENT BOOST',
    labelEn: 'Rent Boost',
    icon: '🏙️',
    color: '#10B981',
    bgClass: 'bg-emerald-950/85 border-emerald-400/70 text-emerald-200',
    descriptionTh: 'เพิ่มค่าเช่าที่เรียกเก็บจากคู่แข่งที่มาตกบนโฉนดของคุณ',
  },
  VIP_LUCKY: {
    labelTh: 'VIP LUCKY',
    labelEn: 'VIP Lucky',
    icon: '👑',
    color: '#FF28C8',
    bgClass: 'bg-fuchsia-950/85 border-[#FF28C8]/70 text-pink-200',
    descriptionTh: 'สิทธิพิเศษ VIP เพิ่มโอกาสเต๋าดับเบิ้ลและรับส่วนลดค่าเข้าร่วมกิจกรรม',
  },
  STOCK_MASTER: {
    labelTh: 'STOCK MASTER',
    labelEn: 'Stock Master',
    icon: '📈',
    color: '#00F5FF',
    bgClass: 'bg-cyan-950/85 border-[#00F5FF]/70 text-cyan-200',
    descriptionTh: 'ลดราคาซื้อหุ้นและเพิ่มเงินปันผลประจำรอบในตลาดหลักทรัพย์',
  },
  BUSINESS_SHIELD: {
    labelTh: 'BUSINESS SHIELD',
    labelEn: 'Business Shield',
    icon: '⚡',
    color: '#A855F7',
    bgClass: 'bg-purple-950/85 border-purple-400/70 text-purple-200',
    descriptionTh: 'ป้องกันเหตุการณ์ลบ ค่าปรับตรวจสอบ และลดความเสียหายจากวิกฤตตลาด',
  },
};

// ==========================================
// 3. 22 SPECIAL AUCTION ITEMS (Dynamic Auction every 5 rounds)
// ==========================================
export interface SpecialAuctionItemDef {
  id: string;
  nameTh: string;
  nameEn: string;
  rarity: ItemRarity;
  icon: string;
  model3DStyle: 'gold_ingot' | 'crystal_shield' | 'royal_crown' | 'neon_dice' | 'stock_prism' | 'vault_orb' | 'skyline_badge' | 'phoenix_sigil';
  descriptionTh: string;
  effectSummaryTh: string;
  statusType: SpecialStatusType;
  magnitudePct: number;
  durationRounds: number; // 5..10 rounds
  instantCashBonus?: number;
  baseValuation: number; // reference fair value for AI bots (within 1..500,000)
  accentColor: string;
}

export const SPECIAL_AUCTION_ITEMS_22: SpecialAuctionItemDef[] = [
  { id: 'auc_item_01', nameTh: 'สมบัติทองคำมั่งคั่ง', nameEn: 'Golden Wealth', rarity: 'epic', icon: '🪙', model3DStyle: 'gold_ingot', descriptionTh: 'ทองคำแท่งสลักตรามหานคร เพิ่มกระแสเงินสดและรายได้ทองต่อเนื่อง', effectSummaryTh: 'GOLD BOOST +15% นาน 8 รอบ', statusType: 'GOLD_BOOST', magnitudePct: 15, durationRounds: 8, baseValuation: 185_000, accentColor: '#FFD700' },
  { id: 'auc_item_02', nameTh: 'โล่ยกเว้นภาษีนิรภัย', nameEn: 'Tax Shield', rarity: 'rare', icon: '🛡️', model3DStyle: 'crystal_shield', descriptionTh: 'สิทธิ์ลดหย่อนและเกราะป้องกันภาษีอสังหาริมทรัพย์และธุรกิจ', effectSummaryTh: 'TAX FREE ลดภาษี 15% นาน 7 รอบ', statusType: 'TAX_FREE', magnitudePct: 15, durationRounds: 7, baseValuation: 140_000, accentColor: '#38BDF8' },
  { id: 'auc_item_03', nameTh: 'ตัวเร่งค่าเช่ามหานคร', nameEn: 'Rent Booster', rarity: 'epic', icon: '🏙️', model3DStyle: 'skyline_badge', descriptionTh: 'อัปเกรดมาตรฐานค่าเช่าทุกโฉนดในเครือให้พุ่งสูงขึ้น', effectSummaryTh: 'RENT BOOST +20% นาน 7 รอบ', statusType: 'RENT_BOOST', magnitudePct: 20, durationRounds: 7, baseValuation: 175_000, accentColor: '#10B981' },
  { id: 'auc_item_04', nameTh: 'ตราปรมาจารย์ตลาดหุ้น', nameEn: 'Stock Master', rarity: 'epic', icon: '📈', model3DStyle: 'stock_prism', descriptionTh: 'รับส่วนลดคำสั่งซื้อหุ้นและเพิ่มเงินปันผลประจำรอบ', effectSummaryTh: 'STOCK MASTER +15% นาน 8 รอบ', statusType: 'STOCK_MASTER', magnitudePct: 15, durationRounds: 8, baseValuation: 190_000, accentColor: '#00F5FF' },
  { id: 'auc_item_05', nameTh: 'มงกุฎเจ้าสัว VIP', nameEn: 'VIP Crown', rarity: 'legendary', icon: '👑', model3DStyle: 'royal_crown', descriptionTh: 'มอบสิทธิพิเศษระดับ VIP ลดค่าเข้าร่วมกิจกรรมและเพิ่มโชค', effectSummaryTh: 'VIP LUCKY +20% นาน 10 รอบ', statusType: 'VIP_LUCKY', magnitudePct: 20, durationRounds: 10, instantCashBonus: 40_000, baseValuation: 280_000, accentColor: '#FF28C8' },
  { id: 'auc_item_06', nameTh: 'เกราะคุ้มกันเครือธุรกิจ', nameEn: 'Business Shield', rarity: 'rare', icon: '⚡', model3DStyle: 'crystal_shield', descriptionTh: 'ป้องกันเหตุการณ์ลบ ค่าปรับ และความเสียหายจากตลาดผันผวน', effectSummaryTh: 'BUSINESS SHIELD นาน 8 รอบ', statusType: 'BUSINESS_SHIELD', magnitudePct: 100, durationRounds: 8, baseValuation: 150_000, accentColor: '#A855F7' },
  { id: 'auc_item_07', nameTh: 'ลูกเต๋านำโชคควอนตัม', nameEn: 'Lucky Dice', rarity: 'epic', icon: '🎲', model3DStyle: 'neon_dice', descriptionTh: 'เสริมจังหวะการทอยลูกเต๋าดับเบิ้ลตามกรอบสมดุลการแข่งขัน', effectSummaryTh: 'VIP LUCKY +18% นาน 7 รอบ', statusType: 'VIP_LUCKY', magnitudePct: 18, durationRounds: 7, baseValuation: 195_000, accentColor: '#00F5FF' },
  { id: 'auc_item_08', nameTh: 'ตรานักลงทุนทองคำ', nameEn: 'Golden Investor', rarity: 'legendary', icon: '💎', model3DStyle: 'gold_ingot', descriptionTh: 'เพิ่มผลตอบแทนจากการลงทุนและเงินปันผลหุ้นทุกบริษัท', effectSummaryTh: 'STOCK MASTER +20% นาน 9 รอบ', statusType: 'STOCK_MASTER', magnitudePct: 20, durationRounds: 9, instantCashBonus: 35_000, baseValuation: 260_000, accentColor: '#FFD700' },
  { id: 'auc_item_09', nameTh: 'บัตรประกันภัยความเสี่ยงสูงสุด', nameEn: 'Insurance Card', rarity: 'rare', icon: '🧾', model3DStyle: 'crystal_shield', descriptionTh: 'คุ้มครองทรัพย์สินและเงินสดจากการ์ดเหตุการณ์ร้ายทั้งหมด', effectSummaryTh: 'BUSINESS SHIELD นาน 6 รอบ', statusType: 'BUSINESS_SHIELD', magnitudePct: 100, durationRounds: 6, baseValuation: 120_000, accentColor: '#38BDF8' },
  { id: 'auc_item_10', nameTh: 'ตราพระราชลัญจกรธุรกิจ', nameEn: 'Royal Business', rarity: 'legendary', icon: '🏰', model3DStyle: 'royal_crown', descriptionTh: 'ยกระดับรายได้กิจการทุกแห่งในเครือแบบก้าวกระโดด', effectSummaryTh: 'GOLD BOOST +15% นาน 10 รอบ', statusType: 'GOLD_BOOST', magnitudePct: 15, durationRounds: 10, instantCashBonus: 50_000, baseValuation: 310_000, accentColor: '#FDE047' },
  { id: 'auc_item_11', nameTh: 'บัญชีแยกประเภทไซเบอร์', nameEn: 'Cyber Ledger', rarity: 'rare', icon: '💻', model3DStyle: 'stock_prism', descriptionTh: 'ปรับโครงสร้างภาษีอัจฉริยะ ลดรายจ่ายภาษีทุกรอบ', effectSummaryTh: 'TAX FREE ลดภาษี 12% นาน 6 รอบ', statusType: 'TAX_FREE', magnitudePct: 12, durationRounds: 6, baseValuation: 115_000, accentColor: '#00F5FF' },
  { id: 'auc_item_12', nameTh: 'แม่เหล็กดึงดูดค่าเช่า', nameEn: 'Empire Magnet', rarity: 'epic', icon: '🧲', model3DStyle: 'skyline_badge', descriptionTh: 'เพิ่มมูลค่าค่าเช่าอสังหาฯ ในย่านธุรกิจหลัก', effectSummaryTh: 'RENT BOOST +25% นาน 6 รอบ', statusType: 'RENT_BOOST', magnitudePct: 25, durationRounds: 6, baseValuation: 205_000, accentColor: '#10B981' },
  { id: 'auc_item_13', nameTh: 'ลูกแก้วปันผลนิรันดร์', nameEn: 'Dividend Orb', rarity: 'epic', icon: '🔮', model3DStyle: 'vault_orb', descriptionTh: 'เร่งผลตอบแทนหุ้นและปันผลรายรอบให้เติบโตต่อเนื่อง', effectSummaryTh: 'STOCK MASTER +18% นาน 7 รอบ', statusType: 'STOCK_MASTER', magnitudePct: 18, durationRounds: 7, baseValuation: 185_000, accentColor: '#C084FC' },
  { id: 'auc_item_14', nameTh: 'กุญแจห้องนิรภัยเพชร', nameEn: 'Diamond Vault Key', rarity: 'legendary', icon: '🔑', model3DStyle: 'vault_orb', descriptionTh: 'เปิดสิทธิ์รับโบนัสเงินสดทันทีพร้อมบัฟ GOLD BOOST', effectSummaryTh: 'รับทันที +฿120k + GOLD BOOST 7 รอบ', statusType: 'GOLD_BOOST', magnitudePct: 12, durationRounds: 7, instantCashBonus: 120_000, baseValuation: 320_000, accentColor: '#00F5FF' },
  { id: 'auc_item_15', nameTh: 'บัตรผ่านมหานครปลอดภาษี', nameEn: 'Metropolis Tax Pass', rarity: 'epic', icon: '🎫', model3DStyle: 'crystal_shield', descriptionTh: 'สิทธิพิเศษยกเว้นภาษีเทศบาลเต็มรูปแบบตลอดระยะเวลา', effectSummaryTh: 'TAX FREE 100% นาน 5 รอบ', statusType: 'TAX_FREE', magnitudePct: 100, durationRounds: 5, baseValuation: 215_000, accentColor: '#38BDF8' },
  { id: 'auc_item_16', nameTh: 'ใบอนุญาตกองทุนเฮดจ์ฟันด์', nameEn: 'Hedge Fund License', rarity: 'epic', icon: '📊', model3DStyle: 'stock_prism', descriptionTh: 'ซื้อขายหุ้นด้วยต้นทุนต่ำลงพร้อมบัฟการลงทุน', effectSummaryTh: 'STOCK MASTER +15% นาน 9 รอบ', statusType: 'STOCK_MASTER', magnitudePct: 15, durationRounds: 9, baseValuation: 225_000, accentColor: '#00F5FF' },
  { id: 'auc_item_17', nameTh: 'สัญญาเช่าเพนท์เฮาส์นีออน', nameEn: 'Neon Penthouse Lease', rarity: 'legendary', icon: '🏢', model3DStyle: 'skyline_badge', descriptionTh: 'ยกระดับอัตราค่าเช่าอสังหาริมทรัพย์ระดับหรูทั่วกระดาน', effectSummaryTh: 'RENT BOOST +30% นาน 8 รอบ', statusType: 'RENT_BOOST', magnitudePct: 30, durationRounds: 8, baseValuation: 295_000, accentColor: '#FF28C8' },
  { id: 'auc_item_18', nameTh: 'วงเงินเครดิตจักรพรรดิ', nameEn: 'Sovereign Credit', rarity: 'rare', icon: '💳', model3DStyle: 'gold_ingot', descriptionTh: 'เพิ่มรายได้ทอง 10% พร้อมรับเงินทุนหมุนเวียนทันที', effectSummaryTh: 'รับ +฿60k + GOLD BOOST 6 รอบ', statusType: 'GOLD_BOOST', magnitudePct: 10, durationRounds: 6, instantCashBonus: 60_000, baseValuation: 165_000, accentColor: '#FFD700' },
  { id: 'auc_item_19', nameTh: 'ระบบโลจิสติกส์เทอร์โบ', nameEn: 'Turbo Logistics', rarity: 'rare', icon: '🚀', model3DStyle: 'neon_dice', descriptionTh: 'ลดความเสี่ยงด้านซัพพลายเชนและป้องกันเหตุการณ์ลบ', effectSummaryTh: 'BUSINESS SHIELD นาน 7 รอบ', statusType: 'BUSINESS_SHIELD', magnitudePct: 100, durationRounds: 7, baseValuation: 145_000, accentColor: '#818CF8' },
  { id: 'auc_item_20', nameTh: 'โบรกเกอร์ควอนตัม AI', nameEn: 'Quantum Broker', rarity: 'mythic', icon: '🤖', model3DStyle: 'stock_prism', descriptionTh: 'ระบบซื้อขายอัลกอริทึม เพิ่มปันผลและลดราคาซื้อหุ้นสูงสุด', effectSummaryTh: 'STOCK MASTER +25% นาน 10 รอบ', statusType: 'STOCK_MASTER', magnitudePct: 25, durationRounds: 10, instantCashBonus: 75_000, baseValuation: 390_000, accentColor: '#00F5FF' },
  { id: 'auc_item_21', nameTh: 'กฎบัตรจักรวรรดิธุรกิจ', nameEn: 'Imperial Charter', rarity: 'mythic', icon: '📜', model3DStyle: 'royal_crown', descriptionTh: 'เอกสิทธิ์สูงสุดแห่งมหานคร ยกเว้นภาษีและมอบโบนัสทันที', effectSummaryTh: 'TAX FREE 100% นาน 8 รอบ + ฿80k', statusType: 'TAX_FREE', magnitudePct: 100, durationRounds: 8, instantCashBonus: 80_000, baseValuation: 410_000, accentColor: '#FFD700' },
  { id: 'auc_item_22', nameTh: 'ตราฟีนิกซ์ฟื้นฟูอาณาจักร', nameEn: 'Phoenix Bailout', rarity: 'mythic', icon: '🔥', model3DStyle: 'phoenix_sigil', descriptionTh: 'เกราะป้องกันธุรกิจสมบูรณ์แบบพร้อมโบนัสเงินสดฉุกเฉิน', effectSummaryTh: 'BUSINESS SHIELD 10 รอบ + ฿100k', statusType: 'BUSINESS_SHIELD', magnitudePct: 100, durationRounds: 10, instantCashBonus: 100_000, baseValuation: 420_000, accentColor: '#FB7185' },
];

export const DYNAMIC_AUCTION_MIN_BID = 1;
export const DYNAMIC_AUCTION_MAX_BID = 500_000;
export const DYNAMIC_AUCTION_INTERVAL_ROUNDS = 5;
export const DYNAMIC_AUCTION_DURATION_MS = 28_000;

// ==========================================
// 4. SHARED STATE TYPES FOR LUCKY EVENTS & DYNAMIC AUCTION
// ==========================================
export interface PendingLuckyEventPrompt {
  id: string;
  movementSequenceId: number; // Strictly prevents duplicate trigger on same move!
  round: number;
  tileIndex: number;
  tileName: string;
  playerId: string;
  playerName: string;
  eventKind: LuckyEventKind;
  entryFee: number;
  resolved: boolean;
  createdAt: number;
}

export interface LuckyEventResultRecord {
  id: string;
  promptId: string;
  movementSequenceId: number;
  round: number;
  tileIndex: number;
  playerId: string;
  playerName: string;
  eventKind: LuckyEventKind;
  eventNameTh: string;
  entryFeePaid: number;
  rewardId: string;
  rewardLabelTh: string;
  rewardDescriptionTh: string;
  cashDelta: number;
  styleCoinsDelta: number;
  statusGranted: SpecialStatusType | null;
  statusRounds: number;
  isJackpot: boolean;
  rngAuditHash: string;
  timestamp: number;
}

export interface PlayerInventoryItem {
  instanceId: string;
  itemId: string;
  nameTh: string;
  nameEn: string;
  rarity: ItemRarity;
  icon: string;
  statusType: SpecialStatusType;
  magnitudePct: number;
  durationRounds: number;
  acquiredRound: number;
  acquiredPrice: number;
  activated: boolean;
}

export type AuctionBotPersonality =
  | 'aggressive_whale'
  | 'value_analyst'
  | 'stealth_sniper'
  | 'conservative_banker'
  | 'vip_collector';

export interface SealedBidEntry {
  playerId: string;
  playerName: string;
  playerColor: string;
  isAI: boolean;
  botPersonality?: AuctionBotPersonality;
  submitted: boolean;
  passed: boolean;
  // Server holds real amount; masked to null for other players while status === 'bidding'!
  bidAmount: number | null;
  lockedEscrow: number;
  submittedAt: number | null;
}

export interface DynamicSealedAuctionState {
  id: string;
  triggerRound: number;
  item: SpecialAuctionItemDef;
  status: 'bidding' | 'revealed' | 'cancelled';
  startedAt: number;
  endsAt: number;
  revealEndsAt: number | null;
  participants: SealedBidEntry[];
  winnerId: string | null;
  winnerName: string | null;
  winningBid: number;
  refundSummary: { playerId: string; playerName: string; refundedAmount: number }[];
  auditHash: string;
}

export interface DynamicAuctionResultRecord {
  id: string;
  round: number;
  itemId: string;
  itemNameTh: string;
  itemIcon: string;
  winnerId: string | null;
  winnerName: string | null;
  winningBid: number;
  participantCount: number;
  timestamp: number;
}
