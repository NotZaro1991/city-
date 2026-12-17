import * as THREE from 'three';
import { HALF_SPAN, TILE_STEP } from '../shared/boardCoordinates.ts';
import { getSharedProceduralTextures } from './proceduralTextures3D.ts';
import {
  addBridgeEngineeringSubstructure,
  addSkyscraperEngineeringDetails,
  createParkGazebo,
} from './metropolisDetails3D.ts';
import {
  createBuildingContactAOPlane,
  createOrganicBroadleafCanopyGeometry,
  createOrganicFoliageMaterial,
  createOrganicPineCanopyGeometry,
  createPhotorealisticMountainMesh,
} from './photorealisticMiniature3D.ts';

export type EnvironmentTimeOfDay = 'day' | 'sunset' | 'night';
export type EnvironmentWeather = 'clear' | 'rain' | 'fog';

export interface SurroundingWorldController {
  group: THREE.Group;
  setNightMode: (isNight: boolean) => void;
  setEnvironmentMode: (timeOfDay: EnvironmentTimeOfDay, weather: EnvironmentWeather) => void;
  update: (dt: number, elapsed: number) => void;
}

interface OuterCarSeed {
  t: number;
  speed: number;
  laneOffset: number;
  dir: 1 | -1;
}

interface PineSeed {
  x: number;
  y: number;
  z: number;
  s: number;
  phase: number;
}

interface BroadleafSeed {
  x: number;
  y: number;
  z: number;
  s: number;
  hueShift: number;
  isBlossom: boolean;
}

interface SailboatSeed {
  group: THREE.Group;
  baseX: number;
  baseZ: number;
  radius: number;
  speed: number;
  phase: number;
  axis: 'x' | 'z';
}

interface NeonPulseEntry {
  mat: THREE.MeshStandardMaterial;
  dayBase: number;
  nightBase: number;
  phase: number;
}

