import React, { useState } from 'react';
import { Backpack, Gavel, Sparkles, X } from 'lucide-react';
import {
  DYNAMIC_AUCTION_INTERVAL_ROUNDS,
  SPECIAL_STATUS_META,
  type ActiveSpecialStatus,
  type PlayerInventoryItem,
} from '../../shared/luckyAuctionCatalog.ts';

interface SpecialStatusHudBarProps {
  statuses: ActiveSpecialStatus[];
  inventory: PlayerInventoryItem[];
  currentRound: number;
  lastAuctionRound: number;
  escrowLockedCash?: number;
  onActivateItem: (instanceId: string) => void;
}

export const SpecialStatusHudBar: React.FC<SpecialStatusHudBarProps> = ({
  statuses,
  inventory,
  currentRound,
  lastAuctionRound,
  escrowLockedCash = 0,
  onActivateItem,
}) => {
  const [invOpen, setInvOpen] = useState(false);

  const nextAuctionRound =
    Math.floor(Math.max(currentRound, lastAuctionRound) / DYNAMIC_AUCTION_INTERVAL_ROUNDS) *
      DYNAMIC_AUCTION_INTERVAL_ROUNDS +
    DYNAMIC_AUCTION_INTERVAL_ROUNDS;
  const roundsUntilAuction = Math.max(0, nextAuctionRound - currentRound);
  const readyItems = inventory.filter((it) => !it.activated);

  return (
    <div className="relative z-20 flex items-center gap-2 px-2.5 py-1 rounded-xl bg-[#070D1D]/95 border border-slate-800/90 text-xs">
      {/* Next Dynamic Auction Round Indicator */}
      <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-lg bg-amber-950/60 border border-[#D4AF37]/40 text-[#FDE68A] font-semibold whitespace-nowrap shrink-0">
        <Gavel className="w-3.5 h-3.5 text-[#F5C84C] shrink-0" />
        <span className="tabular-nums">
          ประมูลพิเศษรอบ {nextAuctionRound}
          {roundsUntilAuction > 0 ? ` · อีก ${roundsUntilAuction} รอบ` : ' · รอบนี้!'}
        </span>
      </div>

      {/* Escrow Locked Indicator (only when active) */}
      {escrowLockedCash > 0 && (
        <div className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg bg-fuchsia-950/70 border border-fuchsia-400/50 text-pink-200 font-mono tabular-nums font-bold whitespace-nowrap shrink-0">
          <span>🔒 ค้ำประกัน ฿{escrowLockedCash.toLocaleString('en-US')}</span>
        </div>
      )}

      {/* Active Special Statuses (scrollable single-row so HUD never inflates vertically) */}
      {statuses.length > 0 && (
        <div className="flex items-center gap-1.5 overflow-x-auto min-w-0">
          {statuses.map((st) => {
            const meta = SPECIAL_STATUS_META[st.type];
            return (
              <div
                key={st.id}
                title={`${meta.labelTh}: ${meta.descriptionTh} (เหลือ ${st.remainingRounds} รอบ)`}
                className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-lg border font-semibold whitespace-nowrap shrink-0 ${meta.bgClass}`}
              >
                <span>{st.icon}</span>
                <span>{st.labelTh}</span>
                <span className="font-mono tabular-nums text-[11px] px-1 rounded bg-black/40">
                  {st.remainingRounds} รอบ
                </span>
              </div>
            );
          })}
        </div>
      )}

      {/* Auction Inventory Button */}
      <button
        type="button"
        onClick={() => setInvOpen((v) => !v)}
        className="ml-auto inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-lg bg-[#0F1E3A] hover:bg-[#172C54] border border-cyan-400/40 text-cyan-200 font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors"
      >
        <Backpack className="w-3.5 h-3.5 shrink-0" />
        <span className="tabular-nums">คลังไอเทม ({inventory.length})</span>
        {readyItems.length > 0 && (
          <span className="px-1.5 py-0 rounded-full bg-[#F5C84C] text-[#050811] text-[10px] font-extrabold tabular-nums">
            {readyItems.length}
          </span>
        )}
      </button>

      {/* Compact Inventory Popover */}
      {invOpen && (
        <div className="absolute right-0 top-full mt-2 w-80 max-w-[92vw] rounded-2xl neon-panel-purple border-2 p-3.5 shadow-2xl z-40 space-y-2.5">
          <div className="flex items-center justify-between">
            <div className="font-display font-bold text-sm text-white flex items-center gap-1.5">
              <Sparkles className="w-4 h-4 text-[#FFD700]" />
              <span>คลังไอเทมประมูลพิเศษ</span>
            </div>
            <button
              type="button"
              onClick={() => setInvOpen(false)}
              className="w-6 h-6 rounded-lg bg-white/10 hover:bg-white/20 flex items-center justify-center text-slate-200 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          {inventory.length === 0 ? (
            <div className="py-5 text-center text-xs text-slate-400">
              ยังไม่มีไอเทมประมูลพิเศษ · รอเข้าร่วมประมูลลับทุกๆ 5 รอบ
            </div>
          ) : (
            <div className="space-y-2 max-h-64 overflow-y-auto">
              {inventory.map((item) => (
                <div
                  key={item.instanceId}
                  className="rounded-xl bg-black/45 border border-white/10 p-2.5 flex items-center justify-between gap-2"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="text-xl shrink-0">{item.icon}</span>
                    <div className="min-w-0">
                      <div className="font-bold text-white truncate">{item.nameTh}</div>
                      <div className="text-[11px] text-cyan-300 font-mono">
                        {item.statusType} · {item.durationRounds} รอบ
                      </div>
                    </div>
                  </div>
                  {item.activated ? (
                    <span className="text-[10px] font-bold px-2 py-1 rounded bg-emerald-950/80 border border-emerald-400/40 text-emerald-300 shrink-0">
                      ใช้งานแล้ว
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => onActivateItem(item.instanceId)}
                      className="px-2.5 py-1 rounded-lg bg-[#FFD700] text-black text-[11px] font-extrabold shrink-0 cursor-pointer"
                    >
                      เปิดใช้งาน
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
