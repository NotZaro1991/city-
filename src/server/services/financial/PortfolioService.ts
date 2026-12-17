import type { BoardTile, MatchState, PlayerState } from '../../../shared/types.ts';
import type {
  AssetValueChangeEvent,
  PortfolioBreakdown,
  PortfolioBusinessItem,
  PortfolioPropertyItem,
  PortfolioStockItem,
} from '../../../shared/financialIntelligenceTypes.ts';
import {
  BUSINESS_TEMPLATES,
  getPropertyDevelopmentInvestment,
  getTileCityDistrict,
  PROPERTY_RENT_LEVEL_MULTIPLIERS,
} from '../../../shared/gameCatalog.ts';
import { EconomyService } from '../EconomyService.ts';

export interface CanonicalBalanceComponents {
  availableCash: number;
  escrowLockedCash: number;
  depositBalance: number;
  propertyValue: number;
  businessValue: number;
  stockValue: number;
  corporateEquityValue: number;
  totalAssets: number;
  totalLiabilities: number;
  netWorth: number;
}

/**
 * PortfolioService (Single Source of Truth for Asset Valuations & Portfolio Breakdown)
 * Eliminates duplicate valuation formulas across gameEngine, analyticsEngine, and UI.
 * Includes escrowLockedCash so player netWorth never glitches during sealed-bid auctions.
 */
export class PortfolioService {
  static hasGroupMonopoly(state: MatchState, tile: BoardTile, ownerId: string): boolean {
    const groupPeers = tile.propertyGroup
      ? state.tiles.filter((t) => t.tileType === 'property' && t.propertyGroup === tile.propertyGroup)
      : state.tiles.filter((t) => t.tileType === 'property' && t.district === tile.district);
    return groupPeers.length > 0 && groupPeers.every((t) => t.ownerId === ownerId);
  }

  static getTileCanonicalValuation(tile: BoardTile): number {
    const devBonus = tile.developmentLevel * tile.purchasePrice * 0.42;
    const rawVal = tile.marketValue + devBonus;
    return Math.round(tile.isMortgaged ? rawVal * 0.5 : rawVal);
  }

  static getBusinessCanonicalValuation(templateId: string, level: number): number {
    const tpl = BUSINESS_TEMPLATES.find((x) => x.id === templateId);
    const base = tpl ? tpl.setupCost : 120_000;
    return Math.round(base * (0.85 + level * 0.35));
  }

  static computeBalanceComponents(state: MatchState, player: PlayerState): CanonicalBalanceComponents {
    const availableCash = Math.round(Number.isFinite(player.cash) ? player.cash : 0);
    const escrowLockedCash = Math.round(
      Number.isFinite(player.escrowLockedCash ?? 0) ? Math.max(0, player.escrowLockedCash ?? 0) : 0
    );
    const depositBalance = Math.round(
      Number.isFinite(player.depositBalance) ? Math.max(0, player.depositBalance) : 0
    );

    let propertyValue = 0;
    for (const tile of state.tiles) {
      if (tile.tileType === 'property' && tile.ownerId === player.id) {
        propertyValue += this.getTileCanonicalValuation(tile);
      }
    }

    let businessValue = 0;
    for (const biz of state.businesses) {
      if (biz.ownerId === player.id) {
        businessValue += this.getBusinessCanonicalValuation(biz.templateId, biz.level);
      }
    }

    let stockValue = 0;
    for (const holding of Object.values(player.holdings)) {
      if (holding.shares <= 0) continue;
      const comp = state.stocks.find((s) => s.id === holding.companyId);
      if (comp) {
        stockValue += Math.round(holding.shares * comp.price);
      }
    }

    let corporateEquityValue = 0;
    if (Array.isArray(state.corporations)) {
      for (const corp of state.corporations) {
        // Only count non-controlling equity stakes so owned businesses are never double-counted
        if (corp.ownerId !== player.id) {
          const shares = corp.shareholders[player.id] || 0;
          if (shares > 0) {
            corporateEquityValue += Math.round(shares * corp.sharePrice);
          }
        }
      }
    }

    const totalLiabilities = Math.round(
      player.loans.reduce(
        (sum, loan) => sum + (Number.isFinite(loan.remainingBalance) ? Math.max(0, loan.remainingBalance) : 0),
        0
      )
    );

    const totalAssets =
      availableCash +
      escrowLockedCash +
      depositBalance +
      propertyValue +
      businessValue +
      stockValue +
      corporateEquityValue;

    const netWorth = Math.round(totalAssets - totalLiabilities);

    return {
      availableCash,
      escrowLockedCash,
      depositBalance,
      propertyValue,
      businessValue,
      stockValue,
      corporateEquityValue,
      totalAssets,
      totalLiabilities,
      netWorth,
    };
  }

