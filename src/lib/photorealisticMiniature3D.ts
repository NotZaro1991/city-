import * as THREE from 'three';
import { Sky } from 'three/addons/objects/Sky.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { EnvironmentTimeOfDay, EnvironmentWeather } from './surroundingWorld3D.ts';

// ============================================================================
// 1. SHARED GROUNDED CONTACT AMBIENT OCCLUSION SHADOW PAD
//    Reproduces soft Cycles-style AO contact shadows beneath buildings & props
// ============================================================================

let sharedContactAOTex: THREE.CanvasTexture | null = null;

export function getSharedContactAOTexture(): THREE.CanvasTexture {
  if (sharedContactAOTex) return sharedContactAOTex;
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.clearRect(0, 0, size, size);
  const cx = size / 2;
  const cy = size / 2;

  // Soft rounded-square ambient occlusion shadow pad
  const rg = ctx.createRadialGradient(cx, cy, size * 0.16, cx, cy, size * 0.5);
  rg.addColorStop(0, 'rgba(5, 10, 22, 0.54)');
  rg.addColorStop(0.55, 'rgba(6, 12, 26, 0.36)');
  rg.addColorStop(0.82, 'rgba(8, 15, 30, 0.14)');
  rg.addColorStop(1, 'rgba(8, 15, 30, 0.0)');
  ctx.fillStyle = rg;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.userData.shared = true;
  tex.needsUpdate = true;
  sharedContactAOTex = tex;
  return tex;
}

