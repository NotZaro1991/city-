import React, { useEffect, useState } from 'react';
import {
  Check,
  ChevronRight,
  Dice5,
  Gift,
  Lock,
  Megaphone,
  Play,
  Sparkles,
  Timer,
  Trophy,
  X,
} from 'lucide-react';
import {
  DICE_CATALOG,
  type AnnouncementItem,
  type DiceSkinId,
  type GameEventItem,
  type NeonBusinessCategoryId,
  type PlayerNeonProfile,
} from '../../shared/neonCatalog';
import {
  AnnouncementManager,
  DiceCollectionManager,
  EventManager,
  LuckyWheelManager,
  NeonUIManager,
  RewardManager,
} from '../../managers';
import { AnnouncementTickerBar } from './AnnouncementAndEventModals';
import { LuckyWheelGraphic } from './LuckyWheelModal';

export interface NeonHubShowcaseProps {
  profile: PlayerNeonProfile | null;
  announcements: AnnouncementItem[];
  events: GameEventItem[];
  dailyFreeSpinsLimit: number;
  equippedDiceId: DiceSkinId;
  diceThumbs: Record<string, string>;
  bizThumbs?: Record<string, string>;
  onOpenAnnouncements: () => void;
  onOpenEvents: () => void;
  onOpenWheel: () => void;
  onOpenCategories?: (categoryId?: NeonBusinessCategoryId) => void;
  onOpenDiceModal: (diceId?: DiceSkinId) => void;
  onQuickEquipDice: (diceId: DiceSkinId) => void;
  onStartGame: () => void;
}

