import type { BusinessCategory, ItemRarity } from './types.ts';

// ==========================================
// 15 DISTINCT 3D PBR DICE MODELS CATALOG
// ==========================================
export type DiceSkinId =
  | 'classic_white'
  | 'ruby_red'
  | 'golden'
  | 'diamond_ice'
  | 'neon_purple'
  | 'royal_crown'
  | 'heart_pink'
  | 'cosmic_star'
  | 'cyber_tech'
  | 'fire_dragon'
  | 'frost_crystal'
  | 'dark_skull'
  | 'luxury_gold'
  | 'galaxy'
  | 'rainbow_neon';

export type DiceMaterialStyle =
  | 'ivory'
  | 'gemstone'
  | 'metallic'
  | 'crystal'
  | 'neon'
  | 'cyber'
  | 'magma'
  | 'frost'
  | 'obsidian'
  | 'cosmic'
  | 'prismatic';

export type DiceEmblemType =
  | 'pips'
  | 'crown'
  | 'heart'
  | 'star'
  | 'circuit'
  | 'flame'
  | 'snowflake'
  | 'skull'
  | 'royal_crest'
  | 'nebula'
  | 'prism';

export interface DicePhysicsProfile {
  restitution: number;
  friction: number;
  gravity: number;
  weightLabelTh: string;
  soundProfile: 'classic' | 'crystal' | 'metal' | 'cyber' | 'heavy';
}

export interface DiceModelDef {
  id: DiceSkinId;
  index: number; // 1..15
  nameTh: string;
  nameEn: string;
  rarity: ItemRarity;
  materialStyle: DiceMaterialStyle;
  emblem: DiceEmblemType;
  descriptionTh: string;
  primaryColor: string;
  secondaryColor: string;
  pipColor: string;
  emissiveColor: string;
  glowRingColor: string;
  unlockCostCoins: number; // 0 = default unlocked
  unlockViaWheel: boolean;
  physics: DicePhysicsProfile;
}

