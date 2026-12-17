import { httpServerHandler } from 'cloudflare:node';
import express from 'express';
import { env } from 'cloudflare:workers';
import {
  addSystemChat,
  createMatchState,
  createPlayer,
  sanitizeStateForRestore,
  startMatch,
} from './src/server/gameEngine.ts';
import { pickAIName, pickAIStrategy, runEconomySimulation } from './src/server/aiEngine.ts';
import { FASHION_CATALOG, getEffectiveItemPrice } from './src/shared/avatarCatalog.ts';
import { isValidDiceId } from './src/shared/neonCatalog.ts';
import { FinancialEngine } from './src/server/services/financial/index.ts';
import {
  adminCreateAnnouncement,
  adminCreateEvent,
  adminDeleteAnnouncement,
  adminDeleteEvent,
  adminToggleAnnouncement,
  adminUpdateEvent,
  equipDiceServer,
  getNeonHubState,
  isAuthorizedAdminEmail,
  joinEventServer,
  sanitizePlayerKey,
  spinLuckyWheelServer,
  unlockDiceServer,
} from './src/server/neonHubService.ts';
import { PlayerProfileService } from './src/server/services/PlayerProfileService.ts';
import { EmpireDatabaseService, sanitizeOwnerId } from './src/server/services/EmpireDatabaseService.ts';
import { EMPIRE_CATALOG } from './src/shared/empireCatalog.ts';
import type { AIDifficulty, AvatarConfig, GameRulesConfig, MatchState } from './src/shared/types.ts';

const ROOM_TTL_MS = 24 * 60 * 60 * 1000; // 1 วัน ลบห้องอัตโนมัติ
const MAX_PUBLIC_ROOMS = 4; // แสดงและคงไว้สูงสุด 4 ห้องเมื่อรีเฟรช

export const app = express();
app.use(express.json({ limit: '4mb' }));

/** Express 4 ไม่ดัก async error — wrapper นี้กัน process ตาย */
const ah =
  (fn: (req: express.Request, res: express.Response, next: express.NextFunction) => Promise<unknown>) =>
  (req: express.Request, res: express.Response, next: express.NextFunction) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };

// ---------------------------------------------------------------------------
// Durable Object bridge — replaces the old in-memory `rooms` Map
// ---------------------------------------------------------------------------

function roomStub(roomCode: string) {
  const ns = env.ROOMS;
  return ns.get(ns.idFromName(roomCode.toUpperCase()));
}

async function roomFetch(roomCode: string, path: string, init?: RequestInit): Promise<Response> {
  return roomStub(roomCode).fetch(`https://room${path}`, init);
}

async function readRoomState(roomCode: string, viewerId?: string): Promise<MatchState | null> {
  const qs = viewerId ? `?playerId=${encodeURIComponent(viewerId)}` : '';
  const r = await roomFetch(roomCode, `/__room/state${qs}`);
  if (!r.ok) return null;
  const data = (await r.json()) as { state: MatchState };
  return data.state ?? null;
}

async function writeRoomState(state: MatchState): Promise<void> {
  await roomFetch(state.roomCode, '/__room/create', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ state }),
  });
}

function getRoomCreatedAt(state: MatchState): number {
  return typeof state.createdAt === 'number' && state.createdAt > 0
    ? state.createdAt
    : state.updatedAt || Date.now();
}

function formatPublicRoomSummary(r: MatchState, now: number) {
  const createdAt = getRoomCreatedAt(r);
  const expiresAt = createdAt + ROOM_TTL_MS;
  return {
    roomCode: r.roomCode,
    matchName: r.matchName,
    phase: r.phase,
    round: r.round,
    maxRounds: r.rules.maxRounds,
    playerCount: r.players.length,
    maxPlayers: r.rules.maxPlayers,
    humanCount: r.players.filter((p) => !p.isAI).length,
    sandboxMode: r.rules.sandboxMode,
    createdAt,
    updatedAt: r.updatedAt,
    expiresAt,
    remainingMs: Math.max(0, expiresAt - now),
  };
}

