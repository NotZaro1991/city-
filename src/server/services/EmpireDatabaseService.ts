import fs from 'node:fs';
import path from 'node:path';
import { v4 as uuidv4 } from 'uuid';
import {
  ACHIEVEMENT_DEFINITIONS,
  CATALOG_BY_ID,
  CITY_DISTRICTS,
  computeLevelIncomeMultiplier,
  computeLevelValueMultiplier,
  computeUpgradeCost,
} from '../../shared/empireCatalog.js';
import type {
  CityDistrictId,
  CityVisualInstanceRecord,
  EmpireAchievementRecord,
  EmpireBackupPayload,
  EmpireBusinessRecord,
  EmpireFullSnapshot,
  EmpirePlayerRecord,
  EmpireValuationSnapshot,
  FinancialTransactionRecord,
  GameSessionLinkRecord,
  InvestmentPortfolioRecord,
  PersistentAssetRecord,
  PropertyOwnershipRecord,
} from '../../shared/empireTypes.js';

interface EmpireDatabaseSchema {
  version: 1;
  players: Record<string, EmpirePlayerRecord>;
  persistent_assets: Record<string, PersistentAssetRecord>;
  businesses: Record<string, EmpireBusinessRecord>;
  property_ownership: Record<string, PropertyOwnershipRecord>;
  investment_portfolios: Record<string, InvestmentPortfolioRecord>;
  financial_transactions: Record<string, FinancialTransactionRecord>;
  empire_valuations: Record<string, EmpireValuationSnapshot>;
  achievements: Record<string, EmpireAchievementRecord>;
  game_sessions: Record<string, GameSessionLinkRecord>;
  city_visual_instances: Record<string, CityVisualInstanceRecord>;
  processed_idempotency_keys: string[];
}

export interface EmpireMutationResult {
  ok: boolean;
  error?: string;
  duplicate?: boolean;
  message?: string;
  asset?: PersistentAssetRecord;
  business?: EmpireBusinessRecord;
  session?: GameSessionLinkRecord;
  yield_amount?: number;
  snapshot?: EmpireFullSnapshot;
}

const DEFAULT_STARTING_TREASURY = 25_000_000;
const OWNER_ID_PATTERN = /^[a-zA-Z0-9_-]{2,64}$/;
const MAX_IDEMPOTENCY_KEYS = 8000;
const MAX_VALUATIONS_PER_PLAYER = 90;
const MAX_TRANSACTIONS_PER_PLAYER = 200;

function createEmptyDb(): EmpireDatabaseSchema {
  return {
    version: 1,
    players: {},
    persistent_assets: {},
    businesses: {},
    property_ownership: {},
    investment_portfolios: {},
    financial_transactions: {},
    empire_valuations: {},
    achievements: {},
    game_sessions: {},
    city_visual_instances: {},
    processed_idempotency_keys: [],
  };
}

export function sanitizeOwnerId(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!OWNER_ID_PATTERN.test(trimmed)) return null;
  return trimmed;
}

export function sanitizeIdempotencyKey(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const cleaned = raw.trim().replace(/[^a-zA-Z0-9_:-]/g, '');
  if (cleaned.length < 4 || cleaned.length > 96) return null;
  return cleaned;
}

export class EmpireDatabaseEngine {
  private readonly baseDir: string;
  private readonly dbFilePath: string;
  private readonly backupFilePath: string;
  private db: EmpireDatabaseSchema;
  private idempotencySet: Set<string> = new Set();

  constructor(storageDir?: string) {
    this.baseDir = path.resolve(storageDir || path.join(process.cwd(), 'data', 'empire_db'));
    fs.mkdirSync(this.baseDir, { recursive: true });
    this.dbFilePath = this.resolveSafePath('empire_store.json');
    this.backupFilePath = this.resolveSafePath('empire_store.json.bak');
    this.db = this.loadFromDiskWithRecovery();
    this.rebuildIndexes();
  }

  private resolveSafePath(fileName: string): string {
    const resolved = path.resolve(this.baseDir, fileName);
    if (!resolved.startsWith(this.baseDir + path.sep)) {
      throw new Error('Invalid storage path outside empire_db directory');
    }
    return resolved;
  }

  private loadFromDiskWithRecovery(): EmpireDatabaseSchema {
    const candidates = [this.dbFilePath, this.backupFilePath];
    for (const filePath of candidates) {
      try {
        if (!fs.existsSync(filePath)) continue;
        const raw = fs.readFileSync(filePath, 'utf-8');
        const parsed = JSON.parse(raw) as Partial<EmpireDatabaseSchema>;
        if (parsed && parsed.version === 1 && parsed.players && parsed.persistent_assets) {
          return {
            ...createEmptyDb(),
            ...parsed,
          };
        }
      } catch {
        // Attempt automatic fallback to backup file
      }
    }
    return createEmptyDb();
  }

  private rebuildIndexes(): void {
    this.idempotencySet = new Set(this.db.processed_idempotency_keys || []);
  }

  private persistAtomically(): void {
    const tmpPath = this.resolveSafePath(`empire_store.${process.pid}.${Date.now()}.tmp`);
    const serialized = JSON.stringify(this.db, null, 2);
    fs.writeFileSync(tmpPath, serialized, 'utf-8');
    if (fs.existsSync(this.dbFilePath)) {
      try {
        fs.copyFileSync(this.dbFilePath, this.backupFilePath);
      } catch {
        // Best-effort backup copy before rename
      }
    }
    fs.renameSync(tmpPath, this.dbFilePath);
  }

  /** Reload from disk (useful for persistence verification and recovery checks) */
  public reloadFromDisk(): void {
    this.db = this.loadFromDiskWithRecovery();
    this.rebuildIndexes();
  }

  private runAtomic<T>(fn: () => T): T {
    const snapshotBefore = JSON.stringify(this.db);
    try {
      const result = fn();
      this.persistAtomically();
      return result;
    } catch (err) {
      this.db = JSON.parse(snapshotBefore) as EmpireDatabaseSchema;
      this.rebuildIndexes();
      throw err;
    }
  }

  private recordIdempotency(ownerId: string, key: string): void {
    const composite = `${ownerId}:${key}`;
    this.idempotencySet.add(composite);
    this.db.processed_idempotency_keys.push(composite);
    if (this.db.processed_idempotency_keys.length > MAX_IDEMPOTENCY_KEYS) {
      const removed = this.db.processed_idempotency_keys.shift();
      if (removed) this.idempotencySet.delete(removed);
    }
  }

  private hasIdempotency(ownerId: string, key: string): boolean {
    return this.idempotencySet.has(`${ownerId}:${key}`);
  }

