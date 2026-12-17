import * as THREE from 'three';

export interface ProceduralTexturePack {
  glassFacadeDay: THREE.CanvasTexture;
  glassFacadeSunset: THREE.CanvasTexture;
  glassFacadeNight: THREE.CanvasTexture;
  travertineMarble: THREE.CanvasTexture;
  cobblestone: THREE.CanvasTexture;
  asphalt: THREE.CanvasTexture;
  parkGrass: THREE.CanvasTexture;
  oceanRipple: THREE.CanvasTexture;
  plazaMosaic: THREE.CanvasTexture;
  skyDomeDay: THREE.CanvasTexture;
  skyDomeSunset: THREE.CanvasTexture;
  skyDomeNight: THREE.CanvasTexture;
  dispose: () => void;
}

function finalizeTexture(
  canvas: HTMLCanvasElement,
  options: { repeatX?: number; repeatY?: number; anisotropy?: number; srgb?: boolean } = {}
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = options.srgb === false ? THREE.NoColorSpace : THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  if (options.repeatX || options.repeatY) {
    tex.repeat.set(options.repeatX ?? 1, options.repeatY ?? 1);
  }
  tex.anisotropy = Math.max(1, Math.min(8, options.anisotropy ?? 4));
  tex.userData.shared = true;
  tex.needsUpdate = true;
  return tex;
}

function makeGlassFacadeCanvas(mode: 'day' | 'sunset' | 'night'): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  const isNight = mode === 'night';
  const isSunset = mode === 'sunset';

  // Base curtain wall gradient
  const grad = ctx.createLinearGradient(0, 0, 256, 512);
  if (isNight) {
    grad.addColorStop(0, '#0B162C');
    grad.addColorStop(0.5, '#132548');
    grad.addColorStop(1, '#091121');
  } else if (isSunset) {
    grad.addColorStop(0, '#432B52');
    grad.addColorStop(0.38, '#9A4B52');
    grad.addColorStop(0.72, '#D97736');
    grad.addColorStop(1, '#2D274A');
  } else {
    grad.addColorStop(0, '#2B5B84');
    grad.addColorStop(0.35, '#4A89B8');
    grad.addColorStop(0.68, '#1E466E');
    grad.addColorStop(1, '#2D608C');
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 512);

  // Subtle architectural sky reflection diagonal sheen
  if (!isNight) {
    ctx.fillStyle = isSunset ? 'rgba(254, 215, 170, 0.24)' : 'rgba(255, 248, 225, 0.14)';
    ctx.beginPath();
    ctx.moveTo(0, 60);
    ctx.lineTo(256, 0);
    ctx.lineTo(256, 150);
    ctx.lineTo(0, 240);
    ctx.closePath();
    ctx.fill();
  }

  // Floor windows with varied warm/cool interior lighting
  const cols = 6;
  const rows = 14;
  const padX = 6;
  const padY = 6;
  const cw = 256 / cols;
  const ch = 512 / rows;

  for (let r = 0; r < rows; r++) {
    for (let col = 0; col < cols; col++) {
      const seed = (r * 31 + col * 17 + 7) % 19;
      if (isNight) {
        if (seed < 7) {
          ctx.fillStyle = seed % 2 === 0 ? '#FDE68A' : '#FCD34D';
        } else if (seed < 11) {
          ctx.fillStyle = '#BAE6FD';
        } else {
          ctx.fillStyle = '#14223B';
        }
      } else if (isSunset) {
        if (seed < 6) {
          ctx.fillStyle = 'rgba(254, 240, 138, 0.78)';
        } else if (seed < 11) {
          ctx.fillStyle = 'rgba(253, 186, 116, 0.48)';
        } else {
          ctx.fillStyle = 'rgba(30, 27, 58, 0.42)';
        }
      } else {
        if (seed < 5) {
          ctx.fillStyle = 'rgba(224, 242, 254, 0.45)';
        } else if (seed < 10) {
          ctx.fillStyle = 'rgba(186, 230, 253, 0.28)';
        } else {
          ctx.fillStyle = 'rgba(15, 36, 68, 0.35)';
        }
      }
      ctx.fillRect(col * cw + padX * 0.5, r * ch + padY * 0.6, cw - padX, ch - padY * 1.15);
    }
    // Horizontal floor slab spandrel band
    ctx.fillStyle = isNight ? '#0B1324' : isSunset ? '#271C36' : '#1E293B';
    ctx.fillRect(0, r * ch, 256, 5);
  }

  // Crisp vertical aluminum mullions
  ctx.fillStyle = isNight ? '#1E293B' : isSunset ? '#F5D0A9' : '#CBD5E1';
  for (let col = 0; col <= cols; col++) {
    ctx.fillRect(col * cw - 1.5, 0, 3, 512);
  }

  return c;
}

