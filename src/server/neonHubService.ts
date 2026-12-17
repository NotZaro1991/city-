import {
  DEFAULT_UNLOCKED_DICE,
  DICE_BY_ID,
  DICE_CATALOG,
  isValidDiceId,
  LUCKY_WHEEL_SEGMENTS,
  type AnnouncementCtaAction,
  type AnnouncementItem,
  type DiceSkinId,
  type GameEventItem,
  type LuckyWheelSegmentDef,
  type NeonHubStateResponse,
  type NeonRewardRecord,
  type PlayerNeonProfile,
} from '../shared/neonCatalog.ts';
import type { MatchState } from '../shared/types.ts';
import { env } from 'cloudflare:workers';

export const WHEEL_COOLDOWN_MS = 30_000; // 30s anti-spam cooldown enforced on server
export const DAILY_FREE_SPINS_LIMIT = 3;

// ---------------------------------------------------------------------------
// Web Crypto helpers (Workers has no node:crypto)
// ---------------------------------------------------------------------------

function randomHex(bytes: number): string {
  const buf = new Uint8Array(bytes);
  crypto.getRandomValues(buf);
  return Array.from(buf, (b) => b.toString(16).padStart(2, '0')).join('');
}

/** Unbiased cryptographically-secure integer in [0, maxExclusive) */
function randomInt(maxExclusive: number): number {
  if (maxExclusive <= 0) return 0;
  const limit = Math.floor(0x100000000 / maxExclusive) * maxExclusive;
  const buf = new Uint32Array(1);
  let v = 0;
  do {
    crypto.getRandomValues(buf);
    v = buf[0];
  } while (v >= limit);
  return v % maxExclusive;
}

// ---------------------------------------------------------------------------
// Pure helpers (unchanged)
// ---------------------------------------------------------------------------

const VALID_CTA_ACTIONS = new Set<AnnouncementCtaAction>([
  'open_wheel',
  'open_events',
  'open_dice',
  'open_categories',
  'none',
]);

function getUtcDateString(now = Date.now()): string {
  return new Date(now).toISOString().slice(0, 10);
}

export function sanitizePlayerKey(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!/^[a-zA-Z0-9_:@.-]{2,80}$/.test(trimmed)) return null;
  return trimmed;
}

export function isAuthorizedAdminEmail(emailHeader: unknown): boolean {
  if (typeof emailHeader !== 'string') return false;
  const allowed = new Set(
    String(env.ADMIN_EMAILS || 'hs8vqy@gmail.com')
      .split(',')
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean)
  );
  return allowed.has(emailHeader.trim().toLowerCase());
}

function sanitizeText(raw: unknown, maxLen: number, fallback = ''): string {
  if (typeof raw !== 'string') return fallback;
  return raw.replace(/[\u0000-\u001F\u007F]/g, ' ').trim().slice(0, maxLen) || fallback;
}

function sanitizeHexColor(raw: unknown, fallback: string): string {
  if (typeof raw !== 'string') return fallback;
  const trimmed = raw.trim();
  return /^#[0-9A-Fa-f]{6}$/.test(trimmed) ? trimmed : fallback;
}

// ---------------------------------------------------------------------------
// Default seed data
// ---------------------------------------------------------------------------