  private ensurePlayerInternal(ownerId: string, displayName?: string): EmpirePlayerRecord {
    const existing = this.db.players[ownerId];
    const now = new Date().toISOString();
    if (existing) {
      if (displayName && displayName.trim().length > 0) {
        existing.display_name = displayName.trim().slice(0, 48);
      }
      this.ensureAchievementsInternal(ownerId);
      return existing;
    }

    const player: EmpirePlayerRecord = {
      player_id: ownerId,
      display_name: (displayName || 'เจ้าสัวธุรกิจ').trim().slice(0, 48),
      treasury_cash: DEFAULT_STARTING_TREASURY,
      total_liabilities: 0,
      lifetime_earnings: 0,
      sessions_played: 0,
      created_at: now,
      updated_at: now,
    };
    this.db.players[ownerId] = player;
    this.ensureAchievementsInternal(ownerId);
    this.recordValuationSnapshotInternal(ownerId);
    return player;
  }

  private ensureAchievementsInternal(ownerId: string): void {
    for (const def of ACHIEVEMENT_DEFINITIONS) {
      const id = `${ownerId}__${def.milestone_key}`;
      if (!this.db.achievements[id]) {
        this.db.achievements[id] = {
          achievement_id: id,
          owner_id: ownerId,
          milestone_key: def.milestone_key,
          title_th: def.title_th,
          title_en: def.title_en,
          description_th: def.description_th,
          target_value: def.target_value,
          current_value: 0,
          unlocked: false,
          unlocked_at: null,
          tier: def.tier,
        };
      }
    }
  }

  private getOwnerAssets(ownerId: string): PersistentAssetRecord[] {
    return Object.values(this.db.persistent_assets)
      .filter((a) => a.owner_id === ownerId && a.ownership_status !== 'sold')
      .sort((a, b) => a.purchase_date.localeCompare(b.purchase_date));
  }

  private getOwnerBusinesses(ownerId: string): EmpireBusinessRecord[] {
    return Object.values(this.db.businesses)
      .filter((b) => b.owner_id === ownerId)
      .sort((a, b) => a.created_at.localeCompare(b.created_at));
  }

  private getOwnerProperties(ownerId: string): PropertyOwnershipRecord[] {
    return Object.values(this.db.property_ownership).filter((p) => p.owner_id === ownerId);
  }

  private getOwnerPortfolios(ownerId: string): InvestmentPortfolioRecord[] {
    return Object.values(this.db.investment_portfolios).filter((p) => p.owner_id === ownerId);
  }

  private getOwnerTransactions(ownerId: string): FinancialTransactionRecord[] {
    return Object.values(this.db.financial_transactions)
      .filter((t) => t.owner_id === ownerId)
      .sort((a, b) => b.timestamp.localeCompare(a.timestamp));
  }

  private getOwnerValuations(ownerId: string): EmpireValuationSnapshot[] {
    return Object.values(this.db.empire_valuations)
      .filter((v) => v.owner_id === ownerId)
      .sort((a, b) => a.timestamp.localeCompare(b.timestamp));
  }

  private getOwnerAchievements(ownerId: string): EmpireAchievementRecord[] {
    const order = new Map(ACHIEVEMENT_DEFINITIONS.map((d, idx) => [d.milestone_key, idx]));
    return Object.values(this.db.achievements)
      .filter((a) => a.owner_id === ownerId)
      .sort((a, b) => (order.get(a.milestone_key) ?? 99) - (order.get(b.milestone_key) ?? 99));
  }

  private getOwnerSessions(ownerId: string): GameSessionLinkRecord[] {
    return Object.values(this.db.game_sessions)
      .filter((s) => s.owner_id === ownerId)
      .sort((a, b) => b.started_at.localeCompare(a.started_at));
  }

  private getOwnerCityInstances(ownerId: string): CityVisualInstanceRecord[] {
    return Object.values(this.db.city_visual_instances)
      .filter((c) => c.owner_id === ownerId)
      .sort((a, b) => a.placed_at.localeCompare(b.placed_at));
  }

  private computeValuationInternal(ownerId: string): EmpireValuationSnapshot {
    const player = this.db.players[ownerId];
    const assets = this.getOwnerAssets(ownerId);
    const totalAssetsValue = assets.reduce((sum, a) => sum + a.current_value, 0);
    const totalPurchaseBasis = assets.reduce((sum, a) => sum + a.purchase_price, 0);
    const totalIncome = assets.reduce((sum, a) => sum + a.income, 0);
    const totalExpenses = assets.reduce((sum, a) => sum + a.expenses, 0);
    const netProfit = totalIncome - totalExpenses;
    const totalLiabilities = Math.max(0, Math.round(player.total_liabilities));
    const netWorth = Math.round(player.treasury_cash + totalAssetsValue - totalLiabilities);

    // Annualized ROI % based on net profit vs deployed purchase capital (safe against division by zero)
    const roiPct =
      totalPurchaseBasis > 0 ? Number((((netProfit * 12) / totalPurchaseBasis) * 100).toFixed(2)) : 0;

    // Asset growth % comparing current market valuation against historical purchase cost
    const assetGrowthPct =
      totalPurchaseBasis > 0
        ? Number((((totalAssetsValue - totalPurchaseBasis) / totalPurchaseBasis) * 100).toFixed(2))
        : 0;

    // Value-weighted portfolio risk exposure % (0..100)
    const weightedRiskNumerator = assets.reduce((sum, a) => sum + a.current_value * a.risk_weight, 0);
    const riskExposurePct =
      totalAssetsValue > 0 ? Number(((weightedRiskNumerator / totalAssetsValue) * 100).toFixed(1)) : 0;

    return {
      valuation_id: `val_${uuidv4().slice(0, 12)}`,
      owner_id: ownerId,
      timestamp: new Date().toISOString(),
      treasury_cash: Math.round(player.treasury_cash),
      total_assets: Math.round(totalAssetsValue),
      total_liabilities: totalLiabilities,
      net_worth: netWorth,
      total_income: Math.round(totalIncome),
      total_expenses: Math.round(totalExpenses),
      net_profit: Math.round(netProfit),
      roi_pct: roiPct,
      asset_growth_pct: assetGrowthPct,
      risk_exposure_pct: riskExposurePct,
    };
  }

  private recordValuationSnapshotInternal(ownerId: string): EmpireValuationSnapshot {
    const snapshot = this.computeValuationInternal(ownerId);
    this.db.empire_valuations[snapshot.valuation_id] = snapshot;

    const ownerVals = this.getOwnerValuations(ownerId);
    if (ownerVals.length > MAX_VALUATIONS_PER_PLAYER) {
      const excess = ownerVals.slice(0, ownerVals.length - MAX_VALUATIONS_PER_PLAYER);
      for (const old of excess) {
        delete this.db.empire_valuations[old.valuation_id];
      }
    }
    return snapshot;
  }