async function listPublicRooms(): Promise<ReturnType<typeof formatPublicRoomSummary>[]> {
  const cutoff = Date.now() - ROOM_TTL_MS;
  const rows = await env.DB.prepare(
    `SELECT state_json FROM room_snapshots
     WHERE created_at >= ?
     ORDER BY updated_at DESC
     LIMIT ?`
  )
    .bind(cutoff, MAX_PUBLIC_ROOMS)
    .all<{ state_json: string }>();

  const now = Date.now();
  const out: ReturnType<typeof formatPublicRoomSummary>[] = [];
  for (const row of rows.results ?? []) {
    try {
      out.push(formatPublicRoomSummary(JSON.parse(row.state_json) as MatchState, now));
    } catch {
      // ข้าม snapshot ที่เสีย
    }
  }
  return out;
}

async function pruneExpiredRooms(): Promise<number> {
  const cutoff = Date.now() - ROOM_TTL_MS;
  const stale = await env.DB.prepare('SELECT room_code FROM room_snapshots WHERE created_at < ?')
    .bind(cutoff)
    .all<{ room_code: string }>();

  let removed = 0;
  for (const row of stale.results ?? []) {
    await roomFetch(row.room_code, '/__room/delete', { method: 'POST' }).catch(() => undefined);
    removed += 1;
  }
  return removed;
}

// ---------------------------------------------------------------------------
// Health & Monitoring
// ---------------------------------------------------------------------------

app.get(
  '/api/health',
  ah(async (_req, res) => {
    const row = await env.DB.prepare('SELECT COUNT(*) AS n FROM room_snapshots').first<{ n: number }>();
    res.json({ status: 'ok', activeRooms: row?.n ?? 0, runtime: 'workers' });
  })
);

// ---------------------------------------------------------------------------
// Rooms
// ---------------------------------------------------------------------------

app.get(
  '/api/rooms',
  ah(async (_req, res) => {
    const rooms = await listPublicRooms();
    res.json({ rooms, maxRooms: MAX_PUBLIC_ROOMS, ttlHours: 24 });
  })
);

app.post(
  '/api/rooms/refresh',
  ah(async (_req, res) => {
    const expiredRemoved = await pruneExpiredRooms();
    const rooms = await listPublicRooms();
    res.json({ rooms, maxRooms: MAX_PUBLIC_ROOMS, ttlHours: 24, expiredRemoved, trimmedRemoved: 0 });
  })
);

app.post(
  '/api/rooms',
  ah(async (req, res) => {
    const {
      hostName = 'ผู้บริหาร',
      hostUserId = null,
      hostPlayerId,
      hostAvatar,
      hostDiceId,
      matchName = 'กระดานมหานครธุรกิจ',
      rules = {},
      aiCount = 0,
      aiDifficulty = 'normal',
      autoStart = false,
    } = req.body || {};

    const validHostDice =
      typeof hostDiceId === 'string' && isValidDiceId(hostDiceId) ? hostDiceId : 'classic_white';

    const state = createMatchState({
      matchName: String(matchName).slice(0, 64),
      hostName: String(hostName).slice(0, 28),
      hostUserId: hostUserId ? String(hostUserId) : null,
      hostPlayerId: hostPlayerId ? String(hostPlayerId) : undefined,
      hostAvatar: hostAvatar ? (hostAvatar as AvatarConfig) : undefined,
      hostDiceId: validHostDice,
      rules: rules as Partial<GameRulesConfig>,
    });

    const targetAI = Math.max(0, Math.min(state.rules.maxPlayers - 1, Number(aiCount) || 0));
    const diffs: AIDifficulty[] = ['beginner', 'normal', 'advanced', 'expert', 'tycoon_master'];
    for (let i = 0; i < targetAI; i++) {
      const diff = diffs.includes(aiDifficulty as AIDifficulty)
        ? (aiDifficulty as AIDifficulty)
        : 'normal';
      state.players.push(
        createPlayer({
          name: pickAIName(state.players.map((p) => p.name)),
          colorIndex: state.players.length,
          isAI: true,
          aiDifficulty: diff,
          aiStrategy: pickAIStrategy(i),
          startingCapital: state.rules.startingCapital,
        })
      );
    }

    if (autoStart && state.players.length >= state.rules.minPlayers) {
      startMatch(state, state.players[0].id);
    }

    // Durable Object เป็นเจ้าของ state จริง
    await writeRoomState(state);

    const sessionOwner = sanitizeOwnerId(hostUserId || hostPlayerId);
    if (sessionOwner) {
      await EmpireDatabaseService.startNewGameSession({
        ownerId: sessionOwner,
        roomCode: state.roomCode,
        matchName: state.matchName,
        displayName: String(hostName).slice(0, 28),
      });
    }

    res.status(201).json({ roomCode: state.roomCode, playerId: state.players[0].id, state });
  })
);

