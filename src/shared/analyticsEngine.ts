import {
  BUSINESS_TEMPLATES,
  DEFAULT_SHAREHOLDING_THRESHOLDS,
  getPropertyDevelopmentInvestment,
  getTileCityDistrict,
  MEGA_CITY_DISTRICT_ORDER,
  MEGA_CITY_DISTRICTS,
  PROPERTY_RENT_LEVEL_MULTIPLIERS,
} from './gameCatalog.ts';
import type {
  BoardTile,
  BusinessInstance,
  CityDistrictId,
  ControlTier,
  CorporateEntity,
  EmpireHistoryPoint,
  MatchState,
  PlayerState,
  ShareholdingThresholdsConfig,
} from './types.ts';

export interface EmpireOverviewMetrics {
  totalAssets: number;
  totalLiabilities: number;
  netWorth: number;
  availableCash: number;
  depositBalance: number;
  propertyValue: number;
  businessValue: number;
  stockValue: number;
  corporateEquityValue: number;
  totalRevenue: number;
  totalExpenses: number;
  netProfit: number;
  estIncomePerRound: number;
  ownedPropertiesCount: number;
  ownedBusinessesCount: number;
  corporateHoldingsCount: number;
  marketRank: number;
  totalActivePlayers: number;
  marketSharePct: number;
  history: EmpireHistoryPoint[];
}

export interface FinancialHealthReport {
  cashReserves: number;
  liquidityRatio: number; // cash / max(1, monthly obligations)
  debtToAssetRatio: number;
  debtServicePerRound: number;
  estNetCashFlowPerRound: number;
  profitMarginPct: number;
  creditScore: number;
  riskRating: 'low' | 'moderate' | 'elevated' | 'critical';
  riskSummaryTh: string;
  riskSummaryEn: string;
}

export interface AssetPerformanceRow {
  tileIndex: number;
  tileName: string;
  cityDistrict: CityDistrictId;
  developmentLevel: number;
  purchasePrice: number;
  totalInvested: number;
  currentMarketValue: number;
  appreciationPct: number;
  estRentPerRound: number;
  estExpensesPerRound: number;
  netOperatingIncome: number;
  roiPct: number;
  paybackRounds: number;
  isMortgaged: boolean;
  underperforming: boolean;
}

export interface BusinessPerformanceRow {
  businessId: string;
  corporateId: string | null;
  name: string;
  category: BusinessInstance['category'];
  tileIndex: number;
  level: number;
  branches: number;
  revenue: number;
  expenses: number;
  netProfit: number;
  marginPct: number;
  efficiencyScore: number;
  marketShare: number;
  valuation: number;
  underperforming: boolean;
}

/**
 * Strictly public observable competitor data — never leaks hidden/private fields.
 */
export interface PublicCompetitorIntel {
  playerId: string;
  playerName: string;
  color: string;
  isAI: boolean;
  isBankrupt: boolean;
  netWorth: number;
  marketRank: number;
  ownedPropertiesCount: number;
  ownedBusinessesCount: number;
  controlledCorporationsCount: number;
  publicMarketSharePct: number;
  takeoverDealsCount: number;
  dominantDistrict: CityDistrictId | null;
  competitiveAdvantageTh: string;
  competitiveAdvantageEn: string;
}

export interface MarketIntelligenceReport {
  economyState: MatchState['economy']['state'];
  gdpGrowthPct: number;
  inflationPct: number;
  interestRatePct: number;
  consumerConfidence: number;
  supplyDemandIndex: number;
  topSector: { category: string; multiplier: number };
  weakestSector: { category: string; multiplier: number };
  avgAvailableLandPrice: number;
  availablePropertiesCount: number;
  stockMomentumPct: number;
  districtAvgValues: { district: CityDistrictId; avgPrice: number; ownedPct: number; count: number }[];
  opportunitiesTh: string[];
  opportunitiesEn: string[];
  risksTh: string[];
  risksEn: string[];
}

export interface StrategicRecommendation {
  id: string;
  category:
    | 'expand_business'
    | 'acquire_property'
    | 'sell_underperforming'
    | 'refinance_debt'
    | 'diversify_portfolio'
    | 'purchase_shares'
    | 'evaluate_takeover'
    | 'preserve_cash';
  priority: number; // higher = show first
  titleTh: string;
  titleEn: string;
  rationaleTh: string;
  rationaleEn: string;
  supportingMetrics: { labelTh: string; labelEn: string; value: string }[];
  expectedBenefitTh: string;
  expectedBenefitEn: string;
  estimatedCost: number;
  riskLevel: 'low' | 'moderate' | 'high';
  dataBasisTh: string;
  dataBasisEn: string;
  actionType: 'open_takeover' | 'open_assets' | 'open_business' | 'open_finance' | 'open_stocks' | 'open_map' | 'focus_tile';
  actionLabelTh: string;
  actionLabelEn: string;
  actionPayload?: {
    tileIndex?: number;
    companyId?: string;
    subTab?: string;
  };
}

const fmt = (n: number) => `฿${Math.round(n).toLocaleString('th-TH')}`;

export function getClientTakeoverThresholds(state: MatchState): ShareholdingThresholdsConfig {
  return {
    ...DEFAULT_SHAREHOLDING_THRESHOLDS,
    ...(state.rules.takeoverThresholds || {}),
  };
}

export function getClientShareholdingPct(corp: CorporateEntity, playerId: string): number {
  if (!corp.totalShares || corp.totalShares <= 0) return 0;
  return Number((((corp.shareholders[playerId] || 0) / corp.totalShares) * 100).toFixed(2));
}

export function getClientControlTier(pct: number, thresholds: ShareholdingThresholdsConfig): ControlTier {
  if (pct <= 0) return 'none';
  if (pct >= thresholds.fullOwnershipPct) return 'full_ownership';
  if (pct >= thresholds.strongControlMinPct) return 'strong_controlling';
  if (pct >= thresholds.controlMinPct) return 'controlling';
  if (pct >= thresholds.significantMinPct) return 'significant';
  return 'minority';
}

