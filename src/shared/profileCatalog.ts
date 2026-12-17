export type FrameCategory = 'Basic' | 'Neon' | 'Luxury' | 'Sci-Fi' | 'Fantasy' | 'Legendary';

export type ItemRarity = 'common' | 'uncommon' | 'rare' | 'epic' | 'legendary' | 'mythic';

export type RankTierId =
  | 'rookie'
  | 'bronze_tycoon'
  | 'silver_trader'
  | 'gold_investor'
  | 'platinum_boss'
  | 'diamond_master'
  | 'royal_magnate'
  | 'elite_billionaire'
  | 'legendary_tycoon'
  | 'ultimate_emperor';

export interface RankTierDef {
  id: RankTierId;
  tierNumber: number;
  nameEn: string;
  nameTh: string;
  minLevel: number;
  maxLevel: number;
  color: string;
  secondaryColor: string;
  icon: string;
  rewardSummary: string;
  milestoneExpBonus: number;
}

export interface ProfileFrameDef {
  id: string;
  index: number;
  nameEn: string;
  nameTh: string;
  category: FrameCategory;
  rarity: ItemRarity;
  shape: 'circle' | 'hex' | 'octagon' | 'diamond' | 'shield' | 'crest';
  pattern:
    | 'clean'
    | 'double_ring'
    | 'dashed_circuit'
    | 'neon_pulse'
    | 'cyber_corner'
    | 'crown_filigree'
    | 'arcane_runes'
    | 'plasma_orbit'
    | 'imperial_wings'
    | 'celestial_halo';
  defaultPrimary: string;
  defaultSecondary: string;
  defaultGlow: boolean;
  defaultAnimated: boolean;
  unlockType: 'free' | 'level' | 'wins' | 'wealth' | 'achievements' | 'games';
  unlockTarget: number;
  unlockLabelTh: string;
}

export interface MessageFrameDef {
  id: string;
  index: number;
  nameEn: string;
  nameTh: string;
  category: FrameCategory;
  rarity: ItemRarity;
  styleVariant: 'glass' | 'neon_edge' | 'luxury_gold' | 'cyber_holo' | 'arcane_aura' | 'imperial_banner';
  victoryStyle: 'classic' | 'spotlight' | 'cyber_burst' | 'royal_fanfare' | 'cosmic_nova';
  defaultBgColor: string;
  defaultBorderColor: string;
  defaultTextColor: string;
  defaultOpacity: number; // 0.35 - 1.0
  defaultAnimated: boolean;
  defaultNeonIntensity: number; // 0 - 100
  unlockType: 'free' | 'level' | 'wins' | 'wealth' | 'achievements' | 'games';
  unlockTarget: number;
  unlockLabelTh: string;
}

export type TitleBonusType = 'gold_earning' | 'stock_discount' | 'dice_double_mod' | 'exp_bonus';

export interface TitleBonusAttr {
  type: TitleBonusType;
  valuePct: number; // e.g., 1..5 for gold/stock/exp, 10..30 for relative dice double modifier
  labelTh: string;
}

export interface PlayerTitleDef {
  id: string;
  index: number;
  nameTh: string;
  nameEn: string;
  descriptionTh: string;
  rarity: ItemRarity;
  unlockMetric: 'free' | 'level' | 'wins' | 'totalGames' | 'totalWealth' | 'diceRolls' | 'doubleRolls' | 'stockTrades' | 'achievementsCount';
  unlockTarget: number;
  unlockConditionTh: string;
  bonuses: TitleBonusAttr[];
}

export interface ProfileFrameCustomization {
  frameId: string;
  animated: boolean;
  glowEnabled: boolean;
  primaryColor: string;
  secondaryColor: string;
  useGradient: boolean;
  glowIntensity: number; // 0..100
  animationSpeed: number; // 0.4..2.5
}

export interface MessageFrameCustomization {
  frameId: string;
  animated: boolean;
  bgColor: string;
  borderColor: string;
  textColor: string;
  transparency: number; // 0.35..1.0
  neonIntensity: number; // 0..100
  victoryStyle: 'classic' | 'spotlight' | 'cyber_burst' | 'royal_fanfare' | 'cosmic_nova';
}

export type AvatarStyleCategory = 'male' | 'female' | 'fantasy';

export interface AvatarGenerationOptions {
  style: AvatarStyleCategory;
  hairstyle: string;
  hairColor: string;
  outfit: string;
  outfitColor: string;
  accessory: string;
  auraColor: string;
  backdrop: 'neon_metropolis' | 'gold_penthouse' | 'cyber_vault' | 'astral_citadel';
  mood: 'confident' | 'charismatic' | 'mysterious' | 'royal';
  customPrompt?: string;
}

export interface GeneratedAvatarItem {
  id: string;
  imageUrl: string;
  seedHash: string;
  style: AvatarStyleCategory;
  options: AvatarGenerationOptions;
  personaTag: string;
  createdAt: number;
}

export interface PlayerCareerStats {
  wins: number;
  losses: number;
  draws: number;
  totalGames: number;
  totalWealth: number;
  highestWealth: number;
  diceRolls: number;
  doubleRolls: number;
  stockTrades: number;
  auctionsWon: number;
  luckyEventsPlayed: number;
  achievementsCount: number;
}

export interface PlayerIdentityProfile {
  playerKey: string;
  displayName: string;
  nameplateStyle: 'holographic' | 'gold_foil' | 'cyber_pulse' | 'obsidian_royal';
  mainIcon: string;
  backgroundTheme: 'neon_metropolis' | 'royal_obsidian' | 'cyber_sapphire' | 'golden_empire';
  neonColor: string;
  animationsEnabled: boolean;
  level: number; // 1..99
  exp: number;
  rankTier: RankTierId;
  selectedAvatarId: string | null;
  selectedAvatarUrl: string | null;
  avatarHistory: GeneratedAvatarItem[];
  frameConfig: ProfileFrameCustomization;
  messageFrameConfig: MessageFrameCustomization;
  equippedTitleId: string;
  unlockedFrameIds: string[];
  unlockedMessageFrameIds: string[];
  unlockedTitleIds: string[];
  unlockedAchievements: string[];
  claimedLevelMilestones: number[];
  stats: PlayerCareerStats;
  updatedAt: number;
}

export interface PlayerPublicIdentityBadge {
  playerKey: string;
  displayName: string;
  avatarUrl: string | null;
  level: number;
  rankTier: RankTierId;
  rankIcon: string;
  rankNameTh: string;
  rankColor: string;
  titleId: string;
  titleNameTh: string;
  titleRarity: ItemRarity;
  frameConfig: ProfileFrameCustomization;
  messageFrameConfig: MessageFrameCustomization;
  neonColor: string;
  mainIcon: string;
  winRatePct: number;
}

export interface EffectiveTitleBonuses {
  goldEarningBonusPct: number; // capped at 5%
  stockDiscountPct: number; // capped at 5%
  diceDoubleRelativePct: number; // capped at 30% relative (1/6 * 1.30 = 21.67% max)
  expBonusPct: number; // capped at 5%
}

// ==========================================
// 10 RANK TIERS (Levels 1 - 99)
// ==========================================
export const RANK_TIERS_10: RankTierDef[] = [
  { id: 'rookie', tierNumber: 1, nameEn: 'Rookie', nameTh: 'นักธุรกิจหน้าใหม่', minLevel: 1, maxLevel: 9, color: '#94A3B8', secondaryColor: '#475569', icon: '🌱', rewardSummary: 'ปลดล็อกกรอบพื้นฐาน + ฉายาเริ่มต้น', milestoneExpBonus: 200 },
  { id: 'bronze_tycoon', tierNumber: 2, nameEn: 'Bronze Tycoon', nameTh: 'เจ้าสัวบรอนซ์', minLevel: 10, maxLevel: 19, color: '#D97706', secondaryColor: '#92400E', icon: '🥉', rewardSummary: 'ปลดล็อกกรอบนีออน + โบนัส EXP', milestoneExpBonus: 450 },
  { id: 'silver_trader', tierNumber: 3, nameEn: 'Silver Trader', nameTh: 'นักเทรดซิลเวอร์', minLevel: 20, maxLevel: 29, color: '#CBD5E1', secondaryColor: '#64748B', icon: '🥈', rewardSummary: 'ปลดล็อกกรอบข้อความพรีเมียม', milestoneExpBonus: 800 },
  { id: 'gold_investor', tierNumber: 4, nameEn: 'Gold Investor', nameTh: 'นักลงทุนทองคำ', minLevel: 30, maxLevel: 39, color: '#FFD700', secondaryColor: '#B45309', icon: '🥇', rewardSummary: 'ปลดล็อกกรอบหรูหรา + ฉายาการเงิน', milestoneExpBonus: 1200 },
  { id: 'platinum_boss', tierNumber: 5, nameEn: 'Platinum Boss', nameTh: 'บอสแพลทินัม', minLevel: 40, maxLevel: 49, color: '#38BDF8', secondaryColor: '#0284C7', icon: '💠', rewardSummary: 'ปลดล็อกกรอบไซไฟ + เอฟเฟกต์แชต', milestoneExpBonus: 1800 },
  { id: 'diamond_master', tierNumber: 6, nameEn: 'Diamond Master', nameTh: 'มาสเตอร์ไดมอนด์', minLevel: 50, maxLevel: 59, color: '#00F5FF', secondaryColor: '#6366F1', icon: '💎', rewardSummary: 'ปลดล็อกกรอบแฟนตาซี + ฉายาโบนัส', milestoneExpBonus: 2500 },
  { id: 'royal_magnate', tierNumber: 7, nameEn: 'Royal Magnate', nameTh: 'ราชาอสังหาฯ', minLevel: 60, maxLevel: 69, color: '#A855F7', secondaryColor: '#EC4899', icon: '⚜️', rewardSummary: 'ปลดล็อกกรอบราชวงศ์ + โครงการ VIP', milestoneExpBonus: 3500 },
  { id: 'elite_billionaire', tierNumber: 8, nameEn: 'Elite Billionaire', nameTh: 'มหาเศรษฐีพันล้าน', minLevel: 70, maxLevel: 79, color: '#F43F5E', secondaryColor: '#F59E0B', icon: '🏦', rewardSummary: 'ปลดล็อกเอฟเฟกต์ประกาศชัยชนะระดับสูง', milestoneExpBonus: 5000 },
  { id: 'legendary_tycoon', tierNumber: 9, nameEn: 'Legendary Tycoon', nameTh: 'เจ้าสัวระดับตำนาน', minLevel: 80, maxLevel: 89, color: '#FF28C8', secondaryColor: '#00F5FF', icon: '🔥', rewardSummary: 'ปลดล็อกกรอบตำนาน + ฉายา Legendary', milestoneExpBonus: 7500 },
  { id: 'ultimate_emperor', tierNumber: 10, nameEn: 'Ultimate Emperor', nameTh: 'จักรพรรดิธุรกิจสูงสุด', minLevel: 90, maxLevel: 99, color: '#FDE047', secondaryColor: '#C084FC', icon: '👑', rewardSummary: 'ปลดล็อกคอลเลกชันจักรพรรดิครบชุด', milestoneExpBonus: 12000 },
];

