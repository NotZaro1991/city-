import React, { useState } from 'react';
import {
  Accessibility,
  Globe,
  Monitor,
  RotateCcw,
  Shield,
  Sliders,
  Type,
  Volume2,
  X,
} from 'lucide-react';
import { ttsEngine } from '../lib/ttsEngine.ts';
import { biText, DEFAULT_GAME_SETTINGS } from '../shared/settings.ts';
import type { GameSettings, GraphicsQuality, TextSizePreset } from '../shared/types.ts';

interface SettingsModalProps {
  settings: GameSettings;
  onUpdate: (next: GameSettings) => void;
  onClose: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({ settings, onUpdate, onClose }) => {
  const [section, setSection] = useState<'graphics' | 'audio' | 'gameplay' | 'language' | 'access'>('graphics');
  const lang = settings.language;

  const patch = (partial: Partial<GameSettings>) => {
    const next = { ...settings, ...partial };
    onUpdate(next);
    if (partial.fullscreen !== undefined) {
      if (partial.fullscreen && document.documentElement.requestFullscreen) {
        document.documentElement.requestFullscreen().catch(() => {});
      } else if (!partial.fullscreen && document.fullscreenElement && document.exitFullscreen) {
        document.exitFullscreen().catch(() => {});
      }
    }
  };

  const navItems = [
    { id: 'graphics' as const, icon: Monitor, th: 'กราฟิกและการแสดงผล', en: 'Graphics & Display' },
    { id: 'audio' as const, icon: Volume2, th: 'เสียง & พากย์ไทย (TTS)', en: 'Audio & Voice TTS' },
    { id: 'gameplay' as const, icon: Sliders, th: 'เกมเพลย์และกล้องอิสระ', en: 'Gameplay & Free Camera' },
    { id: 'language' as const, icon: Globe, th: 'ภาษา (ไทย / EN)', en: 'Language (TH / EN)' },
    { id: 'access' as const, icon: Accessibility, th: 'ตัวอักษรและการเข้าถึง', en: 'Typography & Accessibility' },
  ];

  const textSizeOptions: { id: TextSizePreset; th: string; en: string }[] = [
    { id: 'small', th: 'กะทัดรัด', en: 'Small' },
    { id: 'standard', th: 'มาตรฐาน (แนะนำ)', en: 'Standard' },
    { id: 'large', th: 'ใหญ่พิเศษ', en: 'Large' },
    { id: 'xlarge', th: 'ใหญ่มาก', en: 'Extra Large' },
  ];

  const testThaiVoice = () => {
    ttsEngine.configure({
      enabled: true,
      volume: settings.ttsVolume ?? 85,
      rate: settings.ttsRate ?? 1.0,
      language: settings.language,
    });
    ttsEngine.speak(
      settings.language === 'en'
        ? 'Welcome to Business Tycoon Online. Voice narration is active and ready.'
        : 'ยินดีต้อนรับสู่ บิสสิเนส ไทคูน ออนไลน์ ระบบเสียงพากย์ภาษาไทยพร้อมใช้งานแล้วครับ'
    );
  };

  return (
    <div className="fixed inset-0 z-50 bg-[#050C1B]/95 flex items-center justify-center p-4">
      <div className="w-full max-w-4xl max-h-[90vh] bg-[#0B152B] border border-[#D4AF37]/40 rounded-2xl shadow-2xl flex flex-col overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-white/10 bg-[#081022]">
          <div>
            <h2 className="text-2xl font-display font-extrabold text-white">
              {biText(lang, 'การตั้งค่าเกม (Game Settings)', 'Game Settings')}
            </h2>
            <p className="text-sm text-slate-300">
              {biText(
                lang,
                'ปรับกราฟิก 3D ระบบเสียงพากย์ไทย กล้องอิสระ และขนาดตัวอักษร — บันทึกอัตโนมัติทันที',
                'Configure 3D quality, Thai voice TTS, free camera, and typography — auto-saved'
              )}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => onUpdate({ ...DEFAULT_GAME_SETTINGS })}
              className="flex items-center gap-2 px-4 py-2 rounded-xl bg-white/5 hover:bg-white/15 text-sm font-bold text-slate-200 cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              {biText(lang, 'คืนค่าเริ่มต้น', 'Reset Defaults')}
            </button>
            <button
              onClick={onClose}
              className="w-11 h-11 rounded-xl bg-white/5 hover:bg-white/15 flex items-center justify-center text-white cursor-pointer"
            >
              <X className="w-6 h-6" />
            </button>
          </div>
        </div>

        <div className="flex-1 grid grid-cols-1 md:grid-cols-12 min-h-0 overflow-hidden">
          <div className="md:col-span-4 border-r border-white/10 bg-[#081124] p-4 space-y-2">
            {navItems.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  onClick={() => setSection(item.id)}
                  className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-left text-base font-bold transition cursor-pointer ${
                    section === item.id ? 'bg-[#D4AF37] text-[#071020]' : 'text-slate-200 hover:bg-white/10'
                  }`}
                >
                  <Icon className="w-5 h-5 shrink-0" />
                  <span>{lang === 'en' ? item.en : item.th}</span>
                </button>
              );
            })}
          </div>

          <div className="md:col-span-8 p-6 overflow-y-auto space-y-5">
            {section === 'graphics' && (
              <>
                <div>
                  <label className="text-base font-bold text-white block mb-2">
                    {biText(lang, 'คุณภาพกราฟิก 3D และเมืองมีชีวิต', '3D & Living City Graphics Quality')}
                  </label>
                  <div className="grid grid-cols-4 gap-2">
                    {(['low', 'medium', 'high', 'ultra'] as GraphicsQuality[]).map((q) => (
                      <button
                        key={q}
                        onClick={() => patch({ graphics: q })}
                        className={`py-2.5 rounded-xl text-sm font-bold uppercase cursor-pointer ${
                          settings.graphics === q
                            ? 'bg-[#38BDF8] text-[#071020]'
                            : 'bg-white/5 text-slate-200 hover:bg-white/15'
                        }`}
                      >
                        {q}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="text-base font-bold text-white block mb-2">
                    {biText(lang, 'อัตราส่วนความคมชัด (Resolution Scale)', 'Resolution Scale')}
                  </label>
                  <div className="grid grid-cols-4 gap-2">
                    {[0.75, 1, 1.25, 1.5].map((r) => (
                      <button
                        key={r}
                        onClick={() => patch({ resolutionScale: r })}
                        className={`py-2.5 rounded-xl text-sm font-bold font-number cursor-pointer ${
                          settings.resolutionScale === r
                            ? 'bg-[#F5C84C] text-[#071020]'
                            : 'bg-white/5 text-slate-200 hover:bg-white/15'
                        }`}
                      >
                        {Math.round(r * 100)}%
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="text-base font-bold text-white block mb-2">
                    {biText(lang, 'ขีดจำกัดเฟรมเรต (FPS Limit)', 'FPS Limit')}
                  </label>
                  <div className="grid grid-cols-3 gap-2">
                    {([30, 60, 120] as const).map((fps) => (
                      <button
                        key={fps}
                        onClick={() => patch({ fpsLimit: fps })}
                        className={`py-2.5 rounded-xl text-sm font-bold font-number cursor-pointer ${
                          settings.fpsLimit === fps
                            ? 'bg-[#F5C84C] text-[#071020]'
                            : 'bg-white/5 text-slate-200 hover:bg-white/15'
                        }`}
                      >
                        {fps} FPS
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-3 pt-2">
                  <label className="flex items-center justify-between p-4 rounded-xl bg-[#0F1E3C] cursor-pointer">
                    <span className="text-base font-bold text-white">{biText(lang, 'โหมดเต็มหน้าจอ (Fullscreen)', 'Fullscreen Mode')}</span>
                    <input
                      type="checkbox"
                      checked={settings.fullscreen}
                      onChange={(e) => patch({ fullscreen: e.target.checked })}
                      className="w-5 h-5 accent-[#F5C84C]"
                    />
                  </label>
                  <label className="flex items-center justify-between p-4 rounded-xl bg-[#0F1E3C] cursor-pointer">
                    <span className="text-base font-bold text-white">V-Sync</span>
                    <input
                      type="checkbox"
                      checked={settings.vsync}
                      onChange={(e) => patch({ vsync: e.target.checked })}
                      className="w-5 h-5 accent-[#F5C84C]"
                    />
                  </label>
                </div>
              </>
            )}

            {section === 'audio' && (
              <div className="space-y-4">
                {([
                  { key: 'musicVolume' as const, th: 'เสียงดนตรีประกอบ (Music)', en: 'Music Volume' },
                  { key: 'sfxVolume' as const, th: 'เสียงเอฟเฟกต์ (ลูกเต๋า 3D, สร้างตึก, การเงิน)', en: 'Sound Effects (SFX)' },
                  { key: 'ambientVolume' as const, th: 'เสียงบรรยากาศเมืองมีชีวิต (Ambient)', en: 'City Ambient Volume' },
                ]).map((row) => (
                  <div key={row.key} className="p-4 rounded-xl bg-[#0F1E3C] space-y-2">
                    <div className="flex justify-between text-base font-bold text-white">
                      <span>{lang === 'en' ? row.en : row.th}</span>
                      <span className="text-[#F5C84C] font-number">{settings[row.key]}%</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={settings[row.key]}
                      onChange={(e) => patch({ [row.key]: Number(e.target.value) })}
                      className="w-full accent-[#F5C84C]"
                    />
                  </div>
                ))}

                {/* Thai Voice Narration (TTS) */}
                <div className="p-4 rounded-xl bg-[#102446] border border-[#D4AF37]/35 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-base font-bold text-[#F5C84C]">
                      {biText(lang, 'เสียงพากย์เหตุการณ์พิเศษภาษาไทย (TTS)', 'Thai Event Voice Narration (TTS)')}
                    </span>
                    <input
                      type="checkbox"
                      checked={settings.ttsEnabled !== false}
                      onChange={(e) => patch({ ttsEnabled: e.target.checked })}
                      className="w-5 h-5 accent-[#F5C84C]"
                    />
                  </div>
                  <div className="space-y-2">
                    <div className="flex justify-between text-sm font-bold text-slate-200">
                      <span>{biText(lang, 'ความดังเสียงพากย์', 'Voice Volume')}</span>
                      <span className="text-[#F5C84C] font-number">{settings.ttsVolume ?? 85}%</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={settings.ttsVolume ?? 85}
                      onChange={(e) => patch({ ttsVolume: Number(e.target.value) })}
                      className="w-full accent-[#F5C84C]"
                    />
                  </div>
                  <div className="space-y-2">
                    <div className="flex justify-between text-sm font-bold text-slate-200">
                      <span>{biText(lang, 'ความเร็วการอ่านเสียงพากย์', 'Narration Speed')}</span>
                      <span className="text-[#38BDF8] font-number">{(settings.ttsRate ?? 1.0).toFixed(2)}x</span>
                    </div>
                    <input
                      type="range"
                      min={0.75}
                      max={1.35}
                      step={0.05}
                      value={settings.ttsRate ?? 1.0}
                      onChange={(e) => patch({ ttsRate: Number(e.target.value) })}
                      className="w-full accent-[#38BDF8]"
                    />
                  </div>
                  <button
                    onClick={testThaiVoice}
                    className="px-4 py-2 rounded-xl bg-[#D4AF37] hover:bg-[#F5C84C] text-[#071020] text-sm font-bold cursor-pointer"
                  >
                    {biText(lang, 'ทดสอบเสียงพากย์ไทย', 'Test Voice Narration')}
                  </button>
                </div>
              </div>
            )}

            {section === 'gameplay' && (
              <div className="space-y-4">
                <div className="p-4 rounded-xl bg-[#0F1E3C] space-y-2">
                  <div className="flex justify-between text-base font-bold text-white">
                    <span>{biText(lang, 'ความเร็วการซูมกล้องแผนที่', 'Camera Zoom Speed')}</span>
                    <span className="text-[#38BDF8] font-number">{settings.cameraZoomSpeed.toFixed(1)}x</span>
                  </div>
                  <input
                    type="range"
                    min={0.5}
                    max={2.0}
                    step={0.1}
                    value={settings.cameraZoomSpeed}
                    onChange={(e) => patch({ cameraZoomSpeed: Number(e.target.value) })}
                    className="w-full accent-[#38BDF8]"
                  />
                </div>
                {([
                  { key: 'cameraAutoFollow' as const, th: 'ให้กล้องติดตามผู้เล่นอัตโนมัติขณะเดิน', en: 'Auto-Follow Active Moving Player' },
                  { key: 'cameraCinematicDice' as const, th: 'ซูมมุมกล้องภาพยนตร์ขณะทอยลูกเต๋า 3D', en: 'Cinematic Camera During 3D Dice Rolls' },
                  { key: 'cameraRotateEnabled' as const, th: 'เปิดหมุนกล้องอิสระ 360 องศาและปรับมุมเอียง', en: 'Allow 360° Free Camera Orbit & Tilt' },
                  { key: 'cameraLocked' as const, th: 'ล็อกตำแหน่งกล้องปัจจุบัน', en: 'Lock Camera Movement' },
                  { key: 'animationsEnabled' as const, th: 'เปิดแอนิเมชันเมืองและตัวละคร 3D', en: 'Enable 3D City & Avatar Animations' },
                  { key: 'notificationsEnabled' as const, th: 'แสดงการแจ้งเตือนเหตุการณ์ตลาด', en: 'Market & Turn Notifications' },
                  { key: 'autoSaveEnabled' as const, th: 'บันทึกเกมอัตโนมัติทุกสิ้นรอบ (Auto-Save)', en: 'Auto-Save Every Round' },
                ]).map((t) => (
                  <label key={t.key} className="flex items-center justify-between p-4 rounded-xl bg-[#0F1E3C] cursor-pointer">
                    <span className="text-base font-bold text-white">{lang === 'en' ? t.en : t.th}</span>
                    <input
                      type="checkbox"
                      checked={Boolean(settings[t.key])}
                      onChange={(e) => patch({ [t.key]: e.target.checked })}
                      className="w-5 h-5 accent-[#F5C84C]"
                    />
                  </label>
                ))}
              </div>
            )}

            {section === 'language' && (
              <div className="space-y-4">
                <div className="text-base font-bold text-white">
                  {biText(lang, 'เลือกภาษาของอินเทอร์เฟซเกม', 'Select Interface Language')}
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <button
                    onClick={() => patch({ language: 'th' })}
                    className={`p-5 rounded-2xl border text-left cursor-pointer ${
                      settings.language === 'th'
                        ? 'bg-[#D4AF37]/20 border-[#F5C84C] text-white'
                        : 'bg-[#0F1E3C] border-white/10 text-slate-300'
                    }`}
                  >
                    <div className="text-xl font-display font-extrabold">ภาษาไทย (Thai)</div>
                    <div className="text-sm text-slate-300 mt-1">ใช้ฟอนต์ Kanit + Noto Sans Thai อ่านชัดทุกหน้าจอ</div>
                  </button>
                  <button
                    onClick={() => patch({ language: 'en' })}
                    className={`p-5 rounded-2xl border text-left cursor-pointer ${
                      settings.language === 'en'
                        ? 'bg-[#D4AF37]/20 border-[#F5C84C] text-white'
                        : 'bg-[#0F1E3C] border-white/10 text-slate-300'
                    }`}
                  >
                    <div className="text-xl font-display font-extrabold">English (International)</div>
                    <div className="text-sm text-slate-300 mt-1">Switch interface labels & narration to English</div>
                  </button>
                </div>
              </div>
            )}

            {section === 'access' && (
              <div className="space-y-4">
                <div className="flex items-center gap-2 text-base font-bold text-[#F5C84C]">
                  <Type className="w-5 h-5" />
                  {biText(lang, 'ขนาดตัวอักษรและความชัดเจนภาษาไทย', 'Thai Typography & Readability')}
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {textSizeOptions.map((opt) => (
                    <button
                      key={opt.id}
                      onClick={() => patch({ textSize: opt.id })}
                      className={`py-2.5 px-2 rounded-xl text-sm font-bold cursor-pointer ${
                        (settings.textSize || 'standard') === opt.id
                          ? 'bg-[#F5C84C] text-[#071020]'
                          : 'bg-white/5 text-slate-200 hover:bg-white/15'
                      }`}
                    >
                      {lang === 'en' ? opt.en : opt.th}
                    </button>
                  ))}
                </div>

                <div className="p-4 rounded-xl bg-[#0F1E3C] space-y-2">
                  <div className="flex justify-between text-base font-bold text-white">
                    <span>{biText(lang, 'ขนาดอินเทอร์เฟซรวม (UI Scale)', 'UI Scale')}</span>
                    <span className="text-[#38BDF8] font-number">{Math.round((settings.uiScale || 1) * 100)}%</span>
                  </div>
                  <input
                    type="range"
                    min={0.9}
                    max={1.2}
                    step={0.05}
                    value={settings.uiScale || 1}
                    onChange={(e) => patch({ uiScale: Number(e.target.value) })}
                    className="w-full accent-[#38BDF8]"
                  />
                </div>

                <div className="flex items-center gap-2 text-sm font-bold text-[#38BDF8] pt-2">
                  <Shield className="w-5 h-5" />
                  {biText(lang, 'การช่วยเข้าถึง เครือข่าย และความเป็นส่วนตัว', 'Accessibility, Network & Privacy')}
                </div>
                {([
                  { key: 'clearTextMode' as const, th: 'โหมดตัวอักษรอ่านง่าย (เพิ่มระยะบรรทัดและความคมชัด)', en: 'Clear Text Mode (Enhanced Line Spacing)' },
                  { key: 'highContrast' as const, th: 'โหมดคอนทราสต์สูงเพื่อความคมชัดของตัวเลข', en: 'High-Contrast Financial Display' },
                  { key: 'reducedMotion' as const, th: 'ลดการเคลื่อนไหวของกล้องและอนุภาค', en: 'Reduced Motion Mode' },
                  { key: 'lowBandwidthMode' as const, th: 'โหมดประหยัดแบนด์วิดท์มัลติเพลเยอร์', en: 'Low Bandwidth Multiplayer Sync' },
                  { key: 'allowSpectators' as const, th: 'อนุญาตให้ผู้ชมเข้าชมห้องแข่งขันของคุณ', en: 'Allow Spectators in Your Matches' },
                ]).map((t) => (
                  <label key={t.key} className="flex items-center justify-between p-4 rounded-xl bg-[#0F1E3C] cursor-pointer">
                    <span className="text-base font-bold text-white">{lang === 'en' ? t.en : t.th}</span>
                    <input
                      type="checkbox"
                      checked={Boolean(settings[t.key])}
                      onChange={(e) => patch({ [t.key]: e.target.checked })}
                      className="w-5 h-5 accent-[#F5C84C]"
                    />
                  </label>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