export function computeEmpireOverview(state: MatchState, playerId: string): EmpireOverviewMetrics {
  const player = state.players.find((p) => p.id === playerId);
  if (!player) {
    return {
      totalAssets: 0,
      totalLiabilities: 0,
      netWorth: 0,
      availableCash: 0,
      depositBalance: 0,
      propertyValue: 0,
      businessValue: 0,
      stockValue: 0,
      corporateEquityValue: 0,
      totalRevenue: 0,
      totalExpenses: 0,
      netProfit: 0,
      estIncomePerRound: 0,
      ownedPropertiesCount: 0,
      ownedBusinessesCount: 0,
      corporateHoldingsCount: 0,
      marketRank: 1,
      totalActivePlayers: state.players.length,
      marketSharePct: 0,
      history: [],
    };
  }

  const ownedProps = state.tiles.filter((t) => t.tileType === 'property' && t.ownerId === player.id);
  const ownedBiz = state.businesses.filter((b) => b.ownerId === player.id);
  const corps = state.corporations || [];

  const propertyValue = ownedProps.reduce(
    (sum, t) => sum + Math.round((t.marketValue + t.developmentLevel * t.purchasePrice * 0.42) * (t.isMortgaged ? 0.5 : 1)),
    0
  );
  const businessValue = ownedBiz.reduce((sum, b) => {
    const tpl = BUSINESS_TEMPLATES.find((x) => x.id === b.templateId);
    return sum + Math.round((tpl?.setupCost || 120_000) * (0.85 + b.level * 0.35));
  }, 0);
  const stockValue = Object.values(player.holdings).reduce((sum, h) => {
    const st = state.stocks.find((s) => s.id === h.companyId);
    return sum + (st ? h.shares * st.price : 0);
  }, 0);

  let corporateEquityValue = 0;
  let corporateHoldingsCount = 0;
  for (const c of corps) {
    const held = c.shareholders[player.id] || 0;
    if (held > 0) {
      corporateHoldingsCount += 1;
      if (c.ownerId !== player.id) {
        corporateEquityValue += held * c.sharePrice;
      }
    }
  }

  const escrowLocked = Math.max(0, Math.round(player.escrowLockedCash ?? 0));
  const totalAssets = Math.round(
    player.cash + escrowLocked + player.depositBalance + propertyValue + businessValue + stockValue + corporateEquityValue
  );
  const totalLiabilities = Math.round(player.loans.reduce((sum, l) => sum + l.remainingBalance, 0));
  const netWorth = Math.round(totalAssets - totalLiabilities);

  const myLedger = state.ledger.filter((l) => l.playerId === player.id);
  let totalRevenue = 0;
  let totalExpenses = 0;
  for (const l of myLedger) {
    if (l.type === 'starting_capital' || l.type === 'loan_disburse' || l.type === 'bank_deposit') continue;
    if (
      l.type === 'bank_withdraw' &&
      (l.description.includes('ถอนเงินจากห้องนิรภัย') || l.description.includes('ดึงเงินฝากอัตโนมัติ'))
    ) {
      continue;
    }
    if (l.amount > 0 && l.type === 'auction' && l.counterparty === 'บัญชีเอสโครว์หอประมูล') {
      totalExpenses = Math.max(0, totalExpenses - l.amount);
      continue;
    }
    if (l.amount > 0) totalRevenue += l.amount;
    else if (l.amount < 0) totalExpenses += Math.abs(l.amount);
  }
  const netProfit = totalRevenue - totalExpenses;

  const estBizProfit = ownedBiz.reduce((s, b) => {
    const tpl = BUSINESS_TEMPLATES.find((x) => x.id === b.templateId);
    const est = b.lastReport.round > 0 ? b.lastReport.netProfit : Math.round((tpl?.baseRevenue || 45_000) * 0.35);
    return s + est;
  }, 0);
  const econMult = Math.max(0.78, Math.min(1.45, 0.85 + state.economy.gdpGrowth * 4 + state.economy.inflation));
  const rentBoostMult = player.rentBoostRounds > 0 ? 1.35 : 1.0;
  const estRent = ownedProps.reduce((s, t) => {
    if (t.isMortgaged) return s;
    let synergyMultiplier = 1.0;
    if (t.propertyGroup) {
      const groupTiles = state.tiles.filter((x) => x.tileType === 'property' && x.propertyGroup === t.propertyGroup);
      const ownedInGroup = groupTiles.filter((x) => x.ownerId === player.id && !x.isMortgaged).length;
      if (groupTiles.length > 0 && ownedInGroup === groupTiles.length) synergyMultiplier = 1.35;
      else if (ownedInGroup >= 2) synergyMultiplier = 1.15;
    } else {
      const districtPeers = state.tiles.filter(
        (x) => x.district === t.district && x.tileType === 'property' && x.ownerId === player.id && !x.isMortgaged
      ).length;
      synergyMultiplier = districtPeers >= 3 ? 1.45 : districtPeers === 2 ? 1.2 : 1.0;
    }
    const devMult = PROPERTY_RENT_LEVEL_MULTIPLIERS[Math.max(0, Math.min(5, t.developmentLevel))] ?? 1.0;
    const bizCount = state.businesses.filter((b) => b.tileIndex === t.index && b.ownerId === player.id).length;
    const bizMult = 1 + bizCount * 0.18;
    const authoritativeRent = Math.round(t.baseRent * devMult * synergyMultiplier * bizMult * rentBoostMult * econMult);
    return s + Math.round(authoritativeRent * 0.45);
  }, 0);
  const estDividends = Object.values(player.holdings).reduce((s, h) => {
    if (h.shares <= 0) return s;
    const comp = state.stocks.find((st) => st.id === h.companyId);
    if (!comp) return s;
    const majorityBonus = comp.majorityOwnerId === player.id ? 1.35 : 1.0;
    return s + Math.round(h.shares * comp.price * comp.dividendYield * 0.5 * majorityBonus);
  }, 0);
  const estDepositInterest =
    player.depositBalance > 0 ? Math.round(player.depositBalance * (state.economy.interestRate * 0.55)) : 0;
  const estDebt = player.loans.reduce((s, l) => s + Math.min(l.paymentPerRound, l.remainingBalance), 0);
  const taxMult = player.taxHolidayRounds > 0 ? 0 : 1;
  const estPropertyTax = ownedProps.reduce(
    (s, t) => s + Math.round(t.marketValue * (t.taxRate ?? state.rules.baseTaxRate) * 0.08 * taxMult),
    0
  );
  const estIncomePerRound = Math.round(
    estBizProfit + estRent + estDividends + estDepositInterest - estDebt - estPropertyTax
  );

  const activePlayers = state.players.filter((p) => !p.isBankrupt);
  const ranked = [...activePlayers].sort((a, b) => b.netWorth - a.netWorth);
  const marketRank = Math.max(1, ranked.findIndex((p) => p.id === player.id) + 1);
  const totalCityWealth = Math.max(1, activePlayers.reduce((s, p) => s + Math.max(0, p.netWorth), 0));
  const marketSharePct = Number(((Math.max(0, player.netWorth) / totalCityWealth) * 100).toFixed(1));

  const savedHist = state.empireHistory?.[player.id] || [];
  const livePoint: EmpireHistoryPoint = {
    round: state.round,
    cash: Math.round(player.cash),
    totalAssets,
    totalLiabilities,
    netWorth,
    revenue: Math.round(estBizProfit + estRent + estDividends + estDepositInterest),
    expenses: Math.round(estDebt + estPropertyTax),
    netProfit: estIncomePerRound,
    propertiesCount: ownedProps.length,
    businessesCount: ownedBiz.length,
  };
  const history =
    savedHist.length > 0
      ? savedHist[savedHist.length - 1].round === state.round
        ? [...savedHist.slice(0, -1), livePoint]
        : [...savedHist, livePoint]
      : [livePoint];

  return {
    totalAssets,
    totalLiabilities,
    netWorth,
    availableCash: Math.round(player.cash),
    depositBalance: Math.round(player.depositBalance),
    propertyValue,
    businessValue,
    stockValue,
    corporateEquityValue,
    totalRevenue,
    totalExpenses,
    netProfit,
    estIncomePerRound,
    ownedPropertiesCount: ownedProps.length,
    ownedBusinessesCount: ownedBiz.length,
    corporateHoldingsCount,
    marketRank,
    totalActivePlayers: activePlayers.length,
    marketSharePct,
    history,
  };
}