function createDefaultAnnouncements(): AnnouncementItem[] {
  const now = Date.now();
  const thirtyDays = 30 * 24 * 60 * 60 * 1000;

  return [
    {
      id: 'ann_neon_grand_opening',
      titleTh: 'กิจกรรมพิเศษ “ลุ้นรับรางวัลใหญ่”',
      subtitleTh: 'เพียงเล่นเกมและสะสมแต้ม รับสิทธิ์หมุนวงล้อได้เลย!',
      bodyTh:
        'อัปเกรดโฉมใหม่ Futuristic Neon Tycoon! หมุนวงล้อเสี่ยงโชคฟรีวันละ 3 ครั้ง ลุ้นเงินทุน ฿500,000 เหรียญแฟชั่น และปลดล็อกลูกเต๋า 3D สุดหายากทั้ง 15 แบบ พร้อมหมวดกิจการ 3 มิติครบ 15 ประเภท',
      badgeTh: 'ประกาศด่วน',
      ctaLabelTh: 'รายละเอียดเพิ่มเติม',
      ctaAction: 'open_wheel',
      accentColor: '#00F5FF',
      active: true,
      startsAt: now - 3600_000,
      endsAt: now + thirtyDays,
      createdAt: now,
    },
    {
      id: 'ann_dice_collection_15',
      titleTh: 'เปิดตัวลูกเต๋า 3D PBR ครบ 15 แบบ!',
      subtitleTh: 'ปรับแต่งลูกเต๋าคู่ใจ พร้อมฟิสิกส์การทอยและแสงนีออนเฉพาะตัว',
      bodyTh:
        'เลือกใช้ลูกเต๋าทั้ง 15 ดีไซน์ ตั้งแต่ลูกเต๋าขาวคลาสสิก ทองคำ 24K เพชรน้ำแข็ง ไปจนถึงมังกรเพลิง กาแล็กซี และรุ้งนีออน ซิงก์แสดงผลให้ผู้เล่นทุกคนในห้องออนไลน์เห็นทันที',
      badgeTh: 'อัปเดตใหม่',
      ctaLabelTh: 'ดูคอลเลกชันลูกเต๋า',
      ctaAction: 'open_dice',
      accentColor: '#A020F0',
      active: true,
      startsAt: now - 3600_000,
      endsAt: now + thirtyDays,
      createdAt: now - 1000,
    },
  ];
}

function createDefaultEvents(): GameEventItem[] {
  const now = Date.now();
  const sevenDays = 7 * 24 * 60 * 60 * 1000;

  return [
    {
      id: 'evt_neon_tycoon_fest',
      titleTh: 'กิจกรรมพิเศษเริ่มแล้ว! Neon Tycoon Grand Festival',
      subtitleTh: 'ร่วมลงทะเบียนรับตั๋วหมุนวงล้อฟรี +2 ใบ และ +300 เหรียญแฟชั่นทันที',
      descriptionTh:
        'เทศกาลมหาเศรษฐีแห่งมหานครนีออน! เข้าร่วมกิจกรรมเพื่อรับสิทธิ์หมุนวงล้อเสี่ยงโชคเพิ่มทันที 2 ครั้ง พร้อมโบนัส EXP +250 และเหรียญแฟชั่น +300 สำหรับปลดล็อกลูกเต๋า 3D ระดับตำนาน',
      rewardSummaryTh: 'ตั๋วหมุนวงล้อ x2 • +300 เหรียญแฟชั่น • +250 EXP',
      bonusSpinsReward: 2,
      bonusExpReward: 250,
      bonusCoinsReward: 300,
      accentColor: '#FF28C8',
      active: true,
      startsAt: now - 3600_000,
      endsAt: now + sevenDays,
      participants: [],
      createdAt: now,
    },
    {
      id: 'evt_business_empire_sprint',
      titleTh: 'ศึกขยายอาณาจักร 15 หมวดกิจการ',
      subtitleTh: 'เปิดกิจการใหม่ครบทุกหมวด รับโบนัสตั๋วหมุนวงล้อและ EXP พิเศษ',
      descriptionTh:
        'ท้าทายการบริหารธุรกิจในมหานครนีออน ทั้งธนาคาร โรงแรม ห้างสรรพสินค้า โรงงาน สวนสนุก และบริษัทเทคโนโลยี กดเข้าร่วมเพื่อรับทุนเริ่มต้นกิจกรรมทันที',
      rewardSummaryTh: 'ตั๋วหมุนวงล้อ x1 • +200 เหรียญแฟชั่น • +400 EXP',
      bonusSpinsReward: 1,
      bonusExpReward: 400,
      bonusCoinsReward: 200,
      accentColor: '#FFD700',
      active: true,
      startsAt: now - 3600_000,
      endsAt: now + 14 * 24 * 60 * 60 * 1000,
      participants: [],
      createdAt: now - 2000,
    },
  ];
}

