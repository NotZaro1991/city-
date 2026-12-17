import { v4 as uuidv4 } from 'uuid';
import {
  SPECIAL_STATUS_META,
  type ActiveSpecialStatus,
  type SpecialStatusType,
} from '../../shared/luckyAuctionCatalog.ts';
import type { MatchState, PlayerState } from '../../shared/types.ts';

/**
 * Server-Authoritative Special Status Service
 * Manages 6 Special Buffs (5-10 round countdowns, automatic round decrement & expiration).
 */
export const SpecialStatusService = {
  ensureList(player: PlayerState): ActiveSpecialStatus[] {
    if (!Array.isArray(player.specialStatuses)) {
      player.specialStatuses = [];
    }
    return player.specialStatuses;
  },

  applyStatus(
    player: PlayerState,
    type: SpecialStatusType,
    durationRounds: number,
    magnitudePct: number,
    sourceName: string
  ): ActiveSpecialStatus {
    const list = this.ensureList(player);
    const meta = SPECIAL_STATUS_META[type];
    const safeRounds = Math.max(1, Math.min(10, Math.round(durationRounds)));
    const safeMag = Math.max(1, Math.min(100, Math.round(magnitudePct)));

    // Sync legacy shortcuts so existing UI/engine stays 100% consistent
    if (type === 'TAX_FREE' && safeMag >= 100) {
      player.taxHolidayRounds = Math.max(player.taxHolidayRounds, safeRounds);
    }
    if (type === 'RENT_BOOST') {
      player.rentBoostRounds = Math.max(player.rentBoostRounds, safeRounds);
    }

    const existing = list.find((s) => s.type === type);
    if (existing) {
      existing.remainingRounds = Math.min(10, Math.max(existing.remainingRounds, safeRounds));
      existing.totalRounds = Math.max(existing.totalRounds, existing.remainingRounds);
      existing.magnitudePct = Math.max(existing.magnitudePct, safeMag);
      existing.sourceName = sourceName;
      existing.appliedAt = Date.now();
      return existing;
    }

    const created: ActiveSpecialStatus = {
      id: `st_${uuidv4().slice(0, 8)}`,
      type,
      labelTh: meta.labelTh,
      labelEn: meta.labelEn,
      icon: meta.icon,
      color: meta.color,
      magnitudePct: safeMag,
      remainingRounds: safeRounds,
      totalRounds: safeRounds,
      sourceName,
      appliedAt: Date.now(),
    };
    list.push(created);
    return created;
  },

  getStatus(player: PlayerState, type: SpecialStatusType): ActiveSpecialStatus | null {
    const list = this.ensureList(player);
    return list.find((s) => s.type === type && s.remainingRounds > 0) || null;
  },

  hasStatus(player: PlayerState, type: SpecialStatusType): boolean {
    return this.getStatus(player, type) !== null;
  },

  /** Decrement round countdowns for all players and auto-expire statuses reaching 0 */
  tickRoundForMatch(state: MatchState): { playerName: string; expiredLabel: string }[] {
    const expiredEvents: { playerName: string; expiredLabel: string }[] = [];
    for (const player of state.players) {
      if (!Array.isArray(player.specialStatuses) || player.specialStatuses.length === 0) continue;
      const kept: ActiveSpecialStatus[] = [];
      for (const st of player.specialStatuses) {
        st.remainingRounds -= 1;
        if (st.remainingRounds > 0) {
          kept.push(st);
        } else {
          expiredEvents.push({ playerName: player.name, expiredLabel: st.labelTh });
        }
      }
      player.specialStatuses = kept;
    }
    return expiredEvents;
  },

  /** Consolidated competitive modifiers derived from active special statuses */
  getGameplayModifiers(player: PlayerState): {
    goldBoostPct: number;
    taxReductionPct: number;
    isFullTaxFree: boolean;
    rentBoostPct: number;
    vipLuckyPct: number;
    stockDiscountPct: number;
    stockDividendBoostPct: number;
    hasBusinessShield: boolean;
  } {
    const gold = this.getStatus(player, 'GOLD_BOOST');
    const tax = this.getStatus(player, 'TAX_FREE');
    const rent = this.getStatus(player, 'RENT_BOOST');
    const vip = this.getStatus(player, 'VIP_LUCKY');
    const stock = this.getStatus(player, 'STOCK_MASTER');
    const shield = this.getStatus(player, 'BUSINESS_SHIELD');

    return {
      goldBoostPct: gold ? Math.min(20, gold.magnitudePct) : 0,
      taxReductionPct: tax ? Math.min(100, tax.magnitudePct) : 0,
      isFullTaxFree: Boolean(tax && tax.magnitudePct >= 100),
      rentBoostPct: rent ? Math.min(35, rent.magnitudePct) : 0,
      vipLuckyPct: vip ? Math.min(25, vip.magnitudePct) : 0,
      stockDiscountPct: stock ? Math.min(12, Math.round(stock.magnitudePct * 0.5)) : 0,
      stockDividendBoostPct: stock ? Math.min(25, stock.magnitudePct) : 0,
      hasBusinessShield: Boolean(shield),
    };
  },
};
