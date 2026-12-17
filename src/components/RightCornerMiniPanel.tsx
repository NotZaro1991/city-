import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  BarChart3,
  Building2,
  ChevronLeft,
  ChevronRight,
  Crosshair,
  Eye,
  FileText,
  Gavel,
  History,
  Landmark,
  ShieldCheck,
  Sparkles,
  Swords,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import {
  computeEmpireOverview,
  computeFinancialHealth,
  generateStrategicRecommendations,
} from '../shared/analyticsEngine.ts';
import {
  BUILDING_CATALOG_50,
  BUILDING_DOMAIN_META,
  getBuildingModelById,
  getDefaultBuildingModelForTile,
} from '../shared/buildingCatalog.ts';
import {
  DISTRICT_META,
  ECONOMIC_STATE_LABELS,
  formatCurrency,
  getParcelOwnershipStatus,
  getPropertyCategoryShortTag,
  getPropertyDevelopmentInvestment,
  getPropertyEstimatedRoundIncome,
  getPropertyLandSizeSqm,
  getPropertyRentAtLevel,
  getPropertyResaleValue,
  getPropertyUpgradeCost,
  MEGA_CITY_DISTRICTS,
  PROPERTY_GROUP_META,
  PROPERTY_TIER_META,
  TILE_TYPE_LABELS,
  getTileCityDistrict,
} from '../shared/gameCatalog.ts';
import { biText } from '../shared/settings.ts';
import {
  ARCHITECTURE_LABELS,
  getPropertyArchitectureCategory,
} from '../lib/architecture3D.ts';
import type { BoardTile, CorporateEntity, GameSettings, MatchState, PlayerState } from '../shared/types.ts';

export type RightMiniTab = 'deed' | 'analytics';

interface RightCornerMiniPanelProps {
  state: MatchState;
  me: PlayerState | null;
  lang: GameSettings['language'];
  selectedTileIndex: number | null;
  activeTab: RightMiniTab;
  collapsed: boolean;
  docked?: boolean;
  recentlyUpgradedTileIndex: number | null;
  onChangeTab: (tab: RightMiniTab) => void;
  onToggleCollapsed: () => void;
  onSelectTile: (tileIndex: number) => void;
  onFocusTile: (tileIndex: number) => void;
  onStreetViewTile?: (tileIndex: number) => void;
  onOpenFullDeed: (tileIndex: number) => void;
  onAction: (type: string, payload?: Record<string, unknown>) => void;
  onOpenBankingWithLoan: (gap: number) => void;
  onOpenTakeover: (companyId: string) => void;
  onOpenFullBI: (subTab?: 'empire' | 'banking' | 'stocks' | 'lucky') => void;
}

const RISK_META: Record<
  'low' | 'moderate' | 'elevated' | 'critical',
  { labelTh: string; labelEn: string; textClass: string; borderClass: string }
> = {
  low: {
    labelTh: 'แข็งแกร่ง',
    labelEn: 'Strong',
    textClass: 'text-emerald-300',
    borderClass: 'border-emerald-500/40',
  },
  moderate: {
    labelTh: 'สมดุล',
    labelEn: 'Balanced',
    textClass: 'text-sky-300',
    borderClass: 'border-sky-500/40',
  },
  elevated: {
    labelTh: 'ตึงตัว',
    labelEn: 'Tight',
    textClass: 'text-amber-300',
    borderClass: 'border-amber-500/40',
  },
  critical: {
    labelTh: 'วิกฤตสภาพคล่อง',
    labelEn: 'Critical',
    textClass: 'text-rose-400',
    borderClass: 'border-rose-500/50',
  },
};

