import React, { useCallback, useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle2, Crown, Loader2, RefreshCw, Sparkles } from 'lucide-react';
import { loadingManager, preloadImageAsset, type LoadingSnapshot, type LoadingTask } from '../lib/loadingManager.ts';
import { ttsEngine } from '../lib/ttsEngine.ts';
import { FASHION_CATALOG } from '../shared/avatarCatalog.ts';
import { BUILDING_CATALOG_50 } from '../shared/buildingCatalog.ts';
import { createInitialBoardTiles } from '../shared/gameCatalog.ts';
import { biText } from '../shared/settings.ts';
import type { AppLanguage } from '../shared/types.ts';

interface LoadingScreenProps {
  lang: AppLanguage;
  statusText?: string;
  onComplete?: () => void;
  durationMs?: number;
}

const LOADING_SLIDES = [
  {
    src: '/src/assets/images/world_metropolis_day_1797144592062.jpg',
    districtTh: 'มหานครธุรกิจกลางวัน · ขอบฟ้า 360° และท่าเรือ',
    districtEn: 'Daylight Grand Metropolis · 360° Skyline & Marina',
    tipTh: 'เคล็ดลับการควบคุม: คลิกซ้ายค้างลากเพื่อหมุนกล้อง 360° · คลิกขวาหรือคลิกกลางลากเพื่อเลื่อนแผนที่ · เลื่อนล้อซูม · กด F โฟกัสผู้เล่น · กด R รีเซ็ตกล้อง',
    tipEn: 'PC Camera Controls: Left-click & drag to rotate 360° · Right/Middle-drag to pan · Wheel to zoom · F to focus · R to reset.',
  },
  {
    src: '/src/assets/images/world_metropolis_night_1797144593955.jpg',
    districtTh: 'มหานครยามค่ำคืน · แสงไฟตึกระฟ้าและชิงช้าสวรรค์ริมอ่าว',
    districtEn: 'Midnight Neon Metropolis · Illuminated Skyline & Harbor',
    tipTh: 'เคล็ดลับนักลงทุน: การครอบครองอสังหาริมทรัพย์ 3 แปลงในย่านเดียวกันจะเพิ่มค่าเช่า Synergy สูงสุด +45%',
    tipEn: 'Tycoon Tip: Owning 3 properties in the same district unlocks a +45% district synergy rent multiplier.',
  },
  {
    src: '/src/assets/images/loading_city_district_1797139261049.jpg',
    districtTh: 'ย่านการเงินและตึกระฟ้ากลางมหานคร',
    districtEn: 'Financial Tower & Skyscraper District',
    tipTh: 'เคล็ดลับการเงิน: รักษาคะแนนเครดิตให้สูงกว่า 700 เพื่อรับส่วนลดดอกเบี้ยสินเชื่ออสังหาฯ และสินเชื่อฉุกเฉิน',
    tipEn: 'Finance Tip: Keeping your Credit Score above 700 lowers interest rates on property and emergency loans.',
  },
  {
    src: '/src/assets/images/loading_shopping_plaza_1797139262679.jpg',
    districtTh: 'ย่านศูนย์การค้าและรีสอร์ตยามค่ำคืน',
    districtEn: 'Twilight Luxury Shopping & Resort Plaza',
    tipTh: 'เคล็ดลับตลาดหุ้น: เมื่อทอยลูกเต๋าได้แต้มเบิ้ล (1+1 ถึง 6+6) คุณจะได้รับสิทธิ์ทอยต่อทันที!',
    tipEn: 'Market Tip: Rolling any Double (1+1 through 6+6) awards an extra roll immediately!',
  },
];

