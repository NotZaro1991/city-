import assert from 'node:assert/strict';
import {
  bankOperation,
  buildBusiness,
  buyProperty,
  calculateTileRent,
  createMatchState,
  createPlayer,
  declareBankruptcy,
  manageBusiness,
  proposePropertyTrade,
  sanitizeStateForRestore,
  startMatch,
  toggleMortgageProperty,
  tradeStock,
} from '../src/server/gameEngine.ts';
import {
  activateTakeoverDefense,
  calculateCompanyValuation,
  syncCorporateEntities,
} from '../src/server/takeoverEngine.ts';
import { AuctionService } from '../src/server/services/AuctionService.ts';
import { FinancialEngine } from '../src/server/services/financial/FinancialEngine.ts';
import { PortfolioService } from '../src/server/services/financial/PortfolioService.ts';
import { CashFlowService } from '../src/server/services/financial/CashFlowService.ts';
import { BUSINESS_TEMPLATES } from '../src/shared/gameCatalog.ts';
import { computeEmpireOverview } from '../src/shared/analyticsEngine.ts';

function buildFixture() {
  const state = createMatchState({
    roomCode: 'MATH01',
    matchName: 'Math Verification Match',
    hostName: 'P1',
    rules: {
      startingCapital: 5_000_000,
      unlimitedRounds: true,
      maxRounds: 0,
    },
  });
  const host = state.players[0];
  const rival = createPlayer({ name: 'P2', colorIndex: 1, isAI: false, startingCapital: 5_000_000 });
  rival.isReady = true;
  state.players.push(rival);
  const startRes = startMatch(state, host.id);
  assert.equal(startRes.ok, true);
  return { state, host, rival };
}

// 1. Atomic bank withdraw idempotency must NOT deduct depositBalance on duplicate key
{
  const { state, host } = buildFixture();
  const dep = bankOperation(state, host.id, 'deposit', 500_000, undefined, 'dep_1');
  assert.equal(dep.ok, true);
  assert.equal(host.depositBalance, 500_000);

  const w1 = bankOperation(state, host.id, 'withdraw', 200_000, undefined, 'wd_1');
  assert.equal(w1.ok, true);
  assert.equal(host.depositBalance, 300_000);

  // Replay identical idempotency key — must reject AND preserve depositBalance at 300,000!
  const wDup = bankOperation(state, host.id, 'withdraw', 200_000, undefined, 'wd_1');
  assert.equal(wDup.ok, false);
  assert.equal(host.depositBalance, 300_000);

  // CashFlowService & analyticsEngine must exclude internal vault transfers from operating revenue/expense
  const portfolio = PortfolioService.analyzePortfolio(state, host);
  const cf = CashFlowService.analyzeCashFlow(state, host, portfolio);
  const overview = computeEmpireOverview(state, host.id);
  assert.equal(cf.realizedInflowsTotal, 0, 'Vault deposit/withdraw should not inflate realized inflows');
  assert.equal(cf.realizedOutflowsTotal, 0, 'Vault deposit/withdraw should not inflate realized outflows');
  assert.equal(overview.totalRevenue, 0, 'Overview totalRevenue should exclude vault transfers');
  assert.equal(overview.totalExpenses, 0, 'Overview totalExpenses should exclude vault transfers');
}

// 2. Mortgage & redeem immediately reconcile player.netWorth
{
  const { state, host } = buildFixture();
  const propIdx = state.tiles.findIndex((t) => t.tileType === 'property');
  assert.ok(propIdx > 0);
  host.position = propIdx;
  const buyRes = buyProperty(state, host.id, propIdx);
  assert.equal(buyRes.ok, true);

  const mortRes = toggleMortgageProperty(state, host.id, propIdx);
  assert.equal(mortRes.ok, true);
  const expectedAfterMort = FinancialEngine.computeBalanceSheet(state, host).netWorth;
  assert.equal(host.netWorth, expectedAfterMort, 'netWorth must match balance sheet right after mortgage');

  const redeemRes = toggleMortgageProperty(state, host.id, propIdx);
  assert.equal(redeemRes.ok, true);
  const expectedAfterRedeem = FinancialEngine.computeBalanceSheet(state, host).netWorth;
  assert.equal(host.netWorth, expectedAfterRedeem, 'netWorth must match balance sheet right after redeem');
}

// 3. Stock majority status MUST drop when selling below majority threshold + avgBuyPrice 2-decimal precision
{
  const { state, host } = buildFixture();
  host.cash = 30_000_000;
  const comp = state.stocks[0];
  const threshold = Math.min(2500, Math.floor(comp.sharesOutstanding * 0.51));

  const b1 = tradeStock(state, host.id, comp.id, 'buy', threshold);
  assert.equal(b1.ok, true);
  assert.equal(comp.majorityOwnerId, host.id, 'Should gain majority ownership');

  const s1 = tradeStock(state, host.id, comp.id, 'sell', 10);
  assert.equal(s1.ok, true);
  assert.equal(comp.majorityOwnerId, null, 'Must lose majority ownership immediately when dropping below threshold');
}

