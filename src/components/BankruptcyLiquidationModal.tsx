import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Building2,
  Gavel,
  History,
  Landmark,
  RefreshCw,
  Scale,
  Skull,
  TrendingDown,
  X,
} from 'lucide-react';
import {
  formatCurrency,
  formatExactCurrency,
  getPropertyDevelopmentInvestment,
} from '../shared/gameCatalog.ts';
import { biText } from '../shared/settings.ts';
import type { AppLanguage, MatchState, PlayerState } from '../shared/types.ts';

interface BankruptcyLiquidationModalProps {
  state: MatchState;
  me: PlayerState;
  lang: AppLanguage;
  onAction: (type: string, payload?: Record<string, unknown>) => void;
  onClose: () => void;
}

export const BankruptcyLiquidationModal: React.FC<BankruptcyLiquidationModalProps> = ({
  state,
  me,
  lang,
  onAction,
  onClose,
}) => {
  const [confirmBankrupt, setConfirmBankrupt] = useState(false);
  const [tab, setTab] = useState<'properties' | 'businesses' | 'stocks' | 'history'>('properties');

  const distress = me.financialDistress;
  const ownedProps = useMemo(() => state.tiles.filter((t) => t.ownerId === me.id), [state.tiles, me.id]);
  const ownedBiz = useMemo(() => state.businesses.filter((b) => b.ownerId === me.id), [state.businesses, me.id]);
  const ownedStocks = useMemo(() => {
    return Object.values(me.holdings)
      .filter((h) => h.shares > 0)
      .map((h) => {
        const comp = state.stocks.find((s) => s.id === h.companyId);
        return { holding: h, company: comp };
      })
      .filter((x) => Boolean(x.company));
  }, [me.holdings, state.stocks]);

  const myHistory = useMemo(
    () => (state.liquidationRecords || []).filter((r) => r.playerId === me.id),
    [state.liquidationRecords, me.id]
  );

  const totalDebt = me.loans.reduce((s, l) => s + l.remainingBalance, 0);
  const emergencyNeeded = Math.max(150_000, Math.min(800_000, Math.ceil(((distress?.shortfallAmount || 200_000) + 100_000) / 50_000) * 50_000));

  return (
    <div className="fixed inset-0 z-50 bg-[#050C1B]/92 flex items-center justify-center p-3 md:p-5">
      <div className="w-full max-w-5xl max-h-[92vh] bg-[#0B152B] border-2 border-amber-500/60 rounded-2xl shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-6 py-4 bg-[#081022] border-b border-white/10 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl bg-amber-500/20 border border-amber-400/60 flex items-center justify-center text-amber-400">
              <Scale className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-xl md:text-2xl font-display font-bold text-white">
                {biText(lang, 'ศูนย์ขายทรัพย์สิน ฟื้นฟูสภาพคล่อง และจัดการล้มละลาย', 'Asset Liquidation, Liquidity Rescue & Bankruptcy')}
              </h2>
              <p className="text-sm text-slate-300">
                {biText(
                  lang,
                  'ตรวจสอบมูลค่าทุน มูลค่าตลาด และขายอสังหาฯ กิจการ หรือหุ้นเพื่อกอบกู้กระแสเงินสด',
                  'Inspect book cost, market valuation, and liquidate properties, businesses, or stocks'
                )}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-10 h-10 rounded-xl bg-white/5 hover:bg-white/15 flex items-center justify-center text-white cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Distress Alert & Rescue Actions */}
        <div className="px-6 py-4 bg-[#0E1B36] border-b border-white/10 space-y-3">
          {distress?.active && (
            <div className="p-4 rounded-xl bg-rose-950/80 border border-rose-500/60 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-start gap-3">
                <AlertTriangle className="w-6 h-6 text-rose-400 shrink-0 mt-0.5" />
                <div>
                  <div className="text-base font-bold text-rose-200">
                    {biText(lang, 'เตือนวิกฤตสภาพคล่องทางการเงิน (Financial Distress)', 'Financial Distress Warning!')}
                  </div>
                  <div className="text-sm text-rose-100/90 mt-0.5">
                    {distress.reason} · {biText(lang, 'ต้องแก้ปัญหาภายในรอบที่', 'Resolve by Round')}{' '}
                    <strong className="font-number text-[#F5C84C]">{distress.deadlineRound}</strong>
                  </div>
                </div>
              </div>
              <div className="text-right">
                <div className="text-xs text-rose-300">{biText(lang, 'เงินสดขาดสภาพคล่อง', 'Cash Shortfall')}</div>
                <div className="text-xl font-number font-extrabold text-rose-300">
                  {formatExactCurrency(distress.shortfallAmount)}
                </div>
              </div>
            </div>
          )}

          {/* Cash / Debt / Net Worth KPI + 1-Click Rescue Tools */}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-center">
            <div className="md:col-span-6 grid grid-cols-3 gap-2.5">
              <div className="p-3 rounded-xl bg-[#081124] border border-white/10">
                <div className="text-xs text-slate-400">{biText(lang, 'เงินสดปัจจุบัน', 'Cash')}</div>
                <div className={`text-base font-number font-extrabold ${me.cash < 0 ? 'text-rose-400' : 'text-[#F5C84C]'}`}>
                  {formatCurrency(me.cash)}
                </div>
              </div>
              <div className="p-3 rounded-xl bg-[#081124] border border-white/10">
                <div className="text-xs text-slate-400">{biText(lang, 'หนี้สินรวม', 'Total Debt')}</div>
                <div className="text-base font-number font-extrabold text-amber-300">
                  {formatCurrency(totalDebt)}
                </div>
              </div>
              <div className="p-3 rounded-xl bg-[#081124] border border-white/10">
                <div className="text-xs text-slate-400">{biText(lang, 'ทรัพย์สินสุทธิ', 'Net Worth')}</div>
                <div className="text-base font-number font-extrabold text-white">
                  {formatCurrency(me.netWorth)}
                </div>
              </div>
            </div>

            <div className="md:col-span-6 flex flex-wrap justify-end gap-2">
              <button
                onClick={() =>
                  onAction('game:bank', {
                    action: 'take_loan',
                    amount: emergencyNeeded,
                    loanType: 'emergency',
                  })
                }
                className="px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-[#071020] text-sm font-extrabold flex items-center gap-1.5 cursor-pointer"
              >
                <Landmark className="w-4 h-4" />
                {biText(lang, `สินเชื่อฉุกเฉิน (${formatCurrency(emergencyNeeded)})`, `Emergency Loan (${formatCurrency(emergencyNeeded)})`)}
              </button>
              {me.loans.length > 0 && (
                <button
                  onClick={() => onAction('game:bank', { action: 'refinance_debt' })}
                  className="px-4 py-2.5 rounded-xl bg-[#1D4ED8] hover:bg-blue-500 text-white text-sm font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  <RefreshCw className="w-4 h-4" />
                  {biText(lang, 'ปรับโครงสร้างหนี้', 'Refinance Debt')}
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Sub-Tabs */}
        <div className="px-6 pt-3 pb-2 border-b border-white/10 bg-[#0B152B] flex flex-wrap gap-2">
          {([
            { id: 'properties', th: `อสังหาริมทรัพย์ (${ownedProps.length})`, en: `Properties (${ownedProps.length})` },
            { id: 'businesses', th: `กิจการ (${ownedBiz.length})`, en: `Businesses (${ownedBiz.length})` },
            { id: 'stocks', th: `พอร์ตหุ้น (${ownedStocks.length})`, en: `Stocks (${ownedStocks.length})` },
            { id: 'history', th: `ประวัติการขาย (${myHistory.length})`, en: `History (${myHistory.length})` },
          ] as const).map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`px-4 py-2 rounded-xl text-sm font-bold cursor-pointer ${
                tab === t.id ? 'bg-[#D4AF37] text-[#071020]' : 'bg-white/5 text-slate-200 hover:bg-white/10'
              }`}
            >
              {lang === 'en' ? t.en : t.th}
            </button>
          ))}
        </div>

        {/* Content List */}
        <div className="flex-1 overflow-y-auto p-6 space-y-3">
          {tab === 'properties' && (
            <>
              {ownedProps.length === 0 ? (
                <div className="p-8 rounded-xl bg-[#0F1E3C] text-center text-sm text-slate-400">
                  {biText(lang, 'คุณไม่มีอสังหาริมทรัพย์ที่ถือครองอยู่ในขณะนี้', 'You do not currently own any properties.')}
                </div>
              ) : (
                ownedProps.map((tile) => {
                  const devInvest = getPropertyDevelopmentInvestment(tile);
                  const mortgageBal = tile.isMortgaged ? Math.round(tile.purchasePrice * 0.65) : 0;
                  const marketNet = Math.max(0, Math.round(tile.marketValue * 0.92) - mortgageBal);
                  const quickNet = Math.max(0, Math.round(tile.marketValue * 0.72) - mortgageBal);
                  const pnl = marketNet - (tile.purchasePrice + devInvest);
                  return (
                    <div
                      key={tile.index}
                      className="p-4 rounded-xl bg-[#0F1D3A] border border-white/10 space-y-3"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <div className="text-base font-bold text-white flex items-center gap-2">
                            <Building2 className="w-4 h-4 text-[#F5C84C]" />
                            #{String(tile.index).padStart(2, '0')} {tile.name} (Lv.{tile.developmentLevel})
                          </div>
                          <div className="text-xs text-slate-300 mt-0.5 flex flex-wrap gap-3 font-number">
                            <span>ราคาซื้อ: {formatCurrency(tile.purchasePrice)}</span>
                            <span>ทุนก่อสร้าง: {formatCurrency(devInvest)}</span>
                            <span className="text-[#F5C84C]">มูลค่าตลาด: {formatCurrency(tile.marketValue)}</span>
                            <span>ภาระจำนอง: {formatCurrency(mortgageBal)}</span>
                            <span className={pnl >= 0 ? 'text-emerald-400' : 'text-rose-400'}>
                              กำไร/ขาดทุนสุทธิ: {pnl >= 0 ? '+' : ''}{formatCurrency(pnl)}
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="flex flex-wrap gap-2 pt-2 border-t border-white/10">
                        <button
                          onClick={() =>
                            onAction('game:liquidate_asset', { method: 'market_sale', tileIndex: tile.index })
                          }
                          className="px-3.5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-[#071020] text-sm font-bold cursor-pointer"
                        >
                          {biText(lang, `ขายตามราคาตลาด (${formatCurrency(marketNet)})`, `Market Sale (${formatCurrency(marketNet)})`)}
                        </button>
                        <button
                          onClick={() =>
                            onAction('game:liquidate_asset', { method: 'quick_sale', tileIndex: tile.index })
                          }
                          className="px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-[#071020] text-sm font-bold cursor-pointer"
                        >
                          {biText(lang, `ขายด่วนรับเงินทันที (${formatCurrency(quickNet)})`, `Quick Sale (${formatCurrency(quickNet)})`)}
                        </button>
                        <button
                          onClick={() =>
                            onAction('game:liquidate_asset', { method: 'auction', tileIndex: tile.index })
                          }
                          className="px-3.5 py-2 rounded-xl bg-[#16284C] hover:bg-[#1E3666] border border-[#D4AF37]/50 text-[#F5C84C] text-sm font-bold flex items-center gap-1.5 cursor-pointer"
                        >
                          <Gavel className="w-4 h-4" />
                          {biText(lang, 'เปิดประมูล', 'Auction')}
                        </button>
                        <button
                          onClick={() =>
                            onAction('game:liquidate_asset', { method: 'mortgage', tileIndex: tile.index })
                          }
                          className="px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white text-sm font-bold cursor-pointer"
                        >
                          {tile.isMortgaged
                            ? biText(lang, 'ไถ่ถอนจำนอง', 'Redeem Mortgage')
                            : biText(lang, 'จำนองรับเงินสด', 'Mortgage')}
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </>
          )}

          {tab === 'businesses' && (
            <>
              {ownedBiz.length === 0 ? (
                <div className="p-8 rounded-xl bg-[#0F1E3C] text-center text-sm text-slate-400">
                  {biText(lang, 'คุณยังไม่ได้เปิดกิจการใด ๆ', 'You have no operating businesses.')}
                </div>
              ) : (
                ownedBiz.map((biz) => {
                  const estSale = Math.round((150_000 * biz.level + biz.employees * 14_000) * 0.8);
                  return (
                    <div key={biz.id} className="p-4 rounded-xl bg-[#0F1D3A] border border-white/10 flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <div className="text-base font-bold text-white">
                          {biz.name} (Lv.{biz.level})
                        </div>
                        <div className="text-xs text-slate-300 font-number">
                          พนักงาน {biz.employees} คน · กำไรรอบล่าสุด {formatCurrency(biz.lastReport.netProfit)}
                        </div>
                      </div>
                      <button
                        onClick={() => onAction('game:liquidate_asset', { method: 'business_sale', businessId: biz.id })}
                        className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-[#071020] text-sm font-bold cursor-pointer"
                      >
                        {biText(lang, `ขายกิจการ (~${formatCurrency(estSale)})`, `Sell Business (~${formatCurrency(estSale)})`)}
                      </button>
                    </div>
                  );
                })
              )}
            </>
          )}

          {tab === 'stocks' && (
            <>
              {ownedStocks.length === 0 ? (
                <div className="p-8 rounded-xl bg-[#0F1E3C] text-center text-sm text-slate-400">
                  {biText(lang, 'คุณไม่มีหุ้นในพอร์ตลงทุน', 'No stock holdings to liquidate.')}
                </div>
              ) : (
                ownedStocks.map(({ holding, company }) => {
                  if (!company) return null;
                  const val = Math.round(holding.shares * company.price);
                  const cost = Math.round(holding.shares * holding.avgBuyPrice);
                  const pnl = val - cost;
                  return (
                    <div key={company.id} className="p-4 rounded-xl bg-[#0F1D3A] border border-white/10 flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <div className="text-base font-bold text-white">
                          {company.symbol} · {company.name}
                        </div>
                        <div className="text-xs text-slate-300 font-number flex gap-3">
                          <span>จำนวน {holding.shares.toLocaleString('th-TH')} หุ้น</span>
                          <span>มูลค่าปัจจุบัน {formatCurrency(val)}</span>
                          <span className={pnl >= 0 ? 'text-emerald-400' : 'text-rose-400'}>
                            P&L: {pnl >= 0 ? '+' : ''}{formatCurrency(pnl)}
                          </span>
                        </div>
                      </div>
                      <button
                        onClick={() => onAction('game:liquidate_asset', { method: 'stock_sale', companyId: company.id })}
                        className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-[#071020] text-sm font-bold cursor-pointer"
                      >
                        {biText(lang, `ขายหุ้นทั้งหมด (${formatCurrency(val)})`, `Liquidate All (${formatCurrency(val)})`)}
                      </button>
                    </div>
                  );
                })
              )}
            </>
          )}

          {tab === 'history' && (
            <div className="space-y-2.5">
              {myHistory.length === 0 ? (
                <div className="p-8 rounded-xl bg-[#0F1E3C] text-center text-sm text-slate-400 flex flex-col items-center gap-2">
                  <History className="w-6 h-6 text-slate-500" />
                  {biText(lang, 'ยังไม่มีประวัติการขายทรัพย์สินในแมตช์นี้', 'No asset liquidations recorded in this match.')}
                </div>
              ) : (
                myHistory.map((rec) => (
                  <div key={rec.id} className="p-3.5 rounded-xl bg-[#0F1D3A] border border-white/10 flex flex-wrap items-center justify-between gap-2 text-sm">
                    <div>
                      <div className="font-bold text-white">
                        R{rec.round} · {rec.assetName} ({rec.method})
                      </div>
                      <div className="text-xs text-slate-400 font-number">
                        มูลค่าตลาด {formatCurrency(rec.marketValuation)} · ราคาขาย {formatCurrency(rec.salePrice)}
                      </div>
                    </div>
                    <div className="text-right font-number">
                      <div className="font-bold text-emerald-400">+{formatExactCurrency(rec.netProceeds)}</div>
                      <div className={`text-xs ${rec.profitLoss >= 0 ? 'text-emerald-300' : 'text-rose-400'}`}>
                        P&L {rec.profitLoss >= 0 ? '+' : ''}{formatCurrency(rec.profitLoss)}
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}
        </div>

        {/* Footer: Declare Bankruptcy */}
        <div className="px-6 py-4 bg-[#081022] border-t border-white/10 flex flex-wrap items-center justify-between gap-3">
          <div className="text-xs text-slate-400 flex items-center gap-2">
            <TrendingDown className="w-4 h-4 text-rose-400" />
            {biText(
              lang,
              `กติกาล้มละลายของห้อง: ${state.rules.bankruptcyRule || 'transfer_to_auction'}`,
              `Room Bankruptcy Rule: ${state.rules.bankruptcyRule || 'transfer_to_auction'}`
            )}
          </div>

          <div className="flex items-center gap-2">
            {!confirmBankrupt ? (
              <button
                onClick={() => setConfirmBankrupt(true)}
                className="px-4 py-2 rounded-xl bg-rose-950/90 hover:bg-rose-900 border border-rose-500/60 text-rose-200 text-sm font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <Skull className="w-4 h-4" />
                {biText(lang, 'ประกาศล้มละลาย', 'Declare Bankruptcy')}
              </button>
            ) : (
              <div className="flex items-center gap-2">
                <span className="text-sm font-bold text-rose-300">
                  {biText(lang, 'ยืนยันประกาศล้มละลาย?', 'Confirm bankruptcy?')}
                </span>
                <button
                  onClick={() => {
                    onAction('game:declare_bankruptcy');
                    setConfirmBankrupt(false);
                    onClose();
                  }}
                  className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-sm font-extrabold cursor-pointer"
                >
                  {biText(lang, 'ยืนยันทันที', 'Confirm Now')}
                </button>
                <button
                  onClick={() => setConfirmBankrupt(false)}
                  className="px-3 py-2 rounded-xl bg-white/10 text-slate-200 text-sm font-bold cursor-pointer"
                >
                  {biText(lang, 'ยกเลิก', 'Cancel')}
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
