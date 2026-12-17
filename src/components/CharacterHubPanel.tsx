import React, { useCallback, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Camera,
  Check,
  ChevronLeft,
  ChevronRight,
  Coins,
  Compass,
  Crown,
  Eye,
  History,
  Layers,
  RefreshCw,
  RotateCcw,
  RotateCw,
  Save,
  Search,
  Shirt,
  ShoppingBag,
  Sparkles,
  Trophy,
  User,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  AvatarPreview3D,
  type PreviewCameraAngle,
  type PreviewCameraCommand,
  type StudioLightingMood,
} from './AvatarPreview3D.tsx';
import {
  FASHION_CATALOG,
  FASHION_DEPARTMENT_META,
  getEffectiveItemPrice,
  getFashionItem,
  getItemDepartment,
  getSignatureCharacterById,
  HAIR_COLORS,
  NEW_OUTFITS_50,
  PREMIUM_COLLECTIONS,
  RARITY_META,
  SIGNATURE_CHARACTER_MODELS,
  SKIN_TONES,
  SLOT_META,
  type SignatureCharacterModelDef,
} from '../shared/avatarCatalog.ts';
import { biText } from '../shared/settings.ts';
import type {
  AppLanguage,
  AvatarAnimState,
  AvatarConfig,
  FashionDepartment,
  FashionItemDef,
  FashionSlot,
  PlayerWardrobeState,
} from '../shared/types.ts';

interface CharacterHubPanelProps {
  wardrobe: PlayerWardrobeState;
  onUpdateWardrobe: (next: PlayerWardrobeState) => void;
  onSyncAvatarToMatch?: (avatar: AvatarConfig) => void;
  onNotify: (msg: string) => void;
  onClose?: () => void;
  lang: AppLanguage;
  playerStats: {
    properties: number;
    businesses: number;
    wins: number;
    netWorth: number;
    matches: number;
  };
  accentColor?: string;
}

const SLOT_ORDER: FashionSlot[] = [
  'headwear',
  'hairstyle',
  'upper',
  'lower',
  'shoes',
  'glasses',
  'neck',
  'back',
  'hand',
  'aura',
];

const DEPARTMENTS: FashionDepartment[] = [
  'executive_boutique',
  'luxury_fashion',
  'premium_shoes',
  'jewelry_accessories',
  'hair_studio',
  'royal_collection',
  'limited_gallery',
];

const ALL_10_ANIMS: { id: AvatarAnimState; th: string; en: string }[] = [
  { id: 'idle', th: 'ยืนนิ่ง', en: 'Idle' },
  { id: 'move', th: 'เดิน', en: 'Walk' },
  { id: 'run', th: 'วิ่ง', en: 'Run' },
  { id: 'turn', th: 'หมุนตัว', en: 'Turn' },
  { id: 'dice_roll', th: 'ทอยเต๋า', en: 'Roll' },
  { id: 'purchase', th: 'ซื้อโฉนด', en: 'Deal' },
  { id: 'victory', th: 'ชนะเลิศ', en: 'Victory' },
  { id: 'defeat', th: 'พ่ายแพ้', en: 'Defeat' },
  { id: 'greeting', th: 'ทักทาย', en: 'Greet' },
  { id: 'fashion_pose', th: 'โพสแฟชั่น', en: 'Pose' },
];

function applyItemToAvatar(base: AvatarConfig, item: FashionItemDef): AvatarConfig {
  const next = { ...base };
  // Switching main outfit/headwear/cape slots transitions smoothly from a fixed signature model to custom fashion
  if (item.slot === 'upper' || item.slot === 'lower' || item.slot === 'headwear' || item.slot === 'back') {
    next.signatureModel = null;
  }
  switch (item.slot) {
    case 'headwear': next.headwear = item.id; break;
    case 'hairstyle': next.hairStyle = item.id; break;
    case 'upper': next.upper = item.id; break;
    case 'lower': next.lower = item.id; break;
    case 'shoes': next.shoes = item.id; break;
    case 'glasses': next.glasses = item.id; break;
    case 'neck': next.neck = item.id; break;
    case 'back': next.back = item.id; break;
    case 'hand': next.hand = item.id; break;
    case 'aura': next.aura = item.id; break;
  }
  return next;
}

