import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Award,
  BarChart3,
  Check,
  Crown,
  Frame,
  Lock,
  MessageSquare,
  Palette,
  RefreshCw,
  Shield,
  Sliders,
  Sparkles,
  Trophy,
  User,
  Wand2,
} from 'lucide-react';
import {
  AVATAR_CUSTOMIZATION_PRESETS,
  computeLevelProgressFromExp,
  getEffectiveTitleBonuses,
  getExpRequiredForLevel,
  isFrameUnlockedForProfile,
  isTitleUnlockedForProfile,
  MAIN_PROFILE_ICONS,
  MESSAGE_FRAMES_30,
  PLAYER_TITLES_40,
  PROFILE_FRAMES_30,
  RANK_TIERS_10,
  RARITY_META,
  type AvatarGenerationOptions,
  type AvatarStyleCategory,
  type FrameCategory,
  type ItemRarity,
  type MessageFrameCustomization,
  type PlayerIdentityProfile,
  type PlayerPublicIdentityBadge,
  type ProfileFrameCustomization,
} from '../../shared/profileCatalog.ts';
import { ACHIEVEMENTS_50 } from '../../shared/gameCatalog.ts';
import { HolographicFrameRenderer } from './HolographicFrameRenderer.tsx';
import { MessageFrameRenderer } from './MessageFrameRenderer.tsx';
import { soundFx } from '../../lib/soundFx.ts';

export type ProfileTabId =
  | 'overview'
  | 'editor'
  | 'avatar_studio'
  | 'frames'
  | 'message_frames'
  | 'ranks'
  | 'titles'
  | 'achievements'
  | 'stats';

interface PlayerProfileHubProps {
  playerKey: string;
  initialDisplayName: string;
  initialTab?: ProfileTabId;
  onBack: () => void;
  onProfileUpdated?: (profile: PlayerIdentityProfile, badge: PlayerPublicIdentityBadge) => void;
  onPreviewSelfAsOther?: () => void;
}

const FRAME_CATEGORIES: ('All' | FrameCategory)[] = [
  'All',
  'Basic',
  'Neon',
  'Luxury',
  'Sci-Fi',
  'Fantasy',
  'Legendary',
];

const BACKGROUND_THEMES: {
  id: PlayerIdentityProfile['backgroundTheme'];
  labelTh: string;
  gradient: string;
}[] = [
  {
    id: 'neon_metropolis',
    labelTh: 'มหานครนีออนไซเบอร์',
    gradient: 'radial-gradient(circle at 18% 15%, rgba(0,245,255,0.22), transparent 42%), radial-gradient(circle at 82% 18%, rgba(160,32,240,0.25), transparent 45%), #070B1E',
  },
  {
    id: 'royal_obsidian',
    labelTh: 'ออบซิเดียนราชวงศ์ทองคำ',
    gradient: 'radial-gradient(circle at 20% 10%, rgba(255,215,0,0.2), transparent 42%), radial-gradient(circle at 80% 80%, rgba(168,85,247,0.22), transparent 48%), #0B0A18',
  },
  {
    id: 'cyber_sapphire',
    labelTh: 'ไพลินควอนตัมแห่งอนาคต',
    gradient: 'radial-gradient(circle at 50% 10%, rgba(23,107,255,0.28), transparent 48%), radial-gradient(circle at 88% 72%, rgba(0,245,255,0.2), transparent 42%), #061026',
  },
  {
    id: 'golden_empire',
    labelTh: 'อาณาจักรทองคำพันล้าน',
    gradient: 'radial-gradient(circle at 25% 15%, rgba(251,191,36,0.24), transparent 45%), radial-gradient(circle at 75% 80%, rgba(244,63,94,0.18), transparent 48%), #120D1A',
  },
];

const NAMEPLATE_STYLES: {
  id: PlayerIdentityProfile['nameplateStyle'];
  labelTh: string;
  className: string;
}[] = [
  { id: 'holographic', labelTh: 'โฮโลแกรมไซอัน', className: 'bg-gradient-to-r from-cyan-950/90 via-indigo-950/90 to-fuchsia-950/90 border-cyan-400/70 text-cyan-100' },
  { id: 'gold_foil', labelTh: 'ทองคำ 24K', className: 'bg-gradient-to-r from-amber-950/95 via-yellow-900/80 to-amber-950/95 border-[#FFD700]/80 text-[#FEF08A]' },
  { id: 'cyber_pulse', labelTh: 'ไซเบอร์นีออน', className: 'bg-gradient-to-r from-slate-950 via-blue-950 to-purple-950 border-[#FF28C8]/75 text-pink-100' },
  { id: 'obsidian_royal', labelTh: 'ออบซิเดียนจักรพรรดิ', className: 'bg-gradient-to-r from-zinc-950 via-purple-950/90 to-zinc-950 border-purple-400/80 text-purple-100' },
];

const QUICK_NEON_COLORS = ['#00F5FF', '#176BFF', '#A020F0', '#FF28C8', '#FFD700', '#10B981', '#F43F5E', '#38BDF8'];

function fmtMoney(n: number): string {
  if (n >= 1_000_000) return `฿${(n / 1_000_000).toFixed(2)}M`;
  return `฿${Math.round(n).toLocaleString('en-US')}`;
}

