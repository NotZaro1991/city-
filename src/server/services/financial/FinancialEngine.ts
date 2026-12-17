import type { MatchState, PlayerState } from '../../../shared/types.ts';
import type {
  DataIntegrityReport,
  FinancialBalanceSheet,
  PlayerFinancialIntelligenceSnapshot,
} from '../../../shared/financialIntelligenceTypes.ts';
import { computePlayerRank } from '../../../shared/gameCatalog.ts';
import { PortfolioService } from './PortfolioService.ts';
import { CashFlowService } from './CashFlowService.ts';
import { RiskEngine } from './RiskEngine.ts';
import { StrategyEngine } from './StrategyEngine.ts';
import { AIAdvisorService } from './AIAdvisorService.ts';
import { AlertService } from './AlertService.ts';
import { FinancialHistoryService } from './FinancialHistoryService.ts';

/**
 * FinancialEngine (Server-Authoritative Central Financial Brain)
 * - Single Source of Truth for Net Worth & Balance Sheet across the entire application.
 * - Orchestrates PortfolioService, CashFlowService, RiskEngine, StrategyEngine,
 *   AIAdvisorService (Read-Only), AlertService, and FinancialHistoryService.
 * - Strict multiplayer privacy: viewer receives ONLY their own private intelligence snapshot.
 */
export class FinancialEngine {
  static computeBalanceSheet(state: MatchState, player: PlayerState): FinancialBalanceSheet {
    const c = PortfolioService.computeBalanceComponents(state, player);
    const equityRatioPct =
      c.totalAssets > 0 ? Number(((c.netWorth / c.totalAssets) * 100).toFixed(1)) : 100;
    const debtToAssetRatioPct =
      c.totalAssets > 0 ? Number(((c.totalLiabilities / c.totalAssets) * 100).toFixed(1)) : 0;

    return {
      availableCash: c.availableCash,
      escrowLockedCash: c.escrowLockedCash,
      depositBalance: c.depositBalance,
      propertyValue: c.propertyValue,
      businessValue: c.businessValue,
      stockValue: c.stockValue,
      corporateEquityValue: c.corporateEquityValue,
      totalAssets: c.totalAssets,
      totalLiabilities: c.totalLiabilities,
      netWorth: c.netWorth,
      equityRatioPct,
      debtToAssetRatioPct,
      creditScore: Math.round(player.creditScore),
      formulaProvenanceTh:
        'Net Worth = เงินสดพร้อมใช้ + เงินล็อก Escrow ประมูล + เงินฝากธนาคาร + มูลค่าอสังหาฯ + มูลค่ากิจการ + มูลค่าหุ้นตลาด + หุ้นบริษัทนอกเครือ − หนี้สินคงค้างทั้งหมด',
    };
  }

  /**
   * Authoritative server sync of player.netWorth & rankTier (replaces duplicate math in gameEngine.ts).
   * Fixes the escrowLockedCash net worth glitch automatically.
   */
  static syncPlayerNetWorth(state: MatchState, player: PlayerState): number {
    const bs = this.computeBalanceSheet(state, player);
    player.netWorth = bs.netWorth;
    player.rankTier = computePlayerRank(player.netWorth, 0, player.lapsCompleted * 350);
    return bs.netWorth;
  }

  static validateDataIntegrity(
    state: MatchState,
    player: PlayerState,
    balanceSheet: FinancialBalanceSheet
  ): DataIntegrityReport {
    const warningsTh: string[] = [];
    const ledgerEntriesCount = state.ledger.filter((l) => l.playerId === player.id).length;
    const roundsObserved = Math.max(1, state.round);

    // 1. Strict Balance Sheet Reconciliation: totalAssets - totalLiabilities === netWorth
    const expectedNetWorth = Math.round(balanceSheet.totalAssets - balanceSheet.totalLiabilities);
    const reconciliationDiff = Math.abs(expectedNetWorth - balanceSheet.netWorth);
    if (reconciliationDiff > 0) {
      warningsTh.push(`ตรวจพบส่วนต่างกระทบยอดงบดุล ฿${reconciliationDiff.toLocaleString('th-TH')}`);
    }

    // 2. Check for NaN / non-finite anomalies in core fields
    const numericFields = [
      player.cash,
      player.depositBalance,
      player.escrowLockedCash ?? 0,
      balanceSheet.totalAssets,
      balanceSheet.totalLiabilities,
    ];
    const hasInvalidNumber = numericFields.some((n) => !Number.isFinite(n));
    if (hasInvalidNumber) {
      warningsTh.push('ตรวจพบค่าตัวเลขไม่สมบูรณ์ในข้อมูลผู้เล่น ระบบใช้ค่าที่ผ่านการตรวจสอบแทน');
    }

    // 3. Check stored netWorth drift against live canonical calculation
    if (Math.abs(Math.round(player.netWorth) - balanceSheet.netWorth) > 1) {
      warningsTh.push('พบความคลาดเคลื่อนระหว่างยอดมูลค่าสุทธิเดิมกับงบดุลล่าสุด ระบบยึดค่างบดุลเป็นหลัก');
    }

    // 4. Data completeness classification
    let dataCompleteness: DataIntegrityReport['dataCompleteness'] = 'sufficient';
    if (roundsObserved <= 1 && ledgerEntriesCount <= 1) {
      dataCompleteness = 'insufficient';
    } else if (roundsObserved < 3 && ledgerEntriesCount < 4) {
      dataCompleteness = 'partial';
    }

    const status: DataIntegrityReport['status'] =
      reconciliationDiff > 0 || hasInvalidNumber
        ? 'anomaly_detected'
        : dataCompleteness !== 'sufficient'
          ? 'partial_data'
          : 'verified';

    return {
      status,
      dataCompleteness,
      roundsObserved,
      ledgerEntriesCount,
      reconciliationDiff,
      warningsTh,
    };
  }

