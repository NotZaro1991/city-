import React from 'react';
import {
  MESSAGE_FRAMES_30,
  type MessageFrameCustomization,
} from '../../shared/profileCatalog.ts';

interface MessageFrameRendererProps {
  config: MessageFrameCustomization;
  senderName: string;
  senderTitle?: string;
  senderRankIcon?: string;
  senderLevel?: number;
  message: string;
  timestampLabel?: string;
  mode?: 'chat' | 'victory';
  compact?: boolean;
  onSenderClick?: () => void;
  className?: string;
}

function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return `rgba(15, 23, 42, ${alpha})`;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha.toFixed(2)})`;
}

export const MessageFrameRenderer: React.FC<MessageFrameRendererProps> = ({
  config,
  senderName,
  senderTitle,
  senderRankIcon,
  senderLevel,
  message,
  timestampLabel,
  mode = 'chat',
  compact = false,
  onSenderClick,
  className = '',
}) => {
  const def =
    MESSAGE_FRAMES_30.find((m) => m.id === config.frameId) ||
    MESSAGE_FRAMES_30[0];

  const bgColor = config.bgColor || def.defaultBgColor;
  const borderColor = config.borderColor || def.defaultBorderColor;
  const textColor = config.textColor || def.defaultTextColor;
  const opacity = Math.max(0.35, Math.min(1, config.transparency ?? def.defaultOpacity));
  const neon = Math.max(0, Math.min(100, config.neonIntensity ?? def.defaultNeonIntensity));
  const animated = config.animated;
  const victoryStyle = config.victoryStyle || def.victoryStyle;

  const glowPx = Math.round((neon / 100) * (mode === 'victory' ? 28 : 16));
  const variant = def.styleVariant;

  const boxStyle: React.CSSProperties = {
    background:
      variant === 'luxury_gold' || variant === 'imperial_banner'
        ? `linear-gradient(135deg, ${hexToRgba(bgColor, opacity)} 0%, ${hexToRgba(borderColor, opacity * 0.22)} 100%)`
        : hexToRgba(bgColor, opacity),
    borderColor,
    color: textColor,
    boxShadow:
      glowPx > 0
        ? `0 0 ${glowPx}px ${hexToRgba(borderColor, 0.35)}, inset 0 1px 0 ${hexToRgba('#FFFFFF', 0.16)}`
        : 'inset 0 1px 0 rgba(255,255,255,0.12)',
  };

  if (mode === 'victory') {
    const victoryBadgeText =
      victoryStyle === 'cosmic_nova'
        ? 'COSMIC VICTORY DECREE'
        : victoryStyle === 'royal_fanfare'
          ? 'ROYAL TYCOON TRIUMPH'
          : victoryStyle === 'cyber_burst'
            ? 'CYBER DOMINANCE'
            : victoryStyle === 'spotlight'
              ? 'SPOTLIGHT WINNER'
              : 'VICTORY ANNOUNCEMENT';

    return (
      <div
        style={boxStyle}
        className={`relative overflow-hidden rounded-2xl border-2 px-5 py-4 text-center backdrop-blur-md ${className}`}
      >
        {animated && (
          <div
            className="pointer-events-none absolute inset-y-0 left-0 w-1/3 holo-shimmer-bar opacity-25"
            style={{
              background: `linear-gradient(90deg, transparent, ${borderColor}, transparent)`,
            }}
          />
        )}
        <div
          className="text-[10px] font-mono font-bold uppercase tracking-[0.22em] mb-1"
          style={{ color: borderColor }}
        >
          {victoryBadgeText}
        </div>
        <div className="flex items-center justify-center gap-2 text-base font-display font-extrabold">
          <span>{senderRankIcon || '👑'}</span>
          <span>{senderName}</span>
          {typeof senderLevel === 'number' && (
            <span
              className="text-[11px] font-mono px-1.5 py-0.5 rounded border"
              style={{ borderColor, color: borderColor }}
            >
              LV.{senderLevel}
            </span>
          )}
        </div>
        {senderTitle && (
          <div
            className="text-xs font-semibold mt-0.5 opacity-90"
            style={{ color: borderColor }}
          >
            « {senderTitle} »
          </div>
        )}
        <p className="mt-2 text-sm font-medium leading-relaxed">{message}</p>
      </div>
    );
  }

  return (
    <div
      style={boxStyle}
      className={`relative overflow-hidden rounded-xl border backdrop-blur-sm ${
        compact ? 'px-2.5 py-1.5 text-xs' : 'px-3.5 py-2.5 text-sm'
      } ${className}`}
    >
      {/* Left Neon Accent Bar */}
      <div
        className="absolute left-0 top-0 bottom-0 w-1"
        style={{ backgroundColor: borderColor }}
      />

      {/* Optional Animated Holographic Shimmer */}
      {animated && (
        <div
          className="pointer-events-none absolute inset-y-0 left-0 w-1/4 holo-shimmer-bar opacity-20"
          style={{
            background: `linear-gradient(90deg, transparent, ${borderColor}, transparent)`,
          }}
        />
      )}

      {/* Corner Cyber Ticks for cyber_holo & imperial_banner */}
      {(variant === 'cyber_holo' || variant === 'imperial_banner') && (
        <>
          <span
            className="pointer-events-none absolute top-1 right-1.5 w-2 h-2 border-t border-r opacity-75"
            style={{ borderColor }}
          />
          <span
            className="pointer-events-none absolute bottom-1 right-1.5 w-2 h-2 border-b border-r opacity-75"
            style={{ borderColor }}
          />
        </>
      )}

      <div className="relative pl-1.5">
        <div className="flex items-center justify-between gap-2 mb-0.5">
          <div className="flex items-center gap-1.5 min-w-0 flex-wrap">
            {senderRankIcon && <span className="text-xs leading-none">{senderRankIcon}</span>}
            {onSenderClick ? (
              <button
                type="button"
                onClick={onSenderClick}
                className="font-bold truncate hover:underline cursor-pointer text-left"
                style={{ color: borderColor }}
              >
                {senderName}
              </button>
            ) : (
              <span className="font-bold truncate" style={{ color: borderColor }}>
                {senderName}
              </span>
            )}
            {typeof senderLevel === 'number' && (
              <span className="text-[10px] font-mono opacity-80">Lv.{senderLevel}</span>
            )}
            {senderTitle && (
              <span
                className="text-[10px] px-1.5 py-0.5 rounded bg-black/35 border leading-none truncate max-w-[130px]"
                style={{ borderColor: hexToRgba(borderColor, 0.55), color: textColor }}
              >
                {senderTitle}
              </span>
            )}
          </div>
          {timestampLabel && (
            <span className="text-[10px] font-mono opacity-60 shrink-0">{timestampLabel}</span>
          )}
        </div>
        <div className="leading-relaxed break-words">{message}</div>
      </div>
    </div>
  );
};
