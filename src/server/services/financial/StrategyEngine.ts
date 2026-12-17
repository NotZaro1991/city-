import type { MatchState, PlayerState } from '../../../shared/types.ts';
import type {
  CashFlowBreakdown,
  FinancialBalanceSheet,
  FinancialGoalId,
  FinancialPlanState,
  FinancialPlanStep,
  PortfolioBreakdown,
  RiskAssessmentReport,
  RiskLevel,
  StrategyOptionComparison,
} from '../../../shared/financialIntelligenceTypes.ts';
import { FINANCIAL_GOALS_8 } from '../../../shared/financialIntelligenceTypes.ts';
import {
  BUSINESS_TEMPLATES,
  formatExactCurrency,
  getPropertyRentAtLevel,
  getPropertyResaleValue,
  getPropertyUpgradeCost,
} from '../../../shared/gameCatalog.ts';
import { PortfolioService } from './PortfolioService.ts';

function clampPct(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(100, Math.round(value)));
}

/**
 * StrategyEngine (Module 4: Smart Strategy Engine + Module 5: 8-Goal Financial Planner)
 * - Always compares 2–3 genuinely distinct, feasible, non-contradictory options from real live state.
 * - Selects the MOST BALANCED choice (return + liquidity safety + risk + goal fit), NEVER blindly max return.
 * - Zero fabricated probabilities or invented projections.
 */
export class StrategyEngine {
  static resolveActiveGoal(state: MatchState, player: PlayerState): FinancialGoalId {
    const explicit = state.financialGoals?.[player.id];
    if (explicit && FINANCIAL_GOALS_8.some((g) => g.id === explicit)) {
      return explicit;
    }
    if (player.isAI) {
      switch (player.aiStrategy) {
        case 'aggressive':
        case 'industrial':
          return 'business_expansion';
        case 'conservative':
          return 'financial_stability';
        case 'real_estate':
          return 'asset_accumulation';
        case 'technology':
          return 'wealth_maximization';
        case 'diversified':
        default:
          return 'cash_flow_optimization';
      }
    }
    return 'wealth_maximization';
  }

