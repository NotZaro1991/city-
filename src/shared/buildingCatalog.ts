import type { DistrictType } from './types.ts';

export type BuildingDomain =
  | 'office'
  | 'shopping'
  | 'hotel'
  | 'residential'
  | 'industrial'
  | 'healthcare'
  | 'education'
  | 'entertainment'
  | 'landmark';

export type BuildingMassingType =
  | 'curtain_tower'
  | 'stepped_hq'
  | 'classical_bank'
  | 'cantilever_tech'
  | 'atrium_plaza'
  | 'twin_bridge'
  | 'eco_terraces'
  | 'mall_dome'
  | 'department_block'
  | 'arcade_vault'
  | 'boutique_glass'
  | 'hotel_slab'
  | 'resort_courtyard'
  | 'palace_wings'
  | 'condo_balconies'
  | 'penthouse_crown'
  | 'townhouse_row'
  | 'villa_pool'
  | 'factory_sawtooth'
  | 'warehouse_bays'
  | 'solar_station'
  | 'gigafactory'
  | 'port_terminal'
  | 'hospital_cross'
  | 'clinic_modern'
  | 'biotech_cylinders'
  | 'university_quad'
  | 'library_rotunda'
  | 'cinema_marquee'
  | 'stadium_bowl'
  | 'opera_shells'
  | 'diamond_spire'
  | 'golden_crown'
  | 'twisted_helix'
  | 'imperial_spire'
  | 'world_trade_apex';

export type BuildingRoofFeature =
  | 'helipad'
  | 'solar_array'
  | 'glass_dome'
  | 'crown_spire'
  | 'sky_garden'
  | 'hvac_cluster'
  | 'smokestacks'
  | 'radar_mast'
  | 'pool_deck'
  | 'clock_spire'
  | 'observatory'
  | 'med_helipad';

export interface BuildingModelDef {
  id: string;
  number: number; // 1..50
  domain: BuildingDomain;
  nameTh: string;
  nameEn: string;
  styleTh: string;
  massing: BuildingMassingType;
  roofFeature: BuildingRoofFeature;
  palette: {
    primary: string;
    secondary: string;
    glass: string;
    accent: string;
    nightGlow: string;
  };
  engineering: {
    floorsRange: [number, number];
    structuralSystem: string;
    elevatorCores: number;
    parkingSpaces: number;
    greenCert: string;
  };
  rentBonusPct: number;
  preferredDistricts: DistrictType[];
}

export const BUILDING_DOMAIN_META: Record<BuildingDomain, { labelTh: string; labelEn: string; color: string }> = {
  office: { labelTh: 'อาคารสำนักงาน', labelEn: 'Office Towers', color: '#3B82F6' },
  shopping: { labelTh: 'ห้างและศูนย์การค้า', labelEn: 'Shopping & Retail', color: '#EC4899' },
  hotel: { labelTh: 'โรงแรมและรีสอร์ต', labelEn: 'Hotels & Resorts', color: '#06B6D4' },
  residential: { labelTh: 'ที่อยู่อาศัย', labelEn: 'Residential', color: '#22C55E' },
  industrial: { labelTh: 'อุตสาหกรรมและคลังสินค้า', labelEn: 'Industrial & Logistics', color: '#F97316' },
  healthcare: { labelTh: 'การแพทย์และสุขภาพ', labelEn: 'Healthcare', color: '#EF4444' },
  education: { labelTh: 'การศึกษาและวิจัย', labelEn: 'Education & Research', color: '#8B5CF6' },
  entertainment: { labelTh: 'บันเทิงและวัฒนธรรม', labelEn: 'Entertainment', color: '#F59E0B' },
  landmark: { labelTh: 'ตึกระฟ้าแลนด์มาร์ก', labelEn: 'Iconic Landmarks', color: '#F5C84C' },
};

