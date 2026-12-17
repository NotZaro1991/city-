import type { BusinessCategory, CityDistrictId } from './types.ts';

// ==========================================
// 8 SUPPORTED FINANCIAL GOALS (MODULE 5)
// ==========================================
export type FinancialGoalId =
  | 'wealth_maximization'
  | 'business_expansion'
  | 'asset_accumulation'
  | 'cash_flow_optimization'
  | 'debt_reduction'
  | 'tax_optimization'
  | 'auction_preparation'
  | 'financial_stability';

export interface FinancialGoalDefinition {
  id: FinancialGoalId;
  nameEn: string;
  nameTh: string;
  descriptionTh: string;
  primaryMetricLabelTh: string;
  targetDescriptionTh: string;
}

export const FINANCIAL_GOALS_8: FinancialGoalDefinition[] = [
  {
    id: 'wealth_maximization',
    nameEn: 'Wealth Maximization',
    nameTh: 'ขยายความมั่งคั่งสุทธิสูงสุด',
    descriptionTh: 'เพิ่มมูลค่าทรัพย์สินสุทธิรวมผ่านการผสมผสานอสังหาฯ กิจการ และหุ้นอย่างสมดุล',
    primaryMetricLabelTh: 'มูลค่าทรัพย์สินสุทธิ (Net Worth)',
    targetDescriptionTh: 'เพิ่มมูลค่าสุทธิให้เติบโตอย่างยั่งยืนเหนือค่าเฉลี่ยเมือง',
  },
  {
    id: 'business_expansion',
    nameEn: 'Business Expansion',
    nameTh: 'ขยายเครือข่ายกิจการ',
    descriptionTh: 'เพิ่มจำนวนกิจการและอัปเกรดระดับเพื่อสร้างรายได้ปฏิบัติการที่เติบโตต่อเนื่อง',
    primaryMetricLabelTh: 'จำนวนและระดับกิจการในเครือ',
    targetDescriptionTh: 'บริหารกิจการอย่างน้อย 3 แห่งและมีกำไรสุทธิต่อรอบเป็นบวก',
  },
  {
    id: 'asset_accumulation',
    nameEn: 'Asset Accumulation',
    nameTh: 'สะสมพอร์ตสินทรัพย์หลัก',
    descriptionTh: 'ถือครองโฉนดที่ดินทำเลทองและกระจายสินทรัพย์หลายเขตในมหานคร',
    primaryMetricLabelTh: 'จำนวนโฉนดและมูลค่าอสังหาฯ',
    targetDescriptionTh: 'ถือครองโฉนดไม่ติดจำนองอย่างน้อย 5 แปลงกระจายหลายเขต',
  },
  {
    id: 'cash_flow_optimization',
    nameEn: 'Cash Flow Optimization',
    nameTh: 'เพิ่มประสิทธิภาพกระแสเงินสด',
    descriptionTh: 'สร้างกระแสเงินสดสุทธิต่อรอบให้เป็นบวกและครอบคลุมรายจ่ายทั้งหมดอย่างมั่นคง',
    primaryMetricLabelTh: 'กระแสเงินสดสุทธิต่อรอบ',
    targetDescriptionTh: 'กระแสเงินสดสุทธิต่อรอบเป็นบวกอย่างน้อย ฿120,000/รอบ',
  },
  {
    id: 'debt_reduction',
    nameEn: 'Debt Reduction',
    nameTh: 'ลดภาระหนี้และดอกเบี้ย',
    descriptionTh: 'ควบคุมอัตราส่วนหนี้ต่อสินทรัพย์ให้อยู่ในระดับปลอดภัยและลดภาระผ่อนชำระต่อรอบ',
    primaryMetricLabelTh: 'อัตราส่วนหนี้ต่อสินทรัพย์',
    targetDescriptionTh: 'ลดหนี้ต่อสินทรัพย์ต่ำกว่า 20% หรือปิดหนี้ทั้งหมด',
  },
  {
    id: 'tax_optimization',
    nameEn: 'Tax Optimization',
    nameTh: 'บริหารและเพิ่มประสิทธิภาพภาษี',
    descriptionTh: 'ลดสัดส่วนภาษีต่อรายได้โดยใช้สิทธิประโยชน์ สถานะ TAX FREE และโครงสร้างสินทรัพย์ที่เหมาะสม',
    primaryMetricLabelTh: 'สัดส่วนภาษีคาดการณ์ต่อรายได้',
    targetDescriptionTh: 'คุมสัดส่วนภาษีคาดการณ์ไม่เกิน 12% ของรายได้ต่อรอบ',
  },
  {
    id: 'auction_preparation',
    nameEn: 'Auction Preparation',
    nameTh: 'เตรียมสภาพคล่องสำหรับรอบประมูล',
    descriptionTh: 'สำรองเงินสดพร้อมใช้ให้เพียงพอต่อการยื่นประมูลลับทุก 5 รอบโดยไม่กระทบสภาพคล่องหลัก',
    primaryMetricLabelTh: 'งบประมูลปลอดภัย (Safe Auction Budget)',
    targetDescriptionTh: 'มีเงินสดส่วนเกินเหนือเงินสำรองฉุกเฉินอย่างน้อย ฿200,000 ก่อนรอบประมูล',
  },
  {
    id: 'financial_stability',
    nameEn: 'Financial Stability',
    nameTh: 'เสถียรภาพและความมั่นคงทางการเงิน',
    descriptionTh: 'รักษาเงินสำรองสภาพคล่องสูง หนี้สินต่ำ และกระจายความเสี่ยงในหลายกลุ่มสินทรัพย์',
    primaryMetricLabelTh: 'ระยะเวลาอยู่รอดเงินสด (Runway)',
    targetDescriptionTh: 'รักษาระดับความเสี่ยงต่ำ (Low Risk) และมีเงินสำรองครอบคลุมอย่างน้อย 5 รอบ',
  },
];

