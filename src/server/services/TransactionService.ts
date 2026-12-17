import { v4 as uuidv4 } from 'uuid';
import type { LedgerEntry, MatchState, PlayerState } from '../../shared/types.ts';

export interface AtomicTxResult {
  ok: boolean;
  error?: string;
  ledgerId?: string;
}

/**
 * Server-Authoritative Transaction & Escrow Service
 * Handles atomic balance validation, idempotency, escrow locking, refunds, and ledger auditing.
 */
export const TransactionService = {
  isDuplicateKey(state: MatchState, idempotencyKey?: string): boolean {
    if (!idempotencyKey) return false;
    return state.processedIdempotencyKeys.includes(idempotencyKey);
  },

  trackKey(state: MatchState, idempotencyKey?: string): void {
    if (!idempotencyKey) return;
    if (!state.processedIdempotencyKeys.includes(idempotencyKey)) {
      state.processedIdempotencyKeys.push(idempotencyKey);
      if (state.processedIdempotencyKeys.length > 400) {
        state.processedIdempotencyKeys.splice(0, state.processedIdempotencyKeys.length - 400);
      }
    }
  },

  /** Strict balance check before spending or locking funds */
  hasAvailableCash(player: PlayerState, requiredAmount: number): boolean {
    const req = Math.max(0, Math.round(requiredAmount));
    return Number.isFinite(player.cash) && player.cash >= req;
  },

  /** Atomic cash credit/debit with ledger entry and optional balance floor enforcement */
  applyCashTransaction(
    state: MatchState,
    player: PlayerState,
    delta: number,
    type: LedgerEntry['type'],
    counterparty: string,
    description: string,
    options?: { idempotencyKey?: string; requireSufficientFunds?: boolean }
  ): AtomicTxResult {
    const key = options?.idempotencyKey;
    if (this.isDuplicateKey(state, key)) {
      return { ok: false, error: 'คำสั่งธุรกรรมซ้ำซ้อน ระบบปฏิเสธเพื่อป้องกันการหักเงินซ้ำ' };
    }

    const rounded = Math.round(delta);
    if (!Number.isFinite(rounded)) {
      return { ok: false, error: 'จำนวนเงินธุรกรรมไม่ถูกต้อง' };
    }
    if (options?.requireSufficientFunds && rounded < 0 && player.cash < Math.abs(rounded)) {
      return { ok: false, error: 'ยอดเงินสดคงเหลือไม่เพียงพอสำหรับธุรกรรมนี้' };
    }

    this.trackKey(state, key);
    player.cash += rounded;

    const ledgerId = `tx_${uuidv4().slice(0, 8)}`;
    const entry: LedgerEntry = {
      id: ledgerId,
      timestamp: Date.now(),
      round: state.round,
      playerId: player.id,
      playerName: player.name,
      counterparty,
      type,
      amount: rounded,
      balanceAfter: player.cash,
      description,
      idempotencyKey: key || ledgerId,
    };
    state.ledger.unshift(entry);
    if (state.ledger.length > 350) state.ledger.length = 350;

    return { ok: true, ledgerId };
  },

  /** Lock escrow cash immediately when confirming a sealed auction bid (prevents double spending) */
  lockEscrow(
    state: MatchState,
    player: PlayerState,
    amount: number,
    reason: string,
    idempotencyKey?: string
  ): AtomicTxResult {
    const cleanAmt = Math.round(amount);
    if (cleanAmt <= 0) return { ok: false, error: 'จำนวนเงินล็อกประมูลต้องมากกว่า 0' };
    if (!this.hasAvailableCash(player, cleanAmt)) {
      return { ok: false, error: 'ยอดเงินสดคงเหลือไม่เพียงพอสำหรับราคาประมูลนี้' };
    }

    const res = this.applyCashTransaction(
      state,
      player,
      -cleanAmt,
      'auction',
      'บัญชีเอสโครว์หอประมูล',
      `ล็อกเงินประมูล ${reason} (฿${cleanAmt.toLocaleString('th-TH')})`,
      { idempotencyKey, requireSufficientFunds: true }
    );
    if (!res.ok) return res;

    player.escrowLockedCash = Math.max(0, (player.escrowLockedCash || 0) + cleanAmt);
    return res;
  },

  /** Refund locked escrow back to losing/cancelled bidder */
  refundEscrow(
    state: MatchState,
    player: PlayerState,
    amount: number,
    reason: string
  ): AtomicTxResult {
    const cleanAmt = Math.max(0, Math.round(amount));
    if (cleanAmt <= 0) return { ok: true };

    player.escrowLockedCash = Math.max(0, (player.escrowLockedCash || 0) - cleanAmt);
    return this.applyCashTransaction(
      state,
      player,
      cleanAmt,
      'auction',
      'บัญชีเอสโครว์หอประมูล',
      `คืนเงินประมูลที่ล็อกไว้ (${reason})`
    );
  },

  /** Settle escrow for the auction winner (cash already deducted during lockEscrow) */
  consumeWinnerEscrow(player: PlayerState, amount: number): void {
    const cleanAmt = Math.max(0, Math.round(amount));
    player.escrowLockedCash = Math.max(0, (player.escrowLockedCash || 0) - cleanAmt);
  },
};
