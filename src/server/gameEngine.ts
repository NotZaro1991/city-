import { v4 as uuidv4 } from 'uuid';
import { createDefaultAvatar } from '../shared/avatarCatalog.ts';
import { BOARD_SIZE, buildExactTilePath, normalizeTileIndex } from '../shared/boardCoordinates.ts';
import { BUILDING_BY_ID } from '../shared/buildingCatalog.ts';
import {
  BUSINESS_EVENT_CARDS,
  BUSINESS_TEMPLATES,
  computePlayerRank,
  createInitialBoardTiles,
  createInitialStocks,
  DEFAULT_GAME_RULES,
  ECONOMIC_STATE_LABELS,
  getPropertyDevelopmentInvestment,
  getPropertyResaleValue,
  getPropertyUpgradeCost,
  PLAYER_COLORS,
  PROPERTY_RENT_LEVEL_MULTIPLIERS,
  PROPERTY_TIER_META,
  WHEEL_REWARDS,
} from '../shared/gameCatalog.ts';
import type {
  ActiveAuction,
  AIDifficulty,
  AIStrategy,
  AuditAlert,
  AvatarAnimState,
  AvatarConfig,
  BankruptcyRecord,
  BankruptcyRule,
  BusinessCategory,
  BusinessInstance,
  DoubleRollOutcome,
  EconomicState,
  EconomySnapshot,
  GameRulesConfig,
  LedgerEntry,
  LiquidationMethod,
  LiquidationRecord,
  LoanProductType,
  MatchState,
  MovementRecord,
  PlayerState,
  RandomActivityKind,
  SpecialTileEventCategory,
  SpecialTileEventRecord,
  StockCandle,
  StockCompany,
} from '../shared/types.ts';
import {
  processCorporateRoundTick,
  recordEmpireHistorySnapshot,
  syncCorporateEntities,
} from './takeoverEngine.ts';
import { AuctionService } from './services/AuctionService.ts';
import { EconomyService } from './services/EconomyService.ts';
import { LuckyEventService } from './services/LuckyEventService.ts';
import { PlayerProfileService } from './services/PlayerProfileService.ts';
import { RNGService } from './services/RNGService.ts';
import { SpecialStatusService } from './services/SpecialStatusService.ts';
import { FinancialEngine } from './services/financial/FinancialEngine.ts';
import type { PlayerPublicIdentityBadge } from '../shared/profileCatalog.ts';

function createInitialCandles(stock: StockCompany): StockCandle[] {
  const hist = stock.history.length >= 2 ? stock.history : [stock.prevPrice, stock.price];
  return hist.map((close, idx) => {
    const open = idx > 0 ? hist[idx - 1] : Math.round(close * 0.99);
    const spread = Math.max(8, Math.round(close * 0.025));
    const high = Math.max(open, close) + Math.round(spread * (0.4 + (idx % 3) * 0.25));
    const low = Math.max(50, Math.min(open, close) - Math.round(spread * (0.35 + ((idx + 1) % 3) * 0.2)));
    const volume = Math.round(1200 + (stock.subsidiaries * 90) + idx * 140);
    return { round: idx + 1, open, high, low, close, volume };
  });
}

export interface EngineActionResult {
  ok: boolean;
  error?: string;
  message?: string;
  state: MatchState;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function createInitialEconomy(rules: GameRulesConfig): EconomySnapshot {
  const multipliers: Record<BusinessCategory, number> = {
    retail: 1.0,
    food: 1.0,
    real_estate: 1.0,
    industrial: 1.0,
    technology: 1.05,
    finance: 1.0,
    energy: 1.0,
    entertainment: 1.0,
  };
  return {
    state: 'stable',
    inflation: rules.inflationTarget,
    interestRate: rules.baseInterestRate,
    gdpGrowth: 0.031,
    supplyDemandIndex: 1.02,
    consumerConfidence: 74,
    rawMaterialPriceIndex: 1.0,
    energyPriceIndex: 1.0,
    employmentRate: 0.94,
    tourismDemand: 1.04,
    competitionIndex: 1.0,
    categoryMultipliers: multipliers,
    headline: 'มหานครเปิดไตรมาสแรกด้วยการเติบโตที่สมดุลและกระแสเงินทุนไหลเข้าอย่างต่อเนื่อง',
    history: [
      {
        round: 1,
        gdpGrowth: 0.031,
        inflation: rules.inflationTarget,
        interestRate: rules.baseInterestRate,
        state: 'stable',
      },
    ],
  };
}

export function generateRoomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = '';
  for (let i = 0; i < 6; i++) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}

export function createPlayer(params: {
  id?: string;
  userId?: string | null;
  name: string;
  colorIndex: number;
  isAI: boolean;
  aiDifficulty?: AIDifficulty;
  aiStrategy?: AIStrategy;
  isHost?: boolean;
  startingCapital: number;
  avatar?: AvatarConfig;
  equippedDiceId?: string;
  profileKey?: string;
  equippedTitleId?: string;
  profileBadge?: PlayerPublicIdentityBadge | null;
}): PlayerState {
  return {
    id: params.id || `p_${uuidv4().slice(0, 8)}`,
    userId: params.userId ?? null,
    name: params.name.trim().slice(0, 28) || 'เจ้าสัว',
    color: PLAYER_COLORS[params.colorIndex % PLAYER_COLORS.length],
    colorIndex: params.colorIndex % PLAYER_COLORS.length,
    rankTier: computePlayerRank(params.startingCapital, 0, 0),
    avatarIndex: params.colorIndex % 10,
    avatar: params.avatar ? { ...params.avatar } : createDefaultAvatar(params.colorIndex),
    equippedDiceId: params.equippedDiceId || 'classic_white',
    animState: 'idle',
    animUpdatedAt: Date.now(),
    lastRandomActivityRound: 0,
    isAI: params.isAI,
    aiDifficulty: params.aiDifficulty,
    aiStrategy: params.aiStrategy,
    isHost: Boolean(params.isHost),
    isReady: params.isAI || Boolean(params.isHost),
    isConnected: true,
    disconnectedAt: null,
    isSpectator: false,
    isBankrupt: false,
    financialDistress: null,
    position: 0,
    cash: params.startingCapital,
    depositBalance: 0,
    creditScore: 700,
    hasInsurance: false,
    taxHolidayRounds: 0,
    rentBoostRounds: 0,
    loans: [],
    holdings: {},
    netWorth: params.startingCapital,
    lastRoundProfit: 0,
    lapsCompleted: 0,
    consecutiveDoubles: 0,
    profileKey: params.profileKey,
    equippedTitleId: params.equippedTitleId || 'title_01',
    profileBadge: params.profileBadge || null,
    specialStatuses: [],
    auctionInventory: [],
    escrowLockedCash: 0,
  };
}

export function createMatchState(params: {
  roomCode?: string;
  matchName?: string;
  hostName: string;
  hostUserId?: string | null;
  hostPlayerId?: string;
  hostAvatar?: AvatarConfig;
  hostDiceId?: string;
  rules?: Partial<GameRulesConfig>;
}): MatchState {
  const rules: GameRulesConfig = { ...DEFAULT_GAME_RULES, ...(params.rules || {}) };
  rules.minPlayers = clamp(rules.minPlayers, 2, 10);
  rules.maxPlayers = clamp(rules.maxPlayers, rules.minPlayers, 10);
  if (rules.unlimitedRounds || rules.maxRounds === 0) {
    rules.unlimitedRounds = true;
    rules.maxRounds = 0;
  } else {
    rules.unlimitedRounds = false;
    rules.maxRounds = clamp(rules.maxRounds, 10, 500);
  }
  rules.startingCapital = clamp(rules.startingCapital, 100_000, 20_000_000);
  rules.turnTimerSec = clamp(rules.turnTimerSec, 15, 180);
  rules.doublesGrantExtraRoll = rules.doublesGrantExtraRoll ?? true;
  rules.maxConsecutiveDoubles = clamp(rules.maxConsecutiveDoubles ?? 3, 1, 5);
  rules.excessiveDoublesPenalty = rules.excessiveDoublesPenalty ?? 'audit_fee';
  rules.bankruptcyRule = rules.bankruptcyRule ?? 'transfer_to_auction';

  const host = createPlayer({
    id: params.hostPlayerId,
    userId: params.hostUserId ?? null,
    name: params.hostName,
    colorIndex: 0,
    isAI: false,
    isHost: true,
    startingCapital: rules.startingCapital,
    avatar: params.hostAvatar,
    equippedDiceId: params.hostDiceId || 'classic_white',
  });

  const initialTiles = createInitialBoardTiles().map((t) => ({
    ...t,
    priceHistory: t.tileType === 'property' ? [t.marketValue] : undefined,
  }));
  const initialStocks = createInitialStocks().map((s) => ({
    ...s,
    candles: createInitialCandles(s),
  }));

  const now = Date.now();
  return {
    roomCode: (params.roomCode || generateRoomCode()).toUpperCase(),
    matchId: `match_${uuidv4().slice(0, 12)}`,
    matchName: (params.matchName || 'กระดานมหานครธุรกิจ').slice(0, 64),
    phase: 'lobby',
    round: 1,
    rules,
    turnIndex: 0,
    turnPhase: 'awaiting_roll',
    turnDeadline: now + rules.turnTimerSec * 1000,
    lastDice: null,
    lastDiceRollAt: 0,
    lastDoubleEvent: null,
    movementSequence: 0,
    lastMovement: null,
    movementHistory: [],
    players: [host],
    spectators: [],
    tiles: initialTiles,
    businesses: [],
    stocks: initialStocks,
    economy: createInitialEconomy(rules),
    activeAuction: null,
    pendingTrades: [],
    activeWheelResult: null,
    activeEventCard: null,
    activeSpecialEvent: null,
    specialEventHistory: [],
    randomEventHistory: [],
    bankruptcyRecords: [],
    liquidationRecords: [],
    ledger: [],
    auditAlerts: [],
    chat: [
      {
        id: uuidv4(),
        senderId: 'system',
        senderName: 'ตลาดกลางมหานคร',
        senderColor: '#D4AF37',
        text: 'ยินดีต้อนรับสู่เจ้าสัวธุรกิจออนไลน์ ทุกธุรกรรมตรวจสอบความถูกต้องโดยเซิร์ฟเวอร์',
        timestamp: now,
      },
    ],
    winnerId: null,
    corporations: [],
    takeoverOffers: [],
    activeTakeoverAuction: null,
    takeoverHistory: [],
    lastTakeoverEvent: null,
    empireHistory: {},
    createdAt: now,
    updatedAt: now,
    processedIdempotencyKeys: [],
    collusionTracker: {},
  };
}

export function recalcPlayerNetWorth(state: MatchState, player: PlayerState): number {
  // Single Source of Truth via FinancialEngine (includes escrowLockedCash & reconciles balance sheet)
  return FinancialEngine.syncPlayerNetWorth(state, player);
}

export function recalcAllNetWorths(state: MatchState): void {
  for (const p of state.players) {
    recalcPlayerNetWorth(state, p);
  }
}

export function isDuplicateIdempotency(state: MatchState, key?: string): boolean {
  if (!key) return false;
  return state.processedIdempotencyKeys.includes(key);
}

function trackIdempotency(state: MatchState, key?: string): string {
  const finalKey = key || `idem_${uuidv4().slice(0, 12)}`;
  state.processedIdempotencyKeys.push(finalKey);
  if (state.processedIdempotencyKeys.length > 500) {
    state.processedIdempotencyKeys.splice(0, state.processedIdempotencyKeys.length - 500);
  }
  return finalKey;
}

export function applyAtomicCashChange(
  state: MatchState,
  player: PlayerState,
  amount: number,
  type: LedgerEntry['type'],
  counterparty: string,
  description: string,
  idempotencyKey?: string
): { ok: boolean; error?: string } {
  if (isDuplicateIdempotency(state, idempotencyKey)) {
    return { ok: false, error: 'ระบบป้องกันธุรกรรมซ้ำซ้อนด้วยคีย์ยืนยันรายการ' };
  }
  const rounded = Math.round(amount);
  if (!Number.isFinite(rounded)) {
    return { ok: false, error: 'จำนวนเงินธุรกรรมไม่ถูกต้อง' };
  }
  const key = trackIdempotency(state, idempotencyKey);
  player.cash = Math.round(player.cash + rounded);

  const entry: LedgerEntry = {
    id: `tx_${uuidv4().slice(0, 10)}`,
    idempotencyKey: key,
    round: state.round,
    timestamp: Date.now(),
    playerId: player.id,
    playerName: player.name,
    counterparty,
    type,
    amount: rounded,
    balanceAfter: player.cash,
    description,
  };
  state.ledger.unshift(entry);
  if (state.ledger.length > 300) {
    state.ledger.length = 300;
  }
  recalcPlayerNetWorth(state, player);
  return { ok: true };
}

export function addAuditAlert(
  state: MatchState,
  category: AuditAlert['category'],
  severity: AuditAlert['severity'],
  message: string,
  involvedPlayerIds: string[]
): void {
  state.auditAlerts.unshift({
    id: `aud_${uuidv4().slice(0, 8)}`,
    timestamp: Date.now(),
    round: state.round,
    category,
    severity,
    message,
    involvedPlayerIds,
  });
  if (state.auditAlerts.length > 120) state.auditAlerts.length = 120;
}

export function addSystemChat(state: MatchState, text: string): void {
  state.chat.push({
    id: uuidv4(),
    senderId: 'system',
    senderName: 'ข่าวสารตลาดกลาง',
    senderColor: '#D4AF37',
    text,
    timestamp: Date.now(),
  });
  if (state.chat.length > 100) state.chat.shift();
}

export function getActivePlayer(state: MatchState): PlayerState | null {
  if (!state.players.length) return null;
  return state.players[state.turnIndex % state.players.length] || null;
}

export function startMatch(state: MatchState, requesterId: string): EngineActionResult {
  if (state.phase !== 'lobby') return { ok: false, error: 'แมตช์เริ่มต้นไปแล้ว', state };
  const host = state.players.find((p) => p.id === requesterId);
  if (!host || !host.isHost) return { ok: false, error: 'เฉพาะหัวหน้าห้องเท่านั้นที่เริ่มแมตช์ได้', state };
  if (state.players.length < state.rules.minPlayers) {
    return { ok: false, error: `ต้องมีผู้เล่นอย่างน้อย ${state.rules.minPlayers} คน`, state };
  }
  const notReady = state.players.filter((p) => !p.isAI && !p.isReady);
  if (notReady.length > 0) {
    return { ok: false, error: 'ผู้เล่นทุกคนต้องกดพร้อมก่อนเริ่มเกม', state };
  }

  state.phase = 'playing';
  state.round = 1;
  state.turnIndex = 0;
  state.turnPhase = 'awaiting_roll';
  state.turnDeadline = Date.now() + state.rules.turnTimerSec * 1000;

  for (const p of state.players) {
    p.cash = state.rules.startingCapital;
    p.position = 0;
    p.currentTileId = state.tiles[0]?.id || 'tile_0';
    p.movementState = 'IDLE';
    p.netWorth = state.rules.startingCapital;
    state.ledger.unshift({
      id: `tx_${uuidv4().slice(0, 10)}`,
      idempotencyKey: `init_${p.id}`,
      round: 1,
      timestamp: Date.now(),
      playerId: p.id,
      playerName: p.name,
      counterparty: 'คลังมหานคร',
      type: 'starting_capital',
      amount: state.rules.startingCapital,
      balanceAfter: p.cash,
      description: 'จัดสรรเงินทุนเริ่มต้นเข้าสู่การแข่งขัน',
    });
  }

  const roundLabel = state.rules.unlimitedRounds || state.rules.maxRounds <= 0 ? 'ไม่จำกัดรอบ' : `${state.rules.maxRounds} รอบ`;
  recordEmpireHistorySnapshot(state);
  addSystemChat(state, `เริ่มแมตช์ "${state.matchName}" ผู้เล่น ${state.players.length} คน แข่งขัน ${roundLabel}!`);
  state.updatedAt = Date.now();
  return { ok: true, message: 'เริ่มการแข่งขันแล้ว!', state };
}

export function calculateTileRent(state: MatchState, tileIndex: number): number {
  const tile = state.tiles[tileIndex];
  if (!tile || tile.tileType !== 'property' || !tile.ownerId || tile.isMortgaged) return 0;

  const owner = state.players.find((p) => p.id === tile.ownerId);
  if (!owner || owner.isBankrupt) return 0;

  // Color-group monopoly bonus (1.35x when owning all unmortgaged plots in the same propertyGroup)
  let synergyMultiplier = 1.0;
  if (tile.propertyGroup) {
    const groupTiles = state.tiles.filter((t) => t.tileType === 'property' && t.propertyGroup === tile.propertyGroup);
    const ownedInGroup = groupTiles.filter((t) => t.ownerId === tile.ownerId && !t.isMortgaged).length;
    if (groupTiles.length > 0 && ownedInGroup === groupTiles.length) {
      synergyMultiplier = 1.35;
    } else if (ownedInGroup >= 2) {
      synergyMultiplier = 1.15;
    }
  } else {
    const districtPeers = state.tiles.filter(
      (t) => t.district === tile.district && t.tileType === 'property' && t.ownerId === tile.ownerId && !t.isMortgaged
    ).length;
    synergyMultiplier = districtPeers >= 3 ? 1.45 : districtPeers === 2 ? 1.2 : 1.0;
  }

  const devMult = PROPERTY_RENT_LEVEL_MULTIPLIERS[clamp(tile.developmentLevel, 0, 5)] ?? 1.0;

  const bizCount = state.businesses.filter((b) => b.tileIndex === tileIndex && b.ownerId === tile.ownerId).length;
  const bizMult = 1 + bizCount * 0.18;

  const ownerBonuses = EconomyService.getCombinedPlayerBonuses(owner);
  const boostMult = ownerBonuses.rentCollectionMultiplier;
  const econMult = clamp(0.85 + state.economy.gdpGrowth * 4 + state.economy.inflation, 0.78, 1.45);

  return Math.round(tile.baseRent * devMult * synergyMultiplier * bizMult * boostMult * econMult);
}