export function computeFinancialHealth(state: MatchState, playerId: string): FinancialHealthReport {
  const player = state.players.find((p) => p.id === playerId);
  const empire = computeEmpireOverview(state, playerId);
  if (!player) {
    return {
      cashReserves: 0,
      liquidityRatio: 0,
      debtToAssetRatio: 0,
      debtServicePerRound: 0,
      estNetCashFlowPerRound: 0,
      profitMarginPct: 0,
      creditScore: 700,
      riskRating: 'low',
      riskSummaryTh: 'ไม่พบข้อมูลผู้เล่น',
      riskSummaryEn: 'Player data unavailable',
    };
  }

  const debtServicePerRound = player.loans.reduce((s, l) => s + Math.min(l.paymentPerRound, l.remainingBalance), 0);
  const taxMult = player.taxHolidayRounds > 0 ? 0 : 1;
  const estPropertyTax = state.tiles
    .filter((t) => t.tileType === 'property' && t.ownerId === player.id)
    .reduce((s, t) => s + Math.round(t.marketValue * (t.taxRate ?? state.rules.baseTaxRate) * 0.08 * taxMult), 0);
  const recurringObligations = debtServicePerRound + estPropertyTax;
  const debtToAssetRatio = empire.totalAssets > 0 ? empire.totalLiabilities / empire.totalAssets : 0;
  // Strictly derived from real recurring obligations (no fabricated 6.0 / 2.5 fallbacks)
  const liquidityRatio =
    recurringObligations > 0 ? Number(((player.cash + player.depositBalance) / recurringObligations).toFixed(2)) : 0;
  const profitMarginPct =
    empire.totalRevenue > 0 ? Number(((empire.netProfit / empire.totalRevenue) * 100).toFixed(1)) : 0;

  let riskRating: FinancialHealthReport['riskRating'] = 'low';
  let riskSummaryTh = 'สถานะการเงินแข็งแกร่ง มีสภาพคล่องพร้อมขยายพอร์ตลงทุนและเข้าซื้อกิจการ';
  let riskSummaryEn = 'Strong balance sheet with ample liquidity for expansion or corporate acquisitions.';

  if (player.cash < 80_000 || debtToAssetRatio >= 0.65 || (debtServicePerRound > 0 && player.cash < debtServicePerRound * 1.5)) {
    riskRating = 'critical';
    riskSummaryTh = 'ความเสี่ยงสภาพคล่องสูง ควรสำรองเงินสด รีไฟแนนซ์หนี้ หรือขายสินทรัพย์ที่ผลตอบแทนต่ำทันที';
    riskSummaryEn = 'Critical liquidity stress. Preserve cash, refinance debt, or divest underperforming assets immediately.';
  } else if (debtToAssetRatio >= 0.45 || empire.estIncomePerRound < 0) {
    riskRating = 'elevated';
    riskSummaryTh = 'ภาระหนี้หรือกระแสเงินสดตึงตัว ควรเพิ่มรายได้กิจการหรือลดภาระผ่อนชำระต่อรอบ';
    riskSummaryEn = 'Elevated leverage or tight cash flow. Strengthen operating revenue or pay down high-interest debt.';
  } else if (debtToAssetRatio >= 0.25 || player.cash < 200_000) {
    riskRating = 'moderate';
    riskSummaryTh = 'สุขภาพการเงินอยู่ในเกณฑ์สมดุล ควรควบคุมระดับเงินสดสำรองก่อนก่อหนี้เพิ่ม';
    riskSummaryEn = 'Balanced financial posture. Monitor cash buffers before taking additional leverage.';
  }

  return {
    cashReserves: Math.round(player.cash),
    liquidityRatio,
    debtToAssetRatio,
    debtServicePerRound,
    estNetCashFlowPerRound: empire.estIncomePerRound,
    profitMarginPct,
    creditScore: player.creditScore,
    riskRating,
    riskSummaryTh,
    riskSummaryEn,
  };
}

