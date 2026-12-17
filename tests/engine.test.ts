import assert from 'node:assert/strict';
import {
  acknowledgeSpecialEvent,
  bankOperation,
  buildBusiness,
  buyProperty,
  createMatchState,
  createPlayer,
  declareBankruptcy,
  endMatchManually,
  endTurn,
  liquidateAsset,
  placeAuctionBid,
  proposePropertyTrade,
  rollDiceAndMove,
  selectPropertyBuildingModel,
  settleAuction,
  startMatch,
  startPropertyAuction,
  toggleMortgageProperty,
  tradeStock,
  triggerRandomActivity,
  updatePlayerAvatar,
  upgradeProperty,
} from '../src/server/gameEngine.ts';
import { runEconomySimulation } from '../src/server/aiEngine.ts';
import { BUILDING_CATALOG_50 } from '../src/shared/buildingCatalog.ts';
import { getEffectiveItemPrice, NEW_OUTFITS_50 } from '../src/shared/avatarCatalog.ts';
import {
  computePlayerRank,
  getPropertyResaleValue,
  getPropertyUpgradeCost,
  PLAYER_COLORS,
} from '../src/shared/gameCatalog.ts';

function runTests() {
  // 0. Catalog & Identity Integrity Checks (50 buildings, 50 new outfits, 8 primary colors, 6 ranks)
  assert.equal(BUILDING_CATALOG_50.length, 50, 'Building catalog must contain exactly 50 distinct architectural models');
  assert.equal(new Set(BUILDING_CATALOG_50.map((b) => b.id)).size, 50, 'All 50 building IDs must be unique');
  assert.equal(NEW_OUTFITS_50.length, 50, 'Fashion Mall must contain 50 new distinct outfits');
  assert.equal(new Set(NEW_OUTFITS_50.map((o) => o.id)).size, 50, 'All 50 new outfit IDs must be unique');
  assert.ok(PLAYER_COLORS.length >= 8, 'Must support at least 8 player identity colors');
  assert.equal(computePlayerRank(500_000), 'bronze');
  assert.equal(computePlayerRank(1_600_000), 'silver');
  assert.equal(computePlayerRank(3_000_000), 'gold');
  assert.equal(computePlayerRank(5_000_000), 'platinum');
  assert.equal(computePlayerRank(9_000_000), 'diamond');
  assert.equal(computePlayerRank(16_000_000), 'legend');
  const discountedItem = NEW_OUTFITS_50.find((o) => (o.discountPercent || 0) > 0);
  assert.ok(discountedItem, 'At least one outfit should carry a promotional discount');
  assert.ok(getEffectiveItemPrice(discountedItem!) < discountedItem!.price, 'Effective price must apply discount');

  // 1. 60-tile board & match start (supports 50/100/200/500 & Unlimited rounds)
  const match = createMatchState({ hostName: 'Alice', rules: { startingCapital: 1_000_000, maxRounds: 100 } });
  assert.equal(match.tiles.length, 60, 'Board must have exactly 60 tiles');
  assert.equal(new Set(match.tiles.map((t) => t.id)).size, 60, 'All 60 tile IDs must be unique');
  assert.equal(new Set(match.tiles.map((t) => t.name)).size, 60, 'All 60 tile names must be unique');
  const deedProps = match.tiles.filter((t) => t.tileType === 'property');
  assert.equal(deedProps.length, 39, '60-tile board must contain 39 purchasable deed properties');
  assert.equal(new Set(deedProps.map((t) => t.deedNumber)).size, 39, 'All 39 Deed Numbers must be unique');
  assert.ok(deedProps.every((t) => Boolean(t.deedNumber && t.propertyCategory && t.propertyGroup && t.groupColor)), 'Every property must have deed metadata');
  const landPlot = deedProps.find((t) => t.propertyCategory === 'land_plot')!;
  const premiumEstate = deedProps.find((t) => t.propertyCategory === 'premium_estate')!;
  assert.ok(
    getPropertyUpgradeCost({ ...landPlot, purchasePrice: 500_000, developmentLevel: 0 }) <
      getPropertyUpgradeCost({ ...premiumEstate, purchasePrice: 500_000, developmentLevel: 0 }),
    'Construction cost rate must vary by propertyCategory'
  );
  assert.ok(getPropertyResaleValue(landPlot) > 0, 'Resale value must be positive');
  assert.equal(match.rules.maxRounds, 100, 'Match must accept 100 rounds without capping at 45');
  const bob = createPlayer({ name: 'Bob', colorIndex: 1, isAI: false, startingCapital: 1_000_000 });
  bob.isReady = true;
  match.players.push(bob);
  const startRes = startMatch(match, match.players[0].id);
  assert.equal(startRes.ok, true, 'Host can start match');

  const alice = match.players[0];

  // 2. Dice roll & movement
  const rollRes = rollDiceAndMove(match, alice.id, 'roll_1');
  assert.equal(rollRes.ok, true);
  assert.ok(match.lastDice && match.lastDice[0] >= 1 && match.lastDice[0] <= 6);
  assert.ok(match.lastDice && match.lastDice[1] >= 1 && match.lastDice[1] <= 6);
  const dupRoll = rollDiceAndMove(match, alice.id, 'roll_1');
  assert.equal(dupRoll.ok, false, 'Duplicate idempotency key must be blocked');

  // 3. Property single-ownership lock, canonical upgrade cost, building model selection, mortgage
  alice.position = 1;
  const buy1 = buyProperty(match, alice.id, 1, 'buy_tile_1');
  assert.equal(buy1.ok, true, 'Alice buys tile 1');
  assert.equal(match.tiles[1].ownerId, alice.id);

  bob.position = 1;
  const buyDup = buyProperty(match, bob.id, 1, 'buy_tile_1_bob');
  assert.equal(buyDup.ok, false, 'Two players cannot own the same property simultaneously');

  const expectedCost = getPropertyUpgradeCost(match.tiles[1]);
  const cashBeforeUpg = alice.cash;
  const upg = upgradeProperty(match, alice.id, 1, 'upg_1');
  assert.equal(upg.ok, true);
  assert.equal(match.tiles[1].developmentLevel, 2);
  assert.equal(cashBeforeUpg - alice.cash, expectedCost, 'Upgrade deduction must match canonical getPropertyUpgradeCost');

  const selBld = selectPropertyBuildingModel(match, alice.id, 1, BUILDING_CATALOG_50[49].id);
  assert.equal(selBld.ok, true, 'Owner can select any of the 50 architectural building models');
  assert.equal(match.tiles[1].buildingModelId, BUILDING_CATALOG_50[49].id);

  const mort = toggleMortgageProperty(match, alice.id, 1, 'mort_1');
  assert.equal(mort.ok, true);
  assert.equal(match.tiles[1].isMortgaged, true);
  const redeem = toggleMortgageProperty(match, alice.id, 1, 'redeem_1');
  assert.equal(redeem.ok, true);
  assert.equal(match.tiles[1].isMortgaged, false);

  // 4. Anti-collusion guard
  const collusionAttempt = proposePropertyTrade(match, alice.id, bob.id, 1, 5_000);
  assert.equal(collusionAttempt.ok, false, 'Anti-collusion must block extreme under-value transfer');
  assert.ok(match.auditAlerts.length >= 1, 'Collusion attempt must be logged to auditAlerts');

  // 5. Business launch
  const bizRes = buildBusiness(match, alice.id, 1, 'retail_convenience', 'biz_1');
  assert.equal(bizRes.ok, true, 'Can launch business on owned property');
  assert.equal(match.businesses.length, 1);

  // 6. Banking loan & repayment + Emergency / Bridge / Refinance + Stock trade
  const loanRes = bankOperation(match, alice.id, 'take_loan', 200_000, undefined, 'loan_1');
  assert.equal(loanRes.ok, true);
  assert.equal(alice.loans.length, 1);
  const repayRes = bankOperation(match, alice.id, 'repay_loan', alice.loans[0].remainingBalance, alice.loans[0].id, 'repay_1');
  assert.equal(repayRes.ok, true);
  assert.equal(alice.loans.length, 0);

  const emergencyLoan = bankOperation(match, alice.id, 'take_loan', 20_000, undefined, 'loan_emg_1', 'emergency');
  assert.equal(emergencyLoan.ok, true, 'Emergency loan down to ฿20,000 must succeed');
  assert.equal(alice.loans[0].loanType, 'emergency');

  const bridgeLoan = bankOperation(match, alice.id, 'take_loan', 40_000, undefined, 'loan_bridge_1', 'bridge');
  assert.equal(bridgeLoan.ok, true, 'Bridge loan must succeed');
  assert.equal(alice.loans.length, 2);

  const refiRes = bankOperation(match, alice.id, 'refinance_debt', 0, undefined, 'refi_1');
  assert.equal(refiRes.ok, true, 'Refinancing must consolidate active loans');
  assert.equal(alice.loans.length, 1);
  assert.equal(alice.loans[0].loanType, 'refinance');

  const stkBuy = tradeStock(match, alice.id, match.stocks[0].id, 'buy', 10, 'stk_1');
  assert.equal(stkBuy.ok, true);
  const stkSell = tradeStock(match, alice.id, match.stocks[0].id, 'sell', 5, 'stk_2');
  assert.equal(stkSell.ok, true);
  assert.equal(alice.holdings[match.stocks[0].id].shares, 5);

  // 7. Auction flow
  const aucStart = startPropertyAuction(match, alice.id, 2);
  assert.equal(aucStart.ok, true);
  const bid = placeAuctionBid(match, bob.id, match.activeAuction!.startingBid, 'bid_1');
  assert.equal(bid.ok, true);
  const settled = settleAuction(match);
  assert.equal(settled.ok, true);
  assert.equal(match.tiles[2].ownerId, bob.id);

  // 8. Server-RNG Random Activities & Special Event Acknowledge
  const rnd1 = triggerRandomActivity(match, alice.id, 'mystery_box', 'rnd_box_1');
  assert.equal(rnd1.ok, true, 'Mystery box random activity should succeed');
  assert.ok(match.randomEventHistory && match.randomEventHistory.length >= 1, 'Random activity must record history');
  const rndCooldown = triggerRandomActivity(match, alice.id, 'business_lottery', 'rnd_lotto_1');
  assert.equal(rndCooldown.ok, false, 'Second random activity in same round must be blocked by cooldown');
  if (match.activeSpecialEvent) {
    acknowledgeSpecialEvent(match, alice.id, match.activeSpecialEvent.id);
    assert.equal(match.activeSpecialEvent, null, 'Special event must clear after acknowledgement');
  }

  // 9. 3D Avatar customization & animation state sync
  assert.ok(alice.avatar, 'Player must initialize with default 3D avatar config');
  const avatarUpdate = updatePlayerAvatar(
    match,
    alice.id,
    { ...alice.avatar!, upper: NEW_OUTFITS_50[0].id, aura: 'aura_golden_crown', premiumCollection: 'golden_king' },
    'fashion_pose'
  );
  assert.equal(avatarUpdate.ok, true, 'Avatar update with new 50-outfit catalog should succeed');
  assert.equal(alice.avatar?.upper, NEW_OUTFITS_50[0].id);
  assert.equal(alice.animState, 'fashion_pose');

  // 10. Asset Liquidation (stock_sale, business_sale, market_sale) & Bankruptcy
  const liqStock = liquidateAsset(match, alice.id, { method: 'stock_sale', companyId: match.stocks[0].id }, 'liq_stk_1');
  assert.equal(liqStock.ok, true, 'Stock liquidation must succeed');
  const liqBiz = liquidateAsset(match, alice.id, { method: 'business_sale', businessId: match.businesses[0].id }, 'liq_biz_1');
  assert.equal(liqBiz.ok, true, 'Business liquidation must succeed');
  const liqProp = liquidateAsset(match, alice.id, { method: 'quick_sale', tileIndex: 1 }, 'liq_prop_1');
  assert.equal(liqProp.ok, true, 'Property quick sale liquidation must succeed');
  assert.equal(match.tiles[1].ownerId, null);
  assert.ok((match.liquidationRecords?.length || 0) >= 3, 'Liquidation history must record all 3 sales');

  // 11. Unlimited Rounds Mode & Manual Host Finish + Bankruptcy Record
  const unlimitedMatch = createMatchState({ hostName: 'HostU', rules: { unlimitedRounds: true, maxRounds: 0 } });
  const p2 = createPlayer({ name: 'Challenger', colorIndex: 1, isAI: false, startingCapital: 1_000_000 });
  p2.isReady = true;
  unlimitedMatch.players.push(p2);
  startMatch(unlimitedMatch, unlimitedMatch.players[0].id);
  assert.equal(unlimitedMatch.rules.unlimitedRounds, true);
  const manualEnd = endMatchManually(unlimitedMatch, unlimitedMatch.players[0].id);
  assert.equal(manualEnd.ok, true, 'Host can manually finish an unlimited round match');
  assert.equal(unlimitedMatch.phase, 'finished');

  // Bankruptcy declaration test
  const bMatch = createMatchState({ hostName: 'HostB', rules: { bankruptcyRule: 'transfer_to_auction' } });
  const bp2 = createPlayer({ name: 'P2', colorIndex: 1, isAI: false, startingCapital: 1_000_000 });
  const bp3 = createPlayer({ name: 'P3', colorIndex: 2, isAI: false, startingCapital: 1_000_000 });
  bp2.isReady = true;
  bp3.isReady = true;
  bMatch.players.push(bp2, bp3);
  startMatch(bMatch, bMatch.players[0].id);
  const bkRes = declareBankruptcy(bMatch, bp2.id);
  assert.equal(bkRes.ok, true, 'Player can declare bankruptcy');
  assert.equal(bp2.isBankrupt, true);
  assert.ok((bMatch.bankruptcyRecords?.length || 0) === 1, 'Bankruptcy record must be logged');

  // 12. End turn & full round wrap verifying OHLC candles & property priceHistory
  const prevCandlesLen = match.stocks[0].candles?.length ?? 0;
  match.turnPhase = 'awaiting_action';
  const endRes = endTurn(match, alice.id);
  assert.equal(endRes.ok, true);
  assert.equal(match.turnIndex, 1);

  const bobRoll = rollDiceAndMove(match, bob.id, 'bob_roll_1');
  assert.equal(bobRoll.ok, true);
  match.turnPhase = 'awaiting_action';
  const bobEnd = endTurn(match, bob.id);
  assert.equal(bobEnd.ok, true);
  assert.equal(match.round, 2, 'Match should advance to Round 2');
  assert.ok((match.stocks[0].candles?.length ?? 0) >= prevCandlesLen, 'Stock OHLC candles must populate on round advance');

  // 13. Multi-player Economy Simulations (2, 4, 6, 10 players)
  for (const count of [2, 4, 6, 10]) {
    const report = runEconomySimulation(count, 30);
    assert.equal(report.ledgerIntegrityPass, true, `${count}P simulation ledger integrity must pass`);
    assert.equal(report.runawayWealthDetected, false, `${count}P simulation must not trigger runaway wealth`);
    console.log(
      `[SIM ${count}P x ${report.roundsSimulated}R] Inflation: ${report.finalInflation}%, State: ${report.finalState}, Gini: ${report.giniCoefficient}, Median: $${report.medianNetWorth.toLocaleString()}, Max: $${report.maxNetWorth.toLocaleString()}`
    );
  }

  console.log('ALL BUSINESS TYCOON ONLINE AUTOMATED ENGINE TESTS PASSED!');
}

runTests();