export function rollDiceAndMove(
  state: MatchState,
  playerId: string,
  idempotencyKey?: string,
  forcedDice?: [number, number]
): EngineActionResult {
  if (state.phase !== 'playing') return { ok: false, error: 'แมตช์ไม่ได้อยู่ในสถานะกำลังเล่น', state };
  if (isDuplicateIdempotency(state, idempotencyKey)) {
    return { ok: false, error: 'ระบบข้ามคำสั่งทอยลูกเต๋าที่ซ้ำซ้อน', state };
  }
  const active = getActivePlayer(state);
  if (!active || active.id !== playerId) return { ok: false, error: 'ยังไม่ถึงตาเดินของคุณ', state };
  if (state.turnPhase !== 'awaiting_roll') return { ok: false, error: 'ทอยลูกเต๋าในตานี้ไปแล้ว', state };
  if (active.isBankrupt) return { ok: false, error: 'ผู้เล่นที่ล้มละลายไม่สามารถทอยลูกเต๋าได้', state };

  trackIdempotency(state, idempotencyKey);

  const playerBonuses = EconomyService.getCombinedPlayerBonuses(active);
  const [rngD1, rngD2] = RNGService.rollTwoDice(playerBonuses.diceDoubleRelativeBonusPct);
  const d1 =
    forcedDice && Number.isInteger(forcedDice[0]) && forcedDice[0] >= 1 && forcedDice[0] <= 6
      ? forcedDice[0]
      : rngD1;
  const d2 =
    forcedDice && Number.isInteger(forcedDice[1]) && forcedDice[1] >= 1 && forcedDice[1] <= 6
      ? forcedDice[1]
      : rngD2;
  const total = d1 + d2;
  const isDouble = d1 === d2;
  const boardSize = state.rules.boardSize || BOARD_SIZE;

  if (!active.isAI && (active.profileKey || active.userId)) {
    PlayerProfileService.recordGameplayStats(
      active.profileKey || active.userId,
      `roll_${state.matchId}_${state.round}_${(state.movementSequence || 0) + 1}`,
      { diceRolls: 1, doubleRolls: isDouble ? 1 : 0, baseExp: isDouble ? 24 : 10 }
    );
  }

  state.lastDice = [d1, d2];
  state.lastDiceRollAt = Date.now();
  state.activeWheelResult = null;
  state.activeEventCard = null;
  state.activeSpecialEvent = null;
  state.pendingLuckyEvent = null;

  const oldPos = normalizeTileIndex(active.position, boardSize);
  const exactPath = buildExactTilePath(oldPos, total, boardSize);
  const newPos = exactPath.length > 0 ? exactPath[exactPath.length - 1] : normalizeTileIndex(oldPos + total, boardSize);
  const passedStart = oldPos + total >= boardSize;

  active.position = newPos;
  active.currentTileId = state.tiles[newPos]?.id || `tile_${newPos}`;
  active.movementState = 'LANDING_EVENT';
  active.animState = total >= 9 ? 'run' : 'move';
  active.animUpdatedAt = Date.now();

  if (passedStart && newPos < oldPos) {
    active.lapsCompleted += 1;
    applyAtomicCashChange(
      state,
      active,
      state.rules.passStartBonus,
      'pass_start',
      'คลังมหานคร',
      `เดินครบรอบกระดานรอบที่ #${active.lapsCompleted}`
    );
    addSystemChat(state, `${active.name} เดินครบรอบที่ #${active.lapsCompleted} รับโบนัส ฿${state.rules.passStartBonus.toLocaleString('th-TH')}`);
  }

  const landedTile = state.tiles[newPos];
  const nextSeq = (state.movementSequence || 0) + 1;
  state.movementSequence = nextSeq;
  const moveRecord: MovementRecord = {
    sequenceId: nextSeq,
    turnId: `r${state.round}_t${state.turnIndex}_s${nextSeq}`,
    round: state.round,
    playerId: active.id,
    dice: [d1, d2],
    steps: total,
    fromTile: oldPos,
    toTile: newPos,
    toTileId: landedTile.id,
    path: exactPath,
    passedStart: passedStart && newPos < oldPos,
    landingEventId: null,
    createdAt: Date.now(),
  };
  state.lastMovement = moveRecord;
  if (!state.movementHistory) state.movementHistory = [];
  state.movementHistory.unshift(moveRecord);
  if (state.movementHistory.length > 40) state.movementHistory.length = 40;

  let landMessage = `${active.name} ทอยได้ ${d1} + ${d2} (${total}) เดินไปที่ ${landedTile.name}`;

  const pushSpecialEvent = (
    category: SpecialTileEventCategory,
    titleTh: string,
    titleEn: string,
    descriptionTh: string,
    descriptionEn: string,
    resultTh: string,
    resultEn: string,
    cashDelta: number,
    accentColor: string
  ) => {
    const rec: SpecialTileEventRecord = {
      id: `spev_${uuidv4().slice(0, 8)}`,
      round: state.round,
      tileIndex: landedTile.index,
      tileName: landedTile.name,
      playerId: active.id,
      playerName: active.name,
      category,
      titleTh,
      titleEn,
      descriptionTh,
      descriptionEn,
      resultTh,
      resultEn,
      cashDelta,
      accentColor,
      acknowledged: active.isAI,
      triggeredAt: Date.now(),
    };
    state.activeSpecialEvent = rec;
    if (state.lastMovement && state.lastMovement.sequenceId === nextSeq) {
      state.lastMovement.landingEventId = rec.id;
    }
    if (!state.specialEventHistory) state.specialEventHistory = [];
    state.specialEventHistory.unshift(rec);
    if (state.specialEventHistory.length > 50) state.specialEventHistory.length = 50;
  };

  if (landedTile.tileType === 'property' && landedTile.ownerId && landedTile.ownerId !== active.id && !landedTile.isMortgaged) {
    const owner = state.players.find((p) => p.id === landedTile.ownerId);
    if (owner && !owner.isBankrupt) {
      const rent = calculateTileRent(state, landedTile.index);
      applyAtomicCashChange(
        state,
        active,
        -rent,
        'rent',
        owner.name,
        `จ่ายค่าเช่า ${landedTile.name} (ระดับ ${landedTile.developmentLevel})`
      );
      applyAtomicCashChange(
        state,
        owner,
        rent,
        'rent',
        active.name,
        `รับค่าเช่าจาก ${active.name} ที่ ${landedTile.name}`
      );
      landMessage += ` · จ่ายค่าเช่า ฿${rent.toLocaleString('th-TH')} ให้ ${owner.name}`;
    }
  } else if (landedTile.tileType === 'start') {
    const startGrant = Math.round(state.rules.passStartBonus * 0.5);
    applyAtomicCashChange(state, active, startGrant, 'pass_start', 'คลังมหานคร', 'โบนัสหยุดตรงจุดเริ่มต้นมหานคร');
    pushSpecialEvent(
      'reward',
      'โบนัสจัตุรัสเริ่มต้นมหานคร',
      'Metropolis Start Square Bonus',
      'คุณเดินมาหยุดตรงจัตุรัสเริ่มต้นอย่างแม่นยำ รับเงินทุนอุดหนุนพิเศษจากคลังเมือง',
      'Exact landing on Start Square grants an executive city bonus.',
      `รับเงินสดเพิ่ม +฿${startGrant.toLocaleString('th-TH')}`,
      `Received +฿${startGrant.toLocaleString('th-TH')}`,
      startGrant,
      '#22C55E'
    );
    landMessage += ` · รับโบนัสหยุดจุดเริ่มต้น +฿${startGrant.toLocaleString('th-TH')}`;
  } else if (LuckyEventService.getTileLuckyKind(landedTile)) {
    const prompt = LuckyEventService.openPendingOnTileLanding(state, active, landedTile, nextSeq);
    if (prompt) {
      landMessage += ` · เปิดหน้าต่างกิจกรรมเสี่ยงโชค: ${landedTile.name}!`;
    } else if (state.lastLuckyEventResult && state.lastLuckyEventResult.movementSequenceId === nextSeq) {
      landMessage += ` · ${state.lastLuckyEventResult.eventNameTh}: ${state.lastLuckyEventResult.rewardLabelTh}`;
    }
  } else if (landedTile.tileType === 'bonus') {
    const ownedPropCount = state.tiles.filter((t) => t.ownerId === active.id && t.tileType === 'property').length;
    const ownedBizCount = state.businesses.filter((b) => b.ownerId === active.id).length;
    const bonusPayout = Math.round((85_000 + ownedPropCount * 18_000 + ownedBizCount * 22_000) * playerBonuses.goldEarningMultiplier);
    applyAtomicCashChange(
      state,
      active,
      bonusPayout,
      'pass_start',
      landedTile.name,
      `โบนัสปันผลพิเศษจาก ${landedTile.name}`
    );
    pushSpecialEvent(
      'reward',
      `โบนัสพิเศษ: ${landedTile.name}`,
      `Bonus Dividend: ${landedTile.nameEn || landedTile.name}`,
      `พอร์ตอสังหาฯ ${ownedPropCount} แปลง และกิจการ ${ownedBizCount} แห่งของคุณได้รับเงินปันผลและทุนสนับสนุนพิเศษ`,
      `Your ${ownedPropCount} properties and ${ownedBizCount} businesses earned an executive bonus payout.`,
      `รับเงินโบนัส +฿${bonusPayout.toLocaleString('th-TH')}`,
      `Bonus +฿${bonusPayout.toLocaleString('th-TH')}`,
      bonusPayout,
      '#10B981'
    );
    landMessage += ` · รับโบนัสพิเศษ +฿${bonusPayout.toLocaleString('th-TH')}`;
  } else if (landedTile.tileType === 'tax') {
    if (playerBonuses.taxPayableMultiplier <= 0) {
      pushSpecialEvent(
        'tax',
        'ยกเว้นภาษีเทศบาล (TAX FREE)',
        'Municipal Tax Holiday',
        'คุณมีสิทธิพิเศษยกเว้นภาษีประจำรอบ จึงไม่ต้องชำระภาษีในครั้งนี้',
        'Your active tax holiday shields you from this assessment.',
        'ชำระภาษี ฿0 (ใช้สิทธิ์ยกเว้น)',
        'Paid ฿0 (Tax Holiday)',
        0,
        '#10B981'
      );
      landMessage += ' · ใช้สิทธิ์ยกเว้นภาษี (จ่าย ฿0)';
    } else {
      const taxRate = clamp(state.rules.baseTaxRate * 0.55, 0.04, 0.12);
      const taxableBase = Math.max(100_000, Math.min(active.netWorth, 6_000_000));
      const taxAmount = Math.round(taxableBase * taxRate * playerBonuses.taxPayableMultiplier);
      applyAtomicCashChange(
        state,
        active,
        -taxAmount,
        'tax',
        'สำนักงานภาษีเทศบาล',
        `ประเมินภาษีทรัพย์สินที่ ${landedTile.name}`
      );
      pushSpecialEvent(
        'tax',
        'แจ้งประเมินภาษีมหานคร',
        'Municipal Tax Assessment',
        `สำนักงานภาษีประเมินภาษีทรัพย์สินในอัตรา ${(taxRate * 100).toFixed(1)}% จากฐานสินทรัพย์ของคุณ`,
        `Tax office assessed ${(taxRate * 100).toFixed(1)}% property wealth tax.`,
        `ชำระภาษี -฿${taxAmount.toLocaleString('th-TH')}`,
        `Paid -฿${taxAmount.toLocaleString('th-TH')}`,
        -taxAmount,
        '#EF4444'
      );
      landMessage += ` · ชำระภาษีเทศบาล ฿${taxAmount.toLocaleString('th-TH')}`;
    }
  } else if (landedTile.tileType === 'event_card') {
    const card = BUSINESS_EVENT_CARDS[Math.floor(Math.random() * BUSINESS_EVENT_CARDS.length)];
    state.activeEventCard = { playerId: active.id, card, drawnAt: Date.now() };
    applyEventCard(state, active, card);
    const cat: SpecialTileEventCategory =
      card.cashDelta && card.cashDelta < 0
        ? 'unlucky'
        : card.category === 'macro' || card.category === 'sector'
        ? 'economic'
        : 'mystery';
    pushSpecialEvent(
      cat,
      card.title,
      card.title,
      card.description,
      card.description,
      card.cashDelta
        ? `${card.cashDelta > 0 ? '+' : ''}฿${card.cashDelta.toLocaleString('th-TH')}`
        : `ภาวะเศรษฐกิจ: ${ECONOMIC_STATE_LABELS[state.economy.state]}`,
      card.cashDelta ? `${card.cashDelta > 0 ? '+' : ''}฿${card.cashDelta.toLocaleString('th-TH')}` : `Economy: ${state.economy.state}`,
      card.cashDelta || 0,
      cat === 'unlucky' ? '#EF4444' : cat === 'economic' ? '#38BDF8' : '#A855F7'
    );
    landMessage += ` · จั่วการ์ดเหตุการณ์: ${card.title}`;
  } else if (landedTile.tileType === 'bank') {
    const interestBonus = Math.max(25_000, Math.round(active.depositBalance * 0.04));
    applyAtomicCashChange(state, active, interestBonus, 'bank_withdraw', 'ธนาคารกลางสำรอง', 'โบนัสดอกเบี้ยพิเศษลูกค้า VIP ธนาคาร');
    active.creditScore = clamp(active.creditScore + 8, 300, 850);
    pushSpecialEvent(
      'bank',
      'ธนาคารกลางมอบสิทธิพิเศษ VIP',
      'Central Bank VIP Dividend',
      'ธนาคารกลางมอบดอกเบี้ยพิเศษและปรับเพิ่มคะแนนเครดิตให้คุณ พร้อมสิทธิ์กู้ยืมอัตราดอกเบี้ยต่ำ',
      'Central Bank awards bonus interest and boosts your credit score.',
      `รับดอกเบี้ย +฿${interestBonus.toLocaleString('th-TH')} · เครดิต +8`,
      `Bonus +฿${interestBonus.toLocaleString('th-TH')} · Credit +8`,
      interestBonus,
      '#3B82F6'
    );
    landMessage += ` · ธนาคารกลางมอบดอกเบี้ย VIP +฿${interestBonus.toLocaleString('th-TH')}`;
  } else if (landedTile.tileType === 'stock_exchange') {
    const comp = state.stocks[Math.floor(Math.random() * state.stocks.length)];
    const grantShares = 15;
    if (comp) {
      const existing = active.holdings[comp.id] || { companyId: comp.id, shares: 0, avgBuyPrice: 0 };
      const newTotal = existing.shares + grantShares;
      existing.avgBuyPrice = Number(((existing.shares * existing.avgBuyPrice) / Math.max(1, newTotal)).toFixed(2));
      existing.shares = newTotal;
      active.holdings[comp.id] = existing;
      if (existing.shares >= Math.min(2500, Math.floor(comp.sharesOutstanding * 0.51))) {
        comp.majorityOwnerId = active.id;
      }
      recalcPlayerNetWorth(state, active);
      pushSpecialEvent(
        'investment',
        'โอกาสทองตลาดหลักทรัพย์สากล',
        'Global Stock Exchange Grant',
        `คุณเข้าเยี่ยมชมกระดานเทรดหลักทรัพย์และได้รับจัดสรรหุ้น ${comp.name} (${comp.symbol}) จำนวน ${grantShares} หุ้น`,
        `Awarded ${grantShares} executive shares of ${comp.symbol}.`,
        `ได้รับหุ้น ${comp.symbol} +${grantShares} หุ้น (มูลค่า ~฿${(grantShares * comp.price).toLocaleString('th-TH')})`,
        `+${grantShares} ${comp.symbol} shares`,
        0,
        '#06B6D4'
      );
      landMessage += ` · รับจัดสรรหุ้น ${comp.symbol} +${grantShares} หุ้น`;
    }
  } else if (landedTile.tileType === 'auction' && !state.activeAuction) {
    const unowned = state.tiles.filter((t) => t.tileType === 'property' && !t.ownerId);
    if (unowned.length > 0) {
      const pick = unowned[Math.floor(Math.random() * unowned.length)];
      const startBid = Math.round(pick.purchasePrice * 0.72);
      openAuctionInternal(state, 'property', pick.id, pick.name, pick.index, null, startBid);
      pushSpecialEvent(
        'auction',
        'เปิดหอประมูลอสังหาริมทรัพย์',
        'Live Property Auction Opened',
        `หอประมูลเปิดประมูลโฉนด "${pick.name}" ราคาเริ่มต้น ฿${startBid.toLocaleString('th-TH')} แข่งขันเสนอราคาได้ทันที`,
        `Auction started for ${pick.name} at ฿${startBid.toLocaleString('th-TH')}.`,
        `เปิดประมูล ${pick.name} (เริ่ม ฿${startBid.toLocaleString('th-TH')})`,
        `Auction: ${pick.name}`,
        0,
        '#F59E0B'
      );
      landMessage += ` · เปิดประมูล ${pick.name}!`;
    }
  } else if (landedTile.tileType === 'business_hub') {
    const grant = 55_000;
    applyAtomicCashChange(state, active, grant, 'business_profit', 'ศูนย์บ่มเพาะธุรกิจ', 'ทุนสนับสนุนนวัตกรรมและขยายกิจการ');
    pushSpecialEvent(
      'investment',
      'ทุนบ่มเพาะนวัตกรรมธุรกิจ',
      'Business Hub Innovation Grant',
      'ศูนย์บ่มเพาะธุรกิจมอบทุนสนับสนุนผู้ประกอบการสำหรับขยายสาขาและพัฒนาเทคโนโลยี',
      'Business Hub awarded an expansion grant for your empire.',
      `รับทุนสนับสนุน +฿${grant.toLocaleString('th-TH')}`,
      `Grant +฿${grant.toLocaleString('th-TH')}`,
      grant,
      '#10B981'
    );
    landMessage += ` · ศูนย์บ่มเพาะมอบทุนสนับสนุน +฿${grant.toLocaleString('th-TH')}`;
  } else if (landedTile.tileType === 'rest_lounge') {
    active.creditScore = clamp(active.creditScore + 10, 300, 850);
    const mysteryBonus = Math.random() < 0.5 ? 35_000 : 0;
    if (mysteryBonus > 0) {
      applyAtomicCashChange(state, active, mysteryBonus, 'wheel', 'เลานจ์ผู้บริหาร', 'ดีลลับพันธมิตรในเลานจ์ผู้บริหาร');
    }
    pushSpecialEvent(
      'mystery',
      'เลานจ์รับรองผู้บริหารระดับสูง',
      'Executive Mystery Lounge',
      mysteryBonus > 0
        ? 'คุณได้พบพันธมิตรนักลงทุนในเลานจ์และปิดดีลที่ปรึกษารับค่าตอบแทนพิเศษ'
        : 'คุณได้พบปะเครือข่ายผู้บริหารระดับสูง ช่วยยกระดับความน่าเชื่อถือและคะแนนเครดิต',
      'Executive networking boosts your reputation and credit standing.',
      mysteryBonus > 0 ? `เครดิต +10 และรับโบนัส +฿${mysteryBonus.toLocaleString('th-TH')}` : 'คะแนนเครดิต +10',
      mysteryBonus > 0 ? `Credit +10 & +฿${mysteryBonus.toLocaleString('th-TH')}` : 'Credit Score +10',
      mysteryBonus,
      '#A855F7'
    );
    landMessage += ' · พบปะเครือข่ายผู้บริหาร คะแนนเครดิต +10';
  }

  // Configurable Double Dice System (1+1 .. 6+6)
  const doublesGrantExtra = state.rules.doublesGrantExtraRoll ?? true;
  const maxConsecutive = clamp(state.rules.maxConsecutiveDoubles ?? 3, 1, 5);
  const penaltyMode = state.rules.excessiveDoublesPenalty ?? 'audit_fee';

  if (isDouble) {
    const nextStreak = active.consecutiveDoubles + 1;
    let grantedExtraRoll = false;
    let penaltyTriggered = false;
    let penaltyDescription: string | undefined;

    if (nextStreak >= maxConsecutive && penaltyMode !== 'none') {
      penaltyTriggered = true;
      active.consecutiveDoubles = 0;
      state.turnPhase = 'awaiting_action';
      if (penaltyMode === 'fine' || penaltyMode === 'audit_fee') {
        const penaltyFee = penaltyMode === 'fine' ? 85_000 : 65_000;
        applyAtomicCashChange(
          state,
          active,
          -penaltyFee,
          'tax',
          'คณะกรรมการกำกับตลาด',
          `ค่าปรับทอยดับเบิ้ลต่อเนื่องครบ ${maxConsecutive} ครั้ง (${d1}+${d2})`
        );
        penaltyDescription = `ทอยดับเบิ้ลครบ ${maxConsecutive} ครั้งติดกัน ถูกปรับค่าตรวจสอบ -฿${penaltyFee.toLocaleString('th-TH')}`;
        landMessage += ` · ${penaltyDescription}`;
      } else if (penaltyMode === 'skip_turn') {
        penaltyDescription = `ทอยดับเบิ้ลครบ ${maxConsecutive} ครั้งติดกัน สิ้นสุดสิทธิ์ทอยเพิ่ม`;
        landMessage += ` · ${penaltyDescription}`;
      }
    } else if (doublesGrantExtra) {
      active.consecutiveDoubles = nextStreak;
      grantedExtraRoll = true;
      state.turnPhase = 'awaiting_roll';
      landMessage += ` · ดับเบิ้ล ${d1}+${d2}! ได้สิทธิ์ทอยลูกเต๋าเพิ่มอีกครั้ง (ครั้งที่ ${nextStreak})`;
    } else {
      active.consecutiveDoubles = 0;
      state.turnPhase = 'awaiting_action';
      landMessage += ` · ดับเบิ้ล ${d1}+${d2}!`;
    }

    const doubleOutcome: DoubleRollOutcome = {
      playerId: active.id,
      playerName: active.name,
      dice: [d1, d2],
      sum: total,
      consecutiveCount: nextStreak,
      grantedExtraRoll,
      penaltyTriggered,
      penaltyDescription,
      rolledAt: Date.now(),
    };
    state.lastDoubleEvent = doubleOutcome;
  } else {
    active.consecutiveDoubles = 0;
    state.lastDoubleEvent = null;
    state.turnPhase = 'awaiting_action';
  }

  checkPlayerSolvency(state, active);
  addSystemChat(state, landMessage);
  state.updatedAt = Date.now();
  return { ok: true, message: landMessage, state };
}