export const PlayerProfileHub: React.FC<PlayerProfileHubProps> = ({
  playerKey,
  initialDisplayName,
  initialTab = 'overview',
  onBack,
  onProfileUpdated,
  onPreviewSelfAsOther,
}) => {
  const [activeTab, setActiveTab] = useState<ProfileTabId>(initialTab);
  const [profile, setProfile] = useState<PlayerIdentityProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [levelUpBanner, setLevelUpBanner] = useState<string | null>(null);

  // Draft Editor States
  const [displayNameDraft, setDisplayNameDraft] = useState(initialDisplayName);
  const [frameDraft, setFrameDraft] = useState<ProfileFrameCustomization | null>(null);
  const [msgFrameDraft, setMsgFrameDraft] = useState<MessageFrameCustomization | null>(null);
  const [frameCatFilter, setFrameCatFilter] = useState<'All' | FrameCategory>('All');
  const [msgCatFilter, setMsgCatFilter] = useState<'All' | FrameCategory>('All');
  const [titleRarityFilter, setTitleRarityFilter] = useState<'all' | ItemRarity>('all');
  const [titleSearch, setTitleSearch] = useState('');
  const [achCategoryFilter, setAchCategoryFilter] = useState<string>('all');

  // AI Avatar Studio Form State
  const [avatarGenerating, setAvatarGenerating] = useState(false);
  const [avatarOptions, setAvatarOptions] = useState<AvatarGenerationOptions>({
    style: 'male',
    hairstyle: 'executive_slick',
    hairColor: '#1E293B',
    outfit: 'billionaire_suit',
    outfitColor: '#1E1B4B',
    accessory: 'gold_crown',
    auraColor: '#00F5FF',
    backdrop: 'neon_metropolis',
    mood: 'confident',
    customPrompt: '',
  });

  const flashNotice = (type: 'ok' | 'err', text: string) => {
    setNotice({ type, text });
    window.setTimeout(() => {
      setNotice((prev) => (prev?.text === text ? null : prev));
    }, 3600);
  };

  // Load persistent profile (NEVER auto-regenerates avatar on reopen!)
  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    fetch(
      `/api/profile/${encodeURIComponent(playerKey)}?displayName=${encodeURIComponent(initialDisplayName)}`
    )
      .then((res) => res.json())
      .then((data) => {
        if (cancelled) return;
        if (data?.ok && data.profile) {
          const p = data.profile as PlayerIdentityProfile;
          setProfile(p);
          setDisplayNameDraft(p.displayName);
          setFrameDraft({ ...p.frameConfig });
          setMsgFrameDraft({ ...p.messageFrameConfig });
          if (data.badge && onProfileUpdated) {
            onProfileUpdated(p, data.badge);
          }
        }
      })
      .catch(() => {
        if (!cancelled) flashNotice('err', 'ไม่สามารถโหลดข้อมูลโปรไฟล์จากเซิร์ฟเวอร์ได้');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playerKey]);

  const saveProfilePatch = async (patch: Record<string, unknown>, successMsg: string) => {
    setSaving(true);
    try {
      const res = await fetch(`/api/profile/${encodeURIComponent(playerKey)}/update`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(patch),
      });
      const data = await res.json();
      if (!data?.ok) {
        flashNotice('err', data?.error || 'บันทึกการเปลี่ยนแปลงไม่สำเร็จ');
        return;
      }
      const p = data.profile as PlayerIdentityProfile;
      setProfile(p);
      setDisplayNameDraft(p.displayName);
      setFrameDraft({ ...p.frameConfig });
      setMsgFrameDraft({ ...p.messageFrameConfig });
      if (data.badge && onProfileUpdated) {
        onProfileUpdated(p, data.badge);
      }
      flashNotice('ok', successMsg);
    } catch {
      flashNotice('err', 'การเชื่อมต่อขัดข้องระหว่างบันทึกโปรไฟล์');
    } finally {
      setSaving(false);
    }
  };

  const handleGenerateAvatar = async () => {
    if (avatarGenerating) return;
    setAvatarGenerating(true);
    try {
      const res = await fetch(`/api/profile/${encodeURIComponent(playerKey)}/avatar/generate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(avatarOptions),
      });
      const data = await res.json();
      if (!data?.ok) {
        flashNotice('err', data?.error || 'สร้างอวตารใหม่ไม่สำเร็จ');
        return;
      }
      const p = data.profile as PlayerIdentityProfile;
      setProfile(p);
      if (data.badge && onProfileUpdated) {
        onProfileUpdated(p, data.badge);
      }
      soundFx.specialEventChime(true);
      flashNotice('ok', 'สร้างภาพอวตาร 2.5D ใหม่สำเร็จและบันทึกเข้าคลังถาวรแล้ว!');
    } catch {
      flashNotice('err', 'ไม่สามารถติดต่อระบบสร้างอวตารได้ในขณะนี้');
    } finally {
      setAvatarGenerating(false);
    }
  };

  const handleClaimMilestone = async (tierNumber: number) => {
    setSaving(true);
    try {
      const res = await fetch(`/api/profile/${encodeURIComponent(playerKey)}/claim-milestone`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ tierNumber }),
      });
      const data = await res.json();
      if (!data?.ok) {
        flashNotice('err', data?.error || 'ยังไม่สามารถรับรางวัลแรงก์นี้ได้');
        return;
      }
      const p = data.profile as PlayerIdentityProfile;
      setProfile(p);
      if (data.badge && onProfileUpdated) {
        onProfileUpdated(p, data.badge);
      }
      if (data.leveledUp) {
        soundFx.levelUp();
        setLevelUpBanner(`🎉 เลเวลอัปสู่ LV.${p.level}! ได้รับ +${Number(data.expGranted || 0).toLocaleString('en-US')} EXP`);
        window.setTimeout(() => setLevelUpBanner(null), 5000);
      } else {
        soundFx.cashGain();
      }
      flashNotice('ok', `รับรางวัลแรงก์สำเร็จ (+${Number(data.expGranted || 0).toLocaleString('en-US')} EXP)!`);
    } catch {
      flashNotice('err', 'ไม่สามารถรับรางวัลได้ในขณะนี้');
    } finally {
      setSaving(false);
    }
  };

  const levelInfo = useMemo(
    () => (profile ? computeLevelProgressFromExp(profile.exp) : null),
    [profile]
  );

  const activeTitle = useMemo(() => {
    if (!profile) return PLAYER_TITLES_40[0];
    return PLAYER_TITLES_40.find((t) => t.id === profile.equippedTitleId) || PLAYER_TITLES_40[0];
  }, [profile]);

  const titleBonuses = useMemo(
    () => getEffectiveTitleBonuses(profile?.equippedTitleId),
    [profile?.equippedTitleId]
  );

  const bgTheme = useMemo(() => {
    return (
      BACKGROUND_THEMES.find((b) => b.id === profile?.backgroundTheme) ||
      BACKGROUND_THEMES[0]
    );
  }, [profile?.backgroundTheme]);

  const nameplateMeta = useMemo(() => {
    return (
      NAMEPLATE_STYLES.find((n) => n.id === profile?.nameplateStyle) ||
      NAMEPLATE_STYLES[0]
    );
  }, [profile?.nameplateStyle]);

  const navItems: { id: ProfileTabId; labelTh: string; icon: React.ReactNode; badge?: string }[] = [
    { id: 'overview', labelTh: 'โปรไฟล์หลัก', icon: <User className="w-4 h-4" /> },
    { id: 'editor', labelTh: 'ตกแต่งโปรไฟล์', icon: <Sliders className="w-4 h-4" /> },
    { id: 'avatar_studio', labelTh: 'สร้างอวตาร AI', icon: <Wand2 className="w-4 h-4" />, badge: '2.5D' },
    { id: 'frames', labelTh: 'กรอบโปรไฟล์', icon: <Frame className="w-4 h-4" />, badge: '30' },
    { id: 'message_frames', labelTh: 'กรอบข้อความ', icon: <MessageSquare className="w-4 h-4" />, badge: '30' },
    { id: 'ranks', labelTh: 'แรงก์และเลเวล', icon: <Crown className="w-4 h-4" />, badge: '99' },
    { id: 'titles', labelTh: 'คลังฉายา', icon: <Sparkles className="w-4 h-4" />, badge: '40' },
    { id: 'achievements', labelTh: 'ความสำเร็จ', icon: <Award className="w-4 h-4" />, badge: '50' },
    { id: 'stats', labelTh: 'สถิติการเล่น', icon: <BarChart3 className="w-4 h-4" /> },
  ];

  const filteredFrames = useMemo(() => {
    if (frameCatFilter === 'All') return PROFILE_FRAMES_30;
    return PROFILE_FRAMES_30.filter((f) => f.category === frameCatFilter);
  }, [frameCatFilter]);

  const filteredMsgFrames = useMemo(() => {
    if (msgCatFilter === 'All') return MESSAGE_FRAMES_30;
    return MESSAGE_FRAMES_30.filter((f) => f.category === msgCatFilter);
  }, [msgCatFilter]);

  const filteredTitles = useMemo(() => {
    const q = titleSearch.trim().toLowerCase();
    return PLAYER_TITLES_40.filter((t) => {
      if (titleRarityFilter !== 'all' && t.rarity !== titleRarityFilter) return false;
      if (q && !t.nameTh.toLowerCase().includes(q) && !t.nameEn.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [titleRarityFilter, titleSearch]);

  const achCategories = useMemo(() => {
    const set = new Set<string>(ACHIEVEMENTS_50.map((a) => a.category));
    return ['all', ...Array.from(set)];
  }, []);

  const filteredAchievements = useMemo(() => {
    if (achCategoryFilter === 'all') return ACHIEVEMENTS_50;
    return ACHIEVEMENTS_50.filter((a) => a.category === achCategoryFilter);
  }, [achCategoryFilter]);

  if (loading || !profile || !levelInfo || !frameDraft || !msgFrameDraft) {
    return (
      <div className="min-h-screen neon-bg-stage flex items-center justify-center p-6">
        <div className="neon-panel rounded-2xl px-8 py-6 text-center space-y-2">
          <div className="text-2xl animate-pulse">💎</div>
          <div className="font-display font-bold text-cyan-300">
            กำลังเปิดศูนย์โปรไฟล์เจ้าสัวนีออน...
          </div>
        </div>
      </div>
    );
  }

  const winRatePct =
    profile.stats.totalGames > 0
      ? Math.round((profile.stats.wins / profile.stats.totalGames) * 100)
      : 0;

  return (
    <div
      className="min-h-screen text-slate-100 flex flex-col"
      style={{ background: bgTheme.gradient }}
    >
      {/* Top Holographic Header */}
      <header className="sticky top-0 z-30 border-b border-cyan-400/25 bg-[#080B20]/90 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={onBack}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-sm font-bold text-white whitespace-nowrap shrink-0 transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>กลับหน้าหลัก</span>
            </button>
            <div className="min-w-0">
              <h1 className="font-display font-extrabold text-lg sm:text-xl text-white truncate">
                NEON TYCOON · ศูนย์โปรไฟล์และอัตลักษณ์เจ้าสัว
              </h1>
              <p className="text-xs text-cyan-300/90 truncate">
                {levelInfo.rank.icon} {levelInfo.rank.nameTh} · LV.{profile.level} · « {activeTitle.nameTh} »
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            {onPreviewSelfAsOther && (
              <button
                type="button"
                onClick={onPreviewSelfAsOther}
                className="px-3.5 py-2 rounded-xl bg-purple-500/20 hover:bg-purple-500/35 border border-purple-400/50 text-xs font-bold text-purple-100 whitespace-nowrap shrink-0 cursor-pointer"
              >
                👁️ ดูมุมมองผู้เล่นอื่น
              </button>
            )}
            <div className="hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-xl bg-black/40 border border-[#FFD700]/40 text-xs font-mono">
              <span className="text-[#FFD700] font-bold">EXP</span>
              <span className="text-white">{profile.exp.toLocaleString('en-US')}</span>
            </div>
          </div>
        </div>
      </header>

      {/* Level-Up Celebration Banner */}
      {levelUpBanner && (
        <div className="max-w-7xl w-full mx-auto px-4 sm:px-6 pt-3">
          <div className="holo-levelup-burst rounded-2xl border-2 border-[#FFD700] bg-gradient-to-r from-amber-950/90 via-fuchsia-950/90 to-cyan-950/90 px-5 py-3 text-center font-display font-extrabold text-[#FEF08A] shadow-xl">
            {levelUpBanner}
          </div>
        </div>
      )}

      {/* Feedback Toast */}
      {notice && (
        <div className="max-w-7xl w-full mx-auto px-4 sm:px-6 pt-3">
          <div
            className={`rounded-xl px-4 py-2.5 text-sm font-semibold border ${
              notice.type === 'ok'
                ? 'bg-emerald-950/90 border-emerald-400/60 text-emerald-200'
                : 'bg-rose-950/90 border-rose-400/60 text-rose-200'
            }`}
          >
            {notice.text}
          </div>
        </div>
      )}

      {/* Main Responsive Layout (Sidebar + Content) */}
      <div className="max-w-7xl w-full mx-auto px-4 sm:px-6 py-5 flex-1 grid grid-cols-1 lg:grid-cols-[240px_1fr] gap-5">
        {/* Left Navigation */}
        <aside className="flex lg:flex-col gap-1.5 overflow-x-auto lg:overflow-visible pb-1 lg:pb-0">
          {navItems.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`flex items-center justify-between gap-2.5 px-3.5 py-2.5 rounded-xl text-sm font-bold whitespace-nowrap shrink-0 transition-all cursor-pointer border ${
                  active
                    ? 'bg-gradient-to-r from-cyan-500/25 via-indigo-500/25 to-fuchsia-500/20 border-cyan-400/80 text-white shadow-[0_0_18px_rgba(0,245,255,0.22)]'
                    : 'bg-[#0B122E]/75 border-white/10 text-slate-300 hover:bg-[#131D46]/80 hover:text-white'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <span className={active ? 'text-cyan-300' : 'text-slate-400'}>{item.icon}</span>
                  <span>{item.labelTh}</span>
                </span>
                {item.badge && (
                  <span
                    className={`text-[10px] font-mono px-1.5 py-0.5 rounded ${
                      active ? 'bg-cyan-400/25 text-cyan-200' : 'bg-white/10 text-slate-400'
                    }`}
                  >
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </aside>

        {/* Right Content Area */}
        <main className="min-w-0 space-y-5">
          {/* ==========================================================
              SCREEN 1: PRE-GAME PLAYER PROFILE OVERVIEW
             ========================================================== */}
          {activeTab === 'overview' && (
            <div className="space-y-5">
              {/* Cinematic 2.5D Hero Banner */}
              <section className="neon-panel rounded-3xl p-5 sm:p-7 relative overflow-hidden">
                <div className="grid grid-cols-1 md:grid-cols-[200px_1fr] gap-6 items-center">
                  <div className="flex flex-col items-center gap-3">
                    <HolographicFrameRenderer
                      frameConfig={profile.frameConfig}
                      avatarUrl={profile.selectedAvatarUrl}
                      displayName={profile.displayName}
                      mainIcon={profile.mainIcon}
                      size={168}
                      levelBadge={profile.level}
                      rankColor={levelInfo.rank.color}
                      onClick={() => setActiveTab('avatar_studio')}
                    />
                    <button
                      type="button"
                      onClick={() => setActiveTab('avatar_studio')}
                      className="px-3.5 py-1.5 rounded-xl bg-cyan-500/20 hover:bg-cyan-500/35 border border-cyan-400/50 text-xs font-bold text-cyan-200 whitespace-nowrap cursor-pointer"
                    >
                      ✨ เปลี่ยน / สร้างอวตาร 2.5D
                    </button>
                  </div>

                  <div className="space-y-4 min-w-0">
                    {/* Nameplate */}
                    <div className="flex flex-wrap items-center gap-3">
                      <div
                        className={`inline-flex items-center gap-2 px-4 py-1.5 rounded-2xl border-2 shadow-lg ${nameplateMeta.className}`}
                      >
                        <span className="text-lg">{profile.mainIcon}</span>
                        <span className="font-display font-extrabold text-xl sm:text-2xl truncate">
                          {profile.displayName}
                        </span>
                      </div>
                      <span
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border"
                        style={{
                          borderColor: levelInfo.rank.color,
                          color: levelInfo.rank.color,
                          backgroundColor: `${levelInfo.rank.color}1A`,
                        }}
                      >
                        <span>{levelInfo.rank.icon}</span>
                        <span>{levelInfo.rank.nameTh}</span>
                        <span className="font-mono">({levelInfo.rank.nameEn})</span>
                      </span>
                    </div>

                    {/* Equipped Title & Bonuses */}
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg border text-xs font-bold ${RARITY_META[activeTitle.rarity].bg} ${RARITY_META[activeTitle.rarity].border}`}
                        style={{ color: RARITY_META[activeTitle.rarity].color }}
                      >
                        <Sparkles className="w-3.5 h-3.5" />
                        <span>ฉายา: {activeTitle.nameTh}</span>
                      </span>
                      {titleBonuses.goldEarningBonusPct > 0 && (
                        <span className="px-2.5 py-1 rounded-lg bg-amber-950/70 border border-[#FFD700]/45 text-xs font-mono font-bold text-[#FEF08A]">
                          +{titleBonuses.goldEarningBonusPct}% รายได้ทอง
                        </span>
                      )}
                      {titleBonuses.stockDiscountPct > 0 && (
                        <span className="px-2.5 py-1 rounded-lg bg-cyan-950/70 border border-cyan-400/45 text-xs font-mono font-bold text-cyan-200">
                          -{titleBonuses.stockDiscountPct}% ซื้อหุ้น
                        </span>
                      )}
                      {titleBonuses.diceDoubleRelativePct > 0 && (
                        <span className="px-2.5 py-1 rounded-lg bg-fuchsia-950/70 border border-fuchsia-400/45 text-xs font-mono font-bold text-pink-200">
                          +{titleBonuses.diceDoubleRelativePct}% โอกาสเต๋าคู่
                        </span>
                      )}
                      {titleBonuses.expBonusPct > 0 && (
                        <span className="px-2.5 py-1 rounded-lg bg-emerald-950/70 border border-emerald-400/45 text-xs font-mono font-bold text-emerald-200">
                          +{titleBonuses.expBonusPct}% EXP
                        </span>
                      )}
                    </div>

                    {/* Level Progress Bar */}
                    <div className="rounded-2xl bg-black/35 border border-white/10 p-3.5">
                      <div className="flex items-center justify-between text-xs mb-1.5">
                        <span className="font-bold text-white">
                          เลเวล {profile.level} / 99
                        </span>
                        <span className="font-mono text-cyan-300">
                          {levelInfo.expIntoLevel.toLocaleString('en-US')} /{' '}
                          {levelInfo.expNeededForNext.toLocaleString('en-US')} EXP ({levelInfo.progressPct}%)
                        </span>
                      </div>
                      <div className="h-3 rounded-full bg-slate-900 overflow-hidden border border-white/10">
                        <div
                          className="h-full rounded-full transition-all duration-500"
                          style={{
                            width: `${levelInfo.progressPct}%`,
                            background: `linear-gradient(90deg, ${levelInfo.rank.color}, #00F5FF, #FF28C8)`,
                          }}
                        />
                      </div>
                    </div>

                    {/* Quick Action Shortcuts */}
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => setActiveTab('editor')}
                        className="neon-btn-cyan px-4 py-2 rounded-xl text-xs font-extrabold whitespace-nowrap cursor-pointer"
                      >
                        🎨 ปรับแต่งโปรไฟล์
                      </button>
                      <button
                        type="button"
                        onClick={() => setActiveTab('frames')}
                        className="px-4 py-2 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-xs font-bold whitespace-nowrap cursor-pointer"
                      >
                        🖼️ กรอบโปรไฟล์ ({profile.unlockedFrameIds.length}/30)
                      </button>
                      <button
                        type="button"
                        onClick={() => setActiveTab('titles')}
                        className="px-4 py-2 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-xs font-bold whitespace-nowrap cursor-pointer"
                      >
                        🏷️ คลังฉายา ({profile.unlockedTitleIds.length}/40)
                      </button>
                    </div>
                  </div>
                </div>
              </section>

              {/* Key Stats Summary Row */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                <div className="neon-panel rounded-2xl p-4">
                  <div className="text-xs text-slate-400">อัตราชนะ (Win Rate)</div>
                  <div className="mt-1 text-2xl font-mono font-extrabold text-emerald-300">
                    {winRatePct}%
                  </div>
                  <div className="text-[11px] text-slate-400 font-mono">
                    ชนะ {profile.stats.wins} / เล่น {profile.stats.totalGames} เกม
                  </div>
                </div>
                <div className="neon-panel rounded-2xl p-4">
                  <div className="text-xs text-slate-400">ทรัพย์สินสูงสุด</div>
                  <div className="mt-1 text-2xl font-mono font-extrabold text-[#FFD700]">
                    {fmtMoney(profile.stats.highestWealth)}
                  </div>
                  <div className="text-[11px] text-slate-400 font-mono">
                    รวมสะสม {fmtMoney(profile.stats.totalWealth)}
                  </div>
                </div>
                <div className="neon-panel rounded-2xl p-4">
                  <div className="text-xs text-slate-400">ทอยเต๋า / ดับเบิ้ล</div>
                  <div className="mt-1 text-2xl font-mono font-extrabold text-cyan-300">
                    {profile.stats.diceRolls}
                  </div>
                  <div className="text-[11px] text-slate-400 font-mono">
                    ออกดับเบิ้ล {profile.stats.doubleRolls} ครั้ง
                  </div>
                </div>
                <div className="neon-panel rounded-2xl p-4">
                  <div className="text-xs text-slate-400">ความสำเร็จปลดล็อก</div>
                  <div className="mt-1 text-2xl font-mono font-extrabold text-fuchsia-300">
                    {profile.stats.achievementsCount} / 50
                  </div>
                  <div className="text-[11px] text-slate-400 font-mono">
                    ชนะประมูล {profile.stats.auctionsWon} ครั้ง
                  </div>
                </div>
              </div>

              {/* Live Message Frame Preview */}
              <section className="neon-panel rounded-2xl p-5 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="font-display font-bold text-base text-white">
                    ตัวอย่างกรอบข้อความและประกาศชัยชนะของคุณ
                  </h2>
                  <button
                    type="button"
                    onClick={() => setActiveTab('message_frames')}
                    className="text-xs font-bold text-cyan-300 hover:underline cursor-pointer"
                  >
                    แก้ไขกรอบข้อความ →
                  </button>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <MessageFrameRenderer
                    config={profile.messageFrameConfig}
                    senderName={profile.displayName}
                    senderTitle={activeTitle.nameTh}
                    senderRankIcon={levelInfo.rank.icon}
                    senderLevel={profile.level}
                    timestampLabel="21:45"
                    message="ดีลนี้ผมขอประมูลปิดจบเลยครับ เตรียมตัวรับค่าเช่าได้เลย!"
                  />
                  <MessageFrameRenderer
                    config={profile.messageFrameConfig}
                    senderName={profile.displayName}
                    senderTitle={activeTitle.nameTh}
                    senderRankIcon={levelInfo.rank.icon}
                    senderLevel={profile.level}
                    mode="victory"
                    message="ครองตำแหน่งเจ้าสัวสูงสุดแห่งมหานครนีออน!"
                  />
                </div>
              </section>
            </div>
          )}

          {/* ==========================================================
              SCREEN 2: PLAYER PROFILE EDITOR
             ========================================================== */}
          {activeTab === 'editor' && (
            <section className="neon-panel rounded-3xl p-5 sm:p-6 space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-4">
                <div>
                  <h2 className="font-display font-extrabold text-xl text-white">
                    ตกแต่งโปรไฟล์เจ้าสัว (Profile Editor)
                  </h2>
                  <p className="text-xs text-slate-400">
                    ปรับแต่งชื่อ ป้ายชื่อ ไอคอนหลัก ธีมพื้นหลัง สีนีออน และแอนิเมชันพร้อมบันทึกถาวร
                  </p>
                </div>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() =>
                    saveProfilePatch(
                      { displayName: displayNameDraft },
                      'บันทึกชื่อและโปรไฟล์เรียบร้อยแล้ว!'
                    )
                  }
                  className="neon-btn-gold px-5 py-2 rounded-xl text-xs font-extrabold whitespace-nowrap cursor-pointer disabled:opacity-50"
                >
                  {saving ? 'กำลังบันทึก...' : '💾 บันทึกชื่อแสดงผล'}
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {/* Display Name & Nameplate */}
                <div className="space-y-4">
                  <div>
                    <label className="block text-xs font-bold text-cyan-300 mb-1.5">
                      ชื่อแสดงผลในเกม (Display Name)
                    </label>
                    <input
                      type="text"
                      maxLength={32}
                      value={displayNameDraft}
                      onChange={(e) => setDisplayNameDraft(e.target.value)}
                      className="w-full rounded-xl bg-black/45 border border-cyan-400/40 px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-cyan-300"
                      placeholder="ใส่ชื่อเจ้าสัวของคุณ"
                    />
                  </div>

                  <div>
                    <div className="text-xs font-bold text-cyan-300 mb-2">
                      สไตล์ป้ายชื่อ (Player Nameplate)
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      {NAMEPLATE_STYLES.map((style) => (
                        <button
                          key={style.id}
                          type="button"
                          onClick={() =>
                            saveProfilePatch(
                              { nameplateStyle: style.id },
                              `เปลี่ยนป้ายชื่อเป็น ${style.labelTh} แล้ว`
                            )
                          }
                          className={`rounded-xl border-2 px-3 py-2.5 text-xs font-bold text-left cursor-pointer transition-transform hover:scale-[1.01] ${style.className} ${
                            profile.nameplateStyle === style.id ? 'ring-2 ring-white' : 'opacity-80'
                          }`}
                        >
                          {style.labelTh}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <div className="text-xs font-bold text-cyan-300 mb-2">
                      ไอคอนหลักประจำตัว (Main Icon)
                    </div>
                    <div className="grid grid-cols-6 gap-2">
                      {MAIN_PROFILE_ICONS.map((ic) => (
                        <button
                          key={ic}
                          type="button"
                          onClick={() =>
                            saveProfilePatch({ mainIcon: ic }, `เลือกไอคอนหลัก ${ic} แล้ว`)
                          }
                          className={`h-11 rounded-xl border text-xl flex items-center justify-center cursor-pointer transition-all ${
                            profile.mainIcon === ic
                              ? 'bg-cyan-500/30 border-cyan-300 scale-105'
                              : 'bg-black/40 border-white/10 hover:border-white/30'
                          }`}
                        >
                          {ic}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Background Theme, Neon Color & Animation Toggle */}
                <div className="space-y-4">
                  <div>
                    <div className="text-xs font-bold text-cyan-300 mb-2">
                      ธีมพื้นหลังโปรไฟล์ (Background Theme)
                    </div>
                    <div className="grid grid-cols-2 gap-2.5">
                      {BACKGROUND_THEMES.map((theme) => (
                        <button
                          key={theme.id}
                          type="button"
                          onClick={() =>
                            saveProfilePatch(
                              { backgroundTheme: theme.id },
                              `เปลี่ยนธีมพื้นหลังเป็น ${theme.labelTh} แล้ว`
                            )
                          }
                          style={{ background: theme.gradient }}
                          className={`rounded-xl border-2 p-3 text-left text-xs font-bold cursor-pointer ${
                            profile.backgroundTheme === theme.id
                              ? 'border-[#FFD700] text-[#FEF08A]'
                              : 'border-white/15 text-slate-200'
                          }`}
                        >
                          {theme.labelTh}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <div className="text-xs font-bold text-cyan-300 mb-2">
                      สีแสงนีออนประจำตัว (Neon Accent Color)
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      {QUICK_NEON_COLORS.map((col) => (
                        <button
                          key={col}
                          type="button"
                          onClick={() =>
                            saveProfilePatch({ neonColor: col }, 'อัปเดตสีนีออนประจำตัวแล้ว')
                          }
                          className={`w-9 h-9 rounded-xl border-2 cursor-pointer ${
                            profile.neonColor.toUpperCase() === col.toUpperCase()
                              ? 'border-white scale-110'
                              : 'border-white/20'
                          }`}
                          style={{ backgroundColor: col, boxShadow: `0 0 12px ${col}66` }}
                          aria-label={col}
                        />
                      ))}
                    </div>
                  </div>

                  <div className="rounded-2xl bg-black/35 border border-white/10 p-4 flex items-center justify-between gap-3">
                    <div>
                      <div className="text-sm font-bold text-white">แอนิเมชันเอฟเฟกต์โปรไฟล์</div>
                      <div className="text-xs text-slate-400">
                        เปิด/ปิดการหมุนและแสงกระพริบของกรอบโฮโลแกรม
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        saveProfilePatch(
                          { animationsEnabled: !profile.animationsEnabled },
                          !profile.animationsEnabled
                            ? 'เปิดแอนิเมชันโปรไฟล์แล้ว'
                            : 'ปิดแอนิเมชันโปรไฟล์แล้ว'
                        )
                      }
                      className={`px-4 py-2 rounded-xl text-xs font-extrabold border cursor-pointer ${
                        profile.animationsEnabled
                          ? 'bg-emerald-500/25 border-emerald-400 text-emerald-200'
                          : 'bg-slate-800 border-slate-600 text-slate-300'
                      }`}
                    >
                      {profile.animationsEnabled ? 'เปิดใช้งาน (ON)' : 'ปิดใช้งาน (OFF)'}
                    </button>
                  </div>
                </div>
              </div>
            </section>
          )}

          {/* ==========================================================
              SCREEN 3: AI AVATAR GENERATION STUDIO
             ========================================================== */}
          {activeTab === 'avatar_studio' && (
            <div className="space-y-5">
              <section className="neon-panel-purple rounded-3xl p-5 sm:p-6">
                <div className="grid grid-cols-1 lg:grid-cols-[260px_1fr] gap-6">
                  {/* Live Selected Portrait Column */}
                  <div className="flex flex-col items-center text-center gap-3 rounded-2xl bg-black/35 border border-white/10 p-5">
                    <HolographicFrameRenderer
                      frameConfig={profile.frameConfig}
                      avatarUrl={profile.selectedAvatarUrl}
                      displayName={profile.displayName}
                      mainIcon={profile.mainIcon}
                      size={180}
                      levelBadge={profile.level}
                      rankColor={levelInfo.rank.color}
                    />
                    <div className="text-xs text-slate-300">
                      ทุกครั้งที่กดสร้าง จะได้ภาพ 2.5D ใหม่ไม่ซ้ำเดิม 100% และบันทึกถาวร (ไม่สร้างซ้ำเมื่อเปิดเกมใหม่)
                    </div>
                    <button
                      type="button"
                      disabled={avatarGenerating}
                      onClick={handleGenerateAvatar}
                      className="w-full neon-btn-gold py-3 px-4 rounded-xl text-sm font-extrabold flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                    >
                      {avatarGenerating ? (
                        <>
                          <RefreshCw className="w-4 h-4 animate-spin" />
                          <span>กำลังสร้างภาพใหม่...</span>
                        </>
                      ) : (
                        <>
                          <Wand2 className="w-4 h-4" />
                          <span>สร้างอวตารใหม่ 1 ภาพ</span>
                        </>
                      )}
                    </button>
                  </div>

                  {/* Customization Controls */}
                  <div className="space-y-4">
                    <div>
                      <h2 className="font-display font-extrabold text-xl text-white">
                        สตูดิโอสร้างอวตาร 2.5D (AI Avatar Generation)
                      </h2>
                      <p className="text-xs text-slate-400">
                        เลือกรูปแบบตัวละคร ชาย / หญิง / แฟนตาซี พร้อมปรับทรงผม ชุด เครื่องประดับ และแสงออร่า
                      </p>
                    </div>

                    {/* Style Category */}
                    <div className="grid grid-cols-3 gap-2">
                      {(
                        [
                          { id: 'male', label: '🤵 สไตล์ชาย (Male)' },
                          { id: 'female', label: '👩‍💼 สไตล์หญิง (Female)' },
                          { id: 'fantasy', label: '🧝 แฟนตาซี (Fantasy)' },
                        ] as { id: AvatarStyleCategory; label: string }[]
                      ).map((st) => (
                        <button
                          key={st.id}
                          type="button"
                          onClick={() =>
                            setAvatarOptions((prev) => ({ ...prev, style: st.id }))
                          }
                          className={`py-2.5 px-3 rounded-xl border text-xs font-bold cursor-pointer ${
                            avatarOptions.style === st.id
                              ? 'bg-cyan-500/25 border-cyan-300 text-white'
                              : 'bg-black/35 border-white/10 text-slate-300 hover:border-white/30'
                          }`}
                        >
                          {st.label}
                        </button>
                      ))}
                    </div>

                    {/* Dropdowns Grid */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                      <label className="space-y-1">
                        <span className="font-bold text-slate-300">ทรงผม</span>
                        <select
                          value={avatarOptions.hairstyle}
                          onChange={(e) =>
                            setAvatarOptions((prev) => ({ ...prev, hairstyle: e.target.value }))
                          }
                          className="w-full rounded-xl bg-black/50 border border-white/15 px-3 py-2 text-white"
                        >
                          {AVATAR_CUSTOMIZATION_PRESETS.hairstyles.map((h) => (
                            <option key={h.id} value={h.id}>
                              {h.labelTh}
                            </option>
                          ))}
                        </select>
                      </label>

                      <label className="space-y-1">
                        <span className="font-bold text-slate-300">ชุดแฟชั่นมหาเศรษฐี</span>
                        <select
                          value={avatarOptions.outfit}
                          onChange={(e) =>
                            setAvatarOptions((prev) => ({ ...prev, outfit: e.target.value }))
                          }
                          className="w-full rounded-xl bg-black/50 border border-white/15 px-3 py-2 text-white"
                        >
                          {AVATAR_CUSTOMIZATION_PRESETS.outfits.map((o) => (
                            <option key={o.id} value={o.id}>
                              {o.labelTh}
                            </option>
                          ))}
                        </select>
                      </label>

                      <label className="space-y-1">
                        <span className="font-bold text-slate-300">เครื่องประดับพิเศษ</span>
                        <select
                          value={avatarOptions.accessory}
                          onChange={(e) =>
                            setAvatarOptions((prev) => ({ ...prev, accessory: e.target.value }))
                          }
                          className="w-full rounded-xl bg-black/50 border border-white/15 px-3 py-2 text-white"
                        >
                          {AVATAR_CUSTOMIZATION_PRESETS.accessories.map((a) => (
                            <option key={a.id} value={a.id}>
                              {a.labelTh}
                            </option>
                          ))}
                        </select>
                      </label>

                      <label className="space-y-1">
                        <span className="font-bold text-slate-300">ฉากหลังและอารมณ์</span>
                        <div className="grid grid-cols-2 gap-2">
                          <select
                            value={avatarOptions.backdrop}
                            onChange={(e) =>
                              setAvatarOptions((prev) => ({
                                ...prev,
                                backdrop: e.target.value as AvatarGenerationOptions['backdrop'],
                              }))
                            }
                            className="rounded-xl bg-black/50 border border-white/15 px-2.5 py-2 text-white"
                          >
                            <option value="neon_metropolis">เมืองนีออน</option>
                            <option value="gold_penthouse">เพนท์เฮาส์ทอง</option>
                            <option value="cyber_vault">นิรภัยไซเบอร์</option>
                            <option value="astral_citadel">ปราสาทดารา</option>
                          </select>
                          <select
                            value={avatarOptions.mood}
                            onChange={(e) =>
                              setAvatarOptions((prev) => ({
                                ...prev,
                                mood: e.target.value as AvatarGenerationOptions['mood'],
                              }))
                            }
                            className="rounded-xl bg-black/50 border border-white/15 px-2.5 py-2 text-white"
                          >
                            <option value="confident">มั่นใจ</option>
                            <option value="charismatic">มีเสน่ห์</option>
                            <option value="mysterious">ลึกลับ</option>
                            <option value="royal">สง่างาม</option>
                          </select>
                        </div>
                      </label>
                    </div>

                    {/* Color Pickers */}
                    <div className="grid grid-cols-3 gap-3 text-xs">
                      <label className="flex items-center justify-between gap-2 rounded-xl bg-black/35 border border-white/10 px-3 py-2">
                        <span>สีผม</span>
                        <input
                          type="color"
                          value={avatarOptions.hairColor}
                          onChange={(e) =>
                            setAvatarOptions((prev) => ({ ...prev, hairColor: e.target.value }))
                          }
                          className="w-7 h-7 rounded cursor-pointer bg-transparent"
                        />
                      </label>
                      <label className="flex items-center justify-between gap-2 rounded-xl bg-black/35 border border-white/10 px-3 py-2">
                        <span>สีชุด</span>
                        <input
                          type="color"
                          value={avatarOptions.outfitColor}
                          onChange={(e) =>
                            setAvatarOptions((prev) => ({ ...prev, outfitColor: e.target.value }))
                          }
                          className="w-7 h-7 rounded cursor-pointer bg-transparent"
                        />
                      </label>
                      <label className="flex items-center justify-between gap-2 rounded-xl bg-black/35 border border-white/10 px-3 py-2">
                        <span>แสงออร่า</span>
                        <input
                          type="color"
                          value={avatarOptions.auraColor}
                          onChange={(e) =>
                            setAvatarOptions((prev) => ({ ...prev, auraColor: e.target.value }))
                          }
                          className="w-7 h-7 rounded cursor-pointer bg-transparent"
                        />
                      </label>
                    </div>

                    <input
                      type="text"
                      maxLength={80}
                      value={avatarOptions.customPrompt || ''}
                      onChange={(e) =>
                        setAvatarOptions((prev) => ({ ...prev, customPrompt: e.target.value }))
                      }
                      placeholder="คำอธิบายเพิ่มเติมเพื่อผสมเมล็ดพันธุ์เอกลักษณ์ (ไม่บังคับ)"
                      className="w-full rounded-xl bg-black/45 border border-white/15 px-3.5 py-2 text-xs text-white focus:outline-none focus:border-cyan-400"
                    />
                  </div>
                </div>
              </section>

              {/* Generation History & Selection Gallery */}
              <section className="neon-panel rounded-3xl p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="font-display font-bold text-base text-white">
                    ประวัติอวตารที่สร้างแล้ว ({profile.avatarHistory.length} ภาพ)
                  </h3>
                  <span className="text-xs text-slate-400">คลิกที่ภาพเพื่อเลือกใช้ทันที</span>
                </div>
                {profile.avatarHistory.length === 0 ? (
                  <div className="rounded-2xl border border-dashed border-white/15 py-10 text-center text-sm text-slate-400">
                    ยังไม่มีภาพอวตารในคลัง กดปุ่ม &ldquo;สร้างอวตารใหม่ 1 ภาพ&rdquo; ด้านบนได้เลย
                  </div>
                ) : (
                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3">
                    {profile.avatarHistory.map((item) => {
                      const selected = profile.selectedAvatarId === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() =>
                            saveProfilePatch(
                              { selectedAvatarId: item.id },
                              'เปลี่ยนภาพอวตารประจำตัวแล้ว!'
                            )
                          }
                          className={`group rounded-2xl overflow-hidden border-2 text-left transition-all cursor-pointer bg-black/45 ${
                            selected
                              ? 'border-[#FFD700] shadow-[0_0_20px_rgba(255,215,0,0.35)]'
                              : 'border-white/10 hover:border-cyan-400/70'
                          }`}
                        >
                          <div className="aspect-square bg-[#080B20] overflow-hidden relative">
                            <img
                              src={item.imageUrl}
                              alt={item.personaTag}
                              referrerPolicy="no-referrer"
                              className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                            />
                            {selected && (
                              <span className="absolute top-1.5 right-1.5 px-1.5 py-0.5 rounded bg-[#FFD700] text-black text-[10px] font-extrabold">
                                ใช้งานอยู่
                              </span>
                            )}
                          </div>
                          <div className="p-2 text-[11px]">
                            <div className="font-bold text-white truncate">{item.personaTag}</div>
                            <div className="font-mono text-slate-400 text-[10px]">
                              #{item.seedHash.slice(0, 8).toUpperCase()}
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </section>
            </div>
          )}

          {/* ==========================================================
              SCREEN 4: 30 PROFILE FRAMES COLLECTION + LIVE CUSTOMIZER
             ========================================================== */}
          {activeTab === 'frames' && (
            <div className="space-y-5">
              {/* Live Preview & Studio Customizer */}
              <section className="neon-panel rounded-3xl p-5 grid grid-cols-1 md:grid-cols-[220px_1fr] gap-5 items-center">
                <div className="flex flex-col items-center gap-2.5">
                  <HolographicFrameRenderer
                    frameConfig={frameDraft}
                    avatarUrl={profile.selectedAvatarUrl}
                    displayName={profile.displayName}
                    mainIcon={profile.mainIcon}
                    size={160}
                    levelBadge={profile.level}
                    rankColor={levelInfo.rank.color}
                  />
                  <div className="text-xs font-bold text-cyan-300">
                    ตัวอย่างสดก่อนใช้งาน
                  </div>
                </div>

                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 className="font-display font-extrabold text-lg text-white flex items-center gap-2">
                      <Palette className="w-5 h-5 text-cyan-300" />
                      <span>ปรับแต่งกรอบโปรไฟล์ 30 แบบ (Live Customizer)</span>
                    </h2>
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() =>
                        saveProfilePatch(
                          { frameConfig: frameDraft },
                          'บันทึกและสวมใส่กรอบโปรไฟล์เรียบร้อยแล้ว!'
                        )
                      }
                      className="neon-btn-gold px-4 py-2 rounded-xl text-xs font-extrabold whitespace-nowrap cursor-pointer disabled:opacity-50"
                    >
                      ✅ นำกรอบนี้ไปใช้งาน
                    </button>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
                    <label className="flex items-center justify-between rounded-xl bg-black/40 border border-white/10 px-3 py-2">
                      <span>สีหลัก</span>
                      <input
                        type="color"
                        value={frameDraft.primaryColor}
                        onChange={(e) =>
                          setFrameDraft((prev) =>
                            prev ? { ...prev, primaryColor: e.target.value } : prev
                          )
                        }
                        className="w-7 h-7 rounded cursor-pointer bg-transparent"
                      />
                    </label>
                    <label className="flex items-center justify-between rounded-xl bg-black/40 border border-white/10 px-3 py-2">
                      <span>สีรอง</span>
                      <input
                        type="color"
                        value={frameDraft.secondaryColor}
                        onChange={(e) =>
                          setFrameDraft((prev) =>
                            prev ? { ...prev, secondaryColor: e.target.value } : prev
                          )
                        }
                        className="w-7 h-7 rounded cursor-pointer bg-transparent"
                      />
                    </label>
                    <button
                      type="button"
                      onClick={() =>
                        setFrameDraft((prev) =>
                          prev ? { ...prev, useGradient: !prev.useGradient } : prev
                        )
                      }
                      className={`rounded-xl border px-3 py-2 font-bold cursor-pointer ${
                        frameDraft.useGradient
                          ? 'bg-cyan-500/20 border-cyan-400 text-cyan-200'
                          : 'bg-black/40 border-white/10 text-slate-400'
                      }`}
                    >
                      ไล่สี: {frameDraft.useGradient ? 'ON' : 'OFF'}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setFrameDraft((prev) =>
                          prev ? { ...prev, glowEnabled: !prev.glowEnabled } : prev
                        )
                      }
                      className={`rounded-xl border px-3 py-2 font-bold cursor-pointer ${
                        frameDraft.glowEnabled
                          ? 'bg-fuchsia-500/20 border-fuchsia-400 text-pink-200'
                          : 'bg-black/40 border-white/10 text-slate-400'
                      }`}
                    >
                      Glow: {frameDraft.glowEnabled ? 'ON' : 'OFF'}
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                    <button
                      type="button"
                      onClick={() =>
                        setFrameDraft((prev) =>
                          prev ? { ...prev, animated: !prev.animated } : prev
                        )
                      }
                      className={`rounded-xl border px-3 py-2 font-bold cursor-pointer ${
                        frameDraft.animated
                          ? 'bg-emerald-500/20 border-emerald-400 text-emerald-200'
                          : 'bg-black/40 border-white/10 text-slate-400'
                      }`}
                    >
                      โหมด: {frameDraft.animated ? 'Animated เคลื่อนไหว' : 'Static นิ่ง'}
                    </button>

                    <label className="rounded-xl bg-black/40 border border-white/10 px-3 py-2 space-y-1">
                      <div className="flex justify-between font-mono">
                        <span>ความสว่าง Glow</span>
                        <span>{frameDraft.glowIntensity}%</span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={100}
                        value={frameDraft.glowIntensity}
                        onChange={(e) =>
                          setFrameDraft((prev) =>
                            prev ? { ...prev, glowIntensity: Number(e.target.value) } : prev
                          )
                        }
                        className="w-full accent-cyan-400"
                      />
                    </label>

                    <label className="rounded-xl bg-black/40 border border-white/10 px-3 py-2 space-y-1">
                      <div className="flex justify-between font-mono">
                        <span>ความเร็วแอนิเมชัน</span>
                        <span>{frameDraft.animationSpeed.toFixed(1)}x</span>
                      </div>
                      <input
                        type="range"
                        min={0.4}
                        max={2.5}
                        step={0.1}
                        value={frameDraft.animationSpeed}
                        onChange={(e) =>
                          setFrameDraft((prev) =>
                            prev ? { ...prev, animationSpeed: Number(e.target.value) } : prev
                          )
                        }
                        className="w-full accent-fuchsia-400"
                      />
                    </label>
                  </div>
                </div>
              </section>

              {/* Category Filter */}
              <div className="flex flex-wrap gap-2">
                {FRAME_CATEGORIES.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setFrameCatFilter(cat)}
                    className={`px-3.5 py-1.5 rounded-xl text-xs font-bold border cursor-pointer ${
                      frameCatFilter === cat
                        ? 'bg-cyan-500/25 border-cyan-300 text-white'
                        : 'bg-[#0B122E]/80 border-white/10 text-slate-300 hover:border-white/25'
                    }`}
                  >
                    {cat === 'All' ? 'ทั้งหมด (30)' : cat}
                  </button>
                ))}
              </div>

              {/* 30 Profile Frames Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
                {filteredFrames.map((f) => {
                  const unlocked =
                    profile.unlockedFrameIds.includes(f.id) ||
                    isFrameUnlockedForProfile(f, profile);
                  const isDraft = frameDraft.frameId === f.id;
                  const isEquipped = profile.frameConfig.frameId === f.id;
                  const rarity = RARITY_META[f.rarity];

                  return (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => {
                        setFrameDraft({
                          frameId: f.id,
                          animated: f.defaultAnimated,
                          glowEnabled: f.defaultGlow,
                          primaryColor: f.defaultPrimary,
                          secondaryColor: f.defaultSecondary,
                          useGradient: true,
                          glowIntensity: f.defaultGlow ? 75 : 20,
                          animationSpeed: 1,
                        });
                      }}
                      className={`relative rounded-2xl p-3 border text-center flex flex-col items-center gap-2 transition-all cursor-pointer ${
                        isDraft
                          ? 'bg-cyan-950/70 border-cyan-300 shadow-[0_0_18px_rgba(0,245,255,0.28)]'
                          : 'bg-[#0A112C]/85 border-white/10 hover:border-white/30'
                      } ${!unlocked ? 'opacity-75' : ''}`}
                    >
                      <HolographicFrameRenderer
                        frameConfig={{
                          frameId: f.id,
                          animated: f.defaultAnimated,
                          glowEnabled: f.defaultGlow,
                          primaryColor: f.defaultPrimary,
                          secondaryColor: f.defaultSecondary,
                          useGradient: true,
                          glowIntensity: f.defaultGlow ? 65 : 0,
                          animationSpeed: 1,
                        }}
                        avatarUrl={profile.selectedAvatarUrl}
                        displayName={profile.displayName}
                        mainIcon={profile.mainIcon}
                        size={74}
                      />
                      <div className="w-full min-w-0">
                        <div className="text-xs font-bold text-white truncate">
                          #{f.index} {f.nameTh}
                        </div>
                        <div className="text-[10px] font-semibold" style={{ color: rarity.color }}>
                          {f.category} · {rarity.labelTh}
                        </div>
                        <div className="mt-1 text-[10px] text-slate-400 truncate">
                          {unlocked ? (
                            isEquipped ? (
                              <span className="text-[#FFD700] font-bold">✓ กำลังใช้งาน</span>
                            ) : (
                              <span className="text-emerald-300">ปลดล็อกแล้ว</span>
                            )
                          ) : (
                            <span className="inline-flex items-center gap-1 text-amber-300">
                              <Lock className="w-3 h-3" /> {f.unlockLabelTh}
                            </span>
                          )}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* ==========================================================
              SCREEN 5: 30 MESSAGE FRAMES COLLECTION + LIVE PREVIEW
             ========================================================== */}
          {activeTab === 'message_frames' && (
            <div className="space-y-5">
              <section className="neon-panel rounded-3xl p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="font-display font-extrabold text-lg text-white">
                      กรอบข้อความ & ประกาศชัยชนะ 30 แบบ (Message Frames)
                    </h2>
                    <p className="text-xs text-slate-400">
                      ปรับแต่งสีพื้นหลัง สีขอบ สีตัวอักษร ความโปร่งใส ความสว่างนีออน และรูปแบบประกาศชัยชนะ
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() =>
                      saveProfilePatch(
                        { messageFrameConfig: msgFrameDraft },
                        'บันทึกและใช้งานกรอบข้อความเรียบร้อยแล้ว!'
                      )
                    }
                    className="neon-btn-gold px-4 py-2 rounded-xl text-xs font-extrabold whitespace-nowrap cursor-pointer disabled:opacity-50"
                  >
                    ✅ ใช้งานกรอบข้อความนี้
                  </button>
                </div>

                {/* Live Chat & Victory Preview */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <MessageFrameRenderer
                    config={msgFrameDraft}
                    senderName={profile.displayName}
                    senderTitle={activeTitle.nameTh}
                    senderRankIcon={levelInfo.rank.icon}
                    senderLevel={profile.level}
                    timestampLabel="สด"
                    message="ข้อความแชตในห้องจะแสดงด้วยกรอบนีออนที่คุณปรับแต่งแบบเรียลไทม์!"
                  />
                  <MessageFrameRenderer
                    config={msgFrameDraft}
                    senderName={profile.displayName}
                    senderTitle={activeTitle.nameTh}
                    senderRankIcon={levelInfo.rank.icon}
                    senderLevel={profile.level}
                    mode="victory"
                    message="คว้าชัยชนะและขึ้นแท่นเจ้าสัวอันดับ 1 ประจำรอบ!"
                  />
                </div>

                {/* Customizer Controls */}
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 text-xs">
                  <label className="flex items-center justify-between rounded-xl bg-black/40 border border-white/10 px-3 py-2">
                    <span>พื้นหลัง</span>
                    <input
                      type="color"
                      value={msgFrameDraft.bgColor}
                      onChange={(e) =>
                        setMsgFrameDraft((prev) =>
                          prev ? { ...prev, bgColor: e.target.value } : prev
                        )
                      }
                      className="w-6 h-6 bg-transparent cursor-pointer"
                    />
                  </label>
                  <label className="flex items-center justify-between rounded-xl bg-black/40 border border-white/10 px-3 py-2">
                    <span>สีขอบ</span>
                    <input
                      type="color"
                      value={msgFrameDraft.borderColor}
                      onChange={(e) =>
                        setMsgFrameDraft((prev) =>
                          prev ? { ...prev, borderColor: e.target.value } : prev
                        )
                      }
                      className="w-6 h-6 bg-transparent cursor-pointer"
                    />
                  </label>
                  <label className="flex items-center justify-between rounded-xl bg-black/40 border border-white/10 px-3 py-2">
                    <span>ตัวอักษร</span>
                    <input
                      type="color"
                      value={msgFrameDraft.textColor}
                      onChange={(e) =>
                        setMsgFrameDraft((prev) =>
                          prev ? { ...prev, textColor: e.target.value } : prev
                        )
                      }
                      className="w-6 h-6 bg-transparent cursor-pointer"
                    />
                  </label>
                  <label className="rounded-xl bg-black/40 border border-white/10 px-3 py-1.5">
                    <div className="flex justify-between font-mono text-[11px]">
                      <span>โปร่งใส</span>
                      <span>{Math.round(msgFrameDraft.transparency * 100)}%</span>
                    </div>
                    <input
                      type="range"
                      min={0.35}
                      max={1}
                      step={0.05}
                      value={msgFrameDraft.transparency}
                      onChange={(e) =>
                        setMsgFrameDraft((prev) =>
                          prev ? { ...prev, transparency: Number(e.target.value) } : prev
                        )
                      }
                      className="w-full accent-cyan-400"
                    />
                  </label>
                  <label className="rounded-xl bg-black/40 border border-white/10 px-3 py-1.5">
                    <div className="flex justify-between font-mono text-[11px]">
                      <span>แสงนีออน</span>
                      <span>{msgFrameDraft.neonIntensity}%</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={msgFrameDraft.neonIntensity}
                      onChange={(e) =>
                        setMsgFrameDraft((prev) =>
                          prev ? { ...prev, neonIntensity: Number(e.target.value) } : prev
                        )
                      }
                      className="w-full accent-fuchsia-400"
                    />
                  </label>
                  <button
                    type="button"
                    onClick={() =>
                      setMsgFrameDraft((prev) =>
                        prev ? { ...prev, animated: !prev.animated } : prev
                      )
                    }
                    className={`rounded-xl border px-3 py-2 font-bold cursor-pointer ${
                      msgFrameDraft.animated
                        ? 'bg-emerald-500/20 border-emerald-400 text-emerald-200'
                        : 'bg-black/40 border-white/10 text-slate-400'
                    }`}
                  >
                    แอนิเมชัน: {msgFrameDraft.animated ? 'ON' : 'OFF'}
                  </button>
                </div>
              </section>

              {/* Category Filter */}
              <div className="flex flex-wrap gap-2">
                {FRAME_CATEGORIES.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setMsgCatFilter(cat)}
                    className={`px-3.5 py-1.5 rounded-xl text-xs font-bold border cursor-pointer ${
                      msgCatFilter === cat
                        ? 'bg-fuchsia-500/25 border-fuchsia-300 text-white'
                        : 'bg-[#0B122E]/80 border-white/10 text-slate-300'
                    }`}
                  >
                    {cat === 'All' ? 'ทั้งหมด (30)' : cat}
                  </button>
                ))}
              </div>

              {/* 30 Message Frames Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {filteredMsgFrames.map((mf) => {
                  const unlocked =
                    profile.unlockedMessageFrameIds.includes(mf.id) ||
                    isFrameUnlockedForProfile(mf, profile);
                  const isDraft = msgFrameDraft.frameId === mf.id;
                  const isEquipped = profile.messageFrameConfig.frameId === mf.id;
                  return (
                    <button
                      key={mf.id}
                      type="button"
                      onClick={() =>
                        setMsgFrameDraft({
                          frameId: mf.id,
                          animated: mf.defaultAnimated,
                          bgColor: mf.defaultBgColor,
                          borderColor: mf.defaultBorderColor,
                          textColor: mf.defaultTextColor,
                          transparency: mf.defaultOpacity,
                          neonIntensity: mf.defaultNeonIntensity,
                          victoryStyle: mf.victoryStyle,
                        })
                      }
                      className={`rounded-2xl p-3 border text-left space-y-2 transition-all cursor-pointer ${
                        isDraft
                          ? 'bg-fuchsia-950/55 border-fuchsia-400'
                          : 'bg-[#0A112C]/85 border-white/10 hover:border-white/30'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-bold text-white truncate">
                          #{mf.index} {mf.nameTh}
                        </span>
                        <span
                          className="text-[10px] font-semibold shrink-0"
                          style={{ color: RARITY_META[mf.rarity].color }}
                        >
                          {mf.category}
                        </span>
                      </div>
                      <MessageFrameRenderer
                        config={{
                          frameId: mf.id,
                          animated: mf.defaultAnimated,
                          bgColor: mf.defaultBgColor,
                          borderColor: mf.defaultBorderColor,
                          textColor: mf.defaultTextColor,
                          transparency: mf.defaultOpacity,
                          neonIntensity: mf.defaultNeonIntensity,
                          victoryStyle: mf.victoryStyle,
                        }}
                        senderName={profile.displayName}
                        message="ตัวอย่างข้อความแชต..."
                        compact
                      />
                      <div className="text-[11px] flex items-center justify-between">
                        {unlocked ? (
                          isEquipped ? (
                            <span className="text-[#FFD700] font-bold">✓ กำลังใช้งาน</span>
                          ) : (
                            <span className="text-emerald-300">ปลดล็อกแล้ว</span>
                          )
                        ) : (
                          <span className="inline-flex items-center gap-1 text-amber-300">
                            <Lock className="w-3 h-3" /> {mf.unlockLabelTh}
                          </span>
                        )}
                        <span className="text-slate-400 font-mono">{mf.victoryStyle}</span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* ==========================================================
              SCREEN 6: RANK PROGRESSION (LEVELS 1-99 & 10 RANKS)
             ========================================================== */}
          {activeTab === 'ranks' && (
            <div className="space-y-5">
              <section className="neon-panel-gold rounded-3xl p-5 sm:p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div className="flex items-center gap-3">
                    <div
                      className="w-16 h-16 rounded-2xl flex items-center justify-center text-3xl border-2"
                      style={{
                        borderColor: levelInfo.rank.color,
                        backgroundColor: `${levelInfo.rank.color}22`,
                      }}
                    >
                      {levelInfo.rank.icon}
                    </div>
                    <div>
                      <div className="text-xs font-mono uppercase tracking-wider text-amber-300">
                        RANK TIER {levelInfo.rank.tierNumber} / 10
                      </div>
                      <h2 className="font-display font-extrabold text-2xl text-white">
                        {levelInfo.rank.nameTh} · {levelInfo.rank.nameEn}
                      </h2>
                      <p className="text-xs text-slate-300">
                        เลเวลปัจจุบัน LV.{profile.level} / 99 · สะสม {profile.exp.toLocaleString('en-US')} EXP
                      </p>
                    </div>
                  </div>
                  <div className="text-right font-mono">
                    <div className="text-xs text-slate-400">เป้าหมายเลเวลถัดไป</div>
                    <div className="text-lg font-extrabold text-cyan-300">
                      {levelInfo.nextLevelExpReq.toLocaleString('en-US')} EXP
                    </div>
                  </div>
                </div>

                <div>
                  <div className="h-3.5 rounded-full bg-black/50 overflow-hidden border border-white/15">
                    <div
                      className="h-full rounded-full transition-all duration-700"
                      style={{
                        width: `${levelInfo.progressPct}%`,
                        background: `linear-gradient(90deg, ${levelInfo.rank.color}, #FFD700, #00F5FF)`,
                      }}
                    />
                  </div>
                  <div className="mt-1.5 flex justify-between text-xs font-mono text-slate-300">
                    <span>Lv.{profile.level}</span>
                    <span>{levelInfo.progressPct}%</span>
                    <span>Lv.{Math.min(99, profile.level + 1)}</span>
                  </div>
                </div>
              </section>

              {/* 10 Rank Tiers Ladder */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                {RANK_TIERS_10.map((tier) => {
                  const reached = profile.level >= tier.minLevel;
                  const claimed = profile.claimedLevelMilestones.includes(tier.tierNumber);
                  const isCurrent = levelInfo.rank.id === tier.id;
                  const minExp = getExpRequiredForLevel(tier.minLevel);

                  return (
                    <div
                      key={tier.id}
                      className={`rounded-2xl p-4 border-2 flex items-center justify-between gap-3 ${
                        isCurrent
                          ? 'bg-gradient-to-r from-[#1A1640] to-[#0E1638] border-[#FFD700] shadow-[0_0_24px_rgba(255,215,0,0.2)]'
                          : reached
                            ? 'bg-[#0D1636]/90 border-cyan-400/40'
                            : 'bg-[#090E24]/80 border-white/10 opacity-80'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div
                          className="w-12 h-12 rounded-xl flex items-center justify-center text-2xl border shrink-0"
                          style={{
                            borderColor: tier.color,
                            backgroundColor: `${tier.color}20`,
                          }}
                        >
                          {tier.icon}
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="font-display font-bold text-sm text-white truncate">
                              {tier.tierNumber}. {tier.nameTh}
                            </span>
                            <span
                              className="text-[10px] font-mono px-1.5 py-0.5 rounded font-bold shrink-0"
                              style={{ backgroundColor: `${tier.color}28`, color: tier.color }}
                            >
                              Lv.{tier.minLevel}-{tier.maxLevel}
                            </span>
                          </div>
                          <div className="text-[11px] text-slate-300 truncate">
                            {tier.rewardSummary}
                          </div>
                          <div className="text-[10px] font-mono text-slate-400">
                            ต้องการ {minExp.toLocaleString('en-US')} EXP · โบนัสรับรางวัล +{tier.milestoneExpBonus.toLocaleString('en-US')} EXP
                          </div>
                        </div>
                      </div>

                      <div className="shrink-0">
                        {claimed ? (
                          <span className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-emerald-950/80 border border-emerald-400/50 text-xs font-bold text-emerald-300">
                            <Check className="w-3.5 h-3.5" /> รับแล้ว
                          </span>
                        ) : reached ? (
                          <button
                            type="button"
                            disabled={saving}
                            onClick={() => handleClaimMilestone(tier.tierNumber)}
                            className="neon-btn-gold px-3.5 py-1.5 rounded-xl text-xs font-extrabold whitespace-nowrap cursor-pointer disabled:opacity-50"
                          >
                            🎁 รับรางวัล
                          </button>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-black/40 border border-white/10 text-[11px] text-slate-400">
                            <Lock className="w-3 h-3" /> Lv.{tier.minLevel}
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* ==========================================================
              SCREEN 7: 40 UNLOCKABLE TITLES & BALANCED BONUSES
             ========================================================== */}
          {activeTab === 'titles' && (
            <div className="space-y-4">
              <section className="neon-panel rounded-2xl p-4 sm:p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="font-display font-extrabold text-lg text-white">
                      คลังฉายาเกียรติยศ 40 แบบ (Unlockable Titles)
                    </h2>
                    <p className="text-xs text-slate-400">
                      สวมใส่ได้ครั้งละ 1 ฉายา · โบนัสถูกจำกัดเพดานสมดุลการแข่งขัน (ทองสูงสุด +5%, หุ้น -5%, เต๋าคู่ +30% สัมพัทธ์, EXP +5%)
                    </p>
                  </div>
                  <input
                    type="text"
                    value={titleSearch}
                    onChange={(e) => setTitleSearch(e.target.value)}
                    placeholder="ค้นหาฉายา..."
                    className="rounded-xl bg-black/45 border border-white/15 px-3.5 py-2 text-xs text-white focus:outline-none focus:border-cyan-400 w-full sm:w-56"
                  />
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {(['all', 'common', 'uncommon', 'rare', 'epic', 'legendary', 'mythic'] as const).map(
                    (r) => (
                      <button
                        key={r}
                        type="button"
                        onClick={() => setTitleRarityFilter(r)}
                        className={`px-3 py-1 rounded-lg text-xs font-bold border cursor-pointer ${
                          titleRarityFilter === r
                            ? 'bg-cyan-500/25 border-cyan-300 text-white'
                            : 'bg-black/35 border-white/10 text-slate-300'
                        }`}
                      >
                        {r === 'all' ? 'ทั้งหมด (40)' : RARITY_META[r].labelTh}
                      </button>
                    )
                  )}
                </div>
              </section>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {filteredTitles.map((title) => {
                  const unlocked =
                    profile.unlockedTitleIds.includes(title.id) ||
                    isTitleUnlockedForProfile(title, profile);
                  const equipped = profile.equippedTitleId === title.id;
                  const rarity = RARITY_META[title.rarity];

                  return (
                    <div
                      key={title.id}
                      className={`rounded-2xl p-4 border flex flex-col justify-between gap-3 ${
                        equipped
                          ? 'bg-gradient-to-br from-amber-950/60 via-[#101638] to-cyan-950/60 border-[#FFD700]'
                          : 'bg-[#0A112C]/85 border-white/10'
                      } ${!unlocked ? 'opacity-75' : ''}`}
                    >
                      <div className="space-y-1.5">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="font-display font-bold text-sm text-white">
                              #{title.index} {title.nameTh}
                            </div>
                            <div className="text-[11px] font-mono text-slate-400">
                              {title.nameEn}
                            </div>
                          </div>
                          <span
                            className={`text-[10px] font-bold px-2 py-0.5 rounded border shrink-0 ${rarity.bg} ${rarity.border}`}
                            style={{ color: rarity.color }}
                          >
                            {rarity.labelTh}
                          </span>
                        </div>
                        <p className="text-xs text-slate-300">{title.descriptionTh}</p>
                        <div className="flex flex-wrap gap-1.5 pt-1">
                          {title.bonuses.map((b, idx) => (
                            <span
                              key={idx}
                              className="px-2 py-0.5 rounded bg-cyan-950/80 border border-cyan-400/40 text-[11px] font-mono font-bold text-cyan-200"
                            >
                              {b.labelTh}
                            </span>
                          ))}
                        </div>
                      </div>

                      <div className="flex items-center justify-between gap-2 pt-2 border-t border-white/10 text-xs">
                        <span className="text-slate-400">{title.unlockConditionTh}</span>
                        {equipped ? (
                          <span className="inline-flex items-center gap-1 px-3 py-1 rounded-lg bg-[#FFD700]/20 border border-[#FFD700] text-[#FEF08A] font-bold">
                            <Check className="w-3.5 h-3.5" /> สวมใส่อยู่
                          </span>
                        ) : unlocked ? (
                          <button
                            type="button"
                            disabled={saving}
                            onClick={() =>
                              saveProfilePatch(
                                { equippedTitleId: title.id },
                                `สวมใส่ฉายา "${title.nameTh}" แล้ว!`
                              )
                            }
                            className="px-3.5 py-1 rounded-lg bg-cyan-500/25 hover:bg-cyan-500/40 border border-cyan-400/60 text-cyan-100 font-bold cursor-pointer"
                          >
                            สวมใส่
                          </button>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-amber-300 font-semibold">
                            <Lock className="w-3.5 h-3.5" /> ล็อกอยู่
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* ==========================================================
              SCREEN 8: ACHIEVEMENT GALLERY (50 ACHIEVEMENTS)
             ========================================================== */}
          {activeTab === 'achievements' && (
            <div className="space-y-4">
              <section className="neon-panel rounded-2xl p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-display font-extrabold text-lg text-white flex items-center gap-2">
                    <Trophy className="w-5 h-5 text-[#FFD700]" />
                    <span>หอเกียรติยศความสำเร็จ (Achievement Gallery · 50 เหรียญ)</span>
                  </h2>
                  <p className="text-xs text-slate-400">
                    ปลดล็อกแล้ว {profile.unlockedAchievements.length} / {ACHIEVEMENTS_50.length} เหรียญ
                  </p>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {achCategories.map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setAchCategoryFilter(cat)}
                      className={`px-3 py-1 rounded-lg text-xs font-bold border cursor-pointer ${
                        achCategoryFilter === cat
                          ? 'bg-amber-500/25 border-[#FFD700] text-[#FEF08A]'
                          : 'bg-black/35 border-white/10 text-slate-300'
                      }`}
                    >
                      {cat === 'all' ? 'ทั้งหมด' : cat}
                    </button>
                  ))}
                </div>
              </section>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {filteredAchievements.map((ach) => {
                  const unlocked = profile.unlockedAchievements.includes(ach.id);
                  return (
                    <div
                      key={ach.id}
                      className={`rounded-2xl p-4 border space-y-1.5 ${
                        unlocked
                          ? 'bg-gradient-to-br from-amber-950/50 to-[#0C1433] border-[#FFD700]/65'
                          : 'bg-[#090F27]/85 border-white/10 opacity-75'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="font-display font-bold text-sm text-white">
                          {unlocked ? '🏆' : '🔒'} {ach.name}
                        </div>
                        <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-white/10 text-[#FFD700] shrink-0">
                          +{ach.xpReward} XP
                        </span>
                      </div>
                      <p className="text-xs text-slate-300">{ach.description}</p>
                      <div className="flex items-center justify-between text-[10px] font-mono pt-1 text-slate-400">
                        <span>หมวด: {ach.category}</span>
                        <span className={unlocked ? 'text-emerald-300 font-bold' : ''}>
                          {unlocked ? 'ปลดล็อกแล้ว' : `ระดับ ${ach.tier}`}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* ==========================================================
              SCREEN 9: PLAYER CAREER STATISTICS
             ========================================================== */}
          {activeTab === 'stats' && (
            <section className="neon-panel rounded-3xl p-5 sm:p-6 space-y-5">
              <div>
                <h2 className="font-display font-extrabold text-xl text-white flex items-center gap-2">
                  <BarChart3 className="w-5 h-5 text-cyan-300" />
                  <span>สถิติการเล่นเชิงลึก (Player Statistics)</span>
                </h2>
                <p className="text-xs text-slate-400">
                  บันทึกอัตโนมัติจากเซิร์ฟเวอร์ทุกแมตช์เพื่อความโปร่งใสและแม่นยำ 100%
                </p>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3.5">
                {[
                  { label: 'ชนะ (Wins)', value: profile.stats.wins.toLocaleString('en-US'), color: 'text-emerald-300' },
                  { label: 'แพ้ (Losses)', value: profile.stats.losses.toLocaleString('en-US'), color: 'text-rose-300' },
                  { label: 'เสมอ (Draws)', value: profile.stats.draws.toLocaleString('en-US'), color: 'text-slate-200' },
                  { label: 'อัตราชนะ (Win Rate)', value: `${winRatePct}%`, color: 'text-[#FFD700]' },
                  { label: 'จำนวนแมตช์ทั้งหมด', value: profile.stats.totalGames.toLocaleString('en-US'), color: 'text-cyan-300' },
                  { label: 'ความมั่งคั่งสะสมรวม', value: fmtMoney(profile.stats.totalWealth), color: 'text-[#FFD700]' },
                  { label: 'ทรัพย์สินสูงสุดต่อแมตช์', value: fmtMoney(profile.stats.highestWealth), color: 'text-amber-300' },
                  { label: 'ทอยลูกเต๋าทั้งหมด', value: profile.stats.diceRolls.toLocaleString('en-US'), color: 'text-sky-300' },
                  { label: 'ทอยลูกเต๋าดับเบิ้ล', value: profile.stats.doubleRolls.toLocaleString('en-US'), color: 'text-fuchsia-300' },
                  { label: 'ซื้อขายหุ้นทั้งหมด', value: profile.stats.stockTrades.toLocaleString('en-US'), color: 'text-emerald-300' },
                  { label: 'ชนะประมูลพิเศษ', value: profile.stats.auctionsWon.toLocaleString('en-US'), color: 'text-purple-300' },
                  { label: 'เล่นกิจกรรมเสี่ยงโชค', value: profile.stats.luckyEventsPlayed.toLocaleString('en-US'), color: 'text-pink-300' },
                ].map((stat) => (
                  <div
                    key={stat.label}
                    className="rounded-2xl bg-black/40 border border-white/10 p-4 space-y-1"
                  >
                    <div className="text-xs text-slate-400">{stat.label}</div>
                    <div className={`text-2xl font-mono font-extrabold ${stat.color}`}>
                      {stat.value}
                    </div>
                  </div>
                ))}
              </div>

              <div className="rounded-2xl bg-[#091230]/85 border border-cyan-400/25 p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
                <div className="flex items-center gap-2 text-cyan-200 font-bold">
                  <Shield className="w-4 h-4" />
                  <span>เหรียญความสำเร็จรวม: {profile.stats.achievementsCount} / 50 รายการ</span>
                </div>
                <div className="font-mono text-slate-400">
                  อัปเดตล่าสุด: {new Date(profile.updatedAt).toLocaleString('th-TH')}
                </div>
              </div>
            </section>
          )}
        </main>
      </div>
    </div>
  );
};