export const DICE_CATALOG: DiceModelDef[] = [
  {
    id: 'classic_white',
    index: 1,
    nameTh: 'ลูกเต๋าขาวคลาสสิก',
    nameEn: 'Classic White Dice',
    rarity: 'common',
    materialStyle: 'ivory',
    emblem: 'pips',
    descriptionTh: 'งาช้างเคลือบเงาพรีเมียม น้ำหนักสมดุลมาตรฐานทัวร์นาเมนต์',
    primaryColor: '#F8FAFC',
    secondaryColor: '#CBD5E1',
    pipColor: '#0F172A',
    emissiveColor: '#38BDF8',
    glowRingColor: '#00F5FF',
    unlockCostCoins: 0,
    unlockViaWheel: false,
    physics: { restitution: 0.52, friction: 0.86, gravity: -34, weightLabelTh: 'สมดุลมาตรฐาน', soundProfile: 'classic' },
  },
  {
    id: 'ruby_red',
    index: 2,
    nameTh: 'ลูกเต๋าทับทิมแดง',
    nameEn: 'Ruby Red Dice',
    rarity: 'common',
    materialStyle: 'gemstone',
    emblem: 'pips',
    descriptionTh: 'ผลึกทับทิมเจียระไนโปร่งแสงสะท้อนประกายสีแดงเพลิง',
    primaryColor: '#DC2626',
    secondaryColor: '#7F1D1D',
    pipColor: '#FEF3C7',
    emissiveColor: '#EF4444',
    glowRingColor: '#FF28C8',
    unlockCostCoins: 0,
    unlockViaWheel: false,
    physics: { restitution: 0.56, friction: 0.84, gravity: -35, weightLabelTh: 'ผลึกอัญมณี', soundProfile: 'crystal' },
  },
  {
    id: 'golden',
    index: 3,
    nameTh: 'ลูกเต๋าทองคำ',
    nameEn: 'Golden Dice',
    rarity: 'rare',
    materialStyle: 'metallic',
    emblem: 'pips',
    descriptionTh: 'ทองคำแท้ 24K ขอบลบมุมขัดเงา เสียงกระทบโลหะหนักแน่น',
    primaryColor: '#F59E0B',
    secondaryColor: '#92400E',
    pipColor: '#1E1B4B',
    emissiveColor: '#FFD700',
    glowRingColor: '#FFD700',
    unlockCostCoins: 0,
    unlockViaWheel: false,
    physics: { restitution: 0.44, friction: 0.88, gravity: -39, weightLabelTh: 'โลหะหนักแน่น', soundProfile: 'metal' },
  },
  {
    id: 'diamond_ice',
    index: 4,
    nameTh: 'ลูกเต๋าเพชรน้ำแข็ง',
    nameEn: 'Diamond Ice Dice',
    rarity: 'rare',
    materialStyle: 'crystal',
    emblem: 'pips',
    descriptionTh: 'ผลึกเพชรน้ำแข็งใสบริสุทธิ์ สะท้อนแสงไซแอนทุกเหลี่ยมมุม',
    primaryColor: '#38BDF8',
    secondaryColor: '#E0F2FE',
    pipColor: '#0284C7',
    emissiveColor: '#00F5FF',
    glowRingColor: '#00F5FF',
    unlockCostCoins: 280,
    unlockViaWheel: true,
    physics: { restitution: 0.62, friction: 0.78, gravity: -33, weightLabelTh: 'คริสตัลเด้งไว', soundProfile: 'crystal' },
  },
  {
    id: 'neon_purple',
    index: 5,
    nameTh: 'ลูกเต๋านีออนม่วง',
    nameEn: 'Neon Purple Dice',
    rarity: 'rare',
    materialStyle: 'neon',
    emblem: 'pips',
    descriptionTh: 'กรอบนีออนสีม่วงอิเล็กทริก เรืองแสงเด่นชัดท่ามกลางมหานครกลางคืน',
    primaryColor: '#7C3AED',
    secondaryColor: '#2E1065',
    pipColor: '#00F5FF',
    emissiveColor: '#A020F0',
    glowRingColor: '#A020F0',
    unlockCostCoins: 0,
    unlockViaWheel: false,
    physics: { restitution: 0.55, friction: 0.84, gravity: -34, weightLabelTh: 'นีออนคล่องตัว', soundProfile: 'cyber' },
  },
  {
    id: 'royal_crown',
    index: 6,
    nameTh: 'ลูกเต๋ามงกุฎราชา',
    nameEn: 'Royal Crown Dice',
    rarity: 'epic',
    materialStyle: 'metallic',
    emblem: 'crown',
    descriptionTh: 'ตรามงกุฎจักรพรรดิสลักทองคำ สัญลักษณ์แห่งเจ้าสัวอันดับหนึ่ง',
    primaryColor: '#FFD700',
    secondaryColor: '#78350F',
    pipColor: '#FFFBEB',
    emissiveColor: '#F59E0B',
    glowRingColor: '#FFD700',
    unlockCostCoins: 420,
    unlockViaWheel: true,
    physics: { restitution: 0.46, friction: 0.87, gravity: -38, weightLabelTh: 'ทองคำจักรพรรดิ', soundProfile: 'metal' },
  },
  {
    id: 'heart_pink',
    index: 7,
    nameTh: 'ลูกเต๋าหัวใจชมพู',
    nameEn: 'Heart Pink Dice',
    rarity: 'epic',
    materialStyle: 'gemstone',
    emblem: 'heart',
    descriptionTh: 'คริสตัลชมพูมาเจนต้าเรืองแสง สลักหัวใจคริสตัลเพิ่มเสน่ห์ทุกการทอย',
    primaryColor: '#EC4899',
    secondaryColor: '#831843',
    pipColor: '#FFF1F2',
    emissiveColor: '#FF28C8',
    glowRingColor: '#FF28C8',
    unlockCostCoins: 360,
    unlockViaWheel: true,
    physics: { restitution: 0.58, friction: 0.82, gravity: -33, weightLabelTh: 'อัญมณีพลิ้วไหว', soundProfile: 'crystal' },
  },
  {
    id: 'cosmic_star',
    index: 8,
    nameTh: 'ลูกเต๋าดาวจักรวาล',
    nameEn: 'Cosmic Star Dice',
    rarity: 'epic',
    materialStyle: 'cosmic',
    emblem: 'star',
    descriptionTh: 'แซฟไฟร์สีน้ำเงินเข้มประดับดาวห้าแฉกเปล่งแสงอวกาศ',
    primaryColor: '#176BFF',
    secondaryColor: '#0F172A',
    pipColor: '#E0F2FE',
    emissiveColor: '#38BDF8',
    glowRingColor: '#176BFF',
    unlockCostCoins: 450,
    unlockViaWheel: true,
    physics: { restitution: 0.57, friction: 0.83, gravity: -32, weightLabelTh: 'แรงโน้มถ่วงอวกาศ', soundProfile: 'cyber' },
  },
  {
    id: 'cyber_tech',
    index: 9,
    nameTh: 'ลูกเต๋าไซเบอร์เทค',
    nameEn: 'Cyber Tech Dice',
    rarity: 'epic',
    materialStyle: 'cyber',
    emblem: 'circuit',
    descriptionTh: 'โครงสร้างไทเทเนียมดำฝังแผงวงจรนีออนไซแอนความแม่นยำสูง',
    primaryColor: '#0F172A',
    secondaryColor: '#1E293B',
    pipColor: '#00F5FF',
    emissiveColor: '#00F5FF',
    glowRingColor: '#00F5FF',
    unlockCostCoins: 480,
    unlockViaWheel: true,
    physics: { restitution: 0.50, friction: 0.85, gravity: -36, weightLabelTh: 'ไทเทเนียมแม่นยำ', soundProfile: 'cyber' },
  },
  {
    id: 'fire_dragon',
    index: 10,
    nameTh: 'ลูกเต๋ามังกรเพลิง',
    nameEn: 'Fire Dragon Dice',
    rarity: 'legendary',
    materialStyle: 'magma',
    emblem: 'flame',
    descriptionTh: 'แกนลาวาเดือดปะทุทะลุเกราะหินออบซิเดียน พลังเพลิงแห่งชัยชนะ',
    primaryColor: '#EA580C',
    secondaryColor: '#431407',
    pipColor: '#FEF08A',
    emissiveColor: '#FF5500',
    glowRingColor: '#F97316',
    unlockCostCoins: 650,
    unlockViaWheel: true,
    physics: { restitution: 0.48, friction: 0.86, gravity: -38, weightLabelTh: 'พลังลาวาหนักแน่น', soundProfile: 'heavy' },
  },
  {
    id: 'frost_crystal',
    index: 11,
    nameTh: 'ลูกเต๋าผลึกหิมะ',
    nameEn: 'Frost Crystal Dice',
    rarity: 'legendary',
    materialStyle: 'frost',
    emblem: 'snowflake',
    descriptionTh: 'เกร็ดผลึกหิมะเยือกแข็งเรืองแสงฟ้าอ่อน ส่องประกายเย็นเยียบ',
    primaryColor: '#0EA5E9',
    secondaryColor: '#0C4A6E',
    pipColor: '#F0F9FF',
    emissiveColor: '#38BDF8',
    glowRingColor: '#00F5FF',
    unlockCostCoins: 650,
    unlockViaWheel: true,
    physics: { restitution: 0.60, friction: 0.76, gravity: -33, weightLabelTh: 'น้ำแข็งลื่นไหล', soundProfile: 'crystal' },
  },
  {
    id: 'dark_skull',
    index: 12,
    nameTh: 'ลูกเต๋ากะโหลกมืด',
    nameEn: 'Dark Skull Dice',
    rarity: 'legendary',
    materialStyle: 'obsidian',
    emblem: 'skull',
    descriptionTh: 'ออบซิเดียนทมิฬขอบออร่าม่วง สลักสัญลักษณ์กะโหลกนักล่าแห่งตลาดทุน',
    primaryColor: '#3B0764',
    secondaryColor: '#09090B',
    pipColor: '#F5D0FE',
    emissiveColor: '#C026D3',
    glowRingColor: '#A020F0',
    unlockCostCoins: 720,
    unlockViaWheel: true,
    physics: { restitution: 0.45, friction: 0.88, gravity: -39, weightLabelTh: 'ออบซิเดียนดุดัน', soundProfile: 'heavy' },
  },
  {
    id: 'luxury_gold',
    index: 13,
    nameTh: 'ลูกเต๋าทองหรูหรา',
    nameEn: 'Luxury Gold Dice',
    rarity: 'legendary',
    materialStyle: 'metallic',
    emblem: 'royal_crest',
    descriptionTh: 'ลายแกะสลักบาโรกสีทองอร่ามฝังอัญมณี สำหรับมหาเศรษฐีระดับตำนาน',
    primaryColor: '#EAB308',
    secondaryColor: '#422006',
    pipColor: '#FEF9C3',
    emissiveColor: '#FFD700',
    glowRingColor: '#FFD700',
    unlockCostCoins: 800,
    unlockViaWheel: true,
    physics: { restitution: 0.43, friction: 0.89, gravity: -40, weightLabelTh: 'ทองคำหล่อตัน', soundProfile: 'metal' },
  },
  {
    id: 'galaxy',
    index: 14,
    nameTh: 'ลูกเต๋ากาแล็กซี',
    nameEn: 'Galaxy Dice',
    rarity: 'mythic',
    materialStyle: 'cosmic',
    emblem: 'nebula',
    descriptionTh: 'เนบิวลาหลากเฉดสีหมุนวนภายในแกนคริสตัล พร้อมประกายดวงดาวนับพัน',
    primaryColor: '#4F46E5',
    secondaryColor: '#1E1B4B',
    pipColor: '#F0ABFC',
    emissiveColor: '#818CF8',
    glowRingColor: '#A020F0',
    unlockCostCoins: 950,
    unlockViaWheel: true,
    physics: { restitution: 0.59, friction: 0.80, gravity: -31, weightLabelTh: 'ไร้น้ำหนักกาแล็กซี', soundProfile: 'cyber' },
  },
  {
    id: 'rainbow_neon',
    index: 15,
    nameTh: 'ลูกเต๋ารุ้งนีออน',
    nameEn: 'Rainbow Neon Dice',
    rarity: 'mythic',
    materialStyle: 'prismatic',
    emblem: 'prism',
    descriptionTh: 'สเปกตรัมรุ้งนีออนไล่เฉดสีเคลื่อนไหวได้ รุ่นลิมิเต็ดสูงสุดในคอลเลกชัน',
    primaryColor: '#FF28C8',
    secondaryColor: '#00F5FF',
    pipColor: '#FFFFFF',
    emissiveColor: '#00F5FF',
    glowRingColor: '#FF28C8',
    unlockCostCoins: 1200,
    unlockViaWheel: true,
    physics: { restitution: 0.61, friction: 0.81, gravity: -33, weightLabelTh: 'ปริซึมนีออนพิเศษ', soundProfile: 'crystal' },
  },
];

