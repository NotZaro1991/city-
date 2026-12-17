import * as THREE from 'three';
import { DICE_BY_ID, type DiceModelDef, type DiceSkinId } from '../shared/neonCatalog';

export interface Dice3DHandle {
  diceId: DiceSkinId;
  group: THREE.Group;
  update: (elapsed: number) => void;
  dispose: () => void;
}

const PIP_LAYOUTS: Record<number, [number, number][]> = {
  1: [[0.5, 0.5]],
  2: [
    [0.27, 0.27],
    [0.73, 0.73],
  ],
  3: [
    [0.26, 0.26],
    [0.5, 0.5],
    [0.74, 0.74],
  ],
  4: [
    [0.27, 0.27],
    [0.73, 0.27],
    [0.27, 0.73],
    [0.73, 0.73],
  ],
  5: [
    [0.26, 0.26],
    [0.74, 0.26],
    [0.5, 0.5],
    [0.26, 0.74],
    [0.74, 0.74],
  ],
  6: [
    [0.27, 0.24],
    [0.73, 0.24],
    [0.27, 0.5],
    [0.73, 0.5],
    [0.27, 0.76],
    [0.73, 0.76],
  ],
};

// Matches BoxGeometry face order: +X(1), -X(6), +Y(2), -Y(5), +Z(3), -Z(4)
const FACE_VALUES = [1, 6, 2, 5, 3, 4];

