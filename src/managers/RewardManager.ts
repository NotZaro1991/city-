import type { NeonRewardRecord, PlayerNeonProfile } from '../shared/neonCatalog';

// ==========================================
// 8. RewardManager — Player Rewards Ledger, EXP Leveling & Summary
// ==========================================
export interface RewardSummary {
  level: number;
  expIntoLevel: number;
  expForNextLevel: number;
  progressPct: number;
  totalCoins: number;
  bonusCards: number;
  collectibles: number;
  unlockedDiceCount: number;
  pendingCashBonus: number;
  recentRewards: NeonRewardRecord[];
}

export class RewardManager {
  static computeLevelFromExp(exp: number): {
    level: number;
    expIntoLevel: number;
    expForNextLevel: number;
    progressPct: number;
  } {
    const safeExp = Math.max(0, Math.floor(exp));
    const perLevel = 500;
    const level = Math.floor(safeExp / perLevel) + 1;
    const expIntoLevel = safeExp % perLevel;
    return {
      level,
      expIntoLevel,
      expForNextLevel: perLevel,
      progressPct: Math.min(100, Math.round((expIntoLevel / perLevel) * 100)),
    };
  }

  static summarize(profile: PlayerNeonProfile | null): RewardSummary {
    const exp = profile?.neonExp ?? 0;
    const lv = this.computeLevelFromExp(exp);
    return {
      ...lv,
      totalCoins: profile?.neonCoins ?? 0,
      bonusCards: profile?.bonusCardsCount ?? 0,
      collectibles: profile?.collectiblesCount ?? 0,
      unlockedDiceCount: profile?.unlockedDiceIds?.length ?? 4,
      pendingCashBonus: profile?.pendingInGameCashBonus ?? 0,
      recentRewards: profile?.rewardHistory ?? [],
    };
  }

  static getKindBadgeTh(kind: NeonRewardRecord['rewardKind']): string {
    switch (kind) {
      case 'cash':
        return 'เงินสด';
      case 'exp':
        return 'โบนัส EXP';
      case 'fashion_coins':
        return 'เหรียญแฟชั่น';
      case 'dice_unlock':
        return 'ลูกเต๋า 3D';
      case 'bonus_card':
        return 'การ์ดโบนัส';
      case 'collectible':
        return 'ของสะสม VIP';
      default:
        return 'รางวัล';
    }
  }
}