  private evaluateAchievementsInternal(ownerId: string, latestVal: EmpireValuationSnapshot): void {
    this.ensureAchievementsInternal(ownerId);
    const assets = this.getOwnerAssets(ownerId);
    const businesses = this.getOwnerBusinesses(ownerId);
    const now = new Date().toISOString();

    const propertyCount = assets.filter((a) =>
      ['house', 'condominium', 'land', 'hotel'].includes(a.asset_type)
    ).length;
    const hotelCount = assets.filter((a) => a.asset_type === 'hotel').length;
    const businessCount = businesses.length;
    const totalAssetsCount = assets.length;

    const progressMap: Record<EmpireAchievementRecord['milestone_key'], number> = {
      first_property: propertyCount,
      first_business: businessCount,
      first_million: latestVal.total_assets,
      first_hotel: hotelCount,
      empire_100m: latestVal.net_worth,
      billionaire_status: latestVal.net_worth,
      business_empire_legend: Math.max(totalAssetsCount, businessCount * 2),
    };

    for (const def of ACHIEVEMENT_DEFINITIONS) {
      const id = `${ownerId}__${def.milestone_key}`;
      const record = this.db.achievements[id];
      if (!record) continue;
      const currentVal = progressMap[def.milestone_key] ?? 0;
      record.current_value = Math.max(record.current_value, currentVal);
      if (!record.unlocked && currentVal >= record.target_value) {
        record.unlocked = true;
        record.unlocked_at = now;
      }
    }
  }

  private appendTransactionInternal(
    ownerId: string,
    idempotencyKey: string,
    txType: FinancialTransactionRecord['tx_type'],
    amount: number,
    assetId: string | null,
    description: string
  ): FinancialTransactionRecord {
    const player = this.db.players[ownerId];
    const tx: FinancialTransactionRecord = {
      tx_id: `tx_${uuidv4().slice(0, 12)}`,
      owner_id: ownerId,
      idempotency_key: idempotencyKey,
      tx_type: txType,
      amount: Math.round(amount),
      balance_after: Math.round(player.treasury_cash),
      asset_id: assetId,
      description: description.slice(0, 220),
      timestamp: new Date().toISOString(),
    };
    this.db.financial_transactions[tx.tx_id] = tx;

    const ownerTxs = this.getOwnerTransactions(ownerId);
    if (ownerTxs.length > MAX_TRANSACTIONS_PER_PLAYER) {
      const toRemove = ownerTxs.slice(MAX_TRANSACTIONS_PER_PLAYER);
      for (const old of toRemove) {
        delete this.db.financial_transactions[old.tx_id];
      }
    }
    return tx;
  }

  private placeCityVisualInstanceInternal(
    ownerId: string,
    asset: PersistentAssetRecord,
    district: CityDistrictId,
    accentColor: string
  ): CityVisualInstanceRecord {
    const districtSpec = CITY_DISTRICTS[district];
    const existingInDistrict = this.getOwnerCityInstances(ownerId).filter((c) => c.district === district);
    const usedSlots = new Set(existingInDistrict.map((c) => c.plot_index));

    let chosenSlotIndex = 0;
    while (usedSlots.has(chosenSlotIndex) && chosenSlotIndex < 24) {
      chosenSlotIndex++;
    }

    const slotTemplate = districtSpec.slots[chosenSlotIndex % districtSpec.slots.length];
    const ring = Math.floor(chosenSlotIndex / districtSpec.slots.length);
    const ringOffsetX = ring === 0 ? 0 : (ring % 2 === 1 ? 1.7 : -1.7);
    const ringOffsetZ = ring === 0 ? 0 : (ring >= 2 ? 1.7 : -1.7);

    const instance: CityVisualInstanceRecord = {
      instance_id: `city_${uuidv4().slice(0, 12)}`,
      owner_id: ownerId,
      asset_id: asset.asset_id,
      district,
      visual_model_id: asset.visual_model_id,
      asset_level: asset.asset_level,
      plot_index: chosenSlotIndex,
      pos_x: Number((slotTemplate.x + ringOffsetX).toFixed(2)),
      pos_z: Number((slotTemplate.z + ringOffsetZ).toFixed(2)),
      rotation_y: slotTemplate.rotY,
      accent_color: accentColor,
      label_th: asset.name_th,
      placed_at: new Date().toISOString(),
    };
    this.db.city_visual_instances[instance.instance_id] = instance;
    return instance;
  }

  public getFullSnapshot(ownerId: string, displayName?: string): EmpireFullSnapshot {
    const validId = sanitizeOwnerId(ownerId);
    if (!validId) {
      throw new Error('Invalid owner_id format');
    }
    const needPersist = !this.db.players[validId];
    const player = this.ensurePlayerInternal(validId, displayName);
    const latestVal = this.computeValuationInternal(validId);
    this.evaluateAchievementsInternal(validId, latestVal);
    if (needPersist) {
      this.persistAtomically();
    }

    return {
      player,
      persistent_assets: this.getOwnerAssets(validId),
      businesses: this.getOwnerBusinesses(validId),
      property_ownership: this.getOwnerProperties(validId),
      investment_portfolios: this.getOwnerPortfolios(validId),
      financial_transactions: this.getOwnerTransactions(validId),
      empire_valuations: this.getOwnerValuations(validId),
      achievements: this.getOwnerAchievements(validId),
      game_sessions: this.getOwnerSessions(validId),
      city_visual_instances: this.getOwnerCityInstances(validId),
      latest_valuation: latestVal,
    };
  }

