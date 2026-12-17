import React, { useEffect, useState } from 'react';
import { Bell, CheckCircle2, Sparkles, Trophy, X, AlertTriangle } from 'lucide-react';
import { NotificationManager, type NeonNotificationItem } from '../../managers';

export const NeonToastOverlay: React.FC = () => {
  const [items, setItems] = useState<NeonNotificationItem[]>([]);

  useEffect(() => {
    return NotificationManager.subscribe(setItems);
  }, []);

  if (items.length === 0) return null;

  return (
    <div className="fixed top-20 right-4 z-[95] flex flex-col gap-2.5 max-w-sm w-[calc(100vw-2rem)] pointer-events-none">
      {items.map((item) => {
        const toneStyles =
          item.tone === 'gold'
            ? 'border-[#FFD700]/80 bg-[#1B1406]/95 text-[#FFF8DC]'
            : item.tone === 'magenta'
              ? 'border-[#FF28C8]/80 bg-[#240928]/95 text-pink-50'
              : item.tone === 'emerald'
                ? 'border-emerald-400/80 bg-[#062219]/95 text-emerald-50'
                : item.tone === 'error'
                  ? 'border-rose-500/85 bg-[#2A0911]/95 text-rose-50'
                  : 'border-[#00F5FF]/80 bg-[#091533]/95 text-cyan-50';

        const Icon =
          item.tone === 'gold'
            ? Trophy
            : item.tone === 'magenta'
              ? Sparkles
              : item.tone === 'emerald'
                ? CheckCircle2
                : item.tone === 'error'
                  ? AlertTriangle
                  : Bell;

        return (
          <div
            key={item.id}
            className={`pointer-events-auto animate-neon-popup rounded-xl border-2 px-4 py-3 shadow-2xl flex items-start gap-3 ${toneStyles}`}
          >
            <Icon className="w-5 h-5 shrink-0 mt-0.5" />
            <div className="min-w-0 flex-1">
              <div className="font-display font-bold text-sm leading-snug">{item.title}</div>
              {item.subtitle && (
                <div className="text-xs opacity-90 mt-0.5 leading-relaxed">{item.subtitle}</div>
              )}
            </div>
            <button
              type="button"
              onClick={() => NotificationManager.dismiss(item.id)}
              aria-label="ปิดการแจ้งเตือน"
              className="opacity-70 hover:opacity-100 p-0.5 rounded"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
};
