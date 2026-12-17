import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  X,
  Crown,
  Landmark,
  Building2,
  Trophy,
  Box,
  MapPin,
  TrendingUp,
  Coins,
  ArrowUpRight,
  RefreshCw,
  ShieldCheck,
  Plus,
  Play,
  Download,
  Upload,
  CheckCircle2,
  Lock,
  Sparkles,
  Trash2,
} from 'lucide-react';
import {
  ASSET_TYPE_META,
  CITY_DISTRICTS,
  EMPIRE_CATALOG,
  computeUpgradeCost,
} from '../../shared/empireCatalog';
import type {
  EmpireBackupPayload,
  EmpireFullSnapshot,
  PersistentAssetRecord,
  PersistentAssetType,
} from '../../shared/empireTypes';
import { EmpireValuationChart } from './EmpireValuationChart';
import { PropertyShowcase3D } from './PropertyShowcase3D';
import { LivingTycoonCity3D } from './LivingTycoonCity3D';

type EmpireModuleTab = 'portfolio' | 'journey' | 'showcase' | 'business' | 'city';

interface LivingEmpireHubModalProps {
  isOpen: boolean;
  onClose: () => void;
  playerId: string;
  displayName: string;
  initialTab?: EmpireModuleTab;
  onSyncCloudBackup?: (backup: EmpireBackupPayload) => Promise<void>;
  onLoadCloudBackup?: () => Promise<EmpireBackupPayload | null>;
}

const ASSET_TYPE_FILTERS: Array<{ id: 'all' | PersistentAssetType; label: string }> = [
  { id: 'all', label: 'ทั้งหมด (10 ประเภท)' },
  { id: 'house', label: 'บ้าน' },
  { id: 'condominium', label: 'คอนโด' },
  { id: 'land', label: 'ที่ดิน' },
  { id: 'hotel', label: 'โรงแรม' },
  { id: 'company', label: 'บริษัท' },
  { id: 'factory', label: 'โรงงาน' },
  { id: 'stock', label: 'หุ้น' },
  { id: 'bond', label: 'พันธบัตร' },
  { id: 'luxury_asset', label: 'ทรัพย์สินหรู' },
  { id: 'collectible', label: 'ของสะสม' },
];

