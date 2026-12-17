import { v4 as uuidv4 } from 'uuid';
import {
  BUSINESS_TEMPLATES,
  DEFAULT_SHAREHOLDING_THRESHOLDS,
  getTileCityDistrict,
  MEGA_CITY_DISTRICTS,
} from '../shared/gameCatalog.ts';
import type {
  ControlTier,
  CorporateEntity,
  CorporateStrategy,
  EmpireHistoryPoint,
  MatchState,
  PlayerState,
  ShareholdingThresholdsConfig,
  TakeoverAuction,
  TakeoverCinematicEvent,
  TakeoverMethod,
  TakeoverOffer,
  TakeoverTransactionRecord,
  TakeoverValuationBreakdown,
} from '../shared/types.ts';
import {
  addAuditAlert,
  addSystemChat,
  applyAtomicCashChange,
  isDuplicateIdempotency,
  recalcAllNetWorths,
  recalcPlayerNetWorth,
  type EngineActionResult,
} from './gameEngine.ts';

const DEFAULT_TOTAL_SHARES = 10_000;
const INITIAL_FOUNDER_SHARES = 6_000; // 60% controlling stake, 40% free market float

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

export function getTakeoverThresholds(state: MatchState): ShareholdingThresholdsConfig {
  return {
    ...DEFAULT_SHAREHOLDING_THRESHOLDS,
    ...(state.rules.takeoverThresholds || {}),
  };
}

export function getShareholdingPct(corp: CorporateEntity, playerId: string): number {
  if (!corp.totalShares || corp.totalShares <= 0) return 0;
  const held = Math.max(0, corp.shareholders[playerId] || 0);
  return Number(((held / corp.totalShares) * 100).toFixed(2));
}

export function getControlTier(pct: number, thresholds: ShareholdingThresholdsConfig): ControlTier {
  if (pct <= 0) return 'none';
  if (pct >= thresholds.fullOwnershipPct) return 'full_ownership';
  if (pct >= thresholds.strongControlMinPct) return 'strong_controlling';
  if (pct >= thresholds.controlMinPct) return 'controlling';
  if (pct >= thresholds.significantMinPct) return 'significant';
  return 'minority';
}

export function getVotingPowerSummary(
  corp: CorporateEntity,
  thresholds: ShareholdingThresholdsConfig
): {
  playerId: string;
  shares: number;
  pct: number;
  votingRightsPct: number;
  tier: ControlTier;
}[] {
  const issuedShares = Object.values(corp.shareholders).reduce((s, n) => s + Math.max(0, n), 0);
  return Object.entries(corp.shareholders)
    .filter(([, shares]) => shares > 0)
    .map(([playerId, shares]) => {
      const pct = getShareholdingPct(corp, playerId);
      const votingRightsPct = issuedShares > 0 ? Number(((shares / issuedShares) * 100).toFixed(2)) : 0;
      return {
        playerId,
        shares,
        pct,
        votingRightsPct,
        tier: getControlTier(pct, thresholds),
      };
    })
    .sort((a, b) => b.shares - a.shares);
}

/**
 * Enforces strict share conservation: sum(shareholders) + availableMarketShares === totalShares.
 */
export function enforceShareInvariant(corp: CorporateEntity): void {
  const total = Math.max(1_000, Math.round(corp.totalShares || DEFAULT_TOTAL_SHARES));
  corp.totalShares = total;
  let heldSum = 0;
  for (const [pid, raw] of Object.entries(corp.shareholders)) {
    const clean = Math.max(0, Math.min(total, Math.floor(Number(raw) || 0)));
    if (clean === 0) {
      delete corp.shareholders[pid];
    } else {
      corp.shareholders[pid] = clean;
      heldSum += clean;
    }
  }
  if (heldSum > total) {
    // Proportionally normalize if corrupted data was imported
    const scale = total / heldSum;
    let adjusted = 0;
    const keys = Object.keys(corp.shareholders);
    for (let i = 0; i < keys.length; i++) {
      const k = keys[i];
      const next = i === keys.length - 1 ? total - adjusted : Math.floor(corp.shareholders[k] * scale);
      corp.shareholders[k] = Math.max(0, next);
      adjusted += corp.shareholders[k];
    }
    heldSum = adjusted;
  }
  corp.availableMarketShares = Math.max(0, total - heldSum);
}

function ensureTakeoverStateContainers(state: MatchState): void {
  if (!Array.isArray(state.corporations)) state.corporations = [];
  if (!Array.isArray(state.takeoverOffers)) state.takeoverOffers = [];
  if (state.activeTakeoverAuction === undefined) state.activeTakeoverAuction = null;
  if (!Array.isArray(state.takeoverHistory)) state.takeoverHistory = [];
  if (state.lastTakeoverEvent === undefined) state.lastTakeoverEvent = null;
  if (!state.empireHistory || typeof state.empireHistory !== 'object') state.empireHistory = {};
}

function recordTakeoverHistory(state: MatchState, rec: Omit<TakeoverTransactionRecord, 'id' | 'timestamp'>): void {
  ensureTakeoverStateContainers(state);
  state.takeoverHistory!.unshift({
    ...rec,
    id: `tktx_${uuidv4().slice(0, 8)}`,
    timestamp: Date.now(),
  });
  if (state.takeoverHistory!.length > 120) {
    state.takeoverHistory!.length = 120;
  }
}

function emitTakeoverCinematic(state: MatchState, evt: Omit<TakeoverCinematicEvent, 'id' | 'timestamp'>): void {
  state.lastTakeoverEvent = {
    ...evt,
    id: `tkcin_${uuidv4().slice(0, 8)}`,
    timestamp: Date.now(),
  };
}

function findControllingOwner(corp: CorporateEntity, thresholds: ShareholdingThresholdsConfig): string | null {
  let topId: string | null = null;
  let topShares = 0;
  for (const [pid, shares] of Object.entries(corp.shareholders)) {
    if (shares > topShares) {
      topShares = shares;
      topId = pid;
    }
  }
  if (!topId) return null;
  const pct = getShareholdingPct(corp, topId);
  if (pct >= thresholds.controlMinPct) return topId;
  return corp.ownerId;
}

/**
 * Synchronizes CorporateEntity records with live BusinessInstance, BoardTile, and Economy data.
 * Safe & idempotent: called on match restore, business creation, and round progression.
 */
export function syncCorporateEntities(state: MatchState): CorporateEntity[] {
  ensureTakeoverStateContainers(state);
  const corps = state.corporations!;
  const existingByBizId = new Map<string, CorporateEntity>();
  for (const c of corps) {
    existingByBizId.set(c.businessId, c);
  }

  const activeBizIds = new Set(state.businesses.map((b) => b.id));

  for (const biz of state.businesses) {
    const owner = state.players.find((p) => p.id === biz.ownerId);
    const tile = state.tiles[biz.tileIndex];
    const tpl = BUSINESS_TEMPLATES.find((t) => t.id === biz.templateId);
    const cityDistrict = tile ? getTileCityDistrict(tile) : 'commercial';
    const districtMult = MEGA_CITY_DISTRICTS[cityDistrict]?.valuationMultiplier || 1.0;
    const catMult = state.economy.categoryMultipliers[biz.category] || 1.0;

    let corp = existingByBizId.get(biz.id);
    if (!corp) {
      const baseSetup = tpl?.setupCost || 160_000;
      const initAssets = Math.round(baseSetup * (0.95 + biz.level * 0.35));
      const initRev = Math.round(biz.lastReport.revenue || tpl?.baseRevenue || 50_000);
      const initExp = Math.round(
        biz.lastReport.operatingCost +
          biz.lastReport.salary +
          biz.lastReport.rawMaterialsCost +
          biz.lastReport.utilities +
          biz.lastReport.marketing +
          biz.lastReport.maintenance || (tpl?.baseOperatingCost || 12_000) * 2
      );
      const initProfit = Math.max(0, initRev - initExp);
      const initValuation = Math.max(
        100_000,
        Math.round((initAssets + initProfit * 4.5) * districtMult * catMult)
      );

      corp = {
        id: `corp_${biz.id}`,
        businessId: biz.id,
        tileIndex: biz.tileIndex,
        cityDistrict,
        name: biz.name,
        originalName: biz.name,
        brandColor: owner?.color || '#D4AF37',
        brandTagline: `${owner?.name || 'Tycoon'} Enterprise`,
        category: biz.category,
        ownerId: biz.ownerId,
        founderId: biz.ownerId,
        totalShares: DEFAULT_TOTAL_SHARES,
        availableMarketShares: DEFAULT_TOTAL_SHARES - INITIAL_FOUNDER_SHARES,
        shareholders: { [biz.ownerId]: INITIAL_FOUNDER_SHARES },
        sharePrice: Math.max(10, Math.round(initValuation / DEFAULT_TOTAL_SHARES)),
        valuation: initValuation,
        totalAssets: initAssets,
        liabilities: Math.round(initAssets * 0.12),
        revenue: initRev,
        operatingExpenses: initExp,
        netProfit: initProfit,
        cashFlow: Math.round(initProfit * 0.92),
        outstandingLoans: Math.round(initAssets * 0.12),
        marketShare: biz.marketShare || 12,
        branches: Math.max(1, biz.level),
        facilityLevel: biz.level,
        strategy: 'balanced',
        appointedManager: owner?.name || 'ผู้ก่อตั้ง',
        operatingBudgetMultiplier: 1.0,
        dividendPayoutRatio: 0.2,
        defenseShieldUntilRound: 0,
        takeoverCooldownUntilRound: 0,
        mergedSubsidiaries: [],
        lockedByTxId: null,
        createdRound: state.round,
        ownershipHistory: [
          {
            round: state.round,
            timestamp: Date.now(),
            method: 'founding',
            actorId: biz.ownerId,
            actorName: owner?.name || 'ผู้ก่อตั้ง',
            previousOwnerId: null,
            newOwnerId: biz.ownerId,
            amount: baseSetup,
            sharesTransferred: INITIAL_FOUNDER_SHARES,
            summary: `ก่อตั้งบริษัท ${biz.name} (ผู้ก่อตั้งถือหุ้น 60% / ตลาดเปิด 40%)`,
          },
        ],
      };
      corps.push(corp);
      existingByBizId.set(biz.id, corp);
    }

    // Keep live financial metrics connected to BusinessInstance & Economy
    const baseSetup = tpl?.setupCost || 160_000;
    const strategyRevMult =
      corp.strategy === 'aggressive_growth'
        ? 1.14
        : corp.strategy === 'premium_brand'
          ? 1.09
          : corp.strategy === 'cost_optimization'
            ? 0.98
            : 1.0;
    const strategyExpMult =
      corp.strategy === 'cost_optimization'
        ? 0.86
        : corp.strategy === 'aggressive_growth'
          ? 1.12
          : 1.0;
    const branchMult = 1 + (Math.max(1, corp.branches) - 1) * 0.24;
    const facilityMult = 1 + (clamp(corp.facilityLevel, 1, 5) - 1) * 0.12;

    const rawRev = Math.max(tpl?.baseRevenue || 40_000, biz.lastReport.revenue || tpl?.baseRevenue || 45_000);
    const rawExp = Math.max(
      12_000,
      biz.lastReport.operatingCost +
        biz.lastReport.salary +
        biz.lastReport.rawMaterialsCost +
        biz.lastReport.utilities +
        biz.lastReport.marketing +
        biz.lastReport.maintenance || (tpl?.baseOperatingCost || 12_000) * 2.1
    );

    corp.tileIndex = biz.tileIndex;
    corp.cityDistrict = cityDistrict;
    corp.ownerId = biz.ownerId;
    if (owner) corp.brandColor = owner.color;
    corp.totalAssets = Math.round(
      baseSetup * (0.9 + biz.level * 0.36 + (corp.branches - 1) * 0.42 + (corp.facilityLevel - 1) * 0.18) +
        (tile ? tile.marketValue * 0.25 : 0)
    );
    corp.liabilities = Math.max(0, Math.round(corp.outstandingLoans));
    corp.revenue = Math.round(rawRev * strategyRevMult * branchMult * facilityMult * catMult);
    corp.operatingExpenses = Math.round(rawExp * strategyExpMult * corp.operatingBudgetMultiplier * (1 + (corp.branches - 1) * 0.15));
    corp.netProfit = corp.revenue - corp.operatingExpenses - Math.round(corp.liabilities * state.economy.interestRate * 0.25);
    corp.cashFlow = Math.round(corp.netProfit + corp.totalAssets * 0.02);
    corp.marketShare = clamp(Math.round(biz.marketShare + (corp.branches - 1) * 4 + corp.mergedSubsidiaries.length * 6), 5, 95);

    const val = calculateCompanyValuation(state, corp);
    corp.valuation = val.fairValue;
    corp.sharePrice = Math.max(10, Math.round(corp.valuation / Math.max(1, corp.totalShares)));
    enforceShareInvariant(corp);
  }

  // Remove orphaned corporations whose underlying business was liquidated/merged
  state.corporations = corps.filter((c) => activeBizIds.has(c.businessId));
  return state.corporations;
}

