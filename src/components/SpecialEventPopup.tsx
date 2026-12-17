import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Award,
  Building2,
  CheckCircle2,
  Gavel,
  Gift,
  HelpCircle,
  History,
  Landmark,
  Receipt,
  Sparkles,
  TrendingUp,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { soundFx } from '../lib/soundFx.ts';
import { ttsEngine } from '../lib/ttsEngine.ts';
import { formatExactCurrency } from '../shared/gameCatalog.ts';
import { biText } from '../shared/settings.ts';
import type {
  AppLanguage,
  SpecialTileEventCategory,
  SpecialTileEventRecord,
} from '../shared/types.ts';

interface SpecialEventPopupProps {
  event: SpecialTileEventRecord;
  history: SpecialTileEventRecord[];
  lang: AppLanguage;
  ttsEnabled: boolean;
  onToggleTts: () => void;
  onAcknowledge: (eventId: string) => void;
}

const CATEGORY_META: Record<
  SpecialTileEventCategory,
  { labelTh: string; labelEn: string; icon: React.ComponentType<{ className?: string }> }
> = {
  lucky: { labelTh: 'เหตุการณ์โชคดี', labelEn: 'Lucky Event', icon: Sparkles },
  unlucky: { labelTh: 'เหตุการณ์ไม่คาดฝัน', labelEn: 'Unlucky Event', icon: AlertTriangle },
  tax: { labelTh: 'ภาษีและค่าธรรมเนียม', labelEn: 'Tax & Levy', icon: Receipt },
  bank: { labelTh: 'ประกาศจากธนาคารกลาง', labelEn: 'Central Bank Notice', icon: Landmark },
  auction: { labelTh: 'หอประมูลอสังหาริมทรัพย์', labelEn: 'Auction Hall', icon: Gavel },
  investment: { labelTh: 'โอกาสการลงทุนพิเศษ', labelEn: 'Investment Opportunity', icon: TrendingUp },
  economic: { labelTh: 'ภาวะเศรษฐกิจมหภาค', labelEn: 'Macro Economy', icon: Building2 },
  reward: { labelTh: 'รางวัลเกียรติยศเจ้าสัว', labelEn: 'Tycoon Reward', icon: Award },
  mystery: { labelTh: 'กล่องปริศนามหานคร', labelEn: 'Mystery Event', icon: HelpCircle },
};

