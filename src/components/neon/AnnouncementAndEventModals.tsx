import React, { useEffect, useState } from 'react';
import {
  CalendarClock,
  CheckCircle2,
  Gift,
  Megaphone,
  Sparkles,
  Ticket,
  Timer,
  X,
} from 'lucide-react';
import type { AnnouncementCtaAction, AnnouncementItem, GameEventItem } from '../../shared/neonCatalog';
import { AnnouncementManager, EventManager, NeonUIManager } from '../../managers';

export const AnnouncementTickerBar: React.FC<{
  announcements: AnnouncementItem[];
  onOpenAnnouncements: () => void;
}> = ({ announcements, onOpenAnnouncements }) => {
  const lines = AnnouncementManager.getTickerLines(announcements);
  const tickerText = lines.join('   •   ');

  return (
    <button
      type="button"
      onClick={onOpenAnnouncements}
      title="คลิกเพื่อดูประกาศข่าวสารและกิจกรรมทั้งหมด"
      className="w-full overflow-hidden rounded-xl border border-[#00F5FF]/45 bg-[#09102B]/95 px-3 py-2 flex items-center gap-3 hover:border-[#00F5FF] transition-colors text-left"
    >
      <span className="shrink-0 inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-[#FF28C8] to-[#A020F0] px-2.5 py-0.5 text-xs font-display font-bold text-white shadow">
        <Megaphone className="w-3.5 h-3.5" />
        ประกาศ
      </span>
      <div className="overflow-hidden flex-1 relative">
        <div className="neon-marquee-track text-xs sm:text-sm font-medium text-cyan-50">
          <span className="pr-16">{tickerText}</span>
          <span className="pr-16">{tickerText}</span>
        </div>
      </div>
    </button>
  );
};

export const AnnouncementDetailModal: React.FC<{
  open: boolean;
  announcements: AnnouncementItem[];
  onClose: () => void;
  onCtaAction: (action: AnnouncementCtaAction) => void;
}> = ({ open, announcements, onClose, onCtaAction }) => {
  const [selectedId, setSelectedId] = useState<string | null>(null);

  useEffect(() => {
    if (open && announcements.length > 0) {
      setSelectedId((prev) => (prev && announcements.some((a) => a.id === prev) ? prev : announcements[0].id));
    }
  }, [open, announcements]);

  if (!open) return null;

  const current = announcements.find((a) => a.id === selectedId) || announcements[0] || null;

  return (
    <div className="fixed inset-0 z-[90] flex items-center justify-center bg-black/75 p-4">
      <div className="neon-border-animated max-w-2xl w-full animate-neon-popup">
        <div className="rounded-[1rem] bg-[#080B20] p-5 sm:p-6 text-slate-100 max-h-[88vh] overflow-y-auto">
          <div className="flex items-center justify-between gap-3 pb-4 border-b border-[#00F5FF]/25">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-[#FF28C8] to-[#176BFF] flex items-center justify-center shadow-lg">
                <Megaphone className="w-6 h-6 text-white" />
              </div>
              <div>
                <h2 className="font-display font-extrabold text-xl sm:text-2xl neon-text-gold">
                  ประกาศข่าวสาร & อัปเดต
                </h2>
                <p className="text-xs text-cyan-200/80">ข่าวสารกิจกรรมพิเศษและโปรโมชันล่าสุดของมหานคร</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                if (current) AnnouncementManager.markDismissed(current.id);
                onClose();
              }}
              className="w-9 h-9 rounded-lg border border-slate-700 bg-slate-900/90 hover:border-[#00F5FF] flex items-center justify-center text-slate-300 hover:text-white"
              aria-label="ปิดหน้าต่างประกาศ"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {announcements.length > 1 && (
            <div className="flex gap-2 overflow-x-auto py-3">
              {announcements.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSelectedId(item.id)}
                  className={`shrink-0 px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
                    current?.id === item.id
                      ? 'border-[#00F5FF] bg-[#00F5FF]/15 text-[#00F5FF]'
                      : 'border-slate-700 bg-slate-900/70 text-slate-300 hover:border-slate-500'
                  }`}
                >
                  {item.badgeTh}: {item.titleTh.slice(0, 26)}
                </button>
              ))}
            </div>
          )}

          {current ? (
            <div className="mt-3 rounded-2xl border border-[#176BFF]/45 bg-gradient-to-br from-[#101842] to-[#090D26] p-5 space-y-4">
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className="px-2.5 py-0.5 rounded-md text-xs font-bold text-slate-950"
                  style={{ backgroundColor: current.accentColor || '#00F5FF' }}
                >
                  {current.badgeTh}
                </span>
                <span className="text-xs text-slate-400">
                  เปิดถึง {new Date(current.endsAt).toLocaleDateString('th-TH', { day: 'numeric', month: 'short', year: 'numeric' })}
                </span>
              </div>

              <h3 className="font-display font-extrabold text-xl sm:text-2xl text-white">
                {current.titleTh}
              </h3>
              <p className="text-sm font-semibold text-[#00F5FF]">{current.subtitleTh}</p>
              <p className="text-sm text-slate-200 leading-relaxed whitespace-pre-line">
                {current.bodyTh}
              </p>

              <div className="pt-2 flex flex-wrap items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => {
                    AnnouncementManager.markDismissed(current.id);
                    onClose();
                  }}
                  className="px-4 py-2 rounded-xl border border-slate-600 text-sm text-slate-200 hover:bg-slate-800"
                >
                  ปิดหน้าต่าง
                </button>
                {current.ctaAction !== 'none' && (
                  <button
                    type="button"
                    onClick={() => {
                      AnnouncementManager.markDismissed(current.id);
                      onClose();
                      onCtaAction(current.ctaAction);
                    }}
                    className="neon-btn-magenta px-5 py-2 rounded-xl font-display font-bold text-sm flex items-center gap-2"
                  >
                    <Sparkles className="w-4 h-4" />
                    {current.ctaLabelTh || 'ไปที่กิจกรรม'}
                  </button>
                )}
              </div>
            </div>
          ) : (
            <div className="py-10 text-center text-slate-400 text-sm">ยังไม่มีประกาศใหม่ในขณะนี้</div>
          )}
        </div>
      </div>
    </div>
  );
};

