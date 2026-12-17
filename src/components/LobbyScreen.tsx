import React, { useState } from 'react';
import {
  Bot,
  Check,
  Copy,
  Crown,
  Dices,
  Infinity as InfinityIcon,
  Play,
  Scale,
  SlidersHorizontal,
  Trash2,
  UserPlus,
  Users,
} from 'lucide-react';
import {
  AI_DIFFICULTY_LABELS,
  formatCurrency,
  RANK_BADGE_META,
} from '../shared/gameCatalog.ts';
import type {
  AIDifficulty,
  AIStrategy,
  BankruptcyRule,
  ExcessiveDoublesPenalty,
  MatchState,
  PlayerState,
} from '../shared/types.ts';

interface LobbyScreenProps {
  state: MatchState;
  me: PlayerState | null;
  onAction: (type: string, payload?: Record<string, unknown>) => void;
  onLeave: () => void;
}

const ROUND_PRESETS = [
  { label: '50 รอบ', value: 50, unlimited: false },
  { label: '100 รอบ', value: 100, unlimited: false },
  { label: '200 รอบ', value: 200, unlimited: false },
  { label: 'ไม่จำกัดรอบ (∞)', value: 0, unlimited: true },
];

export const LobbyScreen: React.FC<LobbyScreenProps> = ({
  state,
  me,
  onAction,
  onLeave,
}) => {
  const [copied, setCopied] = useState(false);
  const [aiDiff, setAiDiff] = useState<AIDifficulty>('advanced');
  const [aiStrat, setAiStrat] = useState<AIStrategy>('diversified');
  const [customRounds, setCustomRounds] = useState<string>(
    state.rules.unlimitedRounds ? '50' : String(state.rules.maxRounds || 50)
  );

  const isHost = Boolean(me?.isHost);
  const allHumansReady = state.players.every((p) => p.isAI || p.isReady);
  const canStart = isHost && state.players.length >= state.rules.minPlayers && allHumansReady;

  const copyRoomCode = () => {
    navigator.clipboard?.writeText(state.roomCode).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const applyCustomRounds = () => {
    const n = Math.max(10, Math.min(500, Math.round(Number(customRounds) || 50)));
    setCustomRounds(String(n));
    onAction('room:update_rules', { rules: { maxRounds: n, unlimitedRounds: false } });
  };

  return (
    <div className="min-h-screen bg-[#070E1B] text-[#F4F7FB] flex flex-col">
      {/* แถบด้านบน */}
      <header className="px-6 py-4 bg-[#0A1326] border-b border-slate-800 flex items-center justify-between gap-6">
        <div className="flex items-center gap-4">
          <span className="text-xl font-bold font-display text-white whitespace-nowrap">
            เจ้าสัวธุรกิจออนไลน์
          </span>
          <span className="text-sm text-slate-300">ห้องรอเริ่มเกม · {state.matchName}</span>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={copyRoomCode}
            className="px-4 py-2 text-sm font-number font-bold bg-[#13223E] border border-[#D4AF37]/50 text-[#F5C84C] rounded-xl hover:bg-[#1B2F54] transition-colors flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
          >
            รหัสห้อง: {state.roomCode}
            {copied ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
          </button>
          <button
            onClick={onLeave}
            className="px-4 py-2 text-sm font-bold text-slate-200 border border-slate-700 rounded-xl hover:text-white whitespace-nowrap shrink-0 cursor-pointer"
          >
            ออกจากห้อง
          </button>
        </div>
      </header>

      <main className="flex-1 max-w-7xl w-full mx-auto p-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* ซ้าย: ที่นั่งผู้เล่นสูงสุด 10 ที่นั่ง พร้อมสีประจำตัว 8 สี + ระดับแรงก์แยกอิสระ */}
        <section className="lg:col-span-6 bg-[#0B1528] border border-slate-800 rounded-2xl p-5 flex flex-col justify-between space-y-5">
          <div>
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="text-xl font-display font-bold text-white flex items-center gap-2">
                  <Users className="w-5 h-5 text-[#F5C84C]" />
                  ที่นั่งผู้บริหาร ({state.players.length} / {state.rules.maxPlayers})
                </h2>
                <p className="text-sm text-slate-300 mt-0.5">
                  แชร์รหัสห้อง <span className="font-number text-[#F5C84C] font-bold">{state.roomCode}</span> เพื่อชวนเพื่อน 2–10 คน หรือเพิ่มคู่แข่ง AI
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {Array.from({ length: state.rules.maxPlayers }).map((_, idx) => {
                const slot = state.players[idx];
                if (!slot) {
                  return (
                    <div
                      key={idx}
                      className="p-3.5 rounded-xl border border-dashed border-slate-700 bg-[#08101F]/60 flex items-center justify-between text-sm text-slate-400"
                    >
                      <span>ที่นั่ง #{idx + 1} · ว่าง</span>
                      {isHost && (
                        <button
                          onClick={() => onAction('room:add_ai', { difficulty: aiDiff, strategy: aiStrat })}
                          className="text-[#F5C84C] hover:underline flex items-center gap-1 font-bold cursor-pointer"
                        >
                          <UserPlus className="w-4 h-4" /> เพิ่ม AI
                        </button>
                      )}
                    </div>
                  );
                }

                const rankMeta = RANK_BADGE_META[slot.rankTier || 'bronze'];

                return (
                  <div
                    key={slot.id}
                    className="p-3.5 rounded-xl border bg-[#101D37] flex items-center justify-between gap-2"
                    style={{ borderColor: `${slot.color}66` }}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className="w-10 h-10 rounded-xl flex items-center justify-center text-sm font-number font-extrabold text-[#070E1B] shrink-0 shadow"
                        style={{ backgroundColor: slot.color }}
                      >
                        {slot.isAI ? <Bot className="w-5 h-5" /> : `P${idx + 1}`}
                      </div>
                      <div className="min-w-0">
                        <div className="text-sm font-bold text-white truncate flex items-center gap-1.5">
                          <span style={{ color: slot.color }}>●</span>
                          <span className="truncate">{slot.name}</span>
                          {slot.isHost && <Crown className="w-4 h-4 text-[#F5C84C] shrink-0" />}
                        </div>
                        <div className="flex items-center gap-2 text-xs mt-0.5">
                          <span style={{ color: rankMeta.color }} className="font-bold">
                            {rankMeta.icon} {rankMeta.labelTh}
                          </span>
                          <span className="text-slate-400 truncate">
                            {slot.isAI
                              ? `· ${AI_DIFFICULTY_LABELS[slot.aiDifficulty || 'normal']}`
                              : slot.isReady
                              ? '· พร้อมแล้ว'
                              : '· รอเตรียมพร้อม'}
                          </span>
                        </div>
                      </div>
                    </div>

                    {isHost && !slot.isHost && (
                      <button
                        onClick={() => onAction('room:remove_player', { targetPlayerId: slot.id })}
                        className="p-2 text-slate-400 hover:text-rose-400 rounded-lg cursor-pointer"
                        title="ลบผู้เล่นออก"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {isHost && state.players.length < state.rules.maxPlayers && (
            <div className="pt-4 border-t border-slate-800 flex flex-wrap items-center gap-2.5">
              <select
                value={aiDiff}
                onChange={(e) => setAiDiff(e.target.value as AIDifficulty)}
                className="px-3 py-2 text-sm bg-[#08101F] border border-slate-700 rounded-xl text-slate-100"
              >
                <option value="beginner">AI: ระดับเริ่มต้น</option>
                <option value="normal">AI: ระดับมาตรฐาน</option>
                <option value="advanced">AI: ระดับขั้นสูง</option>
                <option value="expert">AI: ระดับผู้เชี่ยวชาญ</option>
                <option value="tycoon_master">AI: เจ้าสัวปรมาจารย์</option>
              </select>
              <select
                value={aiStrat}
                onChange={(e) => setAiStrat(e.target.value as AIStrategy)}
                className="px-3 py-2 text-sm bg-[#08101F] border border-slate-700 rounded-xl text-slate-100"
              >
                <option value="conservative">สายอนุรักษ์นิยม</option>
                <option value="aggressive">สายรุกขยายกิจการ</option>
                <option value="real_estate">สายเจ้าพ่ออสังหาฯ</option>
                <option value="industrial">สายอุตสาหกรรมหนัก</option>
                <option value="technology">สายผู้นำเทคโนโลยี</option>
                <option value="diversified">สายกระจายความเสี่ยง</option>
              </select>
              <button
                onClick={() => onAction('room:add_ai', { difficulty: aiDiff, strategy: aiStrat })}
                className="px-4 py-2 text-sm font-bold bg-[#162544] border border-[#D4AF37]/50 text-[#F5C84C] rounded-xl hover:bg-[#1E335C] whitespace-nowrap cursor-pointer"
              >
                + เพิ่มคู่แข่ง AI
              </button>
            </div>
          )}
        </section>

        {/* ขวา: ตั้งค่าจำนวนรอบ (50/100/200/ไม่จำกัด/กำหนดเอง), กติกาเบิ้ล, กติกาล้มละลาย และเศรษฐกิจ */}
        <section className="lg:col-span-6 bg-[#0B1528] border border-slate-800 rounded-2xl p-5 flex flex-col justify-between space-y-5">
          <div className="space-y-4">
            <h2 className="text-xl font-display font-bold text-white flex items-center gap-2">
              <SlidersHorizontal className="w-5 h-5 text-[#F5C84C]" />
              ตั้งค่าจำนวนรอบและกติกาการแข่งขัน
            </h2>

            {/* 1. Round Presets (50 / 100 / 200 / Unlimited / Custom 10-500) */}
            <div className="p-4 rounded-xl bg-[#0F1D3A] border border-white/10 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-sm font-bold text-white">ความยาวการแข่งขัน (จำนวนรอบ)</span>
                <span className="text-sm font-number font-bold text-[#F5C84C] flex items-center gap-1">
                  {state.rules.unlimitedRounds ? (
                    <>
                      <InfinityIcon className="w-4 h-4" /> ไม่จำกัดรอบ
                    </>
                  ) : (
                    `${state.rules.maxRounds} รอบ`
                  )}
                </span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {ROUND_PRESETS.map((p) => {
                  const active = p.unlimited
                    ? Boolean(state.rules.unlimitedRounds)
                    : !state.rules.unlimitedRounds && state.rules.maxRounds === p.value;
                  return (
                    <button
                      key={p.label}
                      disabled={!isHost}
                      onClick={() => {
                        if (!p.unlimited) setCustomRounds(String(p.value));
                        onAction('room:update_rules', {
                          rules: { maxRounds: p.value, unlimitedRounds: p.unlimited },
                        });
                      }}
                      className={`py-2 px-2 rounded-xl text-sm font-bold transition cursor-pointer disabled:opacity-60 ${
                        active
                          ? 'bg-[#D4AF37] text-[#071020]'
                          : 'bg-[#081226] text-slate-200 border border-white/10 hover:border-[#D4AF37]/50'
                      }`}
                    >
                      {p.label}
                    </button>
                  );
                })}
              </div>
              <div className="flex items-center gap-2">
                <span className="text-sm text-slate-300 whitespace-nowrap">กำหนดเอง (10–500):</span>
                <input
                  type="number"
                  min={10}
                  max={500}
                  disabled={!isHost}
                  value={customRounds}
                  onChange={(e) => setCustomRounds(e.target.value)}
                  className="w-24 px-3 py-1.5 rounded-lg bg-[#08101F] border border-slate-700 text-sm font-number text-white"
                />
                {isHost && (
                  <button
                    onClick={applyCustomRounds}
                    className="px-3.5 py-1.5 rounded-lg bg-[#38BDF8] text-[#071020] text-sm font-bold cursor-pointer"
                  >
                    ใช้ค่านี้
                  </button>
                )}
              </div>
            </div>

            {/* 2. Starting Capital, Turn Timer & Max Players */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
              <div className="p-3.5 rounded-xl bg-[#0F1D3A] border border-white/10">
                <div className="flex justify-between mb-1.5">
                  <span className="text-slate-200 font-semibold">เงินทุนเริ่มต้น</span>
                  <span className="font-number font-bold text-[#F5C84C]">
                    {formatCurrency(state.rules.startingCapital)}
                  </span>
                </div>
                <input
                  type="range"
                  disabled={!isHost}
                  min={500000}
                  max={5000000}
                  step={250000}
                  value={state.rules.startingCapital}
                  onChange={(e) =>
                    onAction('room:update_rules', { rules: { startingCapital: Number(e.target.value) } })
                  }
                  className="w-full accent-[#D4AF37]"
                />
              </div>

              <div className="p-3.5 rounded-xl bg-[#0F1D3A] border border-white/10">
                <div className="flex justify-between mb-1.5">
                  <span className="text-slate-200 font-semibold">เวลาต่อตาเดิน</span>
                  <span className="font-number font-bold text-white">{state.rules.turnTimerSec} วินาที</span>
                </div>
                <input
                  type="range"
                  disabled={!isHost}
                  min={20}
                  max={120}
                  step={10}
                  value={state.rules.turnTimerSec}
                  onChange={(e) =>
                    onAction('room:update_rules', { rules: { turnTimerSec: Number(e.target.value) } })
                  }
                  className="w-full accent-[#D4AF37]"
                />
              </div>
            </div>

            {/* 3. Double Dice & Bankruptcy Rules */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
              <div className="p-3.5 rounded-xl bg-[#0F1D3A] border border-white/10 space-y-2.5">
                <div className="font-bold text-[#F5C84C] flex items-center gap-1.5">
                  <Dices className="w-4 h-4" /> กติกาลูกเต๋าเบิ้ล (1+1 ถึง 6+6)
                </div>
                <label className="flex items-center justify-between text-slate-200 cursor-pointer">
                  <span>ได้แต้มเบิ้ลทอยต่อทันที</span>
                  <input
                    type="checkbox"
                    disabled={!isHost}
                    checked={state.rules.doublesGrantExtraRoll !== false}
                    onChange={(e) =>
                      onAction('room:update_rules', { rules: { doublesGrantExtraRoll: e.target.checked } })
                    }
                    className="w-4 h-4 accent-[#D4AF37]"
                  />
                </label>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-300">เบิ้ลติดกันสูงสุด:</span>
                  <select
                    disabled={!isHost}
                    value={state.rules.maxConsecutiveDoubles || 3}
                    onChange={(e) =>
                      onAction('room:update_rules', { rules: { maxConsecutiveDoubles: Number(e.target.value) } })
                    }
                    className="px-2.5 py-1 rounded-lg bg-[#08101F] border border-slate-700 text-sm text-white"
                  >
                    <option value={2}>2 ครั้ง</option>
                    <option value={3}>3 ครั้ง (มาตรฐาน)</option>
                    <option value={4}>4 ครั้ง</option>
                  </select>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-300">บทลงโทษเบิ้ลเกิน:</span>
                  <select
                    disabled={!isHost}
                    value={state.rules.excessiveDoublesPenalty || 'audit_fee'}
                    onChange={(e) =>
                      onAction('room:update_rules', {
                        rules: { excessiveDoublesPenalty: e.target.value as ExcessiveDoublesPenalty },
                      })
                    }
                    className="px-2.5 py-1 rounded-lg bg-[#08101F] border border-slate-700 text-sm text-white"
                  >
                    <option value="audit_fee">ค่าปรับตรวจสอบบัญชี</option>
                    <option value="fine">ค่าปรับการเงิน</option>
                    <option value="skip_turn">หยุดเดิน 1 ตา</option>
                    <option value="none">ไม่มีบทลงโทษ</option>
                  </select>
                </div>
              </div>

              <div className="p-3.5 rounded-xl bg-[#0F1D3A] border border-white/10 space-y-2.5">
                <div className="font-bold text-[#38BDF8] flex items-center gap-1.5">
                  <Scale className="w-4 h-4" /> กติกาการล้มละลายและแซนด์บ็อกซ์
                </div>
                <div>
                  <span className="text-slate-300 block mb-1">เมื่อผู้เล่นล้มละลาย:</span>
                  <select
                    disabled={!isHost}
                    value={state.rules.bankruptcyRule || 'transfer_to_auction'}
                    onChange={(e) =>
                      onAction('room:update_rules', {
                        rules: { bankruptcyRule: e.target.value as BankruptcyRule },
                      })
                    }
                    className="w-full px-2.5 py-1.5 rounded-lg bg-[#08101F] border border-slate-700 text-sm text-white"
                  >
                    <option value="transfer_to_auction">โอนทรัพย์สินกลับตลาด/ประมูล</option>
                    <option value="eliminate">คัดออกจากการแข่งขัน</option>
                    <option value="spectator">เปลี่ยนเป็นผู้ชมการแข่งขัน</option>
                    <option value="rehabilitate">แผนฟื้นฟูกิจการ (ได้ทุนตั้งต้นใหม่)</option>
                  </select>
                </div>
                <label className="flex items-center justify-between pt-1 cursor-pointer">
                  <span className="text-slate-200 font-medium">โหมดแซนด์บ็อกซ์อิสระ</span>
                  <input
                    type="checkbox"
                    disabled={!isHost}
                    checked={state.rules.sandboxMode}
                    onChange={(e) =>
                      onAction('room:update_rules', { rules: { sandboxMode: e.target.checked } })
                    }
                    className="w-4 h-4 accent-[#D4AF37]"
                  />
                </label>
              </div>
            </div>
          </div>

          <div className="space-y-3 pt-4 border-t border-slate-800">
            {!isHost && me && (
              <button
                onClick={() => onAction('room:toggle_ready')}
                className={`w-full py-3.5 rounded-xl text-base font-bold transition-colors cursor-pointer ${
                  me.isReady
                    ? 'bg-emerald-600 text-white hover:bg-emerald-500'
                    : 'bg-[#162544] border border-slate-600 text-white hover:border-[#D4AF37]'
                }`}
              >
                {me.isReady ? 'พร้อมแล้ว — คลิกเพื่อยกเลิก' : 'กดพร้อมเริ่มเกม'}
              </button>
            )}

            {isHost && (
              <button
                disabled={!canStart}
                onClick={() => onAction('room:start')}
                className="w-full py-3.5 rounded-xl text-base font-bold bg-[#D4AF37] text-[#070E1B] hover:bg-[#E5C158] disabled:opacity-40 disabled:cursor-not-allowed transition-colors flex items-center justify-center gap-2 cursor-pointer"
              >
                <Play className="w-5 h-5 fill-current" />
                เริ่มการแข่งขันมหานคร
              </button>
            )}

            {state.players.length < 2 && (
              <p className="text-sm text-amber-400 text-center font-medium">
                กรุณาเพิ่มคู่แข่ง AI อย่างน้อย 1 คน หรือรอผู้เล่นออนไลน์เข้าร่วมก่อนเริ่มเกม
              </p>
            )}
          </div>
        </section>
      </main>
    </div>
  );
};
