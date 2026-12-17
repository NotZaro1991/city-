import React, { useMemo, useState } from 'react';
import {
  Briefcase,
  Building2,
  Eye,
  Megaphone,
  Package,
  Plus,
  Sparkles,
  Star,
  TrendingUp,
  Users,
  Wrench,
} from 'lucide-react';
import {
  BUSINESS_CATEGORY_META,
  BUSINESS_TEMPLATES,
  DISTRICT_META,
  formatCurrency,
  formatExactCurrency,
} from '../shared/gameCatalog.ts';
import {
  NEON_BUSINESS_CATEGORIES,
  type NeonBusinessCategoryId,
} from '../shared/neonCatalog.ts';
import type { BusinessCategory, BusinessInstance, MatchState, PlayerState } from '../shared/types.ts';

interface BusinessManagerPanelProps {
  state: MatchState;
  me: PlayerState | null;
  bizThumbs?: Record<string, string>;
  onPreviewCategory?: (catId: NeonBusinessCategoryId) => void;
  onAction: (type: string, payload?: Record<string, unknown>) => void;
}

const IsometricInteriorPreview: React.FC<{ biz: BusinessInstance }> = ({ biz }) => {
  const catColor = BUSINESS_CATEGORY_META[biz.category]?.color || '#3B82F6';
  const fillRatio = Math.min(1, biz.rawMaterials / Math.max(1, biz.maxInventory));
  const shelfRows = Math.max(1, Math.min(5, Math.ceil(fillRatio * 5)));
  const staffDots = Math.min(8, Math.max(1, Math.ceil(biz.employees / 3)));

  return (
    <div className="bg-[#0B1528] border border-slate-800 rounded-xl p-4">
      <div className="flex items-center justify-between text-xs mb-2">
        <span className="font-semibold text-white">แผนผังปฏิบัติการภายในแบบไอโซเมตริก</span>
        <span className="text-slate-400 font-mono tabular-nums">
          สต็อก {Math.round(fillRatio * 100)}% · สภาพอาคาร {biz.maintenanceHealth}%
        </span>
      </div>
      <svg viewBox="0 0 380 200" className="w-full h-44">
        <defs>
          <linearGradient id="isoFloor" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#172540" />
            <stop offset="100%" stopColor="#0E182B" />
          </linearGradient>
        </defs>
        <polygon points="190,185 35,112 190,40 345,112" fill="url(#isoFloor)" stroke="#334155" strokeWidth="1.5" />
        <polygon points="35,112 190,40 190,8 35,80" fill="#13203A" stroke="#243556" strokeWidth="1" />
        <polygon points="190,40 345,112 345,80 190,8" fill="#192949" stroke="#243556" strokeWidth="1" />

        {Array.from({ length: 5 }).map((_, i) => {
          const active = i < shelfRows;
          const x = 66 + i * 24;
          const y = 96 - i * 11;
          return (
            <g key={i}>
              <polygon
                points={`${x},${y} ${x + 16},${y - 7} ${x + 16},${y - 24} ${x},${y - 17}`}
                fill={active ? catColor : '#1E293B'}
                fillOpacity={active ? 0.85 : 0.45}
                stroke="#0F172A"
              />
            </g>
          );
        })}

        <polygon points="190,136 140,113 190,90 240,113" fill="#1E3A5F" stroke={catColor} strokeWidth="1.4" />
        <polygon points="140,113 190,136 190,148 140,125" fill="#142844" />
        <polygon points="240,113 190,136 190,148 240,125" fill="#0F1F36" />

        {Array.from({ length: staffDots }).map((_, i) => {
          const angle = (i / Math.max(1, staffDots)) * Math.PI * 2;
          const sx = 190 + Math.cos(angle) * 62;
          const sy = 114 + Math.sin(angle) * 26;
          return (
            <g key={i}>
              <ellipse cx={sx} cy={sy + 8} rx="7" ry="3" fill="#000" fillOpacity="0.35" />
              <rect x={sx - 3.5} y={sy - 10} width="7" height="16" rx="3" fill="#E2E8F0" />
              <circle cx={sx} cy={sy - 15} r="4" fill="#F5C84C" />
            </g>
          );
        })}

        <text
          x="190"
          y="31"
          textAnchor="middle"
          fill="#F5C84C"
          fontSize="11"
          fontWeight="700"
          fontFamily="'Noto Sans Thai', Outfit, sans-serif"
        >
          {biz.name} — ระดับ {biz.level}
        </text>
      </svg>
    </div>
  );
};