  static analyzePortfolio(
    state: MatchState,
    player: PlayerState,
    components?: CanonicalBalanceComponents
  ): PortfolioBreakdown {
    const c = components ?? this.computeBalanceComponents(state, player);
    const econBonuses = EconomyService.getCombinedPlayerBonuses(player);
    const taxMultiplier = player.taxHolidayRounds > 0 ? 0 : econBonuses.taxPayableMultiplier;
    const significantValueChanges: AssetValueChangeEvent[] = [];

    // 1. Properties
    const econMult = Math.max(0.78, Math.min(1.45, 0.85 + state.economy.gdpGrowth * 4 + state.economy.inflation));
    const properties: PortfolioPropertyItem[] = [];
    for (const tile of state.tiles) {
      if (tile.tileType !== 'property' || tile.ownerId !== player.id) continue;
      let synergyMultiplier = 1.0;
      if (tile.propertyGroup) {
        const groupTiles = state.tiles.filter((t) => t.tileType === 'property' && t.propertyGroup === tile.propertyGroup);
        const ownedInGroup = groupTiles.filter((t) => t.ownerId === player.id && !t.isMortgaged).length;
        if (groupTiles.length > 0 && ownedInGroup === groupTiles.length) {
          synergyMultiplier = 1.35;
        } else if (ownedInGroup >= 2) {
          synergyMultiplier = 1.15;
        }
      } else {
        const districtPeers = state.tiles.filter(
          (t) => t.district === tile.district && t.tileType === 'property' && t.ownerId === player.id && !t.isMortgaged
        ).length;
        synergyMultiplier = districtPeers >= 3 ? 1.45 : districtPeers === 2 ? 1.2 : 1.0;
      }
      const devMult = PROPERTY_RENT_LEVEL_MULTIPLIERS[Math.max(0, Math.min(5, tile.developmentLevel))] ?? 1.0;
      const bizCount = state.businesses.filter((b) => b.tileIndex === tile.index && b.ownerId === player.id).length;
      const bizMult = 1 + bizCount * 0.18;
      const authoritativeRent = tile.isMortgaged
        ? 0
        : Math.round(tile.baseRent * devMult * synergyMultiplier * bizMult * econBonuses.rentCollectionMultiplier * econMult);
      const currentValue = this.getTileCanonicalValuation(tile);
      const devInvested = getPropertyDevelopmentInvestment(tile);
      const totalInvested = Math.max(1, tile.purchasePrice + devInvested);
      const appreciationPct = Number((((currentValue - totalInvested) / totalInvested) * 100).toFixed(1));

      const estTaxPerRound = Math.round(tile.marketValue * (tile.taxRate ?? state.rules.baseTaxRate) * 0.08 * taxMultiplier);
      // Expected rent contribution per round uses the canonical 0.45 visit factor from gameCatalog
      const estNetRoundIncome = Math.round(authoritativeRent * 0.45 - estTaxPerRound);
      const netYieldPct = Number(((estNetRoundIncome / totalInvested) * 100).toFixed(2));
      const paybackRounds = estNetRoundIncome > 0 ? Number((totalInvested / estNetRoundIncome).toFixed(1)) : null;

      const underperforming = tile.isMortgaged || (tile.developmentLevel === 0 && netYieldPct < 1.2);

      properties.push({
        tileIndex: tile.index,
        name: tile.name,
        district: getTileCityDistrict(tile),
        developmentLevel: tile.developmentLevel,
        purchasePrice: tile.purchasePrice,
        totalInvested,
        currentValue,
        appreciationPct,
        authoritativeRent,
        estTaxPerRound,
        netYieldPct,
        paybackRounds,
        isMortgaged: tile.isMortgaged,
        underperforming,
      });

      // Track genuine property market value changes from priceHistory
      if (tile.priceHistory && tile.priceHistory.length >= 2) {
        const prev = tile.priceHistory[tile.priceHistory.length - 2];
        const curr = tile.priceHistory[tile.priceHistory.length - 1];
        if (prev > 0) {
          const pct = Number((((curr - prev) / prev) * 100).toFixed(1));
          if (Math.abs(pct) >= 2.5) {
            significantValueChanges.push({
              assetKey: `prop_${tile.index}`,
              assetName: tile.name,
              assetKind: 'property',
              changePct: pct,
              deltaValue: Math.round(curr - prev),
            });
          }
        }
      }
    }
    properties.sort((a, b) => b.currentValue - a.currentValue);

    // 2. Businesses
    const businesses: PortfolioBusinessItem[] = [];
    for (const biz of state.businesses) {
      if (biz.ownerId !== player.id) continue;
      const valuation = this.getBusinessCanonicalValuation(biz.templateId, biz.level);
      const lastRevenue = biz.lastReport?.revenue ?? 0;
      const lastExpenses =
        (biz.lastReport?.operatingCost ?? 0) +
        (biz.lastReport?.salary ?? 0) +
        (biz.lastReport?.rawMaterialsCost ?? 0) +
        (biz.lastReport?.utilities ?? 0) +
        (biz.lastReport?.marketing ?? 0) +
        (biz.lastReport?.maintenance ?? 0) +
        (biz.lastReport?.tax ?? 0);
      const lastNetProfit = biz.lastReport?.netProfit ?? 0;
      const marginPct = lastRevenue > 0 ? Number(((lastNetProfit / lastRevenue) * 100).toFixed(1)) : null;
      const underperforming = (biz.lastReport?.round ?? 0) > 0 && (lastNetProfit <= 0 || biz.maintenanceHealth < 55);

      const linkedCorp = state.corporations?.find((corp) => corp.businessId === biz.id);
      businesses.push({
        businessId: biz.id,
        name: biz.name,
        category: biz.category,
        tileIndex: biz.tileIndex,
        level: biz.level,
        branches: linkedCorp?.branches ?? 1,
        valuation,
        lastRevenue,
        lastExpenses,
        lastNetProfit,
        marginPct,
        underperforming,
      });
    }
    businesses.sort((a, b) => b.valuation - a.valuation);

    // 3. Stocks
    const stocks: PortfolioStockItem[] = [];
    for (const holding of Object.values(player.holdings)) {
      if (holding.shares <= 0) continue;
      const comp = state.stocks.find((s) => s.id === holding.companyId);
      if (!comp) continue;
      const marketValue = Math.round(holding.shares * comp.price);
      const costBasis = Math.round(holding.shares * holding.avgBuyPrice);
      const unrealizedPnl = marketValue - costBasis;
      const unrealizedPnlPct = costBasis > 0 ? Number(((unrealizedPnl / costBasis) * 100).toFixed(1)) : 0;
      const majorityBonus = comp.majorityOwnerId === player.id ? 1.35 : 1.0;
      const estDividendPerRound = Math.round(
        holding.shares * comp.price * comp.dividendYield * 0.5 * majorityBonus * econBonuses.stockDividendMultiplier
      );
      const priceChangePct =
        comp.prevPrice > 0 ? Number((((comp.price - comp.prevPrice) / comp.prevPrice) * 100).toFixed(1)) : 0;

      stocks.push({
        companyId: comp.id,
        symbol: comp.symbol,
        name: comp.name,
        shares: holding.shares,
        avgCost: Math.round(holding.avgBuyPrice),
        currentPrice: comp.price,
        marketValue,
        unrealizedPnl,
        unrealizedPnlPct,
        estDividendPerRound,
        priceChangePct,
      });

      if (Math.abs(priceChangePct) >= 5.0) {
        significantValueChanges.push({
          assetKey: `stock_${comp.id}`,
          assetName: `${comp.symbol} (${comp.name})`,
          assetKind: 'stock',
          changePct: priceChangePct,
          deltaValue: Math.round((comp.price - comp.prevPrice) * holding.shares),
        });
      }
    }
    stocks.sort((a, b) => b.marketValue - a.marketValue);

    // 4. Allocation % (strictly against positive totalAssets)
    const denom = Math.max(1, c.totalAssets);
    const cashGroup = Math.max(0, c.availableCash) + c.escrowLockedCash + c.depositBalance;
    const stocksGroup = c.stockValue + c.corporateEquityValue;
    const allocationPct = {
      cashAndDeposits: Number(((cashGroup / denom) * 100).toFixed(1)),
      properties: Number(((c.propertyValue / denom) * 100).toFixed(1)),
      businesses: Number(((c.businessValue / denom) * 100).toFixed(1)),
      stocksAndEquity: Number(((stocksGroup / denom) * 100).toFixed(1)),
    };

    // 5. Single-asset concentration (excluding cash)
    let largestVal = 0;
    let largestAssetName: string | null = null;
    for (const p of properties) {
      if (p.currentValue > largestVal) {
        largestVal = p.currentValue;
        largestAssetName = p.name;
      }
    }
    for (const b of businesses) {
      if (b.valuation > largestVal) {
        largestVal = b.valuation;
        largestAssetName = b.name;
      }
    }
    for (const s of stocks) {
      if (s.marketValue > largestVal) {
        largestVal = s.marketValue;
        largestAssetName = `${s.symbol} (${s.name})`;
      }
    }

    const largestSingleAssetSharePct =
      c.totalAssets > 0 && largestVal > 0 ? Number(((largestVal / c.totalAssets) * 100).toFixed(1)) : 0;

    significantValueChanges.sort((a, b) => Math.abs(b.changePct) - Math.abs(a.changePct));

    return {
      properties,
      businesses,
      stocks,
      allocationPct,
      largestSingleAssetSharePct,
      largestAssetName,
      significantValueChanges: significantValueChanges.slice(0, 6),
    };
  }
}
