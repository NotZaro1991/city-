import type { MatchState, PlayerState } from '../../../shared/types.ts';
import type {
  CashFlowBreakdown,
  FinancialBalanceSheet,
  PortfolioBreakdown,
  RiskAssessmentReport,
  RiskFactorItem,
  RiskLevel,
} from '../../../shared/financialIntelligenceTypes.ts';
import { DYNAMIC_AUCTION_INTERVAL_ROUNDS } from '../../../shared/luckyAuctionCatalog.ts';
import { formatExactCurrency } from '../../../shared/gameCatalog.ts';

/**
 * RiskEngine (Server-Authoritative Deterministic Risk Assessment)
 * Evaluates 6 concrete financial risk pillars from real live ratios.
 * NEVER outputs fabricated probabilities or unbacked confidence percentages.
 */
export class RiskEngine {
  static evaluate(
    state: MatchState,
    player: PlayerState,
    balanceSheet: FinancialBalanceSheet,
    cashFlow: CashFlowBreakdown,
    portfolio: PortfolioBreakdown
  ): RiskAssessmentReport {
    const factors: RiskFactorItem[] = [];
    let weightedRiskPoints = 0;

    // 1. Cash Reserve Buffer
    const reserveCoverage =
      cashFlow.recommendedCashReserve > 0
        ? balanceSheet.availableCash / cashFlow.recommendedCashReserve
        : 2;
    let cashRisk: RiskLevel = 'low';
    if (balanceSheet.availableCash < 0 || reserveCoverage < 0.45) {
      cashRisk = 'critical';
      weightedRiskPoints += 30;
    } else if (reserveCoverage < 0.85) {
      cashRisk = 'elevated';
      weightedRiskPoints += 20;
    } else if (reserveCoverage < 1.15) {
      cashRisk = 'moderate';
      weightedRiskPoints += 10;
    }
    factors.push({
      id: 'cash_reserve',
      labelTh: 'เงินสดสำรองฉุกเฉิน (Cash Reserve)',
      level: cashRisk,
      metricValueText: `${formatExactCurrency(balanceSheet.availableCash)} (${Math.round(reserveCoverage * 100)}%)`,
      thresholdText: `เกณฑ์ปลอดภัย ≥ ${formatExactCurrency(cashFlow.recommendedCashReserve)}`,
      explanationTh:
        cashRisk === 'low'
          ? 'เงินสดพร้อมใช้สูงกว่าเกณฑ์สำรองฉุกเฉิน รองรับรายจ่ายผันผวนได้'
          : 'เงินสดพร้อมใช้ต่ำกว่าเกณฑ์แนะนำ หากตกช่องค่าเช่าสูงหรือภาษีอาจเกิดภาวะตึงตัว',
    });

    // 2. Liquidity Runway & Net Cash Flow
    let liqRisk: RiskLevel = 'low';
    if (cashFlow.estNetCashFlowPerRound < 0 && cashFlow.cashRunwayRounds !== null) {
      if (cashFlow.cashRunwayRounds < 2.5) {
        liqRisk = 'critical';
        weightedRiskPoints += 25;
      } else if (cashFlow.cashRunwayRounds < 5) {
        liqRisk = 'elevated';
        weightedRiskPoints += 16;
      } else {
        liqRisk = 'moderate';
        weightedRiskPoints += 8;
      }
    } else if (cashFlow.cashRunwayRounds !== null && cashFlow.cashRunwayRounds < 3) {
      liqRisk = 'elevated';
      weightedRiskPoints += 14;
    } else if (cashFlow.estNetCashFlowPerRound < 0) {
      liqRisk = 'moderate';
      weightedRiskPoints += 8;
    }
    factors.push({
      id: 'liquidity_runway',
      labelTh: 'สภาพคล่องและกระแสเงินสดต่อรอบ',
      level: liqRisk,
      metricValueText:
        cashFlow.cashRunwayRounds !== null
          ? `อยู่รอด ${cashFlow.cashRunwayRounds} รอบ | สุทธิ ${formatExactCurrency(cashFlow.estNetCashFlowPerRound)}/รอบ`
          : `ไม่มีรายจ่ายประจำผูกพัน | สุทธิ ${formatExactCurrency(cashFlow.estNetCashFlowPerRound)}/รอบ`,
      thresholdText: 'เกณฑ์ปลอดภัย ≥ 5 รอบ และกระแสเงินสดสุทธิเป็นบวก',
      explanationTh:
        cashFlow.estNetCashFlowPerRound >= 0
          ? 'กระแสเงินสดต่อรอบจากการดำเนินงานเป็นบวก ไม่กัดกินเงินสดสำรอง'
          : 'รายจ่ายประจำและภาระหนี้สูงกว่ารายได้คาดการณ์ต่อรอบ ต้องปรับโครงสร้างรายได้หรือลดหนี้',
    });

    // 3. Debt Leverage (Debt-to-Asset)
    const dta = balanceSheet.debtToAssetRatioPct;
    let debtRisk: RiskLevel = 'low';
    if (dta >= 50) {
      debtRisk = 'critical';
      weightedRiskPoints += 20;
    } else if (dta >= 32) {
      debtRisk = 'elevated';
      weightedRiskPoints += 13;
    } else if (dta >= 18) {
      debtRisk = 'moderate';
      weightedRiskPoints += 6;
    }
    factors.push({
      id: 'debt_leverage',
      labelTh: 'ภาระหนี้สินต่อสินทรัพย์รวม (D/A)',
      level: debtRisk,
      metricValueText: `${dta.toFixed(1)}% (ค่างวด ${formatExactCurrency(cashFlow.estDebtServicePerRound)}/รอบ)`,
      thresholdText: 'เกณฑ์ปลอดภัย < 20% | เตือนภัย ≥ 35%',
      explanationTh:
        dta === 0
          ? 'ไม่มีภาระหนี้สินคงค้าง งบดุลแข็งแกร่งเต็มร้อย'
          : dta >= 32
            ? 'สัดส่วนหนี้สูงและมีค่างวดผ่อนชำระทุกจบรอบ ลดความยืดหยุ่นเมื่อเศรษฐกิจชะลอตัว'
            : 'ภาระหนี้อยู่ในระดับที่ยังบริหารจัดการได้',
    });

    // 4. Upcoming Tax Exposure (Property tax + city tax tile risk)
    const taxHolidayActive = player.taxHolidayRounds > 0;
    const cityTaxExposure = taxHolidayActive
      ? 0
      : Math.round(Math.max(40_000, balanceSheet.netWorth * state.rules.baseTaxRate * 0.22));
    const upcomingTaxEstimate = Math.round(cashFlow.estPropertyTaxPerRound + cityTaxExposure);
    const taxRatioToCash =
      balanceSheet.availableCash > 0 ? upcomingTaxEstimate / balanceSheet.availableCash : upcomingTaxEstimate > 0 ? 2 : 0;
    let taxRisk: RiskLevel = 'low';
    if (!taxHolidayActive) {
      if (taxRatioToCash >= 0.65) {
        taxRisk = 'critical';
        weightedRiskPoints += 12;
      } else if (taxRatioToCash >= 0.35) {
        taxRisk = 'elevated';
        weightedRiskPoints += 7;
      } else if (taxRatioToCash >= 0.2) {
        taxRisk = 'moderate';
        weightedRiskPoints += 3;
      }
    }
    factors.push({
      id: 'upcoming_tax',
      labelTh: 'ภาระภาษีคาดการณ์ (Tax Exposure)',
      level: taxRisk,
      metricValueText: taxHolidayActive
        ? `ได้รับการยกเว้นภาษี (เหลือ ${player.taxHolidayRounds} รอบ)`
        : `${formatExactCurrency(upcomingTaxEstimate)} (${Math.round(taxRatioToCash * 100)}% ของเงินสด)`,
      thresholdText: 'ควรกันเงินสดไว้สูงกว่าภาระภาษีคาดการณ์อย่างน้อย 3 เท่า',
      explanationTh: taxHolidayActive
        ? 'สิทธิประโยชน์ TAX FREE กำลังทำงาน ช่วยลดภาระภาษีในช่วงนี้'
        : 'ประเมินจากภาษีอสังหาฯ ต่อรอบรวมกับความเสี่ยงกรณีตกช่องภาษีมหานครตามอัตราภาษีปัจจุบัน',
    });

    // 5. Dynamic Auction Liquidity & Escrow Impact
    const activeAuction = state.dynamicAuction && state.dynamicAuction.status === 'bidding';
    const nextAuctionRound =
      Math.ceil(Math.max(1, state.round) / DYNAMIC_AUCTION_INTERVAL_ROUNDS) * DYNAMIC_AUCTION_INTERVAL_ROUNDS;
    const roundsToNextAuction = activeAuction
      ? 0
      : state.round % DYNAMIC_AUCTION_INTERVAL_ROUNDS === 0
        ? DYNAMIC_AUCTION_INTERVAL_ROUNDS
        : nextAuctionRound - state.round;
    const safeInvestmentCap = Math.max(0, Math.round(balanceSheet.availableCash - cashFlow.recommendedCashReserve));
    // Auction budget never exceeds safe investment cap and leaves additional 15% post-auction cushion
    const safeAuctionBudget = Math.min(500_000, Math.max(0, Math.round(safeInvestmentCap * 0.85)));

    let auctionRisk: RiskLevel = 'low';
    if (balanceSheet.escrowLockedCash > 0 && balanceSheet.availableCash < cashFlow.recommendedCashReserve) {
      auctionRisk = 'elevated';
      weightedRiskPoints += 8;
    } else if (roundsToNextAuction <= 1 && safeAuctionBudget < 80_000) {
      auctionRisk = 'moderate';
      weightedRiskPoints += 4;
    }
    factors.push({
      id: 'auction_liquidity',
      labelTh: 'ผลกระทบสภาพคล่องจากรอบประมูล',
      level: auctionRisk,
      metricValueText:
        balanceSheet.escrowLockedCash > 0
          ? `ล็อก Escrow ${formatExactCurrency(balanceSheet.escrowLockedCash)} | งบประมูลปลอดภัย ${formatExactCurrency(safeAuctionBudget)}`
          : activeAuction
            ? `กำลังเปิดประมูล | งบปลอดภัย ${formatExactCurrency(safeAuctionBudget)}`
            : `อีก ${roundsToNextAuction} รอบเปิดประมูล | งบปลอดภัย ${formatExactCurrency(safeAuctionBudget)}`,
      thresholdText: 'ไม่ควรยื่นประมูลเกินงบปลอดภัยจนต่ำกว่าเงินสำรองฉุกเฉิน',
      explanationTh:
        balanceSheet.escrowLockedCash > 0
          ? 'มีเงินสดถูกล็อกในระบบ Escrow สำหรับการประมูลลับ (ยังนับรวมในมูลค่าทรัพย์สินสุทธิ แต่ใช้จ่ายชั่วคราวไม่ได้)'
          : 'คำนวณงบประมูลปลอดภัยโดยกันเงินสำรองฉุกเฉินออกก่อน เพื่อป้องกันสภาพคล่องขาดมือหลังจบประมูล',
    });

    // 6. Portfolio Concentration Risk
    const conc = portfolio.largestSingleAssetSharePct;
    let concRisk: RiskLevel = 'low';
    if (conc >= 65 && portfolio.properties.length + portfolio.businesses.length + portfolio.stocks.length > 0) {
      concRisk = 'elevated';
      weightedRiskPoints += 7;
    } else if (conc >= 48) {
      concRisk = 'moderate';
      weightedRiskPoints += 3;
    }
    factors.push({
      id: 'asset_concentration',
      labelTh: 'การกระจุกตัวของสินทรัพย์หลัก',
      level: concRisk,
      metricValueText: portfolio.largestAssetName
        ? `${conc.toFixed(1)}% (${portfolio.largestAssetName})`
        : 'ยังไม่เริ่มลงทุนในสินทรัพย์',
      thresholdText: 'เกณฑ์กระจายความเสี่ยงที่ดี < 45% ต่อสินทรัพย์เดี่ยว',
      explanationTh:
        conc >= 48
          ? 'มูลค่าพอร์ตพึ่งพาสินทรัพย์ชิ้นเดียวสูง หากตลาดหรือเขตนั้นชะลอตัวจะกระทบงบดุลมาก'
          : 'โครงสร้างสินทรัพย์มีการกระจายตัวในระดับที่เหมาะสม',
    });

    const riskIndexScore = Math.max(0, Math.min(100, Math.round(weightedRiskPoints)));
    let overallLevel: RiskLevel = 'low';
    if (riskIndexScore >= 60 || factors.some((f) => f.level === 'critical')) {
      overallLevel = 'critical';
    } else if (riskIndexScore >= 36) {
      overallLevel = 'elevated';
    } else if (riskIndexScore >= 16) {
      overallLevel = 'moderate';
    }

    const summaryMap: Record<RiskLevel, string> = {
      low: `สถานะความเสี่ยงต่ำ (ดัชนี ${riskIndexScore}/100) — สภาพคล่องและโครงสร้างหนี้อยู่ในเกณฑ์แข็งแกร่ง พร้อมลงทุนได้ภายในวงเงินปลอดภัย ${formatExactCurrency(safeInvestmentCap)}`,
      moderate: `สถานะความเสี่ยงปานกลาง (ดัชนี ${riskIndexScore}/100) — ควรคัดเลือกการลงทุนที่คืนทุนเร็วและรักษาวงเงินสดสำรองไม่ต่ำกว่า ${formatExactCurrency(cashFlow.recommendedCashReserve)}`,
      elevated: `สถานะความเสี่ยงค่อนข้างสูง (ดัชนี ${riskIndexScore}/100) — ชะลอการลงทุนขนาดใหญ่ เน้นเสริมสภาพคล่องและลดภาระหนี้ก่อนขยายพอร์ต`,
      critical: `สถานะความเสี่ยงวิกฤต (ดัชนี ${riskIndexScore}/100) — หยุดการใช้จ่ายไม่จำเป็นทันที รักษาเงินสด ปิดหนี้หรือขายสินทรัพย์ไม่ทำกำไรเพื่อป้องกันการล้มละลาย`,
    };

    return {
      overallLevel,
      riskIndexScore,
      factors,
      safeInvestmentCap,
      safeAuctionBudget,
      upcomingTaxEstimate,
      roundsToNextAuction,
      summaryTh: summaryMap[overallLevel],
    };
  }
}
