import type { MatchState, PlayerState } from '../../../shared/types.ts';
import type {
  AlertSeverity,
  CashFlowBreakdown,
  FinancialAlertItem,
  FinancialBalanceSheet,
  PortfolioBreakdown,
  RiskAssessmentReport,
  StrategyOptionComparison,
} from '../../../shared/financialIntelligenceTypes.ts';
import { formatExactCurrency } from '../../../shared/gameCatalog.ts';

const SEVERITY_ORDER: Record<AlertSeverity, number> = {
  critical: 0,
  high: 1,
  medium: 2,
  low: 3,
};

/**
 * AlertService (Module 7: Deduplicated Alert Intelligence)
 * Monitors all 7 mandatory conditions:
 * 1. low_cash_reserve
 * 2. upcoming_tax
 * 3. liquidity_risk
 * 4. high_risk_investment
 * 5. qualified_opportunity
 * 6. auction_liquidity_impact
 * 7. asset_value_change
 *
 * Uses deterministic fingerprints so acknowledged alerts NEVER repeat unless underlying data changes.
 */
export class AlertService {
  static evaluateAlerts(
    state: MatchState,
    player: PlayerState,
    balanceSheet: FinancialBalanceSheet,
    cashFlow: CashFlowBreakdown,
    portfolio: PortfolioBreakdown,
    risk: RiskAssessmentReport,
    options: StrategyOptionComparison[]
  ): FinancialAlertItem[] {
    const raw: FinancialAlertItem[] = [];
    const now = Date.now();
    const dismissed = new Set(state.dismissedFinancialAlerts?.[player.id] ?? []);

    const pushAlert = (item: Omit<FinancialAlertItem, 'id' | 'round' | 'createdAt'>) => {
      if (dismissed.has(item.fingerprint)) return;
      raw.push({
        ...item,
        id: `alt_${item.fingerprint}`,
        round: state.round,
        createdAt: now,
      });
    };

    // 1. Low Cash Reserve
    if (balanceSheet.availableCash < cashFlow.recommendedCashReserve) {
      const shortfall = cashFlow.recommendedCashReserve - balanceSheet.availableCash;
      const bucket = Math.floor(shortfall / 25_000);
      const severity: AlertSeverity =
        balanceSheet.availableCash < cashFlow.recommendedCashReserve * 0.45 ? 'critical' : 'high';
      pushAlert({
        fingerprint: `low_cash_reserve:${severity}:${bucket}`,
        category: 'low_cash_reserve',
        severity,
        titleTh: severity === 'critical' ? 'เงินสดสำรองต่ำกว่าระดับวิกฤต' : 'เงินสดสำรองต่ำกว่าเกณฑ์ปลอดภัย',
        detailTh: `เงินสดพร้อมใช้ ${formatExactCurrency(balanceSheet.availableCash)} ต่ำกว่าเกณฑ์แนะนำ ${formatExactCurrency(cashFlow.recommendedCashReserve)} อยู่ ${formatExactCurrency(shortfall)}`,
        metricText: `ขาดสำรอง ${formatExactCurrency(shortfall)}`,
        recommendedActionTh: 'ชะลอการซื้อสินทรัพย์ใหม่ เก็บกระแสเงินสด หรือถอนเงินฝากสำรองเพื่อเติมสภาพคล่อง',
      });
    }

    // 2. Upcoming Tax Burden
    if (player.taxHolidayRounds === 0 && risk.upcomingTaxEstimate > 0) {
      const taxRatio =
        balanceSheet.availableCash > 0 ? risk.upcomingTaxEstimate / balanceSheet.availableCash : 2;
      if (taxRatio >= 0.3) {
        const bucket = Math.floor(risk.upcomingTaxEstimate / 20_000);
        const severity: AlertSeverity = taxRatio >= 0.65 ? 'critical' : 'high';
        pushAlert({
          fingerprint: `upcoming_tax:${severity}:${bucket}`,
          category: 'upcoming_tax',
          severity,
          titleTh: 'ภาระภาษีคาดการณ์สูงเมื่อเทียบกับเงินสด',
          detailTh: `ประเมินภาระภาษีทรัพย์สินและภาษีมหานครราว ${formatExactCurrency(risk.upcomingTaxEstimate)} คิดเป็น ${Math.round(taxRatio * 100)}% ของเงินสดพร้อมใช้`,
          metricText: `ภาษีคาดการณ์ ${formatExactCurrency(risk.upcomingTaxEstimate)}`,
          recommendedActionTh: 'กันเงินสดไว้ชำระภาษีล่วงหน้าหรือพิจารณาใช้สถานะ TAX FREE หากมีในคลัง',
        });
      }
    }

    // 3. Liquidity Risk (Negative net cash flow or short runway)
    if (
      (cashFlow.estNetCashFlowPerRound < 0 && (cashFlow.cashRunwayRounds === null || cashFlow.cashRunwayRounds < 5)) ||
      (cashFlow.cashRunwayRounds !== null && cashFlow.cashRunwayRounds < 3)
    ) {
      const runwayBucket = cashFlow.cashRunwayRounds !== null ? Math.floor(cashFlow.cashRunwayRounds) : -1;
      const severity: AlertSeverity =
        cashFlow.cashRunwayRounds !== null && cashFlow.cashRunwayRounds < 2.5 ? 'critical' : 'high';
      pushAlert({
        fingerprint: `liquidity_risk:${severity}:${runwayBucket}`,
        category: 'liquidity_risk',
        severity,
        titleTh: 'ความเสี่ยงสภาพคล่อง (กระแสเงินสดติดลบ/ระยะเวลาอยู่รอดสั้น)',
        detailTh: `กระแสเงินสดสุทธิคาดการณ์ ${formatExactCurrency(cashFlow.estNetCashFlowPerRound)}/รอบ` +
          (cashFlow.cashRunwayRounds !== null ? ` เงินสดและเงินฝากรองรับได้ประมาณ ${cashFlow.cashRunwayRounds} รอบ` : ''),
        metricText:
          cashFlow.cashRunwayRounds !== null ? `Runway ${cashFlow.cashRunwayRounds} รอบ` : 'กระแสเงินสดติดลบ',
        recommendedActionTh: 'ลดค่างวดสินเชื่อ อัปเกรดสินทรัพย์ทำเงิน หรือขายสินทรัพย์ที่ไม่สร้างผลตอบแทน',
      });
    }

    // 4. High-Risk Investment / Leverage Warning
    const elevatedOpt = options.find((o) => o.riskLevel === 'elevated' || o.riskLevel === 'critical');
    if (balanceSheet.debtToAssetRatioPct >= 35 || elevatedOpt) {
      const dtaBucket = Math.floor(balanceSheet.debtToAssetRatioPct / 5);
      const severity: AlertSeverity = balanceSheet.debtToAssetRatioPct >= 50 ? 'critical' : 'medium';
      pushAlert({
        fingerprint: `high_risk_investment:${severity}:${dtaBucket}:${elevatedOpt?.id ?? 'debt'}`,
        category: 'high_risk_investment',
        severity,
        titleTh:
          balanceSheet.debtToAssetRatioPct >= 35
            ? 'สัดส่วนหนี้สินสูง — ระวังการลงทุนที่ใช้เงินสดหนัก'
            : `ทางเลือก "${elevatedOpt?.titleTh}" มีความเสี่ยงสภาพคล่องสูง`,
        detailTh:
          balanceSheet.debtToAssetRatioPct >= 35
            ? `หนี้สินต่อสินทรัพย์อยู่ที่ ${balanceSheet.debtToAssetRatioPct.toFixed(1)}% วงเงินลงทุนปลอดภัยปัจจุบันจำกัดอยู่ที่ ${formatExactCurrency(risk.safeInvestmentCap)}`
            : `หากลงทุน ${formatExactCurrency(elevatedOpt?.investmentCost ?? 0)} เงินสดจะลดเหลือ ${formatExactCurrency(elevatedOpt?.remainingCashAfter ?? 0)} ต่ำกว่าเกณฑ์สำรองฉุกเฉิน`,
        metricText: `D/A ${balanceSheet.debtToAssetRatioPct.toFixed(1)}% | งบปลอดภัย ${formatExactCurrency(risk.safeInvestmentCap)}`,
        recommendedActionTh: 'เลือกทางเลือกสมดุลที่ AI แนะนำแทนการลงทุนเต็มวงเงินสด',
      });
    }

    // 5. Auction Liquidity Impact
    if (
      balanceSheet.escrowLockedCash > 0 ||
      (risk.roundsToNextAuction <= 1 && state.round >= 4)
    ) {
      const lockedBucket = Math.floor(balanceSheet.escrowLockedCash / 25_000);
      const severity: AlertSeverity =
        balanceSheet.escrowLockedCash > 0 && balanceSheet.availableCash < cashFlow.recommendedCashReserve
          ? 'high'
          : 'medium';
      pushAlert({
        fingerprint: `auction_liquidity_impact:${state.round}:${lockedBucket}:${risk.roundsToNextAuction}`,
        category: 'auction_liquidity_impact',
        severity,
        titleTh:
          balanceSheet.escrowLockedCash > 0
            ? 'เงินสดบางส่วนถูกล็อกในระบบ Escrow ประมูล'
            : risk.roundsToNextAuction === 0
              ? 'กำลังเปิดประมูลพิเศษ — ตรวจสอบเพดานงบปลอดภัยก่อนยื่นซอง'
              : 'รอบประมูลพิเศษจะเปิดในรอบถัดไป',
        detailTh:
          balanceSheet.escrowLockedCash > 0
            ? `ล็อก Escrow ${formatExactCurrency(balanceSheet.escrowLockedCash)} (ยังนับรวมในมูลค่าสุทธิ แต่เหลือเงินสดใช้จ่าย ${formatExactCurrency(balanceSheet.availableCash)})`
            : `งบประมูลปลอดภัยสูงสุดของคุณคือ ${formatExactCurrency(risk.safeAuctionBudget)} เพื่อไม่ให้กระทบเงินสดสำรองหลัก`,
        metricText:
          balanceSheet.escrowLockedCash > 0
            ? `Escrow ${formatExactCurrency(balanceSheet.escrowLockedCash)}`
            : `งบประมูลปลอดภัย ${formatExactCurrency(risk.safeAuctionBudget)}`,
        recommendedActionTh: `จำกัดวงเงินยื่นประมูลไม่เกิน ${formatExactCurrency(risk.safeAuctionBudget)}`,
      });
    }

    // 6. Significant Asset Value Change (Real market/stock delta)
    if (portfolio.significantValueChanges.length > 0) {
      const topChange = portfolio.significantValueChanges[0];
      const pctBucket = Math.round(topChange.changePct);
      const isDrop = topChange.changePct < 0;
      pushAlert({
        fingerprint: `asset_value_change:${topChange.assetKey}:${pctBucket}`,
        category: 'asset_value_change',
        severity: isDrop && Math.abs(topChange.changePct) >= 8 ? 'high' : 'low',
        titleTh: isDrop
          ? `มูลค่าสินทรัพย์ปรับลดลง: ${topChange.assetName}`
          : `มูลค่าสินทรัพย์เติบโตเด่น: ${topChange.assetName}`,
        detailTh: `เปลี่ยนแปลง ${topChange.changePct > 0 ? '+' : ''}${topChange.changePct}% (${topChange.deltaValue > 0 ? '+' : ''}${formatExactCurrency(topChange.deltaValue)}) ในรอบล่าสุด`,
        metricText: `${topChange.changePct > 0 ? '+' : ''}${topChange.changePct}%`,
        recommendedActionTh: isDrop
          ? 'ทบทวนสัดส่วนการถือครองในศูนย์พอร์ตสินทรัพย์ว่ายังสอดคล้องกับเป้าหมายหรือไม่'
          : 'ประเมินจังหวะทำกำไรบางส่วนหรือถือครองต่อเพื่อรับปันผล/ค่าเช่า',
      });
    }

    // 7. Qualified Investment Opportunity (Strictly gated: only when risk is low/moderate AND safe cap covers cost)
    const qualifiedOpt = options.find(
      (o) =>
        o.isMostBalanced &&
        o.investmentCost > 0 &&
        o.expectedReturnPerRound > 0 &&
        o.riskLevel === 'low' &&
        o.investmentCost <= risk.safeInvestmentCap
    );
    if (qualifiedOpt && (risk.overallLevel === 'low' || risk.overallLevel === 'moderate')) {
      pushAlert({
        fingerprint: `qualified_opportunity:${qualifiedOpt.id}:${Math.floor(qualifiedOpt.investmentCost / 25_000)}`,
        category: 'qualified_opportunity',
        severity: 'low',
        titleTh: `พบโอกาสลงทุนผ่านเกณฑ์ปลอดภัย: ${qualifiedOpt.titleTh}`,
        detailTh: `ใช้ทุน ${formatExactCurrency(qualifiedOpt.investmentCost)} คาดการณ์ผลตอบแทน +${formatExactCurrency(qualifiedOpt.expectedReturnPerRound)}/รอบ โดยยังคงเงินสดเหนือเกณฑ์สำรอง`,
        metricText:
          qualifiedOpt.paybackRounds !== null
            ? `คืนทุน ~${qualifiedOpt.paybackRounds} รอบ`
            : `+${formatExactCurrency(qualifiedOpt.expectedReturnPerRound)}/รอบ`,
        recommendedActionTh: 'ตรวจสอบตารางเปรียบเทียบในแท็บ "คำแนะนำ AI" ก่อนตัดสินใจดำเนินการ',
      });
    }

    raw.sort((a, b) => SEVERITY_ORDER[a.severity] - SEVERITY_ORDER[b.severity]);
    return raw;
  }
}