  /**
   * Server-Authoritative Persistent Asset Purchase.
   * Ignores any client-supplied price/income/balance; derives all economics strictly from CATALOG_BY_ID.
   */
  public purchaseAsset(params: {
    ownerId: string;
    catalogId: string;
    quantity?: number;
    idempotencyKey: string;
    displayName?: string;
    clientSuppliedPrice?: number;
  }): EmpireMutationResult {
    const ownerId = sanitizeOwnerId(params.ownerId);
    if (!ownerId) return { ok: false, error: 'รหัสผู้เล่นไม่ถูกต้อง' };

    const idempotencyKey = sanitizeIdempotencyKey(params.idempotencyKey);
    if (!idempotencyKey) return { ok: false, error: 'ต้องระบุ idempotencyKey ที่ถูกต้องเพื่อป้องกันรายการซ้ำ' };

    if (this.hasIdempotency(ownerId, idempotencyKey)) {
      return {
        ok: false,
        duplicate: true,
        error: 'ธุรกรรมนี้ถูกดำเนินการไปแล้ว (Duplicate transaction rejected)',
        snapshot: this.getFullSnapshot(ownerId, params.displayName),
      };
    }

    const item = CATALOG_BY_ID[String(params.catalogId || '')];
    if (!item) return { ok: false, error: 'ไม่พบรายการสินทรัพย์ในแคตตาล็อกของระบบ' };

    const qty = Math.max(1, Math.min(10, Math.floor(Number(params.quantity) || 1)));
    const authoritativeTotalCost = Math.round(item.base_price * qty);

    // Explicitly reject client price tampering if caller attempted to forge a lower price
    if (
      typeof params.clientSuppliedPrice === 'number' &&
      Number.isFinite(params.clientSuppliedPrice) &&
      Math.abs(params.clientSuppliedPrice - authoritativeTotalCost) > 1
    ) {
      return {
        ok: false,
        error: `ตรวจพบราคาไม่ตรงกับฐานข้อมูลเซิร์ฟเวอร์ (ราคาที่ถูกต้องคือ ${authoritativeTotalCost.toLocaleString('th-TH')} ฿)`,
      };
    }

    let createdAsset: PersistentAssetRecord | undefined;

    try {
      this.runAtomic(() => {
        const player = this.ensurePlayerInternal(ownerId, params.displayName);
        if (player.treasury_cash < authoritativeTotalCost) {
          throw new Error(
            `เงินกองกลางอาณาจักรไม่เพียงพอ (ต้องการ ${authoritativeTotalCost.toLocaleString('th-TH')} ฿ คงเหลือ ${player.treasury_cash.toLocaleString('th-TH')} ฿)`
          );
        }

        const now = new Date().toISOString();
        player.treasury_cash = Math.round(player.treasury_cash - authoritativeTotalCost);
        player.updated_at = now;

        const assetId = `ast_${uuidv4().slice(0, 12)}`;
        const acquiredEvent = {
          event_id: `ev_${uuidv4().slice(0, 10)}`,
          event_type: 'acquired' as const,
          timestamp: now,
          amount: authoritativeTotalCost,
          level_after: 1,
          note: `เข้าซื้อ ${item.name_th}${qty > 1 ? ` x${qty}` : ''} ในราคา ${authoritativeTotalCost.toLocaleString('th-TH')} ฿`,
        };

        const asset: PersistentAssetRecord = {
          asset_id: assetId,
          owner_id: ownerId,
          catalog_id: item.catalog_id,
          name_th: qty > 1 ? `${item.name_th} (x${qty})` : item.name_th,
          name_en: qty > 1 ? `${item.name_en} (x${qty})` : item.name_en,
          asset_type: item.asset_type,
          district: item.district,
          purchase_price: authoritativeTotalCost,
          current_value: Math.round(authoritativeTotalCost * 1.04),
          income: Math.round(item.base_income * qty),
          expenses: Math.round(item.base_expenses * qty),
          purchase_date: now,
          ownership_status: 'active',
          asset_level: 1,
          visual_model_id: item.visual_model_id,
          quantity: qty,
          risk_weight: item.risk_weight,
          history: [acquiredEvent],
        };
        this.db.persistent_assets[assetId] = asset;
        createdAsset = asset;

        // Relational linking across specialized tables
        if (['house', 'condominium', 'land', 'hotel'].includes(item.asset_type)) {
          const deedId = `deed_${uuidv4().slice(0, 12)}`;
          this.db.property_ownership[deedId] = {
            deed_id: deedId,
            asset_id: assetId,
            owner_id: ownerId,
            district: item.district,
            occupancy_pct: item.asset_type === 'land' ? 100 : 92,
            rental_income: asset.income,
            maintenance_cost: asset.expenses,
            upgrade_count: 0,
            purchase_history: [acquiredEvent],
            last_upgraded_at: null,
          };
        }

        if (item.asset_type === 'company' || item.asset_type === 'factory') {
          const bizId = `biz_${uuidv4().slice(0, 12)}`;
          const netBizProfit = Math.max(0, asset.income - asset.expenses);
          this.db.businesses[bizId] = {
            business_id: bizId,
            owner_id: ownerId,
            asset_id: assetId,
            name_th: asset.name_th,
            name_en: asset.name_en,
            sector: item.sector || 'Diversified Holdings',
            parent_business_id: null,
            ownership_pct: 100,
            revenue: asset.income,
            operating_expenses: asset.expenses,
            valuation: asset.current_value,
            dividends_per_cycle: Math.round(netBizProfit * 0.65),
            performance_score: 78,
            employees: item.asset_type === 'factory' ? 180 * qty : 65 * qty,
            created_at: now,
          };
        }

        if (item.asset_type === 'stock' || item.asset_type === 'bond') {
          const holdingId = `inv_${uuidv4().slice(0, 12)}`;
          const shares = item.asset_type === 'stock' ? 100 * qty : 10 * qty;
          const unitPrice = Math.round(authoritativeTotalCost / shares);
          this.db.investment_portfolios[holdingId] = {
            holding_id: holdingId,
            owner_id: ownerId,
            asset_id: assetId,
            instrument_type: item.asset_type,
            ticker: item.ticker || 'EMP',
            name_th: item.name_th,
            shares,
            avg_cost: unitPrice,
            current_price: Math.round(unitPrice * 1.04),
            dividend_yield_pct: item.dividend_yield_pct || 7.5,
            coupon_income: asset.income,
            risk_rating: item.risk_weight >= 0.5 ? 'high' : item.risk_weight >= 0.2 ? 'medium' : 'low',
            purchased_at: now,
          };
        }

        // Automatically bind 3D visual instance in Living Tycoon City
        this.placeCityVisualInstanceInternal(ownerId, asset, item.district, item.accent_color);

        // Audit transaction, valuation snapshot, and Billionaire Journey achievements
        this.recordIdempotency(ownerId, idempotencyKey);
        this.appendTransactionInternal(
          ownerId,
          idempotencyKey,
          'purchase',
          -authoritativeTotalCost,
          assetId,
          `ซื้อสินทรัพย์ถาวร: ${asset.name_th}`
        );
        const val = this.recordValuationSnapshotInternal(ownerId);
        this.evaluateAchievementsInternal(ownerId, val);
      });
    } catch (err) {
      return {
        ok: false,
        error: err instanceof Error ? err.message : 'ไม่สามารถทำรายการซื้อสินทรัพย์ได้',
      };
    }

    return {
      ok: true,
      asset: createdAsset,
      message: `เข้าซื้อ "${createdAsset?.name_th}" สำเร็จ และติดตั้งโมเดล 3D ในมหานครแล้ว`,
      snapshot: this.getFullSnapshot(ownerId, params.displayName),
    };
  }