function drawEmblemOnFace(
  ctx: CanvasRenderingContext2D,
  def: DiceModelDef,
  faceValue: number,
  size: number
): void {
  const cx = size * 0.5;
  const cy = size * 0.5;

  // Background surface styling per material
  const grad = ctx.createLinearGradient(0, 0, size, size);
  if (def.id === 'rainbow_neon') {
    grad.addColorStop(0, '#FF28C8');
    grad.addColorStop(0.28, '#A020F0');
    grad.addColorStop(0.55, '#176BFF');
    grad.addColorStop(0.8, '#00F5FF');
    grad.addColorStop(1, '#FFD700');
  } else if (def.id === 'galaxy') {
    grad.addColorStop(0, '#090D2E');
    grad.addColorStop(0.45, '#311068');
    grad.addColorStop(0.75, '#1D4ED8');
    grad.addColorStop(1, '#0F172A');
  } else if (def.id === 'fire_dragon') {
    grad.addColorStop(0, '#1C0A04');
    grad.addColorStop(0.45, '#7C2D12');
    grad.addColorStop(0.8, '#EA580C');
    grad.addColorStop(1, '#290B04');
  } else {
    grad.addColorStop(0, def.primaryColor);
    grad.addColorStop(1, def.secondaryColor);
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Inner beveled face plate
  const pad = size * 0.08;
  ctx.save();
  ctx.strokeStyle = def.emissiveColor;
  ctx.lineWidth = def.materialStyle === 'ivory' ? 5 : 8;
  ctx.globalAlpha = def.materialStyle === 'ivory' ? 0.35 : 0.85;
  ctx.beginPath();
  ctx.roundRect(pad, pad, size - pad * 2, size - pad * 2, size * 0.12);
  ctx.stroke();
  ctx.restore();

  // Texture pattern accents per dice type
  if (def.id === 'cyber_tech') {
    ctx.save();
    ctx.strokeStyle = '#00F5FF';
    ctx.lineWidth = 3;
    ctx.globalAlpha = 0.55;
    for (let i = 0; i < 4; i++) {
      const o = pad + 12 + i * 14;
      ctx.beginPath();
      ctx.moveTo(o, pad);
      ctx.lineTo(o, pad + 34);
      ctx.lineTo(o + 22, pad + 56);
      ctx.stroke();
    }
    ctx.restore();
  } else if (def.id === 'fire_dragon') {
    ctx.save();
    ctx.strokeStyle = '#FACC15';
    ctx.lineWidth = 4;
    ctx.globalAlpha = 0.72;
    ctx.beginPath();
    ctx.moveTo(20, 40);
    ctx.lineTo(95, 110);
    ctx.lineTo(65, 175);
    ctx.lineTo(140, 225);
    ctx.moveTo(235, 55);
    ctx.lineTo(165, 125);
    ctx.lineTo(210, 200);
    ctx.stroke();
    ctx.restore();
  } else if (def.id === 'diamond_ice' || def.id === 'frost_crystal') {
    ctx.save();
    ctx.strokeStyle = '#E0F2FE';
    ctx.lineWidth = 2.5;
    ctx.globalAlpha = 0.55;
    ctx.beginPath();
    ctx.moveTo(0, size * 0.35);
    ctx.lineTo(size * 0.5, 0);
    ctx.lineTo(size, size * 0.45);
    ctx.lineTo(size * 0.55, size);
    ctx.closePath();
    ctx.stroke();
    ctx.restore();
  } else if (def.id === 'galaxy' || def.id === 'cosmic_star') {
    ctx.save();
    const rg = ctx.createRadialGradient(cx, cy, 8, cx, cy, size * 0.46);
    rg.addColorStop(0, 'rgba(240, 171, 252, 0.55)');
    rg.addColorStop(0.5, 'rgba(56, 189, 248, 0.25)');
    rg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = rg;
    ctx.fillRect(0, 0, size, size);
    ctx.fillStyle = '#FFFFFF';
    for (let s = 0; s < 24; s++) {
      const sx = ((s * 73 + faceValue * 31) % 210) + 22;
      const sy = ((s * 97 + faceValue * 19) % 210) + 22;
      const sr = (s % 3) + 1;
      ctx.globalAlpha = 0.5 + (s % 5) * 0.1;
      ctx.beginPath();
      ctx.arc(sx, sy, sr, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  } else if (def.id === 'luxury_gold' || def.id === 'royal_crown') {
    ctx.save();
    ctx.strokeStyle = '#FEF08A';
    ctx.lineWidth = 3;
    ctx.globalAlpha = 0.65;
    ctx.strokeRect(pad + 10, pad + 10, size - (pad + 10) * 2, size - (pad + 10) * 2);
    ctx.restore();
  }

  // Signature center emblem watermark on face 1 and face 6 (or all faces lightly)
  const showBigEmblem = faceValue === 1 && def.emblem !== 'pips';
  if (showBigEmblem) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.fillStyle = def.pipColor;
    ctx.shadowColor = def.emissiveColor;
    ctx.shadowBlur = 18;

    if (def.emblem === 'crown') {
      ctx.beginPath();
      ctx.moveTo(-60, 38);
      ctx.lineTo(-68, -28);
      ctx.lineTo(-26, 4);
      ctx.lineTo(0, -48);
      ctx.lineTo(26, 4);
      ctx.lineTo(68, -28);
      ctx.lineTo(60, 38);
      ctx.closePath();
      ctx.fill();
      ctx.fillRect(-62, 42, 124, 16);
    } else if (def.emblem === 'heart') {
      ctx.beginPath();
      ctx.moveTo(0, 56);
      ctx.bezierCurveTo(-78, 8, -76, -54, -32, -54);
      ctx.bezierCurveTo(-8, -54, 0, -28, 0, -22);
      ctx.bezierCurveTo(0, -28, 8, -54, 32, -54);
      ctx.bezierCurveTo(76, -54, 78, 8, 0, 56);
      ctx.fill();
    } else if (def.emblem === 'star' || def.emblem === 'nebula') {
      ctx.beginPath();
      for (let i = 0; i < 10; i++) {
        const r = i % 2 === 0 ? 64 : 28;
        const a = (i * Math.PI) / 5 - Math.PI / 2;
        if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
        else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      ctx.closePath();
      ctx.fill();
    } else if (def.emblem === 'snowflake') {
      ctx.strokeStyle = def.pipColor;
      ctx.lineWidth = 10;
      ctx.lineCap = 'round';
      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI) / 3;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(Math.cos(a) * 62, Math.sin(a) * 62);
        ctx.stroke();
        const bx = Math.cos(a) * 38;
        const by = Math.sin(a) * 38;
        ctx.beginPath();
        ctx.moveTo(bx, by);
        ctx.lineTo(bx + Math.cos(a + 0.7) * 20, by + Math.sin(a + 0.7) * 20);
        ctx.moveTo(bx, by);
        ctx.lineTo(bx + Math.cos(a - 0.7) * 20, by + Math.sin(a - 0.7) * 20);
        ctx.stroke();
      }
    } else if (def.emblem === 'skull') {
      ctx.beginPath();
      ctx.arc(0, -10, 46, Math.PI, 0);
      ctx.lineTo(44, 18);
      ctx.lineTo(28, 52);
      ctx.lineTo(-28, 52);
      ctx.lineTo(-44, 18);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = def.secondaryColor;
      ctx.beginPath();
      ctx.arc(-18, -4, 13, 0, Math.PI * 2);
      ctx.arc(18, -4, 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillRect(-16, 30, 7, 16);
      ctx.fillRect(-3, 30, 7, 16);
      ctx.fillRect(10, 30, 7, 16);
    } else if (def.emblem === 'flame') {
      ctx.beginPath();
      ctx.moveTo(0, -64);
      ctx.bezierCurveTo(46, -24, 58, 22, 28, 54);
      ctx.bezierCurveTo(10, 68, -10, 68, -28, 54);
      ctx.bezierCurveTo(-58, 22, -46, -24, 0, -64);
      ctx.fill();
    } else if (def.emblem === 'circuit' || def.emblem === 'prism' || def.emblem === 'royal_crest') {
      ctx.strokeStyle = def.pipColor;
      ctx.lineWidth = 10;
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI) / 3 - Math.PI / 6;
        const rx = Math.cos(a) * 56;
        const ry = Math.sin(a) * 56;
        if (i === 0) ctx.moveTo(rx, ry);
        else ctx.lineTo(rx, ry);
      }
      ctx.closePath();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, 20, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    return;
  }

  // Standard crisp pips (or themed mini-pips) for values 1..6
  const pips = PIP_LAYOUTS[faceValue] || PIP_LAYOUTS[1];
  const radius = faceValue === 1 ? size * 0.14 : size * 0.085;
  for (const [px, py] of pips) {
    const x = px * size;
    const y = py * size;

    ctx.save();
    // Recessed pip shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
    ctx.beginPath();
    ctx.arc(x + 2, y + 3, radius * 1.08, 0, Math.PI * 2);
    ctx.fill();

    // Glowing pip body
    ctx.shadowColor = def.emissiveColor;
    ctx.shadowBlur = def.materialStyle === 'ivory' ? 2 : 12;
    ctx.fillStyle = def.id === 'classic_white' && faceValue === 1 ? '#DC2626' : def.pipColor;
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fill();

    // Specular highlight dot inside pip
    ctx.fillStyle = 'rgba(255,255,255,0.45)';
    ctx.beginPath();
    ctx.arc(x - radius * 0.28, y - radius * 0.28, radius * 0.26, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

function createFaceMaterials(def: DiceModelDef): {
  materials: THREE.MeshPhysicalMaterial[];
  textures: THREE.CanvasTexture[];
} {
  const materials: THREE.MeshPhysicalMaterial[] = [];
  const textures: THREE.CanvasTexture[] = [];

  const isMetal = def.materialStyle === 'metallic';
  const isCrystal =
    def.materialStyle === 'crystal' ||
    def.materialStyle === 'gemstone' ||
    def.materialStyle === 'frost';
  const isGlow =
    def.materialStyle === 'neon' ||
    def.materialStyle === 'cyber' ||
    def.materialStyle === 'magma' ||
    def.materialStyle === 'cosmic' ||
    def.materialStyle === 'prismatic';

  for (const faceVal of FACE_VALUES) {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 256;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      drawEmblemOnFace(ctx, def, faceVal, 256);
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    textures.push(tex);

    const mat = new THREE.MeshPhysicalMaterial({
      map: tex,
      roughness: isMetal ? 0.18 : isCrystal ? 0.1 : 0.24,
      metalness: isMetal ? 0.85 : def.materialStyle === 'cyber' ? 0.65 : isCrystal ? 0.15 : 0.12,
      clearcoat: isCrystal ? 1.0 : 0.72,
      clearcoatRoughness: 0.12,
      emissive: new THREE.Color(def.emissiveColor),
      emissiveMap: isGlow ? tex : undefined,
      emissiveIntensity: isGlow ? 0.42 : isCrystal ? 0.22 : 0.08,
    });
    materials.push(mat);
  }

  return { materials, textures };
}

/**
 * Builds one of the 15 distinct 3D PBR dice models with sculpted edge frames,
 * material-specific corner ornaments, and subtle animated aura accents.
 */
export function createDiceModel3D(diceId: DiceSkinId, size = 1.48): Dice3DHandle {
  const def = DICE_BY_ID[diceId] || DICE_BY_ID.classic_white;
  const group = new THREE.Group();
  group.name = `dice_${def.id}`;

  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const textures: THREE.Texture[] = [];

  // 1. Core cube body (slightly inset so beveled edge frame hugs it cleanly)
  const coreSize = size * 0.96;
  const coreGeo = new THREE.BoxGeometry(coreSize, coreSize, coreSize);
  geometries.push(coreGeo);
  const faceBundle = createFaceMaterials(def);
  materials.push(...faceBundle.materials);
  textures.push(...faceBundle.textures);

  const coreMesh = new THREE.Mesh(coreGeo, faceBundle.materials);
  coreMesh.castShadow = true;
  coreMesh.receiveShadow = true;
  group.add(coreMesh);

  // 2. Sculpted 12-edge chamfer frame (gives realistic bevel + neon/metallic trim)
  const edgeThickness = size * 0.068;
  const edgeLen = size * 0.99;
  const half = size * 0.485;

  const frameMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(
      def.materialStyle === 'metallic'
        ? '#FFD700'
        : def.materialStyle === 'ivory'
          ? '#CBD5E1'
          : def.emissiveColor
    ),
    metalness: def.materialStyle === 'metallic' ? 0.92 : 0.55,
    roughness: 0.22,
    emissive: new THREE.Color(def.emissiveColor),
    emissiveIntensity: def.materialStyle === 'ivory' ? 0.15 : 0.78,
  });
  materials.push(frameMat);

  const barX = new THREE.BoxGeometry(edgeLen, edgeThickness, edgeThickness);
  const barY = new THREE.BoxGeometry(edgeThickness, edgeLen, edgeThickness);
  const barZ = new THREE.BoxGeometry(edgeThickness, edgeThickness, edgeLen);
  geometries.push(barX, barY, barZ);

  const signs = [-1, 1];
  for (const s1 of signs) {
    for (const s2 of signs) {
      const mx = new THREE.Mesh(barX, frameMat);
      mx.position.set(0, s1 * half, s2 * half);
      group.add(mx);

      const my = new THREE.Mesh(barY, frameMat);
      my.position.set(s1 * half, 0, s2 * half);
      group.add(my);

      const mz = new THREE.Mesh(barZ, frameMat);
      mz.position.set(s1 * half, s2 * half, 0);
      group.add(mz);
    }
  }

  // 3. Corner 3D ornaments (unique geometry per rarity/theme)
  const cornerGeo =
    def.materialStyle === 'crystal' || def.materialStyle === 'frost'
      ? new THREE.OctahedronGeometry(size * 0.08, 0)
      : def.materialStyle === 'metallic' || def.materialStyle === 'obsidian'
        ? new THREE.DodecahedronGeometry(size * 0.072, 0)
        : new THREE.SphereGeometry(size * 0.065, 10, 10);
  geometries.push(cornerGeo);

  const cornerMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(def.glowRingColor),
    metalness: 0.85,
    roughness: 0.16,
    emissive: new THREE.Color(def.emissiveColor),
    emissiveIntensity: def.materialStyle === 'ivory' ? 0.1 : 0.95,
  });
  materials.push(cornerMat);

  for (const sx of signs) {
    for (const sy of signs) {
      for (const sz of signs) {
        const stud = new THREE.Mesh(cornerGeo, cornerMat);
        stud.position.set(sx * half, sy * half, sz * half);
        group.add(stud);
      }
    }
  }

  // 4. Optional mythic orbiting halo for Galaxy / Rainbow Neon / Fire Dragon
  let auraRing: THREE.Mesh | null = null;
  if (
    def.id === 'galaxy' ||
    def.id === 'rainbow_neon' ||
    def.id === 'fire_dragon' ||
    def.id === 'royal_crown' ||
    def.id === 'luxury_gold'
  ) {
    const ringGeo = new THREE.TorusGeometry(size * 0.72, size * 0.024, 10, 42);
    geometries.push(ringGeo);
    const ringMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(def.glowRingColor),
      transparent: true,
      opacity: 0.55,
    });
    materials.push(ringMat);
    auraRing = new THREE.Mesh(ringGeo, ringMat);
    auraRing.rotation.x = Math.PI / 2;
    group.add(auraRing);
  }

  const rainbowColor = new THREE.Color();

  const update = (elapsed: number) => {
    if (def.id === 'rainbow_neon') {
      const hue = (elapsed * 0.22) % 1;
      rainbowColor.setHSL(hue, 1.0, 0.58);
      frameMat.emissive.copy(rainbowColor);
      cornerMat.emissive.copy(rainbowColor);
      if (auraRing) {
        (auraRing.material as THREE.MeshBasicMaterial).color.copy(rainbowColor);
      }
    } else if (def.materialStyle !== 'ivory') {
      const pulse = 0.68 + Math.sin(elapsed * 3.4) * 0.24;
      frameMat.emissiveIntensity = pulse;
    }
    if (auraRing) {
      auraRing.rotation.z = elapsed * 1.4;
      auraRing.rotation.x = Math.PI / 2 + Math.sin(elapsed * 1.8) * 0.22;
    }
  };

  const dispose = () => {
    for (const g of geometries) g.dispose();
    for (const m of materials) m.dispose();
    for (const t of textures) t.dispose();
  };

  return { diceId: def.id, group, update, dispose };
}

