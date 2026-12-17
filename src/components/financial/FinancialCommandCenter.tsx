import React, { useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowUpRight,
  BarChart3,
  CheckCircle2,
  Compass,
  History,
  Layers,
  Scale,
  ShieldAlert,
  Target,
  Wallet,
  X,
} from 'lucide-react';
import type { MatchState, PlayerState } from '../../shared/types.ts';
import type {
  FinancialGoalId,
  PlayerFinancialIntelligenceSnapshot,
  RiskLevel,
  StrategyOptionComparison,
} from '../../shared/financialIntelligenceTypes.ts';
import { FINANCIAL_GOALS_8 } from '../../shared/financialIntelligenceTypes.ts';
import {
  ECONOMIC_STATE_LABELS,
  formatCurrency,
  formatExactCurrency,
  getPropertyRentAtLevel,
  getPropertyUpgradeCost,
} from '../../shared/gameCatalog.ts';
import { AllocationBar, CashFlowTrendChart } from './FinancialCharts.tsx';
import { FinancialTradingAndBankSection } from './FinancialTradingAndBankSection.tsx';

export type FinancialCommandScreenId =
  | 'overview'
  | 'cashflow'
  | 'assets_liabilities'
  | 'investment'
  | 'risk'
  | 'recommendations'
  | 'planner'
  | 'history';

interface FinancialCommandCenterProps {
  state: MatchState;
  me: PlayerState | null;
  snapshot: PlayerFinancialIntelligenceSnapshot | null;
  initialScreen?: FinancialCommandScreenId;
  onAction: (type: string, payload?: Record<string, unknown>) => void;
  onSwitchTab?: (tab: 'board' | 'properties' | 'business' | 'finance' | 'takeover') => void;
  onFocusTile?: (tileIndex: number) => void;
}

const RISK_LABEL_TH: Record<RiskLevel, { label: string; colorClass: string }> = {
  low: { label: 'ต่ำ (LOW)', colorClass: 'text-emerald-400' },
  moderate: { label: 'ปานกลาง (MODERATE)', colorClass: 'text-amber-300' },
  elevated: { label: 'ค่อนข้างสูง (ELEVATED)', colorClass: 'text-orange-400' },
  critical: { label: 'วิกฤต (CRITICAL)', colorClass: 'text-rose-400' },
};

const NAV_ITEMS: {
  id: FinancialCommandScreenId;
  labelTh: string;
  subEn: string;
  icon: React.FC<{ className?: string }>;
}[] = [
  { id: 'overview', labelTh: 'ภาพรวมการเงิน', subEn: 'Financial Overview', icon: Wallet },
  { id: 'cashflow', labelTh: 'กระแสเงินสด', subEn: 'Cash Flow', icon: Activity },
  { id: 'assets_liabilities', labelTh: 'สินทรัพย์ & หนี้สิน', subEn: 'Assets & Liabilities', icon: Layers },
  { id: 'investment', labelTh: 'วิเคราะห์การลงทุน', subEn: 'Investment Analysis', icon: BarChart3 },
  { id: 'risk', labelTh: 'ศูนย์ควบคุมความเสี่ยง', subEn: 'Risk Center', icon: ShieldAlert },
  { id: 'recommendations', labelTh: 'คำแนะนำ AI', subEn: 'AI Recommendations', icon: Scale },
  { id: 'planner', labelTh: 'แผนการเงิน 8 เป้าหมาย', subEn: 'Strategic Planner', icon: Target },
  { id: 'history', labelTh: 'ประวัติ & สมุดบัญชี', subEn: 'Financial History', icon: History },
];