/**
 * Computes institutional-grade acquisition valuation directly from the real financial engine.
 */
export function calculateCompanyValuation(
  state: MatchState,
  corp: CorporateEntity,
  proposedPrice?: number,
  buyerId?: string,
  lboLoanRatio = 0
): TakeoverValuationBreakdown {
  const thresholds = getTakeoverThresholds(state);
  const districtMult = MEGA_CITY_DISTRICTS[corp.cityDistrict]?.valuationMultiplier || 1.0;
  const catMult = state.economy.categoryMultipliers[corp.category] || 1.0;
  const demandMult = Number(((districtMult * 0.55 + catMult * 0.45) * state.economy.supplyDemandIndex).toFixed(3));

  const grossAssetValue = Math.max(50_000, Math.round(corp.totalAssets));
  const netAssetValue = Math.max(50_000, Math.round(corp.totalAssets - corp.liabilities));
  const earningsValue = Math.round(Math.max(0, corp.netProfit) * 5.2);
  const cashFlowValue = Math.round(Math.max(0, corp.cashFlow) * 4.4);
  const debtAdjustment = -Math.round(corp.liabilities * 0.85);
  const growthPremium = Math.round(
    (corp.branches * 24_000 + corp.facilityLevel * 18_000 + corp.marketShare * 1_100) *
      Math.max(0.8, 1 + state.economy.gdpGrowth * 4)
  );

  // Strategic synergy if buyer owns properties/businesses in the same district
  let strategicValue = 0;
  if (buyerId) {
    const peerTiles = state.tiles.filter(
      (t) => t.ownerId === buyerId && getTileCityDistrict(t) === corp.cityDistrict
    ).length;
    const peerBiz = state.businesses.filter((b) => b.ownerId === buyerId && b.category === corp.category).length;
    strategicValue = Math.round((peerTiles * 22_000 + peerBiz * 35_000) * districtMult);
  }

  // Enterprise Value (gross assets + earnings + cash flow + growth) minus Debt = Fair Equity Value (no double-counting)
  const enterpriseValue =
    (grossAssetValue * 0.45 + earningsValue * 0.35 + cashFlowValue * 0.2) * demandMult + growthPremium;
  const rawFair = Math.round(enterpriseValue + debtAdjustment);
  const fairValue = Math.max(100_000, rawFair);
  const finalProposed = proposedPrice && proposedPrice > 0 ? Math.round(proposedPrice) : fairValue;
  const premiumDiscountPct = Number((((finalProposed - fairValue) / Math.max(1, fairValue)) * 100).toFixed(1));

  const safeLoanRatio = clamp(lboLoanRatio, 0, thresholds.maxLboLeverageRatio);
  const lboLoanAmount = Math.round(finalProposed * safeLoanRatio);
  const requiredCash = Math.max(0, finalProposed - lboLoanAmount);
  const lboRate = clamp(state.economy.interestRate + thresholds.lboInterestSpread, 0.05, 0.22);
  const totalRepayable = Math.round(lboLoanAmount * (1 + lboRate * (thresholds.lboTermRounds / 4)));
  const lboPaymentPerRound = lboLoanAmount > 0 ? Math.ceil(totalRepayable / thresholds.lboTermRounds) : 0;

  const netIncomeAfterDebt = corp.netProfit - lboPaymentPerRound;
  const expectedAnnualReturnPct =
    finalProposed > 0 ? Number(((netIncomeAfterDebt / finalProposed) * 100 * 4).toFixed(1)) : 0;
  const paybackRounds =
    corp.netProfit > 0 ? Math.min(99, Math.ceil(finalProposed / Math.max(1, corp.netProfit))) : 99;
  const postAcquisitionLiabilities = corp.liabilities + totalRepayable;

  let lboRiskLevel: 'low' | 'moderate' | 'high' | 'critical' = 'low';
  if (safeLoanRatio >= 0.6 || (lboPaymentPerRound > corp.cashFlow * 0.9 && lboLoanAmount > 0)) {
    lboRiskLevel = 'critical';
  } else if (safeLoanRatio >= 0.45 || (lboPaymentPerRound > corp.cashFlow * 0.65 && lboLoanAmount > 0)) {
    lboRiskLevel = 'high';
  } else if (safeLoanRatio >= 0.25) {
    lboRiskLevel = 'moderate';
  }

  return {
    companyId: corp.id,
    fairValue,
    netAssetValue,
    earningsValue,
    cashFlowValue,
    debtAdjustment,
    growthPremium,
    marketDemandMultiplier: demandMult,
    strategicValue,
    proposedPrice: finalProposed,
    premiumDiscountPct,
    expectedAnnualReturnPct,
    paybackRounds,
    postAcquisitionLiabilities,
    requiredCash,
    lboLoanAmount,
    lboPaymentPerRound,
    lboRiskLevel,
  };
}

function transferCorporateControlAtomic(
  state: MatchState,
  corp: CorporateEntity,
  newOwner: PlayerState,
  previousOwner: PlayerState | null,
  method: TakeoverMethod,
  amount: number,
  sharesTransferred: number
): void {
  const biz = state.businesses.find((b) => b.id === corp.businessId);
  const prevOwnerId = corp.ownerId;
  corp.ownerId = newOwner.id;
  corp.brandColor = newOwner.color;
  corp.appointedManager = newOwner.name;
  corp.takeoverCooldownUntilRound = state.round + getTakeoverThresholds(state).takeoverCooldownRounds;

  if (biz) {
    biz.ownerId = newOwner.id;
  }

  const tile = state.tiles[corp.tileIndex];
  if (tile && tile.tileType === 'property') {
    if (tile.ownerId === prevOwnerId) {
      tile.ownerId = newOwner.id;
    }
    tile.history.unshift({
      round: state.round,
      event: `เปลี่ยนผู้ควบคุมกิจการ ${corp.name} (${method.toUpperCase()}) สู่ ${newOwner.name}`,
      actor: newOwner.name,
    });
    if (tile.history.length > 15) tile.history.length = 15;
  }

  corp.ownershipHistory.unshift({
    round: state.round,
    timestamp: Date.now(),
    method,
    actorId: newOwner.id,
    actorName: newOwner.name,
    previousOwnerId: prevOwnerId,
    newOwnerId: newOwner.id,
    amount,
    sharesTransferred,
    summary: `${newOwner.name} เข้าควบคุมกิจการ ${corp.name} จาก ${previousOwner?.name || 'ตลาดเปิด'} (${getShareholdingPct(corp, newOwner.id)}%)`,
  });
  if (corp.ownershipHistory.length > 40) corp.ownershipHistory.length = 40;

  emitTakeoverCinematic(state, {
    round: state.round,
    companyId: corp.id,
    companyName: corp.name,
    tileIndex: corp.tileIndex,
    method,
    buyerId: newOwner.id,
    buyerName: newOwner.name,
    buyerColor: newOwner.color,
    previousOwnerName: previousOwner?.name || 'ผู้ถือหุ้นเดิม',
    amount,
    ownershipPct: getShareholdingPct(corp, newOwner.id),
  });
}