export const MAX_PLAYER_LEVEL = 99;

export function getExpRequiredForLevel(level: number): number {
  const lv = Math.max(1, Math.min(MAX_PLAYER_LEVEL, Math.floor(level)));
  if (lv <= 1) return 0;
  // Smooth RPG/competitive curve reaching ~580,000 EXP at Level 99
  return Math.round(450 * Math.pow(lv - 1, 1.56));
}

export function computeLevelProgressFromExp(totalExp: number): {
  level: number;
  currentLevelExp: number;
  nextLevelExpReq: number;
  expIntoLevel: number;
  expNeededForNext: number;
  progressPct: number;
  rank: RankTierDef;
} {
  const safeExp = Math.max(0, Math.floor(totalExp));
  let level = 1;
  for (let lv = 2; lv <= MAX_PLAYER_LEVEL; lv++) {
    if (safeExp >= getExpRequiredForLevel(lv)) {
      level = lv;
    } else {
      break;
    }
  }
  const currentLevelExp = getExpRequiredForLevel(level);
  const nextLevelExpReq = level >= MAX_PLAYER_LEVEL ? currentLevelExp : getExpRequiredForLevel(level + 1);
  const expIntoLevel = Math.max(0, safeExp - currentLevelExp);
  const expNeededForNext = Math.max(1, nextLevelExpReq - currentLevelExp);
  const progressPct = level >= MAX_PLAYER_LEVEL ? 100 : Math.min(100, Math.round((expIntoLevel / expNeededForNext) * 100));
  const rank = getRankTierForLevel(level);
  return { level, currentLevelExp, nextLevelExpReq, expIntoLevel, expNeededForNext, progressPct, rank };
}

export function getRankTierForLevel(level: number): RankTierDef {
  const lv = Math.max(1, Math.min(MAX_PLAYER_LEVEL, Math.floor(level)));
  return RANK_TIERS_10.find((r) => lv >= r.minLevel && lv <= r.maxLevel) || RANK_TIERS_10[0];
}

