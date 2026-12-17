import React, { useEffect, useRef, useState } from 'react';
import {
  Clock,
  Crown,
  Dice5,
  History,
  Sparkles,
  Ticket,
  Trophy,
  X,
} from 'lucide-react';
import {
  DICE_BY_ID,
  LUCKY_WHEEL_SEGMENTS,
  type DiceSkinId,
  type LuckyWheelSegmentDef,
  type PlayerNeonProfile,
} from '../../shared/neonCatalog';
import {
  LuckyWheelManager,
  NeonUIManager,
  NotificationManager,
  RewardManager,
  UIAnimationManager,
} from '../../managers';
import { soundFx } from '../../lib/soundFx';

function polarToCartesian(cx: number, cy: number, r: number, angleDeg: number) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return {
    x: cx + r * Math.cos(rad),
    y: cy + r * Math.sin(rad),
  };
}

function buildWedgePath(cx: number, cy: number, r: number, startAngle: number, endAngle: number) {
  const start = polarToCartesian(cx, cy, r, endAngle);
  const end = polarToCartesian(cx, cy, r, startAngle);
  const largeArcFlag = endAngle - startAngle <= 180 ? '0' : '1';
  return `M ${cx} ${cy} L ${start.x} ${start.y} A ${r} ${r} 0 ${largeArcFlag} 0 ${end.x} ${end.y} Z`;
}