export const DICE_BY_ID: Record<DiceSkinId, DiceModelDef> = Object.fromEntries(
  DICE_CATALOG.map((d) => [d.id, d])
) as Record<DiceSkinId, DiceModelDef>;

export const DEFAULT_UNLOCKED_DICE: DiceSkinId[] = [
  'classic_white',
  'ruby_red',
  'golden',
  'neon_purple',
];

export function isValidDiceId(id: string): id is DiceSkinId {
  return Object.prototype.hasOwnProperty.call(DICE_BY_ID, id);
}

// ==========================================
// 15 UNIQUE BUSINESS CATEGORIES (ZERO REUSE)
// ==========================================
export type NeonBusinessCategoryId =
  | 'bank'
  | 'hotel'
  | 'mall'
  | 'factory'
  | 'restaurant'
  | 'cafe'
  | 'hospital'
  | 'university'
  | 'gas_station'
  | 'real_estate'
  | 'tech_company'
  | 'logistics'
  | 'cinema'
  | 'shopping_center'
  | 'amusement_park';

export interface NeonBusinessCategoryDef {
  id: NeonBusinessCategoryId;
  index: number; // 1..15
  nameTh: string;
  nameEn: string;
  sector: BusinessCategory;
  linkedTemplateId: string;
  assetMode: 'generated_image' | 'studio_3d';
  assetPath?: string; // Plain client URL string (never imported on server)
  accentColor: string;
  secondaryColor: string;
  estimatedSetupCost: number;
  baseIncomePerRound: number;
  riskLevelTh: 'ต่ำ' | 'ปานกลาง' | 'สูง';
  growthPotentialPct: number;
  descriptionTh: string;
  highlightTh: string;
}

