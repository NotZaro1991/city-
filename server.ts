import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { WebSocket, WebSocketServer } from 'ws';
import {
  acknowledgeSpecialEvent,
  addSystemChat,
  bankOperation,
  buildBusiness,
  buyProperty,
  createMatchState,
  createPlayer,
  declareBankruptcy,
  endMatchManually,
  endTurn,
  getActivePlayer,
  launchCompanyIPO,
  liquidateAsset,
  manageBusiness,
  placeAuctionBid,
  postChatMessage,
  proposePropertyTrade,
  respondPropertyTrade,
  rollDiceAndMove,
  sanitizeStateForRestore,
  selectPropertyBuildingModel,
  sellPropertyToMarket,
  settleAuction,
  startMatch,
  startPropertyAuction,
  toggleMortgageProperty,
  tradeStock,
  triggerRandomActivity,
  updatePlayerAvatar,
  upgradeProperty,
} from './src/server/gameEngine.ts';
import {
  executeAITurn,
  pickAIName,
  pickAIStrategy,
  runEconomySimulation,
} from './src/server/aiEngine.ts';
import {
  activateTakeoverDefense,
  buyCorporateShares,
  executeLeveragedBuyout,
  manageControlledCompany,
  placeTakeoverAuctionBid,
  respondFriendlyOffer,
  sellCorporateShares,
  settleTakeoverAuction,
  startTakeoverAuction,
  submitFriendlyOffer,
  type CorporateMgmtAction,
} from './src/server/takeoverEngine.ts';
import { FASHION_CATALOG, getEffectiveItemPrice } from './src/shared/avatarCatalog.ts';
import { isValidDiceId } from './src/shared/neonCatalog.ts';
import { FINANCIAL_GOALS_8, type FinancialGoalId } from './src/shared/financialIntelligenceTypes.ts';
import { FinancialEngine, FinancialHistoryService } from './src/server/services/financial/index.ts';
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
import { AuctionService } from './src/server/services/AuctionService.ts';
import { InventoryService } from './src/server/services/InventoryService.ts';
import { LuckyEventService } from './src/server/services/LuckyEventService.ts';
import { PlayerProfileService } from './src/server/services/PlayerProfileService.ts';
import { EmpireDatabaseService, sanitizeOwnerId } from './src/server/services/EmpireDatabaseService.ts';
import { EMPIRE_CATALOG } from './src/shared/empireCatalog.ts';
import { buildPublicProfileBadge } from './src/shared/profileCatalog.ts';
import type {
  AIDifficulty,
  AIStrategy,
  AvatarAnimState,
  AvatarConfig,
  BankruptcyRule,
  CorporateStrategy,
  ExcessiveDoublesPenalty,
  GameRulesConfig,
  LiquidationMethod,
  LoanProductType,
  MatchState,
  RandomActivityKind,
} from './src/shared/types.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const SAVE_DIR = path.resolve(__dirname, 'data/rooms');
fs.mkdirSync(SAVE_DIR, { recursive: true });

interface ClientSocket extends WebSocket {
  clientId?: string;
  roomCode?: string;
  playerId?: string;
  isSpectator?: boolean;
}

const rooms = new Map<string, MatchState>();
const roomSockets = new Map<string, Set<ClientSocket>>();
const aiLastStepAt = new Map<string, number>();

function persistRoomToDisk(state: MatchState): void {
  try {
    const filePath = path.join(SAVE_DIR, `${state.roomCode}.json`);
    const tmpPath = `${filePath}.tmp`;
    // Omit ephemeral per-viewer financialIntelligence snapshot from persisted room JSON
    const { financialIntelligence: _omitFi, ...persistable } = state;
    void _omitFi;
    fs.writeFileSync(tmpPath, JSON.stringify(persistable), 'utf-8');
    fs.renameSync(tmpPath, filePath);
  } catch (err) {
    console.error('Failed to snapshot room to disk:', err);
  }
}

const ROOM_TTL_MS = 24 * 60 * 60 * 1000; // 1 วัน ลบห้องอัตโนมัติ
const MAX_PUBLIC_ROOMS = 4; // แสดงและคงไว้สูงสุด 4 ห้องเมื่อรีเฟรช

function deleteRoomFromDisk(roomCode: string): void {
  try {
    const filePath = path.join(SAVE_DIR, `${roomCode}.json`);
    if (fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
    }
  } catch (err) {
    console.error(`Failed to remove expired room snapshot ${roomCode}:`, err);
  }
}

function getRoomCreatedAt(state: MatchState): number {
  return typeof state.createdAt === 'number' && state.createdAt > 0
    ? state.createdAt
    : state.updatedAt || Date.now();
}

function pruneRooms(enforceMaxFour = false): { expiredRemoved: number; trimmedRemoved: number; remaining: number } {
  const now = Date.now();
  let expiredRemoved = 0;
  let trimmedRemoved = 0;

  // 1. ลบห้องที่เปิดเกิน 1 วัน (24 ชั่วโมง) อัตโนมัติ
  for (const [code, state] of Array.from(rooms.entries())) {
    const createdAt = getRoomCreatedAt(state);
    if (now - createdAt >= ROOM_TTL_MS) {
      rooms.delete(code);
      roomSockets.delete(code);
      aiLastStepAt.delete(code);
      deleteRoomFromDisk(code);
      expiredRemoved += 1;
    }
  }

  // 2. เมื่อรีเฟรชห้อง ให้คงเหลือสูงสุด 4 ห้องที่ใหม่หรือกำลังใช้งานอยู่
  if (enforceMaxFour && rooms.size > MAX_PUBLIC_ROOMS) {
    const sorted = Array.from(rooms.entries()).sort((a, b) => {
      const aActiveSockets = roomSockets.get(a[0])?.size || 0;
      const bActiveSockets = roomSockets.get(b[0])?.size || 0;
      if (aActiveSockets !== bActiveSockets) return bActiveSockets - aActiveSockets;
      return (b[1].updatedAt || 0) - (a[1].updatedAt || 0);
    });
    const toRemove = sorted.slice(MAX_PUBLIC_ROOMS);
    for (const [code] of toRemove) {
      rooms.delete(code);
      roomSockets.delete(code);
      aiLastStepAt.delete(code);
      deleteRoomFromDisk(code);
      trimmedRemoved += 1;
    }
  }

  return { expiredRemoved, trimmedRemoved, remaining: rooms.size };
}

function formatPublicRoomSummary(r: MatchState, now: number) {
  const createdAt = getRoomCreatedAt(r);
  const expiresAt = createdAt + ROOM_TTL_MS;
  const remainingMs = Math.max(0, expiresAt - now);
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
    remainingMs,
  };
}

function loadRoomsFromDisk(): void {
  try {
    const now = Date.now();
    const files = fs.readdirSync(SAVE_DIR).filter((f) => f.endsWith('.json'));
    for (const f of files) {
      try {
        const filePath = path.join(SAVE_DIR, f);
        const raw = fs.readFileSync(filePath, 'utf-8');
        const parsed = JSON.parse(raw) as MatchState;
        if (parsed && parsed.roomCode && Array.isArray(parsed.players) && Array.isArray(parsed.tiles)) {
          const createdAt = getRoomCreatedAt(parsed);
          if (now - createdAt >= ROOM_TTL_MS) {
            try {
              fs.unlinkSync(filePath);
            } catch {
              // ignore
            }
            continue;
          }
          sanitizeStateForRestore(parsed);
          // Mark human players disconnected until they reconnect
          for (const p of parsed.players) {
            if (!p.isAI) p.isConnected = false;
          }
          rooms.set(parsed.roomCode, parsed);
        }
      } catch {
        // Ignore corrupted partial file
      }
    }
    pruneRooms(true);
    if (rooms.size > 0) {
      console.log(`Recovered ${rooms.size} match room(s) from crash-recovery snapshots (max ${MAX_PUBLIC_ROOMS}, 24h TTL).`);
    }
  } catch {
    // Directory newly created
  }
}