export function createBuildingContactAOPlane(width: number, depth: number, y = 0.012): THREE.Mesh {
  const geo = new THREE.PlaneGeometry(width, depth);
  const mat = new THREE.MeshBasicMaterial({
    map: getSharedContactAOTexture(),
    transparent: true,
    opacity: 0.72,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = y;
  mesh.renderOrder = 1;
  return mesh;
}

// ============================================================================
// 2. PROCEDURAL DISPLACED ROCKY SNOW-CAPPED MOUNTAINS (Multi-Octave Ridged fBm)
//    Replaces low-poly cones with sculpted alpine peaks + altitude vertex color
// ============================================================================

function hash3(x: number, y: number, z: number): number {
  const n = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453123;
  return n - Math.floor(n);
}

function valueNoise3D(x: number, y: number, z: number): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const iz = Math.floor(z);
  const fx = x - ix;
  const fy = y - iy;
  const fz = z - iz;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const uz = fz * fz * (3 - 2 * fz);

  const n000 = hash3(ix, iy, iz);
  const n100 = hash3(ix + 1, iy, iz);
  const n010 = hash3(ix, iy + 1, iz);
  const n110 = hash3(ix + 1, iy + 1, iz);
  const n001 = hash3(ix, iy, iz + 1);
  const n101 = hash3(ix + 1, iy, iz + 1);
  const n011 = hash3(ix, iy + 1, iz + 1);
  const n111 = hash3(ix + 1, iy + 1, iz + 1);

  const nx00 = n000 + (n100 - n000) * ux;
  const nx10 = n010 + (n110 - n010) * ux;
  const nx01 = n001 + (n101 - n001) * ux;
  const nx11 = n011 + (n111 - n011) * ux;

  const nxy0 = nx00 + (nx10 - nx00) * uy;
  const nxy1 = nx01 + (nx11 - nx01) * uy;
  return nxy0 + (nxy1 - nxy0) * uz;
}

function ridgedFbm3D(x: number, y: number, z: number): number {
  let sum = 0;
  let amp = 0.55;
  let freq = 1.0;
  for (let i = 0; i < 4; i++) {
    const n = valueNoise3D(x * freq, y * freq, z * freq);
    const ridge = 1.0 - Math.abs(n * 2.0 - 1.0);
    sum += ridge * ridge * amp;
    freq *= 2.08;
    amp *= 0.48;
  }
  return sum;
}

export function createPhotorealisticMountainMesh(options: {
  radius: number;
  height: number;
  seed: number;
  darkTint?: boolean;
  castShadow?: boolean;
  receiveShadow?: boolean;
  lowDetail?: boolean;
}): THREE.Mesh {
  const {
    radius,
    height,
    seed,
    darkTint = false,
    castShadow = true,
    receiveShadow = true,
    lowDetail = false,
  } = options;

  const radialSegs = lowDetail ? 22 : 38;
  const heightSegs = lowDetail ? 12 : 20;
  const geo = new THREE.ConeGeometry(radius, height, radialSegs, heightSegs, false);
  // Shift base to y = 0 for clean bottom-center ground placement
  geo.translate(0, height * 0.5, 0);

  const pos = geo.attributes.position as THREE.BufferAttribute;
  const count = pos.count;
  const colors = new Float32Array(count * 3);

  const cFoothill = new THREE.Color(darkTint ? 0x2b5a34 : 0x3a7041);
  const cRockDark = new THREE.Color(darkTint ? 0x3b4654 : 0x4b5868);
  const cRockLight = new THREE.Color(darkTint ? 0x627080 : 0x798796);
  const cSnow = new THREE.Color(0xf4f8ff);
  const tmpColor = new THREE.Color();

  for (let i = 0; i < count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);

    const hNorm = THREE.MathUtils.clamp(y / Math.max(0.01, height), 0, 1);
    const radialDist = Math.hypot(x, z);

    // Keep base ring cleanly seated on terrain; sculpt craggy alpine ridges everywhere above
    if (hNorm > 0.02) {
      const nx = x * 0.24 + seed * 3.17;
      const ny = y * 0.19 + seed * 1.43;
      const nz = z * 0.24 - seed * 2.11;

      const ridge = ridgedFbm3D(nx, ny, nz);
      const detail = valueNoise3D(nx * 2.4, ny * 2.4, nz * 2.4) - 0.5;
      const angle = Math.atan2(z, x);

      // Strong directional alpine spurs & gullies
      const spur = Math.sin(angle * 4.0 + seed * 2.2) * 0.22 + Math.cos(angle * 7.0 - seed) * 0.12;
      const falloff = Math.sin(hNorm * Math.PI); // strongest in mid-upper flanks, smoothly tapers at tip & base
      const radialDisp = (ridge - 0.48) * 1.85 + spur + detail * 0.65;

      const scaleXZ = Math.max(0.45, 1.0 + (radialDisp * 0.36 * falloff));
      x *= scaleXZ;
      z *= scaleXZ;

      // Subtle vertical crag & summit irregularity
      y += (ridge - 0.5) * height * 0.085 * falloff;
      if (hNorm > 0.92 && radialDist < 0.25) {
        x += Math.sin(seed * 5.1) * radius * 0.05;
        z += Math.cos(seed * 4.7) * radius * 0.05;
      }

      pos.setXYZ(i, x, Math.max(0, y), z);
    }
  }

  geo.computeVertexNormals();
  const norm = geo.attributes.normal as THREE.BufferAttribute;

  for (let i = 0; i < count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const ny = norm.getY(i);
    const hNorm = THREE.MathUtils.clamp(y / Math.max(0.01, height), 0, 1);

    const snowNoise = valueNoise3D(x * 0.45 + seed, y * 0.35, z * 0.45 - seed);
    const strataNoise = valueNoise3D(x * 0.28, y * 0.85 + seed, z * 0.28);

    // Base granite rock color blended by geological strata & crevice darkening
    tmpColor.copy(cRockDark).lerp(cRockLight, THREE.MathUtils.clamp(strataNoise * 0.9 + ny * 0.35, 0, 1));

    // Mossy alpine foothills near base
    const grassBlend = THREE.MathUtils.smoothstep(0.28 + snowNoise * 0.14, 0.02, hNorm);
    if (grassBlend > 0) {
      tmpColor.lerp(cFoothill, grassBlend * 0.88);
    }

    // Glistening snowcap on upper elevations & gentler sunlit shelves
    const snowThreshold = 0.62 - Math.max(0, ny - 0.35) * 0.24 + (snowNoise - 0.5) * 0.16;
    const snowBlend = THREE.MathUtils.smoothstep(hNorm, snowThreshold - 0.08, snowThreshold + 0.08);
    if (snowBlend > 0) {
      tmpColor.lerp(cSnow, snowBlend);
    }

    colors[i * 3] = tmpColor.r;
    colors[i * 3 + 1] = tmpColor.g;
    colors[i * 3 + 2] = tmpColor.b;
  }

  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

  const mat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.85,
    metalness: 0.04,
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = castShadow;
  mesh.receiveShadow = receiveShadow;
  return mesh;
}

