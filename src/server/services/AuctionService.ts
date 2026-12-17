import { v4 as uuidv4 } from 'uuid';
import {
  DYNAMIC_AUCTION_DURATION_MS,
  DYNAMIC_AUCTION_INTERVAL_ROUNDS,
  DYNAMIC_AUCTION_MAX_BID,
  DYNAMIC_AUCTION_MIN_BID,
  SPECIAL_AUCTION_ITEMS_22,
  type DynamicSealedAuctionState,
  type SealedBidEntry,
} from '../../shared/luckyAuctionCatalog.ts';
import type { MatchState } from '../../shared/types.ts';
import { AuctionBotAI } from './AuctionBotAI.ts';
import { InventoryService } from './InventoryService.ts';
import { RewardHistoryService } from './RewardHistoryService.ts';
import { RNGService } from './RNGService.ts';
import { TransactionService } from './TransactionService.ts';
import { FinancialEngine } from './financial/FinancialEngine.ts';

export interface AuctionOpResult {
  ok: boolean;
  error?: string;
  message?: string;
}

/**
 * Server-Authoritative Dynamic Sealed-Bid Auction Service
 * - Automatically opens every 5 rounds without leaving the 3D board.
 * - Supports multiple human players & multiple AI BOTs under identical rules.
 * - Bids range ฿1 .. ฿500,000, immediately locked in escrow upon confirm.
 * - Rival bids remain strictly masked (`null`) in viewer-sanitized snapshots until simultaneous reveal.
 * - Highest bidder wins; all losers or cancelled auctions receive 100% automatic escrow refund.
 */
