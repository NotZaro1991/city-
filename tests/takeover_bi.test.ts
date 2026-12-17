import assert from 'node:assert/strict';
import {
  buildBusiness,
  buyProperty,
  createMatchState,
  createPlayer,
  endTurn,
  sanitizeStateForRestore,
  startMatch,
} from '../src/server/gameEngine.ts';
import {
  activateTakeoverDefense,
  buyCorporateShares,
  calculateCompanyValuation,
  enforceShareInvariant,
  executeLeveragedBuyout,
  getControlTier,
  getShareholdingPct,
  getTakeoverThresholds,
  manageControlledCompany,
  placeTakeoverAuctionBid,
  respondFriendlyOffer,
  sellCorporateShares,
  settleTakeoverAuction,
  startTakeoverAuction,
  submitFriendlyOffer,
  syncCorporateEntities,
} from '../src/server/takeoverEngine.ts';
import {
  computeAssetPerformance,
  computeBusinessPerformance,
  computeCompetitorIntelligence,
  computeEmpireOverview,
  computeFinancialHealth,
  computeMarketIntelligence,
  generateStrategicRecommendations,
} from '../src/shared/analyticsEngine.ts';
import {
  BUSINESS_TEMPLATES,
  DEFAULT_SHAREHOLDING_THRESHOLDS,
  getTileCityDistrict,
  MEGA_CITY_DISTRICT_ORDER,
  MEGA_CITY_DISTRICTS,
} from '../src/shared/gameCatalog.ts';
import { doesTileMatchMapFilter } from '../src/components/IsometricBoard3D.tsx';

function setupThreePlayerCorporateMatch() {
  const match = createMatchState({
    hostName: 'Alpha',
    rules: {
      startingCapital: 8_000_000,
      maxRounds: 50,
    },
  });
  const p1 = match.players[0];
  const p2 = createPlayer({
    name: 'Beta',
    isAI: false,
    colorIndex: 1,
    startingCapital: 8_000_000,
  });
  const p3 = createPlayer({
    name: 'Gamma',
    isAI: false,
    colorIndex: 2,
    startingCapital: 8_000_000,
  });
  p2.isReady = true;
  p3.isReady = true;
  match.players.push(p2, p3);
  assert.ok(startMatch(match, p1.id).ok, 'Host must be able to start match');

  const propTiles = match.tiles.filter((t) => t.tileType === 'property');
  assert.ok(propTiles.length >= 30, 'Expected sufficient property tiles on 60-tile board');

  const tpl0 = BUSINESS_TEMPLATES[0].id;
  const tpl1 = BUSINESS_TEMPLATES[1].id;
  const tpl2 = BUSINESS_TEMPLATES[2].id;
  const tpl3 = BUSINESS_TEMPLATES[3].id;

  // Give p1, p2, p3 owned properties & businesses -> automatically synchronizes corporate entities
  p1.position = propTiles[0].index;
  assert.ok(buyProperty(match, p1.id, propTiles[0].index).ok);
  assert.ok(buildBusiness(match, p1.id, propTiles[0].index, tpl0).ok);

  p2.position = propTiles[1].index;
  assert.ok(buyProperty(match, p2.id, propTiles[1].index).ok);
  assert.ok(buildBusiness(match, p2.id, propTiles[1].index, tpl1).ok);

  p2.position = propTiles[2].index;
  assert.ok(buyProperty(match, p2.id, propTiles[2].index).ok);
  assert.ok(buildBusiness(match, p2.id, propTiles[2].index, tpl2).ok);

  p3.position = propTiles[3].index;
  assert.ok(buyProperty(match, p3.id, propTiles[3].index).ok);
  assert.ok(buildBusiness(match, p3.id, propTiles[3].index, tpl3).ok);

  syncCorporateEntities(match);
  return { match, p1, p2, p3, propTiles };
}

