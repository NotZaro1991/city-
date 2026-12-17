import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeftRight,
  Building2,
  CheckCircle2,
  Coins,
  Crosshair,
  Crown,
  FileText,
  Gavel,
  History,
  Landmark,
  Layers,
  Lock,
  ShieldCheck,
  Sparkles,
  Store,
  TrendingUp,
  Unlock,
  X,
} from 'lucide-react';
import {
  BUILDING_CATALOG_50,
  getBuildingModelById,
  getDefaultBuildingModelForTile,
} from '../shared/buildingCatalog.ts';
import {
  DISTRICT_META,
  getParcelOwnershipStatus,
  getPropertyDevelopmentInvestment,
  getPropertyEstimatedRoundIncome,
  getPropertyLandSizeSqm,
  getPropertyRentAtLevel,
  getPropertyResaleValue,
  getPropertyUpgradeCost,
  getTileCityDistrict,
  MEGA_CITY_DISTRICTS,
  PROPERTY_CATEGORY_META,
  PROPERTY_GROUP_META,
  PROPERTY_RENT_LEVEL_MULTIPLIERS,
  PROPERTY_TIER_META,
  RANK_BADGE_META,
  TILE_TYPE_LABELS,
} from '../shared/gameCatalog.ts';
import type { BoardTile, MatchState, PlayerState, PropertyCategory } from '../shared/types.ts';
import { soundFx } from '../lib/soundFx.ts';

interface PropertyDeedModalProps {
  state: MatchState;
  tile: BoardTile;
  myPlayer: PlayerState | null;
  isMyTurn: boolean;
  isThai: boolean;
  onClose: () => void;
  onAction: (action: string, payload?: Record<string, unknown>) => unknown;
  onFocusTile: (tileIndex: number) => void;
  onOpenBusinessTab: () => void;
  onOpenTakeoverTab: (companyId?: string) => void;
  onRequestLoan: (amount: number) => unknown;
}

const fmt = (n: number) => `฿${Math.round(n).toLocaleString('th-TH')}`;

/**
 * Dynamic bespoke architectural SVG illustration for the Official Property Deed.
 * Adapts to PropertyCategory (8 types) + developmentLevel (0..5) + group color + mortgage seal.
 */