export function computeAssetPerformance(state: MatchState, playerId: string): AssetPerformanceRow[] {
  const player = state.players.find((p) => p.id === playerId);
  const ownedProps = state.tiles.filter((t) => t.tileType === 'property' && t.ownerId === playerId);
  const econMult = Math.max(0.78, Math.min(1.45, 0.85 + state.economy.gdpGrowth * 4 + state.economy.inflation));
  const rentBoostMult = (player?.rentBoostRounds ?? 0) > 0 ? 1.35 : 1.0;
  const taxMult = (player?.taxHolidayRounds ?? 0) > 0 ? 0 : 1;
  return ownedProps
    .map((t: BoardTile) => {
      const devInvested = getPropertyDevelopmentInvestment(t);
      const totalInvested = Math.max(1, t.purchasePrice + devInvested);
      const currentMarketValue = Math.round(
        (t.marketValue + t.developmentLevel * t.purchasePrice * 0.42) * (t.isMortgaged ? 0.5 : 1)
      );
      const appreciationPct = Number((((currentMarketValue - totalInvested) / totalInvested) * 100).toFixed(1));
      let synergyMultiplier = 1.0;
      if (t.propertyGroup) {
        const groupTiles = state.tiles.filter((x) => x.tileType === 'property' && x.propertyGroup === t.propertyGroup);
        const ownedInGroup = groupTiles.filter((x) => x.ownerId === playerId && !x.isMortgaged).length;
        if (groupTiles.length > 0 && ownedInGroup === groupTiles.length) synergyMultiplier = 1.35;
        else if (ownedInGroup >= 2) synergyMultiplier = 1.15;
      } else {
        const districtPeers = state.tiles.filter(
          (x) => x.district === t.district && x.tileType === 'property' && x.ownerId === playerId && !x.isMortgaged
        ).length;
        synergyMultiplier = districtPeers >= 3 ? 1.45 : districtPeers === 2 ? 1.2 : 1.0;
      }
      const devMult = PROPERTY_RENT_LEVEL_MULTIPLIERS[Math.max(0, Math.min(5, t.developmentLevel))] ?? 1.0;
      const bizCount = state.businesses.filter((b) => b.tileIndex === t.index && b.ownerId === playerId).length;
      const bizMult = 1 + bizCount * 0.18;
      const estRentPerRound = t.isMortgaged
        ? 0
        : Math.round(t.baseRent * devMult * synergyMultiplier * bizMult * rentBoostMult * econMult * 0.45);
      const estExpensesPerRound = Math.round(t.marketValue * (t.taxRate ?? state.rules.baseTaxRate) * 0.08 * taxMult);
      const netOperatingIncome = estRentPerRound - estExpensesPerRound;
      const roiPct = Number(((netOperatingIncome / totalInvested) * 100).toFixed(1));
      const paybackRounds = netOperatingIncome > 0 ? Math.min(99, Math.ceil(totalInvested / netOperatingIncome)) : 99;
      const underperforming = t.isMortgaged || roiPct < 1.8 || netOperatingIncome <= 0;

      return {
        tileIndex: t.index,
        tileName: t.name,
        cityDistrict: getTileCityDistrict(t),
        developmentLevel: t.developmentLevel,
        purchasePrice: t.purchasePrice,
        totalInvested,
        currentMarketValue,
        appreciationPct,
        estRentPerRound,
        estExpensesPerRound,
        netOperatingIncome,
        roiPct,
        paybackRounds,
        isMortgaged: t.isMortgaged,
        underperforming,
      };
    })
    .sort((a, b) => b.roiPct - a.roiPct);
}

export function computeBusinessPerformance(state: MatchState, playerId: string): BusinessPerformanceRow[] {
  const myBiz = state.businesses.filter((b) => b.ownerId === playerId);
  const corps = state.corporations || [];
  return myBiz
    .map((b) => {
      const tpl = BUSINESS_TEMPLATES.find((x) => x.id === b.templateId);
      const corp = corps.find((c) => c.businessId === b.id) || null;
      const revenue = corp?.revenue || b.lastReport.revenue || tpl?.baseRevenue || 45_000;
      const expenses =
        corp?.operatingExpenses ||
        (b.lastReport.operatingCost +
          b.lastReport.salary +
          b.lastReport.rawMaterialsCost +
          b.lastReport.utilities +
          b.lastReport.marketing +
          b.lastReport.maintenance) ||
        Math.round((tpl?.baseOperatingCost || 12_000) * 2);
      const netProfit = corp ? corp.netProfit : revenue - expenses;
      const marginPct = revenue > 0 ? Number(((netProfit / revenue) * 100).toFixed(1)) : 0;
      const efficiencyScore = Math.round(
        (b.maintenanceHealth * 0.35 + b.customerSatisfaction * 0.35 + b.reputation * 0.3)
      );
      const valuation = corp?.valuation || Math.round((tpl?.setupCost || 140_000) * (0.9 + b.level * 0.35));

      return {
        businessId: b.id,
        corporateId: corp?.id || null,
        name: corp?.name || b.name,
        category: b.category,
        tileIndex: b.tileIndex,
        level: b.level,
        branches: corp?.branches || Math.max(1, b.level),
        revenue,
        expenses,
        netProfit,
        marginPct,
        efficiencyScore,
        marketShare: corp?.marketShare || b.marketShare,
        valuation,
        underperforming: marginPct < 15 || efficiencyScore < 55 || netProfit <= 0,
      };
    })
    .sort((a, b) => b.netProfit - a.netProfit);
}

/**
 * Computes public Competitor Intelligence while strictly respecting multiplayer visibility rules
 * (no hidden private cash/loan internals exposed).
 */
