import React, { useId, useState } from 'react';
import {
  PROFILE_FRAMES_30,
  type ProfileFrameCustomization,
  type ProfileFrameDef,
} from '../../shared/profileCatalog.ts';

interface HolographicFrameRendererProps {
  frameConfig: ProfileFrameCustomization;
  avatarUrl?: string | null;
  displayName?: string;
  mainIcon?: string;
  size?: number;
  levelBadge?: number;
  rankColor?: string;
  className?: string;
  onClick?: () => void;
}

function getShapePath(shape: ProfileFrameDef['shape'], inset = 14): string {
  const c = 100;
  const r = 100 - inset;
  if (shape === 'hex') {
    const pts: string[] = [];
    for (let i = 0; i < 6; i++) {
      const ang = (Math.PI / 180) * (60 * i - 90);
      pts.push(`${(c + r * Math.cos(ang)).toFixed(1)},${(c + r * Math.sin(ang)).toFixed(1)}`);
    }
    return `M ${pts.join(' L ')} Z`;
  }
  if (shape === 'octagon') {
    const pts: string[] = [];
    for (let i = 0; i < 8; i++) {
      const ang = (Math.PI / 180) * (45 * i - 67.5);
      pts.push(`${(c + r * Math.cos(ang)).toFixed(1)},${(c + r * Math.sin(ang)).toFixed(1)}`);
    }
    return `M ${pts.join(' L ')} Z`;
  }
  if (shape === 'diamond') {
    return `M ${c} ${c - r} L ${c + r} ${c} L ${c} ${c + r} L ${c - r} ${c} Z`;
  }
  if (shape === 'shield') {
    const top = c - r + 4;
    const mid = c + r * 0.12;
    const bot = c + r;
    const left = c - r * 0.86;
    const right = c + r * 0.86;
    return `M ${c} ${top} L ${right} ${top + r * 0.28} L ${right * 0.99} ${mid} Q ${right * 0.9} ${bot * 0.9} ${c} ${bot} Q ${left * 1.1} ${bot * 0.9} ${left * 1.01} ${mid} L ${left} ${top + r * 0.28} Z`;
  }
  if (shape === 'crest') {
    const top = c - r;
    const bot = c + r;
    const left = c - r * 0.9;
    const right = c + r * 0.9;
    return `M ${c} ${top} L ${c + r * 0.32} ${top + r * 0.22} L ${right} ${top + r * 0.16} L ${right} ${c + r * 0.25} Q ${c + r * 0.65} ${bot * 0.94} ${c} ${bot} Q ${c - r * 0.65} ${bot * 0.94} ${left} ${c + r * 0.25} L ${left} ${top + r * 0.16} L ${c - r * 0.32} ${top + r * 0.22} Z`;
  }
  // circle
  return `M ${c} ${c - r} A ${r} ${r} 0 1 0 ${c} ${c + r} A ${r} ${r} 0 1 0 ${c} ${c - r} Z`;
}