export const BusinessManagerPanel: React.FC<BusinessManagerPanelProps> = ({
  state,
  me,
  bizThumbs = {},
  onPreviewCategory,
  onAction,
}) => {
  const myBusinesses = useMemo(
    () => state.businesses.filter((b) => b.ownerId === me?.id),
    [state.businesses, me?.id]
  );
  const myOwnedTiles = useMemo(
    () => state.tiles.filter((t) => t.ownerId === me?.id && !t.isMortgaged),
    [state.tiles, me?.id]
  );

  const [selectedBizId, setSelectedBizId] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<'manage' | 'categories15' | 'builder'>('manage');
  const [catFilter, setCatFilter] = useState<BusinessCategory | 'all'>('all');
  const [selectedTileIdx, setSelectedTileIdx] = useState<number>(myOwnedTiles[0]?.index ?? -1);

  const activeBiz =
    myBusinesses.find((b) => b.id === selectedBizId) || myBusinesses[0] || null;
  const activeTemplate = activeBiz
    ? BUSINESS_TEMPLATES.find((t) => t.id === activeBiz.templateId)
    : null;

  const totalRevenue = myBusinesses.reduce((s, b) => s + b.lastReport.revenue, 0);
  const totalNetProfit = myBusinesses.reduce((s, b) => s + b.lastReport.netProfit, 0);
  const totalEmployees = myBusinesses.reduce((s, b) => s + b.employees, 0);

  const filteredTemplates = BUSINESS_TEMPLATES.filter(
    (t) => catFilter === 'all' || t.category === catFilter
  );

  const resolvedTileIdx = selectedTileIdx >= 0 ? selectedTileIdx : (myOwnedTiles[0]?.index ?? -1);
  const resolvedTile = state.tiles[resolvedTileIdx];
  const resolvedUsedSlots =
    resolvedTileIdx >= 0 ? state.businesses.filter((b) => b.tileIndex === resolvedTileIdx).length : 0;

  return (
    <div className="h-full flex flex-col bg-[#080E22] text-[#F4F7FB] overflow-hidden">
      {/* แถบสรุปภาพรวมธุรกิจ + ตัวสลับ 3 หมวดย่อย (บริหารกิจการ / หมวดกิจการเสริม 15 ประเภท 3D / แคตตาล็อก) */}
      <div className="px-5 py-4 border-b border-purple-500/35 bg-[#0C1230] flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-display font-extrabold tracking-tight neon-text-purple flex items-center gap-2">
            <Briefcase className="w-5 h-5 text-[#C084FC]" />
            ศูนย์บริหารกิจการและเครือธุรกิจ
          </h2>
          <p className="text-xs text-slate-300 mt-0.5 tabular-nums">
            เปิดดำเนินการ {myBusinesses.length} แห่ง · พนักงานรวม {totalEmployees} คน · กำไรสุทธิรอบล่าสุด:{' '}
            <span className={totalNetProfit >= 0 ? 'text-emerald-400 font-bold' : 'text-rose-400 font-bold'}>
              {formatExactCurrency(totalNetProfit)}
            </span>{' '}
            (รายได้รวม {formatCurrency(totalRevenue)})
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setViewMode('manage')}
            className={`px-3.5 py-2 text-xs font-bold rounded-xl transition-all flex items-center gap-1.5 cursor-pointer ${
              viewMode === 'manage'
                ? 'bg-gradient-to-r from-[#C084FC] to-[#7C3AED] text-white shadow-[0_0_14px_rgba(168,85,247,0.5)]'
                : 'bg-[#141E42] border border-purple-500/35 text-slate-200 hover:text-white'
            }`}
          >
            <Building2 className="w-4 h-4" />
            กิจการของฉัน ({myBusinesses.length})
          </button>

          <button
            type="button"
            onClick={() => {
              if (myOwnedTiles.length > 0 && selectedTileIdx < 0) {
                setSelectedTileIdx(myOwnedTiles[0].index);
              }
              setViewMode('categories15');
            }}
            className={`px-3.5 py-2 text-xs font-bold rounded-xl transition-all flex items-center gap-1.5 cursor-pointer ${
              viewMode === 'categories15'
                ? 'bg-gradient-to-r from-[#00F5FF] to-[#176BFF] text-[#041024] shadow-[0_0_14px_rgba(0,245,255,0.5)]'
                : 'bg-[#121D42] border border-[#00F5FF]/45 text-cyan-200 hover:text-white'
            }`}
          >
            <Star className="w-4 h-4" />
            หมวดกิจการเสริม (15 ประเภท 3D)
          </button>

          <button
            type="button"
            onClick={() => {
              if (myOwnedTiles.length > 0 && selectedTileIdx < 0) {
                setSelectedTileIdx(myOwnedTiles[0].index);
              }
              setViewMode(viewMode === 'builder' ? 'manage' : 'builder');
            }}
            className={`px-3.5 py-2 text-xs font-extrabold rounded-xl transition-all flex items-center gap-1.5 cursor-pointer ${
              viewMode === 'builder'
                ? 'neon-btn-gold'
                : 'bg-[#261E0A] border border-[#FFD700]/60 text-[#FFD700] hover:bg-[#FFD700] hover:text-[#080B20]'
            }`}
          >
            <Plus className="w-4 h-4" />
            {viewMode === 'builder' ? 'ปิดแคตตาล็อก' : 'เปิดกิจการใหม่'}
          </button>
        </div>
      </div>

      {viewMode === 'categories15' ? (
        <div className="flex-1 overflow-y-auto p-5 space-y-5 bg-[#070C1F]">
          <div className="neon-panel neon-frame-cyan rounded-2xl p-4 flex flex-wrap items-center justify-between gap-4">
            <div>
              <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#00F5FF]">
                <Sparkles className="w-4 h-4" />
                หมวดกิจการเสริม 15 ประเภท 3D (ประกอบเสริมบนโฉนดที่ดินของคุณ)
              </div>
              <p className="text-xs text-slate-300 mt-1">
                เลือกโฉนดที่ดินที่เป็นเจ้าของ แล้วนำกิจการ 3 มิติทั้ง 15 ประเภทไปก่อตั้งประกอบเสริมเพื่อเพิ่มรายได้และพลังเครือข่ายธุรกิจ
              </p>
            </div>

            <div className="flex items-center gap-2.5">
              <label className="text-xs font-bold text-cyan-200 whitespace-nowrap">โฉนดเป้าหมาย:</label>
              {myOwnedTiles.length > 0 ? (
                <select
                  value={resolvedTileIdx}
                  onChange={(e) => setSelectedTileIdx(Number(e.target.value))}
                  className="px-3 py-2 text-xs bg-[#0B1433] border border-[#00F5FF]/50 rounded-xl text-white font-semibold"
                >
                  {myOwnedTiles.map((t) => {
                    const used = state.businesses.filter((b) => b.tileIndex === t.index).length;
                    return (
                      <option key={t.id} value={t.index}>
                        {t.name} ({DISTRICT_META[t.district].label}) — {used}/{t.buildingSlots} ช่อง
                      </option>
                    );
                  })}
                </select>
              ) : (
                <span className="text-xs font-semibold text-amber-300 bg-amber-950/50 border border-amber-500/40 px-3 py-1.5 rounded-xl">
                  ยังไม่มีโฉนดที่ดิน — ซื้อโฉนดบนกระดาน 3D ก่อนติดตั้งกิจการเสริม
                </span>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-3.5">
            {NEON_BUSINESS_CATEGORIES.map((cat) => {
              const imgSrc = bizThumbs[cat.id] || cat.assetPath || '';
              const linkedTpl =
                BUSINESS_TEMPLATES.find((t) => t.id === cat.linkedTemplateId) ||
                BUSINESS_TEMPLATES.find((t) => t.category === cat.sector) ||
                BUSINESS_TEMPLATES[0];
              const cost = linkedTpl?.setupCost ?? cat.estimatedSetupCost;
              const estIncome = linkedTpl
                ? Math.round(linkedTpl.baseRevenue * (state.economy.categoryMultipliers[linkedTpl.category] || 1))
                : cat.baseIncomePerRound;
              const canInstall =
                Boolean(me && resolvedTile && resolvedUsedSlots < resolvedTile.buildingSlots && me.cash >= cost);

              return (
                <div
                  key={cat.id}
                  className="rounded-2xl bg-[#0C1432] border border-purple-500/40 hover:border-[#00F5FF] transition-all p-3 flex flex-col justify-between gap-2.5 shadow-lg"
                >
                  <div className="space-y-2">
                    <div className="relative aspect-square rounded-xl overflow-hidden bg-[#060A1E] border border-white/10">
                      {imgSrc ? (
                        <img
                          src={imgSrc}
                          alt={cat.nameTh}
                          className="w-full h-full object-cover hover:scale-105 transition-transform duration-300"
                          loading="lazy"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-xs text-slate-400">
                          3D Model
                        </div>
                      )}
                      <span
                        className="absolute top-2 left-2 px-2 py-0.5 rounded-md text-[10px] font-mono font-extrabold bg-[#060A1E]/90 border"
                        style={{ color: cat.accentColor, borderColor: `${cat.accentColor}66` }}
                      >
                        #{cat.index} 3D
                      </span>
                      <span className="absolute bottom-2 right-2 px-2 py-0.5 rounded-md text-[10px] font-bold bg-[#060A1E]/90 text-emerald-300 border border-emerald-400/40">
                        +{cat.growthPotentialPct}% เติบโต
                      </span>
                    </div>

                    <div>
                      <div className="flex items-center justify-between gap-1">
                        <h3 className="text-sm font-display font-extrabold text-white truncate">
                          {cat.nameTh}
                        </h3>
                        <span className="text-[10px] text-purple-300 font-semibold shrink-0">
                          {BUSINESS_CATEGORY_META[cat.sector]?.label}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-300 mt-1 line-clamp-2 leading-relaxed">
                        {cat.descriptionTh}
                      </p>
                    </div>

                    <div className="grid grid-cols-2 gap-1.5 pt-2 border-t border-white/10 text-[11px]">
                      <div>
                        <div className="text-slate-400">งบก่อตั้ง</div>
                        <div className="font-mono font-bold text-[#FFD700]">{formatCurrency(cost)}</div>
                      </div>
                      <div>
                        <div className="text-slate-400">รายได้/รอบ</div>
                        <div className="font-mono font-bold text-emerald-400">{formatCurrency(estIncome)}</div>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 pt-1">
                    {onPreviewCategory && (
                      <button
                        type="button"
                        onClick={() => onPreviewCategory(cat.id)}
                        title="ดูรายละเอียดโมเดล 3D"
                        className="p-2 rounded-xl bg-[#131F4A] border border-cyan-400/40 text-cyan-200 hover:text-white cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5" />
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={!canInstall || !linkedTpl}
                      onClick={() => {
                        if (!linkedTpl || resolvedTileIdx < 0) return;
                        onAction('game:build_business', {
                          tileIndex: resolvedTileIdx,
                          templateId: linkedTpl.id,
                        });
                        setViewMode('manage');
                      }}
                      className="flex-1 py-2 px-2.5 rounded-xl text-[11px] font-extrabold bg-gradient-to-r from-[#A020F0] to-[#176BFF] text-white hover:brightness-110 disabled:opacity-35 disabled:cursor-not-allowed transition-all cursor-pointer truncate"
                    >
                      ก่อตั้งเสริม ({formatCurrency(cost)})
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ) : viewMode === 'builder' ? (
        <div className="flex-1 overflow-y-auto p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-800">
            <div className="flex items-center gap-3">
              <label className="text-xs font-semibold text-slate-300">เลือกโฉนดที่ตั้งกิจการ:</label>
              {myOwnedTiles.length > 0 ? (
                <select
                  value={selectedTileIdx >= 0 ? selectedTileIdx : myOwnedTiles[0].index}
                  onChange={(e) => setSelectedTileIdx(Number(e.target.value))}
                  className="px-3 py-1.5 text-xs bg-[#0E192E] border border-slate-700 rounded-lg text-white"
                >
                  {myOwnedTiles.map((t) => {
                    const used = state.businesses.filter((b) => b.tileIndex === t.index).length;
                    return (
                      <option key={t.id} value={t.index}>
                        {t.name} ({DISTRICT_META[t.district].label}) — {used}/{t.buildingSlots} ช่อง
                      </option>
                    );
                  })}
                </select>
              ) : (
                <span className="text-xs text-amber-400">
                  กรุณาซื้อโฉนดที่ดินก่อนจึงจะสามารถเปิดกิจการได้
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-1 p-1 bg-[#0E192E] border border-slate-800 rounded-lg">
              <button
                onClick={() => setCatFilter('all')}
                className={`px-2.5 py-1 text-xs rounded-md transition-colors ${
                  catFilter === 'all' ? 'bg-[#D4AF37] text-[#070E1B] font-semibold' : 'text-slate-300 hover:text-white'
                }`}
              >
                ทั้งหมด (8 หมวด)
              </button>
              {Object.entries(BUSINESS_CATEGORY_META).map(([key, meta]) => (
                <button
                  key={key}
                  onClick={() => setCatFilter(key as BusinessCategory)}
                  className={`px-2.5 py-1 text-xs rounded-md transition-colors whitespace-nowrap ${
                    catFilter === key ? 'bg-[#D4AF37] text-[#070E1B] font-semibold' : 'text-slate-300 hover:text-white'
                  }`}
                >
                  {meta.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {filteredTemplates.map((tpl) => {
              const econMult = state.economy.categoryMultipliers[tpl.category] || 1;
              const estGross = Math.round(tpl.baseRevenue * econMult);
              const targetIdx = selectedTileIdx >= 0 ? selectedTileIdx : myOwnedTiles[0]?.index ?? -1;
              const canBuild = targetIdx >= 0 && (me?.cash ?? 0) >= tpl.setupCost;
              return (
                <div
                  key={tpl.id}
                  className="bg-[#0D182D] border border-slate-800 rounded-xl p-4 flex flex-col justify-between gap-3 hover:border-slate-700 transition-colors"
                >
                  <div>
                    <div className="flex items-center justify-between text-[11px] text-slate-400">
                      <span>{BUSINESS_CATEGORY_META[tpl.category].label}</span>
                      <span className="font-mono text-sky-300">ดัชนีตลาด {econMult.toFixed(2)}x</span>
                    </div>
                    <h3 className="text-base font-bold text-white mt-1">{tpl.name}</h3>
                    <p className="text-xs text-slate-400 mt-1 leading-relaxed">{tpl.description}</p>
                  </div>

                  <div className="grid grid-cols-3 gap-2 pt-3 border-t border-slate-800/80 text-xs">
                    <div>
                      <div className="text-[11px] text-slate-400">งบลงทุน</div>
                      <div className="font-mono tabular-nums font-semibold text-[#F5C84C]">
                        {formatCurrency(tpl.setupCost)}
                      </div>
                    </div>
                    <div>
                      <div className="text-[11px] text-slate-400">รายได้/รอบ</div>
                      <div className="font-mono tabular-nums font-semibold text-emerald-400">
                        {formatCurrency(estGross)}
                      </div>
                    </div>
                    <div>
                      <div className="text-[11px] text-slate-400">พนักงาน</div>
                      <div className="font-mono tabular-nums font-semibold text-white">
                        {tpl.baseEmployees}/{tpl.maxEmployees}
                      </div>
                    </div>
                  </div>

                  <button
                    disabled={!canBuild}
                    onClick={() => {
                      onAction('game:build_business', {
                        tileIndex: targetIdx,
                        templateId: tpl.id,
                      });
                      setViewMode('manage');
                    }}
                    className="w-full py-2 text-xs font-semibold rounded-lg bg-[#162544] border border-[#D4AF37]/50 text-[#F5C84C] hover:bg-[#D4AF37] hover:text-[#070E1B] disabled:opacity-35 disabled:cursor-not-allowed transition-colors"
                  >
                    ก่อตั้งกิจการ ({formatCurrency(tpl.setupCost)})
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 overflow-hidden">
          <div className="lg:col-span-4 border-r border-slate-800 overflow-y-auto divide-y divide-slate-800/80">
            {myBusinesses.length === 0 ? (
              <div className="p-8 text-center space-y-3">
                <Briefcase className="w-8 h-8 text-purple-400 mx-auto" />
                <div className="text-sm font-semibold text-white">ยังไม่มีกิจการที่เปิดดำเนินการ</div>
                <p className="text-xs text-slate-300 leading-relaxed">
                  ซื้อโฉนดที่ดินบนกระดานมหานคร 60 ช่อง แล้วเลือกติดตั้งกิจการเสริมได้ครบทั้ง 15 ประเภท 3 มิติ
                </p>
                <div className="flex flex-col sm:flex-row gap-2 justify-center pt-1">
                  <button
                    onClick={() => setViewMode('categories15')}
                    className="px-4 py-2 text-xs font-bold bg-gradient-to-r from-[#00F5FF] to-[#176BFF] text-[#041024] rounded-xl cursor-pointer"
                  >
                    ดูหมวดกิจการเสริม 15 ประเภท 3D
                  </button>
                  <button
                    onClick={() => setViewMode('builder')}
                    className="px-4 py-2 text-xs font-bold bg-[#D4AF37] text-[#070E1B] rounded-xl cursor-pointer"
                  >
                    เปิดแคตตาล็อกธุรกิจ
                  </button>
                </div>
              </div>
            ) : (
              myBusinesses.map((biz) => {
                const tile = state.tiles[biz.tileIndex];
                const isSelected = activeBiz?.id === biz.id;
                return (
                  <button
                    key={biz.id}
                    onClick={() => setSelectedBizId(biz.id)}
                    className={`w-full text-left p-4 transition-colors ${
                      isSelected ? 'bg-[#152545]' : 'hover:bg-[#0E192E]'
                    }`}
                  >
                    <div className="flex items-center justify-between text-[11px] text-slate-400">
                      <span>
                        {BUSINESS_CATEGORY_META[biz.category].label} · ระดับ {biz.level}
                      </span>
                      <span
                        className={`font-mono tabular-nums font-semibold ${
                          biz.lastReport.netProfit >= 0 ? 'text-emerald-400' : 'text-rose-400'
                        }`}
                      >
                        {biz.lastReport.netProfit >= 0 ? '+' : ''}
                        {formatCurrency(biz.lastReport.netProfit)}/รอบ
                      </span>
                    </div>
                    <div className="text-sm font-bold text-white mt-0.5">{biz.name}</div>
                    <div className="text-[11px] text-slate-400 mt-1">
                      {tile?.name || 'ที่ดินในเมือง'} · พนักงาน {biz.employees} คน · ชื่อเสียง {biz.reputation}
                    </div>
                  </button>
                );
              })
            )}
          </div>

          <div className="lg:col-span-8 overflow-y-auto p-6 space-y-6 bg-[#0A1326]">
            {activeBiz && activeTemplate ? (
              <>
                <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-800 pb-4">
                  <div>
                    <div className="text-xs text-slate-400">
                      {BUSINESS_CATEGORY_META[activeBiz.category].label} · ตั้งอยู่ที่{' '}
                      {state.tiles[activeBiz.tileIndex]?.name} · ระดับ {activeBiz.level}/5
                    </div>
                    <h3 className="text-2xl font-bold text-white mt-1">{activeBiz.name}</h3>
                  </div>
                  <div className="flex items-center gap-6 text-xs">
                    <div>
                      <div className="text-slate-400">ชื่อเสียงแบรนด์</div>
                      <div className="font-mono tabular-nums text-lg font-bold text-[#F5C84C]">
                        {activeBiz.reputation}/100
                      </div>
                    </div>
                    <div>
                      <div className="text-slate-400">ความพึงพอใจ</div>
                      <div className="font-mono tabular-nums text-lg font-bold text-emerald-400">
                        {activeBiz.customerSatisfaction}%
                      </div>
                    </div>
                    <div>
                      <div className="text-slate-400">ส่วนแบ่งตลาด</div>
                      <div className="font-mono tabular-nums text-lg font-bold text-sky-400">
                        {activeBiz.marketShare}%
                      </div>
                    </div>
                  </div>
                </div>

                <IsometricInteriorPreview biz={activeBiz} />

                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
                  <button
                    disabled={activeBiz.level >= 5}
                    onClick={() => onAction('game:manage_business', { businessId: activeBiz.id, action: 'upgrade' })}
                    className="p-3 bg-[#152545] border border-slate-700 hover:border-[#D4AF37] rounded-lg text-left disabled:opacity-40 transition-colors"
                  >
                    <TrendingUp className="w-4 h-4 text-[#F5C84C] mb-1.5" />
                    <div className="text-xs font-semibold text-white">
                      อัปเกรดระดับ {Math.min(5, activeBiz.level + 1)}
                    </div>
                    <div className="text-[11px] font-mono text-slate-400">
                      {formatCurrency(Math.round(activeTemplate.setupCost * (0.55 + activeBiz.level * 0.22)))}
                    </div>
                  </button>

                  <button
                    disabled={activeBiz.employees >= activeBiz.maxEmployees}
                    onClick={() => onAction('game:manage_business', { businessId: activeBiz.id, action: 'hire' })}
                    className="p-3 bg-[#152545] border border-slate-700 hover:border-sky-400 rounded-lg text-left disabled:opacity-40 transition-colors"
                  >
                    <Users className="w-4 h-4 text-sky-400 mb-1.5" />
                    <div className="text-xs font-semibold text-white">จ้างพนักงาน +2</div>
                    <div className="text-[11px] font-mono text-slate-400">
                      {activeBiz.employees}/{activeBiz.maxEmployees} · {formatCurrency(activeTemplate.salaryPerEmployee * 2)}
                    </div>
                  </button>

                  <button
                    onClick={() => onAction('game:manage_business', { businessId: activeBiz.id, action: 'restock' })}
                    className="p-3 bg-[#152545] border border-slate-700 hover:border-emerald-400 rounded-lg text-left transition-colors"
                  >
                    <Package className="w-4 h-4 text-emerald-400 mb-1.5" />
                    <div className="text-xs font-semibold text-white">เติมสต็อกวัตถุดิบ</div>
                    <div className="text-[11px] font-mono text-slate-400">
                      {activeBiz.rawMaterials}/{activeBiz.maxInventory} หน่วย
                    </div>
                  </button>

                  <button
                    onClick={() => onAction('game:manage_business', { businessId: activeBiz.id, action: 'marketing' })}
                    className="p-3 bg-[#152545] border border-slate-700 hover:border-pink-400 rounded-lg text-left transition-colors"
                  >
                    <Megaphone className="w-4 h-4 text-pink-400 mb-1.5" />
                    <div className="text-xs font-semibold text-white">โปรโมตการตลาด</div>
                    <div className="text-[11px] font-mono text-slate-400">
                      {formatCurrency(Math.round(activeTemplate.baseRevenue * 0.18))}
                    </div>
                  </button>

                  <button
                    onClick={() => onAction('game:manage_business', { businessId: activeBiz.id, action: 'maintain' })}
                    className="p-3 bg-[#152545] border border-slate-700 hover:border-amber-400 rounded-lg text-left transition-colors"
                  >
                    <Wrench className="w-4 h-4 text-amber-400 mb-1.5" />
                    <div className="text-xs font-semibold text-white">ซ่อมบำรุงระบบ</div>
                    <div className="text-[11px] font-mono text-slate-400">สภาพ {activeBiz.maintenanceHealth}%</div>
                  </button>
                </div>

                {/* งบกำไรขาดทุนประจำรอบ */}
                <div className="border border-slate-800 rounded-xl overflow-hidden">
                  <div className="px-4 py-2.5 bg-[#0F1B33] border-b border-slate-800 flex justify-between items-center text-xs">
                    <span className="font-semibold text-white">
                      งบกำไรขาดทุนประจำรอบที่ {activeBiz.lastReport.round}
                    </span>
                    <span className="text-slate-400">
                      ตัวคูณหมวดธุรกิจ: {state.economy.categoryMultipliers[activeBiz.category]?.toFixed(2)}x
                    </span>
                  </div>
                  <div className="divide-y divide-slate-800/70 text-xs">
                    {[
                      { label: 'รายได้จากการดำเนินงานรวม', val: activeBiz.lastReport.revenue, pos: true },
                      { label: 'ต้นทุนดำเนินการพื้นฐาน', val: -activeBiz.lastReport.operatingCost },
                      { label: `เงินเดือนพนักงาน (${activeBiz.employees} คน)`, val: -activeBiz.lastReport.salary },
                      { label: 'วัตถุดิบและซัพพลายเชน', val: -activeBiz.lastReport.rawMaterialsCost },
                      { label: 'ค่าสาธารณูปโภคและพลังงาน', val: -activeBiz.lastReport.utilities },
                      { label: 'งบการตลาดและโฆษณา', val: -activeBiz.lastReport.marketing },
                      { label: 'ค่าบำรุงรักษาอาคาร', val: -activeBiz.lastReport.maintenance },
                      { label: 'ภาษีเงินได้นิติบุคคล', val: -activeBiz.lastReport.tax },
                    ].map((row) => (
                      <div key={row.label} className="px-4 py-2 flex justify-between">
                        <span className="text-slate-300">{row.label}</span>
                        <span
                          className={`font-mono tabular-nums ${
                            row.pos ? 'text-emerald-400 font-semibold' : 'text-slate-300'
                          }`}
                        >
                          {row.val >= 0 ? '+' : ''}
                          {formatExactCurrency(row.val)}
                        </span>
                      </div>
                    ))}
                    <div className="px-4 py-3 bg-[#0F1B33] flex justify-between font-semibold text-sm">
                      <span className="text-white">กำไรสุทธิจากการดำเนินงาน</span>
                      <span
                        className={`font-mono tabular-nums ${
                          activeBiz.lastReport.netProfit >= 0 ? 'text-[#F5C84C]' : 'text-rose-400'
                        }`}
                      >
                        {activeBiz.lastReport.netProfit >= 0 ? '+' : ''}
                        {formatExactCurrency(activeBiz.lastReport.netProfit)}
                      </span>
                    </div>
                  </div>
                </div>
              </>
            ) : (
              <div className="h-full flex items-center justify-center text-sm text-slate-400">
                เลือกหรือเปิดกิจการใหม่เพื่อดูรายงานการเงินแบบเรียลไทม์
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