// ==========================================
// 1. FRIENDLY ACQUISITION & NEGOTIATION
// ==========================================
export function submitFriendlyOffer(
  state: MatchState,
  buyerId: string,
  companyId: string,
  offeredPrice: number,
  options?: { lboLoanRatio?: number; message?: string; idempotencyKey?: string }
): EngineActionResult {
  syncCorporateEntities(state);
  if (state.phase !== 'playing') return { ok: false, error: 'สามารถยื่นข้อเสนอซื้อกิจการได้ระหว่างแข่งขันเท่านั้น', state };
  if (isDuplicateIdempotency(state, options?.idempotencyKey)) {
    return { ok: false, error: 'ข้ามคำสั่งข้อเสนอซื้อกิจการซ้ำซ้อน', state };
  }

  const buyer = state.players.find((p) => p.id === buyerId);
  const corp = state.corporations!.find((c) => c.id === companyId);
  if (!buyer || buyer.isBankrupt || !corp) {
    return { ok: false, error: 'ไม่พบข้อมูลผู้ซื้อหรือบริษัทเป้าหมาย', state };
  }
  if (corp.ownerId === buyer.id) {
    return { ok: false, error: 'คุณเป็นผู้ควบคุมบริษัทนี้อยู่แล้ว', state };
  }
  if (corp.lockedByTxId) {
    return { ok: false, error: 'บริษัทนี้กำลังอยู่ในธุรกรรมควบรวมอื่น โปรดรอสักครู่', state };
  }
  const seller = state.players.find((p) => p.id === corp.ownerId);
  if (!seller) return { ok: false, error: 'ไม่พบเจ้าของบริษัทเป้าหมาย', state };

  const thresholds = getTakeoverThresholds(state);
  if (state.round < corp.takeoverCooldownUntilRound) {
    return {
      ok: false,
      error: `บริษัทนี้อยู่ในระยะคุ้มครองหลังควบรวมจนถึงรอบที่ ${corp.takeoverCooldownUntilRound}`,
      state,
    };
  }

  const cleanPrice = Math.round(Number(offeredPrice) || 0);
  if (!Number.isFinite(cleanPrice) || cleanPrice <= 0) {
    return { ok: false, error: 'ราคาเสนอซื้อไม่ถูกต้อง', state };
  }

  const lboRatio = clamp(Number(options?.lboLoanRatio || 0), 0, thresholds.maxLboLeverageRatio);
  const val = calculateCompanyValuation(state, corp, cleanPrice, buyer.id, lboRatio);
  const minAllowed = Math.round(val.fairValue * 0.65);
  if (cleanPrice < minAllowed) {
    return {
      ok: false,
      error: `ราคาเสนอซื้อต่ำกว่าเกณฑ์ขั้นต่ำ (อย่างน้อย ฿${minAllowed.toLocaleString('th-TH')})`,
      state,
    };
  }
  if (buyer.cash < val.requiredCash) {
    return {
      ok: false,
      error: `เงินสดไม่เพียงพอสำหรับส่วนทุน (ต้องการ ฿${val.requiredCash.toLocaleString('th-TH')})`,
      state,
    };
  }

  // Prevent duplicate active offer from same buyer to same company
  const existing = state.takeoverOffers!.find(
    (o) => o.companyId === corp.id && o.buyerId === buyer.id && (o.status === 'pending' || o.status === 'countered')
  );
  if (existing) {
    return { ok: false, error: 'คุณมีข้อเสนอซื้อกิจการบริษัทนี้ที่รอการพิจารณาอยู่แล้ว', state };
  }

  const sellerShares = corp.shareholders[seller.id] || 0;
  const offer: TakeoverOffer = {
    id: `tkof_${uuidv4().slice(0, 8)}`,
    companyId: corp.id,
    companyName: corp.name,
    method: lboRatio > 0 ? 'lbo' : 'friendly',
    buyerId: buyer.id,
    buyerName: buyer.name,
    sellerId: seller.id,
    sellerName: seller.name,
    offeredPrice: cleanPrice,
    cashPortion: val.requiredCash,
    loanPortion: val.lboLoanAmount,
    sharesRequested: sellerShares,
    sharePctRequested: getShareholdingPct(corp, seller.id),
    fairValueAtOffer: val.fairValue,
    premiumPct: val.premiumDiscountPct,
    negotiationRound: 1,
    message: String(options?.message || `ข้อเสนอเข้าซื้อกิจการ ${corp.name} อย่างเป็นมิตร`).slice(0, 140),
    status: 'pending',
    createdRound: state.round,
    expiresRound: state.round + thresholds.offerExpirationRounds,
    createdAt: Date.now(),
    updatedAt: Date.now(),
  };

  state.takeoverOffers!.unshift(offer);
  if (state.takeoverOffers!.length > 60) state.takeoverOffers!.length = 60;

  addSystemChat(
    state,
    `${buyer.name} ยื่นข้อเสนอซื้อกิจการ ${corp.name} จาก ${seller.name} มูลค่า ฿${cleanPrice.toLocaleString('th-TH')} (${val.premiumDiscountPct >= 0 ? '+' : ''}${val.premiumDiscountPct}% จากมูลค่ายุติธรรม)`
  );

  // If seller is AI, evaluate automatically so solo/AI matches negotiate realistically
  if (seller.isAI) {
    const ratio = cleanPrice / Math.max(1, val.fairValue);
    if (ratio >= 1.12 || (seller.cash < 140_000 && ratio >= 0.98)) {
      return respondFriendlyOffer(state, seller.id, offer.id, 'accept');
    } else if (ratio >= 0.92) {
      const counterAmt = Math.round(val.fairValue * 1.15);
      return respondFriendlyOffer(state, seller.id, offer.id, 'counteroffer', counterAmt);
    } else {
      return respondFriendlyOffer(state, seller.id, offer.id, 'reject');
    }
  }

  state.updatedAt = Date.now();
  return { ok: true, message: `ส่งข้อเสนอซื้อกิจการ ${corp.name} ให้ ${seller.name} แล้ว`, state };
}

export function respondFriendlyOffer(
  state: MatchState,
  actorId: string,
  offerId: string,
  decision: 'accept' | 'reject' | 'counteroffer' | 'accept_counter' | 'cancel',
  counterPrice?: number,
  idempotencyKey?: string
): EngineActionResult {
  syncCorporateEntities(state);
  if (isDuplicateIdempotency(state, idempotencyKey)) {
    return { ok: false, error: 'ข้ามคำสั่งตอบกลับข้อเสนอซ้ำซ้อน', state };
  }
  const offer = state.takeoverOffers!.find((o) => o.id === offerId);
  if (!offer) return { ok: false, error: 'ไม่พบข้อเสนอซื้อกิจการนี้', state };
  if (offer.status !== 'pending' && offer.status !== 'countered') {
    return { ok: false, error: 'ข้อเสนอนี้ถูกดำเนินการหรือสิ้นสุดแล้ว', state };
  }
  if (state.round > offer.expiresRound) {
    offer.status = 'expired';
    return { ok: false, error: 'ข้อเสนอนี้หมดอายุแล้ว', state };
  }

  const corp = state.corporations!.find((c) => c.id === offer.companyId);
  const buyer = state.players.find((p) => p.id === offer.buyerId);
  const seller = state.players.find((p) => p.id === offer.sellerId);
  if (!corp || !buyer || !seller) {
    offer.status = 'cancelled';
    return { ok: false, error: 'บริษัทหรือคู่สัญญาไม่อยู่ในสถานะดำเนินการแล้ว', state };
  }

  if (decision === 'cancel') {
    if (actorId !== offer.buyerId) return { ok: false, error: 'เฉพาะผู้เสนอซื้อเท่านั้นที่ยกเลิกข้อเสนอได้', state };
    offer.status = 'cancelled';
    offer.updatedAt = Date.now();
    state.updatedAt = Date.now();
    return { ok: true, message: `ยกเลิกข้อเสนอซื้อกิจการ ${corp.name} แล้ว`, state };
  }

  if (decision === 'reject') {
    if (actorId !== offer.sellerId && actorId !== offer.buyerId) {
      return { ok: false, error: 'คุณไม่มีสิทธิ์ปฏิเสธข้อเสนอนี้', state };
    }
    offer.status = 'rejected';
    offer.updatedAt = Date.now();
    addSystemChat(state, `ข้อเสนอซื้อกิจการ ${corp.name} มูลค่า ฿${offer.offeredPrice.toLocaleString('th-TH')} ถูกปฏิเสธ`);
    state.updatedAt = Date.now();
    return { ok: true, message: `ปฏิเสธข้อเสนอซื้อกิจการ ${corp.name} แล้ว`, state };
  }

  if (decision === 'counteroffer') {
    if (actorId !== offer.sellerId) {
      return { ok: false, error: 'เฉพาะเจ้าของบริษัทเป้าหมายเท่านั้นที่ยื่นข้อเสนอโต้แย้งได้', state };
    }
    const nextPrice = Math.round(Number(counterPrice) || 0);
    if (!Number.isFinite(nextPrice) || nextPrice <= 0) {
      return { ok: false, error: 'ราคาโต้แย้งไม่ถูกต้อง', state };
    }
    if (offer.negotiationRound >= 5) {
      return { ok: false, error: 'ครบจำนวนรอบเจรจาสูงสุดแล้ว (5 รอบ)', state };
    }
    const lboRatio = offer.offeredPrice > 0 ? offer.loanPortion / offer.offeredPrice : 0;
    const val = calculateCompanyValuation(state, corp, nextPrice, buyer.id, lboRatio);
    offer.offeredPrice = nextPrice;
    offer.cashPortion = val.requiredCash;
    offer.loanPortion = val.lboLoanAmount;
    offer.fairValueAtOffer = val.fairValue;
    offer.premiumPct = val.premiumDiscountPct;
    offer.negotiationRound += 1;
    offer.status = 'countered';
    offer.updatedAt = Date.now();
    addSystemChat(
      state,
      `${seller.name} ยื่นราคาเจรจาโต้แย้งสำหรับ ${corp.name} ที่ ฿${nextPrice.toLocaleString('th-TH')} (รอบเจรจาที่ ${offer.negotiationRound})`
    );
    state.updatedAt = Date.now();
    return { ok: true, message: `ส่งราคาโต้แย้ง ฿${nextPrice.toLocaleString('th-TH')} ให้ ${buyer.name} แล้ว`, state };
  }

  // Final acceptance: seller accepts 'pending' OR buyer accepts 'countered'
  if (decision === 'accept' && (offer.status !== 'pending' || actorId !== offer.sellerId)) {
    return { ok: false, error: 'เฉพาะผู้ขายเท่านั้นที่อนุมัติข้อเสนอที่รออยู่ได้', state };
  }
  if (decision === 'accept_counter' && (offer.status !== 'countered' || actorId !== offer.buyerId)) {
    return { ok: false, error: 'เฉพาะผู้ซื้อเท่านั้นที่ยืนยันราคาเจรจาโต้แย้งได้', state };
  }

  if (corp.lockedByTxId) {
    return { ok: false, error: 'บริษัทถูกล็อกโดยธุรกรรมอื่นอยู่', state };
  }

  // Atomic Lock
  const lockId = `lock_${uuidv4().slice(0, 8)}`;
  corp.lockedByTxId = lockId;
  try {
    if (corp.ownerId !== seller.id) {
      offer.status = 'cancelled';
      return { ok: false, error: 'เจ้าของบริษัทเปลี่ยนแปลงก่อนการยืนยันข้อเสนอ', state };
    }

    const thresholds = getTakeoverThresholds(state);
    const lboRatio = offer.offeredPrice > 0 ? clamp(offer.loanPortion / offer.offeredPrice, 0, thresholds.maxLboLeverageRatio) : 0;
    const val = calculateCompanyValuation(state, corp, offer.offeredPrice, buyer.id, lboRatio);

    if (buyer.cash < val.requiredCash) {
      return { ok: false, error: `${buyer.name} มีเงินสดไม่เพียงพอสำหรับปิดดีล (ต้องการ ฿${val.requiredCash.toLocaleString('th-TH')})`, state };
    }

    const debit = applyAtomicCashChange(
      state,
      buyer,
      -val.requiredCash,
      'corporate_takeover',
      seller.name,
      `เข้าซื้อกิจการ ${corp.name} (${offer.method === 'lbo' ? 'LBO' : 'Friendly'})`,
      idempotencyKey
    );
    if (!debit.ok) return { ok: false, error: debit.error, state };

    // Create acquisition loan if leveraged
    if (val.lboLoanAmount > 0) {
      const rate = clamp(state.economy.interestRate + thresholds.lboInterestSpread, 0.05, 0.22);
      const totalRepayable = Math.round(val.lboLoanAmount * (1 + rate * (thresholds.lboTermRounds / 4)));
      buyer.loans.push({
        id: `lbo_${uuidv4().slice(0, 8)}`,
        loanType: 'business',
        principal: val.lboLoanAmount,
        remainingBalance: totalRepayable,
        interestRate: rate,
        roundsRemaining: thresholds.lboTermRounds,
        paymentPerRound: Math.ceil(totalRepayable / thresholds.lboTermRounds),
        createdRound: state.round,
        latePenaltyCount: 0,
      });
    }

    applyAtomicCashChange(
      state,
      seller,
      offer.offeredPrice,
      'corporate_takeover',
      buyer.name,
      `ขายกิจการ ${corp.name} ให้ ${buyer.name}`
    );

    const sellerShares = corp.shareholders[seller.id] || 0;
    delete corp.shareholders[seller.id];
    corp.shareholders[buyer.id] = (corp.shareholders[buyer.id] || 0) + sellerShares;
    enforceShareInvariant(corp);

    transferCorporateControlAtomic(
      state,
      corp,
      buyer,
      seller,
      offer.method,
      offer.offeredPrice,
      sellerShares
    );

    offer.status = 'accepted';
    offer.updatedAt = Date.now();
    // Cancel other pending offers for this company
    for (const other of state.takeoverOffers!) {
      if (other.id !== offer.id && other.companyId === corp.id && (other.status === 'pending' || other.status === 'countered')) {
        other.status = 'cancelled';
      }
    }

    recordTakeoverHistory(state, {
      round: state.round,
      companyId: corp.id,
      companyName: corp.name,
      method: offer.method,
      buyerId: buyer.id,
      buyerName: buyer.name,
      sellerId: seller.id,
      sellerName: seller.name,
      amount: offer.offeredPrice,
      loanAmount: val.lboLoanAmount,
      sharesTransferred: sellerShares,
      newOwnershipPct: getShareholdingPct(corp, buyer.id),
      summary: `${buyer.name} ปิดดีลซื้อกิจการ ${corp.name} จาก ${seller.name} มูลค่า ฿${offer.offeredPrice.toLocaleString('th-TH')}`,
    });

    recalcAllNetWorths(state);
    addSystemChat(
      state,
      `ปิดดีลควบรวมกิจการ! ${buyer.name} เข้าซื้อ ${corp.name} จาก ${seller.name} สำเร็จที่ ฿${offer.offeredPrice.toLocaleString('th-TH')}!`
    );
    state.updatedAt = Date.now();
    return { ok: true, message: `เข้าซื้อกิจการ ${corp.name} สำเร็จ!`, state };
  } finally {
    corp.lockedByTxId = null;
  }
}