// ---------------------------------------------------------------------------
// D1 storage layer
// ---------------------------------------------------------------------------

let seeded = false;

async function ensureSeeded(): Promise<void> {
  if (seeded) return;
  seeded = true;

  const annCount = await env.DB.prepare('SELECT COUNT(*) AS n FROM neon_announcements').first<{
    n: number;
  }>();
  if (!annCount?.n) {
    for (const a of createDefaultAnnouncements()) {
      await writeAnnouncement(a);
    }
  }

  const evtCount = await env.DB.prepare('SELECT COUNT(*) AS n FROM neon_events').first<{ n: number }>();
  if (!evtCount?.n) {
    for (const e of createDefaultEvents()) {
      await writeEvent(e);
    }
  }
}

async function readProfileRow(playerKey: string): Promise<PlayerNeonProfile | null> {
  const row = await env.DB.prepare('SELECT profile_json FROM neon_profiles WHERE player_key = ?')
    .bind(playerKey)
    .first<{ profile_json: string }>();
  if (!row?.profile_json) return null;
  try {
    return JSON.parse(row.profile_json) as PlayerNeonProfile;
  } catch {
    return null;
  }
}

async function writeProfileRow(profile: PlayerNeonProfile): Promise<void> {
  await env.DB.prepare(
    `INSERT INTO neon_profiles (player_key, profile_json, updated_at)
     VALUES (?, ?, ?)
     ON CONFLICT(player_key) DO UPDATE SET
       profile_json = excluded.profile_json,
       updated_at   = excluded.updated_at`
  )
    .bind(profile.playerKey, JSON.stringify(profile), Date.now())
    .run();
}

async function readAnnouncements(includeAll: boolean): Promise<AnnouncementItem[]> {
  await ensureSeeded();
  const now = Date.now();
  const rows = includeAll
    ? await env.DB.prepare('SELECT item_json FROM neon_announcements ORDER BY created_at DESC').all<{
        item_json: string;
      }>()
    : await env.DB.prepare(
        `SELECT item_json FROM neon_announcements
         WHERE active = 1 AND starts_at <= ? AND ends_at >= ?
         ORDER BY created_at DESC`
      )
        .bind(now, now)
        .all<{ item_json: string }>();

  return (rows.results ?? [])
    .map((r) => {
      try {
        return JSON.parse(r.item_json) as AnnouncementItem;
      } catch {
        return null;
      }
    })
    .filter((x): x is AnnouncementItem => x !== null);
}

async function writeAnnouncement(item: AnnouncementItem): Promise<void> {
  await env.DB.prepare(
    `INSERT INTO neon_announcements (id, item_json, active, starts_at, ends_at, created_at)
     VALUES (?, ?, ?, ?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET
       item_json = excluded.item_json,
       active    = excluded.active,
       starts_at = excluded.starts_at,
       ends_at   = excluded.ends_at`
  )
    .bind(item.id, JSON.stringify(item), item.active ? 1 : 0, item.startsAt, item.endsAt, item.createdAt)
    .run();
}

async function readEvents(includeAll: boolean): Promise<GameEventItem[]> {
  await ensureSeeded();
  const now = Date.now();
  const rows = includeAll
    ? await env.DB.prepare('SELECT item_json FROM neon_events ORDER BY created_at DESC').all<{
        item_json: string;
      }>()
    : await env.DB.prepare(
        `SELECT item_json FROM neon_events
         WHERE active = 1 AND ends_at >= ?
         ORDER BY created_at DESC`
      )
        .bind(now)
        .all<{ item_json: string }>();

  return (rows.results ?? [])
    .map((r) => {
      try {
        return JSON.parse(r.item_json) as GameEventItem;
      } catch {
        return null;
      }
    })
    .filter((x): x is GameEventItem => x !== null);
}