function makeIdemKey(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

function formatThb(val: number): string {
  return `${Math.round(val).toLocaleString('th-TH')} ฿`;
}

export const LivingEmpireHubModal: React.FC<LivingEmpireHubModalProps> = ({
  isOpen,
  onClose,
  playerId,
  displayName,
  initialTab = 'portfolio',
  onSyncCloudBackup,
  onLoadCloudBackup,
}) => {
  const [activeTab, setActiveTab] = useState<EmpireModuleTab>(initialTab);
  const [snapshot, setSnapshot] = useState<EmpireFullSnapshot | null>(null);
  const [loading, setLoading] = useState(false);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [toast, setToast] = useState<{ kind: 'success' | 'error'; text: string } | null>(null);

  // Portfolio Marketplace filter
  const [catalogFilter, setCatalogFilter] = useState<'all' | PersistentAssetType>('all');
  const [searchTerm, setSearchTerm] = useState('');

  // Selected Asset for 3D Property Showcase & Living City Inspector
  const [selectedAssetId, setSelectedAssetId] = useState<string | null>(null);

  // Subsidiary creation form state
  const [subParentId, setSubParentId] = useState<string>('');
  const [subName, setSubName] = useState('');
  const [subSector, setSubSector] = useState('Digital Ventures');
  const [subOwnershipPct, setSubOwnershipPct] = useState(80);

  const showToast = useCallback((kind: 'success' | 'error', text: string) => {
    setToast({ kind, text });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 4500);
    return () => window.clearTimeout(t);
  }, [toast]);

  const fetchEmpire = useCallback(async () => {
    if (!playerId) return;
    setLoading(true);
    try {
      const qs = new URLSearchParams({ displayName: displayName || 'เจ้าสัวธุรกิจ' });
      const res = await fetch(`/api/empire/${encodeURIComponent(playerId)}?${qs.toString()}`);
      const data = await res.json();
      if (res.ok && data.ok && data.snapshot) {
        setSnapshot(data.snapshot);
        setSelectedAssetId((prev) => {
          const assets = data.snapshot.persistent_assets as PersistentAssetRecord[];
          if (prev && assets.some((a) => a.asset_id === prev)) return prev;
          return assets[0]?.asset_id || null;
        });
      } else {
        showToast('error', data.error || 'ไม่สามารถโหลดข้อมูลอาณาจักรได้');
      }
    } catch {
      showToast('error', 'ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ฐานข้อมูลอาณาจักรได้');
    } finally {
      setLoading(false);
    }
  }, [playerId, displayName, showToast]);

  useEffect(() => {
    if (isOpen) {
      setActiveTab(initialTab);
      void fetchEmpire();
    }
  }, [isOpen, initialTab, fetchEmpire]);

  const syncBackupQuietly = useCallback(async () => {
    if (!onSyncCloudBackup || !playerId) return;
    try {
      const res = await fetch(`/api/empire/${encodeURIComponent(playerId)}/backup`);
      const data = await res.json();
      if (res.ok && data.ok && data.backup) {
        await onSyncCloudBackup(data.backup as EmpireBackupPayload);
      }
    } catch {
      // Cloud sync is best-effort enhancement over server DB
    }
  }, [onSyncCloudBackup, playerId]);

  const handlePurchase = async (catalogId: string, expectedPrice: number) => {
    setBusyAction(`buy_${catalogId}`);
    try {
      const res = await fetch(`/api/empire/${encodeURIComponent(playerId)}/purchase`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          catalogId,
          quantity: 1,
          expectedPrice,
          displayName,
          idempotencyKey: makeIdemKey('buy'),
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        showToast('error', data.error || 'ไม่สามารถเข้าซื้อสินทรัพย์ได้');
        return;
      }
      setSnapshot(data.snapshot);
      if (data.asset?.asset_id) {
        setSelectedAssetId(data.asset.asset_id);
      }
      showToast('success', data.message || 'ซื้อสินทรัพย์ถาวรสำเร็จ');
      void syncBackupQuietly();
    } catch {
      showToast('error', 'เกิดข้อผิดพลาดระหว่างทำรายการซื้อ');
    } finally {
      setBusyAction(null);
    }
  };

  const handleUpgrade = async (assetId: string) => {
    setBusyAction(`upg_${assetId}`);
    try {
      const res = await fetch(`/api/empire/${encodeURIComponent(playerId)}/upgrade`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          assetId,
          idempotencyKey: makeIdemKey('upg'),
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        showToast('error', data.error || 'ไม่สามารถอัปเกรดสินทรัพย์ได้');
        return;
      }
      setSnapshot(data.snapshot);
      showToast('success', data.message || 'อัปเกรดสำเร็จ');
      void syncBackupQuietly();
    } catch {
      showToast('error', 'เกิดข้อผิดพลาดระหว่างอัปเกรด');
    } finally {
      setBusyAction(null);
    }
  };

  const handleSell = async (assetId: string) => {
    setBusyAction(`sell_${assetId}`);
    try {
      const res = await fetch(`/api/empire/${encodeURIComponent(playerId)}/sell`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          assetId,
          idempotencyKey: makeIdemKey('sell'),
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        showToast('error', data.error || 'ไม่สามารถขายสินทรัพย์ได้');
        return;
      }
      setSnapshot(data.snapshot);
      const remaining = (data.snapshot.persistent_assets as PersistentAssetRecord[]) || [];
      setSelectedAssetId(remaining[0]?.asset_id || null);
      showToast('success', data.message || 'ขายสินทรัพย์สำเร็จ');
      void syncBackupQuietly();
    } catch {
      showToast('error', 'เกิดข้อผิดพลาดระหว่างขายสินทรัพย์');
    } finally {
      setBusyAction(null);
    }
  };

  const handleCollectYield = async () => {
    setBusyAction('collect_yield');
    try {
      const res = await fetch(`/api/empire/${encodeURIComponent(playerId)}/collect-yield`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idempotencyKey: makeIdemKey('yield') }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        showToast('error', data.error || 'ไม่สามารถเก็บผลตอบแทนได้');
        return;
      }
      setSnapshot(data.snapshot);
      showToast('success', data.message || 'เก็บผลตอบแทนรอบบัญชีสำเร็จ');
      void syncBackupQuietly();
    } catch {
      showToast('error', 'เกิดข้อผิดพลาดระหว่างเก็บผลตอบแทน');
    } finally {
      setBusyAction(null);
    }
  };

  const handleStartNewSession = async () => {
    setBusyAction('new_session');
    try {
      const res = await fetch(`/api/empire/${encodeURIComponent(playerId)}/session/start`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          roomCode: `EMP${Math.floor(100 + Math.random() * 899)}`,
          matchName: `เกมเศรษฐีรอบที่ ${(snapshot?.player.sessions_played ?? 0) + 1}`,
          displayName,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        showToast('error', data.error || 'ไม่สามารถเริ่มรอบเกมใหม่ได้');
        return;
      }
      setSnapshot(data.snapshot);
      showToast('success', data.message);
    } catch {
      showToast('error', 'เกิดข้อผิดพลาดในการเริ่มเซสชันใหม่');
    } finally {
      setBusyAction(null);
    }
  };

  const handleCreateSubsidiary = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetParent = subParentId || parentBusinesses[0]?.business_id;
    if (!targetParent) {
      showToast('error', 'กรุณาเข้าซื้อบริษัทแม่ก่อนจัดตั้งบริษัทลูก');
      return;
    }
    setBusyAction('create_sub');
    try {
      const res = await fetch(`/api/empire/${encodeURIComponent(playerId)}/subsidiary`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          parentBusinessId: targetParent,
          nameTh: subName,
          sector: subSector,
          ownershipPct: subOwnershipPct,
          idempotencyKey: makeIdemKey('sub'),
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        showToast('error', data.error || 'ไม่สามารถจัดตั้งบริษัทลูกได้');
        return;
      }
      setSnapshot(data.snapshot);
      setSubName('');
      showToast('success', data.message);
      void syncBackupQuietly();
    } catch {
      showToast('error', 'เกิดข้อผิดพลาดระหว่างจัดตั้งบริษัทลูก');
    } finally {
      setBusyAction(null);
    }
  };

  const handleCloudSync = async () => {
    if (!onSyncCloudBackup) {
      showToast('error', 'กรุณาเข้าสู่ระบบ Google เพื่อใช้งานสำรองข้อมูลบนคลาวด์');
      return;
    }
    setBusyAction('cloud_save');
    try {
      const res = await fetch(`/api/empire/${encodeURIComponent(playerId)}/backup`);
      const data = await res.json();
      if (!res.ok || !data.ok) throw new Error(data.error);
      await onSyncCloudBackup(data.backup);
      showToast('success', 'สำรองข้อมูลอาณาจักรขึ้น Cloud Firestore สำเร็จ!');
    } catch {
      showToast('error', 'ไม่สามารถสำรองข้อมูลขึ้นคลาวด์ได้');
    } finally {
      setBusyAction(null);
    }
  };

  const handleCloudRestore = async () => {
    if (!onLoadCloudBackup) {
      showToast('error', 'กรุณาเข้าสู่ระบบ Google เพื่อกู้คืนข้อมูลจากคลาวด์');
      return;
    }
    setBusyAction('cloud_restore');
    try {
      const backup = await onLoadCloudBackup();
      if (!backup) {
        showToast('error', 'ยังไม่พบชุดสำรองข้อมูลอาณาจักรบนคลาวด์');
        return;
      }
      const res = await fetch(`/api/empire/${encodeURIComponent(playerId)}/backup/restore`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ backup }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) throw new Error(data.error);
      setSnapshot(data.snapshot);
      showToast('success', 'กู้คืนอาณาจักรจาก Cloud Firestore สำเร็จ!');
    } catch {
      showToast('error', 'ไม่สามารถกู้คืนข้อมูลอาณาจักรได้');
    } finally {
      setBusyAction(null);
    }
  };

  const filteredCatalog = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return EMPIRE_CATALOG.filter((item) => {
      if (catalogFilter !== 'all' && item.asset_type !== catalogFilter) return false;
      if (q && !item.name_th.toLowerCase().includes(q) && !item.name_en.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [catalogFilter, searchTerm]);

  const parentBusinesses = useMemo(
    () => (snapshot?.businesses || []).filter((b) => !b.parent_business_id),
    [snapshot]
  );

  const selectedAsset = useMemo(
    () =>
      snapshot?.persistent_assets.find((a) => a.asset_id === selectedAssetId) ||
      snapshot?.persistent_assets[0] ||
      null,
    [snapshot, selectedAssetId]
  );

  if (!isOpen) return null;

  const val = snapshot?.latest_valuation;
  const unlockedCount = snapshot?.achievements.filter((a) => a.unlocked).length ?? 0;

  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center bg-[#02050D]/90 p-2 sm:p-4">
      <div className="w-full max-w-[1440px] h-[94vh] bg-[#050814] border border-amber-400/25 rounded-2xl shadow-2xl flex flex-col overflow-hidden text-slate-100">
        {/* Top Executive Header */}
        <header className="shrink-0 bg-[#080E1E] border-b border-slate-800 px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-amber-500/15 border border-amber-400/40 flex items-center justify-center shrink-0">
              <Crown className="w-5 h-5 text-amber-400" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="text-[10px] uppercase tracking-[0.2em] text-amber-400 font-semibold">
                  Persistent Business Empire Platform
                </span>
              </div>
              <h2 className="text-base sm:text-lg font-bold text-slate-50 truncate">
                Living Tycoon City — อาณาจักรธุรกิจถาวรของ {snapshot?.player.display_name || displayName}
              </h2>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            {snapshot && (
              <div className="hidden md:flex items-center gap-4 px-3.5 py-1.5 rounded-xl bg-[#0B1226] border border-slate-800 text-xs tabular-nums">
                <div>
                  <span className="text-slate-400 block text-[10px]">คลังเงินสดอาณาจักร</span>
                  <span className="font-bold text-emerald-400">
                    {formatThb(snapshot.player.treasury_cash)}
                  </span>
                </div>
                <div className="w-px h-6 bg-slate-800" />
                <div>
                  <span className="text-slate-400 block text-[10px]">มูลค่าสุทธิ (Net Worth)</span>
                  <span className="font-bold text-amber-300">
                    {formatThb(val?.net_worth ?? 0)}
                  </span>
                </div>
                <div className="w-px h-6 bg-slate-800" />
                <div>
                  <span className="text-slate-400 block text-[10px]">สินทรัพย์ถาวร</span>
                  <span className="font-bold text-cyan-300">
                    {snapshot.persistent_assets.length} รายการ
                  </span>
                </div>
              </div>
            )}

            <button
              type="button"
              onClick={() => void fetchEmpire()}
              disabled={loading}
              title="รีเฟรชข้อมูลจากฐานข้อมูล"
              className="p-2 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-300 transition-colors"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin text-cyan-300' : ''}`} />
            </button>

            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-lg bg-slate-900 hover:bg-rose-950/60 border border-slate-700 hover:border-rose-500/40 text-slate-300 hover:text-rose-200 transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </header>

        {/* 5 Core Modules Navigation Bar */}
        <nav className="shrink-0 bg-[#070C1A] border-b border-slate-800/90 px-4 sm:px-6 py-2 flex items-center justify-between gap-3 overflow-x-auto">
          <div className="flex items-center gap-1.5">
            {(
              [
                { id: 'portfolio', label: 'Empire Portfolio', sub: 'พอร์ตอาณาจักร', icon: Landmark },
                { id: 'journey', label: 'Billionaire Journey', sub: `ความสำเร็จ (${unlockedCount}/7)`, icon: Trophy },
                { id: 'showcase', label: 'Property Showcase', sub: 'ชมโมเดล 3D 360°', icon: Box },
                { id: 'business', label: 'Business Empire', sub: 'เครือบริษัทและหุ้น', icon: Building2 },
                { id: 'city', label: 'Living Tycoon City', sub: 'มหานคร 3D 6 เขต', icon: MapPin },
              ] as const
            ).map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`flex items-center gap-2 px-3.5 py-2 rounded-lg text-left transition-all whitespace-nowrap border ${
                    active
                      ? 'bg-amber-500/15 border-amber-400/50 text-amber-200'
                      : 'bg-transparent border-transparent text-slate-400 hover:text-slate-100 hover:bg-slate-900'
                  }`}
                >
                  <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-amber-400' : 'text-slate-500'}`} />
                  <div>
                    <div className="text-xs font-bold leading-none">{tab.label}</div>
                    <div className="text-[10px] opacity-80 mt-0.5">{tab.sub}</div>
                  </div>
                </button>
              );
            })}
          </div>

          <div className="hidden xl:flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleCollectYield}
              disabled={busyAction !== null || (snapshot?.persistent_assets.length ?? 0) === 0}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 text-white text-xs font-bold transition-colors whitespace-nowrap"
            >
              <Coins className="w-3.5 h-3.5" />
              <span>เก็บค่าเช่าและปันผล</span>
            </button>
            <button
              type="button"
              onClick={handleStartNewSession}
              disabled={busyAction !== null}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-cyan-600/20 hover:bg-cyan-600/30 border border-cyan-400/40 text-cyan-200 text-xs font-semibold transition-colors whitespace-nowrap"
            >
              <Play className="w-3.5 h-3.5" />
              <span>เริ่มเกมรอบใหม่ (ทรัพย์สินไม่หาย)</span>
            </button>
          </div>
        </nav>

        {/* Notification Toast Banner */}
        {toast && (
          <div
            className={`shrink-0 px-6 py-2 text-xs font-semibold flex items-center justify-between border-b ${
              toast.kind === 'success'
                ? 'bg-emerald-950/90 border-emerald-500/40 text-emerald-200'
                : 'bg-rose-950/90 border-rose-500/40 text-rose-200'
            }`}
          >
            <span>{toast.text}</span>
            <button type="button" onClick={() => setToast(null)} className="opacity-70 hover:opacity-100">
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Main Viewport Content */}
        <main className="flex-1 overflow-y-auto p-4 sm:p-6">
          {!snapshot ? (
            <div className="h-full flex flex-col items-center justify-center text-slate-400 gap-3">
              <RefreshCw className="w-6 h-6 animate-spin text-amber-400" />
              <p className="text-sm">กำลังโหลดข้อมูลอาณาจักรธุรกิจจากฐานข้อมูล...</p>
            </div>
          ) : (
            <>
              {/* ========================================================= */}
              {/* MODULE 1: EMPIRE PORTFOLIO                                */}
              {/* ========================================================= */}
              {activeTab === 'portfolio' && (
                <div className="space-y-5">
                  {/* Action Strip for mobile/tablet + Backup/Restore */}
                  <div className="flex flex-wrap items-center justify-between gap-2 bg-[#0B1226] border border-slate-800 rounded-xl px-4 py-3">
                    <div className="flex items-center gap-2 text-xs text-slate-300">
                      <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
                      <span>
                        ระบบแยกฐานข้อมูลถาวรออกจากรอบเกม (Sessions เล่นแล้ว{' '}
                        <strong className="text-cyan-300 tabular-nums">{snapshot.player.sessions_played}</strong>{' '}
                        รอบ — สินทรัพย์ถาวรปลอดภัย 100%)
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={handleCollectYield}
                        disabled={busyAction !== null || snapshot.persistent_assets.length === 0}
                        className="xl:hidden flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 text-white text-xs font-bold"
                      >
                        <Coins className="w-3.5 h-3.5" />
                        <span>เก็บปันผล</span>
                      </button>
                      <button
                        type="button"
                        onClick={handleStartNewSession}
                        disabled={busyAction !== null}
                        className="xl:hidden flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-cyan-500/20 border border-cyan-400/40 text-cyan-200 text-xs font-semibold"
                      >
                        <Play className="w-3.5 h-3.5" />
                        <span>เริ่มเกมรอบใหม่</span>
                      </button>
                      {onSyncCloudBackup && (
                        <>
                          <button
                            type="button"
                            onClick={handleCloudSync}
                            disabled={busyAction !== null}
                            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 text-xs font-medium"
                          >
                            <Upload className="w-3.5 h-3.5 text-amber-400" />
                            <span>สำรองขึ้น Cloud</span>
                          </button>
                          <button
                            type="button"
                            onClick={handleCloudRestore}
                            disabled={busyAction !== null}
                            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 text-xs font-medium"
                          >
                            <Download className="w-3.5 h-3.5 text-cyan-400" />
                            <span>กู้คืน Cloud</span>
                          </button>
                        </>
                      )}
                    </div>
                  </div>

                  {/* 9 Core Financial KPIs */}
                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 tabular-nums">
                    {[
                      { label: 'Total Assets (สินทรัพย์รวม)', value: formatThb(val?.total_assets ?? 0), tone: 'text-cyan-300' },
                      { label: 'Net Worth (มูลค่าสุทธิ)', value: formatThb(val?.net_worth ?? 0), tone: 'text-amber-300' },
                      { label: 'Total Liabilities (หนี้สินรวม)', value: formatThb(val?.total_liabilities ?? 0), tone: 'text-rose-300' },
                      { label: 'Total Income (รายได้ / รอบ)', value: `+${formatThb(val?.total_income ?? 0)}`, tone: 'text-emerald-400' },
                      { label: 'Total Expenses (รายจ่าย / รอบ)', value: `-${formatThb(val?.total_expenses ?? 0)}`, tone: 'text-orange-300' },
                      { label: 'Net Profit (กำไรสุทธิ / รอบ)', value: formatThb(val?.net_profit ?? 0), tone: (val?.net_profit ?? 0) >= 0 ? 'text-emerald-300' : 'text-rose-400' },
                      { label: 'Annualized ROI', value: `${(val?.roi_pct ?? 0).toFixed(2)}%`, tone: 'text-amber-200' },
                      { label: 'Asset Growth (การเติบโต)', value: `${(val?.asset_growth_pct ?? 0) >= 0 ? '+' : ''}${(val?.asset_growth_pct ?? 0).toFixed(2)}%`, tone: 'text-cyan-200' },
                      { label: 'Risk Exposure (ความเสี่ยง)', value: `${(val?.risk_exposure_pct ?? 0).toFixed(1)}%`, tone: (val?.risk_exposure_pct ?? 0) > 45 ? 'text-amber-400' : 'text-teal-300' },
                      { label: 'Treasury Cash (เงินสดคลัง)', value: formatThb(snapshot.player.treasury_cash), tone: 'text-slate-100' },
                    ].map((kpi) => (
                      <div
                        key={kpi.label}
                        className="bg-[#0B1226] border border-slate-800 rounded-xl p-3.5"
                      >
                        <div className="text-[11px] text-slate-400 truncate">{kpi.label}</div>
                        <div className={`text-base sm:text-lg font-bold mt-1 ${kpi.tone}`}>
                          {kpi.value}
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Interactive Valuation History & Allocation Breakdown */}
                  <EmpireValuationChart
                    valuations={snapshot.empire_valuations}
                    assets={snapshot.persistent_assets}
                  />

                  {/* Persistent Asset Marketplace (All 10 Types) */}
                  <section className="bg-[#0B1226] border border-slate-800 rounded-xl p-4 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <div className="text-[11px] uppercase tracking-[0.16em] text-amber-400 font-semibold">
                          Persistent Asset Acquisition · 10 Asset Classes
                        </div>
                        <h3 className="text-base font-bold text-slate-100">
                          ตลาดซื้อสินทรัพย์ถาวรเข้าสู่อาณาจักร (บันทึกถาวรข้ามรอบเกม + สร้างอาคาร 3D ทันที)
                        </h3>
                      </div>
                      <input
                        type="text"
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                        placeholder="ค้นหาชื่อสินทรัพย์..."
                        className="px-3 py-1.5 rounded-lg bg-[#050814] border border-slate-700 text-xs text-slate-100 placeholder:text-slate-500 w-56 focus:outline-none focus:border-cyan-400"
                      />
                    </div>

                    {/* Type Filter Tabs */}
                    <div className="flex flex-wrap gap-1.5">
                      {ASSET_TYPE_FILTERS.map((f) => (
                        <button
                          key={f.id}
                          type="button"
                          onClick={() => setCatalogFilter(f.id)}
                          className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-colors border ${
                            catalogFilter === f.id
                              ? 'bg-cyan-500/20 border-cyan-400/50 text-cyan-200'
                              : 'bg-slate-900/70 border-slate-800 text-slate-400 hover:text-slate-200'
                          }`}
                        >
                          {f.label}
                        </button>
                      ))}
                    </div>

                    {/* Catalog Grid */}
                    <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3">
                      {filteredCatalog.map((item) => {
                        const typeMeta = ASSET_TYPE_META[item.asset_type];
                        const netCycle = item.base_income - item.base_expenses;
                        const canAfford = snapshot.player.treasury_cash >= item.base_price;
                        const ownedQty = snapshot.persistent_assets.filter(
                          (a) => a.catalog_id === item.catalog_id
                        ).length;
                        return (
                          <div
                            key={item.catalog_id}
                            className="bg-[#070D1F] border border-slate-800 hover:border-amber-400/35 rounded-xl p-3.5 flex flex-col justify-between transition-colors"
                          >
                            <div>
                              <div className="flex items-center justify-between gap-2 text-[11px]">
                                <span
                                  className="font-semibold"
                                  style={{ color: typeMeta.color }}
                                >
                                  {typeMeta.labelTh}
                                </span>
                                <span className="text-slate-500">
                                  {CITY_DISTRICTS[item.district].nameTh}
                                </span>
                              </div>
                              <h4 className="text-sm font-bold text-slate-100 mt-1">
                                {item.name_th}
                              </h4>
                              <p className="text-[11px] text-slate-400 mt-1 leading-relaxed">
                                {item.description_th}
                              </p>

                              <div className="grid grid-cols-2 gap-2 mt-3 pt-2.5 border-t border-slate-800/80 text-xs tabular-nums">
                                <div>
                                  <div className="text-[10px] text-slate-500">ราคาเข้าซื้อ</div>
                                  <div className="font-bold text-amber-300">
                                    {formatThb(item.base_price)}
                                  </div>
                                </div>
                                <div>
                                  <div className="text-[10px] text-slate-500">กำไรสุทธิ / รอบ</div>
                                  <div className="font-bold text-emerald-400">
                                    +{formatThb(netCycle)}
                                  </div>
                                </div>
                              </div>
                            </div>

                            <div className="mt-3 flex items-center justify-between gap-2">
                              <span className="text-[11px] text-slate-400 tabular-nums">
                                ครอบครองแล้ว: <strong className="text-slate-200">{ownedQty}</strong>
                              </span>
                              <button
                                type="button"
                                disabled={!canAfford || busyAction !== null}
                                onClick={() => void handlePurchase(item.catalog_id, item.base_price)}
                                className="px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 disabled:bg-slate-800 disabled:text-slate-500 text-slate-950 font-bold text-xs transition-colors whitespace-nowrap"
                              >
                                {busyAction === `buy_${item.catalog_id}` ? 'กำลังซื้อ...' : 'ซื้อเข้าอาณาจักร'}
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </section>

                  {/* Recent Audit Transactions & Game Sessions Table */}
                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                    <div className="lg:col-span-7 bg-[#0B1226] border border-slate-800 rounded-xl p-4">
                      <h3 className="text-sm font-bold text-slate-100 mb-3">
                        บันทึกธุรกรรมทางการเงิน (Financial Transactions Audit Trail)
                      </h3>
                      <div className="overflow-x-auto max-h-56 overflow-y-auto">
                        <table className="w-full text-xs text-left tabular-nums">
                          <thead className="text-[11px] text-slate-400 border-b border-slate-800">
                            <tr>
                              <th className="py-2 pr-3">รายการ</th>
                              <th className="py-2 pr-3 text-right">จำนวนเงิน</th>
                              <th className="py-2 text-right">คงเหลือ</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-800/70">
                            {snapshot.financial_transactions.slice(0, 12).map((tx) => (
                              <tr key={tx.tx_id} className="hover:bg-slate-900/50">
                                <td className="py-2 pr-3 text-slate-200">
                                  <div>{tx.description}</div>
                                  <div className="text-[10px] text-slate-500">
                                    {new Date(tx.timestamp).toLocaleString('th-TH')}
                                  </div>
                                </td>
                                <td
                                  className={`py-2 pr-3 text-right font-semibold ${
                                    tx.amount >= 0 ? 'text-emerald-400' : 'text-amber-300'
                                  }`}
                                >
                                  {tx.amount >= 0 ? '+' : ''}
                                  {formatThb(tx.amount)}
                                </td>
                                <td className="py-2 text-right text-slate-300">
                                  {formatThb(tx.balance_after)}
                                </td>
                              </tr>
                            ))}
                            {snapshot.financial_transactions.length === 0 && (
                              <tr>
                                <td colSpan={3} className="py-6 text-center text-slate-500">
                                  ยังไม่มีรายการธุรกรรม
                                </td>
                              </tr>
                            )}
                          </tbody>
                        </table>
                      </div>
                    </div>

                    <div className="lg:col-span-5 bg-[#0B1226] border border-slate-800 rounded-xl p-4">
                      <h3 className="text-sm font-bold text-slate-100 mb-3">
                        ประวัติรอบเกมที่เชื่อมโยง (Game Sessions — ทรัพย์สินถาวรไม่ถูกลบ)
                      </h3>
                      <div className="space-y-2 max-h-56 overflow-y-auto">
                        {snapshot.game_sessions.slice(0, 8).map((s) => (
                          <div
                            key={s.session_id}
                            className="p-2.5 rounded-lg bg-[#070D1F] border border-slate-800 text-xs flex items-center justify-between gap-2 tabular-nums"
                          >
                            <div>
                              <div className="font-semibold text-slate-100">
                                {s.match_name} <span className="text-cyan-400">#{s.room_code}</span>
                              </div>
                              <div className="text-[10px] text-slate-400 mt-0.5">
                                {new Date(s.started_at).toLocaleString('th-TH')}
                              </div>
                            </div>
                            <div className="text-right">
                              <div className="text-emerald-400 font-semibold">
                                รักษาทรัพย์สิน {s.persistent_assets_preserved_count} แห่ง
                              </div>
                              <div className="text-[10px] text-slate-400 uppercase">{s.status}</div>
                            </div>
                          </div>
                        ))}
                        {snapshot.game_sessions.length === 0 && (
                          <div className="py-6 text-center text-xs text-slate-500">
                            กด &ldquo;เริ่มเกมรอบใหม่&rdquo; เพื่อทดสอบว่าสินทรัพย์ถาวรทั้งหมดคงอยู่ครบถ้วน
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* ========================================================= */}
              {/* MODULE 2: BILLIONAIRE JOURNEY (ACHIEVEMENT TIMELINE)      */}
              {/* ========================================================= */}
              {activeTab === 'journey' && (
                <div className="max-w-5xl mx-auto space-y-6">
                  <div className="bg-[#0B1226] border border-amber-400/25 rounded-xl p-5 flex flex-wrap items-center justify-between gap-4">
                    <div>
                      <div className="text-[11px] uppercase tracking-[0.18em] text-amber-400 font-semibold">
                        Billionaire Journey · Permanent Legacy Timeline
                      </div>
                      <h3 className="text-lg font-bold text-slate-100 mt-0.5">
                        เส้นทางสู่ทำเนียบมหาเศรษฐีพันล้าน
                      </h3>
                      <p className="text-xs text-slate-400 mt-1">
                        ทุกความสำเร็จถูกบันทึกพร้อมวันที่ปลดล็อกถาวรในฐานข้อมูลและติดตามคุณข้ามทุกเกม
                      </p>
                    </div>
                    <div className="flex items-center gap-6 tabular-nums">
                      <div>
                        <div className="text-[11px] text-slate-400">ปลดล็อกแล้ว</div>
                        <div className="text-2xl font-bold text-amber-300">
                          {unlockedCount} / {snapshot.achievements.length}
                        </div>
                      </div>
                      <div>
                        <div className="text-[11px] text-slate-400">รายได้สะสมตลอดชีพ</div>
                        <div className="text-xl font-bold text-emerald-400">
                          {formatThb(snapshot.player.lifetime_earnings)}
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Vertical Achievement Timeline */}
                  <div className="relative pl-6 sm:pl-8 space-y-4 before:content-[''] before:absolute before:left-2.5 sm:before:left-3.5 before:top-3 before:bottom-3 before:w-px before:bg-slate-800">
                    {snapshot.achievements.map((ach, idx) => {
                      const pct = Math.min(100, Math.round((ach.current_value / Math.max(1, ach.target_value)) * 100));
                      return (
                        <div
                          key={ach.achievement_id}
                          className={`relative rounded-xl border p-4 transition-colors ${
                            ach.unlocked
                              ? 'bg-[#0C162E] border-amber-400/45'
                              : 'bg-[#080E1E] border-slate-800/90'
                          }`}
                        >
                          {/* Timeline Node Marker */}
                          <div
                            className={`absolute -left-6 sm:-left-8 top-5 w-5 h-5 rounded-full flex items-center justify-center border ${
                              ach.unlocked
                                ? 'bg-amber-500 border-amber-300 text-slate-950'
                                : 'bg-slate-900 border-slate-700 text-slate-500'
                            }`}
                          >
                            {ach.unlocked ? (
                              <CheckCircle2 className="w-3.5 h-3.5" />
                            ) : (
                              <Lock className="w-3 h-3" />
                            )}
                          </div>

                          <div className="flex flex-wrap items-start justify-between gap-3">
                            <div>
                              <div className="flex items-center gap-2 text-[11px] uppercase tracking-wider">
                                <span className="text-slate-500 font-mono">STEP 0{idx + 1}</span>
                                <span className={ach.unlocked ? 'text-amber-400 font-semibold' : 'text-slate-500'}>
                                  {ach.title_en}
                                </span>
                              </div>
                              <h4 className="text-base font-bold text-slate-100 mt-0.5">
                                {ach.title_th}
                              </h4>
                              <p className="text-xs text-slate-400 mt-1">{ach.description_th}</p>
                            </div>
                            <div className="text-right tabular-nums">
                              {ach.unlocked && ach.unlocked_at ? (
                                <div>
                                  <div className="text-xs font-bold text-emerald-400">ปลดล็อกถาวรแล้ว</div>
                                  <div className="text-[11px] text-slate-400 mt-0.5">
                                    {new Date(ach.unlocked_at).toLocaleString('th-TH')}
                                  </div>
                                </div>
                              ) : (
                                <div className="text-xs font-semibold text-cyan-300">{pct}%</div>
                              )}
                            </div>
                          </div>

                          {/* Progress Bar */}
                          <div className="mt-3">
                            <div className="h-2 rounded-full bg-slate-900 overflow-hidden border border-slate-800">
                              <div
                                className={`h-full transition-all duration-500 ${
                                  ach.unlocked ? 'bg-amber-400' : 'bg-cyan-500'
                                }`}
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                            <div className="flex justify-between text-[11px] text-slate-400 mt-1 tabular-nums">
                              <span>ปัจจุบัน: {ach.current_value.toLocaleString('th-TH')}</span>
                              <span>เป้าหมาย: {ach.target_value.toLocaleString('th-TH')}</span>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* ========================================================= */}
              {/* MODULE 3: PROPERTY SHOWCASE (3D 360° MODEL VIEWER)        */}
              {/* ========================================================= */}
              {activeTab === 'showcase' && (
                <div className="h-full min-h-[540px] grid grid-cols-1 lg:grid-cols-12 gap-4">
                  {/* Left: Owned Asset Selector */}
                  <div className="lg:col-span-3 bg-[#0B1226] border border-slate-800 rounded-xl p-3 flex flex-col max-h-[680px]">
                    <div className="text-[11px] uppercase tracking-[0.16em] text-amber-400 font-semibold px-1">
                      Owned Assets ({snapshot.persistent_assets.length})
                    </div>
                    <p className="text-xs text-slate-400 px-1 mb-2.5">
                      เลือกทรัพย์สินเพื่อหมุนชม 3D 360° และอัปเกรด
                    </p>
                    <div className="flex-1 overflow-y-auto space-y-1.5 pr-1">
                      {snapshot.persistent_assets.map((asset) => {
                        const active = selectedAsset?.asset_id === asset.asset_id;
                        return (
                          <button
                            key={asset.asset_id}
                            type="button"
                            onClick={() => setSelectedAssetId(asset.asset_id)}
                            className={`w-full text-left p-2.5 rounded-lg border transition-colors ${
                              active
                                ? 'bg-amber-500/15 border-amber-400/50'
                                : 'bg-[#070D1F] border-slate-800 hover:border-slate-700'
                            }`}
                          >
                            <div className="flex items-center justify-between text-[10px]">
                              <span style={{ color: ASSET_TYPE_META[asset.asset_type].color }}>
                                {ASSET_TYPE_META[asset.asset_type].labelTh}
                              </span>
                              <span className="text-amber-300 font-mono font-bold">
                                Lv.{asset.asset_level}
                              </span>
                            </div>
                            <div className="text-xs font-bold text-slate-100 truncate mt-0.5">
                              {asset.name_th}
                            </div>
                            <div className="text-[11px] text-slate-400 tabular-nums mt-0.5">
                              {formatThb(asset.current_value)}
                            </div>
                          </button>
                        );
                      })}
                      {snapshot.persistent_assets.length === 0 && (
                        <div className="py-10 text-center text-xs text-slate-400 space-y-2">
                          <p>คุณยังไม่ได้ครอบครองสินทรัพย์ถาวร</p>
                          <button
                            type="button"
                            onClick={() => setActiveTab('portfolio')}
                            className="px-3 py-1.5 rounded-lg bg-amber-500 text-slate-950 font-bold"
                          >
                            ไปที่ตลาดสินทรัพย์
                          </button>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Center: 360° Interactive 3D Stage */}
                  <div className="lg:col-span-5 min-h-[380px] lg:min-h-[560px]">
                    {selectedAsset ? (
                      <PropertyShowcase3D
                        modelId={selectedAsset.visual_model_id}
                        assetLevel={selectedAsset.asset_level}
                        accentColor={ASSET_TYPE_META[selectedAsset.asset_type].color}
                        assetName={selectedAsset.name_th}
                      />
                    ) : (
                      <div className="w-full h-full min-h-[380px] rounded-xl bg-[#0B1226] border border-slate-800 flex items-center justify-center text-sm text-slate-400">
                        เข้าซื้อสินทรัพย์แรกเพื่อเปิดชมโมเดล 3D 360°
                      </div>
                    )}
                  </div>

                  {/* Right: Property Info, Valuation, Rental Income, Upgrade & Purchase History */}
                  <div className="lg:col-span-4 bg-[#0B1226] border border-slate-800 rounded-xl p-4 flex flex-col justify-between max-h-[680px] overflow-y-auto">
                    {selectedAsset ? (
                      <div className="space-y-4">
                        <div>
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[11px] uppercase tracking-[0.15em] text-cyan-400 font-semibold">
                              {CITY_DISTRICTS[selectedAsset.district].nameTh}
                            </span>
                            <span className="text-xs font-mono font-bold text-amber-300">
                              LEVEL {selectedAsset.asset_level} / 5
                            </span>
                          </div>
                          <h3 className="text-lg font-bold text-slate-100 mt-0.5">
                            {selectedAsset.name_th}
                          </h3>
                          <p className="text-xs text-slate-400">{selectedAsset.name_en}</p>
                        </div>

                        <div className="grid grid-cols-2 gap-2.5 text-xs tabular-nums">
                          <div className="p-3 rounded-lg bg-[#070D1F] border border-slate-800">
                            <div className="text-slate-400 text-[10px]">มูลค่าประเมินปัจจุบัน</div>
                            <div className="text-sm font-bold text-amber-300 mt-0.5">
                              {formatThb(selectedAsset.current_value)}
                            </div>
                          </div>
                          <div className="p-3 rounded-lg bg-[#070D1F] border border-slate-800">
                            <div className="text-slate-400 text-[10px]">ราคาซื้อเดิม</div>
                            <div className="text-sm font-bold text-slate-200 mt-0.5">
                              {formatThb(selectedAsset.purchase_price)}
                            </div>
                          </div>
                          <div className="p-3 rounded-lg bg-[#070D1F] border border-slate-800">
                            <div className="text-slate-400 text-[10px]">รายได้ค่าเช่า/ปันผล</div>
                            <div className="text-sm font-bold text-emerald-400 mt-0.5">
                              +{formatThb(selectedAsset.income)}
                            </div>
                          </div>
                          <div className="p-3 rounded-lg bg-[#070D1F] border border-slate-800">
                            <div className="text-slate-400 text-[10px]">ค่าดูแล/ดำเนินการ</div>
                            <div className="text-sm font-bold text-orange-300 mt-0.5">
                              -{formatThb(selectedAsset.expenses)}
                            </div>
                          </div>
                        </div>

                        {/* Upgrade & Liquidation Controls */}
                        <div className="p-3.5 rounded-xl bg-[#070D1F] border border-amber-400/25 space-y-2.5">
                          <div className="flex items-center justify-between text-xs">
                            <span className="font-semibold text-slate-200 flex items-center gap-1.5">
                              <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                              ระบบอัปเกรดสถาปัตยกรรม 3D
                            </span>
                            <span className="text-amber-300 tabular-nums font-bold">
                              {selectedAsset.asset_level >= 5
                                ? 'MAX LEVEL'
                                : formatThb(
                                    computeUpgradeCost(
                                      selectedAsset.purchase_price,
                                      selectedAsset.asset_level
                                    )
                                  )}
                            </span>
                          </div>
                          <div className="flex gap-2">
                            <button
                              type="button"
                              disabled={
                                selectedAsset.asset_level >= 5 ||
                                busyAction !== null ||
                                snapshot.player.treasury_cash <
                                  computeUpgradeCost(
                                    selectedAsset.purchase_price,
                                    selectedAsset.asset_level
                                  )
                              }
                              onClick={() => void handleUpgrade(selectedAsset.asset_id)}
                              className="flex-1 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 disabled:bg-slate-800 disabled:text-slate-500 text-slate-950 font-bold text-xs transition-colors flex items-center justify-center gap-1"
                            >
                              <ArrowUpRight className="w-3.5 h-3.5" />
                              <span>
                                {selectedAsset.asset_level >= 5
                                  ? 'ระดับสูงสุดแล้ว'
                                  : `อัปเกรดเป็น Lv.${selectedAsset.asset_level + 1}`}
                              </span>
                            </button>
                            <button
                              type="button"
                              disabled={busyAction !== null}
                              onClick={() => void handleSell(selectedAsset.asset_id)}
                              title="ขายสินทรัพย์รับเงินสด 92% ของมูลค่าปัจจุบัน"
                              className="px-3 py-2 rounded-lg bg-rose-950/60 hover:bg-rose-900/70 border border-rose-500/35 text-rose-200 text-xs font-semibold flex items-center gap-1"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              <span>ขาย</span>
                            </button>
                          </div>
                        </div>

                        {/* Purchase & Upgrade History */}
                        <div>
                          <div className="text-[11px] uppercase tracking-[0.14em] text-slate-400 font-semibold mb-2">
                            Purchase &amp; Upgrade History
                          </div>
                          <div className="space-y-1.5 max-h-44 overflow-y-auto pr-1">
                            {selectedAsset.history.map((ev) => (
                              <div
                                key={ev.event_id}
                                className="p-2 rounded-lg bg-[#070D1F] border border-slate-800/80 text-xs"
                              >
                                <div className="text-slate-200">{ev.note}</div>
                                <div className="text-[10px] text-slate-500 mt-0.5 tabular-nums">
                                  {new Date(ev.timestamp).toLocaleString('th-TH')} · Lv.{ev.level_after}
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      </div>
                    ) : (
                      <div className="text-xs text-slate-500 text-center py-12">
                        เลือกสินทรัพย์เพื่อดูรายละเอียดและประวัติการถือครอง
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* ========================================================= */}
              {/* MODULE 4: BUSINESS EMPIRE (CORPORATE + STOCKS/BONDS)      */}
              {/* ========================================================= */}
              {activeTab === 'business' && (
                <div className="space-y-5">
                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                    {/* Corporate Hierarchy (Parent Companies & Subsidiaries) */}
                    <div className="lg:col-span-8 bg-[#0B1226] border border-slate-800 rounded-xl p-4 space-y-4">
                      <div className="flex items-center justify-between">
                        <div>
                          <div className="text-[11px] uppercase tracking-[0.16em] text-amber-400 font-semibold">
                            Corporate Hierarchy &amp; Subsidiaries
                          </div>
                          <h3 className="text-base font-bold text-slate-100">
                            โครงสร้างเครือบริษัทแม่และบริษัทลูก ({snapshot.businesses.length} กิจการ)
                          </h3>
                        </div>
                      </div>

                      {parentBusinesses.length === 0 ? (
                        <div className="py-10 text-center text-xs text-slate-400 space-y-2 border border-dashed border-slate-800 rounded-xl">
                          <p>ยังไม่มีบริษัทหรือโรงงานในเครืออาณาจักร</p>
                          <button
                            type="button"
                            onClick={() => {
                              setCatalogFilter('company');
                              setActiveTab('portfolio');
                            }}
                            className="px-3.5 py-1.5 rounded-lg bg-amber-500 text-slate-950 font-bold"
                          >
                            เข้าซื้อบริษัทแม่แห่งแรก
                          </button>
                        </div>
                      ) : (
                        <div className="space-y-3">
                          {parentBusinesses.map((parent) => {
                            const subs = snapshot.businesses.filter(
                              (b) => b.parent_business_id === parent.business_id
                            );
                            const netOp = parent.revenue - parent.operating_expenses;
                            return (
                              <div
                                key={parent.business_id}
                                className="rounded-xl bg-[#070D1F] border border-slate-800 p-4 space-y-3"
                              >
                                <div className="flex flex-wrap items-start justify-between gap-2">
                                  <div>
                                    <div className="text-[10px] uppercase tracking-wider text-cyan-400 font-semibold">
                                      Parent Corporation · {parent.sector} · ถือหุ้น {parent.ownership_pct}%
                                    </div>
                                    <h4 className="text-sm font-bold text-slate-100 mt-0.5">
                                      {parent.name_th}
                                    </h4>
                                  </div>
                                  <div className="text-right tabular-nums">
                                    <div className="text-[10px] text-slate-400">มูลค่าบริษัท (Valuation)</div>
                                    <div className="text-sm font-bold text-amber-300">
                                      {formatThb(parent.valuation)}
                                    </div>
                                  </div>
                                </div>

                                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs tabular-nums">
                                  <div className="p-2 rounded bg-slate-900/80 border border-slate-800">
                                    <div className="text-[10px] text-slate-400">รายได้ธุรกิจ</div>
                                    <div className="font-bold text-emerald-400">+{formatThb(parent.revenue)}</div>
                                  </div>
                                  <div className="p-2 rounded bg-slate-900/80 border border-slate-800">
                                    <div className="text-[10px] text-slate-400">ค่าดำเนินงาน</div>
                                    <div className="font-bold text-orange-300">-{formatThb(parent.operating_expenses)}</div>
                                  </div>
                                  <div className="p-2 rounded bg-slate-900/80 border border-slate-800">
                                    <div className="text-[10px] text-slate-400">กำไร / ปันผล</div>
                                    <div className="font-bold text-cyan-300">+{formatThb(netOp)}</div>
                                  </div>
                                  <div className="p-2 rounded bg-slate-900/80 border border-slate-800">
                                    <div className="text-[10px] text-slate-400">Performance / พนักงาน</div>
                                    <div className="font-bold text-slate-100">
                                      {parent.performance_score}/100 · {parent.employees} คน
                                    </div>
                                  </div>
                                </div>

                                {/* Subsidiaries Branch */}
                                {subs.length > 0 && (
                                  <div className="pl-4 border-l-2 border-cyan-500/40 space-y-2 pt-1">
                                    {subs.map((sub) => (
                                      <div
                                        key={sub.business_id}
                                        className="p-2.5 rounded-lg bg-slate-900/70 border border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs tabular-nums"
                                      >
                                        <div>
                                          <div className="text-[10px] text-indigo-300 font-semibold">
                                            Subsidiary · {sub.sector} · ถือหุ้น {sub.ownership_pct}%
                                          </div>
                                          <div className="font-bold text-slate-100">{sub.name_th}</div>
                                        </div>
                                        <div className="flex items-center gap-4">
                                          <span className="text-amber-300 font-semibold">
                                            มูลค่า {formatThb(sub.valuation)}
                                          </span>
                                          <span className="text-emerald-400 font-semibold">
                                            ปันผล +{formatThb(sub.dividends_per_cycle)}
                                          </span>
                                        </div>
                                      </div>
                                    ))}
                                  </div>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>

                    {/* Establish Subsidiary Form */}
                    <div className="lg:col-span-4 bg-[#0B1226] border border-slate-800 rounded-xl p-4">
                      <div className="text-[11px] uppercase tracking-[0.16em] text-cyan-400 font-semibold">
                        Corporate Expansion
                      </div>
                      <h3 className="text-sm font-bold text-slate-100 mb-3">
                        จัดตั้งบริษัทลูกในเครือ (Subsidiary)
                      </h3>

                      <form onSubmit={handleCreateSubsidiary} className="space-y-3 text-xs">
                        <div>
                          <label className="block text-slate-400 mb-1">บริษัทแม่ (Parent Company)</label>
                          <select
                            value={subParentId || parentBusinesses[0]?.business_id || ''}
                            onChange={(e) => setSubParentId(e.target.value)}
                            className="w-full px-3 py-2 rounded-lg bg-[#050814] border border-slate-700 text-slate-100"
                          >
                            {parentBusinesses.length === 0 && (
                              <option value="">— ยังไม่มีบริษัทแม่ —</option>
                            )}
                            {parentBusinesses.map((b) => (
                              <option key={b.business_id} value={b.business_id}>
                                {b.name_th}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div>
                          <label className="block text-slate-400 mb-1">ชื่อบริษัทลูก</label>
                          <input
                            type="text"
                            required
                            maxLength={60}
                            value={subName}
                            onChange={(e) => setSubName(e.target.value)}
                            placeholder="เช่น นีโอ คลาวด์ โลจิสติกส์ จำกัด"
                            className="w-full px-3 py-2 rounded-lg bg-[#050814] border border-slate-700 text-slate-100"
                          />
                        </div>

                        <div>
                          <label className="block text-slate-400 mb-1">กลุ่มอุตสาหกรรม (Sector)</label>
                          <input
                            type="text"
                            maxLength={48}
                            value={subSector}
                            onChange={(e) => setSubSector(e.target.value)}
                            className="w-full px-3 py-2 rounded-lg bg-[#050814] border border-slate-700 text-slate-100"
                          />
                        </div>

                        <div>
                          <label className="block text-slate-400 mb-1 tabular-nums">
                            สัดส่วนการถือหุ้น: <strong className="text-amber-300">{subOwnershipPct}%</strong>
                          </label>
                          <input
                            type="range"
                            min={51}
                            max={100}
                            value={subOwnershipPct}
                            onChange={(e) => setSubOwnershipPct(Number(e.target.value))}
                            className="w-full accent-amber-400"
                          />
                        </div>

                        <button
                          type="submit"
                          disabled={parentBusinesses.length === 0 || busyAction !== null || subName.trim().length < 2}
                          className="w-full py-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 disabled:bg-slate-800 disabled:text-slate-500 text-slate-950 font-bold flex items-center justify-center gap-1.5 transition-colors"
                        >
                          <Plus className="w-4 h-4" />
                          <span>จัดตั้งบริษัทลูกและสร้างอาคารสำนักงาน 3D</span>
                        </button>
                      </form>
                    </div>
                  </div>

                  {/* Stock & Bond Holdings Table */}
                  <div className="bg-[#0B1226] border border-slate-800 rounded-xl p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                      <div>
                        <div className="text-[11px] uppercase tracking-[0.16em] text-cyan-400 font-semibold">
                          Investment Portfolio · Stocks &amp; Sovereign Bonds
                        </div>
                        <h3 className="text-base font-bold text-slate-100">
                          พอร์ตการถือครองหุ้นและพันธบัตร ({snapshot.investment_portfolios.length} รายการ)
                        </h3>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setCatalogFilter('stock');
                          setActiveTab('portfolio');
                        }}
                        className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-400/40 text-cyan-200 text-xs font-semibold"
                      >
                        <TrendingUp className="w-3.5 h-3.5" />
                        <span>ซื้อหุ้น / พันธบัตรเพิ่ม</span>
                      </button>
                    </div>

                    <div className="overflow-x-auto">
                      <table className="w-full text-xs text-left tabular-nums">
                        <thead className="text-[11px] text-slate-400 border-b border-slate-800">
                          <tr>
                            <th className="py-2 pr-3">หลักทรัพย์</th>
                            <th className="py-2 pr-3">ประเภท</th>
                            <th className="py-2 pr-3 text-right">จำนวนหน่วย</th>
                            <th className="py-2 pr-3 text-right">ต้นทุนเฉลี่ย</th>
                            <th className="py-2 pr-3 text-right">ราคาตลาด</th>
                            <th className="py-2 pr-3 text-right">ปันผล / รอบ</th>
                            <th className="py-2 text-right">Yield %</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-800/70">
                          {snapshot.investment_portfolios.map((inv) => (
                            <tr key={inv.holding_id} className="hover:bg-slate-900/50">
                              <td className="py-2.5 pr-3">
                                <span className="font-mono font-bold text-cyan-300 mr-2">{inv.ticker}</span>
                                <span className="text-slate-200">{inv.name_th}</span>
                              </td>
                              <td className="py-2.5 pr-3 uppercase text-slate-400">{inv.instrument_type}</td>
                              <td className="py-2.5 pr-3 text-right text-slate-200">
                                {inv.shares.toLocaleString('th-TH')}
                              </td>
                              <td className="py-2.5 pr-3 text-right text-slate-400">
                                {formatThb(inv.avg_cost)}
                              </td>
                              <td className="py-2.5 pr-3 text-right font-semibold text-amber-300">
                                {formatThb(inv.current_price)}
                              </td>
                              <td className="py-2.5 pr-3 text-right font-semibold text-emerald-400">
                                +{formatThb(inv.coupon_income)}
                              </td>
                              <td className="py-2.5 text-right text-cyan-200">
                                {inv.dividend_yield_pct.toFixed(1)}%
                              </td>
                            </tr>
                          ))}
                          {snapshot.investment_portfolios.length === 0 && (
                            <tr>
                              <td colSpan={7} className="py-8 text-center text-slate-500">
                                ยังไม่มีหุ้นหรือพันธบัตรในพอร์ตการลงทุน
                              </td>
                            </tr>
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              )}

              {/* ========================================================= */}
              {/* MODULE 5: LIVING TYCOON CITY (3D 6-DISTRICT MINIATURE)    */}
              {/* ========================================================= */}
              {activeTab === 'city' && (
                <div className="h-[calc(94vh-175px)] min-h-[500px]">
                  <LivingTycoonCity3D
                    cityInstances={snapshot.city_visual_instances}
                    assets={snapshot.persistent_assets}
                    selectedAssetId={selectedAssetId}
                    onSelectAsset={(id) => setSelectedAssetId(id)}
                    onOpenShowcase={(id) => {
                      setSelectedAssetId(id);
                      setActiveTab('showcase');
                    }}
                  />
                </div>
              )}
            </>
          )}
        </main>
      </div>
    </div>
  );
};
