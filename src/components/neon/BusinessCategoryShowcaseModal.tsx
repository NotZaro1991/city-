import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { Building2, RotateCw, Search, Sparkles, TrendingUp, X } from 'lucide-react';
import { createBusinessModel3D } from '../../lib/businessAssetRenderer3D';
import {
  NEON_BUSINESS_CATEGORIES,
  type NeonBusinessCategoryDef,
  type NeonBusinessCategoryId,
} from '../../shared/neonCatalog';
import { BusinessCategoryManager, NeonUIManager } from '../../managers';

const InteractiveBusiness3DPreview: React.FC<{ categoryId: NeonBusinessCategoryId }> = ({
  categoryId,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const width = el.clientWidth || 300;
    const height = el.clientHeight || 220;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#09102A');

    const camera = new THREE.PerspectiveCamera(34, width / height, 0.1, 45);
    camera.position.set(4.9, 3.8, 5.2);
    camera.lookAt(0, 1.0, 0);

    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.25;
    el.innerHTML = '';
    el.appendChild(renderer.domElement);

    scene.add(new THREE.HemisphereLight(0x93c5fd, 0x1e1b4b, 1.35));
    const key = new THREE.DirectionalLight(0xffffff, 2.2);
    key.position.set(5, 8, 5);
    scene.add(key);

    const cyanRim = new THREE.PointLight(0x00f5ff, 4.2, 18);
    cyanRim.position.set(-4.5, 3, 3.5);
    scene.add(cyanRim);

    const magRim = new THREE.PointLight(0xff28c8, 3.5, 18);
    magRim.position.set(4.5, 2.5, -3.5);
    scene.add(magRim);

    const handle = createBusinessModel3D(categoryId);
    scene.add(handle.group);

    let dragging = false;
    let lastX = 0;
    let userYaw = -0.35;

    const onDown = (e: PointerEvent) => {
      dragging = true;
      lastX = e.clientX;
    };
    const onMove = (e: PointerEvent) => {
      if (!dragging) return;
      userYaw += (e.clientX - lastX) * 0.012;
      lastX = e.clientX;
    };
    const onUp = () => {
      dragging = false;
    };

    const dom = renderer.domElement;
    dom.style.cursor = 'grab';
    dom.addEventListener('pointerdown', onDown);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);

    let raf = 0;
    const start = performance.now();
    const animate = () => {
      raf = requestAnimationFrame(animate);
      const elapsed = (performance.now() - start) * 0.001;
      if (!dragging) userYaw += 0.006;
      handle.group.rotation.y = userYaw;
      handle.update(elapsed);
      renderer.render(scene, camera);
    };
    animate();

    return () => {
      cancelAnimationFrame(raf);
      dom.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      handle.dispose();
      renderer.dispose();
    };
  }, [categoryId]);

  return (
    <div className="relative rounded-2xl overflow-hidden border border-[#00F5FF]/45 bg-[#09102A]">
      <div ref={containerRef} className="w-full h-56" />
      <div className="absolute bottom-2 right-2 px-2.5 py-1 rounded-lg bg-[#080B20]/90 border border-[#00F5FF]/40 text-[11px] text-cyan-200 flex items-center gap-1 pointer-events-none">
        <RotateCw className="w-3 h-3" />
        ลากเพื่อหมุนโมเดล 3D
      </div>
    </div>
  );
};

