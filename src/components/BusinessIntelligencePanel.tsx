import React, { useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowUpRight,
  Building2,
  CandlestickChart,
  Compass,
  Crown,
  Dices,
  Download,
  FileSpreadsheet,
  Globe2,
  Landmark,
  Sliders,
  Sparkles,
  TrendingUp,
  Users,
} from 'lucide-react';
import { ARCHITECTURE_LABELS, getPropertyArchitectureCategory } from '../lib/architecture3D.ts';
import {
  computeAssetPerformance,
  computeBusinessPerformance,
  computeCompetitorIntelligence,
  computeEmpireOverview,
  computeFinancialHealth,
  computeMarketIntelligence,
  generateStrategicRecommendations,
  type StrategicRecommendation,
} from '../shared/analyticsEngine.ts';
import { BUSINESS_TEMPLATES, DISTRICT_META, MEGA_CITY_DISTRICTS } from '../shared/gameCatalog.ts';
import { biText } from '../shared/settings.ts';
import type {
  AppLanguage,
  LoanProductType,
  MatchState,
  PlayerState,
  RandomActivityKind,
} from '../shared/types.ts';
import {
  ActionButton,
  FinancialMetricCard,
  formatCompactTHB,
  SvgAllocationBar,
  SvgMultiLineChart,
} from './ui/DesignSystem.tsx';

export type BISubTab =
  | 'empire'
  | 'strategy'
  | 'market_intel'
  | 'real_estate'
  | 'business_sim'
  | 'stocks'
  | 'reports'
  | 'banking'
  | 'lucky';

interface BusinessIntelligencePanelProps {
  state: MatchState;
  me: PlayerState;
  lang: AppLanguage;
  onAction: (type: string, payload?: Record<string, unknown>) => void;
  onNotify: (msg: string) => void;
  onRecommendationAction?: (rec: StrategicRecommendation) => void;
  initialSubTab?: BISubTab;
  suggestedLoanGap?: number;
}

const fmt = (n: number) => `฿${Math.round(n).toLocaleString('th-TH')}`;

