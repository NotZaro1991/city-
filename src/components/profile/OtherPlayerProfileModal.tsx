import React, { useEffect, useState } from 'react';
import { X, Award, TrendingUp, Shield, Sparkles, Crown } from 'lucide-react';
import {
  computeLevelProgressFromExp,
  getEffectiveTitleBonuses,
  PLAYER_TITLES_40,
  RARITY_META,
  type PlayerIdentityProfile,
  type PlayerPublicIdentityBadge,
} from '../../shared/profileCatalog.ts';
import { HolographicFrameRenderer } from './HolographicFrameRenderer.tsx';
import { MessageFrameRenderer } from './MessageFrameRenderer.tsx';

interface OtherPlayerProfileModalProps {
  open: boolean;
  onClose: () => void;
  playerKey?: string | null;
  fallbackBadge?: PlayerPublicIdentityBadge | null;
  fallbackName?: string;
  isAI?: boolean;
}

function fmtMoney(n: number): string {
  if (n >= 1_000_000) return `฿${(n / 1_000_000).toFixed(2)}M`;
  return `฿${Math.round(n).toLocaleString('en-US')}`;
}

export const OtherPlayerProfileModal: React.FC<OtherPlayerProfileModalProps> = ({
  open,
  onClose,
  playerKey,
  fallbackBadge,
  fallbackName,
  isAI = false,
}) => {
  const [loading, setLoading] = useState(false);
  const [profile, setProfile] = useState<PlayerIdentityProfile | null>(null);
  const [badge, setBadge] = useState<PlayerPublicIdentityBadge | null>(fallbackBadge || null);

  useEffect(() => {
    if (!open) return;
    setBadge(fallbackBadge || null);
    setProfile(null);
    if (!playerKey || isAI) {
      setLoading(false);
      return;
    }
    let cancelled = false;
    setLoading(true);
    fetch(`/api/profile/${encodeURIComponent(playerKey)}/public`)
      .then((res) => res.json())
      .then((data) => {
        if (cancelled) return;
        if (data?.ok) {
          if (data.profile) setProfile(data.profile);
          if (data.badge) setBadge(data.badge);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [open, playerKey, fallbackBadge, isAI]);

  if (!open) return null;

  const displayName = badge?.displayName || profile?.displayName || fallbackName || 'เจ้าสัวปริศนา';
  const level = profile?.level ?? badge?.level ?? 1;
  const rankIcon = badge?.rankIcon || '🌱';
  const rankNameTh = badge?.rankNameTh || 'นักธุรกิจหน้าใหม่';
  const rankColor = badge?.rankColor || '#00F5FF';
  const titleObj =
    PLAYER_TITLES_40.find((t) => t.id === (profile?.equippedTitleId || badge?.titleId)) ||
    PLAYER_TITLES_40[0];
  const rarityMeta = RARITY_META[titleObj.rarity];
  const bonuses = getEffectiveTitleBonuses(titleObj.id);
  const levelProgress = profile ? computeLevelProgressFromExp(profile.exp) : null;
  const frameConfig = profile?.frameConfig ||
    badge?.frameConfig || {
      frameId: 'pf_neon_01',
      animated: true,
      glowEnabled: true,
      primaryColor: '#00F5FF',
      secondaryColor: '#A020F0',
      useGradient: true,
      glowIntensity: 75,
      animationSpeed: 1,
    };
  const messageFrameConfig = profile?.messageFrameConfig ||
    badge?.messageFrameConfig || {
      frameId: 'mf_neon_01',
      animated: true,
      bgColor: '#071B2F',
      borderColor: '#00F5FF',
      textColor: '#E0F2FE',
      transparency: 0.88,
      neonIntensity: 70,
      victoryStyle: 'cyber_burst' as const,
    };

  const stats = profile?.stats;
  const winRate =
    stats && stats.totalGames > 0
      ? Math.round((stats.wins / stats.totalGames) * 100)
      : badge?.winRatePct ?? 0;

  return (
    <div
      className="fixed inset-0 z-[95] flex items-center justify-center bg-black/75 backdrop-blur-md p-3 sm:p-5"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl rounded-3xl neon-panel-purple border-2 overflow-hidden shadow-2xl animate-neon-popup max-h-[90vh] flex flex-col"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/10 bg-[#080B20]/90">
          <div className="flex items-center gap-2.5 min-w-0">
            <Crown className="w-5 h-5 text-[#FFD700] shrink-0" />
            <div className="min-w-0">
              <h3 className="font-display font-extrabold text-base sm:text-lg text-white truncate">
                ข้อมูลโปรไฟล์ผู้เล่น · Player Profile Preview
              </h3>
              <p className="text-xs text-slate-400">
                {isAI ? 'AI คู่แข่งเชิงกลยุทธ์ในมหานครนีออน' : 'โปรไฟล์และเกียรติยศผู้เล่นแบบเรียลไทม์'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-xl bg-white/10 hover:bg-white/20 flex items-center justify-center text-slate-200 transition-colors cursor-pointer shrink-0"
            aria-label="ปิดหน้าต่าง"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="p-5 overflow-y-auto space-y-5">
          {loading ? (
            <div className="py-12 text-center text-cyan-300 text-sm">
              กำลังโหลดข้อมูลโฮโลแกรมโปรไฟล์...
            </div>
          ) : (
            <>
              {/* Hero Identity Card */}
              <div className="rounded-2xl bg-[#0A102B]/90 border border-cyan-400/30 p-4 sm:p-5 flex flex-col sm:flex-row items-center gap-5">
                <HolographicFrameRenderer
                  frameConfig={frameConfig}
                  avatarUrl={profile?.selectedAvatarUrl ?? badge?.avatarUrl ?? null}
                  displayName={displayName}
                  mainIcon={profile?.mainIcon || badge?.mainIcon || '👑'}
                  size={112}
                  levelBadge={level}
                  rankColor={rankColor}
                />

                <div className="flex-1 min-w-0 text-center sm:text-left space-y-2">
                  <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
                    <span className="text-xl font-display font-extrabold text-white truncate">
                      {displayName}
                    </span>
                    {isAI && (
                      <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-purple-500/25 border border-purple-400/50 text-purple-200">
                        AI BOT
                      </span>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2 text-xs">
                    <span
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg font-bold border"
                      style={{
                        borderColor: `${rankColor}88`,
                        color: rankColor,
                        backgroundColor: `${rankColor}18`,
                      }}
                    >
                      <span>{rankIcon}</span>
                      <span>{rankNameTh}</span>
                      <span className="font-mono">LV.{level}</span>
                    </span>

                    <span
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg font-bold border ${rarityMeta.bg} ${rarityMeta.border}`}
                      style={{ color: rarityMeta.color }}
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>{titleObj.nameTh}</span>
                    </span>
                  </div>

                  {levelProgress && (
                    <div className="pt-1">
                      <div className="flex justify-between text-[11px] text-slate-300 font-mono mb-1">
                        <span>EXP {profile?.exp.toLocaleString('en-US')}</span>
                        <span>{levelProgress.progressPct}% สู่ Lv.{Math.min(99, level + 1)}</span>
                      </div>
                      <div className="h-2 rounded-full bg-slate-800 overflow-hidden border border-white/10">
                        <div
                          className="h-full rounded-full transition-all duration-500"
                          style={{
                            width: `${levelProgress.progressPct}%`,
                            background: `linear-gradient(90deg, ${rankColor}, #00F5FF)`,
                          }}
                        />
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Active Title Balanced Bonuses */}
              <div className="rounded-2xl bg-[#0B1330]/85 border border-white/10 p-4">
                <div className="flex items-center gap-2 text-xs font-bold text-[#FFD700] mb-2.5">
                  <Shield className="w-4 h-4" />
                  <span>โบนัสฉายาที่สวมใส่ (สมดุลการแข่งขัน)</span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                  <div className="rounded-xl bg-black/35 border border-white/10 px-3 py-2">
                    <div className="text-slate-400">รายได้ทอง</div>
                    <div className="font-mono font-bold text-[#FFD700]">
                      +{bonuses.goldEarningBonusPct}%
                    </div>
                  </div>
                  <div className="rounded-xl bg-black/35 border border-white/10 px-3 py-2">
                    <div className="text-slate-400">ส่วนลดซื้อหุ้น</div>
                    <div className="font-mono font-bold text-cyan-300">
                      -{bonuses.stockDiscountPct}%
                    </div>
                  </div>
                  <div className="rounded-xl bg-black/35 border border-white/10 px-3 py-2">
                    <div className="text-slate-400">เต๋าดับเบิ้ล</div>
                    <div className="font-mono font-bold text-fuchsia-300">
                      +{bonuses.diceDoubleRelativePct}%
                    </div>
                  </div>
                  <div className="rounded-xl bg-black/35 border border-white/10 px-3 py-2">
                    <div className="text-slate-400">โบนัส EXP</div>
                    <div className="font-mono font-bold text-emerald-300">
                      +{bonuses.expBonusPct}%
                    </div>
                  </div>
                </div>
              </div>

              {/* Career Stats Snapshot */}
              <div className="rounded-2xl bg-[#0B1330]/85 border border-white/10 p-4">
                <div className="flex items-center gap-2 text-xs font-bold text-cyan-300 mb-3">
                  <TrendingUp className="w-4 h-4" />
                  <span>สถิติเกียรติประวัติผู้เล่น</span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
                  <div className="rounded-xl bg-slate-900/80 border border-white/10 p-2.5">
                    <div className="text-slate-400">อัตราชนะ</div>
                    <div className="font-mono text-base font-extrabold text-emerald-300">
                      {winRate}%
                    </div>
                  </div>
                  <div className="rounded-xl bg-slate-900/80 border border-white/10 p-2.5">
                    <div className="text-slate-400">ชนะ / แพ้ / เสมอ</div>
                    <div className="font-mono text-sm font-bold text-white">
                      {stats ? `${stats.wins} / ${stats.losses} / ${stats.draws}` : '—'}
                    </div>
                  </div>
                  <div className="rounded-xl bg-slate-900/80 border border-white/10 p-2.5">
                    <div className="text-slate-400">ทรัพย์สินสูงสุด</div>
                    <div className="font-mono text-sm font-bold text-[#FFD700]">
                      {stats ? fmtMoney(stats.highestWealth) : '—'}
                    </div>
                  </div>
                  <div className="rounded-xl bg-slate-900/80 border border-white/10 p-2.5">
                    <div className="text-slate-400">เหรียญความสำเร็จ</div>
                    <div className="font-mono text-sm font-bold text-purple-300 flex items-center gap-1">
                      <Award className="w-3.5 h-3.5" />
                      <span>{stats ? `${stats.achievementsCount} / 50` : '—'}</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Message Frame Signature Preview */}
              <div className="space-y-2">
                <div className="text-xs font-bold text-slate-300">ตัวอย่างกรอบข้อความประจำตัว</div>
                <MessageFrameRenderer
                  config={messageFrameConfig}
                  senderName={displayName}
                  senderTitle={titleObj.nameTh}
                  senderRankIcon={rankIcon}
                  senderLevel={level}
                  message="พร้อมลุยตลาดอสังหาฯ และประมูลไอเทมพิเศษในมหานครนีออนแล้ว!"
                />
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