export const BUILDING_CATALOG_50: BuildingModelDef[] = [
  // ================= OFFICE BUILDINGS (1 - 8) =================
  {
    id: 'bld_01_modern_glass_office',
    number: 1,
    domain: 'office',
    nameTh: 'อาคารสำนักงานกระจกโมเดิร์น',
    nameEn: 'Modern Glass Office Tower',
    styleTh: 'ผนังกระจกเคอร์เทนวอลล์เต็มบานพร้อมโถงล็อบบี้สูง',
    massing: 'curtain_tower',
    roofFeature: 'hvac_cluster',
    palette: { primary: '#1E3A5F', secondary: '#CBD5E1', glass: '#38BDF8', accent: '#60A5FA', nightGlow: '#7DD3FC' },
    engineering: { floorsRange: [6, 38], structuralSystem: 'Steel Diagrid Frame', elevatorCores: 4, parkingSpaces: 280, greenCert: 'LEED Gold' },
    rentBonusPct: 4,
    preferredDistricts: ['financial', 'commercial'],
  },
  {
    id: 'bld_02_corporate_hq',
    number: 2,
    domain: 'office',
    nameTh: 'สำนักงานใหญ่คอร์ปอเรต',
    nameEn: 'Corporate Headquarters Tower',
    styleTh: 'อาคารลดหลั่นสองระดับพร้อมลานจอดเฮลิคอปเตอร์',
    massing: 'stepped_hq',
    roofFeature: 'helipad',
    palette: { primary: '#0F172A', secondary: '#94A3B8', glass: '#0EA5E9', accent: '#F5C84C', nightGlow: '#FDE68A' },
    engineering: { floorsRange: [8, 46], structuralSystem: 'Reinforced Core + Outrigger', elevatorCores: 6, parkingSpaces: 420, greenCert: 'LEED Platinum' },
    rentBonusPct: 6,
    preferredDistricts: ['financial', 'technology'],
  },
  {
    id: 'bld_03_financial_center',
    number: 3,
    domain: 'office',
    nameTh: 'ศูนย์การเงินมหานคร',
    nameEn: 'Metropolitan Financial Center',
    styleTh: 'สถาปัตยกรรมเสาหินอ่อนนีโอคลาสสิกผสมหอคอยแก้ว',
    massing: 'classical_bank',
    roofFeature: 'clock_spire',
    palette: { primary: '#334155', secondary: '#E2E8F0', glass: '#60A5FA', accent: '#D4AF37', nightGlow: '#FDE047' },
    engineering: { floorsRange: [6, 40], structuralSystem: 'Composite Granite-Steel', elevatorCores: 5, parkingSpaces: 340, greenCert: 'LEED Gold' },
    rentBonusPct: 6,
    preferredDistricts: ['financial'],
  },
  {
    id: 'bld_04_tech_innovation_hub',
    number: 4,
    domain: 'office',
    nameTh: 'ศูนย์นวัตกรรมเทคโนโลยี',
    nameEn: 'Tech Innovation Hub',
    styleTh: 'โครงสร้างคานยื่นล้ำสมัยพร้อมแผงโซลาร์และเสาสื่อสาร',
    massing: 'cantilever_tech',
    roofFeature: 'radar_mast',
    palette: { primary: '#1E1B4B', secondary: '#6366F1', glass: '#22D3EE', accent: '#818CF8', nightGlow: '#67E8F9' },
    engineering: { floorsRange: [5, 34], structuralSystem: 'Cantilever Truss Steel', elevatorCores: 4, parkingSpaces: 260, greenCert: 'Net-Zero Ready' },
    rentBonusPct: 5,
    preferredDistricts: ['technology'],
  },
  {
    id: 'bld_05_business_plaza',
    number: 5,
    domain: 'office',
    nameTh: 'บิสซิเนส พลาซ่า',
    nameEn: 'Executive Business Plaza',
    styleTh: 'โถงกระจกเอเทรียมกลางอาคารพร้อมพลาซ่าเดินชมเมือง',
    massing: 'atrium_plaza',
    roofFeature: 'glass_dome',
    palette: { primary: '#1E293B', secondary: '#CBD5E1', glass: '#38BDF8', accent: '#F59E0B', nightGlow: '#FCD34D' },
    engineering: { floorsRange: [5, 30], structuralSystem: 'Atrium Space Frame', elevatorCores: 4, parkingSpaces: 310, greenCert: 'LEED Silver' },
    rentBonusPct: 4,
    preferredDistricts: ['commercial', 'financial'],
  },
  {
    id: 'bld_06_executive_tower',
    number: 6,
    domain: 'office',
    nameTh: 'เอ็กเซกคิวทีฟ ทาวเวอร์',
    nameEn: 'Executive Corner Tower',
    styleTh: 'หอคอยเหลี่ยมคมตัดขอบทองพร้อมชั้นเลานจ์ลอยฟ้า',
    massing: 'curtain_tower',
    roofFeature: 'helipad',
    palette: { primary: '#111827', secondary: '#64748B', glass: '#3B82F6', accent: '#F5C84C', nightGlow: '#FBBF24' },
    engineering: { floorsRange: [7, 42], structuralSystem: 'Tube-in-Tube Steel', elevatorCores: 5, parkingSpaces: 360, greenCert: 'LEED Gold' },
    rentBonusPct: 5,
    preferredDistricts: ['financial'],
  },
  {
    id: 'bld_07_green_eco_office',
    number: 7,
    domain: 'office',
    nameTh: 'อาคารสำนักงานสีเขียวเชิงนิเวศ',
    nameEn: 'Green Eco Office Building',
    styleTh: 'ระเบียงสวนแนวตั้งลดหลั่นพร้อมหลังคาโซลาร์เซลล์เต็มพื้นที่',
    massing: 'eco_terraces',
    roofFeature: 'sky_garden',
    palette: { primary: '#14532D', secondary: '#DCFCE7', glass: '#34D399', accent: '#10B981', nightGlow: '#86EFAC' },
    engineering: { floorsRange: [5, 32], structuralSystem: 'Biophilic Timber-Concrete', elevatorCores: 4, parkingSpaces: 240, greenCert: 'LEED Platinum' },
    rentBonusPct: 5,
    preferredDistricts: ['technology', 'residential'],
  },
  {
    id: 'bld_08_twin_office_towers',
    number: 8,
    domain: 'office',
    nameTh: 'อาคารสำนักงานแฝดสกายบริดจ์',
    nameEn: 'Twin Skybridge Office Towers',
    styleTh: 'หอคอยคู่เชื่อมต่อด้วยสะพานกระจกลอยฟ้ากลางอาคาร',
    massing: 'twin_bridge',
    roofFeature: 'crown_spire',
    palette: { primary: '#1E3A8A', secondary: '#CBD5E1', glass: '#60A5FA', accent: '#F5C84C', nightGlow: '#93C5FD' },
    engineering: { floorsRange: [10, 52], structuralSystem: 'Dual Braced Core + Skybridge', elevatorCores: 8, parkingSpaces: 540, greenCert: 'LEED Platinum' },
    rentBonusPct: 8,
    preferredDistricts: ['financial', 'technology'],
  },

  // ================= SHOPPING & COMMERCIAL (9 - 14) =================
  {
    id: 'bld_09_luxury_mall',
    number: 9,
    domain: 'shopping',
    nameTh: 'ห้างสรรพสินค้าลักชัวรี',
    nameEn: 'Luxury Shopping Mall',
    styleTh: 'โดมกระจกโถงกลางขนาดใหญ่พร้อมซุ้มประตูหินอ่อนทองคำ',
    massing: 'mall_dome',
    roofFeature: 'glass_dome',
    palette: { primary: '#312E81', secondary: '#F8FAFC', glass: '#93C5FD', accent: '#F5C84C', nightGlow: '#FDE68A' },
    engineering: { floorsRange: [4, 14], structuralSystem: 'Long-Span Steel Dome', elevatorCores: 6, parkingSpaces: 850, greenCert: 'LEED Gold' },
    rentBonusPct: 6,
    preferredDistricts: ['commercial', 'tourism'],
  },
  {
    id: 'bld_10_department_store',
    number: 10,
    domain: 'shopping',
    nameTh: 'ห้างสรรพสินค้าแกรนด์ดีพาร์ตเมนต์',
    nameEn: 'Grand Department Store',
    styleTh: 'อาคารพาณิชย์หน้ากว้างพร้อมกระจกโชว์รูมและป้ายไฟนีออน',
    massing: 'department_block',
    roofFeature: 'hvac_cluster',
    palette: { primary: '#4C1D95', secondary: '#E2E8F0', glass: '#C4B5FD', accent: '#F472B6', nightGlow: '#F9A8D4' },
    engineering: { floorsRange: [4, 12], structuralSystem: 'Post-Tensioned Concrete Grid', elevatorCores: 5, parkingSpaces: 620, greenCert: 'EDGE Certified' },
    rentBonusPct: 5,
    preferredDistricts: ['commercial'],
  },
  {
    id: 'bld_11_retail_complex',
    number: 11,
    domain: 'shopping',
    nameTh: 'คอมเพล็กซ์ค้าปลีกครบวงจร',
    nameEn: 'Modern Retail Complex',
    styleTh: 'ศูนย์การค้าหลายปีกเชื่อมต่อด้วยพลาซ่าเปิดโล่ง',
    massing: 'atrium_plaza',
    roofFeature: 'solar_array',
    palette: { primary: '#1E40AF', secondary: '#F1F5F9', glass: '#60A5FA', accent: '#38BDF8', nightGlow: '#7DD3FC' },
    engineering: { floorsRange: [3, 10], structuralSystem: 'Modular Steel Frame', elevatorCores: 4, parkingSpaces: 480, greenCert: 'LEED Silver' },
    rentBonusPct: 4,
    preferredDistricts: ['commercial', 'residential'],
  },
  {
    id: 'bld_12_fashion_gallery',
    number: 12,
    domain: 'shopping',
    nameTh: 'แฟชั่น แกลเลอรี พาวิลเลียน',
    nameEn: 'Fashion Gallery Pavilion',
    styleTh: 'บูติกกระจกโค้งประดับคิ้วโลหะสีโรสโกลด์',
    massing: 'boutique_glass',
    roofFeature: 'sky_garden',
    palette: { primary: '#831843', secondary: '#FDF2F8', glass: '#F9A8D4', accent: '#F5C84C', nightGlow: '#FBCFE8' },
    engineering: { floorsRange: [3, 12], structuralSystem: 'Curved Curtain Glazing', elevatorCores: 3, parkingSpaces: 240, greenCert: 'LEED Gold' },
    rentBonusPct: 5,
    preferredDistricts: ['commercial', 'tourism'],
  },
  {
    id: 'bld_13_flagship_boutique',
    number: 13,
    domain: 'shopping',
    nameTh: 'แฟล็กชิปบูติกสโตร์',
    nameEn: 'Flagship Luxury Boutique',
    styleTh: 'อาคารแฟล็กชิปหินอ่อนดำตัดเส้นไฟทองระดับไฮเอนด์',
    massing: 'boutique_glass',
    roofFeature: 'crown_spire',
    palette: { primary: '#0F172A', secondary: '#1E293B', glass: '#FDE68A', accent: '#F5C84C', nightGlow: '#FDE047' },
    engineering: { floorsRange: [3, 10], structuralSystem: 'Monolithic Steel-Glass', elevatorCores: 3, parkingSpaces: 180, greenCert: 'LEED Gold' },
    rentBonusPct: 6,
    preferredDistricts: ['commercial', 'financial'],
  },
  {
    id: 'bld_14_commercial_arcade',
    number: 14,
    domain: 'shopping',
    nameTh: 'อาร์เคดการค้าหลังคากระจก',
    nameEn: 'Commercial Glass Arcade',
    styleTh: 'ทางเดินช้อปปิ้งหลังคาโค้งกระจกสไตล์ยุโรปคลาสสิก',
    massing: 'arcade_vault',
    roofFeature: 'glass_dome',
    palette: { primary: '#78350F', secondary: '#FEF3C7', glass: '#93C5FD', accent: '#D97706', nightGlow: '#FDE68A' },
    engineering: { floorsRange: [3, 9], structuralSystem: 'Barrel Vault Steel-Glass', elevatorCores: 3, parkingSpaces: 320, greenCert: 'Heritage Green' },
    rentBonusPct: 4,
    preferredDistricts: ['commercial', 'tourism'],
  },

  // ================= HOTELS & RESORTS (15 - 20) =================
  {
    id: 'bld_15_five_star_hotel',
    number: 15,
    domain: 'hotel',
    nameTh: 'โรงแรมห้าดาวลักชัวรี',
    nameEn: 'Five-Star Luxury Hotel',
    styleTh: 'หอคอยโรงแรมหรูพร้อมสระว่ายน้ำลอยฟ้าบนชั้นดาดฟ้า',
    massing: 'hotel_slab',
    roofFeature: 'pool_deck',
    palette: { primary: '#1E293B', secondary: '#F8FAFC', glass: '#38BDF8', accent: '#F5C84C', nightGlow: '#FEF08A' },
    engineering: { floorsRange: [8, 42], structuralSystem: 'Shear Wall Hospitality Core', elevatorCores: 6, parkingSpaces: 380, greenCert: 'LEED Gold' },
    rentBonusPct: 6,
    preferredDistricts: ['tourism', 'financial'],
  },
  {
    id: 'bld_16_grand_resort',
    number: 16,
    domain: 'hotel',
    nameTh: 'แกรนด์รีสอร์ตและสปา',
    nameEn: 'Grand Resort & Spa',
    styleTh: 'กลุ่มอาคารรีสอร์ตรูปตัวยูโอบล้อมสระว่ายน้ำและสวนปาล์ม',
    massing: 'resort_courtyard',
    roofFeature: 'pool_deck',
    palette: { primary: '#0E7490', secondary: '#ECFEFF', glass: '#67E8F9', accent: '#F59E0B', nightGlow: '#A5F3FC' },
    engineering: { floorsRange: [4, 16], structuralSystem: 'Tropical Pavilion Concrete', elevatorCores: 4, parkingSpaces: 340, greenCert: 'Green Globe' },
    rentBonusPct: 6,
    preferredDistricts: ['tourism'],
  },
  {
    id: 'bld_17_boutique_hotel',
    number: 17,
    domain: 'hotel',
    nameTh: 'โรงแรมบูติกดีไซน์',
    nameEn: 'Boutique Design Hotel',
    styleTh: 'อาคารดีไซน์ร่วมสมัยพร้อมระเบียงกระจกและรูฟท็อปบาร์',
    massing: 'condo_balconies',
    roofFeature: 'sky_garden',
    palette: { primary: '#3730A3', secondary: '#E0E7FF', glass: '#818CF8', accent: '#F5C84C', nightGlow: '#C7D2FE' },
    engineering: { floorsRange: [5, 22], structuralSystem: 'Architectural Concrete Frame', elevatorCores: 3, parkingSpaces: 160, greenCert: 'LEED Silver' },
    rentBonusPct: 4,
    preferredDistricts: ['tourism', 'commercial'],
  },
  {
    id: 'bld_18_skyline_hotel',
    number: 18,
    domain: 'hotel',
    nameTh: 'สกายไลน์ โฮเทล ทาวเวอร์',
    nameEn: 'Skyline Hotel Tower',
    styleTh: 'ตึกสูงชมวิวเมือง 360 องศาพร้อมจุดชมวิวและเฮลิแพด',
    massing: 'stepped_hq',
    roofFeature: 'observatory',
    palette: { primary: '#0C4A6E', secondary: '#E0F2FE', glass: '#38BDF8', accent: '#F5C84C', nightGlow: '#7DD3FC' },
    engineering: { floorsRange: [10, 48], structuralSystem: 'High-Rise Composite Core', elevatorCores: 6, parkingSpaces: 410, greenCert: 'LEED Gold' },
    rentBonusPct: 7,
    preferredDistricts: ['tourism', 'financial'],
  },
  {
    id: 'bld_19_beachfront_resort',
    number: 19,
    domain: 'hotel',
    nameTh: 'รีสอร์ตวิลล่าริมอ่าว',
    nameEn: 'Waterfront Villa Resort',
    styleTh: 'รีสอร์ตวิลล่าหลังคาลาดเอียงพร้อมสระอินฟินิตี้สีฟ้าคราม',
    massing: 'resort_courtyard',
    roofFeature: 'sky_garden',
    palette: { primary: '#155E75', secondary: '#FEF9C3', glass: '#22D3EE', accent: '#14B8A6', nightGlow: '#99F6E4' },
    engineering: { floorsRange: [3, 12], structuralSystem: 'Coastal Reinforced Frame', elevatorCores: 3, parkingSpaces: 220, greenCert: 'EarthCheck Gold' },
    rentBonusPct: 5,
    preferredDistricts: ['tourism'],
  },
  {
    id: 'bld_20_royal_palace_hotel',
    number: 20,
    domain: 'hotel',
    nameTh: 'โรงแรมรอยัล พาเลซ',
    nameEn: 'Royal Palace Heritage Hotel',
    styleTh: 'โรงแรมพระราชวังสามปีกพร้อมโดมทองคำและลานน้ำพุหน้าอาคาร',
    massing: 'palace_wings',
    roofFeature: 'crown_spire',
    palette: { primary: '#451A03', secondary: '#FEF3C7', glass: '#FDE68A', accent: '#D4AF37', nightGlow: '#FEF08A' },
    engineering: { floorsRange: [6, 26], structuralSystem: 'Grand Masonry-Steel Hybrid', elevatorCores: 6, parkingSpaces: 460, greenCert: 'Heritage Platinum' },
    rentBonusPct: 8,
    preferredDistricts: ['tourism', 'financial'],
  },

  // ================= RESIDENTIAL BUILDINGS (21 - 28) =================
  {
    id: 'bld_21_modern_condo',
    number: 21,
    domain: 'residential',
    nameTh: 'คอนโดมิเนียมโมเดิร์น',
    nameEn: 'Modern High-Rise Condo',
    styleTh: 'คอนโดระเบียงกระจกเรียงชั้นพร้อมสระว่ายน้ำส่วนกลาง',
    massing: 'condo_balconies',
    roofFeature: 'pool_deck',
    palette: { primary: '#065F46', secondary: '#ECFDF5', glass: '#34D399', accent: '#10B981', nightGlow: '#A7F3D0' },
    engineering: { floorsRange: [6, 36], structuralSystem: 'Flat-Slab Concrete Tower', elevatorCores: 4, parkingSpaces: 320, greenCert: 'TREES Gold' },
    rentBonusPct: 4,
    preferredDistricts: ['residential'],
  },
  {
    id: 'bld_22_luxury_penthouse',
    number: 22,
    domain: 'residential',
    nameTh: 'เพนต์เฮาส์ทาวเวอร์หรู',
    nameEn: 'Luxury Penthouse Tower',
    styleTh: 'เรสซิเดนซ์ระดับซูเปอร์ลักชัวรีพร้อมสวนลอยฟ้าส่วนตัว',
    massing: 'penthouse_crown',
    roofFeature: 'sky_garden',
    palette: { primary: '#1E293B', secondary: '#F8FAFC', glass: '#93C5FD', accent: '#F5C84C', nightGlow: '#FDE68A' },
    engineering: { floorsRange: [8, 44], structuralSystem: 'Post-Tensioned Luxury Core', elevatorCores: 5, parkingSpaces: 380, greenCert: 'LEED Gold' },
    rentBonusPct: 6,
    preferredDistricts: ['residential', 'financial'],
  },
  {
    id: 'bld_23_urban_apartment',
    number: 23,
    domain: 'residential',
    nameTh: 'อพาร์ตเมนต์ใจกลางเมือง',
    nameEn: 'Urban Apartment Complex',
    styleTh: 'อพาร์ตเมนต์สมัยใหม่แนวอบอุ่นพร้อมพื้นที่ร้านค้าชั้นล่าง',
    massing: 'department_block',
    roofFeature: 'solar_array',
    palette: { primary: '#334155', secondary: '#F1F5F9', glass: '#60A5FA', accent: '#34D399', nightGlow: '#FEF3C7' },
    engineering: { floorsRange: [4, 20], structuralSystem: 'Precast Concrete Modules', elevatorCores: 3, parkingSpaces: 210, greenCert: 'EDGE Certified' },
    rentBonusPct: 3,
    preferredDistricts: ['residential', 'commercial'],
  },
  {
    id: 'bld_24_garden_residences',
    number: 24,
    domain: 'residential',
    nameTh: 'การ์เดน เรสซิเดนซ์',
    nameEn: 'Garden Terrace Residences',
    styleTh: 'ที่พักอาศัยขั้นบันไดสีเขียวชอุ่มแทรกต้นไม้ทุกชั้น',
    massing: 'eco_terraces',
    roofFeature: 'sky_garden',
    palette: { primary: '#166534', secondary: '#F0FDF4', glass: '#6EE7B7', accent: '#22C55E', nightGlow: '#BBF7D0' },
    engineering: { floorsRange: [4, 24], structuralSystem: 'Terraced Green Concrete', elevatorCores: 3, parkingSpaces: 240, greenCert: 'LEED Platinum' },
    rentBonusPct: 5,
    preferredDistricts: ['residential'],
  },
  {
    id: 'bld_25_townhouse_row',
    number: 25,
    domain: 'residential',
    nameTh: 'ทาวน์เฮาส์สไตล์ยุโรป',
    nameEn: 'European Townhouse Row',
    styleTh: 'แถวทาวน์เฮาส์หลังคาจั่วเรียงตัวสง่างามพร้อมสวนหน้าบ้าน',
    massing: 'townhouse_row',
    roofFeature: 'solar_array',
    palette: { primary: '#7C2D12', secondary: '#FEF3C7', glass: '#BAE6FD', accent: '#D97706', nightGlow: '#FDE68A' },
    engineering: { floorsRange: [3, 6], structuralSystem: 'Brick-Reinforced Masonry', elevatorCores: 1, parkingSpaces: 90, greenCert: 'EcoHome' },
    rentBonusPct: 3,
    preferredDistricts: ['residential'],
  },
  {
    id: 'bld_26_luxury_villa',
    number: 26,
    domain: 'residential',
    nameTh: 'คฤหาสน์วิลล่าส่วนตัว',
    nameEn: 'Private Luxury Villa Estate',
    styleTh: 'คฤหาสน์หรูสไตล์โมเดิร์นพร้อมสระว่ายน้ำและสวนล้อมรอบ',
    massing: 'villa_pool',
    roofFeature: 'pool_deck',
    palette: { primary: '#475569', secondary: '#FFFBEB', glass: '#7DD3FC', accent: '#D4AF37', nightGlow: '#FEF08A' },
    engineering: { floorsRange: [2, 5], structuralSystem: 'Architectural Villa Concrete', elevatorCores: 1, parkingSpaces: 60, greenCert: 'Smart Eco Villa' },
    rentBonusPct: 5,
    preferredDistricts: ['residential', 'tourism'],
  },
  {
    id: 'bld_27_smart_home_complex',
    number: 27,
    domain: 'residential',
    nameTh: 'สมาร์ทโฮม คอมเพล็กซ์',
    nameEn: 'Smart Home Eco Complex',
    styleTh: 'อาคารที่พักอัจฉริยะหลังคาโซลาร์และระบบชาร์จ EV ครบวงจร',
    massing: 'cantilever_tech',
    roofFeature: 'solar_array',
    palette: { primary: '#0F766E', secondary: '#F0FDFA', glass: '#5EEAD4', accent: '#14B8A6', nightGlow: '#99F6E4' },
    engineering: { floorsRange: [4, 22], structuralSystem: 'IoT Smart Modular Frame', elevatorCores: 3, parkingSpaces: 260, greenCert: 'Net-Zero Living' },
    rentBonusPct: 5,
    preferredDistricts: ['residential', 'technology'],
  },
  {
    id: 'bld_28_waterfront_condo',
    number: 28,
    domain: 'residential',
    nameTh: 'คอนโดมิเนียมริมน้ำ',
    nameEn: 'Waterfront Marina Condo',
    styleTh: 'คอนโดวิวอ่าวกระจกโค้งพร้อมท่าจอดเรือและคลับเฮาส์',
    massing: 'hotel_slab',
    roofFeature: 'pool_deck',
    palette: { primary: '#0369A1', secondary: '#F0F9FF', glass: '#38BDF8', accent: '#06B6D4', nightGlow: '#BAE6FD' },
    engineering: { floorsRange: [6, 38], structuralSystem: 'Marine-Grade Shear Tower', elevatorCores: 4, parkingSpaces: 340, greenCert: 'LEED Gold' },
    rentBonusPct: 6,
    preferredDistricts: ['residential', 'tourism'],
  },

  // ================= INDUSTRIAL & LOGISTICS (29 - 33) =================
  {
    id: 'bld_29_automated_factory',
    number: 29,
    domain: 'industrial',
    nameTh: 'โรงงานอัตโนมัติอัจฉริยะ',
    nameEn: 'Smart Automated Factory',
    styleTh: 'หลังคาฟันเลื่อยรับแสงธรรมชาติพร้อมปล่องระบายและท่ออุตสาหกรรม',
    massing: 'factory_sawtooth',
    roofFeature: 'smokestacks',
    palette: { primary: '#7C2D12', secondary: '#CBD5E1', glass: '#94A3B8', accent: '#F97316', nightGlow: '#FDBA74' },
    engineering: { floorsRange: [2, 6], structuralSystem: 'Sawtooth Steel Portal Frame', elevatorCores: 2, parkingSpaces: 280, greenCert: 'ISO 14001' },
    rentBonusPct: 4,
    preferredDistricts: ['industrial'],
  },
  {
    id: 'bld_30_logistics_warehouse',
    number: 30,
    domain: 'industrial',
    nameTh: 'ศูนย์คลังสินค้าโลจิสติกส์',
    nameEn: 'Logistics Distribution Hub',
    styleTh: 'คลังสินค้าขนาดใหญ่พร้อมช่องเทียบรถบรรทุกและแผงโซลาร์บนหลังคา',
    massing: 'warehouse_bays',
    roofFeature: 'solar_array',
    palette: { primary: '#334155', secondary: '#E2E8F0', glass: '#60A5FA', accent: '#EA580C', nightGlow: '#FED7AA' },
    engineering: { floorsRange: [2, 5], structuralSystem: 'Wide-Span Steel Truss', elevatorCores: 2, parkingSpaces: 420, greenCert: 'Green Logistics' },
    rentBonusPct: 4,
    preferredDistricts: ['industrial'],
  },
  {
    id: 'bld_31_solar_power_plant',
    number: 31,
    domain: 'industrial',
    nameTh: 'สถานีพลังงานสะอาดโซลาร์',
    nameEn: 'Clean Solar Power Station',
    styleTh: 'ศูนย์ควบคุมพลังงานพร้อมทุ่งแผงเซลล์แสงอาทิตย์และหม้อแปลงหลัก',
    massing: 'solar_station',
    roofFeature: 'solar_array',
    palette: { primary: '#134E4A', secondary: '#99F6E4', glass: '#2DD4BF', accent: '#14B8A6', nightGlow: '#5EEAD4' },
    engineering: { floorsRange: [2, 5], structuralSystem: 'Photovoltaic Grid Array', elevatorCores: 1, parkingSpaces: 140, greenCert: '100% Renewable' },
    rentBonusPct: 5,
    preferredDistricts: ['industrial', 'technology'],
  },
  {
    id: 'bld_32_ev_gigafactory',
    number: 32,
    domain: 'industrial',
    nameTh: 'กิกะแฟกทอรียานยนต์ไฟฟ้า',
    nameEn: 'EV Mobility Gigafactory',
    styleTh: 'โรงงานไฮเทคสีขาวเงินพร้อมสายพานหุ่นยนต์และหลังคาพลังงานแสงอาทิตย์',
    massing: 'gigafactory',
    roofFeature: 'solar_array',
    palette: { primary: '#1E293B', secondary: '#F8FAFC', glass: '#38BDF8', accent: '#F97316', nightGlow: '#7DD3FC' },
    engineering: { floorsRange: [3, 8], structuralSystem: 'Mega-Bay Steel Grid', elevatorCores: 4, parkingSpaces: 640, greenCert: 'Zero-Carbon Factory' },
    rentBonusPct: 6,
    preferredDistricts: ['industrial', 'technology'],
  },
  {
    id: 'bld_33_port_container_hub',
    number: 33,
    domain: 'industrial',
    nameTh: 'ศูนย์ขนส่งตู้คอนเทนเนอร์ท่าเรือ',
    nameEn: 'Port Container Terminal',
    styleTh: 'ลานตู้คอนเทนเนอร์หลากสีพร้อมเครนโครงเหล็กและอาคารควบคุมท่าเรือ',
    massing: 'port_terminal',
    roofFeature: 'radar_mast',
    palette: { primary: '#1E3A5F', secondary: '#F59E0B', glass: '#38BDF8', accent: '#EF4444', nightGlow: '#FDE047' },
    engineering: { floorsRange: [2, 6], structuralSystem: 'Gantry Crane + Control Tower', elevatorCores: 2, parkingSpaces: 500, greenCert: 'EcoPort Certified' },
    rentBonusPct: 5,
    preferredDistricts: ['industrial'],
  },

  // ================= HEALTHCARE (34 - 37) =================
  {
    id: 'bld_34_metro_hospital',
    number: 34,
    domain: 'healthcare',
    nameTh: 'โรงพยาบาลศูนย์มหานคร',
    nameEn: 'Metropolitan Medical Center',
    styleTh: 'อาคารรูปกากบาทการแพทย์พร้อมลานจอดเฮลิคอปเตอร์ฉุกเฉินสีแดงขาว',
    massing: 'hospital_cross',
    roofFeature: 'med_helipad',
    palette: { primary: '#F8FAFC', secondary: '#CBD5E1', glass: '#38BDF8', accent: '#EF4444', nightGlow: '#BAE6FD' },
    engineering: { floorsRange: [6, 26], structuralSystem: 'Seismic Base-Isolated Core', elevatorCores: 8, parkingSpaces: 520, greenCert: 'WELL Gold' },
    rentBonusPct: 5,
    preferredDistricts: ['residential', 'commercial'],
  },
  {
    id: 'bld_35_specialist_clinic',
    number: 35,
    domain: 'healthcare',
    nameTh: 'คลินิกเฉพาะทางพรีเมียม',
    nameEn: 'Executive Specialist Clinic',
    styleTh: 'ศูนย์การแพทย์กระจกขาวสะอาดตาพร้อมสวนบำบัดด้านหน้า',
    massing: 'clinic_modern',
    roofFeature: 'sky_garden',
    palette: { primary: '#E2E8F0', secondary: '#FFFFFF', glass: '#67E8F9', accent: '#06B6D4', nightGlow: '#A5F3FC' },
    engineering: { floorsRange: [3, 12], structuralSystem: 'Cleanroom Concrete Frame', elevatorCores: 3, parkingSpaces: 190, greenCert: 'WELL Platinum' },
    rentBonusPct: 4,
    preferredDistricts: ['residential', 'financial'],
  },
  {
    id: 'bld_36_biotech_lab',
    number: 36,
    domain: 'healthcare',
    nameTh: 'ศูนย์วิจัยไบโอเทคและการแพทย์',
    nameEn: 'Biotech Research Laboratory',
    styleTh: 'อาคารทรงกระบอกคู่สไตล์ห้องแล็บชีวภาพล้ำสมัยพร้อมระบบกรองอากาศ',
    massing: 'biotech_cylinders',
    roofFeature: 'hvac_cluster',
    palette: { primary: '#0F172A', secondary: '#E2E8F0', glass: '#22D3EE', accent: '#10B981', nightGlow: '#6EE7B7' },
    engineering: { floorsRange: [4, 18], structuralSystem: 'Dual Cylindrical Clean-Lab', elevatorCores: 4, parkingSpaces: 260, greenCert: 'LEED Platinum' },
    rentBonusPct: 6,
    preferredDistricts: ['technology', 'industrial'],
  },
  {
    id: 'bld_37_wellness_center',
    number: 37,
    domain: 'healthcare',
    nameTh: 'ศูนย์เวชศาสตร์ชะลอวัยเวลเนส',
    nameEn: 'Holistic Wellness Sanctuary',
    styleTh: 'อาคารเวลเนสสไตล์รีสอร์ตสีเขียวอ่อนพร้อมสระน้ำแร่บนดาดฟ้า',
    massing: 'resort_courtyard',
    roofFeature: 'sky_garden',
    palette: { primary: '#065F46', secondary: '#F0FDF4', glass: '#A7F3D0', accent: '#34D399', nightGlow: '#D1FAE5' },
    engineering: { floorsRange: [3, 10], structuralSystem: 'Biophilic Timber-Steel', elevatorCores: 3, parkingSpaces: 180, greenCert: 'WELL Platinum' },
    rentBonusPct: 5,
    preferredDistricts: ['tourism', 'residential'],
  },

  // ================= EDUCATION & KNOWLEDGE (38 - 41) =================
  {
    id: 'bld_38_business_university',
    number: 38,
    domain: 'education',
    nameTh: 'มหาวิทยาลัยบริหารธุรกิจ',
    nameEn: 'Global Business University',
    styleTh: 'กลุ่มอาคารเรียนรูปสี่เหลี่ยมล้อมลานกลางพร้อมหอนาฬิกาประจำสถาบัน',
    massing: 'university_quad',
    roofFeature: 'clock_spire',
    palette: { primary: '#7F1D1D', secondary: '#FEF3C7', glass: '#93C5FD', accent: '#D4AF37', nightGlow: '#FDE68A' },
    engineering: { floorsRange: [4, 14], structuralSystem: 'Academic Quadrangle Frame', elevatorCores: 4, parkingSpaces: 360, greenCert: 'Green Campus' },
    rentBonusPct: 4,
    preferredDistricts: ['residential', 'financial'],
  },
  {
    id: 'bld_39_tech_institute',
    number: 39,
    domain: 'education',
    nameTh: 'สถาบันเทคโนโลยีและวิศวกรรม',
    nameEn: 'Institute of Technology',
    styleTh: 'อาคารวิศวกรรมโครงสร้างเหล็กเปลือยพร้อมหอดูดาวและห้องแล็บ',
    massing: 'cantilever_tech',
    roofFeature: 'observatory',
    palette: { primary: '#312E81', secondary: '#E0E7FF', glass: '#60A5FA', accent: '#A855F7', nightGlow: '#C4B5FD' },
    engineering: { floorsRange: [4, 18], structuralSystem: 'Exposed Steel Exoskeleton', elevatorCores: 4, parkingSpaces: 280, greenCert: 'LEED Gold' },
    rentBonusPct: 5,
    preferredDistricts: ['technology'],
  },
  {
    id: 'bld_40_grand_library',
    number: 40,
    domain: 'education',
    nameTh: 'หอสมุดกลางมหานคร',
    nameEn: 'Grand Metropolitan Library',
    styleTh: 'อาคารทรงกลมโรทุนดาหลังคาโดมกระจกส่องสว่างโถงอ่านหนังสือ',
    massing: 'library_rotunda',
    roofFeature: 'glass_dome',
    palette: { primary: '#475569', secondary: '#F8FAFC', glass: '#BAE6FD', accent: '#D4AF37', nightGlow: '#FEF08A' },
    engineering: { floorsRange: [3, 10], structuralSystem: 'Radial Ring Rotunda', elevatorCores: 3, parkingSpaces: 220, greenCert: 'LEED Gold' },
    rentBonusPct: 4,
    preferredDistricts: ['residential', 'commercial'],
  },
  {
    id: 'bld_41_research_campus',
    number: 41,
    domain: 'education',
    nameTh: 'แคมปัสวิจัยและนวัตกรรม',
    nameEn: 'Innovation Research Campus',
    styleTh: 'แคมปัสทรงกระบอกเชื่อมต่อด้วยทางเดินกระจกและสวนพลังงานสะอาด',
    massing: 'biotech_cylinders',
    roofFeature: 'solar_array',
    palette: { primary: '#1E3A8A', secondary: '#DBEAFE', glass: '#38BDF8', accent: '#6366F1', nightGlow: '#93C5FD' },
    engineering: { floorsRange: [4, 16], structuralSystem: 'Connected Pavilion Core', elevatorCores: 4, parkingSpaces: 300, greenCert: 'Net-Zero Campus' },
    rentBonusPct: 5,
    preferredDistricts: ['technology'],
  },

  // ================= ENTERTAINMENT & CULTURE (42 - 45) =================
  {
    id: 'bld_42_imax_cinema',
    number: 42,
    domain: 'entertainment',
    nameTh: 'โรงภาพยนตร์ไอแมกซ์แกรนด์',
    nameEn: 'IMAX Cinema Pavilion',
    styleTh: 'โรงภาพยนตร์จอโค้งพร้อมซุ้มไฟมาร์คีย์และจอดิจิทัลหน้าอาคาร',
    massing: 'cinema_marquee',
    roofFeature: 'hvac_cluster',
    palette: { primary: '#1E1B4B', secondary: '#312E81', glass: '#F472B6', accent: '#F59E0B', nightGlow: '#FDE047' },
    engineering: { floorsRange: [3, 8], structuralSystem: 'Acoustic Long-Span Steel', elevatorCores: 4, parkingSpaces: 440, greenCert: 'LEED Silver' },
    rentBonusPct: 5,
    preferredDistricts: ['tourism', 'commercial'],
  },
  {
    id: 'bld_43_arena_stadium',
    number: 43,
    domain: 'entertainment',
    nameTh: 'สนามกีฬาและคอนเสิร์ตอารีนา',
    nameEn: 'Grand Arena Stadium',
    styleTh: 'สนามกีฬาอารีนารูปวงรีพร้อมวงแหวนไฟสปอร์ตไลต์รอบสนาม',
    massing: 'stadium_bowl',
    roofFeature: 'radar_mast',
    palette: { primary: '#0F172A', secondary: '#E2E8F0', glass: '#38BDF8', accent: '#F59E0B', nightGlow: '#7DD3FC' },
    engineering: { floorsRange: [4, 10], structuralSystem: 'Cable-Net Bowl Roof', elevatorCores: 8, parkingSpaces: 1200, greenCert: 'LEED Gold' },
    rentBonusPct: 7,
    preferredDistricts: ['tourism'],
  },
  {
    id: 'bld_44_opera_theater',
    number: 44,
    domain: 'entertainment',
    nameTh: 'โรงละครโอเปราและหอศิลป์',
    nameEn: 'Grand Opera House & Arts',
    styleTh: 'สถาปัตยกรรมเปลือกหอยสีขาวมุกสะท้อนแสงยามค่ำคืนริมอ่าว',
    massing: 'opera_shells',
    roofFeature: 'observatory',
    palette: { primary: '#F8FAFC', secondary: '#E2E8F0', glass: '#93C5FD', accent: '#D4AF37', nightGlow: '#FEF08A' },
    engineering: { floorsRange: [3, 9], structuralSystem: 'Precast Ribbed Shells', elevatorCores: 4, parkingSpaces: 360, greenCert: 'Cultural Icon' },
    rentBonusPct: 6,
    preferredDistricts: ['tourism', 'commercial'],
  },
  {
    id: 'bld_45_sky_observation_wheel',
    number: 45,
    domain: 'entertainment',
    nameTh: 'ศูนย์บันเทิงและหอชมวิว',
    nameEn: 'Entertainment & Sky Deck Tower',
    styleTh: 'หอคอยบันเทิงพร้อมหอชมวิววงกลมกระจก 360 องศากลางยอด',
    massing: 'imperial_spire',
    roofFeature: 'observatory',
    palette: { primary: '#581C87', secondary: '#F3E8FF', glass: '#E879F9', accent: '#F5C84C', nightGlow: '#F0ABFC' },
    engineering: { floorsRange: [8, 45], structuralSystem: 'Concrete Tripod + Sky Pod', elevatorCores: 4, parkingSpaces: 400, greenCert: 'LEED Gold' },
    rentBonusPct: 7,
    preferredDistricts: ['tourism', 'commercial'],
  },

  // ================= LANDMARKS & SUPERTALL SKYSCRAPERS (46 - 50) =================
  {
    id: 'bld_46_diamond_supertall',
    number: 46,
    domain: 'landmark',
    nameTh: 'ตึกระฟ้าไดมอนด์คริสตัล',
    nameEn: 'Diamond Crystal Supertall',
    styleTh: 'ตึกระฟ้ากระจกเจียระไนเหลี่ยมเพชรเรืองแสงฟ้านีออนตลอดแนวสัน',
    massing: 'diamond_spire',
    roofFeature: 'crown_spire',
    palette: { primary: '#0C4A6E', secondary: '#E0F2FE', glass: '#38BDF8', accent: '#67E8F9', nightGlow: '#A5F3FC' },
    engineering: { floorsRange: [16, 76], structuralSystem: 'Faceted Diagrid Supertall', elevatorCores: 10, parkingSpaces: 720, greenCert: 'LEED Platinum' },
    rentBonusPct: 9,
    preferredDistricts: ['financial', 'technology'],
  },
  {
    id: 'bld_47_golden_crown_tower',
    number: 47,
    domain: 'landmark',
    nameTh: 'หอคอยมงกุฎทองคำเจ้าสัว',
    nameEn: 'Golden Crown Tycoon Tower',
    styleTh: 'ตึกระฟ้าสีน้ำเงินเข้มประดับโครงทองคำและมงกุฎหมุนบนยอดสูงสุด',
    massing: 'golden_crown',
    roofFeature: 'crown_spire',
    palette: { primary: '#0F172A', secondary: '#D4AF37', glass: '#FDE68A', accent: '#F5C84C', nightGlow: '#FEF08A' },
    engineering: { floorsRange: [18, 84], structuralSystem: 'Mega-Column Gold-Clad Core', elevatorCores: 12, parkingSpaces: 860, greenCert: 'LEED Platinum' },
    rentBonusPct: 10,
    preferredDistricts: ['financial'],
  },
  {
    id: 'bld_48_twisted_helix_tower',
    number: 48,
    domain: 'landmark',
    nameTh: 'อาคารเกลียวเฮลิกซ์อนาคต',
    nameEn: 'Twisted Helix Skyscraper',
    styleTh: 'ตึกระฟ้าบิดเกลียว 90 องศาพร้อมสวนแนวตั้งและลานเฮลิคอปเตอร์',
    massing: 'twisted_helix',
    roofFeature: 'helipad',
    palette: { primary: '#1E1B4B', secondary: '#C7D2FE', glass: '#818CF8', accent: '#22D3EE', nightGlow: '#A5B4FC' },
    engineering: { floorsRange: [16, 72], structuralSystem: 'Torsional Core + Rotating Floorplates', elevatorCores: 10, parkingSpaces: 680, greenCert: 'LEED Platinum' },
    rentBonusPct: 9,
    preferredDistricts: ['technology', 'financial'],
  },
  {
    id: 'bld_49_imperial_spire',
    number: 49,
    domain: 'landmark',
    nameTh: 'มหาวิหารตึกระฟ้าอิมพีเรียล',
    nameEn: 'Imperial Spire Landmark',
    styleTh: 'หอคอยลดหลั่นสไตล์อาร์ตเดโคยอดแหลมเสียดฟ้าประดับไฟทองคำ',
    massing: 'imperial_spire',
    roofFeature: 'crown_spire',
    palette: { primary: '#1E293B', secondary: '#E2E8F0', glass: '#60A5FA', accent: '#D4AF37', nightGlow: '#FDE68A' },
    engineering: { floorsRange: [20, 88], structuralSystem: 'Art-Deco Buttressed Core', elevatorCores: 12, parkingSpaces: 840, greenCert: 'LEED Platinum' },
    rentBonusPct: 10,
    preferredDistricts: ['financial', 'tourism'],
  },
  {
    id: 'bld_50_apex_world_trade',
    number: 50,
    domain: 'landmark',
    nameTh: 'เวิลด์เทรดเซ็นเตอร์เอเปกซ์',
    nameEn: 'Apex World Trade Center',
    styleTh: 'อภิมหาตึกระฟ้าแฝดเชื่อมต่อสกายล็อบบี้และเสาอากาศสื่อสารสูงสุดในเมือง',
    massing: 'world_trade_apex',
    roofFeature: 'crown_spire',
    palette: { primary: '#0B132B', secondary: '#CBD5E1', glass: '#38BDF8', accent: '#F5C84C', nightGlow: '#FDE047' },
    engineering: { floorsRange: [22, 96], structuralSystem: 'Twin Super-Frame + Sky Lobby', elevatorCores: 14, parkingSpaces: 1100, greenCert: 'Net-Zero Supertall' },
    rentBonusPct: 12,
    preferredDistricts: ['financial', 'technology', 'commercial'],
  },
];

export const BUILDING_BY_ID: Record<string, BuildingModelDef> = Object.fromEntries(
  BUILDING_CATALOG_50.map((b) => [b.id, b])
);

export function getBuildingModelById(id?: string | null): BuildingModelDef {
  if (id && BUILDING_BY_ID[id]) return BUILDING_BY_ID[id];
  return BUILDING_CATALOG_50[0];
}

/** Deterministically pick a distinct, district-appropriate default building model from the 50 catalog */
export function getDefaultBuildingModelForTile(tileIndex: number, district: DistrictType, purchasePrice: number): string {
  if (purchasePrice >= 850_000) {
    const landmarks = BUILDING_CATALOG_50.filter((b) => b.domain === 'landmark');
    return landmarks[tileIndex % landmarks.length].id;
  }
  const matching = BUILDING_CATALOG_50.filter((b) => b.preferredDistricts.includes(district));
  const pool = matching.length > 0 ? matching : BUILDING_CATALOG_50;
  return pool[tileIndex % pool.length].id;
}