function applyWheelReward(state: MatchState, player: PlayerState, reward: (typeof WHEEL_REWARDS)[number]): void {
  switch (reward.type) {
    case 'cash_bonus':
      applyAtomicCashChange(state, player, reward.amount, 'wheel', 'วงล้อแห่งโชคลาภ', reward.label);
      break;
    case 'audit_fee':
      if (!player.hasInsurance) {
        applyAtomicCashChange(state, player, reward.amount, 'wheel', 'หน่วยงานกำกับดูแล', reward.label);
      }
      break;
    case 'tax_holiday':
      player.taxHolidayRounds += reward.amount;
      break;
    case 'rent_boost':
      player.rentBoostRounds += reward.amount;
      break;
    case 'credit_boost':
      player.creditScore = clamp(player.creditScore + reward.amount, 300, 850);
      break;
    case 'marketing_surge':
      for (const b of state.businesses) {
        if (b.ownerId === player.id) {
          b.reputation = clamp(b.reputation + reward.amount, 0, 100);
          b.customerSatisfaction = clamp(b.customerSatisfaction + reward.amount, 0, 100);
        }
      }
      break;
    case 'stock_grant': {
      const comp = state.stocks[Math.floor(Math.random() * state.stocks.length)];
      if (comp) {
        const existing = player.holdings[comp.id] || { companyId: comp.id, shares: 0, avgBuyPrice: 0 };
        const newTotal = existing.shares + reward.amount;
        existing.avgBuyPrice = Number(((existing.shares * existing.avgBuyPrice) / Math.max(1, newTotal)).toFixed(2));
        existing.shares = newTotal;
        player.holdings[comp.id] = existing;
        if (existing.shares >= Math.min(2500, Math.floor(comp.sharesOutstanding * 0.51))) {
          comp.majorityOwnerId = player.id;
        }
      }
      break;
    }
    case 'free_upgrade': {
      const owned = state.tiles.find((t) => t.ownerId === player.id && t.developmentLevel < 5 && !t.isMortgaged);
      if (owned) {
        owned.developmentLevel += 1;
        owned.history.unshift({
          round: state.round,
          event: `อัปเกรดฟรีจากวงล้อเป็นระดับ ${owned.developmentLevel}`,
          actor: player.name,
        });
      } else {
        applyAtomicCashChange(state, player, 90_000, 'wheel', 'วงล้อแห่งโชคลาภ', 'แลกคูปองอัปเกรดเป็นเงินสด');
      }
      break;
    }
  }
  recalcPlayerNetWorth(state, player);
}

function applyEventCard(state: MatchState, player: PlayerState, card: (typeof BUSINESS_EVENT_CARDS)[number]): void {
  const bonuses = EconomyService.getCombinedPlayerBonuses(player);
  if (card.cashDelta) {
    if (card.cashDelta < 0 && (player.hasInsurance || bonuses.hasBusinessShield)) {
      addSystemChat(state, `โล่ป้องกันธุรกิจ/ประกันภัยของ ${player.name} คุ้มครองความเสียหายจาก "${card.title}"`);
    } else {
      const adjusted = card.cashDelta > 0 ? Math.round(card.cashDelta * bonuses.goldEarningMultiplier) : card.cashDelta;
      applyAtomicCashChange(state, player, adjusted, 'event_card', 'เหตุการณ์มหานคร', card.title);
    }
  }
  if (card.macroShift) {
    const e = state.economy;
    if (card.macroShift.inflation !== undefined) e.inflation = clamp(e.inflation + card.macroShift.inflation, 0.005, 0.095);
    if (card.macroShift.interestRate !== undefined) e.interestRate = clamp(e.interestRate + card.macroShift.interestRate, 0.02, 0.14);
    if (card.macroShift.gdpGrowth !== undefined) e.gdpGrowth = clamp(e.gdpGrowth + card.macroShift.gdpGrowth, -0.035, 0.075);
    if (card.macroShift.consumerConfidence !== undefined) e.consumerConfidence = clamp(e.consumerConfidence + card.macroShift.consumerConfidence, 40, 98);
    if (card.macroShift.tourismDemand !== undefined) e.tourismDemand = clamp(e.tourismDemand + card.macroShift.tourismDemand, 0.72, 1.48);
    if (card.macroShift.rawMaterialPriceIndex !== undefined) e.rawMaterialPriceIndex = clamp(e.rawMaterialPriceIndex + card.macroShift.rawMaterialPriceIndex, 0.78, 1.42);
    if (card.macroShift.energyPriceIndex !== undefined) e.energyPriceIndex = clamp(e.energyPriceIndex + card.macroShift.energyPriceIndex, 0.78, 1.42);
  }
  if (card.newState) {
    state.economy.state = card.newState;
    state.economy.headline = `${card.title}: ${card.description}`;
    recomputeCategoryMultipliers(state.economy);
  }
}

export function buyProperty(state: MatchState, playerId: string, tileIndex: number, idempotencyKey?: string): EngineActionResult {
  const player = state.players.find((p) => p.id === playerId);
  if (!player || player.isBankrupt) return { ok: false, error: 'ข้อมูลผู้เล่นไม่ถูกต้องหรือล้มละลายแล้ว', state };
  const tile = state.tiles[tileIndex];
  if (!tile || tile.tileType !== 'property') return { ok: false, error: 'ช่องนี้ไม่ใช่อสังหาริมทรัพย์ที่ซื้อขายได้', state };
  if (tile.ownerId !== null) return { ok: false, error: 'อสังหาริมทรัพย์นี้มีเจ้าของถือครองอยู่แล้ว', state };
  if (!state.rules.sandboxMode && player.position !== tileIndex) {
    return { ok: false, error: 'ต้องเดินมาหยุดบนช่องนี้ (หรือชนะการประมูล) จึงจะซื้อโฉนดได้', state };
  }
  if (player.cash < tile.purchasePrice) return { ok: false, error: 'เงินสดคงเหลือไม่เพียงพอ', state };

  const tx = applyAtomicCashChange(
    state,
    player,
    -tile.purchasePrice,
    'property_buy',
    'กรมที่ดินมหานคร',
    `ซื้อโฉนดที่ดิน: ${tile.name}`,
    idempotencyKey
  );
  if (!tx.ok) return { ok: false, error: tx.error, state };

  tile.ownerId = player.id;
  tile.developmentLevel = 1;
  tile.isMortgaged = false;
  tile.history.unshift({
    round: state.round,
    event: `ซื้อโฉนดที่ดินในราคา ฿${tile.purchasePrice.toLocaleString('th-TH')}`,
    actor: player.name,
  });

  player.animState = 'purchase';
  player.animUpdatedAt = Date.now();
  recalcPlayerNetWorth(state, player);
  addSystemChat(state, `${player.name} ซื้อโฉนดที่ดิน ${tile.name} มูลค่า ฿${tile.purchasePrice.toLocaleString('th-TH')}`);
  state.updatedAt = Date.now();
  return { ok: true, message: `ซื้อโฉนด ${tile.name} สำเร็จ!`, state };
}

export function upgradeProperty(state: MatchState, playerId: string, tileIndex: number, idempotencyKey?: string): EngineActionResult {
  const player = state.players.find((p) => p.id === playerId);
  const tile = state.tiles[tileIndex];
  if (!player || !tile || tile.ownerId !== player.id) return { ok: false, error: 'คุณไม่ได้เป็นเจ้าของอสังหาริมทรัพย์นี้', state };
  if (tile.isMortgaged) return { ok: false, error: 'ต้องไถ่ถอนจำนองก่อนทำการอัปเกรดอาคาร', state };
  if (tile.developmentLevel >= 5) return { ok: false, error: 'อาคารนี้พัฒนาถึงระดับสูงสุด (ตึกระฟ้า ระดับ 5) แล้ว', state };

  const cost = getPropertyUpgradeCost(tile);
  if (player.cash < cost) return { ok: false, error: `ต้องใช้เงินสด ฿${cost.toLocaleString('th-TH')} ในการอัปเกรด`, state };

  const nextLevel = tile.developmentLevel + 1;
  const tierName = PROPERTY_TIER_META[nextLevel]?.name || `ระดับ ${nextLevel}`;

  const tx = applyAtomicCashChange(
    state,
    player,
    -cost,
    'property_upgrade',
    'สมาคมก่อสร้างมหานคร',
    `อัปเกรด ${tile.name} สู่ระดับ ${nextLevel} (${tierName})`,
    idempotencyKey
  );
  if (!tx.ok) return { ok: false, error: tx.error, state };

  tile.developmentLevel = nextLevel;
  tile.luxuryScore = clamp(tile.luxuryScore + 8, 0, 100);
  tile.fameScore = clamp(tile.fameScore + 7, 0, 100);
  tile.history.unshift({
    round: state.round,
    event: `อัปเกรดเป็น${tierName} ระดับ ${tile.developmentLevel} (฿${cost.toLocaleString('th-TH')})`,
    actor: player.name,
  });

  player.animState = 'purchase';
  player.animUpdatedAt = Date.now();
  recalcPlayerNetWorth(state, player);
  addSystemChat(state, `${player.name} อัปเกรด ${tile.name} สู่ระดับ ${tile.developmentLevel} (${tierName})!`);
  state.updatedAt = Date.now();
  return { ok: true, message: `อัปเกรด ${tile.name} เป็นระดับ ${tile.developmentLevel} (${tierName}) สำเร็จ!`, state };
}

export function toggleMortgageProperty(state: MatchState, playerId: string, tileIndex: number, idempotencyKey?: string): EngineActionResult {
  const player = state.players.find((p) => p.id === playerId);
  const tile = state.tiles[tileIndex];
  if (!player || !tile || tile.ownerId !== player.id) return { ok: false, error: 'คุณไม่ได้เป็นเจ้าของอสังหาริมทรัพย์นี้', state };

  const mortgageVal = Math.round(tile.marketValue * 0.5);
  if (!tile.isMortgaged) {
    const tx = applyAtomicCashChange(
      state,
      player,
      mortgageVal,
      'mortgage',
      'ธนาคารมหานคร',
      `จำนองโฉนด ${tile.name}`,
      idempotencyKey
    );
    if (!tx.ok) return { ok: false, error: tx.error, state };
    tile.isMortgaged = true;
    tile.history.unshift({ round: state.round, event: `จำนองโฉนดรับเงินสด ฿${mortgageVal.toLocaleString('th-TH')}`, actor: player.name });
    recalcPlayerNetWorth(state, player);
    state.updatedAt = Date.now();
    return { ok: true, message: `จำนอง ${tile.name} รับเงินสด ฿${mortgageVal.toLocaleString('th-TH')}`, state };
  } else {
    const redeemCost = Math.round(mortgageVal * 1.1);
    if (player.cash < redeemCost) return { ok: false, error: `ต้องใช้เงินสด ฿${redeemCost.toLocaleString('th-TH')} เพื่อไถ่ถอนจำนอง`, state };
    const tx = applyAtomicCashChange(
      state,
      player,
      -redeemCost,
      'mortgage',
      'ธนาคารมหานคร',
      `ไถ่ถอนจำนอง ${tile.name}`,
      idempotencyKey
    );
    if (!tx.ok) return { ok: false, error: tx.error, state };
    tile.isMortgaged = false;
    tile.history.unshift({ round: state.round, event: `ไถ่ถอนจำนองสำเร็จ (฿${redeemCost.toLocaleString('th-TH')})`, actor: player.name });
    recalcPlayerNetWorth(state, player);
    state.updatedAt = Date.now();
    return { ok: true, message: `ไถ่ถอนจำนอง ${tile.name} สำเร็จ`, state };
  }
}

export function sellPropertyToMarket(state: MatchState, playerId: string, tileIndex: number, idempotencyKey?: string): EngineActionResult {
  const player = state.players.find((p) => p.id === playerId);
  const tile = state.tiles[tileIndex];
  if (!player || !tile || tile.ownerId !== player.id) return { ok: false, error: 'คุณไม่ได้เป็นเจ้าของอสังหาริมทรัพย์นี้', state };
  const hasBiz = state.businesses.some((b) => b.tileIndex === tileIndex);
  if (hasBiz) return { ok: false, error: 'ไม่สามารถขายได้เนื่องจากยังมีกิจการเปิดดำเนินการอยู่บนที่ดินนี้', state };

  const proceeds = getPropertyResaleValue(tile);
  const tx = applyAtomicCashChange(
    state,
    player,
    proceeds,
    'property_sell',
    'กรมที่ดินมหานคร',
    `ขายคืนโฉนด ${tile.name}`,
    idempotencyKey
  );
  if (!tx.ok) return { ok: false, error: tx.error, state };

  tile.ownerId = null;
  tile.developmentLevel = 0;
  tile.isMortgaged = false;
  tile.history.unshift({ round: state.round, event: `ขายคืนสู่กรมที่ดินในราคา ฿${proceeds.toLocaleString('th-TH')}`, actor: player.name });
  recalcPlayerNetWorth(state, player);
  state.updatedAt = Date.now();
  return { ok: true, message: `ขาย ${tile.name} รับเงิน ฿${proceeds.toLocaleString('th-TH')}`, state };
}

