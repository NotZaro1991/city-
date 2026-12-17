import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeftRight,
  Building2,
  Crown,
  FileText,
  Gavel,
  Landmark,
  Lock,
  Search,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import {
  DISTRICT_META,
  formatCurrency,
  formatExactCurrency,
  getPropertyEstimatedRoundIncome,
  getPropertyResaleValue,
  getPropertyUpgradeCost,
  PROPERTY_CATEGORY_META,
  PROPERTY_GROUP_META,
  PROPERTY_TIER_META,
} from '../shared/gameCatalog.ts';
import type { BoardTile, DistrictType, MatchState, PlayerState } from '../shared/types.ts';

interface PropertyManagerPanelProps {
  state: MatchState;
  me: PlayerState | null;
  selectedTileIndex: number | null;
  onSelectTile: (index: number) => void;
  onOpenDeed?: (index: number) => void;
  onAction: (type: string, payload?: Record<string, unknown>) => void;
}

const SkyscraperTierSilhouette: React.FC<{ tier: number; active: boolean; isCurrent: boolean }> = ({
  tier,
  active,
  isCurrent,
}) => {
  const fill = active ? (tier === 5 ? '#F5C84C' : '#60A5FA') : '#1E293B';
  const stroke = isCurrent ? '#FDE68A' : active ? '#93C5FD' : '#334155';

  return (
    <svg viewBox="0 0 44 54" className="w-9 h-11 mx-auto overflow-visible">
      {/* Base Pad */}
      <rect x="6" y="48" width="32" height="3" rx="1.5" fill={active ? '#334155' : '#0F172A'} />
      {tier === 1 && (
        <>
          <rect x="11" y="34" width="22" height="14" rx="1.5" fill={fill} stroke={stroke} strokeWidth="1.2" />
          <rect x="15" y="38" width="5" height="5" rx="0.5" fill="#0B1528" fillOpacity="0.65" />
          <rect x="24" y="38" width="5" height="5" rx="0.5" fill="#0B1528" fillOpacity="0.65" />
        </>
      )}
      {tier === 2 && (
        <>
          <rect x="9" y="29" width="16" height="19" rx="1.5" fill={fill} stroke={stroke} strokeWidth="1.2" />
          <rect x="23" y="35" width="12" height="13" rx="1.5" fill={fill} fillOpacity="0.82" stroke={stroke} strokeWidth="1" />
          <line x1="12" y1="34" x2="22" y2="34" stroke="#0B1528" strokeWidth="1.6" />
          <line x1="12" y1="39" x2="22" y2="39" stroke="#0B1528" strokeWidth="1.6" />
        </>
      )}
      {tier === 3 && (
        <>
          <rect x="12" y="21" width="20" height="27" rx="1.5" fill={fill} stroke={stroke} strokeWidth="1.2" />
          <rect x="15" y="18" width="14" height="3" rx="1" fill="#F5C84C" fillOpacity={active ? 0.9 : 0.25} />
          <line x1="15" y1="26" x2="29" y2="26" stroke="#0B1528" strokeWidth="1.6" />
          <line x1="15" y1="32" x2="29" y2="32" stroke="#0B1528" strokeWidth="1.6" />
          <line x1="15" y1="38" x2="29" y2="38" stroke="#0B1528" strokeWidth="1.6" />
        </>
      )}
      {tier === 4 && (
        <>
          <rect x="10" y="34" width="24" height="14" rx="1.5" fill={fill} fillOpacity="0.75" stroke={stroke} strokeWidth="1" />
          <rect x="14" y="14" width="16" height="34" rx="1.5" fill={fill} stroke={stroke} strokeWidth="1.2" />
          <line x1="22" y1="7" x2="22" y2="14" stroke={active ? '#F5C84C' : '#475569'} strokeWidth="1.8" strokeLinecap="round" />
          <line x1="17" y1="20" x2="27" y2="20" stroke="#0B1528" strokeWidth="1.5" />
          <line x1="17" y1="26" x2="27" y2="26" stroke="#0B1528" strokeWidth="1.5" />
          <line x1="17" y1="32" x2="27" y2="32" stroke="#0B1528" strokeWidth="1.5" />
        </>
      )}
      {tier === 5 && (
        <>
          <rect x="9" y="36" width="26" height="12" rx="1.5" fill={fill} fillOpacity="0.65" stroke={stroke} strokeWidth="1" />
          <rect x="13" y="19" width="18" height="29" rx="1.5" fill={fill} fillOpacity="0.88" stroke={stroke} strokeWidth="1.1" />
          <rect x="16" y="10" width="12" height="10" rx="1.2" fill={fill} stroke={stroke} strokeWidth="1.2" />
          <polygon points="22,2 25,9 19,9" fill={active ? '#FDE68A' : '#475569'} />
          <circle cx="22" cy="4" r="2.2" fill={active ? '#FFFBEB' : '#64748B'} />
          <line x1="16" y1="24" x2="28" y2="24" stroke="#0B1528" strokeWidth="1.5" />
          <line x1="16" y1="30" x2="28" y2="30" stroke="#0B1528" strokeWidth="1.5" />
        </>
      )}
    </svg>
  );
};

