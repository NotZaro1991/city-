import {
  DYNAMIC_AUCTION_MAX_BID,
  DYNAMIC_AUCTION_MIN_BID,
  type AuctionBotPersonality,
  type SpecialAuctionItemDef,
} from '../../shared/luckyAuctionCatalog.ts';
import type { MatchState, PlayerState } from '../../shared/types.ts';
import { RNGService } from './RNGService.ts';

const BOT_PERSONALITIES: AuctionBotPersonality[] = [
  'aggressive_whale',
  'value_analyst',
  'stealth_sniper',
  'conservative_banker',
  'vip_collector',
];

/**
 * Fair, Non-Cheating AI Auction BOT Engine
 * - Each BOT has an independent personality & budget ceiling.
 * - Analyzes item value relative to its OWN board holdings/cash ONLY.
 * - NEVER reads, inspects, or reacts to human players' hidden sealed bids.
 */
export const AuctionBotAI = {
  assignPersonality(botIndex: number): AuctionBotPersonality {
    return BOT_PERSONALITIES[Math.abs(botIndex) % BOT_PERSONALITIES.length];
  },

  /** Compute a sealed bid strictly within BOT's cash & personality budget (returns 0 to pass) */
  decideSealedBid(
    state: MatchState,
    bot: PlayerState,
    item: SpecialAuctionItemDef,
    personality: AuctionBotPersonality
  ): number {
    if (bot.isBankrupt || bot.cash < 25_000) return 0;

    // 1. Strict reserve so BOT never bankrupts itself in auction
    const cashReserveRatio =
      personality === 'aggressive_whale'
        ? 0.22
        : personality === 'conservative_banker'
          ? 0.55
          : personality === 'vip_collector'
            ? 0.30
            : 0.38;

    const maxDisposableBudget = Math.max(
      0,
      Math.min(DYNAMIC_AUCTION_MAX_BID, Math.floor(bot.cash * (1 - cashReserveRatio)))
    );
    if (maxDisposableBudget < 10_000) return 0;

    // 2. Analyze strategic value for THIS BOT based only on public board state & own holdings
    const ownedProps = state.tiles.filter((t) => t.ownerId === bot.id && t.tileType === 'property').length;
    const ownedBiz = state.businesses.filter((b) => b.ownerId === bot.id).length;
    const stockShares = Object.values(bot.holdings || {}).reduce((acc, h) => acc + (h.shares || 0), 0);

    let synergyMult = 1.0;
    if (item.statusType === 'RENT_BOOST') {
      synergyMult = ownedProps >= 4 ? 1.24 : ownedProps >= 2 ? 1.05 : 0.72;
    } else if (item.statusType === 'GOLD_BOOST') {
      synergyMult = ownedBiz >= 2 ? 1.22 : 1.02;
    } else if (item.statusType === 'STOCK_MASTER') {
      synergyMult = stockShares >= 120 ? 1.26 : 0.88;
    } else if (item.statusType === 'TAX_FREE') {
      synergyMult = bot.netWorth >= 2_500_000 ? 1.2 : 0.92;
    } else if (item.statusType === 'VIP_LUCKY') {
      synergyMult = 1.12;
    } else if (item.statusType === 'BUSINESS_SHIELD') {
      synergyMult = ownedBiz >= 1 ? 1.1 : 0.85;
    }

    // 3. Personality bidding multiplier
    const personalityMult =
      personality === 'aggressive_whale'
        ? 1.18
        : personality === 'vip_collector'
          ? item.rarity === 'legendary' || item.rarity === 'mythic'
            ? 1.25
            : 0.9
          : personality === 'stealth_sniper'
            ? 1.06
            : personality === 'value_analyst'
              ? 0.96
              : 0.78;

    // Cryptographic valuation jitter (+/- 14%) so BOTs feel lifelike and unpredictable
    const jitter = 0.86 + RNGService.randomFloat() * 0.28;
    const targetBid = Math.round((item.baseValuation * synergyMult * personalityMult * jitter) / 1000) * 1000;

    // Conservative bots may pass if item isn't worth it to them
    if (targetBid < item.baseValuation * 0.45 && personality === 'conservative_banker') {
      return 0;
    }

    const finalBid = Math.max(
      DYNAMIC_AUCTION_MIN_BID,
      Math.min(DYNAMIC_AUCTION_MAX_BID, maxDisposableBudget, Math.min(bot.cash, targetBid))
    );

    // Ensure non-zero affordable bid
    return finalBid <= bot.cash ? finalBid : 0;
  },
};