export function proposePropertyTrade(
  state: MatchState,
  fromPlayerId: string,
  toPlayerId: string,
  tileIndex: number,
  offeredCash: number
): EngineActionResult {
  const seller = state.players.find((p) => p.id === fromPlayerId);
  const buyer = state.players.find((p) => p.id === toPlayerId);
  const tile = state.tiles[tileIndex];
  if (!seller || !buyer || seller.id === buyer.id || !tile) return { ok: false, error: 'คู่ค้าหรืออสังหาริมทรัพย์ไม่ถูกต้อง', state };
  if (tile.ownerId !== seller.id) return { ok: false, error: 'ผู้ขายไม่ได้เป็นเจ้าของอสังหาริมทรัพย์นี้', state };
  if (state.businesses.some((b) => b.tileIndex === tileIndex)) {
    return { ok: false, error: 'ไม่สามารถโอนขายที่ดินได้เนื่องจากยังมีกิจการเปิดดำเนินการอยู่บนแปลงนี้', state };
  }
  if (offeredCash <= 0 || !Number.isFinite(offeredCash)) return { ok: false, error: 'ราคาเสนอขายต้องมากกว่าศูนย์', state };

  const fairValue = Math.round(tile.marketValue + tile.developmentLevel * tile.purchasePrice * 0.35);
  const ratio = offeredCash / Math.max(1, fairValue);
  const pairKey = [seller.id, buyer.id].sort().join(':');

  // ระบบป้องกันการสมรู้ร่วมคิด (Anti-Collusion Guard)
  if (ratio < 0.6 || ratio > 2.2) {
    state.collusionTracker[pairKey] = (state.collusionTracker[pairKey] || 0) + 1;
    addAuditAlert(
      state,
      'anti_collusion',
      'critical',
      `ระงับการโอน ${tile.name} ผิดปกติระหว่าง ${seller.name} และ ${buyer.name}: เสนอ ฿${offeredCash.toLocaleString('th-TH')} เทียบราคาตลาด ฿${fairValue.toLocaleString('th-TH')} (${Math.round(ratio * 100)}%)`,
      [seller.id, buyer.id]
    );
    return {
      ok: false,
      error: `ระบบป้องกันการฮั้ว: ราคาซื้อขายต้องอยู่ในช่วง 60%–220% ของราคาตลาดยุติธรรม (฿${fairValue.toLocaleString('th-TH')}) บันทึกเหตุการณ์แล้ว`,
      state,
    };
  }

  if ((state.collusionTracker[pairKey] || 0) >= 3) {
    addAuditAlert(
      state,
      'anti_collusion',
      'warning',
      `พบการซื้อขายซ้ำผิดปกติระหว่าง ${seller.name} และ ${buyer.name} ระบบทำเครื่องหมายตรวจสอบแล้ว`,
      [seller.id, buyer.id]
    );
  }

  if (buyer.cash < offeredCash) return { ok: false, error: `${buyer.name} มีเงินสดไม่เพียงพอสำหรับข้อเสนอนี้`, state };

  if (buyer.isAI) {
    if (ratio <= 1.15 && buyer.cash >= offeredCash * 1.35) {
      applyAtomicCashChange(state, buyer, -offeredCash, 'trade', seller.name, `ซื้อ ${tile.name} ผ่านดีลที่ตรวจสอบแล้ว`);
      applyAtomicCashChange(state, seller, offeredCash, 'trade', buyer.name, `ขาย ${tile.name} ผ่านดีลที่ตรวจสอบแล้ว`);
      tile.ownerId = buyer.id;
      tile.history.unshift({ round: state.round, event: `โอนกรรมสิทธิ์ให้ ${buyer.name} ราคา ฿${offeredCash.toLocaleString('th-TH')}`, actor: seller.name });
      recalcPlayerNetWorth(state, buyer);
      recalcPlayerNetWorth(state, seller);
      addSystemChat(state, `${buyer.name} ตอบรับดีลซื้อ ${tile.name} จาก ${seller.name} (฿${offeredCash.toLocaleString('th-TH')})`);
      state.updatedAt = Date.now();
      return { ok: true, message: `${buyer.name} ตอบรับข้อเสนอซื้อขายแล้ว!`, state };
    }
    return { ok: false, error: `${buyer.name} ปฏิเสธราคาประเมินที่เสนอ`, state };
  }

  state.pendingTrades.push({
    id: `tr_${uuidv4().slice(0, 8)}`,
    fromPlayerId: seller.id,
    toPlayerId: buyer.id,
    propertyTileIndex: tileIndex,
    offeredCash: Math.round(offeredCash),
    marketValue: fairValue,
    status: 'pending',
    createdAt: Date.now(),
  });
  state.updatedAt = Date.now();
  return { ok: true, message: `ส่งข้อเสนอซื้อขายไปยัง ${buyer.name} แล้ว`, state };
}

export function respondPropertyTrade(state: MatchState, playerId: string, tradeId: string, accept: boolean): EngineActionResult {
  const trade = state.pendingTrades.find((t) => t.id === tradeId && t.status === 'pending');
  if (!trade) return { ok: false, error: 'ข้อเสนอซื้อขายหมดอายุแล้ว', state };
  if (trade.toPlayerId !== playerId) return { ok: false, error: 'คุณไม่มีสิทธิ์ตอบรับข้อเสนอนี้', state };

  if (!accept) {
    trade.status = 'rejected';
    state.updatedAt = Date.now();
    return { ok: true, message: 'ปฏิเสธข้อเสนอซื้อขายแล้ว', state };
  }

  const seller = state.players.find((p) => p.id === trade.fromPlayerId);
  const buyer = state.players.find((p) => p.id === trade.toPlayerId);
  const tile = state.tiles[trade.propertyTileIndex];
  if (!seller || !buyer || seller.isBankrupt || buyer.isBankrupt || !tile || tile.ownerId !== seller.id) {
    trade.status = 'rejected';
    return { ok: false, error: 'สถานะเจ้าของอสังหาริมทรัพย์เปลี่ยนแปลงไปแล้ว', state };
  }
  if (state.businesses.some((b) => b.tileIndex === trade.propertyTileIndex)) {
    trade.status = 'rejected';
    return { ok: false, error: 'ไม่สามารถโอนขายที่ดินได้เนื่องจากมีกิจการเปิดอยู่บนแปลงนี้', state };
  }
  if (buyer.cash < trade.offeredCash) return { ok: false, error: 'เงินสดไม่เพียงพอสำหรับการรับซื้อ', state };

  applyAtomicCashChange(state, buyer, -trade.offeredCash, 'trade', seller.name, `ซื้อ ${tile.name} จาก ${seller.name}`);
  applyAtomicCashChange(state, seller, trade.offeredCash, 'trade', buyer.name, `ขาย ${tile.name} ให้ ${buyer.name}`);
  tile.ownerId = buyer.id;
  tile.history.unshift({ round: state.round, event: `โอนเปลี่ยนมือไปยัง ${buyer.name} ราคา ฿${trade.offeredCash.toLocaleString('th-TH')}`, actor: seller.name });
  trade.status = 'accepted';
  recalcPlayerNetWorth(state, buyer);
  recalcPlayerNetWorth(state, seller);
  state.updatedAt = Date.now();
  return { ok: true, message: `ซื้อขายโฉนด ${tile.name} สำเร็จ!`, state };
}

// ==========================================
// ระบบบริหารธุรกิจแบบโมดูลาร์
// ==========================================
export function buildBusiness(
  state: MatchState,
  playerId: string,
  tileIndex: number,
  templateId: string,
  idempotencyKey?: string
): EngineActionResult {
  const player = state.players.find((p) => p.id === playerId);
  const tile = state.tiles[tileIndex];
  const tpl = BUSINESS_TEMPLATES.find((b) => b.id === templateId);
  if (!player || player.isBankrupt) return { ok: false, error: 'ข้อมูลผู้เล่นไม่ถูกต้อง', state };
  if (!tile || tile.ownerId !== player.id || tile.isMortgaged) {
    return { ok: false, error: 'คุณต้องเป็นเจ้าของโฉนดที่ไม่ได้ติดจำนองจึงจะเปิดกิจการได้', state };
  }
  if (!tpl) return { ok: false, error: 'ไม่พบประเภทธุรกิจที่เลือก', state };

  const currentOnTile = state.businesses.filter((b) => b.tileIndex === tileIndex).length;
  if (currentOnTile >= tile.buildingSlots) {
    return { ok: false, error: `ช่องพื้นที่ก่อสร้างทั้ง ${tile.buildingSlots} ช่องบน ${tile.name} เต็มแล้ว`, state };
  }
  if (player.cash < tpl.setupCost) {
    return { ok: false, error: `ต้องใช้เงินสด ฿${tpl.setupCost.toLocaleString('th-TH')} เพื่อเปิด ${tpl.name}`, state };
  }

  const tx = applyAtomicCashChange(
    state,
    player,
    -tpl.setupCost,
    'business_setup',
    'กรมทะเบียนพาณิชย์',
    `เปิดกิจการ ${tpl.name} ที่ ${tile.name}`,
    idempotencyKey
  );
  if (!tx.ok) return { ok: false, error: tx.error, state };

  const districtFit = tpl.allowedDistricts.includes(tile.district) ? 78 : 62;
  const biz: BusinessInstance = {
    id: `biz_${uuidv4().slice(0, 8)}`,
    templateId: tpl.id,
    name: tpl.name,
    category: tpl.category,
    ownerId: player.id,
    tileIndex,
    level: 1,
    employees: tpl.baseEmployees,
    maxEmployees: tpl.maxEmployees,
    inventory: tpl.rawMaterialsPerRound * 2,
    maxInventory: tpl.rawMaterialsPerRound * 4,
    rawMaterials: tpl.rawMaterialsPerRound * 2,
    marketingBudget: Math.round(tpl.baseRevenue * 0.06),
    maintenanceHealth: 95,
    customerSatisfaction: districtFit,
    reputation: districtFit - 5,
    marketShare: 12,
    lastReport: {
      round: state.round,
      revenue: 0,
      operatingCost: 0,
      salary: 0,
      rawMaterialsCost: 0,
      utilities: 0,
      marketing: 0,
      maintenance: 0,
      tax: 0,
      netProfit: 0,
    },
  };

  state.businesses.push(biz);
  syncCorporateEntities(state);
  tile.history.unshift({ round: state.round, event: `เปิดดำเนินการ ${tpl.name}`, actor: player.name });
  recalcPlayerNetWorth(state, player);
  addSystemChat(state, `${player.name} เปิดกิจการ ${tpl.name} บน ${tile.name}`);
  state.updatedAt = Date.now();
  return { ok: true, message: `เปิดกิจการ ${tpl.name} สำเร็จ!`, state };
}

export function manageBusiness(
  state: MatchState,
  playerId: string,
  businessId: string,
  action: 'upgrade' | 'hire' | 'restock' | 'marketing' | 'maintain',
  idempotencyKey?: string
): EngineActionResult {
  const player = state.players.find((p) => p.id === playerId);
  const biz = state.businesses.find((b) => b.id === businessId && b.ownerId === playerId);
  if (!player || !biz) return { ok: false, error: 'ไม่พบกิจการหรือคุณไม่ใช่เจ้าของ', state };
  const tpl = BUSINESS_TEMPLATES.find((t) => t.id === biz.templateId);
  if (!tpl) return { ok: false, error: 'ไม่พบข้อมูลโครงสร้างกิจการ', state };

  if (action === 'upgrade') {
    if (biz.level >= 5) return { ok: false, error: 'กิจการอยู่ที่ระดับสูงสุด (ระดับ 5) แล้ว', state };
    const cost = Math.round(tpl.setupCost * (0.55 + biz.level * 0.22));
    if (player.cash < cost) return { ok: false, error: `ต้องใช้เงินสด ฿${cost.toLocaleString('th-TH')} เพื่ออัปเกรด`, state };
    const tx = applyAtomicCashChange(state, player, -cost, 'business_ops', 'ผู้รับเหมาก่อสร้างพาณิชย์', `อัปเกรด ${biz.name} สู่ระดับ ${biz.level + 1}`, idempotencyKey);
    if (!tx.ok) return { ok: false, error: tx.error, state };
    biz.level += 1;
    biz.maxEmployees += 4;
    biz.maxInventory = Math.round(biz.maxInventory * 1.3);
    biz.reputation = clamp(biz.reputation + 8, 0, 100);
    syncCorporateEntities(state);
    recalcPlayerNetWorth(state, player);
    state.updatedAt = Date.now();
    return { ok: true, message: `อัปเกรด ${biz.name} เป็นระดับ ${biz.level} แล้ว`, state };
  }

  if (action === 'hire') {
    if (biz.employees >= biz.maxEmployees) return { ok: false, error: 'จำนวนพนักงานเต็มความจุแล้ว', state };
    const hiringBonus = tpl.salaryPerEmployee * 2;
    if (player.cash < hiringBonus) return { ok: false, error: `ต้องใช้เงินสด ฿${hiringBonus.toLocaleString('th-TH')} เพื่อสรรหาพนักงาน`, state };
    const tx = applyAtomicCashChange(state, player, -hiringBonus, 'business_ops', 'ฝ่ายสรรหาบุคลากร', `จ้างพนักงานเพิ่มให้ ${biz.name}`, idempotencyKey);
    if (!tx.ok) return { ok: false, error: tx.error, state };
    biz.employees = Math.min(biz.maxEmployees, biz.employees + 2);
    biz.customerSatisfaction = clamp(biz.customerSatisfaction + 5, 0, 100);
    return { ok: true, message: `จ้างผู้เชี่ยวชาญเพิ่ม 2 คนที่ ${biz.name}`, state };
  }

  if (action === 'restock') {
    const needed = Math.max(tpl.rawMaterialsPerRound, biz.maxInventory - biz.rawMaterials);
    const cost = Math.round(needed * tpl.rawMaterialUnitCost * state.economy.rawMaterialPriceIndex);
    if (player.cash < cost) return { ok: false, error: `ต้องใช้เงินสด ฿${cost.toLocaleString('th-TH')} เพื่อสั่งซื้อวัตถุดิบ`, state };
    const tx = applyAtomicCashChange(state, player, -cost, 'business_ops', 'ตลาดซัพพลายเชน', `เติมสต็อก ${needed} หน่วยให้ ${biz.name}`, idempotencyKey);
    if (!tx.ok) return { ok: false, error: tx.error, state };
    biz.rawMaterials = biz.maxInventory;
    biz.inventory = biz.maxInventory;
    return { ok: true, message: `เติมคลังวัตถุดิบให้ ${biz.name} เต็ม 100%`, state };
  }

  if (action === 'marketing') {
    const campaignCost = Math.round(tpl.baseRevenue * 0.18);
    if (player.cash < campaignCost) return { ok: false, error: `ต้องใช้เงินสด ฿${campaignCost.toLocaleString('th-TH')} สำหรับแคมเปญการตลาด`, state };
    const tx = applyAtomicCashChange(state, player, -campaignCost, 'business_ops', 'เอเจนซี่สื่อโฆษณา', `แคมเปญการตลาดให้ ${biz.name}`, idempotencyKey);
    if (!tx.ok) return { ok: false, error: tx.error, state };
    biz.marketingBudget = Math.round(biz.marketingBudget * 1.15);
    biz.reputation = clamp(biz.reputation + 10, 0, 100);
    biz.customerSatisfaction = clamp(biz.customerSatisfaction + 6, 0, 100);
    return { ok: true, message: `แคมเปญการตลาดช่วยเพิ่มชื่อเสียงให้ ${biz.name}`, state };
  }

  const maintCost = Math.round(tpl.maintenanceCost * 2.2);
  if (player.cash < maintCost) return { ok: false, error: `ต้องใช้เงินสด ฿${maintCost.toLocaleString('th-TH')} เพื่อซ่อมบำรุง`, state };
  const tx = applyAtomicCashChange(state, player, -maintCost, 'business_ops', 'วิศวกรรมอาคาร', `ซ่อมบำรุงเต็มระบบให้ ${biz.name}`, idempotencyKey);
  if (!tx.ok) return { ok: false, error: tx.error, state };
  biz.maintenanceHealth = 100;
  biz.customerSatisfaction = clamp(biz.customerSatisfaction + 6, 0, 100);
  return { ok: true, message: `ฟื้นฟูสภาพอุปกรณ์ของ ${biz.name} กลับสู่ 100% แล้ว`, state };
}