app.get(
  '/api/rooms/:roomCode',
  ah(async (req, res) => {
    const code = String(req.params.roomCode || '').toUpperCase();
    const viewerId = req.query.playerId ? String(req.query.playerId) : undefined;
    const state = await readRoomState(code, viewerId);
    if (!state) return res.status(404).json({ error: 'ไม่พบห้องแข่งขันนี้' });
    res.json({ state });
  })
);

app.get(
  '/api/rooms/:roomCode/financial-intelligence/:playerId',
  ah(async (req, res) => {
    const code = String(req.params.roomCode || '').toUpperCase();
    const targetPlayerId = String(req.params.playerId || '');
    const state = await readRoomState(code, targetPlayerId);
    if (!state) return res.status(404).json({ error: 'ไม่พบห้องแข่งขันนี้' });
    const snapshot = FinancialEngine.buildPlayerSnapshot(state, targetPlayerId);
    if (!snapshot) return res.status(404).json({ error: 'ไม่พบข้อมูลผู้เล่นในห้องนี้' });
    res.json({ snapshot });
  })
);

app.post(
  '/api/rooms/restore',
  ah(async (req, res) => {
    const { snapshot, requesterName = 'ผู้บริหาร' } = req.body || {};
    if (
      !snapshot ||
      !snapshot.roomCode ||
      !Array.isArray(snapshot.players) ||
      !Array.isArray(snapshot.tiles)
    ) {
      return res.status(400).json({ error: 'ข้อมูลสำรองของแมตช์ไม่ถูกต้อง' });
    }

    const restored = sanitizeStateForRestore(snapshot as MatchState);
    restored.roomCode =
      String(restored.roomCode).toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 12) || 'REST01';
    restored.updatedAt = Date.now();
    restored.turnDeadline = Date.now() + restored.rules.turnTimerSec * 1000;
    addSystemChat(restored, `${requesterName} กู้คืนสถานะแมตช์จากข้อมูลสำรองที่ตรวจสอบแล้ว`);

    await writeRoomState(restored);

    const humanSeat = restored.players.find((p) => !p.isAI) || restored.players[0];
    res.json({ roomCode: restored.roomCode, playerId: humanSeat?.id, state: restored });
  })
);

// ---------------------------------------------------------------------------
// Simulation
// ---------------------------------------------------------------------------

app.post('/api/simulate', (req, res) => {
  const playerCount = Number(req.body?.playerCount) || 4;
  const rounds = Number(req.body?.rounds) || 30;
  const report = runEconomySimulation(playerCount, rounds);
  res.json({ report });
});

// ---------------------------------------------------------------------------
// Cosmetic Fashion Shop (pure — ไม่แตะ storage)
// ---------------------------------------------------------------------------

