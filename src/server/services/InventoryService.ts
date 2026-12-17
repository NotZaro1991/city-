import { v4 as uuidv4 } from 'uuid';
import {
  SPECIAL_AUCTION_ITEMS_22,
  type PlayerInventoryItem,
  type SpecialAuctionItemDef,
} from '../../shared/luckyAuctionCatalog.ts';
import type { MatchState, PlayerState } from '../../shared/types.ts';
import { SpecialStatusService } from './SpecialStatusService.ts';
import { TransactionService } from './TransactionService.ts';

/**
 * Server-Authoritative Inventory Service
 * Stores won Special Auction Items and activates their timed Special Statuses safely.
 */
export const InventoryService = {
  ensureInventory(player: PlayerState): PlayerInventoryItem[] {
    if (!Array.isArray(player.auctionInventory)) {
      player.auctionInventory = [];
    }
    return player.auctionInventory;
  },

  grantAuctionItem(
    state: MatchState,
    player: PlayerState,
    item: SpecialAuctionItemDef,
    paidPrice: number,
    autoActivate = true
  ): PlayerInventoryItem {
    const inv = this.ensureInventory(player);
    const entry: PlayerInventoryItem = {
      instanceId: `inv_${uuidv4().slice(0, 8)}`,
      itemId: item.id,
      nameTh: item.nameTh,
      nameEn: item.nameEn,
      rarity: item.rarity,
      icon: item.icon,
      statusType: item.statusType,
      magnitudePct: item.magnitudePct,
      durationRounds: item.durationRounds,
      acquiredRound: state.round,
      acquiredPrice: paidPrice,
      activated: false,
    };
    inv.unshift(entry);
    if (inv.length > 30) inv.length = 30;

    if (autoActivate) {
      this.activateInventoryItem(state, player, entry.instanceId);
    }
    return entry;
  },

  activateInventoryItem(
    state: MatchState,
    player: PlayerState,
    instanceId: string
  ): { ok: boolean; error?: string; message?: string } {
    const inv = this.ensureInventory(player);
    const itemEntry = inv.find((x) => x.instanceId === instanceId);
    if (!itemEntry) return { ok: false, error: 'ไม่พบไอเทมนี้ในคลังของคุณ' };
    if (itemEntry.activated) return { ok: false, error: 'ไอเทมนี้ถูกเปิดใช้งานไปแล้ว' };

    const def = SPECIAL_AUCTION_ITEMS_22.find((d) => d.id === itemEntry.itemId);
    itemEntry.activated = true;

    SpecialStatusService.applyStatus(
      player,
      itemEntry.statusType,
      itemEntry.durationRounds,
      itemEntry.magnitudePct,
      itemEntry.nameTh
    );

    if (def?.instantCashBonus && def.instantCashBonus > 0) {
      TransactionService.applyCashTransaction(
        state,
        player,
        def.instantCashBonus,
        'wheel',
        'หอประมูลพิเศษมหานคร',
        `โบนัสทันทีจากไอเทมประมูล: ${itemEntry.nameTh}`
      );
    }

    return {
      ok: true,
      message: `เปิดใช้งาน ${itemEntry.icon} ${itemEntry.nameTh} (${itemEntry.statusType} นาน ${itemEntry.durationRounds} รอบ) แล้ว!`,
    };
  },
};