export const CharacterHubPanel: React.FC<CharacterHubPanelProps> = ({
  wardrobe,
  onUpdateWardrobe,
  onSyncAvatarToMatch,
  onNotify,
  onClose,
  lang,
  playerStats,
  accentColor = '#D4AF37',
}) => {
  const [mode, setMode] = useState<'models' | 'mall' | 'customize' | 'collections' | 'history'>('models');
  const [department, setDepartment] = useState<FashionDepartment>('executive_boutique');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedSlot, setSelectedSlot] = useState<FashionSlot>('upper');
  const [animState, setAnimState] = useState<AvatarAnimState>('idle');
  const [cameraAngle, setCameraAngle] = useState<PreviewCameraAngle>('front');
  const [zoomLevel, setZoomLevel] = useState<number>(1);
  const [cameraRailOpen, setCameraRailOpen] = useState<boolean>(true);
  const [autoRotate, setAutoRotate] = useState<boolean>(false);
  const [studioMood, setStudioMood] = useState<StudioLightingMood>('ue5_studio');
  const [showReferencePip, setShowReferencePip] = useState<boolean>(true);
  const [previewCamCmd, setPreviewCamCmd] = useState<PreviewCameraCommand | null>(null);
  const captureFnRef = useRef<(() => string | null) | null>(null);
  const [previewOverride, setPreviewOverride] = useState<AvatarConfig | null>(null);
  const [focusedItem, setFocusedItem] = useState<FashionItemDef | null>(NEW_OUTFITS_50[0] || FASHION_CATALOG[0] || null);
  const [presetName, setPresetName] = useState('');
  const [busyItemId, setBusyItemId] = useState<string | null>(null);

  const issuePreviewCam = useCallback((type: PreviewCameraCommand['type']) => {
    if (type === 'front' || type === 'side' || type === 'back') {
      setCameraAngle(type);
    }
    setPreviewCamCmd({ type, seq: Date.now() + Math.random() });
  }, []);

  const handleDownloadShowcase = useCallback(() => {
    const dataUrl = captureFnRef.current?.();
    if (!dataUrl) {
      onNotify(biText(lang, 'ไม่สามารถจับภาพสตูดิโอ 3D ได้ในขณะนี้', 'Unable to capture 3D showcase frame'));
      return;
    }
    const link = document.createElement('a');
    link.href = dataUrl;
    link.download = `haute-couture-tycoon-${Date.now()}.png`;
    link.click();
    onNotify(biText(lang, 'บันทึกภาพ Character Showcase ความละเอียดสูงแล้ว', 'Saved HD Character Showcase PNG'));
  }, [lang, onNotify]);

  const displayAvatar = previewOverride || wardrobe.equipped;
  const activeSignatureModel = useMemo(
    () => getSignatureCharacterById(displayAvatar.signatureModel),
    [displayAvatar.signatureModel]
  );
  const ownedSet = useMemo(() => new Set(wardrobe.ownedItemIds), [wardrobe.ownedItemIds]);

  const departmentItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return FASHION_CATALOG.filter((item) => {
      if (item.price <= 0 && !item.outfitNumber) return false;
      const depMatch = q ? true : getItemDepartment(item) === department;
      if (!depMatch) return false;
      if (!q) return true;
      return (
        item.nameTh.toLowerCase().includes(q) ||
        item.nameEn.toLowerCase().includes(q) ||
        (item.outfitNumber && `#${item.outfitNumber}`.includes(q))
      );
    });
  }, [department, searchQuery]);

  const ownedNewOutfitsCount = useMemo(
    () => NEW_OUTFITS_50.filter((o) => ownedSet.has(o.id)).length,
    [ownedSet]
  );

  const milestoneItems = useMemo(
    () => FASHION_CATALOG.filter((item) => Boolean(item.unlockRequirement)),
    []
  );

  const ownedInSlot = useMemo(
    () => FASHION_CATALOG.filter((i) => i.slot === selectedSlot && ownedSet.has(i.id)),
    [selectedSlot, ownedSet]
  );

  const commitEquipped = (nextAvatar: AvatarConfig) => {
    const nextWardrobe: PlayerWardrobeState = {
      ...wardrobe,
      equipped: nextAvatar,
    };
    setPreviewOverride(null);
    onUpdateWardrobe(nextWardrobe);
    onSyncAvatarToMatch?.(nextAvatar);
  };

  const handleSelectSignatureModel = (model: SignatureCharacterModelDef, equipNow: boolean) => {
    const nextAvatar: AvatarConfig = { ...model.avatar };
    if (equipNow) {
      commitEquipped(nextAvatar);
      setAnimState('idle');
      onNotify(
        biText(
          lang,
          `เปลี่ยนตัวละคร 3D เป็น "${model.nameTh}" เรียบร้อยแล้ว`,
          `Equipped 3D Character Model: "${model.nameEn}"`
        )
      );
    } else {
      setPreviewOverride(nextAvatar);
      setAnimState('idle');
    }
  };

  const handleSelectAndTryOn = (item: FashionItemDef) => {
    setFocusedItem(item);
    const next = applyItemToAvatar(displayAvatar, item);
    setPreviewOverride(next);
    setAnimState('fashion_pose');
  };

  const handleTryOnCollection = (itemIds: string[]) => {
    let next = { ...wardrobe.equipped };
    for (const id of itemIds) {
      const it = getFashionItem(id);
      if (it) next = applyItemToAvatar(next, it);
    }
    setPreviewOverride(next);
    setAnimState('victory');
    onNotify(biText(lang, 'กำลังลองสวมใส่คอลเลกชันพรีเมียมบนหุ่น 3D', 'Previewing full Premium Collection on 3D avatar'));
  };

  const handlePurchaseItem = async (item: FashionItemDef) => {
    if (ownedSet.has(item.id) || busyItemId) return;
    setBusyItemId(item.id);
    try {
      const res = await fetch('/api/shop/purchase', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          itemId: item.id,
          styleCoins: wardrobe.styleCoins,
          ownedItemIds: wardrobe.ownedItemIds,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        onNotify(data.error || biText(lang, 'ไม่สามารถซื้อไอเทมได้', 'Purchase failed'));
        return;
      }
      const nextAvatar = applyItemToAvatar(wardrobe.equipped, item);
      const history = data.purchaseRecord
        ? [data.purchaseRecord, ...(wardrobe.purchaseHistory || [])].slice(0, 60)
        : wardrobe.purchaseHistory || [];
      const nextWardrobe: PlayerWardrobeState = {
        ...wardrobe,
        styleCoins: data.styleCoins,
        ownedItemIds: data.ownedItemIds,
        equipped: nextAvatar,
        purchaseHistory: history,
      };
      setPreviewOverride(null);
      setAnimState('purchase');
      onUpdateWardrobe(nextWardrobe);
      onSyncAvatarToMatch?.(nextAvatar);
      onNotify(data.message || biText(lang, `ซื้อ ${item.nameTh} สำเร็จ!`, `Purchased ${item.nameEn}!`));
    } catch {
      onNotify(biText(lang, 'เชื่อมต่อร้านค้าไม่สำเร็จ', 'Failed to contact shop server'));
    } finally {
      setBusyItemId(null);
    }
  };

  const handleClaimMilestone = async (item: FashionItemDef) => {
    if (!item.unlockRequirement || busyItemId) return;
    setBusyItemId(item.id);
    try {
      const res = await fetch('/api/shop/claim-reward', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          itemId: item.id,
          stats: playerStats,
          ownedItemIds: wardrobe.ownedItemIds,
          claimedRewardIds: wardrobe.claimedRewardIds,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        onNotify(data.error || biText(lang, 'ยังไม่ผ่านเงื่อนไขรับรางวัล', 'Requirement not met yet'));
        return;
      }
      const nextAvatar = applyItemToAvatar(wardrobe.equipped, item);
      const nextWardrobe: PlayerWardrobeState = {
        ...wardrobe,
        styleCoins: wardrobe.styleCoins + (data.bonusCoins || 0),
        ownedItemIds: data.ownedItemIds,
        claimedRewardIds: data.claimedRewardIds,
        equipped: nextAvatar,
      };
      setAnimState('victory');
      onUpdateWardrobe(nextWardrobe);
      onSyncAvatarToMatch?.(nextAvatar);
      onNotify(data.message);
    } catch {
      onNotify(biText(lang, 'ไม่สามารถรับรางวัลได้ในขณะนี้', 'Unable to claim reward'));
    } finally {
      setBusyItemId(null);
    }
  };

  const handleSavePreset = () => {
    const clean = presetName.trim() || `${biText(lang, 'ชุดแฟชั่น', 'Preset')} #${wardrobe.presets.length + 1}`;
    const nextWardrobe: PlayerWardrobeState = {
      ...wardrobe,
      presets: [
        { id: `pre_${Date.now()}`, name: clean, avatar: { ...displayAvatar }, savedAt: Date.now() },
        ...wardrobe.presets,
      ].slice(0, 10),
    };
    onUpdateWardrobe(nextWardrobe);
    setPresetName('');
    onNotify(biText(lang, `บันทึกชุด "${clean}" เรียบร้อย (สูงสุด 10 ชุด)`, `Saved outfit preset "${clean}" (max 10)`));
  };

  const focusedEffectivePrice = focusedItem ? getEffectiveItemPrice(focusedItem) : 0;
  const focusedOwned = focusedItem ? ownedSet.has(focusedItem.id) : false;

  return (
    <div className="fixed inset-0 z-50 bg-[#050C1B]/96 flex items-center justify-center p-2 md:p-4">
      <div className="w-full max-w-[1520px] h-[94vh] bg-[#0B152B] border border-[#D4AF37]/45 rounded-2xl shadow-2xl flex flex-col overflow-hidden">
        {/* Top Commercial Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 border-b border-white/10 bg-[#081022]">
          <div className="flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-[#F5C84C] to-[#B45309] flex items-center justify-center text-[#071020] shrink-0">
              <Crown className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-xl md:text-2xl font-display font-bold text-white leading-tight">
                {biText(lang, 'ศูนย์ตัวละคร 3D และห้างแฟชั่นเจ้าสัว (+50 ชุดใหม่)', '3D Character Center & Tycoon Fashion Mall (+50 Outfits)')}
              </h2>
              <p className="text-sm text-slate-300">
                {biText(
                  lang,
                  'แฟชั่นตกแต่ง 100% ไม่มีผลต่อการแข่งขัน · ท่าทาง 10 รูปแบบ · หมุนดู 360° และบันทึกชุดได้ 10 สล็อต',
                  '100% Cosmetic Fashion · 10 Smooth Animations · 360° Showroom & 10 Preset Slots'
                )}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 flex-wrap">
            <div className="flex items-center gap-1.5 bg-[#0F1E3A] p-1 rounded-xl border border-white/10">
              {([
                { id: 'models', icon: Layers, th: 'โมเดล 3D (4 รุ่น)', en: '3D Models (4)' },
                { id: 'mall', icon: ShoppingBag, th: 'ห้างแฟชั่น 7 แผนก', en: '7-Dept Mall' },
                { id: 'customize', icon: User, th: 'รูปลักษณ์ & ตู้เสื้อผ้า', en: 'Body & Wardrobe' },
                { id: 'collections', icon: Trophy, th: 'คอลเลกชัน & รางวัล', en: 'Collections' },
                { id: 'history', icon: History, th: 'ประวัติการซื้อ', en: 'History' },
              ] as const).map((t) => {
                const Icon = t.icon;
                return (
                  <button
                    key={t.id}
                    onClick={() => setMode(t.id)}
                    className={`flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-bold transition cursor-pointer whitespace-nowrap ${
                      mode === t.id ? 'bg-[#D4AF37] text-[#071020]' : 'text-slate-300 hover:bg-white/10'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                    {lang === 'en' ? t.en : t.th}
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-2 px-4 py-2 rounded-xl bg-[#132240] border border-[#D4AF37]/45">
              <Coins className="w-5 h-5 text-[#F5C84C]" />
              <span className="text-base font-number font-bold text-[#F5C84C]">
                {wardrobe.styleCoins.toLocaleString('th-TH')}
              </span>
            </div>

            {onClose && (
              <button
                onClick={onClose}
                className="w-10 h-10 rounded-xl bg-white/5 hover:bg-white/15 border border-white/10 flex items-center justify-center text-white cursor-pointer"
                aria-label="Close"
              >
                <X className="w-5 h-5" />
              </button>
            )}
          </div>
        </div>

        {/* Commercial 3-Column Body */}
        <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 min-h-0 overflow-hidden">
          {/* LEFT COLUMN (3 cols): Signature 3D Roster Spec OR 7 Fashion Mall Departments OR Character Appearance */}
          <div className="lg:col-span-3 border-r border-white/10 bg-[#081226] p-4 overflow-y-auto space-y-4">
            {mode === 'models' ? (
              <div className="space-y-4">
                <div>
                  <div className="text-base font-bold text-[#F5C84C] flex items-center gap-2">
                    <Layers className="w-5 h-5" />
                    {biText(lang, 'สเปกโมเดลตัวละคร 3D', '3D Character Asset Specs')}
                  </div>
                  <p className="text-xs text-slate-300 mt-1 leading-relaxed">
                    {biText(
                      lang,
                      'เลือกโมเดลตัวละครเกม 3D ระดับพรีเมียมทั้ง 4 คาแรกเตอร์ สัดส่วนสมจริงพร้อมริกแอนิเมชันครบ 10 ท่าทาง วัสดุ PBR และมุมกล้องสตูดิโอ 360°',
                      'Select from 4 stylized-realistic AAA 3D millionaire characters built with PBR shaders, clean silhouette, and full 10-animation skeletal rig.'
                    )}
                  </p>
                </div>

                {/* Quick Roster List */}
                <div className="space-y-2">
                  {SIGNATURE_CHARACTER_MODELS.map((m, idx) => {
                    const isEquipped = wardrobe.equipped.signatureModel === m.id && !previewOverride;
                    const isViewing = displayAvatar.signatureModel === m.id;
                    return (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => handleSelectSignatureModel(m, true)}
                        className={`w-full p-2.5 rounded-xl border text-left flex items-center gap-3 transition cursor-pointer ${
                          isViewing
                            ? 'bg-[#142548] border-[#F5C84C]'
                            : 'bg-[#0E1B36] border-white/10 hover:border-white/30'
                        }`}
                      >
                        <img
                          src={m.referenceImage}
                          alt={m.nameEn}
                          className="w-12 h-14 rounded-lg object-cover object-top border border-white/20 shrink-0 bg-[#060A14]"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-1">
                            <span className="text-[11px] font-number font-bold text-[#00E5FF]">
                              MODEL 0{idx + 1}
                            </span>
                            {isEquipped && (
                              <span className="text-[10px] font-bold text-emerald-400 flex items-center gap-0.5">
                                <Check className="w-3 h-3" /> {biText(lang, 'ใช้งาน', 'Active')}
                              </span>
                            )}
                          </div>
                          <div className="text-sm font-bold text-white truncate">
                            {lang === 'en' ? m.nameEn : m.nameTh}
                          </div>
                          <div className="text-[11px] text-slate-300 truncate">
                            {lang === 'en' ? m.roleEn : m.roleTh}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>

                {/* Production Quality Breakdown */}
                <div className="p-3.5 rounded-xl bg-[#0F1E3A] border border-white/10 space-y-2 text-xs">
                  <div className="font-bold text-[#F5C84C]">
                    {biText(lang, 'คุณสมบัติโมเดลเกม 3D', 'Game-Ready 3D Pipeline')}
                  </div>
                  <div className="flex justify-between text-slate-300">
                    <span>{biText(lang, 'วัสดุเรนเดอร์', 'Shading')}</span>
                    <span className="font-bold text-white">PBR Cloth / Leather / Gold</span>
                  </div>
                  <div className="flex justify-between text-slate-300">
                    <span>{biText(lang, 'สัดส่วนโครงกระดูก', 'Rig Proportions')}</span>
                    <span className="font-bold text-white">Heroic Full-Body</span>
                  </div>
                  <div className="flex justify-between text-slate-300">
                    <span>{biText(lang, 'แอนิเมชันรองรับ', 'Animations')}</span>
                    <span className="font-bold text-[#00E5FF]">10 Live Game States</span>
                  </div>
                  <div className="flex justify-between text-slate-300">
                    <span>{biText(lang, 'มุมมองสตูดิโอ', 'Showcase View')}</span>
                    <span className="font-bold text-white">Front 3/4 · 360° Orbit</span>
                  </div>
                </div>
              </div>
            ) : mode === 'mall' ? (
              <>
                <div className="relative">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                  <input
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder={biText(lang, 'ค้นหาชุด #1-#50 หรือชื่อชุด...', 'Search outfit #1-#50...')}
                    className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-[#0F1E3A] border border-white/15 text-sm text-white placeholder:text-slate-400"
                  />
                </div>

                <div>
                  <div className="text-sm font-bold text-[#F5C84C] mb-2">
                    {biText(lang, 'แผนกแฟชั่นทั้ง 7 หมวดหมู่', '7 Fashion Mall Departments')}
                  </div>
                  <div className="space-y-1.5">
                    {DEPARTMENTS.map((dep) => {
                      const meta = FASHION_DEPARTMENT_META[dep];
                      const count = FASHION_CATALOG.filter(
                        (i) => (i.price > 0 || i.outfitNumber) && getItemDepartment(i) === dep
                      ).length;
                      return (
                        <button
                          key={dep}
                          onClick={() => {
                            setDepartment(dep);
                            setSearchQuery('');
                          }}
                          className={`w-full px-3.5 py-2.5 rounded-xl border text-left flex items-center justify-between transition cursor-pointer ${
                            department === dep && !searchQuery
                              ? 'bg-[#D4AF37]/20 border-[#F5C84C] text-white'
                              : 'bg-[#0E1B36] border-white/10 text-slate-200 hover:border-white/25'
                          }`}
                        >
                          <span className="flex items-center gap-2 text-sm font-bold min-w-0 truncate">
                            <span
                              className="w-2.5 h-2.5 rounded-full shrink-0"
                              style={{ backgroundColor: meta.accent }}
                            />
                            <span className="truncate">{lang === 'en' ? meta.labelEn : meta.labelTh}</span>
                          </span>
                          <span className="text-xs font-number px-2 py-0.5 rounded bg-white/10 text-slate-200 shrink-0">
                            {count}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Collection Progress Widget */}
                <div className="p-3.5 rounded-xl bg-[#0F1E3A] border border-[#D4AF37]/30 space-y-2">
                  <div className="flex items-center justify-between text-sm font-bold text-white">
                    <span>{biText(lang, 'สะสมชุดแฟชั่น 50 แบบ', '50-Outfit Collection')}</span>
                    <span className="text-[#F5C84C] font-number">{ownedNewOutfitsCount}/50</span>
                  </div>
                  <div className="w-full h-2.5 rounded-full bg-white/10 overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-[#38BDF8] to-[#F5C84C]"
                      style={{ width: `${Math.round((ownedNewOutfitsCount / 50) * 100)}%` }}
                    />
                  </div>
                </div>
              </>
            ) : (
              <div className="space-y-4">
                <div className="text-base font-bold text-[#F5C84C] flex items-center gap-2">
                  <User className="w-5 h-5" />
                  {biText(lang, 'ปรับแต่งสรีระและใบหน้า', 'Body & Appearance')}
                </div>

                <div>
                  <label className="text-sm text-slate-300 block mb-1.5">{biText(lang, 'เพศตัวละคร', 'Gender')}</label>
                  <div className="grid grid-cols-2 gap-2">
                    {(['male', 'female'] as const).map((g) => (
                      <button
                        key={g}
                        onClick={() => commitEquipped({ ...wardrobe.equipped, gender: g })}
                        className={`py-2.5 rounded-xl text-sm font-bold cursor-pointer ${
                          wardrobe.equipped.gender === g
                            ? 'bg-[#D4AF37] text-[#071020]'
                            : 'bg-white/5 text-slate-200 hover:bg-white/10'
                        }`}
                      >
                        {g === 'male' ? biText(lang, 'ผู้บริหารชาย', 'Male') : biText(lang, 'ผู้บริหารหญิง', 'Female')}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="text-sm text-slate-300 block mb-1.5">{biText(lang, 'โครงสร้างรูปร่าง', 'Body Build')}</label>
                  <div className="grid grid-cols-3 gap-1.5">
                    {([
                      { id: 'slim', th: 'เพรียว', en: 'Slim' },
                      { id: 'standard', th: 'มาตรฐาน', en: 'Standard' },
                      { id: 'athletic', th: 'สมส่วน', en: 'Athletic' },
                    ] as const).map((b) => (
                      <button
                        key={b.id}
                        onClick={() => commitEquipped({ ...wardrobe.equipped, build: b.id })}
                        className={`py-2 rounded-xl text-sm font-bold cursor-pointer ${
                          wardrobe.equipped.build === b.id
                            ? 'bg-[#38BDF8] text-[#071020]'
                            : 'bg-white/5 text-slate-200 hover:bg-white/10'
                        }`}
                      >
                        {lang === 'en' ? b.en : b.th}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="text-sm text-slate-300 block mb-2">{biText(lang, 'โทนสีผิว', 'Skin Tone')}</label>
                  <div className="flex flex-wrap gap-2">
                    {SKIN_TONES.map((st) => (
                      <button
                        key={st.id}
                        title={lang === 'en' ? st.labelEn : st.labelTh}
                        onClick={() => commitEquipped({ ...wardrobe.equipped, skinTone: st.hex })}
                        className={`w-9 h-9 rounded-full border-2 cursor-pointer transition ${
                          wardrobe.equipped.skinTone === st.hex ? 'border-[#F5C84C] scale-110' : 'border-white/25'
                        }`}
                        style={{ background: st.hex }}
                      />
                    ))}
                  </div>
                </div>

                <div>
                  <label className="text-sm text-slate-300 block mb-2">{biText(lang, 'สีผม', 'Hair Color')}</label>
                  <div className="flex flex-wrap gap-2">
                    {HAIR_COLORS.map((hc) => (
                      <button
                        key={hc.id}
                        title={lang === 'en' ? hc.labelEn : hc.labelTh}
                        onClick={() => commitEquipped({ ...wardrobe.equipped, hairColor: hc.hex })}
                        className={`w-9 h-9 rounded-full border-2 cursor-pointer transition ${
                          wardrobe.equipped.hairColor === hc.hex ? 'border-[#F5C84C] scale-110' : 'border-white/25'
                        }`}
                        style={{ background: hc.hex }}
                      />
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* CENTER COLUMN (4 cols): AAA Haute Couture 360° Cinematic Showcase + Collapsible Vertical Camera Rail */}
          <div className="lg:col-span-4 bg-[#060A14] border-r border-white/10 flex flex-col min-h-[340px]">
            <div className="flex-1 relative min-h-0">
              <AvatarPreview3D
                avatar={displayAvatar}
                animState={animState}
                accentColor={accentColor}
                cameraAngle={cameraAngle}
                zoomLevel={zoomLevel}
                autoRotate={autoRotate}
                studioMood={studioMood}
                cameraCommand={previewCamCmd}
                onRegisterCapture={(fn) => {
                  captureFnRef.current = fn;
                }}
              />

              {/* Top-Left Studio Lighting Mood Selector + Reference Toggle */}
              <div className="absolute top-3 left-3 z-20 flex flex-col items-start gap-1.5">
                <div className="flex items-center gap-1 bg-[#060A14]/92 border border-[#00E5FF]/30 rounded-xl p-1">
                  {([
                    { id: 'ue5_studio', th: 'สตูดิโอ UE5', en: 'UE5 Studio' },
                    { id: 'midnight_runway', th: 'รันเวย์', en: 'Runway' },
                    { id: 'golden_gala', th: 'กาล่า', en: 'Gala' },
                    { id: 'obsidian_editorial', th: 'มืดหรู', en: 'Obsidian' },
                  ] as const).map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setStudioMood(m.id)}
                      className={`px-2 py-1 rounded-lg text-[11px] font-bold transition-colors whitespace-nowrap cursor-pointer ${
                        studioMood === m.id
                          ? 'bg-[#D4AF37] text-[#050811]'
                          : 'text-slate-300 hover:text-white hover:bg-white/10'
                      }`}
                    >
                      {lang === 'en' ? m.en : m.th}
                    </button>
                  ))}
                </div>

                {activeSignatureModel && (
                  <button
                    type="button"
                    onClick={() => setShowReferencePip((v) => !v)}
                    className={`px-2.5 py-1 rounded-lg border text-[11px] font-bold flex items-center gap-1.5 cursor-pointer transition-colors ${
                      showReferencePip
                        ? 'bg-[#D4AF37]/20 border-[#F5C84C] text-[#F5C84C]'
                        : 'bg-[#060A14]/90 border-white/15 text-slate-300 hover:text-white'
                    }`}
                  >
                    <Eye className="w-3.5 h-3.5" />
                    {showReferencePip
                      ? biText(lang, 'ซ่อนภาพต้นฉบับ', 'Hide Ref')
                      : biText(lang, 'เทียบภาพต้นฉบับ', 'Show Ref')}
                  </button>
                )}
              </div>

              {/* Bottom-Left Reference Character Comparison Card */}
              {activeSignatureModel && showReferencePip && (
                <div
                  className={`absolute left-3 z-20 w-24 sm:w-28 rounded-xl overflow-hidden border border-[#D4AF37]/65 bg-[#060A14]/95 shadow-2xl ${
                    previewOverride ? 'bottom-16' : 'bottom-3'
                  }`}
                >
                  <img
                    src={activeSignatureModel.referenceImage}
                    alt={activeSignatureModel.nameEn}
                    className="w-full aspect-[3/4] object-cover object-top bg-[#0B1224]"
                  />
                  <div className="px-2 py-1 bg-[#081022] border-t border-white/10">
                    <div className="text-[10px] font-bold text-[#F5C84C] truncate">
                      {biText(lang, 'ต้นฉบับอ้างอิง', 'Reference')}
                    </div>
                    <div className="text-[10px] text-slate-300 truncate">
                      {lang === 'en' ? activeSignatureModel.nameEn : activeSignatureModel.nameTh}
                    </div>
                  </div>
                </div>
              )}

              {/* Right-Side Collapsible Vertical 360° Camera Rail (ซ่อนได้) */}
              <div className="absolute top-3 right-3 z-20 flex flex-col items-end gap-1.5">
                <button
                  type="button"
                  onClick={() => setCameraRailOpen((v) => !v)}
                  className="px-2 py-1.5 rounded-xl bg-[#060A14]/95 border border-[#00E5FF]/45 text-[#00E5FF] hover:text-[#FFD166] hover:border-[#FFD166] text-[11px] font-extrabold flex items-center gap-1 cursor-pointer shadow-lg"
                  title={
                    cameraRailOpen
                      ? biText(lang, 'ซ่อนแถบกล้อง 360° แนวตั้ง', 'Hide Vertical 360° Camera Controls')
                      : biText(lang, 'แสดงแถบกล้อง 360° แนวตั้ง', 'Show Vertical 360° Camera Controls')
                  }
                >
                  <Compass className="w-3.5 h-3.5 shrink-0" />
                  <span>360°</span>
                  {cameraRailOpen ? <ChevronRight className="w-3.5 h-3.5" /> : <ChevronLeft className="w-3.5 h-3.5" />}
                </button>

                {cameraRailOpen && (
                  <div className="flex flex-col items-center gap-1 p-1.5 rounded-xl bg-[#060A14]/95 border border-white/15 shadow-2xl w-11">
                    <button
                      type="button"
                      onClick={() => issuePreviewCam('rotate_left')}
                      className="w-8 h-8 rounded-lg bg-white/5 hover:bg-white/15 text-slate-200 flex items-center justify-center cursor-pointer"
                      title={biText(lang, 'หมุนซ้าย 360°', 'Orbit Left')}
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => issuePreviewCam('rotate_right')}
                      className="w-8 h-8 rounded-lg bg-white/5 hover:bg-white/15 text-slate-200 flex items-center justify-center cursor-pointer"
                      title={biText(lang, 'หมุนขวา 360°', 'Orbit Right')}
                    >
                      <RotateCw className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => issuePreviewCam('tilt_up')}
                      className="w-8 h-8 rounded-lg bg-white/5 hover:bg-white/15 text-slate-200 flex items-center justify-center cursor-pointer"
                      title={biText(lang, 'เงยมุมกล้อง', 'Tilt Up')}
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => issuePreviewCam('tilt_down')}
                      className="w-8 h-8 rounded-lg bg-white/5 hover:bg-white/15 text-slate-200 flex items-center justify-center cursor-pointer"
                      title={biText(lang, 'ก้มมุมกล้อง', 'Tilt Down')}
                    >
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>
                    <div className="w-6 h-px bg-white/10 my-0.5" />
                    <button
                      type="button"
                      onClick={() => {
                        setZoomLevel((z) => Math.min(1.5, Number((z + 0.15).toFixed(2))));
                        issuePreviewCam('zoom_in');
                      }}
                      className="w-8 h-8 rounded-lg bg-white/5 hover:bg-white/15 text-slate-200 flex items-center justify-center cursor-pointer"
                      title={biText(lang, 'ซูมเข้า', 'Zoom In')}
                    >
                      <ZoomIn className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setZoomLevel((z) => Math.max(0.75, Number((z - 0.15).toFixed(2))));
                        issuePreviewCam('zoom_out');
                      }}
                      className="w-8 h-8 rounded-lg bg-white/5 hover:bg-white/15 text-slate-200 flex items-center justify-center cursor-pointer"
                      title={biText(lang, 'ซูมออก', 'Zoom Out')}
                    >
                      <ZoomOut className="w-3.5 h-3.5" />
                    </button>
                    <div className="w-6 h-px bg-white/10 my-0.5" />
                    <button
                      type="button"
                      onClick={() => issuePreviewCam('portrait')}
                      className="w-8 py-1 rounded-lg bg-white/5 hover:bg-[#D4AF37] hover:text-[#050811] text-[10px] font-extrabold text-[#FFD166] cursor-pointer"
                      title={biText(lang, 'ซูมใบหน้า & เครื่องประดับ', 'Portrait Close-Up')}
                    >
                      {biText(lang, 'ใกล้', 'Face')}
                    </button>
                    <button
                      type="button"
                      onClick={() => issuePreviewCam('full_body')}
                      className="w-8 py-1 rounded-lg bg-white/5 hover:bg-[#D4AF37] hover:text-[#050811] text-[10px] font-extrabold text-slate-200 cursor-pointer"
                      title={biText(lang, 'เต็มตัว (ด้านหน้า)', 'Full Body Front')}
                    >
                      {biText(lang, 'เต็ม', 'Full')}
                    </button>
                    <button
                      type="button"
                      onClick={() => issuePreviewCam('back')}
                      className="w-8 py-1 rounded-lg bg-white/5 hover:bg-[#D4AF37] hover:text-[#050811] text-[10px] font-extrabold text-slate-200 cursor-pointer"
                      title={biText(lang, 'มุมด้านหลัง', 'Back View')}
                    >
                      {biText(lang, 'หลัง', 'Back')}
                    </button>
                    <div className="w-6 h-px bg-white/10 my-0.5" />
                    <button
                      type="button"
                      onClick={() => setAutoRotate((v) => !v)}
                      className={`w-8 h-8 rounded-lg flex items-center justify-center cursor-pointer transition-colors ${
                        autoRotate
                          ? 'bg-[#00E5FF] text-[#050811]'
                          : 'bg-white/5 hover:bg-white/15 text-slate-200'
                      }`}
                      title={biText(lang, 'หมุนโชว์ 360° อัตโนมัติ', 'Auto 360° Turntable')}
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={handleDownloadShowcase}
                      className="w-8 h-8 rounded-lg bg-[#D4AF37]/20 hover:bg-[#D4AF37] text-[#FFD166] hover:text-[#050811] border border-[#D4AF37]/45 flex items-center justify-center cursor-pointer transition-colors"
                      title={biText(lang, 'บันทึกภาพ Showcase PNG', 'Save Showcase Snapshot PNG')}
                    >
                      <Camera className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
              </div>

              {previewOverride && (
                <div className="absolute bottom-3 left-3 right-3 bg-[#0A1326]/95 border border-[#F5C84C]/65 rounded-xl px-3.5 py-2 flex items-center justify-between gap-2">
                  <span className="text-sm font-bold text-[#F5C84C]">
                    {biText(lang, 'โหมดลองสวมชุด 3D', '3D Try-On Mode')}
                  </span>
                  <button
                    onClick={() => setPreviewOverride(null)}
                    className="flex items-center gap-1.5 text-xs font-bold text-white bg-white/10 hover:bg-white/20 px-3 py-1.5 rounded-lg cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    {biText(lang, 'คืนชุดเดิม', 'Reset')}
                  </button>
                </div>
              )}
            </div>

            {/* 10 Smooth Animation Buttons */}
            <div className="p-3.5 border-t border-white/10 bg-[#0B152B]">
              <div className="text-xs font-bold text-slate-300 mb-2">
                {biText(lang, 'ทดสอบแอนิเมชัน 10 ท่าทาง (ลากหมุนได้ 360°)', 'Test 10 Animations (Drag 360°)')}
              </div>
              <div className="grid grid-cols-5 gap-1.5">
                {ALL_10_ANIMS.map((ab) => (
                  <button
                    key={ab.id}
                    onClick={() => setAnimState(ab.id)}
                    className={`py-1.5 px-1 rounded-lg text-xs font-bold transition cursor-pointer whitespace-nowrap ${
                      animState === ab.id
                        ? 'bg-[#D4AF37] text-[#071020]'
                        : 'bg-white/5 text-slate-200 hover:bg-white/15'
                    }`}
                  >
                    {lang === 'en' ? ab.en : ab.th}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* RIGHT COLUMN (5 cols): Selected Item Card + Catalog Grid / Wardrobe / Collections / History */}
          <div className="lg:col-span-5 flex flex-col min-h-0 bg-[#0B152B]">
            {/* Focused Item Detail Banner (Mall Mode) */}
            {mode === 'mall' && focusedItem && (
              <div className="p-4 border-b border-white/10 bg-[#10203F] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 text-xs font-bold">
                    {focusedItem.outfitNumber && (
                      <span className="px-2 py-0.5 rounded bg-[#D4AF37]/20 text-[#F5C84C] font-number">
                        #{String(focusedItem.outfitNumber).padStart(2, '0')}
                      </span>
                    )}
                    <span style={{ color: RARITY_META[focusedItem.rarity].color }}>
                      {lang === 'en' ? RARITY_META[focusedItem.rarity].labelEn : RARITY_META[focusedItem.rarity].labelTh}
                    </span>
                    {focusedItem.discountPercent && focusedItem.discountPercent > 0 && (
                      <span className="px-2 py-0.5 rounded bg-rose-500/25 text-rose-300">
                        -{focusedItem.discountPercent}%
                      </span>
                    )}
                  </div>
                  <div className="text-lg font-display font-bold text-white truncate mt-0.5">
                    {lang === 'en' ? focusedItem.nameEn : focusedItem.nameTh}
                  </div>
                  <p className="text-sm text-slate-300 line-clamp-2">
                    {lang === 'en' ? focusedItem.descriptionEn : focusedItem.descriptionTh}
                  </p>
                </div>

                <div className="flex sm:flex-col items-end gap-2 shrink-0">
                  <div className="text-right">
                    {focusedItem.discountPercent && focusedItem.discountPercent > 0 && (
                      <div className="text-xs text-slate-400 line-through font-number">
                        {focusedItem.price.toLocaleString('th-TH')} 🪙
                      </div>
                    )}
                    <div className="text-lg font-number font-bold text-[#F5C84C]">
                      {focusedEffectivePrice.toLocaleString('th-TH')} 🪙
                    </div>
                  </div>
                  {focusedOwned ? (
                    <button
                      onClick={() => commitEquipped(applyItemToAvatar(wardrobe.equipped, focusedItem))}
                      className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-[#071020] text-sm font-bold cursor-pointer whitespace-nowrap"
                    >
                      {biText(lang, 'สวมใส่ทันที', 'Equip Now')}
                    </button>
                  ) : (
                    <button
                      disabled={busyItemId === focusedItem.id}
                      onClick={() => handlePurchaseItem(focusedItem)}
                      className="px-4 py-2 rounded-xl bg-[#D4AF37] hover:bg-[#F5C84C] text-[#071020] text-sm font-bold cursor-pointer whitespace-nowrap"
                    >
                      {biText(lang, 'ซื้อและสวมใส่', 'Buy & Equip')}
                    </button>
                  )}
                </div>
              </div>
            )}

            <div className="flex-1 overflow-y-auto p-4 space-y-4">
              {/* 4 SIGNATURE 3D CHARACTER MODELS ROSTER */}
              {mode === 'models' && (
                <div className="space-y-4">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <h3 className="text-base font-display font-bold text-white">
                        {biText(lang, 'คลังโมเดลตัวละครมหาเศรษฐี 3D (4 รุ่นเอกลักษณ์)', 'Signature 3D Millionaire Character Models')}
                      </h3>
                      <p className="text-xs text-slate-300">
                        {biText(
                          lang,
                          'ปั้นโมเดล 3 มิติพร้อมพื้นผิวผ้า หนัง และทองคำตามต้นฉบับจริง กดเลือกเพื่อแสดงผลเต็มตัวบนแท่นสตูดิโอหรือใช้งานในกระดานทันที',
                          'High-craft 3D game character models preserving every reference silhouette, fabric texture & luxury detail. Click to inspect or equip live on the 3D board.'
                        )}
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    {SIGNATURE_CHARACTER_MODELS.map((model) => {
                      const isEquipped = wardrobe.equipped.signatureModel === model.id && !previewOverride;
                      const isPreviewing = displayAvatar.signatureModel === model.id;
                      return (
                        <div
                          key={model.id}
                          onClick={() => handleSelectSignatureModel(model, false)}
                          className={`rounded-2xl overflow-hidden border transition cursor-pointer flex flex-col ${
                            isPreviewing
                              ? 'bg-[#142548] border-[#F5C84C] shadow-lg'
                              : 'bg-[#0F1D3A] border-white/10 hover:border-white/30'
                          }`}
                        >
                          <div className="relative h-56 bg-[#070D1C] overflow-hidden border-b border-white/10">
                            <img
                              src={model.referenceImage}
                              alt={model.nameEn}
                              className="w-full h-full object-cover object-top"
                            />
                            <div className="absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-[#070D1C] via-[#070D1C]/65 to-transparent" />
                            <div className="absolute bottom-2.5 left-3 right-3 flex items-end justify-between gap-2">
                              <div className="min-w-0">
                                <div
                                  className="text-[11px] font-bold truncate"
                                  style={{ color: model.accentColor }}
                                >
                                  {lang === 'en' ? model.roleEn : model.roleTh}
                                </div>
                                <div className="text-base font-display font-bold text-white truncate">
                                  {lang === 'en' ? model.nameEn : model.nameTh}
                                </div>
                              </div>
                              {isEquipped && (
                                <span className="px-2 py-0.5 rounded-md bg-emerald-500 text-[#050811] text-[11px] font-extrabold shrink-0 flex items-center gap-1">
                                  <Check className="w-3 h-3" /> {biText(lang, 'ใช้งานอยู่', 'Equipped')}
                                </span>
                              )}
                            </div>
                          </div>

                          <div className="p-3.5 flex-1 flex flex-col justify-between gap-3">
                            <p className="text-xs text-slate-300 leading-relaxed">
                              {lang === 'en' ? model.fashionNoteEn : model.fashionNoteTh}
                            </p>
                            <div className="flex items-center gap-2 pt-2 border-t border-white/10">
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleSelectSignatureModel(model, false);
                                }}
                                className="flex-1 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-bold cursor-pointer transition"
                              >
                                {biText(lang, 'ดูโมเดล 3D', 'Inspect 3D')}
                              </button>
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleSelectSignatureModel(model, true);
                                }}
                                className={`flex-1 py-2 rounded-xl text-xs font-extrabold cursor-pointer transition ${
                                  isEquipped
                                    ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                                    : 'bg-[#D4AF37] hover:bg-[#F5C84C] text-[#050811]'
                                }`}
                              >
                                {isEquipped
                                  ? biText(lang, 'กำลังใช้งาน', 'Active Model')
                                  : biText(lang, 'ใช้ตัวละครนี้', 'Equip 3D Model')}
                              </button>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* MALL CATALOG GRID */}
              {mode === 'mall' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {departmentItems.map((item) => {
                    const isOwned = ownedSet.has(item.id);
                    const isSelected = focusedItem?.id === item.id;
                    const effPrice = getEffectiveItemPrice(item);
                    const rarity = RARITY_META[item.rarity];
                    return (
                      <div
                        key={item.id}
                        onClick={() => handleSelectAndTryOn(item)}
                        className={`p-3.5 rounded-xl border transition cursor-pointer flex flex-col justify-between gap-2.5 ${
                          isSelected
                            ? 'bg-[#16294E] border-[#F5C84C]'
                            : 'bg-[#0F1D3A] border-white/10 hover:border-white/30'
                        }`}
                      >
                        <div className="flex items-start gap-3">
                          <div
                            className="w-11 h-11 rounded-xl shrink-0 border border-white/25 flex items-center justify-center text-xs font-number font-bold text-white shadow-inner"
                            style={{ background: item.color }}
                          >
                            {item.outfitNumber ? `#${item.outfitNumber}` : ''}
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 text-xs font-bold">
                              <span style={{ color: rarity.color }}>
                                {lang === 'en' ? rarity.labelEn : rarity.labelTh}
                              </span>
                              {item.discountPercent && item.discountPercent > 0 && (
                                <span className="text-rose-400">-{item.discountPercent}%</span>
                              )}
                            </div>
                            <div className="text-sm font-bold text-white truncate">
                              {lang === 'en' ? item.nameEn : item.nameTh}
                            </div>
                            <div className="text-xs text-slate-400 truncate">
                              {lang === 'en' ? SLOT_META[item.slot].labelEn : SLOT_META[item.slot].labelTh}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center justify-between pt-2 border-t border-white/10">
                          <span className="text-sm font-number font-bold text-[#F5C84C]">
                            {effPrice.toLocaleString('th-TH')} 🪙
                          </span>
                          {isOwned ? (
                            <span className="text-xs font-bold text-emerald-400 flex items-center gap-1">
                              <Check className="w-3.5 h-3.5" /> {biText(lang, 'มีในคลัง', 'Owned')}
                            </span>
                          ) : (
                            <button
                              disabled={busyItemId === item.id}
                              onClick={(e) => {
                                e.stopPropagation();
                                handlePurchaseItem(item);
                              }}
                              className="px-3 py-1 rounded-lg bg-[#D4AF37] hover:bg-[#F5C84C] text-[#071020] text-xs font-bold cursor-pointer"
                            >
                              {biText(lang, 'ซื้อเลย', 'Buy')}
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* OWNED WARDROBE BY 10 SLOTS */}
              {mode === 'customize' && (
                <div className="space-y-4">
                  <div className="flex flex-wrap gap-1.5">
                    {SLOT_ORDER.map((sl) => (
                      <button
                        key={sl}
                        onClick={() => setSelectedSlot(sl)}
                        className={`px-3 py-1.5 rounded-lg text-sm font-bold cursor-pointer ${
                          selectedSlot === sl
                            ? 'bg-[#D4AF37] text-[#071020]'
                            : 'bg-white/5 text-slate-200 hover:bg-white/15'
                        }`}
                      >
                        {lang === 'en' ? SLOT_META[sl].labelEn : SLOT_META[sl].labelTh}
                      </button>
                    ))}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {(['headwear', 'glasses', 'neck', 'back', 'hand', 'aura'] as FashionSlot[]).includes(selectedSlot) && (
                      <button
                        onClick={() => commitEquipped({ ...wardrobe.equipped, [selectedSlot]: null })}
                        className="p-3 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-left cursor-pointer"
                      >
                        <div className="text-sm font-bold text-slate-100">{biText(lang, 'ไม่สวมใส่', 'Unequip Slot')}</div>
                        <div className="text-xs text-slate-400">{biText(lang, 'ถอดไอเทมช่องนี้', 'Clear slot')}</div>
                      </button>
                    )}
                    {ownedInSlot.map((item) => {
                      const eqVal =
                        selectedSlot === 'hairstyle' ? wardrobe.equipped.hairStyle : wardrobe.equipped[selectedSlot];
                      const isEquipped = eqVal === item.id;
                      return (
                        <button
                          key={item.id}
                          onClick={() => commitEquipped(applyItemToAvatar(wardrobe.equipped, item))}
                          className={`p-3 rounded-xl border text-left flex items-center justify-between gap-2 cursor-pointer ${
                            isEquipped
                              ? 'bg-[#D4AF37]/20 border-[#F5C84C]'
                              : 'bg-[#122244] border-white/10 hover:border-white/30'
                          }`}
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span className="w-8 h-8 rounded-lg shrink-0 border border-white/20" style={{ background: item.color }} />
                            <div className="min-w-0">
                              <div className="text-sm font-bold text-white truncate">
                                {lang === 'en' ? item.nameEn : item.nameTh}
                              </div>
                              <div className="text-xs" style={{ color: RARITY_META[item.rarity].color }}>
                                {lang === 'en' ? RARITY_META[item.rarity].labelEn : RARITY_META[item.rarity].labelTh}
                              </div>
                            </div>
                          </div>
                          {isEquipped && <Check className="w-5 h-5 text-[#F5C84C] shrink-0" />}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* COLLECTIONS & MILESTONES */}
              {mode === 'collections' && (
                <div className="space-y-5">
                  <div className="space-y-2.5">
                    <h3 className="text-base font-bold text-[#F5C84C] flex items-center gap-2">
                      <Sparkles className="w-4 h-4" />
                      {biText(lang, 'คอลเลกชันพรีเมียม 6 ชุด', '6 Signature Collections')}
                    </h3>
                    {PREMIUM_COLLECTIONS.map((col) => {
                      const ownedCount = col.itemIds.filter((id) => ownedSet.has(id)).length;
                      return (
                        <div key={col.id} className="p-3.5 rounded-xl bg-[#102040] border border-white/15 space-y-2">
                          <div className="flex items-center justify-between">
                            <span className="text-sm font-bold" style={{ color: col.accentColor }}>
                              {lang === 'en' ? col.nameEn : col.nameTh}
                            </span>
                            <span className="text-xs font-number text-slate-200">
                              {ownedCount}/{col.itemIds.length}
                            </span>
                          </div>
                          <p className="text-xs text-slate-300">{lang === 'en' ? col.taglineEn : col.taglineTh}</p>
                          <button
                            onClick={() => handleTryOnCollection(col.itemIds)}
                            className="w-full py-2 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-bold text-white cursor-pointer"
                          >
                            {biText(lang, 'ลองสวมทั้งคอลเลกชัน 3D', 'Preview Complete Set')}
                          </button>
                        </div>
                      );
                    })}
                  </div>

                  <div className="space-y-2.5">
                    <h3 className="text-base font-bold text-emerald-400">
                      {biText(lang, 'รางวัลปลดล็อกฟรีตามผลงาน', 'Milestone Free Rewards')}
                    </h3>
                    {milestoneItems.map((item) => {
                      const req = item.unlockRequirement!;
                      const current = playerStats[req.metric] || 0;
                      const pct = Math.min(100, Math.round((current / req.target) * 100));
                      const claimed = wardrobe.claimedRewardIds.includes(req.id) || ownedSet.has(item.id);
                      const ready = current >= req.target && !claimed;
                      return (
                        <div key={item.id} className="p-3.5 rounded-xl bg-[#0F1D3A] border border-white/10 flex items-center justify-between gap-3">
                          <div className="min-w-0">
                            <div className="text-sm font-bold text-white truncate">
                              {lang === 'en' ? item.nameEn : item.nameTh}
                            </div>
                            <div className="text-xs text-slate-300">
                              {lang === 'en' ? req.labelEn : req.labelTh} ({current.toLocaleString('th-TH')}/{req.target.toLocaleString('th-TH')})
                            </div>
                          </div>
                          <button
                            disabled={!ready || busyItemId === item.id}
                            onClick={() => handleClaimMilestone(item)}
                            className={`px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap cursor-pointer ${
                              claimed
                                ? 'bg-emerald-500/20 text-emerald-300 cursor-default'
                                : ready
                                ? 'bg-[#F5C84C] text-[#071020]'
                                : 'bg-white/5 text-slate-400 cursor-not-allowed'
                            }`}
                          >
                            {claimed ? biText(lang, 'รับแล้ว', 'Claimed') : ready ? biText(lang, 'รับฟรี', 'Claim') : `${pct}%`}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* PURCHASE HISTORY */}
              {mode === 'history' && (
                <div className="space-y-3">
                  <h3 className="text-base font-bold text-[#F5C84C] flex items-center gap-2">
                    <History className="w-4 h-4" />
                    {biText(lang, 'ประวัติการซื้อแฟชั่นทั้งหมด', 'Fashion Purchase History')}
                  </h3>
                  {(wardrobe.purchaseHistory || []).length === 0 ? (
                    <div className="p-6 rounded-xl bg-[#0F1D3A] border border-white/10 text-center text-sm text-slate-400">
                      {biText(lang, 'ยังไม่มีรายการซื้อแฟชั่นในประวัติ', 'No fashion purchases recorded yet.')}
                    </div>
                  ) : (
                    (wardrobe.purchaseHistory || []).map((rec) => (
                      <div key={rec.id} className="p-3.5 rounded-xl bg-[#0F1D3A] border border-white/10 flex items-center justify-between">
                        <div>
                          <div className="text-sm font-bold text-white">
                            {lang === 'en' ? rec.itemNameEn : rec.itemNameTh}
                          </div>
                          <div className="text-xs text-slate-400">
                            {new Date(rec.purchasedAt).toLocaleString('th-TH')}
                          </div>
                        </div>
                        <span className="text-sm font-number font-bold text-[#F5C84C]">
                          -{rec.pricePaid.toLocaleString('th-TH')} 🪙
                        </span>
                      </div>
                    ))
                  )}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Bottom Outfit Presets Tray (Up to 10 Slots!) */}
        <div className="px-5 py-3 border-t border-white/10 bg-[#081022] flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Shirt className="w-4 h-4 text-[#38BDF8]" />
            <span className="text-sm font-bold text-white whitespace-nowrap">
              {biText(lang, `ชุดบันทึก (${wardrobe.presets.length}/10)`, `Presets (${wardrobe.presets.length}/10)`)}
            </span>
            <input
              value={presetName}
              onChange={(e) => setPresetName(e.target.value)}
              placeholder={biText(lang, 'ตั้งชื่อชุดโปรด...', 'Preset name...')}
              className="px-3 py-1.5 rounded-lg bg-[#0F1E3A] border border-white/15 text-sm text-white w-44"
            />
            <button
              onClick={handleSavePreset}
              className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#38BDF8] hover:bg-[#7DD3FC] text-[#071020] text-sm font-bold cursor-pointer whitespace-nowrap"
            >
              <Save className="w-4 h-4" />
              {biText(lang, 'บันทึกชุด', 'Save')}
            </button>
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto max-w-full">
            {wardrobe.presets.map((pre, idx) => (
              <button
                key={pre.id}
                onClick={() => commitEquipped(pre.avatar)}
                className="px-3 py-1.5 rounded-lg bg-[#132447] hover:bg-[#1E3668] border border-white/15 text-xs font-bold text-white whitespace-nowrap cursor-pointer"
              >
                #{idx + 1} {pre.name}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