export const PropertyManagerPanel: React.FC<PropertyManagerPanelProps> = ({
  state,
  me,
  selectedTileIndex,
  onSelectTile,
  onOpenDeed,
  onAction,
}) => {
  const [filterMode, setFilterMode] = useState<'all' | 'mine' | 'available' | 'mortgaged'>('all');
  const [districtFilter, setDistrictFilter] = useState<DistrictType | 'all'>('all');
  const [search, setSearch] = useState('');
  const [tradeTargetId, setTradeTargetId] = useState('');
  const [tradeCash, setTradeCash] = useState('350000');
  const [upgradeCelebration, setUpgradeCelebration] = useState<{
    tileIndex: number;
    level: number;
    seq: number;
  } | null>(null);

  const prevTileLevelsRef = useRef<Map<number, number>>(new Map());

  const propertyTiles = useMemo(
    () => state.tiles.filter((t) => t.tileType === 'property'),
    [state.tiles]
  );

  const filteredTiles = useMemo(() => {
    return propertyTiles.filter((t) => {
      if (filterMode === 'mine' && t.ownerId !== me?.id) return false;
      if (filterMode === 'available' && t.ownerId !== null) return false;
      if (filterMode === 'mortgaged' && !t.isMortgaged) return false;
      if (districtFilter !== 'all' && t.district !== districtFilter) return false;
      if (search.trim() && !t.name.toLowerCase().includes(search.toLowerCase())) return false;
      return true;
    });
  }, [propertyTiles, filterMode, districtFilter, search, me?.id]);

  const activeTile: BoardTile | undefined =
    propertyTiles.find((t) => t.index === selectedTileIndex) || filteredTiles[0] || propertyTiles[0];

  // ตรวจจับการอัปเกรดระดับพัฒนาเพื่อเล่นแอนิเมชัน CSS อย่างลื่นไหล
  useEffect(() => {
    const prevMap = prevTileLevelsRef.current;
    for (const t of propertyTiles) {
      const prev = prevMap.get(t.index);
      if (prev !== undefined && t.developmentLevel > prev && activeTile && t.index === activeTile.index) {
        const seq = Date.now();
        setUpgradeCelebration({ tileIndex: t.index, level: t.developmentLevel, seq });
        window.setTimeout(() => {
          setUpgradeCelebration((cur) => (cur && cur.seq === seq ? null : cur));
        }, 1450);
      }
      prevMap.set(t.index, t.developmentLevel);
    }
  }, [propertyTiles, activeTile]);

  const owner = activeTile?.ownerId
    ? state.players.find((p) => p.id === activeTile.ownerId) || null
    : null;

  const isMine = Boolean(me && activeTile && activeTile.ownerId === me.id);
  const canDirectBuy = Boolean(
    me &&
      activeTile &&
      activeTile.ownerId === null &&
      (state.rules.sandboxMode || me.position === activeTile.index)
  );
  const upgradeCost = activeTile ? getPropertyUpgradeCost(activeTile) : 0;
  const resaleValue = activeTile ? getPropertyResaleValue(activeTile) : 0;
  const estRoundIncome = activeTile ? getPropertyEstimatedRoundIncome(state, activeTile) : 0;
  const mortgageValue = activeTile ? Math.round(activeTile.marketValue * 0.5) : 0;
  const redeemCost = Math.round(mortgageValue * 1.1);
  const myIncomingTrades = state.pendingTrades.filter(
    (tr) => tr.status === 'pending' && tr.toPlayerId === me?.id
  );
  const otherPlayers = state.players.filter((p) => p.id !== me?.id && !p.isBankrupt);

  const auction = state.activeAuction;
  const auctionSecLeft = auction ? Math.max(0, Math.ceil((auction.endsAt - Date.now()) / 1000)) : 0;
  const isCelebratingActive = Boolean(
    upgradeCelebration && activeTile && upgradeCelebration.tileIndex === activeTile.index
  );

  return (
    <div className="h-full flex flex-col bg-[#08101F] text-[#F4F7FB] overflow-hidden">
      {/* แถบเครื่องมือด้านบน */}
      <div className="px-6 py-4 border-b border-slate-800 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-white">ทะเบียนอสังหาริมทรัพย์และโฉนดที่ดิน</h2>
          <p className="text-xs text-slate-400 mt-0.5 tabular-nums">
            ถือครองแล้ว {propertyTiles.filter((t) => t.ownerId === me?.id).length} แปลง · ที่ดินว่าง{' '}
            {propertyTiles.filter((t) => t.ownerId === null).length} แปลง · ล็อกกรรมสิทธิ์โดยเซิร์ฟเวอร์
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="ค้นหาชื่อโฉนด..."
              className="pl-8 pr-3 py-1.5 text-xs bg-[#0E192E] border border-slate-700/80 rounded-lg text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-[#D4AF37]"
            />
          </div>

          <div className="flex items-center gap-1 p-1 bg-[#0E192E] border border-slate-800 rounded-lg">
            {(['all', 'mine', 'available', 'mortgaged'] as const).map((m) => (
              <button
                key={m}
                onClick={() => setFilterMode(m)}
                className={`px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  filterMode === m
                    ? 'bg-[#D4AF37] text-[#070E1B]'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                {m === 'all'
                  ? 'ทั้งหมด'
                  : m === 'mine'
                  ? 'พอร์ตของฉัน'
                  : m === 'available'
                  ? 'เปิดขาย'
                  : 'ติดจำนอง'}
              </button>
            ))}
          </div>

          <select
            value={districtFilter}
            onChange={(e) => setDistrictFilter(e.target.value as DistrictType | 'all')}
            className="px-3 py-1.5 text-xs bg-[#0E192E] border border-slate-700/80 rounded-lg text-slate-200 focus:outline-none focus:border-[#D4AF37]"
          >
            <option value="all">ทุกย่านธุรกิจ</option>
            {Object.entries(DISTRICT_META).map(([k, v]) => (
              <option key={k} value={k}>
                {v.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* แถบการประมูลสด */}
      {auction && auction.status === 'active' && (
        <div className="px-6 py-3 bg-[#15223E] border-b border-[#D4AF37]/40 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Gavel className="w-5 h-5 text-[#F5C84C]" />
            <div>
              <div className="text-sm font-semibold text-white">กำลังประมูลสด: {auction.assetName}</div>
              <div className="text-xs text-slate-300 tabular-nums">
                ราคาปัจจุบัน: {formatExactCurrency(auction.currentBid)} · ผู้เสนอสูงสุด:{' '}
                {auction.highestBidderName || 'ราคาเปิดประมูล'} · เหลือ {auctionSecLeft} วินาที
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {me && auction.sellerId !== me.id && (
              <>
                <button
                  onClick={() =>
                    onAction('game:place_bid', {
                      amount: auction.highestBidderId ? auction.currentBid + 15_000 : auction.startingBid,
                    })
                  }
                  className="px-4 py-1.5 text-xs font-semibold bg-[#D4AF37] text-[#070E1B] rounded-lg hover:bg-[#E5C158] transition-colors whitespace-nowrap shrink-0"
                >
                  เสนอราคา {formatCurrency(auction.highestBidderId ? auction.currentBid + 15_000 : auction.startingBid)}
                </button>
                <button
                  onClick={() =>
                    onAction('game:place_bid', {
                      amount: (auction.highestBidderId ? auction.currentBid : auction.startingBid) + 50_000,
                    })
                  }
                  className="px-4 py-1.5 text-xs font-semibold bg-[#1E3A5F] text-white border border-slate-600 rounded-lg hover:bg-[#274B7A] transition-colors whitespace-nowrap shrink-0"
                >
                  เพิ่ม +฿50K
                </button>
              </>
            )}
            <button
              onClick={() => onAction('game:settle_auction')}
              className="px-3 py-1.5 text-xs font-medium text-slate-300 border border-slate-700 rounded-lg hover:text-white whitespace-nowrap shrink-0"
            >
              ปิดประมูลทันที
            </button>
          </div>
        </div>
      )}

      {/* ข้อเสนอซื้อขายที่รอดำเนินการ */}
      {myIncomingTrades.length > 0 && (
        <div className="px-6 py-2.5 bg-[#0F2438] border-b border-sky-500/30 flex flex-wrap items-center justify-between gap-3">
          {myIncomingTrades.map((tr) => {
            const seller = state.players.find((p) => p.id === tr.fromPlayerId);
            const tile = state.tiles[tr.propertyTileIndex];
            return (
              <div key={tr.id} className="flex items-center justify-between w-full gap-4">
                <span className="text-xs text-sky-100">
                  ข้อเสนอซื้อขายจาก <strong>{seller?.name}</strong>: ซื้อ <strong>{tile?.name}</strong> ในราคา{' '}
                  <span className="font-mono text-[#F5C84C]">{formatExactCurrency(tr.offeredCash)}</span> (ราคาตลาด:{' '}
                  {formatCurrency(tr.marketValue)})
                </span>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => onAction('game:respond_trade', { tradeId: tr.id, accept: true })}
                    className="px-3 py-1 text-xs font-semibold bg-emerald-600 text-white rounded-md hover:bg-emerald-500"
                  >
                    ตอบรับ
                  </button>
                  <button
                    onClick={() => onAction('game:respond_trade', { tradeId: tr.id, accept: false })}
                    className="px-3 py-1 text-xs font-medium bg-slate-800 text-slate-300 rounded-md hover:text-white"
                  >
                    ปฏิเสธ
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* พื้นที่หลัก 2 คอลัมน์ */}
      <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 overflow-hidden">
        {/* ซ้าย: ตารางโฉนดที่ดิน */}
        <div className="lg:col-span-7 border-r border-slate-800 overflow-y-auto">
          <table className="w-full text-left border-collapse">
            <thead className="sticky top-0 bg-[#0B1528] border-b border-slate-800 text-[11px] font-semibold text-slate-400">
              <tr>
                <th className="py-2.5 px-4">โฉนดอสังหาริมทรัพย์</th>
                <th className="py-2.5 px-3">ย่าน</th>
                <th className="py-2.5 px-3 text-right">ราคาตลาด</th>
                <th className="py-2.5 px-3 text-right">ค่าเช่าพื้นฐาน</th>
                <th className="py-2.5 px-3 text-center">ระดับอาคาร</th>
                <th className="py-2.5 px-4">เจ้าของ</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70 text-xs">
              {filteredTiles.map((tile) => {
                const tileOwner = tile.ownerId
                  ? state.players.find((p) => p.id === tile.ownerId)
                  : null;
                const isSelected = activeTile?.index === tile.index;
                const bizCount = state.businesses.filter((b) => b.tileIndex === tile.index).length;
                return (
                  <tr
                    key={tile.id}
                    onClick={() => onSelectTile(tile.index)}
                    className={`cursor-pointer transition-colors ${
                      isSelected ? 'bg-[#172849]' : 'hover:bg-[#0F1B33]'
                    }`}
                  >
                    <td className="py-2.5 px-4">
                      <div className="flex items-center gap-2">
                        <span
                          className="w-2.5 h-2.5 rounded-[2px] shrink-0"
                          style={{ backgroundColor: tile.groupColor || DISTRICT_META[tile.district].color }}
                        />
                        <div className="font-semibold text-white">{tile.name}</div>
                      </div>
                      <div className="text-[11px] text-slate-400 font-mono">
                        {tile.deedNumber ? `${tile.deedNumber} · ` : ''}ช่อง #{String(tile.index + 1).padStart(2, '0')} · {bizCount}/{tile.buildingSlots} พื้นที่กิจการ
                      </div>
                    </td>
                    <td className="py-2.5 px-3 text-slate-300">
                      {DISTRICT_META[tile.district].label.replace('ย่าน', '')}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-100">
                      {formatCurrency(tile.marketValue)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-emerald-400">
                      {formatCurrency(tile.baseRent)}
                    </td>
                    <td className="py-2.5 px-3 text-center font-mono tabular-nums text-[#F5C84C]">
                      ระดับ {tile.developmentLevel}
                    </td>
                    <td className="py-2.5 px-4">
                      {tileOwner ? (
                        <span className="font-medium" style={{ color: tileOwner.color }}>
                          {tileOwner.name}
                          {tile.isMortgaged ? ' (ติดจำนอง)' : ''}
                        </span>
                      ) : (
                        <span className="text-slate-400">กรมที่ดิน</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* ขวา: แฟ้มรายละเอียดโฉนด + เส้นทางอัปเกรดตึกระฟ้า ระดับ 1-5 */}
        <div className="lg:col-span-5 overflow-y-auto p-6 space-y-6 bg-[#0A1326]">
          {activeTile ? (
            <>
              <div className="flex items-start justify-between gap-4 border-b border-slate-800 pb-4">
                <div>
                  <div className="flex items-center gap-2 text-xs text-slate-400">
                    <span
                      className="w-2.5 h-2.5 rounded-[2px] shrink-0"
                      style={{ backgroundColor: activeTile.groupColor || DISTRICT_META[activeTile.district].color }}
                    />
                    <span className="font-mono font-bold text-[#F5C84C]">
                      {activeTile.deedNumber || `DEED-${String(activeTile.index + 1).padStart(3, '0')}`}
                    </span>
                    <span>·</span>
                    <span>
                      {activeTile.propertyGroup
                        ? PROPERTY_GROUP_META[activeTile.propertyGroup]?.nameTh
                        : DISTRICT_META[activeTile.district].label}
                    </span>
                  </div>
                  <h3 className="text-2xl font-bold text-white mt-1">{activeTile.name}</h3>
                  <div className="text-xs text-slate-300 mt-1 flex flex-wrap items-center gap-2">
                    <span>
                      เจ้าของ:{' '}
                      <span className="font-semibold" style={{ color: owner?.color || '#94A3B8' }}>
                        {owner ? owner.name : 'ที่ดินว่างของมหานคร'}
                      </span>
                    </span>
                    {activeTile.propertyCategory && (
                      <span className="text-slate-400">
                        · {PROPERTY_CATEGORY_META[activeTile.propertyCategory]?.labelTh}
                      </span>
                    )}
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <div className="text-[11px] text-slate-400">ราคาประเมินตลาด</div>
                  <div className="text-xl font-bold font-mono tabular-nums text-[#F5C84C]">
                    {formatExactCurrency(activeTile.marketValue)}
                  </div>
                  {onOpenDeed && (
                    <button
                      type="button"
                      onClick={() => onOpenDeed(activeTile.index)}
                      className="mt-1.5 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-extrabold bg-[#0B1222] border border-[#D4AF37] text-[#FCE38A] hover:bg-[#172440] hover:border-[#FDE047] transition-colors cursor-pointer"
                    >
                      <FileText className="w-3 h-3 text-[#FCE38A]" />
                      เปิดโฉนดทางการ
                    </button>
                  )}
                </div>
              </div>

              {/* เส้นทางวิวัฒนาการอาคาร ระดับ 1 → ตึกระฟ้า ระดับ 5 พร้อมแอนิเมชัน CSS ลื่นไหล */}
              <div className="relative p-4 rounded-xl bg-[#0D182F] border border-slate-800 overflow-hidden">
                {isCelebratingActive && (
                  <>
                    <div
                      key={`beam_${upgradeCelebration?.seq}`}
                      className="pointer-events-none absolute inset-y-0 w-1/2 bg-gradient-to-r from-transparent via-[#F5C84C]/25 to-transparent animate-beam-sweep"
                    />
                    <div
                      key={`float_${upgradeCelebration?.seq}`}
                      className="pointer-events-none absolute top-2 right-3 z-20 px-2.5 py-1 rounded-md bg-[#D4AF37] text-[#070E1B] text-[11px] font-bold flex items-center gap-1 shadow-lg animate-float-upgrade"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      อัปเกรดสู่ระดับ {upgradeCelebration?.level}!
                    </div>
                  </>
                )}

                <div className="flex items-center justify-between text-xs mb-3">
                  <span className="font-semibold text-white flex items-center gap-1.5">
                    <Crown className="w-3.5 h-3.5 text-[#F5C84C]" />
                    วิวัฒนาการอาคารสู่ตึกระฟ้า (ระดับ 1–5)
                  </span>
                  <span className="font-mono text-[#F5C84C] tabular-nums">
                    {PROPERTY_TIER_META[activeTile.developmentLevel]?.name} · ค่าเช่า{' '}
                    {PROPERTY_TIER_META[activeTile.developmentLevel]?.multiplier}
                  </span>
                </div>

                <div className="grid grid-cols-5 gap-2">
                  {[1, 2, 3, 4, 5].map((tier) => {
                    const reached = activeTile.developmentLevel >= tier;
                    const isCurrent = activeTile.developmentLevel === tier;
                    const justUpgraded = isCelebratingActive && upgradeCelebration?.level === tier;
                    return (
                      <div
                        key={tier}
                        className={`relative rounded-lg p-2 text-center border tier-card-smooth ${
                          justUpgraded ? 'animate-tier-rise' : ''
                        } ${
                          isCurrent
                            ? 'bg-[#172B52] border-[#D4AF37] shadow-md'
                            : reached
                            ? 'bg-[#11203D] border-sky-500/40'
                            : 'bg-[#08101F]/70 border-slate-800 opacity-60'
                        }`}
                      >
                        {justUpgraded && (
                          <span
                            key={`ring_${upgradeCelebration?.seq}`}
                            className="pointer-events-none absolute inset-0 rounded-lg border-2 border-[#F5C84C] animate-upgrade-ring"
                          />
                        )}
                        <SkyscraperTierSilhouette tier={tier} active={reached} isCurrent={isCurrent} />
                        <div
                          className={`text-[10px] font-bold mt-1 font-mono tabular-nums ${
                            tier === 5 && reached ? 'text-[#F5C84C]' : reached ? 'text-white' : 'text-slate-500'
                          }`}
                        >
                          ระดับ {tier}
                        </div>
                        <div className="text-[9px] text-slate-400 font-mono">
                          {PROPERTY_TIER_META[tier]?.multiplier}
                        </div>
                      </div>
                    );
                  })}
                </div>
                <p className="text-[11px] text-slate-400 mt-3 leading-relaxed">
                  {PROPERTY_TIER_META[activeTile.developmentLevel]?.description}
                </p>
              </div>

              {/* ดัชนีคุณลักษณะอสังหาฯ (GPU-composited transform scaleX bars) */}
              <div className="grid grid-cols-2 gap-4 text-xs">
                {[
                  { label: 'ดัชนีความหรูหรา', value: activeTile.luxuryScore, barColor: 'bg-[#D4AF37]' },
                  { label: 'ระดับความปลอดภัย', value: activeTile.securityScore, barColor: 'bg-emerald-500' },
                  { label: 'ชื่อเสียงและทำเล', value: activeTile.fameScore, barColor: 'bg-sky-400' },
                  {
                    label: 'ความคืบหน้าตึกระฟ้า',
                    value: activeTile.developmentLevel * 20,
                    barColor: 'bg-indigo-400',
                    text: `ระดับ ${activeTile.developmentLevel} / 5`,
                  },
                ].map((stat) => (
                  <div key={stat.label}>
                    <div className="flex justify-between text-slate-300 mb-1">
                      <span>{stat.label}</span>
                      <span className="font-mono tabular-nums text-white">{stat.text || `${stat.value}%`}</span>
                    </div>
                    <div className="h-1.5 bg-slate-800 rounded-full overflow-hidden">
                      <div
                        className={`h-full w-full ${stat.barColor} tier-bar-fill`}
                        style={{ transform: `scaleX(${Math.max(0.02, stat.value / 100)})` }}
                      />
                    </div>
                  </div>
                ))}
              </div>

              {/* ข้อมูลการเงินของโฉนด */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 py-3 border-y border-slate-800 text-xs">
                <div>
                  <div className="text-slate-400">ราคาซื้อโฉนด</div>
                  <div className="font-mono tabular-nums font-semibold text-white mt-0.5">
                    {formatCurrency(activeTile.purchasePrice)}
                  </div>
                </div>
                <div>
                  <div className="text-slate-400">ราคาขายคืน</div>
                  <div className="font-mono tabular-nums font-semibold text-amber-300 mt-0.5">
                    {formatCurrency(resaleValue)}
                  </div>
                </div>
                <div>
                  <div className="text-slate-400">ค่าเช่าพื้นฐาน</div>
                  <div className="font-mono tabular-nums font-semibold text-emerald-400 mt-0.5">
                    {formatCurrency(activeTile.baseRent)}
                  </div>
                </div>
                <div>
                  <div className="text-slate-400">รายได้/รอบ (ประเมิน)</div>
                  <div className="font-mono tabular-nums font-semibold text-sky-300 mt-0.5">
                    {formatCurrency(estRoundIncome)}
                  </div>
                </div>
              </div>

              {/* ปุ่มคำสั่งจัดการโฉนด */}
              <div className="space-y-3">
                <div className="text-xs font-semibold text-slate-300">คำสั่งจัดการกรรมสิทธิ์</div>
                <div className="flex flex-wrap gap-2">
                  {activeTile.ownerId === null && (
                    <>
                      <button
                        disabled={!canDirectBuy}
                        onClick={() => onAction('game:buy_property', { tileIndex: activeTile.index })}
                        className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#D4AF37] text-[#070E1B] hover:bg-[#E5C158] disabled:opacity-40 disabled:cursor-not-allowed transition-colors flex items-center gap-1.5"
                      >
                        <Landmark className="w-3.5 h-3.5" />
                        ซื้อโฉนด ({formatCurrency(activeTile.purchasePrice)})
                      </button>
                      <button
                        disabled={Boolean(state.activeAuction)}
                        onClick={() => onAction('game:start_auction', { tileIndex: activeTile.index })}
                        className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#162544] border border-slate-700 text-white hover:border-[#D4AF37] disabled:opacity-40 transition-colors flex items-center gap-1.5"
                      >
                        <Gavel className="w-3.5 h-3.5 text-[#F5C84C]" />
                        เปิดประมูล
                      </button>
                    </>
                  )}

                  {isMine && (
                    <>
                      <button
                        disabled={activeTile.developmentLevel >= 5 || activeTile.isMortgaged || (me?.cash || 0) < upgradeCost}
                        onClick={() => onAction('game:upgrade_property', { tileIndex: activeTile.index })}
                        className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#D4AF37] text-[#070E1B] hover:bg-[#E5C158] disabled:opacity-40 transition-all active:scale-95 flex items-center gap-1.5"
                      >
                        <TrendingUp className="w-3.5 h-3.5" />
                        {activeTile.developmentLevel >= 5
                          ? 'ตึกระฟ้าสูงสุดแล้ว (ระดับ 5)'
                          : `อัปเกรดระดับ ${activeTile.developmentLevel + 1} (${formatCurrency(upgradeCost)})`}
                      </button>
                      <button
                        onClick={() => onAction('game:mortgage_property', { tileIndex: activeTile.index })}
                        className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#162544] border border-slate-700 text-white hover:border-slate-500 transition-colors flex items-center gap-1.5"
                      >
                        <Lock className="w-3.5 h-3.5 text-amber-400" />
                        {activeTile.isMortgaged
                          ? `ไถ่ถอนจำนอง (${formatCurrency(redeemCost)})`
                          : `จำนอง (+${formatCurrency(mortgageValue)})`}
                      </button>
                      <button
                        disabled={Boolean(state.activeAuction)}
                        onClick={() => onAction('game:start_auction', { tileIndex: activeTile.index })}
                        className="px-3.5 py-2 text-xs font-medium rounded-lg bg-[#162544] border border-slate-700 text-slate-200 hover:border-[#D4AF37] disabled:opacity-40 transition-colors"
                      >
                        นำออกประมูล
                      </button>
                      <button
                        onClick={() => onAction('game:sell_property', { tileIndex: activeTile.index })}
                        className="px-3.5 py-2 text-xs font-medium rounded-lg bg-rose-950/60 border border-rose-800/70 text-rose-200 hover:bg-rose-900/60 transition-colors"
                      >
                        ขายคืนกรมที่ดิน
                      </button>
                    </>
                  )}
                </div>

                {!canDirectBuy && activeTile.ownerId === null && (
                  <p className="text-[11px] text-slate-400">
                    เดินมาหยุดบนช่อง #{activeTile.index} ในตาของคุณเพื่อซื้อโดยตรง หรือกดเปิดประมูลเพื่อชิงสิทธิ์จากที่ใดก็ได้
                  </p>
                )}
              </div>

              {/* เสนอขาย/แลกเปลี่ยนโฉนดระหว่างผู้เล่น (พร้อมระบบป้องกันการฮั้ว) */}
              {isMine && otherPlayers.length > 0 && (
                <div className="pt-4 border-t border-slate-800 space-y-2.5">
                  <div className="flex items-center gap-2 text-xs font-semibold text-white">
                    <ArrowLeftRight className="w-3.5 h-3.5 text-[#F5C84C]" />
                    เสนอขาย / โอนโฉนดให้ผู้เล่นอื่น (ตรวจสอบราคาตลาดอัตโนมัติ)
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <select
                      value={tradeTargetId || otherPlayers[0]?.id}
                      onChange={(e) => setTradeTargetId(e.target.value)}
                      className="px-2.5 py-1.5 text-xs bg-[#0E192E] border border-slate-700 rounded-lg text-slate-100"
                    >
                      {otherPlayers.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name} ({formatCurrency(p.cash)})
                        </option>
                      ))}
                    </select>
                    <input
                      type="number"
                      value={tradeCash}
                      onChange={(e) => setTradeCash(e.target.value)}
                      step={25000}
                      className="px-2.5 py-1.5 text-xs font-mono bg-[#0E192E] border border-slate-700 rounded-lg text-slate-100"
                      placeholder="ราคาเสนอขาย"
                    />
                  </div>
                  <button
                    onClick={() =>
                      onAction('game:propose_trade', {
                        toPlayerId: tradeTargetId || otherPlayers[0]?.id,
                        tileIndex: activeTile.index,
                        offeredCash: Number(tradeCash) || activeTile.marketValue,
                      })
                    }
                    className="w-full py-2 text-xs font-semibold bg-[#162544] border border-[#D4AF37]/50 text-[#F5C84C] rounded-lg hover:bg-[#1E325C] transition-colors"
                  >
                    ส่งข้อเสนอโอนกรรมสิทธิ์
                  </button>
                </div>
              )}

              {/* ประวัติโฉนดและการพัฒนาอาคาร */}
              <div className="pt-4 border-t border-slate-800">
                <div className="flex items-center gap-2 text-xs font-semibold text-white mb-3">
                  <Building2 className="w-3.5 h-3.5 text-sky-400" />
                  ประวัติการพัฒนาและบันทึกโฉนด
                </div>
                <div className="space-y-3">
                  {activeTile.history.slice(0, 8).map((h, idx) => (
                    <div key={idx} className="flex items-start gap-3 text-xs">
                      <span className="font-mono text-[11px] text-[#F5C84C] w-14 shrink-0">
                        รอบ {String(h.round).padStart(2, '0')}
                      </span>
                      <div>
                        <div className="text-slate-100">{h.event}</div>
                        <div className="text-[11px] text-slate-400">{h.actor}</div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </>
          ) : (
            <div className="text-sm text-slate-400">เลือกโฉนดอสังหาริมทรัพย์เพื่อตรวจสอบรายละเอียด</div>
          )}
        </div>
      </div>
    </div>
  );
};