// ==========================================
// SINGLE-CONTEXT POOLED 3D THUMBNAIL STUDIO
// ==========================================
const diceThumbnailCache = new Map<DiceSkinId, string>();
let sharedDiceRenderer: THREE.WebGLRenderer | null = null;

function getSharedDiceRenderer(): THREE.WebGLRenderer | null {
  if (typeof document === 'undefined') return null;
  if (!sharedDiceRenderer) {
    try {
      const canvas = document.createElement('canvas');
      canvas.width = 160;
      canvas.height = 160;
      sharedDiceRenderer = new THREE.WebGLRenderer({
        canvas,
        antialias: true,
        alpha: true,
        preserveDrawingBuffer: true,
      });
      sharedDiceRenderer.setPixelRatio(1);
      sharedDiceRenderer.setSize(160, 160, false);
      sharedDiceRenderer.toneMapping = THREE.ACESFilmicToneMapping;
      sharedDiceRenderer.toneMappingExposure = 1.25;
    } catch {
      return null;
    }
  }
  return sharedDiceRenderer;
}

/**
 * Renders a crisp 3D PBR thumbnail (cached WebP/PNG data URL) for any of the 15 dice.
 * Uses a single offscreen WebGL context so all 15 thumbnails load safely with zero context overflow.
 */