  /** Upgrade an owned persistent asset (Levels 1 -> 5) and sync 3D city visual tier */
  public upgradeAsset(params: {
    ownerId: string;
    assetId: string;
    idempotencyKey: string;
  }): EmpireMutationResult {
    const ownerId = sanitizeOwnerId(params.ownerId);
    if (!ownerId) return { ok: false, error: 'รหัสผู้เล่นไม่ถูกต้อง' };

    const idempotencyKey = sanitizeIdempotencyKey(params.idempotencyKey);
    if (!idempotencyKey) return { ok: false, error: 'ต้องระบุ idempotencyKey ที่ถูกต้อง' };

    if (this.hasIdempotency(ownerId, idempotencyKey)) {
      return {
        ok: false,
        duplicate: true,
        error: 'คำสั่งอัปเกรดนี้ถูกดำเนินการไปแล้ว',
        snapshot: this.getFullSnapshot(ownerId),
      };
    }

    let updatedAsset: PersistentAssetRecord | undefined;

    try {
      this.runAtomic(() => {
        const player = this.ensurePlayerInternal(ownerId);
        const asset = this.db.persistent_assets[String(params.assetId || '')];
        if (!asset || asset.owner_id !== ownerId || asset.ownership_status === 'sold') {
          throw new Error('ไม่พบสินทรัพย์ที่ต้องการอัปเกรด หรือคุณไม่ได้เป็นเจ้าของ');
        }
        const catalog = CATALOG_BY_ID[asset.catalog_id];
        const maxLevel = catalog?.max_level ?? 5;
        if (asset.asset_level >= maxLevel) {
          throw new Error(`สินทรัพย์นี้อยู่ในระดับสูงสุดแล้ว (Level ${maxLevel})`);
        }

        const upgradeCost = computeUpgradeCost(asset.purchase_price, asset.asset_level);
        if (player.treasury_cash < upgradeCost) {
          throw new Error(
            `เงินกองกลางไม่เพียงพอสำหรับอัปเกรด (ต้องการ ${upgradeCost.toLocaleString('th-TH')} ฿)`
          );
        }

        const now = new Date().toISOString();
        const nextLevel = asset.asset_level + 1;
        player.treasury_cash = Math.round(player.treasury_cash - upgradeCost);
        player.updated_at = now;

        asset.asset_level = nextLevel;
        const baseVal = asset.purchase_price;
        const baseIncome = catalog ? catalog.base_income * asset.quantity : asset.income;
        const baseExp = catalog ? catalog.base_expenses * asset.quantity : asset.expenses;

        asset.current_value = Math.round(baseVal * computeLevelValueMultiplier(nextLevel) * 1.06);
        asset.income = Math.round(baseIncome * computeLevelIncomeMultiplier(nextLevel));
        asset.expenses = Math.round(baseExp * (1 + (nextLevel - 1) * 0.22));

        const ev = {
          event_id: `ev_${uuidv4().slice(0, 10)}`,
          event_type: 'upgraded' as const,
          timestamp: now,
          amount: upgradeCost,
          level_after: nextLevel,
          note: `อัปเกรดเป็นระดับ Lv.${nextLevel} (มูลค่าใหม่ ${asset.current_value.toLocaleString('th-TH')} ฿)`,
        };
        asset.history.push(ev);
        updatedAsset = asset;

        // Sync property deed
        const deed = Object.values(this.db.property_ownership).find((p) => p.asset_id === asset.asset_id);
        if (deed) {
          deed.rental_income = asset.income;
          deed.maintenance_cost = asset.expenses;
          deed.occupancy_pct = Math.min(99, deed.occupancy_pct + 2);
          deed.upgrade_count += 1;
          deed.last_upgraded_at = now;
          deed.purchase_history.push(ev);
        }

        // Sync corporate business record
        const biz = Object.values(this.db.businesses).find((b) => b.asset_id === asset.asset_id);
        if (biz) {
          biz.revenue = asset.income;
          biz.operating_expenses = asset.expenses;
          biz.valuation = asset.current_value;
          biz.dividends_per_cycle = Math.round(Math.max(0, asset.income - asset.expenses) * 0.65);
          biz.performance_score = Math.min(99, biz.performance_score + 5);
          biz.employees = Math.round(biz.employees * 1.25);
        }

        // Sync 3D City visual level
        const cityInst = Object.values(this.db.city_visual_instances).find(
          (c) => c.asset_id === asset.asset_id && c.owner_id === ownerId
        );
        if (cityInst) {
          cityInst.asset_level = nextLevel;
        }

        this.recordIdempotency(ownerId, idempotencyKey);
        this.appendTransactionInternal(
          ownerId,
          idempotencyKey,
          'upgrade',
          -upgradeCost,
          asset.asset_id,
          `อัปเกรด ${asset.name_th} เป็น Lv.${nextLevel}`
        );
        const val = this.recordValuationSnapshotInternal(ownerId);
        this.evaluateAchievementsInternal(ownerId, val);
      });
    } catch (err) {
      return {
        ok: false,
        error: err instanceof Error ? err.message : 'ไม่สามารถอัปเกรดสินทรัพย์ได้',
      };
    }

    return {
      ok: true,
      asset: updatedAsset,
      message: `อัปเกรด "${updatedAsset?.name_th}" เป็นระดับ Lv.${updatedAsset?.asset_level} สำเร็จ!`,
      snapshot: this.getFullSnapshot(ownerId),
    };
  }

  /** Sell an owned persistent asset at server-calculated liquidation value (92% of current_value) */
  public sellAsset(params: {
    ownerId: string;
    assetId: string;
    idempotencyKey: string;
  }): EmpireMutationResult {
    const ownerId = sanitizeOwnerId(params.ownerId);
    if (!ownerId) return { ok: false, error: 'รหัสผู้เล่นไม่ถูกต้อง' };

    const idempotencyKey = sanitizeIdempotencyKey(params.idempotencyKey);
    if (!idempotencyKey) return { ok: false, error: 'ต้องระบุ idempotencyKey ที่ถูกต้อง' };

    if (this.hasIdempotency(ownerId, idempotencyKey)) {
      return {
        ok: false,
        duplicate: true,
        error: 'คำสั่งขายสินทรัพย์นี้ถูกดำเนินการไปแล้ว',
        snapshot: this.getFullSnapshot(ownerId),
      };
    }

    let proceeds = 0;
    let soldName = '';

    try {
      this.runAtomic(() => {
        const player = this.ensurePlayerInternal(ownerId);
        const asset = this.db.persistent_assets[String(params.assetId || '')];
        if (!asset || asset.owner_id !== ownerId || asset.ownership_status === 'sold') {
          throw new Error('ไม่พบสินทรัพย์ที่สามารถขายได้');
        }

        const now = new Date().toISOString();
        proceeds = Math.round(asset.current_value * 0.92);
        soldName = asset.name_th;
        asset.ownership_status = 'sold';
        asset.history.push({
          event_id: `ev_${uuidv4().slice(0, 10)}`,
          event_type: 'sold',
          timestamp: now,
          amount: proceeds,
          level_after: asset.asset_level,
          note: `ขายสินทรัพย์รับเงินสุทธิ ${proceeds.toLocaleString('th-TH')} ฿`,
        });

        player.treasury_cash = Math.round(player.treasury_cash + proceeds);
        player.updated_at = now;

        // Clean linked active city visual, business, property deed, investment holding
        for (const [id, inst] of Object.entries(this.db.city_visual_instances)) {
          if (inst.asset_id === asset.asset_id) delete this.db.city_visual_instances[id];
        }
        for (const [id, biz] of Object.entries(this.db.businesses)) {
          if (biz.asset_id === asset.asset_id) delete this.db.businesses[id];
        }
        for (const [id, deed] of Object.entries(this.db.property_ownership)) {
          if (deed.asset_id === asset.asset_id) delete this.db.property_ownership[id];
        }
        for (const [id, inv] of Object.entries(this.db.investment_portfolios)) {
          if (inv.asset_id === asset.asset_id) delete this.db.investment_portfolios[id];
        }

        this.recordIdempotency(ownerId, idempotencyKey);
        this.appendTransactionInternal(
          ownerId,
          idempotencyKey,
          'sell',
          proceeds,
          asset.asset_id,
          `ขายสินทรัพย์: ${soldName}`
        );
        const val = this.recordValuationSnapshotInternal(ownerId);
        this.evaluateAchievementsInternal(ownerId, val);
      });
    } catch (err) {
      return {
        ok: false,
        error: err instanceof Error ? err.message : 'ไม่สามารถขายสินทรัพย์ได้',
      };
    }

    return {
      ok: true,
      message: `ขาย "${soldName}" รับเงินสด ${proceeds.toLocaleString('th-TH')} ฿ เข้าคลังอาณาจักรแล้ว`,
      snapshot: this.getFullSnapshot(ownerId),
    };
  }

