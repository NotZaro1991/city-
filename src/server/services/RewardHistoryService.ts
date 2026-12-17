import type {
  DynamicAuctionResultRecord,
  LuckyEventResultRecord,
} from '../../shared/luckyAuctionCatalog.ts';
import type { MatchState } from '../../shared/types.ts';

/**
 * Server-Authoritative Reward & Auction History Service
 * Maintains bounded, auditable history logs for Lucky Events and Dynamic Auctions.
 */
export const RewardHistoryService = {
  recordLuckyReward(state: MatchState, record: LuckyEventResultRecord): void {
    if (!Array.isArray(state.luckyRewardHistory)) {
      state.luckyRewardHistory = [];
    }
    // Idempotency guard on record ID
    if (state.luckyRewardHistory.some((r) => r.id === record.id || r.promptId === record.promptId)) {
      return;
    }
    state.luckyRewardHistory.unshift(record);
    if (state.luckyRewardHistory.length > 60) {
      state.luckyRewardHistory.length = 60;
    }
    state.lastLuckyEventResult = record;
  },

  recordDynamicAuction(state: MatchState, record: DynamicAuctionResultRecord): void {
    if (!Array.isArray(state.dynamicAuctionHistory)) {
      state.dynamicAuctionHistory = [];
    }
    if (state.dynamicAuctionHistory.some((r) => r.id === record.id)) {
      return;
    }
    state.dynamicAuctionHistory.unshift(record);
    if (state.dynamicAuctionHistory.length > 30) {
      state.dynamicAuctionHistory.length = 30;
    }
  },
};