export const LoadingScreen: React.FC<LoadingScreenProps> = ({
  lang,
  statusText,
  onComplete,
}) => {
  const [snapshot, setSnapshot] = useState<LoadingSnapshot>({
    percent: 0,
    currentLabelTh: 'กำลังเตรียมระบบเกม...',
    currentLabelEn: 'Preparing game systems...',
    tasks: [],
    failedTaskId: null,
    done: false,
  });
  const [slideIdx, setSlideIdx] = useState(0);
  const [runNonce, setRunNonce] = useState(0);

  const startRealLoading = useCallback(async (isCancelled: () => boolean) => {
    const tasks: LoadingTask[] = [
      {
        id: 'api_health',
        labelTh: 'เชื่อมต่อเซิร์ฟเวอร์หลักและตรวจสอบสถานะระบบ',
        labelEn: 'Verify authoritative game server health',
        priority: 1,
        critical: true,
        timeoutMs: 5000,
        retries: 1,
        run: async (signal) => {
          const res = await fetch('/api/health', { signal });
          if (!res.ok) throw new Error(`HTTP ${res.status}`);
          await res.json();
        },
      },
      {
        id: 'world_textures',
        labelTh: 'โหลดฉากมหานคร 2.5D กลางวันและกลางคืนความละเอียดสูง',
        labelEn: 'Preload Day & Night 2.5D metropolis world textures',
        priority: 2,
        timeoutMs: 6500,
        retries: 1,
        run: async (signal) => {
          await Promise.all([
            preloadImageAsset('/src/assets/images/world_metropolis_day_1797144592062.jpg', signal),
            preloadImageAsset('/src/assets/images/world_metropolis_night_1797144593955.jpg', signal),
          ]);
        },
      },
      {
        id: 'board_architecture',
        labelTh: `เตรียมกระดานขยาย 150% (48 ช่อง) และสถาปัตยกรรม ${BUILDING_CATALOG_50.length} แบบ`,
        labelEn: `Initialize 150% 48-tile board & ${BUILDING_CATALOG_50.length} building models`,
        priority: 3,
        run: async () => {
          createInitialBoardTiles();
        },
      },
      {
        id: 'character_fashion',
        labelTh: `ซิงค์ระบบเดินตัวละคร 3D และแฟชั่น ${FASHION_CATALOG.length} รายการ`,
        labelEn: `Sync 3D movement controller & ${FASHION_CATALOG.length} fashion items`,
        priority: 4,
        run: async () => {
          void FASHION_CATALOG.length;
        },
      },
      {
        id: 'tts_audio_warmup',
        labelTh: 'เตรียมระบบเสียงเอฟเฟกต์และเสียงพากย์ไทย (TTS)',
        labelEn: 'Initialize audio engine & Thai voice narration',
        priority: 5,
        run: async () => {
          ttsEngine.isSupported();
        },
      },
    ];

    const result = await loadingManager.executeQueue(tasks, (snap) => {
      if (!isCancelled()) setSnapshot(snap);
    });

    if (result.ok && !isCancelled()) {
      window.setTimeout(() => {
        if (!isCancelled()) onComplete?.();
      }, 200);
    }
  }, [onComplete]);

  useEffect(() => {
    let cancelled = false;
    void startRealLoading(() => cancelled);
    const slideTimer = window.setInterval(() => {
      setSlideIdx((prev) => (prev + 1) % LOADING_SLIDES.length);
    }, 3400);
    return () => {
      cancelled = true;
      loadingManager.cancel();
      clearInterval(slideTimer);
    };
  }, [startRealLoading, runNonce]);

  const slide = LOADING_SLIDES[slideIdx];

  return (
    <div className="fixed inset-0 z-[100] bg-[#060E1F] flex flex-col justify-between overflow-hidden select-none">
      {/* Illustrated 2.5D World Background */}
      <div className="absolute inset-0">
        {LOADING_SLIDES.map((s, idx) => (
          <img
            key={s.src}
            src={s.src}
            alt={s.districtEn}
            className={`absolute inset-0 w-full h-full object-cover transition-all duration-1000 ${
              idx === slideIdx ? 'opacity-65 scale-105' : 'opacity-0 scale-100'
            }`}
          />
        ))}
        <div className="absolute inset-0 bg-gradient-to-t from-[#050C1B] via-[#061026]/70 to-[#050C1B]/80" />
      </div>

      {/* Top Branding */}
      <div className="relative z-10 flex items-center justify-between px-8 pt-7">
        <div className="flex items-center gap-3.5">
          <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-[#F5C84C] to-[#B45309] flex items-center justify-center text-[#071020] shadow-lg">
            <Crown className="w-7 h-7" />
          </div>
          <div>
            <div className="text-2xl font-display font-extrabold tracking-wide text-white">BUSINESS TYCOON ONLINE</div>
            <div className="text-xs font-semibold tracking-[0.2em] text-[#F5C84C]">
              BUILD YOUR BUSINESS · OWN THE CITY · BECOME A TYCOON
            </div>
          </div>
        </div>
        <div className="text-sm font-bold text-[#93C5FD]">
          {lang === 'en' ? slide.districtEn : slide.districtTh}
        </div>
      </div>

      {/* Bottom Priority Task Queue, Financial Tip & Real Progress Bar */}
      <div className="relative z-10 px-6 md:px-8 pb-8 max-w-5xl w-full mx-auto space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
          <div className="md:col-span-7 p-5 rounded-2xl bg-[#0A152C]/92 border border-[#D4AF37]/35 shadow-2xl">
            <div className="flex items-center gap-2 text-sm font-bold text-[#F5C84C] mb-1.5">
              <Sparkles className="w-4 h-4" />
              {biText(lang, 'ความรู้การเงินและการลงทุน', 'Financial & Tycoon Intelligence')}
            </div>
            <p className="text-base md:text-lg font-medium text-slate-100 leading-relaxed">
              {lang === 'en' ? slide.tipEn : slide.tipTh}
            </p>
          </div>

          {/* Live Priority Queue Status */}
          <div className="md:col-span-5 p-4 rounded-2xl bg-[#0A152C]/92 border border-white/15 space-y-2">
            <div className="text-xs font-bold text-slate-300 uppercase tracking-wider">
              {biText(lang, 'ลำดับการโหลดระบบจริง', 'Priority Asset & System Queue')}
            </div>
            <div className="space-y-1.5">
              {snapshot.tasks.map((t) => (
                <div key={t.id} className="flex items-center gap-2 text-xs text-slate-200">
                  {t.status === 'done' ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                  ) : t.status === 'failed' ? (
                    <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
                  ) : (
                    <Loader2 className="w-4 h-4 text-[#F5C84C] animate-spin shrink-0" />
                  )}
                  <span className="truncate">{lang === 'en' ? t.labelEn : t.labelTh}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {snapshot.failedTaskId && (
          <div className="p-4 rounded-xl bg-rose-950/90 border border-rose-500/60 flex items-center justify-between gap-4">
            <div className="text-sm font-bold text-rose-100">
              {biText(lang, 'ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์หลักได้ กรุณาลองใหม่', 'Failed to connect to core server. Please retry.')}
            </div>
            <button
              onClick={() => {
                loadingManager.clearCache();
                setRunNonce((n) => n + 1);
              }}
              className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#F5C84C] text-[#071020] text-sm font-bold cursor-pointer shrink-0"
            >
              <RefreshCw className="w-4 h-4" />
              {biText(lang, 'ลองโหลดอีกครั้ง', 'Retry')}
            </button>
          </div>
        )}

        <div className="space-y-2">
          <div className="flex items-center justify-between text-sm md:text-base font-bold">
            <span className="text-slate-100">
              {statusText || (lang === 'en' ? snapshot.currentLabelEn : snapshot.currentLabelTh)}
            </span>
            <span className="text-[#F5C84C] text-lg font-number">{snapshot.percent}%</span>
          </div>
          <div className="w-full h-3.5 rounded-full bg-white/10 overflow-hidden border border-white/10">
            <div
              className="h-full rounded-full bg-gradient-to-r from-[#38BDF8] via-[#F5C84C] to-[#FDE047] transition-all duration-200"
              style={{ width: `${snapshot.percent}%` }}
            />
          </div>
        </div>
      </div>
    </div>
  );
};