export const FinancialCommandCenter: React.FC<FinancialCommandCenterProps> = ({
  state,
  me,
  snapshot,
  initialScreen = 'overview',
  onAction,
  onSwitchTab,
  onFocusTile,
}) => {
  const [screen, setScreen] = useState<FinancialCommandScreenId>(initialScreen);
  const [assetsSubSection, setAssetsSubSection] = useState<'portfolio' | 'stocks' | 'banking'>('portfolio');
  const [focusStockId, setFocusStockId] = useState<string | undefined>(undefined);

  const playerLedger = useMemo(() => {
    if (!me) return [];
    return state.ledger.filter((e) => e.playerId === me.id).slice(0, 60);
  }, [state.ledger, me]);

  const investmentOpportunities = useMemo(() => {
    if (!me || !snapshot) return [];
    const safeCap = snapshot.risk.safeInvestmentCap;
    const rows: {
      id: string;
      kindLabel: string;
      name: string;
      cost: number;
      postCash: number;
      estRoundReturn: number;
      paybackRounds: number | null;
      withinSafeCap: boolean;
      nav: { tab: 'board' | 'properties' | 'business' | 'finance'; tileIndex?: number; stockId?: string };
    }[] = [];

    // 1. Owned property upgrades
    for (const t of state.tiles) {
      if (t.tileType === 'property' && t.ownerId === me.id && !t.isMortgaged && t.developmentLevel < 5) {
        const cost = getPropertyUpgradeCost(t);
        const curRent = getPropertyRentAtLevel(t, t.developmentLevel, false);
        const nextRent = getPropertyRentAtLevel(t, t.developmentLevel + 1, false);
        const delta = Math.round((nextRent - curRent) * 0.45);
        rows.push({
          id: `upg_${t.index}`,
          kindLabel: 'อัปเกรดอาคาร',
          name: `${t.name} (Lv.${t.developmentLevel} → ${t.developmentLevel + 1})`,
          cost,
          postCash: snapshot.balanceSheet.availableCash - cost,
          estRoundReturn: delta,
          paybackRounds: delta > 0 ? Number((cost / delta).toFixed(1)) : null,
          withinSafeCap: cost <= safeCap,
          nav: { tab: 'properties', tileIndex: t.index },
        });
      }
    }

    // 2. Top unowned land plots
    const openLand = state.tiles
      .filter((t) => t.tileType === 'property' && !t.ownerId)
      .sort((a, b) => b.baseRent / Math.max(1, b.purchasePrice) - a.baseRent / Math.max(1, a.purchasePrice))
      .slice(0, 4);
    for (const t of openLand) {
      const estRet = Math.round(getPropertyRentAtLevel(t, 0, false) * 0.45);
      rows.push({
        id: `land_${t.index}`,
        kindLabel: 'โฉนดว่างทำเลเด่น',
        name: t.name,
        cost: t.purchasePrice,
        postCash: snapshot.balanceSheet.availableCash - t.purchasePrice,
        estRoundReturn: estRet,
        paybackRounds: estRet > 0 ? Number((t.purchasePrice / estRet).toFixed(1)) : null,
        withinSafeCap: t.purchasePrice <= safeCap,
        nav: { tab: 'board', tileIndex: t.index },
      });
    }

    // 3. Top dividend stocks (50-share lot)
    const topStocks = [...state.stocks].sort((a, b) => b.dividendYield - a.dividendYield).slice(0, 3);
    for (const st of topStocks) {
      const lotCost = st.price * 50;
      const estDiv = Math.round(lotCost * st.dividendYield * 0.5);
      rows.push({
        id: `stk_${st.id}`,
        kindLabel: 'หุ้นปันผล (50 หุ้น)',
        name: `${st.symbol} · ${st.name}`,
        cost: lotCost,
        postCash: snapshot.balanceSheet.availableCash - lotCost,
        estRoundReturn: estDiv,
        paybackRounds: estDiv > 0 ? Number((lotCost / estDiv).toFixed(1)) : null,
        withinSafeCap: lotCost <= safeCap,
        nav: { tab: 'finance', stockId: st.id },
      });
    }

    return rows.sort((a, b) => (a.paybackRounds ?? 999) - (b.paybackRounds ?? 999));
  }, [state.tiles, state.stocks, me, snapshot]);

  if (!me || !snapshot) {
    return (
      <div className="h-full flex items-center justify-center bg-[#070D19] text-slate-400 text-sm p-6">
        กำลังเชื่อมต่อศูนย์วิเคราะห์การเงินจากเซิร์ฟเวอร์...
      </div>
    );
  }

  const { balanceSheet, cashFlow, portfolio, risk, advisor, planner, alerts, integrity, decisionHistory } = snapshot;

  const handleAdoptOption = (opt: StrategyOptionComparison) => {
    // Strictly logs strategy adoption via server (AI NEVER mutates cash directly!)
    onAction('game:log_financial_decision', {
      titleTh: opt.titleTh,
      detailTh: `ทุน ${formatExactCurrency(opt.investmentCost)} | เหลือเงินสด ${formatExactCurrency(opt.remainingCashAfter)} | คะแนนสมดุล ${opt.balanceScore}/100`,
    });

    if (opt.uiNavigation) {
      if (opt.uiNavigation.tab === 'finance') {
        if (opt.uiNavigation.subScreen === 'assets_liabilities') {
          setScreen('assets_liabilities');
          if (opt.uiNavigation.stockId) {
            setFocusStockId(opt.uiNavigation.stockId);
            setAssetsSubSection('stocks');
          } else if (opt.actionKind === 'repay_debt' || opt.actionKind === 'deposit_reserve') {
            setAssetsSubSection('banking');
          } else {
            setAssetsSubSection('portfolio');
          }
        } else if (opt.uiNavigation.subScreen === 'risk') {
          setScreen('risk');
        }
      } else {
        if (typeof opt.uiNavigation.tileIndex === 'number') {
          onFocusTile?.(opt.uiNavigation.tileIndex);
        }
        onSwitchTab?.(opt.uiNavigation.tab);
      }
    }
  };

  return (
    <div className="h-full flex flex-col lg:flex-row bg-[#070D19] text-slate-100 overflow-hidden">
      {/* LEFT SIDEBAR NAVIGATION (8 SCREENS) */}
      <aside className="w-full lg:w-60 shrink-0 bg-[#0A1120] border-b lg:border-b-0 lg:border-r border-slate-800/90 flex flex-col">
        <div className="px-4 py-3.5 border-b border-slate-800/90">
          <div className="text-[11px] font-semibold tracking-wider uppercase text-[#E5C158]">
            Financial Command Center
          </div>
          <div className="text-sm font-bold text-white mt-0.5 truncate">{me.name}</div>
          <div className="text-[11px] text-slate-400 mt-0.5 flex items-center justify-between">
            <span>รอบที่ {snapshot.round}</span>
            <span className={RISK_LABEL_TH[risk.overallLevel].colorClass}>
              ความเสี่ยง: {RISK_LABEL_TH[risk.overallLevel].label.split(' ')[0]}
            </span>
          </div>
        </div>

        <nav className="flex lg:flex-col overflow-x-auto lg:overflow-y-auto p-2 gap-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = screen === item.id;
            const alertCount = item.id === 'risk' ? alerts.length : 0;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setScreen(item.id)}
                className={`flex items-center justify-between gap-2.5 px-3 py-2.5 rounded-md text-left transition-colors shrink-0 lg:shrink ${
                  active
                    ? 'bg-[#15223D] text-[#E5C158] border border-[#D4AF37]/35'
                    : 'text-slate-300 hover:bg-[#101A2F] hover:text-white border border-transparent'
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-[#E5C158]' : 'text-slate-400'}`} />
                  <div className="min-w-0">
                    <div className="text-xs font-semibold truncate">{item.labelTh}</div>
                    <div className="text-[10px] text-slate-500 hidden lg:block truncate">{item.subEn}</div>
                  </div>
                </div>
                {alertCount > 0 && (
                  <span className="font-mono text-[10px] font-bold px-1.5 py-0.5 rounded bg-rose-500/20 text-rose-300">
                    {alertCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="hidden lg:block mt-auto p-3.5 border-t border-slate-800/90 text-[11px] text-slate-400 space-y-1">
          <div className="flex items-center justify-between">
            <span>สถานะข้อมูล</span>
            <span
              className={
                integrity.status === 'verified'
                  ? 'text-emerald-400 font-semibold'
                  : integrity.status === 'partial_data'
                    ? 'text-amber-300 font-semibold'
                    : 'text-rose-400 font-semibold'
              }
            >
              {integrity.status === 'verified'
                ? 'กระทบยอด 100%'
                : integrity.status === 'partial_data'
                  ? 'กำลังสะสมข้อมูล'
                  : 'พบความผิดปกติ'}
            </span>
          </div>
          <div className="text-[10px] text-slate-500 leading-relaxed">
            AI ทำงานโหมดอ่านอย่างเดียว ไม่แก้ไขยอดเงินโดยตรง
          </div>
        </div>
      </aside>

      {/* MAIN CONTENT VIEWPORT */}
      <main className="flex-1 overflow-y-auto p-4 lg:p-6">
        <div className="max-w-6xl mx-auto space-y-6">
          {/* =====================================================
              SCREEN 1: FINANCIAL OVERVIEW
          ===================================================== */}
          {screen === 'overview' && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-800 pb-4">
                <div>
                  <div className="text-xs font-semibold text-[#E5C158]">
                    ภาวะเศรษฐกิจ: {ECONOMIC_STATE_LABELS[state.economy.state]} · อัตราดอกเบี้ย{' '}
                    {(state.economy.interestRate * 100).toFixed(1)}%
                  </div>
                  <h1 className="text-2xl font-bold text-white mt-1">ภาพรวมงบดุลและความมั่งคั่งสุทธิ</h1>
                </div>
                <div className="text-right">
                  <div className="text-[11px] text-slate-400">มูลค่าทรัพย์สินสุทธิ (Net Worth)</div>
                  <div className="text-2xl font-bold font-mono tabular-nums text-[#E5C158]">
                    {formatExactCurrency(balanceSheet.netWorth)}
                  </div>
                </div>
              </div>

              {/* Canonical Balance Sheet Grid (Single Source of Truth — zero repeated KPIs) */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
                <div className="p-4 rounded-lg bg-[#0B1324] border border-slate-800">
                  <div className="text-xs text-slate-400">เงินสดพร้อมใช้</div>
                  <div className="text-lg font-bold font-mono tabular-nums text-white mt-1">
                    {formatExactCurrency(balanceSheet.availableCash)}
                  </div>
                  {balanceSheet.escrowLockedCash > 0 ? (
                    <div className="text-[11px] font-mono tabular-nums text-amber-300 mt-1">
                      + ล็อก Escrow {formatExactCurrency(balanceSheet.escrowLockedCash)}
                    </div>
                  ) : (
                    <div className="text-[11px] text-slate-500 mt-1">
                      เงินฝากธนาคาร {formatCurrency(balanceSheet.depositBalance)}
                    </div>
                  )}
                </div>

                <div className="p-4 rounded-lg bg-[#0B1324] border border-slate-800">
                  <div className="text-xs text-slate-400">สินทรัพย์รวมทั้งหมด</div>
                  <div className="text-lg font-bold font-mono tabular-nums text-emerald-400 mt-1">
                    {formatExactCurrency(balanceSheet.totalAssets)}
                  </div>
                  <div className="text-[11px] text-slate-500 mt-1">
                    สัดส่วนทุนเจ้าของ {balanceSheet.equityRatioPct.toFixed(1)}%
                  </div>
                </div>

                <div className="p-4 rounded-lg bg-[#0B1324] border border-slate-800">
                  <div className="text-xs text-slate-400">หนี้สินรวมคงค้าง</div>
                  <div className="text-lg font-bold font-mono tabular-nums text-rose-400 mt-1">
                    {formatExactCurrency(balanceSheet.totalLiabilities)}
                  </div>
                  <div className="text-[11px] text-slate-500 mt-1">
                    D/A {balanceSheet.debtToAssetRatioPct.toFixed(1)}% · เครดิต {balanceSheet.creditScore}
                  </div>
                </div>

                <div className="p-4 rounded-lg bg-[#0B1324] border border-slate-800">
                  <div className="text-xs text-slate-400">กระแสเงินสดสุทธิ/รอบ</div>
                  <div
                    className={`text-lg font-bold font-mono tabular-nums mt-1 ${
                      cashFlow.estNetCashFlowPerRound >= 0 ? 'text-emerald-400' : 'text-rose-400'
                    }`}
                  >
                    {cashFlow.estNetCashFlowPerRound >= 0 ? '+' : ''}
                    {formatExactCurrency(cashFlow.estNetCashFlowPerRound)}
                  </div>
                  <div className="text-[11px] text-slate-500 mt-1">
                    วงเงินลงทุนปลอดภัย {formatCurrency(risk.safeInvestmentCap)}
                  </div>
                </div>
              </div>

              {/* Allocation Bar */}
              <div className="p-5 rounded-lg bg-[#0B1324] border border-slate-800 space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-bold text-white">โครงสร้างการจัดสรรสินทรัพย์</h2>
                  <span className="text-[11px] text-slate-400">
                    กระทบยอดงบดุล: ส่วนต่าง ฿{integrity.reconciliationDiff}
                  </span>
                </div>
                <AllocationBar {...portfolio.allocationPct} />
                <p className="text-[11px] text-slate-500 pt-1">{balanceSheet.formulaProvenanceTh}</p>
              </div>

              {/* AI Balanced Recommendation Highlight + Active Alerts */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                <div className="lg:col-span-7 p-5 rounded-lg bg-[#0B1324] border border-[#D4AF37]/35 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="text-xs font-semibold text-[#E5C158]">
                      บทสรุปจาก AI Financial Intelligence (โหมดอ่านอย่างเดียว)
                    </div>
                    <button
                      type="button"
                      onClick={() => setScreen('recommendations')}
                      className="text-xs font-semibold text-sky-300 hover:text-white inline-flex items-center gap-1"
                    >
                      เทียบทางเลือกทั้งหมด <ArrowUpRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <h3 className="text-base font-bold text-white">{advisor.headlineTh}</h3>
                  <p className="text-xs text-slate-300 leading-relaxed">{advisor.whyBalancedTh}</p>
                  <div className="pt-2 border-t border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="text-slate-400">
                      เป้าหมายปัจจุบัน:{' '}
                      <strong className="text-white">{planner.goalNameTh}</strong> ({planner.overallProgressPct}%)
                    </span>
                    <button
                      type="button"
                      onClick={() => setScreen('planner')}
                      className="text-[#E5C158] hover:underline font-semibold"
                    >
                      เปลี่ยนเป้าหมาย 8 แบบ
                    </button>
                  </div>
                </div>

                <div className="lg:col-span-5 p-5 rounded-lg bg-[#0B1324] border border-slate-800 space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="text-xs font-semibold text-white">
                      การแจ้งเตือนสำคัญ ({alerts.length})
                    </div>
                    <button
                      type="button"
                      onClick={() => setScreen('risk')}
                      className="text-xs text-slate-400 hover:text-white"
                    >
                      ดูศูนย์ความเสี่ยง
                    </button>
                  </div>
                  {alerts.length === 0 ? (
                    <div className="py-5 text-xs text-emerald-400 flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 shrink-0" />
                      ไม่พบสัญญาณเตือนความเสี่ยงใหม่ในรอบนี้
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {alerts.slice(0, 3).map((al) => (
                        <div
                          key={al.id}
                          className="p-2.5 rounded bg-[#070D19] border border-slate-800 flex items-start justify-between gap-2"
                        >
                          <div className="min-w-0">
                            <div
                              className={`text-xs font-semibold ${
                                al.severity === 'critical'
                                  ? 'text-rose-400'
                                  : al.severity === 'high'
                                    ? 'text-amber-300'
                                    : 'text-sky-300'
                              }`}
                            >
                              {al.titleTh}
                            </div>
                            <div className="text-[11px] text-slate-400 mt-0.5">{al.metricText}</div>
                          </div>
                          <button
                            type="button"
                            title="รับทราบ (ไม่แจ้งเตือนซ้ำจนกว่าข้อมูลเปลี่ยน)"
                            onClick={() =>
                              onAction('game:dismiss_financial_alert', {
                                fingerprint: al.fingerprint,
                                titleTh: al.titleTh,
                              })
                            }
                            className="p-1 text-slate-500 hover:text-white shrink-0"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* =====================================================
              SCREEN 2: CASH FLOW
          ===================================================== */}
          {screen === 'cashflow' && (
            <div className="space-y-6">
              <div className="border-b border-slate-800 pb-3">
                <h2 className="text-xl font-bold text-white">วิเคราะห์กระแสเงินสดจริงและประมาณการต่อรอบ</h2>
                <p className="text-xs text-slate-400 mt-1">
                  แยกชัดเจนระหว่างยอดรับ-จ่ายจริงที่บันทึกในสมุดบัญชีเซิร์ฟเวอร์กับกระแสเงินสดประจำคาดการณ์ต่อรอบ
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="p-4 rounded-lg bg-[#0B1324] border border-slate-800">
                  <div className="text-xs text-slate-400">รายรับสะสมจริง (Ledger)</div>
                  <div className="text-xl font-bold font-mono tabular-nums text-emerald-400 mt-1">
                    +{formatExactCurrency(cashFlow.realizedInflowsTotal)}
                  </div>
                  <div className="text-[11px] text-slate-500 mt-1">
                    ค่าเช่า {formatCurrency(cashFlow.realizedByCategory.rentIn)} · กิจการ{' '}
                    {formatCurrency(cashFlow.realizedByCategory.businessProfitIn)}
                  </div>
                </div>

                <div className="p-4 rounded-lg bg-[#0B1324] border border-slate-800">
                  <div className="text-xs text-slate-400">รายจ่ายสะสมจริง (Ledger)</div>
                  <div className="text-xl font-bold font-mono tabular-nums text-rose-400 mt-1">
                    -{formatExactCurrency(cashFlow.realizedOutflowsTotal)}
                  </div>
                  <div className="text-[11px] text-slate-500 mt-1">
                    ลงทุน {formatCurrency(cashFlow.realizedByCategory.investmentOut)} · ภาษี/ค่าเช่า{' '}
                    {formatCurrency(cashFlow.realizedByCategory.rentAndTaxOut)}
                  </div>
                </div>

                <div className="p-4 rounded-lg bg-[#0B1324] border border-slate-800">
                  <div className="text-xs text-slate-400">ระยะเวลาอยู่รอดเงินสด (Runway)</div>
                  <div className="text-xl font-bold font-mono tabular-nums text-white mt-1">
                    {cashFlow.cashRunwayRounds !== null
                      ? `${cashFlow.cashRunwayRounds} รอบ`
                      : 'ไม่มีรายจ่ายประจำผูกพัน'}
                  </div>
                  <div className="text-[11px] text-slate-500 mt-1">
                    เกณฑ์เงินสำรองแนะนำ {formatExactCurrency(cashFlow.recommendedCashReserve)}
                  </div>
                </div>
              </div>

              {/* Recurring Per-Round Breakdown Table */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <div className="p-4 rounded-lg bg-[#0B1324] border border-slate-800 space-y-2.5 text-xs">
                  <div className="font-bold text-white border-b border-slate-800 pb-2">
                    รายรับประจำคาดการณ์ต่อรอบ
                  </div>
                  {[
                    { label: 'ค่าเช่าอสังหาริมทรัพย์ (getPropertyRentAtLevel × 0.45)', val: cashFlow.estRentInflowPerRound },
                    { label: 'กำไรสุทธิกิจการในเครือ', val: cashFlow.estBusinessNetPerRound },
                    { label: 'เงินปันผลพอร์ตหุ้น', val: cashFlow.estDividendInflowPerRound },
                    { label: 'ดอกเบี้ยเงินฝากธนาคาร', val: cashFlow.estDepositInterestPerRound },
                  ].map((r) => (
                    <div key={r.label} className="flex justify-between gap-2 py-1 border-b border-slate-800/50">
                      <span className="text-slate-300">{r.label}</span>
                      <span
                        className={`font-mono tabular-nums font-semibold ${
                          r.val >= 0 ? 'text-emerald-400' : 'text-rose-400'
                        }`}
                      >
                        {r.val >= 0 ? '+' : ''}
                        {formatExactCurrency(r.val)}
                      </span>
                    </div>
                  ))}
                </div>

                <div className="p-4 rounded-lg bg-[#0B1324] border border-slate-800 space-y-2.5 text-xs">
                  <div className="font-bold text-white border-b border-slate-800 pb-2">
                    รายจ่ายผูกพันคาดการณ์ต่อรอบและส่วนต่างสำรอง
                  </div>
                  {[
                    { label: 'ค่างวดผ่อนชำระสินเชื่อ', val: -cashFlow.estDebtServicePerRound },
                    { label: 'ภาษีทรัพย์สินคาดการณ์', val: -cashFlow.estPropertyTaxPerRound },
                    { label: 'กระแสเงินสดสุทธิต่อรอบ', val: cashFlow.estNetCashFlowPerRound },
                    { label: 'ส่วนเกิน/ขาดเทียบเงินสดสำรองฉุกเฉิน', val: cashFlow.reserveSurplusOrShortfall },
                  ].map((r) => (
                    <div key={r.label} className="flex justify-between gap-2 py-1 border-b border-slate-800/50">
                      <span className="text-slate-300">{r.label}</span>
                      <span
                        className={`font-mono tabular-nums font-semibold ${
                          r.val >= 0 ? 'text-emerald-400' : 'text-rose-400'
                        }`}
                      >
                        {r.val >= 0 ? '+' : ''}
                        {formatExactCurrency(r.val)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Essential Trend Chart */}
              <div className="p-4 rounded-lg bg-[#0B1324] border border-slate-800 space-y-3">
                <div className="text-xs font-bold text-white">แนวโน้มมูลค่าสุทธิและเงินสดรายรอบ</div>
                <CashFlowTrendChart history={state.empireHistory?.[me.id] ?? []} />
                <p className="text-[11px] text-slate-500">{cashFlow.formulaProvenanceTh}</p>
              </div>
            </div>
          )}

          {/* =====================================================
              SCREEN 3: ASSETS & LIABILITIES (WITH FULL LIVE ACTIONS)
          ===================================================== */}
          {screen === 'assets_liabilities' && (
            <FinancialTradingAndBankSection
              state={state}
              me={me}
              snapshot={snapshot}
              initialSubSection={assetsSubSection}
              initialStockId={focusStockId}
              onAction={onAction}
              onFocusTile={(tileIdx) => {
                onFocusTile?.(tileIdx);
                onSwitchTab?.('board');
              }}
            />
          )}

          {/* =====================================================
              SCREEN 4: INVESTMENT ANALYSIS
          ===================================================== */}
          {screen === 'investment' && (
            <div className="space-y-5">
              <div className="flex flex-wrap items-end justify-between gap-3 border-b border-slate-800 pb-3">
                <div>
                  <h2 className="text-xl font-bold text-white">วิเคราะห์โอกาสการลงทุนและระยะเวลาคืนทุน</h2>
                  <p className="text-xs text-slate-400 mt-1">
                    เรียงลำดับตามระยะเวลาคืนทุนจริงจากสูตรเกม พร้อมตรวจสอบวงเงินลงทุนปลอดภัย
                  </p>
                </div>
                <div className="text-right text-xs">
                  <div className="text-slate-400">วงเงินลงทุนปลอดภัย (ไม่กระทบสำรองฉุกเฉิน)</div>
                  <div className="text-lg font-bold font-mono tabular-nums text-[#E5C158]">
                    {formatExactCurrency(risk.safeInvestmentCap)}
                  </div>
                </div>
              </div>

              {/* Compact Macro Strip */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                {[
                  { label: 'GDP ต่อปี', val: `${(state.economy.gdpGrowth * 100).toFixed(2)}%` },
                  { label: 'อัตราเงินเฟ้อ', val: `${(state.economy.inflation * 100).toFixed(2)}%` },
                  { label: 'ดอกเบี้ยนโยบาย', val: `${(state.economy.interestRate * 100).toFixed(2)}%` },
                  { label: 'ความเชื่อมั่นตลาด', val: `${state.economy.consumerConfidence}/100` },
                ].map((m) => (
                  <div key={m.label} className="p-3 rounded-lg bg-[#0B1324] border border-slate-800">
                    <div className="text-[11px] text-slate-400">{m.label}</div>
                    <div className="font-mono tabular-nums font-bold text-white text-base mt-0.5">{m.val}</div>
                  </div>
                ))}
              </div>

              <div className="rounded-lg bg-[#0B1324] border border-slate-800 overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead className="bg-[#070D19] border-b border-slate-800 text-[11px] text-slate-400">
                      <tr>
                        <th className="py-2.5 px-4">ประเภท / รายการลงทุน</th>
                        <th className="py-2.5 px-3 text-right">เงินลงทุน</th>
                        <th className="py-2.5 px-3 text-right">เงินสดคงเหลือหลังลงทุน</th>
                        <th className="py-2.5 px-3 text-right">ผลตอบแทน/รอบ</th>
                        <th className="py-2.5 px-3 text-right">คืนทุน</th>
                        <th className="py-2.5 px-3 text-center">เกณฑ์ปลอดภัย</th>
                        <th className="py-2.5 px-4 text-right">ดำเนินการ</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/70">
                      {investmentOpportunities.map((op) => (
                        <tr key={op.id} className="hover:bg-[#101C34]">
                          <td className="py-2.5 px-4">
                            <div className="text-[10px] text-slate-400">{op.kindLabel}</div>
                            <div className="font-semibold text-white">{op.name}</div>
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono tabular-nums text-white">
                            {formatExactCurrency(op.cost)}
                          </td>
                          <td
                            className={`py-2.5 px-3 text-right font-mono tabular-nums ${
                              op.postCash < cashFlow.recommendedCashReserve ? 'text-rose-400' : 'text-slate-200'
                            }`}
                          >
                            {formatExactCurrency(op.postCash)}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono tabular-nums text-emerald-400">
                            +{formatExactCurrency(op.estRoundReturn)}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono tabular-nums text-[#E5C158]">
                            {op.paybackRounds !== null ? `${op.paybackRounds} รอบ` : '—'}
                          </td>
                          <td className="py-2.5 px-3 text-center">
                            <span
                              className={`text-[11px] font-semibold ${
                                op.withinSafeCap ? 'text-emerald-400' : 'text-amber-400'
                              }`}
                            >
                              {op.withinSafeCap ? 'ผ่านเกณฑ์' : 'เกินวงเงินปลอดภัย'}
                            </span>
                          </td>
                          <td className="py-2.5 px-4 text-right">
                            <button
                              type="button"
                              onClick={() => {
                                if (op.nav.tab === 'finance' && op.nav.stockId) {
                                  setFocusStockId(op.nav.stockId);
                                  setAssetsSubSection('stocks');
                                  setScreen('assets_liabilities');
                                } else {
                                  if (typeof op.nav.tileIndex === 'number') {
                                    onFocusTile?.(op.nav.tileIndex);
                                  }
                                  onSwitchTab?.(op.nav.tab);
                                }
                              }}
                              className="px-2.5 py-1 rounded bg-[#162544] hover:bg-[#1F3560] text-[11px] font-semibold text-white"
                            >
                              เปิดดู
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* =====================================================
              SCREEN 5: RISK CENTER
          ===================================================== */}
          {screen === 'risk' && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-800 pb-4">
                <div>
                  <h2 className="text-xl font-bold text-white">ศูนย์ประเมินและควบคุมความเสี่ยง (Risk Center)</h2>
                  <p className="text-xs text-slate-400 mt-1">{risk.summaryTh}</p>
                </div>
                <div className="text-right">
                  <div className="text-[11px] text-slate-400">ดัชนีความเสี่ยงจากอัตราส่วนจริง (ไม่ใช่ความน่าจะเป็น)</div>
                  <div className={`text-2xl font-bold font-mono tabular-nums ${RISK_LABEL_TH[risk.overallLevel].colorClass}`}>
                    {risk.riskIndexScore} / 100 · {RISK_LABEL_TH[risk.overallLevel].label}
                  </div>
                </div>
              </div>

              {/* Key Safety Caps */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="p-4 rounded-lg bg-[#0B1324] border border-slate-800">
                  <div className="text-xs text-slate-400">งบลงทุนปลอดภัยสูงสุด</div>
                  <div className="text-lg font-bold font-mono tabular-nums text-emerald-400 mt-1">
                    {formatExactCurrency(risk.safeInvestmentCap)}
                  </div>
                </div>
                <div className="p-4 rounded-lg bg-[#0B1324] border border-slate-800">
                  <div className="text-xs text-slate-400">
                    งบประมูลลับปลอดภัย (อีก {risk.roundsToNextAuction} รอบ)
                  </div>
                  <div className="text-lg font-bold font-mono tabular-nums text-[#E5C158] mt-1">
                    {formatExactCurrency(risk.safeAuctionBudget)}
                  </div>
                </div>
                <div className="p-4 rounded-lg bg-[#0B1324] border border-slate-800">
                  <div className="text-xs text-slate-400">ภาระภาษีคาดการณ์รวม</div>
                  <div className="text-lg font-bold font-mono tabular-nums text-amber-300 mt-1">
                    {formatExactCurrency(risk.upcomingTaxEstimate)}
                  </div>
                </div>
              </div>

              {/* 6 Real Risk Factors */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {risk.factors.map((f) => (
                  <div key={f.id} className="p-4 rounded-lg bg-[#0B1324] border border-slate-800 space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div className="text-sm font-bold text-white">{f.labelTh}</div>
                      <span className={`text-[11px] font-bold shrink-0 ${RISK_LABEL_TH[f.level].colorClass}`}>
                        {RISK_LABEL_TH[f.level].label}
                      </span>
                    </div>
                    <div className="text-xs font-mono tabular-nums text-[#E5C158]">{f.metricValueText}</div>
                    <div className="text-[11px] text-slate-400">{f.thresholdText}</div>
                    <p className="text-xs text-slate-300 leading-relaxed pt-1 border-t border-slate-800/70">
                      {f.explanationTh}
                    </p>
                  </div>
                ))}
              </div>

              {/* Deduplicated Active Alerts Management */}
              <div className="p-4 rounded-lg bg-[#0B1324] border border-slate-800 space-y-3">
                <div className="text-sm font-bold text-white">
                  รายการแจ้งเตือนอัจฉริยะที่ยังเปิดอยู่ ({alerts.length})
                </div>
                {alerts.length === 0 ? (
                  <div className="text-xs text-emerald-400">ไม่มีรายการแจ้งเตือนค้างอยู่ในขณะนี้</div>
                ) : (
                  <div className="divide-y divide-slate-800/80">
                    {alerts.map((al) => (
                      <div key={al.id} className="py-3 flex flex-wrap items-start justify-between gap-3">
                        <div className="space-y-1 min-w-0 flex-1">
                          <div className="flex items-center gap-2 text-xs font-bold">
                            <AlertTriangle
                              className={`w-3.5 h-3.5 shrink-0 ${
                                al.severity === 'critical'
                                  ? 'text-rose-400'
                                  : al.severity === 'high'
                                    ? 'text-amber-300'
                                    : 'text-sky-300'
                              }`}
                            />
                            <span className="text-white">{al.titleTh}</span>
                            <span className="font-mono text-[11px] text-[#E5C158]">({al.metricText})</span>
                          </div>
                          <p className="text-xs text-slate-300">{al.detailTh}</p>
                          <p className="text-[11px] text-emerald-400">แนวทางแนะนำ: {al.recommendedActionTh}</p>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            onAction('game:dismiss_financial_alert', {
                              fingerprint: al.fingerprint,
                              titleTh: al.titleTh,
                            })
                          }
                          className="px-3 py-1.5 rounded bg-[#162544] hover:bg-[#1F3560] text-[11px] font-semibold text-slate-200 shrink-0"
                        >
                          รับทราบแล้ว
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* =====================================================
              SCREEN 6: AI RECOMMENDATIONS (SMART STRATEGY ENGINE — MODULE 4)
          ===================================================== */}
          {screen === 'recommendations' && (
            <div className="space-y-5">
              <div className="border-b border-slate-800 pb-4">
                <div className="text-xs font-semibold text-[#E5C158]">
                  Smart Strategy Engine · วิเคราะห์เปรียบเทียบ {advisor.options.length} ทางเลือกอย่างสมดุล
                </div>
                <h2 className="text-xl font-bold text-white mt-1">{advisor.headlineTh}</h2>
                <p className="text-xs text-slate-300 mt-1.5 leading-relaxed">{advisor.whyBalancedTh}</p>
              </div>

              {advisor.insufficientDataNoticeTh && (
                <div className="p-3.5 rounded-lg bg-amber-950/30 border border-amber-500/40 text-xs text-amber-200">
                  {advisor.insufficientDataNoticeTh}
                </div>
              )}

              {/* Side-by-Side Comparison of 2-3 Options across all 7 required criteria */}
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                {advisor.options.map((opt) => (
                  <div
                    key={opt.id}
                    className={`rounded-lg p-4 flex flex-col justify-between gap-4 border ${
                      opt.isMostBalanced
                        ? 'bg-[#101C35] border-[#D4AF37]/70'
                        : 'bg-[#0B1324] border-slate-800'
                    }`}
                  >
                    <div className="space-y-3">
                      <div className="flex items-start justify-between gap-2">
                        <span
                          className={`text-[11px] font-bold uppercase ${
                            opt.isMostBalanced ? 'text-[#E5C158]' : 'text-slate-400'
                          }`}
                        >
                          {opt.isMostBalanced ? '★ ทางเลือกที่สมดุลที่สุด' : 'ทางเลือกเปรียบเทียบ'}
                        </span>
                        <span className="font-mono tabular-nums text-xs font-bold text-white">
                          สมดุล {opt.balanceScore}/100
                        </span>
                      </div>

                      <h3 className="text-sm font-bold text-white leading-snug">{opt.titleTh}</h3>

                      {/* All 7 Mandatory Comparison Dimensions */}
                      <div className="space-y-1.5 text-xs border-y border-slate-800/90 py-3">
                        <div className="flex justify-between gap-2">
                          <span className="text-slate-400">1. เงินลงทุน</span>
                          <span className="font-mono tabular-nums text-white font-semibold">
                            {formatExactCurrency(opt.investmentCost)}
                          </span>
                        </div>
                        <div className="flex justify-between gap-2">
                          <span className="text-slate-400">2. เงินสดคงเหลือ</span>
                          <span
                            className={`font-mono tabular-nums font-semibold ${
                              opt.remainingCashAfter < cashFlow.recommendedCashReserve
                                ? 'text-amber-300'
                                : 'text-emerald-400'
                            }`}
                          >
                            {formatExactCurrency(opt.remainingCashAfter)}
                          </span>
                        </div>
                        <div className="flex justify-between gap-2">
                          <span className="text-slate-400">3. ผลตอบแทน/รอบ</span>
                          <span className="font-mono tabular-nums text-emerald-400">
                            {opt.expectedReturnPerRound > 0
                              ? `+${formatExactCurrency(opt.expectedReturnPerRound)}`
                              : 'เน้นรักษาสภาพคล่อง'}
                          </span>
                        </div>
                        <div className="flex justify-between gap-2">
                          <span className="text-slate-400">4. ระยะเวลาคืนทุน</span>
                          <span className="font-mono tabular-nums text-slate-200">
                            {opt.paybackRounds !== null ? `${opt.paybackRounds} รอบ` : 'ไม่จำกัด/ป้องกันเสี่ยง'}
                          </span>
                        </div>
                        <div className="flex justify-between gap-2">
                          <span className="text-slate-400">5. ระดับความเสี่ยง</span>
                          <span className={`font-semibold ${RISK_LABEL_TH[opt.riskLevel].colorClass}`}>
                            {RISK_LABEL_TH[opt.riskLevel].label}
                          </span>
                        </div>
                        <div className="flex justify-between gap-2">
                          <span className="text-slate-400">7. ความตรงเป้าหมาย</span>
                          <span className="text-[#E5C158] font-semibold">
                            {opt.goalFitLabelTh} ({opt.goalFitScore}/100)
                          </span>
                        </div>
                      </div>

                      {/* Criterion 6: Short-term & Long-term Impact */}
                      <div className="space-y-1.5 text-[11px]">
                        <div>
                          <span className="text-slate-400 font-semibold">ผลกระทบระยะสั้น: </span>
                          <span className="text-slate-200">{opt.shortTermImpactTh}</span>
                        </div>
                        <div>
                          <span className="text-slate-400 font-semibold">ผลกระทบระยะยาว: </span>
                          <span className="text-slate-200">{opt.longTermImpactTh}</span>
                        </div>
                        <div className="text-slate-400 pt-1">
                          แหล่งข้อมูล: {opt.dataSourcesTh.join(' · ')}
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleAdoptOption(opt)}
                      className={`w-full py-2 rounded text-xs font-bold transition-colors ${
                        opt.isMostBalanced
                          ? 'bg-[#D4AF37] hover:bg-[#E5C158] text-[#070D19]'
                          : 'bg-[#162544] hover:bg-[#1F3560] text-white border border-slate-700'
                      }`}
                    >
                      บันทึกกลยุทธ์และไปดำเนินการ
                    </button>
                  </div>
                ))}
              </div>

              <p className="text-[11px] text-slate-500 border-t border-slate-800 pt-3">
                {advisor.provenanceNoteTh}
              </p>
            </div>
          )}

          {/* =====================================================
              SCREEN 7: STRATEGIC PLANNER (8 SUPPORTED GOALS — MODULE 5)
          ===================================================== */}
          {screen === 'planner' && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-800 pb-4">
                <div>
                  <h2 className="text-xl font-bold text-white">แผนยุทธศาสตร์การเงิน (Financial Planner)</h2>
                  <p className="text-xs text-slate-400 mt-1">
                    เลือกเป้าหมายหลัก 1 ใน 8 รูปแบบ ระบบจะปรับลำดับความสำคัญ คำแนะนำ AI และติดตามความคืบหน้าจากข้อมูลจริงทันที
                  </p>
                </div>
                <div className="text-right">
                  <div className="text-[11px] text-slate-400">ความคืบหน้าเป้าหมายปัจจุบัน</div>
                  <div className="text-2xl font-bold font-mono tabular-nums text-[#E5C158]">
                    {planner.overallProgressPct}%
                  </div>
                </div>
              </div>

              {/* 8 Financial Goals Selector */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                {FINANCIAL_GOALS_8.map((g) => {
                  const active = planner.activeGoalId === g.id;
                  return (
                    <button
                      key={g.id}
                      type="button"
                      onClick={() => onAction('game:set_financial_goal', { goalId: g.id as FinancialGoalId })}
                      className={`p-3.5 rounded-lg text-left border transition-colors ${
                        active
                          ? 'bg-[#14223F] border-[#D4AF37] text-white'
                          : 'bg-[#0B1324] border-slate-800 text-slate-300 hover:border-slate-600'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-[10px] font-mono text-slate-400">{g.nameEn}</span>
                        {active && <Compass className="w-3.5 h-3.5 text-[#E5C158] shrink-0" />}
                      </div>
                      <div className="text-xs font-bold text-white mt-1">{g.nameTh}</div>
                      <div className="text-[11px] text-slate-400 mt-1 line-clamp-2">{g.descriptionTh}</div>
                    </button>
                  );
                })}
              </div>

              {/* Active Goal Prioritized Steps */}
              <div className="p-5 rounded-lg bg-[#0B1324] border border-slate-800 space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-xs text-[#E5C158] font-semibold">แผนปฏิบัติการที่กำลังใช้งาน</div>
                    <h3 className="text-base font-bold text-white mt-0.5">
                      {planner.goalNameTh} ({planner.goalNameEn})
                    </h3>
                  </div>
                  <span className="font-mono tabular-nums text-sm font-bold text-white">
                    {planner.overallProgressPct}%
                  </span>
                </div>

                <div className="space-y-3">
                  {planner.steps.map((st) => (
                    <div key={st.id} className="p-3.5 rounded bg-[#070D19] border border-slate-800 space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="text-xs font-bold text-white">
                          ลำดับ {st.priority}: {st.titleTh}
                        </div>
                        <span
                          className={`text-[11px] font-mono tabular-nums font-bold ${
                            st.status === 'completed'
                              ? 'text-emerald-400'
                              : st.status === 'attention_needed'
                                ? 'text-amber-300'
                                : 'text-sky-300'
                          }`}
                        >
                          {st.progressPct}%
                        </span>
                      </div>
                      <div className="h-1.5 w-full rounded bg-slate-800 overflow-hidden">
                        <div
                          style={{ width: `${st.progressPct}%` }}
                          className={`h-full transition-all duration-300 ${
                            st.status === 'completed'
                              ? 'bg-emerald-400'
                              : st.status === 'attention_needed'
                                ? 'bg-amber-400'
                                : 'bg-[#E5C158]'
                          }`}
                        />
                      </div>
                      <div className="flex flex-wrap justify-between gap-2 text-[11px] text-slate-400">
                        <span>
                          ปัจจุบัน: <strong className="font-mono text-slate-200">{st.currentValueText}</strong>
                        </span>
                        <span>
                          เป้าหมาย: <strong className="font-mono text-slate-200">{st.targetValueText}</strong>
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-300">แนวทาง: {st.actionHintTh}</div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* =====================================================
              SCREEN 8: FINANCIAL HISTORY & VERIFIED LEDGER
          ===================================================== */}
          {screen === 'history' && (
            <div className="space-y-6">
              <div className="border-b border-slate-800 pb-3">
                <h2 className="text-xl font-bold text-white">ประวัติการวิเคราะห์ การตัดสินใจ และสมุดบัญชีเซิร์ฟเวอร์</h2>
                <p className="text-xs text-slate-400 mt-1">
                  บันทึกถาวรทุกการปรับเป้าหมาย การเลือกกลยุทธ์ สรุปรายรอบ และธุรกรรมเงินสดที่ผ่านการตรวจสอบความถูกต้อง
                </p>
              </div>

              <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
                {/* Decision & Analysis Audit Log */}
                <div className="xl:col-span-5 rounded-lg bg-[#0B1324] border border-slate-800 overflow-hidden h-fit">
                  <div className="px-4 py-3 border-b border-slate-800 text-xs font-bold text-white">
                    บันทึกการวิเคราะห์และการตัดสินใจ ({decisionHistory.length})
                  </div>
                  {decisionHistory.length === 0 ? (
                    <div className="p-5 text-xs text-slate-400">
                      ยังไม่มีประวัติการเปลี่ยนเป้าหมายหรือการบันทึกกลยุทธ์ — ระบบจะบันทึกอัตโนมัติทุกจบรอบหรือเมื่อคุณบันทึกแผน
                    </div>
                  ) : (
                    <div className="divide-y divide-slate-800/70 max-h-[520px] overflow-y-auto text-xs">
                      {decisionHistory.map((rec) => (
                        <div key={rec.id} className="p-3.5 space-y-1">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-semibold text-white">{rec.titleTh}</span>
                            <span className="font-mono text-[10px] text-slate-400 shrink-0">รอบ {rec.round}</span>
                          </div>
                          <p className="text-[11px] text-slate-300 leading-relaxed">{rec.detailTh}</p>
                          <div className="text-[10px] font-mono tabular-nums text-slate-500">
                            เงินสด {formatCurrency(rec.cashAtTime)} · มูลค่าสุทธิ {formatCurrency(rec.netWorthAtTime)}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Server Verified Transaction Ledger */}
                <div className="xl:col-span-7 rounded-lg bg-[#0B1324] border border-slate-800 overflow-hidden">
                  <div className="px-4 py-3 border-b border-slate-800 text-xs font-bold text-white">
                    สมุดบัญชีธุรกรรมตรวจสอบโดยเซิร์ฟเวอร์ ({playerLedger.length} รายการล่าสุด)
                  </div>
                  {playerLedger.length === 0 ? (
                    <div className="p-5 text-xs text-slate-400">ยังไม่มีรายการธุรกรรม</div>
                  ) : (
                    <div className="overflow-x-auto max-h-[520px] overflow-y-auto">
                      <table className="w-full text-left border-collapse text-xs">
                        <thead className="bg-[#070D19] border-b border-slate-800 text-[11px] text-slate-400 sticky top-0">
                          <tr>
                            <th className="py-2.5 px-3">รอบ</th>
                            <th className="py-2.5 px-3">รายการ / คู่สัญญา</th>
                            <th className="py-2.5 px-3 text-right">จำนวนเงิน</th>
                            <th className="py-2.5 px-3 text-right">คงเหลือหลังทำรายการ</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-800/70">
                          {playerLedger.map((entry) => (
                            <tr key={entry.id} className="hover:bg-[#101C34]">
                              <td className="py-2 px-3 font-mono tabular-nums text-slate-400">R{entry.round}</td>
                              <td className="py-2 px-3">
                                <div className="text-slate-100">{entry.description}</div>
                                <div className="text-[10px] text-slate-500">{entry.counterparty}</div>
                              </td>
                              <td
                                className={`py-2 px-3 text-right font-mono tabular-nums font-semibold ${
                                  entry.amount >= 0 ? 'text-emerald-400' : 'text-rose-400'
                                }`}
                              >
                                {entry.amount >= 0 ? '+' : ''}
                                {formatExactCurrency(entry.amount)}
                              </td>
                              <td className="py-2 px-3 text-right font-mono tabular-nums text-slate-200">
                                {formatExactCurrency(entry.balanceAfter)}
                              </td>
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
        </div>
      </main>
    </div>
  );
};
