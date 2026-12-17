import * as THREE from 'three';

export type FabricTextureKind = 'wool' | 'silk' | 'velvet' | 'leather' | 'brocade' | 'skin' | 'hair' | 'cotton' | 'denim_weave';
export type SignatureAlbedoKind = 'pinstripe' | 'ermine_fur' | 'royal_brocade' | 'tribal_tattoo' | 'denim';

const fabricBumpCache = new Map<FabricTextureKind, THREE.CanvasTexture>();
const fabricRoughnessCache = new Map<FabricTextureKind, THREE.CanvasTexture>();
const signatureAlbedoCache = new Map<SignatureAlbedoKind, THREE.CanvasTexture>();
const irisTextureCache = new Map<string, THREE.CanvasTexture>();
const hairAlbedoCache = new Map<string, THREE.CanvasTexture>();
const skinAlbedoCache = new Map<string, THREE.CanvasTexture>();

// Deterministic pseudo-random helper for repeatable organic pores & fabric fibers
function hash2d(x: number, y: number): number {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}

/**
 * Generates high-resolution (256x256) procedural PBR bump/micro-detail maps
 * for realistic skin pores, directional hair strands, twill wool folds,
 * pebbled leather grain, denim weave, silk sheen, and fine stitching.
 */
export function getFabricBumpTexture(kind: FabricTextureKind): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const cached = fabricBumpCache.get(kind);
  if (cached) return cached;

  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, size, size);

  if (kind === 'skin') {
    // Organic multi-scale dermis micro-pores & fine skin creases
    for (let y = 0; y < size; y += 2) {
      for (let x = 0; x < size; x += 2) {
        const h1 = hash2d(x * 0.5, y * 0.5);
        const h2 = hash2d(x * 0.15 + 19, y * 0.15 + 7);
        const pore = h1 > 0.87 ? -34 : (h2 - 0.5) * 18;
        const v = Math.max(0, Math.min(255, Math.round(128 + pore)));
        ctx.fillStyle = `rgb(${v},${v},${v})`;
        ctx.fillRect(x, y, 2, 2);
      }
    }
    // Subtle cross-hatched micro-dermis lines
    ctx.strokeStyle = 'rgba(90,90,90,0.12)';
    ctx.lineWidth = 0.7;
    for (let i = -size; i < size * 2; i += 14) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i + size * 0.5, size);
      ctx.stroke();
    }
  } else if (kind === 'hair') {
    // Fine longitudinal hair strand grooves for realistic anisotropic specular break-up
    for (let x = 0; x < size; x += 1) {
      const wave = Math.sin(x * 0.45) * 16 + (hash2d(x, 3) - 0.5) * 44;
      const v = Math.max(20, Math.min(240, Math.round(128 + wave)));
      ctx.fillStyle = `rgb(${v},${v},${v})`;
      ctx.fillRect(x, 0, 1, size);
    }
    // Subtle strand flyaway variation along length
    for (let i = 0; i < 90; i++) {
      const x = Math.floor(hash2d(i, 11) * size);
      ctx.strokeStyle = i % 2 === 0 ? 'rgba(255,255,255,0.22)' : 'rgba(20,20,20,0.24)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.bezierCurveTo(x + 3, size * 0.35, x - 3, size * 0.7, x, size);
      ctx.stroke();
    }
  } else if (kind === 'wool' || kind === 'cotton') {
    // Fine suiting twill weave + subtle natural cloth drape folds
    for (let y = 0; y < size; y += 2) {
      const fold = Math.sin((y / size) * Math.PI * 6) * 14;
      ctx.fillStyle = fold > 0 ? `rgba(255,255,255,${(fold / 255).toFixed(3)})` : `rgba(0,0,0,${(-fold / 255).toFixed(3)})`;
      ctx.fillRect(0, y, size, 2);
    }
    ctx.strokeStyle = 'rgba(255,255,255,0.18)';
    ctx.lineWidth = 1;
    for (let i = -size; i < size * 2; i += 4) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i + size, size);
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(0,0,0,0.16)';
    for (let i = -size; i < size * 2; i += 8) {
      ctx.beginPath();
      ctx.moveTo(i + 2, 0);
      ctx.lineTo(i + 2 + size, size);
      ctx.stroke();
    }
    // Subtle tailor seam line along vertical edge
    ctx.strokeStyle = 'rgba(30,30,30,0.45)';
    ctx.setLineDash([4, 3]);
    ctx.beginPath();
    ctx.moveTo(size * 0.5, 0);
    ctx.lineTo(size * 0.5, size);
    ctx.stroke();
    ctx.setLineDash([]);
  } else if (kind === 'denim_weave') {
    // Heavy diagonal selvedge denim twill + natural knee/thigh crease folds
    for (let y = 0; y < size; y += 2) {
      const crease = Math.sin((y / size) * Math.PI * 8 + Math.cos(y * 0.05)) * 18;
      ctx.fillStyle = crease > 0 ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.1)';
      ctx.fillRect(0, y, size, 2);
    }
    ctx.strokeStyle = 'rgba(255,255,255,0.24)';
    ctx.lineWidth = 1.2;
    for (let i = -size; i < size * 2; i += 4) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i + size, size);
      ctx.stroke();
    }
    // Double-needle denim topstitching seam
    ctx.strokeStyle = 'rgba(240,240,240,0.5)';
    ctx.setLineDash([5, 3]);
    ctx.beginPath();
    ctx.moveTo(12, 0);
    ctx.lineTo(12, size);
    ctx.moveTo(17, 0);
    ctx.lineTo(17, size);
    ctx.stroke();
    ctx.setLineDash([]);
  } else if (kind === 'silk') {
    for (let y = 0; y < size; y += 2) {
      const ripple = Math.sin((y / size) * Math.PI * 10) * 14;
      ctx.fillStyle = y % 4 === 0 ? 'rgba(255,255,255,0.14)' : 'rgba(0,0,0,0.07)';
      ctx.fillRect(0, y, size, 1);
      if (Math.abs(ripple) > 8) {
        ctx.fillStyle = ripple > 0 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.06)';
        ctx.fillRect(0, y, size, 2);
      }
    }
  } else if (kind === 'velvet') {
    for (let y = 0; y < size; y += 2) {
      for (let x = 0; x < size; x += 2) {
        const v = hash2d(x * 0.7, y * 0.7);
        ctx.fillStyle = v > 0.5 ? 'rgba(255,255,255,0.15)' : 'rgba(0,0,0,0.16)';
        ctx.fillRect(x, y, 2, 2);
      }
    }
  } else if (kind === 'leather') {
    // Full-grain pebbled leather + organic stress creases
    for (let y = 0; y < size; y += 5) {
      for (let x = 0; x < size; x += 5) {
        const ox = ((y / 5) % 2) * 2.5;
        const n = hash2d(x, y);
        const shade = n > 0.5 ? 'rgba(255,255,255,0.24)' : 'rgba(0,0,0,0.22)';
        ctx.fillStyle = shade;
        ctx.beginPath();
        ctx.arc(x + ox, y, 1.8 + n * 0.7, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.strokeStyle = 'rgba(0,0,0,0.22)';
    ctx.lineWidth = 1.4;
    for (let c = 0; c < 14; c++) {
      const y0 = hash2d(c, 5) * size;
      ctx.beginPath();
      ctx.moveTo(0, y0);
      ctx.quadraticCurveTo(size * 0.5, y0 + (hash2d(c, 9) - 0.5) * 32, size, y0 + (hash2d(c, 13) - 0.5) * 20);
      ctx.stroke();
    }
  } else {
    // Raised metallic brocade embroidery relief
    ctx.strokeStyle = 'rgba(255,255,255,0.42)';
    ctx.lineWidth = 2;
    for (let y = 0; y <= size; y += 24) {
      for (let x = 0; x <= size; x += 24) {
        ctx.beginPath();
        ctx.moveTo(x, y - 9);
        ctx.quadraticCurveTo(x + 9, y, x, y + 9);
        ctx.quadraticCurveTo(x - 9, y, x, y - 9);
        ctx.stroke();
      }
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(
    kind === 'brocade' ? 3 : kind === 'hair' ? 4 : kind === 'skin' ? 3 : 4,
    kind === 'brocade' ? 3 : kind === 'hair' ? 2 : kind === 'skin' ? 3 : 4
  );
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  fabricBumpCache.set(kind, tex);
  return tex;
}

/**
 * Generates linear-space roughness variation maps so leather, skin, and cloth
 * break up specular highlights organically instead of looking like uniform plastic.
 */
export function getFabricRoughnessTexture(kind: FabricTextureKind): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const cached = fabricRoughnessCache.get(kind);
  if (cached) return cached;

  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const baseVal =
    kind === 'leather' ? 115 : kind === 'silk' ? 88 : kind === 'skin' ? 132 : kind === 'hair' ? 96 : 165;
  ctx.fillStyle = `rgb(${baseVal},${baseVal},${baseVal})`;
  ctx.fillRect(0, 0, size, size);

  for (let y = 0; y < size; y += 2) {
    for (let x = 0; x < size; x += 2) {
      const n = (hash2d(x * 0.4, y * 0.4) - 0.5) * (kind === 'leather' ? 54 : kind === 'skin' ? 34 : 28);
      const v = Math.max(40, Math.min(245, Math.round(baseVal + n)));
      ctx.fillStyle = `rgb(${v},${v},${v})`;
      ctx.fillRect(x, y, 2, 2);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  tex.needsUpdate = true;
  fabricRoughnessCache.set(kind, tex);
  return tex;
}

/**
 * Subtle realistic skin albedo texture with micro-freckling, subsurface warmth,
 * and gentle tone variation so skin looks alive under UE5 studio lighting.
 */
export function getSkinAlbedoTexture(baseHex: string): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const cached = skinAlbedoCache.get(baseHex);
  if (cached) return cached;

  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const baseColor = new THREE.Color(baseHex || '#EBC3A1');
  const warmColor = baseColor.clone().lerp(new THREE.Color('#D96B52'), 0.14);
  const coolColor = baseColor.clone().multiplyScalar(0.93);

  ctx.fillStyle = `#${baseColor.getHexString()}`;
  ctx.fillRect(0, 0, size, size);

  // Soft warm capillary / subsurface blotches
  for (let i = 0; i < 45; i++) {
    const x = hash2d(i, 21) * size;
    const y = hash2d(i, 47) * size;
    const r = 16 + hash2d(i, 73) * 34;
    const grad = ctx.createRadialGradient(x, y, 1, x, y, r);
    const col = i % 2 === 0 ? warmColor : coolColor;
    grad.addColorStop(0, `rgba(${Math.round(col.r * 255)},${Math.round(col.g * 255)},${Math.round(col.b * 255)},0.16)`);
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }

  // Ultra-subtle micro-imperfections & pores
  for (let i = 0; i < 420; i++) {
    const x = hash2d(i, 91) * size;
    const y = hash2d(i, 107) * size;
    ctx.fillStyle = i % 3 === 0 ? 'rgba(130,72,52,0.08)' : 'rgba(255,236,220,0.07)';
    ctx.fillRect(x, y, 1.5, 1.5);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  skinAlbedoCache.set(baseHex, tex);
  return tex;
}

/**
 * Strand-shaded directional hair albedo texture with root darkening and sheen highlights.
 */
export function getHairAlbedoTexture(baseHex: string): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const cached = hairAlbedoCache.get(baseHex);
  if (cached) return cached;

  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const base = new THREE.Color(baseHex || '#1B1D24');
  const dark = base.clone().multiplyScalar(0.62);
  const light = base.clone().lerp(new THREE.Color('#FFF3D6'), 0.28);

  const grad = ctx.createLinearGradient(0, 0, 0, size);
  grad.addColorStop(0, `#${dark.getHexString()}`);
  grad.addColorStop(0.45, `#${base.getHexString()}`);
  grad.addColorStop(1, `#${base.clone().multiplyScalar(0.88).getHexString()}`);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  for (let x = 0; x < size; x += 2) {
    const n = hash2d(x, 19);
    const col = n > 0.65 ? light : n < 0.3 ? dark : base;
    ctx.fillStyle = `rgba(${Math.round(col.r * 255)},${Math.round(col.g * 255)},${Math.round(col.b * 255)},${(0.28 + n * 0.25).toFixed(2)})`;
    ctx.fillRect(x, 0, 1.5, size);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 1);
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  hairAlbedoCache.set(baseHex, tex);
  return tex;
}

/**
 * Multi-ring photorealistic human iris CanvasTexture with radial stroma fibers,
 * dark limbal ring, pupil aperture, and warm inner collarette.
 */
export function getRealisticIrisTexture(irisHex: string): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const cached = irisTextureCache.get(irisHex);
  if (cached) return cached;

  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const cx = size / 2;
  const cy = size / 2;
  const r = size * 0.48;
  const base = new THREE.Color(irisHex);
  const rim = base.clone().multiplyScalar(0.32);
  const inner = base.clone().lerp(new THREE.Color('#D99B4E'), 0.35);

  ctx.fillStyle = '#0A0D14';
  ctx.fillRect(0, 0, size, size);

  const grad = ctx.createRadialGradient(cx, cy, r * 0.25, cx, cy, r);
  grad.addColorStop(0, `#${inner.getHexString()}`);
  grad.addColorStop(0.58, `#${base.getHexString()}`);
  grad.addColorStop(0.88, `#${rim.getHexString()}`);
  grad.addColorStop(1, '#07090F');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();

  // Radial iris stroma fibers
  for (let i = 0; i < 72; i++) {
    const a = (i / 72) * Math.PI * 2;
    const bright = i % 2 === 0;
    ctx.strokeStyle = bright ? 'rgba(255,248,235,0.22)' : 'rgba(10,12,18,0.26)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * r * 0.32, cy + Math.sin(a) * r * 0.32);
    ctx.lineTo(cx + Math.cos(a) * r * 0.88, cy + Math.sin(a) * r * 0.88);
    ctx.stroke();
  }

  // Crisp deep pupil
  ctx.fillStyle = '#040508';
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.36, 0, Math.PI * 2);
  ctx.fill();

  // Dual studio softbox catchlights
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  ctx.beginPath();
  ctx.ellipse(cx + r * 0.22, cy - r * 0.24, r * 0.14, r * 0.1, -0.35, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(210,235,255,0.45)';
  ctx.beginPath();
  ctx.arc(cx - r * 0.2, cy + r * 0.24, r * 0.06, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  irisTextureCache.set(irisHex, tex);
  return tex;
}

/**
 * Generates bespoke high-resolution (512x512) signature fabric albedo maps
 * (Savile Row pinstripe, spotted royal ermine fur, imperial sapphire gold brocade,
 * forearm tribal ink tattoo, and worn dark selvedge denim with stitching).
 */
export function getSignatureAlbedoTexture(kind: SignatureAlbedoKind): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const cached = signatureAlbedoCache.get(kind);
  if (cached) return cached;

  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  if (kind === 'pinstripe') {
    // Savile Row dark espresso-charcoal worsted wool with crisp chalk pinstripes & fine diagonal twill
    ctx.fillStyle = '#29221E';
    ctx.fillRect(0, 0, size, size);
    ctx.strokeStyle = 'rgba(255,255,255,0.035)';
    ctx.lineWidth = 1;
    for (let i = -size; i < size * 2; i += 6) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i + size, size);
      ctx.stroke();
    }
    for (let x = 0; x < size; x += 24) {
      ctx.fillStyle = 'rgba(226, 214, 198, 0.48)';
      ctx.fillRect(x, 0, 2, size);
      ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
      ctx.fillRect(x + 3, 0, 1.5, size);
    }
  } else if (kind === 'ermine_fur') {
    // Plush royal white ermine fur with dense directional hairs & realistic dark tail spots
    ctx.fillStyle = '#F2F4F7';
    ctx.fillRect(0, 0, size, size);
    for (let i = 0; i < 1400; i++) {
      const fx = hash2d(i, 3) * size;
      const fy = hash2d(i, 7) * size;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(218,226,236,0.72)' : 'rgba(255,255,255,0.85)';
      ctx.fillRect(fx, fy, 2, 10);
    }
    const spots = [
      [68, 84], [216, 56], [372, 108], [128, 236], [296, 204],
      [448, 264], [56, 396], [232, 368], [388, 424], [156, 476],
    ];
    for (const [sx, sy] of spots) {
      const grad = ctx.createRadialGradient(sx, sy + 10, 2, sx, sy + 10, 18);
      grad.addColorStop(0, '#181412');
      grad.addColorStop(0.55, '#3E3530');
      grad.addColorStop(1, 'rgba(242,244,247,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.ellipse(sx, sy + 10, 10, 19, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (kind === 'royal_brocade') {
    // Imperial sapphire-blue velvet woven with baroque gold damask & thread glint
    ctx.fillStyle = '#1B3368';
    ctx.fillRect(0, 0, size, size);
    for (let y = 0; y < size; y += 4) {
      ctx.fillStyle = y % 8 === 0 ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.06)';
      ctx.fillRect(0, y, size, 2);
    }
    ctx.strokeStyle = 'rgba(229, 188, 92, 0.78)';
    ctx.lineWidth = 3.2;
    for (let y = 32; y < size; y += 64) {
      for (let x = 32; x < size; x += 64) {
        ctx.beginPath();
        ctx.moveTo(x, y - 20);
        ctx.quadraticCurveTo(x + 18, y, x, y + 20);
        ctx.quadraticCurveTo(x - 18, y, x, y - 20);
        ctx.stroke();
        ctx.strokeStyle = 'rgba(248, 217, 132, 0.5)';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(x, y, 10, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = 'rgba(248, 216, 128, 0.72)';
        ctx.beginPath();
        ctx.arc(x, y, 4, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(229, 188, 92, 0.78)';
        ctx.lineWidth = 3.2;
      }
    }
  } else if (kind === 'tribal_tattoo') {
    // Realistic warm-tanned forearm skin overlaid with bold curved Polynesian/tribal ink
    ctx.fillStyle = '#C89268';
    ctx.fillRect(0, 0, size, size);
    for (let i = 0; i < 240; i++) {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(145,86,54,0.08)' : 'rgba(255,230,206,0.07)';
      ctx.fillRect(hash2d(i, 5) * size, hash2d(i, 12) * size, 3, 3);
    }
    ctx.strokeStyle = '#171A21';
    ctx.lineWidth = 15;
    ctx.lineCap = 'round';
    for (let i = 0; i < 6; i++) {
      const y0 = 48 + i * 76;
      ctx.beginPath();
      ctx.moveTo(0, y0);
      ctx.bezierCurveTo(size * 0.28, y0 - 44, size * 0.68, y0 + 50, size, y0 - 14);
      ctx.stroke();
    }
    ctx.strokeStyle = '#242934';
    ctx.lineWidth = 6;
    for (let i = 0; i < 5; i++) {
      const y0 = 86 + i * 76;
      ctx.beginPath();
      ctx.moveTo(0, y0);
      ctx.bezierCurveTo(size * 0.35, y0 + 34, size * 0.7, y0 - 34, size, y0 + 18);
      ctx.stroke();
    }
  } else {
    // Dark indigo luxury selvedge denim with thigh wash gradient, weave, and amber topstitching
    const grad = ctx.createLinearGradient(0, 0, size, 0);
    grad.addColorStop(0, '#182835');
    grad.addColorStop(0.5, '#253C4E');
    grad.addColorStop(1, '#182835');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
    ctx.strokeStyle = 'rgba(155, 192, 224, 0.14)';
    ctx.lineWidth = 1.5;
    for (let i = -size; i < size * 2; i += 6) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i + size, size);
      ctx.stroke();
    }
    // Subtle contrast copper outseam stitch
    ctx.strokeStyle = 'rgba(212, 152, 78, 0.55)';
    ctx.lineWidth = 2;
    ctx.setLineDash([7, 5]);
    ctx.beginPath();
    ctx.moveTo(16, 0);
    ctx.lineTo(16, size);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(kind === 'pinstripe' ? 2.2 : kind === 'royal_brocade' ? 2 : 1.5, kind === 'pinstripe' ? 2.2 : 1.5);
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  signatureAlbedoCache.set(kind, tex);
  return tex;
}

/**
 * Anatomically sculpted realistic human head geometry with cranium, brow ridge,
 * orbital eye sockets, cheekbones, tapered jawline, defined chin, and integrated nose bridge.
 */
export function createSculptedHeadGeometry(isFemale: boolean): THREE.BufferGeometry {
  const geo = new THREE.SphereGeometry(0.142, 42, 34);
  const pos = geo.attributes.position;
  const v = new THREE.Vector3();

  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    // Normalize coordinates relative to radius 0.142
    const nx = v.x / 0.142;
    const ny = v.y / 0.142;
    const nz = v.z / 0.142;

    let x = v.x * (isFemale ? 0.87 : 0.92);
    let y = v.y * (isFemale ? 1.12 : 1.15);
    let z = v.z * 0.98;

    // 1. Cranium fullness at upper back, slight narrowing at temples
    if (ny > 0.25) {
      const topT = Math.min(1, (ny - 0.25) / 0.75);
      x *= 1 + 0.04 * Math.sin(topT * Math.PI);
      if (nz < 0) z *= 1 + 0.06 * Math.sin(topT * Math.PI);
    }

    // 2. Sculpted jawline & chin tapering cleanly below mid-face
    if (ny < 0.05) {
      const lowerT = Math.min(1, (0.05 - ny) / 1.05);
      const jawTaper = isFemale ? 0.44 : 0.34;
      x *= 1 - lowerT * jawTaper;
      // Forward chin projection + crisp mandibular angle on males
      if (nz > 0.15) {
        const chinSpot = Math.exp(-((nx * nx) / 0.22 + ((ny + 0.78) * (ny + 0.78)) / 0.16));
        z += chinSpot * (isFemale ? 0.016 : 0.022);
        y -= chinSpot * 0.008;
      }
      // Subtle jaw corner on side-lower face
      const jawCorner = Math.exp(-(((Math.abs(nx) - 0.72) ** 2) / 0.08 + ((ny + 0.46) ** 2) / 0.09));
      x += Math.sign(nx) * jawCorner * (isFemale ? 0.004 : 0.011);
      // Hollow cheek under zygomatic arch
      if (nz > 0.1) {
        const cheekHollow = Math.exp(-(((Math.abs(nx) - 0.56) ** 2) / 0.07 + ((ny + 0.28) ** 2) / 0.08));
        z -= cheekHollow * 0.008;
        x -= Math.sign(nx) * cheekHollow * 0.005;
      }
    }

    // 3. Facial frontal landmarks (nz > 0.25)
    if (nz > 0.25) {
      // Orbital eye sockets (recessed cleanly so eyeballs sit inside lids!)
      const socketL = Math.exp(-(((nx + 0.34) ** 2) / 0.045 + ((ny - 0.07) ** 2) / 0.032));
      const socketR = Math.exp(-(((nx - 0.34) ** 2) / 0.045 + ((ny - 0.07) ** 2) / 0.032));
      z -= (socketL + socketR) * 0.018;

      // Sculpted brow ridge above sockets
      const brow = Math.exp(-(((Math.abs(nx) - 0.32) ** 2) / 0.09 + ((ny - 0.26) ** 2) / 0.018));
      z += brow * (isFemale ? 0.007 : 0.014);

      // High zygomatic cheekbones
      const cheek = Math.exp(-(((Math.abs(nx) - 0.55) ** 2) / 0.065 + ((ny + 0.08) ** 2) / 0.045));
      z += cheek * (isFemale ? 0.013 : 0.01);
      x += Math.sign(nx) * cheek * 0.007;

      // Integrated sculpted nasal bridge & tip
      const noseRidge = Math.exp(-((nx * nx) / 0.014 + ((ny + 0.06) ** 2) / 0.06));
      const noseTip = Math.exp(-((nx * nx) / 0.018 + ((ny + 0.2) ** 2) / 0.015));
      z += noseRidge * 0.018 + noseTip * 0.015;

      // Subtle upper/lower mouth mound (muzzle plane)
      const mouthPlane = Math.exp(-((nx * nx) / 0.14 + ((ny + 0.44) ** 2) / 0.04));
      z += mouthPlane * 0.01;
    }

    pos.setXYZ(i, x, y, z);
  }

  geo.computeVertexNormals();
  return geo;
}

/**
 * Anatomically tapered human limb segment (thigh, calf, upper arm, forearm) with
 * realistic muscle silhouette and subtle cloth tension folds when clothed.
 */
export function createSculptedLimbGeometry(
  topR: number,
  midR: number,
  botR: number,
  height: number,
  clothFolds = 0
): THREE.BufferGeometry {
  const steps = 12;
  const pts: THREE.Vector2[] = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps; // 0 = bottom, 1 = top
    const y = (t - 0.5) * height;
    // Smooth anatomical taper through top, mid-muscle, and distal end
    let r: number;
    if (t < 0.5) {
      const k = t * 2;
      r = THREE.MathUtils.lerp(botR, midR, Math.sin(k * Math.PI * 0.5));
    } else {
      const k = (t - 0.5) * 2;
      r = THREE.MathUtils.lerp(midR, topR, k * k * (3 - 2 * k));
    }
    if (clothFolds > 0) {
      // Natural compression wrinkles near knee/elbow/ankle cuff
      const foldWave = Math.sin(t * Math.PI * 7) * clothFolds * (0.4 + 0.6 * Math.abs(t - 0.5));
      r += foldWave;
    }
    pts.push(new THREE.Vector2(Math.max(0.008, r), y));
  }
  const geo = new THREE.LatheGeometry(pts, 20);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Beveled tailored jacket lapel built via ExtrudeGeometry so collars/lapels have
 * real garment thickness and catch studio specular highlights on their edge seams.
 */
export function createTailoredLapelGeometry(side: -1 | 1, height = 0.29, width = 0.072): THREE.BufferGeometry {
  const s = side;
  const shape = new THREE.Shape();
  shape.moveTo(0, -height * 0.5);
  shape.lineTo(s * width * 0.25, height * 0.5);
  shape.lineTo(s * width * 0.92, height * 0.32);
  // Crisp tailored notch
  shape.lineTo(s * width * 0.64, height * 0.18);
  shape.lineTo(s * width * 1.0, height * 0.08);
  shape.lineTo(s * width * 0.32, -height * 0.5);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.011,
    bevelEnabled: true,
    bevelThickness: 0.004,
    bevelSize: 0.0035,
    bevelSegments: 2,
  });
  geo.computeVertexNormals();
  return geo;
}