// ==========================================
// SINGLE SOURCE OF TRUTH: BALANCE SHEET
// ==========================================
export interface DataIntegrityReport {
  status: 'verified' | 'partial_data' | 'anomaly_detected';
  dataCompleteness: 'sufficient' | 'partial' | 'insufficient';
  roundsObserved: number;
  ledgerEntriesCount: number;
  reconciliationDiff: number; // Must be 0 when verified
  warningsTh: string[];
}

export interface FinancialBalanceSheet {
  availableCash: number;
  escrowLockedCash: number;
  depositBalance: number;
  propertyValue: number;
  businessValue: number;
  stockValue: number;
  corporateEquityValue: number;
  totalAssets: number;
  totalLiabilities: number;
  netWorth: number; // Strictly totalAssets - totalLiabilities
  equityRatioPct: number;
  debtToAssetRatioPct: number;
  creditScore: number;
  formulaProvenanceTh: string;
}

// ==========================================
// CASH FLOW SERVICE OUTPUT
// ==========================================
export interface CashFlowBreakdown {
  // Realized cumulative from verified server ledger
  realizedInflowsTotal: number;
  realizedOutflowsTotal: number;
  realizedNetTotal: number;
  realizedByCategory: {
    rentIn: number;
    businessProfitIn: number;
    dividendsAndInterestIn: number;
    luckyAndOtherIn: number;
    rentAndTaxOut: number;
    debtAndOpsOut: number;
    investmentOut: number;
  };
  // Estimated recurring per-round from actual live assets & contracts
  estRentInflowPerRound: number;
  estBusinessNetPerRound: number;
  estDividendInflowPerRound: number;
  estDepositInterestPerRound: number;
  estGrossInflowPerRound: number;
  estDebtServicePerRound: number;
  estPropertyTaxPerRound: number;
  estOperatingOutflowPerRound: number;
  estNetCashFlowPerRound: number;
  // Derived real metrics (no hardcoded fake fallbacks)
  operatingMarginPct: number | null; // null if no revenue yet
  cashRunwayRounds: number | null; // null if no recurring outflows
  recommendedCashReserve: number;
  reserveSurplusOrShortfall: number;
  formulaProvenanceTh: string;
}

// ==========================================
// PORTFOLIO SERVICE OUTPUT
// ==========================================
export interface PortfolioPropertyItem {
  tileIndex: number;
  name: string;
  district: CityDistrictId;
  developmentLevel: number;
  purchasePrice: number;
  totalInvested: number;
  currentValue: number;
  appreciationPct: number;
  authoritativeRent: number;
  estTaxPerRound: number;
  netYieldPct: number;
  paybackRounds: number | null;
  isMortgaged: boolean;
  underperforming: boolean;
}

export interface PortfolioBusinessItem {
  businessId: string;
  name: string;
  category: BusinessCategory;
  tileIndex: number;
  level: number;
  branches: number;
  valuation: number;
  lastRevenue: number;
  lastExpenses: number;
  lastNetProfit: number;
  marginPct: number | null;
  underperforming: boolean;
}

export interface PortfolioStockItem {
  companyId: string;
  symbol: string;
  name: string;
  shares: number;
  avgCost: number;
  currentPrice: number;
  marketValue: number;
  unrealizedPnl: number;
  unrealizedPnlPct: number;
  estDividendPerRound: number;
  priceChangePct: number;
}

export interface AssetValueChangeEvent {
  assetKey: string;
  assetName: string;
  assetKind: 'property' | 'stock';
  changePct: number;
  deltaValue: number;
}

export interface PortfolioBreakdown {
  properties: PortfolioPropertyItem[];
  businesses: PortfolioBusinessItem[];
  stocks: PortfolioStockItem[];
  allocationPct: {
    cashAndDeposits: number;
    properties: number;
    businesses: number;
    stocksAndEquity: number;
  };
  largestSingleAssetSharePct: number;
  largestAssetName: string | null;
  significantValueChanges: AssetValueChangeEvent[];
}

// ==========================================
// RISK ENGINE OUTPUT (NO FABRICATED PROBABILITIES)
// ==========================================
export type RiskLevel = 'low' | 'moderate' | 'elevated' | 'critical';

export interface RiskFactorItem {
  id: string;
  labelTh: string;
  level: RiskLevel;
  metricValueText: string;
  thresholdText: string;
  explanationTh: string;
}