export const SpecialEventPopup: React.FC<SpecialEventPopupProps> = ({
  event,
  history,
  lang,
  ttsEnabled,
  onToggleTts,
  onAcknowledge,
}) => {
  const [showHistory, setShowHistory] = useState(false);

  const meta = CATEGORY_META[event.category] || CATEGORY_META.mystery;
  const Icon = meta.icon;
  const title = lang === 'en' ? event.titleEn : event.titleTh;
  const description = lang === 'en' ? event.descriptionEn : event.descriptionTh;
  const resultText = lang === 'en' ? event.resultEn : event.resultTh;
  const captionText = `${title} — ${description} (${resultText})`;

  useEffect(() => {
    soundFx.specialEventChime(event.cashDelta >= 0);
    if (ttsEnabled) {
      ttsEngine.speak(`${title}. ${description}. ${resultText}`);
    }
    return () => {
      ttsEngine.stop();
    };
  }, [event.id]);

  const handleReplay = () => {
    ttsEngine.speak(`${title}. ${description}. ${resultText}`);
  };

  return (
    <div className="fixed inset-0 z-50 bg-[#050C1B]/82 flex items-center justify-center p-4">
      <div
        className="w-full max-w-xl bg-[#0B162E] rounded-2xl shadow-2xl overflow-hidden border-2 animate-tier-rise"
        style={{ borderColor: event.accentColor || '#F5C84C' }}
      >
        {/* Header Band */}
        <div
          className="px-6 py-4 flex items-center justify-between gap-3 border-b border-white/10"
          style={{
            background: `linear-gradient(135deg, ${event.accentColor || '#D4AF37'}28 0%, #091326 100%)`,
          }}
        >
          <div className="flex items-center gap-3 min-w-0">
            <div
              className="w-12 h-12 rounded-xl flex items-center justify-center text-[#071020] shrink-0 shadow-lg"
              style={{ backgroundColor: event.accentColor || '#F5C84C' }}
            >
              <Icon className="w-6 h-6" />
            </div>
            <div className="min-w-0">
              <div className="text-xs font-bold uppercase tracking-wider" style={{ color: event.accentColor || '#F5C84C' }}>
                {lang === 'en' ? meta.labelEn : meta.labelTh} · #{String(event.tileIndex).padStart(2, '0')} {event.tileName}
              </div>
              <h3 className="text-xl md:text-2xl font-display font-bold text-white leading-snug truncate">
                {title}
              </h3>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              onClick={handleReplay}
              className="p-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-[#F5C84C] cursor-pointer"
              title={biText(lang, 'ฟังเสียงพากย์อีกครั้ง', 'Replay voice narration')}
            >
              <Volume2 className="w-5 h-5" />
            </button>
            <button
              onClick={() => {
                ttsEngine.stop();
                onToggleTts();
              }}
              className={`p-2.5 rounded-xl cursor-pointer ${
                ttsEnabled ? 'bg-emerald-500/20 text-emerald-300' : 'bg-white/5 text-slate-400'
              }`}
              title={biText(lang, 'เปิด/ปิดเสียงพากย์อัตโนมัติ', 'Toggle Auto TTS')}
            >
              {ttsEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {/* Main Body */}
        <div className="p-6 space-y-4">
          <div className="text-sm text-slate-300">
            {biText(lang, 'ผู้เล่นที่ได้รับเหตุการณ์', 'Triggered by')}:{' '}
            <strong className="text-white">{event.playerName}</strong> · {biText(lang, 'รอบที่', 'Round')}{' '}
            <span className="font-number font-bold text-[#F5C84C]">{event.round}</span>
          </div>

          <p className="text-base md:text-lg text-slate-100 leading-relaxed font-medium">{description}</p>

          {/* Cash / Effect Outcome Card */}
          <div
            className={`p-4 rounded-xl border flex items-center justify-between gap-3 ${
              event.cashDelta > 0
                ? 'bg-emerald-950/50 border-emerald-500/50'
                : event.cashDelta < 0
                ? 'bg-rose-950/50 border-rose-500/50'
                : 'bg-[#122446] border-[#D4AF37]/40'
            }`}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <Gift className="w-5 h-5 text-[#F5C84C] shrink-0" />
              <span className="text-base font-bold text-white">{resultText}</span>
            </div>
            {event.cashDelta !== 0 && (
              <span
                className={`text-lg font-number font-extrabold whitespace-nowrap ${
                  event.cashDelta > 0 ? 'text-emerald-400' : 'text-rose-400'
                }`}
              >
                {event.cashDelta > 0 ? '+' : ''}
                {formatExactCurrency(event.cashDelta)}
              </span>
            )}
          </div>

          {/* Subtitle / Caption Accessibility Strip */}
          <div className="px-3.5 py-2.5 rounded-xl bg-[#071022] border border-white/10 text-xs text-slate-300 leading-relaxed">
            <span className="font-bold text-[#38BDF8] mr-1.5">
              {biText(lang, 'คำบรรยายเสียง:', 'Caption:')}
            </span>
            {captionText}
          </div>

          {/* Toggle Recent Event History */}
          {history.length > 1 && (
            <div>
              <button
                onClick={() => setShowHistory((s) => !s)}
                className="flex items-center gap-1.5 text-sm font-bold text-slate-300 hover:text-[#F5C84C] cursor-pointer"
              >
                <History className="w-4 h-4" />
                {showHistory
                  ? biText(lang, 'ซ่อนประวัติเหตุการณ์ล่าสุด', 'Hide recent event log')
                  : biText(lang, `ดูประวัติเหตุการณ์ล่าสุด (${history.length})`, `View recent events (${history.length})`)}
              </button>
              {showHistory && (
                <div className="mt-2 max-h-36 overflow-y-auto space-y-1.5 pr-1">
                  {history.slice(0, 8).map((h) => (
                    <div
                      key={h.id}
                      className="px-3 py-2 rounded-lg bg-[#081226] border border-white/10 flex items-center justify-between text-xs gap-2"
                    >
                      <span className="text-slate-200 truncate">
                        R{h.round} · {h.playerName}: <strong>{lang === 'en' ? h.titleEn : h.titleTh}</strong>
                      </span>
                      <span
                        className={`font-number font-bold shrink-0 ${
                          h.cashDelta > 0 ? 'text-emerald-400' : h.cashDelta < 0 ? 'text-rose-400' : 'text-slate-300'
                        }`}
                      >
                        {h.cashDelta !== 0
                          ? `${h.cashDelta > 0 ? '+' : ''}${formatExactCurrency(h.cashDelta)}`
                          : lang === 'en'
                          ? h.resultEn
                          : h.resultTh}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          <button
            onClick={() => {
              ttsEngine.stop();
              onAcknowledge(event.id);
            }}
            className="w-full py-3.5 rounded-xl bg-gradient-to-r from-[#F5C84C] to-[#D4AF37] hover:brightness-110 text-[#071020] text-base font-extrabold flex items-center justify-center gap-2 cursor-pointer shadow-lg"
          >
            <CheckCircle2 className="w-5 h-5" />
            {biText(lang, 'รับทราบและดำเนินการต่อ', 'Acknowledge & Continue')}
          </button>
        </div>
      </div>
    </div>
  );
};