function createShopSignTexture(title: string, neonHex: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 96;
  const ctx = canvas.getContext('2d')!;

  // High-contrast dark obsidian neon sign backing
  ctx.fillStyle = '#070D1D';
  ctx.fillRect(0, 0, 256, 96);

  // Outer glowing neon tube frame
  ctx.shadowColor = neonHex;
  ctx.shadowBlur = 16;
  ctx.strokeStyle = neonHex;
  ctx.lineWidth = 7;
  ctx.strokeRect(7, 7, 242, 82);

  // Inner bright neon core stroke
  ctx.shadowBlur = 8;
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 2;
  ctx.strokeRect(13, 13, 230, 70);

  // Neon sign typography
  ctx.shadowColor = neonHex;
  ctx.shadowBlur = 14;
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '800 36px "Kanit", "Noto Sans Thai", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(title, 128, 50);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createAwningTexture(stripeHex: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;
  for (let i = 0; i < 8; i++) {
    ctx.fillStyle = i % 2 === 0 ? stripeHex : '#FAF6EE';
    ctx.fillRect(i * 16, 0, 16, 64);
  }
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  ctx.fillRect(0, 56, 128, 8);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Compact, Neon-Illuminated 3D Architectural Surrounding Metropolis framing the
 * expanded 90x90 Grand 60-Tile Board (HALF_SPAN = 40.5, boardEdge = 45.0).
 * The surrounding city sits cleanly inside [±50.2 .. ±76.0] so the 60-tile game board
 * visually commands and outweighs the surrounding map while glowing with city-wide neon!
 */
export function createSurroundingWorld3D(options: {
  isLowQuality: boolean;
  isSoftwareGl: boolean;
  initialNight: boolean;
}): SurroundingWorldController {
  const { isLowQuality, isSoftwareGl, initialNight } = options;
  const castShadows = !isSoftwareGl && !isLowQuality;
  const tex = getSharedProceduralTextures();
  const group = new THREE.Group();
  group.name = 'surrounding_3d_world';

  const dummy = new THREE.Object3D();
  const colorTmp = new THREE.Color();

  const windowEmissiveMats: THREE.MeshStandardMaterial[] = [];
  const signEmissiveMats: THREE.MeshStandardMaterial[] = [];
  const lampEmissiveMats: THREE.MeshStandardMaterial[] = [];
  const curtainGlassMats: THREE.MeshPhysicalMaterial[] = [];
  const neonPulses: NeonPulseEntry[] = [];

  let currentTimeOfDay: EnvironmentTimeOfDay = initialNight ? 'night' : 'day';
  let currentWeather: EnvironmentWeather = 'clear';

  const makeNeonMat = (hex: number, dayBase = 1.45, nightBase = 3.1, phase = 0) => {
    const m = new THREE.MeshStandardMaterial({
      color: hex,
      emissive: hex,
      emissiveIntensity: initialNight ? nightBase : dayBase,
      roughness: 0.14,
      metalness: 0.25,
    });
    neonPulses.push({ mat: m, dayBase, nightBase, phase });
    return m;
  };

  // Shared Full-City Vivid Saturated Neon Palette (surges dramatically at night & twilight)
  const neonCyanMat = makeNeonMat(0x00f5ff, 1.45, 4.1, 0.0);
  const neonMagentaMat = makeNeonMat(0xff1493, 1.4, 4.0, 1.4);
  const neonGoldMat = makeNeonMat(0xffd600, 1.35, 3.6, 2.6);
  const neonEmeraldMat = makeNeonMat(0x00ff88, 1.4, 3.8, 3.8);
  const neonVioletMat = makeNeonMat(0xb026ff, 1.4, 3.9, 5.0);
  const neonPaletteMats = [neonCyanMat, neonMagentaMat, neonGoldMat, neonEmeraldMat, neonVioletMat];
  const aviationBeaconMat = new THREE.MeshStandardMaterial({
    color: 0xff1744,
    emissive: 0xff1744,
    emissiveIntensity: 3.4,
    roughness: 0.12,
  });

  // Shared PBR architectural materials
  const oceanMat = new THREE.MeshPhysicalMaterial({
    color: initialNight ? 0x05152b : 0x136287,
    map: tex.oceanRipple,
    roughness: 0.14,
    metalness: 0.3,
    clearcoat: 0.9,
    clearcoatRoughness: 0.12,
  });
  const shoreSandMat = new THREE.MeshStandardMaterial({ color: 0xe2cca4, roughness: 0.9, metalness: 0.02 });
  const seawallMat = new THREE.MeshStandardMaterial({
    color: 0xd4cec2,
    map: tex.travertineMarble,
    roughness: 0.62,
    metalness: 0.12,
  });
  const stoneDarkMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.72, metalness: 0.18 });
  const asphaltMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    map: tex.asphalt,
    roughness: 0.65,
    metalness: 0.0,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const sidewalkMat = new THREE.MeshStandardMaterial({
    color: 0xaab4c2,
    map: tex.cobblestone,
    roughness: 0.72,
    metalness: 0.08,
  });
  const grassMainMat = new THREE.MeshPhysicalMaterial({
    color: 0x2f8f4e,
    map: tex.parkGrass,
    roughness: 0.75,
    metalness: 0.0,
    sheen: 0.35,
    sheenRoughness: 0.68,
    sheenColor: new THREE.Color(0xbef264),
  });
  const grassHillMat = new THREE.MeshPhysicalMaterial({
    color: 0x23753f,
    map: tex.parkGrass,
    roughness: 0.78,
    metalness: 0.0,
    sheen: 0.32,
    sheenRoughness: 0.7,
    sheenColor: new THREE.Color(0xbef264),
  });
  const grassBrightMat = new THREE.MeshPhysicalMaterial({
    color: 0x45b064,
    map: tex.parkGrass,
    roughness: 0.75,
    metalness: 0.0,
    sheen: 0.38,
    sheenRoughness: 0.65,
    sheenColor: new THREE.Color(0xd9f99d),
  });
  const rockMat = new THREE.MeshStandardMaterial({ color: 0x556272, roughness: 0.85, metalness: 0.08 });
  const rockDarkMat = new THREE.MeshStandardMaterial({ color: 0x384554, roughness: 0.88, metalness: 0.1 });
  const waterMat = new THREE.MeshPhysicalMaterial({
    color: 0x22d3ee,
    emissive: 0x00d8ff,
    emissiveIntensity: initialNight ? 1.15 : 0.48,
    roughness: 0.1,
    metalness: 0.3,
    clearcoat: 0.92,
    transparent: true,
    opacity: 0.9,
  });
  const steelMat = new THREE.MeshStandardMaterial({ color: 0xb8c4d4, roughness: 0.28, metalness: 0.75 });
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.78, metalness: 0.05 });
  const copperDomeMat = new THREE.MeshStandardMaterial({ color: 0x14b8a6, roughness: 0.3, metalness: 0.65 });

  const makeCurtainGlassMat = (tintHex: number) => {
    const m = new THREE.MeshPhysicalMaterial({
      color: tintHex,
      map: initialNight ? tex.glassFacadeNight : tex.glassFacadeDay,
      emissive: initialNight ? 0x22d3ee : 0x0e2a4a,
      emissiveIntensity: initialNight ? 0.55 : 0.12,
      roughness: 0.08,
      metalness: 0.88,
      clearcoat: 1.0,
      clearcoatRoughness: 0.06,
      envMapIntensity: 1.55,
    });
    curtainGlassMats.push(m);
    return m;
  };
  const glassBlueMat = makeCurtainGlassMat(0x7dd3fc);
  const glassDeepMat = makeCurtainGlassMat(0x60a5fa);
  const glassGoldMat = makeCurtainGlassMat(0xfde68a);

  const warmWinMat = new THREE.MeshStandardMaterial({
    color: 0xfef3c7,
    emissive: 0xf59e0b,
    emissiveIntensity: initialNight ? 2.1 : 0.65,
    roughness: 0.2,
  });
  const coolWinMat = new THREE.MeshStandardMaterial({
    color: 0xe0f2fe,
    emissive: 0x00f0ff,
    emissiveIntensity: initialNight ? 2.0 : 0.6,
    roughness: 0.18,
  });
  windowEmissiveMats.push(warmWinMat, coolWinMat);

  const lampBulbMat = new THREE.MeshStandardMaterial({
    color: 0xe0f2fe,
    emissive: 0x22d3ee,
    emissiveIntensity: initialNight ? 2.9 : 1.05,
    roughness: 0.16,
  });
  const lampPinkMat = new THREE.MeshStandardMaterial({
    color: 0xfce7f3,
    emissive: 0xff2a85,
    emissiveIntensity: initialNight ? 2.8 : 1.0,
    roughness: 0.16,
  });
  lampEmissiveMats.push(lampBulbMat, lampPinkMat);

  // =========================================================================
  // 1. PURE 3D ANIMATED SHIMMERING OCEAN & COMPACT HARBOR CANAL
  //    Expanded Board occupies [-45.0, +45.0] (90x90).
  //    Canal wraps closely at [45.0 .. 49.2] (center ±47.1).
  //    Tight, Well-Proportioned Surrounding Neon Metropolis sits at [49.2 .. 67.5]!
  // =========================================================================
  const oceanPlane = new THREE.Mesh(new THREE.PlaneGeometry(460, 460), oceanMat);
  oceanPlane.rotation.x = -Math.PI / 2;
  oceanPlane.position.y = -1.72;
  oceanPlane.receiveShadow = true;
  group.add(oceanPlane);

  const boardEdge = HALF_SPAN + TILE_STEP * 0.5 + 1.8; // 45.0
  const foamRing = new THREE.Mesh(
    new THREE.RingGeometry(boardEdge * 1.405, boardEdge * 1.445, 4),
    new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.36, side: THREE.DoubleSide })
  );
  foamRing.rotation.x = -Math.PI / 2;
  foamRing.rotation.z = Math.PI / 4;
  foamRing.position.y = -1.65;
  group.add(foamRing);

  // =========================================================================
  // 2. COMPACT SURROUNDING MAINLAND RIM WITH GLOWING NEON WATERFRONT SEAWALLS
  //    Tightly frames the 90x90 Game Board without sprawling empty outer space!
  // =========================================================================
  const innerCanalOuter = 49.2;
  const outerWorldEdge = 67.5;
  const rimDepth = outerWorldEdge - innerCanalOuter; // 18.3
  const rimCenter = (innerCanalOuter + outerWorldEdge) / 2; // 58.35

  const addLandBlock = (
    x: number,
    z: number,
    w: number,
    d: number,
    surfaceMat: THREE.Material,
    neonEdgeMat: THREE.Material,
    topY = -0.34
  ) => {
    const h = topY - -1.72;
    const base = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), seawallMat);
    base.position.set(x, -1.72 + h / 2, z);
    base.receiveShadow = true;
    const coping = new THREE.Mesh(new THREE.BoxGeometry(w + 0.34, 0.14, d + 0.34), neonEdgeMat);
    coping.position.set(x, topY + 0.04, z); // top = -0.23 (cleanly below ground surface)
    const top = new THREE.Mesh(new THREE.BoxGeometry(w - 0.85, 0.18, d - 0.85), surfaceMat);
    top.position.set(x, topY + 0.09, z); // top = -0.16 uniformly across all 4 sides
    top.receiveShadow = true;
    group.add(base, coping, top);
  };

  // All 4 mainland sides share an identical top surface (-0.16) so outer roads NEVER Z-fight!
  addLandBlock(0, -rimCenter, outerWorldEdge * 2, rimDepth, sidewalkMat, neonCyanMat, -0.34);
  addLandBlock(rimCenter, 0, rimDepth, innerCanalOuter * 2, sidewalkMat, neonMagentaMat, -0.34);
  addLandBlock(-rimCenter, 0, rimDepth, innerCanalOuter * 2, grassMainMat, neonEmeraldMat, -0.34);
  addLandBlock(0, rimCenter, outerWorldEdge * 2, rimDepth, sidewalkMat, neonGoldMat, -0.34);

  // Thematic Corner Forest Parks & Manicured Lawns placed strictly OUTSIDE outer boulevard [54.0 .. 67.0]
  const nwPark = new THREE.Mesh(new THREE.BoxGeometry(13.0, 0.08, 13.0), grassBrightMat);
  nwPark.position.set(-60.5, -0.14, -60.5);
  nwPark.receiveShadow = true;
  const swForestBase = new THREE.Mesh(new THREE.BoxGeometry(13.0, 0.08, 13.0), grassMainMat);
  swForestBase.position.set(-60.5, -0.14, 60.5);
  swForestBase.receiveShadow = true;
  const seBeach = new THREE.Mesh(new THREE.BoxGeometry(13.0, 0.08, 13.0), shoreSandMat);
  seBeach.position.set(60.5, -0.14, 60.5);
  seBeach.receiveShadow = true;
  const seLawn = new THREE.Mesh(new THREE.BoxGeometry(9.6, 0.08, 9.2), grassBrightMat);
  seLawn.position.set(61.8, -0.09, 62.0);
  seLawn.receiveShadow = true;
  // Additional Lush Manicured Emerald Lawn Terraces along West Forest Reserve & South/North Park Strips
  const westMeadow = new THREE.Mesh(new THREE.BoxGeometry(11.4, 0.08, 92.0), grassBrightMat);
  westMeadow.position.set(-60.4, -0.14, 0);
  westMeadow.receiveShadow = true;
  const southLawnStrip = new THREE.Mesh(new THREE.BoxGeometry(74.0, 0.07, 5.4), grassBrightMat);
  southLawnStrip.position.set(0, -0.14, 57.6);
  southLawnStrip.receiveShadow = true;
  const northParkPocketL = new THREE.Mesh(new THREE.BoxGeometry(11.0, 0.07, 4.4), grassMainMat);
  northParkPocketL.position.set(-48.0, -0.14, -57.2);
  const northParkPocketR = new THREE.Mesh(new THREE.BoxGeometry(11.0, 0.07, 4.4), grassMainMat);
  northParkPocketR.position.set(48.0, -0.14, -57.2);
  group.add(
    nwPark,
    swForestBase,
    seBeach,
    seLawn,
    westMeadow,
    southLawnStrip,
    northParkPocketL,
    northParkPocketR
  );
  // Park Gazebos tucked cleanly in NW Forest Park & West Meadow
  group.add(
    createParkGazebo(-59.5, -0.1, -58.5, neonEmeraldMat),
    createParkGazebo(-57.6, -0.1, 20.5, neonGoldMat),
    createParkGazebo(-57.6, -0.1, -18.5, neonCyanMat)
  );

  // =========================================================================
  // 3. OUTER NEON RING BOULEVARD & 4 GRAND NEON CABLE-STAYED BRIDGES
  //    Road sits cleanly at top y = 0.00 (+0.16 above ground -0.16) — ZERO flickering/Z-fighting!
  // =========================================================================
  const outerRoadR = 52.0;
  const roadWidth = 3.2;
  const addRoadSegment = (x: number, z: number, w: number, d: number, neonEdge?: THREE.Material) => {
    const road = new THREE.Mesh(new THREE.BoxGeometry(w, 0.14, d), asphaltMat);
    road.position.set(x, -0.07, z); // bottom = -0.14, top = 0.00 (cleanly above ground -0.16)
    road.receiveShadow = true;
    group.add(road);
    if (neonEdge) {
      const isHoriz = w > d;
      const stripLen = (isHoriz ? w : d) - (isHoriz ? 0.6 : 0.4);
      const strip = new THREE.Mesh(
        new THREE.BoxGeometry(isHoriz ? stripLen : 0.16, 0.04, isHoriz ? 0.16 : stripLen),
        neonEdge
      );
      strip.position.set(x, 0.03, z); // bottom = +0.01, top = +0.05 (cleanly above road 0.00)
      group.add(strip);
    }
  };
  addRoadSegment(0, -outerRoadR, outerRoadR * 2 + roadWidth, roadWidth, neonCyanMat);
  addRoadSegment(0, outerRoadR, outerRoadR * 2 + roadWidth, roadWidth, neonGoldMat);
  addRoadSegment(outerRoadR, 0, roadWidth, outerRoadR * 2 - roadWidth, neonMagentaMat);
  addRoadSegment(-outerRoadR, 0, roadWidth, outerRoadR * 2 - roadWidth, neonEmeraldMat);

  // Continuous glowing neon curb rails along inner side of the outer boulevard (non-overlapping corners)
  const addCurbRail = (x: number, z: number, w: number, d: number, mat: THREE.Material) => {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(w, 0.16, d), mat);
    rail.position.set(x, 0.02, z); // top = +0.10
    group.add(rail);
  };
  const curbR = outerRoadR - roadWidth / 2 - 0.18;
  addCurbRail(0, -curbR, curbR * 2 + 0.16, 0.16, neonCyanMat);
  addCurbRail(0, curbR, curbR * 2 + 0.16, 0.16, neonMagentaMat);
  addCurbRail(curbR, 0, 0.16, curbR * 2 - 0.2, neonCyanMat);
  addCurbRail(-curbR, 0, 0.16, curbR * 2 - 0.2, neonEmeraldMat);

  // Grand Neon Cable-Stayed Harbor Bridges spanning board edge (45.0) across canal to outer boulevard (50.4)
  const cableMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.8, roughness: 0.22 });
  const addCableStayedBridge = (x: number, z: number, rotY: number, archColor: number, neonMat: THREE.Material) => {
    const bg = new THREE.Group();
    bg.position.set(x, -0.14, z);
    bg.rotation.y = rotY;
    const bridgeLen = 5.9; // Spans 44.75 .. 50.65 (meets board edge 45.0 and road curb 50.4 without overlapping road!)
    const deck = new THREE.Mesh(new THREE.BoxGeometry(5.8, 0.34, bridgeLen), asphaltMat);
    deck.position.y = 0.08; // top = -0.14 + 0.25 = +0.11 (cleanly above road 0.00 & below board tiles)
    deck.receiveShadow = true;
    const sidewalkL = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.4, bridgeLen), seawallMat);
    sidewalkL.position.set(-2.75, 0.12, 0);
    const sidewalkR = sidewalkL.clone();
    sidewalkR.position.x = 2.75;
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.04, bridgeLen - 0.4), neonMat);
    stripe.position.y = 0.28; // cleanly +0.03 above bridge deck top (0.25)

    const towerMat = new THREE.MeshStandardMaterial({ color: archColor, metalness: 0.56, roughness: 0.28 });
    for (const sx of [-2.95, 2.95]) {
      const parapet = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.68, bridgeLen), towerMat);
      parapet.position.set(sx, 0.56, 0);
      const neonRail = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, bridgeLen), neonMat);
      neonRail.position.set(sx, 0.94, 0);
      bg.add(parapet, neonRail);

      for (const pz of [-1.9, 1.9]) {
        const pylon = new THREE.Mesh(new THREE.BoxGeometry(0.54, 6.4, 0.62), towerMat);
        pylon.position.set(sx, 3.3, pz);
        pylon.castShadow = castShadows;
        const pylonNeon = new THREE.Mesh(new THREE.BoxGeometry(0.14, 6.0, 0.7), neonMat);
        pylonNeon.position.set(sx, 3.3, pz);
        const finial = new THREE.Mesh(new THREE.ConeGeometry(0.36, 1.1, 4), neonMat);
        finial.rotation.y = Math.PI / 4;
        finial.position.set(sx, 7.0, pz);
        bg.add(pylon, pylonNeon, finial);

        for (const dz of [-1.4, -0.75, 0.75, 1.4]) {
          const anchorZ = pz + dz;
          const dy = 5.4;
          const len = Math.hypot(dz, dy);
          const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.034, len, 5), cableMat);
          cable.position.set(sx, 0.65 + dy / 2, (pz + anchorZ) / 2);
          cable.rotation.x = Math.atan2(dz, dy);
          bg.add(cable);
        }
      }
    }

    for (const pz of [-1.9, 1.9]) {
      const cross = new THREE.Mesh(new THREE.BoxGeometry(6.3, 0.48, 0.5), towerMat);
      cross.position.set(0, 5.7, pz);
      const crossNeon = new THREE.Mesh(new THREE.BoxGeometry(6.4, 0.15, 0.58), neonMat);
      crossNeon.position.set(0, 5.95, pz);
      const crest = new THREE.Mesh(new THREE.OctahedronGeometry(0.44, 0), neonMat);
      crest.position.set(0, 6.55, pz);
      bg.add(cross, crossNeon, crest);
    }

    for (const pz of [-1.9, 1.9]) {
      const pier = new THREE.Mesh(new THREE.BoxGeometry(6.3, 1.8, 1.15), seawallMat);
      pier.position.set(0, -0.82, pz);
      bg.add(pier);
    }

    bg.add(deck, sidewalkL, sidewalkR, stripe);
    group.add(bg);
  };
  const bridgeDist = 47.7;
  addCableStayedBridge(0, -bridgeDist, 0, 0x1d4ed8, neonCyanMat);
  addCableStayedBridge(0, bridgeDist, 0, 0xbe185d, neonMagentaMat);
  addCableStayedBridge(bridgeDist, 0, Math.PI / 2, 0x0f766e, neonGoldMat);
  addCableStayedBridge(-bridgeDist, 0, Math.PI / 2, 0x15803d, neonEmeraldMat);

  // Under-deck Structural Steel Box Girders, Sway Bracing & Reinforced Concrete Caisson Piers
  addBridgeEngineeringSubstructure(group, 0, -bridgeDist, 0, 5.9, 5.8, -0.06, steelMat, seawallMat, neonCyanMat);
  addBridgeEngineeringSubstructure(group, 0, bridgeDist, 0, 5.9, 5.8, -0.06, steelMat, seawallMat, neonMagentaMat);
  addBridgeEngineeringSubstructure(group, bridgeDist, 0, Math.PI / 2, 5.9, 5.8, -0.06, steelMat, seawallMat, neonGoldMat);
  addBridgeEngineeringSubstructure(group, -bridgeDist, 0, Math.PI / 2, 5.9, 5.8, -0.06, steelMat, seawallMat, neonEmeraldMat);

  // =========================================================================
  // 4. NEON ARCHITECTURAL BUILDERS (BOUTIQUES, SKYSCRAPERS, VILLAS)
  // =========================================================================
  const shopSignCache = new Map<string, THREE.MeshStandardMaterial>();
  const getShopSignMat = (label: string, colorHex: string) => {
    const key = `${label}_${colorHex}`;
    let m = shopSignCache.get(key);
    if (!m) {
      const texSign = createShopSignTexture(label, colorHex);
      m = new THREE.MeshStandardMaterial({
        map: texSign,
        emissive: new THREE.Color(colorHex),
        emissiveMap: texSign,
        emissiveIntensity: initialNight ? 2.4 : 1.2,
        roughness: 0.2,
      });
      shopSignCache.set(key, m);
      signEmissiveMats.push(m);
    }
    return m;
  };

  const awningCache = new Map<string, THREE.MeshStandardMaterial>();
  const getAwningMat = (stripeHex: string) => {
    let m = awningCache.get(stripeHex);
    if (!m) {
      m = new THREE.MeshStandardMaterial({ map: createAwningTexture(stripeHex), roughness: 0.6 });
      awningCache.set(stripeHex, m);
    }
    return m;
  };

  let shopCounter = 0;
  const addRetailShop = (
    x: number,
    z: number,
    rotY: number,
    spec: {
      w: number;
      h: number;
      d: number;
      wallColor: number;
      awningColor: string;
      signText: string;
      signColor: string;
      hasCafePatio?: boolean;
      roofStyle?: 'mansard' | 'terracotta';
    }
  ) => {
    const shop = new THREE.Group();
    shop.position.set(x, -0.22, z);
    shop.rotation.y = rotY;
    const neonTrim = neonPaletteMats[shopCounter++ % neonPaletteMats.length];

    const wallMat = new THREE.MeshStandardMaterial({
      color: spec.wallColor,
      map: tex.travertineMarble,
      roughness: 0.56,
      metalness: 0.08,
    });
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(spec.w + 0.42, 0.28, spec.d + 0.42), stoneDarkMat);
    plinth.position.y = 0.14;
    shop.add(createBuildingContactAOPlane(spec.w + 1.25, spec.d + 1.25, 0.08), plinth);

    const body = new THREE.Mesh(new THREE.BoxGeometry(spec.w, spec.h, spec.d), wallMat);
    body.position.y = 0.28 + spec.h / 2;
    body.castShadow = castShadows;
    body.receiveShadow = true;
    shop.add(body);

    // Glowing neon cornice & awning lip
    const cornice = new THREE.Mesh(new THREE.BoxGeometry(spec.w + 0.36, 0.22, spec.d + 0.36), seawallMat);
    cornice.position.y = 0.28 + spec.h + 0.11;
    const neonCornice = new THREE.Mesh(new THREE.BoxGeometry(spec.w + 0.42, 0.1, spec.d + 0.42), neonTrim);
    neonCornice.position.y = 0.28 + spec.h + 0.24;
    shop.add(cornice, neonCornice);

    const roofMat = new THREE.MeshStandardMaterial({
      color: spec.roofStyle === 'terracotta' ? 0xb45309 : 0x1e293b,
      roughness: 0.52,
      metalness: spec.roofStyle === 'terracotta' ? 0.14 : 0.42,
    });
    const mansard = new THREE.Mesh(
      new THREE.CylinderGeometry(spec.w * 0.5, spec.w * 0.7, 1.25, 4),
      roofMat
    );
    mansard.rotation.y = Math.PI / 4;
    mansard.scale.set(1.0, 1.0, spec.d / spec.w);
    mansard.position.y = 0.28 + spec.h + 0.88;
    shop.add(mansard);

    const storefront = new THREE.Mesh(new THREE.BoxGeometry(spec.w * 0.76, 1.45, 0.16), warmWinMat);
    storefront.position.set(0, 1.1, spec.d / 2 + 0.03);
    shop.add(storefront);

    const awning = new THREE.Mesh(new THREE.BoxGeometry(spec.w * 0.86, 0.15, 1.22), getAwningMat(spec.awningColor));
    awning.position.set(0, 2.02, spec.d / 2 + 0.48);
    awning.rotation.x = 0.3;
    const awningNeon = new THREE.Mesh(new THREE.BoxGeometry(spec.w * 0.88, 0.08, 0.1), neonTrim);
    awningNeon.position.set(0, 1.84, spec.d / 2 + 1.05);
    shop.add(awning, awningNeon);

    if (spec.h >= 3.2) {
      const upperWin = new THREE.Mesh(new THREE.BoxGeometry(spec.w * 0.7, 0.92, 0.12), coolWinMat);
      upperWin.position.set(0, 0.28 + spec.h * 0.68, spec.d / 2 + 0.03);
      shop.add(upperWin);
    }

    // Glowing Neon Business Signboard
    const signBoard = new THREE.Mesh(
      new THREE.BoxGeometry(Math.min(spec.w * 0.9, 4.1), 1.15, 0.24),
      getShopSignMat(spec.signText, spec.signColor)
    );
    signBoard.position.set(0, 0.28 + spec.h + 1.02, spec.d / 2 - 0.08);
    shop.add(signBoard);

    if (spec.hasCafePatio) {
      const umbMat = new THREE.MeshStandardMaterial({ color: spec.awningColor, roughness: 0.5 });
      for (const ux of [-spec.w * 0.26, spec.w * 0.26]) {
        const table = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.08, 8), seawallMat);
        table.position.set(ux, 0.52, spec.d / 2 + 1.38);
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.28, 6), steelMat);
        pole.position.set(ux, 0.66, spec.d / 2 + 1.38);
        const cap = new THREE.Mesh(new THREE.ConeGeometry(0.75, 0.38, 8), umbMat);
        cap.position.set(ux, 1.4, spec.d / 2 + 1.38);
        shop.add(table, pole, cap);
      }
    }

    group.add(shop);
  };

  // Neon-Outfitted Multi-Tier Architectural Skyscraper
  let towerCounter = 0;
  const addSkyscraper = (
    x: number,
    z: number,
    w: number,
    h: number,
    d: number,
    bodyColor: number,
    accentHex: number,
    style: 'setback' | 'glass_spire' | 'twin' | 'helipad'
  ) => {
    const tower = new THREE.Group();
    tower.position.set(x, -0.22, z);

    const bMat = new THREE.MeshStandardMaterial({
      color: bodyColor,
      map: tex.travertineMarble,
      roughness: 0.34,
      metalness: 0.45,
    });
    const aMat = new THREE.MeshStandardMaterial({
      color: accentHex,
      emissive: accentHex,
      emissiveIntensity: initialNight ? 2.4 : 1.05,
      roughness: 0.2,
      metalness: 0.45,
    });
    neonPulses.push({ mat: aMat, dayBase: 1.05, nightBase: 2.5, phase: towerCounter++ * 0.7 });

    const gMat = style === 'glass_spire' ? glassGoldMat : bodyColor % 2 === 0 ? glassBlueMat : glassDeepMat;

    const podium = new THREE.Mesh(new THREE.BoxGeometry(w + 1.2, 2.0, d + 1.2), seawallMat);
    podium.position.y = 1.0;
    podium.receiveShadow = true;
    const podiumTrim = new THREE.Mesh(new THREE.BoxGeometry(w + 1.36, 0.24, d + 1.36), aMat);
    podiumTrim.position.y = 2.08;
    tower.add(createBuildingContactAOPlane(w + 2.5, d + 2.5, 0.08), podium, podiumTrim);

    if (style === 'twin') {
      const subW = w * 0.44;
      for (const sx of [-w * 0.3, w * 0.3]) {
        const shaft = new THREE.Mesh(new THREE.BoxGeometry(subW, h, d * 0.84), bMat);
        shaft.position.set(sx, 2.0 + h / 2, 0);
        shaft.castShadow = castShadows;
        const glassWrap = new THREE.Mesh(new THREE.BoxGeometry(subW * 0.86, h * 0.92, d * 0.88), gMat);
        glassWrap.position.set(sx, 2.0 + h / 2, 0);
        const cap = new THREE.Mesh(new THREE.BoxGeometry(subW + 0.24, 0.36, d * 0.94), aMat);
        cap.position.set(sx, 2.0 + h + 0.18, 0);
        // Vertical neon light strips on outer corners
        const edgeL = new THREE.Mesh(new THREE.BoxGeometry(0.16, h, 0.16), aMat);
        edgeL.position.set(sx - subW * 0.48, 2.0 + h / 2, d * 0.42);
        const edgeR = edgeL.clone();
        edgeR.position.x = sx + subW * 0.48;
        tower.add(shaft, glassWrap, cap, edgeL, edgeR);
      }
      const bridge = new THREE.Mesh(new THREE.BoxGeometry(w * 0.68, 1.2, d * 0.56), aMat);
      bridge.position.y = 2.0 + h * 0.66;
      const bridgeGlass = new THREE.Mesh(new THREE.BoxGeometry(w * 0.62, 0.68, d * 0.62), warmWinMat);
      bridgeGlass.position.y = 2.0 + h * 0.66;
      tower.add(bridge, bridgeGlass);
    } else {
      const mainShaft = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), gMat);
      mainShaft.position.y = 2.0 + h / 2;
      mainShaft.castShadow = castShadows;
      tower.add(mainShaft);

      // Glowing Vertical Neon Corner Light Blades on all 4 vertical edges
      for (const cx of [-w * 0.49, w * 0.49]) {
        for (const cz of [-d * 0.49, d * 0.49]) {
          const fin = new THREE.Mesh(new THREE.BoxGeometry(0.24, h + 0.3, 0.24), aMat);
          fin.position.set(cx, 2.0 + h / 2, cz);
          tower.add(fin);
        }
      }

      // Illuminated Horizontal Neon Accent Belts
      const beltCount = Math.max(2, Math.min(4, Math.floor(h / 4.2)));
      for (let b = 1; b <= beltCount; b++) {
        const by = 2.0 + (b / (beltCount + 0.5)) * h;
        const belt = new THREE.Mesh(new THREE.BoxGeometry(w + 0.34, 0.26, d + 0.34), aMat);
        belt.position.y = by;
        tower.add(belt);
      }

      if (style === 'setback' || style === 'glass_spire') {
        const topH = h * 0.26;
        const upper = new THREE.Mesh(new THREE.BoxGeometry(w * 0.64, topH, d * 0.64), gMat);
        upper.position.y = 2.0 + h + topH / 2;
        const crown = new THREE.Mesh(new THREE.BoxGeometry(w * 0.72, 0.4, d * 0.72), aMat);
        crown.position.y = 2.0 + h + topH + 0.2;
        tower.add(upper, crown);

        if (style === 'glass_spire') {
          const lantern = new THREE.Mesh(new THREE.BoxGeometry(w * 0.36, 1.4, d * 0.36), warmWinMat);
          lantern.position.y = 2.0 + h + topH + 1.05;
          const spire = new THREE.Mesh(new THREE.ConeGeometry(0.4, 4.2, 6), aMat);
          spire.position.y = 2.0 + h + topH + 3.6;
          tower.add(lantern, spire);
        }
      } else {
        const pad = new THREE.Mesh(new THREE.CylinderGeometry(w * 0.36, w * 0.4, 0.3, 18), stoneDarkMat);
        pad.position.y = 2.16 + h;
        const ring = new THREE.Mesh(new THREE.TorusGeometry(w * 0.3, 0.09, 8, 22), aMat);
        ring.rotation.x = Math.PI / 2;
        ring.position.y = 2.34 + h;
        tower.add(pad, ring);
      }

      // Authentic Structural Engineering Details: Diagrid Exoskeleton, Mullions, HVAC Penthouse & Aviation Beacon
      addSkyscraperEngineeringDetails(tower, {
        x: 0,
        baseY: 2.0,
        z: 0,
        w,
        h,
        d,
        steelMat,
        darkMetalMat: stoneDarkMat,
        neonMat: aMat,
        beaconMat: aviationBeaconMat,
        diagrid: !isLowQuality && h >= 12.0,
        helipad: style === 'helipad',
        spireHeight: style === 'glass_spire' ? 0 : h >= 14 ? 3.2 : 1.8,
        mullions: !isLowQuality,
      });
    }

    group.add(tower);
  };

  // Sculpted Mediterranean / Alpine Villa with Neon Accent Eaves
  const addResidentialHouse = (
    x: number,
    z: number,
    rotY: number,
    wallHex: number,
    roofHex: number,
    scale = 1
  ) => {
    const h = new THREE.Group();
    h.position.set(x, -0.2, z);
    h.rotation.y = rotY;
    h.scale.setScalar(scale * 1.05);

    const walls = new THREE.Mesh(
      new THREE.BoxGeometry(3.2, 2.1, 2.7),
      new THREE.MeshStandardMaterial({ color: wallHex, map: tex.travertineMarble, roughness: 0.68 })
    );
    walls.position.y = 1.05;
    walls.castShadow = castShadows;
    const roof = new THREE.Mesh(
      new THREE.ConeGeometry(2.6, 1.55, 4),
      new THREE.MeshStandardMaterial({ color: roofHex, roughness: 0.58 })
    );
    roof.rotation.y = Math.PI / 4;
    roof.position.y = 2.86;
    const eaveNeon = new THREE.Mesh(new THREE.BoxGeometry(3.38, 0.1, 2.88), neonGoldMat);
    eaveNeon.position.y = 2.1;
    const win = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.72, 2.78), warmWinMat);
    win.position.y = 1.15;
    h.add(walls, roof, eaveNeon, win);
    group.add(h);
  };

  // =========================================================================
  // 5. NORTH NEON SKYLINE & WATERFRONT CAFÉ PROMENADE (z = -56.8 .. -64.2)
  // =========================================================================
  const northShopSpecs = [
    { x: -38, label: 'CAFE', awning: '#EF4444', sign: '#FF2A85', wall: 0xf8f3e9, patio: true, roof: 'mansard' as const },
    { x: -28, label: 'BAKERY', awning: '#F59E0B', sign: '#FDE047', wall: 0xfef3c7, patio: true, roof: 'terracotta' as const },
    { x: -18, label: 'BANK', awning: '#1D4ED8', sign: '#00F0FF', wall: 0xe7e2d7, patio: false, roof: 'mansard' as const },
    { x: -8, label: 'TECH', awning: '#6366F1', sign: '#A855F7', wall: 0xdbe4ef, patio: false, roof: 'mansard' as const },
    { x: 8, label: 'MALL', awning: '#EC4899', sign: '#FF2A85', wall: 0xfaf6ee, patio: true, roof: 'mansard' as const },
    { x: 18, label: 'HOTEL', awning: '#0EA5E9', sign: '#00F0FF', wall: 0xe9e4da, patio: false, roof: 'mansard' as const },
    { x: 28, label: 'BISTRO', awning: '#10B981', sign: '#00FF9D', wall: 0xfef3c7, patio: true, roof: 'terracotta' as const },
    { x: 38, label: 'OPERA', awning: '#8B5CF6', sign: '#A855F7', wall: 0xede9fe, patio: false, roof: 'mansard' as const },
  ];
  for (const ns of northShopSpecs) {
    addRetailShop(ns.x, -56.8, 0, {
      w: 5.0,
      h: 3.4 + (Math.abs(ns.x) % 3) * 0.5,
      d: 3.8,
      wallColor: ns.wall,
      awningColor: ns.awning,
      signText: ns.label,
      signColor: ns.sign,
      hasCafePatio: ns.patio,
      roofStyle: ns.roof,
    });
  }

  const northTowers: [number, number, number, number, number, number, number, 'setback' | 'glass_spire' | 'twin' | 'helipad'][] = [
    [-42, -63.8, 4.8, 11.5, 4.6, 0x1e293b, 0x00f0ff, 'setback'],
    [-31, -64.0, 5.2, 15.2, 4.8, 0x0f172a, 0xff2a85, 'glass_spire'],
    [-20, -63.6, 4.6, 10.8, 4.4, 0x1e293b, 0xa855f7, 'helipad'],
    [-10, -64.1, 5.6, 17.5, 4.8, 0x0f172a, 0xfde047, 'twin'],
    [0, -64.2, 6.0, 21.0, 5.2, 0x132038, 0x00f0ff, 'glass_spire'],
    [10, -64.0, 5.4, 16.0, 4.8, 0x1e293b, 0xff2a85, 'setback'],
    [20, -63.6, 4.6, 11.8, 4.4, 0x1e293b, 0x00ff9d, 'helipad'],
    [31, -64.0, 5.2, 14.8, 4.8, 0x0f172a, 0xa855f7, 'twin'],
    [42, -63.8, 4.8, 11.2, 4.6, 0x1e293b, 0xfde047, 'setback'],
  ];
  for (const [tx, tz, tw, th, td, tc, ta, ts] of northTowers) {
    addSkyscraper(tx, tz, tw, th, td, tc, ta, ts);
  }

  // =========================================================================
  // 6. EAST NEON COMMERCIAL AVENUE, CRYSTAL GALLERIA & COLOSSEUM STADIUM
  // =========================================================================
  const eastShops = [
    { z: -36, label: 'COFFEE', awning: '#D97706', sign: '#FDE047', wall: 0xfef3c7, patio: true, roof: 'terracotta' as const },
    { z: -24, label: 'ATELIER', awning: '#EC4899', sign: '#FF2A85', wall: 0xfce7f3, patio: false, roof: 'mansard' as const },
    { z: -12, label: 'GALLERY', awning: '#10B981', sign: '#00FF9D', wall: 0xecfdf5, patio: false, roof: 'mansard' as const },
    { z: 12, label: 'TECH', awning: '#3B82F6', sign: '#00F0FF', wall: 0xeff6ff, patio: false, roof: 'mansard' as const },
    { z: 24, label: 'SPA', awning: '#06B6D4', sign: '#00F0FF', wall: 0xecfeff, patio: true, roof: 'terracotta' as const },
    { z: 36, label: 'JEWEL', awning: '#D4AF37', sign: '#FDE047', wall: 0xfaf5e4, patio: false, roof: 'mansard' as const },
  ];
  for (const es of eastShops) {
    addRetailShop(56.8, es.z, -Math.PI / 2, {
      w: 5.0,
      h: 3.4 + (Math.abs(es.z) % 3) * 0.45,
      d: 3.8,
      wallColor: es.wall,
      awningColor: es.awning,
      signText: es.label,
      signColor: es.sign,
      hasCafePatio: es.patio,
      roofStyle: es.roof,
    });
  }

  // Compact Grand Neon Crystal Galleria Mall at x=63.2, z=-4 (zero overlap with East shops)
  const grandMall = new THREE.Group();
  grandMall.position.set(63.2, -0.22, -4);
  const mallBase = new THREE.Mesh(
    new THREE.BoxGeometry(7.6, 4.6, 17.6),
    new THREE.MeshStandardMaterial({ color: 0xe2dcd0, map: tex.travertineMarble, roughness: 0.44, metalness: 0.16 })
  );
  mallBase.position.y = 2.3;
  mallBase.castShadow = castShadows;
  const mallGlassFacade = new THREE.Mesh(new THREE.BoxGeometry(7.9, 3.1, 14.6), glassBlueMat);
  mallGlassFacade.position.y = 2.25;
  const mallTrim = new THREE.Mesh(new THREE.BoxGeometry(8.1, 0.36, 18.0), neonCyanMat);
  mallTrim.position.y = 4.72;
  const mallAtrium = new THREE.Mesh(
    new THREE.CylinderGeometry(3.3, 3.3, 13.0, 16, 1, false, 0, Math.PI),
    glassGoldMat
  );
  mallAtrium.rotation.x = Math.PI / 2;
  mallAtrium.rotation.z = Math.PI / 2;
  mallAtrium.position.y = 4.82;
  for (const rz of [-5.0, -1.6, 1.6, 5.0]) {
    const archRib = new THREE.Mesh(new THREE.TorusGeometry(3.42, 0.15, 8, 20, Math.PI), neonMagentaMat);
    archRib.position.set(0, 4.82, rz);
    grandMall.add(archRib);
  }
  const mallSign = new THREE.Mesh(new THREE.BoxGeometry(0.36, 1.9, 7.2), getShopSignMat('NEON GALLERIA', '#FF2A85'));
  mallSign.position.set(-4.05, 5.65, 0);
  grandMall.add(mallBase, mallGlassFacade, mallTrim, mallAtrium, mallSign);
  group.add(grandMall);

  addSkyscraper(63.6, -26, 5.0, 14.2, 5.0, 0x1e293b, 0x00f0ff, 'helipad');
  addSkyscraper(63.6, 15, 5.2, 15.8, 5.2, 0x0f172a, 0xff2a85, 'glass_spire');
  addSkyscraper(63.6, 30, 5.0, 12.6, 5.0, 0x1e293b, 0xfde047, 'setback');

  // NORTHEAST NEON COLOSSEUM STADIUM cleanly nested in NE corner (60.6, -60.6)
  const stadium = new THREE.Group();
  stadium.position.set(60.6, -0.22, -60.6);
  const bowlOuter = new THREE.Mesh(
    new THREE.CylinderGeometry(6.1, 5.5, 4.2, 26, 1, true),
    new THREE.MeshStandardMaterial({
      color: 0xe6e0d6,
      map: tex.travertineMarble,
      roughness: 0.44,
      metalness: 0.22,
      side: THREE.DoubleSide,
    })
  );
  bowlOuter.position.y = 2.1;
  const bowlRim = new THREE.Mesh(new THREE.TorusGeometry(6.15, 0.42, 10, 28), neonCyanMat);
  bowlRim.rotation.x = Math.PI / 2;
  bowlRim.position.y = 4.28;
  const magentaHalo = new THREE.Mesh(new THREE.TorusGeometry(6.45, 0.18, 8, 28), neonMagentaMat);
  magentaHalo.rotation.x = Math.PI / 2;
  magentaHalo.position.y = 4.82;
  const pitch = new THREE.Mesh(
    new THREE.CylinderGeometry(4.8, 4.8, 0.24, 22),
    new THREE.MeshStandardMaterial({ color: 0x16a34a, map: tex.parkGrass, roughness: 0.82 })
  );
  pitch.position.y = 0.22;
  stadium.add(bowlOuter, bowlRim, magentaHalo, pitch);
  group.add(stadium);

  // =========================================================================
  // 7. WEST SCULPTED ALPINE PEAKS, GLOWING WATERFALL & NW FOREST VILLAS
  // =========================================================================
  const hillSpecs = [
    { x: -62.5, z: -12, rTop: 4.5, rBot: 6.4, h: 2.2, mat: grassHillMat },
    { x: -62.8, z: 14, rTop: 4.2, rBot: 6.0, h: 2.5, mat: grassMainMat },
    { x: -62.5, z: -32, rTop: 4.5, rBot: 6.4, h: 2.8, mat: grassHillMat },
  ];
  for (const hs of hillSpecs) {
    const hill = new THREE.Mesh(new THREE.CylinderGeometry(hs.rTop, hs.rBot, hs.h, 12), hs.mat);
    hill.position.set(hs.x, -0.35 + hs.h / 2, hs.z);
    hill.receiveShadow = true;
    group.add(hill);
  }

  // Photorealistic Multi-Octave Displaced Rocky Snow-Capped Alpine Peaks (replaces smooth low-poly cones)
  const peakSpecs = [
    { x: -63.4, z: -26, r: 6.1, h: 15.8, dark: false, seed: 1.7 },
    { x: -63.6, z: -6, r: 6.8, h: 19.8, dark: true, seed: 3.4 },
    { x: -63.2, z: 16, r: 6.0, h: 15.2, dark: false, seed: 5.9 },
    { x: -63.4, z: 33, r: 5.6, h: 13.4, dark: true, seed: 8.2 },
  ];
  for (const pk of peakSpecs) {
    const mountain = createPhotorealisticMountainMesh({
      radius: pk.r,
      height: pk.h,
      seed: pk.seed,
      darkTint: pk.dark,
      castShadow: castShadows,
      receiveShadow: true,
      lowDetail: isLowQuality,
    });
    mountain.position.set(pk.x, -0.35, pk.z);
    mountain.rotation.y = pk.seed * 0.7;
    group.add(mountain);
  }

  // Glowing Neon-Lit Alpine Waterfall & Scenic Mountain Lagoon (cleanly OUTSIDE west road x = -53.6!)
  const waterfall = new THREE.Mesh(new THREE.BoxGeometry(2.6, 11.2, 0.7), waterMat);
  waterfall.position.set(-60.8, 4.4, -7.2);
  waterfall.rotation.z = -0.36;
  const waterfallFoam = new THREE.Mesh(
    new THREE.TorusGeometry(1.75, 0.32, 8, 20),
    neonCyanMat
  );
  waterfallFoam.rotation.x = Math.PI / 2;
  waterfallFoam.position.set(-58.2, 0.45, -7.2);
  const mountainLake = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.2, 0.18, 22), waterMat);
  mountainLake.position.set(-57.6, 0.25, -7.2);
  const lakePier = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.22, 2.8), woodMat);
  lakePier.position.set(-55.2, 0.32, -7.2);
  group.add(waterfall, waterfallFoam, mountainLake, lakePier);

  addRetailShop(-56.8, -22, Math.PI / 2, {
    w: 5.0,
    h: 3.3,
    d: 3.8,
    wallColor: 0xfef3c7,
    awningColor: '#16A34A',
    signText: 'FOREST',
    signColor: '#00FF9D',
    hasCafePatio: true,
    roofStyle: 'terracotta',
  });
  addRetailShop(-56.8, 12, Math.PI / 2, {
    w: 5.0,
    h: 3.4,
    d: 3.8,
    wallColor: 0xffedd5,
    awningColor: '#D97706',
    signText: 'CHALET',
    signColor: '#FDE047',
    hasCafePatio: true,
    roofStyle: 'terracotta',
  });
  addRetailShop(-56.8, 26, Math.PI / 2, {
    w: 5.0,
    h: 3.3,
    d: 3.8,
    wallColor: 0xe0f2fe,
    awningColor: '#0284C7',
    signText: 'ORGANIC',
    signColor: '#00F0FF',
    hasCafePatio: true,
    roofStyle: 'mansard',
  });

  const nwHouseCoords: [number, number, number, number, number][] = [
    [-57.5, -57.5, 0, 0xfef3c7, 0xb45309],
    [-63.8, -57.5, 0, 0xf5f3ee, 0x1d4ed8],
    [-64.2, -63.6, Math.PI / 2, 0xfce7f3, 0x9f1239],
    [-57.5, -63.8, Math.PI, 0xecfdf5, 0x047857],
  ];
  for (const [hx, hz, hr, hw, hroof] of nwHouseCoords) {
    addResidentialHouse(hx, hz, hr, hw, hroof, 0.96);
  }

  // =========================================================================
  // 8. SOUTH NEON HARBOR PROMENADE, PORT, STATUE MONUMENT & LIGHTHOUSE
  // =========================================================================
  const southShopSpecs = [
    { x: -30, label: 'SEAFOOD', awning: '#0EA5E9', sign: '#00F0FF', wall: 0xe0f2fe, patio: true, roof: 'terracotta' as const },
    { x: -19, label: 'MARKET', awning: '#F59E0B', sign: '#FDE047', wall: 0xfef3c7, patio: true, roof: 'terracotta' as const },
    { x: -8, label: 'GELATO', awning: '#EC4899', sign: '#FF2A85', wall: 0xfce7f3, patio: true, roof: 'mansard' as const },
    { x: 8, label: 'YACHT', awning: '#1D4ED8', sign: '#00F0FF', wall: 0xf8fafc, patio: false, roof: 'mansard' as const },
    { x: 19, label: 'RESORT', awning: '#14B8A6', sign: '#00FF9D', wall: 0xecfeff, patio: true, roof: 'terracotta' as const },
    { x: 30, label: 'LOUNGE', awning: '#8B5CF6', sign: '#A855F7', wall: 0xf5f3ff, patio: true, roof: 'mansard' as const },
  ];
  for (const ss of southShopSpecs) {
    addRetailShop(ss.x, 56.8, Math.PI, {
      w: 5.0,
      h: 3.4 + (Math.abs(ss.x) % 2) * 0.45,
      d: 3.8,
      wallColor: ss.wall,
      awningColor: ss.awning,
      signText: ss.label,
      signColor: ss.sign,
      hasCafePatio: ss.patio,
      roofStyle: ss.roof,
    });
  }

  // SOUTHWEST NEON INDUSTRIAL FACTORIES & CONTAINER PORT (zero overlap with road or monument)
  const addFactoryHall = (fx: number, fz: number, fw: number, fd: number) => {
    const fg = new THREE.Group();
    fg.position.set(fx, -0.22, fz);
    const hall = new THREE.Mesh(
      new THREE.BoxGeometry(fw, 3.6, fd),
      new THREE.MeshStandardMaterial({ color: 0x334155, map: tex.travertineMarble, roughness: 0.68, metalness: 0.28 })
    );
    hall.position.y = 1.8;
    hall.castShadow = castShadows;
    const roofTrim = new THREE.Mesh(new THREE.BoxGeometry(fw + 0.3, 0.3, fd + 0.3), neonGoldMat);
    roofTrim.position.y = 3.72;
    const stack1 = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.56, 5.0, 10), rockDarkMat);
    stack1.position.set(fw * 0.3, 4.9, -fd * 0.22);
    const stackBand = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.48, 0.46, 10), neonMagentaMat);
    stackBand.position.set(fw * 0.3, 6.4, -fd * 0.22);
    const bayDoor = new THREE.Mesh(new THREE.BoxGeometry(fw * 0.55, 1.8, 0.16), warmWinMat);
    bayDoor.position.set(0, 1.0, fd / 2 + 0.04);
    fg.add(hall, roofTrim, stack1, stackBand, bayDoor);
    group.add(fg);
  };
  addFactoryHall(-47.5, 63.4, 9.2, 5.8);
  addFactoryHall(-63.4, 63.6, 7.2, 5.8);

  const crane = new THREE.Group();
  crane.position.set(-38.5, -0.22, 62.5);
  const craneMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.36, metalness: 0.52 });
  const leg1 = new THREE.Mesh(new THREE.BoxGeometry(0.48, 7.8, 0.48), craneMat);
  leg1.position.set(-1.4, 3.9, 0);
  const leg2 = leg1.clone();
  leg2.position.x = 1.4;
  const boom = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.48, 8.2), craneMat);
  boom.position.set(0, 7.6, -0.8);
  const boomNeon = new THREE.Mesh(new THREE.BoxGeometry(3.7, 0.14, 8.3), neonGoldMat);
  boomNeon.position.set(0, 7.9, -0.8);
  crane.add(leg1, leg2, boom, boomNeon);
  group.add(crane);

  // Neon-Illuminated Harbor Monument ("Statue of Commerce") cleanly outside SW boulevard corner (-57.6, 57.6)
  const monument = new THREE.Group();
  monument.position.set(-57.6, -0.22, 57.6);
  const monBase1 = new THREE.Mesh(new THREE.BoxGeometry(3.8, 1.0, 3.8), seawallMat);
  monBase1.position.y = 0.5;
  const monRing = new THREE.Mesh(new THREE.TorusGeometry(2.55, 0.14, 8, 28), neonEmeraldMat);
  monRing.rotation.x = Math.PI / 2;
  monRing.position.y = 1.06;
  const monBase2 = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.8, 2.6), seawallMat);
  monBase2.position.y = 1.9;
  const monTrim = new THREE.Mesh(new THREE.BoxGeometry(2.85, 0.22, 2.85), neonGoldMat);
  monTrim.position.y = 2.88;
  const statueBody = new THREE.Mesh(new THREE.CylinderGeometry(0.52, 0.88, 3.4, 10), copperDomeMat);
  statueBody.position.y = 4.65;
  const statueHead = new THREE.Mesh(new THREE.SphereGeometry(0.44, 12, 10), copperDomeMat);
  statueHead.position.y = 6.65;
  const crownSpikes = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.07, 6, 12), neonCyanMat);
  crownSpikes.rotation.x = Math.PI / 2;
  crownSpikes.position.y = 6.92;
  const torchArm = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 1.8, 8), copperDomeMat);
  torchArm.position.set(0.68, 7.05, 0);
  torchArm.rotation.z = -0.35;
  const torchFlame = new THREE.Mesh(new THREE.OctahedronGeometry(0.48, 0), neonGoldMat);
  torchFlame.position.set(1.0, 8.1, 0);
  monument.add(monBase1, monRing, monBase2, monTrim, statueBody, statueHead, crownSpikes, torchArm, torchFlame);
  group.add(monument);

  // SOUTHEAST LUXURY COASTAL VILLAS & NEON-RINGED LIGHTHOUSE (clear of SE Ferris Wheel at 58.2, 58.2)
  addResidentialHouse(57.2, 64.4, Math.PI, 0xf8fafc, 0x0284c7, 0.96);
  addResidentialHouse(64.0, 64.4, Math.PI, 0xfef3c7, 0xd97706, 0.96);

  const lighthouse = new THREE.Group();
  lighthouse.position.set(64.5, -0.22, 56.5);
  const lhBase = new THREE.Mesh(new THREE.CylinderGeometry(2.3, 3.0, 1.4, 12), rockMat);
  lhBase.position.y = 0.7;
  const lhLower = new THREE.Mesh(
    new THREE.CylinderGeometry(1.2, 1.75, 4.8, 16),
    new THREE.MeshStandardMaterial({ color: 0xf8fafc, map: tex.travertineMarble, roughness: 0.42 })
  );
  lhLower.position.y = 3.8;
  const lhBand = new THREE.Mesh(
    new THREE.CylinderGeometry(1.05, 1.28, 2.2, 16),
    new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.42 })
  );
  lhBand.position.y = 7.2;
  const lhGallery = new THREE.Mesh(new THREE.TorusGeometry(1.26, 0.14, 8, 18), neonCyanMat);
  lhGallery.rotation.x = Math.PI / 2;
  lhGallery.position.y = 8.45;
  const lhTop = new THREE.Mesh(new THREE.CylinderGeometry(0.92, 1.06, 1.25, 16), neonGoldMat);
  lhTop.position.y = 9.05;
  const lhCap = new THREE.Mesh(
    new THREE.ConeGeometry(1.24, 1.4, 14),
    new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.38 })
  );
  lhCap.position.y = 10.35;
  const lhBeaconPivot = new THREE.Group();
  lhBeaconPivot.position.y = 9.05;
  const beamMat = new THREE.MeshBasicMaterial({
    color: 0x00f0ff,
    transparent: true,
    opacity: initialNight ? 0.42 : 0.14,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const lhBeam = new THREE.Mesh(new THREE.ConeGeometry(3.0, 20, 12, 1, true), beamMat);
  lhBeam.rotation.z = Math.PI / 2;
  lhBeam.position.x = 10;
  lhBeaconPivot.add(lhBeam);
  lighthouse.add(lhBase, lhLower, lhBand, lhGallery, lhTop, lhCap, lhBeaconPivot);
  group.add(lighthouse);

  addSkyscraper(-19, 63.6, 5.0, 12.2, 4.8, 0x1e293b, 0x00f0ff, 'setback');
  addSkyscraper(0, 64.0, 5.8, 16.0, 5.2, 0x0f172a, 0xff2a85, 'glass_spire');
  addSkyscraper(19, 63.6, 5.2, 13.0, 4.8, 0x1e293b, 0x00ff9d, 'helipad');
  addSkyscraper(36, 63.6, 5.0, 11.8, 4.8, 0x1e293b, 0xfde047, 'setback');

  // =========================================================================
  // 8b. GLIDING NEON-LIT LUXURY SAILBOATS IN THE COMPACT HARBOR CANAL (±47.1)
  // =========================================================================
  const sailboats: SailboatSeed[] = [];
  const createSailboat = (hullHex: number, sailHex: number, neonMat: THREE.Material) => {
    const sb = new THREE.Group();
    const hull = new THREE.Mesh(
      new THREE.BoxGeometry(0.9, 0.36, 2.55),
      new THREE.MeshStandardMaterial({ color: hullHex, roughness: 0.35, metalness: 0.22 })
    );
    hull.position.y = 0.2;
    const keelNeon = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.08, 2.62), neonMat);
    keelNeon.position.y = 0.08;
    const cabin = new THREE.Mesh(
      new THREE.BoxGeometry(0.62, 0.32, 1.05),
      new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.3 })
    );
    cabin.position.set(0, 0.48, -0.1);
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 2.35, 6), steelMat);
    mast.position.set(0, 1.45, 0.15);
    const sail = new THREE.Mesh(
      new THREE.ConeGeometry(0.66, 2.05, 3),
      new THREE.MeshStandardMaterial({ color: sailHex, roughness: 0.62, side: THREE.DoubleSide })
    );
    sail.scale.set(0.22, 1, 1.12);
    sail.position.set(0, 1.55, -0.15);
    sb.add(hull, keelNeon, cabin, mast, sail);
    return sb;
  };
  const boatConfigs: { x: number; z: number; axis: 'x' | 'z'; hull: number; sail: number; phase: number; neon: THREE.Material }[] = [
    { x: 22, z: -47.1, axis: 'x', hull: 0xf8fafc, sail: 0xfffbeb, phase: 0, neon: neonCyanMat },
    { x: -22, z: 47.1, axis: 'x', hull: 0x1e3a8a, sail: 0xfef3c7, phase: 2.1, neon: neonMagentaMat },
    { x: 47.1, z: -22, axis: 'z', hull: 0xb91c1c, sail: 0xf8fafc, phase: 4.0, neon: neonGoldMat },
    { x: -47.1, z: -22, axis: 'z', hull: 0x0f766e, sail: 0xfaf6ee, phase: 1.2, neon: neonEmeraldMat },
  ];
  for (const bc of boatConfigs) {
    const sb = createSailboat(bc.hull, bc.sail, bc.neon);
    sb.position.set(bc.x, -1.55, bc.z);
    group.add(sb);
    sailboats.push({
      group: sb,
      baseX: bc.x,
      baseZ: bc.z,
      radius: 10,
      speed: 0.18,
      phase: bc.phase,
      axis: bc.axis,
    });
  }

  // =========================================================================
  // 9. COMPACT 3D FORESTS & BLOOMING WATERFRONT PROMENADE TREES
  //    Strictly kept off the outer boulevard [50.4..53.6], bridges & structures!
  // =========================================================================
  const pineSeeds: PineSeed[] = [];
  const broadleafSeeds: BroadleafSeed[] = [];

  const pineCount = isLowQuality ? 68 : 138;
  for (let i = 0; i < pineCount; i++) {
    let x = 0;
    let z = 0;
    let y = -0.2;
    if (i < pineCount * 0.65) {
      const t = i / (pineCount * 0.65);
      x = -56.4 - ((i * 5) % 9.2);
      z = -43 + t * 86 + Math.sin(i * 1.7) * 2.2;
      if (Math.abs(z + 7.2) < 5.2) z += 7.0;
      if (Math.abs(z + 22) < 4.0 || Math.abs(z - 12) < 4.0 || Math.abs(z - 26) < 4.0) {
        x = -62.5 - (i % 3);
      }
      // Keep clear of West park gazebos
      if (Math.hypot(x + 57.6, z - 20.5) < 2.8 || Math.hypot(x + 57.6, z + 18.5) < 2.8) {
        x -= 3.5;
      }
      y = x < -61.5 ? 0.35 : -0.1;
    } else if (i < pineCount * 0.88) {
      x = -55.8 - ((i * 7) % 10.0);
      z = i % 2 === 0 ? -55.6 - ((i * 5) % 10.0) : 55.6 + ((i * 5) % 10.0);
      if (z < 0 && Math.hypot(x + 59.5, z + 58.5) < 3.0) continue;
      if (z > 0 && Math.hypot(x + 57.6, z - 57.6) < 4.5) continue;
      if (z > 59 && x < -59) continue;
    } else {
      // South emerald forest lawn grove strictly outside outer boulevard [55.2 .. 59.8]
      const k = i - Math.floor(pineCount * 0.88);
      x = -34 + (k * 6.4) % 68;
      z = 56.2 + (k % 3) * 1.3;
      if (Math.abs(x) < 7.5) continue;
    }
    pineSeeds.push({ x, y, z, s: 0.92 + (i % 4) * 0.2, phase: i * 0.63 });
  }

  const leafCount = isLowQuality ? 56 : 112;
  for (let i = 0; i < leafCount; i++) {
    let x = 0;
    let z = 0;
    const promR = 49.75; // Scenic canal seawall promenade cleanly inside outer road inner edge (50.4)!
    if (i < leafCount * 0.32) {
      const k = i - Math.floor(leafCount * 0.16);
      x = k * 5.0;
      z = -promR;
      if (Math.abs(x) < 5.8 || Math.abs(x) > 47.0) continue;
    } else if (i < leafCount * 0.62) {
      const side = i % 2 === 0 ? 1 : -1;
      x = side * promR;
      z = -44 + ((i * 6.1) % 88);
      if (Math.abs(z) < 5.8 || Math.abs(z) > 47.0) continue;
    } else if (i < leafCount * 0.84) {
      x = -44 + ((i * 7.2) % 88);
      z = promR;
      if (Math.abs(x) < 5.8 || Math.abs(x) > 47.0) continue;
    } else {
      // Lush deciduous forest canopy along West park lawns & North/South green pockets
      const k = i - Math.floor(leafCount * 0.84);
      x = -55.4 - (k % 4) * 2.2;
      z = -40 + k * 4.8;
      if (Math.abs(z) > 44 || Math.abs(z + 7.2) < 5.5) continue;
      if (Math.hypot(x + 57.6, z - 20.5) < 2.8 || Math.hypot(x + 57.6, z + 18.5) < 2.8) continue;
    }
    broadleafSeeds.push({
      x,
      y: -0.2,
      z,
      s: 0.78 + (i % 4) * 0.14,
      hueShift: ((i % 5) - 2) * 0.018,
      isBlossom: i % 7 === 0,
    });
  }

  // Organic Multi-Tiered Miniature Alpine Pines (sculpted ruffled bough clusters + vertex AO + backlit sheen)
  const pineTrunkInst = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.14, 0.24, 1.15, 7),
    new THREE.MeshStandardMaterial({ color: 0x6b3f1d, roughness: 0.9 }),
    pineSeeds.length
  );
  const pineCanopyInst = new THREE.InstancedMesh(
    createOrganicPineCanopyGeometry(),
    createOrganicFoliageMaterial({ roughness: 0.75, vertexColors: true }),
    pineSeeds.length
  );
  pineCanopyInst.castShadow = castShadows;
  pineCanopyInst.receiveShadow = true;
  pineSeeds.forEach((p, idx) => {
    dummy.position.set(p.x, p.y + 0.54 * p.s, p.z);
    dummy.scale.set(p.s, p.s, p.s);
    dummy.rotation.set(0, p.phase, 0);
    dummy.updateMatrix();
    pineTrunkInst.setMatrixAt(idx, dummy.matrix);

    dummy.position.set(p.x, p.y + 0.9 * p.s, p.z);
    dummy.scale.set(p.s, p.s * (0.94 + (idx % 3) * 0.12), p.s);
    dummy.updateMatrix();
    pineCanopyInst.setMatrixAt(idx, dummy.matrix);
    colorTmp.setHSL(0.38 + ((idx % 4) - 1.5) * 0.015, 0.52, 0.29 + (idx % 3) * 0.035);
    pineCanopyInst.setColorAt(idx, colorTmp);
  });
  pineTrunkInst.computeBoundingSphere();
  pineCanopyInst.computeBoundingSphere();
  group.add(pineTrunkInst, pineCanopyInst);

  // Organic Clustered Broadleaf Canopy Trees (6-lobe displaced foliage + sunlit top / shaded underside AO)
  const leafTrunkInst = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.12, 0.21, 1.2, 7),
    new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.88 }),
    broadleafSeeds.length
  );
  const leafCrownInst = new THREE.InstancedMesh(
    createOrganicBroadleafCanopyGeometry(),
    createOrganicFoliageMaterial({ roughness: 0.75, vertexColors: true }),
    broadleafSeeds.length
  );
  leafCrownInst.castShadow = castShadows;
  leafCrownInst.receiveShadow = true;
  broadleafSeeds.forEach((b, idx) => {
    dummy.position.set(b.x, b.y + 0.58 * b.s, b.z);
    dummy.scale.set(b.s, b.s, b.s);
    dummy.rotation.set(0, idx * 0.9, 0);
    dummy.updateMatrix();
    leafTrunkInst.setMatrixAt(idx, dummy.matrix);

    dummy.position.set(b.x, b.y + 1.48 * b.s, b.z);
    dummy.scale.set(b.s * 1.12, b.s * (0.95 + (idx % 3) * 0.1), b.s * 1.12);
    dummy.updateMatrix();
    leafCrownInst.setMatrixAt(idx, dummy.matrix);
    if (b.isBlossom) {
      colorTmp.setHex(idx % 10 === 0 ? 0xf472b6 : 0xfcd34d);
    } else {
      colorTmp.setHSL(0.33 + b.hueShift, 0.56, 0.37 + (idx % 3) * 0.04);
    }
    leafCrownInst.setColorAt(idx, colorTmp);
  });
  leafTrunkInst.computeBoundingSphere();
  leafCrownInst.computeBoundingSphere();
  group.add(leafTrunkInst, leafCrownInst);

  // =========================================================================
  // 10. OUTER NEON BOULEVARD STREETLAMPS & NEON-LIT TRAFFIC
  // =========================================================================
  const lampPtsCyan: [number, number][] = [];
  const lampPtsPink: [number, number][] = [];
  for (let k = -5; k <= 5; k++) {
    const off = k * 9.0;
    if (Math.abs(off) < 5) continue;
    const target = k % 2 === 0 ? lampPtsCyan : lampPtsPink;
    const lampR = outerRoadR - roadWidth / 2 - 0.35; // Cleanly on inner curb at ±50.05
    target.push([off, -lampR], [off, lampR], [lampR, off], [-lampR, off]);
  }
  const allLampPts = [...lampPtsCyan, ...lampPtsPink];
  const outerLampPole = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.08, 0.12, 2.7, 6),
    steelMat,
    allLampPts.length
  );
  const outerLampBulbCyan = new THREE.InstancedMesh(
    new THREE.SphereGeometry(0.28, 8, 8),
    lampBulbMat,
    lampPtsCyan.length
  );
  const outerLampBulbPink = new THREE.InstancedMesh(
    new THREE.SphereGeometry(0.28, 8, 8),
    lampPinkMat,
    lampPtsPink.length
  );
  allLampPts.forEach(([lx, lz], i) => {
    dummy.position.set(lx, 1.15, lz);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    outerLampPole.setMatrixAt(i, dummy.matrix);
  });
  lampPtsCyan.forEach(([lx, lz], i) => {
    dummy.position.set(lx, 2.58, lz);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    outerLampBulbCyan.setMatrixAt(i, dummy.matrix);
  });
  lampPtsPink.forEach(([lx, lz], i) => {
    dummy.position.set(lx, 2.58, lz);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    outerLampBulbPink.setMatrixAt(i, dummy.matrix);
  });
  outerLampPole.computeBoundingSphere();
  outerLampBulbCyan.computeBoundingSphere();
  outerLampBulbPink.computeBoundingSphere();
  group.add(outerLampPole, outerLampBulbCyan, outerLampBulbPink);

  const carCount = isLowQuality ? 14 : 24;
  const outerCarChassis = new THREE.InstancedMesh(
    new THREE.BoxGeometry(0.86, 0.32, 1.62),
    new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.22, metalness: 0.55, clearcoat: 0.85 }),
    carCount
  );
  const outerCarCabinMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    emissive: 0xffd27d,
    emissiveIntensity: initialNight ? 1.15 : 0.15,
    roughness: 0.14,
    metalness: 0.72,
  });
  const outerCarCabin = new THREE.InstancedMesh(
    new THREE.BoxGeometry(0.7, 0.26, 0.86),
    outerCarCabinMat,
    carCount
  );
  const outerCarGlow = new THREE.InstancedMesh(
    new THREE.BoxGeometry(0.98, 0.08, 1.74),
    neonCyanMat,
    carCount
  );
  // Headlight bars (front +Z), Red Taillight/Brake bars (rear -Z), and Projected Road Light Cones
  const outerHeadlightMat = new THREE.MeshStandardMaterial({
    color: 0xfffbeb,
    emissive: 0xfff3c4,
    emissiveIntensity: initialNight ? 4.4 : 1.1,
    roughness: 0.1,
  });
  const outerTaillightMat = new THREE.MeshStandardMaterial({
    color: 0xff1e42,
    emissive: 0xff1744,
    emissiveIntensity: initialNight ? 3.8 : 1.0,
    roughness: 0.12,
  });
  const outerHeadBeamMat = new THREE.MeshBasicMaterial({
    color: 0xfff6d6,
    transparent: true,
    opacity: initialNight ? 0.34 : 0.06,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const outerCarHeadlights = new THREE.InstancedMesh(
    new THREE.BoxGeometry(0.74, 0.12, 0.1),
    outerHeadlightMat,
    carCount
  );
  const outerCarTaillights = new THREE.InstancedMesh(
    new THREE.BoxGeometry(0.74, 0.11, 0.1),
    outerTaillightMat,
    carCount
  );
  const outerBeamGeo = new THREE.ConeGeometry(0.78, 2.8, 8, 1, true);
  outerBeamGeo.rotateX(-Math.PI / 2);
  const outerCarBeams = new THREE.InstancedMesh(outerBeamGeo, outerHeadBeamMat, carCount);

  outerCarChassis.frustumCulled = false;
  outerCarCabin.frustumCulled = false;
  outerCarGlow.frustumCulled = false;
  outerCarHeadlights.frustumCulled = false;
  outerCarTaillights.frustumCulled = false;
  outerCarBeams.frustumCulled = false;
  const carPalette = [0xf59e0b, 0xef4444, 0x00f0ff, 0xf8fafc, 0x10b981, 0xa855f7, 0xff2a85, 0x22d3ee];
  const outerCars: OuterCarSeed[] = Array.from({ length: carCount }, (_, i) => {
    colorTmp.setHex(carPalette[i % carPalette.length]);
    outerCarChassis.setColorAt(i, colorTmp);
    return {
      t: i / carCount,
      speed: 0.0085 + (i % 5) * 0.0017,
      laneOffset: i % 2 === 0 ? 0.85 : -0.85,
      dir: i % 2 === 0 ? 1 : -1,
    };
  });
  group.add(
    outerCarChassis,
    outerCarCabin,
    outerCarGlow,
    outerCarHeadlights,
    outerCarTaillights,
    outerCarBeams
  );

  // =========================================================================
  // 10b. ANIMATED LED METROPOLIS BILLBOARDS, TRAFFIC SIGNALS, PROMENADE PEDESTRIANS & SKY MONORAIL
  // =========================================================================
  const ledCanvas = document.createElement('canvas');
  ledCanvas.width = 512;
  ledCanvas.height = 160;
  const ledCtx = ledCanvas.getContext('2d')!;
  const ledTex = new THREE.CanvasTexture(ledCanvas);
  ledTex.colorSpace = THREE.SRGBColorSpace;
  const ledMat = new THREE.MeshStandardMaterial({
    map: ledTex,
    emissive: new THREE.Color(0xffffff),
    emissiveMap: ledTex,
    emissiveIntensity: initialNight ? 1.8 : 1.05,
    roughness: 0.18,
    metalness: 0.2,
  });

  const drawLedBillboard = (scrollPx: number, phaseIdx: number) => {
    ledCtx.fillStyle = '#050B18';
    ledCtx.fillRect(0, 0, 512, 160);
    const accent = phaseIdx % 3 === 0 ? '#00F0FF' : phaseIdx % 3 === 1 ? '#FACC15' : '#FF2A85';
    ledCtx.strokeStyle = accent;
    ledCtx.lineWidth = 6;
    ledCtx.strokeRect(6, 6, 500, 148);

    // Subtle LED scanline grid
    ledCtx.fillStyle = 'rgba(255,255,255,0.04)';
    for (let y = 16; y < 148; y += 8) {
      ledCtx.fillRect(10, y, 492, 2);
    }

    // Header label
    ledCtx.fillStyle = accent;
    ledCtx.font = '800 26px "JetBrains Mono", monospace';
    ledCtx.textAlign = 'left';
    ledCtx.fillText('METROPOLIS REALTY LIVE', 22, 46);

    // Scrolling ticker line
    const ticker = 'PRIME LAND DEEDS  ★  SKYLINE TOWERS +18.4%  ★  LUXURY MARINA LOTS  ★  GRAND AUCTION LIVE  ★  ';
    ledCtx.fillStyle = '#FFFFFF';
    ledCtx.font = '800 42px "Kanit", "Noto Sans Thai", sans-serif';
    const xOff = -(scrollPx % 980);
    ledCtx.fillText(ticker, xOff, 114);
    ledCtx.fillText(ticker, xOff + 980, 114);
    ledTex.needsUpdate = true;
  };
  drawLedBillboard(0, 0);

  // Mount 4 prominent animated LED billboards facing the board across N/E/S/W skyline towers
  const billboardSpecs: { x: number; y: number; z: number; rotY: number; w: number; h: number }[] = [
    { x: 0, y: 12.6, z: -61.2, rotY: 0, w: 9.2, h: 2.9 },
    { x: 60.2, y: 10.6, z: 15, rotY: -Math.PI / 2, w: 7.4, h: 2.4 },
    { x: 0, y: 11.4, z: 61.1, rotY: Math.PI, w: 8.6, h: 2.7 },
    { x: -31, y: 11.2, z: -61.3, rotY: 0, w: 7.4, h: 2.4 },
  ];
  for (const bb of billboardSpecs) {
    const frame = new THREE.Mesh(new THREE.BoxGeometry(bb.w + 0.5, bb.h + 0.45, 0.35), stoneDarkMat);
    frame.position.set(bb.x, bb.y, bb.z);
    frame.rotation.y = bb.rotY;
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(bb.w, bb.h), ledMat);
    screen.position.set(0, 0, 0.2);
    frame.add(screen);
    group.add(frame);
  }

  // Synchronized Traffic Light Gantries at all 4 Bridge-Boulevard Intersections
  const tlGreenMat = new THREE.MeshStandardMaterial({
    color: 0x22c55e,
    emissive: 0x22c55e,
    emissiveIntensity: 2.4,
    roughness: 0.2,
  });
  const tlRedMat = new THREE.MeshStandardMaterial({
    color: 0xef4444,
    emissive: 0xef4444,
    emissiveIntensity: 0.3,
    roughness: 0.2,
  });
  const trafficIntersections: { x: number; z: number; rotY: number }[] = [
    { x: 4.0, z: -50.1, rotY: 0 },
    { x: -4.0, z: 50.1, rotY: Math.PI },
    { x: 50.1, z: 4.0, rotY: -Math.PI / 2 },
    { x: -50.1, z: -4.0, rotY: Math.PI / 2 },
  ];
  for (const ti of trafficIntersections) {
    const gantry = new THREE.Group();
    gantry.position.set(ti.x, 0.0, ti.z);
    gantry.rotation.y = ti.rotY;
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 3.2, 6), steelMat);
    post.position.y = 1.6;
    const housing = new THREE.Mesh(new THREE.BoxGeometry(0.45, 1.05, 0.35), stoneDarkMat);
    housing.position.set(0, 3.15, 0);
    const redBulb = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 8), tlRedMat);
    redBulb.position.set(0, 3.38, 0.18);
    const greenBulb = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 8), tlGreenMat);
    greenBulb.position.set(0, 2.92, 0.18);
    gantry.add(post, housing, redBulb, greenBulb);
    group.add(gantry);
  }

  // Outer Waterfront Promenade Pedestrians (InstancedMesh)
  const outerPedCount = isLowQuality ? 12 : 28;
  const outerPedInst = new THREE.InstancedMesh(
    new THREE.CapsuleGeometry(0.12, 0.34, 4, 6),
    new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.55 }),
    outerPedCount
  );
  outerPedInst.frustumCulled = false;
  const outerPedSeeds = Array.from({ length: outerPedCount }, (_, i) => {
    colorTmp.setHSL((i * 0.17) % 1, 0.62, 0.6);
    outerPedInst.setColorAt(i, colorTmp);
    return {
      side: i % 4,
      t: (i / outerPedCount) * Math.PI * 2,
      speed: 0.14 + (i % 5) * 0.03,
      laneOffset: ((i % 3) - 1) * 0.35,
    };
  });
  group.add(outerPedInst);

  // Express City Monorail Train gliding gracefully around the outer rim transit track
  const monoTrackY = 4.6;
  const monoR = 54.4;
  const monoTrain = new THREE.Group();
  const monoBodyMat = new THREE.MeshPhysicalMaterial({
    color: 0xf8fafc,
    roughness: 0.2,
    metalness: 0.55,
    clearcoat: 0.9,
  });
  for (let carIdx = -1; carIdx <= 1; carIdx++) {
    const car = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.95, 3.3), monoBodyMat);
    car.position.set(0, 0, carIdx * 3.65);
    const winBand = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.36, 2.9), coolWinMat);
    winBand.position.set(0, 0.12, carIdx * 3.65);
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(1.22, 0.12, 3.34), neonCyanMat);
    stripe.position.set(0, -0.34, carIdx * 3.65);
    monoTrain.add(car, winBand, stripe);
  }
  monoTrain.position.set(0, monoTrackY, -monoR);
  group.add(monoTrain);

  // Elevated sleek transit rail beams + slim support piers outside the road
  const railMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.72, roughness: 0.3 });
  const addRailSide = (x: number, z: number, w: number, d: number) => {
    const beam = new THREE.Mesh(new THREE.BoxGeometry(w, 0.36, d), railMat);
    beam.position.set(x, monoTrackY - 0.62, z);
    group.add(beam);
  };
  addRailSide(0, -monoR, monoR * 2 + 0.5, 0.5);
  addRailSide(0, monoR, monoR * 2 + 0.5, 0.5);
  addRailSide(monoR, 0, 0.5, monoR * 2 - 0.5);
  addRailSide(-monoR, 0, 0.5, monoR * 2 - 0.5);

  const pierPositions: [number, number][] = [];
  for (let k = -4; k <= 4; k++) {
    const p = k * 13.0;
    if (Math.abs(p) < 6) continue;
    pierPositions.push([p, -monoR], [p, monoR], [monoR, p], [-monoR, p]);
  }
  const railPierInst = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.22, 0.28, monoTrackY - 0.6, 8),
    railMat,
    pierPositions.length
  );
  pierPositions.forEach(([px, pz], idx) => {
    dummy.position.set(px, (monoTrackY - 0.6) / 2 - 0.16, pz);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    railPierInst.setMatrixAt(idx, dummy.matrix);
  });
  railPierInst.computeBoundingSphere();
  group.add(railPierInst);

  // =========================================================================
  // 11. DAY / SUNSET / NIGHT + WEATHER SYNC & LIVING CITY ANIMATIONS
  // =========================================================================
  const setEnvironmentMode = (timeOfDay: EnvironmentTimeOfDay, weather: EnvironmentWeather) => {
    currentTimeOfDay = timeOfDay;
    currentWeather = weather;
    const isNight = timeOfDay === 'night';
    const isSunset = timeOfDay === 'sunset';

    oceanMat.color.setHex(
      weather === 'rain'
        ? isNight
          ? 0x040f1e
          : 0x16425b
        : isNight
        ? 0x05152b
        : isSunset
        ? 0x26466d
        : 0x136287
    );

    // Wet specular asphalt during rain; dielectric micro-roughness (0.65) in dry weather
    asphaltMat.roughness = weather === 'rain' ? 0.22 : 0.65;
    asphaltMat.metalness = weather === 'rain' ? 0.44 : 0.0;
    asphaltMat.needsUpdate = true;

    for (const cm of curtainGlassMats) {
      cm.map = isNight ? tex.glassFacadeNight : isSunset ? tex.glassFacadeSunset : tex.glassFacadeDay;
      cm.emissive.setHex(isNight ? 0x38bdf8 : isSunset ? 0xf59e0b : 0x0e2a4a);
      cm.emissiveIntensity = isNight ? 0.95 : isSunset ? 0.48 : 0.14;
      cm.needsUpdate = true;
    }
    for (const m of windowEmissiveMats) {
      m.emissiveIntensity = isNight ? 2.95 : isSunset ? 1.8 : 0.62;
    }
    for (const m of signEmissiveMats) {
      m.emissiveIntensity = isNight ? 3.2 : isSunset ? 2.1 : 1.25;
    }
    for (const m of lampEmissiveMats) {
      m.emissiveIntensity = isNight ? 3.6 : isSunset ? 2.3 : 1.05;
    }
    for (const np of neonPulses) {
      np.mat.emissiveIntensity = isNight ? np.nightBase : isSunset ? (np.dayBase + np.nightBase) * 0.6 : np.dayBase;
    }
    ledMat.emissiveIntensity = isNight ? 2.25 : isSunset ? 1.6 : 1.05;
    beamMat.opacity = isNight ? 0.48 : isSunset ? 0.28 : 0.14;

    // Vehicle Interior Cabin Glow + Headlights + Projected Road Light Cones + Taillights
    outerCarCabinMat.emissiveIntensity = isNight ? 1.35 : isSunset ? 0.72 : 0.12;
    outerHeadlightMat.emissiveIntensity = isNight ? 4.8 : isSunset ? 2.9 : 1.05;
    outerTaillightMat.emissiveIntensity = isNight ? 4.2 : isSunset ? 2.5 : 1.0;
    outerHeadBeamMat.opacity = isNight ? 0.36 : isSunset ? 0.2 : 0.05;
  };

  const setNightMode = (isNight: boolean) => {
    setEnvironmentMode(isNight ? 'night' : 'day', currentWeather);
  };

  let ledUpdateAccum = 0;
  let ledScroll = 0;

  const update = (dt: number, elapsed: number) => {
    lhBeaconPivot.rotation.y += dt * 0.85;

    // Subtle ocean ripple drift
    tex.oceanRipple.offset.x = (elapsed * 0.018) % 1;
    tex.oceanRipple.offset.y = (elapsed * 0.012) % 1;

    // Throttled Animated LED Billboard Ticker (~8fps for minimal GPU texture upload cost)
    ledUpdateAccum += dt;
    if (ledUpdateAccum >= 0.12) {
      ledScroll += ledUpdateAccum * 135;
      drawLedBillboard(ledScroll, Math.floor(elapsed / 6));
      ledUpdateAccum = 0;
    }

    // Dynamic building interior window light shimmer + neon breathing
    const isNight = currentTimeOfDay === 'night';
    const isSunset = currentTimeOfDay === 'sunset';
    for (let i = 0; i < neonPulses.length; i++) {
      const np = neonPulses[i];
      const base = isNight ? np.nightBase : isSunset ? (np.dayBase + np.nightBase) * 0.55 : np.dayBase;
      np.mat.emissiveIntensity = base + Math.sin(elapsed * 2.2 + np.phase) * (isNight ? 0.35 : 0.18);
    }
    warmWinMat.emissiveIntensity =
      (isNight ? 2.15 : isSunset ? 1.45 : 0.62) + Math.sin(elapsed * 1.4) * (isNight ? 0.22 : 0.08);
    coolWinMat.emissiveIntensity =
      (isNight ? 2.05 : isSunset ? 1.35 : 0.58) + Math.cos(elapsed * 1.9) * (isNight ? 0.2 : 0.08);

    // Blinking Red Aviation Obstruction Warning Beacons on Tall Skyscraper Spires
    const avPulse = Math.sin(elapsed * 4.2) > 0.15 ? 4.4 : 0.35;
    aviationBeaconMat.emissiveIntensity = isNight ? avPulse : isSunset ? avPulse * 0.75 : avPulse * 0.45;

    // Alternating Intersection Traffic Signal Phase (6s green / 4s red)
    const greenPhase = elapsed % 10 < 6;
    tlGreenMat.emissiveIntensity = greenPhase ? 2.8 : 0.2;
    tlRedMat.emissiveIntensity = greenPhase ? 0.2 : 2.8;

    // Gentle sailboat cruise & harbor bobbing
    for (const sb of sailboats) {
      const wave = Math.sin(elapsed * sb.speed + sb.phase);
      const bob = Math.sin(elapsed * 2.2 + sb.phase) * 0.08;
      if (sb.axis === 'x') {
        sb.group.position.set(sb.baseX + wave * sb.radius, -1.55 + bob, sb.baseZ);
        sb.group.rotation.y = Math.cos(elapsed * sb.speed + sb.phase) >= 0 ? Math.PI / 2 : -Math.PI / 2;
      } else {
        sb.group.position.set(sb.baseX, -1.55 + bob, sb.baseZ + wave * sb.radius);
        sb.group.rotation.y = Math.cos(elapsed * sb.speed + sb.phase) >= 0 ? 0 : Math.PI;
      }
      sb.group.rotation.z = Math.sin(elapsed * 1.6 + sb.phase) * 0.05;
    }

    // Animate cars along outer ring boulevard with Headlights, Light Cones, Taillights & Cabin Glow
    for (let i = 0; i < outerCars.length; i++) {
      const c = outerCars[i];
      const segPrev = c.t * 4;
      const midDist = Math.abs((segPrev % 1) - 0.5);
      const trafficFactor = !greenPhase && midDist < 0.06 ? 0.15 : 1.0;
      c.t = (c.t + dt * c.speed * c.dir * trafficFactor + 1) % 1;
      const seg = c.t * 4;
      const r = outerRoadR + c.laneOffset;
      let cx = 0;
      let cz = 0;
      let rotY = 0;
      if (seg < 1) {
        cx = -r + seg * 2 * r;
        cz = -r;
        rotY = c.dir === 1 ? Math.PI / 2 : -Math.PI / 2;
      } else if (seg < 2) {
        cx = r;
        cz = -r + (seg - 1) * 2 * r;
        rotY = c.dir === 1 ? 0 : Math.PI;
      } else if (seg < 3) {
        cx = r - (seg - 2) * 2 * r;
        cz = r;
        rotY = c.dir === 1 ? -Math.PI / 2 : Math.PI / 2;
      } else {
        cx = -r;
        cz = r - (seg - 3) * 2 * r;
        rotY = c.dir === 1 ? Math.PI : 0;
      }
      const fwdX = Math.sin(rotY);
      const fwdZ = Math.cos(rotY);

      dummy.position.set(cx, 0.18, cz);
      dummy.rotation.set(0, rotY, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      outerCarChassis.setMatrixAt(i, dummy.matrix);

      dummy.position.set(cx, 0.46, cz);
      dummy.updateMatrix();
      outerCarCabin.setMatrixAt(i, dummy.matrix);

      dummy.position.set(cx, 0.05, cz);
      dummy.updateMatrix();
      outerCarGlow.setMatrixAt(i, dummy.matrix);

      // Front Headlights (+0.83 along forward vector)
      dummy.position.set(cx + fwdX * 0.83, 0.22, cz + fwdZ * 0.83);
      dummy.updateMatrix();
      outerCarHeadlights.setMatrixAt(i, dummy.matrix);

      // Rear Red Taillights (-0.83 along forward vector)
      dummy.position.set(cx - fwdX * 0.83, 0.22, cz - fwdZ * 0.83);
      dummy.updateMatrix();
      outerCarTaillights.setMatrixAt(i, dummy.matrix);

      // Projected Translucent Headlight Beam Cone (+2.2 along forward vector)
      dummy.position.set(cx + fwdX * 2.15, 0.2, cz + fwdZ * 2.15);
      dummy.scale.set(1, 0.34, 1);
      dummy.updateMatrix();
      outerCarBeams.setMatrixAt(i, dummy.matrix);
    }
    outerCarChassis.instanceMatrix.needsUpdate = true;
    outerCarCabin.instanceMatrix.needsUpdate = true;
    outerCarGlow.instanceMatrix.needsUpdate = true;
    outerCarHeadlights.instanceMatrix.needsUpdate = true;
    outerCarTaillights.instanceMatrix.needsUpdate = true;
    outerCarBeams.instanceMatrix.needsUpdate = true;

    // Animate Express Sky Monorail gliding around outer rim
    const monoT = (elapsed * 0.028) % 1;
    const mSeg = monoT * 4;
    if (mSeg < 1) {
      monoTrain.position.set(-monoR + mSeg * 2 * monoR, monoTrackY, -monoR);
      monoTrain.rotation.y = Math.PI / 2;
    } else if (mSeg < 2) {
      monoTrain.position.set(monoR, monoTrackY, -monoR + (mSeg - 1) * 2 * monoR);
      monoTrain.rotation.y = 0;
    } else if (mSeg < 3) {
      monoTrain.position.set(monoR - (mSeg - 2) * 2 * monoR, monoTrackY, monoR);
      monoTrain.rotation.y = -Math.PI / 2;
    } else {
      monoTrain.position.set(-monoR, monoTrackY, monoR - (mSeg - 3) * 2 * monoR);
      monoTrain.rotation.y = Math.PI;
    }

    // Animate Outer Promenade Pedestrians
    const pedEdge = 49.85;
    for (let i = 0; i < outerPedSeeds.length; i++) {
      const p = outerPedSeeds[i];
      const walkPos = Math.sin(elapsed * p.speed + p.t) * 42;
      const bob = Math.abs(Math.sin(elapsed * 7.5 + i)) * 0.05;
      if (p.side === 0) dummy.position.set(walkPos, 0.14 + bob, -pedEdge + p.laneOffset);
      else if (p.side === 1) dummy.position.set(pedEdge + p.laneOffset, 0.14 + bob, walkPos);
      else if (p.side === 2) dummy.position.set(walkPos, 0.14 + bob, pedEdge + p.laneOffset);
      else dummy.position.set(-pedEdge + p.laneOffset, 0.14 + bob, walkPos);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      outerPedInst.setMatrixAt(i, dummy.matrix);
    }
    outerPedInst.instanceMatrix.needsUpdate = true;

    // Shimmering neon waterfall & foam pulse
    waterMat.emissiveIntensity = (isNight ? 1.1 : isSunset ? 0.72 : 0.45) + Math.sin(elapsed * 2.6) * 0.18;
    const foamS = 1 + Math.sin(elapsed * 3.4) * 0.08;
    waterfallFoam.scale.set(foamS, foamS, 1);
  };

  return { group, setNightMode, setEnvironmentMode, update };
}