export const RightCornerMiniPanel: React.FC<RightCornerMiniPanelProps> = ({
  state,
  me,
  lang,
  selectedTileIndex,
  activeTab,
  collapsed,
  docked = true,
  recentlyUpgradedTileIndex,
  onChangeTab,
  onToggleCollapsed,
  onSelectTile,
  onFocusTile,
  onStreetViewTile,
  onOpenFullDeed,
  onAction,
  onOpenBankingWithLoan,
  onOpenTakeover,
  onOpenFullBI,
}) => {
  const isThai = lang !== 'en';
  const [confirmSellTileIndex, setConfirmSellTileIndex] = useState<number | null>(null);

  const myOwnedDeeds = useMemo<BoardTile[]>(
    () =>
      me
        ? state.tiles.filter((t) => t.tileType === 'property' && t.ownerId === me.id)
        : [],
    [state.tiles, me]
  );

  // Pick tile to inspect: user-selected tile > player's standing tile > first owned deed > first property
  const activeTile: BoardTile | null = useMemo(() => {
    if (selectedTileIndex !== null && state.tiles[selectedTileIndex]) {
      return state.tiles[selectedTileIndex];
    }
    if (me && state.tiles[me.position]) {
      return state.tiles[me.position];
    }
    if (myOwnedDeeds.length > 0) return myOwnedDeeds[0];
    return state.tiles.find((t) => t.tileType === 'property') || state.tiles[0] || null;
  }, [selectedTileIndex, state.tiles, me, myOwnedDeeds]);

  const owner = useMemo(
    () => (activeTile?.ownerId ? state.players.find((p) => p.id === activeTile.ownerId) || null : null),
    [activeTile?.ownerId, state.players]
  );

  const corpOnTile: CorporateEntity | null = useMemo(
    () =>
      activeTile
        ? (state.corporations || []).find((c) => c.tileIndex === activeTile.index) || null
        : null,
    [activeTile, state.corporations]
  );

  const groupInfo = useMemo(() => {
    if (!activeTile || activeTile.tileType !== 'property') {
      return { total: 0, ownedByOwner: 0, hasMonopoly: false, color: '#D4AF37', label: '' };
    }
    const groupTiles = activeTile.propertyGroup
      ? state.tiles.filter((t) => t.propertyGroup === activeTile.propertyGroup)
      : state.tiles.filter((t) => t.district === activeTile.district && t.tileType === 'property');
    const ownedByOwner = activeTile.ownerId
      ? groupTiles.filter((t) => t.ownerId === activeTile.ownerId).length
      : 0;
    const hasMonopoly = Boolean(activeTile.ownerId && groupTiles.length > 0 && ownedByOwner === groupTiles.length);
    const groupMeta = activeTile.propertyGroup ? PROPERTY_GROUP_META[activeTile.propertyGroup] : null;
    return {
      total: groupTiles.length,
      ownedByOwner,
      hasMonopoly,
      color: activeTile.groupColor || groupMeta?.color || DISTRICT_META[activeTile.district].color,
      label: groupMeta
        ? isThai
          ? groupMeta.nameTh
          : groupMeta.nameEn
        : DISTRICT_META[activeTile.district].label,
    };
  }, [activeTile, state.tiles, isThai]);

  const empire = useMemo(
    () => (me ? computeEmpireOverview(state, me.id) : null),
    [state, me]
  );

  const health = useMemo(
    () => (me ? computeFinancialHealth(state, me.id) : null),
    [state, me]
  );

  const topRec = useMemo(() => {
    if (!me) return null;
    const recs = generateStrategicRecommendations(state, me.id);
    return recs[0] || null;
  }, [state, me]);

  // Nearest group monopoly opportunity for quick analytics
  const closestGroupProgress = useMemo(() => {
    if (!me) return null;
    const groupMap = new Map<string, { id: string; owned: number; total: number; color: string; name: string }>();
    for (const t of state.tiles) {
      if (t.tileType !== 'property' || !t.propertyGroup) continue;
      const gMeta = PROPERTY_GROUP_META[t.propertyGroup];
      const existing = groupMap.get(t.propertyGroup) || {
        id: t.propertyGroup,
        owned: 0,
        total: 0,
        color: t.groupColor || gMeta?.color || '#D4AF37',
        name: gMeta ? (isThai ? gMeta.nameTh : gMeta.nameEn) : t.propertyGroup,
      };
      existing.total += 1;
      if (t.ownerId === me.id) existing.owned += 1;
      groupMap.set(t.propertyGroup, existing);
    }
    const candidates = Array.from(groupMap.values())
      .filter((g) => g.owned > 0)
      .sort((a, b) => b.owned / b.total - a.owned / a.total);
    return candidates[0] || null;
  }, [state.tiles, me, isThai]);

  // Sparkline SVG points for Mini Analytics (MUST stay above early return to obey React Rules of Hooks)
  const sparkPoints = useMemo(() => {
    const hist = empire?.history || [];
    if (hist.length < 2) return null;
    const vals = hist.slice(-10).map((p) => p.netWorth);
    const minV = Math.min(...vals);
    const maxV = Math.max(...vals);
    const span = Math.max(1, maxV - minV);
    const w = 244;
    const h = 44;
    const pts = vals.map((v, i) => {
      const x = (i / Math.max(1, vals.length - 1)) * w;
      const y = h - 4 - ((v - minV) / span) * (h - 10);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    });
    return { line: pts.join(' '), area: `0,${h} ${pts.join(' ')} ${w},${h}`, delta: vals[vals.length - 1] - vals[0] };
  }, [empire?.history]);

  // Portfolio allocation percentages (MUST stay above early return to obey React Rules of Hooks)
  const portfolioSegments = useMemo(() => {
    if (!empire) return [];
    const total = Math.max(
      1,
      empire.availableCash + empire.propertyValue + empire.businessValue + empire.stockValue
    );
    return [
      { key: 'cash', label: isThai ? 'เงินสด' : 'Cash', value: empire.availableCash, pct: (empire.availableCash / total) * 100, color: '#F5C84C' },
      { key: 'prop', label: isThai ? 'โฉนด' : 'Deeds', value: empire.propertyValue, pct: (empire.propertyValue / total) * 100, color: '#34D399' },
      { key: 'biz', label: isThai ? 'กิจการ' : 'Biz', value: empire.businessValue, pct: (empire.businessValue / total) * 100, color: '#38BDF8' },
      { key: 'stock', label: isThai ? 'หุ้น' : 'Stocks', value: empire.stockValue, pct: (empire.stockValue / total) * 100, color: '#A78BFA' },
    ];
  }, [empire, isThai]);

  // Collapsed compact rail docked cleanly on right edge without obstructing any 3D board slots
  if (collapsed) {
    if (docked) {
      return (
        <aside className="w-11 shrink-0 h-full bg-[#060A14] border-l border-[#00E5FF]/35 flex flex-col items-center py-3 gap-3 z-20">
          <button
            type="button"
            onClick={onToggleCollapsed}
            className="w-8 h-8 rounded-lg bg-[#0D1528] hover:bg-[#162442] border border-[#00E5FF]/50 text-[#00E5FF] flex items-center justify-center transition-colors cursor-pointer"
            title={biText(lang, 'เปิดแผงบริหารอสังหาฯ & วิเคราะห์', 'Expand Property Management Panel')}
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => {
              onChangeTab('deed');
              onToggleCollapsed();
            }}
            className="w-8 h-8 rounded-lg bg-[#0B1222] hover:bg-[#162442] border border-[#D4AF37]/40 text-[#FFD166] flex items-center justify-center transition-colors cursor-pointer"
            title={biText(lang, 'โฉนดที่ดิน', 'Property Deed')}
          >
            <FileText className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => {
              onChangeTab('analytics');
              onToggleCollapsed();
            }}
            className="w-8 h-8 rounded-lg bg-[#0B1222] hover:bg-[#162442] border border-white/15 text-slate-300 hover:text-[#00E5FF] flex items-center justify-center transition-colors cursor-pointer"
            title={biText(lang, 'วิเคราะห์ธุรกิจ', 'Portfolio Analytics')}
          >
            <BarChart3 className="w-4 h-4" />
          </button>
          {myOwnedDeeds.length > 0 && (
            <div
              className="mt-auto mb-1 text-center font-mono tabular-nums text-[11px] font-extrabold text-[#00FF9D]"
              title={biText(lang, 'จำนวนโฉนดที่ถือครอง', 'Owned Properties')}
            >
              {myOwnedDeeds.length}
            </div>
          )}
        </aside>
      );
    }
    return (
      <div className="absolute top-3 right-3 z-20 pointer-events-auto">
        <button
          type="button"
          onClick={onToggleCollapsed}
          className="flex items-center gap-2 px-3 py-2 rounded-xl bg-[#060A14] border border-[#00E5FF]/55 text-[#00E5FF] hover:border-[#FFD166] shadow-[0_12px_32px_rgba(0,0,0,0.85)] transition-colors cursor-pointer"
          title={biText(lang, 'เปิดแผงบริหารอสังหาฯ & วิเคราะห์', 'Open Property & Analytics Panel')}
        >
          <ChevronLeft className="w-4 h-4 shrink-0" />
          <FileText className="w-3.5 h-3.5 shrink-0" />
          <span className="text-xs font-extrabold whitespace-nowrap">
            {biText(lang, 'โฉนด & วิเคราะห์', 'Deed & BI')}
          </span>
          {myOwnedDeeds.length > 0 && (
            <span className="font-mono tabular-nums text-[11px] font-extrabold text-[#00FF9D] pl-1 border-l border-white/15">
              {myOwnedDeeds.length}
            </span>
          )}
        </button>
      </div>
    );
  }

  const isRecentlyUpgraded = Boolean(
    activeTile && recentlyUpgradedTileIndex !== null && recentlyUpgradedTileIndex === activeTile.index
  );
  const tierMeta = activeTile ? PROPERTY_TIER_META[activeTile.developmentLevel] || PROPERTY_TIER_META[0] : null;
  const upgradeCost = activeTile ? getPropertyUpgradeCost(activeTile) : 0;
  const resaleValue = activeTile ? getPropertyResaleValue(activeTile) : 0;
  const landSizeSqm = activeTile ? getPropertyLandSizeSqm(activeTile) : 0;
  const estRoundIncome = activeTile && activeTile.tileType === 'property' ? getPropertyEstimatedRoundIncome(state, activeTile) : 0;
  const totalCapitalInvested =
    activeTile && activeTile.tileType === 'property'
      ? Math.max(1, activeTile.purchasePrice + getPropertyDevelopmentInvestment(activeTile))
      : 0;
  const roiPctPerRound = totalCapitalInvested > 0 ? (estRoundIncome / totalCapitalInvested) * 100 : 0;
  const paybackRounds = estRoundIncome > 0 ? Math.ceil(totalCapitalInvested / estRoundIncome) : null;
  const parcelVisual = activeTile ? getParcelOwnershipStatus(state, activeTile, me?.id ?? null) : null;
  const categoryShortTag = activeTile ? getPropertyCategoryShortTag(activeTile) : '';
  const businessesOnActiveTile = activeTile
    ? state.businesses.filter((b) => b.tileIndex === activeTile.index)
    : [];
  const activeTileAuction =
    activeTile && state.activeAuction?.status === 'active' && state.activeAuction.tileIndex === activeTile.index
      ? state.activeAuction
      : null;
  const activeTakeoverAuctionOnTile =
    activeTile && state.activeTakeoverAuction?.status === 'active' && state.activeTakeoverAuction.tileIndex === activeTile.index
      ? state.activeTakeoverAuction
      : null;
  const currentRent =
    activeTile && activeTile.tileType === 'property'
      ? getPropertyRentAtLevel(activeTile, activeTile.developmentLevel, groupInfo.hasMonopoly)
      : 0;
  const nextLevelRent =
    activeTile && activeTile.tileType === 'property' && activeTile.developmentLevel < 5
      ? getPropertyRentAtLevel(activeTile, activeTile.developmentLevel + 1, groupInfo.hasMonopoly)
      : currentRent;
  const canDirectBuy = Boolean(
    me &&
      !me.isBankrupt &&
      activeTile &&
      activeTile.tileType === 'property' &&
      activeTile.ownerId === null &&
      (state.rules.sandboxMode || me.position === activeTile.index)
  );
  const isConfirmingSell = activeTile !== null && confirmSellTileIndex === activeTile.index;

  const riskBadge = health ? RISK_META[health.riskRating] : RISK_META.low;

  const containerClass = docked
    ? `w-[300px] xl:w-[328px] shrink-0 h-full flex flex-col overflow-hidden bg-[#060A14] border-l z-20 tier-card-smooth ${
        isRecentlyUpgraded && activeTab === 'deed'
          ? 'border-[#FFD166] animate-tier-rise'
          : 'border-[#00E5FF]/35'
      }`
    : `absolute top-3 right-3 z-20 w-[296px] xl:w-[320px] max-h-[calc(100vh-146px)] flex flex-col overflow-hidden rounded-2xl bg-[#060A14] border pointer-events-auto tier-card-smooth ${
        isRecentlyUpgraded && activeTab === 'deed'
          ? 'border-[#FFD166] animate-tier-rise'
          : 'border-[#00E5FF]/45 shadow-[0_20px_56px_rgba(0,0,0,0.92)]'
      }`;

  return (
    <aside
      className={containerClass}
      aria-label={biText(lang, 'แผงบริหารอสังหาริมทรัพย์และวิเคราะห์ธุรกิจ', 'Corporate Property Management & Analytics Panel')}
    >
      {/* Neon Cyan to Metallic Gold Executive Top Accent Line */}
      <div
        className="h-[2px] w-full shrink-0 bg-gradient-to-r from-[#00E5FF] via-[#D4AF37] to-[#7C3AED]"
        aria-hidden="true"
      />

      {/* Compact Top Segmented Header */}
      <div className="px-3 py-2 bg-[#090F1E] border-b border-[#00E5FF]/20 flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-1 p-0.5 rounded-lg bg-[#04070E] border border-white/10 flex-1">
          <button
            type="button"
            onClick={() => onChangeTab('deed')}
            className={`flex-1 py-1.5 px-2 rounded-md text-xs font-extrabold flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer ${
              activeTab === 'deed'
                ? 'bg-[#00E5FF] text-[#050811]'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            <FileText className="w-3.5 h-3.5 shrink-0" />
            <span>{biText(lang, 'บริหารโฉนด', 'Property')}</span>
          </button>
          <button
            type="button"
            onClick={() => onChangeTab('analytics')}
            className={`flex-1 py-1.5 px-2 rounded-md text-xs font-extrabold flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer ${
              activeTab === 'analytics'
                ? 'bg-[#D4AF37] text-[#050811]'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            <BarChart3 className="w-3.5 h-3.5 shrink-0" />
            <span>{biText(lang, 'วิเคราะห์พอร์ต', 'Analytics')}</span>
          </button>
        </div>

        <button
          type="button"
          onClick={onToggleCollapsed}
          className="p-1.5 rounded-lg bg-[#0E172B] hover:bg-[#162544] border border-white/15 text-slate-200 hover:text-[#00E5FF] transition-colors shrink-0 cursor-pointer"
          title={biText(lang, 'พับแผงด้านขวา', 'Collapse Panel')}
        >
          <ChevronRight className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Scrollable Body */}
      <div className="flex-1 overflow-y-auto p-3 space-y-2.5">
        {activeTab === 'deed' ? (
          activeTile ? (
            <>
              {/* Deed Identity Header (Zero Static Pills — Clean Corporate Typography) */}
              <div className="flex items-start justify-between gap-2 pb-2 border-b border-white/10">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 text-[11px] font-bold">
                    <span
                      className="w-2.5 h-2.5 rounded-[2px] shrink-0"
                      style={{ backgroundColor: parcelVisual?.hex || groupInfo.color }}
                    />
                    <span className="font-mono text-[#00E5FF] shrink-0">
                      {activeTile.deedNumber || `LOT #${String(activeTile.index + 1).padStart(2, '0')}`}
                    </span>
                    <span aria-hidden="true" className="text-slate-600">·</span>
                    <span className="font-mono text-[#FFD166] shrink-0">{categoryShortTag}</span>
                    <span aria-hidden="true" className="text-slate-600">·</span>
                    <span className="truncate text-slate-300">
                      {isThai
                        ? MEGA_CITY_DISTRICTS[getTileCityDistrict(activeTile)].nameTh
                        : MEGA_CITY_DISTRICTS[getTileCityDistrict(activeTile)].nameEn}
                    </span>
                  </div>
                  <h3 className="text-base font-extrabold text-white leading-snug truncate mt-1">
                    {activeTile.name}
                  </h3>
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 mt-1 text-[11px] font-bold">
                    {parcelVisual && (
                      <span style={{ color: parcelVisual.hex }}>
                        {isThai ? parcelVisual.labelTh : parcelVisual.labelEn}
                      </span>
                    )}
                    {activeTile.tileType === 'property' && (
                      <>
                        <span aria-hidden="true" className="text-slate-600">·</span>
                        <span className="font-mono tabular-nums text-slate-300">
                          LOT #{String(activeTile.index + 1).padStart(2, '0')}/60
                        </span>
                        <span aria-hidden="true" className="text-slate-600">·</span>
                        <span className="font-mono tabular-nums text-[#7DD3FC]">
                          {landSizeSqm.toLocaleString('en-US')} {isThai ? 'ตร.ม.' : 'm²'}
                        </span>
                      </>
                    )}
                  </div>
                  {activeTile.tileType === 'property' && (
                    <div className="text-[11px] text-slate-400 font-semibold truncate mt-0.5">
                      {isThai
                        ? ARCHITECTURE_LABELS[getPropertyArchitectureCategory(activeTile)].th
                        : ARCHITECTURE_LABELS[getPropertyArchitectureCategory(activeTile)].en}
                      {groupInfo.total > 0 && (
                        <span>
                          {' · '}
                          {groupInfo.label} ({groupInfo.ownedByOwner}/{groupInfo.total})
                        </span>
                      )}
                    </div>
                  )}
                </div>

                <div className="flex flex-col gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => onFocusTile(activeTile.index)}
                    className="p-1.5 rounded-lg bg-[#0D1528] hover:bg-[#172645] border border-[#00E5FF]/45 text-[#00E5FF] transition-colors cursor-pointer"
                    title={biText(lang, 'โฟกัสที่ดินแปลงนี้ (Land Inspect)', 'Focus Selected Property')}
                  >
                    <Crosshair className="w-3.5 h-3.5" />
                  </button>
                  {onStreetViewTile && (
                    <button
                      type="button"
                      onClick={() => onStreetViewTile(activeTile.index)}
                      className="p-1.5 rounded-lg bg-[#0D1528] hover:bg-[#172645] border border-[#D4AF37]/45 text-[#FFD166] transition-colors cursor-pointer"
                      title={biText(lang, 'มุมมองระดับถนน (Street View)', 'Street-Level View')}
                    >
                      <Eye className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>

              {activeTile.tileType === 'property' ? (
                <>
                  {/* Live Auction Status Card when tile is actively in auction */}
                  {(activeTileAuction || activeTakeoverAuctionOnTile) && (
                    <div className="p-2.5 rounded-xl bg-[#0A1A30] border border-[#38BDF8] space-y-1.5">
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="font-extrabold text-[#38BDF8] flex items-center gap-1">
                          <Gavel className="w-3.5 h-3.5 shrink-0" />
                          {biText(lang, 'สถานะประมูลสด', 'Live Auction')}
                        </span>
                        <span className="font-mono tabular-nums font-bold text-white">
                          {activeTileAuction
                            ? `${Math.max(0, Math.ceil((activeTileAuction.endsAt - Date.now()) / 1000))}s`
                            : biText(lang, 'เปิดรับประมูล', 'Active')}
                        </span>
                      </div>
                      <div className="text-xs text-slate-200 font-mono tabular-nums">
                        {biText(lang, 'ราคาปัจจุบัน', 'Current Bid')}:{' '}
                        <strong className="text-[#FDE047]">
                          {formatCurrency(activeTileAuction ? activeTileAuction.currentBid : activeTakeoverAuctionOnTile!.currentBid)}
                        </strong>
                      </div>
                      {activeTileAuction && me && !me.isBankrupt && activeTileAuction.sellerId !== me.id && (() => {
                        const nextBid = activeTileAuction.highestBidderId
                          ? activeTileAuction.currentBid + 15_000
                          : activeTileAuction.startingBid;
                        const canBid = me.cash >= nextBid;
                        return (
                          <button
                            type="button"
                            disabled={!canBid}
                            onClick={() => onAction('game:place_bid', { amount: nextBid })}
                            className="w-full py-1.5 text-xs font-extrabold bg-[#38BDF8] hover:bg-sky-300 disabled:opacity-45 text-[#050810] rounded-lg cursor-pointer"
                          >
                            {biText(lang, `เสนอราคา ${formatCurrency(nextBid)}`, `Place Bid (${formatCurrency(nextBid)})`)}
                          </button>
                        );
                      })()}
                    </div>
                  )}

                  {/* 5-Level Development Evolution Strip */}
                  <div className="p-2.5 rounded-xl bg-[#0B1222] border border-[#D4AF37]/30 space-y-1.5">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-extrabold text-[#FCE38A] truncate">
                        {tierMeta?.name || 'ที่ดินเปล่า'}
                      </span>
                      <span className="font-mono tabular-nums font-bold text-white shrink-0">
                        Lv.{activeTile.developmentLevel}/5
                        {groupInfo.hasMonopoly ? ' ★×1.35' : ''}
                      </span>
                    </div>
                    <div className="grid grid-cols-5 gap-1">
                      {[1, 2, 3, 4, 5].map((lv) => {
                        const active = activeTile.developmentLevel >= lv;
                        return (
                          <div key={lv} className="h-1.5 rounded-full bg-[#162038] overflow-hidden">
                            <div
                              className={`h-full rounded-full tier-bar-fill ${
                                lv === 5
                                  ? 'bg-gradient-to-r from-[#D4AF37] to-[#FDE047]'
                                  : 'bg-gradient-to-r from-emerald-500 to-emerald-300'
                              }`}
                              style={{ transform: `scaleX(${active ? 1 : 0})` }}
                            />
                          </div>
                        );
                      })}
                    </div>
                    {activeTile.developmentLevel < 5 && (
                      <div className="flex items-center justify-between text-[11px] text-slate-300 pt-0.5">
                        <span>{biText(lang, `อัปเกรด Lv.${activeTile.developmentLevel + 1}`, `Next Lv.${activeTile.developmentLevel + 1}`)}</span>
                        <span className="font-mono tabular-nums text-emerald-300 font-bold">
                          +{formatCurrency(Math.max(0, nextLevelRent - currentRent))}/{biText(lang, 'ครั้ง', 'hit')}
                        </span>
                      </div>
                    )}
                  </div>

                  {/* Corporate Valuation & ROI Metrics Grid (6 Key Investment Metrics) */}
                  <div className="grid grid-cols-2 gap-1.5 text-xs">
                    <div className="p-2 rounded-lg bg-[#0A1120] border border-white/10">
                      <div className="text-[10px] text-slate-400 uppercase tracking-wide">
                        {biText(lang, 'ราคาที่ดินตั้งต้น', 'Land Price')}
                      </div>
                      <div className="font-mono tabular-nums text-sm font-extrabold text-white mt-0.5">
                        {formatCurrency(activeTile.purchasePrice)}
                      </div>
                      <div className="font-mono tabular-nums text-[10px] text-slate-400">
                        {biText(lang, 'ขายคืน', 'Resale')}: {formatCurrency(resaleValue)}
                      </div>
                    </div>
                    <div className="p-2 rounded-lg bg-[#0A1120] border border-[#D4AF37]/30">
                      <div className="text-[10px] text-slate-400 uppercase tracking-wide">
                        {biText(lang, 'มูลค่าตลาด', 'Market Value')}
                      </div>
                      <div className="font-mono tabular-nums text-sm font-extrabold text-[#FFD166] mt-0.5">
                        {formatCurrency(activeTile.marketValue)}
                      </div>
                      <div className={`text-[10px] font-bold ${activeTile.isMortgaged ? 'text-[#FF3B5C]' : 'text-[#00FF9D]'}`}>
                        {activeTile.isMortgaged
                          ? biText(lang, 'ติดจำนอง', 'Mortgaged')
                          : activeTileAuction
                          ? biText(lang, 'กำลังประมูล', 'In Auction')
                          : biText(lang, 'ปลอดภาระ', 'Clear Title')}
                      </div>
                    </div>
                    <div className="p-2 rounded-lg bg-[#0A1120] border border-[#00FF9D]/25">
                      <div className="text-[10px] text-slate-400 uppercase tracking-wide">
                        {biText(lang, 'รายได้ค่าเช่า', 'Rental Income')}
                      </div>
                      <div className="font-mono tabular-nums text-sm font-extrabold text-[#00FF9D] mt-0.5">
                        {formatCurrency(currentRent)}
                      </div>
                      <div className="font-mono tabular-nums text-[10px] text-slate-400">
                        ~{formatCurrency(estRoundIncome)}/{biText(lang, 'รอบ', 'rnd')}
                      </div>
                    </div>
                    <div className="p-2 rounded-lg bg-[#0A1120] border border-[#00E5FF]/30">
                      <div className="text-[10px] text-slate-400 uppercase tracking-wide">
                        {biText(lang, 'ผลตอบแทน (ROI)', 'Est. ROI / Rnd')}
                      </div>
                      <div className="font-mono tabular-nums text-sm font-extrabold text-[#00E5FF] mt-0.5">
                        {roiPctPerRound.toFixed(1)}%
                      </div>
                      <div className="font-mono tabular-nums text-[10px] text-slate-400">
                        {paybackRounds
                          ? biText(lang, `คืนทุน ~${paybackRounds} รอบ`, `Payback ~${paybackRounds}r`)
                          : biText(lang, 'รอพัฒนา', 'Undeveloped')}
                      </div>
                    </div>
                    <div className="p-2 rounded-lg bg-[#0A1120] border border-white/10">
                      <div className="text-[10px] text-slate-400 uppercase tracking-wide">
                        {biText(lang, 'เจ้าของกรรมสิทธิ์', 'Owner')}
                      </div>
                      <div className="font-bold text-white truncate flex items-center gap-1.5 mt-0.5">
                        {owner && (
                          <span
                            className="w-2.5 h-2.5 rounded-sm shrink-0"
                            style={{ backgroundColor: owner.color }}
                          />
                        )}
                        <span className="truncate">{owner?.name || biText(lang, 'ว่างพร้อมขาย', 'Available')}</span>
                      </div>
                    </div>
                    <div className="p-2 rounded-lg bg-[#0A1120] border border-white/10">
                      <div className="text-[10px] text-slate-400 uppercase tracking-wide">
                        {biText(lang, 'ต้นทุนอัปเกรด', 'Upgrade Cost')}
                      </div>
                      <div className="font-mono tabular-nums text-sm font-extrabold text-[#E2E8F0] mt-0.5">
                        {activeTile.developmentLevel >= 5
                          ? biText(lang, 'สูงสุดแล้ว', 'MAX Lv.5')
                          : formatCurrency(upgradeCost)}
                      </div>
                    </div>
                  </div>

                  {/* Owner 50-Model Blueprint Selector (Compact) */}
                  {activeTile.ownerId === me?.id && (
                    <div className="p-2 rounded-lg bg-[#0A101E] border border-[#D4AF37]/30 space-y-1">
                      <div className="text-[11px] font-bold text-[#FCE38A] flex items-center justify-between">
                        <span>{biText(lang, 'แบบอาคาร 3 มิติ', '3D Blueprint')}</span>
                        <span className="font-mono text-slate-300">
                          #{getBuildingModelById(
                            activeTile.buildingModelId ||
                              getDefaultBuildingModelForTile(
                                activeTile.index,
                                activeTile.district,
                                activeTile.purchasePrice
                              )
                          ).number}/50
                        </span>
                      </div>
                      <select
                        value={
                          activeTile.buildingModelId ||
                          getDefaultBuildingModelForTile(
                            activeTile.index,
                            activeTile.district,
                            activeTile.purchasePrice
                          )
                        }
                        onChange={(e) =>
                          onAction('game:select_building', {
                            tileIndex: activeTile.index,
                            buildingModelId: e.target.value,
                          })
                        }
                        className="w-full px-2 py-1.5 rounded-md bg-[#050914] border border-[#D4AF37]/40 text-xs font-semibold text-white focus:outline-none focus:border-[#FCE38A]"
                      >
                        {Object.entries(BUILDING_DOMAIN_META).map(([domKey, domMeta]) => (
                          <optgroup key={domKey} label={isThai ? domMeta.labelTh : domMeta.labelEn}>
                            {BUILDING_CATALOG_50.filter((b) => b.domain === domKey).map((b) => (
                              <option key={b.id} value={b.id}>
                                #{String(b.number).padStart(2, '0')} {isThai ? b.nameTh : b.nameEn}
                              </option>
                            ))}
                          </optgroup>
                        ))}
                      </select>
                    </div>
                  )}

                  {/* Quick Deed Action Buttons */}
                  <div className="flex flex-wrap gap-1.5 pt-0.5">
                    {canDirectBuy && me && me.cash >= activeTile.purchasePrice && (
                      <button
                        type="button"
                        onClick={() => onAction('game:buy_property', { tileIndex: activeTile.index })}
                        className="flex-1 py-2 px-2.5 text-xs font-extrabold bg-gradient-to-r from-[#FDE047] via-[#E5B84B] to-[#C69222] text-[#050810] rounded-lg hover:brightness-110 whitespace-nowrap cursor-pointer"
                      >
                        {biText(lang, 'ซื้อโฉนด', 'Buy')} ({formatCurrency(activeTile.purchasePrice)})
                      </button>
                    )}
                    {canDirectBuy && me && me.cash < activeTile.purchasePrice && (
                      <button
                        type="button"
                        onClick={() => onOpenBankingWithLoan(activeTile.purchasePrice - me.cash)}
                        className="flex-1 py-2 px-2.5 text-xs font-extrabold bg-amber-400 hover:bg-amber-300 text-[#050810] rounded-lg whitespace-nowrap cursor-pointer"
                      >
                        {biText(lang, 'กู้ฉุกเฉินซื้อ', 'Loan to Buy')}
                      </button>
                    )}
                    {activeTile.ownerId === null && me && !canDirectBuy && (
                      <div className="flex-1 py-2 px-2.5 text-[11px] font-semibold bg-[#0B1221] border border-slate-700/80 text-slate-400 rounded-lg text-center">
                        {biText(lang, 'เดินมาตกช่องนี้เพื่อซื้อ', 'Land here to buy')}
                      </div>
                    )}
                    {activeTile.ownerId === me?.id && (
                      <button
                        type="button"
                        disabled={activeTile.developmentLevel >= 5 || activeTile.isMortgaged || (me?.cash || 0) < upgradeCost}
                        onClick={() => onAction('game:upgrade_property', { tileIndex: activeTile.index })}
                        className="flex-1 py-2 px-2.5 text-xs font-extrabold bg-gradient-to-r from-[#FDE047] via-[#E5B84B] to-[#C69222] text-[#050810] rounded-lg hover:brightness-110 disabled:opacity-45 disabled:cursor-not-allowed whitespace-nowrap cursor-pointer"
                      >
                        {activeTile.developmentLevel >= 5
                          ? biText(lang, 'ระดับสูงสุด', 'Max Lv.5')
                          : `${biText(lang, 'อัปเกรด', 'Up')} Lv.${activeTile.developmentLevel + 1} (${formatCurrency(upgradeCost)})`}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onOpenFullDeed(activeTile.index)}
                      className="py-2 px-3 text-xs font-extrabold bg-[#0D1526] border border-[#D4AF37] text-[#FCE38A] rounded-lg hover:bg-[#172440] whitespace-nowrap cursor-pointer"
                    >
                      {biText(lang, 'โฉนดเต็ม', 'Full Deed')}
                    </button>

                    {/* Owner Quick Sell & Auction Row */}
                    {activeTile.ownerId === me?.id && (
                      <div className="w-full grid grid-cols-2 gap-1.5">
                        <button
                          type="button"
                          disabled={Boolean(state.activeAuction) || businessesOnActiveTile.length > 0}
                          onClick={() => onAction('game:start_auction', { tileIndex: activeTile.index })}
                          className="py-1.5 px-2 text-[11px] font-bold bg-sky-500/15 hover:bg-sky-500/25 disabled:opacity-40 border border-sky-400/40 text-sky-200 rounded-lg flex items-center justify-center gap-1 cursor-pointer disabled:cursor-not-allowed"
                        >
                          <Gavel className="w-3 h-3 shrink-0" />
                          <span>{biText(lang, 'เปิดประมูล', 'Auction')}</span>
                        </button>
                        {!isConfirmingSell ? (
                          <button
                            type="button"
                            disabled={businessesOnActiveTile.length > 0}
                            onClick={() => setConfirmSellTileIndex(activeTile.index)}
                            className="py-1.5 px-2 text-[11px] font-bold bg-rose-500/15 hover:bg-rose-500/25 disabled:opacity-40 border border-rose-500/40 text-rose-300 rounded-lg cursor-pointer disabled:cursor-not-allowed"
                          >
                            {biText(lang, `ขายคืน ${formatCurrency(resaleValue)}`, `Sell ${formatCurrency(resaleValue)}`)}
                          </button>
                        ) : (
                          <div className="flex gap-1">
                            <button
                              type="button"
                              onClick={() => {
                                onAction('game:sell_property', { tileIndex: activeTile.index });
                                setConfirmSellTileIndex(null);
                              }}
                              className="flex-1 py-1.5 px-1.5 text-[11px] font-extrabold bg-rose-600 hover:bg-rose-500 text-white rounded-lg cursor-pointer"
                            >
                              {biText(lang, 'ยืนยัน', 'Yes')}
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmSellTileIndex(null)}
                              className="px-2 py-1.5 text-[11px] font-bold bg-white/10 hover:bg-white/20 text-slate-200 rounded-lg cursor-pointer"
                            >
                              {biText(lang, 'ยกเลิก', 'No')}
                            </button>
                          </div>
                        )}
                      </div>
                    )}

                    {corpOnTile && (
                      <button
                        type="button"
                        onClick={() => onOpenTakeover(corpOnTile.id)}
                        className="w-full py-1.5 px-2.5 text-xs font-bold bg-[#111834] border border-[#D4AF37]/60 text-[#FCE38A] rounded-lg hover:bg-[#1C2752] flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <Swords className="w-3.5 h-3.5 shrink-0" />
                        <span className="truncate">
                          {biText(lang, `เทกโอเวอร์: ${corpOnTile.name}`, `Takeover: ${corpOnTile.name}`)}
                        </span>
                      </button>
                    )}
                  </div>

                  {/* Historical Transaction Log (Compact) */}
                  <div className="p-2 rounded-lg bg-[#090F1E] border border-white/10 space-y-1">
                    <div className="flex items-center justify-between text-[11px] font-bold text-[#FCE38A]">
                      <span className="flex items-center gap-1">
                        <History className="w-3 h-3 shrink-0" />
                        {biText(lang, 'ประวัติธุรกรรมโฉนด', 'Transaction History')}
                      </span>
                      <span className="font-mono text-[10px] text-slate-400">
                        {(activeTile.history || []).length}
                      </span>
                    </div>
                    {activeTile.history && activeTile.history.length > 0 ? (
                      <div className="space-y-1 max-h-24 overflow-y-auto pr-0.5">
                        {activeTile.history.slice(0, 4).map((entry, idx) => (
                          <div
                            key={`${entry.round}-${entry.actor}-${idx}`}
                            className="flex items-center justify-between gap-1.5 text-[10px] border-t border-white/5 pt-1 first:border-t-0 first:pt-0"
                          >
                            <div className="min-w-0 truncate">
                              <span className="font-mono text-slate-400 mr-1">R{entry.round}</span>
                              <span className="text-slate-200">{entry.event}</span>
                            </div>
                            <span className="text-[#FCE38A] font-semibold shrink-0 truncate max-w-[92px]">
                              {entry.actor}
                            </span>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className="text-[10px] text-slate-400">
                        {biText(lang, 'ยังไม่มีรายการโอนกรรมสิทธิ์หรืออัปเกรด', 'No deed transactions recorded yet.')}
                      </div>
                    )}
                  </div>
                </>
              ) : (
                <div className="p-2.5 rounded-xl bg-[#0A101E] border border-[#D4AF37]/30 space-y-2 text-xs text-slate-200">
                  <div>
                    {biText(lang, 'พื้นที่พิเศษ', 'Special Zone')}:{' '}
                    <strong className="text-[#FCE38A]">{TILE_TYPE_LABELS[activeTile.tileType]}</strong>
                  </div>
                  {activeTile.tileType === 'bank' && (
                    <button
                      type="button"
                      onClick={() => onOpenFullBI('banking')}
                      className="w-full py-1.5 text-xs font-extrabold bg-blue-600 hover:bg-blue-500 text-white rounded-lg cursor-pointer"
                    >
                      {biText(lang, 'เปิดศูนย์ธนาคาร', 'Open Banking')}
                    </button>
                  )}
                  {activeTile.tileType === 'stock_exchange' && (
                    <button
                      type="button"
                      onClick={() => onOpenFullBI('stocks')}
                      className="w-full py-1.5 text-xs font-extrabold bg-[#D4AF37] text-[#050810] rounded-lg cursor-pointer"
                    >
                      {biText(lang, 'เปิดตลาดหลักทรัพย์', 'Open Stock Market')}
                    </button>
                  )}
                  {activeTile.tileType === 'lucky_wheel' && (
                    <button
                      type="button"
                      onClick={() => onOpenFullBI('lucky')}
                      className="w-full py-1.5 text-xs font-extrabold bg-purple-600 hover:bg-purple-500 text-white rounded-lg cursor-pointer"
                    >
                      {biText(lang, 'เปิดวงล้อแห่งโชค', 'Open Lucky Wheel')}
                    </button>
                  )}
                </div>
              )}

              {/* My Owned Deeds Quick Switcher */}
              <div className="pt-2 border-t border-[#D4AF37]/25 space-y-1.5">
                <div className="flex items-center justify-between text-[11px] font-bold">
                  <span className="text-[#FCE38A] flex items-center gap-1">
                    <Landmark className="w-3 h-3" />
                    {biText(lang, 'โฉนดในพอร์ตของฉัน', 'My Title Deeds')}
                  </span>
                  <span className="font-mono text-slate-300">
                    {myOwnedDeeds.length} {biText(lang, 'แปลง', 'plots')}
                  </span>
                </div>
                {myOwnedDeeds.length === 0 ? (
                  <div className="text-[11px] text-slate-400">
                    {biText(
                      lang,
                      'คลิกที่ช่องบนกระดานเพื่อส่องโฉนด หรือทอยเต๋าเพื่อจับจองที่ดินแปลงแรก',
                      'Click any board tile to inspect its deed or roll to acquire your first plot.'
                    )}
                  </div>
                ) : (
                  <div className="grid grid-cols-2 gap-1.5 max-h-28 overflow-y-auto pr-0.5">
                    {myOwnedDeeds.map((deed) => {
                      const isSel = activeTile?.index === deed.index;
                      const dotColor =
                        deed.groupColor ||
                        (deed.propertyGroup ? PROPERTY_GROUP_META[deed.propertyGroup]?.color : null) ||
                        DISTRICT_META[deed.district].color;
                      return (
                        <button
                          key={deed.id}
                          type="button"
                          onClick={() => {
                            onSelectTile(deed.index);
                            onFocusTile(deed.index);
                          }}
                          className={`px-2 py-1.5 rounded-lg text-left transition-colors flex items-center justify-between gap-1 cursor-pointer border ${
                            isSel
                              ? 'bg-[#172542] border-[#FCE38A] text-white'
                              : 'bg-[#0A101E] border-white/10 text-slate-200 hover:border-[#D4AF37]/50'
                          }`}
                        >
                          <div className="flex items-center gap-1.5 min-w-0">
                            <span
                              className="w-2 h-2 rounded-[2px] shrink-0"
                              style={{ backgroundColor: dotColor }}
                            />
                            <span className="text-[11px] font-semibold truncate">{deed.name}</span>
                          </div>
                          <span className="font-mono text-[10px] font-bold text-[#FCE38A] shrink-0">
                            L{deed.developmentLevel}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            </>
          ) : null
        ) : (
          /* TAB 2: MINI ANALYTICS (LIVE BI SNAPSHOT) */
          empire && health ? (
            <>
              {/* Net Cashflow + Market Rank */}
              <div className="grid grid-cols-2 gap-2">
                <div className="p-2.5 rounded-xl bg-[#0B1222] border border-[#D4AF37]/30">
                  <div className="text-[11px] text-slate-300 flex items-center justify-between">
                    <span>{biText(lang, 'กระแสเงินสด/รอบ', 'Cashflow / Rnd')}</span>
                    {empire.estIncomePerRound >= 0 ? (
                      <TrendingUp className="w-3.5 h-3.5 text-emerald-400" />
                    ) : (
                      <TrendingDown className="w-3.5 h-3.5 text-rose-400" />
                    )}
                  </div>
                  <div
                    className={`font-mono tabular-nums text-sm font-extrabold mt-0.5 ${
                      empire.estIncomePerRound >= 0 ? 'text-emerald-300' : 'text-rose-400'
                    }`}
                  >
                    {empire.estIncomePerRound >= 0 ? '+' : ''}
                    {formatCurrency(empire.estIncomePerRound)}
                  </div>
                </div>

                <div className="p-2.5 rounded-xl bg-[#0B1222] border border-[#D4AF37]/30">
                  <div className="text-[11px] text-slate-300">
                    {biText(lang, 'อันดับ & ส่วนแบ่ง', 'Rank & Share')}
                  </div>
                  <div className="font-mono tabular-nums text-sm font-extrabold text-[#FDE047] mt-0.5">
                    #{empire.marketRank}/{empire.totalActivePlayers} · {empire.marketSharePct}%
                  </div>
                </div>
              </div>

              {/* Financial Risk + Debt Ratio */}
              <div className={`p-2.5 rounded-xl bg-[#0A101E] border ${riskBadge.borderClass} flex items-center justify-between gap-2`}>
                <div className="flex items-center gap-2 min-w-0">
                  {health.riskRating === 'critical' || health.riskRating === 'elevated' ? (
                    <AlertTriangle className={`w-4 h-4 shrink-0 ${riskBadge.textClass}`} />
                  ) : (
                    <ShieldCheck className={`w-4 h-4 shrink-0 ${riskBadge.textClass}`} />
                  )}
                  <div className="min-w-0">
                    <div className="text-[11px] text-slate-300">{biText(lang, 'สุขภาพการเงิน', 'Financial Health')}</div>
                    <div className={`text-xs font-extrabold ${riskBadge.textClass}`}>
                      {isThai ? riskBadge.labelTh : riskBadge.labelEn}
                    </div>
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <div className="text-[10px] text-slate-400">{biText(lang, 'หนี้/สินทรัพย์', 'Debt/Asset')}</div>
                  <div className="font-mono tabular-nums text-xs font-bold text-white">
                    {(health.debtToAssetRatio * 100).toFixed(0)}% · CS {health.creditScore}
                  </div>
                </div>
              </div>

              {/* Mini Net Worth Sparkline */}
              <div className="p-2.5 rounded-xl bg-[#0A101E] border border-white/10 space-y-1.5">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="font-bold text-[#FCE38A]">
                    {biText(lang, 'แนวโน้มมูลค่าสุทธิ', 'Net Worth Trend')}
                  </span>
                  <span className="font-mono tabular-nums text-xs font-extrabold text-white">
                    {formatCurrency(empire.netWorth)}
                  </span>
                </div>
                {sparkPoints ? (
                  <svg viewBox="0 0 244 44" className="w-full h-11 overflow-visible" aria-label="Net worth sparkline">
                    <defs>
                      <linearGradient id="miniGoldGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#F5C84C" stopOpacity="0.35" />
                        <stop offset="100%" stopColor="#F5C84C" stopOpacity="0.02" />
                      </linearGradient>
                    </defs>
                    <polygon points={sparkPoints.area} fill="url(#miniGoldGrad)" />
                    <polyline
                      points={sparkPoints.line}
                      fill="none"
                      stroke="#FDE047"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                ) : (
                  <div className="h-8 flex items-center text-[11px] text-slate-400">
                    {biText(lang, 'กราฟจะเริ่มพล็อตหลังเดินครบรอบแรก', 'Trend plots after round 1 completes.')}
                  </div>
                )}

                {/* Portfolio Allocation Stacked Bar */}
                <div className="space-y-1 pt-1 border-t border-white/10">
                  <div className="h-2 w-full rounded-full bg-[#152038] overflow-hidden flex">
                    {portfolioSegments.map(
                      (seg) =>
                        seg.pct > 0.5 && (
                          <div
                            key={seg.key}
                            style={{ width: `${seg.pct}%`, backgroundColor: seg.color }}
                            title={`${seg.label}: ${formatCurrency(seg.value)}`}
                          />
                        )
                    )}
                  </div>
                  <div className="grid grid-cols-2 gap-x-2 gap-y-0.5 text-[10px]">
                    {portfolioSegments.map((seg) => (
                      <div key={seg.key} className="flex items-center justify-between text-slate-300">
                        <span className="flex items-center gap-1 truncate">
                          <span className="w-2 h-2 rounded-[2px] shrink-0" style={{ backgroundColor: seg.color }} />
                          {seg.label}
                        </span>
                        <span className="font-mono tabular-nums font-bold text-white">
                          {Math.round(seg.pct)}%
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Macro Pulse + Monopoly Progress */}
              <div className="p-2.5 rounded-xl bg-[#0A101E] border border-white/10 space-y-1.5 text-[11px]">
                <div className="flex items-center justify-between text-slate-300">
                  <span>{biText(lang, 'ภาวะเศรษฐกิจ', 'Economy')}</span>
                  <span className="font-bold text-sky-300">
                    {ECONOMIC_STATE_LABELS[state.economy.state] || state.economy.state}
                    {' · '}
                    {biText(lang, 'เฟ้อ', 'Inf')} {(state.economy.inflation * 100).toFixed(1)}%
                  </span>
                </div>
                {closestGroupProgress && (
                  <div className="flex items-center justify-between text-slate-300 pt-1 border-t border-white/10">
                    <span className="flex items-center gap-1.5 truncate">
                      <span
                        className="w-2.5 h-2.5 rounded-[2px] shrink-0"
                        style={{ backgroundColor: closestGroupProgress.color }}
                      />
                      <span className="truncate">{closestGroupProgress.name}</span>
                    </span>
                    <span className="font-mono font-bold text-[#FCE38A] shrink-0">
                      {closestGroupProgress.owned}/{closestGroupProgress.total}
                      {closestGroupProgress.owned === closestGroupProgress.total ? ' ★' : ''}
                    </span>
                  </div>
                )}
              </div>

              {/* #1 Live Strategic Advice */}
              {topRec && (
                <div className="p-2.5 rounded-xl bg-[#0C1426] border border-[#D4AF37]/40 space-y-1.5">
                  <div className="text-[11px] font-extrabold text-[#FCE38A] flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 shrink-0" />
                    <span>{biText(lang, 'คำแนะนำเชิงกลยุทธ์', 'Strategic Insight')}</span>
                  </div>
                  <div className="text-xs font-bold text-white leading-snug">
                    {isThai ? topRec.titleTh : topRec.titleEn}
                  </div>
                  <div className="text-[11px] text-slate-300 leading-relaxed line-clamp-2">
                    {isThai ? topRec.rationaleTh : topRec.rationaleEn}
                  </div>
                </div>
              )}

              <button
                type="button"
                onClick={() => onOpenFullBI('empire')}
                className="w-full py-2 px-3 rounded-lg bg-[#0D1526] border border-[#D4AF37] text-[#FCE38A] hover:bg-[#172440] text-xs font-extrabold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
              >
                <Building2 className="w-3.5 h-3.5" />
                <span>{biText(lang, 'เปิดศูนย์วิเคราะห์ BI เต็มรูปแบบ', 'Open Full BI Dashboard')}</span>
              </button>
            </>
          ) : (
            <div className="p-3 text-xs text-slate-400 text-center">
              {biText(lang, 'ไม่มีข้อมูลวิเคราะห์สำหรับโหมดผู้ชม', 'Analytics unavailable in spectator mode.')}
            </div>
          )
        )}
      </div>
    </aside>
  );
};
