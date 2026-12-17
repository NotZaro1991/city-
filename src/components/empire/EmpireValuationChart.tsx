import React, { useMemo, useState } from 'react';
import { ASSET_TYPE_META } from '../../shared/empireCatalog';
import type {
  EmpireValuationSnapshot,
  PersistentAssetRecord,
  PersistentAssetType,
} from '../../shared/empireTypes';

interface EmpireValuationChartProps {
  valuations: EmpireValuationSnapshot[];
  assets: PersistentAssetRecord[];
}

function formatCompactThb(value: number): string {
  const abs = Math.abs(value);
  if (abs >= 1_000_000_000) return `${(value / 1_000_000_000).toFixed(2)}B`;
  if (abs >= 1_000_000) return `${(value / 1_000_000).toFixed(2)}M`;
  if (abs >= 1_000) return `${(value / 1_000).toFixed(0)}K`;
  return `${Math.round(value)}`;
}

export const EmpireValuationChart: React.FC<EmpireValuationChartProps> = ({
  valuations,
  assets,
}) => {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const series = useMemo(() => {
    if (valuations.length === 0) return [];
    if (valuations.length === 1) return [valuations[0], valuations[0]];
    return valuations.slice(-24);
  }, [valuations]);

  const allocation = useMemo(() => {
    const map = new Map<PersistentAssetType, number>();
    let total = 0;
    for (const a of assets) {
      map.set(a.asset_type, (map.get(a.asset_type) || 0) + a.current_value);
      total += a.current_value;
    }
    return {
      total,
      entries: Array.from(map.entries())
        .map(([type, value]) => ({
          type,
          value,
          pct: total > 0 ? (value / total) * 100 : 0,
          meta: ASSET_TYPE_META[type],
        }))
        .sort((a, b) => b.value - a.value),
    };
  }, [assets]);

  const W = 560;
  const H = 185;
  const PAD_L = 54;
  const PAD_R = 16;
  const PAD_T = 16;
  const PAD_B = 26;
  const plotW = W - PAD_L - PAD_R;
  const plotH = H - PAD_T - PAD_B;

  const { netWorthPoints, assetsPoints, minY, maxY, yTicks } = useMemo(() => {
    if (series.length === 0) {
      return { netWorthPoints: '', assetsPoints: '', minY: 0, maxY: 1, yTicks: [0] };
    }
    const vals = series.flatMap((s) => [s.net_worth, s.total_assets]);
    const rawMin = Math.min(...vals, 0);
    const rawMax = Math.max(...vals, 1_000_000);
    const span = Math.max(1, rawMax - rawMin);
    const minVal = Math.max(0, rawMin - span * 0.08);
    const maxVal = rawMax + span * 0.1;

    const toX = (i: number) =>
      PAD_L + (series.length <= 1 ? 0 : (i / (series.length - 1)) * plotW);
    const toY = (v: number) => PAD_T + plotH - ((v - minVal) / Math.max(1, maxVal - minVal)) * plotH;

    const nw = series.map((s, i) => `${toX(i).toFixed(1)},${toY(s.net_worth).toFixed(1)}`).join(' ');
    const as = series
      .map((s, i) => `${toX(i).toFixed(1)},${toY(s.total_assets).toFixed(1)}`)
      .join(' ');
    const ticks = [minVal, minVal + (maxVal - minVal) * 0.5, maxVal];

    return { netWorthPoints: nw, assetsPoints: as, minY: minVal, maxY: maxVal, yTicks: ticks };
  }, [series, plotW, plotH]);

  const activePoint =
    hoveredIdx !== null && series[hoveredIdx]
      ? series[hoveredIdx]
      : series[series.length - 1] || null;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
      {/* Valuation History Trend Chart */}
      <div className="lg:col-span-7 bg-[#0B1226] border border-slate-800 rounded-xl p-4">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <div>
            <div className="text-[11px] uppercase tracking-[0.16em] text-amber-400 font-semibold">
              Empire Valuation Trajectory
            </div>
            <h3 className="text-sm font-bold text-slate-100">
              แนวโน้มมูลค่าสุทธิและสินทรัพย์ถาวร
            </h3>
          </div>
          {activePoint && (
            <div className="flex items-center gap-4 text-xs tabular-nums">
              <div className="flex items-center gap-1.5">
                <span className="w-2.5 h-0.5 bg-amber-400 inline-block" />
                <span className="text-slate-400">Net Worth:</span>
                <span className="font-bold text-amber-300">
                  {activePoint.net_worth.toLocaleString('th-TH')} ฿
                </span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="w-2.5 h-0.5 bg-cyan-400 inline-block" />
                <span className="text-slate-400">Assets:</span>
                <span className="font-bold text-cyan-300">
                  {activePoint.total_assets.toLocaleString('th-TH')} ฿
                </span>
              </div>
            </div>
          )}
        </div>

        <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-44 overflow-visible">
          <defs>
            <linearGradient id="nwGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#D4AF37" stopOpacity="0.32" />
              <stop offset="100%" stopColor="#D4AF37" stopOpacity="0.0" />
            </linearGradient>
          </defs>

          {/* Horizontal Grid Lines */}
          {yTicks.map((t, idx) => {
            const y = PAD_T + plotH - ((t - minY) / Math.max(1, maxY - minY)) * plotH;
            return (
              <g key={idx}>
                <line
                  x1={PAD_L}
                  y1={y}
                  x2={W - PAD_R}
                  y2={y}
                  stroke="#1E293B"
                  strokeDasharray="3 3"
                />
                <text
                  x={PAD_L - 8}
                  y={y + 4}
                  textAnchor="end"
                  className="fill-slate-400 text-[10px] font-mono"
                >
                  {formatCompactThb(t)}
                </text>
              </g>
            );
          })}

          {/* Net Worth Area Fill */}
          {netWorthPoints && (
            <polygon
              points={`${PAD_L},${PAD_T + plotH} ${netWorthPoints} ${W - PAD_R},${PAD_T + plotH}`}
              fill="url(#nwGrad)"
            />
          )}

          {/* Assets Value Line */}
          {assetsPoints && (
            <polyline
              fill="none"
              stroke="#00E5FF"
              strokeWidth="2"
              strokeLinejoin="round"
              points={assetsPoints}
            />
          )}

          {/* Net Worth Line */}
          {netWorthPoints && (
            <polyline
              fill="none"
              stroke="#D4AF37"
              strokeWidth="2.4"
              strokeLinejoin="round"
              points={netWorthPoints}
            />
          )}

          {/* Interactive Data Nodes */}
          {series.map((s, i) => {
            const x = PAD_L + (series.length <= 1 ? 0 : (i / (series.length - 1)) * plotW);
            const y = PAD_T + plotH - ((s.net_worth - minY) / Math.max(1, maxY - minY)) * plotH;
            const isActive = hoveredIdx === i;
            return (
              <g key={`${s.valuation_id}-${i}`}>
                <circle
                  cx={x}
                  cy={y}
                  r={isActive ? 5 : 2.5}
                  className="fill-amber-300 stroke-[#0B1226] cursor-pointer"
                  strokeWidth="1.5"
                  onMouseEnter={() => setHoveredIdx(i)}
                  onMouseLeave={() => setHoveredIdx(null)}
                />
              </g>
            );
          })}
        </svg>
      </div>

      {/* Asset Allocation Across 10 Persistent Types */}
      <div className="lg:col-span-5 bg-[#0B1226] border border-slate-800 rounded-xl p-4 flex flex-col">
        <div className="text-[11px] uppercase tracking-[0.16em] text-cyan-400 font-semibold">
          Asset Allocation Matrix
        </div>
        <h3 className="text-sm font-bold text-slate-100 mb-3">
          สัดส่วนการกระจายสินทรัพย์ถาวร
        </h3>

        {allocation.entries.length === 0 ? (
          <div className="flex-1 flex flex-col items-center justify-center text-center py-6 text-slate-400 text-xs">
            <p>ยังไม่มีสินทรัพย์ถาวรในพอร์ต</p>
            <p className="text-slate-500 mt-1">
              เลือกเข้าซื้ออสังหาริมทรัพย์ ธุรกิจ หุ้น หรือทรัพย์สินหรูด้านล่างเพื่อเริ่มต้นสร้างอาณาจักร
            </p>
          </div>
        ) : (
          <div className="space-y-2.5 flex-1">
            {/* Stacked Bar */}
            <div className="h-3 w-full rounded-full overflow-hidden flex bg-slate-900 border border-slate-800">
              {allocation.entries.map((entry) => (
                <div
                  key={entry.type}
                  style={{ width: `${Math.max(3, entry.pct)}%`, backgroundColor: entry.meta.color }}
                  title={`${entry.meta.labelTh}: ${entry.pct.toFixed(1)}%`}
                />
              ))}
            </div>

            {/* Ranked Breakdown List */}
            <div className="space-y-1.5 max-h-40 overflow-y-auto pr-1">
              {allocation.entries.map((entry) => (
                <div
                  key={entry.type}
                  className="flex items-center justify-between text-xs py-1 border-b border-slate-800/70 last:border-0 tabular-nums"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className="w-2.5 h-2.5 rounded-sm shrink-0"
                      style={{ backgroundColor: entry.meta.color }}
                    />
                    <span className="text-slate-200 truncate">{entry.meta.labelTh}</span>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <span className="text-slate-400">{entry.pct.toFixed(1)}%</span>
                    <span className="font-semibold text-slate-100">
                      {formatCompactThb(entry.value)} ฿
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