/**
 * Creates a smoothly tapered sculpted hair lock along a 3D CatmullRomCurve3
 * so hair reads as layered strands with organic volume rather than rigid capsules.
 */
export function createHairStrandGeometry(
  points: THREE.Vector3[],
  baseRadius: number,
  tipScale = 0.28,
  tubularSegments = 16
): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3(points);
  const radialSegments = 8;
  const geo = new THREE.TubeGeometry(curve, tubularSegments, baseRadius, radialSegments, false);
  const pos = geo.attributes.position;
  const center = new THREE.Vector3();
  const vert = new THREE.Vector3();

  for (let i = 0; i <= tubularSegments; i++) {
    const t = i / tubularSegments;
    curve.getPointAt(t, center);
    // Taper smoothly toward root and sharply toward flowing tip, flatten slightly into a ribbon
    const taper = t < 0.15 ? 0.68 + (t / 0.15) * 0.32 : THREE.MathUtils.lerp(1.0, tipScale, Math.pow((t - 0.15) / 0.85, 1.15));
    for (let j = 0; j <= radialSegments; j++) {
      const idx = i * (radialSegments + 1) + j;
      vert.fromBufferAttribute(pos, idx);
      vert.sub(center);
      vert.multiplyScalar(taper);
      vert.z *= 0.72; // slight ribbon flattening for realistic hair card volume
      vert.add(center);
      pos.setXYZ(idx, vert.x, vert.y, vert.z);
    }
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Articulated realistic human hand with tapered palm, metacarpal contour,
 * 2-segment thumb, and 4 individual tapered fingers in a natural relaxed pose.
 */
export function createSculptedHandGroup(
  side: -1 | 1,
  skinMat: THREE.Material,
  gloveMat: THREE.Material | null
): THREE.Group {
  const hand = new THREE.Group();
  const palmMat = gloveMat || skinMat;

  // Tapered anatomical palm + back of hand
  const palm = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.068, 0.028, 3, 3, 2), palmMat);
  palm.scale.set(0.95, 1.0, 0.92);
  palm.position.set(0, -0.036, 0);
  palm.castShadow = true;
  hand.add(palm);

  const wristHeel = new THREE.Mesh(new THREE.SphereGeometry(0.028, 12, 10), palmMat);
  wristHeel.scale.set(1.0, 0.85, 0.72);
  wristHeel.position.set(0, -0.008, 0);
  hand.add(wristHeel);

  // Knuckle ridge (padded leather knuckle guard when fingerless gloves are worn)
  const knuckleRidge = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.012, 0.044, 5, 10),
    gloveMat || skinMat
  );
  knuckleRidge.rotation.z = Math.PI / 2;
  knuckleRidge.position.set(0, -0.068, 0.004);
  hand.add(knuckleRidge);

  // 4 individual anatomically proportioned fingers (index -> pinky) with relaxed natural curl
  const fingerSpecs = [
    { x: -side * 0.02, len1: 0.03, len2: 0.022, r: 0.0068, curl: 0.24 }, // Index
    { x: -side * 0.006, len1: 0.034, len2: 0.024, r: 0.007, curl: 0.3 }, // Middle
    { x: side * 0.008, len1: 0.031, len2: 0.022, r: 0.0065, curl: 0.36 }, // Ring
    { x: side * 0.021, len1: 0.024, len2: 0.018, r: 0.0056, curl: 0.42 }, // Pinky
  ];

  for (const f of fingerSpecs) {
    const fGroup = new THREE.Group();
    fGroup.position.set(f.x, -0.068, 0.002);
    fGroup.rotation.x = f.curl;

    // Proximal phalanx (gloved on Street Maverick fingerless gloves!)
    const seg1 = new THREE.Mesh(
      new THREE.CylinderGeometry(f.r * 1.05, f.r * 0.92, f.len1, 8),
      gloveMat || skinMat
    );
    seg1.position.y = -f.len1 * 0.5;
    fGroup.add(seg1);

    // Distal phalanx (always exposed skin with realistic rounded fingertip)
    const distalGroup = new THREE.Group();
    distalGroup.position.y = -f.len1;
    distalGroup.rotation.x = f.curl * 0.75;
    const seg2 = new THREE.Mesh(
      new THREE.CapsuleGeometry(f.r * 0.84, f.len2 * 0.65, 4, 8),
      skinMat
    );
    seg2.position.y = -f.len2 * 0.5;
    distalGroup.add(seg2);

    fGroup.add(distalGroup);
    hand.add(fGroup);
  }

  // Opposable 2-segment thumb
  const thumbBase = new THREE.Group();
  thumbBase.position.set(-side * 0.026, -0.036, 0.012);
  thumbBase.rotation.z = side * 0.46;
  thumbBase.rotation.x = 0.28;

  const t1 = new THREE.Mesh(new THREE.CylinderGeometry(0.0082, 0.0074, 0.026, 8), gloveMat || skinMat);
  t1.position.y = -0.013;
  const t2 = new THREE.Mesh(new THREE.CapsuleGeometry(0.0068, 0.016, 4, 8), skinMat);
  t2.position.set(0, -0.034, 0.004);
  t2.rotation.x = 0.3;
  thumbBase.add(t1, t2);
  hand.add(thumbBase);

  return hand;
}