// ============================================================================
// 3. ORGANIC MULTI-CANOPY TREES (Subdivided Clustered Foliage + Vertex AO)
//    Replaces plain cones & spheres with lush miniature diorama tree clusters
// ============================================================================

function normalizeGeometryForMerge(raw: THREE.BufferGeometry): THREE.BufferGeometry {
  const g = raw.index ? raw.toNonIndexed() : raw.clone();
  if (!g.attributes.normal) g.computeVertexNormals();
  // Remove UVs if inconsistent; we use vertexColors + instancing colors
  if (g.attributes.uv) g.deleteAttribute('uv');
  return g;
}

function addVerticalVertexAO(geo: THREE.BufferGeometry, minY: number, maxY: number, topTint = 1.12, botTint = 0.62): void {
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const colors = new Float32Array(pos.count * 3);
  const span = Math.max(0.01, maxY - minY);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const t = THREE.MathUtils.clamp((y - minY) / span, 0, 1);
    const radialAO = THREE.MathUtils.clamp(0.84 + Math.hypot(x, z) * 0.18, 0.78, 1.06);
    const shade = THREE.MathUtils.lerp(botTint, topTint, t) * radialAO;
    // Slight warm sunlit highlight at crown apex, cooler deep shadow underneath
    colors[i * 3] = THREE.MathUtils.clamp(shade * (0.97 + t * 0.07), 0, 1.25);
    colors[i * 3 + 1] = THREE.MathUtils.clamp(shade * (1.0 + t * 0.04), 0, 1.25);
    colors[i * 3 + 2] = THREE.MathUtils.clamp(shade * (0.94 - t * 0.03), 0, 1.25);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
}

export function createOrganicBroadleafCanopyGeometry(): THREE.BufferGeometry {
  const lobes: { x: number; y: number; z: number; rx: number; ry: number; rz: number; detail: number }[] = [
    { x: 0.0, y: 0.28, z: 0.0, rx: 0.72, ry: 0.58, rz: 0.72, detail: 1 },
    { x: 0.44, y: 0.04, z: 0.22, rx: 0.52, ry: 0.44, rz: 0.5, detail: 1 },
    { x: -0.45, y: 0.08, z: 0.16, rx: 0.5, ry: 0.42, rz: 0.48, detail: 1 },
    { x: 0.14, y: 0.06, z: -0.46, rx: 0.52, ry: 0.43, rz: 0.48, detail: 1 },
    { x: -0.24, y: -0.02, z: -0.34, rx: 0.44, ry: 0.38, rz: 0.44, detail: 1 },
    { x: 0.06, y: 0.56, z: 0.08, rx: 0.46, ry: 0.36, rz: 0.46, detail: 1 },
  ];

  const parts: THREE.BufferGeometry[] = [];
  for (let li = 0; li < lobes.length; li++) {
    const l = lobes[li];
    const g = normalizeGeometryForMerge(new THREE.IcosahedronGeometry(1, l.detail));
    const pos = g.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      let vx = pos.getX(i);
      let vy = pos.getY(i);
      let vz = pos.getZ(i);
      // Gentle botanical foliage organic perturbation
      const bump = 0.88 + 0.24 * valueNoise3D(vx * 2.1 + li * 3.1, vy * 2.1, vz * 2.1 - li * 1.7);
      vx = vx * l.rx * bump + l.x;
      vy = vy * l.ry * bump + l.y;
      vz = vz * l.rz * bump + l.z;
      pos.setXYZ(i, vx, vy, vz);
    }
    g.computeVertexNormals();
    parts.push(g);
  }

  const merged = mergeGeometries(parts, false);
  parts.forEach((p) => p.dispose());
  if (!merged) {
    const fallback = new THREE.IcosahedronGeometry(0.92, 1);
    addVerticalVertexAO(fallback, -0.9, 0.9);
    return fallback;
  }
  addVerticalVertexAO(merged, -0.42, 0.92, 1.15, 0.58);
  merged.computeBoundingSphere();
  return merged;
}