export interface RiskAssessmentReport {
  overallLevel: RiskLevel;
  riskIndexScore: number; // Deterministic weighted index 0-100 computed strictly from real ratios (NOT a probability)
  factors: RiskFactorItem[];
  safeInvestmentCap: number; // Max spend while keeping recommended cash reserve intact
  safeAuctionBudget: number; // Max bid while protecting post-auction liquidity
  upcomingTaxEstimate: number;
  roundsToNextAuction: number;
  summaryTh: string;
}

// ==========================================
// SMART STRATEGY ENGINE (MODULE 4)
// ==========================================
export type StrategyActionKind =
  | 'preserve_liquidity'
  | 'repay_debt'
  | 'deposit_reserve'
  | 'upgrade_property'
  | 'acquire_property'
  | 'expand_business'
  | 'buy_value_stock'
  | 'prepare_auction_fund'
  | 'divest_underperforming';

export interface StrategyOptionComparison {
  id: string;
  actionKind: StrategyActionKind;
  titleTh: string;
  investmentCost: number;
  remainingCashAfter: number;
  expectedReturnPerRound: number;
  paybackRounds: number | null; // null if non-income defensive move or zero return
  riskLevel: RiskLevel;
  shortTermImpactTh: string;
  longTermImpactTh: string;
  goalFitLabelTh: 'ตรงเป้าหมายสูง' | 'สอดคล้องปานกลาง' | 'เน้นป้องกันความเสี่ยง';
  goalFitScore: number; // 0..100 deterministic rubric score
  balanceScore: number; // 0..100 composite (return + liquidity safety + risk + goal fit)
  isMostBalanced: boolean;
  reasoningTh: string;
  dataSourcesTh: string[];
  uiNavigation?: {
    tab: 'board' | 'properties' | 'business' | 'finance' | 'takeover';
    subScreen?: string;
    tileIndex?: number;
    stockId?: string;
  };
}

// ==========================================
// FINANCIAL PLANNER (MODULE 5)
// ==========================================
export interface FinancialPlanStep {
  id: string;
  priority: 1 | 2 | 3 | 4;
  titleTh: string;
  metricLabelTh: string;
  currentValueText: string;
  targetValueText: string;
  progressPct: number; // 0..100 derived strictly from real state
  status: 'completed' | 'in_progress' | 'attention_needed';
  actionHintTh: string;
}

export interface FinancialPlanState {
  activeGoalId: FinancialGoalId;
  goalNameTh: string;
  goalNameEn: string;
  overallProgressPct: number;
  steps: FinancialPlanStep[];
  updatedAt: number;
}

// ==========================================
// AI ADVISOR SERVICE OUTPUT (READ-ONLY)
// ==========================================
export interface AIAdvisorBriefing {
  status: 'ready' | 'insufficient_data';
  headlineTh: string;
  executiveSummaryTh: string;
  balancedChoiceId: string | null;
  whyBalancedTh: string;
  insufficientDataNoticeTh: string | null;
  options: StrategyOptionComparison[];
  provenanceNoteTh: string;
  generatedAtRound: number;
  generatedAt: number;
}

// ==========================================
// ALERT INTELLIGENCE (MODULE 7)
// ==========================================
export type FinancialAlertCategory =
  | 'low_cash_reserve'
  | 'upcoming_tax'
  | 'liquidity_risk'
  | 'high_risk_investment'
  | 'qualified_opportunity'
  | 'auction_liquidity_impact'
  | 'asset_value_change';

export type AlertSeverity = 'critical' | 'high' | 'medium' | 'low';

export interface FinancialAlertItem {
  id: string;
  fingerprint: string; // Deduplication key: same condition + unchanged bucket never re-alerts
  category: FinancialAlertCategory;
  severity: AlertSeverity;
  titleTh: string;
  detailTh: string;
  metricText: string;
  recommendedActionTh: string;
  round: number;
  createdAt: number;
}

// ==========================================
// FINANCIAL HISTORY & DECISION AUDIT (MODULE 8)
// ==========================================
export interface FinancialDecisionRecord {
  id: string;
  round: number;
  timestamp: number;
  kind: 'goal_updated' | 'strategy_adopted' | 'analysis_snapshot' | 'alert_acknowledged';
  titleTh: string;
  detailTh: string;
  cashAtTime: number;
  netWorthAtTime: number;
}

// ==========================================
// UNIFIED SERVER-AUTHORITATIVE SNAPSHOT
// ==========================================
export interface PlayerFinancialIntelligenceSnapshot {
  playerId: string;
  playerName: string;
  isAI: boolean;
  round: number;
  generatedAt: number;
  integrity: DataIntegrityReport;
  balanceSheet: FinancialBalanceSheet;
  cashFlow: CashFlowBreakdown;
  portfolio: PortfolioBreakdown;
  risk: RiskAssessmentReport;
  advisor: AIAdvisorBriefing;
  planner: FinancialPlanState;
  alerts: FinancialAlertItem[];
  decisionHistory: FinancialDecisionRecord[];
}