function makeTravertineMarbleCanvas(): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 512, 512);
  grad.addColorStop(0, '#EAE4D8');
  grad.addColorStop(0.5, '#DFD8C8');
  grad.addColorStop(1, '#E7E0D2');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);

  // Delicate architectural marble veins
  ctx.strokeStyle = 'rgba(148, 134, 114, 0.14)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 28; i++) {
    ctx.beginPath();
    const y0 = (i * 23) % 512;
    ctx.moveTo(0, y0);
    ctx.bezierCurveTo(160, y0 + Math.sin(i) * 32, 340, y0 - Math.cos(i) * 28, 512, (y0 + 36) % 512);
    ctx.stroke();
  }

  // Ashlar architectural stone block courses
  const rows = 8;
  const rowH = 512 / rows;
  ctx.strokeStyle = 'rgba(100, 92, 80, 0.22)';
  ctx.lineWidth = 2;
  for (let r = 0; r < rows; r++) {
    const y = r * rowH;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(512, y);
    ctx.stroke();
    const offset = r % 2 === 0 ? 0 : 64;
    for (let x = offset; x < 512; x += 128) {
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x, y + rowH);
      ctx.stroke();
    }
  }
  return c;
}

function makeCobblestoneCanvas(): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#536071';
  ctx.fillRect(0, 0, 512, 512);

  const tones = ['#94A3B8', '#CBD5E1', '#B0BEC5', '#A3B1C2', '#D4DCE6'];
  const rows = 16;
  const cols = 8;
  const rw = 512 / cols;
  const rh = 512 / rows;

  for (let r = 0; r < rows; r++) {
    const shift = (r % 2) * (rw * 0.5);
    for (let col = -1; col <= cols; col++) {
      const idx = Math.abs(r * 11 + col * 7) % tones.length;
      ctx.fillStyle = tones[idx];
      ctx.fillRect(col * rw + shift + 2.5, r * rh + 2.5, rw - 5, rh - 5);
      // Subtle top highlight bevel
      ctx.fillStyle = 'rgba(255,255,255,0.22)';
      ctx.fillRect(col * rw + shift + 2.5, r * rh + 2.5, rw - 5, 3);
    }
  }
  return c;
}

function makeAsphaltCanvas(): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#222A38';
  ctx.fillRect(0, 0, 512, 512);

  // Fine mineral asphalt speckle
  for (let i = 0; i < 4200; i++) {
    const x = (i * 197) % 512;
    const y = (i * 353 + Math.floor(i / 20) * 13) % 512;
    const shade = 28 + (i % 34);
    ctx.fillStyle = `rgb(${shade}, ${shade + 6}, ${shade + 14})`;
    ctx.fillRect(x, y, 2, 2);
  }
  // Subtle tire track sheen
  ctx.fillStyle = 'rgba(255,255,255,0.03)';
  ctx.fillRect(92, 0, 52, 512);
  ctx.fillRect(368, 0, 52, 512);
  return c;
}

function makeParkGrassCanvas(): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#2B7A4B';
  ctx.fillRect(0, 0, 512, 512);

  // Subtle manicured botanical park mowing stripes
  for (let i = 0; i < 16; i++) {
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255, 255, 255, 0.045)' : 'rgba(6, 40, 20, 0.05)';
    ctx.fillRect(i * 32, 0, 32, 512);
  }

  // Organic grass blades & sunlit clover texture
  for (let i = 0; i < 4800; i++) {
    const x = (i * 173 + (i % 19) * 11) % 512;
    const y = (i * 281 + (i % 13) * 17) % 512;
    const g = 102 + (i % 56);
    const r = 34 + (i % 28);
    ctx.fillStyle = `rgba(${r}, ${g}, 58, 0.36)`;
    ctx.fillRect(x, y, 2, 4);
  }
  return c;
}

