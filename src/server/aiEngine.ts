import { BUSINESS_TEMPLATES } from '../shared/gameCatalog.ts';
import type {
  AIDifficulty,
  AIStrategy,
  BusinessCategory,
  EconomySimulationReport,
  MatchState,
  PlayerState,
} from '../shared/types.ts';
import {
  bankOperation,
  buildBusiness,
  buyProperty,
  createMatchState,
  createPlayer,
  endTurn,
  getActivePlayer,
  launchCompanyIPO,
  manageBusiness,
  placeAuctionBid,
  recalcAllNetWorths,
  rollDiceAndMove,
  startMatch,
  toggleMortgageProperty,
  tradeStock,
  upgradeProperty,
} from './gameEngine.ts';

const AI_NAMES = [
  'อรุณ วรเศรษฐ์',
  'ธนภัทร สิริกุล',
  'พิมพ์ชนก วัฒนา',
  'กิตติพงศ์ อัครเดช',
  'นภัสสร เจริญกิจ',
  'ปฐมพงศ์ มหานคร',
  'ศิริลักษณ์ โชติช่วง',
  'วรพล รัตนไพศาล',
  'ณัฐธิดา สุขุมวิท',
];

const AI_STRATEGIES: AIStrategy[] = [
  'conservative',
  'aggressive',
  'real_estate',
  'industrial',
  'technology',
  'diversified',
];

export function pickAIName(existingNames: string[]): string {
  const unused = AI_NAMES.filter((n) => !existingNames.includes(n));
  return unused[0] || `ผู้บริหาร AI ${existingNames.length + 1}`;
}

export function pickAIStrategy(index: number): AIStrategy {
  return AI_STRATEGIES[index % AI_STRATEGIES.length];
}

function getDifficultyParams(diff: AIDifficulty = 'normal') {
  switch (diff) {
    case 'beginner':
      return { reserveRatio: 0.35, maxSpendRatio: 0.55, upgradeAggression: 0.3, stockSkill: 0.25, auctionDiscipline: 0.78 };
    case 'normal':
      return { reserveRatio: 0.28, maxSpendRatio: 0.7, upgradeAggression: 0.55, stockSkill: 0.5, auctionDiscipline: 0.9 };
    case 'advanced':
      return { reserveRatio: 0.22, maxSpendRatio: 0.8, upgradeAggression: 0.75, stockSkill: 0.72, auctionDiscipline: 1.0 };
    case 'expert':
      return { reserveRatio: 0.18, maxSpendRatio: 0.86, upgradeAggression: 0.88, stockSkill: 0.86, auctionDiscipline: 1.06 };
    case 'tycoon_master':
      return { reserveRatio: 0.15, maxSpendRatio: 0.92, upgradeAggression: 0.96, stockSkill: 0.95, auctionDiscipline: 1.12 };
  }
}

function preferredCategoriesForStrategy(strategy: AIStrategy = 'diversified'): BusinessCategory[] {
  switch (strategy) {
    case 'real_estate':
      return ['real_estate', 'finance', 'retail'];
    case 'industrial':
      return ['industrial', 'energy', 'food'];
    case 'technology':
      return ['technology', 'energy', 'finance'];
    case 'conservative':
      return ['real_estate', 'retail', 'food'];
    case 'aggressive':
      return ['technology', 'entertainment', 'finance', 'industrial'];
    default:
      return ['retail', 'food', 'real_estate', 'technology', 'energy', 'finance', 'industrial', 'entertainment'];
  }
}

/**
 * Non-Cheating AI Decision Engine:
 * Uses ONLY the AI player's real cash, credit, and exact same server rules as human players.
 */