// ==========================================
// ระบบธนาคาร สินเชื่อฉุกเฉิน และรีไฟแนนซ์
// ==========================================
export function bankOperation(
  state: MatchState,
  playerId: string,
  action: 'deposit' | 'withdraw' | 'take_loan' | 'repay_loan' | 'buy_insurance' | 'refinance_debt',
  amount: number,
  loanId?: string,
  idempotencyKey?: string,
  loanType: LoanProductType = 'business'
): EngineActionResult {
  const player = state.players.find((p) => p.id === playerId);
  if (!player || player.isBankrupt) return { ok: false, error: 'ข้อมูลผู้เล่นไม่ถูกต้อง', state };
  const amt = Math.round(amount);

  if (action === 'deposit') {
    if (amt <= 0 || player.cash < amt) return { ok: false, error: 'ยอดเงินฝากไม่ถูกต้องหรือเงินสดไม่พอ', state };
    const tx = applyAtomicCashChange(state, player, -amt, 'bank_deposit', 'ธนาคารกลางสำรอง', 'ฝากเงินเข้าห้องนิรภัย', idempotencyKey);
    if (!tx.ok) return { ok: false, error: tx.error, state };
    player.depositBalance += amt;
    player.creditScore = clamp(player.creditScore + 4, 300, 850);
    recalcPlayerNetWorth(state, player);
    return { ok: true, message: `ฝากเงิน ฿${amt.toLocaleString('th-TH')} สำเร็จ`, state };
  }

  if (action === 'withdraw') {
    if (amt <= 0 || player.depositBalance < amt) return { ok: false, error: 'ยอดเงินฝากในธนาคารไม่เพียงพอ', state };
    const tx = applyAtomicCashChange(state, player, amt, 'bank_withdraw', 'ธนาคารกลางสำรอง', 'ถอนเงินจากห้องนิรภัย', idempotencyKey);
    if (!tx.ok) return { ok: false, error: tx.error, state };
    player.depositBalance -= amt;
    recalcPlayerNetWorth(state, player);
    return { ok: true, message: `ถอนเงิน ฿${amt.toLocaleString('th-TH')} สำเร็จ`, state };
  }

  if (action === 'buy_insurance') {
    const premium = 45_000;
    if (player.hasInsurance) return { ok: false, error: 'กรมธรรม์ประกันภัยความเสี่ยงองค์กรเปิดใช้งานอยู่แล้ว', state };
    if (player.cash < premium) return { ok: false, error: `ต้องใช้เงินสด ฿${premium.toLocaleString('th-TH')} เพื่อทำประกันองค์กร`, state };
    const tx = applyAtomicCashChange(state, player, -premium, 'business_ops', 'ประกันภัยเมอริเดียน', 'เปิดใช้งานประกันภัยความเสี่ยงองค์กร', idempotencyKey);
    if (!tx.ok) return { ok: false, error: tx.error, state };
    player.hasInsurance = true;
    return { ok: true, message: 'เปิดใช้งานประกันภัยความเสี่ยงองค์กรแล้ว', state };
  }

  if (action === 'refinance_debt') {
    if (player.loans.length === 0) return { ok: false, error: 'ไม่มีสัญญาสินเชื่อที่ต้องรีไฟแนนซ์', state };
    if (player.creditScore < 580) return { ok: false, error: 'คะแนนเครดิตต้องอย่างน้อย 580 เพื่อขอรีไฟแนนซ์รวมหนี้', state };
    const totalRemaining = player.loans.reduce((s, l) => s + l.remainingBalance, 0);
    // De-compound precomputed interest inside remainingBalance to recover true remaining principal
    const estimatedPrincipal = player.loans.reduce((s, l) => {
      const remainingInterestFactor = 1 + l.interestRate * Math.max(0.25, l.roundsRemaining / 4);
      const principalEq = Math.min(l.remainingBalance, Math.round(l.remainingBalance / remainingInterestFactor));
      return s + principalEq;
    }, 0);
    const fee = Math.round(totalRemaining * 0.02);
    if (player.cash < fee) return { ok: false, error: `ต้องใช้เงินสด ฿${fee.toLocaleString('th-TH')} เป็นค่าธรรมเนียมจัดโครงสร้างหนี้ (2%)`, state };

    const tx = applyAtomicCashChange(state, player, -fee, 'loan_repay', 'ธนาคารมหานคร', 'ค่าธรรมเนียมรีไฟแนนซ์รวมสัญญาสินเชื่อ', idempotencyKey);
    if (!tx.ok) return { ok: false, error: tx.error, state };

    const creditDiscount = ((player.creditScore - 600) / 250) * 0.025;
    const newRate = clamp(state.economy.interestRate + 0.018 - creditDiscount, 0.035, 0.12);
    const termRounds = 10;
    const refinancedTotal = Math.min(
      Math.round(totalRemaining * 1.04),
      Math.max(estimatedPrincipal, Math.round(estimatedPrincipal * (1 + newRate * (termRounds / 4))))
    );
    const paymentPerRound = Math.ceil(refinancedTotal / termRounds);

    player.loans = [
      {
        id: `refi_${uuidv4().slice(0, 7)}`,
        loanType: 'refinance',
        principal: estimatedPrincipal,
        remainingBalance: refinancedTotal,
        interestRate: newRate,
        roundsRemaining: termRounds,
        paymentPerRound,
        createdRound: state.round,
        latePenaltyCount: 0,
      },
    ];
    player.creditScore = clamp(player.creditScore + 10, 300, 850);
    recalcPlayerNetWorth(state, player);
    return { ok: true, message: `รีไฟแนนซ์รวมหนี้สำเร็จ ค่างวดใหม่ ฿${paymentPerRound.toLocaleString('th-TH')}/รอบ (${termRounds} รอบ)`, state };
  }

  if (action === 'take_loan') {
    const productMeta: Record<
      LoanProductType,
      { label: string; minAmt: number; maxAmt: number; rateSpread: number; termRounds: number; maxCreditRatio: number; creditDelta: number }
    > = {
      emergency: { label: 'สินเชื่อฉุกเฉินเร่งด่วน', minAmt: 5_000, maxAmt: 600_000, rateSpread: 0.045, termRounds: 5, maxCreditRatio: 0.78, creditDelta: -8 },
      business: { label: 'สินเชื่อธุรกิจ', minAmt: 50_000, maxAmt: 1_500_000, rateSpread: 0.03, termRounds: 8, maxCreditRatio: 0.65, creditDelta: -12 },
      property: { label: 'สินเชื่ออสังหาริมทรัพย์', minAmt: 50_000, maxAmt: 2_000_000, rateSpread: 0.02, termRounds: 12, maxCreditRatio: 0.75, creditDelta: -10 },
      bridge: { label: 'สินเชื่อระยะสั้น Bridge Loan', minAmt: 20_000, maxAmt: 900_000, rateSpread: 0.038, termRounds: 4, maxCreditRatio: 0.72, creditDelta: -6 },
      refinance: { label: 'สินเชื่อรีไฟแนนซ์', minAmt: 50_000, maxAmt: 1_800_000, rateSpread: 0.022, termRounds: 10, maxCreditRatio: 0.7, creditDelta: -5 },
    };
    const meta = productMeta[loanType] || productMeta.business;
    if (amt < meta.minAmt || amt > meta.maxAmt) {
      return { ok: false, error: `วงเงิน${meta.label}ต้องอยู่ระหว่าง ฿${meta.minAmt.toLocaleString('th-TH')} ถึง ฿${meta.maxAmt.toLocaleString('th-TH')}`, state };
    }
    const totalDebt = player.loans.reduce((s, l) => s + l.remainingBalance, 0);
    const creditScoreFactor = clamp(player.creditScore / 700, 0.7, 1.25);
    const maxCreditLimit = Math.max(400_000, Math.round(player.netWorth * meta.maxCreditRatio * creditScoreFactor));
    if (totalDebt + amt > maxCreditLimit) {
      return {
        ok: false,
        error: `เกินวงเงินสินเชื่อที่อนุมัติ คงเหลือที่กู้ได้สูงสุด ฿${Math.max(0, maxCreditLimit - totalDebt).toLocaleString('th-TH')}`,
        state,
      };
    }
    const maxActiveLoans = loanType === 'emergency' ? 4 : 3;
    if (player.loans.length >= maxActiveLoans) return { ok: false, error: `กู้ยืมพร้อมกันได้สูงสุด ${maxActiveLoans} สัญญา`, state };

    const creditDiscount = ((player.creditScore - 600) / 250) * 0.02;
    const rate = clamp(state.economy.interestRate + meta.rateSpread - creditDiscount, 0.035, 0.18);
    const termRounds = meta.termRounds;
    const totalRepayable = Math.round(amt * (1 + rate * (termRounds / 4)));
    const paymentPerRound = Math.ceil(totalRepayable / termRounds);

    const tx = applyAtomicCashChange(
      state,
      player,
      amt,
      'loan_disburse',
      'ธนาคารมหานคร',
      `${meta.label} (ดอกเบี้ย ${(rate * 100).toFixed(1)}% · ${termRounds} รอบ)`,
      idempotencyKey
    );
    if (!tx.ok) return { ok: false, error: tx.error, state };

    player.loans.push({
      id: `loan_${uuidv4().slice(0, 8)}`,
      loanType,
      principal: amt,
      remainingBalance: totalRepayable,
      interestRate: rate,
      roundsRemaining: termRounds,
      paymentPerRound,
      createdRound: state.round,
      latePenaltyCount: 0,
    });
    player.creditScore = clamp(player.creditScore + meta.creditDelta, 300, 850);
    recalcPlayerNetWorth(state, player);
    return { ok: true, message: `อนุมัติ${meta.label} ฿${amt.toLocaleString('th-TH')} เข้าบัญชีแล้ว`, state };
  }

  const loan = player.loans.find((l) => l.id === loanId) || player.loans[0];
  if (!loan) return { ok: false, error: 'ไม่พบสัญญาสินเชื่อที่ค้างชำระ', state };
  const payAmt = amt > 0 ? Math.min(amt, loan.remainingBalance) : loan.remainingBalance;
  if (player.cash < payAmt) return { ok: false, error: 'เงินสดไม่เพียงพอสำหรับการชำระหนี้', state };

  const tx = applyAtomicCashChange(state, player, -payAmt, 'loan_repay', 'ธนาคารมหานคร', `ชำระคืนสินเชื่อ (${loan.id})`, idempotencyKey);
  if (!tx.ok) return { ok: false, error: tx.error, state };

  loan.remainingBalance = Math.max(0, loan.remainingBalance - payAmt);
  if (loan.remainingBalance <= 0) {
    player.loans = player.loans.filter((l) => l.id !== loan.id);
    player.creditScore = clamp(player.creditScore + 28, 300, 850);
  } else {
    player.creditScore = clamp(player.creditScore + 8, 300, 850);
  }
  recalcPlayerNetWorth(state, player);
  return { ok: true, message: `ชำระคืนสินเชื่อ ฿${payAmt.toLocaleString('th-TH')} สำเร็จ`, state };
}

// ==========================================
// ตลาดหลักทรัพย์และการเปิด IPO
// ==========================================
export function tradeStock(
  state: MatchState,
  playerId: string,
  companyId: string,
  side: 'buy' | 'sell',
  shares: number,
  idempotencyKey?: string
): EngineActionResult {
  const player = state.players.find((p) => p.id === playerId);
  const company = state.stocks.find((s) => s.id === companyId);
  const qty = Math.floor(shares);
  if (!player || player.isBankrupt || !company) return { ok: false, error: 'คำสั่งซื้อขายหุ้นไม่ถูกต้อง', state };
  if (qty <= 0 || qty > 25_000) return { ok: false, error: 'จำนวนหุ้นต้องอยู่ระหว่าง 1–25,000 หุ้น', state };

  const playerBonuses = EconomyService.getCombinedPlayerBonuses(player);
  const gross = qty * company.price;
  const discountedGross = side === 'buy' ? Math.round(gross * playerBonuses.stockPurchaseMultiplier) : gross;
  const fee = Math.round(discountedGross * 0.015);

  if (side === 'buy') {
    const totalCost = discountedGross + fee;
    if (player.cash < totalCost) return { ok: false, error: `ต้องใช้เงินสด ฿${totalCost.toLocaleString('th-TH')} (รวมค่าธรรมเนียมนายหน้า 1.5%)`, state };
    const tx = applyAtomicCashChange(
      state,
      player,
      -totalCost,
      'stock_buy',
      `${company.name} (${company.symbol})`,
      `ซื้อหุ้น ${qty} หุ้น @ ฿${company.price.toLocaleString('th-TH')}${playerBonuses.stockPurchaseMultiplier < 1 ? ' (ใช้ส่วนลดฉายา/STOCK MASTER)' : ''}`,
      idempotencyKey
    );
    if (!tx.ok) return { ok: false, error: tx.error, state };

    const existing = player.holdings[company.id] || { companyId: company.id, shares: 0, avgBuyPrice: company.price };
    const newTotalShares = existing.shares + qty;
    existing.avgBuyPrice = Number(((existing.shares * existing.avgBuyPrice + discountedGross) / newTotalShares).toFixed(2));
    existing.shares = newTotalShares;
    player.holdings[company.id] = existing;

    const impact = clamp(qty / company.sharesOutstanding, 0, 0.035);
    company.price = Math.max(50, Math.round(company.price * (1 + impact)));

    const majorityThreshold = Math.min(2500, Math.floor(company.sharesOutstanding * 0.51));
    if (existing.shares >= majorityThreshold) {
      company.majorityOwnerId = player.id;
    }

    if (!player.isAI && (player.profileKey || player.userId)) {
      PlayerProfileService.recordGameplayStats(
        player.profileKey || player.userId,
        `stk_${state.matchId}_${Date.now()}_${company.id}`,
        { stockTrades: 1, baseExp: 18 }
      );
    }

    recalcAllNetWorths(state);
    return { ok: true, message: `ซื้อหุ้น ${company.symbol} จำนวน ${qty} หุ้นสำเร็จ`, state };
  } else {
    const existing = player.holdings[company.id];
    if (!existing || existing.shares < qty) return { ok: false, error: 'จำนวนหุ้นที่ถือครองไม่เพียงพอ', state };
    const netProceeds = Math.max(0, gross - fee);
    const tx = applyAtomicCashChange(
      state,
      player,
      netProceeds,
      'stock_sell',
      `${company.name} (${company.symbol})`,
      `ขายหุ้น ${qty} หุ้น @ ฿${company.price.toLocaleString('th-TH')}`,
      idempotencyKey
    );
    if (!tx.ok) return { ok: false, error: tx.error, state };

    const realizedDelta = Math.round((company.price - existing.avgBuyPrice) * qty - fee);
    existing.realizedProfit = (existing.realizedProfit || 0) + realizedDelta;
    existing.shares -= qty;
    const majorityThreshold = Math.min(2500, Math.floor(company.sharesOutstanding * 0.51));
    if (existing.shares <= 0) {
      delete player.holdings[company.id];
    }
    if (company.majorityOwnerId === player.id && (player.holdings[company.id]?.shares || 0) < majorityThreshold) {
      // Re-evaluate majority holder accurately across all solvent players
      let nextMajorityId: string | null = null;
      let highestShares = majorityThreshold - 1;
      for (const candidate of state.players) {
        if (candidate.isBankrupt) continue;
        const held = candidate.holdings[company.id]?.shares || 0;
        if (held > highestShares) {
          highestShares = held;
          nextMajorityId = candidate.id;
        }
      }
      company.majorityOwnerId = nextMajorityId;
    }
    const impact = clamp(qty / company.sharesOutstanding, 0, 0.035);
    company.price = Math.max(50, Math.round(company.price * (1 - impact)));
    recalcAllNetWorths(state);
    return { ok: true, message: `ขายหุ้น ${company.symbol} จำนวน ${qty} หุ้นสำเร็จ`, state };
  }
}

export function launchCompanyIPO(
  state: MatchState,
  playerId: string,
  companyName: string,
  symbol: string,
  category: BusinessCategory,
  idempotencyKey?: string
): EngineActionResult {
  const player = state.players.find((p) => p.id === playerId);
  if (!player || player.isBankrupt) return { ok: false, error: 'ข้อมูลผู้เล่นไม่ถูกต้อง', state };
  const ownedBiz = state.businesses.filter((b) => b.ownerId === player.id);
  if (ownedBiz.length < 2) return { ok: false, error: 'ต้องมีกิจการเปิดดำเนินการอย่างน้อย 2 แห่งก่อนเปิด IPO', state };
  if (state.stocks.some((s) => s.founderId === player.id)) return { ok: false, error: 'คุณได้นำบริษัทโฮลดิ้งเข้าตลาดหลักทรัพย์แล้ว', state };

  const cleanName = companyName.trim().slice(0, 32) || `${player.name} โฮลดิ้ง`;
  let cleanSym = symbol.toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4);
  if (!cleanSym) {
    cleanSym = `T${String.fromCharCode(65 + (state.stocks.length % 26))}C`;
  }
  if (state.stocks.some((s) => s.symbol === cleanSym)) {
    return { ok: false, error: `ชื่อย่อหุ้น ${cleanSym} มีอยู่ในตลาดแล้ว`, state };
  }

  const listingFee = 120_000;
  if (player.cash < listingFee) return { ok: false, error: `ค่าธรรมเนียมจัดจำหน่าย IPO ต้องใช้เงินสด ฿${listingFee.toLocaleString('th-TH')}`, state };

  const ipoProceeds = Math.min(420_000, 180_000 + ownedBiz.length * 60_000);
  const netCapital = ipoProceeds - listingFee;

  const tx = applyAtomicCashChange(
    state,
    player,
    netCapital,
    'stock_ipo',
    'ตลาดหลักทรัพย์สากล',
    `จดทะเบียน IPO: ${cleanName} (${cleanSym}) — ระดมทุนสุทธิ ฿${ipoProceeds.toLocaleString('th-TH')}`,
    idempotencyKey
  );
  if (!tx.ok) return { ok: false, error: tx.error, state };

  const initialPrice = Math.round(250 + ownedBiz.length * 85);
  const newStock: StockCompany = {
    id: `stk_${uuidv4().slice(0, 6)}`,
    symbol: cleanSym,
    name: cleanName,
    category,
    subsidiaries: ownedBiz.length,
    price: initialPrice,
    prevPrice: initialPrice,
    history: [initialPrice, initialPrice, initialPrice],
    candles: [
      { round: state.round, open: initialPrice, high: Math.round(initialPrice * 1.03), low: Math.round(initialPrice * 0.98), close: initialPrice, volume: 2400 },
    ],
    peRatio: 12.0,
    sharesOutstanding: 100_000,
    dividendYield: 0.03,
    founderId: player.id,
    majorityOwnerId: player.id,
  };
  state.stocks.unshift(newStock);
  player.holdings[newStock.id] = { companyId: newStock.id, shares: 600, avgBuyPrice: initialPrice, realizedProfit: 0 };
  addSystemChat(state, `ลั่นระฆัง IPO! ${player.name} นำ ${cleanName} (${cleanSym}) เข้าตลาดที่ราคา ฿${initialPrice}/หุ้น!`);
  recalcPlayerNetWorth(state, player);
  return { ok: true, message: `${cleanName} (${cleanSym}) เข้าซื้อขายในตลาดหลักทรัพย์แล้ว!`, state };
}

