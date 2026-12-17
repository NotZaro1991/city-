import React, { useEffect, useState } from 'react';
import { Gavel, Lock, ShieldCheck, Sparkles, Timer, Trophy, Users } from 'lucide-react';
import {
  DYNAMIC_AUCTION_MAX_BID,
  DYNAMIC_AUCTION_MIN_BID,
  SPECIAL_STATUS_META,
  type DynamicSealedAuctionState,
} from '../../shared/luckyAuctionCatalog.ts';
import { RARITY_META } from '../../shared/profileCatalog.ts';

interface DynamicAuctionModalProps {
  auction: DynamicSealedAuctionState | null;
  myPlayerId: string | null;
  myCash: number;
  onSubmitBid: (bidAmount: number) => void;
  onPass: () => void;
}

export const DynamicAuctionModal: React.FC<DynamicAuctionModalProps> = ({
  auction,
  myPlayerId,
  myCash,
  onSubmitBid,
  onPass,
}) => {
  const [now, setNow] = useState(() => Date.now());
  const [bidAmount, setBidAmount] = useState<number>(25_000);

  useEffect(() => {
    if (!auction) return;
    const iv = window.setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(iv);
  }, [auction?.id, auction?.status]);

  useEffect(() => {
    if (!auction) return;
    const defaultBid = Math.min(
      DYNAMIC_AUCTION_MAX_BID,
      Math.max(DYNAMIC_AUCTION_MIN_BID, Math.min(Math.round(myCash * 0.15), Math.round(auction.item.baseValuation * 0.6)))
    );
    setBidAmount(defaultBid);
  }, [auction?.id]);

  if (!auction) return null;

  const myEntry = auction.participants.find((p) => p.playerId === myPlayerId) || null;
  const maxAllowed = Math.min(DYNAMIC_AUCTION_MAX_BID, Math.max(0, Math.floor(myCash)));
  const canBid =
    auction.status === 'bidding' &&
    Boolean(myEntry) &&
    !myEntry?.submitted &&
    !myEntry?.passed &&
    maxAllowed >= DYNAMIC_AUCTION_MIN_BID;

  const totalWindowMs = Math.max(1000, auction.endsAt - auction.startedAt);
  const remainingMs =
    auction.status === 'bidding'
      ? Math.max(0, auction.endsAt - now)
      : auction.revealEndsAt
        ? Math.max(0, auction.revealEndsAt - now)
        : 0;
  const remainingSec = Math.ceil(remainingMs / 1000);
  const progressPct =
    auction.status === 'bidding'
      ? Math.min(100, Math.max(0, (remainingMs / totalWindowMs) * 100))
      : 100;

  const rarity = RARITY_META[auction.item.rarity];
  const statusMeta = SPECIAL_STATUS_META[auction.item.statusType];
  const submittedCount = auction.participants.filter((p) => p.submitted || p.passed).length;

  return (
    <div className="fixed inset-0 z-[94] flex items-center justify-center bg-black/68 backdrop-blur-md p-3 sm:p-5">
      <div
        className="w-full max-w-3xl rounded-3xl border-2 overflow-hidden shadow-2xl animate-neon-popup bg-[#080D24]/96 max-h-[92vh] flex flex-col"
        style={{
          borderColor: auction.item.accentColor,
          boxShadow: `0 0 46px ${auction.item.accentColor}44`,
        }}
      >
        {/* Top Banner */}
        <div
          className="px-5 py-3.5 border-b border-white/10 flex flex-wrap items-center justify-between gap-3"
          style={{
            background: `linear-gradient(135deg, ${auction.item.accentColor}26 0%, rgba(160,32,240,0.22) 100%)`,
          }}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <Gavel className="w-5 h-5 text-[#FFD700] shrink-0" />
            <div className="min-w-0">
              <div className="text-[10px] font-mono uppercase tracking-[0.2em] text-cyan-300">
                SEALED-BID AUCTION · รอบที่ {auction.triggerRound} (เปิดทุก 5 รอบ)
              </div>
              <h2 className="font-display font-extrabold text-base sm:text-lg text-white truncate">
                การประมูลลับไอเทมพิเศษกลางมหานคร (ไม่ต้องออกจากกระดาน)
              </h2>
            </div>
          </div>

          <div className="flex items-center gap-2 font-mono text-xs shrink-0">
            <span
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl font-extrabold border ${
                auction.status === 'bidding'
                  ? remainingSec <= 6
                    ? 'bg-rose-950/90 border-rose-400 text-rose-200 animate-pulse'
                    : 'bg-black/50 border-cyan-400/60 text-cyan-200'
                  : 'bg-amber-950/90 border-[#FFD700] text-[#FEF08A]'
              }`}
            >
              <Timer className="w-4 h-4" />
              <span>
                {auction.status === 'bidding'
                  ? `เหลือ ${remainingSec} วินาที`
                  : `ปิดหน้าต่างใน ${remainingSec} วิ`}
              </span>
            </span>
          </div>
        </div>

        {/* Countdown Progress Bar */}
        <div className="h-1.5 bg-slate-900 w-full">
          <div
            className="h-full transition-all duration-200"
            style={{
              width: `${progressPct}%`,
              background: `linear-gradient(90deg, ${auction.item.accentColor}, #FFD700)`,
            }}
          />
        </div>

        {/* Content */}
        <div className="p-5 overflow-y-auto space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-[1.1fr_1fr] gap-4">
            {/* Left: Featured 3D Holographic Item Card */}
            <div className="rounded-2xl bg-[#0C1434]/95 border border-white/15 p-4 flex flex-col justify-between gap-3">
              <div className="flex items-start gap-4">
                <div
                  className="w-20 h-20 rounded-2xl flex items-center justify-center text-4xl border-2 shrink-0 animate-neon-wheel-glow"
                  style={{
                    borderColor: auction.item.accentColor,
                    background: `radial-gradient(circle, ${auction.item.accentColor}40, #070B1E)`,
                  }}
                >
                  {auction.item.icon}
                </div>
                <div className="min-w-0 space-y-1">
                  <span
                    className={`inline-block text-[10px] font-bold px-2 py-0.5 rounded border ${rarity.bg} ${rarity.border}`}
                    style={{ color: rarity.color }}
                  >
                    {rarity.labelTh} · {auction.item.nameEn}
                  </span>
                  <h3 className="font-display font-extrabold text-lg text-white leading-snug">
                    {auction.item.nameTh}
                  </h3>
                  <p className="text-xs text-slate-300 leading-relaxed">
                    {auction.item.descriptionTh}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 text-xs">
                <div className="rounded-xl bg-black/45 border border-white/10 p-2.5">
                  <div className="text-slate-400">สถานะพิเศษ</div>
                  <div className="font-bold text-white flex items-center gap-1 mt-0.5">
                    <span>{statusMeta.icon}</span>
                    <span style={{ color: statusMeta.color }}>{statusMeta.labelTh}</span>
                  </div>
                </div>
                <div className="rounded-xl bg-black/45 border border-white/10 p-2.5">
                  <div className="text-slate-400">ระยะเวลาเอฟเฟกต์</div>
                  <div className="font-mono font-extrabold text-[#FFD700] mt-0.5">
                    {auction.item.durationRounds} รอบ
                  </div>
                </div>
              </div>

              <div className="rounded-xl bg-cyan-950/45 border border-cyan-400/35 px-3 py-2 text-xs text-cyan-100">
                <span className="font-bold text-cyan-300">ผลพิเศษ: </span>
                {auction.item.effectSummaryTh}
              </div>
            </div>

            {/* Right: Sealed-Bid Participants Panel */}
            <div className="rounded-2xl bg-[#0B112D]/95 border border-white/15 p-4 flex flex-col gap-2.5">
              <div className="flex items-center justify-between text-xs font-bold">
                <span className="text-cyan-300 flex items-center gap-1.5">
                  <Users className="w-4 h-4" />
                  <span>ผู้เข้าร่วมประมูล ({submittedCount}/{auction.participants.length})</span>
                </span>
                <span className="text-slate-400 font-mono">
                  {auction.status === 'bidding' ? '🔒 ปิดราคาคู่แข่ง' : '🔓 เปิดราคาพร้อมกัน'}
                </span>
              </div>

              <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
                {auction.participants.map((p) => {
                  const isMe = p.playerId === myPlayerId;
                  const isWinner = auction.winnerId === p.playerId && auction.status === 'revealed';
                  return (
                    <div
                      key={p.playerId}
                      className={`rounded-xl px-3 py-2 border text-xs flex items-center justify-between gap-2 ${
                        isWinner
                          ? 'bg-amber-950/70 border-[#FFD700] text-[#FEF08A]'
                          : isMe
                            ? 'bg-cyan-950/45 border-cyan-400/50 text-white'
                            : 'bg-black/35 border-white/10 text-slate-200'
                      }`}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className="w-2.5 h-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: p.playerColor }}
                        />
                        <span className="font-bold truncate">
                          {p.playerName} {isMe ? '(คุณ)' : ''}
                        </span>
                        {p.isAI && (
                          <span className="text-[10px] px-1.5 py-0.5 rounded bg-purple-500/25 text-purple-200 font-mono shrink-0">
                            BOT
                          </span>
                        )}
                      </div>

                      <div className="font-mono font-bold shrink-0">
                        {auction.status === 'bidding' ? (
                          p.passed ? (
                            <span className="text-slate-400">สละสิทธิ์</span>
                          ) : p.submitted ? (
                            isMe && p.bidAmount !== null ? (
                              <span className="text-[#FFD700]">
                                🔒 ฿{p.bidAmount.toLocaleString('en-US')}
                              </span>
                            ) : (
                              <span className="text-emerald-300 inline-flex items-center gap-1">
                                <Lock className="w-3 h-3" /> ล็อกราคาแล้ว
                              </span>
                            )
                          ) : (
                            <span className="text-slate-400">กำลังตัดสินใจ...</span>
                          )
                        ) : p.passed || p.bidAmount === null ? (
                          <span className="text-slate-400">ไม่ยื่นราคา</span>
                        ) : (
                          <span className={isWinner ? 'text-[#FFD700] font-extrabold' : 'text-cyan-200'}>
                            {isWinner ? '👑 ' : ''}฿{p.bidAmount.toLocaleString('en-US')}
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="mt-auto text-[11px] text-slate-400 flex items-center gap-1.5 pt-1">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                <span>ระบบ Escrow ล็อกเงินทันทีและคืนเงิน 100% อัตโนมัติให้ผู้ไม่ชนะ</span>
              </div>
            </div>
          </div>

          {/* Bottom Controls or Revealed Result */}
          {auction.status === 'bidding' ? (
            <div className="rounded-2xl bg-black/45 border border-cyan-400/35 p-4 space-y-3">
              {myEntry?.submitted ? (
                <div className="text-center py-2 space-y-1">
                  <div className="text-sm font-bold text-emerald-300">
                    🔒 ยืนยันราคาประมูลลับ ฿{(myEntry.bidAmount || 0).toLocaleString('en-US')} และล็อก Escrow แล้ว!
                  </div>
                  <div className="text-xs text-slate-400">
                    รอผู้เล่นและ AI BOT อื่นยื่นราคาให้ครบหรือครบกำหนดเวลาเพื่อเปิดราคาพร้อมกัน
                  </div>
                </div>
              ) : myEntry?.passed ? (
                <div className="text-center py-2 text-sm text-slate-300">
                  คุณเลือกสละสิทธิ์ในรอบประมูลนี้แล้ว · กำลังรอเปิดผลผู้ชนะ...
                </div>
              ) : !myEntry ? (
                <div className="text-center py-2 text-xs text-slate-400">
                  คุณอยู่ในโหมดผู้ชมหรือไม่มีสิทธิ์ยื่นประมูลในรอบนี้
                </div>
              ) : (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="font-bold text-white">
                      ระบุราคาประมูลลับ (฿1 – ฿500,000)
                    </span>
                    <span className="font-mono text-[#FFD700]">
                      เงินสดคงเหลือ: ฿{Math.round(myCash).toLocaleString('en-US')}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-[1fr_170px] gap-3 items-center">
                    <input
                      type="range"
                      min={DYNAMIC_AUCTION_MIN_BID}
                      max={Math.max(DYNAMIC_AUCTION_MIN_BID, maxAllowed)}
                      step={500}
                      value={Math.min(maxAllowed, Math.max(DYNAMIC_AUCTION_MIN_BID, bidAmount))}
                      onChange={(e) => setBidAmount(Number(e.target.value))}
                      disabled={!canBid}
                      className="w-full accent-[#FFD700]"
                    />
                    <div className="relative">
                      <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-mono text-[#FFD700]">
                        ฿
                      </span>
                      <input
                        type="number"
                        min={DYNAMIC_AUCTION_MIN_BID}
                        max={maxAllowed}
                        value={bidAmount}
                        onChange={(e) => {
                          const v = Math.max(
                            DYNAMIC_AUCTION_MIN_BID,
                            Math.min(maxAllowed, Math.floor(Number(e.target.value) || 0))
                          );
                          setBidAmount(v);
                        }}
                        disabled={!canBid}
                        className="w-full rounded-xl bg-[#0A102A] border border-[#FFD700]/60 pl-7 pr-3 py-2 font-mono text-sm font-extrabold text-white focus:outline-none"
                      />
                    </div>
                  </div>

                  {/* Quick Bid Presets */}
                  <div className="flex flex-wrap gap-1.5">
                    {[10_000, 50_000, 100_000, 200_000, 350_000, 500_000].map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        disabled={preset > maxAllowed}
                        onClick={() => setBidAmount(preset)}
                        className="px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 border border-white/15 text-[11px] font-mono font-bold text-slate-200 cursor-pointer disabled:opacity-35"
                      >
                        ฿{preset.toLocaleString('en-US')}
                      </button>
                    ))}
                  </div>

                  <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
                    <button
                      type="button"
                      disabled={!canBid}
                      onClick={() =>
                        onSubmitBid(
                          Math.max(DYNAMIC_AUCTION_MIN_BID, Math.min(maxAllowed, Math.floor(bidAmount)))
                        )
                      }
                      className="flex-1 neon-btn-gold py-3 px-4 rounded-2xl text-sm font-extrabold cursor-pointer disabled:opacity-45"
                    >
                      🔒 ยืนยันราคาประมูล ฿{Math.min(maxAllowed, Math.max(1, bidAmount)).toLocaleString('en-US')} (ล็อก Escrow)
                    </button>
                    <button
                      type="button"
                      onClick={onPass}
                      className="sm:w-36 py-3 px-4 rounded-2xl bg-white/10 hover:bg-white/20 border border-white/15 text-sm font-bold text-slate-200 cursor-pointer"
                    >
                      ไม่ประมูล
                    </button>
                  </div>
                </>
              )}
            </div>
          ) : (
            /* REVEAL & REFUND CELEBRATION SUMMARY */
            <div className="rounded-2xl bg-gradient-to-r from-amber-950/75 via-[#13163D] to-cyan-950/75 border-2 border-[#FFD700] p-4 space-y-2.5 text-center">
              {auction.winnerId ? (
                <>
                  <div className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#FEF08A]">
                    <Trophy className="w-4 h-4" />
                    <span>ประกาศผลผู้ชนะการประมูลลับ!</span>
                    <Sparkles className="w-4 h-4" />
                  </div>
                  <div className="font-display font-extrabold text-xl text-white">
                    👑 {auction.winnerName} ชนะประมูลที่ ฿{auction.winningBid.toLocaleString('en-US')}!
                  </div>
                  <div className="text-xs text-cyan-200">
                    ไอเทม {auction.item.icon} {auction.item.nameTh} ถูกเปิดใช้งานและเข้าคลังเรียบร้อยแล้ว
                  </div>
                </>
              ) : (
                <div className="font-display font-bold text-base text-slate-200">
                  ไม่มีผู้ยื่นราคาประมูลในรอบนี้ — ยกเลิกรอบประมูลและคืนเงินทั้งหมดแล้ว
                </div>
              )}

              {auction.refundSummary.length > 0 && (
                <div className="pt-2 border-t border-white/10 flex flex-wrap items-center justify-center gap-2 text-[11px] font-mono text-emerald-300">
                  <span>💸 คืนเงิน Escrow 100%:</span>
                  {auction.refundSummary.map((r) => (
                    <span
                      key={r.playerId}
                      className="px-2 py-0.5 rounded bg-emerald-950/80 border border-emerald-400/40"
                    >
                      {r.playerName} +฿{r.refundedAmount.toLocaleString('en-US')}
                    </span>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
