import React from 'react';
import type { EmpireHistoryPoint } from '../../shared/types.ts';
import { formatCurrency } from '../../shared/gameCatalog.ts';

export const AllocationBar: React.FC<{
  cashAndDeposits: number;
  properties: number;
  businesses: number;
  stocksAndEquity: number;
}> = ({ cashAndDeposits, properties, businesses, stocksAndEquity }) => {
  const segments = [
    { key: 'cash', label: 'เงินสด & เงินฝาก', pct: cashAndDeposits, color: 'bg-sky-400' },
    { key: 'prop', label: 'อสังหาริมทรัพย์', pct: properties, color: 'bg-[#E5C158]' },
    { key: 'biz', label: 'เครือข่ายกิจการ', pct: businesses, color: 'bg-emerald-400' },
    { key: 'stock', label: 'หุ้น & ส่วนทุน', pct: stocksAndEquity, color: 'bg-violet-400' },
  ];

  return (
    <div className="space-y-2.5">
      <div className="h-2.5 w-full rounded bg-slate-900 overflow-hidden flex border border-slate-800">
        {segments.map((seg) =>
          seg.pct > 0 ? (
            <div
              key={seg.key}
              style={{ width: `${Math.max(1, seg.pct)}%` }}
              className={`${seg.color} h-full transition-all duration-300`}
              title={`${seg.label}: ${seg.pct.toFixed(1)}%`}
            />
          ) : null
        )}
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
        {segments.map((seg) => (
          <div key={seg.key} className="flex items-center justify-between gap-2 border-b border-slate-800/70 pb-1.5">
            <span className="flex items-center gap-2 text-slate-300 truncate">
              <span className={`w-2 h-2 rounded-xs shrink-0 ${seg.color}`} />
              <span className="truncate">{seg.label}</span>
            </span>
            <span className="font-mono tabular-nums font-semibold text-white shrink-0">
              {seg.pct.toFixed(1)}%
            </span>
          </div>
        ))}
      </div>
    </div>
  );
};

export const CashFlowTrendChart: React.FC<{
  history: EmpireHistoryPoint[];
}> = ({ history }) => {
  if (!history || history.length < 2) {
    return (
      <div className="h-44 flex items-center justify-center text-xs text-slate-400 border border-slate-800/80 rounded-lg bg-[#070D19]">
        ข้อมูลแนวโน้มจะแสดงเมื่อมีประวัติอย่างน้อย 2 รอบขึ้นไป (ไม่มีการสร้างข้อมูลจำลอง)
      </div>
    );
  }

  const width = 560;
  const height = 160;
  const padX = 16;
  const padY = 18;
  const values = history.map((h) => h.netWorth);
  const cashVals = history.map((h) => h.cash);
  const allVals = [...values, ...cashVals];
  const minVal = Math.min(...allVals);
  const maxVal = Math.max(...allVals);
  const span = Math.max(1, maxVal - minVal);

  const toCoords = (arr: number[]) =>
    arr.map((v, i) => {
      const x = padX + (i / Math.max(1, arr.length - 1)) * (width - padX * 2);
      const y = height - padY - ((v - minVal) / span) * (height - padY * 2);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    });

  const nwPoints = toCoords(values).join(' ');
  const cashPoints = toCoords(cashVals).join(' ');
  const areaPoints = `${padX},${height - padY} ${nwPoints} ${width - padX},${height - padY}`;

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between text-[11px] text-slate-400">
        <div className="flex items-center gap-4">
          <span className="flex items-center gap-1.5 text-slate-200">
            <span className="w-3 h-0.5 bg-[#E5C158] inline-block" /> มูลค่าสุทธิ (Net Worth)
          </span>
          <span className="flex items-center gap-1.5 text-slate-300">
            <span className="w-3 h-0.5 bg-sky-400 inline-block" /> เงินสดคงเหลือ (Cash)
          </span>
        </div>
        <span className="font-mono tabular-nums text-slate-400">
          {formatCurrency(minVal)} – {formatCurrency(maxVal)}
        </span>
      </div>
      <div className="rounded-lg bg-[#070D19] border border-slate-800/80 p-2">
        <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-40 overflow-visible">
          <defs>
            <linearGradient id="nwGradFin" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#E5C158" stopOpacity="0.22" />
              <stop offset="100%" stopColor="#E5C158" stopOpacity="0.01" />
            </linearGradient>
          </defs>
          <polygon points={areaPoints} fill="url(#nwGradFin)" />
          <polyline
            fill="none"
            stroke="#E5C158"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            points={nwPoints}
          />
          <polyline
            fill="none"
            stroke="#38BDF8"
            strokeWidth="1.75"
            strokeDasharray="4 3"
            strokeLinecap="round"
            strokeLinejoin="round"
            points={cashPoints}
          />
        </svg>
        <div className="flex justify-between px-2 text-[10px] font-mono tabular-nums text-slate-500">
          <span>รอบ {history[0].round}</span>
          <span>รอบ {history[history.length - 1].round}</span>
        </div>
      </div>
    </div>
  );
};

export const CompactSparkline: React.FC<{ history: number[]; positive: boolean }> = ({
  history,
  positive,
}) => {
  if (!history || history.length < 2) {
    return <div className="h-10 flex items-center text-[11px] text-slate-500">รอข้อมูลราคารอบถัดไป</div>;
  }
  const min = Math.min(...history);
  const max = Math.max(...history);
  const range = Math.max(1, max - min);
  const pts = history
    .map((v, i) => {
      const x = (i / (history.length - 1)) * 180;
      const y = 38 - ((v - min) / range) * 32;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');

  return (
    <svg viewBox="0 0 180 42" className="w-full h-10 overflow-visible">
      <polyline
        fill="none"
        stroke={positive ? '#34D399' : '#FB7185'}
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        points={pts}
      />
    </svg>
  );
};