export function createOrganicPineCanopyGeometry(): THREE.BufferGeometry {
  // 4 organic ruffled evergreen bough tiers (replaces rigid low-poly cones)
  const tiers: { y: number; r: number; h: number; segs: number; rot: number }[] = [
    { y: 0.0, r: 1.18, h: 1.15, segs: 10, rot: 0.0 },
    { y: 0.68, r: 0.96, h: 1.1, segs: 10, rot: 0.35 },
    { y: 1.32, r: 0.72, h: 1.0, segs: 9, rot: 0.72 },
    { y: 1.92, r: 0.44, h: 0.85, segs: 8, rot: 1.1 },
  ];

  const parts: THREE.BufferGeometry[] = [];
  for (let ti = 0; ti < tiers.length; ti++) {
    const t = tiers[ti];
    const g = normalizeGeometryForMerge(new THREE.ConeGeometry(t.r, t.h, t.segs, 2, false));
    g.rotateY(t.rot);
    const pos = g.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      let vx = pos.getX(i);
      let vy = pos.getY(i);
      let vz = pos.getZ(i);
      const rad = Math.hypot(vx, vz);
      if (rad > 0.05) {
        const ang = Math.atan2(vz, vx);
        // Sculpted natural bough tips drooping slightly outward
        const boughWave = 1.0 + 0.16 * Math.sin(ang * 5.0 + ti * 2.1) + 0.08 * Math.cos(ang * 8.0);
        vx *= boughWave;
        vz *= boughWave;
        if (vy < 0) vy -= 0.1 * (rad / Math.max(0.2, t.r));
      }
      pos.setXYZ(i, vx, vy + t.y + t.h * 0.5, vz);
    }
    g.computeVertexNormals();
    parts.push(g);
  }

  const merged = mergeGeometries(parts, false);
  parts.forEach((p) => p.dispose());
  if (!merged) {
    const fallback = new THREE.ConeGeometry(1.05, 2.8, 9);
    fallback.translate(0, 1.4, 0);
    addVerticalVertexAO(fallback, 0, 2.8);
    return fallback;
  }
  addVerticalVertexAO(merged, -0.1, 2.75, 1.16, 0.54);
  merged.computeBoundingSphere();
  return merged;
}

export function createOrganicFoliageMaterial(options: {
  color?: number;
  roughness?: number;
  vertexColors?: boolean;
} = {}): THREE.MeshPhysicalMaterial {
  return new THREE.MeshPhysicalMaterial({
    color: options.color ?? 0xffffff,
    vertexColors: options.vertexColors ?? true,
    roughness: options.roughness ?? 0.75, // Matte organic foliage matching Blender PBR spec
    metalness: 0.0,
    // Soft warm backlit sheen simulates sunlight subsurface scattering through miniature leaves
    sheen: 0.5,
    sheenRoughness: 0.65,
    sheenColor: new THREE.Color(0xd9f99d),
  });
}

// ============================================================================
// 4. PHYSICAL NISHITA-STYLE SKY DOME & GOLDEN AFTERNOON SUN RIG
//    Matches Blender Nishita Sky (32° elevation, 135° azimuth, warm sunlight)
// ============================================================================

export interface NishitaSkyController {
  sky: Sky;
  sunDirection: THREE.Vector3;
  sunLightPos: THREE.Vector3;
  update: (
    timeOfDay: EnvironmentTimeOfDay,
    weather: EnvironmentWeather,
    miniaturePhotoMode: boolean
  ) => {
    usePhysicalSky: boolean;
    sunLightPos: THREE.Vector3;
  };
  dispose: () => void;
}

