import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RotateCw, ZoomIn, ZoomOut, Sun, Moon, RotateCcw } from 'lucide-react';
import type { VisualModelId } from '../../shared/empireTypes';
import { buildEmpireAssetModel3D, detectSoftwareWebGL, disposeObject3D } from '../../lib/empireModels3D';

interface PropertyShowcase3DProps {
  modelId: VisualModelId;
  assetLevel: number;
  accentColor: string;
  assetName: string;
}

export const PropertyShowcase3D: React.FC<PropertyShowcase3DProps> = ({
  modelId,
  assetLevel,
  accentColor,
  assetName,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const autoRotateRef = useRef(true);

  const [autoRotate, setAutoRotate] = useState(true);
  const [nightStudio, setNightStudio] = useState(true);
  const [contextLost, setContextLost] = useState(false);

  useEffect(() => {
    autoRotateRef.current = autoRotate;
    if (controlsRef.current) {
      controlsRef.current.autoRotate = autoRotate;
    }
  }, [autoRotate]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const width = Math.max(300, container.clientWidth);
    const height = Math.max(300, container.clientHeight);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(nightStudio ? 0x060b18 : 0x162238);
    scene.fog = new THREE.FogExp2(nightStudio ? 0x060b18 : 0x162238, 0.035);

    const camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 100);
    camera.position.set(4.8, 3.6, 5.2);
    cameraRef.current = camera;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        powerPreference: 'high-performance',
      });
    } catch {
      setContextLost(true);
      return;
    }

    const isSoftwareGl = detectSoftwareWebGL(renderer);
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = nightStudio ? 1.08 : 1.2;
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const handleLost = (e: Event) => {
      e.preventDefault();
      setContextLost(true);
    };
    const handleRestored = () => setContextLost(false);
    renderer.domElement.addEventListener('webglcontextlost', handleLost);
    renderer.domElement.addEventListener('webglcontextrestored', handleRestored);

    // PMREM Studio Environment for PBR metallic/glass reflections
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;

    // 3-Point Architectural Showcase Lighting
    const hemi = new THREE.HemisphereLight(
      nightStudio ? 0x8ec5ff : 0xfff8e7,
      nightStudio ? 0x0f172a : 0x1e293b,
      nightStudio ? 0.55 : 0.88
    );
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(nightStudio ? 0xffdfa8 : 0xfff5e0, nightStudio ? 1.85 : 2.35);
    keyLight.position.set(6, 9, 5);
    if (!isSoftwareGl) {
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(1024, 1024);
      keyLight.shadow.camera.near = 1;
      keyLight.shadow.camera.far = 25;
      keyLight.shadow.camera.left = -5;
      keyLight.shadow.camera.right = 5;
      keyLight.shadow.camera.top = 5;
      keyLight.shadow.camera.bottom = -5;
    }
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x00e5ff, nightStudio ? 1.25 : 0.75);
    rimLight.position.set(-6, 5, -6);
    scene.add(rimLight);

    // Showroom Pedestal Stage
    const stageGroup = new THREE.Group();
    const floorDisc = new THREE.Mesh(
      new THREE.CylinderGeometry(3.4, 3.6, 0.24, 48),
      new THREE.MeshStandardMaterial({ color: 0x0c1428, roughness: 0.42, metalness: 0.52 })
    );
    floorDisc.position.y = -0.12;
    floorDisc.receiveShadow = true;
    stageGroup.add(floorDisc);

    const goldRing = new THREE.Mesh(
      new THREE.TorusGeometry(2.35, 0.035, 10, 64),
      new THREE.MeshStandardMaterial({
        color: 0xd4af37,
        roughness: 0.22,
        metalness: 0.9,
        emissive: 0x5c4308,
        emissiveIntensity: nightStudio ? 0.65 : 0.2,
      })
    );
    goldRing.rotation.x = Math.PI / 2;
    goldRing.position.y = 0.015;
    stageGroup.add(goldRing);
    scene.add(stageGroup);

    // Target Asset 3D Model
    const modelGroup = buildEmpireAssetModel3D(modelId, assetLevel, accentColor, nightStudio);
    scene.add(modelGroup);

    // Auto-frame OrbitControls target to model center
    const box = new THREE.Box3().setFromObject(modelGroup);
    const center = new THREE.Vector3();
    box.getCenter(center);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.06;
    controls.minDistance = 2.8;
    controls.maxDistance = 12;
    controls.maxPolarAngle = Math.PI * 0.485;
    controls.target.set(0, Math.max(0.75, center.y * 0.85), 0);
    controls.autoRotate = autoRotateRef.current;
    controls.autoRotateSpeed = 1.6;
    controls.update();
    controlsRef.current = controls;

    let disposed = false;
    let rafId = 0;

    const tick = () => {
      if (disposed) return;
      controls.update();
      renderer.render(scene, camera);
      if (isSoftwareGl) {
        window.setTimeout(() => {
          if (!disposed) rafId = requestAnimationFrame(tick);
        }, 42);
      } else {
        rafId = requestAnimationFrame(tick);
      }
    };
    rafId = requestAnimationFrame(tick);

    const ro = new ResizeObserver(() => {
      if (disposed || !containerRef.current) return;
      const w = Math.max(240, containerRef.current.clientWidth);
      const h = Math.max(240, containerRef.current.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    ro.observe(container);

    return () => {
      disposed = true;
      cancelAnimationFrame(rafId);
      ro.disconnect();
      controls.dispose();
      renderer.domElement.removeEventListener('webglcontextlost', handleLost);
      renderer.domElement.removeEventListener('webglcontextrestored', handleRestored);
      disposeObject3D(stageGroup);
      disposeObject3D(modelGroup);
      envTex.dispose();
      pmrem.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [modelId, assetLevel, accentColor, nightStudio]);

  const handleZoom = (factor: number) => {
    const cam = cameraRef.current;
    const ctrl = controlsRef.current;
    if (!cam || !ctrl) return;
    const offset = cam.position.clone().sub(ctrl.target);
    const nextLen = THREE.MathUtils.clamp(offset.length() * factor, 2.8, 11.5);
    offset.setLength(nextLen);
    cam.position.copy(ctrl.target).add(offset);
    ctrl.update();
  };

  const handleResetView = () => {
    const cam = cameraRef.current;
    const ctrl = controlsRef.current;
    if (!cam || !ctrl) return;
    cam.position.set(4.8, 3.6, 5.2);
    ctrl.update();
  };

  return (
    <div className="relative w-full h-full min-h-[340px] bg-[#060B18] rounded-xl overflow-hidden border border-amber-400/20 select-none">
      <div ref={containerRef} className="w-full h-full cursor-grab active:cursor-grabbing" />

      {contextLost && (
        <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#060B18] text-slate-300 p-6 text-center">
          <p className="text-sm font-semibold text-amber-300">กำลังเชื่อมต่อตัวเรนเดอร์ 3D ใหม่...</p>
          <p className="text-xs text-slate-400 mt-1">{assetName}</p>
        </div>
      )}

      {/* Minimal Top-Left Asset Caption (Opaque dark plate, zero backdrop-blur over WebGL) */}
      <div className="pointer-events-none absolute top-3 left-3 px-3 py-1.5 rounded-lg bg-[#080E1E]/95 border border-amber-400/25">
        <div className="text-[10px] uppercase tracking-[0.18em] text-amber-400/90 font-semibold">
          360° Interactive Studio · Level {assetLevel}
        </div>
        <div className="text-sm font-bold text-slate-100 leading-tight">{assetName}</div>
      </div>

      {/* Collapsible-style Compact Bottom Control Dock (Zero backdrop-filter over WebGL) */}
      <div className="absolute bottom-3 left-1/2 -translate-x-1/2 flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#080E1E]/95 border border-slate-700/80 shadow-lg">
        <button
          type="button"
          onClick={() => setAutoRotate((v) => !v)}
          title="หมุนอัตโนมัติ 360°"
          className={`flex items-center gap-1.5 px-2.5 py-1 rounded text-xs font-medium transition-colors whitespace-nowrap ${
            autoRotate
              ? 'bg-amber-500/20 text-amber-300 border border-amber-400/40'
              : 'text-slate-300 hover:bg-slate-800 border border-transparent'
          }`}
        >
          <RotateCw className="w-3.5 h-3.5" />
          <span>360°</span>
        </button>
        <button
          type="button"
          onClick={() => handleZoom(0.82)}
          title="ซูมเข้า"
          className="p-1.5 rounded text-slate-300 hover:text-cyan-300 hover:bg-slate-800 transition-colors"
        >
          <ZoomIn className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={() => handleZoom(1.22)}
          title="ซูมออก"
          className="p-1.5 rounded text-slate-300 hover:text-cyan-300 hover:bg-slate-800 transition-colors"
        >
          <ZoomOut className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={handleResetView}
          title="รีเซ็ตมุมกล้อง"
          className="p-1.5 rounded text-slate-300 hover:text-amber-300 hover:bg-slate-800 transition-colors"
        >
          <RotateCcw className="w-3.5 h-3.5" />
        </button>
        <div className="w-px h-4 bg-slate-700 mx-0.5" />
        <button
          type="button"
          onClick={() => setNightStudio((v) => !v)}
          title="สลับแสงกลางวัน / กลางคืน"
          className="flex items-center gap-1 px-2 py-1 rounded text-xs font-medium text-slate-200 hover:bg-slate-800 transition-colors whitespace-nowrap"
        >
          {nightStudio ? <Moon className="w-3.5 h-3.5 text-cyan-300" /> : <Sun className="w-3.5 h-3.5 text-amber-300" />}
          <span>{nightStudio ? 'กลางคืน' : 'กลางวัน'}</span>
        </button>
      </div>
    </div>
  );
};
