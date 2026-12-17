import { v4 as uuidv4 } from 'uuid';
import type { MatchState, PlayerState } from '../../../shared/types.ts';
import type { FinancialDecisionRecord, FinancialGoalId } from '../../../shared/financialIntelligenceTypes.ts';
import { FINANCIAL_GOALS_8 } from '../../../shared/financialIntelligenceTypes.ts';
import { formatExactCurrency } from '../../../shared/gameCatalog.ts';

const MAX_RECORDS_PER_PLAYER = 60;

/**
 * FinancialHistoryService (Server-Authoritative Persistent Analysis & Decision Audit Log)
 * Works identically for both Human players and AI BOTs.
 * Stores goal changes, adopted strategies, alert acknowledgements, and round digests.
 */
export class FinancialHistoryService {
  private static ensureBucket(state: MatchState, playerId: string): FinancialDecisionRecord[] {
    if (!state.financialHistoryLog) {
      state.financialHistoryLog = {};
    }
    if (!Array.isArray(state.financialHistoryLog[playerId])) {
      state.financialHistoryLog[playerId] = [];
    }
    return state.financialHistoryLog[playerId];
  }

  private static append(state: MatchState, player: PlayerState, record: Omit<FinancialDecisionRecord, 'id'>): FinancialDecisionRecord {
    const list = this.ensureBucket(state, player.id);
    const full: FinancialDecisionRecord = {
      id: `fhist_${uuidv4().slice(0, 10)}`,
      ...record,
    };
    list.unshift(full);
    if (list.length > MAX_RECORDS_PER_PLAYER) {
      list.length = MAX_RECORDS_PER_PLAYER;
    }
    return full;
  }

  static recordGoalChange(state: MatchState, player: PlayerState, goalId: FinancialGoalId): FinancialDecisionRecord {
    const def = FINANCIAL_GOALS_8.find((g) => g.id === goalId);
    return this.append(state, player, {
      round: state.round,
      timestamp: Date.now(),
      kind: 'goal_updated',
      titleTh: `ปรับเป้าหมายการเงินเป็น "${def ? def.nameTh : goalId}"`,
      detailTh: def ? def.targetDescriptionTh : 'อัปเดตแผนกลยุทธ์การเงินหลัก',
      cashAtTime: Math.round(player.cash),
      netWorthAtTime: Math.round(player.netWorth),
    });
  }

  static recordStrategyDecision(
    state: MatchState,
    player: PlayerState,
    optionTitleTh: string,
    detailTh: string
  ): FinancialDecisionRecord {
    return this.append(state, player, {
      round: state.round,
      timestamp: Date.now(),
      kind: 'strategy_adopted',
      titleTh: `บันทึกการเลือกกลยุทธ์: ${optionTitleTh}`,
      detailTh,
      cashAtTime: Math.round(player.cash),
      netWorthAtTime: Math.round(player.netWorth),
    });
  }

  static recordAlertAcknowledged(
    state: MatchState,
    player: PlayerState,
    alertTitleTh: string
  ): FinancialDecisionRecord {
    return this.append(state, player, {
      round: state.round,
      timestamp: Date.now(),
      kind: 'alert_acknowledged',
      titleTh: `รับทราบการแจ้งเตือน: ${alertTitleTh}`,
      detailTh: 'ระบบจะไม่แสดงซ้ำจนกว่าข้อมูลทางการเงินที่เกี่ยวข้องจะเปลี่ยนแปลงอย่างมีนัยสำคัญ',
      cashAtTime: Math.round(player.cash),
      netWorthAtTime: Math.round(player.netWorth),
    });
  }

  static recordRoundDigest(
    state: MatchState,
    player: PlayerState,
    netCashFlowPerRound: number,
    riskLevel: string
  ): FinancialDecisionRecord | null {
    const list = this.ensureBucket(state, player.id);
    // Avoid duplicate digest for the same round
    if (list.some((r) => r.kind === 'analysis_snapshot' && r.round === state.round)) {
      return null;
    }
    return this.append(state, player, {
      round: state.round,
      timestamp: Date.now(),
      kind: 'analysis_snapshot',
      titleTh: `สรุปสถานะการเงินรอบที่ ${state.round}`,
      detailTh: `เงินสด ${formatExactCurrency(player.cash)} | มูลค่าสุทธิ ${formatExactCurrency(player.netWorth)} | กระแสเงินสดคาดการณ์ ${formatExactCurrency(netCashFlowPerRound)}/รอบ | ความเสี่ยงระดับ ${riskLevel.toUpperCase()}`,
      cashAtTime: Math.round(player.cash),
      netWorthAtTime: Math.round(player.netWorth),
    });
  }

  static getHistory(state: MatchState, playerId: string): FinancialDecisionRecord[] {
    return state.financialHistoryLog?.[playerId] ? [...state.financialHistoryLog[playerId]] : [];
  }
}