export function executeAITurn(state: MatchState, player: PlayerState): void {
  if (!player.isAI || player.isBankrupt || state.phase !== 'playing') return;
  const active = getActivePlayer(state);
  if (!active || active.id !== player.id) return;

  const params = getDifficultyParams(player.aiDifficulty);
  const strategy = player.aiStrategy || 'diversified';
  const reserveCash = Math.max(90_000, Math.round(player.netWorth * params.reserveRatio * 0.45));

  // 1. Roll dice (handles doubles automatically if turnPhase stays awaiting_roll)
  let rollGuard = 0;
  while (state.turnPhase === 'awaiting_roll' && state.phase === 'playing' && rollGuard < 3) {
    rollDiceAndMove(state, player.id);
    rollGuard++;
    if (player.isBankrupt) break;
  }
  if (player.isBankrupt || state.phase !== 'playing') return;

  // 2. Bankruptcy prevention: redeem or mortgage / repay emergency cash
  if (player.cash < 50_000) {
    if (player.depositBalance > 0) {
      bankOperation(state, player.id, 'withdraw', Math.min(player.depositBalance, 200_000));
    }
    if (player.cash < 40_000) {
      const mortCandidate = state.tiles.find((t) => t.ownerId === player.id && !t.isMortgaged && t.developmentLevel <= 2);
      if (mortCandidate) {
        toggleMortgageProperty(state, player.id, mortCandidate.index);
      }
    }
  }

  // 3. Evaluate landed property for purchase (ROI & district synergy)
  const currentTile = state.tiles[player.position];
  if (currentTile && currentTile.tileType === 'property' && currentTile.ownerId === null) {
    const districtOwned = state.tiles.filter((t) => t.district === currentTile.district && t.ownerId === player.id).length;
    const roi = (currentTile.baseRent * (districtOwned > 0 ? 1.3 : 1)) / Math.max(1, currentTile.purchasePrice);
    const canAffordComfortably = player.cash - currentTile.purchasePrice >= reserveCash * 0.65;
    if (canAffordComfortably && (roi > 0.095 || strategy === 'real_estate' || strategy === 'aggressive')) {
      buyProperty(state, player.id, currentTile.index);
    } else if (
      !canAffordComfortably &&
      player.cash < currentTile.purchasePrice &&
      strategy === 'aggressive' &&
      player.loans.length === 0 &&
      currentTile.purchasePrice <= 550_000
    ) {
      const loanNeeded = Math.min(450_000, currentTile.purchasePrice - player.cash + 100_000);
      if (loanNeeded >= 50_000) {
        const lRes = bankOperation(state, player.id, 'take_loan', loanNeeded);
        if (lRes.ok) buyProperty(state, player.id, currentTile.index);
      }
    }
  }

  // 4. Restock & Maintain existing businesses first (protect revenue!)
  const myBusinesses = state.businesses.filter((b) => b.ownerId === player.id);
  for (const biz of myBusinesses) {
    if (biz.rawMaterials < 60 && player.cash > 80_000) {
      manageBusiness(state, player.id, biz.id, 'restock');
    }
    if (biz.maintenanceHealth < 70 && player.cash > 90_000) {
      manageBusiness(state, player.id, biz.id, 'maintain');
    }
    if (biz.level < 5 && player.cash > reserveCash + 220_000 && Math.random() < params.upgradeAggression) {
      manageBusiness(state, player.id, biz.id, 'upgrade');
    }
  }

  // 5. Launch a new business on an owned property slot
  const myTiles = state.tiles.filter((t) => t.ownerId === player.id && !t.isMortgaged);
  if (myTiles.length > 0 && myBusinesses.length < 6 && player.cash > reserveCash + 110_000) {
    const preferredCats = preferredCategoriesForStrategy(strategy);
    for (const tile of myTiles) {
      const usedSlots = state.businesses.filter((b) => b.tileIndex === tile.index).length;
      if (usedSlots >= tile.buildingSlots) continue;

      const candidates = BUSINESS_TEMPLATES.filter(
        (tpl) =>
          tpl.setupCost <= (player.cash - reserveCash) * params.maxSpendRatio &&
          (preferredCats.includes(tpl.category) || tpl.allowedDistricts.includes(tile.district))
      ).sort((a, b) => {
        const multA = state.economy.categoryMultipliers[a.category] || 1;
        const multB = state.economy.categoryMultipliers[b.category] || 1;
        return (b.baseRevenue * multB) / b.setupCost - (a.baseRevenue * multA) / a.setupCost;
      });

      if (candidates[0]) {
        buildBusiness(state, player.id, tile.index, candidates[0].id);
        break;
      }
    }
  }

  // 6. Upgrade best owned property if cash surplus is healthy
  if (myTiles.length > 0 && player.cash > reserveCash + 200_000 && Math.random() < params.upgradeAggression) {
    const bestUpgrade = [...myTiles]
      .filter((t) => t.developmentLevel < 5)
      .sort((a, b) => b.baseRent - a.baseRent)[0];
    if (bestUpgrade) {
      upgradeProperty(state, player.id, bestUpgrade.index);
    }
  }

  // 7. Debt management & Risk Insurance
  if (!player.hasInsurance && player.cash > 350_000 && (strategy === 'conservative' || state.economy.state === 'recession')) {
    bankOperation(state, player.id, 'buy_insurance', 45_000);
  }
  if (player.loans.length > 0 && player.cash > reserveCash + 250_000) {
    bankOperation(state, player.id, 'repay_loan', Math.min(player.loans[0].remainingBalance, 200_000), player.loans[0].id);
  }

  // 8. ลงทุนตลาดหุ้นและเปิด IPO
  if (myBusinesses.length >= 2 && player.cash > 260_000 && !state.stocks.some((s) => s.founderId === player.id) && params.stockSkill > 0.65) {
    const asciiBase = player.name.replace(/[^A-Za-z]/g, '').toUpperCase().slice(0, 3);
    const sym = asciiBase ? `${asciiBase}X` : `AI${String.fromCharCode(65 + (state.stocks.length % 26))}X`;
    launchCompanyIPO(state, player.id, `${player.name.split(' ')[0]} แคปิตอล`, sym, preferredCategoriesForStrategy(strategy)[0]);
  }

  if (player.cash > reserveCash + 180_000 && Math.random() < params.stockSkill) {
    const bestStock = [...state.stocks].sort((a, b) => {
      const mA = state.economy.categoryMultipliers[a.category] || 1;
      const mB = state.economy.categoryMultipliers[b.category] || 1;
      return mB / b.peRatio - mA / a.peRatio;
    })[0];
    if (bestStock) {
      const budget = Math.min(180_000, (player.cash - reserveCash) * 0.3);
      const qty = Math.floor(budget / (bestStock.price * 1.02));
      if (qty >= 5) {
        tradeStock(state, player.id, bestStock.id, 'buy', qty);
      }
    }
  }

  // 9. Participate in active auction if fair valuation
  if (state.activeAuction && state.activeAuction.status === 'active' && state.activeAuction.highestBidderId !== player.id) {
    const aucTile = state.tiles[state.activeAuction.tileIndex];
    if (aucTile) {
      const maxWilling = Math.round(aucTile.marketValue * params.auctionDiscipline);
      const nextBid = state.activeAuction.highestBidderId ? state.activeAuction.currentBid + 15_000 : state.activeAuction.startingBid;
      if (nextBid <= maxWilling && player.cash - nextBid >= reserveCash * 0.5) {
        placeAuctionBid(state, player.id, nextBid);
      }
    }
  }

  // 10. End turn
  if (state.phase === 'playing') {
    endTurn(state, player.id);
  }
}

