import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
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

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const DATA_DIR = path.resolve(__dirname, '../../data');
const STORE_PATH = path.join(DATA_DIR, 'neon-hub.json');
fs.mkdirSync(DATA_DIR, { recursive: true });

export const WHEEL_COOLDOWN_MS = 30_000; // 30s anti-spam cooldown enforced on server
export const DAILY_FREE_SPINS_LIMIT = 3;

const ALLOWED_ADMIN_EMAILS = new Set(
  (process.env.ADMIN_EMAILS || 'hs8vqy@gmail.com')
    .split(',')
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean)
);

interface NeonHubDiskStore {
  announcements: AnnouncementItem[];
  events: GameEventItem[];
  profiles: Record<string, PlayerNeonProfile>;
}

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
  return ALLOWED_ADMIN_EMAILS.has(emailHeader.trim().toLowerCase());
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

function createDefaultStore(): NeonHubDiskStore {
  const now = Date.now();
  const sevenDays = 7 * 24 * 60 * 60 * 1000;
  const thirtyDays = 30 * 24 * 60 * 60 * 1000;

  return {
    announcements: [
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
    ],
    events: [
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
    ],
    profiles: {},
  };
}

let store: NeonHubDiskStore = createDefaultStore();

function loadStoreFromDisk(): void {
  try {
    if (!fs.existsSync(STORE_PATH)) {
      persistStore();
      return;
    }
    const raw = fs.readFileSync(STORE_PATH, 'utf-8');
    const parsed = JSON.parse(raw) as Partial<NeonHubDiskStore>;
    const defaults = createDefaultStore();
    store = {
      announcements:
        Array.isArray(parsed.announcements) && parsed.announcements.length > 0
          ? parsed.announcements
          : defaults.announcements,
      events:
        Array.isArray(parsed.events) && parsed.events.length > 0
          ? parsed.events
          : defaults.events,
      profiles:
        parsed.profiles && typeof parsed.profiles === 'object' ? parsed.profiles : {},
    };
  } catch (err) {
    console.error('Failed to load neon-hub store, using defaults:', err);
    store = createDefaultStore();
  }
}

function persistStore(): void {
  try {
    const tmpPath = `${STORE_PATH}.tmp`;
    fs.writeFileSync(tmpPath, JSON.stringify(store, null, 2), 'utf-8');
    fs.renameSync(tmpPath, STORE_PATH);
  } catch (err) {
    console.error('Failed to persist neon-hub store:', err);
  }
}

loadStoreFromDisk();

function ensureProfile(playerKey: string): PlayerNeonProfile {
  const today = getUtcDateString();
  let profile = store.profiles[playerKey];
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
    store.profiles[playerKey] = profile;
    persistStore();
  } else {
    if (profile.dailyResetDate !== today) {
      profile.dailyResetDate = today;
      profile.dailySpinsUsed = 0;
      persistStore();
    }
    if (!isValidDiceId(profile.equippedDiceId)) {
      profile.equippedDiceId = 'classic_white';
    }
    for (const defId of DEFAULT_UNLOCKED_DICE) {
      if (!profile.unlockedDiceIds.includes(defId)) {
        profile.unlockedDiceIds.push(defId);
      }
    }
  }
  return profile;
}

export function getNeonHubState(playerKey: string, includeAllScheduled = false): NeonHubStateResponse {
  const now = Date.now();
  const profile = ensureProfile(playerKey);

  const announcements = includeAllScheduled
    ? store.announcements
    : store.announcements.filter(
        (a) => a.active && a.startsAt <= now && a.endsAt >= now
      );

  const events = includeAllScheduled
    ? store.events
    : store.events.filter((e) => e.active && e.endsAt >= now);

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
  const roll = crypto.randomInt(0, totalWeight);
  let cursor = 0;
  for (const seg of LUCKY_WHEEL_SEGMENTS) {
    cursor += seg.weight;
    if (roll < cursor) return seg;
  }
  return LUCKY_WHEEL_SEGMENTS[0];
}

