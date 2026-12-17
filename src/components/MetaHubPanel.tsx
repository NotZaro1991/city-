import React, { useEffect, useState } from 'react';
import {
  Activity,
  ArrowLeft,
  Award,
  BadgeCheck,
  Banknote,
  BarChart3,
  Briefcase,
  Building2,
  CheckCircle2,
  CircleDollarSign,
  Clock,
  Cloud,
  Coins,
  Compass,
  Cpu,
  Crown,
  Diamond,
  Factory,
  Flag,
  Flame,
  FolderClock,
  Gauge,
  Gavel,
  Gem,
  Globe,
  HandCoins,
  Handshake,
  HardDrive,
  HeartHandshake,
  Hexagon,
  Hotel,
  KeyRound,
  Landmark,
  Layers,
  LineChart,
  Lock,
  MapPin,
  Medal,
  PiggyBank,
  Play,
  Rocket,
  Scale,
  Shield,
  ShieldCheck,
  Sparkles,
  Star,
  Store,
  Sun,
  Swords,
  Target,
  Trash2,
  TrendingUp,
  Trophy,
  Users,
  Wallet,
  Zap,
  type LucideIcon,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import {
  ACHIEVEMENTS_50,
  computePlayerRank,
  formatCurrency,
  MISSIONS_CATALOG,
  RANK_BADGE_META,
} from '../shared/gameCatalog.ts';
import type { LocalSaveSlot } from '../shared/types.ts';
import {
  deleteCloudMatchSave,
  fetchLeaderboard,
  listUserMatchSaves,
  updateUserProgression,
  type LeaderboardDoc,
  type MatchSaveDoc,
  type UserProfileDoc,
} from '../lib/firebase.ts';

interface MetaHubPanelProps {
  initialTab: 'collection' | 'leaderboard' | 'saves';
  user: User | null;
  profile: UserProfileDoc | null;
  localSaves?: LocalSaveSlot[];
  onDeleteLocalSave?: (slotId: string) => void;
  onProfileChange: (profile: UserProfileDoc) => void;
  onRestoreSnapshot: (snapshot: Record<string, unknown>) => void;
  onSignIn: () => void;
  onClose: () => void;
}

const ACHIEVEMENT_ICONS_50: LucideIcon[] = [
  Landmark, Building2, Crown, KeyRound, MapPin, Hotel, Layers, Compass, Store, Sparkles,
  Briefcase, Users, Factory, TrendingUp, Cpu, Rocket, Activity, Gauge, Target, BadgeCheck,
  Coins, PiggyBank, Banknote, LineChart, ShieldCheck, CircleDollarSign, Wallet, BarChart3, Scale, Gem,
  Trophy, Diamond, Flame, Zap, Star, Medal, HandCoins, Hexagon, Sun, Award,
  Globe, Handshake, Swords, Gavel, Shield, Flag, HeartHandshake, Clock, CheckCircle2, Sparkles,
];

const ACHIEVEMENT_CATEGORY_STYLES: Record<
  string,
  { border: string; iconBg: string; iconColor: string; badgeText: string; label: string }
> = {
  real_estate: {
    border: 'border-emerald-400/50 shadow-[0_0_16px_rgba(16,185,129,0.16)]',
    iconBg: 'bg-gradient-to-br from-emerald-400/25 to-teal-600/25 border-emerald-400/55',
    iconColor: 'text-emerald-300',
    badgeText: 'text-emerald-300',
    label: 'อสังหาริมทรัพย์',
  },
  business: {
    border: 'border-purple-400/50 shadow-[0_0_16px_rgba(168,85,247,0.18)]',
    iconBg: 'bg-gradient-to-br from-purple-400/25 to-indigo-600/25 border-purple-400/55',
    iconColor: 'text-purple-300',
    badgeText: 'text-purple-300',
    label: 'เครือธุรกิจ',
  },
  finance: {
    border: 'border-[#FFD700]/55 shadow-[0_0_16px_rgba(255,215,0,0.18)]',
    iconBg: 'bg-gradient-to-br from-amber-400/25 to-yellow-600/25 border-[#FFD700]/60',
    iconColor: 'text-[#FFD700]',
    badgeText: 'text-[#FFD700]',
    label: 'การเงินและหุ้น',
  },
  tycoon: {
    border: 'border-[#FF28C8]/55 shadow-[0_0_16px_rgba(255,40,200,0.18)]',
    iconBg: 'bg-gradient-to-br from-pink-500/25 to-fuchsia-600/25 border-[#FF28C8]/60',
    iconColor: 'text-[#FF5CD6]',
    badgeText: 'text-[#FF5CD6]',
    label: 'เจ้าสัวระดับโลก',
  },
  multiplayer: {
    border: 'border-[#00F5FF]/55 shadow-[0_0_16px_rgba(0,245,255,0.16)]',
    iconBg: 'bg-gradient-to-br from-cyan-400/25 to-blue-600/25 border-[#00F5FF]/60',
    iconColor: 'text-[#00F5FF]',
    badgeText: 'text-[#00F5FF]',
    label: 'มัลติเพลเยอร์',
  },
};

const RANK_EMOJIS = ['👑', '🥈', '🥉', '🚀', '💼', '🏦', '🌟', '⚡', '💎', '🔥'];

export const MetaHubPanel: React.FC<MetaHubPanelProps> = ({
  initialTab,
  user,
  profile,
  localSaves = [],
  onDeleteLocalSave,
  onProfileChange,
  onRestoreSnapshot,
  onSignIn,
  onClose,
}) => {
  const [tab, setTab] = useState<'collection' | 'leaderboard' | 'saves'>(initialTab);
  const [leaderboard, setLeaderboard] = useState<LeaderboardDoc[]>([]);
  const [saves, setSaves] = useState<MatchSaveDoc[]>([]);
  const [loading, setLoading] = useState(false);
  const [catFilter, setCatFilter] = useState<string>('all');
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [claimedMissions, setClaimedMissions] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem('tycoon_claimed_missions_v1');
      return raw ? (JSON.parse(raw) as string[]) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    setTab(initialTab);
  }, [initialTab]);

  useEffect(() => {
    if (tab === 'leaderboard') {
      setLoading(true);
      fetchLeaderboard()
        .then(setLeaderboard)
        .catch(() => setLeaderboard([]))
        .finally(() => setLoading(false));
    } else if (tab === 'saves' && user) {
      setLoading(true);
      listUserMatchSaves(user)
        .then(setSaves)
        .catch(() => setSaves([]))
        .finally(() => setLoading(false));
    }
  }, [tab, user]);

  const unlockedSet = new Set(profile?.unlockedAchievements || []);
  const claimedSet = new Set(claimedMissions);

  const handleClaimMission = async (missionId: string, xp: number) => {
    if (!user || !profile) {
      onSignIn();
      return;
    }
    if (claimedSet.has(missionId)) return;
    try {
      const nextXp = (profile.xp || 0) + xp;
      const nextLevel = Math.max(profile.level || 1, Math.floor(nextXp / 650) + 1);
      await updateUserProgression(user, { xp: nextXp, level: nextLevel });
      const nextProfile: UserProfileDoc = { ...profile, xp: nextXp, level: nextLevel };
      onProfileChange(nextProfile);
      const nextClaimed = [...claimedMissions, missionId];
      setClaimedMissions(nextClaimed);
      try {
        localStorage.setItem('tycoon_claimed_missions_v1', JSON.stringify(nextClaimed));
      } catch {
        // Ignore storage quota issues
      }
      setStatusMsg(`รับรางวัลภารกิจสำเร็จ (+${xp} XP)`);
    } catch {
      setStatusMsg('ไม่สามารถบันทึกรางวัลภารกิจได้ในขณะนี้ กรุณาลองใหม่อีกครั้ง');
    }
  };

  const handleDeleteCloudSave = async (saveId: string) => {
    try {
      await deleteCloudMatchSave(saveId);
      setSaves((prev) => prev.filter((item) => item.saveId !== saveId));
      setStatusMsg('ลบสล็อตบันทึกคลาวด์เรียบร้อยแล้ว');
    } catch {
      setStatusMsg('ไม่สามารถลบสล็อตบันทึกคลาวด์ได้');
    }
  };

  const filteredAchievements = ACHIEVEMENTS_50.filter(
    (a) => catFilter === 'all' || a.category === catFilter
  );

  const profileRankTier = profile
    ? computePlayerRank(profile.peakNetWorth, profile.wins, profile.xp)
    : 'bronze';
  const rankMeta = RANK_BADGE_META[profileRankTier];
  const topThree = leaderboard.slice(0, 3);

  return (
    <div className="min-h-screen text-[#F4F7FB] flex flex-col">
      {/* แถบนำทางด้านบนแบบนีออน */}
      <header className="px-4 sm:px-6 py-4 bg-[#080E24]/92 border-b border-[#00F5FF]/35 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <button
            onClick={onClose}
            className="px-3.5 py-2 text-xs font-bold bg-[#101C3F] border border-[#00F5FF]/50 rounded-xl text-cyan-100 hover:bg-[#00F5FF] hover:text-[#041024] transition-colors flex items-center gap-1.5 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" /> กลับหน้าหลัก
          </button>
          <div>
            <h1 className="text-lg sm:text-xl font-display font-extrabold neon-title-rainbow leading-tight">
              ศูนย์รวมคอลเลกชัน อันดับเจ้าสัว และคลังบันทึก
            </h1>
            <p className="text-xs text-cyan-200/80">
              เจ้าสัวธุรกิจออนไลน์ · 50 เหรียญความสำเร็จ · อันดับเจ้าสัวระดับโลก · คลังบันทึกและกู้คืนแมตช์
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => setTab('collection')}
            className={`px-3.5 py-2 text-xs font-bold rounded-xl transition-all flex items-center gap-1.5 cursor-pointer ${
              tab === 'collection'
                ? 'bg-gradient-to-r from-[#C084FC] to-[#7C3AED] text-white shadow-[0_0_16px_rgba(168,85,247,0.55)]'
                : 'bg-[#101A3B] border border-purple-500/40 text-purple-200 hover:text-white'
            }`}
          >
            <Award className="w-4 h-4" /> 50 เหรียญ & ภารกิจ
          </button>
          <button
            onClick={() => setTab('leaderboard')}
            className={`px-3.5 py-2 text-xs font-bold rounded-xl transition-all flex items-center gap-1.5 cursor-pointer ${
              tab === 'leaderboard'
                ? 'neon-btn-gold'
                : 'bg-[#1A1730] border border-[#FFD700]/45 text-[#FFD700] hover:text-white'
            }`}
          >
            <Trophy className="w-4 h-4" /> อันดับเจ้าสัวระดับโลก
          </button>
          <button
            onClick={() => setTab('saves')}
            className={`px-3.5 py-2 text-xs font-bold rounded-xl transition-all flex items-center gap-1.5 cursor-pointer ${
              tab === 'saves'
                ? 'bg-gradient-to-r from-[#00F5FF] to-[#176BFF] text-[#041024] shadow-[0_0_16px_rgba(0,245,255,0.5)]'
                : 'bg-[#0E1E3E] border border-[#00F5FF]/45 text-cyan-200 hover:text-white'
            }`}
          >
            <FolderClock className="w-4 h-4" /> คลังบันทึกและกู้คืนแมตช์
          </button>
        </div>
      </header>

      <div className="flex-1 max-w-6xl w-full mx-auto p-4 sm:p-6 space-y-6">
        {statusMsg && (
          <div className="px-4 py-3 rounded-xl bg-emerald-950/85 border border-emerald-400/60 text-emerald-200 text-xs font-bold flex items-center justify-between">
            <span>{statusMsg}</span>
            <button onClick={() => setStatusMsg(null)} className="text-emerald-300 hover:text-white cursor-pointer">
              ปิด
            </button>
          </div>
        )}

        {/* โปรไฟล์สรุปความก้าวหน้า */}
        <div className="neon-panel neon-frame-cyan rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4">
          {user && profile ? (
            <>
              <div className="flex items-center gap-4">
                <div
                  className="w-14 h-14 rounded-2xl flex items-center justify-center font-extrabold text-xl border-2 shadow-lg"
                  style={{
                    borderColor: rankMeta.color,
                    color: rankMeta.color,
                    background: 'linear-gradient(135deg, #101A3B 0%, #1C133D 100%)',
                    boxShadow: `0 0 18px ${rankMeta.color}44`,
                  }}
                >
                  <Crown className="w-7 h-7" />
                </div>
                <div>
                  <div className="text-lg font-display font-extrabold text-white">{profile.displayName}</div>
                  <div className="text-xs text-slate-300 mt-0.5 flex flex-wrap items-center gap-2">
                    <span className="font-bold" style={{ color: rankMeta.color }}>
                      {rankMeta.icon} {rankMeta.labelTh}
                    </span>
                    <span>·</span>
                    <span>เลเวล {profile.level}</span>
                    <span>·</span>
                    <span className="font-mono text-cyan-200">{profile.xp.toLocaleString('th-TH')} XP</span>
                    <span>·</span>
                    <span className="text-[#FFD700] font-bold">
                      ปลดล็อก {unlockedSet.size}/{ACHIEVEMENTS_50.length} เหรียญ
                    </span>
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-6 text-xs">
                <div>
                  <div className="text-slate-400">แมตช์ที่ชนะ / เล่น</div>
                  <div className="font-mono tabular-nums text-base font-extrabold text-white">
                    {profile.wins} / {profile.matchesPlayed}
                  </div>
                </div>
                <div>
                  <div className="text-slate-400">ความมั่งคั่งสูงสุด</div>
                  <div className="font-mono tabular-nums text-base font-extrabold text-[#FFD700]">
                    {formatCurrency(profile.peakNetWorth)}
                  </div>
                </div>
              </div>
            </>
          ) : (
            <div className="w-full flex flex-wrap items-center justify-between gap-4">
              <div>
                <div className="text-base font-display font-bold text-white">
                  เข้าสู่ระบบ Google เพื่อบันทึก 50 เหรียญความสำเร็จ อันดับโลก และคลังเซฟคลาวด์
                </div>
                <p className="text-xs text-slate-300 mt-0.5">
                  คุณยังสามารถรับชมเหรียญทั้งหมด อันดับเจ้าสัวระดับโลก และกู้คืนสล็อตบันทึกในเครื่องได้ทันที
                </p>
              </div>
              <button
                onClick={onSignIn}
                className="px-5 py-2.5 text-xs font-extrabold neon-btn-gold rounded-xl cursor-pointer"
              >
                เข้าสู่ระบบด้วย Google
              </button>
            </div>
          )}
        </div>

        {/* ============================================================
            TAB 1: 50 เหรียญความสำเร็จและภารกิจ (ไอคอนเท่ๆ สีสดไม่ซ้ำ + กรอบนีออน)
            ============================================================ */}
        {tab === 'collection' && (
          <div className="space-y-6">
            {/* ภารกิจประจำวันและรายสัปดาห์ */}
            <div className="neon-panel neon-frame-magenta rounded-2xl p-5">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h2 className="text-base sm:text-lg font-display font-extrabold neon-text-magenta flex items-center gap-2">
                    <Sparkles className="w-5 h-5 text-[#FF5CD6]" />
                    ภารกิจเจ้าสัวประจำวันและรายสัปดาห์
                  </h2>
                  <p className="text-xs text-slate-300 mt-0.5">
                    ทำภารกิจธุรกิจให้สำเร็จเพื่อสะสม XP อัปเกรดระดับเจ้าสัวและปลดล็อกรางวัล
                  </p>
                </div>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                {MISSIONS_CATALOG.map((m, idx) => {
                  const claimed = claimedSet.has(m.id);
                  const MissionIcon = idx % 3 === 0 ? Rocket : idx % 3 === 1 ? Coins : Trophy;
                  const cadenceLabel =
                    m.cadence === 'daily'
                      ? 'ภารกิจรายวัน'
                      : m.cadence === 'weekly'
                        ? 'ภารกิจรายสัปดาห์'
                        : 'ภารกิจประจำฤดูกาล';
                  return (
                    <div
                      key={m.id}
                      className="p-4 bg-[#0D1433]/95 border border-[#FF28C8]/40 rounded-xl flex flex-col justify-between gap-3 hover:border-[#FFD700] transition-colors"
                    >
                      <div className="flex items-start gap-3">
                        <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#FF28C8]/25 to-[#A020F0]/30 border border-[#FF28C8]/55 flex items-center justify-center shrink-0">
                          <MissionIcon className="w-5 h-5 text-[#FFD700]" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-2 text-[11px]">
                            <span className="text-[#00F5FF] font-bold">{cadenceLabel}</span>
                            <span className="font-mono font-bold text-[#FFD700]">+{m.xpReward} XP</span>
                          </div>
                          <div className="text-sm font-bold text-white mt-0.5">{m.title}</div>
                          <p className="text-xs text-slate-300 mt-1 leading-relaxed">
                            เป้าหมายภารกิจ: {m.target.toLocaleString('th-TH')}
                          </p>
                        </div>
                      </div>
                      <button
                        disabled={claimed}
                        onClick={() => handleClaimMission(m.id, m.xpReward)}
                        className={`w-full py-2 text-xs font-extrabold rounded-xl transition-all cursor-pointer ${
                          claimed
                            ? 'bg-emerald-950/60 border border-emerald-500/40 text-emerald-300 cursor-default'
                            : 'neon-btn-gold'
                        }`}
                      >
                        {claimed ? '✓ รับรางวัลแล้ว' : 'รับรางวัลภารกิจ'}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* 50 เหรียญความสำเร็จพร้อมไอคอนเท่ๆ แยกสีกรอบนีออนตามหมวดหมู่ */}
            <div className="neon-panel neon-frame-purple rounded-2xl p-5">
              <div className="flex flex-wrap items-center justify-between gap-3 mb-4 pb-3 border-b border-purple-500/30">
                <div>
                  <h2 className="text-base sm:text-lg font-display font-extrabold neon-text-purple flex items-center gap-2">
                    <Medal className="w-5 h-5 text-[#FFD700]" />
                    เหรียญความสำเร็จระดับเจ้าสัว 50 รายการ ({unlockedSet.size}/50)
                  </h2>
                  <p className="text-xs text-slate-300 mt-0.5">
                    เหรียญเกียรติยศพร้อมไอคอนเฉพาะทางครบทั้ง 5 สายอาชีพเจ้าสัว
                  </p>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {[
                    ['all', 'ทั้งหมด 50'],
                    ['real_estate', 'อสังหาริมทรัพย์'],
                    ['business', 'เครือธุรกิจ'],
                    ['finance', 'การเงินและหุ้น'],
                    ['tycoon', 'เจ้าสัว'],
                    ['multiplayer', 'มัลติเพลเยอร์'],
                  ].map(([k, label]) => (
                    <button
                      key={k}
                      onClick={() => setCatFilter(k)}
                      className={`px-3 py-1.5 text-xs font-bold rounded-xl border transition-all cursor-pointer ${
                        catFilter === k
                          ? 'bg-gradient-to-r from-[#A020F0] to-[#176BFF] border-[#00F5FF] text-white'
                          : 'bg-[#0C1432] border-slate-700 text-slate-300 hover:border-purple-400'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {filteredAchievements.map((ach) => {
                  const globalIdx = Math.max(0, ACHIEVEMENTS_50.findIndex((x) => x.id === ach.id));
                  const IconComp = ACHIEVEMENT_ICONS_50[globalIdx % ACHIEVEMENT_ICONS_50.length];
                  const style = ACHIEVEMENT_CATEGORY_STYLES[ach.category] || ACHIEVEMENT_CATEGORY_STYLES.tycoon;
                  const unlocked = unlockedSet.has(ach.id);
                  return (
                    <div
                      key={ach.id}
                      className={`p-3.5 rounded-xl border transition-all flex items-start gap-3 ${
                        unlocked
                          ? `bg-[#121D42]/95 ${style.border}`
                          : 'bg-[#0A1128]/90 border-slate-700/75 hover:border-purple-400/50'
                      }`}
                    >
                      <div
                        className={`w-11 h-11 rounded-xl border flex items-center justify-center shrink-0 relative ${
                          unlocked
                            ? style.iconBg
                            : 'bg-[#101836] border-slate-600/70'
                        }`}
                      >
                        <IconComp className={`w-5 h-5 ${unlocked ? style.iconColor : 'text-slate-300'}`} />
                        {!unlocked && (
                          <span className="absolute -bottom-1 -right-1 w-4 h-4 rounded-full bg-[#080B20] border border-slate-600 flex items-center justify-center">
                            <Lock className="w-2.5 h-2.5 text-slate-400" />
                          </span>
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className={`text-[10px] font-bold ${style.badgeText}`}>
                            #{globalIdx + 1} · {style.label}
                          </span>
                          <span className="text-[11px] font-mono font-extrabold text-[#FFD700]">
                            +{ach.xpReward} XP
                          </span>
                        </div>
                        <div className="text-sm font-bold text-white mt-0.5 leading-snug">
                          {ach.name}
                        </div>
                        <p className="text-xs text-slate-300 mt-0.5 leading-relaxed">{ach.description}</p>
                        {unlocked && (
                          <div className="text-[11px] font-bold text-emerald-400 mt-1.5 flex items-center gap-1">
                            <CheckCircle2 className="w-3.5 h-3.5" /> ปลดล็อกเรียบร้อยแล้ว
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* ============================================================
            TAB 2: อันดับเจ้าสัวระดับโลก (อีโมจิ + โพเดียมสีนีออน 1-2-3 โดดเด่น)
            ============================================================ */}
        {tab === 'leaderboard' && (
          <div className="space-y-5">
            {/* Top 3 Neon Podium Showcase */}
            {!loading && topThree.length > 0 && (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-end">
                {[1, 0, 2].map((podiumSlot) => {
                  const row = topThree[podiumSlot];
                  if (!row) return null;
                  const rankNum = podiumSlot + 1;
                  const isFirst = rankNum === 1;
                  const isSecond = rankNum === 2;
                  const cardFrame = isFirst
                    ? 'neon-panel-gold neon-frame-gold md:-translate-y-2'
                    : isSecond
                      ? 'neon-panel neon-frame-cyan'
                      : 'neon-panel-magenta neon-frame-magenta';
                  const emoji = isFirst ? '👑🏆' : isSecond ? '🥈💎' : '🥉🔥';
                  const rankTitle = isFirst
                    ? 'อันดับ 1 · มหาเจ้าสัวสูงสุด'
                    : isSecond
                      ? 'อันดับ 2 · รองเจ้าสัวโลก'
                      : 'อันดับ 3 · ดาวรุ่งพันล้าน';
                  const titleColor = isFirst
                    ? 'neon-text-gold'
                    : isSecond
                      ? 'neon-text-cyan'
                      : 'neon-text-magenta';
                  const rMeta = RANK_BADGE_META[computePlayerRank(row.peakNetWorth, row.wins, row.rating)];

                  return (
                    <div
                      key={row.userId}
                      className={`rounded-2xl p-5 text-center space-y-3 transition-transform ${cardFrame}`}
                    >
                      <div className="text-3xl leading-none select-none">{emoji}</div>
                      <div className={`text-xs font-extrabold uppercase tracking-wider ${titleColor}`}>
                        {rankTitle}
                      </div>
                      <div className="text-lg font-display font-extrabold text-white truncate">
                        {row.displayName}
                      </div>
                      <div
                        className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-[#080B20]/85 border"
                        style={{ color: rMeta.color, borderColor: `${rMeta.color}66` }}
                      >
                        {rMeta.icon} {rMeta.labelTh} · LV.{row.level}
                      </div>
                      <div className="pt-2 border-t border-white/10 grid grid-cols-2 gap-2 text-xs">
                        <div>
                          <div className="text-slate-400">ความมั่งคั่งสูงสุด</div>
                          <div className="font-mono font-extrabold text-[#FFD700] text-sm">
                            {formatCurrency(row.peakNetWorth)}
                          </div>
                        </div>
                        <div>
                          <div className="text-slate-400">ชนะ / เรตติ้ง</div>
                          <div className="font-mono font-extrabold text-emerald-300 text-sm">
                            🏆 {row.wins} · {row.rating.toLocaleString('th-TH')}
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            <div className="neon-panel neon-frame-gold rounded-2xl overflow-hidden">
              <div className="px-5 py-4 border-b border-[#FFD700]/30 bg-[#14122D] flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-lg font-display font-extrabold neon-text-gold flex items-center gap-2">
                    <span>🌍</span> อันดับเจ้าสัวระดับโลก (Global Tycoon Hall of Fame)
                  </h2>
                  <p className="text-xs text-slate-300 mt-0.5">
                    จัดอันดับจากคะแนน XP, จำนวนชัยชนะ และมูลค่าทรัพย์สินสุทธิสูงสุด
                  </p>
                </div>
                <span className="px-3 py-1 rounded-lg bg-[#FFD700]/15 border border-[#FFD700]/45 text-xs font-bold text-[#FFD700]">
                  🏆 อัปเดตเรียลไทม์
                </span>
              </div>

              {loading ? (
                <div className="p-10 text-center text-sm text-cyan-200">กำลังโหลดอันดับเจ้าสัวระดับโลก...</div>
              ) : leaderboard.length === 0 ? (
                <div className="p-10 text-center text-sm text-slate-300">
                  ยังไม่มีข้อมูลผู้เล่นในตารางอันดับ — ล็อกอินและจบแมตช์แรกเพื่อขึ้นเป็นอันดับ #1 👑
                </div>
              ) : (
                <div className="divide-y divide-white/10 text-xs">
                  {leaderboard.map((row, idx) => {
                    const rMeta = RANK_BADGE_META[computePlayerRank(row.peakNetWorth, row.wins, row.rating)];
                    const rankEmoji = RANK_EMOJIS[idx] || '🏅';
                    const rowAccent =
                      idx === 0
                        ? 'bg-gradient-to-r from-[#FFD700]/16 via-[#0F1736] to-[#0B122B] border-l-4 border-l-[#FFD700]'
                        : idx === 1
                          ? 'bg-gradient-to-r from-[#00F5FF]/14 via-[#0F1736] to-[#0B122B] border-l-4 border-l-[#00F5FF]'
                          : idx === 2
                            ? 'bg-gradient-to-r from-[#FF28C8]/14 via-[#0F1736] to-[#0B122B] border-l-4 border-l-[#FF28C8]'
                            : 'hover:bg-[#101C3F]/80';

                    return (
                      <div
                        key={row.userId}
                        className={`px-5 py-3.5 flex flex-wrap items-center justify-between gap-4 transition-colors ${rowAccent}`}
                      >
                        <div className="flex items-center gap-3.5 min-w-0">
                          <div
                            className={`w-11 h-11 rounded-xl flex flex-col items-center justify-center font-mono font-extrabold shrink-0 border ${
                              idx === 0
                                ? 'bg-[#FFD700]/20 border-[#FFD700] text-[#FFD700] shadow-[0_0_14px_rgba(255,215,0,0.45)]'
                                : idx === 1
                                  ? 'bg-[#00F5FF]/18 border-[#00F5FF] text-[#00F5FF] shadow-[0_0_14px_rgba(0,245,255,0.4)]'
                                  : idx === 2
                                    ? 'bg-[#FF28C8]/18 border-[#FF28C8] text-[#FF5CD6] shadow-[0_0_14px_rgba(255,40,200,0.4)]'
                                    : 'bg-[#0E1836] border-slate-700 text-slate-300'
                            }`}
                          >
                            <span className="text-base leading-none">{rankEmoji}</span>
                            <span className="text-[10px] leading-none mt-0.5">#{idx + 1}</span>
                          </div>
                          <div className="min-w-0">
                            <div className="text-sm font-bold text-white flex items-center gap-2 truncate">
                              <span>{row.displayName}</span>
                              {idx < 3 && (
                                <span className="text-[10px] px-2 py-0.5 rounded-full bg-white/10 text-[#FFD700] font-extrabold">
                                  TOP {idx + 1}
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] mt-0.5 flex flex-wrap items-center gap-2">
                              <span className="font-bold" style={{ color: rMeta.color }}>
                                {rMeta.icon} {rMeta.labelTh}
                              </span>
                              <span className="text-slate-400">· เลเวล {row.level}</span>
                              <span className="text-emerald-300">· ชนะ {row.wins} แมตช์</span>
                            </div>
                          </div>
                        </div>
                        <div className="flex items-center gap-6 shrink-0">
                          <div className="text-right">
                            <div className="text-[11px] text-slate-400">ความมั่งคั่งสูงสุด</div>
                            <div className="font-mono tabular-nums font-extrabold text-sm text-[#FFD700]">
                              {formatCurrency(row.peakNetWorth)}
                            </div>
                          </div>
                          <div className="text-right">
                            <div className="text-[11px] text-slate-400">คะแนนเรตติ้ง</div>
                            <div className="font-mono tabular-nums font-extrabold text-sm text-[#00F5FF]">
                              ⭐ {row.rating.toLocaleString('th-TH')}
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}

        {/* ============================================================
            TAB 3: คลังบันทึกและกู้คืนแมตช์ (Local Multi-Slot + Cloud Saves)
            ============================================================ */}
        {tab === 'saves' && (
          <div className="space-y-5">
            {/* Local Multi-Slot Saves */}
            <div className="neon-panel neon-frame-sky rounded-2xl overflow-hidden">
              <div className="px-5 py-4 border-b border-sky-400/30 bg-[#0B1838] flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-base sm:text-lg font-display font-extrabold neon-text-cyan flex items-center gap-2">
                    <HardDrive className="w-5 h-5 text-[#00F5FF]" />
                    คลังบันทึกในเครื่อง (Local Multi-Slot Saves · {localSaves.length} สล็อต)
                  </h2>
                  <p className="text-xs text-slate-300 mt-0.5">
                    บันทึกอัตโนมัติทุกจบตาและบันทึกด่วนแบบออฟไลน์ กู้คืนกลับเข้ากระดาน 3D ได้ทันทีใน 1 คลิก
                  </p>
                </div>
              </div>

              {localSaves.length === 0 ? (
                <div className="p-8 text-center text-xs text-slate-300">
                  ยังไม่มีสล็อตบันทึกในเครื่อง — เมื่อเริ่มเกมและเล่นจบรอบ ระบบจะบันทึกให้อัตโนมัติหรือกดปุ่มบันทึกด้านบนระหว่างเล่น
                </div>
              ) : (
                <div className="divide-y divide-sky-500/15 text-xs">
                  {localSaves.map((slot) => (
                    <div
                      key={slot.slotId}
                      className="px-5 py-3.5 flex flex-wrap items-center justify-between gap-4 hover:bg-[#102046]/80 transition-colors"
                    >
                      <div className="space-y-1">
                        <div className="text-sm font-bold text-white flex flex-wrap items-center gap-2">
                          <span>{slot.slotName}</span>
                          <span className="font-mono text-xs px-2 py-0.5 rounded bg-[#FFD700]/15 border border-[#FFD700]/40 text-[#FFD700]">
                            {slot.roomCode}
                          </span>
                        </div>
                        <div className="text-xs text-slate-300 tabular-nums">
                          รอบที่ {slot.round}/{slot.maxRounds} · {slot.playerCount} ผู้เล่น · ทรัพย์สินสุทธิ{' '}
                          <strong className="text-emerald-400">{formatCurrency(slot.netWorth)}</strong> ·{' '}
                          {new Date(slot.savedAt).toLocaleString('th-TH')}
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() =>
                            onRestoreSnapshot(slot.stateData as unknown as Record<string, unknown>)
                          }
                          className="px-4 py-2 text-xs font-extrabold neon-btn-gold rounded-xl flex items-center gap-1.5 cursor-pointer"
                        >
                          <Play className="w-3.5 h-3.5 fill-current" /> กู้คืนแมตช์นี้
                        </button>
                        {onDeleteLocalSave && (
                          <button
                            onClick={() => onDeleteLocalSave(slot.slotId)}
                            title="ลบสล็อตบันทึกนี้"
                            className="p-2 rounded-xl bg-rose-500/20 border border-rose-400/40 text-rose-300 hover:bg-rose-600 hover:text-white cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Cloud Saves (Firebase Firestore) */}
            <div className="neon-panel neon-frame-purple rounded-2xl overflow-hidden">
              <div className="px-5 py-4 border-b border-purple-400/30 bg-[#121236] flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-base sm:text-lg font-display font-extrabold neon-text-purple flex items-center gap-2">
                    <Cloud className="w-5 h-5 text-[#C084FC]" />
                    คลังบันทึกคลาวด์ข้ามอุปกรณ์ (Cloud Save Vault · {saves.length})
                  </h2>
                  <p className="text-xs text-slate-300 mt-0.5">
                    ซิงก์สถานะการแข่งขัน โฉนด กิจการ และพอร์ตหุ้นบนระบบคลาวด์อย่างปลอดภัย
                  </p>
                </div>
              </div>

              {!user ? (
                <div className="p-8 text-center space-y-3">
                  <div className="text-xs text-slate-300">
                    กรุณาเข้าสู่ระบบ Google เพื่อเข้าถึงและกู้คืนแมตช์ที่บันทึกไว้บนคลาวด์
                  </div>
                  <button
                    onClick={onSignIn}
                    className="px-5 py-2.5 text-xs font-extrabold neon-btn-gold rounded-xl cursor-pointer"
                  >
                    เข้าสู่ระบบ Google
                  </button>
                </div>
              ) : loading ? (
                <div className="p-8 text-center text-xs text-cyan-200">กำลังโหลดข้อมูลบันทึกคลาวด์...</div>
              ) : saves.length === 0 ? (
                <div className="p-8 text-center text-xs text-slate-300">
                  ยังไม่มีแมตช์ที่บันทึกไว้บนคลาวด์ — กดปุ่มบันทึกเกม (ไอคอนเซฟ) ระหว่างเล่นเพื่อสำรองขึ้นคลาวด์ได้ทันที
                </div>
              ) : (
                <div className="divide-y divide-purple-500/20 text-xs">
                  {saves.map((s) => {
                    const updatedDate =
                      s.updatedAt && typeof s.updatedAt.toDate === 'function'
                        ? s.updatedAt.toDate().toLocaleString('th-TH')
                        : 'ล่าสุด';
                    return (
                      <div
                        key={s.saveId}
                        className="px-5 py-3.5 flex flex-wrap items-center justify-between gap-4 hover:bg-[#171842]/80 transition-colors"
                      >
                        <div className="space-y-1">
                          <div className="text-sm font-bold text-white flex items-center gap-2">
                            <span>{s.matchName}</span>
                            <span className="font-mono text-xs px-2 py-0.5 rounded bg-purple-500/20 border border-purple-400/45 text-purple-200">
                              {s.roomCode}
                            </span>
                          </div>
                          <div className="text-xs text-slate-300">
                            รอบที่ {s.round}/{s.maxRounds} · {s.playerCount} ผู้เล่น · บันทึกเมื่อ {updatedDate}
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            onClick={() => onRestoreSnapshot(s.stateData)}
                            className="px-4 py-2 text-xs font-extrabold neon-btn-cyan rounded-xl flex items-center gap-1.5 cursor-pointer"
                          >
                            <Play className="w-3.5 h-3.5 fill-current" /> กู้คืนแมตช์คลาวด์
                          </button>
                          <button
                            onClick={() => handleDeleteCloudSave(s.saveId)}
                            title="ลบสล็อตคลาวด์นี้"
                            className="p-2 rounded-xl bg-rose-500/20 border border-rose-400/40 text-rose-300 hover:bg-rose-600 hover:text-white cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
