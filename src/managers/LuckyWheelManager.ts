import {
  LUCKY_WHEEL_SEGMENTS,
  type DiceSkinId,
  type LuckyWheelSegmentDef,
  type NeonHubStateResponse,
  type NeonRewardRecord,
  type PlayerNeonProfile,
} from '../shared/neonCatalog';

// ==========================================
// 4. LuckyWheelManager — Server-Authoritative Spin, Cooldown & Target Angle
// ==========================================
export interface WheelSpinResponse {
  ok: boolean;
  error?: string;
  cooldownRemainingMs?: number;
  segment?: LuckyWheelSegmentDef;
  rewardRecord?: NeonRewardRecord;
  unlockedDiceId?: DiceSkinId;
  creditedToMatch?: boolean;
  profile?: PlayerNeonProfile;
  serverNow?: number;
}

export class LuckyWheelManager {
  static getSegments(): LuckyWheelSegmentDef[] {
    return LUCKY_WHEEL_SEGMENTS;
  }

  static async fetchHubState(
    playerKey: string,
    adminEmail?: string | null
  ): Promise<NeonHubStateResponse> {
    const qs = new URLSearchParams({ playerKey });
    const headers: Record<string, string> = {};
    if (adminEmail) {
      qs.set('includeAll', '1');
      headers['x-admin-email'] = adminEmail;
    }
    const res = await fetch(`/api/neon/hub?${qs.toString()}`, { headers });
    if (!res.ok) {
      throw new Error('ไม่สามารถโหลดข้อมูล Neon Hub ได้');
    }
    return res.json();
  }

  static async requestAuthoritativeSpin(params: {
    playerKey: string;
    roomCode?: string | null;
    playerId?: string | null;
  }): Promise<WheelSpinResponse> {
    const res = await fetch('/api/lucky-wheel/spin', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        playerKey: params.playerKey,
        roomCode: params.roomCode || undefined,
        playerId: params.playerId || undefined,
      }),
    });
    return res.json();
  }

  /**
   * Computes smooth cumulative rotation (degrees) so the top pointer (12 o'clock)
   * lands cleanly inside the server-selected segment index.
   */
  static computeLandingRotationDeg(currentDeg: number, segmentIndex: number, extraSpins = 6): number {
    const count = LUCKY_WHEEL_SEGMENTS.length;
    const sliceDeg = 360 / count;
    // Segment i center starts at (i * sliceDeg + sliceDeg / 2) clockwise from 12 o'clock.
    // Rotating the wheel clockwise by R moves that center to ((center + R) mod 360).
    // We want (center + R) ≡ 0 (mod 360), so targetMod = (360 - center) mod 360.
    const segmentCenter = segmentIndex * sliceDeg + sliceDeg * 0.5;
    const jitter = (Math.random() - 0.5) * (sliceDeg * 0.42);
    const targetMod = (360 - ((segmentCenter + jitter + 360) % 360)) % 360;
    const currentMod = ((currentDeg % 360) + 360) % 360;
    const deltaMod = (targetMod - currentMod + 360) % 360;
    return currentDeg + extraSpins * 360 + deltaMod;
  }

  static getCooldownRemainingMs(profile: PlayerNeonProfile | null, cooldownMs: number, now = Date.now()): number {
    if (!profile || !profile.lastSpinAt) return 0;
    return Math.max(0, profile.lastSpinAt + cooldownMs - now);
  }

  static getTotalAvailableSpins(profile: PlayerNeonProfile | null, dailyFreeLimit: number): number {
    if (!profile) return dailyFreeLimit;
    const freeLeft = Math.max(0, dailyFreeLimit - profile.dailySpinsUsed);
    return freeLeft + Math.max(0, profile.bonusSpinTickets);
  }
}
