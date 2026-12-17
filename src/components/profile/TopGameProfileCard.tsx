import React from 'react';
import {
  computeLevelProgressFromExp,
  getRankTierForLevel,
  PLAYER_TITLES_40,
  PROFILE_FRAMES_30,
  RARITY_META,
  type PlayerIdentityProfile,
  type PlayerPublicIdentityBadge,
  type ProfileFrameCustomization,
} from '../../shared/profileCatalog.ts';
import { HolographicFrameRenderer } from './HolographicFrameRenderer.tsx';

interface TopGameProfileCardProps {
  profile: PlayerIdentityProfile | null;
  badge: PlayerPublicIdentityBadge | null;
  fallbackName: string;
  compact?: boolean;
  onClick: () => void;
}

const DEFAULT_FRAME_CONFIG: ProfileFrameCustomization = {
  frameId: PROFILE_FRAMES_30[0].id,
  primaryColor: PROFILE_FRAMES_30[0].defaultPrimary,
  secondaryColor: PROFILE_FRAMES_30[0].defaultSecondary,
  useGradient: true,
  glowEnabled: true,
  glowIntensity: 75,
  animated: true,
  animationSpeed: 1,
};

/**
 * Illuminated AAA Player Profile Showcase mounted in the top game bar.
 * Displays live 2.5D AI Avatar, animated glowing Holographic Frame, Display Name,
 * Equipped Title, Rank, Level, and EXP bar without crowding or clipping Thai text.
 */
export const TopGameProfileCard: React.FC<TopGameProfileCardProps> = ({
  profile,
  badge,
  fallbackName,
  compact = false,
  onClick,
}) => {
  const displayName = profile?.displayName || badge?.displayName || fallbackName || 'เจ้าสัว';
  const avatarUrl = profile?.selectedAvatarUrl ?? badge?.avatarUrl ?? null;
  const frameConfig = profile?.frameConfig || badge?.frameConfig || DEFAULT_FRAME_CONFIG;
  const mainIcon = profile?.mainIcon || badge?.mainIcon || '👑';

  const expInfo = profile ? computeLevelProgressFromExp(profile.exp) : null;
  const level = expInfo?.level ?? badge?.level ?? 1;
  const rank = expInfo?.rank ?? getRankTierForLevel(level);
  const rankColor = badge?.rankColor || rank.color;
  const rankIcon = badge?.rankIcon || rank.icon;
  const rankNameTh = badge?.rankNameTh || rank.nameTh;

  const titleDef =
    PLAYER_TITLES_40.find((t) => t.id === (profile?.equippedTitleId || badge?.titleId)) ||
    PLAYER_TITLES_40[0];
  const titleNameTh = badge?.titleNameTh || titleDef.nameTh;
  const rarityColor = RARITY_META[badge?.titleRarity || titleDef.rarity]?.color || '#E5C158';
  const accentColor = frameConfig.primaryColor || profile?.neonColor || '#00F5FF';
  const secondaryColor = frameConfig.secondaryColor || rankColor;
  const expPct = expInfo?.progressPct ?? 0;

  return (
    <button
      type="button"
      onClick={onClick}
      title={`เปิดศูนย์โปรไฟล์เจ้าสัว · ${displayName} (${rankNameTh} · LV.${level})`}
      style={{
        borderColor: `${accentColor}66`,
        boxShadow: `0 0 18px ${accentColor}26, inset 0 1px 0 rgba(255,255,255,0.08)`,
      }}
      className={`group relative flex items-center gap-2.5 rounded-xl bg-gradient-to-r from-[#0C1730] via-[#101F3E] to-[#0A1328] border hover:brightness-110 transition-all duration-200 cursor-pointer text-left overflow-hidden shrink-0 ${
        compact ? 'pl-1.5 pr-2.5 py-1 max-w-[205px]' : 'pl-1.5 pr-3 py-1 max-w-[248px]'
      }`}
    >
      {/* Subtle Ambient Spotlight Behind Portrait */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -left-3 top-1/2 -translate-y-1/2 w-16 h-16 rounded-full opacity-25 group-hover:opacity-45 transition-opacity blur-xl"
        style={{
          background: `radial-gradient(circle, ${accentColor} 0%, ${secondaryColor} 55%, transparent 100%)`,
        }}
      />

      {/* Illuminated Holographic Avatar Portrait + Animated Frame */}
      <div className="relative z-10 shrink-0">
        <HolographicFrameRenderer
          frameConfig={frameConfig}
          avatarUrl={avatarUrl}
          displayName={displayName}
          mainIcon={mainIcon}
          size={compact ? 38 : 44}
          levelBadge={compact ? undefined : level}
          rankColor={rankColor}
        />
      </div>

      {/* Crisp Thai-Safe Identity Stack */}
      <div className="relative z-10 min-w-0 flex-1 py-0.5">
        <div className="flex items-center gap-1.5 min-w-0">
          <span className="text-xs shrink-0 leading-none" aria-hidden="true">
            {rankIcon}
          </span>
          <span className="text-[13px] font-bold text-white leading-snug truncate group-hover:text-[#FDE68A] transition-colors">
            {displayName}
          </span>
        </div>

        <div className="flex items-center gap-1.5 mt-0.5 min-w-0">
          <span
            className="text-[11px] font-semibold leading-snug truncate"
            style={{ color: rarityColor }}
          >
            {titleNameTh}
          </span>
          <span className="text-[10px] font-mono tabular-nums font-bold text-slate-300 shrink-0">
            LV.{level}
          </span>
        </div>

        {/* Sleek EXP Progress Hairline */}
        {!compact && (
          <div className="mt-1 h-[3px] w-full rounded-full bg-slate-800/90 overflow-hidden">
            <div
              className="h-full rounded-full transition-all duration-300"
              style={{
                width: `${Math.max(4, expPct)}%`,
                background: `linear-gradient(90deg, ${accentColor}, ${secondaryColor})`,
              }}
            />
          </div>
        )}
      </div>
    </button>
  );
};