export const NEON_BUSINESS_CATEGORIES: NeonBusinessCategoryDef[] = [
  {
    id: 'bank',
    index: 1,
    nameTh: 'ธนาคาร',
    nameEn: 'Bank',
    sector: 'finance',
    linkedTemplateId: 'fin_bank',
    assetMode: 'generated_image',
    assetPath: '/src/assets/images/biz_3d_bank_1797406839901.jpg',
    accentColor: '#00F5FF',
    secondaryColor: '#176BFF',
    estimatedSetupCost: 520_000,
    baseIncomePerRound: 118_000,
    riskLevelTh: 'ต่ำ',
    growthPotentialPct: 86,
    descriptionTh: 'สถาบันการเงินนีออนคลาสสิก สร้างรายได้จากดอกเบี้ยและบริการสินเชื่อระดับองค์กร',
    highlightTh: 'กระแสเงินสดมั่นคงทุกสภาวะเศรษฐกิจ',
  },
  {
    id: 'hotel',
    index: 2,
    nameTh: 'โรงแรม',
    nameEn: 'Hotel',
    sector: 'real_estate',
    linkedTemplateId: 're_hotel',
    assetMode: 'generated_image',
    assetPath: '/src/assets/images/biz_3d_hotel_1797406842737.jpg',
    accentColor: '#FFD700',
    secondaryColor: '#F59E0B',
    estimatedSetupCost: 480_000,
    baseIncomePerRound: 112_000,
    riskLevelTh: 'ปานกลาง',
    growthPotentialPct: 91,
    descriptionTh: 'โรงแรมหรู 5 ดาวพร้อมสระดาดฟ้าและไฟนีออนทอง ตอบรับนักท่องเที่ยวระดับ VIP',
    highlightTh: 'รายได้พุ่งสูงช่วงเศรษฐกิจบูมและท่องเที่ยวคึกคัก',
  },
  {
    id: 'mall',
    index: 3,
    nameTh: 'ห้างสรรพสินค้า',
    nameEn: 'Shopping Mall',
    sector: 'retail',
    linkedTemplateId: 'ret_mall',
    assetMode: 'generated_image',
    assetPath: '/src/assets/images/biz_3d_mall_1797406845527.jpg',
    accentColor: '#FF28C8',
    secondaryColor: '#A020F0',
    estimatedSetupCost: 440_000,
    baseIncomePerRound: 104_000,
    riskLevelTh: 'ปานกลาง',
    growthPotentialPct: 88,
    descriptionTh: 'ห้างสรรพสินค้ากระจกนีออนขนาดใหญ่ รวมแบรนด์แฟชั่นและลานโปรโมชันครบวงจร',
    highlightTh: 'เก็บค่าเช่าร้านค้าพร้อมยอดขายปลีกมหาศาล',
  },
  {
    id: 'factory',
    index: 4,
    nameTh: 'โรงงาน',
    nameEn: 'Factory',
    sector: 'industrial',
    linkedTemplateId: 'ind_auto',
    assetMode: 'generated_image',
    assetPath: '/src/assets/images/biz_3d_factory_1797406843081.jpg',
    accentColor: '#F97316',
    secondaryColor: '#EF4444',
    estimatedSetupCost: 460_000,
    baseIncomePerRound: 108_000,
    riskLevelTh: 'ปานกลาง',
    growthPotentialPct: 84,
    descriptionTh: 'โรงงานอุตสาหกรรมอัจฉริยะระบบอัตโนมัติ ผลิตสินค้าส่งออกสู่ตลาดโลก',
    highlightTh: 'ขยายกำลังผลิตเพื่อครองส่วนแบ่งตลาดอุตสาหกรรม',
  },
  {
    id: 'restaurant',
    index: 5,
    nameTh: 'ร้านอาหาร',
    nameEn: 'Restaurant',
    sector: 'food',
    linkedTemplateId: 'food_fine',
    assetMode: 'studio_3d',
    accentColor: '#FB7185',
    secondaryColor: '#E11D48',
    estimatedSetupCost: 220_000,
    baseIncomePerRound: 62_000,
    riskLevelTh: 'ต่ำ',
    growthPotentialPct: 79,
    descriptionTh: 'ภัตตาคารไฟน์ไดนิ่งดีไซน์ร่วมสมัย ดึงดูดนักธุรกิจและลูกค้าประจำทุกวัน',
    highlightTh: 'คืนทุนรวดเร็วและขยายสาขาได้ง่าย',
  },
  {
    id: 'cafe',
    index: 6,
    nameTh: 'คาเฟ่',
    nameEn: 'Cafe',
    sector: 'food',
    linkedTemplateId: 'food_cafe',
    assetMode: 'studio_3d',
    accentColor: '#F59E0B',
    secondaryColor: '#B45309',
    estimatedSetupCost: 160_000,
    baseIncomePerRound: 48_000,
    riskLevelTh: 'ต่ำ',
    growthPotentialPct: 76,
    descriptionTh: 'สเปเชียลตี้คาเฟ่สไตล์โมเดิร์นพร้อมป้ายนีออนถ้วยกาแฟสุดชิคใจกลางย่านธุรกิจ',
    highlightTh: 'ใช้เงินลงทุนเริ่มต้นต่ำแต่กำไรต่อรอบสูง',
  },
  {
    id: 'hospital',
    index: 7,
    nameTh: 'โรงพยาบาล',
    nameEn: 'Hospital',
    sector: 'technology',
    linkedTemplateId: 'tech_biotech',
    assetMode: 'studio_3d',
    accentColor: '#10B981',
    secondaryColor: '#00F5FF',
    estimatedSetupCost: 540_000,
    baseIncomePerRound: 122_000,
    riskLevelTh: 'ต่ำ',
    growthPotentialPct: 90,
    descriptionTh: 'ศูนย์การแพทย์อัจฉริยะครบวงจรพร้อมลานจอดเฮลิคอปเตอร์และห้องวิจัยล้ำสมัย',
    highlightTh: 'ทนทานต่อภาวะเศรษฐกิจชะลอตัวสูงสุด',
  },
  {
    id: 'university',
    index: 8,
    nameTh: 'มหาวิทยาลัย',
    nameEn: 'University',
    sector: 'technology',
    linkedTemplateId: 'tech_ai',
    assetMode: 'studio_3d',
    accentColor: '#60A5FA',
    secondaryColor: '#176BFF',
    estimatedSetupCost: 420_000,
    baseIncomePerRound: 96_000,
    riskLevelTh: 'ต่ำ',
    growthPotentialPct: 87,
    descriptionTh: 'สถาบันอุดมศึกษาและศูนย์บ่มเพาะนวัตกรรม สร้างบุคลากรและสิทธิบัตรมูลค่าสูง',
    highlightTh: 'เพิ่มชื่อเสียงองค์กรและมูลค่าที่ดินรอบข้าง',
  },
  {
    id: 'gas_station',
    index: 9,
    nameTh: 'ปั๊มน้ำมัน',
    nameEn: 'Gas Station',
    sector: 'energy',
    linkedTemplateId: 'eng_solar',
    assetMode: 'studio_3d',
    accentColor: '#22D3EE',
    secondaryColor: '#0284C7',
    estimatedSetupCost: 260_000,
    baseIncomePerRound: 72_000,
    riskLevelTh: 'ต่ำ',
    growthPotentialPct: 81,
    descriptionTh: 'สถานีพลังงานครบวงจรและจุดชาร์จ EV Supercharger เรืองแสงบนถนนสายหลัก',
    highlightTh: 'รับรายได้ต่อเนื่องจากทุกการจราจรในมหานคร',
  },
  {
    id: 'real_estate',
    index: 10,
    nameTh: 'ธุรกิจอสังหาริมทรัพย์',
    nameEn: 'Real Estate',
    sector: 'real_estate',
    linkedTemplateId: 're_office',
    assetMode: 'studio_3d',
    accentColor: '#38BDF8',
    secondaryColor: '#A020F0',
    estimatedSetupCost: 500_000,
    baseIncomePerRound: 116_000,
    riskLevelTh: 'ปานกลาง',
    growthPotentialPct: 94,
    descriptionTh: 'อาคารสำนักงานและคอนโดหรูระฟ้า พัฒนาโครงการแลนด์มาร์กมูลค่ามหาศาล',
    highlightTh: 'มูลค่าสินทรัพย์เติบโตทวีคูณตามรอบเศรษฐกิจ',
  },
  {
    id: 'tech_company',
    index: 11,
    nameTh: 'บริษัทเทคโนโลยี',
    nameEn: 'Tech Company',
    sector: 'technology',
    linkedTemplateId: 'tech_ai',
    assetMode: 'studio_3d',
    accentColor: '#00F5FF',
    secondaryColor: '#A020F0',
    estimatedSetupCost: 560_000,
    baseIncomePerRound: 134_000,
    riskLevelTh: 'สูง',
    growthPotentialPct: 98,
    descriptionTh: 'สำนักงานใหญ่ AI และคลาวด์ระดับโลก ดีไซน์กระจกโฮโลแกรมแห่งอนาคต',
    highlightTh: 'ศักยภาพการเติบโตและกำไรสูงสุดในตลาดทุน',
  },
  {
    id: 'logistics',
    index: 12,
    nameTh: 'ธุรกิจขนส่ง',
    nameEn: 'Logistics & Transport',
    sector: 'industrial',
    linkedTemplateId: 'ind_logistics',
    assetMode: 'studio_3d',
    accentColor: '#34D399',
    secondaryColor: '#176BFF',
    estimatedSetupCost: 350_000,
    baseIncomePerRound: 88_000,
    riskLevelTh: 'ปานกลาง',
    growthPotentialPct: 85,
    descriptionTh: 'ศูนย์กระจายสินค้าอัตโนมัติและท่าขนส่งด่วน เชื่อมโยงซัพพลายเชนทั้งเมือง',
    highlightTh: 'ช่วยลดต้นทุนและเพิ่มรายได้จากเครือข่ายธุรกิจ',
  },
  {
    id: 'cinema',
    index: 13,
    nameTh: 'โรงภาพยนตร์',
    nameEn: 'Cinema',
    sector: 'entertainment',
    linkedTemplateId: 'ent_cinema',
    assetMode: 'generated_image',
    assetPath: '/src/assets/images/biz_3d_cinema_1797406845226.jpg',
    accentColor: '#FF28C8',
    secondaryColor: '#FFD700',
    estimatedSetupCost: 310_000,
    baseIncomePerRound: 82_000,
    riskLevelTh: 'ปานกลาง',
    growthPotentialPct: 83,
    descriptionTh: 'โรงภาพยนตร์ IMAX นีออนสุดอลังการ พร้อมโซนความบันเทิงและป๊อปคอร์นพรีเมียม',
    highlightTh: 'ดึงดูดผู้บริโภคทุกช่วงวัย ทำกำไรสูงในย่านพาณิชย์',
  },
  {
    id: 'shopping_center',
    index: 14,
    nameTh: 'ศูนย์การค้า',
    nameEn: 'Lifestyle Center',
    sector: 'retail',
    linkedTemplateId: 'ret_fashion',
    assetMode: 'studio_3d',
    accentColor: '#C084FC',
    secondaryColor: '#FF28C8',
    estimatedSetupCost: 390_000,
    baseIncomePerRound: 94_000,
    riskLevelTh: 'ปานกลาง',
    growthPotentialPct: 89,
    descriptionTh: 'คอมมูนิตี้ไลฟ์สไตล์แบบเปิดโล่งพร้อมโดมแก้วนีออนและพลาซ่าจัดอีเวนต์',
    highlightTh: 'ผสานค้าปลีกและไลฟ์สไตล์ สร้างรายได้สม่ำเสมอ',
  },
  {
    id: 'amusement_park',
    index: 15,
    nameTh: 'สวนสนุก',
    nameEn: 'Amusement Park',
    sector: 'entertainment',
    linkedTemplateId: 'ent_theme_park',
    assetMode: 'generated_image',
    assetPath: '/src/assets/images/biz_3d_amusement_park_1797406845767.jpg',
    accentColor: '#FFD700',
    secondaryColor: '#FF28C8',
    estimatedSetupCost: 580_000,
    baseIncomePerRound: 138_000,
    riskLevelTh: 'สูง',
    growthPotentialPct: 96,
    descriptionTh: 'ธีมปาร์กนีออนพร้อมชิงช้าสวรรค์ยักษ์และรถไฟเหาะเรืองแสง แลนด์มาร์กท่องเที่ยวอันดับหนึ่ง',
    highlightTh: 'สร้างรายได้ต่อรอบระดับมหาศาลพร้อมโบนัสชื่อเสียง',
  },
];