function makeOceanRippleCanvas(): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createLinearGradient(0, 0, 512, 512);
  grad.addColorStop(0, '#0C5275');
  grad.addColorStop(0.5, '#126E96');
  grad.addColorStop(1, '#0B4B6B');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);

  // Layered sunlit ocean wave caustics & ripples
  for (let i = 0; i < 90; i++) {
    const y = (i * 19) % 512;
    const x = (i * 67) % 512;
    const w = 44 + (i % 5) * 18;
    ctx.strokeStyle = i % 3 === 0 ? 'rgba(186, 230, 253, 0.18)' : 'rgba(56, 189, 248, 0.14)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + w * 0.5, y - 6, x + w, y);
    ctx.stroke();
  }
  return c;
}

function makePlazaMosaicCanvas(): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 1024;
  const ctx = c.getContext('2d')!;
  const cx = 512;
  const cy = 512;

  // Deep royal marble foundation
  const bg = ctx.createRadialGradient(cx, cy, 40, cx, cy, 512);
  bg.addColorStop(0, '#1B365D');
  bg.addColorStop(0.45, '#122645');
  bg.addColorStop(0.75, '#D9D2C4');
  bg.addColorStop(1, '#1E293B');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 1024, 1024);

  // Concentric Venetian marble & brass rings
  const ringSpecs = [
    { r: 478, w: 18, color: '#D4AF37' },
    { r: 448, w: 42, color: '#E8E2D5' },
    { r: 400, w: 10, color: '#D4AF37' },
    { r: 345, w: 6, color: 'rgba(212,175,55,0.65)' },
    { r: 240, w: 12, color: '#D4AF37' },
    { r: 125, w: 8, color: '#F5C84C' },
  ];
  for (const rs of ringSpecs) {
    ctx.beginPath();
    ctx.arc(cx, cy, rs.r, 0, Math.PI * 2);
    ctx.strokeStyle = rs.color;
    ctx.lineWidth = rs.w;
    ctx.stroke();
  }

  // 16-point Art Deco Compass Rose inlaid in gold & alabaster
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    const len = i % 4 === 0 ? 430 : i % 2 === 0 ? 350 : 250;
    const spread = i % 4 === 0 ? 0.11 : 0.06;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.cos(a - spread) * 95, cy + Math.sin(a - spread) * 95);
    ctx.lineTo(cx + Math.cos(a) * len, cy + Math.sin(a) * len);
    ctx.closePath();
    ctx.fillStyle = i % 2 === 0 ? '#D4AF37' : '#F3ECE0';
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.cos(a + spread) * 95, cy + Math.sin(a + spread) * 95);
    ctx.lineTo(cx + Math.cos(a) * len, cy + Math.sin(a) * len);
    ctx.closePath();
    ctx.fillStyle = i % 2 === 0 ? '#9A761D' : '#C8BFB0';
    ctx.fill();
  }

  // Center emblem
  ctx.beginPath();
  ctx.arc(cx, cy, 86, 0, Math.PI * 2);
  ctx.fillStyle = '#0D1E3A';
  ctx.fill();
  ctx.lineWidth = 10;
  ctx.strokeStyle = '#F5C84C';
  ctx.stroke();

  return c;
}

function makeSkyDomeCanvas(mode: 'day' | 'sunset' | 'night'): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createLinearGradient(0, 0, 0, 512);
  if (mode === 'night') {
    grad.addColorStop(0, '#020713');
    grad.addColorStop(0.45, '#071429');
    grad.addColorStop(0.75, '#0F2547');
    grad.addColorStop(1, '#091830');
  } else if (mode === 'sunset') {
    grad.addColorStop(0, '#1B1638');
    grad.addColorStop(0.32, '#4E2A5C');
    grad.addColorStop(0.58, '#B84A5E');
    grad.addColorStop(0.76, '#F59E42');
    grad.addColorStop(0.88, '#FDE68A');
    grad.addColorStop(1, '#7C3F58');
  } else {
    grad.addColorStop(0, '#1B5E99');
    grad.addColorStop(0.38, '#4F9BD2');
    grad.addColorStop(0.68, '#A9D6F0');
    grad.addColorStop(0.84, '#F5DEC0');
    grad.addColorStop(1, '#79B4D9');
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);

  if (mode === 'night') {
    // Twinkling stars in upper hemisphere
    for (let i = 0; i < 240; i++) {
      const x = (i * 179) % 512;
      const y = (i * 97) % 270;
      const sz = i % 9 === 0 ? 2.4 : 1.3;
      ctx.fillStyle = i % 5 === 0 ? 'rgba(253, 230, 138, 0.85)' : 'rgba(226, 232, 240, 0.72)';
      ctx.fillRect(x, y, sz, sz);
    }
  } else if (mode === 'sunset') {
    // Golden sunset glow & faint early evening stars at zenith
    for (let i = 0; i < 60; i++) {
      const x = (i * 193) % 512;
      const y = (i * 53) % 140;
      ctx.fillStyle = 'rgba(254, 243, 199, 0.5)';
      ctx.fillRect(x, y, 1.5, 1.5);
    }
    for (let i = 0; i < 16; i++) {
      const cx = (i * 83) % 512;
      const cy = 285 + (i % 4) * 26;
      const rg = ctx.createRadialGradient(cx, cy, 4, cx, cy, 78);
      rg.addColorStop(0, 'rgba(254, 215, 170, 0.34)');
      rg.addColorStop(1, 'rgba(254, 215, 170, 0)');
      ctx.fillStyle = rg;
      ctx.fillRect(cx - 80, cy - 35, 160, 70);
    }
  } else {
    // Soft painted sunlit horizon wisps
    for (let i = 0; i < 18; i++) {
      const cx = (i * 73) % 512;
      const cy = 240 + (i % 5) * 28;
      const rg = ctx.createRadialGradient(cx, cy, 4, cx, cy, 68);
      rg.addColorStop(0, 'rgba(255, 250, 240, 0.22)');
      rg.addColorStop(1, 'rgba(255, 250, 240, 0)');
      ctx.fillStyle = rg;
      ctx.fillRect(cx - 70, cy - 35, 140, 70);
    }
  }
  return c;
}

