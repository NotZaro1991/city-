import React, { useMemo, useState } from 'react';
import { Building2, Landmark, PlusCircle, ShieldCheck, TrendingDown, TrendingUp } from 'lucide-react';
import type { BusinessCategory, MatchState, PlayerState } from '../../shared/types.ts';
import type { PlayerFinancialIntelligenceSnapshot } from '../../shared/financialIntelligenceTypes.ts';
import {
  BUSINESS_CATEGORY_META,
  formatCurrency,
  formatExactCurrency,
  MEGA_CITY_DISTRICTS,
} from '../../shared/gameCatalog.ts';
import { CompactSparkline } from './FinancialCharts.tsx';

interface Props {
  state: MatchState;
  me: PlayerState;
  snapshot: PlayerFinancialIntelligenceSnapshot;
  initialSubSection?: 'portfolio' | 'stocks' | 'banking';
  initialStockId?: string;
  onAction: (type: string, payload?: Record<string, unknown>) => void;
  onFocusTile?: (tileIndex: number) => void;
}

export const FinancialTradingAndBankSection: React.FC<Props> = ({
  state,
  me,
  snapshot,
  initialSubSection = 'portfolio',
  initialStockId,
  onAction,
  onFocusTile,
}) => {
  const [section, setSection] = useState<'portfolio' | 'stocks' | 'banking'>(initialSubSection);
  const [selectedStockId, setSelectedStockId] = useState<string>(
    initialStockId || state.stocks[0]?.id || ''
  );
  const [shareQty, setShareQty] = useState<number>(25);
  const [bankAmount, setBankAmount] = useState<number>(100_000);
  const [loanAmount, setLoanAmount] = useState<number>(250_000);
  const [showIpoForm, setShowIpoForm] = useState(false);
  const [ipoName, setIpoName] = useState('');
  const [ipoSym, setIpoSym] = useState('');
  const [ipoCat, setIpoCat] = useState<BusinessCategory>('technology');

  const selectedStock = useMemo(
    () => state.stocks.find((s) => s.id === selectedStockId) ?? state.stocks[0] ?? null,
    [state.stocks, selectedStockId]
  );

  const myHolding = selectedStock ? me.holdings[selectedStock.id] : undefined;
  const orderGross = selectedStock ? selectedStock.price * shareQty : 0;
  const orderFee = Math.round(orderGross * 0.015);
  const { portfolio, balanceSheet } = snapshot;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-3">
        <div>
          <h2 className="text-lg font-bold text-white">สินทรัพย์ หนี้สิน ตลาดหลักทรัพย์ และธนาคาร</h2>
          <p className="text-xs text-slate-400 mt-0.5">
            บริหารโฉนด กิจการ ซื้อขายหุ้น ยื่น IPO ฝาก-ถอนเงิน และจัดการสินเชื่อผ่านเซิร์ฟเวอร์โดยตรง
          </p>
        </div>
        <div className="flex items-center gap-1 bg-[#070D19] p-1 rounded-lg border border-slate-800">
          {(
            [
              { id: 'portfolio', label: `พอร์ตสินทรัพย์ (${portfolio.properties.length + portfolio.businesses.length})` },
              { id: 'stocks', label: `ตลาดหลักทรัพย์ (${state.stocks.length})` },
              { id: 'banking', label: `ธนาคาร & หนี้สิน (${me.loans.length})` },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSection(tab.id)}
              className={`px-3 py-1.5 rounded text-xs font-semibold transition-colors whitespace-nowrap ${
                section === tab.id
                  ? 'bg-[#172542] text-[#E5C158]'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* SUB-VIEW 1: PROPERTIES & BUSINESSES PORTFOLIO */}
      {section === 'portfolio' && (
        <div className="space-y-5">
          {/* Properties Table */}
          <div className="rounded-lg border border-slate-800 bg-[#0B1324] overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-800 flex items-center justify-between">
              <div className="flex items-center gap-2 text-xs font-semibold text-white">
                <Building2 className="w-4 h-4 text-[#E5C158]" />
                พอร์ตอสังหาริมทรัพย์ ({portfolio.properties.length} โฉนด)
              </div>
              <div className="text-xs font-mono tabular-nums text-[#E5C158]">
                มูลค่ารวม {formatExactCurrency(balanceSheet.propertyValue)}
              </div>
            </div>
            {portfolio.properties.length === 0 ? (
              <div className="p-6 text-xs text-slate-400">
                ยังไม่มีโฉนดที่ดินในครอบครอง — ทอยลูกเต๋าเพื่อซื้อโฉนดทำเลเด่นบนแผนที่
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead className="bg-[#070D19] text-[11px] text-slate-400 border-b border-slate-800">
                    <tr>
                      <th className="py-2.5 px-4">โฉนด / เขต</th>
                      <th className="py-2.5 px-3 text-right">ระดับ</th>
                      <th className="py-2.5 px-3 text-right">มูลค่าประเมิน</th>
                      <th className="py-2.5 px-3 text-right">ค่าเช่ามาตรฐาน</th>
                      <th className="py-2.5 px-3 text-right">ผลตอบแทนสุทธิ</th>
                      <th className="py-2.5 px-4 text-right">คืนทุน</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/70">
                    {portfolio.properties.map((p) => (
                      <tr
                        key={p.tileIndex}
                        onClick={() => onFocusTile?.(p.tileIndex)}
                        className="hover:bg-[#111E38] cursor-pointer transition-colors"
                      >
                        <td className="py-2.5 px-4">
                          <div className="font-semibold text-white">
                            {p.name}
                            {p.isMortgaged && (
                              <span className="ml-2 text-[10px] text-rose-400 font-semibold">[ติดจำนอง]</span>
                            )}
                          </div>
                          <div className="text-[11px] text-slate-400">
                            {MEGA_CITY_DISTRICTS[p.district]?.nameTh ?? p.district}
                          </div>
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-200">
                          Lv.{p.developmentLevel}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums text-white">
                          {formatExactCurrency(p.currentValue)}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums text-emerald-400">
                          {formatExactCurrency(p.authoritativeRent)}
                        </td>
                        <td
                          className={`py-2.5 px-3 text-right font-mono tabular-nums font-semibold ${
                            p.netYieldPct >= 2 ? 'text-emerald-400' : 'text-amber-400'
                          }`}
                        >
                          {p.netYieldPct.toFixed(2)}%
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-300">
                          {p.paybackRounds !== null ? `${p.paybackRounds} รอบ` : '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Businesses Table */}
          <div className="rounded-lg border border-slate-800 bg-[#0B1324] overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-800 flex items-center justify-between">
              <div className="text-xs font-semibold text-white">
                พอร์ตกิจการในเครือ ({portfolio.businesses.length} แห่ง)
              </div>
              <div className="text-xs font-mono tabular-nums text-emerald-400">
                มูลค่ารวม {formatExactCurrency(balanceSheet.businessValue)}
              </div>
            </div>
            {portfolio.businesses.length === 0 ? (
              <div className="p-6 text-xs text-slate-400">
                ยังไม่มีกิจการที่เปิดดำเนินการ — สร้างกิจการบนโฉนดที่ถือครองผ่านแท็บ "ธุรกิจ"
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead className="bg-[#070D19] text-[11px] text-slate-400 border-b border-slate-800">
                    <tr>
                      <th className="py-2.5 px-4">กิจการ / หมวด</th>
                      <th className="py-2.5 px-3 text-right">ระดับ / สาขา</th>
                      <th className="py-2.5 px-3 text-right">มูลค่าประเมิน</th>
                      <th className="py-2.5 px-3 text-right">รายรับรอบล่าสุด</th>
                      <th className="py-2.5 px-3 text-right">กำไรสุทธิ</th>
                      <th className="py-2.5 px-4 text-right">อัตรากำไร</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/70">
                    {portfolio.businesses.map((b) => (
                      <tr key={b.businessId} className="hover:bg-[#111E38]">
                        <td className="py-2.5 px-4">
                          <div className="font-semibold text-white">{b.name}</div>
                          <div className="text-[11px] text-slate-400">
                            {BUSINESS_CATEGORY_META[b.category]?.label ?? b.category}
                          </div>
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-200">
                          Lv.{b.level} · {b.branches} สาขา
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums text-white">
                          {formatExactCurrency(b.valuation)}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-200">
                          {b.lastRevenue > 0 ? formatExactCurrency(b.lastRevenue) : 'รอปิดรอบ'}
                        </td>
                        <td
                          className={`py-2.5 px-3 text-right font-mono tabular-nums font-semibold ${
                            b.lastNetProfit >= 0 ? 'text-emerald-400' : 'text-rose-400'
                          }`}
                        >
                          {b.lastRevenue > 0 ? formatExactCurrency(b.lastNetProfit) : '—'}
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-300">
                          {b.marginPct !== null ? `${b.marginPct.toFixed(1)}%` : '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* SUB-VIEW 2: STOCK EXCHANGE & IPO (FULL EXISTING FUNCTIONALITY PRESERVED) */}
      {section === 'stocks' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="text-xs text-slate-400">
              พอร์ตหุ้นปัจจุบัน:{' '}
              <span className="font-mono tabular-nums font-semibold text-white">
                {formatExactCurrency(balanceSheet.stockValue)}
              </span>{' '}
              · ปันผลคาดการณ์{' '}
              <span className="font-mono tabular-nums text-emerald-400">
                +{formatExactCurrency(snapshot.cashFlow.estDividendInflowPerRound)}/รอบ
              </span>
            </div>
            <button
              type="button"
              onClick={() => setShowIpoForm((v) => !v)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded bg-[#162544] border border-slate-700 hover:border-[#D4AF37] text-xs font-semibold text-[#E5C158] transition-colors"
            >
              <PlusCircle className="w-3.5 h-3.5" />
              จดทะเบียนบริษัท IPO
            </button>
          </div>

          {showIpoForm && (
            <div className="p-4 rounded-lg bg-[#0B1324] border border-[#D4AF37]/40 grid grid-cols-1 md:grid-cols-4 gap-3 items-end">
              <div>
                <label className="text-[11px] text-slate-400">ชื่อบริษัทมหาชน</label>
                <input
                  value={ipoName}
                  onChange={(e) => setIpoName(e.target.value)}
                  placeholder="เช่น สยามโฮลดิ้งส์"
                  className="w-full mt-1 px-3 py-2 text-xs bg-[#070D19] border border-slate-700 rounded text-white"
                />
              </div>
              <div>
                <label className="text-[11px] text-slate-400">สัญลักษณ์หุ้น (3–5 ตัว)</label>
                <input
                  value={ipoSym}
                  onChange={(e) => setIpoSym(e.target.value.toUpperCase().slice(0, 5))}
                  placeholder="SIAM"
                  className="w-full mt-1 px-3 py-2 text-xs font-mono bg-[#070D19] border border-slate-700 rounded text-white"
                />
              </div>
              <div>
                <label className="text-[11px] text-slate-400">หมวดอุตสาหกรรม</label>
                <select
                  value={ipoCat}
                  onChange={(e) => setIpoCat(e.target.value as BusinessCategory)}
                  className="w-full mt-1 px-3 py-2 text-xs bg-[#070D19] border border-slate-700 rounded text-white"
                >
                  {(Object.keys(BUSINESS_CATEGORY_META) as BusinessCategory[]).map((cat) => (
                    <option key={cat} value={cat}>
                      {BUSINESS_CATEGORY_META[cat].label}
                    </option>
                  ))}
                </select>
              </div>
              <button
                type="button"
                onClick={() => {
                  onAction('game:launch_ipo', {
                    companyName: ipoName || `${me.name} โฮลดิ้ง`,
                    symbol: ipoSym || 'TYC',
                    category: ipoCat,
                  });
                  setShowIpoForm(false);
                }}
                className="py-2 text-xs font-bold bg-[#D4AF37] text-[#070D19] rounded hover:bg-[#E5C158]"
              >
                ยื่นจดทะเบียน IPO (฿120K)
              </button>
            </div>
          )}

          <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
            <div className="xl:col-span-8 bg-[#0B1324] border border-slate-800 rounded-lg overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead className="bg-[#070D19] border-b border-slate-800 text-[11px] text-slate-400">
                    <tr>
                      <th className="py-2.5 px-4">บริษัทจดทะเบียน</th>
                      <th className="py-2.5 px-3 text-right">ราคา/หุ้น</th>
                      <th className="py-2.5 px-3 text-right">เปลี่ยนแปลง</th>
                      <th className="py-2.5 px-3 text-right">P/E</th>
                      <th className="py-2.5 px-3 text-right">ปันผล</th>
                      <th className="py-2.5 px-4 text-right">ถือครอง</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/70">
                    {state.stocks.map((comp) => {
                      const pct = comp.prevPrice > 0 ? ((comp.price - comp.prevPrice) / comp.prevPrice) * 100 : 0;
                      const held = me.holdings[comp.id]?.shares || 0;
                      const active = selectedStock?.id === comp.id;
                      return (
                        <tr
                          key={comp.id}
                          onClick={() => setSelectedStockId(comp.id)}
                          className={`cursor-pointer transition-colors ${
                            active ? 'bg-[#152442]' : 'hover:bg-[#101C34]'
                          }`}
                        >
                          <td className="py-2.5 px-4">
                            <div className="font-semibold text-white">
                              {comp.name}{' '}
                              <span className="font-mono text-[11px] text-slate-400">{comp.symbol}</span>
                            </div>
                            <div className="text-[11px] text-slate-400">
                              {BUSINESS_CATEGORY_META[comp.category].label}
                              {comp.majorityOwnerId === me.id ? ' · ผู้ถือหุ้นใหญ่ (+35% ปันผล)' : ''}
                            </div>
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono tabular-nums font-semibold text-white">
                            {formatExactCurrency(comp.price)}
                          </td>
                          <td
                            className={`py-2.5 px-3 text-right font-mono tabular-nums font-semibold ${
                              pct >= 0 ? 'text-emerald-400' : 'text-rose-400'
                            }`}
                          >
                            <span className="inline-flex items-center gap-0.5">
                              {pct >= 0 ? <TrendingUp className="w-3 h-3" /> : <TrendingDown className="w-3 h-3" />}
                              {pct >= 0 ? '+' : ''}
                              {pct.toFixed(1)}%
                            </span>
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-300">
                            {comp.peRatio.toFixed(1)}x
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono tabular-nums text-sky-300">
                            {(comp.dividendYield * 100).toFixed(1)}%
                          </td>
                          <td className="py-2.5 px-4 text-right font-mono tabular-nums text-[#E5C158]">
                            {held > 0 ? held.toLocaleString('th-TH') : '—'}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            {selectedStock && (
              <div className="xl:col-span-4 bg-[#0B1324] border border-slate-800 rounded-lg p-4 space-y-4 h-fit">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="text-base font-bold text-white">{selectedStock.name}</h3>
                    <div className="text-[11px] font-mono text-slate-400">
                      {selectedStock.symbol} · {BUSINESS_CATEGORY_META[selectedStock.category].label}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-lg font-bold font-mono tabular-nums text-white">
                      {formatExactCurrency(selectedStock.price)}
                    </div>
                    <div className="text-[10px] text-slate-400">ต่อหุ้น</div>
                  </div>
                </div>

                <div className="p-2.5 bg-[#070D19] border border-slate-800 rounded">
                  <CompactSparkline
                    history={selectedStock.history}
                    positive={selectedStock.price >= selectedStock.prevPrice}
                  />
                </div>

                <div className="space-y-1.5 text-xs border-y border-slate-800 py-3">
                  <div className="flex justify-between">
                    <span className="text-slate-400">หุ้นที่ถือครอง</span>
                    <span className="font-mono tabular-nums text-white">
                      {(myHolding?.shares ?? 0).toLocaleString('th-TH')}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">ต้นทุนเฉลี่ย</span>
                    <span className="font-mono tabular-nums text-slate-200">
                      {myHolding ? formatExactCurrency(myHolding.avgBuyPrice) : '—'}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">มูลค่าถือครอง</span>
                    <span className="font-mono tabular-nums text-[#E5C158]">
                      {formatExactCurrency((myHolding?.shares ?? 0) * selectedStock.price)}
                    </span>
                  </div>
                </div>

                <div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setShareQty((q) => Math.max(1, q - 10))}
                      className="w-8 h-8 rounded bg-[#152442] text-white font-bold hover:bg-[#1E335C]"
                    >
                      -
                    </button>
                    <input
                      type="number"
                      min={1}
                      max={25000}
                      value={shareQty}
                      onChange={(e) => setShareQty(Math.max(1, Number(e.target.value) || 1))}
                      className="flex-1 h-8 text-center font-mono text-xs bg-[#070D19] border border-slate-700 rounded text-white"
                    />
                    <button
                      type="button"
                      onClick={() => setShareQty((q) => Math.min(25000, q + 10))}
                      className="w-8 h-8 rounded bg-[#152442] text-white font-bold hover:bg-[#1E335C]"
                    >
                      +
                    </button>
                  </div>
                  <div className="flex gap-1.5 mt-2">
                    {[10, 50, 100, 500].map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => setShareQty(preset)}
                        className="flex-1 py-1 text-[11px] font-mono bg-[#0F1B33] text-slate-300 rounded hover:text-white"
                      >
                        {preset}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      onAction('game:trade_stock', {
                        companyId: selectedStock.id,
                        side: 'buy',
                        shares: shareQty,
                      })
                    }
                    className="py-2 rounded bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold"
                  >
                    ซื้อหุ้น
                    <div className="font-mono text-[10px] font-normal opacity-90">
                      -{formatCurrency(orderGross + orderFee)}
                    </div>
                  </button>
                  <button
                    type="button"
                    disabled={!myHolding || myHolding.shares < shareQty}
                    onClick={() =>
                      onAction('game:trade_stock', {
                        companyId: selectedStock.id,
                        side: 'sell',
                        shares: shareQty,
                      })
                    }
                    className="py-2 rounded bg-rose-600 hover:bg-rose-500 disabled:opacity-35 text-white text-xs font-bold"
                  >
                    ขายหุ้น
                    <div className="font-mono text-[10px] font-normal opacity-90">
                      +{formatCurrency(Math.max(0, orderGross - orderFee))}
                    </div>
                  </button>
                </div>
                <p className="text-[11px] text-slate-500 text-center">
                  ค่าธรรมเนียมนายหน้า 1.5% · ตรวจสอบยอดเงินและบันทึกบัญชีโดยเซิร์ฟเวอร์
                </p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* SUB-VIEW 3: CENTRAL BANK, LOANS & CORPORATE INSURANCE (FULL EXISTING FUNCTIONALITY PRESERVED) */}
      {section === 'banking' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="p-4 bg-[#0B1324] border border-slate-800 rounded-lg space-y-3">
              <div>
                <div className="flex items-center gap-1.5 text-xs text-slate-400">
                  <Landmark className="w-3.5 h-3.5 text-[#E5C158]" />
                  เงินฝากออมทรัพย์รับดอกเบี้ย ({(state.economy.interestRate * 55).toFixed(2)}%/รอบ)
                </div>
                <div className="text-xl font-bold font-mono tabular-nums text-emerald-400 mt-1">
                  {formatExactCurrency(me.depositBalance)}
                </div>
              </div>
              <input
                type="number"
                step={50000}
                value={bankAmount}
                onChange={(e) => setBankAmount(Math.max(10000, Number(e.target.value) || 0))}
                className="w-full px-3 py-2 text-xs font-mono bg-[#070D19] border border-slate-700 rounded text-white"
              />
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => onAction('game:bank', { action: 'deposit', amount: bankAmount })}
                  className="py-2 text-xs font-bold bg-[#D4AF37] text-[#070D19] rounded hover:bg-[#E5C158]"
                >
                  ฝากเงิน
                </button>
                <button
                  type="button"
                  onClick={() => onAction('game:bank', { action: 'withdraw', amount: bankAmount })}
                  className="py-2 text-xs font-semibold bg-[#162544] border border-slate-700 text-white rounded hover:border-slate-500"
                >
                  ถอนเงิน
                </button>
              </div>
            </div>

            <div className="p-4 bg-[#0B1324] border border-slate-800 rounded-lg space-y-3">
              <div>
                <div className="text-xs text-slate-400">
                  สินเชื่อธุรกิจ (ดอกเบี้ยนโยบาย {(state.economy.interestRate * 100).toFixed(2)}%)
                </div>
                <div className="text-xl font-bold font-mono tabular-nums text-white mt-1">
                  เครดิต {me.creditScore} / 850
                </div>
              </div>
              <input
                type="number"
                step={50000}
                min={50000}
                max={1500000}
                value={loanAmount}
                onChange={(e) => setLoanAmount(Math.max(50000, Number(e.target.value) || 50000))}
                className="w-full px-3 py-2 text-xs font-mono bg-[#070D19] border border-slate-700 rounded text-white"
              />
              <button
                type="button"
                onClick={() => onAction('game:bank', { action: 'take_loan', amount: loanAmount })}
                className="w-full py-2 text-xs font-bold bg-[#1D4ED8] hover:bg-blue-600 text-white rounded"
              >
                ยื่นกู้ระยะ 8 รอบ ({formatCurrency(loanAmount)})
              </button>
            </div>

            <div className="p-4 bg-[#0B1324] border border-slate-800 rounded-lg flex flex-col justify-between space-y-3">
              <div>
                <div className="flex items-center gap-1.5 text-xs text-slate-400">
                  <ShieldCheck className="w-3.5 h-3.5 text-[#E5C158]" />
                  ประกันภัยความเสี่ยงองค์กร
                </div>
                <div className="text-lg font-bold text-white mt-1">
                  {me.hasInsurance ? 'คุ้มครองแล้ว' : 'ยังไม่ได้ทำประกัน'}
                </div>
                <p className="text-xs text-slate-400 mt-1">
                  คุ้มครองคลังเงินสดจากค่าปรับตรวจสอบและเหตุการณ์ลบจากการ์ดธุรกิจ
                </p>
              </div>
              <button
                type="button"
                disabled={Boolean(me.hasInsurance)}
                onClick={() => onAction('game:bank', { action: 'buy_insurance', amount: 45_000 })}
                className="w-full py-2 text-xs font-semibold bg-[#162544] border border-[#D4AF37]/50 text-[#E5C158] rounded disabled:opacity-40"
              >
                {me.hasInsurance ? 'กรมธรรม์กำลังคุ้มครอง' : 'เปิดกรมธรรม์ (฿45,000)'}
              </button>
            </div>
          </div>

          <div className="bg-[#0B1324] border border-slate-800 rounded-lg overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-800 flex items-center justify-between text-xs">
              <span className="font-semibold text-white">
                สัญญาสินเชื่อที่ค้างชำระ ({me.loans.length}/3)
              </span>
              <span className="font-mono tabular-nums text-rose-400">
                หนี้รวม {formatExactCurrency(balanceSheet.totalLiabilities)}
              </span>
            </div>
            {me.loans.length > 0 ? (
              <div className="divide-y divide-slate-800 text-xs">
                {me.loans.map((l) => (
                  <div key={l.id} className="px-4 py-3 flex flex-wrap items-center justify-between gap-4">
                    <div>
                      <div className="font-semibold text-white font-mono">{l.id}</div>
                      <div className="text-slate-400">
                        เงินต้น {formatCurrency(l.principal)} · ดอกเบี้ย {(l.interestRate * 100).toFixed(1)}% · ผ่อน{' '}
                        {formatExactCurrency(l.paymentPerRound)}/รอบ · เหลือ {l.roundsRemaining} รอบ
                      </div>
                    </div>
                    <div className="flex items-center gap-4">
                      <div className="text-right">
                        <div className="text-slate-400 text-[11px]">ยอดคงเหลือ</div>
                        <div className="font-mono tabular-nums font-bold text-rose-400">
                          {formatExactCurrency(l.remainingBalance)}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          onAction('game:bank', {
                            action: 'repay_loan',
                            loanId: l.id,
                            amount: l.remainingBalance,
                          })
                        }
                        className="px-3 py-1.5 text-xs font-bold bg-emerald-600 hover:bg-emerald-500 text-white rounded"
                      >
                        ปิดยอดหนี้
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="p-5 text-xs text-slate-400">ไม่มีภาระหนี้สินค้างชำระในขณะนี้</div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
