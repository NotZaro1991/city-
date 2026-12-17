// ==========================================
// 1. NeonUIManager — Theme Palette & Readability Helpers
// ==========================================
export const NEON_PALETTE = {
  cyan: '#00F5FF',
  electricBlue: '#176BFF',
  purple: '#A020F0',
  hotMagenta: '#FF28C8',
  goldenYellow: '#FFD700',
  darkBg: '#080B20',
  surface: '#0D1230',
} as const;

export type NeonRarityStyle = {
  labelTh: string;
  textColor: string;
  borderColor: string;
  bgClass: string;
};

export const RARITY_STYLES: Record<string, NeonRarityStyle> = {
  common: {
    labelTh: 'ทั่วไป',
    textColor: '#E2E8F0',
    borderColor: 'rgba(148, 163, 184, 0.55)',
    bgClass: 'bg-slate-800/80',
  },
  rare: {
    labelTh: 'หายาก',
    textColor: '#00F5FF',
    borderColor: 'rgba(0, 245, 255, 0.65)',
    bgClass: 'bg-cyan-950/70',
  },
  epic: {
    labelTh: 'เอปิค',
    textColor: '#E879F9',
    borderColor: 'rgba(160, 32, 240, 0.7)',
    bgClass: 'bg-purple-950/70',
  },
  legendary: {
    labelTh: 'ตำนาน',
    textColor: '#FFD700',
    borderColor: 'rgba(255, 215, 0, 0.78)',
    bgClass: 'bg-amber-950/70',
  },
  mythic: {
    labelTh: 'มิธธิค',
    textColor: '#FF28C8',
    borderColor: 'rgba(255, 40, 200, 0.85)',
    bgClass: 'bg-fuchsia-950/75',
  },
};

export class NeonUIManager {
  static getPalette() {
    return NEON_PALETTE;
  }

  static getRarityBadge(rarity: string): NeonRarityStyle {
    return RARITY_STYLES[rarity] || RARITY_STYLES.common;
  }

  static formatBaht(amount: number): string {
    return `฿${Math.round(amount).toLocaleString('th-TH')}`;
  }

  static formatCountdown(targetMs: number, nowMs: number): string {
    const diff = Math.max(0, targetMs - nowMs);
    if (diff <= 0) return 'สิ้นสุดแล้ว';
    const totalSec = Math.floor(diff / 1000);
    const days = Math.floor(totalSec / 86400);
    const hours = Math.floor((totalSec % 86400) / 3600);
    const mins = Math.floor((totalSec % 3600) / 60);
    const secs = totalSec % 60;
    const pad = (n: number) => String(n).padStart(2, '0');
    if (days > 0) {
      return `${days} วัน ${pad(hours)}:${pad(mins)}:${pad(secs)}`;
    }
    return `${pad(hours)}:${pad(mins)}:${pad(secs)}`;
  }
}