  /**
   * Builds the complete, read-only server-authoritative financial intelligence snapshot
   * for any player (Human or AI BOT). NEVER mutates cash or ledger.
   */
  static buildPlayerSnapshot(state: MatchState, playerId: string): PlayerFinancialIntelligenceSnapshot | null {
    const player = state.players.find((p) => p.id === playerId);
    if (!player) return null;

    const components = PortfolioService.computeBalanceComponents(state, player);
    const balanceSheet = this.computeBalanceSheet(state, player);
    const integrity = this.validateDataIntegrity(state, player, balanceSheet);
    const portfolio = PortfolioService.analyzePortfolio(state, player, components);
    const cashFlow = CashFlowService.analyzeCashFlow(state, player, portfolio);
    const risk = RiskEngine.evaluate(state, player, balanceSheet, cashFlow, portfolio);
    const activeGoalId = StrategyEngine.resolveActiveGoal(state, player);
    const planner = StrategyEngine.buildFinancialPlan(
      state,
      player,
      activeGoalId,
      balanceSheet,
      cashFlow,
      portfolio,
      risk
    );
    const options = StrategyEngine.generateComparableOptions(
      state,
      player,
      activeGoalId,
      balanceSheet,
      cashFlow,
      portfolio,
      risk
    );
    const advisor = AIAdvisorService.composeBriefing(
      state,
      integrity,
      balanceSheet,
      cashFlow,
      risk,
      planner,
      options
    );
    const alerts = AlertService.evaluateAlerts(
      state,
      player,
      balanceSheet,
      cashFlow,
      portfolio,
      risk,
      options
    );
    const decisionHistory = FinancialHistoryService.getHistory(state, player.id);

    return {
      playerId: player.id,
      playerName: player.name,
      isAI: player.isAI,
      round: state.round,
      generatedAt: Date.now(),
      integrity,
      balanceSheet,
      cashFlow,
      portfolio,
      risk,
      advisor,
      planner,
      alerts,
      decisionHistory,
    };
  }

  /**
   * Called at round advancement to persist a clean financial digest for every active player (Human & AI BOT).
   */
  static recordRoundDigestsForAllPlayers(state: MatchState): void {
    for (const player of state.players) {
      if (player.isBankrupt) continue;
      const snap = this.buildPlayerSnapshot(state, player.id);
      if (snap) {
        FinancialHistoryService.recordRoundDigest(
          state,
          player,
          snap.cashFlow.estNetCashFlowPerRound,
          snap.risk.overallLevel
        );
      }
    }
  }

  /**
   * Attaches ONLY the viewer's own financial intelligence snapshot to an already-cloned broadcast state,
   * stripping rival goals, histories, dismissed alerts, and snapshots for strict multiplayer privacy.
   */
  static attachSanitizedIntelligenceForViewer(
    rawState: MatchState,
    clonedState: MatchState,
    viewerPlayerId?: string | null
  ): MatchState {
    if (!viewerPlayerId) {
      delete clonedState.financialIntelligence;
      delete clonedState.financialGoals;
      delete clonedState.financialHistoryLog;
      delete clonedState.dismissedFinancialAlerts;
      return clonedState;
    }

    const snap = this.buildPlayerSnapshot(rawState, viewerPlayerId);
    clonedState.financialIntelligence = snap ? { [viewerPlayerId]: snap } : {};
    clonedState.financialGoals = rawState.financialGoals?.[viewerPlayerId]
      ? { [viewerPlayerId]: rawState.financialGoals[viewerPlayerId] }
      : {};
    clonedState.financialHistoryLog = rawState.financialHistoryLog?.[viewerPlayerId]
      ? { [viewerPlayerId]: rawState.financialHistoryLog[viewerPlayerId] }
      : {};
    clonedState.dismissedFinancialAlerts = rawState.dismissedFinancialAlerts?.[viewerPlayerId]
      ? { [viewerPlayerId]: rawState.dismissedFinancialAlerts[viewerPlayerId] }
      : {};
    return clonedState;
  }
}