// ==========================================
// 30 PROFILE FRAMES (6 Categories x 5 Frames)
// ==========================================
export const PROFILE_FRAMES_30: ProfileFrameDef[] = [
  // Basic (1-5)
  { id: 'pf_basic_01', index: 1, nameEn: 'Obsidian Ring', nameTh: 'วงแหวนออบซิเดียน', category: 'Basic', rarity: 'common', shape: 'circle', pattern: 'clean', defaultPrimary: '#64748B', defaultSecondary: '#334155', defaultGlow: false, defaultAnimated: false, unlockType: 'free', unlockTarget: 0, unlockLabelTh: 'ปลดล็อกเริ่มต้น' },
  { id: 'pf_basic_02', index: 2, nameEn: 'Titanium Edge', nameTh: 'ขอบไทเทเนียม', category: 'Basic', rarity: 'common', shape: 'octagon', pattern: 'double_ring', defaultPrimary: '#94A3B8', defaultSecondary: '#38BDF8', defaultGlow: false, defaultAnimated: false, unlockType: 'free', unlockTarget: 0, unlockLabelTh: 'ปลดล็อกเริ่มต้น' },
  { id: 'pf_basic_03', index: 3, nameEn: 'Executive Cobalt', nameTh: 'โคบอลต์ผู้บริหาร', category: 'Basic', rarity: 'common', shape: 'hex', pattern: 'clean', defaultPrimary: '#3B82F6', defaultSecondary: '#1D4ED8', defaultGlow: true, defaultAnimated: false, unlockType: 'level', unlockTarget: 2, unlockLabelTh: 'ถึงเลเวล 2' },
  { id: 'pf_basic_04', index: 4, nameEn: 'Emerald Crest', nameTh: 'ตรามรกตธุรกิจ', category: 'Basic', rarity: 'uncommon', shape: 'shield', pattern: 'double_ring', defaultPrimary: '#10B981', defaultSecondary: '#059669', defaultGlow: true, defaultAnimated: false, unlockType: 'games', unlockTarget: 1, unlockLabelTh: 'เล่นครบ 1 แมตช์' },
  { id: 'pf_basic_05', index: 5, nameEn: 'Crimson Seal', nameTh: 'ตราประทับทับทิม', category: 'Basic', rarity: 'uncommon', shape: 'circle', pattern: 'double_ring', defaultPrimary: '#F43F5E', defaultSecondary: '#FB7185', defaultGlow: true, defaultAnimated: true, unlockType: 'level', unlockTarget: 5, unlockLabelTh: 'ถึงเลเวล 5' },

  // Neon (6-10)
  { id: 'pf_neon_01', index: 6, nameEn: 'Cyan Overdrive', nameTh: 'ไซอันโอเวอร์ไดรฟ์', category: 'Neon', rarity: 'uncommon', shape: 'hex', pattern: 'neon_pulse', defaultPrimary: '#00F5FF', defaultSecondary: '#176BFF', defaultGlow: true, defaultAnimated: true, unlockType: 'free', unlockTarget: 0, unlockLabelTh: 'ปลดล็อกเริ่มต้น' },
  { id: 'pf_neon_02', index: 7, nameEn: 'Hyper Magenta', nameTh: 'ไฮเปอร์มาเจนต้า', category: 'Neon', rarity: 'rare', shape: 'octagon', pattern: 'neon_pulse', defaultPrimary: '#FF28C8', defaultSecondary: '#A020F0', defaultGlow: true, defaultAnimated: true, unlockType: 'level', unlockTarget: 8, unlockLabelTh: 'ถึงเลเวล 8' },
  { id: 'pf_neon_03', index: 8, nameEn: 'Electric Voltage', nameTh: 'แรงดันไฟฟ้าสีน้ำเงิน', category: 'Neon', rarity: 'rare', shape: 'diamond', pattern: 'dashed_circuit', defaultPrimary: '#38BDF8', defaultSecondary: '#00F5FF', defaultGlow: true, defaultAnimated: true, unlockType: 'wins', unlockTarget: 1, unlockLabelTh: 'ชนะครบ 1 แมตช์' },
  { id: 'pf_neon_04', index: 9, nameEn: 'Tokyo Synthwave', nameTh: 'ซินธ์เวฟมหานคร', category: 'Neon', rarity: 'rare', shape: 'circle', pattern: 'plasma_orbit', defaultPrimary: '#FF28C8', defaultSecondary: '#00F5FF', defaultGlow: true, defaultAnimated: true, unlockType: 'level', unlockTarget: 12, unlockLabelTh: 'ถึงเลเวล 12' },
  { id: 'pf_neon_05', index: 10, nameEn: 'Laser Matrix', nameTh: 'เมทริกซ์เลเซอร์', category: 'Neon', rarity: 'epic', shape: 'hex', pattern: 'cyber_corner', defaultPrimary: '#22C55E', defaultSecondary: '#00F5FF', defaultGlow: true, defaultAnimated: true, unlockType: 'achievements', unlockTarget: 5, unlockLabelTh: 'ปลดล็อก 5 เหรียญความสำเร็จ' },

  // Luxury (11-15)
  { id: 'pf_luxury_01', index: 11, nameEn: 'Bullion Gold', nameTh: 'ทองคำแท่งบริสุทธิ์', category: 'Luxury', rarity: 'rare', shape: 'circle', pattern: 'crown_filigree', defaultPrimary: '#FFD700', defaultSecondary: '#F59E0B', defaultGlow: true, defaultAnimated: true, unlockType: 'free', unlockTarget: 0, unlockLabelTh: 'ปลดล็อกเริ่มต้น' },
  { id: 'pf_luxury_02', index: 12, nameEn: 'Champagne Penthouse', nameTh: 'เพนท์เฮาส์แชมเปญ', category: 'Luxury', rarity: 'rare', shape: 'octagon', pattern: 'double_ring', defaultPrimary: '#FDE68A', defaultSecondary: '#D97706', defaultGlow: true, defaultAnimated: true, unlockType: 'wealth', unlockTarget: 3_000_000, unlockLabelTh: 'ทรัพย์สินรวม ฿3M' },
  { id: 'pf_luxury_03', index: 13, nameEn: 'Rose Gold Couture', nameTh: 'โรสโกลด์กูตูร์', category: 'Luxury', rarity: 'epic', shape: 'crest', pattern: 'crown_filigree', defaultPrimary: '#FB7185', defaultSecondary: '#FFD700', defaultGlow: true, defaultAnimated: true, unlockType: 'level', unlockTarget: 20, unlockLabelTh: 'ถึงเลเวล 20' },
  { id: 'pf_luxury_04', index: 14, nameEn: 'Black Diamond Vault', nameTh: 'นิรภัยเพชรดำ', category: 'Luxury', rarity: 'epic', shape: 'diamond', pattern: 'crown_filigree', defaultPrimary: '#E2E8F0', defaultSecondary: '#6366F1', defaultGlow: true, defaultAnimated: true, unlockType: 'wealth', unlockTarget: 10_000_000, unlockLabelTh: 'ทรัพย์สินรวม ฿10M' },
  { id: 'pf_luxury_05', index: 15, nameEn: 'Monaco Sovereign', nameTh: 'ราชาแห่งโมนาโก', category: 'Luxury', rarity: 'legendary', shape: 'crest', pattern: 'imperial_wings', defaultPrimary: '#FFD700', defaultSecondary: '#FF28C8', defaultGlow: true, defaultAnimated: true, unlockType: 'wins', unlockTarget: 5, unlockLabelTh: 'ชนะครบ 5 แมตช์' },

  // Sci-Fi (16-20)
  { id: 'pf_scifi_01', index: 16, nameEn: 'Holo Scanner', nameTh: 'สแกนเนอร์โฮโลแกรม', category: 'Sci-Fi', rarity: 'rare', shape: 'hex', pattern: 'cyber_corner', defaultPrimary: '#00F5FF', defaultSecondary: '#818CF8', defaultGlow: true, defaultAnimated: true, unlockType: 'free', unlockTarget: 0, unlockLabelTh: 'ปลดล็อกเริ่มต้น' },
  { id: 'pf_scifi_02', index: 17, nameEn: 'Quantum Reactor', nameTh: 'เตาปฏิกรณ์ควอนตัม', category: 'Sci-Fi', rarity: 'epic', shape: 'circle', pattern: 'plasma_orbit', defaultPrimary: '#38BDF8', defaultSecondary: '#A855F7', defaultGlow: true, defaultAnimated: true, unlockType: 'level', unlockTarget: 25, unlockLabelTh: 'ถึงเลเวล 25' },
  { id: 'pf_scifi_03', index: 18, nameEn: 'Orbital AI Core', nameTh: 'แกนกลาง AI วงโคจร', category: 'Sci-Fi', rarity: 'epic', shape: 'octagon', pattern: 'dashed_circuit', defaultPrimary: '#2DD4BF', defaultSecondary: '#3B82F6', defaultGlow: true, defaultAnimated: true, unlockType: 'games', unlockTarget: 8, unlockLabelTh: 'เล่นครบ 8 แมตช์' },
  { id: 'pf_scifi_04', index: 19, nameEn: 'Hyperdrive Singularity', nameTh: 'ไฮเปอร์ไดรฟ์เอกภพ', category: 'Sci-Fi', rarity: 'legendary', shape: 'hex', pattern: 'plasma_orbit', defaultPrimary: '#818CF8', defaultSecondary: '#FF28C8', defaultGlow: true, defaultAnimated: true, unlockType: 'level', unlockTarget: 40, unlockLabelTh: 'ถึงเลเวล 40' },
  { id: 'pf_scifi_05', index: 20, nameEn: 'Chronos Telemetry', nameTh: 'โครนอสเทเลเมทรี', category: 'Sci-Fi', rarity: 'legendary', shape: 'shield', pattern: 'cyber_corner', defaultPrimary: '#00F5FF', defaultSecondary: '#FFD700', defaultGlow: true, defaultAnimated: true, unlockType: 'achievements', unlockTarget: 15, unlockLabelTh: 'ปลดล็อก 15 เหรียญ' },

  // Fantasy (21-25)
  { id: 'pf_fantasy_01', index: 21, nameEn: 'Arcane Sigil', nameTh: 'ตราเวทย์อาร์เคน', category: 'Fantasy', rarity: 'rare', shape: 'circle', pattern: 'arcane_runes', defaultPrimary: '#C084FC', defaultSecondary: '#6366F1', defaultGlow: true, defaultAnimated: true, unlockType: 'level', unlockTarget: 15, unlockLabelTh: 'ถึงเลเวล 15' },
  { id: 'pf_fantasy_02', index: 22, nameEn: 'Dragonfire Crest', nameTh: 'ตราเพลิงมังกรทอง', category: 'Fantasy', rarity: 'epic', shape: 'shield', pattern: 'imperial_wings', defaultPrimary: '#F97316', defaultSecondary: '#FFD700', defaultGlow: true, defaultAnimated: true, unlockType: 'wins', unlockTarget: 3, unlockLabelTh: 'ชนะครบ 3 แมตช์' },
  { id: 'pf_fantasy_03', index: 23, nameEn: 'Moonlit Elf Halo', nameTh: 'รัศมีจันทราเอลฟ์', category: 'Fantasy', rarity: 'epic', shape: 'crest', pattern: 'celestial_halo', defaultPrimary: '#38BDF8', defaultSecondary: '#E879F9', defaultGlow: true, defaultAnimated: true, unlockType: 'level', unlockTarget: 30, unlockLabelTh: 'ถึงเลเวล 30' },
  { id: 'pf_fantasy_04', index: 24, nameEn: 'Phoenix Ascension', nameTh: 'ฟีนิกซ์จุติ', category: 'Fantasy', rarity: 'legendary', shape: 'diamond', pattern: 'imperial_wings', defaultPrimary: '#FB7185', defaultSecondary: '#FDE047', defaultGlow: true, defaultAnimated: true, unlockType: 'wealth', unlockTarget: 25_000_000, unlockLabelTh: 'ทรัพย์สินรวม ฿25M' },
  { id: 'pf_fantasy_05', index: 25, nameEn: 'Astral Sovereign', nameTh: 'เจ้าแห่งดวงดาว', category: 'Fantasy', rarity: 'legendary', shape: 'circle', pattern: 'celestial_halo', defaultPrimary: '#A855F7', defaultSecondary: '#00F5FF', defaultGlow: true, defaultAnimated: true, unlockType: 'level', unlockTarget: 50, unlockLabelTh: 'ถึงเลเวล 50' },

  // Legendary (26-30)
  { id: 'pf_legend_01', index: 26, nameEn: 'Grand Mogul Crown', nameTh: 'มงกุฎมหาเจ้าสัว', category: 'Legendary', rarity: 'legendary', shape: 'crest', pattern: 'crown_filigree', defaultPrimary: '#FFD700', defaultSecondary: '#00F5FF', defaultGlow: true, defaultAnimated: true, unlockType: 'level', unlockTarget: 60, unlockLabelTh: 'ถึงเลเวล 60' },
  { id: 'pf_legend_02', index: 27, nameEn: 'Cosmic Billionaire', nameTh: 'มหาเศรษฐีจักรวาล', category: 'Legendary', rarity: 'legendary', shape: 'hex', pattern: 'celestial_halo', defaultPrimary: '#FF28C8', defaultSecondary: '#FFD700', defaultGlow: true, defaultAnimated: true, unlockType: 'wins', unlockTarget: 10, unlockLabelTh: 'ชนะครบ 10 แมตช์' },
  { id: 'pf_legend_03', index: 28, nameEn: 'Imperial Prism', nameTh: 'ปริซึมจักรพรรดิ', category: 'Legendary', rarity: 'mythic', shape: 'octagon', pattern: 'imperial_wings', defaultPrimary: '#00F5FF', defaultSecondary: '#FF28C8', defaultGlow: true, defaultAnimated: true, unlockType: 'achievements', unlockTarget: 30, unlockLabelTh: 'ปลดล็อก 30 เหรียญ' },
  { id: 'pf_legend_04', index: 29, nameEn: 'Eternal Metropolis', nameTh: 'มหานครนิรันดร์', category: 'Legendary', rarity: 'mythic', shape: 'shield', pattern: 'celestial_halo', defaultPrimary: '#FDE047', defaultSecondary: '#A855F7', defaultGlow: true, defaultAnimated: true, unlockType: 'level', unlockTarget: 80, unlockLabelTh: 'ถึงเลเวล 80' },
  { id: 'pf_legend_05', index: 30, nameEn: 'Ultimate Emperor Aura', nameTh: 'รัศมีจักรพรรดิสูงสุด', category: 'Legendary', rarity: 'mythic', shape: 'crest', pattern: 'celestial_halo', defaultPrimary: '#FFD700', defaultSecondary: '#00F5FF', defaultGlow: true, defaultAnimated: true, unlockType: 'level', unlockTarget: 90, unlockLabelTh: 'ถึงเลเวล 90 (Ultimate Emperor)' },
];