// ==========================================
// SERVER-AUTHORITATIVE LUCKY WHEEL CATALOG
// ==========================================
export type LuckyWheelRewardKind =
  | 'cash'
  | 'exp'
  | 'fashion_coins'
  | 'dice_unlock'
  | 'bonus_card'
  | 'collectible';

export interface LuckyWheelSegmentDef {
  id: string;
  index: number; // 0..7
  labelTh: string;
  shortLabelTh: string;
  rewardKind: LuckyWheelRewardKind;
  amount: number;
  weight: number; // Server-side probability weight (sum = 1000)
  color: string;
  accentColor: string;
  iconKey: 'coins' | 'diamond' | 'dice' | 'exp' | 'star' | 'gift' | 'trophy' | 'cash';
  descriptionTh: string;
}

export const LUCKY_WHEEL_SEGMENTS: LuckyWheelSegmentDef[] = [
  {
    id: 'wheel_cash_500k',
    index: 0,
    labelTh: 'แจ็กพอต ฿500,000',
    shortLabelTh: '฿500K',
    rewardKind: 'cash',
    amount: 500_000,
    weight: 45,
    color: '#F59E0B',
    accentColor: '#FFD700',
    iconKey: 'coins',
    descriptionTh: 'รับโบนัสเงินสดก้อนโต ฿500,000 เข้าบัญชีธุรกิจทันที',
  },
  {
    id: 'wheel_dice_unlock',
    index: 1,
    labelTh: 'ลูกเต๋าพิเศษ 3D',
    shortLabelTh: 'ลูกเต๋าแรร์',
    rewardKind: 'dice_unlock',
    amount: 1,
    weight: 85,
    color: '#0EA5E9',
    accentColor: '#00F5FF',
    iconKey: 'diamond',
    descriptionTh: 'สุ่มปลดล็อกลูกเต๋า 3D หายาก 1 แบบ (หากครบแล้วรับ 500 เหรียญแฟชั่น)',
  },
  {
    id: 'wheel_cash_200k',
    index: 2,
    labelTh: 'ทุนธุรกิจ ฿200,000',
    shortLabelTh: '฿200K',
    rewardKind: 'cash',
    amount: 200_000,
    weight: 165,
    color: '#EF4444',
    accentColor: '#FF28C8',
    iconKey: 'cash',
    descriptionTh: 'เงินทุนสนับสนุนการขยายกิจการ ฿200,000',
  },
  {
    id: 'wheel_bonus_card',
    index: 3,
    labelTh: 'การ์ดโบนัส VIP',
    shortLabelTh: 'การ์ดโบนัส',
    rewardKind: 'bonus_card',
    amount: 1,
    weight: 140,
    color: '#176BFF',
    accentColor: '#60A5FA',
    iconKey: 'star',
    descriptionTh: 'รับการ์ดโบนัสผู้บริหาร เพิ่มสิทธิพิเศษและแต้มสะสมในคลัง',
  },
  {
    id: 'wheel_fashion_350',
    index: 4,
    labelTh: 'เหรียญแฟชั่น +350',
    shortLabelTh: '+350 เหรียญ',
    rewardKind: 'fashion_coins',
    amount: 350,
    weight: 165,
    color: '#EC4899',
    accentColor: '#FF28C8',
    iconKey: 'gift',
    descriptionTh: 'เหรียญแฟชั่นสำหรับปลดล็อกลูกเต๋า 3D และชุดหรูหรา',
  },
  {
    id: 'wheel_collectible',
    index: 5,
    labelTh: 'ถ้วยรางวัลสะสม',
    shortLabelTh: 'ถ้วย VIP',
    rewardKind: 'collectible',
    amount: 1,
    weight: 85,
    color: '#A020F0',
    accentColor: '#C084FC',
    iconKey: 'trophy',
    descriptionTh: 'ของสะสมระดับมหาเศรษฐี พร้อมโบนัส +150 EXP',
  },
  {
    id: 'wheel_exp_450',
    index: 6,
    labelTh: 'โบนัส EXP x2',
    shortLabelTh: 'EXP x2',
    rewardKind: 'exp',
    amount: 450,
    weight: 175,
    color: '#7C3AED',
    accentColor: '#00F5FF',
    iconKey: 'exp',
    descriptionTh: 'รับค่าประสบการณ์ +450 EXP เร่งเลเวลเจ้าสัวอย่างรวดเร็ว',
  },
  {
    id: 'wheel_cash_120k',
    index: 7,
    labelTh: 'เงินสด ฿120,000',
    shortLabelTh: '฿120K',
    rewardKind: 'cash',
    amount: 120_000,
    weight: 140,
    color: '#10B981',
    accentColor: '#34D399',
    iconKey: 'coins',
    descriptionTh: 'โบนัสเงินสดเสริมสภาพคล่อง ฿120,000',
  },
];