export function spinLuckyWheelServer(params: {
  playerKey: string;
  activeMatch?: MatchState | null;
  matchPlayerId?: string | null;
}): {
  ok: boolean;
  error?: string;
  cooldownRemainingMs?: number;
  segment?: LuckyWheelSegmentDef;
  rewardRecord?: NeonRewardRecord;
  unlockedDiceId?: DiceSkinId;
  creditedToMatch?: boolean;
  profile?: PlayerNeonProfile;
  serverNow: number;
} {
  const now = Date.now();
  const profile = ensureProfile(params.playerKey);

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
        const picked = lockedPool[crypto.randomInt(0, lockedPool.length)];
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
    id: `rew_${now.toString(36)}_${crypto.randomBytes(3).toString('hex')}`,
    source: 'lucky_wheel',
    segmentId: segment.id,
    rewardKind: segment.rewardKind,
    titleTh: rewardTitle,
    amount: effectiveAmount,
    unlockedDiceId,
    createdAt: now,
  };

  profile.rewardHistory = [rewardRecord, ...profile.rewardHistory].slice(0, 40);
  persistStore();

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

export function equipDiceServer(
  playerKey: string,
  diceIdRaw: unknown
): { ok: boolean; error?: string; profile?: PlayerNeonProfile } {
  const diceId = typeof diceIdRaw === 'string' ? diceIdRaw.trim() : '';
  if (!isValidDiceId(diceId)) {
    return { ok: false, error: 'ไม่พบแบบลูกเต๋าที่เลือก' };
  }
  const profile = ensureProfile(playerKey);
  if (!profile.unlockedDiceIds.includes(diceId)) {
    return { ok: false, error: 'กรุณาปลดล็อกลูกเต๋าแบบนี้นี้ก่อนใช้งาน' };
  }
  profile.equippedDiceId = diceId;
  persistStore();
  return { ok: true, profile };
}

export function unlockDiceServer(
  playerKey: string,
  diceIdRaw: unknown
): { ok: boolean; error?: string; profile?: PlayerNeonProfile; message?: string } {
  const diceId = typeof diceIdRaw === 'string' ? diceIdRaw.trim() : '';
  if (!isValidDiceId(diceId)) {
    return { ok: false, error: 'ไม่พบแบบลูกเต๋าในคอลเลกชัน' };
  }
  const def = DICE_BY_ID[diceId];
  const profile = ensureProfile(playerKey);
  if (profile.unlockedDiceIds.includes(diceId)) {
    profile.equippedDiceId = diceId;
    persistStore();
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
    id: `dice_${Date.now().toString(36)}_${crypto.randomBytes(2).toString('hex')}`,
    source: 'dice_milestone',
    rewardKind: 'dice_unlock',
    titleTh: `ปลดล็อกลูกเต๋า ${def.nameTh}`,
    amount: 1,
    unlockedDiceId: diceId,
    createdAt: Date.now(),
  };
  profile.rewardHistory = [diceRec, ...profile.rewardHistory].slice(0, 40);
  persistStore();
  return { ok: true, profile, message: `ปลดล็อกและติดตั้ง ${def.nameTh} สำเร็จ!` };
}