export const BusinessCategoryShowcaseModal: React.FC<{
  open: boolean;
  initialCategoryId?: NeonBusinessCategoryId | null;
  onClose: () => void;
  onSelectForGame?: (cat: NeonBusinessCategoryDef) => void;
}> = ({ open, initialCategoryId, onClose, onSelectForGame }) => {
  const [search, setSearch] = useState('');
  const [selectedId, setSelectedId] = useState<NeonBusinessCategoryId>(
    initialCategoryId || 'bank'
  );
  const [thumbs, setThumbs] = useState<Record<string, string>>({});

  useEffect(() => {
    if (initialCategoryId) setSelectedId(initialCategoryId);
  }, [initialCategoryId]);

  useEffect(() => {
    if (!open) return;
    // Generate unique 3D studio thumbnails for all 9 procedural categories & map 6 generated JPGs
    const map = BusinessCategoryManager.preloadStudioThumbnails();
    setThumbs(map);
  }, [open]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return NEON_BUSINESS_CATEGORIES;
    return NEON_BUSINESS_CATEGORIES.filter(
      (c) =>
        c.nameTh.toLowerCase().includes(q) ||
        c.nameEn.toLowerCase().includes(q) ||
        c.descriptionTh.toLowerCase().includes(q)
    );
  }, [search]);

  if (!open) return null;

  const selected = BusinessCategoryManager.getById(selectedId);

  return (
    <div className="fixed inset-0 z-[90] flex items-center justify-center bg-black/80 p-4">
      <div className="neon-border-animated max-w-6xl w-full animate-neon-popup">
        <div className="rounded-[1rem] bg-[#080B20] p-5 sm:p-6 text-slate-100 max-h-[90vh] overflow-y-auto">
          {/* Header */}
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#00F5FF]/30">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-[#00F5FF] to-[#A020F0] flex items-center justify-center shadow-lg">
                <Building2 className="w-6 h-6 text-slate-950" />
              </div>
              <div>
                <h2 className="font-display font-extrabold text-xl sm:text-2xl neon-text-cyan">
                  หมวดกิจการ 3 มิติ ครบทั้ง 15 ประเภท
                </h2>
                <p className="text-xs text-slate-300">
                  15 โมเดลและภาพ 3D เฉพาะตัวไม่ซ้ำกัน พร้อมตัวแสดงผล 3D แบบหมุนดูได้จริง
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="ค้นหาหมวดกิจการ..."
                  className="pl-9 pr-3 py-1.5 rounded-xl bg-[#0D1230] border border-[#00F5FF]/35 text-sm text-white placeholder:text-slate-400 focus:outline-none focus:border-[#00F5FF]"
                />
              </div>
              <button
                type="button"
                onClick={onClose}
                className="w-9 h-9 rounded-lg border border-slate-700 bg-slate-900 hover:border-[#00F5FF] flex items-center justify-center text-slate-300 hover:text-white"
                aria-label="ปิดหน้าต่างหมวดกิจการ"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 pt-5">
            {/* 15 Unique Business Category Cards Grid */}
            <div className="lg:col-span-8 grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-5 gap-3 max-h-[62vh] overflow-y-auto pr-1">
              {filtered.map((cat) => {
                const isSelected = cat.id === selected.id;
                const imgUrl = thumbs[cat.id] || cat.assetPath || '';
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setSelectedId(cat.id)}
                    className={`group rounded-2xl p-2 text-left border-2 transition-all flex flex-col ${
                      isSelected
                        ? 'border-[#FFD700] bg-[#18204B] shadow-[0_0_20px_rgba(255,215,0,0.35)] scale-[1.02]'
                        : 'border-[#176BFF]/45 bg-[#0D1333] hover:border-[#00F5FF] hover:bg-[#131C48]'
                    }`}
                  >
                    <div className="relative aspect-square w-full rounded-xl overflow-hidden bg-[#09112A] border border-white/10">
                      {imgUrl ? (
                        <img
                          src={imgUrl}
                          alt={cat.nameTh}
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                          loading="lazy"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-xs text-slate-400">
                          3D...
                        </div>
                      )}
                      <span className="absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded bg-[#080B20]/85 text-[10px] font-mono font-bold text-[#00F5FF]">
                        #{cat.index}
                      </span>
                    </div>
                    <div className="mt-2 px-0.5">
                      <div className="font-display font-bold text-xs sm:text-sm text-white truncate">
                        {cat.nameTh}
                      </div>
                      <div className="text-[10px] text-cyan-200/75 truncate">{cat.nameEn}</div>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Right Inspector Panel with Interactive 3D Model */}
            <div className="lg:col-span-4 neon-panel-purple rounded-2xl p-4 flex flex-col gap-3.5">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <span className="text-xs font-mono font-bold text-[#00F5FF]">
                    CATEGORY #{selected.index} / 15
                  </span>
                  <h3 className="font-display font-extrabold text-xl text-white">
                    {selected.nameTh}
                  </h3>
                  <p className="text-xs text-purple-200/80">{selected.nameEn}</p>
                </div>
                <span
                  className="px-2.5 py-1 rounded-lg text-xs font-bold text-slate-950"
                  style={{ backgroundColor: selected.accentColor }}
                >
                  ความเสี่ยง: {selected.riskLevelTh}
                </span>
              </div>

              {/* Real Interactive 3D Building Viewer */}
              <InteractiveBusiness3DPreview categoryId={selected.id} />

              <p className="text-sm text-slate-200 leading-relaxed">{selected.descriptionTh}</p>

              <div className="grid grid-cols-2 gap-2.5 text-xs">
                <div className="rounded-xl bg-[#0A0F28] border border-white/10 p-2.5">
                  <div className="text-slate-400">งบลงทุนเริ่มต้น</div>
                  <div className="font-mono font-bold text-sm text-[#FFD700] mt-0.5">
                    {NeonUIManager.formatBaht(selected.estimatedSetupCost)}
                  </div>
                </div>
                <div className="rounded-xl bg-[#0A0F28] border border-white/10 p-2.5">
                  <div className="text-slate-400">รายได้ประมาณ/รอบ</div>
                  <div className="font-mono font-bold text-sm text-emerald-300 mt-0.5">
                    +{NeonUIManager.formatBaht(selected.baseIncomePerRound)}
                  </div>
                </div>
              </div>

              <div className="rounded-xl bg-[#00F5FF]/10 border border-[#00F5FF]/35 px-3 py-2 text-xs text-cyan-100 flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-[#00F5FF] shrink-0" />
                <span>
                  จุดเด่น: <strong>{selected.highlightTh}</strong> (ศักยภาพเติบโต {selected.growthPotentialPct}%)
                </span>
              </div>

              {onSelectForGame && (
                <button
                  type="button"
                  onClick={() => onSelectForGame(selected)}
                  className="neon-btn-gold w-full py-2.5 rounded-xl font-display font-extrabold text-sm flex items-center justify-center gap-2 mt-auto"
                >
                  <Sparkles className="w-4 h-4" />
                  ใช้แนวทางธุรกิจนี้ในเกม
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