// ==========================================
// 30 MESSAGE FRAMES (6 Categories x 5 Frames)
// ==========================================
export const MESSAGE_FRAMES_30: MessageFrameDef[] = [
  // Basic (1-5)
  { id: 'mf_basic_01', index: 1, nameEn: 'Slate Glass', nameTh: 'กระจกสเลตเรียบหรู', category: 'Basic', rarity: 'common', styleVariant: 'glass', victoryStyle: 'classic', defaultBgColor: '#0F172A', defaultBorderColor: '#475569', defaultTextColor: '#F8FAFC', defaultOpacity: 0.88, defaultAnimated: false, defaultNeonIntensity: 15, unlockType: 'free', unlockTarget: 0, unlockLabelTh: 'ปลดล็อกเริ่มต้น' },
  { id: 'mf_basic_02', index: 2, nameEn: 'Cobalt Brief', nameTh: 'กล่องโคบอลต์ธุรกิจ', category: 'Basic', rarity: 'common', styleVariant: 'glass', victoryStyle: 'classic', defaultBgColor: '#0B1A3A', defaultBorderColor: '#3B82F6', defaultTextColor: '#EFF6FF', defaultOpacity: 0.9, defaultAnimated: false, defaultNeonIntensity: 25, unlockType: 'free', unlockTarget: 0, unlockLabelTh: 'ปลดล็อกเริ่มต้น' },
  { id: 'mf_basic_03', index: 3, nameEn: 'Emerald Ticker', nameTh: 'แถบมรกตตลาดหุ้น', category: 'Basic', rarity: 'common', styleVariant: 'glass', victoryStyle: 'spotlight', defaultBgColor: '#07221B', defaultBorderColor: '#10B981', defaultTextColor: '#ECFDF5', defaultOpacity: 0.9, defaultAnimated: false, defaultNeonIntensity: 30, unlockType: 'level', unlockTarget: 3, unlockLabelTh: 'ถึงเลเวล 3' },
  { id: 'mf_basic_04', index: 4, nameEn: 'Amethyst Note', nameTh: 'การ์ดอเมทิสต์', category: 'Basic', rarity: 'uncommon', styleVariant: 'glass', victoryStyle: 'spotlight', defaultBgColor: '#1D1036', defaultBorderColor: '#A855F7', defaultTextColor: '#FAF5FF', defaultOpacity: 0.88, defaultAnimated: false, defaultNeonIntensity: 35, unlockType: 'games', unlockTarget: 2, unlockLabelTh: 'เล่นครบ 2 แมตช์' },
  { id: 'mf_basic_05', index: 5, nameEn: 'Crimson Alert', nameTh: 'แถบแจ้งเตือนทับทิม', category: 'Basic', rarity: 'uncommon', styleVariant: 'neon_edge', victoryStyle: 'spotlight', defaultBgColor: '#290D19', defaultBorderColor: '#F43F5E', defaultTextColor: '#FFF1F2', defaultOpacity: 0.9, defaultAnimated: true, defaultNeonIntensity: 45, unlockType: 'level', unlockTarget: 6, unlockLabelTh: 'ถึงเลเวล 6' },

  // Neon (6-10)
  { id: 'mf_neon_01', index: 6, nameEn: 'Neon Cyan Stream', nameTh: 'สตรีมนีออนไซอัน', category: 'Neon', rarity: 'uncommon', styleVariant: 'neon_edge', victoryStyle: 'cyber_burst', defaultBgColor: '#071B2F', defaultBorderColor: '#00F5FF', defaultTextColor: '#E0F2FE', defaultOpacity: 0.86, defaultAnimated: true, defaultNeonIntensity: 70, unlockType: 'free', unlockTarget: 0, unlockLabelTh: 'ปลดล็อกเริ่มต้น' },
  { id: 'mf_neon_02', index: 7, nameEn: 'Hot Magenta Pulse', nameTh: 'คลื่นมาเจนต้าเรืองแสง', category: 'Neon', rarity: 'rare', styleVariant: 'neon_edge', victoryStyle: 'cyber_burst', defaultBgColor: '#25092A', defaultBorderColor: '#FF28C8', defaultTextColor: '#FDF2F8', defaultOpacity: 0.86, defaultAnimated: true, defaultNeonIntensity: 78, unlockType: 'level', unlockTarget: 10, unlockLabelTh: 'ถึงเลเวล 10' },
  { id: 'mf_neon_03', index: 8, nameEn: 'Electric Skyline', nameTh: 'เส้นขอบฟ้าไฟฟ้า', category: 'Neon', rarity: 'rare', styleVariant: 'cyber_holo', victoryStyle: 'cyber_burst', defaultBgColor: '#0A1638', defaultBorderColor: '#176BFF', defaultTextColor: '#E0F2FE', defaultOpacity: 0.85, defaultAnimated: true, defaultNeonIntensity: 75, unlockType: 'wins', unlockTarget: 1, unlockLabelTh: 'ชนะครบ 1 แมตช์' },
  { id: 'mf_neon_04', index: 9, nameEn: 'Acid Mint Cyber', nameTh: 'ไซเบอร์เขียวมินต์', category: 'Neon', rarity: 'rare', styleVariant: 'neon_edge', victoryStyle: 'cyber_burst', defaultBgColor: '#05241D', defaultBorderColor: '#00FF9D', defaultTextColor: '#ECFDF5', defaultOpacity: 0.84, defaultAnimated: true, defaultNeonIntensity: 80, unlockType: 'level', unlockTarget: 14, unlockLabelTh: 'ถึงเลเวล 14' },
  { id: 'mf_neon_05', index: 10, nameEn: 'Vaporwave Horizon', nameTh: 'ขอบฟ้าเวเปอร์เวฟ', category: 'Neon', rarity: 'epic', styleVariant: 'cyber_holo', victoryStyle: 'cosmic_nova', defaultBgColor: '#1B0D33', defaultBorderColor: '#FF28C8', defaultTextColor: '#F0FDFA', defaultOpacity: 0.84, defaultAnimated: true, defaultNeonIntensity: 88, unlockType: 'achievements', unlockTarget: 6, unlockLabelTh: 'ปลดล็อก 6 เหรียญ' },

  // Luxury (11-15)
  { id: 'mf_luxury_01', index: 11, nameEn: '24K Gold Foil', nameTh: 'ฟอยล์ทองคำ 24K', category: 'Luxury', rarity: 'rare', styleVariant: 'luxury_gold', victoryStyle: 'royal_fanfare', defaultBgColor: '#1C1508', defaultBorderColor: '#FFD700', defaultTextColor: '#FEF9C3', defaultOpacity: 0.92, defaultAnimated: true, defaultNeonIntensity: 68, unlockType: 'free', unlockTarget: 0, unlockLabelTh: 'ปลดล็อกเริ่มต้น' },
  { id: 'mf_luxury_02', index: 12, nameEn: 'Velvet Penthouse', nameTh: 'กำมะหยี่เพนท์เฮาส์', category: 'Luxury', rarity: 'rare', styleVariant: 'luxury_gold', victoryStyle: 'royal_fanfare', defaultBgColor: '#1E0E24', defaultBorderColor: '#F59E0B', defaultTextColor: '#FEF3C7', defaultOpacity: 0.92, defaultAnimated: false, defaultNeonIntensity: 55, unlockType: 'wealth', unlockTarget: 4_000_000, unlockLabelTh: 'ทรัพย์สินรวม ฿4M' },
  { id: 'mf_luxury_03', index: 13, nameEn: 'Diamond Lounge', nameTh: 'เลานจ์เพชรแท้', category: 'Luxury', rarity: 'epic', styleVariant: 'luxury_gold', victoryStyle: 'royal_fanfare', defaultBgColor: '#0E172A', defaultBorderColor: '#E2E8F0', defaultTextColor: '#FFFFFF', defaultOpacity: 0.88, defaultAnimated: true, defaultNeonIntensity: 72, unlockType: 'level', unlockTarget: 22, unlockLabelTh: 'ถึงเลเวล 22' },
  { id: 'mf_luxury_04', index: 14, nameEn: 'Platinum Executive', nameTh: 'แพลทินัมผู้บริหาร', category: 'Luxury', rarity: 'epic', styleVariant: 'luxury_gold', victoryStyle: 'royal_fanfare', defaultBgColor: '#0C1B2E', defaultBorderColor: '#38BDF8', defaultTextColor: '#F0F9FF', defaultOpacity: 0.9, defaultAnimated: true, defaultNeonIntensity: 76, unlockType: 'wealth', unlockTarget: 12_000_000, unlockLabelTh: 'ทรัพย์สินรวม ฿12M' },
  { id: 'mf_luxury_05', index: 15, nameEn: 'Billionaire Gala', nameTh: 'กาล่ามหาเศรษฐี', category: 'Luxury', rarity: 'legendary', styleVariant: 'imperial_banner', victoryStyle: 'royal_fanfare', defaultBgColor: '#1F1209', defaultBorderColor: '#FDE047', defaultTextColor: '#FEF08A', defaultOpacity: 0.94, defaultAnimated: true, defaultNeonIntensity: 85, unlockType: 'wins', unlockTarget: 6, unlockLabelTh: 'ชนะครบ 6 แมตช์' },

  // Sci-Fi (16-20)
  { id: 'mf_scifi_01', index: 16, nameEn: 'Holo Terminal', nameTh: 'เทอร์มินัลโฮโลแกรม', category: 'Sci-Fi', rarity: 'rare', styleVariant: 'cyber_holo', victoryStyle: 'cyber_burst', defaultBgColor: '#05192B', defaultBorderColor: '#00F5FF', defaultTextColor: '#CCFBF1', defaultOpacity: 0.82, defaultAnimated: true, defaultNeonIntensity: 75, unlockType: 'free', unlockTarget: 0, unlockLabelTh: 'ปลดล็อกเริ่มต้น' },
  { id: 'mf_scifi_02', index: 17, nameEn: 'Neural Link', nameTh: 'ลิงก์ประสาทเทียม', category: 'Sci-Fi', rarity: 'epic', styleVariant: 'cyber_holo', victoryStyle: 'cyber_burst', defaultBgColor: '#12123A', defaultBorderColor: '#818CF8', defaultTextColor: '#E0E7FF', defaultOpacity: 0.84, defaultAnimated: true, defaultNeonIntensity: 82, unlockType: 'level', unlockTarget: 28, unlockLabelTh: 'ถึงเลเวล 28' },
  { id: 'mf_scifi_03', index: 18, nameEn: 'Quantum Feed', nameTh: 'ฟีดข้อมูลควอนตัม', category: 'Sci-Fi', rarity: 'epic', styleVariant: 'cyber_holo', victoryStyle: 'cyber_burst', defaultBgColor: '#06202A', defaultBorderColor: '#2DD4BF', defaultTextColor: '#F0FDFA', defaultOpacity: 0.83, defaultAnimated: true, defaultNeonIntensity: 84, unlockType: 'games', unlockTarget: 10, unlockLabelTh: 'เล่นครบ 10 แมตช์' },
  { id: 'mf_scifi_04', index: 19, nameEn: 'Starship Bridge', nameTh: 'สะพานเดินเรืออวกาศ', category: 'Sci-Fi', rarity: 'legendary', styleVariant: 'cyber_holo', victoryStyle: 'cosmic_nova', defaultBgColor: '#091536', defaultBorderColor: '#38BDF8', defaultTextColor: '#E0F2FE', defaultOpacity: 0.85, defaultAnimated: true, defaultNeonIntensity: 90, unlockType: 'level', unlockTarget: 45, unlockLabelTh: 'ถึงเลเวล 45' },
  { id: 'mf_scifi_05', index: 20, nameEn: 'Singularity HUD', nameTh: 'หน้าจอซิงกูลาริตี้', category: 'Sci-Fi', rarity: 'legendary', styleVariant: 'imperial_banner', victoryStyle: 'cosmic_nova', defaultBgColor: '#140B2E', defaultBorderColor: '#C084FC', defaultTextColor: '#F3E8FF', defaultOpacity: 0.86, defaultAnimated: true, defaultNeonIntensity: 92, unlockType: 'achievements', unlockTarget: 18, unlockLabelTh: 'ปลดล็อก 18 เหรียญ' },

  // Fantasy (21-25)
  { id: 'mf_fantasy_01', index: 21, nameEn: 'Runic Scroll', nameTh: 'คัมภีร์รูนเรืองแสง', category: 'Fantasy', rarity: 'rare', styleVariant: 'arcane_aura', victoryStyle: 'spotlight', defaultBgColor: '#1B1035', defaultBorderColor: '#C084FC', defaultTextColor: '#FAF5FF', defaultOpacity: 0.88, defaultAnimated: true, defaultNeonIntensity: 68, unlockType: 'level', unlockTarget: 18, unlockLabelTh: 'ถึงเลเวล 18' },
  { id: 'mf_fantasy_02', index: 22, nameEn: 'Dragon Scale', nameTh: 'เกล็ดมังกรเพลิง', category: 'Fantasy', rarity: 'epic', styleVariant: 'arcane_aura', victoryStyle: 'royal_fanfare', defaultBgColor: '#2B1108', defaultBorderColor: '#F97316', defaultTextColor: '#FFEDD5', defaultOpacity: 0.9, defaultAnimated: true, defaultNeonIntensity: 78, unlockType: 'wins', unlockTarget: 4, unlockLabelTh: 'ชนะครบ 4 แมตช์' },
  { id: 'mf_fantasy_03', index: 23, nameEn: 'Celestial Veil', nameTh: 'ม่านดาราจักร', category: 'Fantasy', rarity: 'epic', styleVariant: 'arcane_aura', victoryStyle: 'cosmic_nova', defaultBgColor: '#10143B', defaultBorderColor: '#60A5FA', defaultTextColor: '#EFF6FF', defaultOpacity: 0.86, defaultAnimated: true, defaultNeonIntensity: 82, unlockType: 'level', unlockTarget: 35, unlockLabelTh: 'ถึงเลเวล 35' },
  { id: 'mf_fantasy_04', index: 24, nameEn: 'Phoenix Feather', nameTh: 'ขนนกฟีนิกซ์ทอง', category: 'Fantasy', rarity: 'legendary', styleVariant: 'arcane_aura', victoryStyle: 'royal_fanfare', defaultBgColor: '#2A0D1C', defaultBorderColor: '#FB7185', defaultTextColor: '#FFF1F2', defaultOpacity: 0.9, defaultAnimated: true, defaultNeonIntensity: 86, unlockType: 'wealth', unlockTarget: 30_000_000, unlockLabelTh: 'ทรัพย์สินรวม ฿30M' },
  { id: 'mf_fantasy_05', index: 25, nameEn: 'Mythic Sanctuary', nameTh: 'วิหารเทพนิยาย', category: 'Fantasy', rarity: 'legendary', styleVariant: 'imperial_banner', victoryStyle: 'cosmic_nova', defaultBgColor: '#170E36', defaultBorderColor: '#E879F9', defaultTextColor: '#FDF4FF', defaultOpacity: 0.88, defaultAnimated: true, defaultNeonIntensity: 90, unlockType: 'level', unlockTarget: 55, unlockLabelTh: 'ถึงเลเวล 55' },

  // Legendary (26-30)
  { id: 'mf_legend_01', index: 26, nameEn: 'Golden Proclamation', nameTh: 'ประกาศิตทองคำ', category: 'Legendary', rarity: 'legendary', styleVariant: 'imperial_banner', victoryStyle: 'royal_fanfare', defaultBgColor: '#1C1406', defaultBorderColor: '#FFD700', defaultTextColor: '#FEF9C3', defaultOpacity: 0.92, defaultAnimated: true, defaultNeonIntensity: 90, unlockType: 'level', unlockTarget: 65, unlockLabelTh: 'ถึงเลเวล 65' },
  { id: 'mf_legend_02', index: 27, nameEn: 'Neon Sovereign Banner', nameTh: 'ธงราชานีออน', category: 'Legendary', rarity: 'legendary', styleVariant: 'imperial_banner', victoryStyle: 'cyber_burst', defaultBgColor: '#0A1336', defaultBorderColor: '#00F5FF', defaultTextColor: '#ECFEFF', defaultOpacity: 0.88, defaultAnimated: true, defaultNeonIntensity: 94, unlockType: 'wins', unlockTarget: 12, unlockLabelTh: 'ชนะครบ 12 แมตช์' },
  { id: 'mf_legend_03', index: 28, nameEn: 'Prism Victory Ribbon', nameTh: 'ริบบิ้นชัยชนะปริซึม', category: 'Legendary', rarity: 'mythic', styleVariant: 'imperial_banner', victoryStyle: 'cosmic_nova', defaultBgColor: '#1C0D38', defaultBorderColor: '#FF28C8', defaultTextColor: '#FFFFFF', defaultOpacity: 0.9, defaultAnimated: true, defaultNeonIntensity: 96, unlockType: 'achievements', unlockTarget: 35, unlockLabelTh: 'ปลดล็อก 35 เหรียญ' },
  { id: 'mf_legend_04', index: 29, nameEn: 'Metropolis Monarch', nameTh: 'จอมราชันย์มหานคร', category: 'Legendary', rarity: 'mythic', styleVariant: 'imperial_banner', victoryStyle: 'royal_fanfare', defaultBgColor: '#18112E', defaultBorderColor: '#FDE047', defaultTextColor: '#FEFCE8', defaultOpacity: 0.92, defaultAnimated: true, defaultNeonIntensity: 98, unlockType: 'level', unlockTarget: 82, unlockLabelTh: 'ถึงเลเวล 82' },
  { id: 'mf_legend_05', index: 30, nameEn: 'Emperor Decree', nameTh: 'ราชโองการจักรพรรดิสูงสุด', category: 'Legendary', rarity: 'mythic', styleVariant: 'imperial_banner', victoryStyle: 'cosmic_nova', defaultBgColor: '#140E28', defaultBorderColor: '#FFD700', defaultTextColor: '#FFFFFF', defaultOpacity: 0.94, defaultAnimated: true, defaultNeonIntensity: 100, unlockType: 'level', unlockTarget: 95, unlockLabelTh: 'ถึงเลเวล 95 (Ultimate Emperor)' },
];