let cachedPack: ProceduralTexturePack | null = null;

export function getSharedProceduralTextures(maxAnisotropy = 4): ProceduralTexturePack {
  if (cachedPack) return cachedPack;

  const glassFacadeDay = finalizeTexture(makeGlassFacadeCanvas('day'), { repeatX: 1, repeatY: 2, anisotropy: maxAnisotropy });
  const glassFacadeSunset = finalizeTexture(makeGlassFacadeCanvas('sunset'), { repeatX: 1, repeatY: 2, anisotropy: maxAnisotropy });
  const glassFacadeNight = finalizeTexture(makeGlassFacadeCanvas('night'), { repeatX: 1, repeatY: 2, anisotropy: maxAnisotropy });
  const travertineMarble = finalizeTexture(makeTravertineMarbleCanvas(), { repeatX: 2, repeatY: 2, anisotropy: maxAnisotropy });
  const cobblestone = finalizeTexture(makeCobblestoneCanvas(), { repeatX: 6, repeatY: 6, anisotropy: maxAnisotropy });
  const asphalt = finalizeTexture(makeAsphaltCanvas(), { repeatX: 8, repeatY: 8, anisotropy: maxAnisotropy });
  const parkGrass = finalizeTexture(makeParkGrassCanvas(), { repeatX: 6, repeatY: 6, anisotropy: maxAnisotropy });
  const oceanRipple = finalizeTexture(makeOceanRippleCanvas(), { repeatX: 22, repeatY: 22, anisotropy: maxAnisotropy });
  const plazaMosaic = finalizeTexture(makePlazaMosaicCanvas(), { repeatX: 1, repeatY: 1, anisotropy: maxAnisotropy });
  const skyDomeDay = finalizeTexture(makeSkyDomeCanvas('day'), { repeatX: 1, repeatY: 1, anisotropy: 1 });
  const skyDomeSunset = finalizeTexture(makeSkyDomeCanvas('sunset'), { repeatX: 1, repeatY: 1, anisotropy: 1 });
  const skyDomeNight = finalizeTexture(makeSkyDomeCanvas('night'), { repeatX: 1, repeatY: 1, anisotropy: 1 });

  cachedPack = {
    glassFacadeDay,
    glassFacadeSunset,
    glassFacadeNight,
    travertineMarble,
    cobblestone,
    asphalt,
    parkGrass,
    oceanRipple,
    plazaMosaic,
    skyDomeDay,
    skyDomeSunset,
    skyDomeNight,
    dispose: () => {
      glassFacadeDay.dispose();
      glassFacadeSunset.dispose();
      glassFacadeNight.dispose();
      travertineMarble.dispose();
      cobblestone.dispose();
      asphalt.dispose();
      parkGrass.dispose();
      oceanRipple.dispose();
      plazaMosaic.dispose();
      skyDomeDay.dispose();
      skyDomeSunset.dispose();
      skyDomeNight.dispose();
      cachedPack = null;
    },
  };
  return cachedPack;
}