  /** Create a Subsidiary Company under an existing Parent Business */
  public createSubsidiary(params: {
    ownerId: string;
    parentBusinessId: string;
    nameTh: string;
    sector: string;
    ownershipPct?: number;
    idempotencyKey: string;
  }): EmpireMutationResult {
    const ownerId = sanitizeOwnerId(params.ownerId);
    if (!ownerId) return { ok: false, error: 'รหัสผู้เล่นไม่ถูกต้อง' };

    const idempotencyKey = sanitizeIdempotencyKey(params.idempotencyKey);
    if (!idempotencyKey) return { ok: false, error: 'ต้องระบุ idempotencyKey ที่ถูกต้อง' };

    if (this.hasIdempotency(ownerId, idempotencyKey)) {
      return {
        ok: false,
        duplicate: true,
        error: 'คำสั่งจัดตั้งบริษัทลูกนี้ถูกดำเนินการไปแล้ว',
        snapshot: this.getFullSnapshot(ownerId),
      };
    }

    const cleanName = String(params.nameTh || '').trim().slice(0, 64);
    if (cleanName.length < 2) return { ok: false, error: 'กรุณาระบุชื่อบริษัทลูกอย่างน้อย 2 ตัวอักษร' };

    const ownershipPct = Math.max(51, Math.min(100, Math.round(Number(params.ownershipPct) || 80)));
    const cleanSector = String(params.sector || 'Strategic Subsidiary').trim().slice(0, 48);

    let createdBusiness: EmpireBusinessRecord | undefined;

    try {
      this.runAtomic(() => {
        const player = this.ensurePlayerInternal(ownerId);
        const parent = this.db.businesses[String(params.parentBusinessId || '')];
        if (!parent || parent.owner_id !== ownerId) {
          throw new Error('ไม่พบบริษัทแม่ในเครือของคุณ');
        }

        const capitalCost = Math.round(Math.max(1_200_000, parent.valuation * 0.35 * (ownershipPct / 100)));
        if (player.treasury_cash < capitalCost) {
          throw new Error(
            `เงินกองกลางไม่เพียงพอสำหรับจัดตั้งบริษัทลูก (ต้องการ ${capitalCost.toLocaleString('th-TH')} ฿)`
          );
        }

        const now = new Date().toISOString();
        player.treasury_cash = Math.round(player.treasury_cash - capitalCost);
        player.updated_at = now;

        const assetId = `ast_${uuidv4().slice(0, 12)}`;
        const subIncome = Math.round(capitalCost * 0.145);
        const subExpenses = Math.round(subIncome * 0.34);

        const subAsset: PersistentAssetRecord = {
          asset_id: assetId,
          owner_id: ownerId,
          catalog_id: 'company_quantum_tech',
          name_th: cleanName,
          name_en: `${cleanName} (Subsidiary)`,
          asset_type: 'company',
          district: 'commercial',
          purchase_price: capitalCost,
          current_value: Math.round(capitalCost * 1.08),
          income: subIncome,
          expenses: subExpenses,
          purchase_date: now,
          ownership_status: 'active',
          asset_level: 1,
          visual_model_id: 'tech_corp_hq',
          quantity: 1,
          risk_weight: 0.4,
          history: [
            {
              event_id: `ev_${uuidv4().slice(0, 10)}`,
              event_type: 'acquired',
              timestamp: now,
              amount: capitalCost,
              level_after: 1,
              note: `จัดตั้งบริษัทลูกภายใต้ ${parent.name_th} (ถือหุ้น ${ownershipPct}%)`,
            },
          ],
        };
        this.db.persistent_assets[assetId] = subAsset;

        const bizId = `biz_${uuidv4().slice(0, 12)}`;
        createdBusiness = {
          business_id: bizId,
          owner_id: ownerId,
          asset_id: assetId,
          name_th: cleanName,
          name_en: `${cleanName} Co., Ltd.`,
          sector: cleanSector,
          parent_business_id: parent.business_id,
          ownership_pct: ownershipPct,
          revenue: subIncome,
          operating_expenses: subExpenses,
          valuation: subAsset.current_value,
          dividends_per_cycle: Math.round((subIncome - subExpenses) * (ownershipPct / 100) * 0.7),
          performance_score: 82,
          employees: 48,
          created_at: now,
        };
        this.db.businesses[bizId] = createdBusiness;

        // Place subsidiary tower in Commercial District
        this.placeCityVisualInstanceInternal(ownerId, subAsset, 'commercial', '#A78BFA');

        this.recordIdempotency(ownerId, idempotencyKey);
        this.appendTransactionInternal(
          ownerId,
          idempotencyKey,
          'subsidiary_creation',
          -capitalCost,
          assetId,
          `จัดตั้งบริษัทลูก "${cleanName}" ภายใต้ ${parent.name_th}`
        );
        const val = this.recordValuationSnapshotInternal(ownerId);
        this.evaluateAchievementsInternal(ownerId, val);
      });
    } catch (err) {
      return {
        ok: false,
        error: err instanceof Error ? err.message : 'ไม่สามารถจัดตั้งบริษัทลูกได้',
      };
    }

    return {
      ok: true,
      business: createdBusiness,
      message: `จัดตั้งบริษัทลูก "${createdBusiness?.name_th}" สำเร็จ!`,
      snapshot: this.getFullSnapshot(ownerId),
    };
  }

