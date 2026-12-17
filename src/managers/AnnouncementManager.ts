import type { AnnouncementCtaAction, AnnouncementItem } from '../shared/neonCatalog';

// ==========================================
// 2. AnnouncementManager — Popup, Scrolling Ticker & Admin CRUD
// ==========================================
const DISMISSED_KEY = 'bto_neon_dismissed_announcements_v1';

export class AnnouncementManager {
  static getDismissedIds(): string[] {
    try {
      const raw = localStorage.getItem(DISMISSED_KEY);
      if (!raw) return [];
      const arr = JSON.parse(raw);
      return Array.isArray(arr) ? arr.map(String) : [];
    } catch {
      return [];
    }
  }

  static markDismissed(announcementId: string): void {
    try {
      const existing = this.getDismissedIds();
      if (!existing.includes(announcementId)) {
        localStorage.setItem(DISMISSED_KEY, JSON.stringify([...existing, announcementId].slice(-30)));
      }
    } catch {
      // Ignore storage quota errors
    }
  }

  static getPrimaryPopup(announcements: AnnouncementItem[], now = Date.now()): AnnouncementItem | null {
    const dismissed = new Set(this.getDismissedIds());
    const active = announcements.filter(
      (a) => a.active && a.startsAt <= now && a.endsAt >= now
    );
    return active.find((a) => !dismissed.has(a.id)) || active[0] || null;
  }

  static getTickerLines(announcements: AnnouncementItem[], now = Date.now()): string[] {
    const live = announcements.filter((a) => a.active && a.startsAt <= now && a.endsAt >= now);
    if (live.length === 0) {
      return ['ยินดีต้อนรับสู่ Business Tycoon Online โฉมใหม่ Futuristic Neon Gaming!'];
    }
    return live.map((a) => `[${a.badgeTh}] ${a.titleTh} — ${a.subtitleTh}`);
  }

  static async adminCreate(
    adminEmail: string,
    payload: {
      titleTh: string;
      subtitleTh: string;
      bodyTh: string;
      badgeTh: string;
      ctaLabelTh: string;
      ctaAction: AnnouncementCtaAction;
      accentColor: string;
      startsAt: number;
      endsAt: number;
    }
  ): Promise<{ ok: boolean; error?: string; announcement?: AnnouncementItem }> {
    const res = await fetch('/api/admin/announcements', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-admin-email': adminEmail,
      },
      body: JSON.stringify(payload),
    });
    return res.json();
  }

  static async adminToggle(
    adminEmail: string,
    id: string,
    active: boolean
  ): Promise<{ ok: boolean; error?: string }> {
    const res = await fetch(`/api/admin/announcements/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        'x-admin-email': adminEmail,
      },
      body: JSON.stringify({ active }),
    });
    return res.json();
  }

  static async adminDelete(
    adminEmail: string,
    id: string
  ): Promise<{ ok: boolean; error?: string }> {
    const res = await fetch(`/api/admin/announcements/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      headers: { 'x-admin-email': adminEmail },
    });
    return res.json();
  }
}