/**
 * Sculpted anatomical torso LatheGeometry with realistic collarbone, pectoral/bust,
 * ribcage, waist, and hip transition.
 */
export function createSculptedTorsoGeometry(width: number, depth: number, height: number, isFemale: boolean): THREE.BufferGeometry {
  const pts = isFemale
    ? [
        new THREE.Vector2(0.01, 0.0),
        new THREE.Vector2(0.42, 0.02),
        new THREE.Vector2(0.32, 0.14), // defined tailored waist
        new THREE.Vector2(0.41, 0.26),
        new THREE.Vector2(0.485, 0.365), // natural bust contour
        new THREE.Vector2(0.47, 0.445), // structured tailored shoulders
        new THREE.Vector2(0.24, 0.488),
        new THREE.Vector2(0.01, 0.5),
      ]
    : [
        new THREE.Vector2(0.01, 0.0),
        new THREE.Vector2(0.41, 0.02),
        new THREE.Vector2(0.38, 0.14), // athletic tailored waist
        new THREE.Vector2(0.475, 0.27),
        new THREE.Vector2(0.535, 0.395), // heroic broad chest
        new THREE.Vector2(0.52, 0.458), // structured shoulder line
        new THREE.Vector2(0.26, 0.49),
        new THREE.Vector2(0.01, 0.5),
      ];

  const geo = new THREE.LatheGeometry(pts, 32);
  geo.scale(width, height / 0.5, depth);
  // Subtle asymmetric natural cloth drape & back spine contour
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const t = y / height;
    // Slight realistic lumbar curve along the back (z < 0)
    if (z < 0) {
      const lumbar = Math.sin(t * Math.PI) * 0.012;
      pos.setZ(i, z + lumbar);
    }
    // Natural fine torso fabric fold near waist
    const fold = Math.sin(t * Math.PI * 6 + x * 12) * 0.0028 * (1 - Math.abs(t - 0.35));
    pos.setX(i, x + Math.sign(x) * fold);
  }
  geo.computeVertexNormals();
  return geo;
}

export function createFlutedGownGeometry(topR: number, bottomR: number, height: number, pleats = 12): THREE.BufferGeometry {
  const geo = new THREE.CylinderGeometry(topR, bottomR, height, 40, 14, false);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const angle = Math.atan2(z, x);
    const t = (height * 0.5 - y) / height;
    const flute = 1 + Math.sin(angle * pleats) * 0.068 * t + Math.cos(angle * (pleats * 2)) * 0.018 * t;
    const flare = 1 + Math.pow(t, 1.65) * 0.14;
    pos.setX(i, x * flute * flare);
    pos.setZ(i, z * flute * flare);
  }
  geo.computeVertexNormals();
  return geo;
}
