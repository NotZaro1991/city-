import type { MatchState } from '../../../shared/types.ts';
import type {
  AIAdvisorBriefing,
  CashFlowBreakdown,
  DataIntegrityReport,
  FinancialBalanceSheet,
  FinancialPlanState,
  RiskAssessmentReport,
  StrategyOptionComparison,
} from '../../../shared/financialIntelligenceTypes.ts';
import { formatExactCurrency } from '../../../shared/gameCatalog.ts';

/**
 * AIAdvisorService (STRICTLY READ-ONLY Analysis & Explanation Layer)
 * - NEVER mutates cash, deposit, debt, tiles, businesses, stocks, or ledger.
 * - NEVER states unbacked probabilities or confidence percentages.
 * - Explains clearly why the most balanced option was chosen over alternatives, citing exact data sources.
 */
export class AIAdvisorService {
  static composeBriefing(
    state: MatchState,
    integrity: DataIntegrityReport,
    balanceSheet: FinancialBalanceSheet,
    cashFlow: CashFlowBreakdown,
    risk: RiskAssessmentReport,
    planner: FinancialPlanState,
    options: StrategyOptionComparison[]
  ): AIAdvisorBriefing {
    const balanced = options.find((o) => o.isMostBalanced) ?? options[0] ?? null;
    const isInsufficient = integrity.dataCompleteness === 'insufficient' && options.length < 2;

    const insufficientDataNoticeTh =
      integrity.dataCompleteness === 'insufficient'
        ? `ข้อมูลประวัติธุรกรรมยังมีจำกัด (รอบที่ ${state.round}, บันทึกบัญชี ${integrity.ledgerEntriesCount} รายการ) ระบบจึงวิเคราะห์เฉพาะจากยอดเงินสด ราคาสินทรัพย์ และกฎกติกาปัจจุบันโดยไม่คาดเดาความน่าจะเป็น`
        : integrity.dataCompleteness === 'partial'
          ? `ข้อมูลกำลังสะสม (รอบที่ ${state.round}, บันทึกบัญชี ${integrity.ledgerEntriesCount} รายการ) ค่าคาดการณ์ต่อรอบอ้างอิงจากสูตรสัญญาจริงและราคาตลาดล่าสุด`
          : null;

    const headlineTh = balanced
      ? `ทางเลือกที่สมดุลที่สุด: ${balanced.titleTh}`
      : 'ยังไม่มีทางเลือกที่ข้อมูลรองรับเพียงพอ';

    const cfSign = cashFlow.estNetCashFlowPerRound >= 0 ? '+' : '';
    const executiveSummaryTh =
      `มูลค่าทรัพย์สินสุทธิ ${formatExactCurrency(balanceSheet.netWorth)} | เงินสดพร้อมใช้ ${formatExactCurrency(balanceSheet.availableCash)} ` +
      `(เกณฑ์สำรองปลอดภัย ${formatExactCurrency(cashFlow.recommendedCashReserve)}) | กระแสเงินสดคาดการณ์ ${cfSign}${formatExactCurrency(cashFlow.estNetCashFlowPerRound)}/รอบ | ` +
      `เป้าหมายปัจจุบัน: ${planner.goalNameTh} (คืบหน้า ${planner.overallProgressPct}%)`;

    let whyBalancedTh = 'ยังไม่มีข้อมูลเพียงพอในการเปรียบเทียบทางเลือก';
    if (balanced) {
      const altCount = Math.max(0, options.length - 1);
      const paybackText =
        balanced.paybackRounds !== null ? `คืนทุนเฉลี่ย ${balanced.paybackRounds} รอบ` : 'เน้นเสริมเสถียรภาพ/ลดความเสี่ยง';
      whyBalancedTh =
        `จากการเปรียบเทียบ ${options.length} ทางเลือกที่ดำเนินการได้จริง ทางเลือกนี้ได้คะแนนสมดุลสูงสุด (${balanced.balanceScore}/100) ` +
        `เนื่องจากหลังดำเนินการยังคงมีเงินสดคงเหลือ ${formatExactCurrency(balanced.remainingCashAfter)} ` +
        `ระดับความเสี่ยงอยู่ในเกณฑ์ "${balanced.riskLevel.toUpperCase()}" (${paybackText}) ` +
        `และสอดคล้องกับเป้าหมาย "${planner.goalNameTh}"` +
        (altCount > 0 ? ` โดยไม่แลกสภาพคล่องเพื่อผลตอบแทนสูงสุดเพียงด้านเดียวเหมือนทางเลือกอื่นอีก ${altCount} ทางเลือก` : '');
    }

    return {
      status: isInsufficient ? 'insufficient_data' : 'ready',
      headlineTh,
      executiveSummaryTh,
      balancedChoiceId: balanced ? balanced.id : null,
      whyBalancedTh,
      insufficientDataNoticeTh,
      options,
      provenanceNoteTh:
        'บทวิเคราะห์นี้เป็นโหมดอ่านอย่างเดียว (Read-Only) คำนวณจากงบดุล สมุดบัญชีเซิร์ฟเวอร์ (state.ledger) ราคาตลาด และสูตรเกมจริง 100% ไม่มีการระบุค่าความน่าจะเป็นที่ไม่มีข้อมูลสถิติรองรับ และไม่แก้ไขยอดเงินโดยตรง',
      generatedAtRound: state.round,
      generatedAt: Date.now(),
    };
  }
}