export const BusinessIntelligencePanel: React.FC<BusinessIntelligencePanelProps> = ({
  state,
  me,
  lang,
  onAction,
  onNotify,
  onRecommendationAction,
  initialSubTab = 'empire',
  suggestedLoanGap = 0,
}) => {
  const [subTab, setSubTab] = useState<BISubTab>(initialSubTab);

  // Memoized Executive Analytics Selectors (single source of truth from authoritative MatchState)
  const empireOverview = useMemo(() => computeEmpireOverview(state, me.id), [state, me.id]);
  const financialHealth = useMemo(() => computeFinancialHealth(state, me.id), [state, me.id]);
  const assetPerformance = useMemo(() => computeAssetPerformance(state, me.id), [state, me.id]);
  const businessPerformance = useMemo(() => computeBusinessPerformance(state, me.id), [state, me.id]);
  const competitorIntel = useMemo(() => computeCompetitorIntelligence(state, me.id), [state, me.id]);
  const marketIntel = useMemo(() => computeMarketIntelligence(state), [state]);
  const strategicRecs = useMemo(() => generateStrategicRecommendations(state, me.id), [state, me.id]);

  // Module 1: Real Estate Intelligence state
  const ownedProperties = useMemo(
    () => state.tiles.filter((t) => t.tileType === 'property' && t.ownerId === me.id),
    [state.tiles, me.id]
  );
  const allProperties = useMemo(() => state.tiles.filter((t) => t.tileType === 'property'), [state.tiles]);
  const [selectedPropIdx, setSelectedPropIdx] = useState<number>(ownedProperties[0]?.index ?? allProperties[0]?.index ?? 1);
  const [forecastHorizon, setForecastHorizon] = useState<3 | 6 | 12>(6);

  // Module 2: Business Decision Simulator state
  const myBusinesses = useMemo(
    () => state.businesses.filter((b) => b.ownerId === me.id),
    [state.businesses, me.id]
  );
  const [selectedBizId, setSelectedBizId] = useState<string>(myBusinesses[0]?.id || '');
  const [simPricePct, setSimPricePct] = useState<number>(0); // -20%..+30%
  const [simStaffDelta, setSimStaffDelta] = useState<number>(2);
  const [simExpandLvl, setSimExpandLvl] = useState<number>(1);
  const [simMarketingPct, setSimMarketingPct] = useState<number>(20);

  // Module 3: Stock Market Candlestick state
  const [selectedStockId, setSelectedStockId] = useState<string>(state.stocks[0]?.id || '');
  const [tradeQty, setTradeQty] = useState<number>(25);

  // Module 5: Banking & Emergency Loan state
  const [loanType, setLoanType] = useState<LoanProductType>(suggestedLoanGap > 0 ? 'emergency' : 'business');
  const [loanAmount, setLoanAmount] = useState<number>(
    suggestedLoanGap > 0 ? Math.max(5_000, Math.ceil(suggestedLoanGap / 5_000) * 5_000) : 150_000
  );

  const selectedProp = state.tiles[selectedPropIdx] || ownedProperties[0] || allProperties[0];
  const selectedStock = state.stocks.find((s) => s.id === selectedStockId) || state.stocks[0];
  const selectedBiz = myBusinesses.find((b) => b.id === selectedBizId) || myBusinesses[0] || null;

  // Derived Financial Statements (Module 4)
  const financeSummary = useMemo(() => {
    const propertyAssetValue = ownedProperties.reduce(
      (sum, t) => sum + Math.round(t.marketValue + t.developmentLevel * t.purchasePrice * 0.42),
      0
    );
    const businessAssetValue = myBusinesses.reduce((sum, b) => {
      const tpl = BUSINESS_TEMPLATES.find((x) => x.id === b.templateId);
      return sum + Math.round((tpl?.setupCost || 120_000) * (0.85 + b.level * 0.35));
    }, 0);
    const stockAssetValue = Object.values(me.holdings).reduce((sum, h) => {
      const comp = state.stocks.find((s) => s.id === h.companyId);
      return sum + (comp ? h.shares * comp.price : 0);
    }, 0);
    const totalAssets = me.cash + me.depositBalance + propertyAssetValue + businessAssetValue + stockAssetValue;
    const totalLiabilities = me.loans.reduce((sum, l) => sum + l.remainingBalance, 0);
    const equity = totalAssets - totalLiabilities;

    const myLedger = state.ledger.filter((l) => l.playerId === me.id);
    const actualIncome = myLedger
      .filter((l) => l.amount > 0 && l.type !== 'starting_capital' && l.type !== 'loan_disburse')
      .reduce((s, l) => s + l.amount, 0);
    const actualExpenses = myLedger
      .filter((l) => l.amount < 0)
      .reduce((s, l) => s + Math.abs(l.amount), 0);
    const netCashFlow = actualIncome - actualExpenses;
    const debtRatio = totalAssets > 0 ? totalLiabilities / totalAssets : 0;

    const estBizProfitPerRound = myBusinesses.reduce((s, b) => s + (b.lastReport.netProfit || 18_000), 0);
    const estRentPerRound = ownedProperties.reduce((s, t) => s + Math.round(t.baseRent * (1 + t.developmentLevel * 0.65) * 0.45), 0);
    const estDebtPerRound = me.loans.reduce((s, l) => s + l.paymentPerRound, 0);
    const forecastPerRound = estBizProfitPerRound + estRentPerRound - estDebtPerRound;

    return {
      propertyAssetValue,
      businessAssetValue,
      stockAssetValue,
      totalAssets,
      totalLiabilities,
      equity,
      actualIncome,
      actualExpenses,
      netCashFlow,
      debtRatio,
      estBizProfitPerRound,
      estRentPerRound,
      estDebtPerRound,
      forecastPerRound,
    };
  }, [me, ownedProperties, myBusinesses, state.stocks, state.ledger]);

  // Downloadable Print-Ready HTML/PDF Financial Report (uses Blob download — zero window.open)
  const handleDownloadPDFReport = () => {
    const html = `<!doctype html>
<html lang="${lang}">
<head>
<meta charset="utf-8" />
<title>Business Tycoon Online — Financial Report (Round ${state.round})</title>
<style>
  body { font-family: "Noto Sans Thai", system-ui, sans-serif; color: #0f172a; background: #fff; padding: 32px; max-width: 960px; margin: auto; }
  h1 { color: #0b152b; border-bottom: 3px solid #d4af37; padding-bottom: 10px; }
  h2 { color: #1e3a5f; margin-top: 26px; border-bottom: 1px solid #cbd5e1; padding-bottom: 4px; }
  .grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 12px; margin: 16px 0; }
  .card { border: 1px solid #cbd5e1; border-radius: 10px; padding: 12px; background: #f8fafc; }
  .label { font-size: 12px; color: #475569; }
  .val { font-size: 20px; font-weight: 800; color: #0b152b; }
  table { width: 100%; border-collapse: collapse; margin-top: 10px; font-size: 13px; }
  th, td { border: 1px solid #cbd5e1; padding: 8px 10px; text-align: left; }
  th { background: #0b152b; color: #f8fafc; }
  .tag { font-weight: 700; color: #047857; }
  .forecast { color: #1d4ed8; font-style: italic; }
  @media print { body { padding: 10px; } }
</style>
</head>
<body>
  <h1>BUSINESS TYCOON ONLINE — รายงานวิเคราะห์การเงินและพอร์ตลงทุน</h1>
  <p><strong>ผู้บริหาร:</strong> ${me.name} · <strong>ห้อง:</strong> ${state.roomCode} · <strong>รอบที่:</strong> ${state.round}/${state.rules.maxRounds} · <strong>ภาวะเศรษฐกิจ:</strong> ${state.economy.state.toUpperCase()} · <strong>วันที่ออกรายงาน:</strong> ${new Date().toLocaleString('th-TH')}</p>

  <h2>1. งบดุล (Balance Sheet — ข้อมูลจริง / Actual)</h2>
  <div class="grid">
    <div class="card"><div class="label">สินทรัพย์รวม (Total Assets)</div><div class="val">${fmt(financeSummary.totalAssets)}</div></div>
    <div class="card"><div class="label">หนี้สินรวม (Total Liabilities)</div><div class="val">${fmt(financeSummary.totalLiabilities)}</div></div>
    <div class="card"><div class="label">ส่วนของผู้ถือหุ้น / มูลค่าสุทธิ (Net Equity)</div><div class="val">${fmt(financeSummary.equity)}</div></div>
  </div>
  <table>
    <tr><th>หมวดสินทรัพย์ / หนี้สิน</th><th>มูลค่า (บาท)</th><th>สัดส่วน</th></tr>
    <tr><td>เงินสดและเงินฝากธนาคาร</td><td>${fmt(me.cash + me.depositBalance)}</td><td>${Math.round(((me.cash + me.depositBalance) / Math.max(1, financeSummary.totalAssets)) * 100)}%</td></tr>
    <tr><td>พอร์ตอสังหาริมทรัพย์ (${ownedProperties.length} แปลง)</td><td>${fmt(financeSummary.propertyAssetValue)}</td><td>${Math.round((financeSummary.propertyAssetValue / Math.max(1, financeSummary.totalAssets)) * 100)}%</td></tr>
    <tr><td>พอร์ตธุรกิจดำเนินการ (${myBusinesses.length} กิจการ)</td><td>${fmt(financeSummary.businessAssetValue)}</td><td>${Math.round((financeSummary.businessAssetValue / Math.max(1, financeSummary.totalAssets)) * 100)}%</td></tr>
    <tr><td>พอร์ตหุ้นในตลาดหลักทรัพย์</td><td>${fmt(financeSummary.stockAssetValue)}</td><td>${Math.round((financeSummary.stockAssetValue / Math.max(1, financeSummary.totalAssets)) * 100)}%</td></tr>
    <tr><td>หนี้สินสินเชื่อคงค้าง (${me.loans.length} สัญญา)</td><td>-${fmt(financeSummary.totalLiabilities)}</td><td>Debt/Asset: ${(financeSummary.debtRatio * 100).toFixed(1)}%</td></tr>
  </table>

  <h2>2. งบกำไรขาดทุนและกระแสเงินสด (Income & Cash Flow — ข้อมูลจริง)</h2>
  <table>
    <tr><th>รายการ</th><th>ยอดสะสม (Actual)</th></tr>
    <tr><td>รายรับสะสมทั้งหมด</td><td class="tag">${fmt(financeSummary.actualIncome)}</td></tr>
    <tr><td>รายจ่ายและต้นทุนลงทุนสะสม</td><td>-${fmt(financeSummary.actualExpenses)}</td></tr>
    <tr><td>กระแสเงินสดสุทธิ</td><td><strong>${fmt(financeSummary.netCashFlow)}</strong></td></tr>
    <tr><td>คะแนนเครดิตบูโร (Credit Score)</td><td><strong>${me.creditScore} / 850</strong></td></tr>
  </table>

  <h2>3. พยากรณ์การเงินล่วงหน้า (Financial Forecast — ประมาณการ 3 / 6 / 12 รอบ)</h2>
  <p class="forecast">* หมายเหตุ: ตัวเลขในส่วนนี้คือการประมาณการเชิงสถิติจากฐานเศรษฐกิจปัจจุบัน แยกจากข้อมูลจริงด้านบน</p>
  <table>
    <tr><th>ระยะเวลาพยากรณ์</th><th>กรณีฐาน (Normal)</th><th>กรณีดีที่สุด (Best +28%)</th><th>กรณีระมัดระวัง (Worst -24%)</th></tr>
    ${[3, 6, 12]
      .map((h) => {
        const base = financeSummary.equity + financeSummary.forecastPerRound * h;
        const best = financeSummary.equity + Math.round(financeSummary.forecastPerRound * h * 1.28 + financeSummary.totalAssets * 0.04 * (h / 3));
        const worst = financeSummary.equity + Math.round(financeSummary.forecastPerRound * h * 0.76 - financeSummary.totalLiabilities * 0.05);
        return `<tr><td>ล่วงหน้า ${h} รอบ</td><td>${fmt(base)}</td><td>${fmt(best)}</td><td>${fmt(worst)}</td></tr>`;
      })
      .join('')}
  </table>
  <p style="margin-top:28px;font-size:12px;color:#64748b;">Tip: เปิดไฟล์นี้ในเบราว์เซอร์แล้วกด Ctrl+P / Save as PDF เพื่อเก็บเป็นเอกสาร PDF คมชัด</p>
</body>
</html>`;
    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `BTO_Financial_Report_R${state.round}_${state.roomCode}.html`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    onNotify(biText(lang, 'ดาวน์โหลดรายงานงบการเงินพร้อมพิมพ์ PDF สำเร็จ!', 'Financial PDF-ready report downloaded!'));
  };

  // Real Estate Forecast Calculation (Module 1)
  const propMetrics = useMemo(() => {
    if (!selectedProp) return null;
    const invested = selectedProp.purchasePrice + selectedProp.developmentLevel * selectedProp.purchasePrice * 0.48;
    const currentVal = selectedProp.marketValue + selectedProp.developmentLevel * selectedProp.purchasePrice * 0.42;
    const estRent = Math.round(selectedProp.baseRent * (1 + selectedProp.developmentLevel * 0.72));
    const estOpex = Math.round(estRent * 0.22 + currentVal * selectedProp.taxRate * 0.15);
    const noi = Math.max(0, estRent - estOpex);
    const roiPct = invested > 0 ? (noi / invested) * 100 : 0;
    const paybackRounds = noi > 0 ? Math.ceil(invested / noi) : 99;
    const demandScore = Math.min(99, Math.round(58 + selectedProp.luxuryScore * 0.25 + state.economy.consumerConfidence * 0.2));
    const riskScore = Math.max(12, Math.min(92, Math.round(45 - selectedProp.securityScore * 0.25 + state.economy.interestRate * 220)));

    const seriesBest: number[] = [];
    const seriesNormal: number[] = [];
    const seriesWorst: number[] = [];
    for (let r = 0; r <= forecastHorizon; r++) {
      seriesNormal.push(Math.round(currentVal * Math.pow(1 + 0.025 + state.economy.gdpGrowth * 0.4, r) + noi * r));
      seriesBest.push(Math.round(currentVal * Math.pow(1 + 0.055 + Math.max(0, state.economy.gdpGrowth) * 0.6, r) + noi * 1.3 * r));
      seriesWorst.push(Math.round(currentVal * Math.pow(1 - 0.015, r) + noi * 0.65 * r));
    }
    return { invested, currentVal, estRent, estOpex, noi, roiPct, paybackRounds, demandScore, riskScore, seriesBest, seriesNormal, seriesWorst };
  }, [selectedProp, forecastHorizon, state.economy]);

  // Business Decision Simulator Projection (Module 2)
  const bizSim = useMemo(() => {
    if (!selectedBiz) return null;
    const tpl = BUSINESS_TEMPLATES.find((t) => t.id === selectedBiz.templateId);
    if (!tpl) return null;
    const baseRev = selectedBiz.lastReport.revenue || tpl.baseRevenue;
    const baseCost =
      selectedBiz.lastReport.operatingCost +
        selectedBiz.lastReport.salary +
        selectedBiz.lastReport.rawMaterialsCost +
        selectedBiz.lastReport.utilities +
        selectedBiz.lastReport.marketing +
        selectedBiz.lastReport.maintenance || tpl.baseOperatingCost + tpl.baseEmployees * tpl.salaryPerEmployee;
    const baseProfit = baseRev - baseCost;

    // Elasticity & Scaling model
    const priceDemandMult = Math.max(0.55, 1 - simPricePct * 0.0085);
    const levelBoost = 1 + simExpandLvl * 0.32;
    const staffBoost = 1 + Math.max(-0.25, simStaffDelta * 0.06);
    const mktBoost = 1 + simMarketingPct * 0.0045;

    const projRev = Math.round(baseRev * (1 + simPricePct / 100) * priceDemandMult * levelBoost * staffBoost * mktBoost);
    const extraSalary = Math.max(0, simStaffDelta) * tpl.salaryPerEmployee;
    const extraMkt = Math.round(selectedBiz.marketingBudget * (simMarketingPct / 100));
    const projCost = Math.round(baseCost * (1 + simExpandLvl * 0.2) + extraSalary + extraMkt);
    const projProfit = projRev - projCost;
    const marginPct = projRev > 0 ? (projProfit / projRev) * 100 : 0;
    const valuation = Math.round(tpl.setupCost * (0.9 + (selectedBiz.level + simExpandLvl) * 0.38) + Math.max(0, projProfit) * 4);

    return { baseRev, baseCost, baseProfit, projRev, projCost, projProfit, marginPct, valuation };
  }, [selectedBiz, simPricePct, simStaffDelta, simExpandLvl, simMarketingPct]);

  // Loan Preview Calculator (Module 5)
  const loanPreview = useMemo(() => {
    const meta: Record<LoanProductType, { th: string; en: string; spread: number; term: number; min: number; max: number }> = {
      emergency: { th: 'สินเชื่อฉุกเฉินเร่งด่วน', en: 'Emergency Loan', spread: 0.045, term: 5, min: 5_000, max: 600_000 },
      business: { th: 'สินเชื่อธุรกิจ', en: 'Business Loan', spread: 0.03, term: 8, min: 50_000, max: 1_500_000 },
      property: { th: 'สินเชื่ออสังหาริมทรัพย์', en: 'Property Loan', spread: 0.02, term: 12, min: 50_000, max: 2_000_000 },
      bridge: { th: 'สินเชื่อระยะสั้น Bridge Loan', en: 'Short-Term Bridge Loan', spread: 0.038, term: 4, min: 20_000, max: 900_000 },
      refinance: { th: 'รีไฟแนนซ์รวมหนี้', en: 'Debt Refinancing', spread: 0.022, term: 10, min: 50_000, max: 1_800_000 },
    };
    const m = meta[loanType];
    const discount = ((me.creditScore - 600) / 250) * 0.02;
    const rate = Math.max(0.035, Math.min(0.18, state.economy.interestRate + m.spread - discount));
    const totalRepayable = Math.round(loanAmount * (1 + rate * (m.term / 4)));
    const perRound = Math.ceil(totalRepayable / m.term);
    const maxLimit = Math.max(400_000, Math.round(me.netWorth * 0.72 * Math.max(0.7, Math.min(1.25, me.creditScore / 700))));
    const currentDebt = me.loans.reduce((s, l) => s + l.remainingBalance, 0);
    const availableLimit = Math.max(0, maxLimit - currentDebt);
    return { ...m, rate, totalRepayable, perRound, maxLimit, availableLimit };
  }, [loanType, loanAmount, me.creditScore, me.netWorth, me.loans, state.economy.interestRate]);

  const tabs = [
    { id: 'empire' as const, icon: Crown, th: 'ภาพรวมอาณาจักร', en: 'My Empire' },
    { id: 'strategy' as const, icon: Compass, th: 'คำแนะนำกลยุทธ์', en: 'Strategy AI' },
    { id: 'market_intel' as const, icon: Globe2, th: 'คู่แข่ง & ตลาด', en: 'Rivals & Market' },
    { id: 'real_estate' as const, icon: Building2, th: 'วิเคราะห์อสังหาฯ', en: 'Real Estate BI' },
    { id: 'business_sim' as const, icon: Sliders, th: 'จำลองธุรกิจ', en: 'Business Sim' },
    { id: 'stocks' as const, icon: CandlestickChart, th: 'ตลาดหุ้นแท่งเทียน', en: 'Candlesticks' },
    { id: 'reports' as const, icon: FileSpreadsheet, th: 'งบการเงิน & PDF', en: 'Reports & PDF' },
    { id: 'banking' as const, icon: Landmark, th: 'สินเชื่อฉุกเฉิน', en: 'Loans & Bank' },
    { id: 'lucky' as const, icon: Dices, th: 'กิจกรรมเสี่ยงโชค', en: 'Lucky & Events' },
  ];

  const handleRecAction = (rec: StrategicRecommendation) => {
    if (rec.actionType === 'open_stocks') {
      setSubTab('stocks');
      return;
    }
    if (rec.actionType === 'open_finance' && rec.actionPayload?.subTab === 'banking') {
      setSubTab('banking');
      return;
    }
    if (onRecommendationAction) {
      onRecommendationAction(rec);
    }
  };

  return (
    <div className="h-full flex flex-col bg-[#070E1B] text-slate-100 overflow-hidden">
      {/* Sub-Header Navigation */}
      <div className="px-5 py-3 border-b border-slate-800 bg-[#0B1528] flex items-center gap-1.5 overflow-x-auto">
        {tabs.map((t) => {
          const Icon = t.icon;
          const active = subTab === t.id;
          return (
            <button
              key={t.id}
              onClick={() => setSubTab(t.id)}
              className={`flex items-center gap-2 px-3.5 py-2 rounded-lg text-sm font-bold transition whitespace-nowrap shrink-0 cursor-pointer border ${
                active
                  ? 'bg-[#D4AF37] text-[#071020] border-[#F5C84C]'
                  : 'bg-[#0E1B33] text-slate-300 border-slate-700/80 hover:bg-[#162848] hover:text-white'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              {lang === 'en' ? t.en : t.th}
            </button>
          );
        })}
      </div>

      {/* Main Content */}
      <div className="flex-1 overflow-y-auto p-5 space-y-6">
        {/* MODULE 0: MY EMPIRE OVERVIEW & FINANCIAL HEALTH */}
        {subTab === 'empire' && (
          <div className="space-y-5">
            {/* Financial Health Executive Strip */}
            <div className="rounded-xl bg-[#0B1528] border border-slate-700/80 p-4 flex flex-wrap items-center justify-between gap-4">
              <div>
                <div className="text-xs font-bold uppercase text-[#F5C84C]">
                  {biText(lang, 'สุขภาพทางการเงินและอันดับตลาด', 'Executive Financial Health & Market Standing')}
                </div>
                <h3 className="font-display text-2xl font-bold text-white mt-0.5">
                  {me.name} · #{empireOverview.marketRank}/{empireOverview.totalActivePlayers} ({empireOverview.marketSharePct}%{' '}
                  {biText(lang, 'ส่วนแบ่งความมั่งคั่ง', 'City Wealth Share')})
                </h3>
                <p className="text-sm text-slate-300 mt-1">
                  {lang === 'en' ? financialHealth.riskSummaryEn : financialHealth.riskSummaryTh}
                </p>
              </div>
              <div className="flex flex-wrap gap-3 text-sm">
                <div className="px-3.5 py-2 rounded-lg bg-[#070E1B] border border-slate-800">
                  <div className="text-xs text-slate-400">{biText(lang, 'ระดับความเสี่ยง', 'Risk Rating')}</div>
                  <div
                    className={`font-bold uppercase ${
                      financialHealth.riskRating === 'critical'
                        ? 'text-rose-400'
                        : financialHealth.riskRating === 'elevated'
                          ? 'text-amber-400'
                          : financialHealth.riskRating === 'moderate'
                            ? 'text-sky-400'
                            : 'text-emerald-400'
                    }`}
                  >
                    {financialHealth.riskRating}
                  </div>
                </div>
                <div className="px-3.5 py-2 rounded-lg bg-[#070E1B] border border-slate-800">
                  <div className="text-xs text-slate-400">{biText(lang, 'หนี้ต่อสินทรัพย์', 'Debt / Asset')}</div>
                  <div className="font-number text-white">{(financialHealth.debtToAssetRatio * 100).toFixed(1)}%</div>
                </div>
                <div className="px-3.5 py-2 rounded-lg bg-[#070E1B] border border-slate-800">
                  <div className="text-xs text-slate-400">{biText(lang, 'เครดิตบูโร', 'Credit Score')}</div>
                  <div className="font-number text-[#F5C84C]">{financialHealth.creditScore} / 850</div>
                </div>
              </div>
            </div>

            {/* 8 Real-Data Empire KPI Cards */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3.5">
              <FinancialMetricCard
                label={biText(lang, 'มูลค่าสุทธิ (Net Worth)', 'Net Worth')}
                value={fmt(empireOverview.netWorth)}
                sublabel={`${biText(lang, 'อันดับ', 'Rank')} #${empireOverview.marketRank}`}
                tone="gold"
              />
              <FinancialMetricCard
                label={biText(lang, 'สินทรัพย์รวม (Total Assets)', 'Total Assets')}
                value={fmt(empireOverview.totalAssets)}
                sublabel={`${empireOverview.ownedPropertiesCount} ${biText(lang, 'โฉนด', 'plots')} · ${empireOverview.ownedBusinessesCount} ${biText(lang, 'กิจการ', 'biz')}`}
                tone="info"
              />
              <FinancialMetricCard
                label={biText(lang, 'เงินสดพร้อมใช้ (Cash)', 'Available Cash')}
                value={fmt(empireOverview.availableCash)}
                sublabel={`${biText(lang, 'เงินฝาก', 'Deposit')}: ${formatCompactTHB(empireOverview.depositBalance)}`}
                tone="positive"
              />
              <FinancialMetricCard
                label={biText(lang, 'หนี้สินรวม (Liabilities)', 'Total Liabilities')}
                value={fmt(empireOverview.totalLiabilities)}
                sublabel={`${biText(lang, 'ผ่อน/รอบ', 'Service')}: ${formatCompactTHB(financialHealth.debtServicePerRound)}`}
                tone={empireOverview.totalLiabilities > 0 ? 'warning' : 'default'}
              />
              <FinancialMetricCard
                label={biText(lang, 'รายรับสะสมทั้งหมด', 'Total Revenue')}
                value={formatCompactTHB(empireOverview.totalRevenue)}
                tone="positive"
                compact
              />
              <FinancialMetricCard
                label={biText(lang, 'รายจ่ายและลงทุนสะสม', 'Total Expenses')}
                value={formatCompactTHB(empireOverview.totalExpenses)}
                tone="negative"
                compact
              />
              <FinancialMetricCard
                label={biText(lang, 'กระแสเงินสดคาดการณ์/รอบ', 'Est. Income / Round')}
                value={formatCompactTHB(empireOverview.estIncomePerRound)}
                tone={empireOverview.estIncomePerRound >= 0 ? 'positive' : 'negative'}
                compact
              />
              <FinancialMetricCard
                label={biText(lang, 'การถือหุ้นบริษัทองค์กร', 'Corporate Stakes')}
                value={`${empireOverview.corporateHoldingsCount} ${biText(lang, 'บริษัท', 'Corps')}`}
                sublabel={`${biText(lang, 'หุ้นนอกเครือ', 'Minority')}: ${formatCompactTHB(empireOverview.corporateEquityValue)}`}
                compact
              />
            </div>

            {/* Real-Data SVG Trend Charts + Portfolio Allocation */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <SvgMultiLineChart
                title={biText(lang, 'แนวโน้มมูลค่าสุทธิและสินทรัพย์รวมตามรอบ', 'Net Worth & Asset Valuation History')}
                xLabels={empireOverview.history.map((h) => `R${h.round}`)}
                series={[
                  { label: biText(lang, 'มูลค่าสุทธิ', 'Net Worth'), color: '#F5C84C', values: empireOverview.history.map((h) => h.netWorth) },
                  { label: biText(lang, 'สินทรัพย์รวม', 'Total Assets'), color: '#38BDF8', values: empireOverview.history.map((h) => h.totalAssets) },
                  { label: biText(lang, 'หนี้สิน', 'Liabilities'), color: '#FB7185', values: empireOverview.history.map((h) => h.totalLiabilities), dashed: true },
                ]}
              />
              <SvgMultiLineChart
                title={biText(lang, 'รายได้ เทียบ รายจ่าย และกำไรต่อรอบ', 'Revenue vs Expenses & Net Profit History')}
                xLabels={empireOverview.history.map((h) => `R${h.round}`)}
                series={[
                  { label: biText(lang, 'รายได้/รอบ', 'Revenue'), color: '#34D399', values: empireOverview.history.map((h) => h.revenue) },
                  { label: biText(lang, 'รายจ่าย/รอบ', 'Expenses'), color: '#F59E0B', values: empireOverview.history.map((h) => h.expenses), dashed: true },
                  { label: biText(lang, 'กำไรสุทธิ', 'Net Profit'), color: '#A855F7', values: empireOverview.history.map((h) => h.netProfit) },
                ]}
              />
            </div>

            <SvgAllocationBar
              title={biText(lang, 'สัดส่วนโครงสร้างสินทรัพย์ในอาณาจักรของคุณ', 'Empire Asset Allocation Breakdown')}
              segments={[
                { label: biText(lang, 'เงินสดและเงินฝาก', 'Cash & Deposits'), value: empireOverview.availableCash + empireOverview.depositBalance, color: '#22C55E' },
                { label: biText(lang, 'อสังหาริมทรัพย์', 'Real Estate'), value: empireOverview.propertyValue, color: '#3B82F6' },
                { label: biText(lang, 'กิจการและบริษัท', 'Businesses'), value: empireOverview.businessValue + empireOverview.corporateEquityValue, color: '#F5C84C' },
                { label: biText(lang, 'หุ้นตลาดหลักทรัพย์', 'Equities'), value: empireOverview.stockValue, color: '#8B5CF6' },
              ]}
            />

            {/* Asset Performance & Business Performance Tables */}
            <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
              <div className="rounded-xl bg-[#0B1528] border border-slate-700/80 p-4 space-y-2.5">
                <h4 className="font-heading text-base font-bold text-white">
                  {biText(lang, 'ประสิทธิภาพอสังหาริมทรัพย์ (Asset ROI)', 'Property Asset Performance (ROI)')}
                </h4>
                {assetPerformance.length === 0 ? (
                  <p className="text-sm text-slate-400">{biText(lang, 'ยังไม่มีอสังหาริมทรัพย์ในพอร์ต', 'No properties owned yet.')}</p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="border-b border-slate-800 text-slate-400 text-left">
                          <th className="py-1.5 pr-2">{biText(lang, 'ทำเล', 'Property')}</th>
                          <th className="py-1.5 px-2 text-right">{biText(lang, 'มูลค่า', 'Value')}</th>
                          <th className="py-1.5 px-2 text-right">ROI</th>
                          <th className="py-1.5 pl-2 text-right">{biText(lang, 'คืนทุน', 'Payback')}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {assetPerformance.map((row) => (
                          <tr key={row.tileIndex} className="border-b border-slate-800/60">
                            <td className="py-2 pr-2 font-semibold text-white">
                              #{row.tileIndex} {row.tileName}
                              {row.underperforming && (
                                <span className="ml-2 text-xs text-amber-400">
                                  ({biText(lang, 'ต่ำกว่าเกณฑ์', 'Low ROI')})
                                </span>
                              )}
                            </td>
                            <td className="py-2 px-2 text-right font-number text-slate-200">
                              {formatCompactTHB(row.currentMarketValue)}
                            </td>
                            <td className={`py-2 px-2 text-right font-number ${row.roiPct >= 6 ? 'text-emerald-400' : 'text-amber-400'}`}>
                              {row.roiPct.toFixed(1)}%
                            </td>
                            <td className="py-2 pl-2 text-right font-number text-slate-300">{row.paybackRounds}R</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              <div className="rounded-xl bg-[#0B1528] border border-slate-700/80 p-4 space-y-2.5">
                <h4 className="font-heading text-base font-bold text-white">
                  {biText(lang, 'ประสิทธิภาพกิจการ (Business P&L)', 'Business Performance & Efficiency')}
                </h4>
                {businessPerformance.length === 0 ? (
                  <p className="text-sm text-slate-400">{biText(lang, 'ยังไม่มีกิจการในพอร์ต', 'No active businesses yet.')}</p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="border-b border-slate-800 text-slate-400 text-left">
                          <th className="py-1.5 pr-2">{biText(lang, 'กิจการ', 'Business')}</th>
                          <th className="py-1.5 px-2 text-right">{biText(lang, 'กำไร/รอบ', 'Net Profit')}</th>
                          <th className="py-1.5 px-2 text-right">{biText(lang, 'มาร์จิ้น', 'Margin')}</th>
                          <th className="py-1.5 pl-2 text-right">{biText(lang, 'ประสิทธิภาพ', 'Eff.')}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {businessPerformance.map((row) => (
                          <tr key={row.businessId} className="border-b border-slate-800/60">
                            <td className="py-2 pr-2 font-semibold text-white">
                              {row.name} <span className="text-xs text-slate-400">({row.branches}B)</span>
                            </td>
                            <td className={`py-2 px-2 text-right font-number ${row.netProfit >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                              {formatCompactTHB(row.netProfit)}
                            </td>
                            <td className="py-2 px-2 text-right font-number text-[#F5C84C]">{row.marginPct.toFixed(1)}%</td>
                            <td className="py-2 pl-2 text-right font-number text-sky-400">{row.efficiencyScore}/100</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* MODULE 0B: DETERMINISTIC EXPLAINABLE STRATEGIC RECOMMENDATION ENGINE */}
        {subTab === 'strategy' && (
          <div className="space-y-4">
            <div className="rounded-xl bg-[#0B1528] border border-slate-700/80 p-4">
              <h3 className="font-display text-xl font-bold text-[#F5C84C]">
                {biText(lang, 'ศูนย์แนะนำกลยุทธ์เชิงวิเคราะห์ (Strategic Recommendation Engine)', 'Explainable Strategic Recommendation Engine')}
              </h3>
              <p className="text-sm text-slate-300 mt-1">
                {biText(
                  lang,
                  'ทุกข้อเสนอคำนวณจากข้อมูลบัญชีจริง งบดุล พอร์ตสินทรัพย์ ตลาดหุ้น และโอกาสควบรวมกิจการในรอบปัจจุบัน พร้อมปุ่มดำเนินการทันที',
                  'Every recommendation is computed deterministically from your live balance sheet, property yields, market multiples, and takeover opportunities.'
                )}
              </p>
            </div>

            {strategicRecs.length === 0 ? (
              <div className="p-8 rounded-xl bg-[#0B1528] border border-slate-700/80 text-center text-slate-400">
                {biText(lang, 'พอร์ตของคุณอยู่ในภาวะสมดุลแล้ว ทอยลูกเต๋าเพื่อเดินเกมและสร้างโอกาสลงทุนใหม่', 'Your portfolio is balanced. Continue rolling to unlock new acquisition opportunities.')}
              </div>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {strategicRecs.map((rec) => (
                  <div
                    key={rec.id}
                    className="rounded-xl bg-[#0B1528] border border-slate-700/80 p-5 flex flex-col justify-between gap-4"
                  >
                    <div className="space-y-2.5">
                      <div className="flex items-start justify-between gap-2">
                        <h4 className="font-heading text-lg font-bold text-white leading-snug">
                          {lang === 'en' ? rec.titleEn : rec.titleTh}
                        </h4>
                        <span
                          className={`text-xs font-bold uppercase shrink-0 ${
                            rec.riskLevel === 'high'
                              ? 'text-rose-400'
                              : rec.riskLevel === 'moderate'
                                ? 'text-amber-400'
                                : 'text-emerald-400'
                          }`}
                        >
                          {biText(lang, 'ความเสี่ยง', 'Risk')}: {rec.riskLevel} · {lang === 'en' ? rec.dataBasisEn : rec.dataBasisTh}
                        </span>
                      </div>
                      <p className="text-sm text-slate-300 leading-relaxed">
                        {lang === 'en' ? rec.rationaleEn : rec.rationaleTh}
                      </p>
                      <div className="grid grid-cols-2 gap-2.5 pt-1">
                        {rec.supportingMetrics.map((m) => (
                          <div key={m.labelEn} className="p-2.5 rounded-lg bg-[#070E1B] border border-slate-800">
                            <div className="text-xs text-slate-400">{lang === 'en' ? m.labelEn : m.labelTh}</div>
                            <div className="font-number text-sm text-[#F5C84C] mt-0.5">{m.value}</div>
                          </div>
                        ))}
                      </div>
                      <div className="text-xs text-emerald-400 font-semibold">
                        {biText(lang, 'ผลตอบแทนคาดหวัง', 'Expected Benefit')}:{' '}
                        <span className="text-slate-200 font-normal">
                          {lang === 'en' ? rec.expectedBenefitEn : rec.expectedBenefitTh}
                        </span>
                      </div>
                    </div>

                    <div className="pt-3 border-t border-slate-800 flex items-center justify-between gap-3">
                      <div className="text-xs text-slate-400">
                        {biText(lang, 'งบประมาณโดยประมาณ', 'Est. Cost')}:{' '}
                        <span className="font-number text-white font-bold">
                          {rec.estimatedCost > 0 ? fmt(rec.estimatedCost) : biText(lang, 'ไม่มีค่าใช้จ่าย', '฿0')}
                        </span>
                      </div>
                      <ActionButton
                        variant="primary"
                        size="sm"
                        icon={ArrowUpRight}
                        onClick={() => handleRecAction(rec)}
                      >
                        {lang === 'en' ? rec.actionLabelEn : rec.actionLabelTh}
                      </ActionButton>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* MODULE 0C: COMPETITOR & MARKET INTELLIGENCE */}
        {subTab === 'market_intel' && (
          <div className="space-y-5">
            <div className="rounded-xl bg-[#0B1528] border border-slate-700/80 p-5 space-y-3">
              <h3 className="font-heading text-lg font-bold text-[#F5C84C] flex items-center gap-2">
                <Users className="w-5 h-5" />
                {biText(lang, 'ข่าวกรองคู่แข่ง (ข้อมูลสาธารณะในตลาด)', 'Competitor Intelligence (Public Observable Data)')}
              </h3>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-slate-800 text-slate-400 text-left">
                      <th className="py-2 pr-3">{biText(lang, 'คู่แข่ง', 'Competitor')}</th>
                      <th className="py-2 px-3 text-right">{biText(lang, 'มูลค่าสุทธิ', 'Net Worth')}</th>
                      <th className="py-2 px-3 text-right">{biText(lang, 'ส่วนแบ่งตลาด', 'Share')}</th>
                      <th className="py-2 px-3 text-right">{biText(lang, 'ทรัพย์สิน/กิจการ', 'Plots/Biz')}</th>
                      <th className="py-2 pl-3">{biText(lang, 'จุดแข็งเชิงกลยุทธ์', 'Strategic Position')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {competitorIntel.map((c) => (
                      <tr key={c.playerId} className="border-b border-slate-800/60">
                        <td className="py-2.5 pr-3 font-bold text-white flex items-center gap-2">
                          <span className="w-2.5 h-2.5 rounded-sm shrink-0" style={{ backgroundColor: c.color }} />
                          <span>{c.playerName}</span>
                          {c.isBankrupt && <span className="text-xs text-rose-400">(Bankrupt)</span>}
                        </td>
                        <td className="py-2.5 px-3 text-right font-number text-[#F5C84C]">{formatCompactTHB(c.netWorth)}</td>
                        <td className="py-2.5 px-3 text-right font-number text-sky-400">{c.publicMarketSharePct}%</td>
                        <td className="py-2.5 px-3 text-right font-number text-slate-200">
                          {c.ownedPropertiesCount} / {c.ownedBusinessesCount}
                        </td>
                        <td className="py-2.5 pl-3 text-slate-300">
                          {lang === 'en' ? c.competitiveAdvantageEn : c.competitiveAdvantageTh}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
              <div className="lg:col-span-7 rounded-xl bg-[#0B1528] border border-slate-700/80 p-5 space-y-3">
                <h3 className="font-heading text-lg font-bold text-white">
                  {biText(lang, 'ราคาที่ดินและการครอบครองแยกตาม 8 ย่านเมือง', 'Land Valuation & Occupancy by City District')}
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {marketIntel.districtAvgValues.map((dv) => {
                    const info = MEGA_CITY_DISTRICTS[dv.district];
                    return (
                      <div key={dv.district} className="p-3 rounded-lg bg-[#070E1B] border border-slate-800 space-y-1.5">
                        <div className="flex items-center justify-between text-sm">
                          <span className="font-bold text-white flex items-center gap-1.5">
                            <span className="w-2.5 h-2.5 rounded-sm" style={{ backgroundColor: info.color }} />
                            {lang === 'en' ? info.nameEn : info.nameTh}
                          </span>
                          <span className="font-number text-[#F5C84C]">{formatCompactTHB(dv.avgPrice)}</span>
                        </div>
                        <div className="w-full h-1.5 rounded bg-slate-800 overflow-hidden">
                          <div style={{ width: `${dv.ownedPct}%`, backgroundColor: info.color }} className="h-full" />
                        </div>
                        <div className="text-xs text-slate-400 flex justify-between">
                          <span>{biText(lang, 'อัตราการถือครอง', 'Owned')}: {dv.ownedPct}%</span>
                          <span>{dv.count} {biText(lang, 'แปลง', 'plots')}</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="lg:col-span-5 rounded-xl bg-[#0B1528] border border-slate-700/80 p-5 space-y-4">
                <h3 className="font-heading text-lg font-bold text-white">
                  {biText(lang, 'ภาวะเศรษฐกิจมหภาค โอกาส และความเสี่ยง', 'Macro Indicators, Opportunities & Risks')}
                </h3>
                <div className="grid grid-cols-2 gap-2.5 text-sm">
                  <div className="p-2.5 rounded-lg bg-[#070E1B] border border-slate-800">
                    <div className="text-xs text-slate-400">GDP / {biText(lang, 'เงินเฟ้อ', 'Inflation')}</div>
                    <div className="font-number text-emerald-400">
                      +{marketIntel.gdpGrowthPct}% / {marketIntel.inflationPct}%
                    </div>
                  </div>
                  <div className="p-2.5 rounded-lg bg-[#070E1B] border border-slate-800">
                    <div className="text-xs text-slate-400">{biText(lang, 'ดอกเบี้ย / หุ้น', 'Rate / Stocks')}</div>
                    <div className="font-number text-sky-400">
                      {marketIntel.interestRatePct}% / {marketIntel.stockMomentumPct >= 0 ? '+' : ''}
                      {marketIntel.stockMomentumPct}%
                    </div>
                  </div>
                </div>
                <div className="space-y-1.5">
                  <div className="text-xs font-bold uppercase text-emerald-400">
                    {biText(lang, 'โอกาสการลงทุน', 'Market Opportunities')}
                  </div>
                  {(lang === 'en' ? marketIntel.opportunitiesEn : marketIntel.opportunitiesTh).map((op, i) => (
                    <div key={i} className="text-sm text-slate-300 leading-relaxed">
                      • {op}
                    </div>
                  ))}
                </div>
                <div className="space-y-1.5">
                  <div className="text-xs font-bold uppercase text-amber-400">
                    {biText(lang, 'ความเสี่ยงที่ต้องเฝ้าระวัง', 'Market Risks')}
                  </div>
                  {(lang === 'en' ? marketIntel.risksEn : marketIntel.risksTh).map((rk, i) => (
                    <div key={i} className="text-sm text-slate-300 leading-relaxed">
                      • {rk}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* MODULE 1: REAL ESTATE INTELLIGENCE */}
        {subTab === 'real_estate' && selectedProp && propMetrics && (
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
            <div className="xl:col-span-4 space-y-3">
              <h3 className="text-lg font-bold text-[#F5C84C]">
                {biText(lang, 'เลือกอสังหาริมทรัพย์เพื่อประเมินผล', 'Select Property to Analyze')}
              </h3>
              <div className="max-h-[540px] overflow-y-auto space-y-2 pr-1">
                {allProperties.map((p) => {
                  const isMine = p.ownerId === me.id;
                  const cat = getPropertyArchitectureCategory(p);
                  return (
                    <button
                      key={p.id}
                      onClick={() => setSelectedPropIdx(p.index)}
                      className={`w-full p-3.5 rounded-xl border text-left transition cursor-pointer ${
                        selectedProp.index === p.index
                          ? 'bg-[#16294F] border-[#F5C84C]'
                          : 'bg-[#0E1C38] border-white/10 hover:border-white/25'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-base font-bold text-white">
                          #{p.index} {p.name}
                        </span>
                        <span className={`text-xs font-bold ${isMine ? 'text-emerald-400' : 'text-slate-400'}`}>
                          {isMine ? biText(lang, 'ของคุณ', 'Owned') : p.ownerId ? biText(lang, 'คู่แข่ง', 'Rival') : biText(lang, 'ว่าง', 'Open')}
                        </span>
                      </div>
                      <div className="text-xs text-slate-400 mt-1 flex items-center justify-between">
                        <span>{lang === 'en' ? ARCHITECTURE_LABELS[cat].en : ARCHITECTURE_LABELS[cat].th}</span>
                        <span className="text-[#93C5FD] font-semibold tabular-nums">{fmt(p.marketValue)}</span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="xl:col-span-8 space-y-5">
              <div className="p-5 rounded-2xl bg-[#0F1E3C] border border-[#D4AF37]/30">
                <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                  <div>
                    <div className="text-sm text-[#F5C84C] font-semibold">
                      {DISTRICT_META[selectedProp.district]?.label} · Lv.{selectedProp.developmentLevel}
                    </div>
                    <h3 className="text-2xl font-extrabold text-white">{selectedProp.name}</h3>
                  </div>
                  <div className="flex items-center gap-2">
                    {([3, 6, 12] as const).map((h) => (
                      <button
                        key={h}
                        onClick={() => setForecastHorizon(h)}
                        className={`px-3.5 py-2 rounded-lg text-sm font-bold cursor-pointer ${
                          forecastHorizon === h ? 'bg-[#38BDF8] text-[#071020]' : 'bg-white/10 text-slate-300'
                        }`}
                      >
                        {h} {biText(lang, 'รอบ', 'Turns')}
                      </button>
                    ))}
                  </div>
                </div>

                {/* KPI Grid */}
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3.5">
                  <div className="p-3.5 rounded-xl bg-[#091328] border border-white/10">
                    <div className="text-xs text-slate-400">{biText(lang, 'มูลค่าประเมินปัจจุบัน', 'Current Valuation')}</div>
                    <div className="text-xl font-bold text-[#F5C84C] tabular-nums mt-1">{fmt(propMetrics.currentVal)}</div>
                  </div>
                  <div className="p-3.5 rounded-xl bg-[#091328] border border-white/10">
                    <div className="text-xs text-slate-400">{biText(lang, 'รายได้สุทธิ (NOI/รอบ)', 'Est. NOI / Turn')}</div>
                    <div className="text-xl font-bold text-emerald-400 tabular-nums mt-1">{fmt(propMetrics.noi)}</div>
                  </div>
                  <div className="p-3.5 rounded-xl bg-[#091328] border border-white/10">
                    <div className="text-xs text-slate-400">{biText(lang, 'ผลตอบแทน ROI / คืนทุน', 'ROI % & Payback')}</div>
                    <div className="text-xl font-bold text-[#38BDF8] tabular-nums mt-1">
                      {propMetrics.roiPct.toFixed(1)}% · {propMetrics.paybackRounds}R
                    </div>
                  </div>
                  <div className="p-3.5 rounded-xl bg-[#091328] border border-white/10">
                    <div className="text-xs text-slate-400">{biText(lang, 'อุปสงค์ / ความเสี่ยง', 'Demand / Risk')}</div>
                    <div className="text-xl font-bold text-white tabular-nums mt-1">
                      {propMetrics.demandScore}/100 · <span className="text-amber-400">{propMetrics.riskScore}</span>
                    </div>
                  </div>
                </div>

                {/* Interactive SVG 3-Scenario Forecast Chart */}
                <div className="mt-5 p-4 rounded-xl bg-[#071022] border border-white/10">
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                    <span className="text-sm font-bold text-slate-200">
                      {biText(lang, `พยากรณ์มูลค่าและกระแสเงินสดสะสมล่วงหน้า ${forecastHorizon} รอบ (Forecast)`, `${forecastHorizon}-Turn Cumulative Value & Cashflow Forecast`)}
                    </span>
                    <div className="flex items-center gap-4 text-xs font-semibold">
                      <span className="text-emerald-400">— {biText(lang, 'กรณีดีที่สุด', 'Best')}</span>
                      <span className="text-[#38BDF8]">— {biText(lang, 'กรณีฐาน', 'Normal')}</span>
                      <span className="text-rose-400">— {biText(lang, 'กรณีระมัดระวัง', 'Worst')}</span>
                    </div>
                  </div>
                  {(() => {
                    const W = 680;
                    const H = 200;
                    const allVals = [...propMetrics.seriesBest, ...propMetrics.seriesWorst];
                    const minV = Math.min(...allVals) * 0.95;
                    const maxV = Math.max(...allVals) * 1.04;
                    const toPts = (arr: number[]) =>
                      arr
                        .map((v, i) => {
                          const x = 36 + (i / Math.max(1, arr.length - 1)) * (W - 56);
                          const y = H - 24 - ((v - minV) / Math.max(1, maxV - minV)) * (H - 42);
                          return `${x.toFixed(1)},${y.toFixed(1)}`;
                        })
                        .join(' ');
                    return (
                      <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-52">
                        <line x1="36" y1={H - 24} x2={W - 20} y2={H - 24} stroke="#334155" strokeWidth="1" />
                        <polyline fill="none" stroke="#34D399" strokeWidth="3" points={toPts(propMetrics.seriesBest)} />
                        <polyline fill="none" stroke="#38BDF8" strokeWidth="3" points={toPts(propMetrics.seriesNormal)} />
                        <polyline fill="none" stroke="#FB7185" strokeWidth="2.5" strokeDasharray="6 4" points={toPts(propMetrics.seriesWorst)} />
                        <text x={W - 22} y="20" textAnchor="end" fill="#34D399" fontSize="13" fontWeight="700">
                          {fmt(propMetrics.seriesBest[propMetrics.seriesBest.length - 1])}
                        </text>
                        <text x={W - 22} y="40" textAnchor="end" fill="#38BDF8" fontSize="13" fontWeight="700">
                          {fmt(propMetrics.seriesNormal[propMetrics.seriesNormal.length - 1])}
                        </text>
                        <text x={W - 22} y="60" textAnchor="end" fill="#FB7185" fontSize="13" fontWeight="700">
                          {fmt(propMetrics.seriesWorst[propMetrics.seriesWorst.length - 1])}
                        </text>
                      </svg>
                    );
                  })()}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* MODULE 2: BUSINESS INTELLIGENCE & DECISION SIMULATOR */}
        {subTab === 'business_sim' && (
          <div className="space-y-5">
            {myBusinesses.length === 0 ? (
              <div className="p-8 rounded-2xl bg-[#0F1E3C] border border-white/10 text-center space-y-2">
                <Sliders className="w-10 h-10 text-[#F5C84C] mx-auto" />
                <div className="text-xl font-bold text-white">
                  {biText(lang, 'ยังไม่มีกิจการในพอร์ตสำหรับจำลองแผนธุรกิจ', 'No Active Businesses to Simulate Yet')}
                </div>
                <p className="text-sm text-slate-400">
                  {biText(lang, 'ซื้อโฉนดที่ดินและเปิดกิจการในแท็บ "กิจการ" เพื่อปลดล็อกเครื่องมือจำลองการตั้งราคาและขยายสาขา', 'Acquire a land deed and open a business to unlock What-If financial simulations.')}
                </p>
              </div>
            ) : (
              selectedBiz &&
              bizSim && (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                  <div className="lg:col-span-5 p-5 rounded-2xl bg-[#0F1E3C] border border-white/10 space-y-5">
                    <div>
                      <label className="text-xs font-bold uppercase text-slate-400 block mb-2">
                        {biText(lang, 'เลือกกิจการที่ต้องการจำลอง', 'Select Business')}
                      </label>
                      <select
                        value={selectedBiz.id}
                        onChange={(e) => setSelectedBizId(e.target.value)}
                        className="w-full px-4 py-3 rounded-xl bg-[#081226] border border-white/15 text-base font-bold text-white"
                      >
                        {myBusinesses.map((b) => (
                          <option key={b.id} value={b.id}>
                            {b.name} (Lv.{b.level} · พนักงาน {b.employees} คน)
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="space-y-4">
                      <div>
                        <div className="flex justify-between text-sm font-bold mb-1">
                          <span>{biText(lang, 'ปรับกลยุทธ์ราคาขาย', 'Price Adjustment')}</span>
                          <span className="text-[#F5C84C] tabular-nums">{simPricePct >= 0 ? `+${simPricePct}%` : `${simPricePct}%`}</span>
                        </div>
                        <input
                          type="range"
                          min={-20}
                          max={30}
                          step={5}
                          value={simPricePct}
                          onChange={(e) => setSimPricePct(Number(e.target.value))}
                          className="w-full accent-[#F5C84C]"
                        />
                      </div>

                      <div>
                        <div className="flex justify-between text-sm font-bold mb-1">
                          <span>{biText(lang, 'ปรับจำนวนพนักงาน', 'Staffing Change')}</span>
                          <span className="text-[#38BDF8] tabular-nums">{simStaffDelta >= 0 ? `+${simStaffDelta}` : simStaffDelta} {biText(lang, 'คน', 'staff')}</span>
                        </div>
                        <input
                          type="range"
                          min={-4}
                          max={10}
                          step={1}
                          value={simStaffDelta}
                          onChange={(e) => setSimStaffDelta(Number(e.target.value))}
                          className="w-full accent-[#38BDF8]"
                        />
                      </div>

                      <div>
                        <div className="flex justify-between text-sm font-bold mb-1">
                          <span>{biText(lang, 'จำลองการขยายระดับสาขา', 'Expansion Level Delta')}</span>
                          <span className="text-emerald-400 tabular-nums">+{simExpandLvl} Lv</span>
                        </div>
                        <input
                          type="range"
                          min={0}
                          max={Math.max(0, 5 - selectedBiz.level)}
                          step={1}
                          value={simExpandLvl}
                          onChange={(e) => setSimExpandLvl(Number(e.target.value))}
                          className="w-full accent-emerald-400"
                        />
                      </div>

                      <div>
                        <div className="flex justify-between text-sm font-bold mb-1">
                          <span>{biText(lang, 'เพิ่มงบโฆษณาการตลาด', 'Marketing Boost')}</span>
                          <span className="text-purple-400 tabular-nums">+{simMarketingPct}%</span>
                        </div>
                        <input
                          type="range"
                          min={0}
                          max={100}
                          step={10}
                          value={simMarketingPct}
                          onChange={(e) => setSimMarketingPct(Number(e.target.value))}
                          className="w-full accent-purple-400"
                        />
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-2 pt-2">
                      <button
                        onClick={() => onAction('game:manage_business', { businessId: selectedBiz.id, action: 'upgrade' })}
                        className="flex-1 py-2.5 px-3 rounded-xl bg-[#D4AF37] hover:bg-[#F5C84C] text-[#071020] font-bold text-sm cursor-pointer"
                      >
                        {biText(lang, 'อัปเกรดจริงทันที', 'Execute Upgrade')}
                      </button>
                      <button
                        onClick={() => onAction('game:manage_business', { businessId: selectedBiz.id, action: 'marketing' })}
                        className="flex-1 py-2.5 px-3 rounded-xl bg-[#38BDF8]/20 hover:bg-[#38BDF8]/30 text-[#38BDF8] font-bold text-sm cursor-pointer"
                      >
                        {biText(lang, 'ยิงแคมเปญจริง', 'Run Marketing')}
                      </button>
                    </div>
                  </div>

                  <div className="lg:col-span-7 p-5 rounded-2xl bg-[#0F1E3C] border border-[#D4AF37]/30 space-y-5">
                    <h3 className="text-xl font-bold text-white flex items-center gap-2">
                      <TrendingUp className="w-6 h-6 text-[#F5C84C]" />
                      {biText(lang, 'ผลลัพธ์จำลองก่อนตัดสินใจลงทุน (What-If Projection)', 'Live What-If Financial Simulation')}
                    </h3>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div className="p-4 rounded-xl bg-[#091328] border border-white/10">
                        <div className="text-sm text-slate-400">{biText(lang, 'รายได้คาดการณ์ / รอบ', 'Projected Revenue / Turn')}</div>
                        <div className="text-2xl font-extrabold text-[#38BDF8] tabular-nums mt-1">{fmt(bizSim.projRev)}</div>
                        <div className="text-xs text-slate-400 mt-1">
                          {biText(lang, 'ฐานปัจจุบัน', 'Current Base')}: {fmt(bizSim.baseRev)}
                        </div>
                      </div>
                      <div className="p-4 rounded-xl bg-[#091328] border border-white/10">
                        <div className="text-sm text-slate-400">{biText(lang, 'กำไรสุทธิคาดการณ์ / รอบ', 'Projected Net Profit / Turn')}</div>
                        <div className={`text-2xl font-extrabold tabular-nums mt-1 ${bizSim.projProfit >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                          {fmt(bizSim.projProfit)}
                        </div>
                        <div className="text-xs text-slate-400 mt-1">
                          {biText(lang, 'อัตรากำไรสุทธิ', 'Profit Margin')}: {bizSim.marginPct.toFixed(1)}%
                        </div>
                      </div>
                      <div className="p-4 rounded-xl bg-[#091328] border border-white/10">
                        <div className="text-sm text-slate-400">{biText(lang, 'ต้นทุนดำเนินงานรวม', 'Projected Operating Costs')}</div>
                        <div className="text-2xl font-extrabold text-amber-400 tabular-nums mt-1">{fmt(bizSim.projCost)}</div>
                      </div>
                      <div className="p-4 rounded-xl bg-[#091328] border border-white/10">
                        <div className="text-sm text-slate-400">{biText(lang, 'มูลค่าประเมินกิจการหลังขยาย', 'Estimated Business Valuation')}</div>
                        <div className="text-2xl font-extrabold text-[#F5C84C] tabular-nums mt-1">{fmt(bizSim.valuation)}</div>
                      </div>
                    </div>
                  </div>
                </div>
              )
            )}
          </div>
        )}

        {/* MODULE 3: STOCK MARKET CANDLESTICK CHARTS & PORTFOLIO */}
        {subTab === 'stocks' && selectedStock && (
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
            <div className="xl:col-span-4 space-y-2.5 max-h-[560px] overflow-y-auto pr-1">
              {state.stocks.map((st) => {
                const chg = st.prevPrice > 0 ? ((st.price - st.prevPrice) / st.prevPrice) * 100 : 0;
                const hold = me.holdings[st.id];
                return (
                  <button
                    key={st.id}
                    onClick={() => setSelectedStockId(st.id)}
                    className={`w-full p-3.5 rounded-xl border text-left transition cursor-pointer ${
                      selectedStock.id === st.id
                        ? 'bg-[#172B54] border-[#F5C84C]'
                        : 'bg-[#0E1C38] border-white/10 hover:border-white/25'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-base font-extrabold text-white">
                        {st.symbol} · <span className="font-semibold text-slate-300">{st.name}</span>
                      </span>
                      <span className="text-base font-bold text-[#F5C84C] tabular-nums">{fmt(st.price)}</span>
                    </div>
                    <div className="flex items-center justify-between text-xs mt-1">
                      <span className={chg >= 0 ? 'text-emerald-400 font-bold' : 'text-rose-400 font-bold'}>
                        {chg >= 0 ? '▲' : '▼'} {chg.toFixed(2)}% · P/E {st.peRatio.toFixed(1)}
                      </span>
                      <span className="text-slate-400 tabular-nums">
                        {hold ? `${hold.shares} ${biText(lang, 'หุ้น', 'sh')}` : '—'}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="xl:col-span-8 p-5 rounded-2xl bg-[#0F1E3C] border border-[#D4AF37]/30 space-y-4">
              {(() => {
                const candles = selectedStock.candles && selectedStock.candles.length > 0
                  ? selectedStock.candles
                  : selectedStock.history.map((p, i) => ({
                      round: i + 1,
                      open: i > 0 ? selectedStock.history[i - 1] : p,
                      high: Math.round(p * 1.03),
                      low: Math.round(p * 0.97),
                      close: p,
                      volume: 1400 + i * 180,
                    }));
                const holding = me.holdings[selectedStock.id];
                const unrealized = holding ? (selectedStock.price - holding.avgBuyPrice) * holding.shares : 0;
                const realized = holding?.realizedProfit || 0;
                const bullMarket = state.economy.state === 'boom' || state.economy.state === 'recovery';

                const W = 720;
                const H = 240;
                const VOL_H = 54;
                const maxP = Math.max(...candles.map((c) => c.high)) * 1.04;
                const minP = Math.min(...candles.map((c) => c.low)) * 0.96;
                const maxVol = Math.max(1, ...candles.map((c) => c.volume));

                return (
                  <>
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <div className="text-sm font-bold text-[#38BDF8]">
                          {selectedStock.symbol} · {selectedStock.name} ·{' '}
                          <span className={bullMarket ? 'text-emerald-400' : 'text-amber-400'}>
                            {bullMarket ? biText(lang, 'ตลาดกระทิง (Bullish)', 'Bullish Market') : biText(lang, 'ตลาดผันผวน/หมี', 'Consolidating / Bear')}
                          </span>
                        </div>
                        <div className="text-3xl font-extrabold text-[#F5C84C] tabular-nums">
                          {fmt(selectedStock.price)}
                          <span className="text-sm font-semibold text-slate-400 ml-3">
                            Div {(selectedStock.dividendYield * 100).toFixed(1)}% · P/E {selectedStock.peRatio.toFixed(1)}
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        <input
                          type="number"
                          min={1}
                          max={5000}
                          value={tradeQty}
                          onChange={(e) => setTradeQty(Math.max(1, Number(e.target.value) || 1))}
                          className="w-24 px-3 py-2.5 rounded-xl bg-[#071022] border border-white/15 text-base font-bold text-white tabular-nums"
                        />
                        <button
                          onClick={() => onAction('game:trade_stock', { companyId: selectedStock.id, side: 'buy', shares: tradeQty })}
                          className="px-5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-[#071020] font-extrabold text-sm cursor-pointer"
                        >
                          {biText(lang, 'ซื้อหุ้น', 'BUY')}
                        </button>
                        <button
                          onClick={() => onAction('game:trade_stock', { companyId: selectedStock.id, side: 'sell', shares: tradeQty })}
                          className="px-5 py-2.5 rounded-xl bg-rose-500 hover:bg-rose-400 text-white font-extrabold text-sm cursor-pointer"
                        >
                          {biText(lang, 'ขายหุ้น', 'SELL')}
                        </button>
                      </div>
                    </div>

                    {/* SVG OHLC Candlestick + Volume Chart */}
                    <div className="p-3 rounded-xl bg-[#071022] border border-white/10">
                      <svg viewBox={`0 0 ${W} ${H + VOL_H + 16}`} className="w-full h-72">
                        {candles.map((c, i) => {
                          const slotW = (W - 44) / Math.max(1, candles.length);
                          const cx = 24 + i * slotW + slotW / 2;
                          const bodyW = Math.max(6, Math.min(22, slotW * 0.62));
                          const yOf = (val: number) => 16 + ((maxP - val) / Math.max(1, maxP - minP)) * (H - 28);
                          const yHigh = yOf(c.high);
                          const yLow = yOf(c.low);
                          const yOpen = yOf(c.open);
                          const yClose = yOf(c.close);
                          const up = c.close >= c.open;
                          const col = up ? '#22C55E' : '#F43F5E';
                          const volBarH = (c.volume / maxVol) * (VOL_H - 6);

                          return (
                            <g key={`${c.round}-${i}`}>
                              <line x1={cx} y1={yHigh} x2={cx} y2={yLow} stroke={col} strokeWidth="2" />
                              <rect
                                x={cx - bodyW / 2}
                                y={Math.min(yOpen, yClose)}
                                width={bodyW}
                                height={Math.max(3, Math.abs(yClose - yOpen))}
                                fill={col}
                                rx="2"
                              />
                              <rect
                                x={cx - bodyW / 2}
                                y={H + VOL_H - volBarH}
                                width={bodyW}
                                height={volBarH}
                                fill={col}
                                opacity="0.35"
                              />
                            </g>
                          );
                        })}
                        <line x1="20" y1={H} x2={W - 16} y2={H} stroke="#1E293B" strokeWidth="1" />
                        <text x={W - 20} y="18" textAnchor="end" fill="#94A3B8" fontSize="11">
                          High {fmt(maxP / 1.04)}
                        </text>
                        <text x={W - 20} y={H - 8} textAnchor="end" fill="#94A3B8" fontSize="11">
                          Low {fmt(minP / 0.96)}
                        </text>
                      </svg>
                    </div>

                    <div className="grid grid-cols-3 gap-3">
                      <div className="p-3.5 rounded-xl bg-[#091328] border border-white/10">
                        <div className="text-xs text-slate-400">{biText(lang, 'ถือครองปัจจุบัน', 'Position Held')}</div>
                        <div className="text-lg font-bold text-white tabular-nums">
                          {holding ? `${holding.shares.toLocaleString('th-TH')} หุ้น (เฉลี่ย ${fmt(holding.avgBuyPrice)})` : '0 หุ้น'}
                        </div>
                      </div>
                      <div className="p-3.5 rounded-xl bg-[#091328] border border-white/10">
                        <div className="text-xs text-slate-400">{biText(lang, 'กำไร/ขาดทุนยังไม่รับรู้', 'Unrealized P&L')}</div>
                        <div className={`text-lg font-bold tabular-nums ${unrealized >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                          {unrealized >= 0 ? '+' : ''}{fmt(unrealized)}
                        </div>
                      </div>
                      <div className="p-3.5 rounded-xl bg-[#091328] border border-white/10">
                        <div className="text-xs text-slate-400">{biText(lang, 'กำไร/ขาดทุนรับรู้แล้ว', 'Realized P&L')}</div>
                        <div className={`text-lg font-bold tabular-nums ${realized >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                          {realized >= 0 ? '+' : ''}{fmt(realized)}
                        </div>
                      </div>
                    </div>
                  </>
                );
              })()}
            </div>
          </div>
        )}

        {/* MODULE 4: FINANCIAL STATEMENTS & PDF EXPORT */}
        {subTab === 'reports' && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-4 p-5 rounded-2xl bg-[#0F1E3C] border border-[#D4AF37]/40">
              <div>
                <h3 className="text-2xl font-extrabold text-white">
                  {biText(lang, 'งบการเงินรวมและพยากรณ์ความเสี่ยงองค์กร', 'Executive Financial Statements & Forecast')}
                </h3>
                <p className="text-sm text-slate-400 mt-1">
                  {biText(lang, 'แยกชัดเจนระหว่างตัวเลขบัญชีจริง (Actual) และประมาณการอนาคต (Forecast)', 'Clearly separated Actual Ledger figures vs Statistical Forecast projections')}
                </p>
              </div>
              <button
                onClick={handleDownloadPDFReport}
                className="flex items-center gap-2 px-6 py-3 rounded-xl bg-gradient-to-r from-[#F5C84C] to-[#D4AF37] hover:brightness-110 text-[#071020] font-extrabold text-base cursor-pointer shadow-lg"
              >
                <Download className="w-5 h-5" />
                {biText(lang, 'ดาวน์โหลดรายงาน PDF / พิมพ์', 'Download PDF-Ready Report')}
              </button>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              {/* Balance Sheet (Actual) */}
              <div className="p-5 rounded-2xl bg-[#0F1E3C] border border-white/10 space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className="text-lg font-bold text-[#F5C84C]">{biText(lang, 'งบดุล (Balance Sheet)', 'Balance Sheet')}</h4>
                  <span className="text-xs font-bold text-emerald-400">ACTUAL · รอบที่ {state.round}</span>
                </div>
                <div className="space-y-2 text-base">
                  <div className="flex justify-between py-2 border-b border-white/10">
                    <span className="text-slate-300">{biText(lang, 'เงินสดและเงินฝาก', 'Cash & Deposits')}</span>
                    <span className="font-bold tabular-nums">{fmt(me.cash + me.depositBalance)}</span>
                  </div>
                  <div className="flex justify-between py-2 border-b border-white/10">
                    <span className="text-slate-300">{biText(lang, 'อสังหาริมทรัพย์', 'Real Estate Portfolio')}</span>
                    <span className="font-bold tabular-nums">{fmt(financeSummary.propertyAssetValue)}</span>
                  </div>
                  <div className="flex justify-between py-2 border-b border-white/10">
                    <span className="text-slate-300">{biText(lang, 'มูลค่ากิจการในเครือ', 'Business Equity')}</span>
                    <span className="font-bold tabular-nums">{fmt(financeSummary.businessAssetValue)}</span>
                  </div>
                  <div className="flex justify-between py-2 border-b border-white/10">
                    <span className="text-slate-300">{biText(lang, 'พอร์ตหลักทรัพย์', 'Stock Holdings')}</span>
                    <span className="font-bold tabular-nums">{fmt(financeSummary.stockAssetValue)}</span>
                  </div>
                  <div className="flex justify-between py-2 border-b border-white/10 text-rose-400">
                    <span>{biText(lang, 'หนี้สินสินเชื่อรวม', 'Total Debt Liabilities')}</span>
                    <span className="font-bold tabular-nums">-{fmt(financeSummary.totalLiabilities)}</span>
                  </div>
                  <div className="flex justify-between pt-2 text-lg font-extrabold text-[#F5C84C]">
                    <span>{biText(lang, 'ส่วนของผู้ถือหุ้นสุทธิ', 'Net Worth / Equity')}</span>
                    <span className="tabular-nums">{fmt(financeSummary.equity)}</span>
                  </div>
                </div>
              </div>

              {/* Income, Cashflow & Forecast */}
              <div className="p-5 rounded-2xl bg-[#0F1E3C] border border-white/10 space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className="text-lg font-bold text-[#38BDF8]">{biText(lang, 'กระแสเงินสด & พยากรณ์ล่วงหน้า', 'Cash Flow & Multi-Turn Forecast')}</h4>
                  <span className="text-xs font-bold text-[#38BDF8]">ACTUAL vs FORECAST</span>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="p-3.5 rounded-xl bg-[#091328]">
                    <div className="text-xs text-slate-400">{biText(lang, 'รายรับจริงสะสม (Actual)', 'Actual Inflow')}</div>
                    <div className="text-xl font-bold text-emerald-400 tabular-nums">{fmt(financeSummary.actualIncome)}</div>
                  </div>
                  <div className="p-3.5 rounded-xl bg-[#091328]">
                    <div className="text-xs text-slate-400">{biText(lang, 'รายจ่ายจริงสะสม (Actual)', 'Actual Outflow')}</div>
                    <div className="text-xl font-bold text-rose-400 tabular-nums">-{fmt(financeSummary.actualExpenses)}</div>
                  </div>
                </div>
                <div className="pt-2 space-y-2 text-sm">
                  <div className="font-bold text-slate-300">{biText(lang, 'พยากรณ์ความมั่งคั่งสุทธิ (Forecast)', 'Projected Net Worth (Forecast)')}</div>
                  {[3, 6, 12].map((h) => {
                    const est = financeSummary.equity + financeSummary.forecastPerRound * h;
                    return (
                      <div key={h} className="flex justify-between items-center p-2.5 rounded-lg bg-[#081226]">
                        <span className="text-slate-300">{biText(lang, `อีก ${h} รอบข้างหน้า`, `+${h} Turns Forecast`)}</span>
                        <span className="text-base font-bold text-[#38BDF8] tabular-nums">{fmt(est)}</span>
                      </div>
                    );
                  })}
                  <div className="flex items-center justify-between pt-2 text-xs text-slate-400">
                    <span>Debt-to-Asset Ratio: {(financeSummary.debtRatio * 100).toFixed(1)}%</span>
                    <span>Credit Score: {me.creditScore}/850</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* MODULE 5: EMERGENCY LOAN & FULL BANKING SYSTEM */}
        {subTab === 'banking' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-7 p-5 rounded-2xl bg-[#0F1E3C] border border-[#D4AF37]/35 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-xl font-extrabold text-white flex items-center gap-2">
                  <Landmark className="w-6 h-6 text-[#F5C84C]" />
                  {biText(lang, 'ศูนย์สินเชื่อฉุกเฉินและบริการธนาคาร', 'Emergency Loan & Corporate Credit Desk')}
                </h3>
                <span className="text-sm font-bold text-[#38BDF8] tabular-nums">
                  {biText(lang, 'เครดิตบูโร', 'Credit')}: {me.creditScore}/850
                </span>
              </div>

              {suggestedLoanGap > 0 && (
                <div className="p-3.5 rounded-xl bg-amber-500/15 border border-amber-400/40 flex items-center gap-3 text-sm text-amber-200">
                  <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0" />
                  <span>
                    {biText(
                      lang,
                      `คุณขาดสภาพคล่องประมาณ ${fmt(suggestedLoanGap)} — ระบบแนะนำสินเชื่อฉุกเฉินเพื่อปิดดีลอสังหาฯ ได้ทันที`,
                      `Cash shortfall of ${fmt(suggestedLoanGap)} detected — Emergency Loan pre-filled to close your deal.`
                    )}
                  </span>
                </div>
              )}

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {(['emergency', 'business', 'property', 'bridge'] as LoanProductType[]).map((lt) => (
                  <button
                    key={lt}
                    onClick={() => {
                      setLoanType(lt);
                      if (lt === 'emergency' && loanAmount < 5_000) setLoanAmount(25_000);
                      if (lt !== 'emergency' && loanAmount < 50_000) setLoanAmount(100_000);
                    }}
                    className={`p-3 rounded-xl border text-left transition cursor-pointer ${
                      loanType === lt
                        ? 'bg-[#D4AF37] text-[#071020] border-[#F5C84C] font-extrabold'
                        : 'bg-[#081226] text-slate-300 border-white/10 hover:bg-[#122447] font-bold'
                    }`}
                  >
                    <div className="text-sm">
                      {lt === 'emergency'
                        ? biText(lang, 'สินเชื่อฉุกเฉิน', 'Emergency')
                        : lt === 'business'
                        ? biText(lang, 'สินเชื่อธุรกิจ', 'Business')
                        : lt === 'property'
                        ? biText(lang, 'สินเชื่ออสังหาฯ', 'Property')
                        : biText(lang, 'ระยะสั้น Bridge', 'Bridge Loan')}
                    </div>
                    <div className="text-xs opacity-80 mt-0.5">
                      {lt === 'emergency' ? '5R' : lt === 'business' ? '8R' : lt === 'property' ? '12R' : '4R'}
                    </div>
                  </button>
                ))}
              </div>

              <div>
                <div className="flex justify-between text-sm font-bold mb-1.5">
                  <span>{biText(lang, 'วงเงินที่ต้องการกู้ยืม', 'Requested Loan Principal')}</span>
                  <span className="text-[#F5C84C] text-lg tabular-nums">{fmt(loanAmount)}</span>
                </div>
                <input
                  type="range"
                  min={loanPreview.min}
                  max={Math.max(loanPreview.min, Math.min(loanPreview.max, loanPreview.availableLimit || loanPreview.max))}
                  step={5_000}
                  value={loanAmount}
                  onChange={(e) => setLoanAmount(Number(e.target.value))}
                  className="w-full accent-[#F5C84C]"
                />
                <div className="flex justify-between text-xs text-slate-400 mt-1 tabular-nums">
                  <span>{fmt(loanPreview.min)}</span>
                  <span>{biText(lang, 'วงเงินอนุมัติคงเหลือ', 'Available Limit')}: {fmt(loanPreview.availableLimit)}</span>
                </div>
              </div>

              {/* Repayment Preview Card */}
              <div className="grid grid-cols-3 gap-3 p-4 rounded-xl bg-[#081226] border border-white/10">
                <div>
                  <div className="text-xs text-slate-400">{biText(lang, 'อัตราดอกเบี้ย', 'Interest Rate')}</div>
                  <div className="text-lg font-bold text-amber-400 tabular-nums">{(loanPreview.rate * 100).toFixed(1)}%</div>
                </div>
                <div>
                  <div className="text-xs text-slate-400">{biText(lang, 'ผ่อนชำระต่อรอบ', 'Payment / Turn')}</div>
                  <div className="text-lg font-bold text-white tabular-nums">{fmt(loanPreview.perRound)}</div>
                </div>
                <div>
                  <div className="text-xs text-slate-400">{biText(lang, 'ยอดชำระรวมครบสัญญา', 'Total Repayment')}</div>
                  <div className="text-lg font-bold text-[#38BDF8] tabular-nums">{fmt(loanPreview.totalRepayable)}</div>
                </div>
              </div>

              <button
                onClick={() => onAction('game:bank', { action: 'take_loan', amount: loanAmount, loanType })}
                className="w-full py-3.5 rounded-xl bg-gradient-to-r from-[#F5C84C] to-[#D4AF37] hover:brightness-110 text-[#071020] font-extrabold text-base cursor-pointer"
              >
                {biText(lang, `อนุมัติรับเงิน${loanPreview.th} ${fmt(loanAmount)} ทันที`, `Confirm ${loanPreview.en} (${fmt(loanAmount)})`)}
              </button>
            </div>

            <div className="lg:col-span-5 p-5 rounded-2xl bg-[#0F1E3C] border border-white/10 space-y-4">
              <div className="flex items-center justify-between">
                <h4 className="text-lg font-bold text-white">
                  {biText(lang, `สัญญาสินเชื่อคงค้าง (${me.loans.length})`, `Active Loan Contracts (${me.loans.length})`)}
                </h4>
                {me.loans.length > 0 && (
                  <button
                    onClick={() => onAction('game:bank', { action: 'refinance_debt', amount: 0 })}
                    className="px-3.5 py-2 rounded-lg bg-[#38BDF8]/20 hover:bg-[#38BDF8]/30 text-[#38BDF8] text-xs font-bold cursor-pointer"
                  >
                    {biText(lang, 'รีไฟแนนซ์รวมหนี้', 'Refinance All')}
                  </button>
                )}
              </div>

              {me.loans.length === 0 ? (
                <div className="p-6 rounded-xl bg-[#081226] text-center text-slate-400 text-sm">
                  {biText(lang, 'ปลอดภาระหนี้สินทั้งหมด', 'Zero active debt obligations.')}
                </div>
              ) : (
                <div className="space-y-2.5">
                  {me.loans.map((l) => (
                    <div key={l.id} className="p-3.5 rounded-xl bg-[#081226] border border-white/10 space-y-2">
                      <div className="flex justify-between text-sm font-bold">
                        <span className="text-[#F5C84C] uppercase">{l.loanType || 'business'} · {l.id}</span>
                        <span className="text-white tabular-nums">{fmt(l.remainingBalance)}</span>
                      </div>
                      <div className="flex justify-between text-xs text-slate-400">
                        <span>{fmt(l.paymentPerRound)} / รอบ · เหลือ {l.roundsRemaining} รอบ</span>
                        <span>{(l.interestRate * 100).toFixed(1)}%</span>
                      </div>
                      <button
                        onClick={() => onAction('game:bank', { action: 'repay_loan', amount: l.remainingBalance, loanId: l.id })}
                        className="w-full py-2 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 text-xs font-bold cursor-pointer"
                      >
                        {biText(lang, 'ปิดหนี้ก่อนกำหนด (+28 เครดิต)', 'Pay Off Early (+28 Credit)')}
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* MODULE 6: RANDOM EVENTS & LUCKY SYSTEM (SERVER RNG) */}
        {subTab === 'lucky' && (
          <div className="space-y-5">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {([
                {
                  kind: 'lucky_wheel' as RandomActivityKind,
                  titleTh: 'วงล้อแห่งโชคลาภ VIP',
                  titleEn: 'VIP Lucky Wheel',
                  cost: 15_000,
                  oddsTh: 'โบนัสเงินสด 35% · อัปเกรดฟรี/หุ้น 25% · สิทธิ์ภาษี/ค่าเช่า 25% · อื่นๆ 15%',
                  oddsEn: 'Cash 35% · Upgrade/Stocks 25% · Tax/Rent Boost 25% · Misc 15%',
                  color: '#F5C84C',
                },
                {
                  kind: 'business_lottery' as RandomActivityKind,
                  titleTh: 'สลากลอตเตอรี่ธุรกิจ',
                  titleEn: 'Business Lottery',
                  cost: 25_000,
                  oddsTh: 'แจ็กพอต ฿450K (6%) · รางวัล 2 ฿120K (16%) · เลขท้าย ฿45K (33%) · เหรียญแฟชั่น (45%)',
                  oddsEn: '฿450K Jackpot (6%) · ฿120K (16%) · ฿45K (33%) · Style Coins (45%)',
                  color: '#38BDF8',
                },
                {
                  kind: 'mystery_box' as RandomActivityKind,
                  titleTh: 'กล่องปริศนามหาเศรษฐี',
                  titleEn: 'Tycoon Mystery Box',
                  cost: 40_000,
                  oddsTh: 'ทุนลับ ฿280K (14%) · เครดิต VIP+฿65K (28%) · บูสต์ค่าเช่า 2R (33%) · ปลอดภาษี 2R (25%)',
                  oddsEn: '฿280K Grant (14%) · VIP Credit+฿65K (28%) · Rent Boost (33%) · Tax Holiday (25%)',
                  color: '#A78BFA',
                },
              ]).map((act) => {
                const onCooldown = (me.lastRandomActivityRound || 0) >= state.round;
                return (
                  <div key={act.kind} className="p-5 rounded-2xl bg-[#0F1E3C] border border-white/15 flex flex-col justify-between gap-4">
                    <div>
                      <div className="flex items-center justify-between">
                        <span className="text-lg font-extrabold" style={{ color: act.color }}>
                          {lang === 'en' ? act.titleEn : act.titleTh}
                        </span>
                        <Sparkles className="w-5 h-5" style={{ color: act.color }} />
                      </div>
                      <div className="text-sm font-bold text-white mt-2">
                        {biText(lang, 'ค่าเข้าร่วม', 'Entry Fee')}: <span className="text-[#F5C84C] tabular-nums">{fmt(act.cost)}</span>
                      </div>
                      <p className="text-xs text-slate-400 mt-2 leading-relaxed">
                        {lang === 'en' ? act.oddsEn : act.oddsTh}
                      </p>
                    </div>
                    <button
                      disabled={onCooldown || state.phase !== 'playing'}
                      onClick={() => onAction('game:random_activity', { activity: act.kind })}
                      className={`w-full py-3 rounded-xl text-sm font-extrabold cursor-pointer ${
                        onCooldown
                          ? 'bg-white/5 text-slate-500 cursor-not-allowed'
                          : 'bg-gradient-to-r from-[#F5C84C] to-[#D4AF37] text-[#071020] hover:brightness-110'
                      }`}
                    >
                      {onCooldown
                        ? biText(lang, `ใช้สิทธิ์รอบ ${state.round} แล้ว (รอครบ 1 รอบ)`, `Cooldown (1/Round)`)
                        : biText(lang, 'สุ่มรางวัลด้วย Server RNG', 'Play (Server RNG)')}
                    </button>
                  </div>
                );
              })}
            </div>

            {/* Recent Reward History */}
            <div className="p-5 rounded-2xl bg-[#0F1E3C] border border-white/10">
              <h4 className="text-base font-bold text-white mb-3 flex items-center gap-2">
                <Activity className="w-5 h-5 text-[#F5C84C]" />
                {biText(lang, 'ประวัติผลรางวัลกิจกรรมเสี่ยงโชค', 'Verified Random Event Reward History')}
              </h4>
              {(!state.randomEventHistory || state.randomEventHistory.length === 0) ? (
                <div className="text-sm text-slate-400">{biText(lang, 'ยังไม่มีประวัติการสุ่มในแมตช์นี้', 'No random activity entries yet.')}</div>
              ) : (
                <div className="space-y-2 max-h-56 overflow-y-auto">
                  {state.randomEventHistory.map((h) => (
                    <div key={h.id} className="flex items-center justify-between p-3 rounded-xl bg-[#081226] text-sm">
                      <div>
                        <span className="font-bold text-white">{h.playerName}</span>{' '}
                        <span className="text-slate-400">· รอบ {h.round} · {h.rewardTitle}</span>
                      </div>
                      <span className={`font-bold tabular-nums ${h.cashDelta >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                        {h.cashDelta >= 0 ? '+' : ''}{fmt(h.cashDelta)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