export function joinEventServer(
  playerKey: string,
  eventIdRaw: unknown
): { ok: boolean; error?: string; event?: GameEventItem; profile?: PlayerNeonProfile; message?: string } {
  const eventId = sanitizeText(eventIdRaw, 64);
  const now = Date.now();
  const evt = store.events.find((e) => e.id === eventId);
  if (!evt || !evt.active) {
    return { ok: false, error: 'ไม่พบกิจกรรมนี้หรือกิจกรรมปิดไปแล้ว' };
  }
  if (now < evt.startsAt) {
    return { ok: false, error: 'กิจกรรมนี้ยังไม่ถึงเวลาเปิด' };
  }
  if (now > evt.endsAt) {
    return { ok: false, error: 'กิจกรรมนี้สิ้นสุดลงแล้ว' };
  }
  const profile = ensureProfile(playerKey);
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
  const evtRec: NeonRewardRecord = {
    id: `evt_${now.toString(36)}_${crypto.randomBytes(2).toString('hex')}`,
    source: 'event',
    rewardKind: 'exp',
    titleTh: `เข้าร่วม "${evt.titleTh}" (+${evt.bonusSpinsReward} ตั๋ว, +${evt.bonusCoinsReward} เหรียญ)`,
    amount: evt.bonusExpReward,
    createdAt: now,
  };
  profile.rewardHistory = [evtRec, ...profile.rewardHistory].slice(0, 40);

  persistStore();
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
export function adminCreateAnnouncement(payload: Record<string, unknown>): {
  ok: boolean;
  error?: string;
  announcement?: AnnouncementItem;
} {
  const now = Date.now();
  const titleTh = sanitizeText(payload.titleTh, 90);
  if (!titleTh) return { ok: false, error: 'กรุณาระบุหัวข้อประกาศ' };

  const startsAt = Number(payload.startsAt) || now;
  const endsAt = Number(payload.endsAt) || now + 7 * 24 * 60 * 60 * 1000;
  if (!Number.isFinite(startsAt) || !Number.isFinite(endsAt) || endsAt <= startsAt) {
    return { ok: false, error: 'ช่วงเวลาเปิด-ปิดประกาศไม่ถูกต้อง' };
  }

  const rawAction = String(payload.ctaAction || 'open_wheel') as AnnouncementCtaAction;
  const ctaAction: AnnouncementCtaAction = VALID_CTA_ACTIONS.has(rawAction) ? rawAction : 'open_wheel';

  const item: AnnouncementItem = {
    id: `ann_${now.toString(36)}_${crypto.randomBytes(3).toString('hex')}`,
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

  store.announcements = [item, ...store.announcements].slice(0, 30);
  persistStore();
  return { ok: true, announcement: item };
}

export function adminToggleAnnouncement(idRaw: string, active: boolean): { ok: boolean; error?: string } {
  const item = store.announcements.find((a) => a.id === idRaw);
  if (!item) return { ok: false, error: 'ไม่พบประกาศนี้' };
  item.active = Boolean(active);
  persistStore();
  return { ok: true };
}

export function adminDeleteAnnouncement(idRaw: string): { ok: boolean; error?: string } {
  const before = store.announcements.length;
  store.announcements = store.announcements.filter((a) => a.id !== idRaw);
  if (store.announcements.length === before) return { ok: false, error: 'ไม่พบประกาศนี้' };
  persistStore();
  return { ok: true };
}

export function adminCreateEvent(payload: Record<string, unknown>): {
  ok: boolean;
  error?: string;
  event?: GameEventItem;
} {
  const now = Date.now();
  const titleTh = sanitizeText(payload.titleTh, 90);
  if (!titleTh) return { ok: false, error: 'กรุณาระบุชื่อกิจกรรม' };

  const startsAt = Number(payload.startsAt) || now;
  const endsAt = Number(payload.endsAt) || now + 7 * 24 * 60 * 60 * 1000;
  if (!Number.isFinite(startsAt) || !Number.isFinite(endsAt) || endsAt <= startsAt) {
    return { ok: false, error: 'เวลาปิดกิจกรรมต้องมากกว่าเวลาเปิดกิจกรรม' };
  }

  const bonusSpinsReward = Math.max(0, Math.min(10, Math.floor(Number(payload.bonusSpinsReward) || 1)));
  const bonusExpReward = Math.max(0, Math.min(5000, Math.floor(Number(payload.bonusExpReward) || 200)));
  const bonusCoinsReward = Math.max(0, Math.min(3000, Math.floor(Number(payload.bonusCoinsReward) || 250)));

  const evt: GameEventItem = {
    id: `evt_${now.toString(36)}_${crypto.randomBytes(3).toString('hex')}`,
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

  store.events = [evt, ...store.events].slice(0, 30);
  persistStore();
  return { ok: true, event: evt };
}

export function adminUpdateEvent(
  idRaw: string,
  patch: Record<string, unknown>
): { ok: boolean; error?: string; event?: GameEventItem } {
  const evt = store.events.find((e) => e.id === idRaw);
  if (!evt) return { ok: false, error: 'ไม่พบกิจกรรมนี้' };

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
  persistStore();
  return { ok: true, event: evt };
}

export function adminDeleteEvent(idRaw: string): { ok: boolean; error?: string } {
  const before = store.events.length;
  store.events = store.events.filter((e) => e.id !== idRaw);
  if (store.events.length === before) return { ok: false, error: 'ไม่พบกิจกรรมนี้' };
  persistStore();
  return { ok: true };
}
