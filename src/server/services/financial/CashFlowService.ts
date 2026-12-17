import type { MatchState, PlayerState } from '../../../shared/types.ts';
import type { CashFlowBreakdown, PortfolioBreakdown } from '../../../shared/financialIntelligenceTypes.ts';
import { BUSINESS_TEMPLATES } from '../../../shared/gameCatalog.ts';
import { EconomyService } from '../EconomyService.ts';

/**
 * CashFlowService (Server-Authoritative Realized & Recurring Cash Flow)
 * - Realized totals are summed strictly from server-verified state.ledger entries.
 * - Recurring per-round figures use exact live asset/loan/economy formulas.
 * - Never fabricates hardcoded liquidity ratios (returns null when recurring outflows === 0).
 */
export class CashFlowService {
  static analyzeCashFlow(
    state: MatchState,
    player: PlayerState,
    portfolio: PortfolioBreakdown
  ): CashFlowBreakdown {
    // 1. Realized cumulative flows from verified server ledger
    let rentIn = 0;
    let businessProfitIn = 0;
    let dividendsAndInterestIn = 0;
    let luckyAndOtherIn = 0;
    let rentAndTaxOut = 0;
    let debtAndOpsOut = 0;
    let investmentOut = 0;
    let realizedInflowsTotal = 0;
    let realizedOutflowsTotal = 0;

    for (const entry of state.ledger) {
      if (entry.playerId !== player.id) continue;
      // Exclude pure balance-sheet transfers (starting capital, vault deposits, loan principal disbursement)
      if (
        entry.type === 'starting_capital' ||
        entry.type === 'bank_deposit' ||
        entry.type === 'loan_disburse'
      ) {
        continue;
      }
      // Pure vault withdrawals are internal transfers; only VIP bank interest bonuses count as real income
      if (
        entry.type === 'bank_withdraw' &&
        (entry.description.includes('ถอนเงินจากห้องนิรภัย') || entry.description.includes('ดึงเงินฝากอัตโนมัติ'))
      ) {
        continue;
      }
      const amt = Number.isFinite(entry.amount) ? entry.amount : 0;

      // Escrow refund reverses the prior escrow lock rather than inflating realized revenue
      if (amt > 0 && entry.type === 'auction' && entry.counterparty === 'บัญชีเอสโครว์หอประมูล') {
        realizedOutflowsTotal = Math.max(0, realizedOutflowsTotal - amt);
        investmentOut = Math.max(0, investmentOut - amt);
        continue;
      }

      if (amt > 0) {
        realizedInflowsTotal += amt;
        if (entry.type === 'rent') {
          rentIn += amt;
        } else if (entry.type === 'business_profit') {
          businessProfitIn += amt;
        } else if (
          entry.type === 'stock_dividend' ||
          entry.type === 'corporate_dividend' ||
          entry.type === 'bank_withdraw'
        ) {
          dividendsAndInterestIn += amt;
        } else {
          luckyAndOtherIn += amt;
        }
      } else if (amt < 0) {
        const absAmt = Math.abs(amt);
        realizedOutflowsTotal += absAmt;
        if (entry.type === 'rent' || entry.type === 'tax') {
          rentAndTaxOut += absAmt;
        } else if (entry.type === 'loan_repay' || entry.type === 'business_ops' || entry.type === 'corporate_mgmt') {
          debtAndOpsOut += absAmt;
        } else {
          investmentOut += absAmt;
        }
      }
    }

    const realizedNetTotal = Math.round(realizedInflowsTotal - realizedOutflowsTotal);

    // 2. Estimated recurring inflows per round from live owned assets
    const estRentInflowPerRound = Math.round(
      portfolio.properties.reduce((sum, p) => sum + (p.isMortgaged ? 0 : p.authoritativeRent * 0.45), 0)
    );

    const econBonuses = EconomyService.getCombinedPlayerBonuses(player);
    let estBusinessNetPerRound = 0;
    let estOperatingOutflowPerRound = 0;
    for (const biz of state.businesses) {
      if (biz.ownerId !== player.id) continue;
      if ((biz.lastReport?.round ?? 0) > 0) {
        estBusinessNetPerRound += biz.lastReport.netProfit;
        const expenses =
          biz.lastReport.operatingCost +
          biz.lastReport.salary +
          biz.lastReport.rawMaterialsCost +
          biz.lastReport.utilities +
          biz.lastReport.marketing +
          biz.lastReport.maintenance;
        estOperatingOutflowPerRound += expenses;
      } else {
        // Newly opened business before first round settlement: derive deterministically from template + live economy
        const tpl = BUSINESS_TEMPLATES.find((t) => t.id === biz.templateId);
        if (tpl) {
          const catMult = state.economy.categoryMultipliers[biz.category] || 1.0;
          const levelMult = 1 + (biz.level - 1) * 0.38;
          const estRev = Math.round(tpl.baseRevenue * catMult * levelMult * econBonuses.goldEarningMultiplier);
          const estCost = Math.round(
            (tpl.baseOperatingCost +
              biz.employees * tpl.salaryPerEmployee +
              tpl.utilitiesCost * state.economy.energyPriceIndex +
              tpl.maintenanceCost) *
              (1 + state.economy.inflation * 0.5)
          );
          estOperatingOutflowPerRound += estCost;
          estBusinessNetPerRound += Math.round(estRev - estCost);
        }
      }
    }

    const estDividendInflowPerRound = Math.round(
      portfolio.stocks.reduce((sum, s) => sum + s.estDividendPerRound, 0)
    );

    const estDepositInterestPerRound =
      player.depositBalance > 0
        ? Math.round(player.depositBalance * (state.economy.interestRate * 0.55))
        : 0;

    const estGrossInflowPerRound = Math.round(
      estRentInflowPerRound +
        Math.max(0, estBusinessNetPerRound) +
        estDividendInflowPerRound +
        estDepositInterestPerRound
    );

    // 3. Recurring outflows per round
    const estDebtServicePerRound = Math.round(
      player.loans.reduce((sum, l) => sum + Math.min(l.paymentPerRound, l.remainingBalance), 0)
    );

    const estPropertyTaxPerRound = Math.round(
      portfolio.properties.reduce((sum, p) => sum + p.estTaxPerRound, 0)
    );

    const businessLossOutflow = estBusinessNetPerRound < 0 ? Math.abs(estBusinessNetPerRound) : 0;
    const totalRecurringCashOutflow = estDebtServicePerRound + estPropertyTaxPerRound + businessLossOutflow;

    const estNetCashFlowPerRound = Math.round(
      estRentInflowPerRound +
        estBusinessNetPerRound +
        estDividendInflowPerRound +
        estDepositInterestPerRound -
        estDebtServicePerRound -
        estPropertyTaxPerRound
    );

    // 4. Real operating margin & runway (strictly null when denominator === 0 — zero invented fallbacks)
    const operatingMarginPct =
      estGrossInflowPerRound > 0
        ? Number(((estNetCashFlowPerRound / estGrossInflowPerRound) * 100).toFixed(1))
        : null;

    const liquidCashPool = Math.max(0, player.cash) + Math.max(0, player.depositBalance);
    const cashRunwayRounds =
      totalRecurringCashOutflow > 0
        ? Number((liquidCashPool / totalRecurringCashOutflow).toFixed(1))
        : null;

    // 5. Recommended cash reserve: scales strictly from actual debt service, tax exposure, board rent exposure & macro state
    const avgBoardRent =
      state.tiles
        .filter((t) => t.tileType === 'property' && t.ownerId && t.ownerId !== player.id && !t.isMortgaged)
        .reduce((sum, t) => sum + t.baseRent * (1 + t.developmentLevel * 0.6), 0) /
      Math.max(
        1,
        state.tiles.filter((t) => t.tileType === 'property' && t.ownerId && t.ownerId !== player.id && !t.isMortgaged).length
      );
    const macroBufferMult = state.economy.state === 'recession' ? 1.35 : state.economy.state === 'slowdown' ? 1.15 : 1.0;
    const baseSafetyFloor = Math.round(state.rules.startingCapital * 0.14);
    const obligationsBuffer = Math.round((estDebtServicePerRound + estPropertyTaxPerRound) * 3 + avgBoardRent * 1.5);
    const recommendedCashReserve = Math.round(Math.max(baseSafetyFloor, obligationsBuffer) * macroBufferMult);
    const reserveSurplusOrShortfall = Math.round(player.cash - recommendedCashReserve);

    return {
      realizedInflowsTotal: Math.round(realizedInflowsTotal),
      realizedOutflowsTotal: Math.round(realizedOutflowsTotal),
      realizedNetTotal,
      realizedByCategory: {
        rentIn: Math.round(rentIn),
        businessProfitIn: Math.round(businessProfitIn),
        dividendsAndInterestIn: Math.round(dividendsAndInterestIn),
        luckyAndOtherIn: Math.round(luckyAndOtherIn),
        rentAndTaxOut: Math.round(rentAndTaxOut),
        debtAndOpsOut: Math.round(debtAndOpsOut),
        investmentOut: Math.round(investmentOut),
      },
      estRentInflowPerRound,
      estBusinessNetPerRound: Math.round(estBusinessNetPerRound),
      estDividendInflowPerRound,
      estDepositInterestPerRound,
      estGrossInflowPerRound,
      estDebtServicePerRound,
      estPropertyTaxPerRound,
      estOperatingOutflowPerRound: Math.round(estOperatingOutflowPerRound),
      estNetCashFlowPerRound,
      operatingMarginPct,
      cashRunwayRounds,
      recommendedCashReserve,
      reserveSurplusOrShortfall,
      formulaProvenanceTh:
        'ยอดสะสมจริงมาจากสมุดบัญชีเซิร์ฟเวอร์ (state.ledger) ยอดคาดการณ์ต่อรอบคำนวณจากค่าเช่าตามระดับโฉนด (getPropertyRentAtLevel × 0.45), งบกำไรขาดทุนกิจการรอบล่าสุด, เงินปันผลหุ้น, ดอกเบี้ยเงินฝาก (ดอกเบี้ยตลาด × 0.55), ค่างวดสินเชื่อ และภาษีทรัพย์สินจริง',
    };
  }
}