// ==========================================
// 40 UNLOCKABLE TITLES WITH BALANCED BONUSES
// ==========================================
export const PLAYER_TITLES_40: PlayerTitleDef[] = [
  // Tier 1: Starter & Gold Earning (+1% to +5%)
  { id: 'title_01', index: 1, nameTh: 'ผู้ก่อตั้งหน้าใหม่', nameEn: 'Metropolis Founder', descriptionTh: 'ฉายาเริ่มต้นสำหรับผู้บริหารหน้าใหม่ในมหานครนีออน', rarity: 'common', unlockMetric: 'free', unlockTarget: 0, unlockConditionTh: 'ปลดล็อกเริ่มต้น', bonuses: [{ type: 'exp_bonus', valuePct: 1, labelTh: '+1% EXP' }] },
  { id: 'title_02', index: 2, nameTh: 'นักสะสมเหรียญทอง', nameEn: 'Gold Collector', descriptionTh: 'เพิ่มรายได้ทองและผลตอบแทนเงินสดเล็กน้อยอย่างสม่ำเสมอ', rarity: 'common', unlockMetric: 'free', unlockTarget: 0, unlockConditionTh: 'ปลดล็อกเริ่มต้น', bonuses: [{ type: 'gold_earning', valuePct: 1, labelTh: '+1% รายได้ทอง' }] },
  { id: 'title_03', index: 3, nameTh: 'ผู้กล้าทอยเต๋า', nameEn: 'Lucky Roller', descriptionTh: 'เสริมโอกาสทอยลูกเต๋าดับเบิ้ลอย่างยุติธรรม', rarity: 'common', unlockMetric: 'free', unlockTarget: 0, unlockConditionTh: 'ปลดล็อกเริ่มต้น', bonuses: [{ type: 'dice_double_mod', valuePct: 10, labelTh: '+10% โอกาสเต๋าดับเบิ้ล' }] },
  { id: 'title_04', index: 4, nameTh: 'นักลงทุนตลาดหุ้น', nameEn: 'Market Entrant', descriptionTh: 'ลดต้นทุนค่าธรรมเนียมและราคาซื้อหุ้นในตลาดหลักทรัพย์', rarity: 'common', unlockMetric: 'free', unlockTarget: 0, unlockConditionTh: 'ปลดล็อกเริ่มต้น', bonuses: [{ type: 'stock_discount', valuePct: 1, labelTh: 'ส่วนลดซื้อหุ้น 1%' }] },
  { id: 'title_05', index: 5, nameTh: 'พ่อค้าสายฟ้า', nameEn: 'Swift Merchant', descriptionTh: 'เดินเกมธุรกิจรวดเร็วและเก็บประสบการณ์ไวขึ้น', rarity: 'common', unlockMetric: 'totalGames', unlockTarget: 1, unlockConditionTh: 'เล่นครบ 1 แมตช์', bonuses: [{ type: 'exp_bonus', valuePct: 2, labelTh: '+2% EXP' }] },
  { id: 'title_06', index: 6, nameTh: 'นายหน้ามือทอง', nameEn: 'Golden Broker', descriptionTh: 'เพิ่มกระแสเงินสดจากการบริหารทรัพย์สินในเกม', rarity: 'uncommon', unlockMetric: 'level', unlockTarget: 5, unlockConditionTh: 'ถึงเลเวล 5', bonuses: [{ type: 'gold_earning', valuePct: 2, labelTh: '+2% รายได้ทอง' }] },
  { id: 'title_07', index: 7, nameTh: 'นักเทรดหน้าจอ', nameEn: 'Floor Trader', descriptionTh: 'เข้าซื้อหุ้นได้ในราคาที่คุ้มค่ากว่าตลาดทั่วไป', rarity: 'uncommon', unlockMetric: 'stockTrades', unlockTarget: 5, unlockConditionTh: 'ซื้อขายหุ้นครบ 5 ครั้ง', bonuses: [{ type: 'stock_discount', valuePct: 2, labelTh: 'ส่วนลดซื้อหุ้น 2%' }] },
  { id: 'title_08', index: 8, nameTh: 'เจ้าพ่อเต๋าคู่', nameEn: 'Double Striker', descriptionTh: 'เพิ่มสัมประสิทธิ์การทอยลูกเต๋าหน้าเหมือนกัน', rarity: 'uncommon', unlockMetric: 'doubleRolls', unlockTarget: 5, unlockConditionTh: 'ทอยดับเบิ้ลครบ 5 ครั้ง', bonuses: [{ type: 'dice_double_mod', valuePct: 12, labelTh: '+12% โอกาสเต๋าดับเบิ้ล' }] },
  { id: 'title_09', index: 9, nameTh: 'ผู้พิชิตชัยแรก', nameEn: 'First Victor', descriptionTh: 'เกียรติยศของเจ้าสัวที่คว้าชัยชนะแมตช์แรกได้สำเร็จ', rarity: 'uncommon', unlockMetric: 'wins', unlockTarget: 1, unlockConditionTh: 'ชนะครบ 1 แมตช์', bonuses: [{ type: 'gold_earning', valuePct: 2, labelTh: '+2% รายได้ทอง' }, { type: 'exp_bonus', valuePct: 1, labelTh: '+1% EXP' }] },
  { id: 'title_10', index: 10, nameTh: 'เจ้าสัวบรอนซ์', nameEn: 'Bronze Magnate', descriptionTh: 'ก้าวเข้าสู่แรงก์บรอนซ์พร้อมความสามารถรอบด้าน', rarity: 'uncommon', unlockMetric: 'level', unlockTarget: 10, unlockConditionTh: 'ถึงเลเวล 10', bonuses: [{ type: 'exp_bonus', valuePct: 2, labelTh: '+2% EXP' }, { type: 'gold_earning', valuePct: 1, labelTh: '+1% รายได้ทอง' }] },

  // Tier 2: Rare Titles (11-22)
  { id: 'title_11', index: 11, nameTh: 'นักปั่นกระแสเงินสด', nameEn: 'Cashflow Architect', descriptionTh: 'ออกแบบโครงสร้างรายได้ให้เติบโตทุกตาเดิน', rarity: 'rare', unlockMetric: 'totalWealth', unlockTarget: 5_000_000, unlockConditionTh: 'ทรัพย์สินสะสมครบ ฿5M', bonuses: [{ type: 'gold_earning', valuePct: 3, labelTh: '+3% รายได้ทอง' }] },
  { id: 'title_12', index: 12, nameTh: 'ฉลามตลาดหลักทรัพย์', nameEn: 'Equity Shark', descriptionTh: 'จมูกไวต่อหุ้นราคาถูก ลดต้นทุนพอร์ตหุ้นอย่างมีนัยสำคัญ', rarity: 'rare', unlockMetric: 'stockTrades', unlockTarget: 20, unlockConditionTh: 'ซื้อขายหุ้นครบ 20 ครั้ง', bonuses: [{ type: 'stock_discount', valuePct: 3, labelTh: 'ส่วนลดซื้อหุ้น 3%' }] },
  { id: 'title_13', index: 13, nameTh: 'หัตถ์เทวะลูกเต๋า', nameEn: 'Dice Virtuoso', descriptionTh: 'ควบคุมจังหวะลูกเต๋าได้อย่างแม่นยำตามกติกา', rarity: 'rare', unlockMetric: 'diceRolls', unlockTarget: 50, unlockConditionTh: 'ทอยลูกเต๋าครบ 50 ครั้ง', bonuses: [{ type: 'dice_double_mod', valuePct: 15, labelTh: '+15% โอกาสเต๋าดับเบิ้ล' }] },
  { id: 'title_14', index: 14, nameTh: 'นักล่าความสำเร็จ', nameEn: 'Trophy Seeker', descriptionTh: 'สะสมเกียรติยศเพื่อเร่งการอัปเลเวลเจ้าสัว', rarity: 'rare', unlockMetric: 'achievementsCount', unlockTarget: 5, unlockConditionTh: 'ปลดล็อก 5 เหรียญความสำเร็จ', bonuses: [{ type: 'exp_bonus', valuePct: 3, labelTh: '+3% EXP' }] },
  { id: 'title_15', index: 15, nameTh: 'เจ้าสัวสามสมัย', nameEn: 'Hat-Trick Tycoon', descriptionTh: 'พิสูจน์ฝีมือด้วยการคว้าแชมป์ครบ 3 แมตช์', rarity: 'rare', unlockMetric: 'wins', unlockTarget: 3, unlockConditionTh: 'ชนะครบ 3 แมตช์', bonuses: [{ type: 'gold_earning', valuePct: 2, labelTh: '+2% รายได้ทอง' }, { type: 'dice_double_mod', valuePct: 12, labelTh: '+12% โอกาสเต๋าดับเบิ้ล' }] },
  { id: 'title_16', index: 16, nameTh: 'ผู้บริหารซิลเวอร์', nameEn: 'Silver Strategist', descriptionTh: 'กลยุทธ์เฉียบคมในระดับ Silver Trader', rarity: 'rare', unlockMetric: 'level', unlockTarget: 20, unlockConditionTh: 'ถึงเลเวล 20', bonuses: [{ type: 'stock_discount', valuePct: 2, labelTh: 'ส่วนลดซื้อหุ้น 2%' }, { type: 'exp_bonus', valuePct: 2, labelTh: '+2% EXP' }] },
  { id: 'title_17', index: 17, nameTh: 'นักเจรจาพันล้าน', nameEn: 'Deal Closer', descriptionTh: 'ปิดดีลอสังหาฯ และหุ้นได้อย่างได้เปรียบ', rarity: 'rare', unlockMetric: 'totalGames', unlockTarget: 10, unlockConditionTh: 'เล่นครบ 10 แมตช์', bonuses: [{ type: 'gold_earning', valuePct: 3, labelTh: '+3% รายได้ทอง' }] },
  { id: 'title_18', index: 18, nameTh: 'เซียนดับเบิ้ล', nameEn: 'Twin Roll Master', descriptionTh: 'เพิ่มโอกาสทอยออกเลขคู่เพื่อรับสิทธิ์เดินซ้ำ', rarity: 'rare', unlockMetric: 'doubleRolls', unlockTarget: 20, unlockConditionTh: 'ทอยดับเบิ้ลครบ 20 ครั้ง', bonuses: [{ type: 'dice_double_mod', valuePct: 18, labelTh: '+18% โอกาสเต๋าดับเบิ้ล' }] },
  { id: 'title_19', index: 19, nameTh: 'นักวิเคราะห์วอลล์สตรีท', nameEn: 'Neon Analyst', descriptionTh: 'คาดการณ์แนวโน้มหุ้นได้อย่างแม่นยำ', rarity: 'rare', unlockMetric: 'stockTrades', unlockTarget: 40, unlockConditionTh: 'ซื้อขายหุ้นครบ 40 ครั้ง', bonuses: [{ type: 'stock_discount', valuePct: 3, labelTh: 'ส่วนลดซื้อหุ้น 3%' }, { type: 'exp_bonus', valuePct: 1, labelTh: '+1% EXP' }] },
  { id: 'title_20', index: 20, nameTh: 'นักลงทุนทองคำแท้', nameEn: 'Gold Investor', descriptionTh: 'ยกระดับสู่ Gold Investor พร้อมผลตอบแทนเหนือระดับ', rarity: 'rare', unlockMetric: 'level', unlockTarget: 30, unlockConditionTh: 'ถึงเลเวล 30', bonuses: [{ type: 'gold_earning', valuePct: 3, labelTh: '+3% รายได้ทอง' }, { type: 'exp_bonus', valuePct: 2, labelTh: '+2% EXP' }] },
  { id: 'title_21', index: 21, nameTh: 'ราชาโฉนดทำเลทอง', nameEn: 'Prime Land Baron', descriptionTh: 'เชี่ยวชาญการครอบครองโฉนดกลางมหานคร', rarity: 'rare', unlockMetric: 'totalWealth', unlockTarget: 15_000_000, unlockConditionTh: 'ทรัพย์สินสะสมครบ ฿15M', bonuses: [{ type: 'gold_earning', valuePct: 3, labelTh: '+3% รายได้ทอง' }] },
  { id: 'title_22', index: 22, nameTh: 'นักเดินทางรอบเมือง', nameEn: 'Metropolis Voyager', descriptionTh: 'ทอยเต๋าและเดินทางผ่านทุกย่านธุรกิจนับร้อยครั้ง', rarity: 'rare', unlockMetric: 'diceRolls', unlockTarget: 150, unlockConditionTh: 'ทอยลูกเต๋าครบ 150 ครั้ง', bonuses: [{ type: 'dice_double_mod', valuePct: 18, labelTh: '+18% โอกาสเต๋าดับเบิ้ล' }] },

  // Tier 3: Epic Titles (23-32)
  { id: 'title_23', index: 23, nameTh: 'บอสแพลทินัม', nameEn: 'Platinum Executive', descriptionTh: 'อำนาจบริหารระดับ Platinum Boss', rarity: 'epic', unlockMetric: 'level', unlockTarget: 40, unlockConditionTh: 'ถึงเลเวล 40', bonuses: [{ type: 'gold_earning', valuePct: 4, labelTh: '+4% รายได้ทอง' }] },
  { id: 'title_24', index: 24, nameTh: 'วาฬผู้ครองกระดานหุ้น', nameEn: 'Exchange Whale', descriptionTh: 'รับส่วนลดพิเศษในการเข้าซื้อหุ้นจำนวนมาก', rarity: 'epic', unlockMetric: 'stockTrades', unlockTarget: 80, unlockConditionTh: 'ซื้อขายหุ้นครบ 80 ครั้ง', bonuses: [{ type: 'stock_discount', valuePct: 4, labelTh: 'ส่วนลดซื้อหุ้น 4%' }] },
  { id: 'title_25', index: 25, nameTh: 'ผู้คุมชะตาลูกเต๋า', nameEn: 'Fate Weaver', descriptionTh: 'พลังแห่งโชคชะตาเพิ่มโอกาสทอยดับเบิ้ลระดับสูง', rarity: 'epic', unlockMetric: 'doubleRolls', unlockTarget: 45, unlockConditionTh: 'ทอยดับเบิ้ลครบ 45 ครั้ง', bonuses: [{ type: 'dice_double_mod', valuePct: 22, labelTh: '+22% โอกาสเต๋าดับเบิ้ล' }] },
  { id: 'title_26', index: 26, nameTh: 'ปราชญ์แห่งประสบการณ์', nameEn: 'Master of Mastery', descriptionTh: 'เก็บเกี่ยว EXP จากทุกแมตช์ได้คุ้มค่าสูงสุด', rarity: 'epic', unlockMetric: 'achievementsCount', unlockTarget: 15, unlockConditionTh: 'ปลดล็อก 15 เหรียญความสำเร็จ', bonuses: [{ type: 'exp_bonus', valuePct: 4, labelTh: '+4% EXP' }] },
  { id: 'title_27', index: 27, nameTh: 'แชมป์ไร้พ่ายห้าสมัย', nameEn: 'Five-Crown Victor', descriptionTh: 'ผู้ครองบัลลังก์ชัยชนะ 5 แมตช์', rarity: 'epic', unlockMetric: 'wins', unlockTarget: 5, unlockConditionTh: 'ชนะครบ 5 แมตช์', bonuses: [{ type: 'gold_earning', valuePct: 3, labelTh: '+3% รายได้ทอง' }, { type: 'stock_discount', valuePct: 2, labelTh: 'ส่วนลดซื้อหุ้น 2%' }] },
  { id: 'title_28', index: 28, nameTh: 'มาสเตอร์ไดมอนด์', nameEn: 'Diamond Sovereign', descriptionTh: 'สัญลักษณ์แห่งความมั่งคั่งระดับ Diamond Master', rarity: 'epic', unlockMetric: 'level', unlockTarget: 50, unlockConditionTh: 'ถึงเลเวล 50', bonuses: [{ type: 'gold_earning', valuePct: 4, labelTh: '+4% รายได้ทอง' }, { type: 'exp_bonus', valuePct: 2, labelTh: '+2% EXP' }] },
  { id: 'title_29', index: 29, nameTh: 'เจ้าสัวห้าสิบล้าน', nameEn: 'Fifty-Million Mogul', descriptionTh: 'สร้างอาณาจักรทรัพย์สินรวมทะลุ 50 ล้านบาท', rarity: 'epic', unlockMetric: 'totalWealth', unlockTarget: 50_000_000, unlockConditionTh: 'ทรัพย์สินสะสมครบ ฿50M', bonuses: [{ type: 'gold_earning', valuePct: 4, labelTh: '+4% รายได้ทอง' }] },
  { id: 'title_30', index: 30, nameTh: 'นักกลยุทธ์พันสนาม', nameEn: 'Veteran Strategist', descriptionTh: 'ผ่านสมรภูมิธุรกิจมานับไม่ถ้วน', rarity: 'epic', unlockMetric: 'totalGames', unlockTarget: 25, unlockConditionTh: 'เล่นครบ 25 แมตช์', bonuses: [{ type: 'exp_bonus', valuePct: 4, labelTh: '+4% EXP' }, { type: 'dice_double_mod', valuePct: 15, labelTh: '+15% โอกาสเต๋าดับเบิ้ล' }] },
  { id: 'title_31', index: 31, nameTh: 'ราชาอสังหาฯ', nameEn: 'Royal Magnate', descriptionTh: 'เกียรติยศสูงสุดของระดับ Royal Magnate', rarity: 'epic', unlockMetric: 'level', unlockTarget: 60, unlockConditionTh: 'ถึงเลเวล 60', bonuses: [{ type: 'gold_earning', valuePct: 4, labelTh: '+4% รายได้ทอง' }, { type: 'stock_discount', valuePct: 3, labelTh: 'ส่วนลดซื้อหุ้น 3%' }] },
  { id: 'title_32', index: 32, nameTh: 'ผู้สะสมตำนาน', nameEn: 'Hall of Fame Keeper', descriptionTh: 'รวบรวมความสำเร็จครึ่งหนึ่งของเกมไว้ในครอบครอง', rarity: 'epic', unlockMetric: 'achievementsCount', unlockTarget: 25, unlockConditionTh: 'ปลดล็อก 25 เหรียญความสำเร็จ', bonuses: [{ type: 'exp_bonus', valuePct: 4, labelTh: '+4% EXP' }, { type: 'gold_earning', valuePct: 2, labelTh: '+2% รายได้ทอง' }] },

  // Tier 4: Legendary & Mythic Titles (33-40)
  { id: 'title_33', index: 33, nameTh: 'มหาเศรษฐีพันล้าน', nameEn: 'Elite Billionaire', descriptionTh: 'เข้าสู่ทำเนียบ Elite Billionaire ระดับโลก', rarity: 'legendary', unlockMetric: 'level', unlockTarget: 70, unlockConditionTh: 'ถึงเลเวล 70', bonuses: [{ type: 'gold_earning', valuePct: 5, labelTh: '+5% รายได้ทอง' }] },
  { id: 'title_34', index: 34, nameTh: 'เจ้าพ่อตลาดหุ้นโลก', nameEn: 'Global Equity Emperor', descriptionTh: 'รับส่วนลดซื้อหุ้นสูงสุดตามเกณฑ์สมดุลการแข่งขัน', rarity: 'legendary', unlockMetric: 'stockTrades', unlockTarget: 150, unlockConditionTh: 'ซื้อขายหุ้นครบ 150 ครั้ง', bonuses: [{ type: 'stock_discount', valuePct: 5, labelTh: 'ส่วนลดซื้อหุ้น 5%' }] },
  { id: 'title_35', index: 35, nameTh: 'เทพเจ้าแห่งลูกเต๋า', nameEn: 'Deity of Doubles', descriptionTh: 'เสริมโอกาสทอยดับเบิ้ลสูงสุดถึง +30% เชิงสัมพัทธ์', rarity: 'legendary', unlockMetric: 'doubleRolls', unlockTarget: 100, unlockConditionTh: 'ทอยดับเบิ้ลครบ 100 ครั้ง', bonuses: [{ type: 'dice_double_mod', valuePct: 30, labelTh: '+30% โอกาสเต๋าดับเบิ้ล' }] },
  { id: 'title_36', index: 36, nameTh: 'ผู้ไร้เทียมทานสิบสมัย', nameEn: 'Ten-Crown Sovereign', descriptionTh: 'คว้าชัยชนะ 10 แมตช์เหนือคู่แข่งทั่วโลก', rarity: 'legendary', unlockMetric: 'wins', unlockTarget: 10, unlockConditionTh: 'ชนะครบ 10 แมตช์', bonuses: [{ type: 'gold_earning', valuePct: 4, labelTh: '+4% รายได้ทอง' }, { type: 'dice_double_mod', valuePct: 20, labelTh: '+20% โอกาสเต๋าดับเบิ้ล' }] },
  { id: 'title_37', index: 37, nameTh: 'เจ้าสัวระดับตำนาน', nameEn: 'Legendary Tycoon', descriptionTh: 'ตำแหน่งอันทรงเกียรติสำหรับผู้เล่นเลเวล 80+', rarity: 'legendary', unlockMetric: 'level', unlockTarget: 80, unlockConditionTh: 'ถึงเลเวล 80', bonuses: [{ type: 'gold_earning', valuePct: 5, labelTh: '+5% รายได้ทอง' }, { type: 'exp_bonus', valuePct: 4, labelTh: '+4% EXP' }] },
  { id: 'title_38', index: 38, nameTh: 'คลังสมบัติร้อยล้าน', nameEn: 'Centimillionaire', descriptionTh: 'สะสมความมั่งคั่งรวมเกิน 100 ล้านบาท', rarity: 'legendary', unlockMetric: 'totalWealth', unlockTarget: 100_000_000, unlockConditionTh: 'ทรัพย์สินสะสมครบ ฿100M', bonuses: [{ type: 'gold_earning', valuePct: 5, labelTh: '+5% รายได้ทอง' }, { type: 'stock_discount', valuePct: 4, labelTh: 'ส่วนลดซื้อหุ้น 4%' }] },
  { id: 'title_39', index: 39, nameTh: 'ปราชญ์ผู้พิชิต 40 เหรียญ', nameEn: 'Grand Completionist', descriptionTh: 'ปลดล็อกเหรียญความสำเร็จครบ 40 รายการ', rarity: 'mythic', unlockMetric: 'achievementsCount', unlockTarget: 40, unlockConditionTh: 'ปลดล็อก 40 เหรียญความสำเร็จ', bonuses: [{ type: 'exp_bonus', valuePct: 5, labelTh: '+5% EXP' }, { type: 'dice_double_mod', valuePct: 25, labelTh: '+25% โอกาสเต๋าดับเบิ้ล' }] },
  { id: 'title_40', index: 40, nameTh: 'จักรพรรดิธุรกิจสูงสุด', nameEn: 'Ultimate Emperor', descriptionTh: 'ฉายาสูงสุดหนึ่งเดียวแห่ง Neon Tycoon สมดุลครบทุกมิติ', rarity: 'mythic', unlockMetric: 'level', unlockTarget: 90, unlockConditionTh: 'ถึงเลเวล 90 (Ultimate Emperor)', bonuses: [{ type: 'gold_earning', valuePct: 5, labelTh: '+5% รายได้ทอง' }, { type: 'stock_discount', valuePct: 5, labelTh: 'ส่วนลดซื้อหุ้น 5%' }, { type: 'dice_double_mod', valuePct: 30, labelTh: '+30% โอกาสเต๋าดับเบิ้ล' }, { type: 'exp_bonus', valuePct: 5, labelTh: '+5% EXP' }] },
];