  /** Collect Net Empire Cashflow (Rental Income + Business Dividends + Stock/Bond Coupons - Expenses) */
  public collectEmpireYield(params: { ownerId: string; idempotencyKey: string }): EmpireMutationResult {
    const ownerId = sanitizeOwnerId(params.ownerId);
    if (!ownerId) return { ok: false, error: 'รหัสผู้เล่นไม่ถูกต้อง' };

    const idempotencyKey = sanitizeIdempotencyKey(params.idempotencyKey);
    if (!idempotencyKey) return { ok: false, error: 'ต้องระบุ idempotencyKey ที่ถูกต้อง' };

    if (this.hasIdempotency(ownerId, idempotencyKey)) {
      return {
        ok: false,
        duplicate: true,
        error: 'รอบการเก็บปันผลและค่าเช่านี้ถูกบันทึกไปแล้ว',
        snapshot: this.getFullSnapshot(ownerId),
      };
    }

    let netYield = 0;

    try {
      this.runAtomic(() => {
        const player = this.ensurePlayerInternal(ownerId);
        const assets = this.getOwnerAssets(ownerId);
        if (assets.length === 0) {
          throw new Error('ยังไม่มีสินทรัพย์ถาวรที่สร้างรายได้ กรุณาเข้าซื้อสินทรัพย์ก่อน');
        }

        const now = new Date().toISOString();
        const totalInc = assets.reduce((sum, a) => sum + a.income, 0);
        const totalExp = assets.reduce((sum, a) => sum + a.expenses, 0);
        netYield = Math.round(totalInc - totalExp);

        // Organic market appreciation on active assets (+1.2% per cycle, capped sustainably)
        for (const asset of assets) {
          const appreciation = asset.asset_type === 'bond' ? 1.003 : 1.012;
          asset.current_value = Math.round(asset.current_value * appreciation);
        }
        for (const inv of this.getOwnerPortfolios(ownerId)) {
          const linked = this.db.persistent_assets[inv.asset_id];
          if (linked && inv.shares > 0) {
            inv.current_price = Math.round(linked.current_value / inv.shares);
          }
        }
        for (const biz of this.getOwnerBusinesses(ownerId)) {
          const linked = this.db.persistent_assets[biz.asset_id];
          if (linked) {
            biz.valuation = linked.current_value;
          }
        }

        player.treasury_cash = Math.round(player.treasury_cash + netYield);
        if (netYield > 0) {
          player.lifetime_earnings = Math.round(player.lifetime_earnings + netYield);
        }
        player.updated_at = now;

        this.recordIdempotency(ownerId, idempotencyKey);
        this.appendTransactionInternal(
          ownerId,
          idempotencyKey,
          'yield_collection',
          netYield,
          null,
          `เก็บกระแสเงินสดสุทธิรอบบัญชี (รายได้ ${totalInc.toLocaleString('th-TH')} - ค่าใช้จ่าย ${totalExp.toLocaleString('th-TH')} ฿)`
        );
        const val = this.recordValuationSnapshotInternal(ownerId);
        this.evaluateAchievementsInternal(ownerId, val);
      });
    } catch (err) {
      return {
        ok: false,
        error: err instanceof Error ? err.message : 'ไม่สามารถเก็บผลตอบแทนรอบบัญชีได้',
      };
    }

    return {
      ok: true,
      yield_amount: netYield,
      message: `เก็บค่าเช่าและปันผลสุทธิ +${netYield.toLocaleString('th-TH')} ฿ เข้าคลังอาณาจักรแล้ว!`,
      snapshot: this.getFullSnapshot(ownerId),
    };
  }

  /**
   * Starts a brand-new Game Session record in `game_sessions`.
   * CRITICAL INVARIANT: Starting a new Game Session NEVER deletes, resets, or mutates
   * `persistent_assets`, `businesses`, `property_ownership`, `investment_portfolios`,
   * `city_visual_instances`, or `achievements`.
   */
  public startNewGameSession(params: {
    ownerId: string;
    roomCode: string;
    matchName: string;
    displayName?: string;
  }): EmpireMutationResult {
    const ownerId = sanitizeOwnerId(params.ownerId);
    if (!ownerId) return { ok: false, error: 'รหัสผู้เล่นไม่ถูกต้อง' };

    let createdSession: GameSessionLinkRecord | undefined;

    try {
      this.runAtomic(() => {
        const player = this.ensurePlayerInternal(ownerId, params.displayName);
        const now = new Date().toISOString();
        const preservedCount = this.getOwnerAssets(ownerId).length;
        const cleanRoom =
          String(params.roomCode || 'NEWGAME')
            .toUpperCase()
            .replace(/[^A-Z0-9]/g, '')
            .slice(0, 12) || 'NEWGAME';
        const cleanMatch = String(params.matchName || 'เกมเศรษฐีรอบใหม่').trim().slice(0, 80);

        // Close any previously active sessions without touching persistent assets
        for (const s of Object.values(this.db.game_sessions)) {
          if (s.owner_id === ownerId && s.status === 'active') {
            s.status = 'completed';
            s.ended_at = now;
          }
        }

        const sessionId = `ses_${uuidv4().slice(0, 12)}`;
        createdSession = {
          session_id: sessionId,
          owner_id: ownerId,
          room_code: cleanRoom,
          match_name: cleanMatch,
          started_at: now,
          ended_at: null,
          status: 'active',
          final_net_worth: 0,
          reward_transferred: 0,
          persistent_assets_preserved_count: preservedCount,
        };
        this.db.game_sessions[sessionId] = createdSession;
        player.sessions_played += 1;
        player.updated_at = now;
      });
    } catch (err) {
      return {
        ok: false,
        error: err instanceof Error ? err.message : 'ไม่สามารถเริ่มเซสชันเกมใหม่ได้',
      };
    }

    return {
      ok: true,
      session: createdSession,
      message: `เริ่มเกมรอบใหม่สำเร็จ — สินทรัพย์ถาวรทั้งหมด ${createdSession?.persistent_assets_preserved_count ?? 0} รายการยังคงอยู่ครบถ้วน 100%`,
      snapshot: this.getFullSnapshot(ownerId, params.displayName),
    };
  }

