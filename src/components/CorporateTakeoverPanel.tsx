import React, { useMemo, useState } from 'react';
import {
  Briefcase,
  Building2,
  Crown,
  Gavel,
  Handshake,
  History,
  Landmark,
  Shield,
  Swords,
  TrendingUp,
} from 'lucide-react';
import {
  getClientControlTier,
  getClientShareholdingPct,
  getClientTakeoverThresholds,
} from '../shared/analyticsEngine.ts';
import { MEGA_CITY_DISTRICTS } from '../shared/gameCatalog.ts';
import { biText } from '../shared/settings.ts';
import type {
  AppLanguage,
  ControlTier,
  CorporateEntity,
  CorporateStrategy,
  MatchState,
  PlayerState,
} from '../shared/types.ts';
import {
  ActionButton,
  EmptyStateCard,
  ExecutiveSectionHeader,
  FinancialMetricCard,
  formatCompactTHB,
  formatTHB,
  SegmentedNavTabs,
} from './ui/DesignSystem.tsx';

interface CorporateTakeoverPanelProps {
  state: MatchState;
  me: PlayerState;
  lang: AppLanguage;
  initialCompanyId?: string | null;
  onAction: (type: string, payload?: Record<string, unknown>) => void;
  onFocusTile: (tileIndex: number) => void;
}

type TakeoverTab = 'targets' | 'friendly' | 'hostile' | 'lbo_auction' | 'manage' | 'history';

const CONTROL_TIER_LABELS: Record<ControlTier, { th: string; en: string; cls: string }> = {
  none: { th: 'ไม่มีหุ้น', en: 'No Stake', cls: 'text-slate-400' },
  minority: { th: 'ผู้ถือหุ้นส่วนน้อย (<25%)', en: 'Minority (<25%)', cls: 'text-slate-300' },
  significant: { th: 'ผู้ถือหุ้นสำคัญ (25–49%)', en: 'Significant (25–49%)', cls: 'text-sky-400' },
  controlling: { th: 'อำนาจควบคุม (50–74%)', en: 'Controlling (50–74%)', cls: 'text-[#F5C84C]' },
  strong_controlling: { th: 'ควบคุมเด็ดขาด (75–99%)', en: 'Strong Control (75–99%)', cls: 'text-emerald-400' },
  full_ownership: { th: 'เจ้าของ 100%', en: 'Full Ownership (100%)', cls: 'text-emerald-300' },
};

const STRATEGY_OPTIONS: { id: CorporateStrategy; th: string; en: string }[] = [
  { id: 'balanced', th: 'สมดุล (Balanced)', en: 'Balanced' },
  { id: 'aggressive_growth', th: 'เร่งขยายตลาด (+รายได้)', en: 'Aggressive Growth' },
  { id: 'cost_optimization', th: 'ลดต้นทุน (-รายจ่าย)', en: 'Cost Optimization' },
  { id: 'premium_brand', th: 'พรีเมียมแบรนด์', en: 'Premium Brand' },
  { id: 'dividend_focus', th: 'เน้นจ่ายปันผลผู้ถือหุ้น', en: 'Dividend Focus' },
];