export const RARITY_META: Record<ItemRarity, { labelTh: string; color: string; bg: string; border: string }> = {
  common: { labelTh: 'ทั่วไป', color: '#CBD5E1', bg: 'bg-slate-800/80', border: 'border-slate-500/50' },
  uncommon: { labelTh: 'หายากเล็กน้อย', color: '#34D399', bg: 'bg-emerald-950/75', border: 'border-emerald-400/55' },
  rare: { labelTh: 'หายาก', color: '#38BDF8', bg: 'bg-sky-950/75', border: 'border-sky-400/60' },
  epic: { labelTh: 'เอปิก', color: '#C084FC', bg: 'bg-purple-950/75', border: 'border-purple-400/65' },
  legendary: { labelTh: 'ตำนาน', color: '#FFD700', bg: 'bg-amber-950/75', border: 'border-[#FFD700]/70' },
  mythic: { labelTh: 'มิธิคสูงสุด', color: '#FF5CD6', bg: 'bg-fuchsia-950/80', border: 'border-[#FF28C8]/75' },
};

// Hard competitive balance caps (prevents stacking/manipulation)
export const TITLE_BONUS_CAPS = {
  goldEarningBonusPct: 5,
  stockDiscountPct: 5,
  diceDoubleRelativePct: 30,
  expBonusPct: 5,
} as const;