function broadcastRoomState(roomCode: string, toast?: string): void {
  const state = rooms.get(roomCode);
  if (!state) return;
  persistRoomToDisk(state);
  const sockets = roomSockets.get(roomCode);
  if (!sockets) return;
  for (const ws of sockets) {
    if (ws.readyState === WebSocket.OPEN) {
      // Mask hidden sealed bids & private financial intelligence strictly per viewer!
      const viewerSafeState = AuctionService.sanitizeStateForViewer(state, ws.playerId);
      FinancialEngine.attachSanitizedIntelligenceForViewer(state, viewerSafeState, ws.playerId);
      ws.send(JSON.stringify({ type: 'state:sync', state: viewerSafeState, toast }));
    }
  }
}

function sendError(ws: ClientSocket, message: string): void {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify({ type: 'error', message }));
  }
}

async function startServer() {
  loadRoomsFromDisk();

  const app = express();
  app.use(express.json({ limit: '4mb' }));

  // Health & Monitoring
  app.get('/api/health', (_req, res) => {
    let connectedClients = 0;
    for (const set of roomSockets.values()) connectedClients += set.size;
    res.json({
      status: 'ok',
      activeRooms: rooms.size,
      connectedClients,
      uptimeSec: Math.round(process.uptime()),
    });
  });

  // Auto-prune expired >24h rooms every 5 minutes
  setInterval(() => {
    pruneRooms(false);
  }, 5 * 60 * 1000);

  // List Rooms (Auto-expire > 1 day & display max 4 active rooms)
  app.get('/api/rooms', (_req, res) => {
    pruneRooms(false);
    const now = Date.now();
    const list = Array.from(rooms.values())
      .map((r) => formatPublicRoomSummary(r, now))
      .sort((a, b) => b.updatedAt - a.updatedAt)
      .slice(0, MAX_PUBLIC_ROOMS);
    res.json({ rooms: list, maxRooms: MAX_PUBLIC_ROOMS, ttlHours: 24 });
  });

  // Refresh & Trim Public Rooms down to 4 active rooms (1-day auto-expiry)
  app.post('/api/rooms/refresh', (_req, res) => {
    const stats = pruneRooms(true);
    const now = Date.now();
    const list = Array.from(rooms.values())
      .map((r) => formatPublicRoomSummary(r, now))
      .sort((a, b) => b.updatedAt - a.updatedAt)
      .slice(0, MAX_PUBLIC_ROOMS);
    res.json({
      rooms: list,
      maxRooms: MAX_PUBLIC_ROOMS,
      ttlHours: 24,
      expiredRemoved: stats.expiredRemoved,
      trimmedRemoved: stats.trimmedRemoved,
    });
  });

  // Create Match Room
  app.post('/api/rooms', (req, res) => {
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

    const validHostDice = typeof hostDiceId === 'string' && isValidDiceId(hostDiceId) ? hostDiceId : 'classic_white';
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
      const diff = diffs.includes(aiDifficulty as AIDifficulty) ? (aiDifficulty as AIDifficulty) : 'normal';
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

    rooms.set(state.roomCode, state);
    persistRoomToDisk(state);

    // Bridge new Game Session to Persistent Empire without touching any persistent_assets
    const sessionOwner = sanitizeOwnerId(hostUserId || hostPlayerId);
    if (sessionOwner) {
      EmpireDatabaseService.startNewGameSession({
        ownerId: sessionOwner,
        roomCode: state.roomCode,
        matchName: state.matchName,
        displayName: String(hostName).slice(0, 28),
      });
    }

    res.status(201).json({
      roomCode: state.roomCode,
      playerId: state.players[0].id,
      state,
    });
  });

  // Fetch specific Room State (sanitized per optional viewer playerId)
  app.get('/api/rooms/:roomCode', (req, res) => {
    const code = String(req.params.roomCode || '').toUpperCase();
    const state = rooms.get(code);
    if (!state) return res.status(404).json({ error: 'ไม่พบห้องแข่งขันนี้' });
    const viewerId = req.query.playerId ? String(req.query.playerId) : undefined;
    const viewerSafeState = AuctionService.sanitizeStateForViewer(state, viewerId);
    FinancialEngine.attachSanitizedIntelligenceForViewer(state, viewerSafeState, viewerId);
    res.json({ state: viewerSafeState });
  });

  // Read-only Server-Authoritative AI Financial Intelligence endpoint (per player)
  app.get('/api/rooms/:roomCode/financial-intelligence/:playerId', (req, res) => {
    const code = String(req.params.roomCode || '').toUpperCase();
    const state = rooms.get(code);
    if (!state) return res.status(404).json({ error: 'ไม่พบห้องแข่งขันนี้' });
    const targetPlayerId = String(req.params.playerId || '');
    const snapshot = FinancialEngine.buildPlayerSnapshot(state, targetPlayerId);
    if (!snapshot) return res.status(404).json({ error: 'ไม่พบข้อมูลผู้เล่นในห้องนี้' });
    res.json({ snapshot });
  });

  // Restore Saved Match (Server crash recovery / Cloud Save Restore)
  app.post('/api/rooms/restore', (req, res) => {
    const { snapshot, requesterName = 'ผู้บริหาร' } = req.body || {};
    if (!snapshot || !snapshot.roomCode || !Array.isArray(snapshot.players) || !Array.isArray(snapshot.tiles)) {
      return res.status(400).json({ error: 'ข้อมูลสำรองของแมตช์ไม่ถูกต้อง' });
    }
    const restored = sanitizeStateForRestore(snapshot as MatchState);
    restored.roomCode = String(restored.roomCode).toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 12) || 'REST01';
    restored.updatedAt = Date.now();
    restored.turnDeadline = Date.now() + restored.rules.turnTimerSec * 1000;
    addSystemChat(restored, `${requesterName} กู้คืนสถานะแมตช์จากข้อมูลสำรองที่ตรวจสอบแล้ว`);
    rooms.set(restored.roomCode, restored);
    persistRoomToDisk(restored);
    broadcastRoomState(restored.roomCode, 'กู้คืนแมตช์จากข้อมูลสำรองสำเร็จ');
    const humanSeat = restored.players.find((p) => !p.isAI) || restored.players[0];
    res.json({ roomCode: restored.roomCode, playerId: humanSeat?.id, state: restored });
  });

  // Automated Economy Simulation Endpoint (Admin / QA Verification)
  app.post('/api/simulate', (req, res) => {
    const playerCount = Number(req.body?.playerCount) || 4;
    const rounds = Number(req.body?.rounds) || 30;
    const report = runEconomySimulation(playerCount, rounds);
    res.json({ report });
  });

  // Authoritative Cosmetic Fashion Shop Validation (Zero Pay-to-Win)
  app.post('/api/shop/purchase', (req, res) => {
    const { itemId, styleCoins = 0, ownedItemIds = [] } = req.body || {};
    const item = FASHION_CATALOG.find((x) => x.id === String(itemId));
    if (!item) return res.status(404).json({ ok: false, error: 'ไม่พบไอเทมแฟชั่นในแคตตาล็อก' });
    const owned = Array.isArray(ownedItemIds) ? ownedItemIds.map(String) : [];
    if (owned.includes(item.id)) {
      return res.status(400).json({ ok: false, error: 'คุณมีไอเทมชิ้นนี้อยู่ในคลังแล้ว' });
    }
    if (item.unlockRequirement && item.price === 0) {
      return res.status(400).json({ ok: false, error: 'ไอเทมนี้ปลดล็อกได้จากการทำภารกิจคอลเลกชันเท่านั้น' });
    }
    const effectivePrice = getEffectiveItemPrice(item);
    const balance = Math.max(0, Math.floor(Number(styleCoins) || 0));
    if (balance < effectivePrice) {
      return res.status(400).json({
        ok: false,
        error: `เหรียญแฟชั่นไม่เพียงพอ (ต้องการ ${effectivePrice.toLocaleString('th-TH')} เหรียญ)`,
      });
    }
    const nextBalance = balance - effectivePrice;
    const nextOwned = [...owned, item.id];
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
      styleCoins: nextBalance,
      ownedItemIds: nextOwned,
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

  // ==========================================
  // SERVER-AUTHORITATIVE NEON HUB, LUCKY WHEEL, DICE & EVENTS APIs
  // ==========================================
  app.get('/api/neon/hub', (req, res) => {
    const playerKey = sanitizePlayerKey(req.query.playerKey) || 'guest_tycoon';
    const includeAll =
      req.query.includeAll === '1' && isAuthorizedAdminEmail(req.headers['x-admin-email']);
    res.json(getNeonHubState(playerKey, includeAll));
  });

  app.post('/api/lucky-wheel/spin', (req, res) => {
    const playerKey = sanitizePlayerKey(req.body?.playerKey);
    if (!playerKey) return res.status(400).json({ ok: false, error: 'รหัสผู้เล่นไม่ถูกต้อง' });

    const roomCodeRaw = typeof req.body?.roomCode === 'string' ? req.body.roomCode.toUpperCase() : '';
    const matchPlayerId = typeof req.body?.playerId === 'string' ? req.body.playerId : null;
    const activeMatch = roomCodeRaw ? rooms.get(roomCodeRaw) || null : null;

    const result = spinLuckyWheelServer({
      playerKey,
      activeMatch,
      matchPlayerId,
    });
    if (!result.ok) {
      return res.status(400).json(result);
    }
    if (result.creditedToMatch && activeMatch) {
      addSystemChat(
        activeMatch,
        `วงล้อเสี่ยงโชค! ผู้เล่นได้รับโบนัสเงินสด ${result.segment?.amount.toLocaleString('th-TH')} ฿ เข้าบัญชีในแมตช์`
      );
      broadcastRoomState(activeMatch.roomCode, result.rewardRecord?.titleTh);
    }
    return res.json(result);
  });

  app.post('/api/dice/equip', (req, res) => {
    const playerKey = sanitizePlayerKey(req.body?.playerKey);
    if (!playerKey) return res.status(400).json({ ok: false, error: 'รหัสผู้เล่นไม่ถูกต้อง' });
    const result = equipDiceServer(playerKey, req.body?.diceId);
    if (!result.ok) return res.status(400).json(result);
    return res.json(result);
  });

  app.post('/api/dice/unlock', (req, res) => {
    const playerKey = sanitizePlayerKey(req.body?.playerKey);
    if (!playerKey) return res.status(400).json({ ok: false, error: 'รหัสผู้เล่นไม่ถูกต้อง' });
    const result = unlockDiceServer(playerKey, req.body?.diceId);
    if (!result.ok) return res.status(400).json(result);
    return res.json(result);
  });

  app.post('/api/events/:eventId/join', (req, res) => {
    const playerKey = sanitizePlayerKey(req.body?.playerKey);
    if (!playerKey) return res.status(400).json({ ok: false, error: 'รหัสผู้เล่นไม่ถูกต้อง' });
    const result = joinEventServer(playerKey, req.params.eventId);
    if (!result.ok) return res.status(400).json(result);
    return res.json(result);
  });

  // ==========================================
  // SERVER-AUTHORITATIVE ADVANCED PLAYER PROFILE & AI AVATAR STUDIO APIs
  // ==========================================
  app.get('/api/profile/avatars/:fileName', (req, res) => {
    const fullPath = PlayerProfileService.resolveAvatarFilePath(String(req.params.fileName || ''));
    if (!fullPath) return res.status(404).send('Avatar not found');
    res.setHeader('Content-Type', 'image/svg+xml; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    return res.sendFile(fullPath);
  });

  app.get('/api/profile/:playerKey', (req, res) => {
    const key = sanitizePlayerKey(req.params.playerKey) || 'guest_tycoon';
    const displayName = typeof req.query.displayName === 'string' ? req.query.displayName : undefined;
    const profile = PlayerProfileService.getOrCreateProfile(key, displayName);
    const pub = PlayerProfileService.getPublicProfile(key);
    return res.json({ ok: true, ...pub, profile });
  });

  app.get('/api/profile/:playerKey/public', (req, res) => {
    const key = sanitizePlayerKey(req.params.playerKey) || 'guest_tycoon';
    const pub = PlayerProfileService.getPublicProfile(key);
    return res.json({ ok: true, ...pub });
  });

  app.post('/api/profile/:playerKey/update', (req, res) => {
    const key = sanitizePlayerKey(req.params.playerKey);
    if (!key) return res.status(400).json({ ok: false, error: 'รหัสโปรไฟล์ไม่ถูกต้อง' });
    const result = PlayerProfileService.updateProfileSettings(key, req.body || {});
    if (!result.ok) return res.status(400).json(result);
    const pub = PlayerProfileService.getPublicProfile(key);
    return res.json({ ok: true, ...pub });
  });

  app.post('/api/profile/:playerKey/avatar/generate', (req, res) => {
    const key = sanitizePlayerKey(req.params.playerKey);
    if (!key) return res.status(400).json({ ok: false, error: 'รหัสโปรไฟล์ไม่ถูกต้อง' });
    const result = PlayerProfileService.generateNewAvatar(key, req.body || {});
    if (!result.ok) return res.status(400).json(result);
    const pub = PlayerProfileService.getPublicProfile(key);
    return res.json({ ok: true, avatar: result.avatar, ...pub });
  });

  app.post('/api/profile/:playerKey/claim-milestone', (req, res) => {
    const key = sanitizePlayerKey(req.params.playerKey);
    if (!key) return res.status(400).json({ ok: false, error: 'รหัสโปรไฟล์ไม่ถูกต้อง' });
    const tierNumber = Number(req.body?.tierNumber || 0);
    const result = PlayerProfileService.claimRankMilestone(key, tierNumber);
    if (!result.ok) return res.status(400).json(result);
    const pub = PlayerProfileService.getPublicProfile(key);
    return res.json({ ok: true, expGranted: result.expGranted, leveledUp: result.leveledUp, ...pub });
  });

  // ==========================================
  // LIVING TYCOON CITY – PERSISTENT EMPIRE PORTFOLIO APIs
  // ==========================================
  app.get('/api/empire/catalog', (_req, res) => {
    return res.json({ ok: true, catalog: EMPIRE_CATALOG });
  });

  app.get('/api/empire/:playerId', (req, res) => {
    const ownerId = sanitizeOwnerId(req.params.playerId);
    if (!ownerId) return res.status(400).json({ ok: false, error: 'รหัสผู้เล่นไม่ถูกต้อง' });
    const displayName = typeof req.query.displayName === 'string' ? req.query.displayName : undefined;
    try {
      const snapshot = EmpireDatabaseService.getFullSnapshot(ownerId, displayName);
      return res.json({ ok: true, snapshot });
    } catch (err) {
      return res.status(400).json({ ok: false, error: err instanceof Error ? err.message : 'ไม่สามารถโหลดข้อมูลอาณาจักรได้' });
    }
  });

  app.post('/api/empire/:playerId/purchase', (req, res) => {
    const ownerId = sanitizeOwnerId(req.params.playerId);
    if (!ownerId) return res.status(400).json({ ok: false, error: 'รหัสผู้เล่นไม่ถูกต้อง' });
    const result = EmpireDatabaseService.purchaseAsset({
      ownerId,
      catalogId: String(req.body?.catalogId || ''),
      quantity: Number(req.body?.quantity || 1),
      idempotencyKey: String(req.body?.idempotencyKey || ''),
      displayName: typeof req.body?.displayName === 'string' ? req.body.displayName : undefined,
      clientSuppliedPrice:
        typeof req.body?.expectedPrice === 'number' ? req.body.expectedPrice : undefined,
    });
    if (!result.ok) {
      return res.status(result.duplicate ? 409 : 400).json(result);
    }
    return res.status(201).json(result);
  });

  app.post('/api/empire/:playerId/upgrade', (req, res) => {
    const ownerId = sanitizeOwnerId(req.params.playerId);
    if (!ownerId) return res.status(400).json({ ok: false, error: 'รหัสผู้เล่นไม่ถูกต้อง' });
    const result = EmpireDatabaseService.upgradeAsset({
      ownerId,
      assetId: String(req.body?.assetId || ''),
      idempotencyKey: String(req.body?.idempotencyKey || ''),
    });
    if (!result.ok) {
      return res.status(result.duplicate ? 409 : 400).json(result);
    }
    return res.json(result);
  });

  app.post('/api/empire/:playerId/sell', (req, res) => {
    const ownerId = sanitizeOwnerId(req.params.playerId);
    if (!ownerId) return res.status(400).json({ ok: false, error: 'รหัสผู้เล่นไม่ถูกต้อง' });
    const result = EmpireDatabaseService.sellAsset({
      ownerId,
      assetId: String(req.body?.assetId || ''),
      idempotencyKey: String(req.body?.idempotencyKey || ''),
    });
    if (!result.ok) {
      return res.status(result.duplicate ? 409 : 400).json(result);
    }
    return res.json(result);
  });

  app.post('/api/empire/:playerId/subsidiary', (req, res) => {
    const ownerId = sanitizeOwnerId(req.params.playerId);
    if (!ownerId) return res.status(400).json({ ok: false, error: 'รหัสผู้เล่นไม่ถูกต้อง' });
    const result = EmpireDatabaseService.createSubsidiary({
      ownerId,
      parentBusinessId: String(req.body?.parentBusinessId || ''),
      nameTh: String(req.body?.nameTh || ''),
      sector: String(req.body?.sector || 'Strategic Ventures'),
      ownershipPct: Number(req.body?.ownershipPct || 80),
      idempotencyKey: String(req.body?.idempotencyKey || ''),
    });
    if (!result.ok) {
      return res.status(result.duplicate ? 409 : 400).json(result);
    }
    return res.status(201).json(result);
  });

  app.post('/api/empire/:playerId/collect-yield', (req, res) => {
    const ownerId = sanitizeOwnerId(req.params.playerId);
    if (!ownerId) return res.status(400).json({ ok: false, error: 'รหัสผู้เล่นไม่ถูกต้อง' });
    const result = EmpireDatabaseService.collectEmpireYield({
      ownerId,
      idempotencyKey: String(req.body?.idempotencyKey || ''),
    });
    if (!result.ok) {
      return res.status(result.duplicate ? 409 : 400).json(result);
    }
    return res.json(result);
  });

  app.post('/api/empire/:playerId/session/start', (req, res) => {
    const ownerId = sanitizeOwnerId(req.params.playerId);
    if (!ownerId) return res.status(400).json({ ok: false, error: 'รหัสผู้เล่นไม่ถูกต้อง' });
    const result = EmpireDatabaseService.startNewGameSession({
      ownerId,
      roomCode: String(req.body?.roomCode || `S${Date.now().toString(36).slice(-5).toUpperCase()}`),
      matchName: String(req.body?.matchName || 'เกมเศรษฐีรอบใหม่'),
      displayName: typeof req.body?.displayName === 'string' ? req.body.displayName : undefined,
    });
    if (!result.ok) return res.status(400).json(result);
    return res.status(201).json(result);
  });

  app.post('/api/empire/:playerId/session/reward', (req, res) => {
    const ownerId = sanitizeOwnerId(req.params.playerId);
    if (!ownerId) return res.status(400).json({ ok: false, error: 'รหัสผู้เล่นไม่ถูกต้อง' });
    const result = EmpireDatabaseService.creditMatchReward({
      ownerId,
      roomCode: String(req.body?.roomCode || 'MATCH'),
      finalMatchNetWorth: Number(req.body?.finalMatchNetWorth || 0),
      wonMatch: Boolean(req.body?.wonMatch),
      idempotencyKey: String(req.body?.idempotencyKey || ''),
    });
    if (!result.ok) return res.status(result.duplicate ? 409 : 400).json(result);
    return res.json(result);
  });

  app.get('/api/empire/:playerId/backup', (req, res) => {
    const ownerId = sanitizeOwnerId(req.params.playerId);
    if (!ownerId) return res.status(400).json({ ok: false, error: 'รหัสผู้เล่นไม่ถูกต้อง' });
    const backup = EmpireDatabaseService.exportBackup(ownerId);
    return res.json({ ok: true, backup });
  });

  app.post('/api/empire/:playerId/backup/restore', (req, res) => {
    const ownerId = sanitizeOwnerId(req.params.playerId);
    if (!ownerId) return res.status(400).json({ ok: false, error: 'รหัสผู้เล่นไม่ถูกต้อง' });
    const result = EmpireDatabaseService.restoreBackup(ownerId, req.body?.backup);
    if (!result.ok) return res.status(400).json(result);
    return res.json(result);
  });

  // Admin Schedule Controls (Announcements & Timed Events)
  app.post('/api/admin/announcements', (req, res) => {
    if (!isAuthorizedAdminEmail(req.headers['x-admin-email'])) {
      return res.status(403).json({ ok: false, error: 'สิทธิ์ไม่เพียงพอ (เฉพาะผู้ดูแลระบบ)' });
    }
    const result = adminCreateAnnouncement(req.body || {});
    if (!result.ok) return res.status(400).json(result);
    return res.status(201).json(result);
  });

  app.patch('/api/admin/announcements/:id', (req, res) => {
    if (!isAuthorizedAdminEmail(req.headers['x-admin-email'])) {
      return res.status(403).json({ ok: false, error: 'สิทธิ์ไม่เพียงพอ (เฉพาะผู้ดูแลระบบ)' });
    }
    const result = adminToggleAnnouncement(String(req.params.id || ''), Boolean(req.body?.active));
    if (!result.ok) return res.status(404).json(result);
    return res.json(result);
  });

  app.delete('/api/admin/announcements/:id', (req, res) => {
    if (!isAuthorizedAdminEmail(req.headers['x-admin-email'])) {
      return res.status(403).json({ ok: false, error: 'สิทธิ์ไม่เพียงพอ (เฉพาะผู้ดูแลระบบ)' });
    }
    const result = adminDeleteAnnouncement(String(req.params.id || ''));
    if (!result.ok) return res.status(404).json(result);
    return res.json(result);
  });

  app.post('/api/admin/events', (req, res) => {
    if (!isAuthorizedAdminEmail(req.headers['x-admin-email'])) {
      return res.status(403).json({ ok: false, error: 'สิทธิ์ไม่เพียงพอ (เฉพาะผู้ดูแลระบบ)' });
    }
    const result = adminCreateEvent(req.body || {});
    if (!result.ok) return res.status(400).json(result);
    return res.status(201).json(result);
  });

  app.patch('/api/admin/events/:id', (req, res) => {
    if (!isAuthorizedAdminEmail(req.headers['x-admin-email'])) {
      return res.status(403).json({ ok: false, error: 'สิทธิ์ไม่เพียงพอ (เฉพาะผู้ดูแลระบบ)' });
    }
    const result = adminUpdateEvent(String(req.params.id || ''), req.body || {});
    if (!result.ok) return res.status(400).json(result);
    return res.json(result);
  });

  app.delete('/api/admin/events/:id', (req, res) => {
    if (!isAuthorizedAdminEmail(req.headers['x-admin-email'])) {
      return res.status(403).json({ ok: false, error: 'สิทธิ์ไม่เพียงพอ (เฉพาะผู้ดูแลระบบ)' });
    }
    const result = adminDeleteEvent(String(req.params.id || ''));
    if (!result.ok) return res.status(404).json(result);
    return res.json(result);
  });

  // Vite middleware for development or static dist in production
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  const server = http.createServer(app);
  const wss = new WebSocketServer({ server, path: '/ws' });

  wss.on('connection', (ws: ClientSocket) => {
    ws.on('message', (raw) => {
      try {
        const msg = JSON.parse(raw.toString());
        handleSocketMessage(ws, msg);
      } catch {
        sendError(ws, 'รูปแบบข้อความ WebSocket ไม่ถูกต้อง');
      }
    });

    ws.on('close', () => {
      if (ws.roomCode) {
        const set = roomSockets.get(ws.roomCode);
        set?.delete(ws);
        const state = rooms.get(ws.roomCode);
        if (state && ws.playerId && !ws.isSpectator) {
          const p = state.players.find((x) => x.id === ws.playerId);
          if (p) {
            p.isConnected = false;
            p.disconnectedAt = Date.now();
            addSystemChat(state, `${p.name} ขาดการเชื่อมต่อ ระบบสำรองที่นั่งไว้สำหรับการกลับเข้าห้อง`);
            broadcastRoomState(ws.roomCode);
          }
        }
      }
    });
  });

  // Authoritative Server Tick: AI Turns, Auction Settlement, Turn Timeouts
  setInterval(() => {
    const now = Date.now();
    for (const [roomCode, state] of rooms.entries()) {
      if (state.phase !== 'playing') continue;

      let changed = false;

      if (state.activeAuction && state.activeAuction.status === 'active') {
        if (now >= state.activeAuction.endsAt) {
          settleAuction(state);
          changed = true;
        } else {
          const aiBidder = state.players.find(
            (p) => p.isAI && !p.isBankrupt && p.id !== state.activeAuction?.highestBidderId && p.id !== state.activeAuction?.sellerId
          );
          if (aiBidder && Math.random() < 0.35) {
            const tile = state.tiles[state.activeAuction.tileIndex];
            const nextBid = state.activeAuction.highestBidderId
              ? state.activeAuction.currentBid + 15_000
              : state.activeAuction.startingBid;
            if (tile && nextBid <= tile.marketValue * 0.96 && aiBidder.cash > nextBid + 120_000) {
              placeAuctionBid(state, aiBidder.id, nextBid);
              changed = true;
            }
          }
        }
      }

      if (state.activeTakeoverAuction && state.activeTakeoverAuction.status === 'active') {
        if (now >= state.activeTakeoverAuction.endsAt) {
          settleTakeoverAuction(state);
          changed = true;
        }
      }

      if (state.dynamicAuction) {
        const aucChanged = AuctionService.tickAuction(state, now);
        if (aucChanged) {
          changed = true;
        }
      }

      const active = getActivePlayer(state);
      if (active && active.isAI && !active.isBankrupt) {
        const lastAt = aiLastStepAt.get(roomCode) || 0;
        if (now - lastAt >= 1150) {
          aiLastStepAt.set(roomCode, now);
          executeAITurn(state, active);
          changed = true;
        }
      } else if (active && !active.isAI && !active.isBankrupt && now >= state.turnDeadline) {
        if (state.turnPhase === 'awaiting_roll') {
          rollDiceAndMove(state, active.id);
        }
        if (state.phase === 'playing') {
          // If auto-roll landed on a double (re-entering awaiting_roll), force-close extra roll so timeout never loops forever
          if (state.turnPhase === 'awaiting_roll') {
            active.consecutiveDoubles = 0;
            state.turnPhase = 'awaiting_action';
          }
          endTurn(state, active.id);
        }
        addSystemChat(state, `หมดเวลาตาเดินของ ${active.name} — ระบบส่งต่อตาเดินอัตโนมัติ`);
        changed = true;
      }

      if (changed) {
        broadcastRoomState(roomCode);
      }
    }
  }, 600);

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`Business Tycoon Online server listening on http://0.0.0.0:${PORT}`);
  });
}