  static generateComparableOptions(
    state: MatchState,
    player: PlayerState,
    goalId: FinancialGoalId,
    balanceSheet: FinancialBalanceSheet,
    cashFlow: CashFlowBreakdown,
    portfolio: PortfolioBreakdown,
    risk: RiskAssessmentReport
  ): StrategyOptionComparison[] {
    const candidates: Omit<StrategyOptionComparison, 'isMostBalanced'>[] = [];
    const cash = balanceSheet.availableCash;
    const reserve = cashFlow.recommendedCashReserve;
    const isLiquidityCrisis = risk.overallLevel === 'critical' || cash < reserve * 0.65;

    const scoreOption = (params: {
      investmentCost: number;
      remainingCashAfter: number;
      expectedReturnPerRound: number;
      riskLevel: RiskLevel;
      goalFitScore: number;
      defensiveBonus?: number;
    }): number => {
      // 1. Liquidity safety (0..35): heavily penalizes dipping below recommended cash reserve
      const postReserveRatio = reserve > 0 ? params.remainingCashAfter / reserve : 2;
      let liquidityScore = 35;
      if (params.remainingCashAfter < 0) liquidityScore = 0;
      else if (postReserveRatio < 0.6) liquidityScore = 5;
      else if (postReserveRatio < 1.0) liquidityScore = 15 + (postReserveRatio - 0.6) * 30;
      else if (postReserveRatio < 1.5) liquidityScore = 28 + (postReserveRatio - 1.0) * 14;

      // 2. Risk discipline (0..25)
      const riskPoints: Record<RiskLevel, number> = {
        low: 25,
        moderate: 18,
        elevated: 9,
        critical: 2,
      };
      const riskScore = riskPoints[params.riskLevel];

      // 3. Return efficiency (0..20) based on real per-round yield, capped so high-risk max return can't overpower safety
      const yieldPct =
        params.investmentCost > 0
          ? (params.expectedReturnPerRound / params.investmentCost) * 100
          : params.expectedReturnPerRound > 0
            ? 6
            : 2;
      const returnScore = Math.max(0, Math.min(20, Math.round(yieldPct * 2.2)));

      // 4. Alignment with active player goal (0..20)
      const goalScore = Math.round((params.goalFitScore / 100) * 20);

      const bonus = params.defensiveBonus ?? 0;
      return Math.max(1, Math.min(100, Math.round(liquidityScore + riskScore + returnScore + goalScore + bonus)));
    };

    const goalFitLabel = (score: number): StrategyOptionComparison['goalFitLabelTh'] => {
      if (score >= 75) return 'ตรงเป้าหมายสูง';
      if (score >= 52) return 'สอดคล้องปานกลาง';
      return 'เน้นป้องกันความเสี่ยง';
    };

    // ---------------------------------------------------------
    // OPTION A: Defensive / Liquidity Stabilization (Always non-contradictory anchor)
    // ---------------------------------------------------------
    if (balanceSheet.totalLiabilities > 0 && cash > 0) {
      const largestLoan = [...player.loans].sort((a, b) => b.paymentPerRound - a.paymentPerRound)[0];
      const repayAmount = Math.min(
        largestLoan.remainingBalance,
        Math.max(largestLoan.paymentPerRound, Math.round(Math.max(0, cash - reserve * 0.5) * 0.6))
      );
      if (repayAmount > 0 && cash - repayAmount >= 0) {
        const savedPerRound = Math.min(
          largestLoan.paymentPerRound,
          Math.round(largestLoan.paymentPerRound * (repayAmount / Math.max(1, largestLoan.remainingBalance)))
        );
        const remainingCashAfter = cash - repayAmount;
        const optRisk: RiskLevel = remainingCashAfter < reserve * 0.85 ? 'moderate' : 'low';
        const gFit =
          goalId === 'debt_reduction'
            ? 96
            : goalId === 'financial_stability' || goalId === 'cash_flow_optimization'
              ? 84
              : 62;
        candidates.push({
          id: 'opt_repay_debt',
          actionKind: 'repay_debt',
          titleTh: `ลดภาระหนี้สินเชื่อ ${formatExactCurrency(repayAmount)}`,
          investmentCost: repayAmount,
          remainingCashAfter,
          expectedReturnPerRound: savedPerRound,
          paybackRounds: savedPerRound > 0 ? Number((repayAmount / savedPerRound).toFixed(1)) : null,
          riskLevel: optRisk,
          shortTermImpactTh: `เงินสดลดลง ${formatExactCurrency(repayAmount)} แต่ค่างวดผ่อนชำระต่อรอบลดลงทันที`,
          longTermImpactTh: `ลดอัตราส่วนหนี้ต่อสินทรัพย์และเพิ่มคะแนนเครดิต (ปัจจุบัน ${balanceSheet.creditScore})`,
          goalFitLabelTh: goalFitLabel(gFit),
          goalFitScore: gFit,
          balanceScore: scoreOption({
            investmentCost: repayAmount,
            remainingCashAfter,
            expectedReturnPerRound: savedPerRound,
            riskLevel: optRisk,
            goalFitScore: gFit,
            defensiveBonus: balanceSheet.debtToAssetRatioPct >= 30 ? 8 : 2,
          }),
          reasoningTh: `ปิดลดยอดสินเชื่อคงค้างเพื่อประหยัดกระแสเงินสดจ่ายราว ${formatExactCurrency(savedPerRound)}/รอบ โดยไม่เพิ่มความเสี่ยง`,
          dataSourcesTh: ['สัญญาเงินกู้จริง (player.loans)', 'กระแสเงินสดต่อรอบ (CashFlowService)'],
          uiNavigation: { tab: 'finance', subScreen: 'assets_liabilities' },
        });
      }
    }

    // Reserve deposit or preserve liquidity option
    const surplusAboveReserve = Math.max(0, cash - reserve);
    if (surplusAboveReserve >= 80_000 && !isLiquidityCrisis) {
      const depositAmt = Math.round(Math.min(surplusAboveReserve * 0.5, 250_000));
      const estInterest = Math.round(depositAmt * (state.economy.interestRate * 0.55));
      const remainingCashAfter = cash - depositAmt;
      const gFit =
        goalId === 'financial_stability'
          ? 88
          : goalId === 'auction_preparation'
            ? 65
            : goalId === 'cash_flow_optimization'
              ? 70
              : 58;
      candidates.push({
        id: 'opt_deposit_reserve',
        actionKind: 'deposit_reserve',
        titleTh: `ฝากออมทรัพย์สำรอง ${formatExactCurrency(depositAmt)}`,
        investmentCost: depositAmt,
        remainingCashAfter,
        expectedReturnPerRound: estInterest,
        paybackRounds: estInterest > 0 ? Number((depositAmt / estInterest).toFixed(1)) : null,
        riskLevel: 'low',
        shortTermImpactTh: `กันเงินสำรองสภาพคล่องสูง ถอนกลับมาใช้ได้ทันทีเมื่อเกิดโอกาส`,
        longTermImpactTh: `รับดอกเบี้ยทบต้น ${formatExactCurrency(estInterest)}/รอบ ตามอัตราดอกเบี้ยตลาด (${(state.economy.interestRate * 100).toFixed(1)}%)`,
        goalFitLabelTh: goalFitLabel(gFit),
        goalFitScore: gFit,
        balanceScore: scoreOption({
          investmentCost: depositAmt,
          remainingCashAfter,
          expectedReturnPerRound: estInterest,
          riskLevel: 'low',
          goalFitScore: gFit,
        }),
        reasoningTh: `ทางเลือกความเสี่ยงต่ำสุดสำหรับพักเงินส่วนเกินเหนือเกณฑ์สำรองฉุกเฉิน (${formatExactCurrency(reserve)})`,
        dataSourcesTh: ['อัตราดอกเบี้ยตลาดจริง (economy.interestRate)', 'เกณฑ์เงินสำรองฉุกเฉิน'],
        uiNavigation: { tab: 'finance', subScreen: 'assets_liabilities' },
      });
    } else {
      const gFit =
        isLiquidityCrisis
          ? 96
          : goalId === 'financial_stability' || goalId === 'auction_preparation'
            ? 86
            : 58;
      candidates.push({
        id: 'opt_preserve_cash',
        actionKind: 'preserve_liquidity',
        titleTh: 'รักษาสภาพคล่องและกันเงินสดสำรอง',
        investmentCost: 0,
        remainingCashAfter: cash,
        expectedReturnPerRound: 0,
        paybackRounds: null,
        riskLevel: 'low',
        shortTermImpactTh: `รักษาเงินสดพร้อมใช้ครบ ${formatExactCurrency(cash)} เพื่อรองรับค่าเช่าและภาษีรอบถัดไป`,
        longTermImpactTh: 'หลีกเลี่ยงการขายทรัพย์สินขาดทุนหรือกู้ฉุกเฉินดอกเบี้ยสูง',
        goalFitLabelTh: goalFitLabel(gFit),
        goalFitScore: gFit,
        balanceScore: scoreOption({
          investmentCost: 0,
          remainingCashAfter: cash,
          expectedReturnPerRound: 0,
          riskLevel: 'low',
          goalFitScore: gFit,
          defensiveBonus: isLiquidityCrisis ? 16 : 2,
        }),
        reasoningTh: isLiquidityCrisis
          ? `เงินสดปัจจุบันต่ำกว่าเกณฑ์ปลอดภัย (${formatExactCurrency(reserve)}) จึงต้องงดการลงทุนเสี่ยงเพื่อป้องกันสภาพคล่องขาดมือ`
          : 'ชะลอการใช้จ่ายเพื่อสะสมเงินสดรอจังหวะที่คุ้มค่ากว่า',
        dataSourcesTh: ['ยอดเงินสดจริง (player.cash)', 'เกณฑ์สำรองฉุกเฉิน (CashFlowService)'],
        uiNavigation: { tab: 'finance', subScreen: 'risk' },
      });
    }

    // Divest underperforming asset option during liquidity crisis or high concentration
    if (isLiquidityCrisis || portfolio.properties.some((p) => p.underperforming && !p.isMortgaged)) {
      const weakProp = portfolio.properties.find((p) => p.underperforming) ?? portfolio.properties[portfolio.properties.length - 1];
      if (weakProp) {
        const tile = state.tiles[weakProp.tileIndex];
        if (tile) {
          const resaleCash = getPropertyResaleValue(tile);
          const remainingCashAfter = cash + resaleCash;
          const gFit = isLiquidityCrisis ? 90 : goalId === 'cash_flow_optimization' ? 72 : 50;
          candidates.push({
            id: `opt_divest_${tile.index}`,
            actionKind: 'divest_underperforming',
            titleTh: `ปลดล็อกสภาพคล่องจากโฉนด ${tile.name}`,
            investmentCost: 0,
            remainingCashAfter,
            expectedReturnPerRound: weakProp.estTaxPerRound,
            paybackRounds: null,
            riskLevel: 'low',
            shortTermImpactTh: `รับเงินสดคืนทันทีราว ${formatExactCurrency(resaleCash)} (หรือจำนองเพื่อรักษาสิทธิ์โฉนด)`,
            longTermImpactTh: `ลดภาระภาษีทรัพย์สิน ${formatExactCurrency(weakProp.estTaxPerRound)}/รอบ และเพิ่มระยะเวลาอยู่รอดเงินสด`,
            goalFitLabelTh: goalFitLabel(gFit),
            goalFitScore: gFit,
            balanceScore: scoreOption({
              investmentCost: 0,
              remainingCashAfter,
              expectedReturnPerRound: weakProp.estTaxPerRound,
              riskLevel: 'low',
              goalFitScore: gFit,
              defensiveBonus: isLiquidityCrisis ? 12 : 0,
            }),
            reasoningTh: `ช่วยเสริมสภาพคล่องเร่งด่วนโดยแปลงอสังหาฯ ที่ผลตอบแทนต่ำเป็นเงินสด`,
            dataSourcesTh: ['ราคาขายคืนมาตรฐาน (getPropertyResaleValue)', 'ผลตอบแทนสุทธิโฉนดจริง'],
            uiNavigation: { tab: 'properties', tileIndex: tile.index },
          });
        }
      }
    }

    // ---------------------------------------------------------
    // GROWTH / BALANCED OPTIONS (Gated when NOT in liquidity crisis to prevent contradictions!)
    // ---------------------------------------------------------
    if (!isLiquidityCrisis) {
      // OPTION B: Upgrade Best Owned Property
      const upgradeableTiles = state.tiles
        .filter((t) => t.tileType === 'property' && t.ownerId === player.id && !t.isMortgaged && t.developmentLevel < 5)
        .map((t) => {
          const cost = getPropertyUpgradeCost(t);
          const hasMonopoly = PortfolioService.hasGroupMonopoly(state, t, player.id);
          const curRent = getPropertyRentAtLevel(t, t.developmentLevel, hasMonopoly);
          const nextRent = getPropertyRentAtLevel(t, t.developmentLevel + 1, hasMonopoly);
          const deltaRoundReturn = Math.round((nextRent - curRent) * 0.45);
          const payback = deltaRoundReturn > 0 ? cost / deltaRoundReturn : 999;
          return { tile: t, cost, deltaRoundReturn, payback };
        })
        .filter((x) => x.cost <= cash)
        .sort((a, b) => a.payback - b.payback);

      if (upgradeableTiles.length > 0) {
        const best = upgradeableTiles[0];
        const remainingCashAfter = cash - best.cost;
        const optRisk: RiskLevel =
          remainingCashAfter < reserve * 0.7 ? 'elevated' : remainingCashAfter < reserve ? 'moderate' : 'low';
        const gFit =
          goalId === 'asset_accumulation' || goalId === 'cash_flow_optimization'
            ? 92
            : goalId === 'wealth_maximization'
              ? 88
              : goalId === 'tax_optimization'
                ? 76
                : 68;
        candidates.push({
          id: `opt_upgrade_${best.tile.index}`,
          actionKind: 'upgrade_property',
          titleTh: `อัปเกรดอาคาร ${best.tile.name} (Lv.${best.tile.developmentLevel} → ${best.tile.developmentLevel + 1})`,
          investmentCost: best.cost,
          remainingCashAfter,
          expectedReturnPerRound: best.deltaRoundReturn,
          paybackRounds: best.deltaRoundReturn > 0 ? Number((best.cost / best.deltaRoundReturn).toFixed(1)) : null,
          riskLevel: optRisk,
          shortTermImpactTh: `ใช้ทุน ${formatExactCurrency(best.cost)} เหลือเงินสด ${formatExactCurrency(remainingCashAfter)}`,
          longTermImpactTh: `เพิ่มค่าเช่าคาดการณ์ +${formatExactCurrency(best.deltaRoundReturn)}/รอบ และเพิ่มมูลค่าประเมินอสังหาฯ ทันที`,
          goalFitLabelTh: goalFitLabel(gFit),
          goalFitScore: gFit,
          balanceScore: scoreOption({
            investmentCost: best.cost,
            remainingCashAfter,
            expectedReturnPerRound: best.deltaRoundReturn,
            riskLevel: optRisk,
            goalFitScore: gFit,
          }),
          reasoningTh: `เป็นการลงทุนต่อยอดบนโฉนดที่ถือครองอยู่แล้ว คืนทุนเฉลี่ย ${Number(best.payback.toFixed(1))} รอบ โดยไม่ต้องเพิ่มภาระภาษีแปลงใหม่`,
          dataSourcesTh: ['ต้นทุนอัปเกรดมาตรฐาน (getPropertyUpgradeCost)', 'ตารางค่าเช่าตามระดับ (getPropertyRentAtLevel)'],
          uiNavigation: { tab: 'properties', tileIndex: best.tile.index },
        });
      }

      // OPTION C: Business Expansion (Upgrade existing business or launch on owned tile)
      const ownedBiz = state.businesses
        .filter((b) => b.ownerId === player.id && b.level < 5)
        .map((b) => {
          const tpl = BUSINESS_TEMPLATES.find((t) => t.id === b.templateId);
          const cost = Math.round((tpl?.setupCost ?? 150_000) * (0.65 + b.level * 0.25));
          const catMult = state.economy.categoryMultipliers[b.category] ?? 1;
          const deltaProfit = Math.round((tpl?.baseRevenue ?? 60_000) * 0.32 * catMult - (tpl?.baseOperatingCost ?? 22_000) * 0.22);
          return { biz: b, cost, deltaProfit: Math.max(5_000, deltaProfit) };
        })
        .filter((x) => x.cost <= cash)
        .sort((a, b) => b.deltaProfit / b.cost - a.deltaProfit / a.cost);

      if (ownedBiz.length > 0) {
        const bestB = ownedBiz[0];
        const remainingCashAfter = cash - bestB.cost;
        const optRisk: RiskLevel =
          remainingCashAfter < reserve * 0.65
            ? 'elevated'
            : state.economy.state === 'recession'
              ? 'elevated'
              : remainingCashAfter < reserve
                ? 'moderate'
                : 'low';
        const gFit =
          goalId === 'business_expansion'
            ? 96
            : goalId === 'wealth_maximization' || goalId === 'cash_flow_optimization'
              ? 85
              : 65;
        candidates.push({
          id: `opt_biz_up_${bestB.biz.id}`,
          actionKind: 'expand_business',
          titleTh: `ขยายระดับกิจการ ${bestB.biz.name} (Lv.${bestB.biz.level} → ${bestB.biz.level + 1})`,
          investmentCost: bestB.cost,
          remainingCashAfter,
          expectedReturnPerRound: bestB.deltaProfit,
          paybackRounds: Number((bestB.cost / bestB.deltaProfit).toFixed(1)),
          riskLevel: optRisk,
          shortTermImpactTh: `ลงทุนขยายกำลังผลิต ${formatExactCurrency(bestB.cost)} เหลือเงินสด ${formatExactCurrency(remainingCashAfter)}`,
          longTermImpactTh: `เพิ่มกำไรสุทธิปฏิบัติการราว +${formatExactCurrency(bestB.deltaProfit)}/รอบ พร้อมเพิ่มมูลค่ากิจการ`,
          goalFitLabelTh: goalFitLabel(gFit),
          goalFitScore: gFit,
          balanceScore: scoreOption({
            investmentCost: bestB.cost,
            remainingCashAfter,
            expectedReturnPerRound: bestB.deltaProfit,
            riskLevel: optRisk,
            goalFitScore: gFit,
          }),
          reasoningTh: `ขยายกิจการในหมวดที่ตัวคูณเศรษฐกิจอยู่ที่ ${(state.economy.categoryMultipliers[bestB.biz.category] ?? 1).toFixed(2)}x`,
          dataSourcesTh: ['งบกิจการจริง (state.businesses)', 'ตัวคูณหมวดธุรกิจมหภาค (economy.categoryMultipliers)'],
          uiNavigation: { tab: 'business', tileIndex: bestB.biz.tileIndex },
        });
      } else {
        // Check if player owns an empty property without a business and can launch one
        const openOwnedTile = state.tiles.find(
          (t) =>
            t.tileType === 'property' &&
            t.ownerId === player.id &&
            !t.isMortgaged &&
            !state.businesses.some((b) => b.tileIndex === t.index)
        );
        if (openOwnedTile) {
          const affordableTemplates = BUSINESS_TEMPLATES.filter((tpl) => tpl.setupCost <= cash).sort((a, b) => {
            const multA = state.economy.categoryMultipliers[a.category] ?? 1;
            const multB = state.economy.categoryMultipliers[b.category] ?? 1;
            const netA = a.baseRevenue * multA - a.baseOperatingCost;
            const netB = b.baseRevenue * multB - b.baseOperatingCost;
            return netB / b.setupCost - netA / a.setupCost;
          });
          if (affordableTemplates.length > 0) {
            const tpl = affordableTemplates[0];
            const catMult = state.economy.categoryMultipliers[tpl.category] ?? 1;
            const estNet = Math.max(
              8_000,
              Math.round(tpl.baseRevenue * catMult - (tpl.baseOperatingCost + tpl.baseEmployees * tpl.salaryPerEmployee + tpl.utilitiesCost + tpl.maintenanceCost))
            );
            const remainingCashAfter = cash - tpl.setupCost;
            const optRisk: RiskLevel =
              remainingCashAfter < reserve * 0.65 ? 'elevated' : remainingCashAfter < reserve ? 'moderate' : 'low';
            const gFit =
              goalId === 'business_expansion'
                ? 96
                : goalId === 'cash_flow_optimization' || goalId === 'wealth_maximization'
                  ? 84
                  : 64;
            candidates.push({
              id: `opt_launch_biz_${tpl.id}`,
              actionKind: 'expand_business',
              titleTh: `เปิดกิจการ ${tpl.name} บน ${openOwnedTile.name}`,
              investmentCost: tpl.setupCost,
              remainingCashAfter,
              expectedReturnPerRound: estNet,
              paybackRounds: Number((tpl.setupCost / estNet).toFixed(1)),
              riskLevel: optRisk,
              shortTermImpactTh: `ใช้ทุนตั้งต้น ${formatExactCurrency(tpl.setupCost)} เหลือเงินสด ${formatExactCurrency(remainingCashAfter)}`,
              longTermImpactTh: `สร้างรายได้ปฏิบัติการทุกจบรอบประมาณ +${formatExactCurrency(estNet)}/รอบ`,
              goalFitLabelTh: goalFitLabel(gFit),
              goalFitScore: gFit,
              balanceScore: scoreOption({
                investmentCost: tpl.setupCost,
                remainingCashAfter,
                expectedReturnPerRound: estNet,
                riskLevel: optRisk,
                goalFitScore: gFit,
              }),
              reasoningTh: `ต่อยอดโฉนดว่างให้สร้างกระแสเงินสดประจำทุกจบรอบโดยใช้หมวดที่มีตัวคูณ ${catMult.toFixed(2)}x`,
              dataSourcesTh: ['โครงสร้างต้นทุนกิจการจริง (BUSINESS_TEMPLATES)', 'ตัวคูณหมวดธุรกิจมหภาค'],
              uiNavigation: { tab: 'business', tileIndex: openOwnedTile.index },
            });
          }
        }
      }

      // OPTION D: Buy Dividend / Value Stock (Liquid income & diversification)
      const bestStock = [...state.stocks]
        .filter((s) => s.sharesOutstanding >= 20 && s.price > 0)
        .map((s) => {
          const catMult = state.economy.categoryMultipliers[s.category] ?? 1;
          const divYieldPerRound = s.dividendYield * 0.5;
          return { stock: s, catMult, score: divYieldPerRound * 100 * catMult };
        })
        .sort((a, b) => b.score - a.score)[0];

      if (bestStock && risk.safeInvestmentCap >= bestStock.stock.price * 10) {
        const targetBudget = Math.min(risk.safeInvestmentCap * 0.65, 220_000);
        const shares = Math.min(
          Math.max(10, Math.floor(bestStock.stock.sharesOutstanding * 0.2)),
          Math.max(10, Math.floor(targetBudget / bestStock.stock.price))
        );
        const cost = shares * bestStock.stock.price;
        if (cost <= cash && shares >= 10) {
          const estDiv = Math.round(cost * bestStock.stock.dividendYield * 0.5);
          const remainingCashAfter = cash - cost;
          const recentSwingPct =
            bestStock.stock.prevPrice > 0
              ? Math.abs((bestStock.stock.price - bestStock.stock.prevPrice) / bestStock.stock.prevPrice)
              : 0;
          const optRisk: RiskLevel =
            remainingCashAfter < reserve * 0.85 ? 'moderate' : recentSwingPct > 0.08 || bestStock.stock.peRatio > 22 ? 'moderate' : 'low';
          const gFit =
            goalId === 'wealth_maximization'
              ? 82
              : goalId === 'financial_stability' || goalId === 'tax_optimization'
                ? 80
                : goalId === 'cash_flow_optimization'
                  ? 76
                  : 66;
          candidates.push({
            id: `opt_stock_${bestStock.stock.id}`,
            actionKind: 'buy_value_stock',
            titleTh: `สะสมหุ้นปันผล ${bestStock.stock.symbol} จำนวน ${shares} หุ้น`,
            investmentCost: cost,
            remainingCashAfter,
            expectedReturnPerRound: estDiv,
            paybackRounds: estDiv > 0 ? Number((cost / estDiv).toFixed(1)) : null,
            riskLevel: optRisk,
            shortTermImpactTh: `ลงทุน ${formatExactCurrency(cost)} ในสินทรัพย์สภาพคล่องสูง ขายคืนได้ทุกเมื่อ`,
            longTermImpactTh: `รับปันผลราว +${formatExactCurrency(estDiv)}/รอบ และกระจายความเสี่ยงออกจากอสังหาฯ`,
            goalFitLabelTh: goalFitLabel(gFit),
            goalFitScore: gFit,
            balanceScore: scoreOption({
              investmentCost: cost,
              remainingCashAfter,
              expectedReturnPerRound: estDiv,
              riskLevel: optRisk,
              goalFitScore: gFit,
            }),
            reasoningTh: `หุ้น ${bestStock.stock.symbol} อยู่ในหมวดที่ตัวคูณเศรษฐกิจ ${bestStock.catMult.toFixed(2)}x และจ่ายปันผล ${(bestStock.stock.dividendYield * 100).toFixed(1)}%`,
            dataSourcesTh: ['ราคาและอัตราปันผลตลาดหลักทรัพย์จริง (state.stocks)', 'วงเงินลงทุนปลอดภัย (RiskEngine)'],
            uiNavigation: { tab: 'finance', subScreen: 'assets_liabilities', stockId: bestStock.stock.id },
          });
        }
      }

      // OPTION E: Auction Liquidity Preparation (when auction is active or <= 2 rounds away or goal is auction_preparation)
      if (risk.roundsToNextAuction <= 2 || goalId === 'auction_preparation') {
        const targetBid = Math.min(risk.safeAuctionBudget, 250_000);
        if (targetBid >= 40_000) {
          const remainingCashAfter = cash - targetBid;
          const optRisk: RiskLevel = remainingCashAfter < reserve ? 'moderate' : 'low';
          const gFit = goalId === 'auction_preparation' ? 96 : 70;
          candidates.push({
            id: 'opt_auction_prep',
            actionKind: 'prepare_auction_fund',
            titleTh: `จัดสรรงบประมูลลับปลอดภัยไม่เกิน ${formatExactCurrency(targetBid)}`,
            investmentCost: targetBid,
            remainingCashAfter,
            expectedReturnPerRound: 0,
            paybackRounds: null,
            riskLevel: optRisk,
            shortTermImpactTh: `กันวงเงินประมูลโดยยังเหลือเงินสดสำรอง ${formatExactCurrency(remainingCashAfter)}`,
            longTermImpactTh: 'ลุ้นรับไอเทมพิเศษหรือสถานะ TAX FREE / RENT BOOST โดยไม่ทำให้สภาพคล่องตึงตัว',
            goalFitLabelTh: goalFitLabel(gFit),
            goalFitScore: gFit,
            balanceScore: scoreOption({
              investmentCost: targetBid,
              remainingCashAfter,
              expectedReturnPerRound: 0,
              riskLevel: optRisk,
              goalFitScore: gFit,
              defensiveBonus: goalId === 'auction_preparation' ? 8 : 0,
            }),
            reasoningTh:
              risk.roundsToNextAuction === 0
                ? 'รอบประมูลพิเศษเปิดอยู่ตอนนี้ งบนี้คำนวณจากส่วนเกินเหนือเงินสำรองฉุกเฉิน 85%'
                : `อีก ${risk.roundsToNextAuction} รอบจะเปิดประมูลพิเศษ ควรตั้งเพดานประมูลไม่ให้กระทบสภาพคล่อง`,
            dataSourcesTh: ['รอบประมูลจริง (DYNAMIC_AUCTION_INTERVAL_ROUNDS = 5)', 'งบประมูลปลอดภัย (RiskEngine)'],
            uiNavigation: { tab: 'board' },
          });
        }
      }

      // OPTION F: Acquire current unowned property tile if standing on one (or top unowned affordable tile)
      const currentTile = state.tiles[player.position];
      const targetLand =
        currentTile && currentTile.tileType === 'property' && !currentTile.ownerId && currentTile.purchasePrice <= cash
          ? currentTile
          : state.tiles
              .filter((t) => t.tileType === 'property' && !t.ownerId && t.purchasePrice <= cash)
              .sort((a, b) => b.baseRent / b.purchasePrice - a.baseRent / a.purchasePrice)[0];

      if (targetLand) {
        const estRoundRent = Math.round(getPropertyRentAtLevel(targetLand, 0, false) * 0.45);
        const remainingCashAfter = cash - targetLand.purchasePrice;
        const optRisk: RiskLevel =
          remainingCashAfter < reserve * 0.65 ? 'elevated' : remainingCashAfter < reserve ? 'moderate' : 'low';
        const gFit =
          goalId === 'asset_accumulation'
            ? 94
            : goalId === 'wealth_maximization'
              ? 84
              : 68;
        candidates.push({
          id: `opt_acquire_${targetLand.index}`,
          actionKind: 'acquire_property',
          titleTh:
            currentTile?.index === targetLand.index
              ? `ซื้อโฉนดทำเลปัจจุบัน: ${targetLand.name}`
              : `เล็งซื้อโฉนดผลตอบแทนเด่น: ${targetLand.name}`,
          investmentCost: targetLand.purchasePrice,
          remainingCashAfter,
          expectedReturnPerRound: estRoundRent,
          paybackRounds: estRoundRent > 0 ? Number((targetLand.purchasePrice / estRoundRent).toFixed(1)) : null,
          riskLevel: optRisk,
          shortTermImpactTh: `ใช้ทุนซื้อโฉนด ${formatExactCurrency(targetLand.purchasePrice)} เหลือเงินสด ${formatExactCurrency(remainingCashAfter)}`,
          longTermImpactTh: `เพิ่มฐานสินทรัพย์ถาวรและสร้างสิทธิ์ในการพัฒนาอาคารหรือเปิดกิจการในอนาคต`,
          goalFitLabelTh: goalFitLabel(gFit),
          goalFitScore: gFit,
          balanceScore: scoreOption({
            investmentCost: targetLand.purchasePrice,
            remainingCashAfter,
            expectedReturnPerRound: estRoundRent,
            riskLevel: optRisk,
            goalFitScore: gFit,
          }),
          reasoningTh: `โฉนด ${targetLand.name} มีค่าเช่าฐาน ${formatExactCurrency(targetLand.baseRent)} และต่อยอดพัฒนาได้ถึง 5 ระดับ`,
          dataSourcesTh: ['ราคาโฉนดจริงบนกระดาน (state.tiles)', 'ตารางค่าเช่ามาตรฐาน (getPropertyRentAtLevel)'],
          uiNavigation: { tab: 'board', tileIndex: targetLand.index },
        });
      }
    }

    // Deduplicate by actionKind and pick top 3 distinct balanced candidates
    const uniqueByKind: Omit<StrategyOptionComparison, 'isMostBalanced'>[] = [];
    const seenKinds = new Set<string>();
    const sorted = [...candidates].sort((a, b) => b.balanceScore - a.balanceScore);
    for (const c of sorted) {
      if (seenKinds.has(c.actionKind)) continue;
      seenKinds.add(c.actionKind);
      uniqueByKind.push(c);
      if (uniqueByKind.length >= 3) break;
    }

    // Guarantee at least 2 comparable options whenever player is solvent
    if (uniqueByKind.length < 2 && !seenKinds.has('preserve_liquidity')) {
      uniqueByKind.push({
        id: 'opt_preserve_baseline',
        actionKind: 'preserve_liquidity',
        titleTh: 'ถือเงินสดสำรองเพื่อรอจังหวะตลาด',
        investmentCost: 0,
        remainingCashAfter: cash,
        expectedReturnPerRound: 0,
        paybackRounds: null,
        riskLevel: 'low',
        shortTermImpactTh: `คงยอดเงินสดไว้ที่ ${formatExactCurrency(cash)}`,
        longTermImpactTh: 'รักษาความคล่องตัวสูงสุดพร้อมรับมือความผันผวน',
        goalFitLabelTh: 'เน้นป้องกันความเสี่ยง',
        goalFitScore: 60,
        balanceScore: scoreOption({
          investmentCost: 0,
          remainingCashAfter: cash,
          expectedReturnPerRound: 0,
          riskLevel: 'low',
          goalFitScore: 60,
        }),
        reasoningTh: 'ใช้เป็นฐานเปรียบเทียบความเสี่ยงกับทางเลือกลงทุนอื่น',
        dataSourcesTh: ['ยอดเงินสดจริง (player.cash)'],
        uiNavigation: { tab: 'finance', subScreen: 'overview' },
      });
    }

    uniqueByKind.sort((a, b) => b.balanceScore - a.balanceScore);
    return uniqueByKind.map((opt, idx) => ({
      ...opt,
      isMostBalanced: idx === 0,
    }));
  }