function DeedArchitectureIllustration({
  category,
  level,
  groupColor,
  isMortgaged,
  isOwned,
}: {
  category: PropertyCategory;
  level: number;
  groupColor: string;
  isMortgaged: boolean;
  isOwned: boolean;
}) {
  const accent = isMortgaged ? '#64748B' : groupColor;
  const skyTop = isMortgaged ? '#0D1320' : '#070C18';
  const skyBot = isMortgaged ? '#182132' : '#101B33';
  const glassFill = isMortgaged ? '#475569' : '#1E3A5F';
  const windowLit = isMortgaged ? '#94A3B8' : '#FCE38A';
  const floors = Math.max(1, level);

  return (
    <svg
      viewBox="0 0 360 156"
      className="w-full h-[144px] rounded-md border border-[#D4AF37]/55 bg-[#070C18]"
      role="img"
      aria-label="Property architecture illustration"
    >
      <defs>
        <linearGradient id={`deedSky_${category}_${level}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={skyTop} />
          <stop offset="100%" stopColor={skyBot} />
        </linearGradient>
        <linearGradient id={`deedGround_${category}`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#0C1324" />
          <stop offset="50%" stopColor="#16223C" />
          <stop offset="100%" stopColor="#0C1324" />
        </linearGradient>
      </defs>

      {/* Sky & architectural gold blueprint grid */}
      <rect x="0" y="0" width="360" height="156" fill={`url(#deedSky_${category}_${level})`} />
      <g stroke="#D4AF37" strokeOpacity="0.16" strokeWidth="0.7">
        {[24, 48, 72, 96, 120].map((y) => (
          <line key={y} x1="0" y1={y} x2="360" y2={y} />
        ))}
        {[40, 80, 120, 160, 200, 240, 280, 320].map((x) => (
          <line key={x} x1={x} y1="0" x2={x} y2="132" />
        ))}
      </g>

      {/* Distant metropolitan skyline silhouette */}
      <g fill="#E2E8F0" fillOpacity="0.08">
        <rect x="18" y="64" width="24" height="68" />
        <rect x="46" y="48" width="20" height="84" />
        <rect x="292" y="54" width="22" height="78" />
        <rect x="318" y="40" width="26" height="92" />
      </g>

      {/* Ground parcel & isometric land boundary */}
      <rect x="0" y="128" width="360" height="28" fill={`url(#deedGround_${category})`} />
      <line x1="0" y1="128" x2="360" y2="128" stroke="#D4AF37" strokeOpacity="0.65" strokeWidth="1.2" />
      <polygon
        points="66,136 180,120 294,136 180,150"
        fill={isOwned ? accent : '#10B981'}
        fillOpacity={isOwned ? '0.28' : '0.24'}
        stroke={accent}
        strokeWidth="1.5"
      />

      {/* Level 0 Empty Land Plot OR Category-specific developed architecture */}
      {level === 0 ? (
        <g>
          {/* Surveyed land markers + lush trees + parcel board */}
          <ellipse cx="122" cy="122" rx="14" ry="9" fill="#3D7A52" />
          <rect x="120" y="125" width="4" height="9" fill="#6B4423" />
          <ellipse cx="238" cy="120" rx="16" ry="10" fill="#2F6B46" />
          <rect x="236" y="124" width="4" height="10" fill="#6B4423" />
          {/* Official parcel signpost */}
          <rect x="160" y="96" width="40" height="22" rx="2" fill="#FAF6EC" stroke={accent} strokeWidth="2" />
          <rect x="178" y="118" width="4" height="16" fill="#7C5329" />
          <line x1="166" y1="104" x2="194" y2="104" stroke="#1E293B" strokeWidth="1.6" />
          <line x1="170" y1="111" x2="190" y2="111" stroke={accent} strokeWidth="1.6" />
          {/* Corner boundary stakes */}
          {[88, 140, 220, 272].map((x) => (
            <rect key={x} x={x} y="123" width="3" height="11" fill={accent} />
          ))}
        </g>
      ) : category === 'industrial_factory' ? (
        <g>
          {/* Industrial smokestacks + sawtooth factory roof */}
          <rect x="108" y={128 - (38 + floors * 7)} width="144" height={38 + floors * 7} fill="#334155" stroke="#1E293B" strokeWidth="1.4" />
          <polygon
            points={`108,${128 - (38 + floors * 7)} 144,${114 - (38 + floors * 7)} 144,${128 - (38 + floors * 7)} 180,${114 - (38 + floors * 7)} 180,${128 - (38 + floors * 7)} 216,${114 - (38 + floors * 7)} 216,${128 - (38 + floors * 7)} 252,${114 - (38 + floors * 7)} 252,${128 - (38 + floors * 7)}`}
            fill={accent}
          />
          {/* Chimneys */}
          <rect x="224" y={34 - floors * 3} width="12" height={94 - (34 - floors * 3)} fill="#475569" stroke="#1E293B" strokeWidth="1.2" />
          <rect x="224" y={42 - floors * 3} width="12" height="5" fill={accent} />
          {floors >= 3 && (
            <rect x="206" y={48 - floors * 3} width="10" height={80 - (48 - floors * 3)} fill="#64748B" stroke="#1E293B" strokeWidth="1.2" />
          )}
          {/* Cargo bay doors */}
          {[122, 152, 182].map((x) => (
            <rect key={x} x={x} y="106" width="22" height="22" fill="#1E293B" stroke={accent} strokeWidth="1" />
          ))}
        </g>
      ) : category === 'shopping_mall' ? (
        <g>
          {/* Wide glass atrium + grand dome */}
          <rect x="92" y={128 - (44 + floors * 8)} width="176" height={44 + floors * 8} rx="3" fill="#1E293B" stroke="#0F172A" strokeWidth="1.4" />
          <rect x="102" y={134 - (44 + floors * 8)} width="156" height={32 + floors * 7} fill={glassFill} />
          <rect x="92" y={128 - (44 + floors * 8)} width="176" height="8" fill={accent} />
          {/* Central glass dome */}
          <path
            d={`M142,${128 - (44 + floors * 8)} A38,24 0 0,1 218,${128 - (44 + floors * 8)} Z`}
            fill={accent}
            fillOpacity="0.82"
            stroke="#131E33"
            strokeWidth="1.2"
          />
          {/* Illuminated showcase bays */}
          {Array.from({ length: 5 }).map((_, i) => (
            <rect
              key={i}
              x={110 + i * 30}
              y="102"
              width="20"
              height="26"
              fill={windowLit}
              fillOpacity="0.85"
              stroke="#131E33"
              strokeWidth="0.9"
            />
          ))}
        </g>
      ) : category === 'hotel_resort' ? (
        <g>
          {/* Twin resort wings + infinity pool terrace + rooftop crown */}
          <rect x="102" y={128 - (46 + floors * 9)} width="46" height={46 + floors * 9} fill="#253652" stroke="#131E33" strokeWidth="1.2" />
          <rect x="212" y={128 - (46 + floors * 9)} width="46" height={46 + floors * 9} fill="#253652" stroke="#131E33" strokeWidth="1.2" />
          <rect x="142" y={128 - (58 + floors * 10)} width="76" height={58 + floors * 10} fill={glassFill} stroke="#131E33" strokeWidth="1.4" />
          <rect x="142" y={128 - (58 + floors * 10)} width="76" height="7" fill={accent} />
          {/* Resort balconies */}
          {Array.from({ length: floors + 1 }).map((_, row) => (
            <line
              key={row}
              x1="148"
              y1={120 - row * 12}
              x2="212"
              y2={120 - row * 12}
              stroke={windowLit}
              strokeWidth="2.4"
              strokeDasharray="10 6"
            />
          ))}
          {/* Turquoise resort pool */}
          <rect x="148" y="130" width="64" height="7" rx="3" fill="#06B6D4" stroke="#0E7490" strokeWidth="1" />
        </g>
      ) : category === 'transit_infra' ? (
        <g>
          {/* Sweeping terminal arch + elevated track */}
          <path
            d={`M86,128 Q180,${62 - floors * 8} 274,128 Z`}
            fill={glassFill}
            stroke={accent}
            strokeWidth="2.5"
          />
          <rect x="122" y={128 - (30 + floors * 7)} width="116" height={30 + floors * 7} fill="#1E293B" stroke={accent} strokeWidth="1.3" />
          <line x1="70" y1="120" x2="290" y2="120" stroke="#F5C84C" strokeWidth="2.4" />
          {[134, 158, 182, 206].map((x) => (
            <rect key={x} x={x} y="102" width="16" height="14" rx="2" fill={windowLit} fillOpacity="0.9" />
          ))}
        </g>
      ) : (
        <g>
          {/* Office Tower / Commercial / Land Villa / Premium Trophy Skyscraper */}
          {/* Podium */}
          <rect x="116" y="102" width="128" height="26" fill="#27364F" stroke="#131E33" strokeWidth="1.3" />
          {/* Main tower shaft scaling dramatically with level 1..5 */}
          <rect
            x={category === 'land_plot' ? 132 : 138}
            y={128 - (36 + floors * 14)}
            width={category === 'land_plot' ? 96 : 84}
            height={36 + floors * 14}
            fill={glassFill}
            stroke="#131E33"
            strokeWidth="1.4"
          />
          {/* Architectural accent header band */}
          <rect
            x={category === 'land_plot' ? 132 : 138}
            y={128 - (36 + floors * 14)}
            width={category === 'land_plot' ? 96 : 84}
            height="7"
            fill={accent}
          />
          {/* Upper setback crown for Level 3+ or Premium Estate */}
          {(floors >= 3 || category === 'premium_estate') && (
            <g>
              <rect
                x="154"
                y={128 - (50 + floors * 15)}
                width="52"
                height="16"
                fill="#131E33"
                stroke={accent}
                strokeWidth="1.2"
              />
              {/* Golden Landmark Spire */}
              <polygon
                points={`180,${128 - (66 + floors * 15)} 172,${128 - (50 + floors * 15)} 188,${128 - (50 + floors * 15)}`}
                fill="#D4AF37"
              />
              <line
                x1="180"
                y1={Math.max(8, 128 - (78 + floors * 15))}
                x2="180"
                y2={128 - (66 + floors * 15)}
                stroke="#B88A2E"
                strokeWidth="2"
              />
            </g>
          )}
          {/* Lit architectural windows */}
          {Array.from({ length: floors + 1 }).map((_, row) =>
            [148, 166, 184, 202].map((col) => (
              <rect
                key={`${row}_${col}`}
                x={col}
                y={114 - row * 13}
                width="10"
                height="7"
                fill={windowLit}
                fillOpacity={row % 2 === 0 ? '0.9' : '0.68'}
              />
            ))
          )}
        </g>
      )}

      {/* Mortgaged watermark stamp */}
      {isMortgaged && (
        <g transform="translate(180 78) rotate(-14)">
          <rect x="-78" y="-18" width="156" height="36" rx="3" fill="#FAF6EC" fillOpacity="0.92" stroke="#B91C1C" strokeWidth="2.4" />
          <text
            x="0"
            y="6"
            textAnchor="middle"
            fill="#B91C1C"
            fontSize="15"
            fontWeight="800"
            letterSpacing="2"
          >
            MORTGAGED / ติดจำนอง
          </text>
        </g>
      )}
    </svg>
  );
}

export const PropertyDeedModal: React.FC<PropertyDeedModalProps> = ({
  state,
  tile,
  myPlayer,
  isMyTurn,
  isThai,
  onClose,
  onAction,
  onFocusTile,
  onOpenBusinessTab,
  onOpenTakeoverTab,
  onRequestLoan,
}) => {
  const [showBlueprintPicker, setShowBlueprintPicker] = useState(false);
  const [showTradeForm, setShowTradeForm] = useState(false);
  const [confirmSell, setConfirmSell] = useState(false);
  const [tradeTargetId, setTradeTargetId] = useState('');
  const [tradeAmount, setTradeAmount] = useState(() => Math.round(tile.marketValue * 1.15));
  const [upgradePulse, setUpgradePulse] = useState(false);
  const prevLevelRef = useRef(tile.developmentLevel);
  const prevOwnerRef = useRef(tile.ownerId);

  useEffect(() => {
    if (tile.developmentLevel > prevLevelRef.current || (tile.ownerId && tile.ownerId !== prevOwnerRef.current)) {
      setUpgradePulse(true);
      const t = window.setTimeout(() => setUpgradePulse(false), 950);
      prevLevelRef.current = tile.developmentLevel;
      prevOwnerRef.current = tile.ownerId;
      return () => window.clearTimeout(t);
    }
    prevLevelRef.current = tile.developmentLevel;
    prevOwnerRef.current = tile.ownerId;
  }, [tile.developmentLevel, tile.ownerId]);

  useEffect(() => {
    setTradeAmount(Math.round((tile.marketValue + tile.developmentLevel * tile.purchasePrice * 0.35) * 1.1));
    setConfirmSell(false);
  }, [tile.index, tile.marketValue, tile.developmentLevel, tile.purchasePrice]);

  const owner = useMemo(
    () => (tile.ownerId ? state.players.find((p) => p.id === tile.ownerId) || null : null),
    [state.players, tile.ownerId]
  );

  const isOwnedByMe = Boolean(myPlayer && tile.ownerId === myPlayer.id);
  const isStandingHere = Boolean(myPlayer && myPlayer.position === tile.index);
  const canBuyHere =
    tile.tileType === 'property' &&
    !tile.ownerId &&
    isMyTurn &&
    isStandingHere &&
    state.turnPhase === 'awaiting_action';

  const groupMeta = tile.propertyGroup ? PROPERTY_GROUP_META[tile.propertyGroup] : null;
  const categoryMeta = tile.propertyCategory ? PROPERTY_CATEGORY_META[tile.propertyCategory] : null;
  const cityDistrictId = getTileCityDistrict(tile);
  const cityDistrict = MEGA_CITY_DISTRICTS[cityDistrictId];
  const groupColor = tile.groupColor || groupMeta?.color || cityDistrict.color;

  const groupTiles = useMemo(() => {
    if (tile.propertyGroup) {
      return state.tiles.filter((t) => t.tileType === 'property' && t.propertyGroup === tile.propertyGroup);
    }
    return state.tiles.filter((t) => t.tileType === 'property' && t.district === tile.district);
  }, [state.tiles, tile.propertyGroup, tile.district]);

  const ownerGroupCount = useMemo(
    () => (tile.ownerId ? groupTiles.filter((t) => t.ownerId === tile.ownerId && !t.isMortgaged).length : 0),
    [groupTiles, tile.ownerId]
  );
  const hasGroupMonopoly = Boolean(tile.ownerId && groupTiles.length > 0 && ownerGroupCount === groupTiles.length);

  const businessesOnTile = useMemo(
    () => state.businesses.filter((b) => b.tileIndex === tile.index),
    [state.businesses, tile.index]
  );
  const corporateOnTile = useMemo(
    () => (state.corporations || []).find((c) => c.tileIndex === tile.index) || null,
    [state.corporations, tile.index]
  );

  const upgradeCost = getPropertyUpgradeCost(tile);
  const resaleValue = getPropertyResaleValue(tile);
  const totalDevInvested = getPropertyDevelopmentInvestment(tile);
  const estimatedRoundIncome = getPropertyEstimatedRoundIncome(state, tile);
  const currentRent = getPropertyRentAtLevel(tile, tile.developmentLevel, hasGroupMonopoly);
  const landSizeSqm = getPropertyLandSizeSqm(tile);
  const parcelVisual = getParcelOwnershipStatus(state, tile, myPlayer?.id ?? null);
  const activeTileAuction =
    state.activeAuction?.status === 'active' && state.activeAuction.tileIndex === tile.index
      ? state.activeAuction
      : null;
  const activeTakeoverBid =
    state.activeTakeoverAuction?.status === 'active' && state.activeTakeoverAuction.tileIndex === tile.index
      ? state.activeTakeoverAuction
      : null;
  const mortgageLoanValue = Math.round(tile.marketValue * 0.5);
  const redeemCost = Math.round(mortgageLoanValue * 1.1);
  const tierMeta = PROPERTY_TIER_META[tile.developmentLevel] || PROPERTY_TIER_META[0];
  const activeModel = getBuildingModelById(
    tile.buildingModelId || getDefaultBuildingModelForTile(tile.index, tile.district, tile.purchasePrice)
  );

  const tradeRecipients = useMemo(
    () => state.players.filter((p) => !p.isBankrupt && p.id !== myPlayer?.id),
    [state.players, myPlayer?.id]
  );

  useEffect(() => {
    if (!tradeTargetId && tradeRecipients.length > 0) {
      setTradeTargetId(tradeRecipients[0].id);
    }
  }, [tradeRecipients, tradeTargetId]);

  const cashShortfallToBuy = myPlayer ? Math.max(0, tile.purchasePrice - myPlayer.cash) : 0;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-2 sm:p-4 overflow-y-auto"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className={`relative w-full max-w-5xl rounded-xl border-2 border-[#D4AF37] bg-[#050810] shadow-[0_28px_88px_rgba(0,0,0,0.92),0_0_0_1px_rgba(252,227,138,0.28),0_0_32px_rgba(212,175,55,0.22)] overflow-hidden transition-transform duration-300 ${
          upgradePulse ? 'ring-2 ring-[#FDE047] scale-[1.008]' : ''
        }`}
      >
        {/* Polished Metallic Golden Top Trim */}
        <div
          className="h-[3px] w-full bg-gradient-to-r from-[#8C681B] via-[#FCE38A] to-[#B68928]"
          aria-hidden="true"
        />

        {/* Top Deed Registry Bar */}
        <div className="flex items-center justify-between gap-3 px-4 py-3 bg-[#090F1D] border-b border-[#D4AF37]/30">
          <div className="flex items-center gap-2.5 min-w-0">
            <span
              className="w-3 h-7 rounded-[2px] shrink-0 ring-1 ring-white/25"
              style={{ backgroundColor: groupColor }}
            />
            <div className="min-w-0">
              <div className="flex items-center gap-2 text-[11px] uppercase tracking-[0.14em] text-[#FCE38A] font-bold">
                <FileText className="w-3.5 h-3.5 shrink-0" />
                <span>
                  {tile.tileType === 'property'
                    ? isThai
                      ? 'หนังสือสำคัญแสดงกรรมสิทธิ์อสังหาริมทรัพย์ (โฉนดที่ดิน)'
                      : 'OFFICIAL METROPOLITAN REAL ESTATE TITLE DEED'
                    : isThai
                    ? 'ข้อมูลพื้นที่พิเศษมหานคร'
                    : 'METROPOLITAN SPECIAL ZONE RECORD'}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-300">
                <span className="truncate">
                  {tile.deedNumber ? `${tile.deedNumber} · ` : ''}
                  {isThai ? `แปลงที่ LOT #${String(tile.index + 1).padStart(2, '0')} / 60` : `LOT #${String(tile.index + 1).padStart(2, '0')} / 60`} ·{' '}
                  {isThai ? cityDistrict.nameTh : cityDistrict.nameEn}
                </span>
                <span
                  className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded text-[11px] font-bold border"
                  style={{
                    color: parcelVisual.hex,
                    borderColor: `${parcelVisual.hex}80`,
                    backgroundColor: `${parcelVisual.hex}18`,
                  }}
                >
                  <span className="w-2 h-2 rounded-sm shrink-0" style={{ backgroundColor: parcelVisual.hex }} />
                  {isThai ? parcelVisual.labelTh : parcelVisual.labelEn}
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onFocusTile(tile.index)}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-bold bg-[#101829] hover:bg-[#192642] text-white border border-[#D4AF37]/45 transition-colors cursor-pointer"
            >
              <Crosshair className="w-3.5 h-3.5 text-[#FCE38A]" />
              <span>{isThai ? 'โฟกัสกล้อง' : 'Focus Camera'}</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg bg-[#101829] hover:bg-[#192642] text-slate-200 hover:text-[#FCE38A] border border-white/15 transition-colors cursor-pointer"
              aria-label="Close deed modal"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Main 2-Column Responsive Layout (PC 2-col, Tablet/Small 1-col) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 max-h-[84vh] overflow-y-auto">
          {/* LEFT: HIGH-CONTRAST EXECUTIVE DARK & POLISHED GOLD TITLE DEED CERTIFICATE */}
          <div className="lg:col-span-7 p-4 sm:p-5 bg-[#050810]">
            <div className="relative rounded-lg bg-gradient-to-b from-[#0A101E] via-[#060A14] to-[#04070D] text-white border-2 border-[#D4AF37] p-4 sm:p-5 shadow-[inset_0_0_0_1px_rgba(252,227,138,0.22),0_12px_32px_rgba(0,0,0,0.75)]">
              {/* Ornamental Polished Gold Corner Filigree */}
              <div className="pointer-events-none absolute top-1.5 left-1.5 w-4 h-4 border-t-2 border-l-2 border-[#FCE38A]" />
              <div className="pointer-events-none absolute top-1.5 right-1.5 w-4 h-4 border-t-2 border-r-2 border-[#FCE38A]" />
              <div className="pointer-events-none absolute bottom-1.5 left-1.5 w-4 h-4 border-b-2 border-l-2 border-[#FCE38A]" />
              <div className="pointer-events-none absolute bottom-1.5 right-1.5 w-4 h-4 border-b-2 border-r-2 border-[#FCE38A]" />

              {/* Group Color Header Banner */}
              <div
                className="rounded-md px-3.5 py-2.5 text-white border border-[#D4AF37]/50 flex items-center justify-between gap-3 mb-3.5 shadow-md"
                style={{
                  background: `linear-gradient(135deg, ${groupColor}DD, #060B16 125%)`,
                }}
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2 text-[10px] font-bold tracking-[0.18em] uppercase text-[#FEF3C7]">
                    <span>{tile.deedNumber || `ZONE-${String(tile.index + 1).padStart(2, '0')}`}</span>
                    <span>•</span>
                    <span>
                      {groupMeta
                        ? isThai
                          ? groupMeta.nameTh
                          : groupMeta.nameEn
                        : TILE_TYPE_LABELS[tile.tileType]}
                    </span>
                  </div>
                  <h2 className="text-lg sm:text-xl font-extrabold leading-tight truncate mt-0.5 text-white">
                    {tile.name}
                  </h2>
                  {tile.nameEn && (
                    <p className="text-[11px] text-slate-100/90 font-medium truncate">{tile.nameEn}</p>
                  )}
                </div>

                {/* Official Land Registry Gold Seal */}
                <div className="shrink-0 w-12 h-12 rounded-full border-2 border-[#FCE38A] bg-[#050810]/90 flex flex-col items-center justify-center text-center shadow-[0_0_12px_rgba(245,200,76,0.35)]">
                  <Landmark className="w-4 h-4 text-[#FCE38A]" />
                  <span className="text-[8px] font-black tracking-wider text-[#FCE38A] leading-none mt-0.5">
                    #{tile.index + 1}
                  </span>
                </div>
              </div>

              {/* Architecture Illustration + Official Stamp */}
              <div className="relative mb-3.5">
                <DeedArchitectureIllustration
                  category={tile.propertyCategory || 'commercial_building'}
                  level={tile.developmentLevel}
                  groupColor={groupColor}
                  isMortgaged={tile.isMortgaged}
                  isOwned={Boolean(tile.ownerId)}
                />
                <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-300 font-semibold">
                  <span>
                    {categoryMeta
                      ? isThai
                        ? `ประเภท: ${categoryMeta.labelTh}`
                        : `Category: ${categoryMeta.labelEn}`
                      : `ประเภท: ${TILE_TYPE_LABELS[tile.tileType]}`}
                  </span>
                  <span className="text-[#FCE38A]">
                    {isThai
                      ? `แบบสถาปัตยกรรม 3 มิติ: ${activeModel.nameTh}`
                      : `3D Architecture: ${activeModel.nameEn}`}
                  </span>
                </div>
              </div>

              {/* 13 Official Deed Fields — Structured Executive Dark Legal Grid */}
              {tile.tileType === 'property' ? (
                <>
                  {/* Live Auction Banner when property is actively on the auction block */}
                  {(activeTileAuction || activeTakeoverBid) && (
                    <div className="mb-3.5 p-2.5 rounded-md bg-[#0A1A2F] border border-[#38BDF8] flex flex-wrap items-center justify-between gap-2 text-xs">
                      <div className="flex items-center gap-2 min-w-0">
                        <Gavel className="w-4 h-4 text-[#38BDF8] shrink-0" />
                        <div className="min-w-0">
                          <div className="font-extrabold text-[#38BDF8]">
                            {isThai ? 'อยู่ระหว่างการประมูลสด (Live Auction)' : 'Active Live Auction'}
                          </div>
                          <div className="text-[11px] text-slate-200 font-mono tabular-nums">
                            {activeTileAuction
                              ? `${isThai ? 'ราคาปัจจุบัน' : 'Current Bid'}: ${fmt(activeTileAuction.currentBid)} · ${activeTileAuction.highestBidderName || (isThai ? 'ราคาเปิด' : 'Opening')}`
                              : `${isThai ? 'ประมูลเทกโอเวอร์' : 'Takeover Bid'}: ${fmt(activeTakeoverBid!.currentBid)} · ${activeTakeoverBid!.highestBidderName || ''}`}
                          </div>
                        </div>
                      </div>
                      {activeTileAuction && myPlayer && !myPlayer.isBankrupt && activeTileAuction.sellerId !== myPlayer.id && (() => {
                        const nextBid = activeTileAuction.highestBidderId
                          ? activeTileAuction.currentBid + 15_000
                          : activeTileAuction.startingBid;
                        const canBid = myPlayer.cash >= nextBid;
                        return (
                          <button
                            type="button"
                            disabled={!canBid}
                            onClick={() => onAction('game:place_bid', { amount: nextBid })}
                            className="px-3 py-1.5 rounded text-xs font-extrabold bg-[#38BDF8] hover:bg-sky-300 disabled:opacity-45 text-[#050810] cursor-pointer"
                          >
                            {isThai ? `เสนอราคา ${fmt(nextBid)}` : `Bid ${fmt(nextBid)}`}
                          </button>
                        );
                      })()}
                    </div>
                  )}

                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 mb-3.5 text-xs">
                    <div className="p-2.5 rounded-md bg-[#0C1426] border border-[#D4AF37]/35">
                      <div className="text-[10px] font-bold uppercase tracking-wider text-[#FCE38A]">
                        {isThai ? 'หมายเลขโฉนด & ขนาดที่ดิน' : 'Deed ID & Land Size'}
                      </div>
                      <div className="font-mono font-extrabold text-sm text-white mt-0.5 tabular-nums">
                        {tile.deedNumber || `DEED-${String(tile.index + 1).padStart(3, '0')}`}
                      </div>
                      <div className="font-mono text-[11px] font-bold text-[#7DD3FC] mt-0.5 tabular-nums">
                        {landSizeSqm.toLocaleString('en-US')} {isThai ? 'ตร.ม.' : 'sq.m'}
                      </div>
                    </div>

                    <div className="p-2.5 rounded-md bg-[#0C1426] border border-[#D4AF37]/35">
                      <div className="text-[10px] font-bold uppercase tracking-wider text-[#FCE38A]">
                        {isThai ? 'มูลค่าตลาด / ราคาซื้อ' : 'Market / Purchase'}
                      </div>
                      <div className="font-mono font-extrabold text-sm text-[#FDE047] mt-0.5 tabular-nums">
                        {fmt(tile.marketValue)}
                      </div>
                      <div className="font-mono text-[11px] text-slate-300 mt-0.5 tabular-nums">
                        {isThai ? 'ตั้งต้น' : 'Base'}: {fmt(tile.purchasePrice)}
                      </div>
                    </div>

                    <div className="p-2.5 rounded-md bg-[#0C1426] border border-[#D4AF37]/35">
                      <div className="text-[10px] font-bold uppercase tracking-wider text-[#FCE38A]">
                        {isThai ? 'ราคาขายคืน (กรมที่ดิน)' : 'Resale Value'}
                      </div>
                      <div className="font-mono font-extrabold text-sm text-white mt-0.5 tabular-nums">
                        {fmt(resaleValue)}
                      </div>
                    </div>

                    <div className="p-2.5 rounded-md bg-[#0C1426] border border-[#D4AF37]/35">
                      <div className="text-[10px] font-bold uppercase tracking-wider text-[#FCE38A]">
                        {isThai ? 'ค่าเช่าพื้นฐาน / ปัจจุบัน' : 'Base / Active Rent'}
                      </div>
                      <div className="font-mono font-extrabold text-sm text-emerald-300 mt-0.5 tabular-nums">
                        {fmt(tile.baseRent)}
                        <span className="text-[11px] text-white/90 font-bold">
                          {' '}
                          → {fmt(currentRent)}
                        </span>
                      </div>
                    </div>

                    <div className="p-2.5 rounded-md bg-[#0C1426] border border-[#D4AF37]/35">
                      <div className="text-[10px] font-bold uppercase tracking-wider text-[#FCE38A]">
                        {isThai ? 'รายได้ประเมินต่อรอบ' : 'Est. Income / Round'}
                      </div>
                      <div className="font-mono font-extrabold text-sm text-emerald-300 mt-0.5 tabular-nums">
                        {fmt(estimatedRoundIncome)}
                      </div>
                    </div>

                    <div className="p-2.5 rounded-md bg-[#0C1426] border border-[#D4AF37]/35">
                      <div className="text-[10px] font-bold uppercase tracking-wider text-[#FCE38A]">
                        {isThai ? 'ระดับทรัพย์สิน & สิ่งปลูกสร้าง' : 'Level & Structures'}
                      </div>
                      <div className="font-bold text-sm text-white mt-0.5 tabular-nums">
                        Lv.{tile.developmentLevel}/5 ·{' '}
                        <span className="text-[11px] font-semibold text-[#FCE38A]">{tierMeta.name}</span>
                      </div>
                    </div>
                  </div>

                  {/* Ownership, Color Group, Structures & Mortgage Status Row */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mb-3.5 text-xs">
                    <div className="p-2.5 rounded-md bg-[#0C1426] border border-[#D4AF37]/35">
                      <div className="text-[10px] font-bold uppercase tracking-wider text-[#FCE38A] mb-1">
                        {isThai ? 'เจ้าของกรรมสิทธิ์ตามโฉนด' : 'Registered Legal Owner'}
                      </div>
                      {owner ? (
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            <span
                              className="w-3.5 h-3.5 rounded-sm shrink-0 border border-white/30"
                              style={{ backgroundColor: owner.color }}
                            />
                            <span className="font-extrabold text-sm text-white truncate">
                              {owner.name}
                            </span>
                          </div>
                          <span className="text-[11px] font-bold text-[#FCE38A] shrink-0">
                            {RANK_BADGE_META[owner.rankTier || 'bronze']?.icon}{' '}
                            {isThai
                              ? RANK_BADGE_META[owner.rankTier || 'bronze']?.labelTh
                              : RANK_BADGE_META[owner.rankTier || 'bronze']?.labelEn}
                          </span>
                        </div>
                      ) : (
                        <div className="font-bold text-emerald-300">
                          {isThai ? 'ว่าง — เปิดให้จับจองกรรมสิทธิ์' : 'Available for Acquisition'}
                        </div>
                      )}
                      <div className="mt-1.5 pt-1.5 border-t border-white/10 flex items-center justify-between text-[11px] text-slate-300">
                        <span>{isThai ? 'สิ่งปลูกสร้าง / กิจการ' : 'Buildings / Businesses'}</span>
                        <span className="font-bold text-white">
                          {isThai
                            ? `อาคารขั้น ${tile.developmentLevel} · กิจการ ${businessesOnTile.length}/${tile.buildingSlots}`
                            : `Tier ${tile.developmentLevel} · Biz ${businessesOnTile.length}/${tile.buildingSlots}`}
                        </span>
                      </div>
                    </div>

                    <div className="p-2.5 rounded-md bg-[#0C1426] border border-[#D4AF37]/35">
                      <div className="text-[10px] font-bold uppercase tracking-wider text-[#FCE38A] mb-1">
                        {isThai ? 'สีกลุ่มอสังหาฯ & สถานะการจำนอง' : 'Property Group & Mortgage Status'}
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <span
                            className="w-3 h-3 rounded-[2px] shrink-0 ring-1 ring-white/25"
                            style={{ backgroundColor: groupColor }}
                          />
                          <span className="font-bold text-white truncate">
                            {groupMeta ? (isThai ? groupMeta.nameTh : groupMeta.nameEn) : DISTRICT_META[tile.district].label}
                          </span>
                        </div>
                        <span className="font-mono text-[11px] font-bold text-[#FCE38A] shrink-0">
                          {ownerGroupCount}/{groupTiles.length} {hasGroupMonopoly ? '★ ×1.35' : ''}
                        </span>
                      </div>
                      <div className="mt-1.5 pt-1.5 border-t border-white/10 flex items-center justify-between text-[11px]">
                        <span className="text-slate-300">{isThai ? 'สถานะจำนอง' : 'Mortgage'}</span>
                        {tile.isMortgaged ? (
                          <span className="font-extrabold text-rose-400">
                            {isThai ? `ติดจำนอง (ไถ่ถอน ${fmt(redeemCost)})` : `Mortgaged (Redeem ${fmt(redeemCost)})`}
                          </span>
                        ) : (
                          <span className="font-bold text-emerald-300">
                            {isThai ? `ปลอดจำนอง (วงเงิน ${fmt(mortgageLoanValue)})` : `Clear (Loan ${fmt(mortgageLoanValue)})`}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Rent Schedule Table Lv.0 .. Lv.5 */}
                  <div className="mb-3.5 rounded-md border border-[#D4AF37]/40 bg-[#0B1222] overflow-hidden">
                    <div className="px-3 py-1.5 bg-[#111B33] border-b border-[#D4AF37]/35 flex items-center justify-between text-[11px] font-bold text-[#FCE38A]">
                      <span>{isThai ? 'ตารางอัตราค่าเช่าตามระดับพัฒนา (Lv.0 – Lv.5)' : 'Official Rent Schedule (Lv.0 – Lv.5)'}</span>
                      <span className="text-slate-200">
                        {hasGroupMonopoly
                          ? isThai
                            ? 'โบนัสผูกขาดกลุ่มสี ×1.35 ทำงานอยู่'
                            : 'Group Monopoly ×1.35 Active'
                          : isThai
                          ? 'ถือครองครบกลุ่มสีรับค่าเช่า +35%'
                          : 'Own full color group for +35% rent'}
                      </span>
                    </div>
                    <div className="grid grid-cols-3 sm:grid-cols-6 divide-x divide-[#D4AF37]/25 text-center">
                      {PROPERTY_RENT_LEVEL_MULTIPLIERS.map((mult, lv) => {
                        const isCurrent = tile.developmentLevel === lv;
                        const rentVal = getPropertyRentAtLevel(tile, lv, hasGroupMonopoly);
                        return (
                          <div
                            key={lv}
                            className={`py-2 px-1 ${
                              isCurrent
                                ? 'bg-[#D4AF37]/25 font-extrabold text-[#FDE047] shadow-[inset_0_0_0_1px_rgba(253,224,71,0.55)]'
                                : 'text-slate-200'
                            }`}
                          >
                            <div className="text-[10px] font-bold">
                              Lv.{lv} ({mult.toFixed(1)}x)
                            </div>
                            <div className="font-mono text-[11px] mt-0.5">{fmt(rentVal)}</div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </>
              ) : (
                <div className="p-3 rounded-md bg-[#0C1426] border border-[#D4AF37]/35 text-xs text-slate-200 mb-3.5">
                  <div className="font-bold text-sm text-[#FCE38A] mb-1">
                    {TILE_TYPE_LABELS[tile.tileType]}
                  </div>
                  <p>
                    {isThai
                      ? 'พื้นที่พิเศษประจำมหานคร ไม่สามารถซื้อโฉนดเป็นกรรมสิทธิ์ส่วนบุคคลได้ แต่จะส่งผลต่อเหตุการณ์ทางเศรษฐกิจและรายได้เมื่อผู้เล่นเดินมาตกช่องนี้'
                      : 'Special municipal zone on the 60-tile metropolis circuit. Triggers city events or financial actions on landing.'}
                  </p>
                </div>
              )}

              {/* Transaction & Ownership History */}
              <div className="rounded-md border border-[#D4AF37]/35 bg-[#0B1222]">
                <div className="px-3 py-1.5 bg-[#111B33] border-b border-[#D4AF37]/30 flex items-center gap-1.5 text-[11px] font-bold text-[#FCE38A]">
                  <History className="w-3.5 h-3.5" />
                  <span>{isThai ? 'ประวัติการซื้อขายและจดทะเบียนกรรมสิทธิ์' : 'Land Registry Transaction History'}</span>
                </div>
                <div className="max-h-28 overflow-y-auto divide-y divide-white/10 text-[11px]">
                  {tile.history.length === 0 ? (
                    <div className="px-3 py-2.5 text-slate-400 italic">
                      {isThai ? 'ยังไม่มีรายการจดทะเบียนซื้อขายในโฉนดนี้' : 'No registered transactions on this deed yet.'}
                    </div>
                  ) : (
                    tile.history.slice(0, 8).map((entry, idx) => (
                      <div key={idx} className="px-3 py-1.5 flex items-center justify-between gap-2">
                        <span className="text-white font-medium truncate">
                          <span className="font-mono text-[#FCE38A] font-bold mr-1.5">R{entry.round}</span>
                          {entry.event}
                        </span>
                        <span className="text-slate-300 font-semibold shrink-0">{entry.actor}</span>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* RIGHT: EXECUTIVE MANAGEMENT & INTERACTION CONSOLE */}
          <div className="lg:col-span-5 p-4 sm:p-5 bg-[#0C1322] border-t lg:border-t-0 lg:border-l border-white/10 flex flex-col gap-3.5">
            {/* Investment Summary Strip */}
            {tile.tileType === 'property' && (
              <div className="rounded-md bg-[#111B30] border border-white/10 p-3.5">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-bold text-[#E6C574] flex items-center gap-1.5">
                    <TrendingUp className="w-3.5 h-3.5" />
                    {isThai ? 'สรุปมูลค่าการลงทุนโฉนด' : 'Deed Investment Valuation'}
                  </span>
                  <span className="font-mono text-xs text-slate-400">
                    {isThai ? 'มูลค่าตลาด' : 'Market'} {fmt(tile.marketValue)}
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div className="bg-[#0B1220] border border-white/8 rounded px-2.5 py-2">
                    <div className="text-[10px] text-slate-400">{isThai ? 'งบก่อสร้างสะสม' : 'Dev. Invested'}</div>
                    <div className="font-mono font-bold text-slate-100 mt-0.5">{fmt(totalDevInvested)}</div>
                  </div>
                  <div className="bg-[#0B1220] border border-white/8 rounded px-2.5 py-2">
                    <div className="text-[10px] text-slate-400">
                      {isThai ? 'ค่าก่อสร้างระดับถัดไป' : 'Next Upgrade Cost'}
                    </div>
                    <div className="font-mono font-bold text-[#F5C84C] mt-0.5">
                      {tile.developmentLevel >= 5 ? (isThai ? 'ระดับสูงสุดแล้ว' : 'MAX Lv.5') : fmt(upgradeCost)}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Primary Property Actions */}
            {tile.tileType === 'property' && (
              <div className="space-y-2.5">
                {/* 1. BUY PROPERTY */}
                {!tile.ownerId && (
                  <div className="rounded-md bg-[#111B30] border border-emerald-500/35 p-3.5 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-emerald-300 flex items-center gap-1.5">
                        <CheckCircle2 className="w-4 h-4" />
                        {isThai ? 'โฉนดว่างพร้อมจับจอง' : 'Available Title Deed'}
                      </span>
                      <span className="font-mono text-sm font-extrabold text-white">{fmt(tile.purchasePrice)}</span>
                    </div>

                    {canBuyHere ? (
                      <>
                        {cashShortfallToBuy > 0 ? (
                          <div className="space-y-2">
                            <p className="text-[11px] text-amber-300">
                              {isThai
                                ? `เงินสดขาดอีก ${fmt(cashShortfallToBuy)} สามารถยื่นกู้สินเชื่อด่วนจากธนาคารได้ทันที`
                                : `Cash short by ${fmt(cashShortfallToBuy)}. Take an instant bank loan to purchase.`}
                            </p>
                            <button
                              type="button"
                              onClick={() => {
                                soundFx.specialEventChime(true);
                                onRequestLoan(Math.ceil(cashShortfallToBuy / 50_000) * 50_000);
                              }}
                              className="w-full py-2.5 px-3 rounded font-bold text-xs bg-amber-500 hover:bg-amber-400 text-slate-950 flex items-center justify-center gap-2 transition-colors cursor-pointer"
                            >
                              <Coins className="w-4 h-4" />
                              {isThai
                                ? `ขอสินเชื่อด่วน ${fmt(Math.ceil(cashShortfallToBuy / 50_000) * 50_000)}`
                                : `Quick Loan ${fmt(Math.ceil(cashShortfallToBuy / 50_000) * 50_000)}`}
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              soundFx.buildUpgrade(1);
                              onAction('game:buy_property', { tileIndex: tile.index });
                            }}
                            className="w-full py-2.5 px-3 rounded font-extrabold text-xs bg-emerald-500 hover:bg-emerald-400 text-slate-950 flex items-center justify-center gap-2 transition-colors cursor-pointer"
                          >
                            <Landmark className="w-4 h-4" />
                            {isThai
                              ? `ซื้อโฉนดที่ดินนี้ (${fmt(tile.purchasePrice)})`
                              : `Purchase Property Deed (${fmt(tile.purchasePrice)})`}
                          </button>
                        )}
                      </>
                    ) : (
                      <p className="text-[11px] text-slate-400">
                        {isThai
                          ? 'เดินตัวละครมาหยุดที่ช่องนี้ในเทิร์นของคุณเพื่อซื้อโฉนดกรรมสิทธิ์'
                          : 'Land your character on this tile during your turn to purchase this deed.'}
                      </p>
                    )}
                  </div>
                )}

                {/* 2. OWNER CONTROLS: CONSTRUCT / UPGRADE / BLUEPRINT / MORTGAGE / SELL / TRADE / AUCTION */}
                {isOwnedByMe && (
                  <div className="space-y-2.5">
                    {/* Construct / Upgrade */}
                    <button
                      type="button"
                      disabled={tile.developmentLevel >= 5 || tile.isMortgaged || (myPlayer?.cash || 0) < upgradeCost}
                      onClick={() => {
                        soundFx.buildUpgrade(Math.min(5, tile.developmentLevel + 1));
                        onAction('game:upgrade_property', { tileIndex: tile.index });
                      }}
                      className="w-full py-2.5 px-3.5 rounded font-extrabold text-xs bg-[#F5C84C] hover:bg-[#FDE047] disabled:bg-slate-800 disabled:text-slate-500 text-slate-950 flex items-center justify-between gap-2 transition-colors cursor-pointer disabled:cursor-not-allowed"
                    >
                      <span className="flex items-center gap-2">
                        <Building2 className="w-4 h-4" />
                        {tile.developmentLevel >= 5
                          ? isThai
                            ? 'พัฒนาถึงระดับสูงสุดแล้ว (Lv.5)'
                            : 'Maximum Tier Reached (Lv.5)'
                          : isThai
                          ? `ก่อสร้าง / อัปเกรดเป็น Lv.${tile.developmentLevel + 1}`
                          : `Construct / Upgrade to Lv.${tile.developmentLevel + 1}`}
                      </span>
                      {tile.developmentLevel < 5 && (
                        <span className="font-mono">{fmt(upgradeCost)}</span>
                      )}
                    </button>

                    {/* 2-Col Quick Management Row */}
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          soundFx.specialEventChime(true);
                          onAction('game:mortgage_property', { tileIndex: tile.index });
                        }}
                        className={`py-2 px-2.5 rounded text-xs font-bold border flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                          tile.isMortgaged
                            ? 'bg-emerald-500/15 hover:bg-emerald-500/25 border-emerald-500/40 text-emerald-300'
                            : 'bg-amber-500/10 hover:bg-amber-500/20 border-amber-500/35 text-amber-300'
                        }`}
                      >
                        {tile.isMortgaged ? <Unlock className="w-3.5 h-3.5" /> : <Lock className="w-3.5 h-3.5" />}
                        <span>
                          {tile.isMortgaged
                            ? isThai
                              ? 'ไถ่ถอนจำนอง'
                              : 'Redeem'
                            : isThai
                            ? 'จำนองโฉนด'
                            : 'Mortgage'}
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          soundFx.specialEventChime(true);
                          setShowBlueprintPicker((v) => !v);
                        }}
                        className="py-2 px-2.5 rounded text-xs font-bold bg-indigo-500/15 hover:bg-indigo-500/25 border border-indigo-400/35 text-indigo-200 flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                      >
                        <Layers className="w-3.5 h-3.5" />
                        <span>{isThai ? 'เปลี่ยนแบบ 3D' : '3D Blueprint'}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          soundFx.specialEventChime(true);
                          setShowTradeForm((v) => !v);
                          setConfirmSell(false);
                        }}
                        disabled={tradeRecipients.length === 0}
                        className="py-2 px-2.5 rounded text-xs font-bold bg-sky-500/15 hover:bg-sky-500/25 disabled:opacity-40 border border-sky-400/35 text-sky-200 flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                      >
                        <ArrowLeftRight className="w-3.5 h-3.5" />
                        <span>{isThai ? 'เสนอขาย/โอน' : 'Trade / Sell'}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          soundFx.specialEventChime(true);
                          onAction('game:start_auction', { tileIndex: tile.index });
                        }}
                        disabled={Boolean(state.activeAuction) || businessesOnTile.length > 0}
                        className="py-2 px-2.5 rounded text-xs font-bold bg-purple-500/15 hover:bg-purple-500/25 disabled:opacity-40 border border-purple-400/35 text-purple-200 flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                      >
                        <Gavel className="w-3.5 h-3.5" />
                        <span>{isThai ? 'เปิดประมูล' : 'Auction'}</span>
                      </button>
                    </div>

                    {/* Open Business on Property */}
                    <button
                      type="button"
                      onClick={() => {
                        soundFx.specialEventChime(true);
                        onClose();
                        onOpenBusinessTab();
                      }}
                      className="w-full py-2 px-3 rounded text-xs font-bold bg-white/6 hover:bg-white/12 border border-white/12 text-slate-100 flex items-center justify-between transition-colors cursor-pointer"
                    >
                      <span className="flex items-center gap-2">
                        <Store className="w-3.5 h-3.5 text-cyan-400" />
                        {isThai ? 'บริหารและเปิดกิจการบนที่ดินนี้' : 'Manage / Launch Business'}
                      </span>
                      <span className="font-mono text-[11px] text-slate-400">
                        {businessesOnTile.length}/{tile.buildingSlots}
                      </span>
                    </button>

                    {/* Sell back to Land Registry (Inline confirmation — zero window.confirm) */}
                    {!confirmSell ? (
                      <button
                        type="button"
                        disabled={businessesOnTile.length > 0}
                        onClick={() => setConfirmSell(true)}
                        className="w-full py-2 px-3 rounded text-xs font-bold bg-rose-500/12 hover:bg-rose-500/22 disabled:opacity-40 border border-rose-500/35 text-rose-300 flex items-center justify-between transition-colors cursor-pointer"
                      >
                        <span>{isThai ? 'ขายคืนโฉนดให้กรมที่ดิน' : 'Sell Deed Back to Registry'}</span>
                        <span className="font-mono">{fmt(resaleValue)}</span>
                      </button>
                    ) : (
                      <div className="p-2.5 rounded bg-rose-950/60 border border-rose-500/50 space-y-2">
                        <div className="text-[11px] text-rose-200 font-semibold">
                          {isThai
                            ? `ยืนยันการขายคืน ${tile.name} รับเงินสดทันที ${fmt(resaleValue)}?`
                            : `Confirm selling ${tile.name} for ${fmt(resaleValue)}?`}
                        </div>
                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              soundFx.specialEventChime(true);
                              onAction('game:sell_property', { tileIndex: tile.index });
                              setConfirmSell(false);
                            }}
                            className="flex-1 py-1.5 rounded text-xs font-bold bg-rose-600 hover:bg-rose-500 text-white cursor-pointer"
                          >
                            {isThai ? 'ยืนยันขายคืน' : 'Confirm Sale'}
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmSell(false)}
                            className="px-3 py-1.5 rounded text-xs font-semibold bg-white/10 hover:bg-white/15 text-slate-200 cursor-pointer"
                          >
                            {isThai ? 'ยกเลิก' : 'Cancel'}
                          </button>
                        </div>
                      </div>
                    )}

                    {/* Inline Trade Proposal Panel */}
                    {showTradeForm && tradeRecipients.length > 0 && (
                      <div className="p-3 rounded bg-[#111B30] border border-sky-400/35 space-y-2">
                        <div className="text-xs font-bold text-sky-300">
                          {isThai ? 'เสนอขายโฉนดให้ผู้เล่นอื่น' : 'Propose Deed Sale to Player'}
                        </div>
                        <select
                          value={tradeTargetId}
                          onChange={(e) => setTradeTargetId(e.target.value)}
                          className="w-full px-2.5 py-1.5 rounded bg-[#0A101D] border border-white/15 text-xs text-white"
                        >
                          {tradeRecipients.map((p) => (
                            <option key={p.id} value={p.id}>
                              {p.name} ({fmt(p.cash)})
                            </option>
                          ))}
                        </select>
                        <input
                          type="number"
                          step={10000}
                          value={tradeAmount}
                          onChange={(e) => setTradeAmount(Math.max(10000, Number(e.target.value) || 0))}
                          className="w-full px-2.5 py-1.5 rounded bg-[#0A101D] border border-white/15 text-xs font-mono text-white"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            soundFx.specialEventChime(true);
                            onAction('game:propose_trade', {
                              toPlayerId: tradeTargetId,
                              tileIndex: tile.index,
                              offeredCash: tradeAmount,
                            });
                            setShowTradeForm(false);
                          }}
                          className="w-full py-2 rounded text-xs font-bold bg-sky-500 hover:bg-sky-400 text-slate-950 cursor-pointer"
                        >
                          {isThai ? 'ส่งข้อเสนอซื้อขายโฉนด' : 'Send Deed Proposal'}
                        </button>
                      </div>
                    )}

                    {/* Inline 50-Blueprint 3D Selector */}
                    {showBlueprintPicker && (
                      <div className="p-3 rounded bg-[#111B30] border border-indigo-400/35 space-y-2">
                        <div className="flex items-center justify-between text-xs font-bold text-indigo-200">
                          <span>{isThai ? 'เลือกแบบอาคาร 3 มิติ (50 แบบ)' : 'Select 3D Building Blueprint'}</span>
                          <button
                            type="button"
                            onClick={() => setShowBlueprintPicker(false)}
                            className="text-[11px] text-slate-400 hover:text-white cursor-pointer"
                          >
                            {isThai ? 'ปิด' : 'Close'}
                          </button>
                        </div>
                        <div className="max-h-36 overflow-y-auto grid grid-cols-1 gap-1 pr-1">
                          {BUILDING_CATALOG_50.map((model) => {
                            const selected = activeModel.id === model.id;
                            return (
                              <button
                                key={model.id}
                                type="button"
                                onClick={() => {
                                  soundFx.specialEventChime(true);
                                  onAction('game:select_building', {
                                    tileIndex: tile.index,
                                    buildingModelId: model.id,
                                  });
                                }}
                                className={`px-2.5 py-1.5 rounded text-left text-[11px] flex items-center justify-between border transition-colors cursor-pointer ${
                                  selected
                                    ? 'bg-indigo-500/25 border-indigo-400 text-white font-bold'
                                    : 'bg-[#0A101D] border-white/8 text-slate-300 hover:border-white/25'
                                }`}
                              >
                                <span className="truncate">
                                  #{model.number} {isThai ? model.nameTh : model.nameEn}
                                </span>
                                <span
                                  className="w-2.5 h-2.5 rounded-full shrink-0 ml-2"
                                  style={{ backgroundColor: model.palette.accent }}
                                />
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* 3. RIVAL OWNED PROPERTY — CORPORATE TAKEOVER BRIDGE */}
                {owner && !isOwnedByMe && (
                  <div className="rounded-md bg-[#111B30] border border-amber-500/30 p-3.5 space-y-2.5">
                    <div className="flex items-center gap-2 text-xs font-bold text-amber-300">
                      <ShieldCheck className="w-4 h-4" />
                      <span>
                        {isThai ? `อยู่ภายใต้กรรมสิทธิ์ของ ${owner.name}` : `Owned by ${owner.name}`}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-300">
                      {isThai
                        ? `ค่าเช่าหากเดินมาตกช่องนี้: ${fmt(currentRent)} ${
                            hasGroupMonopoly ? '(รวมโบนัสกลุ่มสี ×1.35)' : ''
                          }`
                        : `Rent due on landing: ${fmt(currentRent)}`}
                    </p>
                    {corporateOnTile && (
                      <button
                        type="button"
                        onClick={() => {
                          soundFx.specialEventChime(true);
                          onClose();
                          onOpenTakeoverTab(corporateOnTile.id);
                        }}
                        className="w-full py-2.5 px-3 rounded text-xs font-extrabold bg-rose-600 hover:bg-rose-500 text-white flex items-center justify-center gap-2 transition-colors cursor-pointer"
                      >
                        <Crown className="w-4 h-4" />
                        {isThai
                          ? `เข้าสู่ศูนย์เทคโอเวอร์: ${corporateOnTile.name}`
                          : `Open Corporate Takeover: ${corporateOnTile.name}`}
                      </button>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* Color Group Portfolio Overview */}
            {tile.tileType === 'property' && groupTiles.length > 0 && (
              <div className="rounded-md bg-[#111B30] border border-white/10 p-3.5 mt-auto">
                <div className="flex items-center justify-between text-xs font-bold text-slate-200 mb-2">
                  <span className="flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5" style={{ color: groupColor }} />
                    {groupMeta
                      ? isThai
                        ? groupMeta.nameTh
                        : groupMeta.nameEn
                      : DISTRICT_META[tile.district].label}
                  </span>
                  <span className="font-mono text-[11px] text-slate-400">
                    {groupTiles.length} {isThai ? 'แปลงในกลุ่ม' : 'Plots'}
                  </span>
                </div>
                <div className="space-y-1.5">
                  {groupTiles.map((gt) => {
                    const gtOwner = gt.ownerId ? state.players.find((p) => p.id === gt.ownerId) : null;
                    return (
                      <div
                        key={gt.index}
                        className={`px-2.5 py-1.5 rounded text-[11px] flex items-center justify-between gap-2 border ${
                          gt.index === tile.index
                            ? 'bg-white/10 border-[#F5C84C]/60 text-white font-bold'
                            : 'bg-[#0B1220] border-white/6 text-slate-300'
                        }`}
                      >
                        <span className="truncate">
                          <span className="font-mono text-slate-400 mr-1.5">{gt.deedNumber}</span>
                          {gt.name}
                        </span>
                        <span className="shrink-0 flex items-center gap-1.5">
                          {gtOwner ? (
                            <>
                              <span
                                className="w-2.5 h-2.5 rounded-sm"
                                style={{ backgroundColor: gtOwner.color }}
                              />
                              <span className="max-w-[78px] truncate text-slate-200">{gtOwner.name}</span>
                            </>
                          ) : (
                            <span className="text-emerald-400 font-semibold">{isThai ? 'ว่าง' : 'Free'}</span>
                          )}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
