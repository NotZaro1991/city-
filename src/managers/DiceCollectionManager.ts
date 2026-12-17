import { renderDiceThumbnailDataUrl } from '../lib/diceModels3D';
import {
  DEFAULT_UNLOCKED_DICE,
  DICE_BY_ID,
  DICE_CATALOG,
  isValidDiceId,
  type DiceModelDef,
  type DiceSkinId,
  type PlayerNeonProfile,
} from '../shared/neonCatalog';

// ==========================================
// 6. DiceCollectionManager — 15 3D Dice Models, Persistence & Server Unlock/Equip
// ==========================================
const LOCAL_EQUIPPED_DICE_KEY = 'bto_equipped_dice_v1';

export class DiceCollectionManager {
  static getAllDice(): DiceModelDef[] {
    return DICE_CATALOG;
  }

  static getDiceById(id: string | undefined): DiceModelDef {
    if (id && isValidDiceId(id)) return DICE_BY_ID[id];
    return DICE_BY_ID.classic_white;
  }

  static getLocalEquippedDiceId(): DiceSkinId {
    try {
      const saved = localStorage.getItem(LOCAL_EQUIPPED_DICE_KEY);
      if (saved && isValidDiceId(saved)) return saved;
    } catch {
      // ignore
    }
    return 'classic_white';
  }

  static saveLocalEquippedDiceId(diceId: DiceSkinId): void {
    try {
      localStorage.setItem(LOCAL_EQUIPPED_DICE_KEY, diceId);
    } catch {
      // ignore
    }
  }

  static isUnlocked(diceId: DiceSkinId, unlockedIds?: string[]): boolean {
    if (DEFAULT_UNLOCKED_DICE.includes(diceId)) return true;
    return Array.isArray(unlockedIds) ? unlockedIds.includes(diceId) : false;
  }

  static getThumbnailUrl(diceId: DiceSkinId): string {
    return renderDiceThumbnailDataUrl(diceId);
  }

  static preloadAllThumbnails(): Record<DiceSkinId, string> {
    const out = {} as Record<DiceSkinId, string>;
    for (const d of DICE_CATALOG) {
      out[d.id] = renderDiceThumbnailDataUrl(d.id);
    }
    return out;
  }

  static async equipDice(
    playerKey: string,
    diceId: DiceSkinId
  ): Promise<{ ok: boolean; error?: string; profile?: PlayerNeonProfile }> {
    const res = await fetch('/api/dice/equip', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ playerKey, diceId }),
    });
    const data = await res.json();
    if (data.ok) {
      this.saveLocalEquippedDiceId(diceId);
    }
    return data;
  }

  static async unlockDice(
    playerKey: string,
    diceId: DiceSkinId
  ): Promise<{ ok: boolean; error?: string; message?: string; profile?: PlayerNeonProfile }> {
    const res = await fetch('/api/dice/unlock', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ playerKey, diceId }),
    });
    const data = await res.json();
    if (data.ok) {
      this.saveLocalEquippedDiceId(diceId);
    }
    return data;
  }
}
