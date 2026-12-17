import React from 'react';
import { AlertTriangle, ArrowRight, X } from 'lucide-react';
import type { FinancialAlertItem } from '../../shared/financialIntelligenceTypes.ts';

interface FinancialAlertStripProps {
  alerts: FinancialAlertItem[];
  onOpenFinance: () => void;
  onDismiss: (fingerprint: string, titleTh: string) => void;
}

/**
 * Compact, non-intrusive HUD alert bar displaying only top un-dismissed critical/high alerts.
 * Acknowledged alerts are persisted on the server by fingerprint so they never repeat unchanged.
 */
export const FinancialAlertStrip: React.FC<FinancialAlertStripProps> = ({
  alerts,
  onOpenFinance,
  onDismiss,
}) => {
  const urgent = alerts.filter((a) => a.severity === 'critical' || a.severity === 'high');
  if (urgent.length === 0) return null;

  const top = urgent[0];
  const isCritical = top.severity === 'critical';

  return (
    <div
      className={`flex items-center justify-between gap-3 px-3.5 py-2 text-xs border-b ${
        isCritical
          ? 'bg-rose-950/85 border-rose-500/45 text-rose-100'
          : 'bg-amber-950/75 border-amber-500/40 text-amber-100'
      }`}
    >
      <div className="flex items-center gap-2.5 min-w-0">
        <AlertTriangle
          className={`w-4 h-4 shrink-0 ${isCritical ? 'text-rose-400' : 'text-amber-300'}`}
        />
        <div className="truncate">
          <span className="font-bold">{top.titleTh}</span>
          <span className="mx-1.5 opacity-60">·</span>
          <span className="font-mono tabular-nums font-semibold text-[#F5C84C]">{top.metricText}</span>
          {urgent.length > 1 && (
            <span className="ml-2 text-[11px] opacity-80">(+{urgent.length - 1} รายการ)</span>
          )}
        </div>
      </div>

      <div className="flex items-center gap-2 shrink-0">
        <button
          type="button"
          onClick={onOpenFinance}
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-slate-950/60 hover:bg-slate-950 text-[11px] font-semibold text-white border border-white/15 transition-colors"
        >
          เปิดศูนย์การเงิน <ArrowRight className="w-3 h-3" />
        </button>
        <button
          type="button"
          title="รับทราบการแจ้งเตือนนี้"
          onClick={() => onDismiss(top.fingerprint, top.titleTh)}
          className="p-1 rounded hover:bg-black/30 text-white/75 hover:text-white transition-colors"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
};