app.post('/api/shop/purchase', (req, res) => {
  const { itemId, styleCoins = 0, ownedItemIds = [] } = req.body || {};
  const item = FASHION_CATALOG.find((x) => x.id === String(itemId));
  if (!item) return res.status(404).json({ ok: false, error: 'ไม่พบไอเทมแฟชั่นในแคตตาล็อก' });

  const owned = Array.isArray(ownedItemIds) ? ownedItemIds.map(String) : [];
  if (owned.includes(item.id)) {
    return res.status(400).json({ ok: false, error: 'คุณมีไอเทมชิ้นนี้อยู่ในคลังแล้ว' });
  }
  if (item.unlockRequirement && item.price === 0) {
    return res
      .status(400)
      .json({ ok: false, error: 'ไอเทมนี้ปลดล็อกได้จากการทำภารกิจคอลเลกชันเท่านั้น' });
  }

  const effectivePrice = getEffectiveItemPrice(item);
  const balance = Math.max(0, Math.floor(Number(styleCoins) || 0));
  if (balance < effectivePrice) {
    return res.status(400).json({
      ok: false,
      error: `เหรียญแฟชั่นไม่เพียงพอ (ต้องการ ${effectivePrice.toLocaleString('th-TH')} เหรียญ)`,
    });
  }

  const purchaseRecord = {
    id: `pur_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
    itemId: item.id,
    itemNameTh: item.nameTh,
    itemNameEn: item.nameEn,
    pricePaid: effectivePrice,
    originalPrice: item.price,
    discountPercent: item.discountPercent || 0,
    purchasedAt: Date.now(),
  };

  return res.json({
    ok: true,
    item,
    styleCoins: balance - effectivePrice,
    ownedItemIds: [...owned, item.id],
    purchaseRecord,
    message: `ซื้อ "${item.nameTh}" สำเร็จ!`,
  });
});

app.post('/api/shop/claim-reward', (req, res) => {
  const { itemId, stats = {}, ownedItemIds = [], claimedRewardIds = [] } = req.body || {};
  const item = FASHION_CATALOG.find((x) => x.id === String(itemId) && x.unlockRequirement);
  if (!item || !item.unlockRequirement) {
    return res.status(404).json({ ok: false, error: 'ไม่พบรางวัลคอลเลกชันนี้' });
  }

  const claimed = Array.isArray(claimedRewardIds) ? claimedRewardIds.map(String) : [];
  if (claimed.includes(item.unlockRequirement.id)) {
    return res.status(400).json({ ok: false, error: 'รับรางวัลนี้ไปแล้ว' });
  }

  const currentMetric = Number((stats as Record<string, unknown>)[item.unlockRequirement.metric] || 0);
  if (currentMetric < item.unlockRequirement.target) {
    return res.status(400).json({
      ok: false,
      error: `ยังไม่ถึงเงื่อนไข (${currentMetric.toLocaleString('th-TH')} / ${item.unlockRequirement.target.toLocaleString('th-TH')})`,
    });
  }

  const owned = Array.isArray(ownedItemIds) ? ownedItemIds.map(String) : [];
  return res.json({
    ok: true,
    item,
    ownedItemIds: owned.includes(item.id) ? owned : [...owned, item.id],
    claimedRewardIds: [...claimed, item.unlockRequirement.id],
    bonusCoins: 250,
    message: `ปลดล็อกรางวัล "${item.nameTh}" + 250 เหรียญแฟชั่น!`,
  });
});

// ---------------------------------------------------------------------------
// Neon Hub / Lucky Wheel / Dice / Events
// ---------------------------------------------------------------------------

app.get(
  '/api/neon/hub',
  ah(async (req, res) => {
    const playerKey = sanitizePlayerKey(req.query.playerKey) || 'guest_tycoon';
    const includeAll =
      req.query.includeAll === '1' && isAuthorizedAdminEmail(req.headers['x-admin-email']);
    res.json(await getNeonHubState(playerKey, includeAll));
  })
);

app.post(
  '/api/lucky-wheel/spin',
  ah(async (req, res) => {
    const playerKey = sanitizePlayerKey(req.body?.playerKey);
    if (!playerKey) return res.status(400).json({ ok: false, error: 'รหัสผู้เล่นไม่ถูกต้อง' });

    const roomCodeRaw =
      typeof req.body?.roomCode === 'string' ? req.body.roomCode.toUpperCase() : '';
    const matchPlayerId = typeof req.body?.playerId === 'string' ? req.body.playerId : null;

    const activeMatch = roomCodeRaw ? await readRoomState(roomCodeRaw, matchPlayerId || undefined) : null;

    const result = await spinLuckyWheelServer({ playerKey, activeMatch, matchPlayerId });
    if (!result.ok) return res.status(400).json(result);

    if (result.creditedToMatch && activeMatch) {
      addSystemChat(
        activeMatch,
        `วงล้อเสี่ยงโชค! ผู้เล่นได้รับโบนัสเงินสด ${result.segment?.amount.toLocaleString('th-TH')} ฿ เข้าบัญชีในแมตช์`
      );
      activeMatch.updatedAt = Date.now();
      // เขียนกลับเข้า DO — DO จะ broadcast ให้ผู้เล่นทุกคนในห้อง
      await writeRoomState(activeMatch);
    }

    return res.json(result);
  })
);

app.post(
  '/api/dice/equip',
  ah(async (req, res) => {
    const playerKey = sanitizePlayerKey(req.body?.playerKey);
    if (!playerKey) return res.status(400).json({ ok: false, error: 'รหัสผู้เล่นไม่ถูกต้อง' });
    const result = await equipDiceServer(playerKey, req.body?.diceId);
    if (!result.ok) return res.status(400).json(result);
    return res.json(result);
  })
);

app.post(
  '/api/dice/unlock',
  ah(async (req, res) => {
    const playerKey = sanitizePlayerKey(req.body?.playerKey);
    if (!playerKey) return res.status(400).json({ ok: false, error: 'รหัสผู้เล่นไม่ถูกต้อง' });
    const result = await unlockDiceServer(playerKey, req.body?.diceId);
    if (!result.ok) return res.status(400).json(result);
    return res.json(result);
  })
);

app.post(
  '/api/events/:eventId/join',
  ah(async (req, res) => {
    const playerKey = sanitizePlayerKey(req.body?.playerKey);
    if (!playerKey) return res.status(400).json({ ok: false, error: 'รหัสผู้เล่นไม่ถูกต้อง' });
    const result = await joinEventServer(playerKey, req.params.eventId);
    if (!result.ok) return res.status(400).json(result);
    return res.json(result);
  })
);

// ---------------------------------------------------------------------------
// Player Profile & AI Avatar Studio
// ---------------------------------------------------------------------------

app.get(
  '/api/profile/avatars/:fileName',
  ah(async (req, res) => {
    const svg = await PlayerProfileService.getAvatarSvg(String(req.params.fileName || ''));
    if (!svg) return res.status(404).send('Avatar not found');
    res.setHeader('Content-Type', 'image/svg+xml; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    return res.send(svg);
  })
);

app.get(
  '/api/profile/:playerKey',
  ah(async (req, res) => {
    const key = sanitizePlayerKey(req.params.playerKey) || 'guest_tycoon';
    const displayName =
      typeof req.query.displayName === 'string' ? req.query.displayName : undefined;
    const profile = await PlayerProfileService.getOrCreateProfile(key, displayName);
    const pub = await PlayerProfileService.getPublicProfile(key);
    return res.json({ ok: true, ...pub, profile });
  })
);

app.get(
  '/api/profile/:playerKey/public',
  ah(async (req, res) => {
    const key = sanitizePlayerKey(req.params.playerKey) || 'guest_tycoon';
    const pub = await PlayerProfileService.getPublicProfile(key);
    return res.json({ ok: true, ...pub });
  })
);

app.post(
  '/api/profile/:playerKey/update',
  ah(async (req, res) => {
    const key = sanitizePlayerKey(req.params.playerKey);
    if (!key) return res.status(400).json({ ok: false, error: 'รหัสโปรไฟล์ไม่ถูกต้อง' });
    const result = await PlayerProfileService.updateProfileSettings(key, req.body || {});
    if (!result.ok) return res.status(400).json(result);
    const pub = await PlayerProfileService.getPublicProfile(key);
    return res.json({ ok: true, ...pub });
  })
);

app.post(
  '/api/profile/:playerKey/avatar/generate',
  ah(async (req, res) => {
    const key = sanitizePlayerKey(req.params.playerKey);
    if (!key) return res.status(400).json({ ok: false, error: 'รหัสโปรไฟล์ไม่ถูกต้อง' });
    const result = await PlayerProfileService.generateNewAvatar(key, req.body || {});
    if (!result.ok) return res.status(400).json(result);
    const pub = await PlayerProfileService.getPublicProfile(key);
    return res.json({ ok: true, avatar: result.avatar, ...pub });
  })
);

app.post(
  '/api/profile/:playerKey/claim-milestone',
  ah(async (req, res) => {
    const key = sanitizePlayerKey(req.params.playerKey);
    if (!key) return res.status(400).json({ ok: false, error: 'รหัสโปรไฟล์ไม่ถูกต้อง' });
    const tierNumber = Number(req.body?.tierNumber || 0);
    const result = await PlayerProfileService.claimRankMilestone(key, tierNumber);
    if (!result.ok) return res.status(400).json(result);
    const pub = await PlayerProfileService.getPublicProfile(key);
    return res.json({
      ok: true,
      expGranted: result.expGranted,
      leveledUp: result.leveledUp,
      ...pub,
    });
  })
);

// ---------------------------------------------------------------------------
// Persistent Empire Portfolio
// ---------------------------------------------------------------------------

app.get('/api/empire/catalog', (_req, res) => {
  return res.json({ ok: true, catalog: EMPIRE_CATALOG });
});

app.get(
  '/api/empire/:playerId',
  ah(async (req, res) => {
    const ownerId = sanitizeOwnerId(req.params.playerId);
    if (!ownerId) return res.status(400).json({ ok: false, error: 'รหัสผู้เล่นไม่ถูกต้อง' });
    const displayName =
      typeof req.query.displayName === 'string' ? req.query.displayName : undefined;
    try {
      const snapshot = await EmpireDatabaseService.getFullSnapshot(env.DB, ownerId, displayName);
      return res.json({ ok: true, snapshot });
    } catch (err) {
      return res.status(400).json({
        ok: false,
        error: err instanceof Error ? err.message : 'ไม่สามารถโหลดข้อมูลอาณาจักรได้',
      });
    }
  })
);

app.post(
  '/api/empire/:playerId/purchase',
  ah(async (req, res) => {
    const ownerId = sanitizeOwnerId(req.params.playerId);
    if (!ownerId) return res.status(400).json({ ok: false, error: 'รหัสผู้เล่นไม่ถูกต้อง' });
    const result = await EmpireDatabaseService.purchaseAsset(env.DB, {
      ownerId,
      catalogId: String(req.body?.catalogId || ''),
      quantity: Number(req.body?.quantity || 1),
      idempotencyKey: String(req.body?.idempotencyKey || ''),
      displayName: typeof req.body?.displayName === 'string' ? req.body.displayName : undefined,
      clientSuppliedPrice:
        typeof req.body?.expectedPrice === 'number' ? req.body.expectedPrice : undefined,
    });
    if (!result.ok) return res.status(result.duplicate ? 409 : 400).json(result);
    return res.status(201).json(result);
  })
);

app.post(
  '/api/empire/:playerId/upgrade',
  ah(async (req, res) => {
    const ownerId = sanitizeOwnerId(req.params.playerId);
    if (!ownerId) return res.status(400).json({ ok: false, error: 'รหัสผู้เล่นไม่ถูกต้อง' });
    const result = await EmpireDatabaseService.upgradeAsset(env.DB, {
      ownerId,
      assetId: String(req.body?.assetId || ''),
      idempotencyKey: String(req.body?.idempotencyKey || ''),
    });
    if (!result.ok) return res.status(result.duplicate ? 409 : 400).json(result);
    return res.json(result);
  })
);

app.post(
  '/api/empire/:playerId/sell',
  ah(async (req, res) => {
    const ownerId = sanitizeOwnerId(req.params.playerId);
    if (!ownerId) return res.status(400).json({ ok: false, error: 'รหัสผู้เล่นไม่ถูกต้อง' });
    const result = await EmpireDatabaseService.sellAsset(env.DB, {
      ownerId,
      assetId: String(req.body?.assetId || ''),
      idempotencyKey: String(req.body?.idempotencyKey || ''),
    });
    if (!result.ok) return res.status(result.duplicate ? 409 : 400).json(result);
    return res.json(result);
  })
);

app.post(
  '/api/empire/:playerId/subsidiary',
  ah(async (req, res) => {
    const ownerId = sanitizeOwnerId(req.params.playerId);
    if (!ownerId) return res.status(400).json({ ok: false, error: 'รหัสผู้เล่นไม่ถูกต้อง' });
    const result = await EmpireDatabaseService.createSubsidiary(env.DB, {
      ownerId,
      parentBusinessId: String(req.body?.parentBusinessId || ''),
      nameTh: String(req.body?.nameTh || ''),
      sector: String(req.body?.sector || 'Strategic Ventures'),
      ownershipPct: Number(req.body?.ownershipPct || 80),
      idempotencyKey: String(req.body?.idempotencyKey || ''),
    });
    if (!result.ok) return res.status(result.duplicate ? 409 : 400).json(result);
    return res.status(201).json(result);
  })
);

app.post(
  '/api/empire/:playerId/collect-yield',
  ah(async (req, res) => {
    const ownerId = sanitizeOwnerId(req.params.playerId);
    if (!ownerId) return res.status(400).json({ ok: false, error: 'รหัสผู้เล่นไม่ถูกต้อง' });
    const result = await EmpireDatabaseService.collectEmpireYield(env.DB, {
      ownerId,
      idempotencyKey: String(req.body?.idempotencyKey || ''),
    });
    if (!result.ok) return res.status(result.duplicate ? 409 : 400).json(result);
    return res.json(result);
  })
);

app.post(
  '/api/empire/:playerId/session/start',
  ah(async (req, res) => {
    const ownerId = sanitizeOwnerId(req.params.playerId);
    if (!ownerId) return res.status(400).json({ ok: false, error: 'รหัสผู้เล่นไม่ถูกต้อง' });
    const result = await EmpireDatabaseService.startNewGameSession({
      ownerId,
      roomCode: String(req.body?.roomCode || `S${Date.now().toString(36).slice(-5).toUpperCase()}`),
      matchName: String(req.body?.matchName || 'เกมเศรษฐีรอบใหม่'),
      displayName: typeof req.body?.displayName === 'string' ? req.body.displayName : undefined,
    });
    if (!result.ok) return res.status(400).json(result);
    return res.status(201).json(result);
  })
);

app.post(
  '/api/empire/:playerId/session/reward',
  ah(async (req, res) => {
    const ownerId = sanitizeOwnerId(req.params.playerId);
    if (!ownerId) return res.status(400).json({ ok: false, error: 'รหัสผู้เล่นไม่ถูกต้อง' });
    const result = await EmpireDatabaseService.creditMatchReward(env.DB, {
      ownerId,
      roomCode: String(req.body?.roomCode || 'MATCH'),
      finalMatchNetWorth: Number(req.body?.finalMatchNetWorth || 0),
      wonMatch: Boolean(req.body?.wonMatch),
      idempotencyKey: String(req.body?.idempotencyKey || ''),
    });
    if (!result.ok) return res.status(result.duplicate ? 409 : 400).json(result);
    return res.json(result);
  })
);

app.get(
  '/api/empire/:playerId/backup',
  ah(async (req, res) => {
    const ownerId = sanitizeOwnerId(req.params.playerId);
    if (!ownerId) return res.status(400).json({ ok: false, error: 'รหัสผู้เล่นไม่ถูกต้อง' });
    const backup = await EmpireDatabaseService.exportBackup(env.DB, ownerId);
    return res.json({ ok: true, backup });
  })
);

app.post(
  '/api/empire/:playerId/backup/restore',
  ah(async (req, res) => {
    const ownerId = sanitizeOwnerId(req.params.playerId);
    if (!ownerId) return res.status(400).json({ ok: false, error: 'รหัสผู้เล่นไม่ถูกต้อง' });
    const result = await EmpireDatabaseService.restoreBackup(env.DB, ownerId, req.body?.backup);
    if (!result.ok) return res.status(400).json(result);
    return res.json(result);
  })
);

// ---------------------------------------------------------------------------
// Admin Schedule Controls
// ---------------------------------------------------------------------------

const requireAdmin = (
  req: express.Request,
  res: express.Response,
  next: express.NextFunction
) => {
  if (!isAuthorizedAdminEmail(req.headers['x-admin-email'])) {
    return res.status(403).json({ ok: false, error: 'สิทธิ์ไม่เพียงพอ (เฉพาะผู้ดูแลระบบ)' });
  }
  next();
};

app.post(
  '/api/admin/announcements',
  requireAdmin,
  ah(async (req, res) => {
    const result = await adminCreateAnnouncement(req.body || {});
    if (!result.ok) return res.status(400).json(result);
    return res.status(201).json(result);
  })
);

app.patch(
  '/api/admin/announcements/:id',
  requireAdmin,
  ah(async (req, res) => {
    const result = await adminToggleAnnouncement(
      String(req.params.id || ''),
      Boolean(req.body?.active)
    );
    if (!result.ok) return res.status(404).json(result);
    return res.json(result);
  })
);

app.delete(
  '/api/admin/announcements/:id',
  requireAdmin,
  ah(async (req, res) => {
    const result = await adminDeleteAnnouncement(String(req.params.id || ''));
    if (!result.ok) return res.status(404).json(result);
    return res.json(result);
  })
);

app.post(
  '/api/admin/events',
  requireAdmin,
  ah(async (req, res) => {
    const result = await adminCreateEvent(req.body || {});
    if (!result.ok) return res.status(400).json(result);
    return res.status(201).json(result);
  })
);

app.patch(
  '/api/admin/events/:id',
  requireAdmin,
  ah(async (req, res) => {
    const result = await adminUpdateEvent(String(req.params.id || ''), req.body || {});
    if (!result.ok) return res.status(400).json(result);
    return res.json(result);
  })
);

app.delete(
  '/api/admin/events/:id',
  requireAdmin,
  ah(async (req, res) => {
    const result = await adminDeleteEvent(String(req.params.id || ''));
    if (!result.ok) return res.status(404).json(result);
    return res.json(result);
  })
);

// ---------------------------------------------------------------------------
// Error handler — ต้องอยู่ล่างสุดก่อน listen
// ---------------------------------------------------------------------------

app.use(
  (
    err: unknown,
    _req: express.Request,
    res: express.Response,
    _next: express.NextFunction
  ) => {
    console.error('Unhandled route error:', err);
    if (res.headersSent) return;
    res.status(500).json({
      ok: false,
      error: err instanceof Error ? err.message : 'เกิดข้อผิดพลาดภายในเซิร์ฟเวอร์',
    });
  }
);

// static assets ถูกเสิร์ฟโดย [assets] binding ใน wrangler.toml ไม่ใช่ Express
// httpServerHandler ต้องมี listen() ที่ port 3000
app.listen(3000);

const expressHandler = httpServerHandler({ port: 3000 });

export { RoomDurableObject } from './src/server/roomDurableObject.ts';

interface Env {
  DB: D1Database;
  ROOMS: DurableObjectNamespace;
}

export default {
  async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    // WebSocket ต้อง intercept ก่อนถึง Express — Express รับ WS ไม่ได้
    const wsMatch = new URL(request.url).pathname.match(/^\/api\/rooms\/([A-Za-z0-9]+)\/ws$/);
    if (wsMatch && (request.headers.get('Upgrade') || '').toLowerCase() === 'websocket') {
      const code = wsMatch[1].toUpperCase();
      const ns = env.ROOMS;
      const target = new URL(request.url);
      target.pathname = '/__room/ws';
      return ns.get(ns.idFromName(code)).fetch(new Request(target.toString(), request));
    }

    return expressHandler.fetch(request, env, ctx);
  },
} satisfies ExportedHandler<Env>;