export const CorporateTakeoverPanel: React.FC<CorporateTakeoverPanelProps> = ({
  state,
  me,
  lang,
  initialCompanyId = null,
  onAction,
  onFocusTile,
}) => {
  const corporations = state.corporations || [];
  const offers = state.takeoverOffers || [];
  const takeoverHistory = state.takeoverHistory || [];
  const activeAuction = state.activeTakeoverAuction || null;
  const thresholds = useMemo(() => getClientTakeoverThresholds(state), [state]);

  const [tab, setTab] = useState<TakeoverTab>('targets');
  const [selectedCorpId, setSelectedCorpId] = useState<string>(
    initialCompanyId || corporations.find((c) => c.ownerId !== me.id)?.id || corporations[0]?.id || ''
  );

  // Friendly offer controls
  const [friendlyPrice, setFriendlyPrice] = useState<number>(0);
  const [friendlyLboPct, setFriendlyLboPct] = useState<number>(0);
  const [friendlyMsg, setFriendlyMsg] = useState<string>('');
  const [counterDrafts, setCounterDrafts] = useState<Record<string, number>>({});

  // Hostile takeover controls
  const [shareQty, setShareQty] = useState<number>(1_000);
  const [allowHostileTender, setAllowHostileTender] = useState<boolean>(true);

  // LBO & Competitive Auction controls
  const [lboOfferPrice, setLboOfferPrice] = useState<number>(0);
  const [lboLeveragePct, setLboLeveragePct] = useState<number>(50);
  const [auctionBidAmt, setAuctionBidAmt] = useState<number>(0);
  const [auctionLboLoan, setAuctionLboLoan] = useState<number>(0);

  // Post-Acquisition Management controls
  const [renameDraft, setRenameDraft] = useState<string>('');
  const [managerDraft, setManagerDraft] = useState<string>('');
  const [mergeTargetId, setMergeTargetId] = useState<string>('');

  const selectedCorp: CorporateEntity | null = useMemo(() => {
    if (!corporations.length) return null;
    return corporations.find((c) => c.id === selectedCorpId) || corporations[0];
  }, [corporations, selectedCorpId]);

  const myControlledCorps = useMemo(
    () =>
      corporations.filter(
        (c) => c.ownerId === me.id && getClientShareholdingPct(c, me.id) >= thresholds.controlMinPct
      ),
    [corporations, me.id, thresholds.controlMinPct]
  );

  const pendingForMe = useMemo(
    () =>
      offers.filter(
        (o) =>
          (o.status === 'pending' && o.sellerId === me.id) ||
          (o.status === 'countered' && o.buyerId === me.id)
      ),
    [offers, me.id]
  );

  const selectCompany = (corp: CorporateEntity) => {
    setSelectedCorpId(corp.id);
    setFriendlyPrice(Math.round(corp.valuation * 1.12));
    setLboOfferPrice(Math.round(corp.valuation * 1.25));
    setRenameDraft(corp.name);
    setManagerDraft(corp.appointedManager);
  };

  // Live LBO preview metrics
  const lboPreview = useMemo(() => {
    if (!selectedCorp) return null;
    const price = lboOfferPrice > 0 ? lboOfferPrice : Math.round(selectedCorp.valuation * 1.25);
    const ratio = Math.min(thresholds.maxLboLeverageRatio, Math.max(0.1, lboLeveragePct / 100));
    const loanAmt = Math.round(price * ratio);
    const cashReq = price - loanAmt;
    const rate = Math.max(0.05, Math.min(0.22, state.economy.interestRate + thresholds.lboInterestSpread));
    const totalRepayable = Math.round(loanAmt * (1 + rate * (thresholds.lboTermRounds / 4)));
    const paymentPerRound = Math.ceil(totalRepayable / thresholds.lboTermRounds);
    const netAfterDebt = selectedCorp.netProfit - paymentPerRound;
    const risk =
      ratio >= 0.6 || paymentPerRound > selectedCorp.cashFlow * 0.9
        ? 'critical'
        : ratio >= 0.45
          ? 'high'
          : ratio >= 0.25
            ? 'moderate'
            : 'low';
    return { price, loanAmt, cashReq, rate, totalRepayable, paymentPerRound, netAfterDebt, risk };
  }, [selectedCorp, lboOfferPrice, lboLeveragePct, thresholds, state.economy.interestRate]);

  const ownerOf = (id: string | null) => state.players.find((p) => p.id === id);

  const navItems = [
    { id: 'targets' as const, label: biText(lang, 'วิเคราะห์บริษัทเป้าหมาย', 'Target Analysis'), icon: Building2, count: corporations.length },
    { id: 'friendly' as const, label: biText(lang, 'เจรจาซื้อกิจการ', 'Friendly Offers'), icon: Handshake, count: pendingForMe.length },
    { id: 'hostile' as const, label: biText(lang, 'เทกโอเวอร์หุ้น & ป้องกัน', 'Hostile & Shares'), icon: Swords },
    { id: 'lbo_auction' as const, label: biText(lang, 'LBO & ประมูลแข่ง', 'LBO & Bidding'), icon: Gavel, count: activeAuction ? 1 : 0 },
    { id: 'manage' as const, label: biText(lang, 'บริหารหลังเข้าซื้อ', 'Post-Acquisition'), icon: Briefcase, count: myControlledCorps.length },
    { id: 'history' as const, label: biText(lang, 'ประวัติควบรวม', 'M&A History'), icon: History, count: takeoverHistory.length },
  ];

  return (
    <div className="h-full flex flex-col bg-[#070E1B] text-slate-100 overflow-hidden">
      <div className="px-5 py-3.5 bg-[#0B1528] border-b border-slate-800 space-y-3">
        <ExecutiveSectionHeader
          title={biText(lang, 'ศูนย์ควบรวมและซื้อกิจการองค์กร (Corporate Takeover)', 'Corporate Takeover & M&A Center')}
          subtitle={biText(
            lang,
            `เกณฑ์อำนาจควบคุม: สำคัญ ${thresholds.significantMinPct}% · ควบคุม ${thresholds.controlMinPct}% · เด็ดขาด ${thresholds.strongControlMinPct}% · เต็มรูปแบบ ${thresholds.fullOwnershipPct}%`,
            `Control Thresholds: Significant ${thresholds.significantMinPct}% · Control ${thresholds.controlMinPct}% · Strong ${thresholds.strongControlMinPct}% · Full ${thresholds.fullOwnershipPct}%`
          )}
          rightSlot={
            <div className="text-right">
              <div className="text-xs text-slate-400">{biText(lang, 'เงินสดพร้อมลงทุน', 'Available Capital')}</div>
              <div className="font-number text-lg text-[#F5C84C]">{formatTHB(me.cash)}</div>
            </div>
          }
        />
        <SegmentedNavTabs items={navItems} activeId={tab} onChange={setTab} />
      </div>

      <div className="flex-1 overflow-y-auto p-5 space-y-5">
        {corporations.length === 0 ? (
          <EmptyStateCard
            icon={Building2}
            title={biText(lang, 'ยังไม่มีบริษัทจดทะเบียนในมหานคร', 'No Active Corporations Yet')}
            description={biText(
              lang,
              'เมื่อผู้เล่นหรือคู่แข่งเปิดกิจการบนโฉนดที่ดิน บริษัทจะปรากฏที่นี่โดยอัตโนมัติพร้อมโครงสร้างผู้ถือหุ้นและการประเมินมูลค่า',
              'Once you or competitors establish businesses on land deeds, corporations appear here automatically with live share registers and M&A valuations.'
            )}
          />
        ) : (
          <>
            {/* Shared Target Company Selector Grid */}
            {tab !== 'history' && (
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
                {corporations.map((corp) => {
                  const owner = ownerOf(corp.ownerId);
                  const myPct = getClientShareholdingPct(corp, me.id);
                  const isMine = corp.ownerId === me.id;
                  const shielded = state.round < corp.defenseShieldUntilRound;
                  const onCooldown = state.round < corp.takeoverCooldownUntilRound;
                  const dist = MEGA_CITY_DISTRICTS[corp.cityDistrict];
                  const active = selectedCorp?.id === corp.id;

                  return (
                    <button
                      key={corp.id}
                      onClick={() => selectCompany(corp)}
                      className={`p-3.5 rounded-xl border text-left transition cursor-pointer ${
                        active
                          ? 'bg-[#142547] border-[#F5C84C]'
                          : 'bg-[#0B1528] border-slate-700/80 hover:border-slate-500'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="font-heading text-base font-bold text-white truncate flex items-center gap-2">
                            <span
                              className="w-2.5 h-2.5 rounded-sm shrink-0"
                              style={{ backgroundColor: owner?.color || '#D4AF37' }}
                            />
                            <span className="truncate">{corp.name}</span>
                          </div>
                          <div className="text-xs text-slate-400 mt-0.5">
                            {biText(lang, dist.nameTh, dist.nameEn)} · #{corp.tileIndex} · {owner?.name || '—'}
                          </div>
                        </div>
                        <div className="text-right shrink-0">
                          <div className="font-number text-sm text-[#F5C84C]">{formatCompactTHB(corp.valuation)}</div>
                          <div className="text-xs text-slate-400">
                            {biText(lang, `ถือ ${myPct}%`, `${myPct}% held`)}
                          </div>
                        </div>
                      </div>
                      <div className="mt-2.5 pt-2 border-t border-slate-800 flex items-center justify-between text-xs">
                        <span className={corp.netProfit >= 0 ? 'text-emerald-400 font-number' : 'text-rose-400 font-number'}>
                          {biText(lang, 'กำไร/รอบ', 'Profit')}: {formatCompactTHB(corp.netProfit)}
                        </span>
                        <span className="text-slate-300 font-semibold">
                          {isMine
                            ? biText(lang, 'บริษัทของคุณ', 'Controlled')
                            : shielded
                              ? biText(lang, `โล่ป้องกัน R${corp.defenseShieldUntilRound}`, `Shielded R${corp.defenseShieldUntilRound}`)
                              : onCooldown
                                ? biText(lang, `คูลดาวน์ R${corp.takeoverCooldownUntilRound}`, `Cooldown R${corp.takeoverCooldownUntilRound}`)
                                : biText(lang, 'พร้อมเข้าซื้อ', 'Eligible Target')}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}

            {/* TAB 1: TARGET COMPANY SELECTION & VALUATION */}
            {tab === 'targets' && selectedCorp && (
              <div className="space-y-4">
                <div className="rounded-xl bg-[#0B1528] border border-slate-700/80 p-5 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <div className="text-sm text-[#F5C84C] font-semibold">
                        {biText(
                          lang,
                          MEGA_CITY_DISTRICTS[selectedCorp.cityDistrict].nameTh,
                          MEGA_CITY_DISTRICTS[selectedCorp.cityDistrict].nameEn
                        )}{' '}
                        · {biText(lang, `ผู้ควบคุม: ${ownerOf(selectedCorp.ownerId)?.name || '—'}`, `Owner: ${ownerOf(selectedCorp.ownerId)?.name || '—'}`)}
                      </div>
                      <h3 className="font-display text-2xl font-bold text-white">{selectedCorp.name}</h3>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <ActionButton variant="secondary" size="sm" onClick={() => onFocusTile(selectedCorp.tileIndex)}>
                        {biText(lang, 'โฟกัสบนแผนที่ 3D', 'Focus on 3D Map')}
                      </ActionButton>
                      {selectedCorp.ownerId !== me.id ? (
                        <>
                          <ActionButton
                            variant="primary"
                            size="sm"
                            onClick={() => {
                              setFriendlyPrice(Math.round(selectedCorp.valuation * 1.12));
                              setTab('friendly');
                            }}
                          >
                            {biText(lang, 'ยื่นข้อเสนอซื้อ', 'Friendly Offer')}
                          </ActionButton>
                          <ActionButton variant="danger" size="sm" onClick={() => setTab('hostile')}>
                            {biText(lang, 'Hostile Takeover', 'Hostile Takeover')}
                          </ActionButton>
                        </>
                      ) : (
                        <ActionButton variant="success" size="sm" onClick={() => setTab('manage')}>
                          {biText(lang, 'บริหารองค์กรนี้', 'Manage Company')}
                        </ActionButton>
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                    <FinancialMetricCard
                      label={biText(lang, 'มูลค่ายุติธรรม (Fair Value)', 'Fair Valuation')}
                      value={formatTHB(selectedCorp.valuation)}
                      sublabel={`${formatTHB(selectedCorp.sharePrice)} / ${biText(lang, 'หุ้น', 'share')}`}
                      tone="gold"
                      compact
                    />
                    <FinancialMetricCard
                      label={biText(lang, 'สินทรัพย์ / หนี้สิน', 'Assets / Liabilities')}
                      value={formatCompactTHB(selectedCorp.totalAssets)}
                      sublabel={`${biText(lang, 'หนี้สิน', 'Debt')}: ${formatCompactTHB(selectedCorp.liabilities)}`}
                      tone="info"
                      compact
                    />
                    <FinancialMetricCard
                      label={biText(lang, 'รายได้ / ต้นทุนต่อรอบ', 'Revenue / Expenses')}
                      value={formatCompactTHB(selectedCorp.revenue)}
                      sublabel={`${biText(lang, 'รายจ่าย', 'OpEx')}: ${formatCompactTHB(selectedCorp.operatingExpenses)}`}
                      compact
                    />
                    <FinancialMetricCard
                      label={biText(lang, 'กำไรสุทธิ / กระแสเงินสด', 'Net Profit / Cash Flow')}
                      value={formatCompactTHB(selectedCorp.netProfit)}
                      sublabel={`${biText(lang, 'กระแสเงินสด', 'CF')}: ${formatCompactTHB(selectedCorp.cashFlow)} · ${biText(lang, 'ส่วนแบ่งตลาด', 'Share')} ${selectedCorp.marketShare}%`}
                      tone={selectedCorp.netProfit >= 0 ? 'positive' : 'negative'}
                      compact
                    />
                  </div>

                  {/* Shareholder Register Snapshot */}
                  <div className="pt-2 border-t border-slate-800">
                    <h4 className="font-heading text-base font-bold text-slate-100 mb-2.5">
                      {biText(lang, 'โครงสร้างผู้ถือหุ้นและสิทธิออกเสียง', 'Shareholder Structure & Voting Rights')}
                    </h4>
                    <div className="overflow-x-auto">
                      <table className="w-full text-sm">
                        <thead>
                          <tr className="border-b border-slate-800 text-slate-400 text-left">
                            <th className="py-2 pr-3">{biText(lang, 'ผู้ถือหุ้น', 'Shareholder')}</th>
                            <th className="py-2 px-3 text-right">{biText(lang, 'จำนวนหุ้น', 'Shares')}</th>
                            <th className="py-2 px-3 text-right">{biText(lang, 'สัดส่วน (%)', 'Stake %')}</th>
                            <th className="py-2 pl-3">{biText(lang, 'ระดับอำนาจควบคุม', 'Control Tier')}</th>
                          </tr>
                        </thead>
                        <tbody>
                          {Object.entries(selectedCorp.shareholders)
                            .filter(([, sh]) => sh > 0)
                            .sort((a, b) => b[1] - a[1])
                            .map(([pid, shares]) => {
                              const holder = ownerOf(pid);
                              const pct = getClientShareholdingPct(selectedCorp, pid);
                              const tier = getClientControlTier(pct, thresholds);
                              const meta = CONTROL_TIER_LABELS[tier];
                              return (
                                <tr key={pid} className="border-b border-slate-800/60">
                                  <td className="py-2 pr-3 font-semibold text-white">
                                    {holder?.name || pid} {pid === me.id ? biText(lang, '(คุณ)', '(You)') : ''}
                                  </td>
                                  <td className="py-2 px-3 text-right font-number text-slate-200">
                                    {shares.toLocaleString('th-TH')}
                                  </td>
                                  <td className="py-2 px-3 text-right font-number text-[#F5C84C]">{pct.toFixed(1)}%</td>
                                  <td className={`py-2 pl-3 font-semibold ${meta.cls}`}>
                                    {lang === 'en' ? meta.en : meta.th}
                                  </td>
                                </tr>
                              );
                            })}
                          <tr className="text-slate-400">
                            <td className="py-2 pr-3">{biText(lang, 'หุ้นหมุนเวียนในตลาดเปิด (Free Float)', 'Open Market Free Float')}</td>
                            <td className="py-2 px-3 text-right font-number">
                              {selectedCorp.availableMarketShares.toLocaleString('th-TH')}
                            </td>
                            <td className="py-2 px-3 text-right font-number">
                              {((selectedCorp.availableMarketShares / Math.max(1, selectedCorp.totalShares)) * 100).toFixed(1)}%
                            </td>
                            <td className="py-2 pl-3">{biText(lang, 'ซื้อได้ทันทีในตลาด', 'Open for purchase')}</td>
                          </tr>
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* TAB 2: FRIENDLY ACQUISITION & NEGOTIATION */}
            {tab === 'friendly' && selectedCorp && (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                <div className="lg:col-span-5 rounded-xl bg-[#0B1528] border border-slate-700/80 p-5 space-y-4">
                  <h3 className="font-heading text-lg font-bold text-[#F5C84C] flex items-center gap-2">
                    <Handshake className="w-5 h-5" />
                    {biText(lang, 'ยื่นข้อเสนอซื้อกิจการอย่างเป็นมิตร', 'Submit Friendly Acquisition Offer')}
                  </h3>
                  {selectedCorp.ownerId === me.id ? (
                    <p className="text-sm text-slate-400">
                      {biText(lang, 'เลือกบริษัทของคู่แข่งด้านบนเพื่อยื่นข้อเสนอซื้อกิจการ', 'Select a rival corporation above to submit an acquisition offer.')}
                    </p>
                  ) : (
                    <>
                      <div className="text-sm text-slate-300">
                        {biText(lang, 'เป้าหมาย', 'Target')}: <strong className="text-white">{selectedCorp.name}</strong> ·{' '}
                        {biText(lang, 'มูลค่ายุติธรรม', 'Fair Value')}:{' '}
                        <span className="font-number text-[#F5C84C]">{formatTHB(selectedCorp.valuation)}</span>
                      </div>
                      <div className="space-y-1.5">
                        <label className="text-sm font-semibold text-slate-300 block">
                          {biText(lang, 'ราคาเสนอซื้อ (บาท)', 'Proposed Acquisition Price (THB)')}
                        </label>
                        <input
                          type="number"
                          step={25_000}
                          value={friendlyPrice || Math.round(selectedCorp.valuation * 1.12)}
                          onChange={(e) => setFriendlyPrice(Math.max(0, Number(e.target.value) || 0))}
                          className="w-full px-3.5 py-2.5 rounded-lg bg-[#070E1B] border border-slate-700 text-base font-number text-white"
                        />
                        <div className="flex gap-2 pt-1">
                          {[1.0, 1.12, 1.25].map((mult) => (
                            <button
                              key={mult}
                              onClick={() => setFriendlyPrice(Math.round(selectedCorp.valuation * mult))}
                              className="px-2.5 py-1 rounded bg-[#142547] hover:bg-[#1D3461] text-xs font-semibold text-slate-200 cursor-pointer"
                            >
                              {Math.round(mult * 100)}% ({formatCompactTHB(selectedCorp.valuation * mult)})
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="space-y-1.5">
                        <div className="flex justify-between text-sm">
                          <span className="text-slate-300">{biText(lang, 'สัดส่วนสินเชื่อร่วม (LBO Financing)', 'Optional Acquisition Loan')}</span>
                          <span className="font-number text-sky-400">{friendlyLboPct}%</span>
                        </div>
                        <input
                          type="range"
                          min={0}
                          max={Math.round(thresholds.maxLboLeverageRatio * 100)}
                          step={5}
                          value={friendlyLboPct}
                          onChange={(e) => setFriendlyLboPct(Number(e.target.value))}
                          className="w-full accent-[#F5C84C]"
                        />
                      </div>

                      <div className="space-y-1.5">
                        <label className="text-sm font-semibold text-slate-300 block">
                          {biText(lang, 'ข้อความเจรจาถึงเจ้าของกิจการ', 'Negotiation Note')}
                        </label>
                        <input
                          type="text"
                          value={friendlyMsg}
                          onChange={(e) => setFriendlyMsg(e.target.value)}
                          placeholder={biText(lang, 'เช่น เสนอราคาพรีเมียมพร้อมปิดดีลทันที', 'e.g., Premium valuation with immediate close')}
                          className="w-full px-3.5 py-2 rounded-lg bg-[#070E1B] border border-slate-700 text-sm text-white"
                        />
                      </div>

                      <ActionButton
                        variant="primary"
                        className="w-full"
                        onClick={() =>
                          onAction('game:takeover_friendly_offer', {
                            companyId: selectedCorp.id,
                            offeredPrice: friendlyPrice || Math.round(selectedCorp.valuation * 1.12),
                            lboLoanRatio: friendlyLboPct / 100,
                            message: friendlyMsg,
                          })
                        }
                      >
                        {biText(lang, 'ส่งข้อเสนอซื้อกิจการ', 'Submit Acquisition Offer')}
                      </ActionButton>
                    </>
                  )}
                </div>

                <div className="lg:col-span-7 rounded-xl bg-[#0B1528] border border-slate-700/80 p-5 space-y-3">
                  <h3 className="font-heading text-lg font-bold text-white">
                    {biText(lang, 'โต๊ะเจรจาและข้อเสนอที่เปิดอยู่', 'Active Negotiations & Counteroffers')}
                  </h3>
                  {offers.length === 0 ? (
                    <p className="text-sm text-slate-400">
                      {biText(lang, 'ยังไม่มีข้อเสนอซื้อกิจการในขณะนี้', 'No friendly acquisition offers yet.')}
                    </p>
                  ) : (
                    <div className="space-y-3 max-h-[420px] overflow-y-auto pr-1">
                      {offers.map((o) => {
                        const isSeller = o.sellerId === me.id;
                        const isBuyer = o.buyerId === me.id;
                        const activeOffer = o.status === 'pending' || o.status === 'countered';
                        return (
                          <div key={o.id} className="p-3.5 rounded-xl bg-[#070E1B] border border-slate-700/80 space-y-2.5">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div>
                                <div className="font-heading font-bold text-white">
                                  {o.companyName}{' '}
                                  <span className="text-xs font-normal text-slate-400">
                                    (R{o.negotiationRound} · {biText(lang, `หมดอายุ R${o.expiresRound}`, `Expires R${o.expiresRound}`)})
                                  </span>
                                </div>
                                <div className="text-xs text-slate-400">
                                  {o.buyerName} → {o.sellerName} · {o.message}
                                </div>
                              </div>
                              <div className="text-right">
                                <div className="font-number text-base text-[#F5C84C]">{formatTHB(o.offeredPrice)}</div>
                                <div className="text-xs text-slate-400 uppercase">{o.status}</div>
                              </div>
                            </div>

                            {activeOffer && isSeller && o.status === 'pending' && (
                              <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-800">
                                <ActionButton
                                  variant="success"
                                  size="sm"
                                  onClick={() => onAction('game:takeover_respond_offer', { offerId: o.id, decision: 'accept' })}
                                >
                                  {biText(lang, 'ตอบรับขายกิจการ', 'Accept Deal')}
                                </ActionButton>
                                <input
                                  type="number"
                                  step={25_000}
                                  value={counterDrafts[o.id] ?? Math.round(o.offeredPrice * 1.12)}
                                  onChange={(e) =>
                                    setCounterDrafts((prev) => ({ ...prev, [o.id]: Number(e.target.value) || 0 }))
                                  }
                                  className="w-36 px-2.5 py-1.5 rounded-lg bg-[#0B1528] border border-slate-600 text-sm font-number text-white"
                                />
                                <ActionButton
                                  variant="secondary"
                                  size="sm"
                                  onClick={() =>
                                    onAction('game:takeover_respond_offer', {
                                      offerId: o.id,
                                      decision: 'counteroffer',
                                      counterPrice: counterDrafts[o.id] ?? Math.round(o.offeredPrice * 1.12),
                                    })
                                  }
                                >
                                  {biText(lang, 'ยื่นราคาโต้แย้ง', 'Counteroffer')}
                                </ActionButton>
                                <ActionButton
                                  variant="danger"
                                  size="sm"
                                  onClick={() => onAction('game:takeover_respond_offer', { offerId: o.id, decision: 'reject' })}
                                >
                                  {biText(lang, 'ปฏิเสธ', 'Reject')}
                                </ActionButton>
                              </div>
                            )}

                            {activeOffer && isBuyer && o.status === 'countered' && (
                              <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-800">
                                <ActionButton
                                  variant="success"
                                  size="sm"
                                  onClick={() => onAction('game:takeover_respond_offer', { offerId: o.id, decision: 'accept_counter' })}
                                >
                                  {biText(lang, `ยืนยันปิดดีล ${formatTHB(o.offeredPrice)}`, `Accept Counter ${formatTHB(o.offeredPrice)}`)}
                                </ActionButton>
                                <ActionButton
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => onAction('game:takeover_respond_offer', { offerId: o.id, decision: 'cancel' })}
                                >
                                  {biText(lang, 'ยกเลิกข้อเสนอ', 'Cancel')}
                                </ActionButton>
                              </div>
                            )}

                            {activeOffer && isBuyer && o.status === 'pending' && (
                              <div className="pt-2 border-t border-slate-800">
                                <ActionButton
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => onAction('game:takeover_respond_offer', { offerId: o.id, decision: 'cancel' })}
                                >
                                  {biText(lang, 'ถอนข้อเสนอ', 'Withdraw Offer')}
                                </ActionButton>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* TAB 3: HOSTILE TAKEOVER & DEFENSE */}
            {tab === 'hostile' && selectedCorp && (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                <div className="lg:col-span-6 rounded-xl bg-[#0B1528] border border-slate-700/80 p-5 space-y-4">
                  <h3 className="font-heading text-lg font-bold text-rose-400 flex items-center gap-2">
                    <Swords className="w-5 h-5" />
                    {biText(lang, `สะสมหุ้นและทำ Hostile Takeover: ${selectedCorp.name}`, `Hostile Share Acquisition: ${selectedCorp.name}`)}
                  </h3>
                  <div className="grid grid-cols-2 gap-3 text-sm">
                    <div className="p-3 rounded-lg bg-[#070E1B] border border-slate-800">
                      <div className="text-xs text-slate-400">{biText(lang, 'ราคาต่อหุ้น', 'Share Price')}</div>
                      <div className="font-number text-lg text-[#F5C84C]">{formatTHB(selectedCorp.sharePrice)}</div>
                    </div>
                    <div className="p-3 rounded-lg bg-[#070E1B] border border-slate-800">
                      <div className="text-xs text-slate-400">{biText(lang, 'หุ้นในตลาดเปิด', 'Available Float')}</div>
                      <div className="font-number text-lg text-sky-400">
                        {selectedCorp.availableMarketShares.toLocaleString('th-TH')}
                      </div>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <label className="text-sm font-semibold text-slate-300 block">
                      {biText(lang, 'จำนวนหุ้นที่ต้องการซื้อ / ขาย', 'Shares Quantity')}
                    </label>
                    <input
                      type="number"
                      min={100}
                      step={500}
                      value={shareQty}
                      onChange={(e) => setShareQty(Math.max(100, Number(e.target.value) || 100))}
                      className="w-full px-3.5 py-2.5 rounded-lg bg-[#070E1B] border border-slate-700 text-base font-number text-white"
                    />
                    <div className="flex flex-wrap gap-2">
                      {[1_000, 2_500, 5_000].map((q) => (
                        <button
                          key={q}
                          onClick={() => setShareQty(q)}
                          className="px-2.5 py-1 rounded bg-[#142547] hover:bg-[#1D3461] text-xs font-semibold text-slate-200 cursor-pointer"
                        >
                          {q.toLocaleString('th-TH')} ({Math.round((q / Math.max(1, selectedCorp.totalShares)) * 100)}%)
                        </button>
                      ))}
                    </div>
                  </div>

                  {selectedCorp.ownerId !== me.id && (
                    <label className="flex items-center gap-2.5 text-sm text-slate-300 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={allowHostileTender}
                        onChange={(e) => setAllowHostileTender(e.target.checked)}
                        className="w-4 h-4 accent-[#F5C84C]"
                      />
                      <span>
                        {biText(
                          lang,
                          'อนุญาต Hostile Tender (+22% พรีเมียม) เมื่อต้องการกวาดหุ้นเกินโควตาตลาดเปิดเพื่อแตะ 50%+',
                          'Enable Hostile Tender (+22% premium) beyond open float to cross 50%+ control'
                        )}
                      </span>
                    </label>
                  )}

                  <div className="flex flex-wrap gap-2.5">
                    <ActionButton
                      variant={selectedCorp.ownerId === me.id ? 'primary' : 'danger'}
                      onClick={() =>
                        onAction('game:takeover_buy_shares', {
                          companyId: selectedCorp.id,
                          shares: shareQty,
                          allowHostileTender,
                        })
                      }
                    >
                      {biText(lang, 'เข้าซื้อหุ้น', 'Acquire Shares')}
                    </ActionButton>
                    {(selectedCorp.shareholders[me.id] || 0) > 0 && (
                      <ActionButton
                        variant="secondary"
                        onClick={() =>
                          onAction('game:takeover_sell_shares', {
                            companyId: selectedCorp.id,
                            shares: Math.min(shareQty, selectedCorp.shareholders[me.id] || 0),
                          })
                        }
                      >
                        {biText(lang, 'ขายหุ้นคืนตลาด', 'Sell Shares')}
                      </ActionButton>
                    )}
                  </div>
                </div>

                <div className="lg:col-span-6 rounded-xl bg-[#0B1528] border border-slate-700/80 p-5 space-y-4">
                  <h3 className="font-heading text-lg font-bold text-emerald-400 flex items-center gap-2">
                    <Shield className="w-5 h-5" />
                    {biText(lang, 'มาตรการป้องกันเทกโอเวอร์ (Takeover Defense)', 'Takeover Defense & Poison Pill')}
                  </h3>
                  <p className="text-sm text-slate-300 leading-relaxed">
                    {biText(
                      lang,
                      `เจ้าของบริษัทสามารถเปิดใช้ Poison Pill เพื่อออกหุ้นป้องกัน +10% และบล็อกการทำ Hostile Takeover / LBO เป็นเวลา ${thresholds.defenseDurationRounds} รอบ (ค่าใช้จ่าย ${Math.round(thresholds.defenseCostRate * 100)}% ของมูลค่าบริษัท)`,
                      `Controlling owners can trigger a Poison Pill to issue +10% defensive shares and block hostile takeovers or LBOs for ${thresholds.defenseDurationRounds} rounds (cost ${Math.round(thresholds.defenseCostRate * 100)}% of valuation).`
                    )}
                  </p>
                  <div className="p-3.5 rounded-lg bg-[#070E1B] border border-slate-800 space-y-1 text-sm">
                    <div className="flex justify-between">
                      <span className="text-slate-400">{biText(lang, 'สถานะโล่ป้องกัน', 'Defense Shield Status')}</span>
                      <span className="font-bold text-white">
                        {state.round < selectedCorp.defenseShieldUntilRound
                          ? biText(lang, `ทำงานถึงรอบที่ ${selectedCorp.defenseShieldUntilRound}`, `Active until R${selectedCorp.defenseShieldUntilRound}`)
                          : biText(lang, 'ไม่ได้เปิดใช้งาน', 'Inactive')}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-400">{biText(lang, 'งบประมาณเปิด Poison Pill', 'Poison Pill Cost')}</span>
                      <span className="font-number text-[#F5C84C]">
                        {formatTHB(Math.max(40_000, Math.round(selectedCorp.valuation * thresholds.defenseCostRate)))}
                      </span>
                    </div>
                  </div>
                  {selectedCorp.ownerId === me.id ? (
                    <ActionButton
                      variant="success"
                      icon={Shield}
                      disabled={state.round < selectedCorp.defenseShieldUntilRound}
                      onClick={() => onAction('game:takeover_defense', { companyId: selectedCorp.id })}
                    >
                      {biText(lang, 'เปิดใช้งาน Poison Pill ทันที', 'Activate Poison Pill Shield')}
                    </ActionButton>
                  ) : (
                    <div className="text-xs text-slate-400">
                      {biText(lang, 'เฉพาะผู้ควบคุมบริษัทนี้เท่านั้นที่เปิดใช้โล่ป้องกันได้', 'Only the controlling owner can activate takeover defense.')}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* TAB 4: LBO & COMPETITIVE BIDDING ARENA */}
            {tab === 'lbo_auction' && selectedCorp && lboPreview && (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                <div className="lg:col-span-6 rounded-xl bg-[#0B1528] border border-slate-700/80 p-5 space-y-4">
                  <h3 className="font-heading text-lg font-bold text-[#F5C84C] flex items-center gap-2">
                    <Landmark className="w-5 h-5" />
                    {biText(lang, 'เข้าซื้อกิจการด้วยสินเชื่อ (Leveraged Buyout)', 'Leveraged Buyout (LBO) Engine')}
                  </h3>
                  {selectedCorp.ownerId === me.id ? (
                    <p className="text-sm text-slate-400">
                      {biText(lang, 'เลือกบริษัทของคู่แข่งเพื่อจำลองและปิดดีล LBO', 'Select a competitor corporation to structure an LBO.')}
                    </p>
                  ) : (
                    <>
                      <div className="space-y-2">
                        <label className="text-sm font-semibold text-slate-300 block">
                          {biText(lang, 'มูลค่าเข้าซื้อ LBO (ขั้นต่ำ +22% จาก Fair Value)', 'LBO Buyout Price (min +22% Fair Value)')}
                        </label>
                        <input
                          type="number"
                          step={25_000}
                          value={lboPreview.price}
                          onChange={(e) => setLboOfferPrice(Math.max(0, Number(e.target.value) || 0))}
                          className="w-full px-3.5 py-2.5 rounded-lg bg-[#070E1B] border border-slate-700 font-number text-base text-white"
                        />
                      </div>

                      <div className="space-y-1.5">
                        <div className="flex justify-between text-sm">
                          <span className="text-slate-300">{biText(lang, 'สัดส่วนกู้ยืม LBO (Leverage)', 'LBO Debt Leverage')}</span>
                          <span className="font-number text-[#F5C84C]">{lboLeveragePct}%</span>
                        </div>
                        <input
                          type="range"
                          min={10}
                          max={Math.round(thresholds.maxLboLeverageRatio * 100)}
                          step={5}
                          value={lboLeveragePct}
                          onChange={(e) => setLboLeveragePct(Number(e.target.value))}
                          className="w-full accent-[#F5C84C]"
                        />
                      </div>

                      <div className="grid grid-cols-2 gap-3 text-sm">
                        <div className="p-3 rounded-lg bg-[#070E1B] border border-slate-800">
                          <div className="text-xs text-slate-400">{biText(lang, 'ใช้เงินสดตั้งต้น', 'Cash Required')}</div>
                          <div className="font-number text-base text-white">{formatTHB(lboPreview.cashReq)}</div>
                        </div>
                        <div className="p-3 rounded-lg bg-[#070E1B] border border-slate-800">
                          <div className="text-xs text-slate-400">{biText(lang, 'วงเงินกู้ LBO', 'Acquisition Loan')}</div>
                          <div className="font-number text-base text-sky-400">{formatTHB(lboPreview.loanAmt)}</div>
                        </div>
                        <div className="p-3 rounded-lg bg-[#070E1B] border border-slate-800">
                          <div className="text-xs text-slate-400">{biText(lang, 'ผ่อนชำระ/รอบ', 'Debt Service/Round')}</div>
                          <div className="font-number text-base text-amber-400">{formatTHB(lboPreview.paymentPerRound)}</div>
                        </div>
                        <div className="p-3 rounded-lg bg-[#070E1B] border border-slate-800">
                          <div className="text-xs text-slate-400">{biText(lang, 'ความเสี่ยงหลังดีล', 'Post-LBO Risk')}</div>
                          <div
                            className={`font-bold uppercase ${
                              lboPreview.risk === 'critical'
                                ? 'text-rose-400'
                                : lboPreview.risk === 'high'
                                  ? 'text-amber-400'
                                  : 'text-emerald-400'
                            }`}
                          >
                            {lboPreview.risk}
                          </div>
                        </div>
                      </div>

                      <ActionButton
                        variant="primary"
                        className="w-full"
                        onClick={() =>
                          onAction('game:takeover_lbo', {
                            companyId: selectedCorp.id,
                            offerPrice: lboPreview.price,
                            loanRatio: lboLeveragePct / 100,
                          })
                        }
                      >
                        {biText(lang, 'อนุมัติสินเชื่อและปิดดีล LBO ทันที', 'Execute Leveraged Buyout')}
                      </ActionButton>
                    </>
                  )}
                </div>

                <div className="lg:col-span-6 rounded-xl bg-[#0B1528] border border-slate-700/80 p-5 space-y-4">
                  <h3 className="font-heading text-lg font-bold text-sky-400 flex items-center gap-2">
                    <Gavel className="w-5 h-5" />
                    {biText(lang, 'สนามประมูลเข้าซื้อกิจการ (Competitive Bidding)', 'Competitive Takeover Bidding Arena')}
                  </h3>

                  {activeAuction && activeAuction.status === 'active' ? (
                    <div className="space-y-4">
                      <div className="p-4 rounded-xl bg-[#070E1B] border border-[#F5C84C]/50 space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="font-heading text-lg font-bold text-white">{activeAuction.companyName}</span>
                          <span className="font-number text-xl text-[#F5C84C]">{formatTHB(activeAuction.currentBid)}</span>
                        </div>
                        <div className="text-sm text-slate-300">
                          {biText(lang, 'ผู้เสนอราคาสูงสุดปัจจุบัน', 'Highest Bidder')}:{' '}
                          <strong className="text-emerald-400">{activeAuction.highestBidderName || '—'}</strong>
                        </div>
                      </div>

                      {activeAuction.targetOwnerId !== me.id && (
                        <div className="space-y-2.5">
                          <div className="grid grid-cols-2 gap-2.5">
                            <div>
                              <label className="text-xs text-slate-400 block mb-1">
                                {biText(lang, 'ราคาประมูลใหม่', 'Your Bid Amount')}
                              </label>
                              <input
                                type="number"
                                step={25_000}
                                value={
                                  auctionBidAmt ||
                                  (activeAuction.highestBidderId
                                    ? activeAuction.currentBid + activeAuction.minIncrement
                                    : activeAuction.startingBid)
                                }
                                onChange={(e) => setAuctionBidAmt(Number(e.target.value) || 0)}
                                className="w-full px-3 py-2 rounded-lg bg-[#070E1B] border border-slate-700 font-number text-white"
                              />
                            </div>
                            <div>
                              <label className="text-xs text-slate-400 block mb-1">
                                {biText(lang, 'ส่วนสินเชื่อร่วม (บาท)', 'Optional LBO Loan')}
                              </label>
                              <input
                                type="number"
                                step={25_000}
                                value={auctionLboLoan}
                                onChange={(e) => setAuctionLboLoan(Math.max(0, Number(e.target.value) || 0))}
                                className="w-full px-3 py-2 rounded-lg bg-[#070E1B] border border-slate-700 font-number text-white"
                              />
                            </div>
                          </div>
                          <div className="flex gap-2">
                            <ActionButton
                              variant="primary"
                              onClick={() =>
                                onAction('game:takeover_place_bid', {
                                  amount:
                                    auctionBidAmt ||
                                    (activeAuction.highestBidderId
                                      ? activeAuction.currentBid + activeAuction.minIncrement
                                      : activeAuction.startingBid),
                                  lboLoanPortion: auctionLboLoan,
                                })
                              }
                            >
                              {biText(lang, 'ยื่นราคาประมูลแข่ง', 'Place Competitive Bid')}
                            </ActionButton>
                            <ActionButton
                              variant="secondary"
                              onClick={() => onAction('game:takeover_settle_auction')}
                            >
                              {biText(lang, 'ปิดประมูลทันที', 'Settle Now')}
                            </ActionButton>
                          </div>
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="space-y-3">
                      <p className="text-sm text-slate-300 leading-relaxed">
                        {biText(
                          lang,
                          `เปิดศึกประมูลแบบแข่งขันให้ผู้เล่นทุกคนในห้องยื่นราคาแข่งเพื่อเข้าซื้อ ${selectedCorp.name} (ราคาตั้งต้น ${formatTHB(Math.round(selectedCorp.valuation * (selectedCorp.ownerId === me.id ? 0.9 : 1.15)))})`,
                          `Launch a competitive bidding war for ${selectedCorp.name} allowing all eligible players to bid (opening ${formatTHB(Math.round(selectedCorp.valuation * (selectedCorp.ownerId === me.id ? 0.9 : 1.15)))}).`
                        )}
                      </p>
                      <ActionButton
                        variant="secondary"
                        icon={Gavel}
                        onClick={() =>
                          onAction('game:takeover_start_auction', {
                            companyId: selectedCorp.id,
                          })
                        }
                      >
                        {biText(lang, `เปิดศึกประมูล ${selectedCorp.name}`, `Start Auction for ${selectedCorp.name}`)}
                      </ActionButton>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* TAB 5: POST-ACQUISITION CORPORATE MANAGEMENT */}
            {tab === 'manage' && (
              <div className="space-y-4">
                {myControlledCorps.length === 0 ? (
                  <EmptyStateCard
                    icon={Crown}
                    title={biText(lang, 'ยังไม่มีบริษัทภายใต้การควบคุมของคุณ', 'No Controlled Corporations Yet')}
                    description={biText(
                      lang,
                      'เปิดกิจการใหม่หรือเข้าซื้อกิจการคู่แข่งจนถือหุ้นควบคุมอย่างน้อย 50% เพื่อปลดล็อกศูนย์บริหารองค์กรเต็มรูปแบบ',
                      'Build a business or acquire at least 50% controlling stake in a target company to unlock full corporate management.'
                    )}
                  />
                ) : (
                  (() => {
                    const mgmtCorp =
                      myControlledCorps.find((c) => c.id === selectedCorp?.id) || myControlledCorps[0];
                    const myPct = getClientShareholdingPct(mgmtCorp, me.id);
                    const mergeCandidates = myControlledCorps.filter(
                      (c) => c.id !== mgmtCorp.id && getClientShareholdingPct(c, me.id) >= thresholds.strongControlMinPct
                    );

                    return (
                      <div className="rounded-xl bg-[#0B1528] border border-slate-700/80 p-5 space-y-5">
                        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-3">
                          <div>
                            <div className="text-xs text-emerald-400 font-semibold">
                              {biText(lang, `สัดส่วนถือครอง ${myPct}% · ผู้บริหาร: ${mgmtCorp.appointedManager}`, `${myPct}% Stake · Executive: ${mgmtCorp.appointedManager}`)}
                            </div>
                            <h3 className="font-display text-2xl font-bold text-white">{mgmtCorp.name}</h3>
                          </div>
                          <div className="flex flex-wrap gap-3 text-sm">
                            <span>{biText(lang, 'สาขา', 'Branches')}: <strong className="font-number text-[#F5C84C]">{mgmtCorp.branches}</strong></span>
                            <span>{biText(lang, 'อุปกรณ์', 'Facility')}: <strong className="font-number text-sky-400">Lv.{mgmtCorp.facilityLevel}</strong></span>
                            <span>{biText(lang, 'ปันผล', 'Dividend')}: <strong className="font-number text-emerald-400">{Math.round(mgmtCorp.dividendPayoutRatio * 100)}%</strong></span>
                          </div>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                          {/* Rename & Appoint Manager */}
                          <div className="p-4 rounded-xl bg-[#070E1B] border border-slate-800 space-y-3">
                            <div className="font-heading text-sm font-bold text-slate-200">
                              {biText(lang, 'รีแบรนด์ & แต่งตั้งผู้บริหาร', 'Rebrand & Appoint Executive')}
                            </div>
                            <div className="flex gap-2">
                              <input
                                type="text"
                                value={renameDraft}
                                onChange={(e) => setRenameDraft(e.target.value)}
                                placeholder={mgmtCorp.name}
                                className="flex-1 px-3 py-2 rounded-lg bg-[#0B1528] border border-slate-700 text-sm text-white"
                              />
                              <ActionButton
                                variant="secondary"
                                size="sm"
                                onClick={() =>
                                  onAction('game:takeover_manage', {
                                    companyId: mgmtCorp.id,
                                    action: 'rename_rebrand',
                                    newName: renameDraft || mgmtCorp.name,
                                  })
                                }
                              >
                                {biText(lang, 'รีแบรนด์ (฿30K)', 'Rebrand')}
                              </ActionButton>
                            </div>
                            <div className="flex gap-2">
                              <input
                                type="text"
                                value={managerDraft}
                                onChange={(e) => setManagerDraft(e.target.value)}
                                placeholder={biText(lang, 'ชื่อผู้บริหารมืออาชีพ', 'Executive Manager Name')}
                                className="flex-1 px-3 py-2 rounded-lg bg-[#0B1528] border border-slate-700 text-sm text-white"
                              />
                              <ActionButton
                                variant="secondary"
                                size="sm"
                                onClick={() =>
                                  onAction('game:takeover_manage', {
                                    companyId: mgmtCorp.id,
                                    action: 'appoint_manager',
                                    managerName: managerDraft,
                                  })
                                }
                              >
                                {biText(lang, 'แต่งตั้ง (฿25K)', 'Appoint')}
                              </ActionButton>
                            </div>
                          </div>

                          {/* Corporate Strategy & Dividend Policy */}
                          <div className="p-4 rounded-xl bg-[#070E1B] border border-slate-800 space-y-3">
                            <div className="font-heading text-sm font-bold text-slate-200">
                              {biText(lang, 'กลยุทธ์องค์กร & นโยบายเงินปันผล', 'Corporate Strategy & Dividend Policy')}
                            </div>
                            <div className="flex flex-wrap gap-1.5">
                              {STRATEGY_OPTIONS.map((opt) => (
                                <button
                                  key={opt.id}
                                  onClick={() =>
                                    onAction('game:takeover_manage', {
                                      companyId: mgmtCorp.id,
                                      action: 'set_strategy',
                                      strategy: opt.id,
                                    })
                                  }
                                  className={`px-2.5 py-1.5 rounded-lg text-xs font-bold cursor-pointer border ${
                                    mgmtCorp.strategy === opt.id
                                      ? 'bg-[#D4AF37] text-[#071020] border-[#F5C84C]'
                                      : 'bg-[#0B1528] text-slate-300 border-slate-700 hover:text-white'
                                  }`}
                                >
                                  {lang === 'en' ? opt.en : opt.th}
                                </button>
                              ))}
                            </div>
                            <div className="flex items-center gap-2 pt-1">
                              <span className="text-xs text-slate-400">{biText(lang, 'ปันผล:', 'Dividend:')}</span>
                              {[0, 0.2, 0.4, 0.6].map((r) => (
                                <button
                                  key={r}
                                  onClick={() =>
                                    onAction('game:takeover_manage', {
                                      companyId: mgmtCorp.id,
                                      action: 'set_dividend',
                                      dividendRatio: r,
                                    })
                                  }
                                  className={`px-2.5 py-1 rounded text-xs font-number cursor-pointer ${
                                    Math.abs(mgmtCorp.dividendPayoutRatio - r) < 0.02
                                      ? 'bg-emerald-500 text-[#071020] font-bold'
                                      : 'bg-[#0B1528] text-slate-300 border border-slate-700'
                                  }`}
                                >
                                  {Math.round(r * 100)}%
                                </button>
                              ))}
                            </div>
                          </div>

                          {/* Expansion, Facilities, Capital & Debt */}
                          <div className="p-4 rounded-xl bg-[#070E1B] border border-slate-800 space-y-2.5">
                            <div className="font-heading text-sm font-bold text-slate-200">
                              {biText(lang, 'ขยายสาขา ลงทุนอุปกรณ์ และบริหารโครงสร้างทุน', 'Expansion, Facilities & Capital')}
                            </div>
                            <div className="flex flex-wrap gap-2">
                              <ActionButton
                                variant="primary"
                                size="sm"
                                icon={TrendingUp}
                                onClick={() =>
                                  onAction('game:takeover_manage', { companyId: mgmtCorp.id, action: 'expand_branch' })
                                }
                              >
                                {biText(lang, 'ขยายสาขาเพิ่ม', 'Expand Branch')}
                              </ActionButton>
                              <ActionButton
                                variant="secondary"
                                size="sm"
                                onClick={() =>
                                  onAction('game:takeover_manage', { companyId: mgmtCorp.id, action: 'invest_facility' })
                                }
                              >
                                {biText(lang, 'ลงทุนอุปกรณ์', 'Upgrade Facility')}
                              </ActionButton>
                              <ActionButton
                                variant="secondary"
                                size="sm"
                                disabled={mgmtCorp.outstandingLoans <= 0}
                                onClick={() =>
                                  onAction('game:takeover_manage', { companyId: mgmtCorp.id, action: 'restructure_debt' })
                                }
                              >
                                {biText(lang, 'ลดหนี้บริษัท', 'Pay Down Debt')}
                              </ActionButton>
                              <ActionButton
                                variant="secondary"
                                size="sm"
                                disabled={mgmtCorp.availableMarketShares <= 0}
                                onClick={() =>
                                  onAction('game:takeover_manage', {
                                    companyId: mgmtCorp.id,
                                    action: 'buyback_shares',
                                    shareCount: 1_000,
                                  })
                                }
                              >
                                {biText(lang, 'ซื้อหุ้นคืน 1,000 หุ้น', 'Buyback 1,000 Shares')}
                              </ActionButton>
                              <ActionButton
                                variant="ghost"
                                size="sm"
                                onClick={() =>
                                  onAction('game:takeover_manage', {
                                    companyId: mgmtCorp.id,
                                    action: 'issue_shares',
                                    shareCount: 1_000,
                                  })
                                }
                              >
                                {biText(lang, 'ออกหุ้นเพิ่มทุน', 'Issue Shares')}
                              </ActionButton>
                              {mgmtCorp.branches > 1 && (
                                <ActionButton
                                  variant="danger"
                                  size="sm"
                                  onClick={() =>
                                    onAction('game:takeover_manage', { companyId: mgmtCorp.id, action: 'sell_branch' })
                                  }
                                >
                                  {biText(lang, 'ขายสาขาย่อย', 'Divest Branch')}
                                </ActionButton>
                              )}
                            </div>
                          </div>

                          {/* Corporate Merger */}
                          <div className="p-4 rounded-xl bg-[#070E1B] border border-slate-800 space-y-2.5">
                            <div className="font-heading text-sm font-bold text-slate-200">
                              {biText(lang, `ควบรวมกิจการ (ต้องถือ ≥${thresholds.strongControlMinPct}%)`, `Merge Subsidiary (≥${thresholds.strongControlMinPct}% Required)`)}
                            </div>
                            {mergeCandidates.length === 0 ? (
                              <p className="text-xs text-slate-400">
                                {biText(lang, 'ต้องมีบริษัทที่คุณถือหุ้น ≥75% อย่างน้อย 2 แห่งเพื่อควบรวมเป็นเครือข่ายเดียว', 'Hold ≥75% in at least two corporations to execute a merger.')}
                              </p>
                            ) : (
                              <div className="flex gap-2">
                                <select
                                  value={mergeTargetId || mergeCandidates[0].id}
                                  onChange={(e) => setMergeTargetId(e.target.value)}
                                  className="flex-1 px-3 py-2 rounded-lg bg-[#0B1528] border border-slate-700 text-sm text-white"
                                >
                                  {mergeCandidates.map((mc) => (
                                    <option key={mc.id} value={mc.id}>
                                      {mc.name} ({mc.branches} {biText(lang, 'สาขา', 'branches')})
                                    </option>
                                  ))}
                                </select>
                                <ActionButton
                                  variant="primary"
                                  size="sm"
                                  onClick={() =>
                                    onAction('game:takeover_manage', {
                                      companyId: mgmtCorp.id,
                                      action: 'merge_company',
                                      mergeTargetCompanyId: mergeTargetId || mergeCandidates[0].id,
                                    })
                                  }
                                >
                                  {biText(lang, 'ควบรวม (฿50K)', 'Merge')}
                                </ActionButton>
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })()
                )}
              </div>
            )}

            {/* TAB 6: M&A TRANSACTION HISTORY */}
            {tab === 'history' && (
              <div className="rounded-xl bg-[#0B1528] border border-slate-700/80 p-5 space-y-3">
                <h3 className="font-heading text-lg font-bold text-white">
                  {biText(lang, 'บันทึกประวัติการควบรวมและซื้อขายหุ้นองค์กร', 'Immutable Corporate M&A Transaction Log')}
                </h3>
                {takeoverHistory.length === 0 ? (
                  <p className="text-sm text-slate-400">
                    {biText(lang, 'ยังไม่มีรายการควบรวมหรือซื้อกิจการเกิดขึ้นในแมตช์นี้', 'No corporate takeover transactions recorded in this match yet.')}
                  </p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="border-b border-slate-800 text-slate-400 text-left">
                          <th className="py-2 pr-3">{biText(lang, 'รอบ', 'Round')}</th>
                          <th className="py-2 px-3">{biText(lang, 'บริษัท', 'Company')}</th>
                          <th className="py-2 px-3">{biText(lang, 'ประเภท', 'Method')}</th>
                          <th className="py-2 px-3">{biText(lang, 'รายละเอียด', 'Summary')}</th>
                          <th className="py-2 pl-3 text-right">{biText(lang, 'มูลค่า', 'Amount')}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {takeoverHistory.map((h) => (
                          <tr key={h.id} className="border-b border-slate-800/60">
                            <td className="py-2.5 pr-3 font-number text-slate-400">R{h.round}</td>
                            <td className="py-2.5 px-3 font-semibold text-white">{h.companyName}</td>
                            <td className="py-2.5 px-3 uppercase text-xs font-bold text-[#F5C84C]">{h.method}</td>
                            <td className="py-2.5 px-3 text-slate-300">{h.summary}</td>
                            <td className="py-2.5 pl-3 text-right font-number text-emerald-400">{formatTHB(h.amount)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
};