// ==========================================
// ระบบการประมูล
// ==========================================
function openAuctionInternal(
  state: MatchState,
  assetType: 'property' | 'business',
  assetId: string,
  assetName: string,
  tileIndex: number,
  sellerId: string | null,
  startingBid: number
): ActiveAuction {
  const auction: ActiveAuction = {
    id: `auc_${uuidv4().slice(0, 8)}`,
    assetType,
    assetId,
    assetName,
    tileIndex,
    sellerId,
    startingBid,
    currentBid: startingBid,
    highestBidderId: null,
    highestBidderName: null,
    endsAt: Date.now() + 25_000,
    bids: [],
    status: 'active',
  };
  state.activeAuction = auction;
  return auction;
}

export function startPropertyAuction(state: MatchState, requesterId: string, tileIndex: number): EngineActionResult {
  if (state.activeAuction && state.activeAuction.status === 'active') {
    return { ok: false, error: 'ขณะนี้มีการประมูลกำลังดำเนินอยู่แล้ว', state };
  }
  const tile = state.tiles[tileIndex];
  if (!tile || tile.tileType !== 'property') return { ok: false, error: 'ช่องนี้ไม่สามารถนำออกประมูลได้', state };
  if (tile.ownerId !== null && tile.ownerId !== requesterId) {
    return { ok: false, error: 'ประมูลได้เฉพาะที่ดินว่างหรือโฉนดที่เป็นของคุณเท่านั้น', state };
  }
  const startingBid = Math.round(tile.marketValue * 0.7);
  openAuctionInternal(state, 'property', tile.id, tile.name, tile.index, tile.ownerId, startingBid);
  addSystemChat(state, `เปิดการประมูล: ${tile.name} ราคาเริ่มต้น ฿${startingBid.toLocaleString('th-TH')} (เวลา 25 วินาที)`);
  state.updatedAt = Date.now();
  return { ok: true, message: `เริ่มการประมูล ${tile.name} แล้ว`, state };
}

export function placeAuctionBid(state: MatchState, playerId: string, amount: number, idempotencyKey?: string): EngineActionResult {
  const auction = state.activeAuction;
  if (!auction || auction.status !== 'active') return { ok: false, error: 'ไม่มีการประมูลที่กำลังเปิดอยู่', state };
  const player = state.players.find((p) => p.id === playerId);
  if (!player || player.isBankrupt) return { ok: false, error: 'ผู้เสนอราคาไม่ถูกต้อง', state };
  if (auction.sellerId === player.id) return { ok: false, error: 'ผู้ขายไม่สามารถร่วมประมูลทรัพย์สินของตนเองได้', state };
  if (isDuplicateIdempotency(state, idempotencyKey)) return { ok: false, error: 'ข้ามคำสั่งเสนอราคาซ้ำซ้อน', state };

  const minNext = auction.highestBidderId ? auction.currentBid + 15_000 : auction.startingBid;
  const bidAmt = Math.round(amount);
  if (bidAmt < minNext) return { ok: false, error: `ราคาเสนอขั้นต่ำคือ ฿${minNext.toLocaleString('th-TH')}`, state };
  if (player.cash < bidAmt) return { ok: false, error: 'เงินสดคงเหลือไม่เพียงพอสำหรับราคานี้', state };

  trackIdempotency(state, idempotencyKey);
  auction.currentBid = bidAmt;
  auction.highestBidderId = player.id;
  auction.highestBidderName = player.name;
  auction.bids.unshift({ playerId: player.id, playerName: player.name, amount: bidAmt, timestamp: Date.now() });
  auction.endsAt = Math.max(auction.endsAt, Date.now() + 8_000);
  state.updatedAt = Date.now();
  return { ok: true, message: `${player.name} เสนอราคาประมูล ฿${bidAmt.toLocaleString('th-TH')}`, state };
}

export function settleAuction(state: MatchState): EngineActionResult {
  const auction = state.activeAuction;
  if (!auction || auction.status !== 'active') return { ok: false, error: 'ไม่มีการประมูลที่รอสรุปผล', state };

  const tile = state.tiles[auction.tileIndex];
  if (auction.highestBidderId && tile) {
    const winner = state.players.find((p) => p.id === auction.highestBidderId);
    if (winner && !winner.isBankrupt && winner.cash >= auction.currentBid) {
      applyAtomicCashChange(
        state,
        winner,
        -auction.currentBid,
        'auction',
        auction.sellerId ? 'ผู้ขาย' : 'หอประมูลมหานคร',
        `ชนะการประมูล ${tile.name}`
      );
      if (auction.sellerId) {
        const seller = state.players.find((p) => p.id === auction.sellerId);
        if (seller) {
          applyAtomicCashChange(state, seller, auction.currentBid, 'auction', winner.name, `รายได้จากการประมูล ${tile.name}`);
        }
      }
      tile.ownerId = winner.id;
      tile.developmentLevel = Math.max(1, tile.developmentLevel);
      tile.isMortgaged = false;
      tile.history.unshift({
        round: state.round,
        event: `ชนะการประมูลในราคา ฿${auction.currentBid.toLocaleString('th-TH')}`,
        actor: winner.name,
      });
      addSystemChat(state, `ปิดประมูล! ${winner.name} คว้า ${tile.name} ไปครองที่ราคา ฿${auction.currentBid.toLocaleString('th-TH')}`);
    }
  } else {
    addSystemChat(state, `การประมูล ${auction.assetName} สิ้นสุดลงโดยไม่มีผู้เสนอราคา`);
  }

  auction.status = 'settled';
  state.activeAuction = null;
  recalcAllNetWorths(state);
  state.updatedAt = Date.now();
  return { ok: true, message: 'สรุปผลการประมูลเรียบร้อยแล้ว', state };
}

// ==========================================
// สรุปรอบบัญชีและเครื่องยนต์เศรษฐกิจมหภาค
// ==========================================
function recomputeCategoryMultipliers(e: EconomySnapshot): void {
  const stateBias: Record<EconomicState, Record<BusinessCategory, number>> = {
    boom: { retail: 1.18, food: 1.12, real_estate: 1.16, industrial: 1.14, technology: 1.24, finance: 1.2, energy: 1.12, entertainment: 1.22 },
    stable: { retail: 1.02, food: 1.02, real_estate: 1.03, industrial: 1.0, technology: 1.06, finance: 1.03, energy: 1.02, entertainment: 1.02 },
    slowdown: { retail: 0.92, food: 0.96, real_estate: 0.94, industrial: 0.9, technology: 0.98, finance: 0.95, energy: 0.97, entertainment: 0.88 },
    recession: { retail: 0.82, food: 0.9, real_estate: 0.84, industrial: 0.8, technology: 0.88, finance: 0.86, energy: 0.93, entertainment: 0.78 },
    recovery: { retail: 1.08, food: 1.06, real_estate: 1.1, industrial: 1.12, technology: 1.14, finance: 1.08, energy: 1.06, entertainment: 1.1 },
  };
  const base = stateBias[e.state];
  const confFactor = 0.88 + (e.consumerConfidence / 100) * 0.24;
  e.categoryMultipliers = {
    retail: Number((base.retail * confFactor).toFixed(2)),
    food: Number((base.food * (0.94 + e.tourismDemand * 0.06)).toFixed(2)),
    real_estate: Number((base.real_estate * (1.04 - e.interestRate * 0.5)).toFixed(2)),
    industrial: Number((base.industrial * e.supplyDemandIndex).toFixed(2)),
    technology: Number((base.technology * (1 + e.gdpGrowth * 2)).toFixed(2)),
    finance: Number((base.finance * (0.96 + e.interestRate * 1.4)).toFixed(2)),
    energy: Number((base.energy * e.energyPriceIndex).toFixed(2)),
    entertainment: Number((base.entertainment * e.tourismDemand).toFixed(2)),
  };
}

function advanceMacroEconomy(state: MatchState): void {
  const e = state.economy;
  const states: EconomicState[] = ['boom', 'stable', 'slowdown', 'recession', 'recovery'];
  const currentIdx = states.indexOf(e.state);
  const roll = Math.random();
  if (roll < 0.22) {
    e.state = states[(currentIdx + 1) % states.length];
  } else if (roll > 0.88) {
    e.state = 'stable';
  }

  const targetInf = state.rules.inflationTarget;
  const stateGdpTarget: Record<EconomicState, number> = {
    boom: 0.055,
    stable: 0.028,
    slowdown: 0.008,
    recession: -0.02,
    recovery: 0.038,
  };

  e.gdpGrowth = clamp(e.gdpGrowth * 0.65 + stateGdpTarget[e.state] * 0.35 + (Math.random() - 0.5) * 0.012, -0.035, 0.075);
  e.inflation = clamp(e.inflation * 0.7 + targetInf * 0.3 + e.gdpGrowth * 0.18 + (Math.random() - 0.5) * 0.008, 0.008, 0.085);
  e.interestRate = clamp(state.rules.baseInterestRate + (e.inflation - targetInf) * 0.9, 0.025, 0.13);
  e.consumerConfidence = Math.round(clamp(e.consumerConfidence * 0.75 + (e.state === 'boom' ? 88 : e.state === 'recession' ? 50 : 72) * 0.25, 42, 96));
  e.rawMaterialPriceIndex = Number(clamp(e.rawMaterialPriceIndex * 0.8 + (1 + e.inflation * 1.6) * 0.2 + (Math.random() - 0.5) * 0.06, 0.8, 1.38).toFixed(2));
  e.energyPriceIndex = Number(clamp(e.energyPriceIndex * 0.8 + (1 + e.inflation * 1.4) * 0.2 + (Math.random() - 0.5) * 0.06, 0.8, 1.38).toFixed(2));
  e.tourismDemand = Number(clamp(e.tourismDemand * 0.75 + (e.state === 'boom' ? 1.24 : e.state === 'recession' ? 0.85 : 1.05) * 0.25, 0.78, 1.42).toFixed(2));
  e.employmentRate = Number(clamp(0.92 + e.gdpGrowth * 0.8, 0.86, 0.98).toFixed(3));
  e.supplyDemandIndex = Number(clamp(0.96 + e.gdpGrowth * 2.5, 0.84, 1.26).toFixed(2));
  e.competitionIndex = Number(clamp(0.95 + state.businesses.length * 0.012, 0.95, 1.32).toFixed(2));

  recomputeCategoryMultipliers(e);

  const headlines: Record<EconomicState, string> = {
    boom: 'เศรษฐกิจขยายตัวร้อนแรง กำไรบริษัทจดทะเบียนหนุนมูลค่าหุ้นทั่วเมือง',
    stable: 'บรรยากาศเศรษฐกิจมหภาคสมดุล ค่าเช่าและต้นทุนการผลิตอยู่ในระดับคาดการณ์ได้',
    slowdown: 'การเติบโตชะลอตัวลงตามภาวะสินเชื่อที่ตึงตัว ส่งผลต่อการใช้จ่ายฟุ่มเฟือย',
    recession: 'เศรษฐกิจหดตัวกดดันอัตรากำไร เงินสดสำรองและประกันความเสี่ยงคือเกราะป้องกันสำคัญ',
    recovery: 'ตลาดเริ่มฟื้นตัวอย่างชัดเจน ความเชื่อมั่นผู้บริโภคและการลงทุนกลับมาคึกคัก',
  };
  e.headline = headlines[e.state];
  e.history.push({
    round: state.round,
    gdpGrowth: Number(e.gdpGrowth.toFixed(4)),
    inflation: Number(e.inflation.toFixed(4)),
    interestRate: Number(e.interestRate.toFixed(4)),
    state: e.state,
  });
  if (e.history.length > 45) e.history.shift();

  const valDelta = clamp(1 + e.gdpGrowth * 0.35 + (e.inflation - targetInf) * 0.2, 0.97, 1.035);
  for (const tile of state.tiles) {
    if (tile.tileType === 'property') {
      tile.marketValue = clamp(Math.round(tile.marketValue * valDelta), Math.round(tile.purchasePrice * 0.75), Math.round(tile.purchasePrice * 1.75));
      if (!tile.priceHistory) tile.priceHistory = [];
      tile.priceHistory.push(tile.marketValue);
      if (tile.priceHistory.length > 24) tile.priceHistory.shift();
    }
  }
}

function settleBusinessesAndFinancesForRound(state: MatchState): void {
  const e = state.economy;

  for (const player of state.players) {
    if (player.isBankrupt) continue;
    let roundNetProfit = 0;

    const playerBusinesses = state.businesses.filter((b) => b.ownerId === player.id);
    for (const biz of playerBusinesses) {
      const tpl = BUSINESS_TEMPLATES.find((t) => t.id === biz.templateId);
      if (!tpl) continue;

      const catMult = e.categoryMultipliers[biz.category] || 1.0;
      const levelMult = 1 + (biz.level - 1) * 0.38;
      const staffRatio = clamp(biz.employees / Math.max(1, tpl.baseEmployees), 0.5, 1.75);
      const repMult = 0.78 + (biz.reputation / 100) * 0.34;
      const healthMult = 0.65 + (biz.maintenanceHealth / 100) * 0.35;
      const supplyMult = biz.rawMaterials >= tpl.rawMaterialsPerRound ? 1.0 : 0.68;

      const playerEconBonuses = EconomyService.getCombinedPlayerBonuses(player);
      const competitionDrag = 1 / clamp(e.competitionIndex * 0.92, 0.9, 1.22);
      const revenue = Math.round(tpl.baseRevenue * catMult * levelMult * staffRatio * repMult * healthMult * supplyMult * competitionDrag * playerEconBonuses.goldEarningMultiplier);
      const operatingCost = Math.round(tpl.baseOperatingCost * (1 + (biz.level - 1) * 0.22) * (1 + e.inflation));
      const salary = Math.round(biz.employees * tpl.salaryPerEmployee * (1 + e.inflation * 0.5));
      const usedMaterials = Math.min(biz.rawMaterials, tpl.rawMaterialsPerRound);
      biz.rawMaterials = Math.max(0, biz.rawMaterials - usedMaterials);
      biz.inventory = biz.rawMaterials;
      const rawMaterialsCost = Math.round(tpl.rawMaterialsPerRound * tpl.rawMaterialUnitCost * e.rawMaterialPriceIndex * (biz.rawMaterials === 0 ? 1.15 : 0.35));
      const utilities = Math.round(tpl.utilitiesCost * e.energyPriceIndex * (1 + (biz.level - 1) * 0.15));
      const marketing = biz.marketingBudget;
      const maintenance = Math.round(tpl.maintenanceCost * (1 + (biz.level - 1) * 0.2));

      const preTax = revenue - (operatingCost + salary + rawMaterialsCost + utilities + marketing + maintenance);
      const tile = state.tiles[biz.tileIndex];
      const baseEffTaxRate = tile?.taxRate ?? state.rules.baseTaxRate;
      const effTaxRate = baseEffTaxRate * playerEconBonuses.taxPayableMultiplier;
      const tax = preTax > 0 ? Math.round(preTax * effTaxRate) : 0;
      const netProfit = preTax - tax;

      biz.maintenanceHealth = clamp(biz.maintenanceHealth - 6, 40, 100);
      biz.marketShare = clamp(Math.round(8 + biz.level * 5 + (biz.reputation - 50) * 0.25), 4, 65);
      biz.lastReport = {
        round: state.round,
        revenue,
        operatingCost,
        salary,
        rawMaterialsCost,
        utilities,
        marketing,
        maintenance,
        tax,
        netProfit,
      };
      roundNetProfit += netProfit;
    }

    if (playerBusinesses.length > 0 && roundNetProfit !== 0) {
      applyAtomicCashChange(
        state,
        player,
        roundNetProfit,
        'business_profit',
        'กลุ่มบริษัทย่อยในเครือ',
        `กำไรสุทธิรวมรอบที่ ${state.round} (${playerBusinesses.length} กิจการ)`
      );
    }

    if (player.depositBalance > 0) {
      const interest = Math.round(player.depositBalance * (e.interestRate * 0.55));
      if (interest > 0) {
        player.depositBalance += interest;
      }
    }

    for (const loan of [...player.loans]) {
      const payment = Math.min(loan.paymentPerRound, loan.remainingBalance);
      applyAtomicCashChange(state, player, -payment, 'loan_repay', 'ธนาคารมหานคร', `ชำระค่างวดสินเชื่อตามกำหนด (${loan.id})`);
      loan.remainingBalance = Math.max(0, loan.remainingBalance - payment);
      loan.roundsRemaining = Math.max(0, loan.roundsRemaining - 1);
      if (loan.remainingBalance <= 0) {
        player.loans = player.loans.filter((l) => l.id !== loan.id);
        player.creditScore = clamp(player.creditScore + 20, 300, 850);
      }
    }

    const playerDivBonuses = EconomyService.getCombinedPlayerBonuses(player);
    let totalDividends = 0;
    for (const h of Object.values(player.holdings)) {
      const comp = state.stocks.find((s) => s.id === h.companyId);
      if (comp && h.shares > 0) {
        const majorityBonus = comp.majorityOwnerId === player.id ? 1.35 : 1.0;
        totalDividends += Math.round(h.shares * comp.price * comp.dividendYield * 0.5 * majorityBonus * playerDivBonuses.stockDividendMultiplier);
      }
    }
    if (totalDividends > 0) {
      applyAtomicCashChange(state, player, totalDividends, 'stock_dividend', 'ตลาดหลักทรัพย์สากล', `เงินปันผลหุ้นประจำรอบที่ ${state.round}`);
      roundNetProfit += totalDividends;
    }

    if (player.taxHolidayRounds > 0) player.taxHolidayRounds -= 1;
    if (player.rentBoostRounds > 0) player.rentBoostRounds -= 1;

    player.lastRoundProfit = roundNetProfit;
    checkPlayerSolvency(state, player);
  }

  for (const comp of state.stocks) {
    comp.prevPrice = comp.price;
    const catMult = e.categoryMultipliers[comp.category] || 1.0;
    const drift = (catMult - 1.0) * 0.35 + e.gdpGrowth * 0.8 + (Math.random() - 0.5) * 0.06;
    const open = comp.price;
    const close = clamp(Math.round(open * (1 + drift)), 60, 15_000);
    const wickUp = Math.round(Math.max(open, close) * (0.008 + Math.random() * 0.03));
    const wickDown = Math.round(Math.min(open, close) * (0.008 + Math.random() * 0.028));
    comp.price = close;
    comp.history.push(close);
    if (comp.history.length > 24) comp.history.shift();
    if (!comp.candles) comp.candles = createInitialCandles(comp);
    comp.candles.push({
      round: state.round,
      open,
      high: Math.max(open, close) + wickUp,
      low: Math.max(50, Math.min(open, close) - wickDown),
      close,
      volume: Math.round(1100 + Math.abs(drift) * 48_000 + Math.random() * 1400),
    });
    if (comp.candles.length > 24) comp.candles.shift();
  }

  recalcAllNetWorths(state);
}

