import React, { useMemo, useState } from 'react';
import { Building2, Compass, FileText, Filter, Layers, MapPin, Swords, X } from 'lucide-react';
import { doesTileMatchMapFilter } from './IsometricBoard3D.tsx';
import { TILES_PER_SIDE } from '../shared/boardCoordinates.ts';
import {
  getPropertyResaleValue,
  getTileCityDistrict,
  MEGA_CITY_DISTRICT_ORDER,
  MEGA_CITY_DISTRICTS,
  PROPERTY_CATEGORY_META,
  PROPERTY_GROUP_META,
  TILE_TYPE_LABELS,
} from '../shared/gameCatalog.ts';
import { biText } from '../shared/settings.ts';
import type {
  AppLanguage,
  BoardTile,
  MapFilterMode,
  MatchState,
  PlayerState,
} from '../shared/types.ts';
import { ActionButton, formatCompactTHB, formatTHB } from './ui/DesignSystem.tsx';

interface MegaCityMapModalProps {
  state: MatchState;
  me: PlayerState | null;
  lang: AppLanguage;
  activeFilter: MapFilterMode;
  onChangeFilter: (next: MapFilterMode) => void;
  onSelectTileAndFocus: (tileIndex: number) => void;
  onOpenDeed?: (tileIndex: number) => void;
  onInspectCompanyTakeover: (companyId: string) => void;
  onClose: () => void;
}

/**
 * Computes normalized (row, col) grid position on a 16×16 perimeter ring for all 60 tiles
 * matching the exact 4-side geometry (15 tiles per side) of the new 60-tile 3D board.
 */
function getSchematicTileGridPos(index: number): { col: number; row: number } {
  const side = Math.floor(index / TILES_PER_SIDE);
  const offset = index % TILES_PER_SIDE;
  if (side === 0) return { col: TILES_PER_SIDE - offset, row: TILES_PER_SIDE }; // Bottom right -> bottom left (0..14)
  if (side === 1) return { col: 0, row: TILES_PER_SIDE - offset }; // Bottom left -> top left (15..29)
  if (side === 2) return { col: offset, row: 0 }; // Top left -> top right (30..44)
  return { col: TILES_PER_SIDE, row: offset }; // Top right -> bottom right (45..59)
}

