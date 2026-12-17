import { getEffectiveTitleBonuses } from '../../shared/profileCatalog.ts';
import type { PlayerState } from '../../shared/types.ts';
import { SpecialStatusService } from './SpecialStatusService.ts';

/**
 * Server-Authoritative Economy Balance Service
 * Combines Equipped Title bonuses (capped) + Timed Special Statuses (capped)
 * to prevent runaway stacking and client-side bonus manipulation.
 */
export const EconomyService = {
  getCombinedPlayerBonuses(player: PlayerState): {
    goldEarningMultiplier: number; // max 1.25x
    stockPurchaseMultiplier: number; // min 0.85x (max 15% total discount)
    stockDividendMultiplier: number; // max 1.25x
    rentCollectionMultiplier: number; // max 1.45x
    taxPayableMultiplier: number; // 0.0 when full tax free, else 0.70..1.0
    diceDoubleRelativeBonusPct: number; // capped at 30% relative
    luckyEntryFeeMultiplier: number; // 0.85x when VIP_LUCKY active
    expBonusPct: number; // capped at 5%
    hasBusinessShield: boolean;
  } {
    const titleBonuses = getEffectiveTitleBonuses(player.equippedTitleId);
    const statusMods = SpecialStatusService.getGameplayModifiers(player);

    const totalGoldPct = Math.min(25, titleBonuses.goldEarningBonusPct + statusMods.goldBoostPct);
    const totalStockDiscountPct = Math.min(15, titleBonuses.stockDiscountPct + statusMods.stockDiscountPct);
    const totalDiceDoublePct = Math.min(30, titleBonuses.diceDoubleRelativePct + Math.round(statusMods.vipLuckyPct * 0.5));
    const rentBoostPct = Math.min(45, statusMods.rentBoostPct + (player.rentBoostRounds > 0 && statusMods.rentBoostPct === 0 ? 35 : 0));

    const taxPayableMultiplier =
      statusMods.isFullTaxFree || player.taxHolidayRounds > 0
        ? 0
        : Math.max(0.7, 1 - statusMods.taxReductionPct / 100);

    return {
      goldEarningMultiplier: 1 + totalGoldPct / 100,
      stockPurchaseMultiplier: 1 - totalStockDiscountPct / 100,
      stockDividendMultiplier: 1 + statusMods.stockDividendBoostPct / 100,
      rentCollectionMultiplier: 1 + rentBoostPct / 100,
      taxPayableMultiplier,
      diceDoubleRelativeBonusPct: totalDiceDoublePct,
      luckyEntryFeeMultiplier: statusMods.vipLuckyPct > 0 ? 0.85 : 1.0,
      expBonusPct: titleBonuses.expBonusPct,
      hasBusinessShield: statusMods.hasBusinessShield,
    };
  },
};
