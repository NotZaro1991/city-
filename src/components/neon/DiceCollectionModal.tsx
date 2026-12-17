import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { Check, Coins, Dice5, Lock, Play, Sparkles, X } from 'lucide-react';
import {
  DICE_CATALOG,
  type DiceSkinId,
  type PlayerNeonProfile,
} from '../../shared/neonCatalog';
import {
  DiceCollectionManager,
  DicePhysicsManager,
  NeonUIManager,
  NotificationManager,
} from '../../managers';
import { soundFx } from '../../lib/soundFx';

const InteractiveDice3DStage: React.FC<{
  diceId: DiceSkinId;
  rollTrigger: number;
}> = ({ diceId, rollTrigger }) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const managerRef = useRef<DicePhysicsManager | null>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const width = el.clientWidth || 360;
    const height = el.clientHeight || 250;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#080D24');

    const camera = new THREE.PerspectiveCamera(36, width / height, 0.1, 40);
    camera.position.set(0, 6.4, 7.6);
    camera.lookAt(0, 0.7, 0);

    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.25;
    el.innerHTML = '';
    el.appendChild(renderer.domElement);

    // Studio Neon Arena Floor
    const floorGeo = new THREE.CylinderGeometry(4.4, 4.6, 0.3, 40);
    const floorMat = new THREE.MeshStandardMaterial({
      color: 0x0e1638,
      metalness: 0.65,
      roughness: 0.3,
    });
    const floor = new THREE.Mesh(floorGeo, floorMat);
    floor.position.y = -0.15;
    scene.add(floor);

    const ringGeo = new THREE.TorusGeometry(4.2, 0.06, 12, 48);
    const ringMat = new THREE.MeshBasicMaterial({ color: 0x00f5ff });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.02;
    scene.add(ring);

    scene.add(new THREE.HemisphereLight(0xa5f3fc, 0x1e1b4b, 1.3));
    const dir = new THREE.DirectionalLight(0xffffff, 2.2);
    dir.position.set(5, 9, 5);
    scene.add(dir);

    const rimCyan = new THREE.PointLight(0x00f5ff, 4.5, 18);
    rimCyan.position.set(-4, 4, 3);
    scene.add(rimCyan);

    const rimMag = new THREE.PointLight(0xff28c8, 4.0, 18);
    rimMag.position.set(4, 3, -3);
    scene.add(rimMag);

    const diceGroup = new THREE.Group();
    scene.add(diceGroup);

    const physicsMgr = new DicePhysicsManager({
      parentGroup: diceGroup,
      diceId,
      dieSize: 1.52,
      arenaHalfExtent: 2.8,
      floorY: 0.02,
      onImpact: (intensity, isDiceToDice) => {
        if (intensity > 0.15) soundFx.diceImpact(intensity, isDiceToDice);
      },
    });
    physicsMgr.snapToFaces(6, 1);
    managerRef.current = physicsMgr;

    let raf = 0;
    let lastTime = performance.now();
    const startTime = lastTime;

    const tick = () => {
      raf = requestAnimationFrame(tick);
      const now = performance.now();
      const dt = Math.min(0.033, (now - lastTime) / 1000);
      lastTime = now;
      const elapsed = (now - startTime) / 1000;

      const rolling = physicsMgr.update(dt, elapsed);
      if (!rolling) {
        // Gentle hero showcase float/turntable when resting
        diceGroup.rotation.y = elapsed * 0.55;
      } else {
        diceGroup.rotation.y = 0;
      }
      renderer.render(scene, camera);
    };
    tick();

    return () => {
      cancelAnimationFrame(raf);
      physicsMgr.dispose();
      floorGeo.dispose();
      floorMat.dispose();
      ringGeo.dispose();
      ringMat.dispose();
      renderer.dispose();
      managerRef.current = null;
    };
  }, []);

  // Hot-swap dice skin inside the live 3D preview stage
  useEffect(() => {
    managerRef.current?.setDiceSkin(diceId);
  }, [diceId]);

  // Trigger real 3D physics test throw
  useEffect(() => {
    if (rollTrigger <= 0 || !managerRef.current) return;
    const d1 = Math.floor(Math.random() * 6) + 1;
    const d2 = Math.floor(Math.random() * 6) + 1;
    soundFx.diceRoll();
    managerRef.current.throwDice(d1, d2);
  }, [rollTrigger]);

  return (
    <div className="relative rounded-2xl overflow-hidden border-2 border-[#00F5FF]/50 bg-[#080D24] shadow-[0_0_28px_rgba(0,245,255,0.18)]">
      <div ref={containerRef} className="w-full h-60 sm:h-64" />
    </div>
  );
};