export const AuctionService = {
  /** Check and automatically launch a Dynamic Auction every 5 rounds (e.g., Round 5, 10, 15...) */
  maybeTriggerPeriodicAuction(state: MatchState): boolean {
    if (state.phase !== 'playing') return false;
    if (state.dynamicAuction && state.dynamicAuction.status === 'bidding') return false;
    if (state.round < DYNAMIC_AUCTION_INTERVAL_ROUNDS) return false;
    if (state.round % DYNAMIC_AUCTION_INTERVAL_ROUNDS !== 0) return false;
    if ((state.lastDynamicAuctionRound || 0) >= state.round) return false;

    const solvent = state.players.filter((p) => !p.isBankrupt);
    if (solvent.length < 2) return false;

    return this.openDynamicAuction(state);
  },

  /** Open a new sealed-bid auction with a cryptographically selected special item from the 22-item pool */
  openDynamicAuction(state: MatchState): boolean {
    const solvent = state.players.filter((p) => !p.isBankrupt);
    if (solvent.length < 1) return false;

    // Pick a high-interest item using server RNG
    const recentIds = new Set((state.dynamicAuctionHistory || []).slice(0, 5).map((h) => h.itemId));
    const pool = SPECIAL_AUCTION_ITEMS_22.filter((it) => !recentIds.has(it.id));
    const finalPool = pool.length > 0 ? pool : SPECIAL_AUCTION_ITEMS_22;
    const item = finalPool[RNGService.randomIntInclusive(0, finalPool.length - 1)];

    let botIdx = 0;
    const participants: SealedBidEntry[] = solvent.map((p) => ({
      playerId: p.id,
      playerName: p.name,
      playerColor: p.color,
      isAI: p.isAI,
      botPersonality: p.isAI ? AuctionBotAI.assignPersonality(botIdx++) : undefined,
      submitted: false,
      passed: false,
      bidAmount: null,
      lockedEscrow: 0,
      submittedAt: null,
    }));

    const now = Date.now();
    const auctionId = `dauc_${uuidv4().slice(0, 8)}`;
    const auction: DynamicSealedAuctionState = {
      id: auctionId,
      triggerRound: state.round,
      item,
      status: 'bidding',
      startedAt: now,
      endsAt: now + DYNAMIC_AUCTION_DURATION_MS,
      revealEndsAt: null,
      participants,
      winnerId: null,
      winnerName: null,
      winningBid: 0,
      refundSummary: [],
      auditHash: RNGService.createAuditHash(`${state.roomCode}|${auctionId}|${item.id}|${now}`),
    };

    state.dynamicAuction = auction;
    state.lastDynamicAuctionRound = state.round;
    state.updatedAt = now;
    return true;
  },

  /** Submit & escrow-lock a player's sealed bid (1 .. 500,000) */
  submitSealedBid(
    state: MatchState,
    playerId: string,
    rawAmount: number,
    idempotencyKey?: string
  ): AuctionOpResult {
    const auction = state.dynamicAuction;
    if (!auction || auction.status !== 'bidding') {
      return { ok: false, error: 'ขณะนี้ไม่มีรอบประมูลไอเทมพิเศษที่เปิดรับราคาอยู่' };
    }
    if (TransactionService.isDuplicateKey(state, idempotencyKey)) {
      return { ok: false, error: 'ข้ามคำสั่งเสนอราคาประมูลซ้ำซ้อน' };
    }

    const entry = auction.participants.find((p) => p.playerId === playerId);
    if (!entry) return { ok: false, error: 'คุณไม่ได้อยู่ในรายชื่อผู้มีสิทธิ์ประมูลรอบนี้' };
    if (entry.submitted) return { ok: false, error: 'คุณได้ยืนยันราคาประมูลในรอบนี้ไปแล้ว (ไม่สามารถเปลี่ยนราคาได้)' };

    const player = state.players.find((p) => p.id === playerId);
    if (!player || player.isBankrupt) return { ok: false, error: 'ผู้เล่นไม่อยู่ในสถานะปกติ' };

    const bidAmount = Math.floor(Number(rawAmount));
    if (!Number.isFinite(bidAmount) || bidAmount < DYNAMIC_AUCTION_MIN_BID || bidAmount > DYNAMIC_AUCTION_MAX_BID) {
      return {
        ok: false,
        error: `ราคาประมูลต้องอยู่ระหว่าง ฿${DYNAMIC_AUCTION_MIN_BID.toLocaleString('th-TH')} ถึง ฿${DYNAMIC_AUCTION_MAX_BID.toLocaleString('th-TH')}`,
      };
    }
    if (!TransactionService.hasAvailableCash(player, bidAmount)) {
      return {
        ok: false,
        error: `ยอดเงินสดคงเหลือไม่พอ (มี ฿${player.cash.toLocaleString('th-TH')}, เสนอ ฿${bidAmount.toLocaleString('th-TH')})`,
      };
    }

    // Lock cash in escrow immediately to prevent double-spending!
    const lockRes = TransactionService.lockEscrow(
      state,
      player,
      bidAmount,
      auction.item.nameTh,
      idempotencyKey
    );
    if (!lockRes.ok) return { ok: false, error: lockRes.error };

    entry.submitted = true;
    entry.passed = false;
    entry.bidAmount = bidAmount;
    entry.lockedEscrow = bidAmount;
    entry.submittedAt = Date.now();
    FinancialEngine.syncPlayerNetWorth(state, player);
    state.updatedAt = Date.now();

    // Check if everyone has now submitted
    if (auction.participants.every((p) => p.submitted)) {
      this.revealAndSettle(state);
    }

    return {
      ok: true,
      message: `${player.name} ยืนยันราคาประมูลลับเรียบร้อยแล้ว (ล็อกเงินประกันแล้ว)`,
    };
  },

  /** Participant opts out / passes this auction round */
  passAuction(state: MatchState, playerId: string, idempotencyKey?: string): AuctionOpResult {
    const auction = state.dynamicAuction;
    if (!auction || auction.status !== 'bidding') {
      return { ok: false, error: 'ไม่มีรอบประมูลที่กำลังเปิดอยู่' };
    }
    if (TransactionService.isDuplicateKey(state, idempotencyKey)) {
      return { ok: false, error: 'คำสั่งซ้ำซ้อน' };
    }

    const entry = auction.participants.find((p) => p.playerId === playerId);
    if (!entry) return { ok: false, error: 'ไม่พบรายชื่อผู้เข้าร่วม' };
    if (entry.submitted) return { ok: false, error: 'คุณได้ยืนยันสิทธิ์ในรอบนี้ไปแล้ว' };

    TransactionService.trackKey(state, idempotencyKey);
    entry.submitted = true;
    entry.passed = true;
    entry.bidAmount = 0;
    entry.lockedEscrow = 0;
    entry.submittedAt = Date.now();
    state.updatedAt = Date.now();

    if (auction.participants.every((p) => p.submitted)) {
      this.revealAndSettle(state);
    }
    return { ok: true, message: `${entry.playerName} ขอผ่านการประมูลรอบนี้` };
  },

  /** Server tick: lets AI BOTs submit independent sealed bids and enforces auction countdown timeout */
  tickAuction(state: MatchState, now: number): boolean {
    const auction = state.dynamicAuction;
    if (!auction) return false;

    if (auction.status === 'bidding') {
      let changed = false;

      // Let 1 pending AI bot submit per tick (after 1.8s natural thinking delay)
      if (now - auction.startedAt >= 1800) {
        const pendingBot = auction.participants.find((p) => p.isAI && !p.submitted);
        if (pendingBot) {
          const botPlayer = state.players.find((x) => x.id === pendingBot.playerId);
          if (botPlayer && !botPlayer.isBankrupt) {
            const bid = AuctionBotAI.decideSealedBid(
              state,
              botPlayer,
              auction.item,
              pendingBot.botPersonality || 'value_analyst'
            );
            if (bid >= DYNAMIC_AUCTION_MIN_BID && TransactionService.hasAvailableCash(botPlayer, bid)) {
              this.submitSealedBid(state, botPlayer.id, bid, `bot_bid_${auction.id}_${botPlayer.id}`);
            } else {
              this.passAuction(state, botPlayer.id, `bot_pass_${auction.id}_${botPlayer.id}`);
            }
            changed = true;
          } else {
            this.passAuction(state, pendingBot.playerId, `bot_pass_${auction.id}_${pendingBot.playerId}`);
            changed = true;
          }
        }
      }

      // Timeout enforcement (handles unresponsive humans or bots cleanly)
      if (auction.status === 'bidding' && now >= auction.endsAt) {
        for (const p of auction.participants) {
          if (!p.submitted) {
            p.submitted = true;
            p.passed = true;
            p.bidAmount = 0;
            p.lockedEscrow = 0;
            p.submittedAt = now;
          }
        }
        this.revealAndSettle(state);
        changed = true;
      }

      return changed;
    }

    // Auto-clear revealed banner after display window so board stays clean
    if (auction.status === 'revealed' && auction.revealEndsAt && now >= auction.revealEndsAt) {
      state.dynamicAuction = null;
      state.updatedAt = now;
      return true;
    }

    return false;
  },

  /** Simultaneously reveal all sealed bids, award item to highest bidder, and refund all losing escrows */
  revealAndSettle(state: MatchState): AuctionOpResult {
    const auction = state.dynamicAuction;
    if (!auction || auction.status !== 'bidding') {
      return { ok: false, error: 'การประมูลนี้ถูกสรุปผลไปแล้ว' };
    }

    const validBids = auction.participants
      .filter((p) => {
        if (p.passed || (p.bidAmount || 0) <= 0 || p.lockedEscrow <= 0) return false;
        const candidate = state.players.find((x) => x.id === p.playerId);
        return Boolean(candidate && !candidate.isBankrupt);
      })
      .sort((a, b) => {
        if ((b.bidAmount || 0) !== (a.bidAmount || 0)) return (b.bidAmount || 0) - (a.bidAmount || 0);
        return (a.submittedAt || 0) - (b.submittedAt || 0); // Tie-breaker: earliest sealed confirmation wins
      });

    const winnerEntry = validBids[0] || null;
    const refunds: { playerId: string; playerName: string; refundedAmount: number }[] = [];

    if (winnerEntry) {
      const winnerPlayer = state.players.find((p) => p.id === winnerEntry.playerId);
      if (winnerPlayer && !winnerPlayer.isBankrupt) {
        const winAmt = winnerEntry.lockedEscrow;
        TransactionService.consumeWinnerEscrow(winnerPlayer, winAmt);
        InventoryService.grantAuctionItem(state, winnerPlayer, auction.item, winAmt, true);
        FinancialEngine.syncPlayerNetWorth(state, winnerPlayer);
        winnerPlayer.animState = 'victory';
        winnerPlayer.animUpdatedAt = Date.now();
        auction.winnerId = winnerPlayer.id;
        auction.winnerName = winnerPlayer.name;
        auction.winningBid = winAmt;
      }
    }

    // Refund EVERY non-winning participant's locked escrow 100%
    for (const p of auction.participants) {
      if (p.lockedEscrow > 0 && p.playerId !== auction.winnerId) {
        const target = state.players.find((x) => x.id === p.playerId);
        if (target) {
          TransactionService.refundEscrow(state, target, p.lockedEscrow, auction.item.nameTh);
          FinancialEngine.syncPlayerNetWorth(state, target);
          refunds.push({
            playerId: target.id,
            playerName: target.name,
            refundedAmount: p.lockedEscrow,
          });
        }
        p.lockedEscrow = 0;
      }
    }

    auction.refundSummary = refunds;
    auction.status = 'revealed';
    auction.revealEndsAt = Date.now() + 12_000;
    state.updatedAt = Date.now();

    RewardHistoryService.recordDynamicAuction(state, {
      id: auction.id,
      round: state.round,
      itemId: auction.item.id,
      itemNameTh: auction.item.nameTh,
      itemIcon: auction.item.icon,
      winnerId: auction.winnerId,
      winnerName: auction.winnerName,
      winningBid: auction.winningBid,
      participantCount: validBids.length,
      timestamp: Date.now(),
    });

    return {
      ok: true,
      message: auction.winnerName
        ? `ปิดประมูล! ${auction.winnerName} ชนะ ${auction.item.icon} ${auction.item.nameTh} ที่ราคา ฿${auction.winningBid.toLocaleString('th-TH')}`
        : `ปิดประมูล ${auction.item.nameTh} — ไม่มีผู้เสนอราคา`,
    };
  },

  /** Cancel an active auction safely and refund 100% of all locked escrows */
  cancelAndRefundAll(state: MatchState): void {
    const auction = state.dynamicAuction;
    if (!auction || auction.status !== 'bidding') return;
    for (const p of auction.participants) {
      if (p.lockedEscrow > 0) {
        const target = state.players.find((x) => x.id === p.playerId);
        if (target) {
          TransactionService.refundEscrow(state, target, p.lockedEscrow, `ยกเลิกประมูล ${auction.item.nameTh}`);
          FinancialEngine.syncPlayerNetWorth(state, target);
        }
        p.lockedEscrow = 0;
      }
    }
    auction.status = 'cancelled';
    state.dynamicAuction = null;
  },

  /**
   * CRITICAL SECURITY MASK:
   * Before broadcasting MatchState to a specific WebSocket client, hide ALL other players' sealed bid amounts!
   * Only the viewer's own bid is visible to them while `status === 'bidding'`.
   */
  sanitizeStateForViewer(state: MatchState, viewerPlayerId?: string): MatchState {
    const auction = state.dynamicAuction;
    if (!auction || auction.status !== 'bidding') {
      return state;
    }

    return {
      ...state,
      dynamicAuction: {
        ...auction,
        participants: auction.participants.map((p) => {
          const isSelf = Boolean(viewerPlayerId && p.playerId === viewerPlayerId);
          return {
            ...p,
            bidAmount: isSelf ? p.bidAmount : null,
            lockedEscrow: isSelf ? p.lockedEscrow : 0,
          };
        }),
      },
    };
  },
};
