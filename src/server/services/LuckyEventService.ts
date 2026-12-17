import { v4 as uuidv4 } from 'uuid';
import {
  LUCKY_EVENTS_6,
  type LuckyEventKind,
  type LuckyEventResultRecord,
  type PendingLuckyEventPrompt,
} from '../../shared/luckyAuctionCatalog.ts';
import type { BoardTile, MatchState, PlayerState } from '../../shared/types.ts';
import { EconomyService } from './EconomyService.ts';
import { RewardHistoryService } from './RewardHistoryService.ts';
import { RNGService } from './RNGService.ts';
import { SpecialStatusService } from './SpecialStatusService.ts';
import { TransactionService } from './TransactionService.ts';

export interface LuckyActionResult {
  ok: boolean;
  error?: string;
  message?: string;
  result?: LuckyEventResultRecord;
}

/**
 * Server-Authoritative Lucky Event Service (6 Event Types)
 * - Strictly triggers ONLY when a player lands on a Lucky Event tile during movement.
 * - Guarded by `movementSequenceId` so a single move can NEVER trigger an event twice.
 * - All reward outcomes use cryptographic RNGService with 100% probability verification.
 */
export const LuckyEventService = {
  /** Detect if a tile carries one of the 6 Lucky Event types */
  getTileLuckyKind(tile: BoardTile | undefined): LuckyEventKind | null {
    if (!tile) return null;
    if (tile.luckyEventKind && LUCKY_EVENTS_6[tile.luckyEventKind]) {
      return tile.luckyEventKind;
    }
    if (tile.tileType === 'lucky_wheel') return 'vip_fortune_wheel';
    return null;
  },

  /** Called ONLY by server gameEngine right after a player lands on a tile */
  openPendingOnTileLanding(
    state: MatchState,
    player: PlayerState,
    tile: BoardTile,
    movementSequenceId: number
  ): PendingLuckyEventPrompt | null {
    const kind = this.getTileLuckyKind(tile);
    if (!kind) return null;

    // Prevent duplicate trigger for the exact same movement sequence
    if (
      state.pendingLuckyEvent &&
      state.pendingLuckyEvent.movementSequenceId === movementSequenceId &&
      state.pendingLuckyEvent.playerId === player.id
    ) {
      return state.pendingLuckyEvent;
    }
    if (
      state.luckyRewardHistory?.some(
        (r) => r.movementSequenceId === movementSequenceId && r.playerId === player.id
      )
    ) {
      return null;
    }

    const def = LUCKY_EVENTS_6[kind];
    const bonuses = EconomyService.getCombinedPlayerBonuses(player);
    const effectiveFee = Math.round(def.entryFee * bonuses.luckyEntryFeeMultiplier);

    const prompt: PendingLuckyEventPrompt = {
      id: `lky_p_${uuidv4().slice(0, 8)}`,
      movementSequenceId,
      round: state.round,
      tileIndex: tile.index,
      tileName: tile.name,
      playerId: player.id,
      playerName: player.name,
      eventKind: kind,
      entryFee: effectiveFee,
      resolved: false,
      createdAt: Date.now(),
    };

    state.pendingLuckyEvent = prompt;

    // AI players auto-resolve cleanly if affordable or free
    if (player.isAI) {
      if (effectiveFee === 0 || player.cash >= effectiveFee + 90_000) {
        this.playPendingLuckyEvent(state, player.id, `ai_lky_${prompt.id}`);
      } else {
        this.skipPendingLuckyEvent(state, player.id);
      }
      return null;
    }

    return prompt;
  },

  /** Player confirms participation in the currently pending Lucky Event on their landed tile */
  playPendingLuckyEvent(
    state: MatchState,
    playerId: string,
    idempotencyKey?: string
  ): LuckyActionResult {
    const prompt = state.pendingLuckyEvent;
    if (!prompt || prompt.resolved) {
      return { ok: false, error: 'ไม่มีกิจกรรมเสี่ยงโชคที่รอเปิดอยู่ (ต้องหยุดบนช่องกิจกรรมเท่านั้น)' };
    }
    if (prompt.playerId !== playerId) {
      return { ok: false, error: 'กิจกรรมนี้เป็นสิทธิ์ของผู้เล่นที่เดินมาหยุดบนช่องนี้เท่านั้น' };
    }
    if (TransactionService.isDuplicateKey(state, idempotencyKey)) {
      return { ok: false, error: 'คำสั่งเข้าร่วมกิจกรรมซ้ำซ้อน ระบบป้องกันการรับรางวัลซ้ำแล้ว' };
    }

    const player = state.players.find((p) => p.id === playerId);
    if (!player || player.isBankrupt) {
      return { ok: false, error: 'สถานะผู้เล่นไม่พร้อมเข้าร่วมกิจกรรม' };
    }
    if (player.position !== prompt.tileIndex) {
      return { ok: false, error: 'ผู้เล่นไม่ได้อยู่บนช่องกิจกรรมนี้แล้ว' };
    }

    const def = LUCKY_EVENTS_6[prompt.eventKind];
    if (!def) {
      return { ok: false, error: 'ไม่พบข้อมูลกิจกรรมเสี่ยงโชคนี้' };
    }

    // Verify reward table totals 100% BEFORE taking entry fee
    const weightCheck = RNGService.verifyWeightTableSum100(def.rewards);
    if (!weightCheck.ok) {
      return { ok: false, error: `ตารางความน่าจะเป็นผิดพลาด (รวม ${weightCheck.sum}%)` };
    }

    const fee = Math.max(0, prompt.entryFee);
    if (fee > 0 && !TransactionService.hasAvailableCash(player, fee)) {
      return {
        ok: false,
        error: `ยอดเงินสดไม่เพียงพอ (ต้องใช้ ฿${fee.toLocaleString('th-TH')} สำหรับ ${def.nameTh})`,
      };
    }

    // Deduct entry fee atomically
    if (fee > 0) {
      const feeTx = TransactionService.applyCashTransaction(
        state,
        player,
        -fee,
        'wheel',
        def.nameTh,
        `ค่าเข้าร่วมกิจกรรม ${def.nameTh}`,
        { idempotencyKey, requireSufficientFunds: true }
      );
      if (!feeTx.ok) return { ok: false, error: feeTx.error };
    } else if (idempotencyKey) {
      TransactionService.trackKey(state, idempotencyKey);
    }

    // Roll cryptographic outcome
    const pick = RNGService.pickWeightedOutcome(def.rewards, `${state.roomCode}:${prompt.id}:${def.kind}`);
    const reward = pick.selected;
    const bonuses = EconomyService.getCombinedPlayerBonuses(player);

    let cashDelta = 0;
    let styleCoinsDelta = reward.styleCoins || 0;
    let statusGranted = reward.statusGrant ? reward.statusGrant.type : null;
    let statusRounds = reward.statusGrant ? reward.statusGrant.rounds : 0;
    let finalLabel = reward.labelTh;

    if (reward.cashAmount > 0) {
      // Apply bounded Gold Earning bonus to cash rewards
      const boostedCash = Math.round(reward.cashAmount * bonuses.goldEarningMultiplier);
      cashDelta = boostedCash;
      TransactionService.applyCashTransaction(
        state,
        player,
        boostedCash,
        'wheel',
        def.nameTh,
        `รางวัลจาก ${def.nameTh}: ${reward.labelTh}`
      );
    }

    if (reward.kind === 'free_upgrade_or_stock') {
      const upgradeable = state.tiles.find(
        (t) => t.ownerId === player.id && t.tileType === 'property' && !t.isMortgaged && t.developmentLevel < 5
      );
      if (upgradeable) {
        upgradeable.developmentLevel += 1;
        upgradeable.history.unshift({
          round: state.round,
          event: `อัปเกรดฟรีจาก ${def.nameTh} สู่ระดับ ${upgradeable.developmentLevel}`,
          actor: player.name,
        });
        finalLabel = `อัปเกรดฟรี! ${upgradeable.name} สู่ระดับ ${upgradeable.developmentLevel}`;
      } else if (state.stocks.length > 0) {
        const stk = state.stocks[RNGService.randomIntInclusive(0, state.stocks.length - 1)];
        const grantShares = prompt.eventKind === 'stock_market_lucky' ? 40 : 25;
        const hold = player.holdings[stk.id] || { companyId: stk.id, shares: 0, avgBuyPrice: stk.price };
        hold.shares += grantShares;
        player.holdings[stk.id] = hold;
        finalLabel = `รับหุ้นฟรี ${stk.symbol} +${grantShares} หุ้น!`;
      }
    }

    if (reward.kind === 'vip_credit') {
      player.creditScore = Math.min(850, player.creditScore + 25);
    }
    if (reward.kind === 'fashion_coin') {
      player.creditScore = Math.min(850, player.creditScore + 12);
    }

    if (reward.statusGrant) {
      SpecialStatusService.applyStatus(
        player,
        reward.statusGrant.type,
        reward.statusGrant.rounds,
        reward.statusGrant.magnitudePct,
        def.nameTh
      );
    }

    prompt.resolved = true;
    state.pendingLuckyEvent = null;

    const record: LuckyEventResultRecord = {
      id: `lky_r_${uuidv4().slice(0, 8)}`,
      promptId: prompt.id,
      movementSequenceId: prompt.movementSequenceId,
      round: state.round,
      tileIndex: prompt.tileIndex,
      playerId: player.id,
      playerName: player.name,
      eventKind: def.kind,
      eventNameTh: def.nameTh,
      entryFeePaid: fee,
      rewardId: reward.id,
      rewardLabelTh: finalLabel,
      rewardDescriptionTh: reward.descriptionTh,
      cashDelta,
      styleCoinsDelta,
      statusGranted,
      statusRounds,
      isJackpot: Boolean(reward.isJackpot),
      rngAuditHash: pick.auditHash,
      timestamp: Date.now(),
    };

    RewardHistoryService.recordLuckyReward(state, record);
    player.animState = reward.isJackpot ? 'victory' : 'purchase';
    player.animUpdatedAt = Date.now();
    state.updatedAt = Date.now();

    return {
      ok: true,
      message: `${def.icon} ${player.name} ร่วมกิจกรรม ${def.nameTh} ได้รับ: ${finalLabel}`,
      result: record,
    };
  },

  skipPendingLuckyEvent(state: MatchState, playerId: string): LuckyActionResult {
    const prompt = state.pendingLuckyEvent;
    if (!prompt) return { ok: true, message: 'ปิดหน้าต่างกิจกรรมแล้ว' };
    if (prompt.playerId !== playerId) {
      return { ok: false, error: 'ไม่สามารถข้ามกิจกรรมของผู้เล่นอื่นได้' };
    }
    prompt.resolved = true;
    state.pendingLuckyEvent = null;
    state.updatedAt = Date.now();
    return { ok: true, message: `${prompt.playerName} ข้ามกิจกรรมเสี่ยงโชคในตานี้` };
  },
};