export function renderDiceThumbnailDataUrl(diceId: DiceSkinId): string {
  const cached = diceThumbnailCache.get(diceId);
  if (cached) return cached;

  const renderer = getSharedDiceRenderer();
  if (!renderer) return '';

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 30);
  camera.position.set(2.55, 2.25, 2.85);
  camera.lookAt(0, 0, 0);

  const def = DICE_BY_ID[diceId] || DICE_BY_ID.classic_white;

  const ambient = new THREE.AmbientLight(0xffffff, 1.35);
  scene.add(ambient);

  const keyLight = new THREE.DirectionalLight(0xffffff, 2.2);
  keyLight.position.set(4, 6, 4);
  scene.add(keyLight);

  const rimCyan = new THREE.PointLight(new THREE.Color(def.glowRingColor), 3.4, 12);
  rimCyan.position.set(-3, 2, 2.5);
  scene.add(rimCyan);

  const rimAccent = new THREE.PointLight(new THREE.Color(def.emissiveColor), 2.8, 12);
  rimAccent.position.set(2.5, -1.5, -2.5);
  scene.add(rimAccent);

  const handle = createDiceModel3D(diceId, 1.45);
  // Heroic 3/4 pose showcasing front, top, and side faces clearly
  handle.group.rotation.set(0.18, -0.35, 0.08);
  handle.update(0.8);
  scene.add(handle.group);

  renderer.clear();
  renderer.render(scene, camera);

  let dataUrl = '';
  try {
    dataUrl = renderer.domElement.toDataURL('image/webp', 0.9);
    if (!dataUrl.startsWith('data:image/webp')) {
      dataUrl = renderer.domElement.toDataURL('image/png');
    }
  } catch {
    dataUrl = '';
  }

  scene.remove(handle.group);
  handle.dispose();

  if (dataUrl) {
    diceThumbnailCache.set(diceId, dataUrl);
  }
  return dataUrl;
}