export const DiceCollectionModal: React.FC<{
  open: boolean;
  playerKey: string;
  profile: PlayerNeonProfile | null;
  equippedDiceId: DiceSkinId;
  diceThumbs: Record<string, string>;
  onProfileUpdated: (profile: PlayerNeonProfile) => void;
  onDiceEquipped: (diceId: DiceSkinId) => void;
  onClose: () => void;
}> = ({
  open,
  playerKey,
  profile,
  equippedDiceId,
  diceThumbs,
  onProfileUpdated,
  onDiceEquipped,
  onClose,
}) => {
  const [selectedId, setSelectedId] = useState<DiceSkinId>(equippedDiceId);
  const [rollTrigger, setRollTrigger] = useState(0);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (open) setSelectedId(equippedDiceId);
  }, [open, equippedDiceId]);

  if (!open) return null;

  const selectedDef = DiceCollectionManager.getDiceById(selectedId);
  const rarity = NeonUIManager.getRarityBadge(selectedDef.rarity);
  const unlockedIds = profile?.unlockedDiceIds || [];
  const isUnlocked = DiceCollectionManager.isUnlocked(selectedId, unlockedIds);
  const isEquipped = equippedDiceId === selectedId;
  const coins = profile?.neonCoins ?? 0;

  const handleEquipOrUnlock = async () => {
    if (busy) return;
    setBusy(true);
    try {
      if (isUnlocked) {
        const res = await DiceCollectionManager.equipDice(playerKey, selectedId);
        if (res.ok) {
          if (res.profile) onProfileUpdated(res.profile);
          onDiceEquipped(selectedId);
          soundFx.specialEventChime(true);
          NotificationManager.push(`ติดตั้ง ${selectedDef.nameTh} สำเร็จ!`, 'cyan');
        } else {
          NotificationManager.push(res.error || 'เปลี่ยนลูกเต๋าไม่สำเร็จ', 'error');
        }
      } else {
        const res = await DiceCollectionManager.unlockDice(playerKey, selectedId);
        if (res.ok) {
          if (res.profile) onProfileUpdated(res.profile);
          onDiceEquipped(selectedId);
          soundFx.doubleDiceFanfare();
          NotificationManager.push(res.message || `ปลดล็อก ${selectedDef.nameTh} สำเร็จ!`, 'gold');
        } else {
          NotificationManager.push(res.error || 'ปลดล็อกลูกเต๋าไม่สำเร็จ', 'error');
        }
      }
    } catch {
      NotificationManager.push('เกิดข้อผิดพลาดในการเชื่อมต่อเซิร์ฟเวอร์', 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[90] flex items-center justify-center bg-black/80 p-4">
      <div className="neon-border-animated max-w-5xl w-full animate-neon-popup">
        <div className="rounded-[1rem] bg-[#080B20] p-5 sm:p-6 text-slate-100 max-h-[90vh] overflow-y-auto">
          {/* Header */}
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#A020F0]/35">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-[#A020F0] to-[#00F5FF] flex items-center justify-center shadow-lg">
                <Dice5 className="w-6 h-6 text-white" />
              </div>
              <div>
                <h2 className="font-display font-extrabold text-xl sm:text-2xl neon-text-gold">
                  คลังลูกเต๋า 3D PBR ทั้ง 15 แบบสุดว้าว!
                </h2>
                <p className="text-xs text-cyan-200/80">
                  เลือกดูตัวอย่าง 3 มิติ ทดลองทอยด้วยระบบฟิสิกส์จริง และซิงก์ให้เพื่อนในห้องออนไลน์เห็นทันที
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <div className="px-3.5 py-1.5 rounded-xl bg-[#FFD700]/15 border border-[#FFD700]/50 text-[#FFD700] font-mono font-bold text-sm flex items-center gap-1.5">
                <Coins className="w-4 h-4" />
                {coins.toLocaleString('th-TH')} เหรียญ
              </div>
              <button
                type="button"
                onClick={onClose}
                className="w-9 h-9 rounded-lg border border-slate-700 bg-slate-900 hover:border-[#00F5FF] flex items-center justify-center text-slate-300 hover:text-white"
                aria-label="ปิดคลังลูกเต๋า"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          {/* Interactive 3D Preview + Details */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 pt-5">
            <div className="lg:col-span-7 space-y-3">
              <InteractiveDice3DStage diceId={selectedId} rollTrigger={rollTrigger} />
              <div className="flex flex-wrap items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => setRollTrigger((n) => n + 1)}
                  className="neon-btn-cyan px-4 py-2 rounded-xl font-display font-bold text-sm flex items-center gap-2"
                >
                  <Play className="w-4 h-4" />
                  ทดลองทอยฟิสิกส์ 3D
                </button>
                <span className="text-xs text-slate-400">
                  ปลดล็อกแล้ว {Math.max(4, unlockedIds.length)} / 15 แบบ
                </span>
              </div>
            </div>

            <div className="lg:col-span-5 neon-panel-purple rounded-2xl p-4 flex flex-col justify-between gap-4">
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-mono font-bold text-[#00F5FF]">
                    DICE #{selectedDef.index} / 15
                  </span>
                  <span
                    className={`px-2.5 py-0.5 rounded-md text-xs font-bold border ${rarity.bgClass}`}
                    style={{ color: rarity.textColor, borderColor: rarity.borderColor }}
                  >
                    ระดับ {rarity.labelTh}
                  </span>
                </div>

                <div>
                  <h3 className="font-display font-extrabold text-2xl text-white">
                    {selectedDef.nameTh}
                  </h3>
                  <p className="text-xs text-purple-200/80">{selectedDef.nameEn}</p>
                </div>

                <p className="text-sm text-slate-200 leading-relaxed">
                  {selectedDef.descriptionTh}
                </p>

                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div className="rounded-xl bg-[#0A0F28] border border-white/10 p-2.5">
                    <div className="text-slate-400">ฟิสิกส์น้ำหนัก</div>
                    <div className="font-bold text-cyan-200 mt-0.5">
                      {selectedDef.physics.weightLabelTh}
                    </div>
                  </div>
                  <div className="rounded-xl bg-[#0A0F28] border border-white/10 p-2.5">
                    <div className="text-slate-400">ความเด้งสะท้อน</div>
                    <div className="font-mono font-bold text-[#FFD700] mt-0.5">
                      {Math.round(selectedDef.physics.restitution * 100)}%
                    </div>
                  </div>
                </div>
              </div>

              <div>
                {isEquipped ? (
                  <div className="w-full py-3 rounded-xl bg-emerald-500/20 border border-emerald-400/60 text-emerald-200 font-display font-bold text-center flex items-center justify-center gap-2">
                    <Check className="w-5 h-5" />
                    กำลังใช้งานลูกเต๋านี้อยู่
                  </div>
                ) : isUnlocked ? (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={handleEquipOrUnlock}
                    className="neon-btn-gold w-full py-3 rounded-xl font-display font-extrabold text-base flex items-center justify-center gap-2 disabled:opacity-50"
                  >
                    <Sparkles className="w-5 h-5" />
                    {busy ? 'กำลังบันทึก...' : 'เลือกใช้ลูกเต๋านี้ทันที'}
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={handleEquipOrUnlock}
                    className="neon-btn-magenta w-full py-3 rounded-xl font-display font-extrabold text-sm sm:text-base flex items-center justify-center gap-2 disabled:opacity-50"
                  >
                    <Lock className="w-4 h-4" />
                    {busy
                      ? 'กำลังปลดล็อก...'
                      : `ปลดล็อกด้วย ${selectedDef.unlockCostCoins.toLocaleString('th-TH')} เหรียญแฟชั่น`}
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Iconic 15-Dice Strip (1..15) */}
          <div className="mt-5 pt-4 border-t border-white/10">
            <div className="flex items-center justify-between mb-3">
              <span className="font-display font-bold text-sm text-[#00F5FF]">
                เลือกลูกเต๋าทั้ง 15 แบบ (คลิกเพื่อดู 3D Preview)
              </span>
              <span className="text-xs text-slate-400">ปลดล็อกเพิ่มได้จากวงล้อเสี่ยงโชคหรือเหรียญแฟชั่น</span>
            </div>

            <div className="grid grid-cols-5 sm:grid-cols-8 lg:grid-cols-15 gap-2">
              {DICE_CATALOG.map((d) => {
                const owned = DiceCollectionManager.isUnlocked(d.id, unlockedIds);
                const active = selectedId === d.id;
                const equipped = equippedDiceId === d.id;
                const thumb = diceThumbs[d.id] || '';

                return (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => {
                      setSelectedId(d.id);
                      soundFx.auctionBid();
                    }}
                    title={`${d.index}. ${d.nameTh} (${d.nameEn})`}
                    className={`relative rounded-xl p-1.5 border-2 flex flex-col items-center transition-all ${
                      active
                        ? 'border-[#FFD700] bg-[#1E1A4A] shadow-[0_0_16px_rgba(255,215,0,0.45)] scale-105'
                        : equipped
                          ? 'border-[#00F5FF] bg-[#0F1B44]'
                          : 'border-slate-700/80 bg-[#0D1230] hover:border-[#A020F0]'
                    }`}
                  >
                    <div className="w-11 h-11 rounded-lg overflow-hidden bg-[#06091B] flex items-center justify-center relative">
                      {thumb ? (
                        <img
                          src={thumb}
                          alt={d.nameTh}
                          className={`w-full h-full object-contain ${!owned ? 'opacity-65' : ''}`}
                        />
                      ) : (
                        <div
                          className="w-7 h-7 rounded-md"
                          style={{ backgroundColor: d.primaryColor }}
                        />
                      )}
                      {!owned && (
                        <span className="absolute top-0.5 right-0.5 w-4 h-4 rounded-full bg-black/80 flex items-center justify-center">
                          <Lock className="w-2.5 h-2.5 text-[#FFD700]" />
                        </span>
                      )}
                      {equipped && (
                        <span className="absolute bottom-0.5 right-0.5 w-4 h-4 rounded-full bg-emerald-500 flex items-center justify-center">
                          <Check className="w-2.5 h-2.5 text-slate-950 stroke-[3]" />
                        </span>
                      )}
                    </div>
                    <span className="mt-1 font-mono font-bold text-[11px] text-white">
                      {d.index}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
