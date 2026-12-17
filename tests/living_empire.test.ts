import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { EmpireDatabaseEngine } from '../src/server/services/EmpireDatabaseService.ts';

function runTests() {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'living-empire-test-'));
  try {
    const engine = new EmpireDatabaseEngine(tmpDir);
    const ownerId = 'tycoon_test_owner_01';

    // 1. Initialize Empire & Verify Starting Treasury
    const initial = engine.getFullSnapshot(ownerId, 'เจ้าสัวทดสอบ');
    assert.equal(initial.player.player_id, ownerId);
    assert.equal(initial.player.treasury_cash, 25_000_000);
    assert.equal(initial.persistent_assets.length, 0);
    assert.equal(initial.achievements.length, 7);

    // 2. Server-Authoritative Anti-Tampering Check (forged price must be rejected)
    const tampered = engine.purchaseAsset({
      ownerId,
      catalogId: 'house_modern_villa',
      quantity: 1,
      clientSuppliedPrice: 1,
      idempotencyKey: 'tamper_attempt_01',
    });
    assert.equal(tampered.ok, false, 'Forged lower price must be rejected by server');
    assert.equal(engine.getFullSnapshot(ownerId).player.treasury_cash, 25_000_000);

    // 3. Purchase multiple persistent asset types (House, Hotel, Company, Stock, Bond, Luxury)
    const buyHouse = engine.purchaseAsset({
      ownerId,
      catalogId: 'house_modern_villa',
      quantity: 1,
      idempotencyKey: 'buy_house_001',
    });
    assert.equal(buyHouse.ok, true);
    assert.ok(buyHouse.asset);

    // 4. Duplicate Transaction Prevention (same idempotencyKey must fail cleanly without double charge)
    const dupHouse = engine.purchaseAsset({
      ownerId,
      catalogId: 'house_modern_villa',
      quantity: 1,
      idempotencyKey: 'buy_house_001',
    });
    assert.equal(dupHouse.ok, false);
    assert.equal(dupHouse.duplicate, true);
    assert.equal(engine.getFullSnapshot(ownerId).persistent_assets.length, 1);

    const buyHotel = engine.purchaseAsset({
      ownerId,
      catalogId: 'hotel_horizon_boutique',
      quantity: 1,
      idempotencyKey: 'buy_hotel_001',
    });
    assert.equal(buyHotel.ok, true);

    const buyCompany = engine.purchaseAsset({
      ownerId,
      catalogId: 'company_quantum_tech',
      quantity: 1,
      idempotencyKey: 'buy_comp_001',
    });
    assert.equal(buyCompany.ok, true);

    const buyStock = engine.purchaseAsset({
      ownerId,
      catalogId: 'stock_neo_tech_index',
      quantity: 1,
      idempotencyKey: 'buy_stock_001',
    });
    assert.equal(buyStock.ok, true);

    const buyBond = engine.purchaseAsset({
      ownerId,
      catalogId: 'bond_sovereign_aaa',
      quantity: 1,
      idempotencyKey: 'buy_bond_001',
    });
    assert.equal(buyBond.ok, true);

    const buyLuxury = engine.purchaseAsset({
      ownerId,
      catalogId: 'luxury_hypercar_vault',
      quantity: 1,
      idempotencyKey: 'buy_lux_001',
    });
    assert.equal(buyLuxury.ok, true);

    // 5. Upgrade House Lv.1 -> Lv.2 and verify valuation, income & 3D city instance sync
    const houseId = buyHouse.asset!.asset_id;
    const beforeVal = buyHouse.asset!.current_value;
    const beforeInc = buyHouse.asset!.income;
    const upg = engine.upgradeAsset({
      ownerId,
      assetId: houseId,
      idempotencyKey: 'upg_house_001',
    });
    assert.equal(upg.ok, true);
    assert.equal(upg.asset!.asset_level, 2);
    assert.ok(upg.asset!.current_value > beforeVal);
    assert.ok(upg.asset!.income > beforeInc);
    const cityHouse = upg.snapshot!.city_visual_instances.find((c) => c.asset_id === houseId);
    assert.equal(cityHouse?.asset_level, 2);

    // 6. Create Subsidiary under Parent Company
    const parentBiz = upg.snapshot!.businesses[0];
    assert.ok(parentBiz);
    const subRes = engine.createSubsidiary({
      ownerId,
      parentBusinessId: parentBiz.business_id,
      nameTh: 'ควอนตัม ฟินเทค จำกัด',
      sector: 'FinTech',
      ownershipPct: 85,
      idempotencyKey: 'sub_create_001',
    });
    assert.equal(subRes.ok, true);
    assert.equal(subRes.business?.parent_business_id, parentBiz.business_id);

    // 7. Collect Net Yield (Rent + Business Profit + Dividends - Expenses)
    const cashBeforeYield = subRes.snapshot!.player.treasury_cash;
    const yieldRes = engine.collectEmpireYield({
      ownerId,
      idempotencyKey: 'yield_cycle_001',
    });
    assert.equal(yieldRes.ok, true);
    assert.ok((yieldRes.yield_amount ?? 0) > 0);
    assert.equal(
      yieldRes.snapshot!.player.treasury_cash,
      cashBeforeYield + (yieldRes.yield_amount ?? 0)
    );

    const countBeforeNewSession = yieldRes.snapshot!.persistent_assets.length;
    assert.equal(countBeforeNewSession, 7, '6 purchased assets + 1 subsidiary company = 7 persistent assets');

    // 8. CRITICAL TEST: Start Brand-New Game Session -> Reload DB from Disk -> Prove 100% Persistence
    const newSession = engine.startNewGameSession({
      ownerId,
      roomCode: 'NEWROUND01',
      matchName: 'เกมเศรษฐีรอบใหม่ทดสอบ',
    });
    assert.equal(newSession.ok, true);
    assert.equal(newSession.session?.persistent_assets_preserved_count, countBeforeNewSession);

    // Simulate full server restart / cold reload from disk
    const reloadedEngine = new EmpireDatabaseEngine(tmpDir);
    const afterReload = reloadedEngine.getFullSnapshot(ownerId);

    assert.equal(afterReload.persistent_assets.length, countBeforeNewSession);
    assert.equal(afterReload.city_visual_instances.length, countBeforeNewSession);
    assert.equal(afterReload.businesses.length, 2);
    assert.equal(afterReload.property_ownership.length, 2);
    assert.equal(afterReload.investment_portfolios.length, 2);
    assert.equal(afterReload.game_sessions.length, 1);

    // Verify permanent Billionaire Journey achievements unlocked & persisted
    const unlockedKeys = new Set(
      afterReload.achievements.filter((a) => a.unlocked).map((a) => a.milestone_key)
    );
    assert.ok(unlockedKeys.has('first_property'), 'first_property must unlock');
    assert.ok(unlockedKeys.has('first_business'), 'first_business must unlock');
    assert.ok(unlockedKeys.has('first_million'), 'first_million must unlock');
    assert.ok(unlockedKeys.has('first_hotel'), 'first_hotel must unlock');

    // 9. Export & Restore Backup Recovery Test
    const backup = reloadedEngine.exportBackup(ownerId);
    const restoreRes = reloadedEngine.restoreBackup(ownerId, backup);
    assert.equal(restoreRes.ok, true);
    assert.equal(restoreRes.snapshot!.persistent_assets.length, countBeforeNewSession);

    console.log('ALL LIVING TYCOON CITY PERSISTENT EMPIRE TESTS PASSED (9/9 assertions suites)');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

runTests();