export function getEffectiveTitleBonuses(equippedTitleId: string | undefined | null): EffectiveTitleBonuses {
  const title = PLAYER_TITLES_40.find((t) => t.id === equippedTitleId) || PLAYER_TITLES_40[0];
  let gold = 0;
  let stock = 0;
  let dice = 0;
  let exp = 0;
  for (const b of title.bonuses) {
    if (b.type === 'gold_earning') gold = Math.max(gold, b.valuePct);
    else if (b.type === 'stock_discount') stock = Math.max(stock, b.valuePct);
    else if (b.type === 'dice_double_mod') dice = Math.max(dice, b.valuePct);
    else if (b.type === 'exp_bonus') exp = Math.max(exp, b.valuePct);
  }
  return {
    goldEarningBonusPct: Math.min(TITLE_BONUS_CAPS.goldEarningBonusPct, Math.max(0, gold)),
    stockDiscountPct: Math.min(TITLE_BONUS_CAPS.stockDiscountPct, Math.max(0, stock)),
    diceDoubleRelativePct: Math.min(TITLE_BONUS_CAPS.diceDoubleRelativePct, Math.max(0, dice)),
    expBonusPct: Math.min(TITLE_BONUS_CAPS.expBonusPct, Math.max(0, exp)),
  };
}