  /**
   * Module 5: Build live Financial Plan for ALL 8 supported goals strictly from real game data.
   */
  static buildFinancialPlan(
    state: MatchState,
    player: PlayerState,
    goalId: FinancialGoalId,
    balanceSheet: FinancialBalanceSheet,
    cashFlow: CashFlowBreakdown,
    portfolio: PortfolioBreakdown,
    risk: RiskAssessmentReport
  ): FinancialPlanState {
    const def = FINANCIAL_GOALS_8.find((g) => g.id === goalId) ?? FINANCIAL_GOALS_8[0];
    const startCap = Math.max(1, state.rules.startingCapital);
    const activePlayers = state.players.filter((p) => !p.isBankrupt);
    const avgNetWorth =
      activePlayers.length > 0
        ? Math.round(activePlayers.reduce((s, p) => s + p.netWorth, 0) / activePlayers.length)
        : startCap;

    const mkStep = (
      id: string,
      priority: 1 | 2 | 3 | 4,
      titleTh: string,
      metricLabelTh: string,
      currentValueText: string,
      targetValueText: string,
      progressPct: number,
      actionHintTh: string
    ): FinancialPlanStep => {
      const pct = clampPct(progressPct);
      const status: FinancialPlanStep['status'] =
        pct >= 100 ? 'completed' : pct < 40 ? 'attention_needed' : 'in_progress';
      return {
        id,
        priority,
        titleTh,
        metricLabelTh,
        currentValueText,
        targetValueText,
        progressPct: pct,
        status,
        actionHintTh,
      };
    };

    const unmortgagedProps = portfolio.properties.filter((p) => !p.isMortgaged);
    const distinctDistricts = new Set(unmortgagedProps.map((p) => p.district)).size;
    const totalBizLevels = portfolio.businesses.reduce((s, b) => s + b.level, 0);
    const reservePct =
      cashFlow.recommendedCashReserve > 0
        ? (balanceSheet.availableCash / cashFlow.recommendedCashReserve) * 100
        : 100;
    const taxSharePct =
      cashFlow.estGrossInflowPerRound > 0
        ? (cashFlow.estPropertyTaxPerRound / cashFlow.estGrossInflowPerRound) * 100
        : 0;

    let steps: FinancialPlanStep[] = [];

    switch (goalId) {
      case 'wealth_maximization': {
        const targetNW = Math.max(Math.round(startCap * 2.2), Math.round(avgNetWorth * 1.25));
        const activeAssetClasses = [
          balanceSheet.propertyValue > 0,
          balanceSheet.businessValue > 0,
          balanceSheet.stockValue > 0,
        ].filter(Boolean).length;
        steps = [
          mkStep(
            'wm_1',
            1,
            'ขยายมูลค่าทรัพย์สินสุทธิให้เหนือค่าเฉลี่ยเมือง',
            'มูลค่าสุทธิ (Net Worth)',
            formatExactCurrency(balanceSheet.netWorth),
            formatExactCurrency(targetNW),
            (balanceSheet.netWorth / Math.max(1, targetNW)) * 100,
            'นำเงินสดส่วนเกินไปอัปเกรดโฉนด กิจการ หรือสะสมหุ้นปันผล'
          ),
          mkStep(
            'wm_2',
            2,
            'กระจายฐานความมั่งคั่งครบ 3 กลุ่มสินทรัพย์หลัก',
            'กลุ่มสินทรัพย์ที่สร้างผลตอบแทน',
            `${activeAssetClasses} / 3 กลุ่ม`,
            'ครบ 3 กลุ่ม (อสังหาฯ + กิจการ + หุ้น)',
            (activeAssetClasses / 3) * 100,
            'เสริมกลุ่มสินทรัพย์ที่ยังไม่มีเพื่อสร้างรายได้หลายช่องทาง'
          ),
          mkStep(
            'wm_3',
            3,
            'รักษากันชนเงินสดสำรองให้พร้อมฉวยโอกาส',
            'ความครอบคลุมเงินสำรอง',
            formatExactCurrency(balanceSheet.availableCash),
            formatExactCurrency(cashFlow.recommendedCashReserve),
            reservePct,
            'หลีกเลี่ยงการใช้เงินสดทั้งหมดในครั้งเดียวจนต่ำกว่าเกณฑ์ปลอดภัย'
          ),
        ];
        break;
      }

      case 'business_expansion': {
        steps = [
          mkStep(
            'be_1',
            1,
            'จัดตั้งเครือข่ายกิจการอย่างน้อย 3 แห่ง',
            'จำนวนกิจการในเครือ',
            `${portfolio.businesses.length} แห่ง`,
            '3 แห่ง',
            (portfolio.businesses.length / 3) * 100,
            'ซื้อโฉนดทำเลดีแล้วเปิดกิจการในหมวดที่ตัวคูณเศรษฐกิจสูง'
          ),
          mkStep(
            'be_2',
            2,
            'อัปเกรดระดับกิจการสะสมแตะระดับ 6 ขึ้นไป',
            'ระดับกิจการสะสม',
            `Lv.${totalBizLevels}`,
            'Lv.6',
            (totalBizLevels / 6) * 100,
            'อัปเกรดกิจการเดิมที่มีกำไรสุทธิเป็นบวกและดูแลค่าซ่อมบำรุง'
          ),
          mkStep(
            'be_3',
            3,
            'สร้างกำไรสุทธิจากกิจการต่อรอบ ≥ ฿100,000',
            'กำไรกิจการสุทธิคาดการณ์/รอบ',
            formatExactCurrency(cashFlow.estBusinessNetPerRound),
            formatExactCurrency(100_000),
            (Math.max(0, cashFlow.estBusinessNetPerRound) / 100_000) * 100,
            'ปรับพนักงานและวัตถุดิบให้สมดุลกับภาวะตลาดปัจจุบัน'
          ),
        ];
        break;
      }

      case 'asset_accumulation': {
        const targetPropVal = Math.round(startCap * 1.4);
        steps = [
          mkStep(
            'aa_1',
            1,
            'ถือครองโฉนดไม่ติดจำนองอย่างน้อย 5 แปลง',
            'จำนวนโฉนดปลอดภาระ',
            `${unmortgagedProps.length} แปลง`,
            '5 แปลง',
            (unmortgagedProps.length / 5) * 100,
            'ทยอยซื้อโฉนดที่ดินที่มีอัตราค่าเช่าต่อราคาซื้อคุ้มค่า'
          ),
          mkStep(
            'aa_2',
            2,
            'กระจายทำเลโฉนดอย่างน้อย 3 เขตมหานคร',
            'จำนวนเขตที่ถือครอง',
            `${distinctDistricts} เขต`,
            '3 เขต',
            (distinctDistricts / 3) * 100,
            'กระจายการถือครองระหว่างเขตการเงิน พาณิชย์ และท่องเที่ยว'
          ),
          mkStep(
            'aa_3',
            3,
            'สะสมมูลค่าพอร์ตอสังหาฯ แตะเป้าหมาย',
            'มูลค่าอสังหาฯ รวม',
            formatExactCurrency(balanceSheet.propertyValue),
            formatExactCurrency(targetPropVal),
            (balanceSheet.propertyValue / targetPropVal) * 100,
            'พัฒนาอาคารเพื่อเพิ่มทั้งมูลค่าประเมินและรายได้ค่าเช่า'
          ),
        ];
        break;
      }

      case 'cash_flow_optimization': {
        const targetNetCf = 120_000;
        const marginTarget = 45;
        steps = [
          mkStep(
            'cf_1',
            1,
            'สร้างกระแสเงินสดสุทธิต่อรอบเป็นบวก ≥ ฿120,000',
            'กระแสเงินสดสุทธิคาดการณ์/รอบ',
            formatExactCurrency(cashFlow.estNetCashFlowPerRound),
            formatExactCurrency(targetNetCf),
            (Math.max(0, cashFlow.estNetCashFlowPerRound) / targetNetCf) * 100,
            'เพิ่มรายได้ค่าเช่า กำไรกิจการ และปันผลหุ้นให้สูงกว่าค่างวดและภาษี'
          ),
          mkStep(
            'cf_2',
            2,
            'รักษาอัตรากำไรกระแสเงินสด ≥ 45%',
            'อัตรากำไรสุทธิจากรายรับประจำ',
            cashFlow.operatingMarginPct !== null ? `${cashFlow.operatingMarginPct}%` : 'ยังไม่มีรายรับประจำ',
            `${marginTarget}%`,
            cashFlow.operatingMarginPct !== null ? (Math.max(0, cashFlow.operatingMarginPct) / marginTarget) * 100 : 0,
            'ลดต้นทุนดอกเบี้ยสินเชื่อและอัปเกรดสินทรัพย์ที่ทำผลตอบแทนสูง'
          ),
          mkStep(
            'cf_3',
            3,
            'เสริมสภาพคล่องเงินสดให้เหนือเกณฑ์สำรองฉุกเฉิน',
            'เงินสดพร้อมใช้',
            formatExactCurrency(balanceSheet.availableCash),
            formatExactCurrency(cashFlow.recommendedCashReserve),
            reservePct,
            'กันเงินสดไว้รองรับรายจ่ายประจำอย่างน้อย 3 รอบ'
          ),
        ];
        break;
      }

      case 'debt_reduction': {
        const dtaProgress =
          balanceSheet.totalLiabilities === 0
            ? 100
            : Math.max(0, ((50 - balanceSheet.debtToAssetRatioPct) / 30) * 100);
        const creditProgress = ((balanceSheet.creditScore - 300) / (760 - 300)) * 100;
        steps = [
          mkStep(
            'dr_1',
            1,
            'ควบคุมอัตราส่วนหนี้ต่อสินทรัพย์ต่ำกว่า 20%',
            'หนี้ต่อสินทรัพย์รวม (D/A)',
            `${balanceSheet.debtToAssetRatioPct.toFixed(1)}%`,
            '< 20% (ดีที่สุด 0%)',
            dtaProgress,
            'นำเงินสดส่วนเกินไปชำระคืนสินเชื่อที่ค่างวดต่อรอบสูงสุดก่อน'
          ),
          mkStep(
            'dr_2',
            2,
            'ลดภาระผ่อนชำระหนี้ต่อรอบให้เป็นศูนย์หรือต่ำกว่ารายรับประจำ',
            'ค่างวดสินเชื่อต่อรอบ',
            formatExactCurrency(cashFlow.estDebtServicePerRound),
            '฿0 / รอบ',
            cashFlow.estDebtServicePerRound === 0
              ? 100
              : Math.max(0, 100 - (cashFlow.estDebtServicePerRound / Math.max(1, cashFlow.estGrossInflowPerRound + 50_000)) * 100),
            'งดก่อหนี้ใหม่จนกว่ากระแสเงินสดสุทธิจะครอบคลุมค่างวดทั้งหมด'
          ),
          mkStep(
            'dr_3',
            3,
            'ยกระดับคะแนนเครดิตองค์กร ≥ 760',
            'คะแนนเครดิต (Credit Score)',
            `${balanceSheet.creditScore} / 850`,
            '760+',
            creditProgress,
            'ปิดสัญญาเงินกู้ตรงเวลาเพื่อปลดล็อกโบนัสเครดิต +20 ต่อสัญญา'
          ),
        ];
        break;
      }

      case 'tax_optimization': {
        const taxEffProgress =
          player.taxHolidayRounds > 0
            ? 100
            : cashFlow.estGrossInflowPerRound <= 0
              ? 50
              : Math.max(0, ((25 - taxSharePct) / 13) * 100);
        const taxBufferProgress =
          risk.upcomingTaxEstimate > 0
            ? (balanceSheet.availableCash / (risk.upcomingTaxEstimate * 3)) * 100
            : 100;
        const incomeDivProgress =
          cashFlow.estGrossInflowPerRound > 0
            ? ((cashFlow.estDividendInflowPerRound + cashFlow.estDepositInterestPerRound) /
                Math.max(1, cashFlow.estGrossInflowPerRound * 0.25)) *
              100
            : 0;
        steps = [
          mkStep(
            'to_1',
            1,
            'คุมสัดส่วนภาษีทรัพย์สินไม่เกิน 12% ของรายรับประจำ',
            'สัดส่วนภาษีต่อรายรับประจำ',
            player.taxHolidayRounds > 0
              ? `0% (TAX FREE เหลือ ${player.taxHolidayRounds} รอบ)`
              : `${taxSharePct.toFixed(1)}%`,
            '≤ 12%',
            taxEffProgress,
            'เพิ่มรายรับจากปันผลหุ้นและดอกเบี้ยเงินฝากซึ่งไม่เพิ่มฐานภาษีที่ดิน'
          ),
          mkStep(
            'to_2',
            2,
            'เตรียมเงินสดรองรับภาษีคาดการณ์อย่างน้อย 3 เท่า',
            'เงินสดเทียบภาระภาษีคาดการณ์',
            `${formatExactCurrency(balanceSheet.availableCash)} / ภาษี ${formatExactCurrency(risk.upcomingTaxEstimate)}`,
            '≥ 3 เท่าของภาระภาษี',
            taxBufferProgress,
            'กันเงินสดไว้ล่วงหน้าก่อนเข้าใกล้ช่องภาษีมหานคร'
          ),
          mkStep(
            'to_3',
            3,
            'สร้างสัดส่วนรายได้จากปันผลและดอกเบี้ย ≥ 25% ของรายรับ',
            'ปันผล + ดอกเบี้ยต่อรอบ',
            formatExactCurrency(cashFlow.estDividendInflowPerRound + cashFlow.estDepositInterestPerRound),
            '≥ 25% ของรายรับประจำ',
            incomeDivProgress,
            'สะสมหุ้นปันผลสูงหรือฝากธนาคารเพื่อเพิ่มรายได้ที่มีประสิทธิภาพด้านภาษี'
          ),
        ];
        break;
      }

      case 'auction_preparation': {
        const targetBudget = 200_000;
        steps = [
          mkStep(
            'ap_1',
            1,
            'สะสมงบประมูลปลอดภัยอย่างน้อย ฿200,000',
            'งบประมูลปลอดภัย (Safe Auction Budget)',
            formatExactCurrency(risk.safeAuctionBudget),
            formatExactCurrency(targetBudget),
            (risk.safeAuctionBudget / targetBudget) * 100,
            'เพิ่มเงินสดส่วนเกินเหนือเงินสำรองฉุกเฉินก่อนถึงรอบประมูล (ทุก 5 รอบ)'
          ),
          mkStep(
            'ap_2',
            2,
            'รักษาเงินสดสำรองหลักให้ครบ 100% หลังยื่นประมูล',
            'เงินสดเทียบเกณฑ์สำรองฉุกเฉิน',
            formatExactCurrency(balanceSheet.availableCash),
            formatExactCurrency(cashFlow.recommendedCashReserve),
            reservePct,
            'อย่ายื่นประมูลจนเงินสดลดต่ำกว่าเกณฑ์ปลอดภัย'
          ),
          mkStep(
            'ap_3',
            3,
            'ควบคุมความเสี่ยงก่อนเข้าสู่รอบประมูลถัดไป',
            'ระยะเวลาถึงรอบประมูลถัดไป',
            risk.roundsToNextAuction === 0 ? 'กำลังเปิดประมูลตอนนี้' : `อีก ${risk.roundsToNextAuction} รอบ`,
            'ความเสี่ยงระดับต่ำ-ปานกลาง',
            risk.overallLevel === 'low' ? 100 : risk.overallLevel === 'moderate' ? 75 : 30,
            'ตรวจสอบไอเทมเป้าหมายและกำหนดเพดานเสนอราคาแบบปิดล่วงหน้า'
          ),
        ];
        break;
      }

      case 'financial_stability':
      default: {
        const runwayTarget = 5;
        const runwayProgress =
          cashFlow.cashRunwayRounds === null ? 100 : (cashFlow.cashRunwayRounds / runwayTarget) * 100;
        const concProgress =
          portfolio.largestSingleAssetSharePct <= 45
            ? 100
            : Math.max(0, ((85 - portfolio.largestSingleAssetSharePct) / 40) * 100);
        steps = [
          mkStep(
            'fs_1',
            1,
            'รักษาระยะเวลาอยู่รอดเงินสดอย่างน้อย 5 รอบ',
            'Cash Runway',
            cashFlow.cashRunwayRounds === null ? 'ปลอดภัย (ไม่มีรายจ่ายผูกพัน)' : `${cashFlow.cashRunwayRounds} รอบ`,
            '≥ 5 รอบ',
            runwayProgress,
            'คงเงินสดและเงินฝากให้ครอบคลุมรายจ่ายประจำอย่างน้อย 5 รอบ'
          ),
          mkStep(
            'fs_2',
            2,
            'คุมระดับความเสี่ยงรวมให้อยู่ในเกณฑ์ต่ำ (ดัชนี < 20)',
            'ดัชนีความเสี่ยงรวม',
            `${risk.riskIndexScore} / 100 (${risk.overallLevel.toUpperCase()})`,
            '< 20 (LOW)',
            Math.max(0, ((60 - risk.riskIndexScore) / 45) * 100),
            'ลดหนี้และหลีกเลี่ยงการลงทุนที่ใช้เงินสดจนต่ำกว่าเกณฑ์สำรอง'
          ),
          mkStep(
            'fs_3',
            3,
            'กระจายความเสี่ยงไม่ให้สินทรัพย์เดี่ยวเกิน 45% ของพอร์ต',
            'สัดส่วนสินทรัพย์ใหญ่ที่สุด',
            `${portfolio.largestSingleAssetSharePct.toFixed(1)}%`,
            '≤ 45%',
            concProgress,
            'กระจายเงินลงทุนไปยังหุ้นปันผล เงินฝาก และโฉนดหลายเขต'
          ),
        ];
        break;
      }
    }

    const overallProgressPct = clampPct(
      steps.reduce((sum, st) => sum + st.progressPct, 0) / Math.max(1, steps.length)
    );

    return {
      activeGoalId: def.id,
      goalNameTh: def.nameTh,
      goalNameEn: def.nameEn,
      overallProgressPct,
      steps,
      updatedAt: Date.now(),
    };
  }
}