async function writeEvent(evt: GameEventItem): Promise<void> {
  await env.DB.prepare(
    `INSERT INTO neon_events (id, item_json, active, starts_at, ends_at, created_at)
     VALUES (?, ?, ?, ?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET
       item_json = excluded.item_json,
       active    = excluded.active,
       starts_at = excluded.starts_at,
       ends_at   = excluded.ends_at`
  )
    .bind(evt.id, JSON.stringify(evt), evt.active ? 1 : 0, evt.startsAt, evt.endsAt, evt.createdAt)
    .run();
}

async function ensureProfile(playerKey: string): Promise<PlayerNeonProfile> {
  const today = getUtcDateString();
  let profile = await readProfileRow(playerKey);

  if (!profile) {
    profile = {
      playerKey,
      equippedDiceId: 'classic_white',
      unlockedDiceIds: [...DEFAULT_UNLOCKED_DICE],
      dailySpinsUsed: 0,
      dailyResetDate: today,
      bonusSpinTickets: 1, // Welcome ticket so new players feel rewarded immediately
      lastSpinAt: 0,
      totalSpins: 0,
      neonExp: 0,
      neonCoins: 400,
      bonusCardsCount: 0,
      collectiblesCount: 0,
      pendingInGameCashBonus: 0,
      joinedEventIds: [],
      rewardHistory: [],
    };
    await writeProfileRow(profile);
    return profile;
  }

  let dirty = false;

  if (profile.dailyResetDate !== today) {
    profile.dailyResetDate = today;
    profile.dailySpinsUsed = 0;
    dirty = true;
  }
  if (!isValidDiceId(profile.equippedDiceId)) {
    profile.equippedDiceId = 'classic_white';
    dirty = true;
  }
  for (const defId of DEFAULT_UNLOCKED_DICE) {
    if (!profile.unlockedDiceIds.includes(defId)) {
      profile.unlockedDiceIds.push(defId);
      dirty = true;
    }
  }

  if (dirty) await writeProfileRow(profile);
  return profile;
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

export async function getNeonHubState(
  playerKey: string,
  includeAllScheduled = false
): Promise<NeonHubStateResponse> {
  const now = Date.now();
  const profile = await ensureProfile(playerKey);
  const announcements = await readAnnouncements(includeAllScheduled);
  const events = await readEvents(includeAllScheduled);

  return {
    serverNow: now,
    cooldownMs: WHEEL_COOLDOWN_MS,
    dailyFreeSpinsLimit: DAILY_FREE_SPINS_LIMIT,
    profile,
    announcements,
    events,
  };
}

function pickWeightedWheelSegment(): LuckyWheelSegmentDef {
  const totalWeight = LUCKY_WHEEL_SEGMENTS.reduce((sum, seg) => sum + seg.weight, 0);
  // Cryptographically secure server-only RNG
  const roll = randomInt(totalWeight);
  let cursor = 0;
  for (const seg of LUCKY_WHEEL_SEGMENTS) {
    cursor += seg.weight;
    if (roll < cursor) return seg;
  }
  return LUCKY_WHEEL_SEGMENTS[0];
}

export async function spinLuckyWheelServer(params: {
  playerKey: string;
  activeMatch?: MatchState | null;
  matchPlayerId?: string | null;
}): Promise<{
  ok: boolean;
  error?: string;
  cooldownRemainingMs?: number;
  segment?: LuckyWheelSegmentDef;
  rewardRecord?: NeonRewardRecord;
  unlockedDiceId?: DiceSkinId;
  creditedToMatch?: boolean;
  profile?: PlayerNeonProfile;
  serverNow: number;
}> {
  const now = Date.now();
  const profile = await ensureProfile(params.playerKey);

  const elapsed = now - profile.lastSpinAt;
  if (profile.lastSpinAt > 0 && elapsed < WHEEL_COOLDOWN_MS) {
    return {
      ok: false,
      error: `กรุณารอคูลดาวน์อีก ${Math.ceil((WHEEL_COOLDOWN_MS - elapsed) / 1000)} วินาที`,
      cooldownRemainingMs: WHEEL_COOLDOWN_MS - elapsed,
      profile,
      serverNow: now,
    };
  }

  const freeLeft = Math.max(0, DAILY_FREE_SPINS_LIMIT - profile.dailySpinsUsed);
  if (freeLeft <= 0 && profile.bonusSpinTickets <= 0) {
    return {
      ok: false,
      error: 'สิทธิ์หมุนวงล้อฟรีวันนี้ครบแล้ว เข้าร่วมกิจกรรมเพื่อรับตั๋วหมุนเพิ่ม!',
      profile,
      serverNow: now,
    };
  }

  if (freeLeft > 0) {
    profile.dailySpinsUsed += 1;
  } else {
    profile.bonusSpinTickets = Math.max(0, profile.bonusSpinTickets - 1);
  }

  profile.lastSpinAt = now;
  profile.totalSpins += 1;

  const segment = pickWeightedWheelSegment();
  let unlockedDiceId: DiceSkinId | undefined;
  let creditedToMatch = false;
  let rewardTitle = segment.labelTh;
  let effectiveAmount = segment.amount;

  switch (segment.rewardKind) {
    case 'cash': {
      // Credit live match cash directly if player is in an active match
      if (params.activeMatch && params.matchPlayerId) {
        const seat = params.activeMatch.players.find(
          (p) => p.id === params.matchPlayerId && !p.isAI && !p.isBankrupt
        );
        if (seat) {
          seat.cash += segment.amount;
          seat.netWorth += segment.amount;
          creditedToMatch = true;
        }
      }
      if (!creditedToMatch) {
        profile.pendingInGameCashBonus += segment.amount;
      }
      profile.neonExp += 60;
      break;
    }
    case 'exp': {
      profile.neonExp += segment.amount;
      break;
    }
    case 'fashion_coins': {
      profile.neonCoins += segment.amount;
      profile.neonExp += 50;
      break;
    }
    case 'bonus_card': {
      profile.bonusCardsCount += segment.amount;
      profile.neonCoins += 100;
      profile.neonExp += 80;
      break;
    }
    case 'collectible': {
      profile.collectiblesCount += segment.amount;
      profile.neonExp += 150;
      break;
    }
    case 'dice_unlock': {
      const lockedPool = DICE_CATALOG.filter(
        (d) => d.unlockViaWheel && !profile.unlockedDiceIds.includes(d.id)
      );
      if (lockedPool.length > 0) {
        const picked = lockedPool[randomInt(lockedPool.length)];
        profile.unlockedDiceIds.push(picked.id);
        unlockedDiceId = picked.id;
        rewardTitle = `ปลดล็อก ${picked.nameTh}!`;
      } else {
        // Already owns all wheel dice -> grant 500 coins instead
        profile.neonCoins += 500;
        effectiveAmount = 500;
        rewardTitle = 'ลูกเต๋าครบแล้ว! รับ +500 เหรียญแฟชั่น';
      }
      profile.neonExp += 120;
      break;
    }
  }

  const rewardRecord: NeonRewardRecord = {
    id: `rew_${now.toString(36)}_${randomHex(3)}`,
    source: 'lucky_wheel',
    segmentId: segment.id,
    rewardKind: segment.rewardKind,
    titleTh: rewardTitle,
    amount: effectiveAmount,
    unlockedDiceId,
    createdAt: now,
  };

  profile.rewardHistory = [rewardRecord, ...profile.rewardHistory].slice(0, 40);
  await writeProfileRow(profile);

  return {
    ok: true,
    segment,
    rewardRecord,
    unlockedDiceId,
    creditedToMatch,
    profile,
    serverNow: now,
  };
}

export async function equipDiceServer(
  playerKey: string,
  diceIdRaw: unknown
): Promise<{ ok: boolean; error?: string; profile?: PlayerNeonProfile }> {
  const diceId = typeof diceIdRaw === 'string' ? diceIdRaw.trim() : '';
  if (!isValidDiceId(diceId)) {
    return { ok: false, error: 'ไม่พบแบบลูกเต๋าที่เลือก' };
  }
  const profile = await ensureProfile(playerKey);
  if (!profile.unlockedDiceIds.includes(diceId)) {
    return { ok: false, error: 'กรุณาปลดล็อกลูกเต๋าแบบนี้นี้ก่อนใช้งาน' };
  }
  profile.equippedDiceId = diceId;
  await writeProfileRow(profile);
  return { ok: true, profile };
}

export async function unlockDiceServer(
  playerKey: string,
  diceIdRaw: unknown
): Promise<{ ok: boolean; error?: string; profile?: PlayerNeonProfile; message?: string }> {
  const diceId = typeof diceIdRaw === 'string' ? diceIdRaw.trim() : '';
  if (!isValidDiceId(diceId)) {
    return { ok: false, error: 'ไม่พบแบบลูกเต๋าในคอลเลกชัน' };
  }
  const def = DICE_BY_ID[diceId];
  const profile = await ensureProfile(playerKey);

  if (profile.unlockedDiceIds.includes(diceId)) {
    profile.equippedDiceId = diceId;
    await writeProfileRow(profile);
    return { ok: true, profile, message: `สวมใส่ ${def.nameTh} แล้ว` };
  }
  if (profile.neonCoins < def.unlockCostCoins) {
    return {
      ok: false,
      error: `เหรียญแฟชั่นไม่พอ (ต้องการ ${def.unlockCostCoins.toLocaleString('th-TH')} เหรียญ แต่คุณมี ${profile.neonCoins.toLocaleString('th-TH')} เหรียญ)`,
    };
  }

  profile.neonCoins -= def.unlockCostCoins;
  profile.unlockedDiceIds.push(diceId);
  profile.equippedDiceId = diceId;

  const diceRec: NeonRewardRecord = {
    id: `dice_${Date.now().toString(36)}_${randomHex(2)}`,
    source: 'dice_milestone',
    rewardKind: 'dice_unlock',
    titleTh: `ปลดล็อกลูกเต๋า ${def.nameTh}`,
    amount: 1,
    unlockedDiceId: diceId,
    createdAt: Date.now(),
  };
  profile.rewardHistory = [diceRec, ...profile.rewardHistory].slice(0, 40);
  await writeProfileRow(profile);

  return { ok: true, profile, message: `ปลดล็อกและติดตั้ง ${def.nameTh} สำเร็จ!` };
}

export async function joinEventServer(
  playerKey: string,
  eventIdRaw: unknown
): Promise<{
  ok: boolean;
  error?: string;
  event?: GameEventItem;
  profile?: PlayerNeonProfile;
  message?: string;
}> {
  const eventId = sanitizeText(eventIdRaw, 64);
  const now = Date.now();

  const row = await env.DB.prepare('SELECT item_json FROM neon_events WHERE id = ?')
    .bind(eventId)
    .first<{ item_json: string }>();
  if (!row?.item_json) {
    return { ok: false, error: 'ไม่พบกิจกรรมนี้หรือกิจกรรมปิดไปแล้ว' };
  }

  const evt = JSON.parse(row.item_json) as GameEventItem;
  if (!evt.active) {
    return { ok: false, error: 'ไม่พบกิจกรรมนี้หรือกิจกรรมปิดไปแล้ว' };
  }
  if (now < evt.startsAt) {
    return { ok: false, error: 'กิจกรรมนี้ยังไม่ถึงเวลาเปิด' };
  }
  if (now > evt.endsAt) {
    return { ok: false, error: 'กิจกรรมนี้สิ้นสุดลงแล้ว' };
  }

  const profile = await ensureProfile(playerKey);
  if (profile.joinedEventIds.includes(evt.id)) {
    return { ok: false, error: 'คุณเข้าร่วมกิจกรรมนี้ไปแล้ว' };
  }

  profile.joinedEventIds.push(evt.id);
  profile.bonusSpinTickets += evt.bonusSpinsReward;
  profile.neonExp += evt.bonusExpReward;
  profile.neonCoins += evt.bonusCoinsReward;

  if (!evt.participants.includes(playerKey)) {
    evt.participants.push(playerKey);
  }
  await writeEvent(evt);

  const evtRec: NeonRewardRecord = {
    id: `evt_${now.toString(36)}_${randomHex(2)}`,
    source: 'event',
    rewardKind: 'exp',
    titleTh: `เข้าร่วม "${evt.titleTh}" (+${evt.bonusSpinsReward} ตั๋ว, +${evt.bonusCoinsReward} เหรียญ)`,
    amount: evt.bonusExpReward,
    createdAt: now,
  };
  profile.rewardHistory = [evtRec, ...profile.rewardHistory].slice(0, 40);
  await writeProfileRow(profile);

  return {
    ok: true,
    event: evt,
    profile,
    message: `เข้าร่วมกิจกรรมสำเร็จ! รับตั๋วหมุนวงล้อ +${evt.bonusSpinsReward}, +${evt.bonusCoinsReward} เหรียญ และ +${evt.bonusExpReward} EXP`,
  };
}

// ==========================================
// ADMIN SCHEDULE CONTROLS (ANNOUNCEMENTS & EVENTS)
// ==========================================

export async function adminCreateAnnouncement(
  payload: Record<string, unknown>
): Promise<{ ok: boolean; error?: string; announcement?: AnnouncementItem }> {
  const now = Date.now();
  const titleTh = sanitizeText(payload.titleTh, 90);
  if (!titleTh) return { ok: false, error: 'กรุณาระบุหัวข้อประกาศ' };

  const startsAt = Number(payload.startsAt) || now;
  const endsAt = Number(payload.endsAt) || now + 7 * 24 * 60 * 60 * 1000;
  if (!Number.isFinite(startsAt) || !Number.isFinite(endsAt) || endsAt <= startsAt) {
    return { ok: false, error: 'ช่วงเวลาเปิด-ปิดประกาศไม่ถูกต้อง' };
  }

  const rawAction = String(payload.ctaAction || 'open_wheel') as AnnouncementCtaAction;
  const ctaAction: AnnouncementCtaAction = VALID_CTA_ACTIONS.has(rawAction)
    ? rawAction
    : 'open_wheel';

  const item: AnnouncementItem = {
    id: `ann_${now.toString(36)}_${randomHex(3)}`,
    titleTh,
    subtitleTh: sanitizeText(payload.subtitleTh, 140, 'อัปเดตข่าวสารล่าสุดจากทีมงาน'),
    bodyTh: sanitizeText(payload.bodyTh, 600, titleTh),
    badgeTh: sanitizeText(payload.badgeTh, 32, 'ประกาศ'),
    ctaLabelTh: sanitizeText(payload.ctaLabelTh, 40, 'รายละเอียดเพิ่มเติม'),
    ctaAction,
    accentColor: sanitizeHexColor(payload.accentColor, '#00F5FF'),
    active: payload.active !== false,
    startsAt,
    endsAt,
    createdAt: now,
  };

  await writeAnnouncement(item);
  return { ok: true, announcement: item };
}

export async function adminToggleAnnouncement(
  idRaw: string,
  active: boolean
): Promise<{ ok: boolean; error?: string }> {
  const row = await env.DB.prepare('SELECT item_json FROM neon_announcements WHERE id = ?')
    .bind(idRaw)
    .first<{ item_json: string }>();
  if (!row?.item_json) return { ok: false, error: 'ไม่พบประกาศนี้' };

  const item = JSON.parse(row.item_json) as AnnouncementItem;
  item.active = Boolean(active);
  await writeAnnouncement(item);
  return { ok: true };
}

export async function adminDeleteAnnouncement(
  idRaw: string
): Promise<{ ok: boolean; error?: string }> {
  const res = await env.DB.prepare('DELETE FROM neon_announcements WHERE id = ?').bind(idRaw).run();
  if (!res.meta?.changes) return { ok: false, error: 'ไม่พบประกาศนี้' };
  return { ok: true };
}

export async function adminCreateEvent(
  payload: Record<string, unknown>
): Promise<{ ok: boolean; error?: string; event?: GameEventItem }> {
  const now = Date.now();
  const titleTh = sanitizeText(payload.titleTh, 90);
  if (!titleTh) return { ok: false, error: 'กรุณาระบุชื่อกิจกรรม' };

  const startsAt = Number(payload.startsAt) || now;
  const endsAt = Number(payload.endsAt) || now + 7 * 24 * 60 * 60 * 1000;
  if (!Number.isFinite(startsAt) || !Number.isFinite(endsAt) || endsAt <= startsAt) {
    return { ok: false, error: 'เวลาปิดกิจกรรมต้องมากกว่าเวลาเปิดกิจกรรม' };
  }

  const bonusSpinsReward = Math.max(
    0,
    Math.min(10, Math.floor(Number(payload.bonusSpinsReward) || 1))
  );
  const bonusExpReward = Math.max(
    0,
    Math.min(5000, Math.floor(Number(payload.bonusExpReward) || 200))
  );
  const bonusCoinsReward = Math.max(
    0,
    Math.min(3000, Math.floor(Number(payload.bonusCoinsReward) || 250))
  );

  const evt: GameEventItem = {
    id: `evt_${now.toString(36)}_${randomHex(3)}`,
    titleTh,
    subtitleTh: sanitizeText(payload.subtitleTh, 140, 'กิจกรรมจำกัดเวลาสำหรับผู้บริหารทุกท่าน'),
    descriptionTh: sanitizeText(payload.descriptionTh, 600, titleTh),
    rewardSummaryTh:
      sanitizeText(payload.rewardSummaryTh, 120) ||
      `ตั๋วหมุนวงล้อ x${bonusSpinsReward} • +${bonusCoinsReward} เหรียญแฟชั่น • +${bonusExpReward} EXP`,
    bonusSpinsReward,
    bonusExpReward,
    bonusCoinsReward,
    accentColor: sanitizeHexColor(payload.accentColor, '#FF28C8'),
    active: payload.active !== false,
    startsAt,
    endsAt,
    participants: [],
    createdAt: now,
  };

  await writeEvent(evt);
  return { ok: true, event: evt };
}

export async function adminUpdateEvent(
  idRaw: string,
  patch: Record<string, unknown>
): Promise<{ ok: boolean; error?: string; event?: GameEventItem }> {
  const row = await env.DB.prepare('SELECT item_json FROM neon_events WHERE id = ?')
    .bind(idRaw)
    .first<{ item_json: string }>();
  if (!row?.item_json) return { ok: false, error: 'ไม่พบกิจกรรมนี้' };

  const evt = JSON.parse(row.item_json) as GameEventItem;

  if (typeof patch.active === 'boolean') evt.active = patch.active;
  if (typeof patch.titleTh === 'string' && patch.titleTh.trim()) {
    evt.titleTh = sanitizeText(patch.titleTh, 90, evt.titleTh);
  }
  if (typeof patch.subtitleTh === 'string') {
    evt.subtitleTh = sanitizeText(patch.subtitleTh, 140, evt.subtitleTh);
  }
  if (patch.startsAt !== undefined || patch.endsAt !== undefined) {
    const nextStart = patch.startsAt !== undefined ? Number(patch.startsAt) : evt.startsAt;
    const nextEnd = patch.endsAt !== undefined ? Number(patch.endsAt) : evt.endsAt;
    if (!Number.isFinite(nextStart) || !Number.isFinite(nextEnd) || nextEnd <= nextStart) {
      return { ok: false, error: 'ช่วงเวลาเปิด-ปิดกิจกรรมไม่ถูกต้อง' };
    }
    evt.startsAt = nextStart;
    evt.endsAt = nextEnd;
  }

  await writeEvent(evt);
  return { ok: true, event: evt };
}

export async function adminDeleteEvent(idRaw: string): Promise<{ ok: boolean; error?: string }> {
  const res = await env.DB.prepare('DELETE FROM neon_events WHERE id = ?').bind(idRaw).run();
  if (!res.meta?.changes) return { ok: false, error: 'ไม่พบกิจกรรมนี้' };
  return { ok: true };
}
