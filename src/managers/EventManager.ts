import type { GameEventItem, PlayerNeonProfile } from '../shared/neonCatalog';

// ==========================================
// 3. EventManager — Timed Events, Countdown & Admin Schedule Controls
// ==========================================
export class EventManager {
  static getFeaturedEvent(events: GameEventItem[], now = Date.now()): GameEventItem | null {
    const live = events.filter((e) => e.active && e.startsAt <= now && e.endsAt >= now);
    if (live.length > 0) return live[0];
    const upcoming = events.filter((e) => e.active && e.startsAt > now);
    return upcoming[0] || events[0] || null;
  }

  static getEventStatus(evt: GameEventItem, now = Date.now()): 'live' | 'upcoming' | 'ended' | 'disabled' {
    if (!evt.active) return 'disabled';
    if (now < evt.startsAt) return 'upcoming';
    if (now > evt.endsAt) return 'ended';
    return 'live';
  }

  static async joinEvent(
    playerKey: string,
    eventId: string
  ): Promise<{
    ok: boolean;
    error?: string;
    message?: string;
    event?: GameEventItem;
    profile?: PlayerNeonProfile;
  }> {
    const res = await fetch(`/api/events/${encodeURIComponent(eventId)}/join`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ playerKey }),
    });
    return res.json();
  }

  static async adminCreateEvent(
    adminEmail: string,
    payload: {
      titleTh: string;
      subtitleTh: string;
      descriptionTh: string;
      bonusSpinsReward: number;
      bonusExpReward: number;
      bonusCoinsReward: number;
      accentColor: string;
      startsAt: number;
      endsAt: number;
    }
  ): Promise<{ ok: boolean; error?: string; event?: GameEventItem }> {
    const res = await fetch('/api/admin/events', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-admin-email': adminEmail,
      },
      body: JSON.stringify(payload),
    });
    return res.json();
  }

  static async adminUpdateEvent(
    adminEmail: string,
    eventId: string,
    patch: { active?: boolean; startsAt?: number; endsAt?: number; titleTh?: string; subtitleTh?: string }
  ): Promise<{ ok: boolean; error?: string; event?: GameEventItem }> {
    const res = await fetch(`/api/admin/events/${encodeURIComponent(eventId)}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        'x-admin-email': adminEmail,
      },
      body: JSON.stringify(patch),
    });
    return res.json();
  }

  static async adminDeleteEvent(
    adminEmail: string,
    eventId: string
  ): Promise<{ ok: boolean; error?: string }> {
    const res = await fetch(`/api/admin/events/${encodeURIComponent(eventId)}`, {
      method: 'DELETE',
      headers: { 'x-admin-email': adminEmail },
    });
    return res.json();
  }
}