// ==========================================
// 2. HOSTILE TAKEOVER & SHARE MARKET TRADING
// ==========================================
export function buyCorporateShares(
  state: MatchState,
  buyerId: string,
  companyId: string,
  sharesToBuy: number,
  options?: { allowHostileTender?: boolean; idempotencyKey?: string }
): EngineActionResult {
  syncCorporateEntities(state);
  if (state.phase !== 'playing') return { ok: false, error: 'ซื้อขายหุ้นองค์กรได้ระหว่างการแข่งขันเท่านั้น', state };
  if (isDuplicateIdempotency(state, options?.idempotencyKey)) {
    return { ok: false, error: 'ข้ามคำสั่งซื้อหุ้นองค์กรซ้ำซ้อน', state };
  }

  const buyer = state.players.find((p) => p.id === buyerId);
  const corp = state.corporations!.find((c) => c.id === companyId);
  if (!buyer || buyer.isBankrupt || !corp) {
    return { ok: false, error: 'ไม่พบข้อมูลผู้ลงทุนหรือบริษัทเป้าหมาย', state };
  }
  if (corp.lockedByTxId) {
    return { ok: false, error: 'บริษัทกำลังอยู่ระหว่างธุรกรรมอื่น', state };
  }

  const qty = Math.floor(Number(sharesToBuy) || 0);
  if (!Number.isFinite(qty) || qty <= 0) {
    return { ok: false, error: 'จำนวนหุ้นต้องมากกว่า 0', state };
  }

  const thresholds = getTakeoverThresholds(state);
  const isHostileActor = corp.ownerId !== buyer.id;

  if (isHostileActor && state.round < corp.defenseShieldUntilRound) {
    return {
      ok: false,
      error: `${corp.name} เปิดใช้มาตรการป้องกันการเทกโอเวอร์ (Poison Pill) จนถึงรอบที่ ${corp.defenseShieldUntilRound}`,
      state,
    };
  }
  if (isHostileActor && state.round < corp.takeoverCooldownUntilRound) {
    return {
      ok: false,
      error: `${corp.name} อยู่ในระยะคูลดาวน์หลังการเปลี่ยนเจ้าของจนถึงรอบที่ ${corp.takeoverCooldownUntilRound}`,
      state,
    };
  }

  const lockId = `lock_${uuidv4().slice(0, 8)}`;
  corp.lockedByTxId = lockId;
  try {
    const floatAvailable = corp.availableMarketShares;
    let fromFloat = Math.min(qty, floatAvailable);
    let fromHostileTender = 0;

    if (qty > floatAvailable) {
      if (!options?.allowHostileTender || !isHostileActor) {
        return {
          ok: false,
          error: `หุ้นในตลาดเปิดเหลือเพียง ${floatAvailable.toLocaleString('th-TH')} หุ้น (เปิดโหมด Hostile Tender เพื่อยื่นซื้อหุ้นจากผู้ถือหุ้นเดิม)`,
          state,
        };
      }
      const ownerShares = corp.shareholders[corp.ownerId] || 0;
      const needed = qty - floatAvailable;
      if (needed > ownerShares) {
        return { ok: false, error: 'จำนวนหุ้นที่ขอซื้อเกินจำนวนหุ้นทั้งหมดที่หมุนเวียนได้', state };
      }
      fromHostileTender = needed;
    }

    const baseCost = fromFloat * corp.sharePrice;
    // Hostile tender requires a 22% takeover premium paid directly to the target owner
    const tenderCost = Math.round(fromHostileTender * corp.sharePrice * 1.22);
    const brokerageFee = Math.round((baseCost + tenderCost) * 0.015);
    const totalCost = baseCost + tenderCost + brokerageFee;

    if (buyer.cash < totalCost) {
      return {
        ok: false,
        error: `เงินสดไม่เพียงพอ (ต้องใช้ ฿${totalCost.toLocaleString('th-TH')} รวมพรีเมียมและค่าธรรมเนียม)`,
        state,
      };
    }

    const tx = applyAtomicCashChange(
      state,
      buyer,
      -totalCost,
      'corporate_takeover',
      corp.name,
      `เข้าซื้อหุ้น ${corp.name} จำนวน ${qty.toLocaleString('th-TH')} หุ้น${fromHostileTender > 0 ? ' (Hostile Tender)' : ''}`,
      options?.idempotencyKey
    );
    if (!tx.ok) return { ok: false, error: tx.error, state };

    const prevOwner = state.players.find((p) => p.id === corp.ownerId) || null;
    if (fromHostileTender > 0 && prevOwner) {
      corp.shareholders[prevOwner.id] = Math.max(0, (corp.shareholders[prevOwner.id] || 0) - fromHostileTender);
      applyAtomicCashChange(
        state,
        prevOwner,
        tenderCost,
        'corporate_takeover',
        buyer.name,
        `รับชำระค่าหุ้นจากการเข้าซื้อ Hostile Tender ใน ${corp.name}`
      );
    }

    corp.availableMarketShares = Math.max(0, corp.availableMarketShares - fromFloat);
    corp.shareholders[buyer.id] = (corp.shareholders[buyer.id] || 0) + qty;
    enforceShareInvariant(corp);

    const buyerPct = getShareholdingPct(corp, buyer.id);
    const tier = getControlTier(buyerPct, thresholds);

    let controlFlipped = false;
    const nextController = findControllingOwner(corp, thresholds);
    if (nextController === buyer.id && corp.ownerId !== buyer.id && buyerPct >= thresholds.controlMinPct) {
      controlFlipped = true;
      transferCorporateControlAtomic(state, corp, buyer, prevOwner, 'hostile', totalCost, qty);
      addSystemChat(
        state,
        `HOSTILE TAKEOVER! ${buyer.name} กวาดซื้อหุ้น ${corp.name} แตะ ${buyerPct}% ยึดอำนาจควบคุมจาก ${prevOwner?.name || 'เจ้าของเดิม'}!`
      );
    } else if (isHostileActor && buyerPct >= thresholds.significantMinPct) {
      addSystemChat(
        state,
        `สัญญาณเตือนผู้ถือหุ้นใหญ่! ${buyer.name} สะสมหุ้น ${corp.name} ถึง ${buyerPct}% (${tier}) — ${prevOwner?.name || 'เจ้าของ'} ควรพิจารณาเปิดโล่ป้องกัน`
      );
    }

    recordTakeoverHistory(state, {
      round: state.round,
      companyId: corp.id,
      companyName: corp.name,
      method: 'hostile',
      buyerId: buyer.id,
      buyerName: buyer.name,
      sellerId: fromHostileTender > 0 ? prevOwner?.id || null : null,
      sellerName: fromHostileTender > 0 ? prevOwner?.name || 'ตลาดเปิด' : 'ตลาดเปิด',
      amount: totalCost,
      loanAmount: 0,
      sharesTransferred: qty,
      newOwnershipPct: buyerPct,
      summary: controlFlipped
        ? `${buyer.name} ทำ Hostile Takeover ยึด ${corp.name} สำเร็จ (${buyerPct}%)`
        : `${buyer.name} เข้าซื้อหุ้น ${corp.name} เพิ่ม ${qty.toLocaleString('th-TH')} หุ้น (ถือรวม ${buyerPct}%)`,
    });

    recalcAllNetWorths(state);
    state.updatedAt = Date.now();
    return {
      ok: true,
      message: controlFlipped
        ? `Hostile Takeover สำเร็จ! คุณยึดอำนาจควบคุม ${corp.name} (${buyerPct}%) แล้ว!`
        : `เข้าซื้อหุ้น ${corp.name} จำนวน ${qty.toLocaleString('th-TH')} หุ้นสำเร็จ (ถือครอง ${buyerPct}%)`,
      state,
    };
  } finally {
    corp.lockedByTxId = null;
  }
}