function handleSocketMessage(ws: ClientSocket, msg: Record<string, unknown>): void {
  const type = String(msg.type || '');

  if (type === 'room:join') {
    const roomCode = String(msg.roomCode || '').toUpperCase();
    const state = rooms.get(roomCode);
    if (!state) {
      sendError(ws, `ไม่พบห้องรหัส ${roomCode}`);
      return;
    }

    const requestedPlayerId = msg.playerId ? String(msg.playerId) : null;
    const playerName = String(msg.playerName || 'ผู้บริหาร').trim().slice(0, 28) || 'ผู้บริหาร';
    const userId = msg.userId ? String(msg.userId) : null;
    const asSpectator = Boolean(msg.asSpectator);

    if (ws.roomCode && roomSockets.has(ws.roomCode)) {
      roomSockets.get(ws.roomCode)?.delete(ws);
    }

    ws.roomCode = roomCode;
    if (!roomSockets.has(roomCode)) roomSockets.set(roomCode, new Set());
    roomSockets.get(roomCode)!.add(ws);

    let seat = state.players.find(
      (p) => !p.isAI && ((requestedPlayerId && p.id === requestedPlayerId) || (userId && p.userId === userId))
    );

    const incomingAvatar = msg.avatar ? (msg.avatar as AvatarConfig) : undefined;
    const incomingDiceId =
      typeof msg.equippedDiceId === 'string' && isValidDiceId(msg.equippedDiceId)
        ? msg.equippedDiceId
        : undefined;
    const incomingProfileKey =
      typeof msg.profileKey === 'string' ? sanitizePlayerKey(msg.profileKey) : userId ? sanitizePlayerKey(userId) : undefined;
    const resolvedProfile = incomingProfileKey
      ? PlayerProfileService.getOrCreateProfile(incomingProfileKey, playerName)
      : null;
    const resolvedBadge = resolvedProfile ? buildPublicProfileBadge(resolvedProfile) : null;

    if (seat) {
      seat.isConnected = true;
      seat.disconnectedAt = null;
      if (incomingAvatar) seat.avatar = { ...incomingAvatar };
      if (incomingDiceId) seat.equippedDiceId = incomingDiceId;
      if (resolvedProfile) {
        seat.profileKey = resolvedProfile.playerKey;
        seat.equippedTitleId = resolvedProfile.equippedTitleId;
        seat.profileBadge = resolvedBadge;
      }
      ws.playerId = seat.id;
      ws.isSpectator = false;
      addSystemChat(state, `${seat.name} เชื่อมต่อกลับเข้าสู่แมตช์แล้ว`);
      const safeState = AuctionService.sanitizeStateForViewer(state, seat.id);
      ws.send(JSON.stringify({ type: 'room:joined', roomCode, playerId: seat.id, isSpectator: false, state: safeState }));
      broadcastRoomState(roomCode);
      return;
    }

    if (asSpectator || state.phase !== 'lobby' || state.players.length >= state.rules.maxPlayers) {
      const specId = requestedPlayerId || `spec_${Date.now().toString(36)}`;
      if (!state.spectators.some((s) => s.id === specId)) {
        state.spectators.push({ id: specId, name: playerName });
      }
      ws.playerId = specId;
      ws.isSpectator = true;
      const safeState = AuctionService.sanitizeStateForViewer(state, specId);
      ws.send(JSON.stringify({ type: 'room:joined', roomCode, playerId: specId, isSpectator: true, state: safeState }));
      broadcastRoomState(roomCode);
      return;
    }

    seat = createPlayer({
      userId,
      name: playerName,
      colorIndex: state.players.length,
      isAI: false,
      isHost: false,
      startingCapital: state.rules.startingCapital,
      avatar: incomingAvatar,
      equippedDiceId: incomingDiceId || 'classic_white',
      profileKey: resolvedProfile?.playerKey,
      equippedTitleId: resolvedProfile?.equippedTitleId,
      profileBadge: resolvedBadge,
    });
    state.players.push(seat);
    ws.playerId = seat.id;
    ws.isSpectator = false;
    addSystemChat(state, `${seat.name} เข้าร่วมล็อบบี้แล้ว`);
    const safeState = AuctionService.sanitizeStateForViewer(state, seat.id);
    ws.send(JSON.stringify({ type: 'room:joined', roomCode, playerId: seat.id, isSpectator: false, state: safeState }));
    broadcastRoomState(roomCode);
    return;
  }

  const roomCode = ws.roomCode;
  if (!roomCode) {
    sendError(ws, 'กรุณาเข้าร่วมห้องแข่งขันก่อน');
    return;
  }
  const state = rooms.get(roomCode);
  if (!state) {
    sendError(ws, 'ไม่พบห้องแข่งขันนี้แล้ว');
    return;
  }
  const playerId = ws.playerId || '';
  const idem = msg.idempotencyKey ? String(msg.idempotencyKey) : undefined;

  if (type === 'game:chat') {
    const res = postChatMessage(state, playerId, String(msg.text || ''), msg.emote ? String(msg.emote) : undefined);
    if (!res.ok) return sendError(ws, res.error || 'ส่งข้อความไม่สำเร็จ');
    broadcastRoomState(roomCode);
    return;
  }

  if (ws.isSpectator) {
    sendError(ws, 'ผู้ชมไม่สามารถสั่งการเล่นเกมได้');
    return;
  }

  switch (type) {
    case 'room:toggle_ready': {
      const p = state.players.find((x) => x.id === playerId);
      if (p && state.phase === 'lobby') {
        p.isReady = !p.isReady;
        broadcastRoomState(roomCode);
      }
      break;
    }
    case 'room:add_ai': {
      const host = state.players.find((x) => x.id === playerId && x.isHost);
      if (!host || state.phase !== 'lobby') return sendError(ws, 'เฉพาะหัวหน้าห้องเท่านั้นที่เพิ่ม AI ในล็อบบี้ได้');
      if (state.players.length >= state.rules.maxPlayers) return sendError(ws, 'ห้องเต็มแล้ว (สูงสุด 10 ผู้เล่น)');
      const diff = (msg.difficulty as AIDifficulty) || 'normal';
      const strat = (msg.strategy as AIStrategy) || pickAIStrategy(state.players.length);
      state.players.push(
        createPlayer({
          name: pickAIName(state.players.map((x) => x.name)),
          colorIndex: state.players.length,
          isAI: true,
          aiDifficulty: diff,
          aiStrategy: strat,
          startingCapital: state.rules.startingCapital,
        })
      );
      broadcastRoomState(roomCode);
      break;
    }
    case 'room:remove_player': {
      const host = state.players.find((x) => x.id === playerId && x.isHost);
      if (!host || state.phase !== 'lobby') return sendError(ws, 'เฉพาะหัวหน้าห้องเท่านั้นที่ลบผู้เล่นออกได้');
      const targetId = String(msg.targetPlayerId || '');
      if (targetId === host.id) return sendError(ws, 'หัวหน้าห้องไม่สามารถลบตนเองออกได้');
      state.players = state.players.filter((x) => x.id !== targetId);
      broadcastRoomState(roomCode);
      break;
    }
    case 'room:update_rules': {
      const host = state.players.find((x) => x.id === playerId && x.isHost);
      if (!host || state.phase !== 'lobby') return sendError(ws, 'เฉพาะหัวหน้าห้องเท่านั้นที่แก้ไขกติกาได้');
      const patch = (msg.rules || {}) as Partial<GameRulesConfig>;
      if (patch.startingCapital) state.rules.startingCapital = Math.max(100_000, Math.min(20_000_000, Number(patch.startingCapital)));
      if (patch.unlimitedRounds === true || patch.maxRounds === 0) {
        state.rules.unlimitedRounds = true;
        state.rules.maxRounds = 0;
      } else if (typeof patch.maxRounds === 'number' && patch.maxRounds > 0) {
        state.rules.unlimitedRounds = false;
        state.rules.maxRounds = Math.max(10, Math.min(500, Math.round(patch.maxRounds)));
      }
      if (patch.turnTimerSec) state.rules.turnTimerSec = Math.max(15, Math.min(180, Number(patch.turnTimerSec)));
      if (patch.maxPlayers) state.rules.maxPlayers = Math.max(2, Math.min(10, Number(patch.maxPlayers)));
      if (typeof patch.sandboxMode === 'boolean') state.rules.sandboxMode = patch.sandboxMode;
      if (typeof patch.doublesGrantExtraRoll === 'boolean') state.rules.doublesGrantExtraRoll = patch.doublesGrantExtraRoll;
      if (typeof patch.maxConsecutiveDoubles === 'number') {
        state.rules.maxConsecutiveDoubles = Math.max(1, Math.min(5, Math.round(patch.maxConsecutiveDoubles)));
      }
      if (patch.excessiveDoublesPenalty) {
        state.rules.excessiveDoublesPenalty = patch.excessiveDoublesPenalty as ExcessiveDoublesPenalty;
      }
      if (patch.bankruptcyRule) {
        state.rules.bankruptcyRule = patch.bankruptcyRule as BankruptcyRule;
      }
      for (const p of state.players) {
        p.cash = state.rules.startingCapital;
        p.netWorth = state.rules.startingCapital;
      }
      broadcastRoomState(roomCode);
      break;
    }
    case 'room:start': {
      const res = startMatch(state, playerId);
      if (!res.ok) return sendError(ws, res.error || 'ไม่สามารถเริ่มแมตช์ได้');
      broadcastRoomState(roomCode, res.message);
      break;
    }
    case 'game:roll': {
      const res = rollDiceAndMove(state, playerId, idem);
      if (!res.ok) return sendError(ws, res.error || 'ทอยลูกเต๋าไม่สำเร็จ');
      broadcastRoomState(roomCode, res.message);
      break;
    }
    case 'game:end_turn': {
      const res = endTurn(state, playerId);
      if (!res.ok) return sendError(ws, res.error || 'ไม่สามารถจบตาเดินได้');
      broadcastRoomState(roomCode, res.message);
      break;
    }
    case 'game:buy_property': {
      const res = buyProperty(state, playerId, Number(msg.tileIndex), idem);
      if (!res.ok) return sendError(ws, res.error || 'ซื้อโฉนดไม่สำเร็จ');
      broadcastRoomState(roomCode, res.message);
      break;
    }
    case 'game:upgrade_property': {
      const res = upgradeProperty(state, playerId, Number(msg.tileIndex), idem);
      if (!res.ok) return sendError(ws, res.error || 'อัปเกรดอาคารไม่สำเร็จ');
      broadcastRoomState(roomCode, res.message);
      break;
    }
    case 'game:mortgage_property': {
      const res = toggleMortgageProperty(state, playerId, Number(msg.tileIndex), idem);
      if (!res.ok) return sendError(ws, res.error || 'ดำเนินการจำนองไม่สำเร็จ');
      broadcastRoomState(roomCode, res.message);
      break;
    }
    case 'game:sell_property': {
      const res = sellPropertyToMarket(state, playerId, Number(msg.tileIndex), idem);
      if (!res.ok) return sendError(ws, res.error || 'ขายอสังหาฯ ไม่สำเร็จ');
      broadcastRoomState(roomCode, res.message);
      break;
    }
    case 'game:propose_trade': {
      const res = proposePropertyTrade(
        state,
        playerId,
        String(msg.toPlayerId || ''),
        Number(msg.tileIndex),
        Number(msg.offeredCash)
      );
      if (!res.ok) {
        broadcastRoomState(roomCode);
        return sendError(ws, res.error || 'ข้อเสนอถูกปฏิเสธ');
      }
      broadcastRoomState(roomCode, res.message);
      break;
    }
    case 'game:respond_trade': {
      const res = respondPropertyTrade(state, playerId, String(msg.tradeId || ''), Boolean(msg.accept));
      if (!res.ok) return sendError(ws, res.error || 'ตอบกลับข้อเสนอไม่สำเร็จ');
      broadcastRoomState(roomCode, res.message);
      break;
    }
    case 'game:build_business': {
      const res = buildBusiness(state, playerId, Number(msg.tileIndex), String(msg.templateId || ''), idem);
      if (!res.ok) return sendError(ws, res.error || 'เปิดกิจการไม่สำเร็จ');
      broadcastRoomState(roomCode, res.message);
      break;
    }
    case 'game:manage_business': {
      const res = manageBusiness(
        state,
        playerId,
        String(msg.businessId || ''),
        msg.action as 'upgrade' | 'hire' | 'restock' | 'marketing' | 'maintain',
        idem
      );
      if (!res.ok) return sendError(ws, res.error || 'บริหารกิจการไม่สำเร็จ');
      broadcastRoomState(roomCode, res.message);
      break;
    }
    case 'game:bank': {
      const res = bankOperation(
        state,
        playerId,
        msg.action as 'deposit' | 'withdraw' | 'take_loan' | 'repay_loan' | 'buy_insurance' | 'refinance_debt',
        Number(msg.amount || 0),
        msg.loanId ? String(msg.loanId) : undefined,
        idem,
        (msg.loanType as LoanProductType) || 'business'
      );
      if (!res.ok) return sendError(ws, res.error || 'ธุรกรรมธนาคารไม่สำเร็จ');
      broadcastRoomState(roomCode, res.message);
      break;
    }
    case 'game:update_avatar': {
      if (!msg.avatar || typeof msg.avatar !== 'object') return sendError(ws, 'ข้อมูลตัวละคร 3D ไม่ถูกต้อง');
      const res = updatePlayerAvatar(
        state,
        playerId,
        msg.avatar as AvatarConfig,
        msg.animState ? (msg.animState as AvatarAnimState) : undefined
      );
      if (!res.ok) return sendError(ws, res.error || 'อัปเดตตัวละครไม่สำเร็จ');
      broadcastRoomState(roomCode, res.message);
      break;
    }
    case 'game:equip_dice': {
      const diceId = typeof msg.diceId === 'string' ? msg.diceId.trim() : '';
      if (!isValidDiceId(diceId)) return sendError(ws, 'แบบลูกเต๋าไม่ถูกต้อง');
      const seat = state.players.find((x) => x.id === playerId);
      if (!seat) return sendError(ws, 'ไม่พบผู้เล่นในห้อง');
      seat.equippedDiceId = diceId;
      broadcastRoomState(roomCode);
      break;
    }
    case 'game:random_activity': {
      const activity = (msg.activity as RandomActivityKind) || 'lucky_wheel';
      const res = triggerRandomActivity(state, playerId, activity, idem);
      if (!res.ok) return sendError(ws, res.error || 'เข้าร่วมกิจกรรมสุ่มไม่สำเร็จ');
      broadcastRoomState(roomCode, res.message);
      break;
    }
    case 'game:trade_stock': {
      const res = tradeStock(
        state,
        playerId,
        String(msg.companyId || ''),
        msg.side as 'buy' | 'sell',
        Number(msg.shares || 0),
        idem
      );
      if (!res.ok) return sendError(ws, res.error || 'คำสั่งซื้อขายหุ้นไม่สำเร็จ');
      broadcastRoomState(roomCode, res.message);
      break;
    }
    case 'game:launch_ipo': {
      const res = launchCompanyIPO(
        state,
        playerId,
        String(msg.companyName || ''),
        String(msg.symbol || ''),
        (msg.category as 'technology') || 'technology',
        idem
      );
      if (!res.ok) return sendError(ws, res.error || 'การเปิด IPO ไม่สำเร็จ');
      broadcastRoomState(roomCode, res.message);
      break;
    }
    case 'game:start_auction': {
      const res = startPropertyAuction(state, playerId, Number(msg.tileIndex));
      if (!res.ok) return sendError(ws, res.error || 'เริ่มการประมูลไม่สำเร็จ');
      broadcastRoomState(roomCode, res.message);
      break;
    }
    case 'game:place_bid': {
      const res = placeAuctionBid(state, playerId, Number(msg.amount), idem);
      if (!res.ok) return sendError(ws, res.error || 'เสนอราคาประมูลไม่สำเร็จ');
      broadcastRoomState(roomCode, res.message);
      break;
    }
    case 'game:settle_auction': {
      const res = settleAuction(state);
      if (!res.ok) return sendError(ws, res.error || 'ไม่สามารถปิดประมูลได้');
      broadcastRoomState(roomCode, res.message);
      break;
    }
    case 'game:ack_event': {
      acknowledgeSpecialEvent(state, playerId, msg.eventId ? String(msg.eventId) : undefined);
      broadcastRoomState(roomCode);
      break;
    }
    case 'game:liquidate_asset': {
      const res = liquidateAsset(
        state,
        playerId,
        {
          method: (msg.method as LiquidationMethod) || 'market_sale',
          tileIndex: typeof msg.tileIndex === 'number' ? msg.tileIndex : undefined,
          businessId: msg.businessId ? String(msg.businessId) : undefined,
          companyId: msg.companyId ? String(msg.companyId) : undefined,
        },
        idem
      );
      if (!res.ok) return sendError(ws, res.error || 'ขายทรัพย์สินไม่สำเร็จ');
      broadcastRoomState(roomCode, res.message);
      break;
    }
    case 'game:declare_bankruptcy': {
      const res = declareBankruptcy(state, playerId, { voluntary: Boolean(msg.voluntary) });
      if (!res.ok) return sendError(ws, res.error || 'ดำเนินการล้มละลายไม่สำเร็จ');
      broadcastRoomState(roomCode, res.message);
      break;
    }
    case 'game:select_building': {
      const res = selectPropertyBuildingModel(state, playerId, Number(msg.tileIndex), String(msg.buildingModelId || ''));
      if (!res.ok) return sendError(ws, res.error || 'เปลี่ยนแบบอาคารไม่สำเร็จ');
      broadcastRoomState(roomCode, res.message);
      break;
    }
    case 'game:end_match_manual': {
      const res = endMatchManually(state, playerId);
      if (!res.ok) return sendError(ws, res.error || 'ไม่สามารถจบแมตช์ได้');
      broadcastRoomState(roomCode, res.message);
      break;
    }
    case 'game:takeover_friendly_offer': {
      const res = submitFriendlyOffer(state, playerId, String(msg.companyId || ''), Number(msg.offeredPrice || 0), {
        lboLoanRatio: Number(msg.lboLoanRatio || 0),
        message: msg.message ? String(msg.message) : undefined,
        idempotencyKey: idem,
      });
      if (!res.ok) return sendError(ws, res.error || 'ส่งข้อเสนอซื้อกิจการไม่สำเร็จ');
      broadcastRoomState(roomCode, res.message);
      break;
    }
    case 'game:takeover_respond_offer': {
      const res = respondFriendlyOffer(
        state,
        playerId,
        String(msg.offerId || ''),
        msg.decision as 'accept' | 'reject' | 'counteroffer' | 'accept_counter' | 'cancel',
        msg.counterPrice !== undefined ? Number(msg.counterPrice) : undefined,
        idem
      );
      if (!res.ok) return sendError(ws, res.error || 'ตอบกลับข้อเสนอซื้อกิจการไม่สำเร็จ');
      broadcastRoomState(roomCode, res.message);
      break;
    }
    case 'game:takeover_buy_shares': {
      const res = buyCorporateShares(state, playerId, String(msg.companyId || ''), Number(msg.shares || 0), {
        allowHostileTender: Boolean(msg.allowHostileTender),
        idempotencyKey: idem,
      });
      if (!res.ok) return sendError(ws, res.error || 'เข้าซื้อหุ้นองค์กรไม่สำเร็จ');
      broadcastRoomState(roomCode, res.message);
      break;
    }
    case 'game:takeover_sell_shares': {
      const res = sellCorporateShares(state, playerId, String(msg.companyId || ''), Number(msg.shares || 0), idem);
      if (!res.ok) return sendError(ws, res.error || 'ขายหุ้นองค์กรไม่สำเร็จ');
      broadcastRoomState(roomCode, res.message);
      break;
    }
    case 'game:takeover_defense': {
      const res = activateTakeoverDefense(state, playerId, String(msg.companyId || ''), idem);
      if (!res.ok) return sendError(ws, res.error || 'เปิดมาตรการป้องกันเทกโอเวอร์ไม่สำเร็จ');
      broadcastRoomState(roomCode, res.message);
      break;
    }
    case 'game:takeover_lbo': {
      const res = executeLeveragedBuyout(
        state,
        playerId,
        String(msg.companyId || ''),
        Number(msg.offerPrice || 0),
        Number(msg.loanRatio || 0.5),
        idem
      );
      if (!res.ok) return sendError(ws, res.error || 'ดำเนินการ LBO ไม่สำเร็จ');
      broadcastRoomState(roomCode, res.message);
      break;
    }
    case 'game:takeover_start_auction': {
      const res = startTakeoverAuction(
        state,
        playerId,
        String(msg.companyId || ''),
        msg.openingBid !== undefined ? Number(msg.openingBid) : undefined,
        idem
      );
      if (!res.ok) return sendError(ws, res.error || 'เปิดประมูลเทกโอเวอร์ไม่สำเร็จ');
      broadcastRoomState(roomCode, res.message);
      break;
    }
    case 'game:takeover_place_bid': {
      const res = placeTakeoverAuctionBid(
        state,
        playerId,
        Number(msg.amount || 0),
        Number(msg.lboLoanPortion || 0),
        idem
      );
      if (!res.ok) return sendError(ws, res.error || 'เสนอราคาประมูลเทกโอเวอร์ไม่สำเร็จ');
      broadcastRoomState(roomCode, res.message);
      break;
    }
    case 'game:takeover_settle_auction': {
      const res = settleTakeoverAuction(state);
      if (!res.ok) return sendError(ws, res.error || 'ปิดประมูลเทกโอเวอร์ไม่สำเร็จ');
      broadcastRoomState(roomCode, res.message);
      break;
    }
    case 'game:takeover_manage': {
      const res = manageControlledCompany(
        state,
        playerId,
        String(msg.companyId || ''),
        msg.action as CorporateMgmtAction,
        {
          managerName: msg.managerName ? String(msg.managerName) : undefined,
          newName: msg.newName ? String(msg.newName) : undefined,
          brandTagline: msg.brandTagline ? String(msg.brandTagline) : undefined,
          strategy: msg.strategy ? (msg.strategy as CorporateStrategy) : undefined,
          budgetMultiplier: msg.budgetMultiplier !== undefined ? Number(msg.budgetMultiplier) : undefined,
          dividendRatio: msg.dividendRatio !== undefined ? Number(msg.dividendRatio) : undefined,
          debtPayAmount: msg.debtPayAmount !== undefined ? Number(msg.debtPayAmount) : undefined,
          shareCount: msg.shareCount !== undefined ? Number(msg.shareCount) : undefined,
          mergeTargetCompanyId: msg.mergeTargetCompanyId ? String(msg.mergeTargetCompanyId) : undefined,
          idempotencyKey: idem,
        }
      );
      if (!res.ok) return sendError(ws, res.error || 'บริหารจัดการบริษัทไม่สำเร็จ');
      broadcastRoomState(roomCode, res.message);
      break;
    }
    case 'game:lucky_play': {
      const res = LuckyEventService.playPendingLuckyEvent(state, playerId, idem);
      if (!res.ok) return sendError(ws, res.error || 'ไม่สามารถร่วมกิจกรรมเสี่ยงโชคได้');
      const seat = state.players.find((x) => x.id === playerId);
      if (seat && !seat.isAI && (seat.profileKey || seat.userId) && res.result) {
        PlayerProfileService.recordGameplayStats(
          seat.profileKey || seat.userId,
          `lky_${res.result.id}`,
          { luckyEventsPlayed: 1, baseExp: res.result.isJackpot ? 120 : 45 }
        );
      }
      if (res.message) addSystemChat(state, res.message);
      broadcastRoomState(roomCode, res.message);
      break;
    }
    case 'game:lucky_skip': {
      const res = LuckyEventService.skipPendingLuckyEvent(state, playerId);
      if (!res.ok) return sendError(ws, res.error || 'ไม่สามารถข้ามกิจกรรมได้');
      broadcastRoomState(roomCode);
      break;
    }
    case 'game:dynamic_auction_bid': {
      const res = AuctionService.submitSealedBid(state, playerId, Number(msg.amount || 0), idem);
      if (!res.ok) return sendError(ws, res.error || 'เสนอราคาประมูลไม่สำเร็จ');
      if (state.dynamicAuction?.status === 'revealed' && state.dynamicAuction.winnerId) {
        const winner = state.players.find((x) => x.id === state.dynamicAuction?.winnerId);
        if (winner && !winner.isAI && (winner.profileKey || winner.userId)) {
          PlayerProfileService.recordGameplayStats(
            winner.profileKey || winner.userId,
            `dauc_${state.dynamicAuction.id}`,
            { auctionsWon: 1, baseExp: 90 }
          );
        }
        addSystemChat(
          state,
          `🏆 ปิดประมูลลับ! ${state.dynamicAuction.winnerName} ชนะ ${state.dynamicAuction.item.icon} ${state.dynamicAuction.item.nameTh} ที่ราคา ฿${state.dynamicAuction.winningBid.toLocaleString('th-TH')}`
        );
      }
      broadcastRoomState(roomCode, res.message);
      break;
    }
    case 'game:dynamic_auction_pass': {
      const res = AuctionService.passAuction(state, playerId, idem);
      if (!res.ok) return sendError(ws, res.error || 'ไม่สามารถผ่านการประมูลได้');
      broadcastRoomState(roomCode, res.message);
      break;
    }
    case 'game:activate_item': {
      const seat = state.players.find((x) => x.id === playerId);
      if (!seat || seat.isBankrupt) return sendError(ws, 'ผู้เล่นไม่อยู่ในสถานะปกติ');
      const res = InventoryService.activateInventoryItem(state, seat, String(msg.instanceId || ''));
      if (!res.ok) return sendError(ws, res.error || 'เปิดใช้งานไอเทมไม่สำเร็จ');
      if (res.message) addSystemChat(state, res.message);
      broadcastRoomState(roomCode, res.message);
      break;
    }
    case 'game:sync_profile_badge': {
      const seat = state.players.find((x) => x.id === playerId);
      const profileKey = sanitizePlayerKey(msg.profileKey || seat?.profileKey || seat?.userId);
      if (seat && profileKey) {
        const prof = PlayerProfileService.getOrCreateProfile(profileKey, seat.name);
        seat.profileKey = prof.playerKey;
        seat.equippedTitleId = prof.equippedTitleId;
        seat.profileBadge = buildPublicProfileBadge(prof);
        broadcastRoomState(roomCode);
      }
      break;
    }
    case 'game:set_financial_goal': {
      const seat = state.players.find((x) => x.id === playerId);
      const rawGoal = String(msg.goalId || '') as FinancialGoalId;
      const validGoal = FINANCIAL_GOALS_8.find((g) => g.id === rawGoal);
      if (!seat) return sendError(ws, 'ไม่พบข้อมูลผู้เล่น');
      if (!validGoal) return sendError(ws, 'เป้าหมายทางการเงินที่เลือกไม่ถูกต้อง');
      if (!state.financialGoals) state.financialGoals = {};
      state.financialGoals[seat.id] = validGoal.id;
      FinancialHistoryService.recordGoalChange(state, seat, validGoal.id);
      state.updatedAt = Date.now();
      broadcastRoomState(roomCode, `อัปเดตเป้าหมายการเงิน: ${validGoal.nameTh}`);
      break;
    }
    case 'game:log_financial_decision': {
      const seat = state.players.find((x) => x.id === playerId);
      if (!seat) return sendError(ws, 'ไม่พบข้อมูลผู้เล่น');
      const titleTh = String(msg.titleTh || 'บันทึกการตัดสินใจกลยุทธ์').slice(0, 120);
      const detailTh = String(msg.detailTh || 'บันทึกจากศูนย์วิเคราะห์การเงิน AI (โหมดอ่านอย่างเดียว ไม่แก้ไขยอดเงินโดยตรง)').slice(0, 260);
      FinancialHistoryService.recordStrategyDecision(state, seat, titleTh, detailTh);
      state.updatedAt = Date.now();
      broadcastRoomState(roomCode, `บันทึกแผนกลยุทธ์: ${titleTh}`);
      break;
    }
    case 'game:dismiss_financial_alert': {
      const seat = state.players.find((x) => x.id === playerId);
      const fingerprint = String(msg.fingerprint || '').trim().slice(0, 140);
      const alertTitleTh = String(msg.titleTh || 'การแจ้งเตือนทางการเงิน').slice(0, 120);
      if (!seat || !fingerprint) return sendError(ws, 'ข้อมูลการแจ้งเตือนไม่ครบถ้วน');
      if (!state.dismissedFinancialAlerts) state.dismissedFinancialAlerts = {};
      if (!Array.isArray(state.dismissedFinancialAlerts[seat.id])) {
        state.dismissedFinancialAlerts[seat.id] = [];
      }
      if (!state.dismissedFinancialAlerts[seat.id].includes(fingerprint)) {
        state.dismissedFinancialAlerts[seat.id].push(fingerprint);
        if (state.dismissedFinancialAlerts[seat.id].length > 120) {
          state.dismissedFinancialAlerts[seat.id].shift();
        }
        FinancialHistoryService.recordAlertAcknowledged(state, seat, alertTitleTh);
      }
      state.updatedAt = Date.now();
      broadcastRoomState(roomCode);
      break;
    }
    default:
      sendError(ws, `ไม่รู้จักคำสั่ง: ${type}`);
  }
}

startServer().catch((err) => {
  console.error('Fatal server startup error:', err);
  process.exit(1);
});