  /** Transfer match winnings/bonus into player's Persistent Empire Treasury when a game round/match completes */
  public creditMatchReward(params: {
    ownerId: string;
    roomCode: string;
    finalMatchNetWorth: number;
    wonMatch: boolean;
    idempotencyKey: string;
  }): EmpireMutationResult {
    const ownerId = sanitizeOwnerId(params.ownerId);
    if (!ownerId) return { ok: false, error: 'รหัสผู้เล่นไม่ถูกต้อง' };

    const idempotencyKey = sanitizeIdempotencyKey(params.idempotencyKey);
    if (!idempotencyKey) return { ok: false, error: 'Invalid idempotencyKey' };
    if (this.hasIdempotency(ownerId, idempotencyKey)) {
      return { ok: false, duplicate: true, snapshot: this.getFullSnapshot(ownerId) };
    }

    const safeFinalWorth = Math.max(0, Math.min(500_000_000, Math.round(Number(params.finalMatchNetWorth) || 0)));
    // Convert 25% of match wealth + victory bonus into permanent Empire Treasury
    const rewardAmount = Math.round(safeFinalWorth * 0.25 + (params.wonMatch ? 1_500_000 : 250_000));

    this.runAtomic(() => {
      const player = this.ensurePlayerInternal(ownerId);
      const now = new Date().toISOString();
      player.treasury_cash = Math.round(player.treasury_cash + rewardAmount);
      player.lifetime_earnings = Math.round(player.lifetime_earnings + rewardAmount);
      player.updated_at = now;

      const activeSession = Object.values(this.db.game_sessions).find(
        (s) => s.owner_id === ownerId && s.room_code === params.roomCode && s.status === 'active'
      );
      if (activeSession) {
        activeSession.status = 'completed';
        activeSession.ended_at = now;
        activeSession.final_net_worth = safeFinalWorth;
        activeSession.reward_transferred = rewardAmount;
      }

      this.recordIdempotency(ownerId, idempotencyKey);
      this.appendTransactionInternal(
        ownerId,
        idempotencyKey,
        'match_reward',
        rewardAmount,
        null,
        `รับโบนัสสะสมเข้าคลังอาณาจักรจากห้อง ${params.roomCode}${params.wonMatch ? ' (ผู้ชนะ)' : ''}`
      );
      const val = this.recordValuationSnapshotInternal(ownerId);
      this.evaluateAchievementsInternal(ownerId, val);
    });

    return {
      ok: true,
      yield_amount: rewardAmount,
      message: `โอนเงินรางวัล ${rewardAmount.toLocaleString('th-TH')} ฿ เข้าคลังอาณาจักรถาวรแล้ว`,
      snapshot: this.getFullSnapshot(ownerId),
    };
  }

  /** Export full persistent backup for Save/Load & Cloud Recovery */
  public exportBackup(ownerId: string): EmpireBackupPayload {
    const snap = this.getFullSnapshot(ownerId);
    return {
      version: 1,
      exported_at: new Date().toISOString(),
      owner_id: snap.player.player_id,
      player: snap.player,
      persistent_assets: snap.persistent_assets,
      businesses: snap.businesses,
      property_ownership: snap.property_ownership,
      investment_portfolios: snap.investment_portfolios,
      financial_transactions: snap.financial_transactions,
      empire_valuations: snap.empire_valuations,
      achievements: snap.achievements,
      game_sessions: snap.game_sessions,
      city_visual_instances: snap.city_visual_instances,
    };
  }

  /** Restore validated player empire backup atomically */
  public restoreBackup(ownerId: string, backup: Partial<EmpireBackupPayload>): EmpireMutationResult {
    const validId = sanitizeOwnerId(ownerId);
    if (!validId) return { ok: false, error: 'รหัสผู้เล่นไม่ถูกต้อง' };
    if (!backup || backup.version !== 1 || !backup.player || !Array.isArray(backup.persistent_assets)) {
      return { ok: false, error: 'ไฟล์สำรองข้อมูลอาณาจักรไม่ถูกต้อง' };
    }

    try {
      this.runAtomic(() => {
        // Clear only this owner's records before restoring
        for (const [k, v] of Object.entries(this.db.persistent_assets)) {
          if (v.owner_id === validId) delete this.db.persistent_assets[k];
        }
        for (const [k, v] of Object.entries(this.db.businesses)) {
          if (v.owner_id === validId) delete this.db.businesses[k];
        }
        for (const [k, v] of Object.entries(this.db.property_ownership)) {
          if (v.owner_id === validId) delete this.db.property_ownership[k];
        }
        for (const [k, v] of Object.entries(this.db.investment_portfolios)) {
          if (v.owner_id === validId) delete this.db.investment_portfolios[k];
        }
        for (const [k, v] of Object.entries(this.db.city_visual_instances)) {
          if (v.owner_id === validId) delete this.db.city_visual_instances[k];
        }
        for (const [k, v] of Object.entries(this.db.achievements)) {
          if (v.owner_id === validId) delete this.db.achievements[k];
        }

        const safeCash = Math.max(0, Math.min(50_000_000_000, Math.round(Number(backup.player!.treasury_cash) || 0)));
        this.db.players[validId] = {
          ...backup.player!,
          player_id: validId,
          treasury_cash: safeCash,
          updated_at: new Date().toISOString(),
        };

        for (const asset of backup.persistent_assets!.slice(0, 120)) {
          if (!CATALOG_BY_ID[asset.catalog_id]) continue;
          this.db.persistent_assets[asset.asset_id] = {
            ...asset,
            owner_id: validId,
          };
        }
        for (const biz of (backup.businesses || []).slice(0, 120)) {
          this.db.businesses[biz.business_id] = { ...biz, owner_id: validId };
        }
        for (const deed of (backup.property_ownership || []).slice(0, 120)) {
          this.db.property_ownership[deed.deed_id] = { ...deed, owner_id: validId };
        }
        for (const inv of (backup.investment_portfolios || []).slice(0, 120)) {
          this.db.investment_portfolios[inv.holding_id] = { ...inv, owner_id: validId };
        }
        for (const inst of (backup.city_visual_instances || []).slice(0, 120)) {
          this.db.city_visual_instances[inst.instance_id] = { ...inst, owner_id: validId };
        }
        for (const ach of (backup.achievements || []).slice(0, 20)) {
          this.db.achievements[`${validId}__${ach.milestone_key}`] = {
            ...ach,
            achievement_id: `${validId}__${ach.milestone_key}`,
            owner_id: validId,
          };
        }

        const val = this.recordValuationSnapshotInternal(validId);
        this.evaluateAchievementsInternal(validId, val);
        this.appendTransactionInternal(
          validId,
          `restore_${Date.now()}`,
          'backup_restore',
          0,
          null,
          'กู้คืนข้อมูลอาณาจักรจากชุดสำรองสำเร็จ'
        );
      });
    } catch (err) {
      return {
        ok: false,
        error: err instanceof Error ? err.message : 'ไม่สามารถกู้คืนข้อมูลอาณาจักรได้',
      };
    }

    return {
      ok: true,
      message: 'กู้คืนข้อมูลอาณาจักรจากชุดสำรองสำเร็จ!',
      snapshot: this.getFullSnapshot(validId),
    };
  }
}

export const EmpireDatabaseService = new EmpireDatabaseEngine();