export const NeonHubShowcase: React.FC<NeonHubShowcaseProps> = ({
  profile,
  announcements,
  events,
  dailyFreeSpinsLimit,
  equippedDiceId,
  diceThumbs,
  onOpenAnnouncements,
  onOpenEvents,
  onOpenWheel,
  onOpenDiceModal,
  onQuickEquipDice,
  onStartGame,
}) => {
  const [now, setNow] = useState(Date.now());
  const [popupMinimized, setPopupMinimized] = useState(false);

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  const primaryAnnouncement = AnnouncementManager.getPrimaryPopup(announcements, now);
  const featuredEvent = EventManager.getFeaturedEvent(events, now);
  const spinsAvailable = LuckyWheelManager.getTotalAvailableSpins(profile, dailyFreeSpinsLimit);
  const rewardSummary = RewardManager.summarize(profile);
  const unlockedIds = profile?.unlockedDiceIds || [];
  const quickDiceList = DICE_CATALOG.slice(0, 7);

  return (
    <section className="w-full space-y-4">
      {/* 1. Smooth Scrolling Announcement Ticker */}
      <AnnouncementTickerBar
        announcements={announcements}
        onOpenAnnouncements={onOpenAnnouncements}
      />

      {/* 2. Special Event “ลุ้นรับรางวัลใหญ่” + Lucky Wheel Deck (Clean 2-Column Layout — 15 Business Categories moved to Business Center) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        {/* Left: Announcement + Featured Event + Quick Actions */}
        <div className="lg:col-span-7 flex flex-col gap-4">
          <div className="neon-panel neon-frame-magenta rounded-2xl p-5 flex-1 flex flex-col justify-between relative overflow-hidden">
            <div className="absolute -top-12 -right-12 w-40 h-40 rounded-full bg-[#FF28C8]/15 blur-2xl pointer-events-none" />
            <div className="absolute -bottom-12 -left-12 w-40 h-40 rounded-full bg-[#00F5FF]/12 blur-2xl pointer-events-none" />

            <div className="relative z-10">
              <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#FF28C8]/30">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#FF3B5C] via-[#FF28C8] to-[#A020F0] flex items-center justify-center shadow-[0_0_16px_rgba(255,40,200,0.55)] shrink-0">
                    <Megaphone className="w-5 h-5 text-white" />
                  </div>
                  <div>
                    <div className="font-display font-extrabold text-xl neon-text-gold leading-tight">
                      ประกาศกิจกรรมพิเศษ “ลุ้นรับรางวัลใหญ่”
                    </div>
                    <div className="text-xs text-cyan-200/85">
                      {primaryAnnouncement?.badgeTh || 'ข่าวสารสำคัญและกิจกรรมประจำฤดูกาล'}
                    </div>
                  </div>
                </div>
                {!popupMinimized && (
                  <button
                    type="button"
                    onClick={() => setPopupMinimized(true)}
                    title="ย่อการ์ดประกาศ"
                    className="w-7 h-7 rounded-full border border-[#A020F0]/60 bg-[#1B1242] text-purple-200 hover:text-white flex items-center justify-center shrink-0"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>

              {popupMinimized ? (
                <div className="py-5 text-center space-y-2">
                  <p className="text-xs text-slate-300">ซ่อนรายละเอียดประกาศชั่วคราวแล้ว</p>
                  <button
                    type="button"
                    onClick={() => setPopupMinimized(false)}
                    className="px-3.5 py-1.5 rounded-lg bg-[#00F5FF]/15 border border-[#00F5FF]/50 text-[#00F5FF] text-xs font-bold"
                  >
                    แสดงรายละเอียดกิจกรรมอีกครั้ง
                  </button>
                </div>
              ) : (
                <div className="py-4 space-y-2.5 animate-neon-popup">
                  <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#FFD700]/15 border border-[#FFD700]/45 text-[#FFD700] text-xs font-bold">
                    <Sparkles className="w-3.5 h-3.5" />
                    กิจกรรมพิเศษประจำวัน
                  </div>
                  <h3 className="font-display font-extrabold text-xl text-white leading-snug">
                    {primaryAnnouncement?.titleTh || 'กิจกรรมพิเศษ “ลุ้นรับรางวัลใหญ่”'}
                  </h3>
                  <p className="text-sm text-cyan-100/90 leading-relaxed">
                    {primaryAnnouncement?.subtitleTh ||
                      'เพียงเล่นเกมและสะสมแต้ม รับสิทธิ์หมุนวงล้อเสี่ยงโชคเพื่อลุ้นเงินทุนเริ่มต้นและลูกเต๋า 3D แรร์ได้ทันที!'}
                  </p>
                </div>
              )}
            </div>

            <div className="relative z-10 pt-3 border-t border-white/10 flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                onClick={onOpenEvents}
                className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[#160F38] border border-[#FF28C8]/45 text-xs text-pink-200 hover:border-[#FFD700] transition-colors cursor-pointer"
              >
                <Timer className="w-3.5 h-3.5 text-[#FFD700]" />
                <span className="font-semibold text-white">
                  {featuredEvent?.titleTh || 'กิจกรรมพิเศษเปิดแล้ว'}
                </span>
                <span className="font-mono font-bold text-[#FFD700]">
                  {featuredEvent ? NeonUIManager.formatCountdown(featuredEvent.endsAt, now) : 'เข้าร่วมฟรี'}
                </span>
              </button>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onOpenAnnouncements}
                  className="neon-btn-magenta px-4 py-2 rounded-xl font-display font-bold text-xs sm:text-sm inline-flex items-center gap-1 cursor-pointer"
                >
                  <span>รายละเอียดเพิ่มเติม</span>
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>

          {/* Quick Dice + Start Game Row */}
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-stretch">
            <div className="sm:col-span-7 neon-panel neon-frame-cyan rounded-2xl px-4 py-3 flex flex-col justify-center">
              <div className="flex items-center justify-between gap-2 mb-2">
                <span className="font-display font-bold text-xs sm:text-sm text-[#00F5FF] flex items-center gap-1.5">
                  <Dice5 className="w-4 h-4" />
                  เลือกเปลี่ยนลูกเต๋าด่วน
                </span>
                <button
                  type="button"
                  onClick={() => onOpenDiceModal(equippedDiceId)}
                  className="text-xs font-bold text-[#FFD700] hover:underline cursor-pointer"
                >
                  พรีวิว 3D ทั้ง 15 แบบ →
                </button>
              </div>
              <div className="flex items-center gap-2 overflow-x-auto pb-0.5">
                {quickDiceList.map((d) => {
                  const owned = DiceCollectionManager.isUnlocked(d.id, unlockedIds);
                  const isEquipped = equippedDiceId === d.id;
                  const thumb = diceThumbs[d.id] || '';
                  return (
                    <button
                      key={d.id}
                      type="button"
                      onClick={() => (owned ? onQuickEquipDice(d.id) : onOpenDiceModal(d.id))}
                      title={`${d.nameTh} ${owned ? '(คลิกเพื่อสวมใส่)' : '(คลิกเพื่อปลดล็อก)'}`}
                      className={`relative shrink-0 w-11 h-11 rounded-xl border-2 p-1 flex items-center justify-center transition-all cursor-pointer ${
                        isEquipped
                          ? 'border-[#FFD700] bg-[#2D1F08] shadow-[0_0_16px_rgba(255,215,0,0.65)] scale-105'
                          : 'border-[#176BFF]/50 bg-[#0A102B] hover:border-[#00F5FF]'
                      }`}
                    >
                      {thumb ? (
                        <img src={thumb} alt={d.nameTh} className="w-full h-full object-contain" />
                      ) : (
                        <span className="w-6 h-6 rounded" style={{ backgroundColor: d.primaryColor }} />
                      )}
                      {!owned && (
                        <Lock className="w-3 h-3 text-[#FFD700] absolute top-0.5 right-0.5" />
                      )}
                      {isEquipped && (
                        <Check className="w-3.5 h-3.5 text-emerald-400 stroke-[3] absolute bottom-0.5 right-0.5" />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="sm:col-span-5 flex items-stretch gap-2.5">
              <button
                type="button"
                onClick={onStartGame}
                className="neon-btn-gold flex-1 rounded-2xl px-4 py-3 font-display font-extrabold text-lg flex items-center justify-center gap-2 cursor-pointer"
              >
                <Play className="w-5 h-5 fill-current" />
                <span>เริ่มเกมทันที</span>
              </button>
              <button
                type="button"
                onClick={onOpenWheel}
                title="ดูรางวัล ประวัติวงล้อ และความคืบหน้า EXP"
                className="neon-panel-purple neon-frame-purple rounded-2xl px-3.5 py-2.5 flex flex-col items-center justify-center hover:border-[#FFD700] transition-colors cursor-pointer min-w-[74px]"
              >
                <Trophy className="w-5 h-5 text-[#FFD700]" />
                <span className="font-display font-bold text-xs text-white mt-0.5">รางวัล</span>
              </button>
            </div>
          </div>
        </div>

        {/* Right: Glowing Golden-Crowned Lucky Wheel Centerpiece */}
        <div className="lg:col-span-5 flex flex-col">
          <div className="neon-panel-gold neon-frame-gold rounded-2xl p-4 flex-1 flex flex-col items-center justify-between relative overflow-hidden">
            <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_35%,rgba(255,215,0,0.16),transparent_62%)] pointer-events-none" />

            <div className="relative z-10 w-full flex flex-wrap items-center justify-between gap-2 text-xs mb-1">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#080B20]/90 border border-[#FFD700]/45 text-[#FFD700] font-bold">
                <Gift className="w-3.5 h-3.5" />
                สิทธิ์หมุนคงเหลือ: {spinsAvailable}
              </span>
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#080B20]/90 border border-[#00F5FF]/40 text-cyan-200 font-mono font-bold">
                LV.{rewardSummary.level} • {rewardSummary.totalCoins.toLocaleString('th-TH')} เหรียญ
              </span>
            </div>

            <div className="relative z-10 my-1">
              <LuckyWheelGraphic
                rotationDeg={0}
                size={228}
                centerLabel="หมุนเลย"
                onCenterClick={onOpenWheel}
              />
            </div>

            <button
              type="button"
              onClick={onOpenWheel}
              className="relative z-10 w-full rounded-xl border-2 border-[#FFD700]/75 bg-gradient-to-r from-[#2D0A4E] via-[#5B1385] to-[#2D0A4E] px-4 py-2.5 text-center shadow-[0_0_22px_rgba(160,32,240,0.45)] hover:brightness-110 transition-all cursor-pointer"
            >
              <div className="font-display font-extrabold text-lg neon-text-gold leading-tight">
                วงล้อเสี่ยงโชค ลุ้นรับรางวัลใหญ่!
              </div>
              <div className="text-xs text-cyan-100 mt-0.5">
                คลิกเพื่อหมุนลุ้นเงินทุน ฿500,000 และลูกเต๋า 3D แรร์
              </div>
            </button>
          </div>
        </div>
      </div>

      {/* 3. Signature Full 15-Dice Strip ("ลูกเต๋า 15 แบบ สุดว้าว!") directly above Online Rooms */}
      <div className="neon-panel neon-frame-purple rounded-2xl p-4">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="px-3.5 py-1 rounded-xl bg-gradient-to-r from-[#A020F0] to-[#176BFF] font-display font-extrabold text-sm sm:text-base text-white shadow-[0_0_14px_rgba(160,32,240,0.45)]">
              🎲 ลูกเต๋า 15 แบบ สุดว้าว!
            </span>
            <span className="text-xs sm:text-sm text-cyan-100/90">
              กำลังใช้งาน:{' '}
              <strong className="text-[#FFD700]">
                {DiceCollectionManager.getDiceById(equippedDiceId).nameTh}
              </strong>
            </span>
          </div>
          <button
            type="button"
            onClick={() => onOpenDiceModal(equippedDiceId)}
            className="text-xs sm:text-sm font-bold text-[#00F5FF] hover:underline cursor-pointer"
          >
            เปิดห้องทดลองทอย 3D & ปลดล็อกทั้งหมด →
          </button>
        </div>

        <div className="grid grid-cols-3 sm:grid-cols-5 lg:grid-cols-15 gap-2">
          {DICE_CATALOG.map((d) => {
            const owned = DiceCollectionManager.isUnlocked(d.id, unlockedIds);
            const isEquipped = equippedDiceId === d.id;
            const thumb = diceThumbs[d.id] || '';
            return (
              <button
                key={d.id}
                type="button"
                onClick={() => (owned ? onQuickEquipDice(d.id) : onOpenDiceModal(d.id))}
                title={`#${d.index} ${d.nameTh} (${d.nameEn}) — ${owned ? 'คลิกเพื่อสวมใส่ทันที' : `ปลดล็อก ${d.unlockCostCoins} เหรียญ`}`}
                className={`group rounded-xl p-1.5 border-2 flex flex-col items-center transition-all cursor-pointer ${
                  isEquipped
                    ? 'border-[#FFD700] bg-[#241D48] shadow-[0_0_18px_rgba(255,215,0,0.5)] scale-[1.03]'
                    : owned
                      ? 'border-[#176BFF]/55 bg-[#0C1334] hover:border-[#00F5FF]'
                      : 'border-slate-700/80 bg-[#090D24] hover:border-[#FF28C8]'
                }`}
              >
                <div className="relative w-12 h-12 rounded-lg overflow-hidden bg-[#06091B] flex items-center justify-center">
                  {thumb ? (
                    <img
                      src={thumb}
                      alt={d.nameTh}
                      className={`w-full h-full object-contain group-hover:scale-110 transition-transform ${
                        !owned ? 'opacity-70' : ''
                      }`}
                    />
                  ) : (
                    <div
                      className="w-7 h-7 rounded-md"
                      style={{ backgroundColor: d.primaryColor }}
                    />
                  )}
                  {!owned && (
                    <span className="absolute top-0.5 right-0.5 w-4 h-4 rounded-full bg-black/85 flex items-center justify-center">
                      <Lock className="w-2.5 h-2.5 text-[#FFD700]" />
                    </span>
                  )}
                  {isEquipped && (
                    <span className="absolute bottom-0.5 right-0.5 w-4 h-4 rounded-full bg-emerald-400 flex items-center justify-center">
                      <Check className="w-2.5 h-2.5 text-slate-950 stroke-[3]" />
                    </span>
                  )}
                </div>
                <span className="mt-1 font-mono font-extrabold text-xs text-white">{d.index}</span>
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
};