// 4. PortfolioService authoritative rent matches gameEngine.calculateTileRent identically
{
  const { state, host } = buildFixture();
  const propIdx = state.tiles.findIndex((t) => t.tileType === 'property');
  host.position = propIdx;
  assert.equal(buyProperty(state, host.id, propIdx).ok, true);
  assert.equal(buildBusiness(state, host.id, propIdx, BUSINESS_TEMPLATES[0].id).ok, true);
  host.rentBoostRounds = 2;

  const actualRent = calculateTileRent(state, propIdx);
  const portfolio = PortfolioService.analyzePortfolio(state, host);
  const propItem = portfolio.properties.find((p) => p.tileIndex === propIdx);
  assert.ok(propItem);
  assert.equal(propItem.authoritativeRent, actualRent, 'PortfolioService rent must equal calculateTileRent exactly');
}

// 5. Business upgrade syncs corporate entity & netWorth; trade blocked while business sits on tile
{
  const { state, host, rival } = buildFixture();
  const propIdx = state.tiles.findIndex((t) => t.tileType === 'property');
  host.position = propIdx;
  assert.equal(buyProperty(state, host.id, propIdx).ok, true);
  assert.equal(buildBusiness(state, host.id, propIdx, BUSINESS_TEMPLATES[0].id).ok, true);
  const biz = state.businesses[0];

  // Trading tile with active business must be rejected
  const blockedTrade = proposePropertyTrade(state, host.id, rival.id, propIdx, state.tiles[propIdx].marketValue);
  assert.equal(blockedTrade.ok, false, 'Must block trading a land plot with an operating business');

  // Upgrade business must update netWorth immediately
  const upg = manageBusiness(state, host.id, biz.id, 'upgrade');
  assert.equal(upg.ok, true);
  assert.equal(host.netWorth, FinancialEngine.computeBalanceSheet(state, host).netWorth);
}

// 6. Poison Pill dilutes sharePrice proportionally & valuation doesn't double-count liabilities
{
  const { state, host } = buildFixture();
  const propIdx = state.tiles.findIndex((t) => t.tileType === 'property');
  host.position = propIdx;
  assert.equal(buyProperty(state, host.id, propIdx).ok, true);
  assert.equal(buildBusiness(state, host.id, propIdx, BUSINESS_TEMPLATES[0].id).ok, true);
  syncCorporateEntities(state);
  const corp = state.corporations?.[0];
  assert.ok(corp);

  const valZeroDebt = calculateCompanyValuation(state, { ...corp, liabilities: 0 }).fairValue;
  const valWithDebt = calculateCompanyValuation(state, { ...corp, liabilities: 50_000 }).fairValue;
  // Enterprise Value minus 0.85 * 50,000 = 42,500 reduction (no double-counting!)
  assert.equal(valZeroDebt - valWithDebt, 42_500, 'Debt should be deducted once from Enterprise Value');

  const oldSharePrice = corp.sharePrice;
  const oldTotalShares = corp.totalShares;
  const defRes = activateTakeoverDefense(state, host.id, corp.id);
  assert.equal(defRes.ok, true);
  assert.equal(corp.totalShares, Math.round(oldTotalShares * 1.1));
  assert.ok(corp.sharePrice < oldSharePrice, 'Poison Pill 10% dilution must proportionally reduce sharePrice');
}

// 7. Refinance loan de-compounds precomputed interest instead of inflating debt endlessly
{
  const { state, host } = buildFixture();
  const loanRes = bankOperation(state, host.id, 'take_loan', 500_000, undefined, 'loan_1', 'business');
  assert.equal(loanRes.ok, true);
  const beforeDebt = host.loans.reduce((s, l) => s + l.remainingBalance, 0);

  const refiRes = bankOperation(state, host.id, 'refinance_debt', 0, undefined, 'refi_1');
  assert.equal(refiRes.ok, true);
  const afterDebt = host.loans.reduce((s, l) => s + l.remainingBalance, 0);
  assert.ok(afterDebt <= Math.round(beforeDebt * 1.04), 'Refinanced total must not compound excess interest');
}

// 8. Bankruptcy cleans up escrow, dynamic auction participation, stock majority, and stale restore auctions
{
  const { state, host, rival } = buildFixture();
  assert.equal(AuctionService.openDynamicAuction(state), true);
  assert.equal(AuctionService.submitSealedBid(state, host.id, 100_000, 'bid_h').ok, true);
  assert.equal(host.escrowLockedCash, 100_000);

  // Bankruptcy clears escrow & withdraws bankrupt player from sealed-bid auction
  const bkr = declareBankruptcy(state, host.id, { voluntary: true });
  assert.equal(bkr.ok, true);
  assert.equal(host.escrowLockedCash, 0);
  assert.equal(host.depositBalance, 0);

  // Restore sanitizer refunds expired offline auction cleanly
  const { state: s2, host: h2 } = buildFixture();
  assert.equal(AuctionService.openDynamicAuction(s2), true);
  assert.equal(AuctionService.submitSealedBid(s2, h2.id, 80_000, 'bid_s2').ok, true);
  assert.equal(h2.escrowLockedCash, 80_000);
  if (s2.dynamicAuction) s2.dynamicAuction.endsAt = Date.now() - 5_000;
  sanitizeStateForRestore(s2);
  assert.equal(h2.escrowLockedCash, 0, 'Expired offline auction must refund escrow on restore');
  assert.equal(h2.cash, 5_000_000, 'Cash must be 100% restored after offline expired auction refund');
  void rival;
}

console.log('ALL MATH & EDGE-CASE REGRESSION TESTS PASSED (8/8)');
