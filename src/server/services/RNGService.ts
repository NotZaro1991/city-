import crypto from 'crypto';

export interface WeightedEntry {
  id: string;
  weightPct: number;
}

export interface RNGPickResult<T extends WeightedEntry> {
  selected: T;
  rollBasisPoints: number; // 0..9999 (0.00% .. 99.99%)
  auditHash: string;
  nonce: string;
}

/**
 * Server-Authoritative Cryptographic RNG Service
 * Uses Node.js `crypto.randomInt` / `crypto.randomBytes` — never client Math.random().
 */
export const RNGService = {
  /** Cryptographic integer in [min, max] inclusive */
  randomIntInclusive(min: number, max: number): number {
    if (max <= min) return min;
    return crypto.randomInt(min, max + 1);
  },

  /** Cryptographic float in [0, 1) */
  randomFloat(): number {
    return crypto.randomInt(0, 1_000_000) / 1_000_000;
  },

  /** Cryptographic hex token */
  generateNonce(byteLen = 12): string {
    return crypto.randomBytes(byteLen).toString('hex');
  },

  /** SHA-256 verification hash for transaction/RNG auditing */
  createAuditHash(payload: string): string {
    return crypto.createHash('sha256').update(payload).digest('hex').slice(0, 16);
  },

  /** Strict validation that reward table probabilities sum to exactly 100% */
  verifyWeightTableSum100<T extends WeightedEntry>(entries: readonly T[]): { ok: boolean; sum: number } {
    const sum = entries.reduce((acc, e) => acc + Number(e.weightPct || 0), 0);
    const rounded = Math.round(sum * 100) / 100;
    return { ok: rounded === 100, sum: rounded };
  },

  /** Pick a single weighted outcome using cryptographic basis points (0..9999) */
  pickWeightedOutcome<T extends WeightedEntry>(entries: readonly T[], contextTag: string): RNGPickResult<T> {
    const check = this.verifyWeightTableSum100(entries);
    if (!check.ok || entries.length === 0) {
      throw new Error(`Invalid RNG probability table for ${contextTag}: total weight = ${check.sum}% (must be 100%)`);
    }

    const rollBp = crypto.randomInt(0, 10_000); // 0..9999
    let cursor = 0;
    let selected = entries[entries.length - 1];
    for (const entry of entries) {
      cursor += Math.round(entry.weightPct * 100);
      if (rollBp < cursor) {
        selected = entry;
        break;
      }
    }

    const nonce = this.generateNonce(8);
    const auditHash = this.createAuditHash(`${contextTag}|${selected.id}|${rollBp}|${nonce}|${Date.now()}`);
    return { selected, rollBasisPoints: rollBp, auditHash, nonce };
  },

  /** Roll fair 2d6 with optional bounded competitive double-probability modifier (+0%..+30% relative) */
  rollTwoDice(relativeDoubleBonusPct = 0): [number, number] {
    const clampedBonus = Math.max(0, Math.min(30, relativeDoubleBonusPct));
    // Base double probability is 1/6 = 16.6667%. Relative +30% raises it to at most 21.6667%.
    const targetDoubleProb = (1 / 6) * (1 + clampedBonus / 100);
    const rollDoubleCheck = this.randomFloat();

    if (clampedBonus > 0 && rollDoubleCheck < targetDoubleProb) {
      const face = this.randomIntInclusive(1, 6);
      return [face, face];
    }

    if (clampedBonus > 0) {
      // Ensure non-double distribution remains fair across the remaining 30 pairs
      const d1 = this.randomIntInclusive(1, 6);
      const offset = this.randomIntInclusive(1, 5);
      const d2 = ((d1 - 1 + offset) % 6) + 1;
      return [d1, d2];
    }

    return [this.randomIntInclusive(1, 6), this.randomIntInclusive(1, 6)];
  },
};