export const MegaCityMapModal: React.FC<MegaCityMapModalProps> = ({
  state,
  me,
  lang,
  activeFilter,
  onChangeFilter,
  onSelectTileAndFocus,
  onOpenDeed,
  onInspectCompanyTakeover,
  onClose,
}) => {
  const [focusedIdx, setFocusedIdx] = useState<number>(me?.position ?? 0);
  const corps = state.corporations || [];
  const totalTiles = state.tiles.length;

  const quickFilters: { id: MapFilterMode; th: string; en: string }[] = [
    { id: 'all', th: `ทั้งหมด (${totalTiles})`, en: `All (${totalTiles})` },
    { id: 'my_properties', th: 'ทรัพย์สินของฉัน', en: 'My Properties' },
    { id: 'competitor_properties', th: 'ทรัพย์สินคู่แข่ง', en: 'Competitors' },
    { id: 'available_properties', th: 'ที่ดินว่าง', en: 'Available' },
    { id: 'businesses', th: 'กิจการ', en: 'Businesses' },
    { id: 'companies', th: 'บริษัทจดทะเบียน', en: 'Companies' },
    { id: 'takeover_targets', th: 'เป้าหมายเทกโอเวอร์', en: 'Takeover Targets' },
    { id: 'auctions', th: 'กำลังประมูล', en: 'Auctions' },
    { id: 'under_construction', th: 'กำลังพัฒนา', en: 'Developing' },
  ];

  const matchCount = useMemo(
    () => state.tiles.filter((t) => doesTileMatchMapFilter(state, t, activeFilter, me?.id)).length,
    [state, activeFilter, me?.id]
  );

  const focusedTile: BoardTile = state.tiles[focusedIdx] || state.tiles[0];
  const focusedOwner = focusedTile.ownerId ? state.players.find((p) => p.id === focusedTile.ownerId) : null;
  const focusedDistrict = MEGA_CITY_DISTRICTS[getTileCityDistrict(focusedTile)];
  const focusedGroup = focusedTile.propertyGroup ? PROPERTY_GROUP_META[focusedTile.propertyGroup] : null;
  const focusedCategory = focusedTile.propertyCategory ? PROPERTY_CATEGORY_META[focusedTile.propertyCategory] : null;
  const focusedCorps = corps.filter((c) => c.tileIndex === focusedTile.index);

  return (
    <div className="fixed inset-0 z-50 bg-[#040914]/92 flex items-center justify-center p-2.5 md:p-5">
      <div className="w-full max-w-[1380px] max-h-[92vh] rounded-2xl bg-[#0B1528] border border-slate-700 flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-5 py-3.5 bg-[#081020] border-b border-slate-800 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Compass className="w-6 h-6 text-[#F5C84C]" />
            <div>
              <h2 className="font-display text-xl font-bold text-white leading-snug">
                {biText(
                  lang,
                  'แผนที่มหานครธุรกิจ 60 ช่อง · 8 ย่านเศรษฐกิจ (Mega City Map)',
                  'Interactive 60-Tile Mega Business City Map (8 Districts)'
                )}
              </h2>
              <p className="text-xs text-slate-400">
                {biText(
                  lang,
                  `แสดงผล ${matchCount} / ${totalTiles} ช่อง · คลิกดูโฉนดที่ดินหรือโฟกัสกล้องได้ทันที · กด M หรือ ESC เพื่อปิด`,
                  `Highlighting ${matchCount} / ${totalTiles} tiles · Inspect deeds or focus camera live · Press M or ESC to close`
                )}
              </p>
            </div>
          </div>
          <ActionButton variant="ghost" size="sm" icon={X} onClick={onClose}>
            {biText(lang, 'ปิดแผนที่ (ESC)', 'Close (ESC)')}
          </ActionButton>
        </div>

        {/* Filter Bar + 8 Districts */}
        <div className="px-5 py-3 bg-[#0D1A33] border-b border-slate-800 space-y-2.5">
          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
            <Filter className="w-4 h-4 text-[#F5C84C] shrink-0 mr-1" />
            {quickFilters.map((f) => {
              const active = activeFilter === f.id;
              return (
                <button
                  key={f.id}
                  onClick={() => onChangeFilter(f.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer border transition ${
                    active
                      ? 'bg-[#D4AF37] text-[#071020] border-[#F5C84C]'
                      : 'bg-[#081224] text-slate-300 border-slate-700 hover:border-slate-500 hover:text-white'
                  }`}
                >
                  {lang === 'en' ? f.en : f.th}
                </button>
              );
            })}
          </div>
          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
            <Layers className="w-4 h-4 text-sky-400 shrink-0 mr-1" />
            {MEGA_CITY_DISTRICT_ORDER.map((distId) => {
              const d = MEGA_CITY_DISTRICTS[distId];
              const filterId: MapFilterMode = `district:${distId}`;
              const active = activeFilter === filterId;
              return (
                <button
                  key={distId}
                  onClick={() => onChangeFilter(active ? 'all' : filterId)}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer border transition ${
                    active
                      ? 'bg-white text-[#071020] border-white'
                      : 'bg-[#081224] text-slate-300 border-slate-700 hover:border-slate-500'
                  }`}
                >
                  <span className="w-2.5 h-2.5 rounded-sm shrink-0" style={{ backgroundColor: d.color }} />
                  {lang === 'en' ? d.nameEn : d.nameTh}
                </button>
              );
            })}
          </div>
        </div>

        {/* Interactive 16x16 60-Tile Ring Map + Inspector */}
        <div className="flex-1 overflow-y-auto p-4 md:p-5 grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* 16x16 Perimeter Board Schematic (15 tiles per side = 60 tiles) */}
          <div className="lg:col-span-8 rounded-xl bg-[#070E1B] border border-slate-800 p-3 md:p-4 flex flex-col justify-between">
            <div className="grid grid-cols-[repeat(16,minmax(0,1fr))] grid-rows-[repeat(16,minmax(0,1fr))] gap-0.5 sm:gap-1 aspect-square max-h-[580px] w-full mx-auto relative">
              {state.tiles.map((tile) => {
                const { col, row } = getSchematicTileGridPos(tile.index);
                const dist = MEGA_CITY_DISTRICTS[getTileCityDistrict(tile)];
                const owner = tile.ownerId ? state.players.find((p) => p.id === tile.ownerId) : null;
                const matched = doesTileMatchMapFilter(state, tile, activeFilter, me?.id);
                const hasCorp = corps.some((c) => c.tileIndex === tile.index);
                const isSelected = focusedTile.index === tile.index;
                const playersHere = state.players.filter((p) => !p.isBankrupt && p.position === tile.index);
                const tileColor = owner?.color || tile.groupColor || dist.color;

                return (
                  <button
                    key={tile.id}
                    onClick={() => setFocusedIdx(tile.index)}
                    style={{
                      gridColumnStart: col + 1,
                      gridRowStart: row + 1,
                      borderColor: isSelected ? '#F5C84C' : tileColor,
                      opacity: matched ? 1 : 0.22,
                    }}
                    title={`${tile.deedNumber ? `[${tile.deedNumber}] ` : ''}#${tile.index + 1} ${tile.name}`}
                    className={`relative rounded border-2 p-0.5 flex flex-col items-center justify-center text-center transition cursor-pointer ${
                      isSelected ? 'bg-[#1A3059] z-10 scale-110' : 'bg-[#0E1C36] hover:bg-[#16294D]'
                    }`}
                  >
                    <span className="font-number text-[9px] sm:text-[10px] leading-none text-slate-200">
                      {tile.index + 1}
                    </span>
                    {tile.developmentLevel > 0 && (
                      <span className="text-[8px] leading-none text-[#F5C84C] font-bold">
                        L{tile.developmentLevel}
                      </span>
                    )}
                    {hasCorp && (
                      <span className="w-1.5 h-1.5 rounded-full bg-rose-400 absolute top-0.5 right-0.5" />
                    )}
                    {playersHere.length > 0 && (
                      <div className="flex gap-0.5 absolute bottom-0.5">
                        {playersHere.slice(0, 3).map((p) => (
                          <span
                            key={p.id}
                            className="w-1.5 h-1.5 rounded-full border border-white"
                            style={{ backgroundColor: p.color }}
                          />
                        ))}
                      </div>
                    )}
                  </button>
                );
              })}

              {/* Center City Overview & Legend (inside the 16x16 ring: cols 3..14, rows 3..14) */}
              <div
                style={{ gridColumn: '3 / 15', gridRow: '3 / 15' }}
                className="rounded-xl bg-[#0B1528] border border-slate-800 p-4 sm:p-5 flex flex-col justify-between text-left"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <div className="text-xs font-bold uppercase text-[#F5C84C]">
                      {biText(lang, 'ผังมหานครธุรกิจ 60 ช่อง · 8 ย่านเศรษฐกิจ', '60-Tile Metropolitan Zoning (8 Districts)')}
                    </div>
                    <span className="font-mono text-[11px] text-slate-400">
                      {state.tiles.filter((t) => t.tileType === 'property').length}{' '}
                      {biText(lang, 'โฉนดที่ดิน', 'Deeds')}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-2 mt-3">
                    {MEGA_CITY_DISTRICT_ORDER.map((id) => {
                      const d = MEGA_CITY_DISTRICTS[id];
                      return (
                        <div key={id} className="flex items-center gap-2 text-xs text-slate-300">
                          <span className="w-3 h-3 rounded-sm shrink-0" style={{ backgroundColor: d.color }} />
                          <span className="truncate">{lang === 'en' ? d.nameEn : d.nameTh}</span>
                        </div>
                      );
                    })}
                  </div>
                </div>
                <div className="pt-3 border-t border-slate-800 grid grid-cols-2 gap-2 text-xs text-slate-400">
                  <div className="flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-rose-400" />
                    <span>{biText(lang, 'มีบริษัท/เป้าหมายเทกโอเวอร์', 'Active Corporation')}</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full border border-white bg-sky-400" />
                    <span>{biText(lang, 'ตำแหน่งผู้เล่นปัจจุบัน', 'Player Position')}</span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Selected Tile / Deed / Company Details */}
          <div className="lg:col-span-4 relative overflow-hidden rounded-xl bg-gradient-to-b from-[#080D18] via-[#050811] to-[#03050A] border-2 border-[#D4AF37] shadow-[0_18px_48px_rgba(0,0,0,0.85),0_0_24px_rgba(212,175,55,0.18)]">
            <div
              className="h-[3px] w-full bg-gradient-to-r from-[#8C681B] via-[#FCE38A] to-[#B68928]"
              aria-hidden="true"
            />
            <div className="p-4 space-y-4">
            <div>
              <div className="flex items-center gap-2 text-xs font-bold text-[#FCE38A]">
                <span
                  className="w-2.5 h-2.5 rounded-sm ring-1 ring-white/30"
                  style={{ backgroundColor: focusedTile.groupColor || focusedDistrict.color }}
                />
                <span>
                  {focusedTile.deedNumber ? `${focusedTile.deedNumber} · ` : ''}
                  {lang === 'en' ? focusedDistrict.nameEn : focusedDistrict.nameTh}
                </span>
                <span>· #{focusedTile.index + 1}</span>
              </div>
              <h3 className="font-display text-xl font-extrabold text-white mt-1">{focusedTile.name}</h3>
              <p className="text-xs text-slate-300 mt-0.5 leading-relaxed font-medium">
                {focusedCategory
                  ? lang === 'en'
                    ? focusedCategory.labelEn
                    : focusedCategory.labelTh
                  : TILE_TYPE_LABELS[focusedTile.tileType]}
                {focusedGroup ? ` · ${lang === 'en' ? focusedGroup.nameEn : focusedGroup.nameTh}` : ''}
              </p>
            </div>

            <div className="grid grid-cols-2 gap-2.5 text-sm">
              <div className="p-3 rounded-lg bg-[#0B1222] border border-[#D4AF37]/35">
                <div className="text-xs font-semibold text-slate-300">{biText(lang, 'เจ้าของโฉนด', 'Owner')}</div>
                <div className="font-bold text-white mt-0.5 truncate">
                  {focusedOwner ? focusedOwner.name : biText(lang, 'ที่ดินว่าง/สาธารณะ', 'Unowned / Civic')}
                </div>
              </div>
              <div className="p-3 rounded-lg bg-[#0B1222] border border-[#D4AF37]/35">
                <div className="text-xs font-semibold text-slate-300">{biText(lang, 'ราคาซื้อ / ขายคืน', 'Price / Resale')}</div>
                <div className="font-number text-[#FDE047] mt-0.5">
                  {focusedTile.purchasePrice > 0
                    ? `${formatCompactTHB(focusedTile.purchasePrice)} / ${formatCompactTHB(getPropertyResaleValue(focusedTile))}`
                    : '—'}
                </div>
              </div>
              <div className="p-3 rounded-lg bg-[#0B1222] border border-[#D4AF37]/35">
                <div className="text-xs font-semibold text-slate-300">{biText(lang, 'ระดับพัฒนา', 'Development')}</div>
                <div className="font-number text-[#7DD3FC] mt-0.5">Lv.{focusedTile.developmentLevel} / 5</div>
              </div>
              <div className="p-3 rounded-lg bg-[#0B1222] border border-[#D4AF37]/35">
                <div className="text-xs font-semibold text-slate-300">{biText(lang, 'ค่าเช่าฐาน', 'Base Rent')}</div>
                <div className="font-number text-emerald-300 mt-0.5">
                  {focusedTile.baseRent > 0 ? formatTHB(focusedTile.baseRent) : '—'}
                </div>
              </div>
            </div>

            {focusedCorps.length > 0 && (
              <div className="space-y-2 pt-2 border-t border-slate-800">
                <div className="text-xs font-bold uppercase text-rose-400 flex items-center gap-1.5">
                  <Building2 className="w-4 h-4" />
                  {biText(lang, 'บริษัทจดทะเบียนบนทำเลนี้', 'Corporations on this Plot')}
                </div>
                {focusedCorps.map((c) => (
                  <div
                    key={c.id}
                    className="p-3 rounded-lg bg-[#0B1528] border border-slate-700 flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <div className="font-bold text-sm text-white truncate">{c.name}</div>
                      <div className="text-xs text-slate-400 font-number">
                        {biText(lang, 'มูลค่า', 'Val')} {formatCompactTHB(c.valuation)} · {biText(lang, 'กำไร', 'Profit')}{' '}
                        {formatCompactTHB(c.netProfit)}
                      </div>
                    </div>
                    <ActionButton
                      variant="danger"
                      size="sm"
                      icon={Swords}
                      onClick={() => {
                        onClose();
                        onInspectCompanyTakeover(c.id);
                      }}
                    >
                      {biText(lang, 'วิเคราะห์ซื้อ', 'M&A')}
                    </ActionButton>
                  </div>
                ))}
              </div>
            )}

            <div className="flex flex-col gap-2 pt-2">
              {onOpenDeed && focusedTile.tileType === 'property' && (
                <ActionButton
                  variant="primary"
                  icon={FileText}
                  onClick={() => {
                    onClose();
                    onOpenDeed(focusedTile.index);
                  }}
                >
                  {biText(lang, 'เปิดโฉนดที่ดินทางการ', 'Open Official Property Deed')}
                </ActionButton>
              )}
              <ActionButton
                variant={focusedTile.tileType === 'property' && onOpenDeed ? 'secondary' : 'primary'}
                icon={MapPin}
                onClick={() => {
                  onSelectTileAndFocus(focusedTile.index);
                  onClose();
                }}
              >
                {biText(lang, 'โฟกัสทำเลนี้บนแผนที่ 3D', 'Focus Plot on 3D City')}
              </ActionButton>
              {activeFilter !== 'all' && (
                <ActionButton variant="ghost" size="sm" onClick={() => onChangeFilter('all')}>
                  {biText(lang, 'ล้างตัวกรองแผนที่', 'Clear Map Filter')}
                </ActionButton>
              )}
            </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