export const EventDetailModal: React.FC<{
  open: boolean;
  events: GameEventItem[];
  joinedEventIds: string[];
  joiningId: string | null;
  onJoinEvent: (eventId: string) => void;
  onClose: () => void;
}> = ({ open, events, joinedEventIds, joiningId, onJoinEvent, onClose }) => {
  const [now, setNow] = useState(Date.now());

  useEffect(() => {
    if (!open) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [open]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[90] flex items-center justify-center bg-black/75 p-4">
      <div className="neon-border-animated max-w-3xl w-full animate-neon-popup">
        <div className="rounded-[1rem] bg-[#080B20] p-5 sm:p-6 text-slate-100 max-h-[88vh] overflow-y-auto">
          <div className="flex items-center justify-between gap-3 pb-4 border-b border-[#FF28C8]/30">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-[#FF28C8] to-[#FFD700] flex items-center justify-center shadow-lg">
                <Gift className="w-6 h-6 text-slate-950" />
              </div>
              <div>
                <h2 className="font-display font-extrabold text-xl sm:text-2xl neon-text-gold">
                  ศูนย์กิจกรรมพิเศษ & โบนัสจำกัดเวลา
                </h2>
                <p className="text-xs text-pink-200/80">
                  เข้าร่วมกิจกรรมเพื่อรับตั๋วหมุนวงล้อ เหรียญแฟชั่น และค่าประสบการณ์ฟรี
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="w-9 h-9 rounded-lg border border-slate-700 bg-slate-900/90 hover:border-[#FF28C8] flex items-center justify-center text-slate-300 hover:text-white"
              aria-label="ปิดหน้าต่างกิจกรรม"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="mt-4 space-y-4">
            {events.length === 0 ? (
              <div className="py-10 text-center text-slate-400">ยังไม่มีกิจกรรมที่เปิดอยู่ในขณะนี้</div>
            ) : (
              events.map((evt) => {
                const status = EventManager.getEventStatus(evt, now);
                const joined = joinedEventIds.includes(evt.id);
                const countdown =
                  status === 'upcoming'
                    ? `เริ่มใน ${NeonUIManager.formatCountdown(evt.startsAt, now)}`
                    : status === 'live'
                      ? `เหลือเวลา ${NeonUIManager.formatCountdown(evt.endsAt, now)}`
                      : 'สิ้นสุดแล้ว';

                return (
                  <div
                    key={evt.id}
                    className="rounded-2xl border p-4 sm:p-5 bg-gradient-to-br from-[#14173E] to-[#0A0E29] space-y-3"
                    style={{ borderColor: `${evt.accentColor}88` }}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2">
                          <span
                            className={`px-2 py-0.5 rounded text-xs font-bold ${
                              status === 'live'
                                ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/40'
                                : status === 'upcoming'
                                  ? 'bg-cyan-500/20 text-cyan-200 border border-cyan-400/40'
                                  : 'bg-slate-700 text-slate-300'
                            }`}
                          >
                            {status === 'live' ? 'กำลังเปิดกิจกรรม' : status === 'upcoming' ? 'เร็วๆ นี้' : 'ปิดแล้ว'}
                          </span>
                          <span className="inline-flex items-center gap-1 text-xs font-mono font-bold text-[#FFD700]">
                            <Timer className="w-3.5 h-3.5" />
                            {countdown}
                          </span>
                        </div>
                        <h3 className="font-display font-bold text-lg text-white mt-1.5">
                          {evt.titleTh}
                        </h3>
                        <p className="text-xs sm:text-sm text-cyan-200 mt-0.5">{evt.subtitleTh}</p>
                      </div>
                      <div className="text-right text-xs text-slate-400 flex items-center gap-1">
                        <CalendarClock className="w-3.5 h-3.5" />
                        <span>{evt.participants.length} ผู้เข้าร่วม</span>
                      </div>
                    </div>

                    <p className="text-sm text-slate-200 leading-relaxed">{evt.descriptionTh}</p>

                    <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-white/10">
                      <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#FFD700] bg-[#FFD700]/10 border border-[#FFD700]/35 rounded-lg px-3 py-1.5">
                        <Ticket className="w-4 h-4" />
                        <span>{evt.rewardSummaryTh}</span>
                      </div>

                      {joined ? (
                        <span className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-500/20 border border-emerald-400/50 text-emerald-200 text-sm font-bold">
                          <CheckCircle2 className="w-4 h-4" />
                          เข้าร่วมและรับรางวัลแล้ว
                        </span>
                      ) : (
                        <button
                          type="button"
                          disabled={status !== 'live' || joiningId === evt.id}
                          onClick={() => onJoinEvent(evt.id)}
                          className="neon-btn-gold px-5 py-2 rounded-xl font-display font-extrabold text-sm disabled:opacity-50"
                        >
                          {joiningId === evt.id ? 'กำลังยืนยัน...' : 'เข้าร่วมกิจกรรมเลย!'}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