/**
 * Automated Economy Balance Simulator (2, 4, 6, or 10 players)
 * Verifies inflation stability, Gini wealth distribution, ledger integrity, and zero infinite-money exploits.
 */
export function runEconomySimulation(playerCount: number, rounds: number): EconomySimulationReport {
  const start = Date.now();
  const clampedPlayers = Math.max(2, Math.min(10, playerCount));
  const clampedRounds = Math.max(10, Math.min(45, rounds));

  const difficulties: AIDifficulty[] = ['beginner', 'normal', 'advanced', 'expert', 'tycoon_master'];
  const state = createMatchState({
    matchName: `Sim ${clampedPlayers}P x ${clampedRounds}R`,
    hostName: AI_NAMES[0],
    rules: { maxRounds: clampedRounds },
  });

  // Turn host into AI for headless automated test
  state.players[0].isAI = true;
  state.players[0].aiDifficulty = 'tycoon_master';
  state.players[0].aiStrategy = 'diversified';

  for (let i = 1; i < clampedPlayers; i++) {
    state.players.push(
      createPlayer({
        name: pickAIName(state.players.map((p) => p.name)),
        colorIndex: i,
        isAI: true,
        aiDifficulty: difficulties[i % difficulties.length],
        aiStrategy: pickAIStrategy(i),
        startingCapital: state.rules.startingCapital,
      })
    );
  }

  startMatch(state, state.players[0].id);

  let stepGuard = 0;
  const maxSteps = clampedPlayers * clampedRounds * 2 + 50;
  while (state.phase === 'playing' && stepGuard < maxSteps) {
    const active = getActivePlayer(state);
    if (!active) break;
    executeAITurn(state, active);
    stepGuard++;
  }

  recalcAllNetWorths(state);
  const netWorths = state.players.map((p) => Math.max(0, p.netWorth)).sort((a, b) => a - b);
  const n = netWorths.length;
  const mean = netWorths.reduce((s, v) => s + v, 0) / Math.max(1, n);
  let absDiffSum = 0;
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) {
      absDiffSum += Math.abs(netWorths[i] - netWorths[j]);
    }
  }
  const gini = mean > 0 ? Number((absDiffSum / (2 * n * n * mean)).toFixed(3)) : 0;

  // Verify ledger integrity: every ledger entry has finite numbers and unique idempotencyKey
  const seenKeys = new Set<string>();
  let ledgerIntegrityPass = true;
  for (const entry of state.ledger) {
    if (!Number.isFinite(entry.amount) || !Number.isFinite(entry.balanceAfter) || seenKeys.has(entry.idempotencyKey)) {
      ledgerIntegrityPass = false;
      break;
    }
    seenKeys.add(entry.idempotencyKey);
  }

  const maxNetWorth = netWorths[n - 1] || 0;
  const runawayWealthDetected = maxNetWorth > state.rules.startingCapital * 45;

  return {
    playerCount: clampedPlayers,
    roundsSimulated: state.round,
    durationMs: Date.now() - start,
    finalInflation: Number((state.economy.inflation * 100).toFixed(2)),
    finalState: state.economy.state,
    bankruptcies: state.players.filter((p) => p.isBankrupt).length,
    minNetWorth: netWorths[0] || 0,
    maxNetWorth,
    medianNetWorth: netWorths[Math.floor(n / 2)] || 0,
    giniCoefficient: gini,
    ledgerEntriesCount: state.ledger.length,
    ledgerIntegrityPass,
    runawayWealthDetected,
    standings: [...state.players]
      .sort((a, b) => b.netWorth - a.netWorth)
      .map((p) => ({
        name: p.name,
        strategy: p.aiStrategy || 'diversified',
        difficulty: p.aiDifficulty || 'normal',
        netWorth: p.netWorth,
        businesses: state.businesses.filter((b) => b.ownerId === p.id).length,
        properties: state.tiles.filter((t) => t.ownerId === p.id).length,
        bankrupt: p.isBankrupt,
      })),
  };
}