export const LuckyWheelGraphic: React.FC<{
  rotationDeg: number;
  size?: number;
  isSpinning?: boolean;
  onCenterClick?: () => void;
  disabled?: boolean;
  centerLabel?: string;
}> = ({
  rotationDeg,
  size = 340,
  isSpinning = false,
  onCenterClick,
  disabled = false,
  centerLabel = 'หมุนเลย',
}) => {
  const segments = LUCKY_WHEEL_SEGMENTS;
  const sliceDeg = 360 / segments.length;
  const cx = 180;
  const cy = 180;
  const radius = 152;
  const bulbs = Array.from({ length: 16 }, (_, i) => i * (360 / 16));

  return (
    <div
      className="relative select-none flex flex-col items-center justify-center"
      style={{ width: size, height: size + 28 }}
    >
      {/* Golden Crown & Top Pointer */}
      <div className="relative z-20 -mb-5 flex flex-col items-center pointer-events-none">
        <div className="w-11 h-11 rounded-full bg-gradient-to-b from-[#FFF3B0] via-[#FFD700] to-[#B45309] border-2 border-white flex items-center justify-center shadow-[0_0_20px_rgba(255,215,0,0.85)]">
          <Crown className="w-6 h-6 text-[#3B1D00]" />
        </div>
        <div
          className="w-0 h-0 -mt-1.5"
          style={{
            borderLeft: '12px solid transparent',
            borderRight: '12px solid transparent',
            borderTop: '20px solid #FFD700',
            filter: 'drop-shadow(0 3px 6px rgba(0,0,0,0.65))',
          }}
        />
      </div>

      {/* Outer Glowing Wheel Frame */}
      <div
        className="relative rounded-full animate-neon-wheel-glow"
        style={{ width: size, height: size }}
      >
        <svg viewBox="0 0 360 360" className="w-full h-full overflow-visible">
          <defs>
            <linearGradient id="neonGoldRim" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#FFF7C2" />
              <stop offset="45%" stopColor="#FFD700" />
              <stop offset="100%" stopColor="#B45309" />
            </linearGradient>
            <radialGradient id="wheelInnerShadow" cx="50%" cy="50%" r="50%">
              <stop offset="72%" stopColor="rgba(0,0,0,0)" />
              <stop offset="100%" stopColor="rgba(0,0,0,0.38)" />
            </radialGradient>
          </defs>

          {/* Outer metallic gold rim */}
          <circle cx={cx} cy={cy} r={172} fill="url(#neonGoldRim)" stroke="#FFFBEB" strokeWidth="3" />
          <circle cx={cx} cy={cy} r={157} fill="#080B20" stroke="#00F5FF" strokeWidth="2.5" />

          {/* Animated Rim Neon Bulbs */}
          {bulbs.map((ang, idx) => {
            const p = polarToCartesian(cx, cy, 164.5, ang);
            const lit = idx % 2 === 0;
            return (
              <circle
                key={ang}
                cx={p.x}
                cy={p.y}
                r={4.2}
                fill={lit ? '#FFFBEB' : '#00F5FF'}
                opacity={isSpinning ? (lit ? 1 : 0.75) : 0.92}
              />
            );
          })}

          {/* Rotating Wheel Disc */}
          <g transform={`rotate(${rotationDeg} ${cx} ${cy})`}>
            {segments.map((seg, idx) => {
              const startAngle = idx * sliceDeg;
              const endAngle = startAngle + sliceDeg;
              const midAngle = startAngle + sliceDeg * 0.5;
              const labelPos = polarToCartesian(cx, cy, radius * 0.65, midAngle);

              return (
                <g key={seg.id}>
                  <path
                    d={buildWedgePath(cx, cy, radius, startAngle, endAngle)}
                    fill={seg.color}
                    stroke="#FFF7C2"
                    strokeWidth="2.2"
                  />
                  <g transform={`translate(${labelPos.x}, ${labelPos.y}) rotate(${midAngle})`}>
                    <text
                      x="0"
                      y="-4"
                      textAnchor="middle"
                      fill="#FFFFFF"
                      fontSize="13.5"
                      fontWeight="800"
                      style={{
                        fontFamily: 'Kanit, Noto Sans Thai, sans-serif',
                        paintOrder: 'stroke',
                        stroke: 'rgba(8,11,32,0.85)',
                        strokeWidth: 3.5,
                      }}
                    >
                      {seg.shortLabelTh}
                    </text>
                  </g>
                </g>
              );
            })}
            <circle cx={cx} cy={cy} r={radius} fill="url(#wheelInnerShadow)" pointerEvents="none" />
          </g>
        </svg>

        {/* Center Red-Gold Interactive Spin Button */}
        <button
          type="button"
          onClick={onCenterClick}
          disabled={disabled || isSpinning}
          className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[30%] h-[30%] rounded-full border-4 border-[#FFF3B0] bg-gradient-to-b from-[#FF3B5C] via-[#DC2626] to-[#7F1D1D] text-white font-display font-extrabold text-sm sm:text-base shadow-[0_0_24px_rgba(255,40,200,0.65)] hover:scale-105 active:scale-95 transition-transform disabled:opacity-65 flex flex-col items-center justify-center leading-tight cursor-pointer"
        >
          <span>{isSpinning ? 'กำลังหมุน' : centerLabel}</span>
        </button>
      </div>
    </div>
  );
};

export const LuckyWheelModal: React.FC<{
  open: boolean;
  playerKey: string;
  profile: PlayerNeonProfile | null;
  cooldownMs: number;
  dailyFreeSpinsLimit: number;
  activeRoomCode?: string | null;
  activePlayerId?: string | null;
  onProfileUpdated: (profile: PlayerNeonProfile) => void;
  onClose: () => void;
}> = ({
  open,
  playerKey,
  profile,
  cooldownMs,
  dailyFreeSpinsLimit,
  activeRoomCode,
  activePlayerId,
  onProfileUpdated,
  onClose,
}) => {
  const [rotationDeg, setRotationDeg] = useState(0);
  const [isSpinning, setIsSpinning] = useState(false);
  const [activeTab, setActiveTab] = useState<'wheel' | 'history'>('wheel');
  const [wonBanner, setWonBanner] = useState<{
    segment: LuckyWheelSegmentDef;
    titleTh: string;
    unlockedDiceId?: DiceSkinId;
    creditedToMatch?: boolean;
  } | null>(null);
  const [now, setNow] = useState(Date.now());
  const cancelAnimRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    if (!open) return;
    const t = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(t);
  }, [open]);

  useEffect(() => {
    return () => {
      cancelAnimRef.current?.();
    };
  }, []);

  if (!open) return null;

  const cooldownLeft = LuckyWheelManager.getCooldownRemainingMs(profile, cooldownMs, now);
  const freeLeft = Math.max(0, dailyFreeSpinsLimit - (profile?.dailySpinsUsed ?? 0));
  const tickets = profile?.bonusSpinTickets ?? 0;
  const totalAvailable = freeLeft + tickets;
  const canSpin = !isSpinning && cooldownLeft <= 0 && totalAvailable > 0;

  const handleSpin = async () => {
    if (!canSpin) return;
    setIsSpinning(true);
    setWonBanner(null);
    soundFx.wheelSpin();

    try {
      const result = await LuckyWheelManager.requestAuthoritativeSpin({
        playerKey,
        roomCode: activeRoomCode,
        playerId: activePlayerId,
      });

      if (!result.ok || !result.segment) {
        setIsSpinning(false);
        NotificationManager.push(result.error || 'ไม่สามารถหมุนวงล้อได้', 'error');
        if (result.profile) onProfileUpdated(result.profile);
        return;
      }

      const targetDeg = LuckyWheelManager.computeLandingRotationDeg(
        rotationDeg,
        result.segment.index,
        6
      );

      let lastTickSlice = -1;
      cancelAnimRef.current?.();
      cancelAnimRef.current = UIAnimationManager.animateValue({
        from: rotationDeg,
        to: targetDeg,
        durationMs: 4400,
        onFrame: (val) => {
          setRotationDeg(val);
          const curSlice = Math.floor(((val % 360) + 360) / 45);
          if (curSlice !== lastTickSlice) {
            lastTickSlice = curSlice;
            soundFx.diceImpact(0.35, true);
          }
        },
        onComplete: () => {
          setIsSpinning(false);
          if (result.profile) onProfileUpdated(result.profile);
          const title = result.rewardRecord?.titleTh || result.segment!.labelTh;
          setWonBanner({
            segment: result.segment!,
            titleTh: title,
            unlockedDiceId: result.unlockedDiceId,
            creditedToMatch: result.creditedToMatch,
          });
          soundFx.doubleDiceFanfare();
          NotificationManager.push(`ยินดีด้วย! ${title}`, 'gold', result.segment!.descriptionTh);
        },
      });
    } catch {
      setIsSpinning(false);
      NotificationManager.push('เชื่อมต่อเซิร์ฟเวอร์วงล้อไม่สำเร็จ กรุณาลองใหม่', 'error');
    }
  };

  const history = profile?.rewardHistory || [];

  return (
    <div className="fixed inset-0 z-[90] flex items-center justify-center bg-black/80 p-4">
      <div className="neon-border-animated max-w-4xl w-full animate-neon-popup">
        <div className="rounded-[1rem] bg-[#080B20] p-5 sm:p-6 text-slate-100 max-h-[90vh] overflow-y-auto">
          {/* Header */}
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#FFD700]/30">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-[#FFD700] to-[#FF28C8] flex items-center justify-center shadow-lg">
                <Trophy className="w-6 h-6 text-slate-950" />
              </div>
              <div>
                <h2 className="font-display font-extrabold text-xl sm:text-2xl neon-text-gold">
                  วงล้อเสี่ยงโชค – Lucky Wheel
                </h2>
                <p className="text-xs text-cyan-200/85">
                  สุ่มผลรางวัลโดยเซิร์ฟเวอร์ 100% ยุติธรรมและตรวจสอบได้ทุกครั้ง
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setActiveTab('wheel')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition-colors ${
                  activeTab === 'wheel'
                    ? 'border-[#FFD700] bg-[#FFD700]/20 text-[#FFD700]'
                    : 'border-slate-700 text-slate-300 hover:border-slate-500'
                }`}
              >
                วงล้อเสี่ยงโชค
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('history')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold border flex items-center gap-1.5 transition-colors ${
                  activeTab === 'history'
                    ? 'border-[#00F5FF] bg-[#00F5FF]/20 text-[#00F5FF]'
                    : 'border-slate-700 text-slate-300 hover:border-slate-500'
                }`}
              >
                <History className="w-3.5 h-3.5" />
                ประวัติรางวัล ({history.length})
              </button>
              <button
                type="button"
                onClick={onClose}
                className="w-9 h-9 rounded-lg border border-slate-700 bg-slate-900 hover:border-[#00F5FF] flex items-center justify-center text-slate-300 hover:text-white"
                aria-label="ปิดวงล้อเสี่ยงโชค"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          {activeTab === 'wheel' ? (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 pt-5 items-center">
              {/* Wheel Stage */}
              <div className="lg:col-span-7 flex flex-col items-center">
                <LuckyWheelGraphic
                  rotationDeg={rotationDeg}
                  size={320}
                  isSpinning={isSpinning}
                  disabled={!canSpin}
                  onCenterClick={handleSpin}
                />

                {/* Spin CTA & Cooldown Status */}
                <div className="mt-4 w-full max-w-sm flex flex-col items-center gap-2.5">
                  <button
                    type="button"
                    disabled={!canSpin}
                    onClick={handleSpin}
                    className="neon-btn-gold w-full py-3 rounded-2xl font-display font-extrabold text-lg flex items-center justify-center gap-2 disabled:opacity-50"
                  >
                    <Sparkles className="w-5 h-5" />
                    {isSpinning
                      ? 'กำลังสุ่มรางวัลจากเซิร์ฟเวอร์...'
                      : cooldownLeft > 0
                        ? `รอคูลดาวน์ ${Math.ceil(cooldownLeft / 1000)} วิ`
                        : totalAvailable <= 0
                          ? 'สิทธิ์หมุนวันนี้หมดแล้ว'
                          : 'START SPIN • หมุนเลย!'}
                  </button>

                  <div className="flex flex-wrap items-center justify-center gap-3 text-xs">
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-[#0D1230] border border-[#00F5FF]/35 text-cyan-200 font-semibold">
                      <Ticket className="w-3.5 h-3.5 text-[#00F5FF]" />
                      ฟรีวันนี้: {freeLeft}/{dailyFreeSpinsLimit}
                    </span>
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-[#0D1230] border border-[#FF28C8]/40 text-pink-200 font-semibold">
                      <Sparkles className="w-3.5 h-3.5 text-[#FF28C8]" />
                      ตั๋วโบนัส: {tickets}
                    </span>
                    {cooldownLeft > 0 && (
                      <span className="inline-flex items-center gap-1 px-3 py-1 rounded-lg bg-amber-950/70 border border-[#FFD700]/45 text-[#FFD700] font-mono font-bold">
                        <Clock className="w-3.5 h-3.5" />
                        {Math.ceil(cooldownLeft / 1000)}s
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {/* Right Column: Prize Celebration + Odds & Rewards */}
              <div className="lg:col-span-5 space-y-4">
                {wonBanner && (
                  <div className="neon-panel-gold rounded-2xl p-4 animate-neon-popup space-y-2">
                    <div className="flex items-center gap-2 text-[#FFD700] font-display font-extrabold text-base">
                      <Trophy className="w-5 h-5" />
                      ได้รับรางวัลใหญ่!
                    </div>
                    <div className="font-display font-extrabold text-xl text-white">
                      {wonBanner.titleTh}
                    </div>
                    <p className="text-xs text-amber-100/90 leading-relaxed">
                      {wonBanner.segment.descriptionTh}
                    </p>
                    {wonBanner.unlockedDiceId && (
                      <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-[#00F5FF]/15 border border-[#00F5FF]/50 text-[#00F5FF] text-xs font-bold">
                        <Dice5 className="w-4 h-4" />
                        ปลดล็อกแล้ว: {DICE_BY_ID[wonBanner.unlockedDiceId]?.nameTh}
                      </div>
                    )}
                    {wonBanner.creditedToMatch && (
                      <div className="text-xs font-semibold text-emerald-300">
                        โอนเงินเข้าบัญชีแมตช์ปัจจุบันของคุณเรียบร้อยแล้ว!
                      </div>
                    )}
                  </div>
                )}

                <div className="neon-panel rounded-2xl p-4 space-y-2.5">
                  <div className="font-display font-bold text-sm text-[#00F5FF]">
                    รายการรางวัลบนวงล้อ (8 ช่อง)
                  </div>
                  <div className="grid grid-cols-1 gap-1.5">
                    {LUCKY_WHEEL_SEGMENTS.map((seg) => (
                      <div
                        key={seg.id}
                        className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-lg bg-[#0A0F28] border border-white/10 text-xs"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className="w-3 h-3 rounded-full shrink-0"
                            style={{ backgroundColor: seg.color }}
                          />
                          <span className="font-semibold text-white truncate">{seg.labelTh}</span>
                        </div>
                        <span className="font-mono text-[11px] text-slate-400 shrink-0">
                          {(seg.weight / 10).toFixed(1)}%
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div className="pt-4 space-y-2.5 max-h-[55vh] overflow-y-auto">
              {history.length === 0 ? (
                <div className="py-12 text-center text-slate-400 text-sm">
                  ยังไม่มีประวัติการรับรางวัล ลองหมุนวงล้อเสี่ยงโชคครั้งแรกได้เลย!
                </div>
              ) : (
                history.map((rec) => (
                  <div
                    key={rec.id}
                    className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 rounded-xl bg-[#0D1230] border border-[#00F5FF]/25"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="px-2 py-0.5 rounded text-[11px] font-bold bg-[#A020F0]/25 text-purple-200 border border-[#A020F0]/45">
                          {RewardManager.getKindBadgeTh(rec.rewardKind)}
                        </span>
                        <span className="font-display font-bold text-sm text-white">
                          {rec.titleTh}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-400 mt-0.5">
                        {new Date(rec.createdAt).toLocaleString('th-TH')}
                      </div>
                    </div>
                    <div className="font-mono font-bold text-sm text-[#FFD700]">
                      {rec.rewardKind === 'cash'
                        ? NeonUIManager.formatBaht(rec.amount)
                        : `+${rec.amount.toLocaleString('th-TH')}`}
                    </div>
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