function executeBankruptcy(state: MatchState, player: PlayerState, options?: { voluntary?: boolean }): void {
  const isVoluntary = Boolean(options?.voluntary);
  const rule: BankruptcyRule = isVoluntary ? 'eliminate' : (state.rules.bankruptcyRule ?? 'transfer_to_auction');
  const totalDebt = player.loans.reduce((s, l) => s + l.remainingBalance, 0);
  const ownedTiles = state.tiles.filter((t) => t.ownerId === player.id);
  const liquidatedCount = ownedTiles.length + state.businesses.filter((b) => b.ownerId === player.id).length;

  let firstAuctionTileIndex: number | null = null;
  for (const t of ownedTiles) {
    if (firstAuctionTileIndex === null) firstAuctionTileIndex = t.index;
    t.ownerId = null;
    t.developmentLevel = rule === 'transfer_to_auction' ? Math.max(1, t.developmentLevel) : 0;
    t.isMortgaged = false;
    t.history.unshift({
      round: state.round,
      event: isVoluntary
        ? 'โอนคืนคลังเมืองเนื่องจากเจ้าของประกาศยอมแพ้และล้มละลาย'
        : rule === 'transfer_to_auction'
          ? 'โอนเข้าสู่หอประมูลเนื่องจากเจ้าของล้มละลาย'
          : 'ถูกยึดคืนเนื่องจากเจ้าของล้มละลาย',
      actor: 'กรมที่ดินมหานคร',
    });
  }
  state.businesses = state.businesses.filter((b) => b.ownerId !== player.id);
  player.holdings = {};
  player.loans = [];
  player.financialDistress = null;

  // Release any stock majority claims held by bankrupt player
  for (const st of state.stocks) {
    if (st.majorityOwnerId === player.id) st.majorityOwnerId = null;
  }

  // Cancel any pending property trades or takeover offers involving bankrupt player
  for (const tr of state.pendingTrades) {
    if (tr.status === 'pending' && (tr.fromPlayerId === player.id || tr.toPlayerId === player.id)) {
      tr.status = 'rejected';
    }
  }
  if (Array.isArray(state.takeoverOffers)) {
    for (const off of state.takeoverOffers) {
      if ((off.status === 'pending' || off.status === 'countered') && (off.buyerId === player.id || off.sellerId === player.id)) {
        off.status = 'cancelled';
      }
    }
  }

  // Withdraw bankrupt player cleanly from any active dynamic sealed-bid auction
  if (state.dynamicAuction && state.dynamicAuction.status === 'bidding') {
    const aucEntry = state.dynamicAuction.participants.find((p) => p.playerId === player.id);
    if (aucEntry) {
      aucEntry.submitted = true;
      aucEntry.passed = true;
      aucEntry.bidAmount = 0;
      aucEntry.lockedEscrow = 0;
      aucEntry.submittedAt = Date.now();
    }
  }
  player.escrowLockedCash = 0;

  if (rule === 'rehabilitate' && !isVoluntary) {
    player.isBankrupt = false;
    player.cash = Math.round(state.rules.startingCapital * 0.35);
    player.depositBalance = 0;
    player.creditScore = 460;
    player.animState = 'defeat';
    player.animUpdatedAt = Date.now();
    addSystemChat(state, `แผนฟื้นฟูกิจการ: ${player.name} ยึดทรัพย์ล้างหนี้และเริ่มต้นใหม่ด้วยทุนฟื้นฟู ฿${player.cash.toLocaleString('th-TH')}`);
  } else {
    player.isBankrupt = true;
    player.depositBalance = 0;
    if (isVoluntary) {
      player.cash = 0;
    }
    player.isSpectator = rule === 'spectator';
    player.animState = 'defeat';
    player.animUpdatedAt = Date.now();
    addSystemChat(
      state,
      isVoluntary
        ? `ประกาศยอมแพ้และล้มละลาย: ${player.name} ยุติบทบาทและคืนทรัพย์สินทั้งหมดเข้าสู่ตลาดมหานคร`
        : `ประกาศล้มละลาย: ${player.name} ขาดสภาพคล่องและเข้าสู่สถานะ${rule === 'spectator' ? 'ผู้ชม' : 'ออกจากการแข่งขัน'}`
    );
  }

  syncCorporateEntities(state);

  if (rule === 'transfer_to_auction' && firstAuctionTileIndex !== null && !state.activeAuction) {
    const t = state.tiles[firstAuctionTileIndex];
    if (t) {
      openAuctionInternal(state, 'property', t.id, t.name, t.index, null, Math.round(t.marketValue * 0.65));
    }
  }

  const record: BankruptcyRecord = {
    id: `bkr_${uuidv4().slice(0, 8)}`,
    playerId: player.id,
    playerName: player.name,
    round: state.round,
    finalCash: player.cash,
    totalDebt,
    liquidatedAssetsCount: liquidatedCount,
    outcome: rule,
    timestamp: Date.now(),
  };
  if (!state.bankruptcyRecords) state.bankruptcyRecords = [];
  state.bankruptcyRecords.unshift(record);
  recalcAllNetWorths(state);
}

export function checkPlayerSolvency(state: MatchState, player: PlayerState): void {
  if (player.isBankrupt) return;
  recalcPlayerNetWorth(state, player);

  if (player.cash < 0 && player.depositBalance > 0) {
    const cover = Math.min(player.depositBalance, Math.abs(player.cash));
    player.depositBalance -= cover;
    applyAtomicCashChange(state, player, cover, 'bank_withdraw', 'ธนาคารกลางสำรอง', 'ดึงเงินฝากอัตโนมัติชดเชยยอดติดลบ');
  }

  if (player.cash >= 0) {
    if (player.financialDistress?.active) {
      player.financialDistress = null;
    }
    return;
  }

  const shortfall = Math.abs(player.cash);
  const existingEntered = player.financialDistress?.active ? player.financialDistress.enteredRound : state.round;
  const deadlineRound = existingEntered + 1;
  player.financialDistress = {
    active: true,
    shortfallAmount: shortfall,
    requiredPayment: shortfall,
    enteredRound: existingEntered,
    deadlineRound,
    reason: `ยอดเงินสดติดลบ ฿${shortfall.toLocaleString('th-TH')} — กรุณาขายทรัพย์สิน จำนอง หรือขอสินเชื่อฉุกเฉินก่อนจบรอบที่ ${deadlineRound}`,
    emergencyLoanEligible: player.loans.length < 4,
  };

  const hardInsolvent = player.cash < -250_000 && player.netWorth <= 0;
  const pastDeadline = !player.isAI && state.round > deadlineRound && player.cash < 0;
  if (hardInsolvent || (player.isAI && player.cash < -180_000 && player.netWorth <= 0) || pastDeadline) {
    executeBankruptcy(state, player);
  }
}

export function declareBankruptcy(
  state: MatchState,
  playerId: string,
  options?: { voluntary?: boolean }
): EngineActionResult {
  const player = state.players.find((p) => p.id === playerId);
  if (!player || player.isBankrupt) return { ok: false, error: 'ผู้เล่นไม่ได้อยู่ในสถานะปกติ', state };
  const wasActiveTurn = state.players[state.turnIndex]?.id === player.id;
  executeBankruptcy(state, player, options);
  const solventPlayers = state.players.filter((p) => !p.isBankrupt);
  if (solventPlayers.length <= 1 && state.phase === 'playing') {
    finishMatch(state);
  } else if (wasActiveTurn && state.phase === 'playing' && player.isBankrupt) {
    const n = state.players.length;
    for (let step = 1; step <= n; step++) {
      const nextIdx = (state.turnIndex + step) % n;
      if (!state.players[nextIdx].isBankrupt) {
        state.turnIndex = nextIdx;
        state.turnPhase = 'awaiting_roll';
        state.turnDeadline = Date.now() + state.rules.turnTimerSec * 1000;
        break;
      }
    }
  }
  state.updatedAt = Date.now();
  return {
    ok: true,
    message: options?.voluntary
      ? `${player.name} ประกาศยอมแพ้และล้มละลายเรียบร้อยแล้ว`
      : `ดำเนินการล้มละลายของ ${player.name} เรียบร้อยแล้ว`,
    state,
  };
}

export function liquidateAsset(
  state: MatchState,
  playerId: string,
  params: {
    method: LiquidationMethod;
    tileIndex?: number;
    businessId?: string;
    companyId?: string;
  },
  idempotencyKey?: string
): EngineActionResult {
  const player = state.players.find((p) => p.id === playerId);
  if (!player || player.isBankrupt) return { ok: false, error: 'ข้อมูลผู้เล่นไม่ถูกต้อง', state };

  if (params.method === 'business_sale' && params.businessId) {
    const idx = state.businesses.findIndex((b) => b.id === params.businessId && b.ownerId === player.id);
    if (idx === -1) return { ok: false, error: 'ไม่พบกิจการที่คุณเป็นเจ้าของ', state };
    const biz = state.businesses[idx];
    const tpl = BUSINESS_TEMPLATES.find((t) => t.id === biz.templateId);
    const setupCost = tpl ? tpl.setupCost : 120_000;
    const marketValuation = Math.round(setupCost * (0.85 + biz.level * 0.35));
    const salePrice = Math.round(marketValuation * 0.72);
    const tx = applyAtomicCashChange(state, player, salePrice, 'property_sell', 'ตลาดซื้อขายกิจการ', `ขายกิจการ ${biz.name} เพื่อเสริมสภาพคล่อง`, idempotencyKey);
    if (!tx.ok) return { ok: false, error: tx.error, state };
    state.businesses.splice(idx, 1);
    syncCorporateEntities(state);

    const rec: LiquidationRecord = {
      id: `liq_${uuidv4().slice(0, 8)}`,
      playerId: player.id,
      playerName: player.name,
      round: state.round,
      method: 'business_sale',
      assetType: 'business',
      assetName: biz.name,
      purchasePrice: setupCost,
      developmentInvestment: Math.max(0, marketValuation - setupCost),
      marketValuation,
      mortgageBalance: 0,
      salePrice,
      netProceeds: salePrice,
      profitLoss: salePrice - setupCost,
      timestamp: Date.now(),
    };
    if (!state.liquidationRecords) state.liquidationRecords = [];
    state.liquidationRecords.unshift(rec);
    checkPlayerSolvency(state, player);
    state.updatedAt = Date.now();
    return { ok: true, message: `ขายกิจการ ${biz.name} รับเงินสด ฿${salePrice.toLocaleString('th-TH')}`, state };
  }

  if (params.method === 'stock_sale' && params.companyId) {
    const holding = player.holdings[params.companyId];
    const comp = state.stocks.find((s) => s.id === params.companyId);
    if (!holding || !comp || holding.shares <= 0) return { ok: false, error: 'ไม่พบหุ้นที่ถือครอง', state };
    const costBasis = Math.round(holding.shares * holding.avgBuyPrice);
    const gross = holding.shares * comp.price;
    const fee = Math.round(gross * 0.015);
    const net = Math.max(0, gross - fee);
    const res = tradeStock(state, player.id, comp.id, 'sell', holding.shares, idempotencyKey);
    if (!res.ok) return res;

    const rec: LiquidationRecord = {
      id: `liq_${uuidv4().slice(0, 8)}`,
      playerId: player.id,
      playerName: player.name,
      round: state.round,
      method: 'stock_sale',
      assetType: 'stock',
      assetName: `${comp.name} (${comp.symbol})`,
      purchasePrice: costBasis,
      developmentInvestment: 0,
      marketValuation: gross,
      mortgageBalance: 0,
      salePrice: gross,
      netProceeds: net,
      profitLoss: net - costBasis,
      timestamp: Date.now(),
    };
    if (!state.liquidationRecords) state.liquidationRecords = [];
    state.liquidationRecords.unshift(rec);
    checkPlayerSolvency(state, player);
    return { ok: true, message: `ขายล้างพอร์ตหุ้น ${comp.symbol} รับเงิน ฿${net.toLocaleString('th-TH')}`, state };
  }

  // Property liquidation methods: market_sale | quick_sale | auction | mortgage
  const tile = typeof params.tileIndex === 'number' ? state.tiles[params.tileIndex] : undefined;
  if (!tile || tile.ownerId !== player.id) return { ok: false, error: 'คุณไม่ได้เป็นเจ้าของอสังหาริมทรัพย์นี้', state };

  if (params.method === 'mortgage') {
    if (tile.isMortgaged) return { ok: false, error: 'โฉนดนี้ติดจำนองอยู่แล้ว', state };
    const res = toggleMortgageProperty(state, player.id, tile.index, idempotencyKey);
    if (res.ok) checkPlayerSolvency(state, player);
    return res;
  }

  if (params.method === 'auction') {
    const res = startPropertyAuction(state, player.id, tile.index);
    return res;
  }

  const devInv = getPropertyDevelopmentInvestment(tile);
  const marketVal = Math.round(tile.marketValue + tile.developmentLevel * tile.purchasePrice * 0.42);
  const mortgageBalance = tile.isMortgaged ? Math.round(tile.marketValue * 0.5) : 0;
  const saleRatio = params.method === 'quick_sale' ? 0.65 : 0.82;
  const salePrice = Math.round(marketVal * saleRatio);
  const netProceeds = Math.max(25_000, salePrice - mortgageBalance);

  // Also liquidate any businesses sitting on this tile automatically during distress liquidation
  const tileBusinesses = state.businesses.filter((b) => b.tileIndex === tile.index && b.ownerId === player.id);
  let bizBonus = 0;
  for (const b of tileBusinesses) {
    const tpl = BUSINESS_TEMPLATES.find((t) => t.id === b.templateId);
    bizBonus += Math.round((tpl?.setupCost || 100_000) * 0.55);
  }
  state.businesses = state.businesses.filter((b) => !(b.tileIndex === tile.index && b.ownerId === player.id));

  const totalNet = netProceeds + bizBonus;
  const tx = applyAtomicCashChange(
    state,
    player,
    totalNet,
    'property_sell',
    params.method === 'quick_sale' ? 'กองทุนซื้อสินทรัพย์เร่งด่วน' : 'ตลาดอสังหาริมทรัพย์มหานคร',
    `${params.method === 'quick_sale' ? 'ขายด่วน' : 'ขายทอดตลาด'} ${tile.name}`,
    idempotencyKey
  );
  if (!tx.ok) return { ok: false, error: tx.error, state };

  tile.ownerId = null;
  tile.developmentLevel = 0;
  tile.isMortgaged = false;
  if (tileBusinesses.length > 0) {
    syncCorporateEntities(state);
  }
  tile.history.unshift({
    round: state.round,
    event: `จำหน่ายทรัพย์สิน (${params.method === 'quick_sale' ? 'ขายด่วน' : 'ขายตลาด'}) รับสุทธิ ฿${totalNet.toLocaleString('th-TH')}`,
    actor: player.name,
  });

  const rec: LiquidationRecord = {
    id: `liq_${uuidv4().slice(0, 8)}`,
    playerId: player.id,
    playerName: player.name,
    round: state.round,
    method: params.method,
    assetType: 'property',
    assetName: tile.name,
    purchasePrice: tile.purchasePrice,
    developmentInvestment: devInv,
    marketValuation: marketVal,
    mortgageBalance,
    salePrice: salePrice + bizBonus,
    netProceeds: totalNet,
    profitLoss: totalNet - (tile.purchasePrice + devInv),
    timestamp: Date.now(),
  };
  if (!state.liquidationRecords) state.liquidationRecords = [];
  state.liquidationRecords.unshift(rec);
  checkPlayerSolvency(state, player);
  state.updatedAt = Date.now();
  return { ok: true, message: `ขาย ${tile.name} รับเงินสุทธิ ฿${totalNet.toLocaleString('th-TH')}`, state };
}

export function selectPropertyBuildingModel(
  state: MatchState,
  playerId: string,
  tileIndex: number,
  buildingModelId: string
): EngineActionResult {
  const player = state.players.find((p) => p.id === playerId);
  const tile = state.tiles[tileIndex];
  if (!player || !tile || tile.ownerId !== player.id) {
    return { ok: false, error: 'คุณต้องเป็นเจ้าของโฉนดนี้จึงจะเลือกแบบอาคารได้', state };
  }
  const model = BUILDING_BY_ID[buildingModelId];
  if (!model) {
    return { ok: false, error: 'ไม่พบแบบสถาปัตยกรรมอาคารที่เลือก', state };
  }
  tile.buildingModelId = model.id;
  tile.luxuryScore = clamp(tile.luxuryScore + 3, 0, 100);
  tile.history.unshift({
    round: state.round,
    event: `เปลี่ยนแบบสถาปัตยกรรมเป็น "${model.nameTh}"`,
    actor: player.name,
  });
  state.updatedAt = Date.now();
  return { ok: true, message: `ปรับแบบอาคาร ${tile.name} เป็น "${model.nameTh}" แล้ว!`, state };
}