export function sellCorporateShares(
  state: MatchState,
  sellerId: string,
  companyId: string,
  sharesToSell: number,
  idempotencyKey?: string
): EngineActionResult {
  syncCorporateEntities(state);
  if (isDuplicateIdempotency(state, idempotencyKey)) {
    return { ok: false, error: 'ข้ามคำสั่งขายหุ้นซ้ำซ้อน', state };
  }
  const seller = state.players.find((p) => p.id === sellerId);
  const corp = state.corporations!.find((c) => c.id === companyId);
  const qty = Math.floor(Number(sharesToSell) || 0);
  if (!seller || !corp || !Number.isFinite(qty) || qty <= 0) {
    return { ok: false, error: 'คำสั่งขายหุ้นองค์กรไม่ถูกต้อง', state };
  }
  const held = corp.shareholders[seller.id] || 0;
  if (held < qty) {
    return { ok: false, error: `คุณถือหุ้นอยู่เพียง ${held.toLocaleString('th-TH')} หุ้น`, state };
  }
  // Controlling owner must retain at least 1 share unless transferring full ownership via takeover
  if (corp.ownerId === seller.id && held - qty < Math.ceil(corp.totalShares * 0.25)) {
    return {
      ok: false,
      error: 'ผู้ควบคุมกิจการต้องคงสัดส่วนหุ้นอย่างน้อย 25% (หากต้องการขายกิจการทั้งหมดให้ใช้การรับข้อเสนอหรือประมูล)',
      state,
    };
  }

  const gross = qty * corp.sharePrice;
  const proceeds = Math.round(gross * 0.975);
  const tx = applyAtomicCashChange(
    state,
    seller,
    proceeds,
    'corporate_takeover',
    'ตลาดหุ้นองค์กร',
    `ขายหุ้น ${corp.name} จำนวน ${qty.toLocaleString('th-TH')} หุ้น`,
    idempotencyKey
  );
  if (!tx.ok) return { ok: false, error: tx.error, state };

  corp.shareholders[seller.id] = held - qty;
  corp.availableMarketShares += qty;
  enforceShareInvariant(corp);
  recalcPlayerNetWorth(state, seller);
  state.updatedAt = Date.now();
  return { ok: true, message: `ขายหุ้น ${corp.name} รับเงินสุทธิ ฿${proceeds.toLocaleString('th-TH')}`, state };
}

export function activateTakeoverDefense(
  state: MatchState,
  ownerId: string,
  companyId: string,
  idempotencyKey?: string
): EngineActionResult {
  syncCorporateEntities(state);
  if (isDuplicateIdempotency(state, idempotencyKey)) {
    return { ok: false, error: 'ข้ามคำสั่งป้องกันเทกโอเวอร์ซ้ำซ้อน', state };
  }
  const owner = state.players.find((p) => p.id === ownerId);
  const corp = state.corporations!.find((c) => c.id === companyId);
  if (!owner || !corp) return { ok: false, error: 'ไม่พบข้อมูลบริษัท', state };
  if (corp.ownerId !== owner.id) {
    return { ok: false, error: 'เฉพาะผู้ควบคุมบริษัทเท่านั้นที่เปิดใช้โล่ป้องกันเทกโอเวอร์ได้', state };
  }

  const thresholds = getTakeoverThresholds(state);
  if (state.round < corp.defenseShieldUntilRound) {
    return { ok: false, error: `โล่ป้องกันเทกโอเวอร์ยังทำงานอยู่จนถึงรอบที่ ${corp.defenseShieldUntilRound}`, state };
  }

  const cost = Math.max(40_000, Math.round(corp.valuation * thresholds.defenseCostRate));
  if (owner.cash < cost) {
    return { ok: false, error: `ต้องใช้เงินสด ฿${cost.toLocaleString('th-TH')} เพื่อเปิดมาตรการ Poison Pill`, state };
  }

  const tx = applyAtomicCashChange(
    state,
    owner,
    -cost,
    'corporate_mgmt',
    corp.name,
    `เปิดมาตรการป้องกันเทกโอเวอร์ (Poison Pill) นาน ${thresholds.defenseDurationRounds} รอบ`,
    idempotencyKey
  );
  if (!tx.ok) return { ok: false, error: tx.error, state };

  // Poison pill issues 10% new defensive shares directly to controlling owner and dilutes sharePrice proportionally
  const bonusDefensiveShares = Math.round(corp.totalShares * 0.1);
  corp.totalShares += bonusDefensiveShares;
  corp.shareholders[owner.id] = (corp.shareholders[owner.id] || 0) + bonusDefensiveShares;
  corp.sharePrice = Math.max(10, Math.round(corp.valuation / Math.max(1, corp.totalShares)));
  corp.defenseShieldUntilRound = state.round + thresholds.defenseDurationRounds;
  enforceShareInvariant(corp);
  recalcAllNetWorths(state);

  recordTakeoverHistory(state, {
    round: state.round,
    companyId: corp.id,
    companyName: corp.name,
    method: 'defense',
    buyerId: owner.id,
    buyerName: owner.name,
    sellerId: null,
    sellerName: null,
    amount: cost,
    loanAmount: 0,
    sharesTransferred: bonusDefensiveShares,
    newOwnershipPct: getShareholdingPct(corp, owner.id),
    summary: `${owner.name} เปิดมาตรการ Poison Pill ป้องกัน ${corp.name} ถึงรอบที่ ${corp.defenseShieldUntilRound}`,
  });

  addSystemChat(
    state,
    `${owner.name} เปิดมาตรการป้องกันเทกโอเวอร์ (Poison Pill) ให้ ${corp.name} นาน ${thresholds.defenseDurationRounds} รอบ!`
  );
  state.updatedAt = Date.now();
  return { ok: true, message: `เปิดโล่ป้องกันเทกโอเวอร์ให้ ${corp.name} สำเร็จ!`, state };
}

// ==========================================
// 3. LEVERAGED BUYOUT (LBO)
// ==========================================
export function executeLeveragedBuyout(
  state: MatchState,
  buyerId: string,
  companyId: string,
  offerPrice: number,
  loanRatio: number,
  idempotencyKey?: string
): EngineActionResult {
  syncCorporateEntities(state);
  if (state.phase !== 'playing') return { ok: false, error: 'ทำรายการ LBO ได้ระหว่างแข่งขันเท่านั้น', state };
  if (isDuplicateIdempotency(state, idempotencyKey)) {
    return { ok: false, error: 'ข้ามคำสั่ง LBO ซ้ำซ้อน', state };
  }

  const buyer = state.players.find((p) => p.id === buyerId);
  const corp = state.corporations!.find((c) => c.id === companyId);
  if (!buyer || buyer.isBankrupt || !corp) {
    return { ok: false, error: 'ไม่พบผู้ซื้อหรือบริษัทเป้าหมาย', state };
  }
  if (corp.ownerId === buyer.id) {
    return { ok: false, error: 'คุณเป็นผู้ควบคุมบริษัทนี้อยู่แล้ว', state };
  }
  if (corp.lockedByTxId) {
    return { ok: false, error: 'บริษัทถูกล็อกโดยธุรกรรมอื่นอยู่', state };
  }

  const thresholds = getTakeoverThresholds(state);
  if (state.round < corp.defenseShieldUntilRound) {
    return { ok: false, error: `${corp.name} มีโล่ป้องกันเทกโอเวอร์จนถึงรอบที่ ${corp.defenseShieldUntilRound}`, state };
  }
  if (state.round < corp.takeoverCooldownUntilRound) {
    return { ok: false, error: `${corp.name} อยู่ในระยะคูลดาวน์จนถึงรอบที่ ${corp.takeoverCooldownUntilRound}`, state };
  }

  const cleanPrice = Math.round(Number(offerPrice) || 0);
  const safeRatio = clamp(Number(loanRatio) || 0, 0.1, thresholds.maxLboLeverageRatio);
  const val = calculateCompanyValuation(state, corp, cleanPrice, buyer.id, safeRatio);

  // Mandatory LBO buyout threshold: >= 122% of fair value to buy out incumbent shareholders directly
  const minLboPrice = Math.round(val.fairValue * 1.22);
  if (cleanPrice < minLboPrice) {
    return {
      ok: false,
      error: `การทำ Leveraged Buyout แบบปิดดีลทันทีต้องเสนอราคาอย่างน้อย ฿${minLboPrice.toLocaleString('th-TH')} (+22% จากมูลค่ายุติธรรม)`,
      state,
    };
  }
  if (val.requiredCash < Math.round(cleanPrice * thresholds.minAcquisitionCashRatio)) {
    return {
      ok: false,
      error: `ต้องใช้เงินสดตั้งต้นอย่างน้อย ${Math.round(thresholds.minAcquisitionCashRatio * 100)}% ของมูลค่าดีล`,
      state,
    };
  }
  if (buyer.cash < val.requiredCash) {
    return {
      ok: false,
      error: `เงินสดไม่เพียงพอสำหรับส่วนทุน LBO (ต้องการ ฿${val.requiredCash.toLocaleString('th-TH')})`,
      state,
    };
  }

  // Credit capacity check
  const existingDebt = buyer.loans.reduce((s, l) => s + l.remainingBalance, 0);
  const maxDebtCapacity = Math.max(800_000, Math.round(buyer.netWorth * 1.45 + corp.valuation * 0.65));
  if (existingDebt + val.lboLoanAmount > maxDebtCapacity) {
    return {
      ok: false,
      error: `วงเงินสินเชื่อ LBO เกินเพดานเครดิตที่ได้รับอนุมัติ (วงเงินคงเหลือ ฿${Math.max(0, maxDebtCapacity - existingDebt).toLocaleString('th-TH')})`,
      state,
    };
  }

  const seller = state.players.find((p) => p.id === corp.ownerId);
  if (!seller) return { ok: false, error: 'ไม่พบเจ้าของเดิม', state };

  const lockId = `lock_${uuidv4().slice(0, 8)}`;
  corp.lockedByTxId = lockId;
  try {
    const debit = applyAtomicCashChange(
      state,
      buyer,
      -val.requiredCash,
      'corporate_takeover',
      seller.name,
      `Leveraged Buyout (LBO) เข้าซื้อ ${corp.name} (เงินสด ฿${val.requiredCash.toLocaleString('th-TH')} + กู้ ฿${val.lboLoanAmount.toLocaleString('th-TH')})`,
      idempotencyKey
    );
    if (!debit.ok) return { ok: false, error: debit.error, state };

    const rate = clamp(state.economy.interestRate + thresholds.lboInterestSpread, 0.05, 0.22);
    const totalRepayable = Math.round(val.lboLoanAmount * (1 + rate * (thresholds.lboTermRounds / 4)));
    buyer.loans.push({
      id: `lbo_${uuidv4().slice(0, 8)}`,
      loanType: 'business',
      principal: val.lboLoanAmount,
      remainingBalance: totalRepayable,
      interestRate: rate,
      roundsRemaining: thresholds.lboTermRounds,
      paymentPerRound: Math.ceil(totalRepayable / thresholds.lboTermRounds),
      createdRound: state.round,
      latePenaltyCount: 0,
    });
    buyer.creditScore = clamp(buyer.creditScore - 18, 300, 850);

    applyAtomicCashChange(
      state,
      seller,
      cleanPrice,
      'corporate_takeover',
      buyer.name,
      `รับชำระเงินจากการเข้าซื้อกิจการแบบ LBO (${corp.name})`
    );

    const sellerShares = corp.shareholders[seller.id] || 0;
    delete corp.shareholders[seller.id];
    corp.shareholders[buyer.id] = (corp.shareholders[buyer.id] || 0) + sellerShares;
    corp.outstandingLoans += Math.round(val.lboLoanAmount * 0.25);
    corp.liabilities = corp.outstandingLoans;
    enforceShareInvariant(corp);

    transferCorporateControlAtomic(state, corp, buyer, seller, 'lbo', cleanPrice, sellerShares);

    recordTakeoverHistory(state, {
      round: state.round,
      companyId: corp.id,
      companyName: corp.name,
      method: 'lbo',
      buyerId: buyer.id,
      buyerName: buyer.name,
      sellerId: seller.id,
      sellerName: seller.name,
      amount: cleanPrice,
      loanAmount: val.lboLoanAmount,
      sharesTransferred: sellerShares,
      newOwnershipPct: getShareholdingPct(corp, buyer.id),
      summary: `${buyer.name} ปิดดีล LBO เข้าซื้อ ${corp.name} มูลค่า ฿${cleanPrice.toLocaleString('th-TH')} (สินเชื่อ ฿${val.lboLoanAmount.toLocaleString('th-TH')})`,
    });

    recalcAllNetWorths(state);
    addSystemChat(
      state,
      `LEVERAGED BUYOUT! ${buyer.name} ใช้เงินทุนผสมสินเชื่อเข้าซื้อ ${corp.name} มูลค่า ฿${cleanPrice.toLocaleString('th-TH')}!`
    );
    state.updatedAt = Date.now();
    return { ok: true, message: `ปิดดีล LBO เข้าซื้อ ${corp.name} สำเร็จ!`, state };
  } finally {
    corp.lockedByTxId = null;
  }
}