// ==========================================
// ANNOUNCEMENTS, EVENTS & REWARD RECORDS
// ==========================================
export type AnnouncementCtaAction =
  | 'open_wheel'
  | 'open_events'
  | 'open_dice'
  | 'open_categories'
  | 'none';

export interface AnnouncementItem {
  id: string;
  titleTh: string;
  subtitleTh: string;
  bodyTh: string;
  badgeTh: string;
  ctaLabelTh: string;
  ctaAction: AnnouncementCtaAction;
  accentColor: string;
  active: boolean;
  startsAt: number;
  endsAt: number;
  createdAt: number;
}

export interface GameEventItem {
  id: string;
  titleTh: string;
  subtitleTh: string;
  descriptionTh: string;
  rewardSummaryTh: string;
  bonusSpinsReward: number;
  bonusExpReward: number;
  bonusCoinsReward: number;
  accentColor: string;
  active: boolean;
  startsAt: number;
  endsAt: number;
  participants: string[];
  createdAt: number;
}

export interface NeonRewardRecord {
  id: string;
  source: 'lucky_wheel' | 'event' | 'dice_milestone';
  segmentId?: string;
  rewardKind: LuckyWheelRewardKind;
  titleTh: string;
  amount: number;
  unlockedDiceId?: DiceSkinId;
  createdAt: number;
}

export interface PlayerNeonProfile {
  playerKey: string;
  equippedDiceId: DiceSkinId;
  unlockedDiceIds: DiceSkinId[];
  dailySpinsUsed: number;
  dailyResetDate: string; // YYYY-MM-DD UTC
  bonusSpinTickets: number;
  lastSpinAt: number;
  totalSpins: number;
  neonExp: number;
  neonCoins: number;
  bonusCardsCount: number;
  collectiblesCount: number;
  pendingInGameCashBonus: number;
  joinedEventIds: string[];
  rewardHistory: NeonRewardRecord[];
}

export interface NeonHubStateResponse {
  serverNow: number;
  cooldownMs: number;
  dailyFreeSpinsLimit: number;
  profile: PlayerNeonProfile;
  announcements: AnnouncementItem[];
  events: GameEventItem[];
}