export function isFrameUnlockedForProfile(frame: ProfileFrameDef | MessageFrameDef, profile: Pick<PlayerIdentityProfile, 'level' | 'stats'>): boolean {
  switch (frame.unlockType) {
    case 'free':
      return true;
    case 'level':
      return profile.level >= frame.unlockTarget;
    case 'wins':
      return profile.stats.wins >= frame.unlockTarget;
    case 'wealth':
      return profile.stats.totalWealth >= frame.unlockTarget || profile.stats.highestWealth >= frame.unlockTarget;
    case 'achievements':
      return profile.stats.achievementsCount >= frame.unlockTarget;
    case 'games':
      return profile.stats.totalGames >= frame.unlockTarget;
    default:
      return false;
  }
}

export function isTitleUnlockedForProfile(title: PlayerTitleDef, profile: Pick<PlayerIdentityProfile, 'level' | 'stats'>): boolean {
  switch (title.unlockMetric) {
    case 'free':
      return true;
    case 'level':
      return profile.level >= title.unlockTarget;
    case 'wins':
      return profile.stats.wins >= title.unlockTarget;
    case 'totalGames':
      return profile.stats.totalGames >= title.unlockTarget;
    case 'totalWealth':
      return profile.stats.totalWealth >= title.unlockTarget;
    case 'diceRolls':
      return profile.stats.diceRolls >= title.unlockTarget;
    case 'doubleRolls':
      return profile.stats.doubleRolls >= title.unlockTarget;
    case 'stockTrades':
      return profile.stats.stockTrades >= title.unlockTarget;
    case 'achievementsCount':
      return profile.stats.achievementsCount >= title.unlockTarget;
    default:
      return false;
  }
}

export function buildPublicProfileBadge(profile: PlayerIdentityProfile): PlayerPublicIdentityBadge {
  const rank = getRankTierForLevel(profile.level);
  const title = PLAYER_TITLES_40.find((t) => t.id === profile.equippedTitleId) || PLAYER_TITLES_40[0];
  const winRatePct = profile.stats.totalGames > 0 ? Math.round((profile.stats.wins / profile.stats.totalGames) * 100) : 0;
  return {
    playerKey: profile.playerKey,
    displayName: profile.displayName,
    avatarUrl: profile.selectedAvatarUrl,
    level: profile.level,
    rankTier: rank.id,
    rankIcon: rank.icon,
    rankNameTh: rank.nameTh,
    rankColor: rank.color,
    titleId: title.id,
    titleNameTh: title.nameTh,
    titleRarity: title.rarity,
    frameConfig: { ...profile.frameConfig },
    messageFrameConfig: { ...profile.messageFrameConfig },
    neonColor: profile.neonColor,
    mainIcon: profile.mainIcon,
    winRatePct,
  };
}

export const MAIN_PROFILE_ICONS = ['👑', '💎', '🏦', '🚀', '⚡', '🔥', '🌟', '🦁', '🐉', '🦅', '💠', '🏆'];

export const AVATAR_CUSTOMIZATION_PRESETS = {
  hairstyles: [
    { id: 'executive_slick', labelTh: 'เสยเรียบหรู CEO' },
    { id: 'cyber_layered', labelTh: 'เลเยอร์ไซเบอร์' },
    { id: 'royal_waves', labelTh: 'ลอนยาวราชวงศ์' },
    { id: 'street_fade', labelTh: 'อันเดอร์คัตสตรีท' },
    { id: 'astral_crown_hair', labelTh: 'ผมยาวประกายดาว' },
    { id: 'bob_luxury', labelTh: 'บ๊อบหรูแฟชั่น' },
  ],
  outfits: [
    { id: 'billionaire_suit', labelTh: 'สูทมหาเศรษฐีลายทาง' },
    { id: 'couture_blazer', labelTh: 'เบลเซอร์กูตูร์หรู' },
    { id: 'cyber_jacket', labelTh: 'แจ็คเก็ตไซเบอร์นีออน' },
    { id: 'royal_mantle', labelTh: 'ชุดคลุมจักรพรรดิ' },
    { id: 'astral_armor', labelTh: 'ชุดเกราะเวทย์คริสตัล' },
  ],
  accessories: [
    { id: 'none', labelTh: 'ไม่สวมเครื่องประดับ' },
    { id: 'gold_crown', labelTh: 'มงกุฎทองคำเจ้าสัว' },
    { id: 'cyber_visor', labelTh: 'แว่นตาโฮโลแกรมไซเบอร์' },
    { id: 'diamond_earrings', labelTh: 'ต่างหูเพชรและสร้อยทอง' },
    { id: 'arcane_halo', labelTh: 'วงแหวนเวทย์ลอยเหนือศีรษะ' },
    { id: 'luxury_shades', labelTh: 'แว่นกันแดดแฟชั่นหรู' },
  ],
} as const;