export function createNishitaSkyController(scene: THREE.Scene): NishitaSkyController {
  const sky = new Sky();
  sky.scale.setScalar(420);
  sky.name = 'nishita_physical_sky';
  scene.add(sky);

  const sunDirection = new THREE.Vector3();
  const sunLightPos = new THREE.Vector3(68, 88, 54);

  const update = (
    timeOfDay: EnvironmentTimeOfDay,
    weather: EnvironmentWeather,
    miniaturePhotoMode: boolean
  ) => {
    const uniforms = sky.material.uniforms;
    const isNight = timeOfDay === 'night';
    const isSunset = timeOfDay === 'sunset';
    const isRain = weather === 'rain';
    const isFog = weather === 'fog';

    const usePhysicalSky = miniaturePhotoMode && !isNight;
    sky.visible = usePhysicalSky;

    // Blender Nishita Golden Afternoon Miniature Angle: elevation = 32°, azimuth = 135°
    const elevationDeg = isSunset ? 8.5 : isNight ? 52 : 32;
    const azimuthDeg = isSunset ? 148 : 135;

    const phi = THREE.MathUtils.degToRad(90 - elevationDeg);
    const theta = THREE.MathUtils.degToRad(azimuthDeg);
    sunDirection.setFromSphericalCoords(1, phi, theta);

    // Directional sun position for crisp angled isometric shadows across the 90x90 board
    const lightRadius = 128;
    sunLightPos.copy(sunDirection).multiplyScalar(lightRadius);

    if (usePhysicalSky) {
      uniforms['sunPosition'].value.copy(sunDirection);
      uniforms['turbidity'].value = isRain ? 9.5 : isFog ? 8.2 : isSunset ? 7.4 : 3.2;
      uniforms['rayleigh'].value = isRain ? 1.1 : isSunset ? 2.85 : 1.75;
      uniforms['mieCoefficient'].value = isFog ? 0.014 : isSunset ? 0.011 : 0.0052;
      uniforms['mieDirectionalG'].value = isSunset ? 0.86 : 0.82;
    }

    return { usePhysicalSky, sunLightPos };
  };

  const dispose = () => {
    scene.remove(sky);
    sky.geometry.dispose();
    sky.material.dispose();
  };

  return { sky, sunDirection, sunLightPos, update, dispose };
}

// ============================================================================
// 5. PHOTOREALISTIC MINIATURE POST-PROCESSING COMPOSITOR
//    EffectComposer: RenderPass -> UnrealBloom (FOG_GLOW) -> Tilt-Shift DOF + Micro-AO -> OutputPass (AgX)
// ============================================================================