export function computeCompetitorIntelligence(state: MatchState, viewerId: string): PublicCompetitorIntel[] {
  const active = state.players.filter((p) => !p.isBankrupt);
  const sortedByWealth = [...active].sort((a, b) => b.netWorth - a.netWorth);
  const totalWealth = Math.max(1, active.reduce((s, p) => s + Math.max(0, p.netWorth), 0));
  const corps = state.corporations || [];
  const tkHistory = state.takeoverHistory || [];

  return state.players
    .filter((p) => p.id !== viewerId)
    .map((p: PlayerState) => {
      const props = state.tiles.filter((t) => t.tileType === 'property' && t.ownerId === p.id);
      const biz = state.businesses.filter((b) => b.ownerId === p.id);
      const controlledCorps = corps.filter((c) => c.ownerId === p.id);
      const takeoverDealsCount = tkHistory.filter((h) => h.buyerId === p.id).length;

      // Dominant public district
      const distCounts = new Map<CityDistrictId, number>();
      for (const t of props) {
        const d = getTileCityDistrict(t);
        distCounts.set(d, (distCounts.get(d) || 0) + 1);
      }
      let dominantDistrict: CityDistrictId | null = null;
      let maxD = 0;
      for (const [d, c] of distCounts.entries()) {
        if (c > maxD) {
          maxD = c;
          dominantDistrict = d;
        }
      }

      const rank = Math.max(1, sortedByWealth.findIndex((x) => x.id === p.id) + 1);
      const sharePct = Number(((Math.max(0, p.netWorth) / totalWealth) * 100).toFixed(1));

      let competitiveAdvantageTh = 'กำลังสะสมทุนและเตรียมขยายพอร์ต';
      let competitiveAdvantageEn = 'Accumulating capital for expansion';
      if (controlledCorps.length >= 2) {
        competitiveAdvantageTh = `ควบคุมเครือข่ายองค์กร ${controlledCorps.length} บริษัท มีอิทธิพลสูงในตลาด`;
        competitiveAdvantageEn = `Controls ${controlledCorps.length} corporate entities with strong sector footprint`;
      } else if (props.length >= 4 && dominantDistrict) {
        const dInfo = MEGA_CITY_DISTRICTS[dominantDistrict];
        competitiveAdvantageTh = `ครอบครองทำเลเด่นใน${dInfo.nameTh} (${props.length} แปลง)`;
        competitiveAdvantageEn = `Strong real estate cluster in ${dInfo.nameEn} (${props.length} plots)`;
      } else if (takeoverDealsCount > 0) {
        competitiveAdvantageTh = `นักควบรวมเชิงรุก (ปิดดีลเทกโอเวอร์แล้ว ${takeoverDealsCount} ครั้ง)`;
        competitiveAdvantageEn = `Active corporate raider (${takeoverDealsCount} completed acquisitions)`;
      }

      return {
        playerId: p.id,
        playerName: p.name,
        color: p.color,
        isAI: p.isAI,
        isBankrupt: p.isBankrupt,
        netWorth: Math.round(p.netWorth),
        marketRank: rank,
        ownedPropertiesCount: props.length,
        ownedBusinessesCount: biz.length,
        controlledCorporationsCount: controlledCorps.length,
        publicMarketSharePct: sharePct,
        takeoverDealsCount,
        dominantDistrict,
        competitiveAdvantageTh,
        competitiveAdvantageEn,
      };
    })
    .sort((a, b) => b.netWorth - a.netWorth);
}

export function computeMarketIntelligence(state: MatchState): MarketIntelligenceReport {
  const entries = Object.entries(state.economy.categoryMultipliers) as [string, number][];
  entries.sort((a, b) => b[1] - a[1]);
  const topSector = { category: entries[0]?.[0] || 'technology', multiplier: entries[0]?.[1] || 1 };
  const weakestSector = {
    category: entries[entries.length - 1]?.[0] || 'industrial',
    multiplier: entries[entries.length - 1]?.[1] || 1,
  };

  const propTiles = state.tiles.filter((t) => t.tileType === 'property');
  const openProps = propTiles.filter((t) => !t.ownerId);
  const avgAvailableLandPrice =
    openProps.length > 0 ? Math.round(openProps.reduce((s, t) => s + t.marketValue, 0) / openProps.length) : 0;

  const stockMomentumPct =
    state.stocks.length > 0
      ? Number(
          (
            (state.stocks.reduce(
              (s, st) => s + (st.prevPrice > 0 ? (st.price - st.prevPrice) / st.prevPrice : 0),
              0
            ) /
              state.stocks.length) *
            100
          ).toFixed(2)
        )
      : 0;

  const districtAvgValues = MEGA_CITY_DISTRICT_ORDER.map((district) => {
    const distPropTiles = propTiles.filter((t) => getTileCityDistrict(t) === district);
    const allDistTiles = state.tiles.filter((t) => getTileCityDistrict(t) === district);
    const avgPrice =
      distPropTiles.length > 0
        ? Math.round(distPropTiles.reduce((s, t) => s + t.marketValue, 0) / distPropTiles.length)
        : 0;
    const ownedPct =
      distPropTiles.length > 0
        ? Math.round((distPropTiles.filter((t) => Boolean(t.ownerId)).length / distPropTiles.length) * 100)
        : 0;
    return {
      district,
      avgPrice,
      ownedPct,
      count: distPropTiles.length > 0 ? distPropTiles.length : allDistTiles.length,
    };
  });

  const opportunitiesTh: string[] = [];
  const opportunitiesEn: string[] = [];
  const risksTh: string[] = [];
  const risksEn: string[] = [];

  if (state.economy.state === 'boom' || state.economy.state === 'recovery') {
    opportunitiesTh.push(`เศรษฐกิจอยู่ในภาวะขาขึ้น (GDP +${(state.economy.gdpGrowth * 100).toFixed(1)}%) เหมาะกับการขยายสาขาและเทกโอเวอร์`);
    opportunitiesEn.push(`Macro expansion (GDP +${(state.economy.gdpGrowth * 100).toFixed(1)}%) favors branch expansion and acquisitions.`);
  }
  if (openProps.length > 0) {
    opportunitiesTh.push(`ยังมีที่ดินว่าง ${openProps.length} แปลง (ราคาเฉลี่ย ${fmt(avgAvailableLandPrice)}) ให้จับจองทำเล`);
    opportunitiesEn.push(`${openProps.length} unowned prime plots remain (avg ${fmt(avgAvailableLandPrice)}).`);
  }
  if (state.economy.interestRate >= 0.08) {
    risksTh.push(`อัตราดอกเบี้ยนโยบายสูง (${(state.economy.interestRate * 100).toFixed(1)}%) ต้นทุน LBO และสินเชื่อเพิ่มขึ้น`);
    risksEn.push(`Elevated interest rate (${(state.economy.interestRate * 100).toFixed(1)}%) raises LBO and loan servicing costs.`);
  }
  if (state.economy.inflation >= 0.045) {
    risksTh.push(`เงินเฟ้อแตะ ${(state.economy.inflation * 100).toFixed(1)}% กดดันต้นทุนวัตถุดิบและการดำเนินงาน`);
    risksEn.push(`Inflation at ${(state.economy.inflation * 100).toFixed(1)}% pressures raw material and operating costs.`);
  }
  if (risksTh.length === 0) {
    risksTh.push('จับตาคู่แข่งที่สะสมหุ้นในบริษัทของคุณเพื่อป้องกัน Hostile Takeover');
    risksEn.push('Monitor competitor share accumulation to guard against hostile takeovers.');
  }

  return {
    economyState: state.economy.state,
    gdpGrowthPct: Number((state.economy.gdpGrowth * 100).toFixed(2)),
    inflationPct: Number((state.economy.inflation * 100).toFixed(2)),
    interestRatePct: Number((state.economy.interestRate * 100).toFixed(2)),
    consumerConfidence: state.economy.consumerConfidence,
    supplyDemandIndex: state.economy.supplyDemandIndex,
    topSector,
    weakestSector,
    avgAvailableLandPrice,
    availablePropertiesCount: openProps.length,
    stockMomentumPct,
    districtAvgValues,
    opportunitiesTh,
    opportunitiesEn,
    risksTh,
    risksEn,
  };
}