// ==========================================
// 4. COMPETITIVE TAKEOVER BIDDING ARENA
// ==========================================
export function startTakeoverAuction(
  state: MatchState,
  initiatorId: string,
  companyId: string,
  openingBid?: number,
  idempotencyKey?: string
): EngineActionResult {
  syncCorporateEntities(state);
  if (state.phase !== 'playing') return { ok: false, error: 'เปิดประมูลเทกโอเวอร์ได้ระหว่างแข่งขันเท่านั้น', state };
  if (isDuplicateIdempotency(state, idempotencyKey)) {
    return { ok: false, error: 'ข้ามคำสั่งเปิดประมูลซ้ำซ้อน', state };
  }
  if (state.activeTakeoverAuction && state.activeTakeoverAuction.status === 'active') {
    return { ok: false, error: 'ขณะนี้มีการประมูลเข้าซื้อกิจการเปิดอยู่แล้ว', state };
  }

  const initiator = state.players.find((p) => p.id === initiatorId);
  const corp = state.corporations!.find((c) => c.id === companyId);
  if (!initiator || initiator.isBankrupt || !corp) {
    return { ok: false, error: 'ไม่พบข้อมูลผู้เริ่มประมูลหรือบริษัทเป้าหมาย', state };
  }
  if (corp.lockedByTxId) {
    return { ok: false, error: 'บริษัทกำลังอยู่ระหว่างธุรกรรมอื่น', state };
  }
  if (initiator.id !== corp.ownerId && state.round < corp.defenseShieldUntilRound) {
    return { ok: false, error: `${corp.name} มีโล่ป้องกันเทกโอเวอร์จนถึงรอบที่ ${corp.defenseShieldUntilRound}`, state };
  }

  const val = calculateCompanyValuation(state, corp);
  const minOpening = initiator.id === corp.ownerId ? Math.round(val.fairValue * 0.9) : Math.round(val.fairValue * 1.15);
  const startAmt = Math.max(minOpening, Math.round(Number(openingBid) || minOpening));

  if (initiator.id !== corp.ownerId && initiator.cash < Math.round(startAmt * 0.4)) {
    return {
      ok: false,
      error: `ผู้เปิดประมูลเทกโอเวอร์ต้องมีสภาพคล่องอย่างน้อย 40% ของราคาตั้งต้น (฿${Math.round(startAmt * 0.4).toLocaleString('th-TH')})`,
      state,
    };
  }

  const minIncrement = Math.max(20_000, Math.round(startAmt * 0.05));
  const auction: TakeoverAuction = {
    id: `tkauc_${uuidv4().slice(0, 8)}`,
    companyId: corp.id,
    companyName: corp.name,
    tileIndex: corp.tileIndex,
    targetOwnerId: corp.ownerId,
    initiatorId: initiator.id,
    startingBid: startAmt,
    currentBid: startAmt,
    minIncrement,
    highestBidderId: initiator.id === corp.ownerId ? null : initiator.id,
    highestBidderName: initiator.id === corp.ownerId ? null : initiator.name,
    highestBidderLoanPortion: 0,
    bids:
      initiator.id === corp.ownerId
        ? []
        : [
            {
              playerId: initiator.id,
              playerName: initiator.name,
              amount: startAmt,
              lboLoanPortion: 0,
              timestamp: Date.now(),
            },
          ],
    status: 'active',
    startedRound: state.round,
    endsAt: Date.now() + 30_000,
  };

  state.activeTakeoverAuction = auction;
  addSystemChat(
    state,
    `เปิดศึกประมูลเข้าซื้อกิจการ ${corp.name}! ราคาตั้งต้น ฿${startAmt.toLocaleString('th-TH')} (เปิดรับราคาแข่ง 30 วินาที)`
  );
  state.updatedAt = Date.now();
  return { ok: true, message: `เปิดการประมูลเข้าซื้อ ${corp.name} แล้ว!`, state };
}

export function placeTakeoverAuctionBid(
  state: MatchState,
  bidderId: string,
  amount: number,
  lboLoanPortion = 0,
  idempotencyKey?: string
): EngineActionResult {
  syncCorporateEntities(state);
  const auction = state.activeTakeoverAuction;
  if (!auction || auction.status !== 'active') {
    return { ok: false, error: 'ไม่มีการประมูลเทกโอเวอร์ที่กำลังเปิดอยู่', state };
  }
  if (isDuplicateIdempotency(state, idempotencyKey)) {
    return { ok: false, error: 'ข้ามคำสั่งเสนอราคาซ้ำซ้อน', state };
  }

  const bidder = state.players.find((p) => p.id === bidderId);
  if (!bidder || bidder.isBankrupt) return { ok: false, error: 'ผู้เสนอราคาไม่ถูกต้อง', state };
  if (bidder.id === auction.targetOwnerId) {
    return { ok: false, error: 'เจ้าของบริษัทเป้าหมายไม่สามารถยื่นประมูลซื้อของตนเองได้', state };
  }

  const minNext = auction.highestBidderId ? auction.currentBid + auction.minIncrement : auction.startingBid;
  const bidAmt = Math.round(Number(amount) || 0);
  if (!Number.isFinite(bidAmt) || bidAmt < minNext) {
    return { ok: false, error: `ราคาประมูลขั้นต่ำถัดไปคือ ฿${minNext.toLocaleString('th-TH')}`, state };
  }

  const thresholds = getTakeoverThresholds(state);
  const maxLoan = Math.round(bidAmt * thresholds.maxLboLeverageRatio);
  const loanAmt = clamp(Math.round(Number(lboLoanPortion) || 0), 0, maxLoan);
  const cashNeeded = bidAmt - loanAmt;

  if (bidder.cash < cashNeeded) {
    return {
      ok: false,
      error: `เงินสดไม่เพียงพอสำหรับราคานี้ (ต้องใช้เงินสด ฿${cashNeeded.toLocaleString('th-TH')})`,
      state,
    };
  }

  auction.currentBid = bidAmt;
  auction.highestBidderId = bidder.id;
  auction.highestBidderName = bidder.name;
  auction.highestBidderLoanPortion = loanAmt;
  auction.bids.unshift({
    playerId: bidder.id,
    playerName: bidder.name,
    amount: bidAmt,
    lboLoanPortion: loanAmt,
    timestamp: Date.now(),
  });
  auction.endsAt = Math.max(auction.endsAt, Date.now() + 10_000);
  addSystemChat(state, `${bidder.name} เสนอราคาประมูลเข้าซื้อ ${auction.companyName} ที่ ฿${bidAmt.toLocaleString('th-TH')}!`);
  state.updatedAt = Date.now();
  return { ok: true, message: `เสนอราคาประมูล ฿${bidAmt.toLocaleString('th-TH')} สำเร็จ`, state };
}