export function acknowledgeSpecialEvent(state: MatchState, playerId: string, eventId?: string): EngineActionResult {
  if (!state.activeSpecialEvent) return { ok: true, state };
  if (eventId && state.activeSpecialEvent.id !== eventId) return { ok: true, state };
  const isOwnerOrHost =
    state.activeSpecialEvent.playerId === playerId ||
    state.players.some((p) => p.id === playerId && p.isHost);
  if (isOwnerOrHost) {
    state.activeSpecialEvent.acknowledged = true;
    state.activeSpecialEvent = null;
    state.updatedAt = Date.now();
  }
  return { ok: true, state };
}

export function endMatchManually(state: MatchState, requesterId: string): EngineActionResult {
  if (state.phase !== 'playing') return { ok: false, error: 'แมตช์ไม่ได้กำลังแข่งขันอยู่', state };
  const host = state.players.find((p) => p.id === requesterId && p.isHost);
  if (!host) return { ok: false, error: 'เฉพาะหัวหน้าห้องเท่านั้นที่สรุปจบแมตช์ได้', state };
  finishMatch(state);
  return { ok: true, message: 'สรุปผลการแข่งขันเรียบร้อยแล้ว!', state };
}

export function endTurn(state: MatchState, playerId: string): EngineActionResult {
  if (state.phase !== 'playing') return { ok: false, error: 'แมตช์ไม่ได้กำลังดำเนินการอยู่', state };
  const active = getActivePlayer(state);
  if (!active || active.id !== playerId) return { ok: false, error: 'ยังไม่ถึงตาเดินของคุณ', state };
  if (state.turnPhase === 'awaiting_roll' && !active.isBankrupt) {
    return { ok: false, error: 'คุณต้องทอยลูกเต๋าก่อนจบตาเดิน', state };
  }

  if (state.activeAuction && Date.now() >= state.activeAuction.endsAt) {
    settleAuction(state);
  }

  const totalPlayers = state.players.length;
  let nextIdx = (state.turnIndex + 1) % totalPlayers;
  let wrappedRound = nextIdx <= state.turnIndex;

  let guard = 0;
  while (state.players[nextIdx]?.isBankrupt && guard < totalPlayers) {
    nextIdx = (nextIdx + 1) % totalPlayers;
    if (nextIdx === 0) wrappedRound = true;
    guard++;
  }

  const solventPlayers = state.players.filter((p) => !p.isBankrupt);
  if (solventPlayers.length <= 1) {
    finishMatch(state);
    return { ok: true, message: 'จบการแข่งขัน — เหลือมหาเศรษฐีผู้รอดชีวิตเพียงหนึ่งเดียว!', state };
  }

  active.movementState = 'TURN_COMPLETED';
  state.turnIndex = nextIdx;
  state.turnPhase = 'awaiting_roll';
  state.turnDeadline = Date.now() + state.rules.turnTimerSec * 1000;
  const nextActive = state.players[nextIdx];
  if (nextActive) {
    nextActive.movementState = 'IDLE';
  }

  if (wrappedRound) {
    settleBusinessesAndFinancesForRound(state);
    processCorporateRoundTick(state);
    const expiredStatuses = SpecialStatusService.tickRoundForMatch(state);
    for (const ex of expiredStatuses) {
      addSystemChat(state, `สถานะพิเศษ ${ex.expiredLabel} ของ ${ex.playerName} หมดอายุลงแล้ว`);
    }
    const isUnlimited = Boolean(state.rules.unlimitedRounds) || state.rules.maxRounds <= 0;
    if (!isUnlimited && state.round >= state.rules.maxRounds) {
      finishMatch(state);
      return { ok: true, message: `จบการแข่งขันรอบสุดท้ายที่ ${state.round} แล้ว!`, state };
    }
    state.round += 1;
    advanceMacroEconomy(state);
    recalcAllNetWorths(state);
    recordEmpireHistorySnapshot(state);
    FinancialEngine.recordRoundDigestsForAllPlayers(state);
    const roundDisplay = isUnlimited ? `รอบที่ ${state.round} (ไม่จำกัดรอบ)` : `รอบที่ ${state.round}/${state.rules.maxRounds}`;
    addSystemChat(state, `เข้าสู่${roundDisplay} — ภาวะเศรษฐกิจ: ${ECONOMIC_STATE_LABELS[state.economy.state]}`);

    // Dynamic Sealed-Bid Special Item Auction automatically opens every 5 rounds!
    if (AuctionService.maybeTriggerPeriodicAuction(state) && state.dynamicAuction) {
      addSystemChat(
        state,
        `⚡ เปิดรอบประมูลพิเศษรอบที่ ${state.round}: ${state.dynamicAuction.item.icon} ${state.dynamicAuction.item.nameTh} (เสนอราคาแบบปิด ฿1–฿500,000)`
      );
    }
  }

  state.updatedAt = Date.now();
  return { ok: true, state };
}

/**
 * Sanitizes a loaded/restored MatchState so players ALWAYS spawn at exact settled logical tile coordinates
 * and never resume in a broken mid-animation state.
 */
export function sanitizeStateForRestore(rawState: MatchState): MatchState {
  const canonicalTiles = createInitialBoardTiles();
  const boardSize = BOARD_SIZE;
  if (rawState.rules) {
    rawState.rules.boardSize = boardSize;
  }
  if (!Array.isArray(rawState.tiles) || rawState.tiles.length !== boardSize) {
    // Migrate legacy pre-60-tile saves cleanly onto the new 60-tile professional board
    rawState.tiles = canonicalTiles;
  } else {
    // Enrich any existing 60-tile snapshot with deed metadata if missing
    rawState.tiles = rawState.tiles.map((tile, idx) => {
      const ref = canonicalTiles[idx];
      if (!ref) return tile;
      return {
        ...ref,
        ...tile,
        deedNumber: tile.deedNumber ?? ref.deedNumber,
        nameEn: tile.nameEn ?? ref.nameEn,
        propertyCategory: tile.propertyCategory ?? ref.propertyCategory,
        propertyGroup: tile.propertyGroup ?? ref.propertyGroup,
        groupColor: tile.groupColor ?? ref.groupColor,
        constructionCostRate: tile.constructionCostRate ?? ref.constructionCostRate,
      };
    });
  }
  for (const p of rawState.players) {
    const safePos = normalizeTileIndex(p.position, boardSize);
    p.position = safePos;
    p.currentTileId = rawState.tiles[safePos]?.id || `tile_${safePos}`;
    p.movementState = 'IDLE';
    p.animState = 'idle';
    if (!Number.isFinite(p.escrowLockedCash)) p.escrowLockedCash = 0;
    if (!Array.isArray(p.specialStatuses)) p.specialStatuses = [];
    if (!Array.isArray(p.auctionInventory)) p.auctionInventory = [];
    if (!p.equippedDiceId) p.equippedDiceId = 'classic_white';
  }
  if (!rawState.financialHistoryLog) rawState.financialHistoryLog = {};
  if (!rawState.dismissedFinancialAlerts) rawState.dismissedFinancialAlerts = {};
  if (!rawState.financialGoals) rawState.financialGoals = {};
  if (!Number.isFinite(rawState.lastDynamicAuctionRound)) rawState.lastDynamicAuctionRound = 0;
  if (rawState.dynamicAuction && rawState.dynamicAuction.status === 'bidding' && Date.now() >= rawState.dynamicAuction.endsAt) {
    AuctionService.cancelAndRefundAll(rawState);
  }
  rawState.turnIndex = Math.max(0, Math.min(Math.max(0, rawState.players.length - 1), rawState.turnIndex || 0));
  if (rawState.turnPhase === 'resolving') {
    rawState.turnPhase = 'awaiting_action';
  }
  rawState.movementSequence = Math.max(0, Number(rawState.movementSequence || 0));
  // Keep lastMovement metadata synced to current settled tile without forcing stale replay walk
  if (rawState.lastMovement) {
    const mover = rawState.players.find((p) => p.id === rawState.lastMovement?.playerId);
    if (mover) {
      rawState.lastMovement = {
        ...rawState.lastMovement,
        fromTile: mover.position,
        toTile: mover.position,
        toTileId: mover.currentTileId || rawState.tiles[mover.position]?.id || `tile_${mover.position}`,
        path: [],
      };
    } else {
      rawState.lastMovement = null;
    }
  }
  // Backward-compatible migration for Corporate Takeover & Empire History fields
  syncCorporateEntities(rawState);
  recalcAllNetWorths(rawState);
  recordEmpireHistorySnapshot(rawState);
  return rawState;
}

export function finishMatch(state: MatchState): void {
  AuctionService.cancelAndRefundAll(state);
  recalcAllNetWorths(state);
  state.phase = 'finished';
  const sorted = [...state.players].sort((a, b) => {
    if (a.isBankrupt !== b.isBankrupt) return a.isBankrupt ? 1 : -1;
    return b.netWorth - a.netWorth;
  });
  state.winnerId = sorted[0]?.id || null;
  const topNetWorth = sorted[0]?.netWorth ?? 0;
  const tiedWinners = sorted.filter((p) => !p.isBankrupt && p.netWorth === topNetWorth);
  const isDraw = tiedWinners.length > 1;

  for (const p of state.players) {
    if (!p.isAI && (p.profileKey || p.userId)) {
      const isWinner = !isDraw && p.id === state.winnerId;
      PlayerProfileService.recordGameplayStats(
        p.profileKey || p.userId,
        `match_finish_${state.matchId}`,
        {
          won: isWinner,
          draw: isDraw && tiedWinners.some((w) => w.id === p.id),
          lost: !isWinner && !(isDraw && tiedWinners.some((w) => w.id === p.id)),
          wealthSnapshot: p.netWorth,
          baseExp: isWinner ? 650 : 280,
        }
      );
    }
  }

  if (sorted[0]) {
    sorted[0].animState = 'victory';
    sorted[0].animUpdatedAt = Date.now();
    addSystemChat(state, `จบการแข่งขัน! ${sorted[0].name} คว้าแชมป์เจ้าสัวธุรกิจออนไลน์ด้วยทรัพย์สินสุทธิ ฿${sorted[0].netWorth.toLocaleString('th-TH')}!`);
  }
  state.updatedAt = Date.now();
}

export function postChatMessage(state: MatchState, senderId: string, text: string, emote?: string): EngineActionResult {
  const player = state.players.find((p) => p.id === senderId);
  const spec = state.spectators.find((s) => s.id === senderId);
  const name = player?.name || spec?.name;
  if (!name) return { ok: false, error: 'ผู้ส่งไม่ได้อยู่ในห้องแข่งขัน', state };
  const clean = text.trim().slice(0, 180);
  if (!clean && !emote) return { ok: false, error: 'ข้อความว่างเปล่า', state };

  state.chat.push({
    id: uuidv4(),
    senderId,
    senderName: name,
    senderColor: player?.color || '#94A3B8',
    senderBadge: player?.profileBadge || null,
    text: clean || (emote ?? ''),
    emote,
    timestamp: Date.now(),
  });
  if (state.chat.length > 100) state.chat.shift();
  state.updatedAt = Date.now();
  return { ok: true, state };
}

// ==========================================
// ระบบอัปเดตตัวละคร 3D และแอนิเมชัน (Multiplayer Sync)
// ==========================================
export function updatePlayerAvatar(
  state: MatchState,
  playerId: string,
  avatar: AvatarConfig,
  animState?: AvatarAnimState
): EngineActionResult {
  const player = state.players.find((p) => p.id === playerId);
  if (!player) return { ok: false, error: 'ไม่พบผู้เล่นในห้องแข่งขัน', state };
  player.avatar = { ...avatar };
  if (animState) {
    player.animState = animState;
    player.animUpdatedAt = Date.now();
  }
  state.updatedAt = Date.now();
  return { ok: true, message: `อัปเดตชุดแฟชั่นตัวละคร 3D ของ ${player.name} แล้ว`, state };
}

// ==========================================
// กิจกรรมสุ่มและเสี่ยงโชค (Server-Side RNG + Cooldown)
// ==========================================
export function triggerRandomActivity(
  state: MatchState,
  playerId: string,
  activity: RandomActivityKind,
  idempotencyKey?: string
): EngineActionResult {
  if (state.phase !== 'playing') return { ok: false, error: 'สามารถเล่นกิจกรรมสุ่มได้ระหว่างแข่งขันเท่านั้น', state };
  if (isDuplicateIdempotency(state, idempotencyKey)) {
    return { ok: false, error: 'ข้ามคำสั่งสุ่มซ้ำซ้อน', state };
  }
  const player = state.players.find((p) => p.id === playerId);
  if (!player || player.isBankrupt) return { ok: false, error: 'ข้อมูลผู้เล่นไม่ถูกต้อง', state };

  if ((player.lastRandomActivityRound || 0) >= state.round) {
    return { ok: false, error: `คุณใช้สิทธิ์กิจกรรมเสี่ยงโชคในรอบที่ ${state.round} ไปแล้ว (คูลดาวน์ 1 รอบ)`, state };
  }

  let entryCost = 0;
  if (activity === 'business_lottery') entryCost = 25_000;
  if (activity === 'mystery_box') entryCost = 40_000;
  if (activity === 'lucky_wheel') entryCost = 15_000;

  if (player.cash < entryCost) {
    return { ok: false, error: `ต้องใช้เงินสด ฿${entryCost.toLocaleString('th-TH')} เพื่อเข้าร่วมกิจกรรมนี้`, state };
  }

  const txCost = applyAtomicCashChange(
    state,
    player,
    -entryCost,
    'wheel',
    'ศูนย์กิจกรรมมหานคร',
    `ค่าเข้าร่วมกิจกรรม ${activity === 'lucky_wheel' ? 'วงล้อแห่งโชคลาภ' : activity === 'business_lottery' ? 'ลอตเตอรี่ธุรกิจ' : 'กล่องปริศนามหาเศรษฐี'}`,
    idempotencyKey
  );
  if (!txCost.ok) return { ok: false, error: txCost.error, state };

  player.lastRandomActivityRound = state.round;
  const roll = Math.random();
  let rewardTitle = '';
  let cashDelta = 0;
  let styleCoinsDelta = 0;

  if (activity === 'lucky_wheel') {
    const reward = WHEEL_REWARDS[Math.floor(Math.random() * WHEEL_REWARDS.length)];
    state.activeWheelResult = { playerId: player.id, reward, rolledAt: Date.now() };
    applyWheelReward(state, player, reward);
    rewardTitle = reward.label;
    cashDelta = reward.type === 'cash_bonus' || reward.type === 'audit_fee' ? reward.amount : 0;
    styleCoinsDelta = 120;
  } else if (activity === 'business_lottery') {
    if (roll < 0.06) {
      cashDelta = 450_000;
      styleCoinsDelta = 650;
      rewardTitle = 'แจ็กพอตลอตเตอรี่ธุรกิจ! รับ ฿450,000 + 650 เหรียญแฟชั่น';
    } else if (roll < 0.22) {
      cashDelta = 120_000;
      styleCoinsDelta = 260;
      rewardTitle = 'รางวัลที่ 2 พันธบัตรทองคำ รับ ฿120,000 + 260 เหรียญแฟชั่น';
    } else if (roll < 0.55) {
      cashDelta = 45_000;
      styleCoinsDelta = 140;
      rewardTitle = 'รางวัลเลขท้ายนักลงทุน รับ ฿45,000 + 140 เหรียญแฟชั่น';
    } else {
      cashDelta = 0;
      styleCoinsDelta = 80;
      rewardTitle = 'ไม่ถูกรางวัลเงินสด — รับปลอบใจ 80 เหรียญแฟชั่น';
    }
    if (cashDelta > 0) {
      applyAtomicCashChange(state, player, cashDelta, 'wheel', 'สลากธุรกิจมหานคร', rewardTitle);
    }
  } else {
    // mystery_box
    if (roll < 0.14) {
      cashDelta = 280_000;
      styleCoinsDelta = 520;
      rewardTitle = 'กล่องตำนานทองคำ! รับทุนลับ ฿280,000 + 520 เหรียญแฟชั่น';
    } else if (roll < 0.42) {
      player.creditScore = clamp(player.creditScore + 35, 300, 850);
      cashDelta = 65_000;
      styleCoinsDelta = 220;
      rewardTitle = 'บัตร VIP ธนาคาร: เครดิต +35 และรับ ฿65,000';
    } else if (roll < 0.75) {
      player.rentBoostRounds += 2;
      styleCoinsDelta = 240;
      rewardTitle = 'คูปองบูสต์ค่าเช่า +35% นาน 2 รอบ + 240 เหรียญแฟชั่น';
    } else {
      player.taxHolidayRounds += 2;
      styleCoinsDelta = 180;
      rewardTitle = 'สิทธิพิเศษปลอดภาษีธุรกิจ 2 รอบ + 180 เหรียญแฟชั่น';
    }
    if (cashDelta > 0) {
      applyAtomicCashChange(state, player, cashDelta, 'wheel', 'กล่องปริศนามหาเศรษฐี', rewardTitle);
    }
  }

  player.animState = cashDelta >= 120_000 ? 'victory' : 'purchase';
  player.animUpdatedAt = Date.now();
  if (!state.randomEventHistory) state.randomEventHistory = [];
  state.randomEventHistory.unshift({
    id: `rnd_${uuidv4().slice(0, 8)}`,
    round: state.round,
    playerId: player.id,
    playerName: player.name,
    activity,
    rewardTitle,
    cashDelta: cashDelta - entryCost,
    styleCoinsDelta,
    timestamp: Date.now(),
  });
  if (state.randomEventHistory.length > 60) state.randomEventHistory.length = 60;

  recalcPlayerNetWorth(state, player);
  addSystemChat(state, `${player.name} ร่วมกิจกรรมสุ่ม: ${rewardTitle}`);
  state.updatedAt = Date.now();
  return { ok: true, message: rewardTitle, state };
}