function runTests() {
  // =========================================================================
  // 1. MEGA BUSINESS CITY MAP — 60 TILES, 39 UNIQUE DEEDS & ALL 8 DISTRICTS MAPPED
  // =========================================================================
  const mapMatch = createMatchState({ hostName: 'Architect' });
  assert.equal(mapMatch.tiles.length, 60, 'New professional board must contain exactly 60 tiles');
  assert.equal(MEGA_CITY_DISTRICT_ORDER.length, 8, 'Mega Business City must define exactly 8 districts');

  const districtCoverage = new Map<string, number>();
  const categoryCoverage = new Set<string>();
  const deedSet = new Set<string>();
  mapMatch.tiles.forEach((tile, idx) => {
    assert.equal(tile.id, `tile_${String(idx).padStart(2, '0')}`, `Tile ID ${tile.id} must remain sequential`);
    const dist = getTileCityDistrict(tile);
    assert.ok(MEGA_CITY_DISTRICTS[dist], `Tile ${tile.id} must map to a valid Mega City district`);
    districtCoverage.set(dist, (districtCoverage.get(dist) || 0) + 1);
    if (tile.tileType === 'property') {
      assert.ok(tile.deedNumber, `Property tile ${tile.id} must have a Deed Number`);
      assert.ok(!deedSet.has(tile.deedNumber!), `Duplicate Deed Number detected: ${tile.deedNumber}`);
      deedSet.add(tile.deedNumber!);
      if (tile.propertyCategory) categoryCoverage.add(tile.propertyCategory);
    }
  });

  assert.equal(categoryCoverage.size, 8, 'All 8 property categories must be represented across the 60 tiles');
  for (const distId of MEGA_CITY_DISTRICT_ORDER) {
    assert.ok((districtCoverage.get(distId) || 0) >= 1, `District ${distId} must contain at least 1 board tile`);
  }

  // =========================================================================
  // 2. MAP FILTER LOGIC CONSISTENCY
  // =========================================================================
  const { match, p1, p2, p3, propTiles } = setupThreePlayerCorporateMatch();
  assert.equal(doesTileMatchMapFilter(match, propTiles[0], 'all', p1.id), true);
  assert.equal(doesTileMatchMapFilter(match, propTiles[0], 'my_properties', p1.id), true);
  assert.equal(doesTileMatchMapFilter(match, propTiles[1], 'my_properties', p1.id), false);
  assert.equal(doesTileMatchMapFilter(match, propTiles[1], 'competitor_properties', p1.id), true);
  assert.equal(doesTileMatchMapFilter(match, propTiles[5], 'available_properties', p1.id), true);
  assert.equal(doesTileMatchMapFilter(match, propTiles[1], 'companies', p1.id), true);
  assert.equal(doesTileMatchMapFilter(match, propTiles[1], 'takeover_targets', p1.id), true);
  assert.equal(doesTileMatchMapFilter(match, propTiles[0], 'takeover_targets', p1.id), false);

  const dist0 = getTileCityDistrict(propTiles[0]);
  assert.equal(doesTileMatchMapFilter(match, propTiles[0], `district:${dist0}`, p1.id), true);

  // =========================================================================
  // 3. CORPORATE SYNC, INVARIANTS, CONFIGURABLE THRESHOLDS & VALUATION
  // =========================================================================
  assert.equal(match.corporations!.length, 4, 'Four businesses should synchronize into 4 corporate entities');
  for (const corp of match.corporations!) {
    enforceShareInvariant(corp);
    const sum = Object.values(corp.shareholders).reduce((a, b) => a + b, 0) + corp.availableMarketShares;
    assert.equal(sum, corp.totalShares, 'Share invariant sum(shareholders) + float === totalShares must hold');
  }

  const p2Corp1 = match.corporations!.find((c) => c.ownerId === p2.id && c.tileIndex === propTiles[1].index)!;
  const p2Corp2 = match.corporations!.find((c) => c.ownerId === p2.id && c.tileIndex === propTiles[2].index)!;
  const p3Corp = match.corporations!.find((c) => c.ownerId === p3.id)!;

  // Verify configurable thresholds work dynamically
  match.rules.takeoverThresholds = {
    ...DEFAULT_SHAREHOLDING_THRESHOLDS,
    minorityMaxPct: 24.99,
    significantMinPct: 25,
    controlMinPct: 51,
    strongControlMinPct: 75,
    fullOwnershipPct: 100,
  };
  const cfgThresholds = getTakeoverThresholds(match);
  assert.equal(getControlTier(0, cfgThresholds), 'none');
  assert.equal(getControlTier(12, cfgThresholds), 'minority');
  assert.equal(getControlTier(30, cfgThresholds), 'significant');
  assert.equal(getControlTier(55, cfgThresholds), 'controlling');
  assert.equal(getControlTier(80, cfgThresholds), 'strong_controlling');
  assert.equal(getControlTier(100, cfgThresholds), 'full_ownership');

  const val = calculateCompanyValuation(match, p2Corp1, undefined, p1.id, 0.5);
  assert.ok(val.fairValue > 0, 'Fair value must be positive');
  assert.ok(val.netAssetValue > 0 && val.growthPremium > 0 && val.lboLoanAmount > 0 && val.strategicValue >= 0, 'Valuation breakdown components must be valid');

  // =========================================================================
  // 4. FRIENDLY ACQUISITION (OFFER -> COUNTEROFFER -> ACCEPT + IDEMPOTENCY)
  // =========================================================================
  const p1CashBeforeOffer = p1.cash;
  const p2CashBeforeOffer = p2.cash;
  const initialOfferPrice = Math.round(val.fairValue * 1.1);
  const offerRes = submitFriendlyOffer(match, p1.id, p2Corp1.id, initialOfferPrice, {
    message: 'Friendly strategic offer',
    idempotencyKey: 'friendly-offer-key-1',
  });
  assert.ok(offerRes.ok, `Friendly offer failed: ${offerRes.error}`);
  const activeOffer = (match.takeoverOffers || []).find(
    (o) => o.companyId === p2Corp1.id && o.buyerId === p1.id && o.status === 'pending'
  )!;
  assert.ok(activeOffer, 'Pending takeover offer must be persisted in state');

  // Idempotency duplicate protection
  const dupOffer = submitFriendlyOffer(match, p1.id, p2Corp1.id, initialOfferPrice, {
    idempotencyKey: 'friendly-offer-key-1',
  });
  assert.equal(dupOffer.ok, false, 'Duplicate idempotency key must be rejected');

  // Unauthorized third party cannot accept p2's offer
  const unauthResp = respondFriendlyOffer(match, p3.id, activeOffer.id, 'accept');
  assert.equal(unauthResp.ok, false, 'Unauthorized player must not respond to another player offer');

  // Seller counters with higher amount
  const counterAmount = Math.round(val.fairValue * 1.25);
  const counterRes = respondFriendlyOffer(match, p2.id, activeOffer.id, 'counteroffer', counterAmount);
  assert.ok(counterRes.ok, `Counteroffer failed: ${counterRes.error}`);
  assert.equal(activeOffer.status, 'countered');

  // Buyer accepts counteroffer -> atomic transfer of cash, shares, business & tile ownership
  const acceptRes = respondFriendlyOffer(match, p1.id, activeOffer.id, 'accept_counter');
  assert.ok(acceptRes.ok, `Accept counter failed: ${acceptRes.error}`);
  assert.equal(p2Corp1.ownerId, p1.id, 'Company owner must transfer to buyer');
  assert.ok(getShareholdingPct(p2Corp1, p1.id) >= 51, 'Buyer should hold controlling shares after friendly takeover');
  assert.equal(p1.cash, p1CashBeforeOffer - counterAmount, 'Buyer cash must decrease by exact agreed amount');
  assert.equal(p2.cash, p2CashBeforeOffer + counterAmount, 'Seller cash must increase by exact agreed amount');
  assert.equal(match.tiles[p2Corp1.tileIndex].ownerId, p1.id, 'Underlying tile ownership must transfer atomically');
  assert.ok(match.lastTakeoverEvent?.companyId === p2Corp1.id, 'Takeover cinematic event must be recorded');
  assert.ok((match.takeoverHistory || []).length >= 1, 'Takeover transaction history must be logged');

  // =========================================================================
  // 5. HOSTILE TAKEOVER + POISON PILL DEFENSE + AUTOMATIC CONTROL TRANSFER
  // =========================================================================
  // Activate Poison Pill defense on p2Corp2
  const defenseRes = activateTakeoverDefense(match, p2.id, p2Corp2.id);
  assert.ok(defenseRes.ok, `Poison Pill activation failed: ${defenseRes.error}`);
  assert.ok(p2Corp2.defenseShieldUntilRound >= match.round, 'Poison pill protection round must be set');

  // Hostile tender while Poison Pill is active must be blocked
  const blockedHostile = buyCorporateShares(match, p1.id, p2Corp2.id, 6_000, {
    allowHostileTender: true,
  });
  assert.equal(blockedHostile.ok, false, 'Poison Pill must block hostile tender buyouts');

  // Expire Poison Pill and execute hostile share acquisition crossing 51% control threshold
  p2Corp2.defenseShieldUntilRound = 0;
  const hostileBuy = buyCorporateShares(match, p1.id, p2Corp2.id, 6_000, {
    allowHostileTender: true,
    idempotencyKey: 'hostile-tender-1',
  });
  assert.ok(hostileBuy.ok, `Hostile takeover failed: ${hostileBuy.error}`);
  assert.equal(p2Corp2.ownerId, p1.id, 'Crossing 51% threshold must automatically transfer control');
  assert.ok(getShareholdingPct(p2Corp2, p1.id) >= 51, 'Buyer must hold >=51% shares');
  enforceShareInvariant(p2Corp2);

  // Minority/partial share sell works cleanly
  const sellRes = sellCorporateShares(match, p1.id, p2Corp2.id, 200);
  assert.ok(sellRes.ok, `Share sale failed: ${sellRes.error}`);
  enforceShareInvariant(p2Corp2);

  // =========================================================================
  // 6. LEVERAGED BUYOUT (LBO) WITH ACQUISITION LOAN & CREDIT CAPACITY CHECK
  // =========================================================================
  const p3Val = calculateCompanyValuation(match, p3Corp);
  const p1LoansBefore = p1.loans.length;
  const rejectedLbo = executeLeveragedBuyout(
    match,
    p1.id,
    p3Corp.id,
    Math.round(p3Val.fairValue * 1.15),
    0.55,
    'lbo-deal-too-low'
  );
  assert.equal(rejectedLbo.ok, false, 'Under-premium LBO offer must be rejected');

  const lboRes = executeLeveragedBuyout(
    match,
    p1.id,
    p3Corp.id,
    Math.round(p3Val.fairValue * 1.25),
    0.55,
    'lbo-deal-1'
  );
  assert.ok(lboRes.ok, `LBO execution failed: ${lboRes.error}`);
  assert.equal(p3Corp.ownerId, p1.id, 'LBO must transfer company control to acquirer');
  assert.equal(p1.loans.length, p1LoansBefore + 1, 'LBO must create a real acquisition loan in player liabilities');
  assert.ok(p3Corp.outstandingLoans > 0, 'LBO should record acquisition debt burden on the acquired company');

  // =========================================================================
  // 7. COMPETITIVE TAKEOVER BIDDING ARENA
  // =========================================================================
  p3.position = propTiles[4].index;
  assert.ok(buyProperty(match, p3.id, propTiles[4].index).ok);
  assert.ok(buildBusiness(match, p3.id, propTiles[4].index, BUSINESS_TEMPLATES[4].id).ok);
  syncCorporateEntities(match);
  const auctionCorp = match.corporations!.find((c) => c.ownerId === p3.id)!;

  const startAuc = startTakeoverAuction(match, p3.id, auctionCorp.id);
  assert.ok(startAuc.ok, `Start takeover auction failed: ${startAuc.error}`);
  assert.equal(match.activeTakeoverAuction?.status, 'active');
  assert.equal(doesTileMatchMapFilter(match, match.tiles[auctionCorp.tileIndex], 'auctions', p1.id), true);

  const bid1 = placeTakeoverAuctionBid(match, p1.id, match.activeTakeoverAuction!.currentBid + 50_000, 0);
  assert.ok(bid1.ok, `First takeover bid failed: ${bid1.error}`);

  const bid2 = placeTakeoverAuctionBid(match, p2.id, match.activeTakeoverAuction!.currentBid + 80_000, 0);
  assert.ok(bid2.ok, `Second takeover bid failed: ${bid2.error}`);

  const settleAuc = settleTakeoverAuction(match);
  assert.ok(settleAuc.ok, `Settle takeover auction failed: ${settleAuc.error}`);
  assert.equal(auctionCorp.ownerId, p2.id, 'Highest bidder must win control of the auctioned corporation');

  // =========================================================================
  // 8. POST-ACQUISITION CORPORATE MANAGEMENT (ALL MAJOR OPERATIONS + RBAC)
  // =========================================================================
  // Non-controlling player cannot manage p1's corporation
  const unauthMgmt = manageControlledCompany(match, p3.id, p2Corp1.id, 'rename_rebrand', {
    newName: 'Hacked Corp',
  });
  assert.equal(unauthMgmt.ok, false, 'Non-controlling player must be blocked from corporate management');

  assert.ok(
    manageControlledCompany(match, p1.id, p2Corp1.id, 'appoint_manager', { managerName: 'คุณวิชัย CEO' }).ok
  );
  assert.ok(
    manageControlledCompany(match, p1.id, p2Corp1.id, 'rename_rebrand', { newName: 'Alpha Apex Holdings' }).ok
  );
  assert.equal(p2Corp1.name, 'Alpha Apex Holdings');
  assert.ok(manageControlledCompany(match, p1.id, p2Corp1.id, 'set_strategy', { strategy: 'aggressive_growth' }).ok);
  assert.ok(manageControlledCompany(match, p1.id, p2Corp1.id, 'expand_branch').ok);
  assert.ok(p2Corp1.branches >= 2, 'Branch expansion must increase branch count');
  assert.ok(manageControlledCompany(match, p1.id, p2Corp1.id, 'invest_facility').ok);
  assert.ok(manageControlledCompany(match, p1.id, p2Corp1.id, 'adjust_budget', { budgetMultiplier: 1.15 }).ok);
  assert.ok(manageControlledCompany(match, p1.id, p2Corp1.id, 'set_dividend', { dividendRatio: 0.4 }).ok);
  assert.ok(manageControlledCompany(match, p1.id, p2Corp1.id, 'issue_shares', { shareCount: 500 }).ok);
  assert.ok(manageControlledCompany(match, p1.id, p2Corp1.id, 'buyback_shares', { shareCount: 250 }).ok);
  assert.ok(manageControlledCompany(match, p1.id, p2Corp1.id, 'sell_branch').ok);
  assert.ok(manageControlledCompany(match, p1.id, p3Corp.id, 'restructure_debt', { debtPayAmount: 100_000 }).ok);

  // Merger governance guard: <75% supermajority must be rejected
  const blockedMerge = manageControlledCompany(match, p1.id, p2Corp1.id, 'merge_company', {
    mergeTargetCompanyId: p2Corp2.id,
  });
  assert.equal(blockedMerge.ok, false, 'Merger without >=75% supermajority on target must be rejected');

  // Consolidate open-market float on both companies to reach >=75% supermajority control
  assert.ok(buyCorporateShares(match, p1.id, p2Corp1.id, 3_000).ok);
  assert.ok(buyCorporateShares(match, p1.id, p3Corp.id, 3_000).ok);

  // Merge p3Corp (>=75% strong control) into p2Corp1 (>=75% strong control)
  const branchesBeforeMerge = p2Corp1.branches;
  const mergeRes = manageControlledCompany(match, p1.id, p2Corp1.id, 'merge_company', {
    mergeTargetCompanyId: p3Corp.id,
  });
  assert.ok(mergeRes.ok, `Supermajority corporate merger failed: ${mergeRes.error}`);
  assert.ok(p2Corp1.branches > branchesBeforeMerge, 'Corporate merger must consolidate branches');

  // =========================================================================
  // 9. ROUND ROLLOVER DIVIDENDS, EMPIRE HISTORY & LEGACY SAVE MIGRATION
  // =========================================================================
  for (let i = 0; i < match.players.length; i++) {
    match.turnPhase = 'awaiting_action';
    endTurn(match, match.players[match.turnIndex].id);
  }
  const p1History = (match.empireHistory || {})[p1.id] || [];
  assert.ok(p1History.length >= 2, 'Empire history snapshots must accumulate across rounds');

  // Legacy save compatibility (old snapshot missing corporations/empireHistory/takeoverOffers)
  const legacySnapshot = JSON.parse(JSON.stringify(match));
  delete legacySnapshot.corporations;
  delete legacySnapshot.takeoverOffers;
  delete legacySnapshot.takeoverHistory;
  delete legacySnapshot.empireHistory;
  const restored = sanitizeStateForRestore(legacySnapshot);
  assert.ok(
    Array.isArray(restored.corporations) && restored.corporations.length > 0,
    'Legacy save migration must synthesize corporations from businesses'
  );
  assert.ok(
    restored.empireHistory && Object.keys(restored.empireHistory).length > 0,
    'Legacy save migration must initialize empire history'
  );

  // =========================================================================
  // 10. BUSINESS INTELLIGENCE, PRIVACY BOUNDARIES & STRATEGIC RECOMMENDATIONS
  // =========================================================================
  const overview = computeEmpireOverview(match, p1.id);
  assert.equal(overview.availableCash, p1.cash, 'Empire Overview availableCash must match server balance');
  assert.equal(overview.netWorth, p1.netWorth, 'Empire Overview netWorth must match server net worth');
  assert.ok(overview.corporateHoldingsCount >= 2, 'Empire Overview must reflect controlled corporations');

  const health = computeFinancialHealth(match, p1.id);
  assert.ok(['low', 'moderate', 'elevated', 'critical'].includes(health.riskRating));

  const assets = computeAssetPerformance(match, p1.id);
  assert.ok(assets.length >= 2, 'Asset ROI table must cover owned properties');

  const bizPerf = computeBusinessPerformance(match, p1.id);
  assert.ok(bizPerf.length >= 2, 'Business P&L table must cover owned businesses');

  // Multiplayer privacy check: competitor intelligence MUST NOT expose private cash or loan objects
  const competitors = computeCompetitorIntelligence(match, p1.id);
  assert.equal(competitors.length, 2, 'Should report 2 competitors excluding viewer');
  for (const comp of competitors) {
    assert.equal('cash' in comp, false, 'Competitor intelligence must NEVER leak private cash balance');
    assert.equal('loans' in comp, false, 'Competitor intelligence must NEVER leak private loan records');
    assert.equal('depositBalance' in comp, false, 'Competitor intelligence must NEVER leak private deposits');
  }

  const market = computeMarketIntelligence(match);
  assert.equal(market.districtAvgValues.length, 8, 'Market intelligence must benchmark all 8 city districts');

  const recs = generateStrategicRecommendations(match, p1.id);
  assert.ok(recs.length >= 1, 'Recommendation engine must produce actionable recommendations');
  for (const rec of recs) {
    assert.ok(rec.supportingMetrics.length >= 1, 'Every recommendation must include supporting figures');
    assert.ok(rec.dataBasisTh.length > 0 && rec.dataBasisEn.length > 0, 'Every recommendation must cite real data provenance without fabricated probabilities');
  }

  console.log('✅ ALL CORPORATE TAKEOVER, 8-DISTRICT MEGA CITY & BI ENGINE TESTS PASSED!');
}

runTests();