export function settleTakeoverAuction(state: MatchState): EngineActionResult {
  syncCorporateEntities(state);
  const auction = state.activeTakeoverAuction;
  if (!auction || auction.status !== 'active') {
    return { ok: false, error: 'ไม่มีการประมูลเทกโอเวอร์ที่เปิดอยู่', state };
  }

  const corp = state.corporations!.find((c) => c.id === auction.companyId);
  if (!corp || !auction.highestBidderId) {
    auction.status = 'settled';
    addSystemChat(state, `ปิดประมูลเทกโอเวอร์ ${auction.companyName} โดยไม่มีผู้ชนะประมูล`);
    state.activeTakeoverAuction = null;
    state.updatedAt = Date.now();
    return { ok: true, message: 'ปิดประมูลโดยไม่มีผู้เสนอราคา', state };
  }

  const winner = state.players.find((p) => p.id === auction.highestBidderId);
  const seller = state.players.find((p) => p.id === auction.targetOwnerId);
  if (!winner || winner.isBankrupt || !seller) {
    auction.status = 'cancelled';
    state.activeTakeoverAuction = null;
    return { ok: false, error: 'ผู้ชนะหรือผู้ขายไม่อยู่ในสถานะที่รับโอนได้', state };
  }

  const thresholds = getTakeoverThresholds(state);
  const loanAmt = clamp(auction.highestBidderLoanPortion, 0, Math.round(auction.currentBid * thresholds.maxLboLeverageRatio));
  const cashNeeded = auction.currentBid - loanAmt;
  if (winner.cash < cashNeeded) {
    auction.status = 'cancelled';
    addAuditAlert(
      state,
      'security',
      'warning',
      `${winner.name} มีเงินสดไม่พอปิดยอดประมูลเทกโอเวอร์ ${corp.name} ระบบยกเลิกการประมูล`,
      [winner.id, seller.id]
    );
    state.activeTakeoverAuction = null;
    return { ok: false, error: 'ผู้ชนะประมูลมีเงินสดไม่เพียงพอตอนปิดประมูล', state };
  }

  const lockId = `lock_${uuidv4().slice(0, 8)}`;
  corp.lockedByTxId = lockId;
  try {
    applyAtomicCashChange(
      state,
      winner,
      -cashNeeded,
      'corporate_takeover',
      seller.name,
      `ชนะการประมูลเข้าซื้อกิจการ ${corp.name} (Competitive Bidding)`
    );

    if (loanAmt > 0) {
      const rate = clamp(state.economy.interestRate + thresholds.lboInterestSpread, 0.05, 0.22);
      const totalRepayable = Math.round(loanAmt * (1 + rate * (thresholds.lboTermRounds / 4)));
      winner.loans.push({
        id: `tkauc_l_${uuidv4().slice(0, 6)}`,
        loanType: 'business',
        principal: loanAmt,
        remainingBalance: totalRepayable,
        interestRate: rate,
        roundsRemaining: thresholds.lboTermRounds,
        paymentPerRound: Math.ceil(totalRepayable / thresholds.lboTermRounds),
        createdRound: state.round,
        latePenaltyCount: 0,
      });
    }

    applyAtomicCashChange(
      state,
      seller,
      auction.currentBid,
      'corporate_takeover',
      winner.name,
      `รับเงินจากการประมูลขายกิจการ ${corp.name}`
    );

    const sellerShares = corp.shareholders[seller.id] || 0;
    delete corp.shareholders[seller.id];
    corp.shareholders[winner.id] = (corp.shareholders[winner.id] || 0) + sellerShares;
    enforceShareInvariant(corp);

    transferCorporateControlAtomic(state, corp, winner, seller, 'competitive', auction.currentBid, sellerShares);

    recordTakeoverHistory(state, {
      round: state.round,
      companyId: corp.id,
      companyName: corp.name,
      method: 'competitive',
      buyerId: winner.id,
      buyerName: winner.name,
      sellerId: seller.id,
      sellerName: seller.name,
      amount: auction.currentBid,
      loanAmount: loanAmt,
      sharesTransferred: sellerShares,
      newOwnershipPct: getShareholdingPct(corp, winner.id),
      summary: `${winner.name} ชนะศึกประมูลเข้าซื้อ ${corp.name} ที่ราคา ฿${auction.currentBid.toLocaleString('th-TH')}`,
    });

    auction.status = 'settled';
    state.activeTakeoverAuction = null;
    recalcAllNetWorths(state);
    addSystemChat(
      state,
      `ปิดศึกประมูลเทกโอเวอร์! ${winner.name} คว้ากิจการ ${corp.name} ที่ราคา ฿${auction.currentBid.toLocaleString('th-TH')}!`
    );
    state.updatedAt = Date.now();
    return { ok: true, message: `${winner.name} ชนะการประมูลเข้าซื้อ ${corp.name}!`, state };
  } finally {
    corp.lockedByTxId = null;
  }
}

// ==========================================
// 5. POST-ACQUISITION CORPORATE MANAGEMENT
// ==========================================
export type CorporateMgmtAction =
  | 'appoint_manager'
  | 'rename_rebrand'
  | 'set_strategy'
  | 'expand_branch'
  | 'invest_facility'
  | 'adjust_budget'
  | 'set_dividend'
  | 'restructure_debt'
  | 'issue_shares'
  | 'buyback_shares'
  | 'merge_company'
  | 'sell_branch';

export function manageControlledCompany(
  state: MatchState,
  actorId: string,
  companyId: string,
  action: CorporateMgmtAction,
  params?: {
    managerName?: string;
    newName?: string;
    brandTagline?: string;
    strategy?: CorporateStrategy;
    budgetMultiplier?: number;
    dividendRatio?: number;
    debtPayAmount?: number;
    shareCount?: number;
    mergeTargetCompanyId?: string;
    idempotencyKey?: string;
  }
): EngineActionResult {
  syncCorporateEntities(state);
  if (isDuplicateIdempotency(state, params?.idempotencyKey)) {
    return { ok: false, error: 'ข้ามคำสั่งบริหารองค์กรซ้ำซ้อน', state };
  }

  const actor = state.players.find((p) => p.id === actorId);
  const corp = state.corporations!.find((c) => c.id === companyId);
  if (!actor || actor.isBankrupt || !corp) {
    return { ok: false, error: 'ไม่พบผู้บริหารหรือบริษัทเป้าหมาย', state };
  }

  const thresholds = getTakeoverThresholds(state);
  const pct = getShareholdingPct(corp, actor.id);
  const hasControl = corp.ownerId === actor.id && pct >= thresholds.controlMinPct;
  const hasStrongControl = corp.ownerId === actor.id && pct >= thresholds.strongControlMinPct;

  if (!hasControl) {
    return {
      ok: false,
      error: `ต้องถือหุ้นควบคุมอย่างน้อย ${thresholds.controlMinPct}% จึงจะบริหารจัดการองค์กรนี้ได้ (ปัจจุบัน ${pct}%)`,
      state,
    };
  }

  const biz = state.businesses.find((b) => b.id === corp.businessId);

  switch (action) {
    case 'appoint_manager': {
      const cleanMgr = String(params?.managerName || '').trim().slice(0, 32) || `${actor.name} Executive`;
      const fee = 25_000;
      if (actor.cash < fee) return { ok: false, error: `ต้องใช้ค่าว่าจ้างผู้บริหาร ฿${fee.toLocaleString('th-TH')}`, state };
      const tx = applyAtomicCashChange(state, actor, -fee, 'corporate_mgmt', corp.name, `แต่งตั้งผู้บริหาร ${cleanMgr} ประจำ ${corp.name}`, params?.idempotencyKey);
      if (!tx.ok) return { ok: false, error: tx.error, state };
      corp.appointedManager = cleanMgr;
      if (biz) {
        biz.customerSatisfaction = clamp(biz.customerSatisfaction + 8, 0, 100);
        biz.reputation = clamp(biz.reputation + 6, 0, 100);
      }
      break;
    }

    case 'rename_rebrand': {
      const nextName = String(params?.newName || '').trim().slice(0, 36);
      if (!nextName || nextName.length < 2) return { ok: false, error: 'ชื่อบริษัทใหม่ต้องมีความยาวอย่างน้อย 2 ตัวอักษร', state };
      const fee = 30_000;
      if (actor.cash < fee) return { ok: false, error: `ค่าจดทะเบียนรีแบรนด์ ฿${fee.toLocaleString('th-TH')}`, state };
      const tx = applyAtomicCashChange(state, actor, -fee, 'corporate_mgmt', corp.name, `เปลี่ยนชื่อและรีแบรนด์เป็น "${nextName}"`, params?.idempotencyKey);
      if (!tx.ok) return { ok: false, error: tx.error, state };
      corp.name = nextName;
      if (params?.brandTagline) corp.brandTagline = String(params.brandTagline).trim().slice(0, 48);
      if (biz) biz.name = nextName;
      corp.ownershipHistory.unshift({
        round: state.round,
        timestamp: Date.now(),
        method: 'management',
        actorId: actor.id,
        actorName: actor.name,
        previousOwnerId: corp.ownerId,
        newOwnerId: corp.ownerId,
        amount: fee,
        sharesTransferred: 0,
        summary: `รีแบรนด์บริษัทเป็น "${nextName}"`,
      });
      break;
    }

    case 'set_strategy': {
      const valid: CorporateStrategy[] = ['balanced', 'aggressive_growth', 'cost_optimization', 'premium_brand', 'dividend_focus'];
      const strat = params?.strategy;
      if (!strat || !valid.includes(strat)) return { ok: false, error: 'กลยุทธ์องค์กรไม่ถูกต้อง', state };
      corp.strategy = strat;
      if (strat === 'dividend_focus' && corp.dividendPayoutRatio < 0.35) {
        corp.dividendPayoutRatio = 0.4;
      }
      break;
    }

    case 'expand_branch': {
      if (corp.branches >= 8) return { ok: false, error: 'ขยายสาขาครบเพดานสูงสุด 8 สาขาแล้ว', state };
      const cost = Math.round(95_000 + corp.branches * 55_000);
      if (actor.cash < cost) return { ok: false, error: `ต้องใช้เงินลงทุนขยายสาขา ฿${cost.toLocaleString('th-TH')}`, state };
      const tx = applyAtomicCashChange(state, actor, -cost, 'corporate_mgmt', corp.name, `ขยายสาขาที่ ${corp.branches + 1} ของ ${corp.name}`, params?.idempotencyKey);
      if (!tx.ok) return { ok: false, error: tx.error, state };
      corp.branches += 1;
      break;
    }

    case 'invest_facility': {
      if (corp.facilityLevel >= 5) return { ok: false, error: 'โครงสร้างพื้นฐานและอุปกรณ์อยู่ในระดับสูงสุด (Lv.5) แล้ว', state };
      const cost = Math.round(80_000 + corp.facilityLevel * 50_000);
      if (actor.cash < cost) return { ok: false, error: `ต้องใช้งบลงทุนอุปกรณ์ ฿${cost.toLocaleString('th-TH')}`, state };
      const tx = applyAtomicCashChange(state, actor, -cost, 'corporate_mgmt', corp.name, `อัปเกรดสิ่งอำนวยความสะดวก ${corp.name} เป็น Lv.${corp.facilityLevel + 1}`, params?.idempotencyKey);
      if (!tx.ok) return { ok: false, error: tx.error, state };
      corp.facilityLevel += 1;
      if (biz) biz.maintenanceHealth = 100;
      break;
    }

    case 'adjust_budget': {
      const mult = clamp(Number(params?.budgetMultiplier || 1), 0.8, 1.35);
      corp.operatingBudgetMultiplier = Number(mult.toFixed(2));
      break;
    }

    case 'set_dividend': {
      const ratio = clamp(Number(params?.dividendRatio ?? 0.2), 0, 0.6);
      corp.dividendPayoutRatio = Number(ratio.toFixed(2));
      break;
    }

    case 'restructure_debt': {
      if (corp.outstandingLoans <= 0) return { ok: false, error: 'บริษัทนี้ไม่มีหนี้สินคงค้างให้ปรับโครงสร้าง', state };
      const pay = Math.min(corp.outstandingLoans, Math.max(25_000, Math.round(Number(params?.debtPayAmount) || corp.outstandingLoans)));
      if (actor.cash < pay) return { ok: false, error: `เงินสดไม่เพียงพอ (ต้องการ ฿${pay.toLocaleString('th-TH')})`, state };
      const tx = applyAtomicCashChange(state, actor, -pay, 'corporate_mgmt', corp.name, `ปรับโครงสร้างและลดหนี้สินองค์กร ${corp.name}`, params?.idempotencyKey);
      if (!tx.ok) return { ok: false, error: tx.error, state };
      corp.outstandingLoans = Math.max(0, corp.outstandingLoans - pay);
      corp.liabilities = corp.outstandingLoans;
      break;
    }

    case 'issue_shares': {
      const issueCount = clamp(Math.floor(Number(params?.shareCount) || 1_000), 500, 5_000);
      const proceeds = Math.round(issueCount * corp.sharePrice * 0.92);
      const tx = applyAtomicCashChange(state, actor, proceeds, 'corporate_mgmt', corp.name, `ออกหุ้นเพิ่มทุน ${issueCount.toLocaleString('th-TH')} หุ้นใน ${corp.name}`, params?.idempotencyKey);
      if (!tx.ok) return { ok: false, error: tx.error, state };
      corp.totalShares += issueCount;
      corp.availableMarketShares += issueCount;
      enforceShareInvariant(corp);
      break;
    }

    case 'buyback_shares': {
      const count = Math.min(corp.availableMarketShares, Math.max(100, Math.floor(Number(params?.shareCount) || 500)));
      if (count <= 0) return { ok: false, error: 'ไม่มีหุ้นเหลือในตลาดเปิดให้ซื้อคืนแล้ว', state };
      const cost = Math.round(count * corp.sharePrice * 1.04);
      if (actor.cash < cost) return { ok: false, error: `เงินสดไม่พอซื้อหุ้นคืน (ต้องการ ฿${cost.toLocaleString('th-TH')})`, state };
      const tx = applyAtomicCashChange(state, actor, -cost, 'corporate_mgmt', corp.name, `ซื้อหุ้นคืน ${count.toLocaleString('th-TH')} หุ้น เพิ่มสัดส่วนควบคุมใน ${corp.name}`, params?.idempotencyKey);
      if (!tx.ok) return { ok: false, error: tx.error, state };
      corp.availableMarketShares -= count;
      corp.shareholders[actor.id] = (corp.shareholders[actor.id] || 0) + count;
      enforceShareInvariant(corp);
      break;
    }

    case 'merge_company': {
      if (!hasStrongControl) {
        return {
          ok: false,
          error: `การควบรวมกิจการต้องถือหุ้นอำนาจควบคุมสูงอย่างน้อย ${thresholds.strongControlMinPct}% (ปัจจุบัน ${pct}%)`,
          state,
        };
      }
      const target = state.corporations!.find((c) => c.id === params?.mergeTargetCompanyId && c.id !== corp.id);
      if (!target) return { ok: false, error: 'ไม่พบบริษัทคู่ควบรวมที่เลือก', state };
      const targetPct = getShareholdingPct(target, actor.id);
      if (target.ownerId !== actor.id || targetPct < thresholds.strongControlMinPct) {
        return {
          ok: false,
          error: `ต้องถือหุ้นอย่างน้อย ${thresholds.strongControlMinPct}% ในบริษัทเป้าหมายก่อนควบรวม`,
          state,
        };
      }
      const mergerFee = 50_000;
      if (actor.cash < mergerFee) return { ok: false, error: `ต้องใช้ค่าธรรมเนียมควบรวมกิจการ ฿${mergerFee.toLocaleString('th-TH')}`, state };
      const tx = applyAtomicCashChange(state, actor, -mergerFee, 'corporate_mgmt', corp.name, `ควบรวม ${target.name} เข้ากับ ${corp.name}`, params?.idempotencyKey);
      if (!tx.ok) return { ok: false, error: tx.error, state };

      corp.branches = Math.min(10, corp.branches + target.branches);
      corp.mergedSubsidiaries.push(target.name);
      corp.ownershipHistory.unshift({
        round: state.round,
        timestamp: Date.now(),
        method: 'merger',
        actorId: actor.id,
        actorName: actor.name,
        previousOwnerId: target.ownerId,
        newOwnerId: corp.ownerId,
        amount: target.valuation,
        sharesTransferred: 0,
        summary: `ควบรวมกิจการ ${target.name} เข้าเป็นส่วนหนึ่งของ ${corp.name}`,
      });

      // Remove merged business & corporation cleanly
      state.businesses = state.businesses.filter((b) => b.id !== target.businessId);
      state.corporations = state.corporations!.filter((c) => c.id !== target.id);

      recordTakeoverHistory(state, {
        round: state.round,
        companyId: corp.id,
        companyName: corp.name,
        method: 'merger',
        buyerId: actor.id,
        buyerName: actor.name,
        sellerId: null,
        sellerName: null,
        amount: target.valuation,
        loanAmount: 0,
        sharesTransferred: 0,
        newOwnershipPct: getShareholdingPct(corp, actor.id),
        summary: `${actor.name} ควบรวม ${target.name} เข้าสู่ ${corp.name} เพิ่มสาขารวมเป็น ${corp.branches} สาขา`,
      });
      addSystemChat(state, `ควบรวมองค์กรสำเร็จ! ${actor.name} รวม ${target.name} เข้ากับ ${corp.name}!`);
      break;
    }

    case 'sell_branch': {
      if (corp.branches <= 1) {
        return { ok: false, error: 'ต้องคงสาขาหลักไว้อย่างน้อย 1 สาขา', state };
      }
      const proceeds = Math.round(70_000 + corp.branches * 38_000);
      const tx = applyAtomicCashChange(state, actor, proceeds, 'corporate_mgmt', corp.name, `ขายสาขาย่อยของ ${corp.name} เพื่อเสริมสภาพคล่อง`, params?.idempotencyKey);
      if (!tx.ok) return { ok: false, error: tx.error, state };
      corp.branches -= 1;
      recordTakeoverHistory(state, {
        round: state.round,
        companyId: corp.id,
        companyName: corp.name,
        method: 'divestiture',
        buyerId: actor.id,
        buyerName: actor.name,
        sellerId: actor.id,
        sellerName: actor.name,
        amount: proceeds,
        loanAmount: 0,
        sharesTransferred: 0,
        newOwnershipPct: pct,
        summary: `ขายสินทรัพย์สาขาย่อยของ ${corp.name} รับกระแสเงินสด ฿${proceeds.toLocaleString('th-TH')}`,
      });
      break;
    }

    default:
      return { ok: false, error: 'ไม่รู้จักคำสั่งบริหารองค์กร', state };
  }

  syncCorporateEntities(state);
  recalcAllNetWorths(state);
  state.updatedAt = Date.now();
  return { ok: true, message: `อัปเดตการบริหารจัดการ ${corp.name} สำเร็จ`, state };
}