const MiniatureTiltShiftAOShader = {
  name: 'MiniatureTiltShiftAOShader',
  uniforms: {
    tDiffuse: { value: null as THREE.Texture | null },
    uResolution: { value: new THREE.Vector2(1280, 720) },
    uTiltShiftAmount: { value: 1.0 },
    uFocusY: { value: 0.5 },
    uFocusBand: { value: 0.24 },
    uMicroContrast: { value: 0.14 },
    uVignette: { value: 0.22 },
    uWarmth: { value: 0.05 },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform vec2 uResolution;
    uniform float uTiltShiftAmount;
    uniform float uFocusY;
    uniform float uFocusBand;
    uniform float uMicroContrast;
    uniform float uVignette;
    uniform float uWarmth;
    varying vec2 vUv;

    void main() {
      vec2 texel = 1.0 / max(uResolution, vec2(1.0));
      vec4 centerSample = texture2D(tDiffuse, vUv);
      vec3 color = centerSample.rgb;

      // 1. Vertical Tilt-Shift Miniature Lens Bokeh (85mm f/2.8 Isometric Diorama Focus Band)
      float distFromFocus = abs(vUv.y - uFocusY);
      float coc = smoothstep(uFocusBand, 0.54, distFromFocus) * uTiltShiftAmount;

      if (coc > 0.002) {
        float radius = coc * 5.6;
        vec3 acc = color * 0.18;
        float wSum = 0.18;

        // 12-tap optical bokeh disc ring (smooth miniature foreground/background blur)
        vec2 offsets[12];
        offsets[0]  = vec2( 0.0,  1.0);
        offsets[1]  = vec2( 0.0, -1.0);
        offsets[2]  = vec2( 0.85,  0.52);
        offsets[3]  = vec2(-0.85,  0.52);
        offsets[4]  = vec2( 0.85, -0.52);
        offsets[5]  = vec2(-0.85, -0.52);
        offsets[6]  = vec2( 0.42,  0.42);
        offsets[7]  = vec2(-0.42,  0.42);
        offsets[8]  = vec2( 0.42, -0.42);
        offsets[9]  = vec2(-0.42, -0.42);
        offsets[10] = vec2( 1.0,  0.0);
        offsets[11] = vec2(-1.0,  0.0);

        for (int i = 0; i < 12; i++) {
          float ringWeight = (i >= 6 && i <= 9) ? 0.085 : 0.06;
          vec2 sampleUv = clamp(vUv + offsets[i] * texel * radius, vec2(0.001), vec2(0.999));
          acc += texture2D(tDiffuse, sampleUv).rgb * ringWeight;
          wSum += ringWeight;
        }
        color = acc / wSum;
      } else if (uMicroContrast > 0.001) {
        // 2. Crisp Studio Macro Micro-Contrast & Crevice Definition in Focus Band
        vec3 n1 = texture2D(tDiffuse, vUv + vec2( texel.x, 0.0)).rgb;
        vec3 n2 = texture2D(tDiffuse, vUv + vec2(-texel.x, 0.0)).rgb;
        vec3 n3 = texture2D(tDiffuse, vUv + vec2(0.0,  texel.y)).rgb;
        vec3 n4 = texture2D(tDiffuse, vUv + vec2(0.0, -texel.y)).rgb;
        vec3 localAvg = (n1 + n2 + n3 + n4) * 0.25;
        vec3 detail = color - localAvg;
        // Gently deepen dark crevices (AO-like contact punch) & crisp sunlit edges
        color = max(vec3(0.0), color + detail * uMicroContrast);
      }

      // 3. Delicate Golden-Afternoon Warm Color Grading (in Linear HDR before AgX OutputPass)
      if (abs(uWarmth) > 0.001) {
        color.r *= (1.0 + uWarmth * 0.65);
        color.g *= (1.0 + uWarmth * 0.22);
        color.b *= (1.0 - uWarmth * 0.35);
      }

      // 4. Subtle Photographic Miniature Lens Vignette
      vec2 centered = (vUv - 0.5) * vec2(1.15, 1.0);
      float vig = 1.0 - dot(centered, centered) * uVignette;
      color *= clamp(vig, 0.76, 1.0);

      gl_FragColor = vec4(color, centerSample.a);
    }
  `,
};

export interface MiniaturePostProcessor {
  render: () => void;
  resize: (width: number, height: number, pixelRatio: number) => void;
  configure: (opts: {
    miniatureMode: boolean;
    tiltShiftEnabled: boolean;
    timeOfDay: EnvironmentTimeOfDay;
    weather: EnvironmentWeather;
  }) => void;
  dispose: () => void;
}

export function createMiniaturePostProcessor(
  renderer: THREE.WebGLRenderer,
  scene: THREE.Scene,
  camera: THREE.Camera,
  width: number,
  height: number,
  options: { isSoftwareGl: boolean; isLowQuality: boolean }
): MiniaturePostProcessor {
  const { isSoftwareGl, isLowQuality } = options;
  const canUseComposer = !isSoftwareGl && !isLowQuality;

  let composer: EffectComposer | null = null;
  let renderTarget: THREE.WebGLRenderTarget | null = null;
  let bloomPass: UnrealBloomPass | null = null;
  let tiltShiftPass: ShaderPass | null = null;
  let outputPass: OutputPass | null = null;
  let enabled = canUseComposer;

  if (canUseComposer) {
    const pixelRatio = renderer.getPixelRatio();
    const rtW = Math.max(1, Math.floor(width * pixelRatio));
    const rtH = Math.max(1, Math.floor(height * pixelRatio));

    renderTarget = new THREE.WebGLRenderTarget(rtW, rtH, {
      type: THREE.HalfFloatType,
      samples: 4,
    });

    composer = new EffectComposer(renderer, renderTarget);
    composer.setPixelRatio(pixelRatio);
    composer.setSize(width, height);

    const renderPass = new RenderPass(scene, camera);
    composer.addPass(renderPass);

    // Subtle Blender FOG_GLOW glare for glass specular highlights & neon lights
    bloomPass = new UnrealBloomPass(
      new THREE.Vector2(Math.max(1, Math.floor(width / 2)), Math.max(1, Math.floor(height / 2))),
      0.24, // strength
      0.52, // radius
      1.16  // threshold (matches Blender Glare threshold 1.2)
    );
    composer.addPass(bloomPass);

    // Custom Vertical Tilt-Shift Miniature Bokeh + Micro-Contrast Crevice AO + Lens Vignette
    tiltShiftPass = new ShaderPass(MiniatureTiltShiftAOShader);
    tiltShiftPass.uniforms['uResolution'].value.set(width, height);
    composer.addPass(tiltShiftPass);

    // Final AgX ToneMapping + Linear->sRGB OutputPass
    outputPass = new OutputPass();
    composer.addPass(outputPass);
  }

  const configure: MiniaturePostProcessor['configure'] = ({
    miniatureMode,
    tiltShiftEnabled,
    timeOfDay,
    weather,
  }) => {
    enabled = canUseComposer && miniatureMode;
    if (!bloomPass || !tiltShiftPass) return;

    const isNight = timeOfDay === 'night';
    const isSunset = timeOfDay === 'sunset';
    const isFog = weather === 'fog';

    // Tune Fog Glow Bloom cleanly per time of day so Day stays crisp photographic & Night neon glows richly
    bloomPass.threshold = isNight ? 1.05 : isSunset ? 1.12 : 1.18;
    bloomPass.strength = isNight ? 0.34 : isSunset ? 0.28 : isFog ? 0.2 : 0.22;
    bloomPass.radius = isNight ? 0.62 : 0.5;

    tiltShiftPass.uniforms['uTiltShiftAmount'].value = tiltShiftEnabled ? 0.92 : 0.0;
    tiltShiftPass.uniforms['uFocusY'].value = 0.5;
    tiltShiftPass.uniforms['uFocusBand'].value = 0.25;
    tiltShiftPass.uniforms['uMicroContrast'].value = isNight ? 0.12 : 0.16;
    tiltShiftPass.uniforms['uVignette'].value = isNight ? 0.26 : 0.2;
    tiltShiftPass.uniforms['uWarmth'].value = isNight ? -0.02 : isSunset ? 0.075 : 0.045;
  };

  const resize = (w: number, h: number, pixelRatio: number) => {
    if (!composer) return;
    composer.setPixelRatio(pixelRatio);
    composer.setSize(w, h);
    if (bloomPass) {
      bloomPass.resolution.set(Math.max(1, Math.floor(w / 2)), Math.max(1, Math.floor(h / 2)));
    }
    if (tiltShiftPass) {
      tiltShiftPass.uniforms['uResolution'].value.set(w, h);
    }
  };

  const render = () => {
    if (enabled && composer) {
      composer.render();
    } else {
      renderer.render(scene, camera);
    }
  };

  const dispose = () => {
    if (bloomPass) bloomPass.dispose();
    if (tiltShiftPass) tiltShiftPass.dispose();
    if (outputPass) outputPass.dispose();
    if (composer) composer.dispose();
    if (renderTarget) renderTarget.dispose();
  };

  return { render, resize, configure, dispose };
}

// ============================================================================
// 6. SAFE PBR MATERIAL UPGRADER (Glass, Asphalt Roads & Organic Foliage)
//    Applies Blender Principled BSDF material tuning without harming neon/deeds
// ============================================================================

export function upgradeMaterialToMiniaturePBR(
  mat: THREE.MeshPhysicalMaterial | THREE.MeshStandardMaterial,
  role: 'glass' | 'road' | 'foliage'
): void {
  if (role === 'glass') {
    mat.metalness = 0.88;
    mat.roughness = 0.08;
    mat.envMapIntensity = 1.55;
    if (mat instanceof THREE.MeshPhysicalMaterial) {
      mat.clearcoat = 1.0;
      mat.clearcoatRoughness = 0.06;
    }
  } else if (role === 'road') {
    mat.metalness = 0.0;
    mat.roughness = 0.65;
  } else if (role === 'foliage') {
    mat.metalness = 0.0;
    mat.roughness = 0.75;
    if (mat instanceof THREE.MeshPhysicalMaterial) {
      mat.sheen = 0.5;
      mat.sheenRoughness = 0.65;
      mat.sheenColor.setHex(0xd9f99d);
    }
  }
  mat.needsUpdate = true;
}