export const HolographicFrameRenderer: React.FC<HolographicFrameRendererProps> = ({
  frameConfig,
  avatarUrl,
  displayName = 'เจ้าสัว',
  mainIcon = '👑',
  size = 96,
  levelBadge,
  rankColor = '#FFD700',
  className = '',
  onClick,
}) => {
  const uid = useId().replace(/:/g, '');
  const [imgError, setImgError] = useState(false);

  const def =
    PROFILE_FRAMES_30.find((f) => f.id === frameConfig.frameId) ||
    PROFILE_FRAMES_30[0];

  const primary = frameConfig.primaryColor || def.defaultPrimary;
  const secondary = frameConfig.secondaryColor || def.defaultSecondary;
  const useGrad = frameConfig.useGradient !== false;
  const glowOn = frameConfig.glowEnabled;
  const glowPct = Math.max(0, Math.min(100, frameConfig.glowIntensity ?? 70));
  const animated = frameConfig.animated;
  const speed = Math.max(0.4, Math.min(2.5, frameConfig.animationSpeed || 1));

  const spinDur = `${(14 / speed).toFixed(2)}s`;
  const spinRevDur = `${(20 / speed).toFixed(2)}s`;
  const pulseDur = `${(2.8 / speed).toFixed(2)}s`;

  const strokePaint = useGrad ? `url(#fg_${uid})` : primary;
  const accentPaint = useGrad ? `url(#fg2_${uid})` : secondary;
  const outerPath = getShapePath(def.shape, 16);
  const innerPath = getShapePath(def.shape, 25);
  const clipPathD = getShapePath(def.shape, 27);

  const glowRadius = glowOn ? Math.round((glowPct / 100) * 14) : 0;
  const initialLetter = (displayName || 'N').trim().slice(0, 1).toUpperCase();

  const containerStyle = {
    width: size,
    height: size,
    ['--frame-spin-dur' as string]: spinDur,
    ['--frame-spin-rev-dur' as string]: spinRevDur,
    ['--frame-pulse-dur' as string]: pulseDur,
  } as React.CSSProperties;

  return (
    <div
      onClick={onClick}
      style={containerStyle}
      className={`relative inline-flex items-center justify-center select-none shrink-0 ${
        onClick ? 'cursor-pointer group' : ''
      } ${className}`}
    >
      <svg
        viewBox="0 0 200 200"
        className="w-full h-full overflow-visible"
        style={
          glowOn && glowRadius > 0
            ? { filter: `drop-shadow(0 0 ${glowRadius}px ${primary}AA)` }
            : undefined
        }
      >
        <defs>
          <linearGradient id={`fg_${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor={primary} />
            <stop offset="50%" stopColor={secondary} />
            <stop offset="100%" stopColor={primary} />
          </linearGradient>
          <linearGradient id={`fg2_${uid}`} x1="100%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor={secondary} />
            <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0.88" />
          </linearGradient>
          <radialGradient id={`bg_${uid}`} cx="50%" cy="35%" r="65%">
            <stop offset="0%" stopColor={primary} stopOpacity="0.32" />
            <stop offset="65%" stopColor="#0D1433" stopOpacity="0.96" />
            <stop offset="100%" stopColor="#050817" stopOpacity="1" />
          </radialGradient>
          <clipPath id={`clip_${uid}`}>
            <path d={clipPathD} />
          </clipPath>
        </defs>

        {/* Ambient Outer Halo for High-Tier Patterns */}
        {(def.pattern === 'celestial_halo' ||
          def.pattern === 'plasma_orbit' ||
          def.pattern === 'neon_pulse') && (
          <circle
            cx="100"
            cy="100"
            r="92"
            fill="none"
            stroke={strokePaint}
            strokeWidth="2.5"
            strokeDasharray={def.pattern === 'plasma_orbit' ? '26 14 8 14' : '4 8'}
            opacity={glowOn ? 0.85 : 0.45}
            className={animated ? 'holo-frame-spin' : ''}
          />
        )}

        {/* Imperial Wings / Celestial Halo Flanks */}
        {def.pattern === 'imperial_wings' && (
          <g className={animated ? 'holo-frame-pulse' : ''} opacity="0.95">
            <path
              d="M 16 104 L 2 84 L 22 86 L 8 64 L 28 72 L 24 114 Z"
              fill={strokePaint}
            />
            <path
              d="M 184 104 L 198 84 L 178 86 L 192 64 L 172 72 L 176 114 Z"
              fill={strokePaint}
            />
            <polygon
              points="100,2 108,16 100,22 92,16"
              fill={accentPaint}
            />
          </g>
        )}

        {/* Crown Filigree Top Crest */}
        {def.pattern === 'crown_filigree' && (
          <g className={animated ? 'holo-frame-pulse' : ''}>
            <path
              d="M 74 22 L 82 6 L 94 16 L 100 2 L 106 16 L 118 6 L 126 22 Z"
              fill={strokePaint}
              stroke="#FFF8DC"
              strokeWidth="1.2"
            />
            <circle cx="100" cy="14" r="3.2" fill="#FFFFFF" />
          </g>
        )}

        {/* Arcane Runes Ring */}
        {def.pattern === 'arcane_runes' && (
          <g className={animated ? 'holo-frame-spin-reverse' : ''} opacity="0.9">
            <circle
              cx="100"
              cy="100"
              r="91"
              fill="none"
              stroke={accentPaint}
              strokeWidth="1.8"
              strokeDasharray="10 6 2 6"
            />
            {[0, 45, 90, 135, 180, 225, 270, 315].map((deg) => {
              const rad = (deg * Math.PI) / 180;
              const x = 100 + 91 * Math.cos(rad);
              const y = 100 + 91 * Math.sin(rad);
              return (
                <rect
                  key={deg}
                  x={x - 3}
                  y={y - 3}
                  width="6"
                  height="6"
                  transform={`rotate(${deg + 45} ${x} ${y})`}
                  fill={deg % 90 === 0 ? primary : secondary}
                />
              );
            })}
          </g>
        )}

        {/* Celestial Halo Orbits */}
        {def.pattern === 'celestial_halo' && (
          <g className={animated ? 'holo-frame-spin-reverse' : ''}>
            <ellipse
              cx="100"
              cy="100"
              rx="96"
              ry="38"
              transform="rotate(-24 100 100)"
              fill="none"
              stroke={accentPaint}
              strokeWidth="2.2"
              opacity="0.72"
            />
            <circle cx="187" cy="64" r="5" fill="#FFFFFF" />
            <circle cx="13" cy="136" r="4" fill={primary} />
          </g>
        )}

        {/* Avatar Backdrop + Portrait Clip */}
        <path d={clipPathD} fill={`url(#bg_${uid})`} />

        <g clipPath={`url(#clip_${uid})`}>
          {avatarUrl && !imgError ? (
            <image
              href={avatarUrl}
              x="22"
              y="22"
              width="156"
              height="156"
              preserveAspectRatio="xMidYMid slice"
              onError={() => setImgError(true)}
            />
          ) : (
            <g>
              <circle cx="100" cy="86" r="24" fill={primary} opacity="0.28" />
              <path
                d="M 52 168 Q 100 118 148 168"
                fill={secondary}
                opacity="0.28"
              />
              <text
                x="100"
                y="112"
                textAnchor="middle"
                fill="#FFFFFF"
                fontSize="52"
                fontWeight="800"
                fontFamily="Kanit, Inter, sans-serif"
              >
                {mainIcon || initialLetter}
              </text>
            </g>
          )}
        </g>

        {/* Primary Frame Rim */}
        <path
          d={outerPath}
          fill="none"
          stroke={strokePaint}
          strokeWidth={def.category === 'Legendary' ? '7.5' : '6'}
          strokeLinejoin="round"
        />

        {/* Secondary Precision Inner Rim */}
        <path
          d={innerPath}
          fill="none"
          stroke={accentPaint}
          strokeWidth={def.pattern === 'double_ring' ? '3.2' : '2'}
          strokeDasharray={def.pattern === 'dashed_circuit' ? '14 7' : undefined}
          strokeLinejoin="round"
          opacity="0.92"
        />

        {/* Cyber Corner Brackets */}
        {(def.pattern === 'cyber_corner' || def.pattern === 'dashed_circuit') && (
          <g
            stroke={accentPaint}
            strokeWidth="3.5"
            strokeLinecap="round"
            fill="none"
            className={animated ? 'holo-frame-pulse' : ''}
          >
            <path d="M 18 46 L 18 18 L 46 18" />
            <path d="M 154 18 L 182 18 L 182 46" />
            <path d="M 18 154 L 18 182 L 46 182" />
            <path d="M 154 182 L 182 182 L 182 154" />
          </g>
        )}

        {/* Plasma Orbit Satellites */}
        {def.pattern === 'plasma_orbit' && (
          <g className={animated ? 'holo-frame-spin' : ''}>
            <circle cx="100" cy="8" r="5.5" fill={primary} stroke="#FFFFFF" strokeWidth="1.5" />
            <circle cx="100" cy="192" r="4.5" fill={secondary} stroke="#FFFFFF" strokeWidth="1.5" />
          </g>
        )}

        {/* Top Jewel Node for Non-Basic Frames */}
        {def.category !== 'Basic' && def.pattern !== 'crown_filigree' && (
          <polygon
            points="100,8 107,18 100,26 93,18"
            fill={accentPaint}
            stroke="#FFFFFF"
            strokeWidth="1.2"
          />
        )}
      </svg>

      {/* Optional Level Badge */}
      {typeof levelBadge === 'number' && size >= 44 && (
        <div
          className="absolute -bottom-1.5 -right-1.5 px-1.5 py-0.5 rounded-md text-[10px] font-mono font-extrabold leading-none border shadow-lg"
          style={{
            backgroundColor: '#080B20',
            borderColor: rankColor,
            color: rankColor,
            boxShadow: `0 0 10px ${rankColor}66`,
          }}
        >
          LV.{levelBadge}
        </div>
      )}
    </div>
  );
};