// ==========================================
// 6. ROUND TICK: EXPIRATIONS, DIVIDENDS & EMPIRE HISTORY
// ==========================================
export function recordEmpireHistorySnapshot(state: MatchState): void {
  ensureTakeoverStateContainers(state);
  for (const p of state.players) {
    const ownedProps = state.tiles.filter((t) => t.tileType === 'property' && t.ownerId === p.id);
    const ownedBiz = state.businesses.filter((b) => b.ownerId === p.id);
    const propVal = ownedProps.reduce(
      (s, t) => s + Math.round((t.marketValue + t.developmentLevel * t.purchasePrice * 0.42) * (t.isMortgaged ? 0.5 : 1)),
      0
    );
    const bizVal = ownedBiz.reduce((s, b) => {
      const tpl = BUSINESS_TEMPLATES.find((x) => x.id === b.templateId);
      return s + Math.round((tpl?.setupCost || 120_000) * (0.85 + b.level * 0.35));
    }, 0);
    const stockVal = Object.values(p.holdings).reduce((s, h) => {
      const comp = state.stocks.find((st) => st.id === h.companyId);
      return s + (comp ? h.shares * comp.price : 0);
    }, 0);
    const totalAssets = Math.round(p.cash + p.depositBalance + propVal + bizVal + stockVal);
    const totalLiabilities = Math.round(p.loans.reduce((s, l) => s + l.remainingBalance, 0));

    const roundRev = ownedBiz.reduce((s, b) => s + (b.lastReport.revenue || 0), 0);
    const roundExp = ownedBiz.reduce(
      (s, b) =>
        s +
        b.lastReport.operatingCost +
        b.lastReport.salary +
        b.lastReport.rawMaterialsCost +
        b.lastReport.utilities +
        b.lastReport.marketing +
        b.lastReport.maintenance +
        b.lastReport.tax,
      0
    );
    const point: EmpireHistoryPoint = {
      round: state.round,
      cash: Math.round(p.cash),
      totalAssets,
      totalLiabilities,
      netWorth: Math.round(p.netWorth),
      revenue: Math.round(roundRev),
      expenses: Math.round(roundExp),
      netProfit: Math.round(p.lastRoundProfit || roundRev - roundExp),
      propertiesCount: ownedProps.length,
      businessesCount: ownedBiz.length,
    };

    const list = state.empireHistory![p.id] || [];
    const existingIdx = list.findIndex((x) => x.round === state.round);
    if (existingIdx >= 0) {
      list[existingIdx] = point;
    } else {
      list.push(point);
    }
    if (list.length > 40) list.shift();
    state.empireHistory![p.id] = list;
  }
}

export function processCorporateRoundTick(state: MatchState): void {
  syncCorporateEntities(state);

  // 1. Expire outdated friendly takeover offers
  for (const offer of state.takeoverOffers!) {
    if ((offer.status === 'pending' || offer.status === 'countered') && state.round > offer.expiresRound) {
      offer.status = 'expired';
      offer.updatedAt = Date.now();
    }
  }

  // 2. Distribute corporate dividends pro-rata to minority/significant shareholders
  for (const corp of state.corporations!) {
    if (corp.netProfit > 0 && corp.dividendPayoutRatio > 0) {
      const dividendPool = Math.round(corp.netProfit * corp.dividendPayoutRatio);
      for (const [pid, shares] of Object.entries(corp.shareholders)) {
        if (pid === corp.ownerId || shares <= 0) continue; // Controlling owner receives business operating net profit
        const holder = state.players.find((p) => p.id === pid && !p.isBankrupt);
        if (!holder) continue;
        const payout = Math.round(dividendPool * (shares / Math.max(1, corp.totalShares)));
        if (payout >= 500) {
          applyAtomicCashChange(
            state,
            holder,
            payout,
            'corporate_dividend',
            corp.name,
            `เงินปันผลผู้ถือหุ้น ${corp.name} (${getShareholdingPct(corp, pid)}%)`
          );
        }
      }
    }
  }

  // 3. Snapshot My Empire History for all players
  recordEmpireHistorySnapshot(state);
}