/**
 * Deterministic, explainable Strategic Recommendation Engine based exclusively on live MatchState.
 */
export function generateStrategicRecommendations(
  state: MatchState,
  playerId: string
): StrategicRecommendation[] {
  const player = state.players.find((p) => p.id === playerId);
  if (!player || player.isBankrupt) return [];

  const empire = computeEmpireOverview(state, playerId);
  const health = computeFinancialHealth(state, playerId);
  const assets = computeAssetPerformance(state, playerId);
  const businesses = computeBusinessPerformance(state, playerId);
  const corps = state.corporations || [];
  const dataBasisTh = `อ้างอิงงบดุลและตลาดจริง (รอบที่ ${state.round})`;
  const dataBasisEn = `Live ledger & market data (Round ${state.round})`;
  const isLiquidityCritical = health.riskRating === 'critical' || player.cash < 120_000;

  const recs: StrategicRecommendation[] = [];

  // 1. Cash Preservation / Distress Safeguard
  if (isLiquidityCritical) {
    recs.push({
      id: 'rec_preserve_cash',
      category: 'preserve_cash',
      priority: 100,
      titleTh: 'สำรองสภาพคล่องเงินสดและชะลอการลงทุนเสี่ยงสูง',
      titleEn: 'Preserve Cash Reserves & Halt High-Risk Spend',
      rationaleTh: `เงินสดคงเหลือ ${fmt(player.cash)} ขณะที่ภาระผ่อนชำระต่อรอบอยู่ที่ ${fmt(health.debtServicePerRound)} (อัตราส่วนหนี้ต่อสินทรัพย์ ${(health.debtToAssetRatio * 100).toFixed(1)}%)`,
      rationaleEn: `Available cash is ${fmt(player.cash)} against ${fmt(health.debtServicePerRound)}/round debt service (${(health.debtToAssetRatio * 100).toFixed(1)}% debt/asset).`,
      supportingMetrics: [
        { labelTh: 'เงินสดคงเหลือ', labelEn: 'Cash', value: fmt(player.cash) },
        { labelTh: 'หนี้/สินทรัพย์', labelEn: 'Debt/Asset', value: `${(health.debtToAssetRatio * 100).toFixed(1)}%` },
      ],
      expectedBenefitTh: 'ป้องกันภาวะสภาพคล่องขาดมือและรักษาอันดับเครดิตบูโร',
      expectedBenefitEn: 'Prevents liquidity distress and protects your credit score.',
      estimatedCost: 0,
      riskLevel: 'low',
      dataBasisTh,
      dataBasisEn,
      actionType: 'open_finance',
      actionLabelTh: 'จัดการการเงิน/ธนาคาร',
      actionLabelEn: 'Open Banking',
      actionPayload: { subTab: 'banking' },
    });
  }

  // 2. Refinance Debt if high leverage & loans exist
  if (player.loans.length > 0 && (health.debtToAssetRatio >= 0.3 || player.loans.some((l) => l.interestRate > state.economy.interestRate + 0.03))) {
    const totalDebt = empire.totalLiabilities;
    recs.push({
      id: 'rec_refinance_debt',
      category: 'refinance_debt',
      priority: 90,
      titleTh: 'ปรับโครงสร้างหรือลดภาระหนี้สินเพื่อลดรายจ่ายต่อรอบ',
      titleEn: 'Refinance or Pay Down High-Cost Debt',
      rationaleTh: `คุณมีสัญญาสินเชื่อ ${player.loans.length} ฉบับ ยอดหนี้รวม ${fmt(totalDebt)} ผ่อนชำระ ${fmt(health.debtServicePerRound)}/รอบ`,
      rationaleEn: `You carry ${player.loans.length} active loans totaling ${fmt(totalDebt)} requiring ${fmt(health.debtServicePerRound)}/round.`,
      supportingMetrics: [
        { labelTh: 'หนี้สินรวม', labelEn: 'Total Debt', value: fmt(totalDebt) },
        { labelTh: 'ผ่อน/รอบ', labelEn: 'Debt Service', value: fmt(health.debtServicePerRound) },
      ],
      expectedBenefitTh: `ลดภาระดอกเบี้ยและผ่อนชำระประจำต่อรอบอย่างยั่งยืน`,
      expectedBenefitEn: 'Lowers recurring debt service and improves free cash flow.',
      estimatedCost: Math.min(player.cash, Math.round(totalDebt * 0.25)),
      riskLevel: 'low',
      dataBasisTh,
      dataBasisEn,
      actionType: 'open_finance',
      actionLabelTh: 'ไปที่ศูนย์สินเชื่อ',
      actionLabelEn: 'Manage Loans',
      actionPayload: { subTab: 'banking' },
    });
  }

  // Only propose aggressive growth moves when liquidity is NOT critical (prevents contradictory advice)
  if (!isLiquidityCritical) {
    // 3. Evaluate Strategic Corporate Takeover
    const takeoverTargets = corps
      .filter((c) => c.ownerId !== player.id && state.round >= c.defenseShieldUntilRound && state.round >= c.takeoverCooldownUntilRound)
      .sort((a, b) => b.netProfit / Math.max(1, b.valuation) - a.netProfit / Math.max(1, a.valuation));
    const bestTarget = takeoverTargets[0];
    if (bestTarget && player.cash >= Math.round(bestTarget.valuation * 0.45)) {
      const yieldPct = bestTarget.valuation > 0 ? ((bestTarget.netProfit / bestTarget.valuation) * 100).toFixed(1) : '0.0';
      recs.push({
        id: `rec_takeover_${bestTarget.id}`,
        category: 'evaluate_takeover',
        priority: 86,
        titleTh: `ประเมินเข้าซื้อกิจการ ${bestTarget.name}`,
        titleEn: `Evaluate Takeover of ${bestTarget.name}`,
        rationaleTh: `ทำกำไรสุทธิ ${fmt(bestTarget.netProfit)}/รอบ บนมูลค่ายุติธรรม ${fmt(bestTarget.valuation)} (ผลตอบแทน ${yieldPct}%/รอบ) และยังไม่มีโล่ป้องกันเทกโอเวอร์`,
        rationaleEn: `Generates ${fmt(bestTarget.netProfit)}/round on ${fmt(bestTarget.valuation)} fair value (${yieldPct}%/round yield) with no active defense shield.`,
        supportingMetrics: [
          { labelTh: 'มูลค่ายุติธรรม', labelEn: 'Fair Value', value: fmt(bestTarget.valuation) },
          { labelTh: 'หุ้นตลาดเปิด', labelEn: 'Open Float', value: `${Math.round((bestTarget.availableMarketShares / Math.max(1, bestTarget.totalShares)) * 100)}%` },
        ],
        expectedBenefitTh: `เพิ่มรายได้สุทธิทันที +${fmt(bestTarget.netProfit)}/รอบ และยึดส่วนแบ่งตลาด ${bestTarget.marketShare}%`,
        expectedBenefitEn: `Adds +${fmt(bestTarget.netProfit)}/round net profit and ${bestTarget.marketShare}% market share.`,
        estimatedCost: Math.round(bestTarget.valuation * 1.1),
        riskLevel: player.cash >= bestTarget.valuation ? 'moderate' : 'high',
        dataBasisTh,
        dataBasisEn,
        actionType: 'open_takeover',
        actionLabelTh: 'เปิดวิเคราะห์เทกโอเวอร์',
        actionLabelEn: 'Analyze Takeover',
        actionPayload: { companyId: bestTarget.id },
      });
    }

    // 4. Expand High-Margin Business
    const topBiz = businesses.find((b) => !b.underperforming && b.level < 5);
    if (topBiz && player.cash >= 220_000) {
      recs.push({
        id: `rec_expand_${topBiz.businessId}`,
        category: 'expand_business',
        priority: 82,
        titleTh: `ขยายระดับหรือเปิดสาขาเพิ่มให้ ${topBiz.name}`,
        titleEn: `Expand High-Margin Business: ${topBiz.name}`,
        rationaleTh: `อัตรากำไรสุทธิ ${topBiz.marginPct.toFixed(1)}% และคะแนนประสิทธิภาพ ${topBiz.efficiencyScore}/100 มีศักยภาพสร้างกระแสเงินสดเพิ่มสูง`,
        rationaleEn: `${topBiz.marginPct.toFixed(1)}% net margin and ${topBiz.efficiencyScore}/100 efficiency indicate solid return on expansion capital.`,
        supportingMetrics: [
          { labelTh: 'กำไร/รอบ', labelEn: 'Net Profit', value: fmt(topBiz.netProfit) },
          { labelTh: 'อัตรากำไร', labelEn: 'Margin', value: `${topBiz.marginPct.toFixed(1)}%` },
        ],
        expectedBenefitTh: `เพิ่มกำลังผลิตและรายได้ปฏิบัติการต่อรอบจากฐานธุรกิจเดิม`,
        expectedBenefitEn: 'Increases recurring operating revenue from an existing profitable business.',
        estimatedCost: 150_000,
        riskLevel: 'low',
        dataBasisTh,
        dataBasisEn,
        actionType: 'open_business',
        actionLabelTh: 'ขยายกิจการ',
        actionLabelEn: 'Expand Business',
      });
    }

    // 5. Acquire Undervalued Open Property
    const openProps = state.tiles
      .filter((t) => t.tileType === 'property' && !t.ownerId && t.purchasePrice <= player.cash * 0.72)
      .sort((a, b) => b.baseRent / Math.max(1, b.purchasePrice) - a.baseRent / Math.max(1, a.purchasePrice));
    const bestLand = openProps[0];
    if (bestLand) {
      const yieldPct = ((bestLand.baseRent / Math.max(1, bestLand.purchasePrice)) * 100).toFixed(1);
      const dInfo = MEGA_CITY_DISTRICTS[getTileCityDistrict(bestLand)];
      recs.push({
        id: `rec_land_${bestLand.index}`,
        category: 'acquire_property',
        priority: 78,
        titleTh: `จับตาทำเลคุ้มค่า: ${bestLand.name} (${dInfo.nameTh})`,
        titleEn: `Target High-Yield Plot: ${bestLand.name} (${dInfo.nameEn})`,
        rationaleTh: `อัตราผลตอบแทนค่าเช่าเริ่มต้น ${yieldPct}% ในราคา ${fmt(bestLand.purchasePrice)} พร้อม ${bestLand.buildingSlots} ช่องธุรกิจ`,
        rationaleEn: `Offers ${yieldPct}% base rental yield at ${fmt(bestLand.purchasePrice)} with ${bestLand.buildingSlots} business slots.`,
        supportingMetrics: [
          { labelTh: 'ราคาโฉนด', labelEn: 'Deed Price', value: fmt(bestLand.purchasePrice) },
          { labelTh: 'ค่าเช่าฐาน', labelEn: 'Base Rent', value: fmt(bestLand.baseRent) },
        ],
        expectedBenefitTh: `สร้างฐานรายได้ค่าเช่าและเปิดกิจการเสริมมูลค่าใน${dInfo.nameTh}`,
        expectedBenefitEn: `Establishes recurring rent and business expansion foothold in ${dInfo.nameEn}.`,
        estimatedCost: bestLand.purchasePrice,
        riskLevel: 'low',
        dataBasisTh,
        dataBasisEn,
        actionType: 'focus_tile',
        actionLabelTh: 'ดูทำเลบนแผนที่',
        actionLabelEn: 'Focus on Map',
        actionPayload: { tileIndex: bestLand.index },
      });
    }

    // 7. Purchase Undervalued Blue-Chip Stock / Diversify
    const topStock = [...state.stocks].sort((a, b) => a.peRatio - b.peRatio)[0];
    if (topStock && player.cash >= topStock.price * 25 + 140_000 && empire.stockValue < empire.totalAssets * 0.15) {
      recs.push({
        id: `rec_stock_${topStock.id}`,
        category: 'purchase_shares',
        priority: 68,
        titleTh: `กระจายพอร์ตเข้าซื้อหุ้นมูลค่าต่ำ: ${topStock.symbol} (${topStock.name})`,
        titleEn: `Diversify into Value Stock: ${topStock.symbol} (${topStock.name})`,
        rationaleTh: `P/E ต่ำเพียง ${topStock.peRatio.toFixed(1)} เท่า พร้อมปันผล ${(topStock.dividendYield * 100).toFixed(1)}% ขณะที่พอร์ตหุ้นของคุณมีสัดส่วนน้อยกว่า 15%`,
        rationaleEn: `Low P/E of ${topStock.peRatio.toFixed(1)}x with ${(topStock.dividendYield * 100).toFixed(1)}% dividend yield while equities are under 15% of your assets.`,
        supportingMetrics: [
          { labelTh: 'ราคาหุ้น', labelEn: 'Price', value: fmt(topStock.price) },
          { labelTh: 'P/E & ปันผล', labelEn: 'P/E & Div', value: `${topStock.peRatio.toFixed(1)}x · ${(topStock.dividendYield * 100).toFixed(1)}%` },
        ],
        expectedBenefitTh: 'สร้างกระแสเงินปันผลสม่ำเสมอและลดความเสี่ยงจากการกระจุกตัวในอสังหาฯ',
        expectedBenefitEn: 'Builds passive dividend cash flow and lowers concentration risk.',
        estimatedCost: topStock.price * 25,
        riskLevel: 'moderate',
        dataBasisTh,
        dataBasisEn,
        actionType: 'open_stocks',
        actionLabelTh: 'เปิดตลาดหลักทรัพย์',
        actionLabelEn: 'Trade Stocks',
        actionPayload: { subTab: 'stocks' },
      });
    }
  }

  // 6. Sell or Upgrade Underperforming Asset (Useful in both normal & liquidity crisis)
  const weakAsset = assets.find((a) => a.underperforming);
  if (weakAsset) {
    recs.push({
      id: `rec_underperf_${weakAsset.tileIndex}`,
      category: 'sell_underperforming',
      priority: isLiquidityCritical ? 92 : 74,
      titleTh: `ปรับปรุงหรือขายสินทรัพย์ผลตอบแทนต่ำ: ${weakAsset.tileName}`,
      titleEn: `Restructure or Sell Underperforming Asset: ${weakAsset.tileName}`,
      rationaleTh: weakAsset.isMortgaged
        ? 'อสังหาฯ นี้ติดจำนองอยู่จึงไม่สร้างค่าเช่า ควรไถ่ถอนหรือขายทำกำไรเพื่อนำทุนไปหมุนเวียน'
        : `ROI อยู่ที่ ${weakAsset.roiPct.toFixed(1)}% ควรอัปเกรดอาคารหรือขายเพื่อปลดล็อกสภาพคล่อง`,
      rationaleEn: weakAsset.isMortgaged
        ? 'Currently mortgaged and generating zero rent. Redeem or sell to redeploy capital.'
        : `ROI sits at ${weakAsset.roiPct.toFixed(1)}%. Upgrade tier or sell to reallocate capital.`,
      supportingMetrics: [
        { labelTh: 'ROI ปัจจุบัน', labelEn: 'Current ROI', value: `${weakAsset.roiPct.toFixed(1)}%` },
        { labelTh: 'มูลค่าตลาด', labelEn: 'Market Value', value: fmt(weakAsset.currentMarketValue) },
      ],
      expectedBenefitTh: `ปลดล็อกเงินทุน ~${fmt(Math.round(weakAsset.currentMarketValue * 0.78))} เพื่อเสริมสภาพคล่องหรือลงทุนใหม่`,
      expectedBenefitEn: `Frees ~${fmt(Math.round(weakAsset.currentMarketValue * 0.78))} for liquidity or higher-yield deployment.`,
      estimatedCost: 0,
      riskLevel: 'low',
      dataBasisTh,
      dataBasisEn,
      actionType: 'open_assets',
      actionLabelTh: 'จัดการโฉนดนี้',
      actionLabelEn: 'Manage Asset',
      actionPayload: { tileIndex: weakAsset.tileIndex },
    });
  }

  return recs.sort((a, b) => b.priority - a.priority);
}
