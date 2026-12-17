import React from 'react';
import type { LucideIcon } from 'lucide-react';

export const formatTHB = (value: number): string => {
  const safe = Number.isFinite(value) ? Math.round(value) : 0;
  return `฿${safe.toLocaleString('th-TH')}`;
};

export const formatCompactTHB = (value: number): string => {
  const safe = Number.isFinite(value) ? value : 0;
  const abs = Math.abs(safe);
  const sign = safe < 0 ? '-' : '';
  if (abs >= 1_000_000_000) return `${sign}฿${(abs / 1_000_000_000).toFixed(2)}B`;
  if (abs >= 1_000_000) return `${sign}฿${(abs / 1_000_000).toFixed(2)}M`;
  if (abs >= 1_000) return `${sign}฿${(abs / 1_000).toFixed(1)}K`;
  return `${sign}฿${Math.round(abs).toLocaleString('th-TH')}`;
};

interface FinancialMetricCardProps {
  label: string;
  value: string;
  sublabel?: string;
  tone?: 'default' | 'gold' | 'positive' | 'negative' | 'info' | 'warning';
  icon?: LucideIcon;
  compact?: boolean;
}

export const FinancialMetricCard: React.FC<FinancialMetricCardProps> = ({
  label,
  value,
  sublabel,
  tone = 'default',
  icon: Icon,
  compact = false,
}) => {
  const valueToneClass =
    tone === 'gold'
      ? 'text-[#F5C84C]'
      : tone === 'positive'
        ? 'text-emerald-400'
        : tone === 'negative'
          ? 'text-rose-400'
          : tone === 'info'
            ? 'text-sky-400'
            : tone === 'warning'
              ? 'text-amber-400'
              : 'text-slate-50';

  return (
    <div
      className={`rounded-xl bg-[#0B1528] border border-slate-700/70 ${
        compact ? 'px-3.5 py-2.5' : 'px-4 py-3.5'
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-sm font-medium text-slate-300 leading-snug">{label}</span>
        {Icon && <Icon className="w-4 h-4 text-slate-400 shrink-0" />}
      </div>
      <div className={`font-number ${compact ? 'text-lg' : 'text-xl md:text-2xl'} mt-1 ${valueToneClass}`}>
        {value}
      </div>
      {sublabel && <div className="text-xs text-slate-400 mt-0.5 leading-relaxed">{sublabel}</div>}
    </div>
  );
};

interface ExecutiveSectionHeaderProps {
  title: string;
  subtitle?: string;
  rightSlot?: React.ReactNode;
}

export const ExecutiveSectionHeader: React.FC<ExecutiveSectionHeaderProps> = ({
  title,
  subtitle,
  rightSlot,
}) => (
  <div className="flex flex-wrap items-end justify-between gap-3 pb-3 border-b border-slate-800">
    <div>
      <h2 className="font-display text-xl md:text-2xl font-bold text-white leading-snug">{title}</h2>
      {subtitle && <p className="text-sm text-slate-400 mt-0.5 leading-relaxed">{subtitle}</p>}
    </div>
    {rightSlot && <div className="flex items-center gap-2 shrink-0">{rightSlot}</div>}
  </div>
);

interface ActionButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'danger' | 'success' | 'ghost';
  size?: 'sm' | 'md' | 'lg';
  icon?: LucideIcon;
}

export const ActionButton: React.FC<ActionButtonProps> = ({
  variant = 'primary',
  size = 'md',
  icon: Icon,
  className = '',
  children,
  ...rest
}) => {
  const variantCls =
    variant === 'primary'
      ? 'bg-[#D4AF37] hover:bg-[#F5C84C] text-[#071020] font-bold border border-[#F5C84C]/60'
      : variant === 'success'
        ? 'bg-emerald-600 hover:bg-emerald-500 text-white font-bold border border-emerald-400/50'
        : variant === 'danger'
          ? 'bg-rose-600 hover:bg-rose-500 text-white font-bold border border-rose-400/50'
          : variant === 'secondary'
            ? 'bg-[#152442] hover:bg-[#1E3259] text-slate-100 font-semibold border border-slate-600/80'
            : 'bg-transparent hover:bg-slate-800/80 text-slate-200 font-semibold border border-slate-700/70';

  const sizeCls =
    size === 'sm'
      ? 'px-3 py-1.5 text-sm rounded-lg'
      : size === 'lg'
        ? 'px-5 py-3 text-base rounded-xl'
        : 'px-4 py-2 text-sm rounded-lg';

  return (
    <button
      {...rest}
      className={`inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0 transition cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${variantCls} ${sizeCls} ${className}`}
    >
      {Icon && <Icon className="w-4 h-4 shrink-0" />}
      <span>{children}</span>
    </button>
  );
};

interface SegmentedTabItem<T extends string> {
  id: T;
  label: string;
  icon?: LucideIcon;
  count?: number;
}

interface SegmentedNavTabsProps<T extends string> {
  items: SegmentedTabItem<T>[];
  activeId: T;
  onChange: (id: T) => void;
}

export function SegmentedNavTabs<T extends string>({
  items,
  activeId,
  onChange,
}: SegmentedNavTabsProps<T>) {
  return (
    <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
      {items.map((item) => {
        const Icon = item.icon;
        const active = activeId === item.id;
        return (
          <button
            key={item.id}
            onClick={() => onChange(item.id)}
            className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-sm font-bold whitespace-nowrap shrink-0 transition cursor-pointer border ${
              active
                ? 'bg-[#D4AF37] text-[#071020] border-[#F5C84C]'
                : 'bg-[#0F1C36] text-slate-300 border-slate-700/80 hover:bg-[#17284A] hover:text-white'
            }`}
          >
            {Icon && <Icon className="w-4 h-4 shrink-0" />}
            <span>{item.label}</span>
            {typeof item.count === 'number' && item.count > 0 && (
              <span
                className={`font-number text-xs px-1.5 py-0.5 rounded ${
                  active ? 'bg-[#071020]/20 text-[#071020]' : 'bg-slate-800 text-slate-200'
                }`}
              >
                {item.count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

interface SvgLineSeries {
  label: string;
  color: string;
  values: number[];
  dashed?: boolean;
}

interface SvgMultiLineChartProps {
  title: string;
  xLabels: string[];
  series: SvgLineSeries[];
  height?: number;
  valueFormatter?: (v: number) => string;
}

export const SvgMultiLineChart: React.FC<SvgMultiLineChartProps> = ({
  title,
  xLabels,
  series,
  height = 196,
  valueFormatter = formatCompactTHB,
}) => {
  const W = 680;
  const H = height;
  const PAD_L = 62;
  const PAD_R = 20;
  const PAD_T = 18;
  const PAD_B = 28;

  const allValues = series.flatMap((s) => s.values);
  const rawMin = allValues.length ? Math.min(...allValues) : 0;
  const rawMax = allValues.length ? Math.max(...allValues) : 100;
  const span = Math.max(1, rawMax - rawMin);
  const minV = rawMin - span * 0.08;
  const maxV = rawMax + span * 0.1;

  const xAt = (idx: number, len: number) =>
    len <= 1 ? PAD_L + (W - PAD_L - PAD_R) / 2 : PAD_L + (idx / (len - 1)) * (W - PAD_L - PAD_R);
  const yAt = (v: number) => PAD_T + ((maxV - v) / Math.max(1, maxV - minV)) * (H - PAD_T - PAD_B);

  const ticks = [0, 0.5, 1].map((t) => minV + (maxV - minV) * t);

  return (
    <div className="rounded-xl bg-[#081224] border border-slate-700/70 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
        <span className="font-heading text-sm font-bold text-slate-100">{title}</span>
        <div className="flex flex-wrap items-center gap-3 text-xs font-semibold">
          {series.map((s) => (
            <span key={s.label} className="inline-flex items-center gap-1.5 text-slate-300">
              <span className="w-3 h-0.5 inline-block" style={{ backgroundColor: s.color }} />
              {s.label}
            </span>
          ))}
        </div>
      </div>

      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" style={{ height }}>
        {ticks.map((tv, i) => {
          const y = yAt(tv);
          return (
            <g key={i}>
              <line x1={PAD_L} y1={y} x2={W - PAD_R} y2={y} stroke="#1E293B" strokeWidth="1" />
              <text x={PAD_L - 8} y={y + 4} textAnchor="end" fill="#94A3B8" fontSize="11" fontFamily="Inter, sans-serif">
                {valueFormatter(tv)}
              </text>
            </g>
          );
        })}

        {series.map((s) => {
          if (s.values.length === 0) return null;
          const pts = s.values.map((v, i) => `${xAt(i, s.values.length).toFixed(1)},${yAt(v).toFixed(1)}`).join(' ');
          return (
            <g key={s.label}>
              {s.values.length > 1 && (
                <polyline
                  fill="none"
                  stroke={s.color}
                  strokeWidth="2.5"
                  strokeDasharray={s.dashed ? '6 4' : undefined}
                  points={pts}
                />
              )}
              {s.values.map((v, i) => (
                <circle
                  key={i}
                  cx={xAt(i, s.values.length)}
                  cy={yAt(v)}
                  r={s.values.length <= 12 ? 3.5 : 2.2}
                  fill={s.color}
                />
              ))}
            </g>
          );
        })}

        {xLabels.map((lbl, i) => {
          const step = Math.max(1, Math.ceil(xLabels.length / 8));
          if (i % step !== 0 && i !== xLabels.length - 1) return null;
          return (
            <text
              key={`${lbl}-${i}`}
              x={xAt(i, xLabels.length)}
              y={H - 6}
              textAnchor="middle"
              fill="#94A3B8"
              fontSize="11"
              fontFamily="Inter, sans-serif"
            >
              {lbl}
            </text>
          );
        })}
      </svg>
    </div>
  );
};

interface AllocationSegment {
  label: string;
  value: number;
  color: string;
}

export const SvgAllocationBar: React.FC<{ title: string; segments: AllocationSegment[] }> = ({
  title,
  segments,
}) => {
  const total = Math.max(1, segments.reduce((s, x) => s + Math.max(0, x.value), 0));
  return (
    <div className="rounded-xl bg-[#081224] border border-slate-700/70 p-4 space-y-3">
      <div className="font-heading text-sm font-bold text-slate-100">{title}</div>
      <div className="w-full h-3.5 rounded-md overflow-hidden bg-slate-800 flex">
        {segments.map((seg) => {
          const pct = (Math.max(0, seg.value) / total) * 100;
          if (pct <= 0.2) return null;
          return (
            <div
              key={seg.label}
              style={{ width: `${pct}%`, backgroundColor: seg.color }}
              title={`${seg.label}: ${formatTHB(seg.value)} (${pct.toFixed(1)}%)`}
            />
          );
        })}
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
        {segments.map((seg) => {
          const pct = (Math.max(0, seg.value) / total) * 100;
          return (
            <div key={seg.label} className="flex items-center justify-between gap-2 text-xs text-slate-300 bg-[#0D1A33] px-2.5 py-1.5 rounded-lg border border-slate-800">
              <span className="inline-flex items-center gap-1.5 truncate">
                <span className="w-2.5 h-2.5 rounded-sm shrink-0" style={{ backgroundColor: seg.color }} />
                <span className="truncate">{seg.label}</span>
              </span>
              <span className="font-number text-slate-100 shrink-0">{pct.toFixed(0)}%</span>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export const EmptyStateCard: React.FC<{
  icon: LucideIcon;
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}> = ({ icon: Icon, title, description, actionLabel, onAction }) => (
  <div className="rounded-xl bg-[#0B1528] border border-slate-700/70 p-8 text-center space-y-3">
    <Icon className="w-10 h-10 text-[#F5C84C] mx-auto" />
    <h3 className="font-heading text-lg font-bold text-white">{title}</h3>
    <p className="text-sm text-slate-400 max-w-md mx-auto leading-relaxed">{description}</p>
    {actionLabel && onAction && (
      <div className="pt-1">
        <ActionButton variant="primary" onClick={onAction}>
          {actionLabel}
        </ActionButton>
      </div>
    )}
  </div>
);
