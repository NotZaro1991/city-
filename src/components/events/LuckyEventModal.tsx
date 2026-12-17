import React, { useEffect, useState } from 'react';
import { History, Sparkles, X, ShieldCheck } from 'lucide-react';
import {
  LUCKY_EVENTS_6,
  SPECIAL_STATUS_META,
  type LuckyEventResultRecord,
  type PendingLuckyEventPrompt,
} from '../../shared/luckyAuctionCatalog.ts';

interface LuckyEventModalProps {
  pendingEvent: PendingLuckyEventPrompt | null;
  lastResult: LuckyEventResultRecord | null;
  history: LuckyEventResultRecord[];
  myPlayerId: string | null;
  myCash: number;
  onPlay: () => void;
  onSkip: () => void;
  onDismissResult: () => void;
}

export const LuckyEventModal: React.FC<LuckyEventModalProps> = ({
  pendingEvent,
  lastResult,
  history,
  myPlayerId,
  myCash,
  onPlay,
  onSkip,
  onDismissResult,
}) => {
  const [spinning, setSpinning] = useState(false);
  const [showHistory, setShowHistory] = useState(false);

  const isMyPrompt = Boolean(
    pendingEvent && !pendingEvent.resolved && myPlayerId && pendingEvent.playerId === myPlayerId
  );
  const isMyResult = Boolean(
    !isMyPrompt && lastResult && myPlayerId && lastResult.playerId === myPlayerId
  );

  useEffect(() => {
    if (lastResult) {
      setSpinning(false);
    }
  }, [lastResult]);

  useEffect(() => {
    if (!isMyPrompt) {
      setSpinning(false);
    }
  }, [isMyPrompt, pendingEvent?.id]);

  if (!isMyPrompt && !isMyResult) return null;

  const eventKind = isMyPrompt ? pendingEvent!.eventKind : lastResult!.eventKind;
  const def = LUCKY_EVENTS_6[eventKind];
  const entryFee = isMyPrompt ? pendingEvent!.entryFee : lastResult!.entryFeePaid;
  const canAfford = myCash >= entryFee;

  const handlePlayClick = () => {
    if (spinning || !canAfford) return;
    setSpinning(true);
    onPlay();
  };

  return (
    <div className="fixed inset-0 z-[92] flex items-center justify-center bg-black/72 backdrop-blur-md p-3 sm:p-5">
      <div
        className="w-full max-w-xl rounded-3xl border-2 overflow-hidden shadow-2xl animate-neon-popup bg-[#090E26]/96"
        style={{
          borderColor: def.themeColor,
          boxShadow: `0 0 42px ${def.themeColor}44`,
        }}
      >
        {/* Header */}
        <div
          className="px-5 py-4 border-b border-white/10 flex items-center justify-between gap-3"
          style={{
            background: `linear-gradient(135deg, ${def.themeColor}28 0%, ${def.secondaryColor}22 100%)`,
          }}
        >
          <div className="flex items-center gap-3 min-w-0">
            <div
              className="w-12 h-12 rounded-2xl flex items-center justify-center text-2xl border-2 shrink-0"
              style={{
                borderColor: def.themeColor,
                backgroundColor: '#080B20',
              }}
            >
              {def.icon}
            </div>
            <div className="min-w-0">
              <div className="text-[11px] font-mono uppercase tracking-wider text-cyan-300">
                DYNAMIC LUCKY EVENT · {def.nameEn}
              </div>
              <h2 className="font-display font-extrabold text-lg sm:text-xl text-white truncate">
                {def.nameTh}
              </h2>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setShowHistory((v) => !v)}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-black/40 hover:bg-black/60 border border-white/15 text-xs font-bold text-slate-200 cursor-pointer"
            >
              <History className="w-3.5 h-3.5" />
              <span>ประวัติ</span>
            </button>
            {isMyResult && (
              <button
                type="button"
                onClick={onDismissResult}
                className="w-8 h-8 rounded-xl bg-white/10 hover:bg-white/20 flex items-center justify-center text-white cursor-pointer"
                aria-label="ปิด"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        {/* Body */}
        <div className="p-5 space-y-4 max-h-[78vh] overflow-y-auto">
          {showHistory ? (
            <div className="space-y-2.5">
              <div className="flex items-center justify-between text-xs font-bold text-cyan-300">
                <span>ประวัติการสุ่มรางวัลกิจกรรมในแมตช์นี้ ({history.length})</span>
                <button
                  type="button"
                  onClick={() => setShowHistory(false)}
                  className="text-amber-300 hover:underline cursor-pointer"
                >
                  กลับสู่กิจกรรม
                </button>
              </div>
              {history.length === 0 ? (
                <div className="rounded-2xl border border-white/10 py-8 text-center text-xs text-slate-400">
                  ยังไม่มีประวัติการสุ่มรางวัลในรอบนี้
                </div>
              ) : (
                <div className="space-y-2 max-h-72 overflow-y-auto">
                  {history.map((rec) => (
                    <div
                      key={rec.id}
                      className="rounded-xl bg-black/40 border border-white/10 px-3.5 py-2.5 text-xs flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <div className="font-bold text-white truncate">
                          {rec.playerName} · {rec.eventNameTh}
                        </div>
                        <div className="text-amber-300 truncate">{rec.rewardLabelTh}</div>
                      </div>
                      <div className="text-right font-mono shrink-0">
                        <div className="text-[10px] text-slate-400">รอบ {rec.round}</div>
                        <div className="text-[10px] text-cyan-400">#{rec.rngAuditHash}</div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ) : isMyResult && lastResult ? (
            /* CINEMATIC REWARD REVEAL */
            <div className="space-y-4 text-center py-2">
              <div
                className="mx-auto w-24 h-24 rounded-3xl flex items-center justify-center text-5xl border-2 holo-levelup-burst"
                style={{
                  borderColor: lastResult.isJackpot ? '#FFD700' : def.themeColor,
                  background: `radial-gradient(circle, ${def.themeColor}44, #080B20)`,
                  boxShadow: `0 0 36px ${lastResult.isJackpot ? '#FFD700AA' : `${def.themeColor}88`}`,
                }}
              >
                {lastResult.isJackpot ? '👑' : def.icon}
              </div>

              <div className="space-y-1">
                {lastResult.isJackpot && (
                  <div className="inline-flex items-center gap-1 px-3 py-0.5 rounded-full bg-amber-500/25 border border-[#FFD700] text-xs font-extrabold text-[#FEF08A]">
                    <Sparkles className="w-3.5 h-3.5" /> JACKPOT REWARD!
                  </div>
                )}
                <h3 className="font-display font-extrabold text-2xl text-white">
                  {lastResult.rewardLabelTh}
                </h3>
                <p className="text-sm text-slate-300">{lastResult.rewardDescriptionTh}</p>
              </div>

              <div className="flex flex-wrap items-center justify-center gap-2 text-xs font-mono">
                {lastResult.cashDelta > 0 && (
                  <span className="px-3 py-1.5 rounded-xl bg-emerald-950/80 border border-emerald-400/60 text-emerald-200 font-bold">
                    +฿{lastResult.cashDelta.toLocaleString('en-US')}
                  </span>
                )}
                {lastResult.styleCoinsDelta > 0 && (
                  <span className="px-3 py-1.5 rounded-xl bg-fuchsia-950/80 border border-fuchsia-400/60 text-pink-200 font-bold">
                    +{lastResult.styleCoinsDelta} เหรียญแฟชั่น
                  </span>
                )}
                {lastResult.statusGranted && (
                  <span className="px-3 py-1.5 rounded-xl bg-cyan-950/80 border border-cyan-400/60 text-cyan-200 font-bold">
                    {SPECIAL_STATUS_META[lastResult.statusGranted].icon}{' '}
                    {SPECIAL_STATUS_META[lastResult.statusGranted].labelTh} ({lastResult.statusRounds} รอบ)
                  </span>
                )}
              </div>

              <div className="text-[11px] font-mono text-slate-400 flex items-center justify-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                <span>Server RNG Verified · Audit #{lastResult.rngAuditHash}</span>
              </div>

              <button
                type="button"
                onClick={onDismissResult}
                className="w-full neon-btn-gold py-3 rounded-2xl text-sm font-extrabold cursor-pointer"
              >
                ✨ รับรางวัลและกลับสู่กระดาน
              </button>
            </div>
          ) : (
            /* ACTIVE LUCKY EVENT INTERACTION */
            <>
              {/* Visual Stage */}
              <div className="rounded-2xl bg-black/45 border border-white/10 p-4 flex flex-col sm:flex-row items-center gap-4">
                <div
                  className={`w-24 h-24 rounded-full flex items-center justify-center text-5xl border-4 shrink-0 ${
                    spinning ? 'holo-frame-spin' : 'animate-neon-wheel-glow'
                  }`}
                  style={{
                    borderColor: def.themeColor,
                    background: `radial-gradient(circle, ${def.themeColor}38, #080B20)`,
                    ['--frame-spin-dur' as string]: '0.65s',
                  }}
                >
                  {def.icon}
                </div>
                <div className="space-y-1.5 text-center sm:text-left">
                  <div className="text-xs font-bold text-cyan-300">
                    ตกช่องพิเศษ: {pendingEvent?.tileName}
                  </div>
                  <p className="text-sm text-slate-200 leading-relaxed">{def.subtitleTh}</p>
                  <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2 pt-1 text-xs font-mono">
                    <span className="px-2.5 py-1 rounded-lg bg-amber-950/80 border border-[#FFD700]/60 text-[#FEF08A] font-bold">
                      ค่าเข้าร่วม: {entryFee === 0 ? 'ฟรี! (฿0)' : `฿${entryFee.toLocaleString('en-US')}`}
                    </span>
                    <span className="px-2.5 py-1 rounded-lg bg-slate-900 border border-white/15 text-slate-200">
                      เงินสดของคุณ: ฿{Math.round(myCash).toLocaleString('en-US')}
                    </span>
                  </div>
                </div>
              </div>

              {/* Transparent 100% Odds Table */}
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs font-bold text-slate-300">
                  <span>ตารางโอกาสสุ่มรางวัล (Server RNG 100%)</span>
                  <span className="text-emerald-300 font-mono">รวม 100%</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {def.rewards.map((rw) => (
                    <div
                      key={rw.id}
                      className="rounded-xl bg-[#0D1536]/90 border border-white/10 p-3 flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <div
                          className="text-xs font-bold truncate"
                          style={{ color: rw.accentColor }}
                        >
                          {rw.isJackpot ? '⭐ ' : ''}
                          {rw.labelTh}
                        </div>
                        <div className="text-[11px] text-slate-400 line-clamp-1">
                          {rw.descriptionTh}
                        </div>
                      </div>
                      <span className="font-mono text-xs font-extrabold px-2 py-0.5 rounded bg-black/50 border border-white/15 text-white shrink-0">
                        {rw.weightPct}%
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
                <button
                  type="button"
                  disabled={!canAfford || spinning}
                  onClick={handlePlayClick}
                  className="flex-1 neon-btn-gold py-3 px-4 rounded-2xl text-sm font-extrabold cursor-pointer disabled:opacity-50"
                >
                  {spinning
                    ? 'กำลังสุ่มรางวัลจากเซิร์ฟเวอร์...'
                    : !canAfford
                      ? 'เงินสดไม่พอสำหรับค่าเข้าร่วม'
                      : entryFee === 0
                        ? `${def.icon} รับรางวัลฟรีทันที!`
                        : `${def.icon} เข้าร่วมเสี่ยงโชค (฿${entryFee.toLocaleString('en-US')})`}
                </button>
                <button
                  type="button"
                  disabled={spinning}
                  onClick={onSkip}
                  className="sm:w-36 py-3 px-4 rounded-2xl bg-white/10 hover:bg-white/20 border border-white/15 text-sm font-bold text-slate-200 cursor-pointer disabled:opacity-50"
                >
                  ข้ามกิจกรรม
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
