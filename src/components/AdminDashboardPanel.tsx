import React, { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  Megaphone,
  Play,
  Plus,
  ShieldAlert,
  Sliders,
  Trash2,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import {
  AI_DIFFICULTY_LABELS,
  AI_STRATEGY_LABELS,
  ECONOMIC_STATE_LABELS,
  formatCurrency,
} from '../shared/gameCatalog.ts';
import type { AuditAlert, EconomySimulationReport } from '../shared/types.ts';
import {
  fetchAuditLogs,
  isUserAdmin,
  loadEconomyConfig,
  saveEconomyConfig,
  writeCloudAuditLog,
  type AuditLogDoc,
} from '../lib/firebase.ts';
import type { AnnouncementCtaAction, AnnouncementItem, GameEventItem } from '../shared/neonCatalog.ts';
import { AnnouncementManager, EventManager, LuckyWheelManager } from '../managers';

interface AdminDashboardPanelProps {
  user: User | null;
  liveAuditAlerts: AuditAlert[];
  onClose: () => void;
}

/** ตรงกับ response ของ GET /api/health บน Workers */
interface ServerHealth {
  status: string;
  activeRooms: number;
  runtime?: string;
}

const AUDIT_CATEGORY_LABELS: Record<string, string> = {
  collusion: 'ตรวจจับการสมรู้ร่วมคิด',
  suspicious_transfer: 'การโอนทรัพย์สินผิดปกติ',
  admin_config: 'ปรับค่าพารามิเตอร์ระบบ',
  match_recovery: 'บันทึกและกู้คืนแมตช์',
  rate_limit: 'จำกัดความถี่คำสั่ง',
};

const AUDIT_SEVERITY_LABELS: Record<string, string> = {
  info: 'ทั่วไป',
  warning: 'เตือนภัย',
  critical: 'วิกฤต',
};

export const AdminDashboardPanel: React.FC<AdminDashboardPanelProps> = ({
  user,
  liveAuditAlerts,
  onClose,
}) => {
  const admin = isUserAdmin(user);
  const [simPlayers, setSimPlayers] = useState(6);
  const [simRounds, setSimRounds] = useState(30);
  const [simLoading, setSimLoading] = useState(false);
  const [simReport, setSimReport] = useState<EconomySimulationReport | null>(null);

  const [cloudLogs, setCloudLogs] = useState<AuditLogDoc[]>([]);
  const [serverHealth, setServerHealth] = useState<ServerHealth | null>(null);

  const [cfg, setCfg] = useState({
    startingCapital: 1_000_000,
    baseTaxRate: 0.12,
    baseInterestRate: 0.06,
    inflationTarget: 0.025,
    maxRounds: 30,
    turnTimerSec: 60,
  });
  const [saveMsg, setSaveMsg] = useState('');

  // Neon Hub Admin Schedule Controls (Announcements & Timed Events)
  const [announcements, setAnnouncements] = useState<AnnouncementItem[]>([]);
  const [events, setEvents] = useState<GameEventItem[]>([]);
  const [scheduleMsg, setScheduleMsg] = useState('');
  const [newAnn, setNewAnn] = useState({
    titleTh: '',
    subtitleTh: '',
    bodyTh: '',
    badgeTh: 'ประกาศด่วน',
    ctaLabelTh: 'รายละเอียดเพิ่มเติม',
    ctaAction: 'open_wheel' as AnnouncementCtaAction,
    accentColor: '#00F5FF',
    daysOpen: 7,
  });
  const [newEvt, setNewEvt] = useState({
    titleTh: '',
    subtitleTh: '',
    descriptionTh: '',
    bonusSpinsReward: 2,
    bonusCoinsReward: 300,
    bonusExpReward: 250,
    accentColor: '#FF28C8',
    startsAtLocal: new Date().toISOString().slice(0, 16),
    endsAtLocal: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString().slice(0, 16),
  });

  const adminEmail = admin ? user?.email || undefined : undefined;
  const adminKey = user?.uid || 'admin_panel';

  const refreshSchedule = useCallback(async () => {
    try {
      const hub = await LuckyWheelManager.fetchHubState(adminKey, adminEmail);
      setAnnouncements(hub.announcements);
      setEvents(hub.events);
    } catch {
      // เงียบไว้ — อย่าให้ panel ล้มทั้งหน้าเพราะ hub ล่ม
    }
  }, [adminKey, adminEmail]);

  useEffect(() => {
    fetch('/api/health')
      .then((r) => r.json())
      .then((data: ServerHealth) => setServerHealth(data))
      .catch(() => setServerHealth(null));

    void refreshSchedule();

    if (user) {
      fetchAuditLogs(user).then(setCloudLogs).catch(() => {});
      loadEconomyConfig()
        .then((c) => {
          if (c) {
            setCfg({
              startingCapital: c.startingCapital,
              baseTaxRate: c.baseTaxRate,
              baseInterestRate: c.baseInterestRate,
              inflationTarget: c.inflationTarget,
              maxRounds: c.maxRounds,
              turnTimerSec: c.turnTimerSec,
            });
          }
        })
        .catch(() => {});
    }
  }, [user, refreshSchedule]);

  const runSimulation = async () => {
    setSimLoading(true);
    try {
      const res = await fetch('/api/simulate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ playerCount: simPlayers, rounds: simRounds }),
      });
      const data = await res.json();
      setSimReport(data.report || null);
    } catch {
      setSimReport(null);
    } finally {
      setSimLoading(false);
    }
  };

  const handleSaveConfig = async () => {
    if (!user || !admin) return;
    setSaveMsg('กำลังบันทึก...');
    try {
      await saveEconomyConfig(user, cfg);
      await writeCloudAuditLog(
        user,
        'admin_config',
        'info',
        `อัปเดตค่าตั้งต้นเศรษฐกิจ: ทุนเริ่มต้น ${formatCurrency(cfg.startingCapital)}, ภาษี ${(cfg.baseTaxRate * 100).toFixed(0)}%, จำนวนรอบสูงสุด ${cfg.maxRounds}`,
        'ADMIN'
      );
      setSaveMsg('บันทึกและลงประวัติการตรวจสอบบนคลาวด์เรียบร้อยแล้ว');
      fetchAuditLogs(user).then(setCloudLogs).catch(() => {});
    } catch {
      setSaveMsg('ไม่ได้รับอนุญาต — ต้องเข้าสู่ระบบด้วยสิทธิ์ผู้ดูแลระบบ');
    }
  };

  const handleCreateAnnouncement = async () => {
    if (!admin || !user?.email) return;
    if (!newAnn.titleTh.trim()) {
      setScheduleMsg('กรุณากรอกหัวข้อประกาศ');
      return;
    }
    setScheduleMsg('กำลังสร้างประกาศ...');
    try {
      const now = Date.now();
      const res = await AnnouncementManager.adminCreate(user.email, {
        titleTh: newAnn.titleTh.trim(),
        subtitleTh: newAnn.subtitleTh.trim() || 'ข่าวสารล่าสุดจากทีมงาน',
        bodyTh: newAnn.bodyTh.trim() || newAnn.titleTh.trim(),
        badgeTh: newAnn.badgeTh.trim() || 'ประกาศ',
        ctaLabelTh: newAnn.ctaLabelTh.trim() || 'รายละเอียดเพิ่มเติม',
        ctaAction: newAnn.ctaAction,
        accentColor: newAnn.accentColor,
        startsAt: now,
        endsAt: now + Math.max(1, newAnn.daysOpen) * 24 * 60 * 60 * 1000,
      });
      if (res.ok) {
        setScheduleMsg('สร้างประกาศใหม่เรียบร้อยแล้ว');
        setNewAnn({ ...newAnn, titleTh: '', subtitleTh: '', bodyTh: '' });
        await refreshSchedule();
      } else {
        setScheduleMsg(res.error || 'สร้างประกาศไม่สำเร็จ');
      }
    } catch {
      setScheduleMsg('เชื่อมต่อเซิร์ฟเวอร์ไม่สำเร็จ');
    }
  };

  const handleCreateEvent = async () => {
    if (!admin || !user?.email) return;
    if (!newEvt.titleTh.trim()) {
      setScheduleMsg('กรุณากรอกชื่อกิจกรรม');
      return;
    }
    setScheduleMsg('กำลังตั้งเวลากิจกรรม...');
    try {
      const startsAt = new Date(newEvt.startsAtLocal).getTime();
      const endsAt = new Date(newEvt.endsAtLocal).getTime();
      const res = await EventManager.adminCreateEvent(user.email, {
        titleTh: newEvt.titleTh.trim(),
        subtitleTh: newEvt.subtitleTh.trim() || 'เข้าร่วมรับตั๋วหมุนวงล้อและเหรียญแฟชั่นฟรี',
        descriptionTh: newEvt.descriptionTh.trim() || newEvt.titleTh.trim(),
        bonusSpinsReward: newEvt.bonusSpinsReward,
        bonusCoinsReward: newEvt.bonusCoinsReward,
        bonusExpReward: newEvt.bonusExpReward,
        accentColor: newEvt.accentColor,
        startsAt,
        endsAt,
      });
      if (res.ok) {
        setScheduleMsg('ตั้งเวลากิจกรรมใหม่เรียบร้อยแล้ว');
        setNewEvt({ ...newEvt, titleTh: '', subtitleTh: '', descriptionTh: '' });
        await refreshSchedule();
      } else {
        setScheduleMsg(res.error || 'สร้างกิจกรรมไม่สำเร็จ');
      }
    } catch {
      setScheduleMsg('เชื่อมต่อเซิร์ฟเวอร์ไม่สำเร็จ');
    }
  };

  return (
    <div className="min-h-screen bg-[#070E1B] text-[#F4F7FB] flex flex-col">
      <header className="px-6 py-4 bg-[#0A1326] border-b border-slate-800 flex items-center justify-between gap-4">
        <div>
          <h1 className="text-lg font-bold text-white">ห้องทดลองสมดุลเศรษฐกิจ การป้องกันการโกง และผู้ดูแลระบบ</h1>
          <p className="text-xs text-slate-400">
            บทบาท: {admin ? 'ผู้ดูแลระบบที่ยืนยันแล้ว' : 'ผู้สังเกตการณ์ทดสอบ (อ่านอย่างเดียว)'} · ห้องที่เปิดอยู่:{' '}
            {serverHealth?.activeRooms ?? 0} · รันไทม์: {serverHealth?.runtime ?? '—'}
          </p>
        </div>
        <button
          onClick={onClose}
          className="px-4 py-2 text-xs font-semibold bg-[#162544] border border-slate-700 text-white rounded-lg hover:border-[#D4AF37] whitespace-nowrap shrink-0"
        >
          ย้อนกลับ
        </button>
      </header>

      <main className="flex-1 max-w-6xl w-full mx-auto p-6 space-y-6">
        {/* 1. ระบบจำลองสมดุลเศรษฐกิจอัตโนมัติ */}
        <section className="bg-[#0C162A] border border-slate-800 rounded-xl p-5 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-4">
            <div>
              <h2 className="text-base font-bold text-white flex items-center gap-2">
                <Activity className="w-4 h-4 text-[#F5C84C]" />
                เครื่องมือจำลองสมดุลเศรษฐกิจและทดสอบแรงกดดันอัตโนมัติ
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                จำลองการแข่งขัน AI แบบยุติธรรม 2–10 ผู้เล่นบนเครื่องมือเซิร์ฟเวอร์ เพื่อตรวจสอบเงินเฟ้อ ความเหลื่อมล้ำ และความถูกต้องของสมุดบัญชี
              </p>
            </div>
            <div className="flex items-center gap-3">
              <select
                value={simPlayers}
                onChange={(e) => setSimPlayers(Number(e.target.value))}
                className="px-3 py-1.5 text-xs bg-[#08101F] border border-slate-700 rounded-lg text-white"
              >
                {[2, 4, 6, 10].map((n) => (
                  <option key={n} value={n}>
                    {n} ผู้เล่น
                  </option>
                ))}
              </select>
              <select
                value={simRounds}
                onChange={(e) => setSimRounds(Number(e.target.value))}
                className="px-3 py-1.5 text-xs bg-[#08101F] border border-slate-700 rounded-lg text-white"
              >
                {[15, 30, 45].map((r) => (
                  <option key={r} value={r}>
                    {r} รอบ
                  </option>
                ))}
              </select>
              <button
                disabled={simLoading}
                onClick={runSimulation}
                className="px-4 py-2 text-xs font-semibold bg-[#D4AF37] text-[#070E1B] rounded-lg hover:bg-[#E5C158] disabled:opacity-50 flex items-center gap-1.5 whitespace-nowrap"
              >
                <Play className="w-3.5 h-3.5 fill-current" />
                {simLoading ? 'กำลังจำลอง...' : 'เริ่มจำลองสมดุล'}
              </button>
            </div>
          </div>

          {simReport && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 text-xs">
                <div className="p-3 bg-[#08101F] border border-slate-800 rounded-lg">
                  <div className="text-slate-400">ความถูกต้องสมุดบัญชี</div>
                  <div className="font-mono font-bold text-emerald-400 mt-1 flex items-center gap-1">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    {simReport.ledgerIntegrityPass ? 'ผ่านการตรวจสอบ' : 'พบข้อผิดพลาด'}
                  </div>
                </div>
                <div className="p-3 bg-[#08101F] border border-slate-800 rounded-lg">
                  <div className="text-slate-400">ภาวะความมั่งคั่งหลุดกรอบ</div>
                  <div
                    className={`font-mono font-bold mt-1 ${
                      simReport.runawayWealthDetected ? 'text-rose-400' : 'text-emerald-400'
                    }`}
                  >
                    {simReport.runawayWealthDetected ? 'พบสัญญาณเตือน' : 'สมดุลดี'}
                  </div>
                </div>
                <div className="p-3 bg-[#08101F] border border-slate-800 rounded-lg">
                  <div className="text-slate-400">เงินเฟ้อท้ายเกม</div>
                  <div className="font-mono font-bold text-white mt-1 tabular-nums">
                    {simReport.finalInflation}% ({ECONOMIC_STATE_LABELS[simReport.finalState] || simReport.finalState})
                  </div>
                </div>
                <div className="p-3 bg-[#08101F] border border-slate-800 rounded-lg">
                  <div className="text-slate-400">ค่าสัมประสิทธิ์จีนี (Gini)</div>
                  <div className="font-mono font-bold text-white mt-1 tabular-nums">{simReport.giniCoefficient}</div>
                </div>
                <div className="p-3 bg-[#08101F] border border-slate-800 rounded-lg">
                  <div className="text-slate-400">มัธยฐาน / ทรัพย์สินสูงสุด</div>
                  <div className="font-mono font-bold text-[#F5C84C] mt-1 tabular-nums">
                    {formatCurrency(simReport.medianNetWorth)} / {formatCurrency(simReport.maxNetWorth)}
                  </div>
                </div>
              </div>

              <div className="border border-slate-800 rounded-lg overflow-hidden">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#0F1C36] text-[11px] text-slate-400">
                    <tr>
                      <th className="py-2 px-3">ผู้บริหาร AI</th>
                      <th className="py-2 px-3">กลยุทธ์</th>
                      <th className="py-2 px-3">ระดับความยาก</th>
                      <th className="py-2 px-3 text-right">โฉนดที่ดิน</th>
                      <th className="py-2 px-3 text-right">กิจการ</th>
                      <th className="py-2 px-3 text-right">ทรัพย์สินสุทธิสุดท้าย</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/70">
                    {simReport.standings.map((row) => (
                      <tr key={row.name}>
                        <td className="py-2 px-3 font-medium text-white">{row.name}</td>
                        <td className="py-2 px-3 text-slate-300">
                          {(AI_STRATEGY_LABELS as Record<string, string>)[row.strategy] || row.strategy}
                        </td>
                        <td className="py-2 px-3 text-slate-300">
                          {(AI_DIFFICULTY_LABELS as Record<string, string>)[row.difficulty] || row.difficulty}
                        </td>
                        <td className="py-2 px-3 text-right font-mono tabular-nums">{row.properties}</td>
                        <td className="py-2 px-3 text-right font-mono tabular-nums">{row.businesses}</td>
                        <td className="py-2 px-3 text-right font-mono tabular-nums font-semibold text-[#F5C84C]">
                          {formatCurrency(row.netWorth)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </section>

        {/* 2. ค่าพารามิเตอร์เศรษฐกิจระดับระบบ + บันทึกการตรวจสอบการโกง */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <section className="lg:col-span-5 bg-[#0C162A] border border-slate-800 rounded-xl p-5 space-y-4">
            <h2 className="text-base font-bold text-white flex items-center gap-2">
              <Sliders className="w-4 h-4 text-[#F5C84C]" />
              พารามิเตอร์เศรษฐกิจหลักของเซิร์ฟเวอร์
            </h2>
            <div className="space-y-3 text-xs">
              <label className="block">
                <span className="text-slate-400">ทุนเริ่มต้นมาตรฐาน (บาท)</span>
                <input
                  type="number"
                  disabled={!admin}
                  value={cfg.startingCapital}
                  onChange={(e) => setCfg({ ...cfg, startingCapital: Number(e.target.value) || 1_000_000 })}
                  className="mt-1 w-full px-3 py-1.5 font-mono bg-[#08101F] border border-slate-700 rounded-lg text-white disabled:opacity-50"
                />
              </label>
              <label className="block">
                <span className="text-slate-400">อัตราภาษีนิติบุคคลพื้นฐาน (0.01 – 0.45)</span>
                <input
                  type="number"
                  step="0.01"
                  disabled={!admin}
                  value={cfg.baseTaxRate}
                  onChange={(e) => setCfg({ ...cfg, baseTaxRate: Number(e.target.value) || 0.12 })}
                  className="mt-1 w-full px-3 py-1.5 font-mono bg-[#08101F] border border-slate-700 rounded-lg text-white disabled:opacity-50"
                />
              </label>
              <label className="block">
                <span className="text-slate-400">อัตราดอกเบี้ยนโยบายอ้างอิง (0.01 – 0.30)</span>
                <input
                  type="number"
                  step="0.005"
                  disabled={!admin}
                  value={cfg.baseInterestRate}
                  onChange={(e) => setCfg({ ...cfg, baseInterestRate: Number(e.target.value) || 0.06 })}
                  className="mt-1 w-full px-3 py-1.5 font-mono bg-[#08101F] border border-slate-700 rounded-lg text-white disabled:opacity-50"
                />
              </label>
              <button
                disabled={!admin}
                onClick={handleSaveConfig}
                className="w-full py-2 text-xs font-semibold bg-[#D4AF37] text-[#070E1B] rounded-lg hover:bg-[#E5C158] disabled:opacity-40"
              >
                {admin ? 'บันทึกและลงประวัติค่าเศรษฐกิจ' : 'ต้องเข้าสู่ระบบด้วยสิทธิ์ผู้ดูแล'}
              </button>
              {saveMsg && <p className="text-[11px] text-emerald-400">{saveMsg}</p>}
            </div>
          </section>

          <section className="lg:col-span-7 bg-[#0C162A] border border-slate-800 rounded-xl p-5 space-y-4">
            <h2 className="text-base font-bold text-white flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 text-rose-400" />
              บันทึกการป้องกันการสมรู้ร่วมคิดและความปลอดภัย
            </h2>
            <div className="space-y-2 max-h-72 overflow-y-auto text-xs">
              {liveAuditAlerts.map((a) => (
                <div key={a.id} className="p-3 bg-[#151D33] border border-rose-800/50 rounded-lg flex gap-3">
                  <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                  <div>
                    <div className="font-semibold text-white">
                      รอบที่ {a.round} · {AUDIT_CATEGORY_LABELS[a.category] || a.category} (
                      {AUDIT_SEVERITY_LABELS[a.severity] || a.severity})
                    </div>
                    <div className="text-slate-300 mt-0.5">{a.message}</div>
                  </div>
                </div>
              ))}
              {cloudLogs.map((log) => (
                <div key={log.logId} className="p-3 bg-[#08101F] border border-slate-800 rounded-lg">
                  <div className="flex justify-between text-[11px] text-slate-400">
                    <span>
                      {log.actorName} · {AUDIT_CATEGORY_LABELS[log.category] || log.category} (
                      {AUDIT_SEVERITY_LABELS[log.severity] || log.severity})
                    </span>
                    <span className="font-mono">{log.roomCode}</span>
                  </div>
                  <div className="text-slate-200 mt-1">{log.message}</div>
                </div>
              ))}
              {liveAuditAlerts.length === 0 && cloudLogs.length === 0 && (
                <div className="text-slate-400 py-4">
                  ยังไม่พบสัญญาณการสมรู้ร่วมคิดหรือความผิดปกติ ธุรกรรมการโอนทั้งหมดอยู่ในกรอบราคาตลาดที่ยุติธรรม
                </div>
              )}
            </div>
          </section>
        </div>

        {/* 3. ระบบจัดการประกาศข่าวสารและตั้งเวลาเปิด-ปิดกิจกรรม (Admin Schedule Controls) */}
        <section className="bg-[#0C162A] border border-[#00F5FF]/35 rounded-xl p-5 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-4">
            <div>
              <h2 className="text-base font-bold text-[#00F5FF] flex items-center gap-2">
                <CalendarClock className="w-4 h-4" />
                ระบบจัดการประกาศข่าวสาร & ตั้งเวลาเปิด–ปิดกิจกรรม (Neon Hub Admin)
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                ตั้งเวลาเปิด-ปิดกิจกรรมอัตโนมัติ ปรับรางวัลตั๋วหมุนวงล้อ และสร้างประกาศ Popup/Ticker แบบเรียลไทม์
              </p>
            </div>
            {scheduleMsg && <span className="text-xs font-semibold text-emerald-400">{scheduleMsg}</span>}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 text-xs">
            {/* Announcements Column */}
            <div className="space-y-3">
              <h3 className="font-bold text-white flex items-center gap-1.5">
                <Megaphone className="w-4 h-4 text-[#FF28C8]" />
                ประกาศข่าวสาร ({announcements.length})
              </h3>
              <div className="p-3.5 rounded-xl bg-[#08101F] border border-slate-800 space-y-2.5">
                <input
                  type="text"
                  disabled={!admin}
                  value={newAnn.titleTh}
                  onChange={(e) => setNewAnn({ ...newAnn, titleTh: e.target.value })}
                  placeholder="หัวข้อประกาศ เช่น กิจกรรมแจกตั๋วหมุนวงล้อสุดสัปดาห์"
                  className="w-full px-3 py-1.5 bg-[#0C162A] border border-slate-700 rounded-lg text-white disabled:opacity-50"
                />
                <input
                  type="text"
                  disabled={!admin}
                  value={newAnn.subtitleTh}
                  onChange={(e) => setNewAnn({ ...newAnn, subtitleTh: e.target.value })}
                  placeholder="คำโปรยสั้นๆ สำหรับแถบข้อความวิ่ง"
                  className="w-full px-3 py-1.5 bg-[#0C162A] border border-slate-700 rounded-lg text-white disabled:opacity-50"
                />
                <div className="grid grid-cols-2 gap-2">
                  <select
                    disabled={!admin}
                    value={newAnn.ctaAction}
                    onChange={(e) => setNewAnn({ ...newAnn, ctaAction: e.target.value as AnnouncementCtaAction })}
                    className="px-2.5 py-1.5 bg-[#0C162A] border border-slate-700 rounded-lg text-white disabled:opacity-50"
                  >
                    <option value="open_wheel">ปุ่มลัด: วงล้อเสี่ยงโชค</option>
                    <option value="open_events">ปุ่มลัด: กิจกรรมพิเศษ</option>
                    <option value="open_dice">ปุ่มลัด: คลังลูกเต๋า 15 แบบ</option>
                    <option value="open_categories">ปุ่มลัด: หมวดกิจการ 15 แบบ</option>
                  </select>
                  <input
                    type="number"
                    min={1}
                    max={90}
                    disabled={!admin}
                    value={newAnn.daysOpen}
                    onChange={(e) => setNewAnn({ ...newAnn, daysOpen: Number(e.target.value) || 7 })}
                    className="px-2.5 py-1.5 bg-[#0C162A] border border-slate-700 rounded-lg text-white disabled:opacity-50"
                    placeholder="จำนวนวันที่แสดง"
                  />
                </div>
                <button
                  type="button"
                  disabled={!admin}
                  onClick={handleCreateAnnouncement}
                  className="w-full py-2 rounded-lg bg-[#00F5FF] text-slate-950 font-bold hover:brightness-110 disabled:opacity-40 flex items-center justify-center gap-1.5"
                >
                  <Plus className="w-3.5 h-3.5" />
                  เพิ่มประกาศใหม่
                </button>
              </div>

              <div className="space-y-2 max-h-56 overflow-y-auto">
                {announcements.map((a) => (
                  <div key={a.id} className="p-3 rounded-lg bg-[#08101F] border border-slate-800 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="font-bold text-white truncate">{a.titleTh}</div>
                      <div className="text-[11px] text-slate-400 truncate">
                        {a.active ? 'เปิดแสดง' : 'ปิดอยู่'} · หมดเขต {new Date(a.endsAt).toLocaleDateString('th-TH')}
                      </div>
                    </div>
                    {admin && user?.email && (
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={async () => {
                            await AnnouncementManager.adminToggle(user.email!, a.id, !a.active);
                            await refreshSchedule();
                          }}
                          className="px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 text-cyan-300"
                        >
                          {a.active ? 'ปิด' : 'เปิด'}
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            await AnnouncementManager.adminDelete(user.email!, a.id);
                            await refreshSchedule();
                          }}
                          className="p-1 rounded bg-rose-950/70 text-rose-300 hover:bg-rose-900"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>

            {/* Timed Events Column */}
            <div className="space-y-3">
              <h3 className="font-bold text-white flex items-center gap-1.5">
                <CalendarClock className="w-4 h-4 text-[#FFD700]" />
                ตารางกิจกรรมเปิด–ปิด ({events.length})
              </h3>
              <div className="p-3.5 rounded-xl bg-[#08101F] border border-slate-800 space-y-2.5">
                <input
                  type="text"
                  disabled={!admin}
                  value={newEvt.titleTh}
                  onChange={(e) => setNewEvt({ ...newEvt, titleTh: e.target.value })}
                  placeholder="ชื่อกิจกรรม เช่น เทศกาลเจ้าสัวคูณสอง"
                  className="w-full px-3 py-1.5 bg-[#0C162A] border border-slate-700 rounded-lg text-white disabled:opacity-50"
                />
                <div className="grid grid-cols-2 gap-2">
                  <label className="block">
                    <span className="text-[11px] text-slate-400">เวลาเปิดกิจกรรม</span>
                    <input
                      type="datetime-local"
                      disabled={!admin}
                      value={newEvt.startsAtLocal}
                      onChange={(e) => setNewEvt({ ...newEvt, startsAtLocal: e.target.value })}
                      className="mt-0.5 w-full px-2 py-1 bg-[#0C162A] border border-slate-700 rounded-lg text-white disabled:opacity-50"
                    />
                  </label>
                  <label className="block">
                    <span className="text-[11px] text-slate-400">เวลาปิดกิจกรรม</span>
                    <input
                      type="datetime-local"
                      disabled={!admin}
                      value={newEvt.endsAtLocal}
                      onChange={(e) => setNewEvt({ ...newEvt, endsAtLocal: e.target.value })}
                      className="mt-0.5 w-full px-2 py-1 bg-[#0C162A] border border-slate-700 rounded-lg text-white disabled:opacity-50"
                    />
                  </label>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <label className="block">
                    <span className="text-[11px] text-slate-400">ตั๋วหมุน</span>
                    <input
                      type="number"
                      min={0}
                      max={10}
                      disabled={!admin}
                      value={newEvt.bonusSpinsReward}
                      onChange={(e) => setNewEvt({ ...newEvt, bonusSpinsReward: Number(e.target.value) || 0 })}
                      className="mt-0.5 w-full px-2 py-1 bg-[#0C162A] border border-slate-700 rounded-lg text-white disabled:opacity-50"
                    />
                  </label>
                  <label className="block">
                    <span className="text-[11px] text-slate-400">เหรียญแฟชั่น</span>
                    <input
                      type="number"
                      min={0}
                      max={3000}
                      disabled={!admin}
                      value={newEvt.bonusCoinsReward}
                      onChange={(e) => setNewEvt({ ...newEvt, bonusCoinsReward: Number(e.target.value) || 0 })}
                      className="mt-0.5 w-full px-2 py-1 bg-[#0C162A] border border-slate-700 rounded-lg text-white disabled:opacity-50"
                    />
                  </label>
                  <label className="block">
                    <span className="text-[11px] text-slate-400">โบนัส EXP</span>
                    <input
                      type="number"
                      min={0}
                      max={5000}
                      disabled={!admin}
                      value={newEvt.bonusExpReward}
                      onChange={(e) => setNewEvt({ ...newEvt, bonusExpReward: Number(e.target.value) || 0 })}
                      className="mt-0.5 w-full px-2 py-1 bg-[#0C162A] border border-slate-700 rounded-lg text-white disabled:opacity-50"
                    />
                  </label>
                </div>
                <button
                  type="button"
                  disabled={!admin}
                  onClick={handleCreateEvent}
                  className="w-full py-2 rounded-lg bg-[#FFD700] text-slate-950 font-bold hover:brightness-110 disabled:opacity-40 flex items-center justify-center gap-1.5"
                >
                  <Plus className="w-3.5 h-3.5" />
                  ตั้งเวลากิจกรรมใหม่
                </button>
              </div>

              <div className="space-y-2 max-h-56 overflow-y-auto">
                {events.map((evt) => (
                  <div key={evt.id} className="p-3 rounded-lg bg-[#08101F] border border-slate-800 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="font-bold text-white truncate">{evt.titleTh}</div>
                      <div className="text-[11px] text-slate-400 truncate">
                        {evt.active ? 'เปิด' : 'ปิด'} · {new Date(evt.startsAt).toLocaleDateString('th-TH')} –{' '}
                        {new Date(evt.endsAt).toLocaleDateString('th-TH')} · {evt.participants.length} คน
                      </div>
                    </div>
                    {admin && user?.email && (
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={async () => {
                            await EventManager.adminUpdateEvent(user.email!, evt.id, { active: !evt.active });
                            await refreshSchedule();
                          }}
                          className="px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 text-[#FFD700]"
                        >
                          {evt.active ? 'ปิด' : 'เปิด'}
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            await EventManager.adminDeleteEvent(user.email!, evt.id);
                            await refreshSchedule();
                          }}
                          className="p-1 rounded bg-rose-950/70 text-rose-300 hover:bg-rose-900"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
};
