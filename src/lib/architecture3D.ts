import * as THREE from 'three';
import { getBuildingModelById, getDefaultBuildingModelForTile, type BuildingModelDef } from '../shared/buildingCatalog.ts';
import type { ArchitectureCategory, BoardTile } from '../shared/types.ts';
import { getSharedProceduralTextures } from './proceduralTextures3D.ts';
import { createBuildingContactAOPlane } from './photorealisticMiniature3D.ts';

export const ARCHITECTURE_LABELS: Record<ArchitectureCategory, { th: string; en: string }> = {
  empty_land: { th: 'ที่ดินเปล่าพร้อมพัฒนา', en: 'Empty Land Plot' },
  residential_house: { th: 'บ้านพักอาศัยหรู', en: 'Residential Villa' },
  townhouse: { th: 'ทาวน์เฮาส์โมเดิร์น', en: 'Modern Townhouse' },
  commercial_building: { th: 'อาคารพาณิชย์', en: 'Commercial Building' },
  office_tower: { th: 'อาคารสำนักงานสูง', en: 'Office Tower' },
  hotel_resort: { th: 'โรงแรมและรีสอร์ต', en: 'Hotel & Resort' },
  shopping_mall: { th: 'ศูนย์การค้าขนาดใหญ่', en: 'Shopping Mall' },
  industrial_factory: { th: 'โรงงานอุตสาหกรรม', en: 'Industrial Factory' },
  premium_skyscraper: { th: 'ตึกระฟ้าแลนด์มาร์กระดับพรีเมียม', en: 'Premium Skyscraper Landmark' },
};

export function getPropertyArchitectureCategory(tile: BoardTile): ArchitectureCategory {
  if (tile.tileType !== 'property') return 'commercial_building';
  if (!tile.ownerId || tile.developmentLevel <= 0) return 'empty_land';
  if (tile.developmentLevel >= 5) return 'premium_skyscraper';

  if (tile.propertyCategory) {
    switch (tile.propertyCategory) {
      case 'land_plot':
        return tile.developmentLevel >= 2 ? 'townhouse' : 'residential_house';
      case 'commercial_building':
        return 'commercial_building';
      case 'office_tower':
        return 'office_tower';
      case 'shopping_mall':
        return 'shopping_mall';
      case 'hotel_resort':
        return 'hotel_resort';
      case 'industrial_factory':
        return 'industrial_factory';
      case 'premium_estate':
        return tile.developmentLevel >= 3 ? 'premium_skyscraper' : 'office_tower';
      case 'transit_infra':
        return tile.developmentLevel >= 3 ? 'office_tower' : 'commercial_building';
    }
  }

  switch (tile.district) {
    case 'residential':
      return tile.index % 2 === 0 ? 'residential_house' : 'townhouse';
    case 'commercial':
      return tile.developmentLevel >= 3 || tile.index % 3 === 0 ? 'shopping_mall' : 'commercial_building';
    case 'financial':
      return tile.developmentLevel >= 2 ? 'office_tower' : 'commercial_building';
    case 'technology':
      return 'office_tower';
    case 'tourism':
      return 'hotel_resort';
    case 'industrial':
      return 'industrial_factory';
    default:
      return tile.developmentLevel >= 4 ? 'premium_skyscraper' : 'commercial_building';
  }
}

export function createEmptyLandPlot(districtColor: string): THREE.Group {
  const g = new THREE.Group();
  const tex = getSharedProceduralTextures();
  const curbMat = new THREE.MeshStandardMaterial({
    color: '#E2DCCE',
    map: tex.travertineMarble,
    roughness: 0.72,
    metalness: 0.08,
  });
  const grassMat = new THREE.MeshPhysicalMaterial({
    color: '#469A64',
    map: tex.parkGrass,
    roughness: 0.75,
    metalness: 0.0,
    sheen: 0.42,
    sheenRoughness: 0.65,
    sheenColor: new THREE.Color('#bef264'),
  });
  const borderMat = new THREE.MeshStandardMaterial({ color: districtColor, roughness: 0.42, metalness: 0.48 });
  const woodMat = new THREE.MeshStandardMaterial({ color: '#78350F', roughness: 0.78 });
  const signMat = new THREE.MeshStandardMaterial({ color: '#FAF6EE', roughness: 0.4 });

  // Stone estate curb foundation
  const curb = new THREE.Mesh(new THREE.BoxGeometry(2.14, 0.12, 2.14), curbMat);
  curb.position.y = 0.06;
  curb.receiveShadow = true;
  g.add(curb);

  const plot = new THREE.Mesh(new THREE.BoxGeometry(1.92, 0.08, 1.92), grassMat);
  plot.position.y = 0.13;
  plot.receiveShadow = true;
  g.add(plot);

  // Ornamental stone & neon-capped estate bollards with low garden railings
  const postGeo = new THREE.CylinderGeometry(0.045, 0.055, 0.36, 8);
  const finialGeo = new THREE.SphereGeometry(0.062, 8, 6);
  const neonCapMat = new THREE.MeshStandardMaterial({
    color: districtColor,
    emissive: districtColor,
    emissiveIntensity: 1.65,
    roughness: 0.18,
  });
  for (const sx of [-0.92, 0.92]) {
    for (const sz of [-0.92, 0.92]) {
      const post = new THREE.Mesh(postGeo, borderMat);
      post.position.set(sx, 0.25, sz);
      const finial = new THREE.Mesh(finialGeo, neonCapMat);
      finial.position.set(sx, 0.46, sz);
      g.add(post, finial);
    }
  }

  // Subtle glowing neon perimeter accent strip around the estate curb
  const neonPlotTrim = new THREE.Mesh(new THREE.BoxGeometry(2.18, 0.038, 2.18), neonCapMat);
  neonPlotTrim.position.y = 0.125;
  g.add(neonPlotTrim);

  // Architectural estate signpost with gabled timber cap
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.035, 0.54, 6), woodMat);
  pole.position.set(-0.42, 0.36, 0.44);
  const board = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.28, 0.05), signMat);
  board.position.set(-0.42, 0.56, 0.44);
  const cap = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.05, 0.11), borderMat);
  cap.position.set(-0.42, 0.72, 0.44);
  g.add(pole, board, cap);

  // Sculpted ornamental garden shrubs & flowering accent with backlit organic PBR sheen
  const bushMat = new THREE.MeshPhysicalMaterial({
    color: '#1E824C',
    roughness: 0.75,
    metalness: 0.0,
    sheen: 0.48,
    sheenRoughness: 0.65,
    sheenColor: new THREE.Color('#d9f99d'),
  });
  const blossomMat = new THREE.MeshStandardMaterial({ color: '#F472B6', roughness: 0.7 });
  const bush1 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.24, 1), bushMat);
  bush1.position.set(0.46, 0.28, -0.44);
  const bush2 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.17, 1), bushMat);
  bush2.position.set(0.66, 0.23, -0.24);
  const blossom = new THREE.Mesh(new THREE.DodecahedronGeometry(0.12, 0), blossomMat);
  blossom.position.set(0.32, 0.24, -0.62);
  g.add(bush1, bush2, blossom);

  return g;
}

export interface BuiltArchitectureResult {
  group: THREE.Group;
  height: number;
  spireCrown: THREE.Object3D | null;
  smokeOrigin: THREE.Vector3 | null;
  category: ArchitectureCategory;
  modelDef: BuildingModelDef;
}

function addRooftopFeature(
  group: THREE.Group,
  feature: BuildingModelDef['roofFeature'],
  topY: number,
  mats: {
    primary: THREE.Material;
    secondary: THREE.Material;
    glass: THREE.Material;
    accent: THREE.Material;
    gold: THREE.Material;
    owner: THREE.Material;
    neon: THREE.Material;
  },
  level: number
): { addedH: number; crown: THREE.Object3D | null; smoke: THREE.Vector3 | null } {
  if (feature === 'helipad' || feature === 'med_helipad') {
    const pad = new THREE.Mesh(
      new THREE.CylinderGeometry(0.42, 0.46, 0.07, 16),
      new THREE.MeshStandardMaterial({ color: feature === 'med_helipad' ? '#DC2626' : '#334155', roughness: 0.55 })
    );
    pad.position.y = topY + 0.035;
    const hRing = new THREE.Mesh(
      new THREE.RingGeometry(0.26, 0.34, 18),
      new THREE.MeshBasicMaterial({ color: feature === 'med_helipad' ? '#FFFFFF' : '#F5C84C', side: THREE.DoubleSide })
    );
    hRing.rotation.x = -Math.PI / 2;
    hRing.position.y = topY + 0.074;
    const hBar = new THREE.Mesh(
      new THREE.BoxGeometry(0.24, 0.015, 0.07),
      new THREE.MeshBasicMaterial({ color: '#FFFFFF' })
    );
    hBar.position.y = topY + 0.075;
    group.add(pad, hRing, hBar);
    return { addedH: 0.14, crown: null, smoke: null };
  }

  if (feature === 'solar_array') {
    const solarMat = new THREE.MeshStandardMaterial({ color: '#0EA5E9', metalness: 0.82, roughness: 0.18 });
    for (let i = -1; i <= 1; i++) {
      const panel = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.03, 0.64), solarMat);
      panel.position.set(i * 0.38, topY + 0.1, 0);
      panel.rotation.z = 0.24;
      group.add(panel);
    }
    return { addedH: 0.22, crown: null, smoke: null };
  }

  if (feature === 'glass_dome') {
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.48, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.55), mats.glass);
    dome.position.y = topY;
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.48, 0.04, 8, 20), mats.gold);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = topY + 0.02;
    group.add(dome, ring);
    return { addedH: 0.48, crown: null, smoke: null };
  }

  if (feature === 'sky_garden') {
    const lawn = new THREE.Mesh(
      new THREE.BoxGeometry(0.95, 0.06, 0.95),
      new THREE.MeshStandardMaterial({ color: '#15803D', roughness: 0.85 })
    );
    lawn.position.y = topY + 0.03;
    group.add(lawn);
    const treeMat = new THREE.MeshStandardMaterial({ color: '#22C55E', roughness: 0.8 });
    for (const [tx, tz] of [[-0.28, -0.25], [0.28, 0.24], [-0.25, 0.26]]) {
      const canopy = new THREE.Mesh(new THREE.DodecahedronGeometry(0.14, 0), treeMat);
      canopy.position.set(tx, topY + 0.18, tz);
      group.add(canopy);
    }
    return { addedH: 0.3, crown: null, smoke: null };
  }

  if (feature === 'pool_deck') {
    const deck = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.06, 0.82), mats.secondary);
    deck.position.y = topY + 0.03;
    const water = new THREE.Mesh(
      new THREE.BoxGeometry(0.76, 0.04, 0.46),
      new THREE.MeshStandardMaterial({ color: '#06B6D4', emissive: '#0891B2', emissiveIntensity: 0.4, roughness: 0.12 })
    );
    water.position.y = topY + 0.065;
    group.add(deck, water);
    return { addedH: 0.14, crown: null, smoke: null };
  }

  if (feature === 'smokestacks') {
    const stackH = 0.65 + level * 0.22;
    const sMat = new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.55, metalness: 0.45 });
    const s1 = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.15, stackH, 10), sMat);
    s1.position.set(-0.38, topY + stackH * 0.5, -0.3);
    const s2 = s1.clone();
    s2.position.x = -0.05;
    s2.scale.y = 0.8;
    const stripe = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.126, 0.14, 10), mats.owner);
    stripe.position.set(-0.38, topY + stackH - 0.18, -0.3);
    group.add(s1, s2, stripe);
    return { addedH: stackH, crown: null, smoke: new THREE.Vector3(-0.38, topY + stackH + 0.04, -0.3) };
  }

  if (feature === 'clock_spire') {
    const belfry = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.52, 0.5), mats.secondary);
    belfry.position.y = topY + 0.26;
    const spire = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.72, 4), mats.gold);
    spire.rotation.y = Math.PI / 4;
    spire.position.y = topY + 0.86;
    group.add(belfry, spire);
    return { addedH: 1.24, crown: null, smoke: null };
  }

  if (feature === 'observatory') {
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.26, 0.36, 12), mats.primary);
    neck.position.y = topY + 0.18;
    const pod = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.44, 0.28, 16), mats.glass);
    pod.position.y = topY + 0.46;
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.56, 0.04, 8, 22), mats.neon);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = topY + 0.46;
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.06, 0.65, 8), mats.gold);
    mast.position.y = topY + 0.9;
    group.add(neck, pod, ring, mast);
    return { addedH: 1.24, crown: ring, smoke: null };
  }

  if (feature === 'radar_mast') {
    const box = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.24, 0.42), mats.secondary);
    box.position.y = topY + 0.12;
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.055, 0.75, 8), mats.accent);
    mast.position.y = topY + 0.56;
    const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 8), mats.neon);
    beacon.position.y = topY + 0.96;
    group.add(box, mast, beacon);
    return { addedH: 1.05, crown: null, smoke: null };
  }

  if (feature === 'crown_spire' || level >= 5) {
    const crownGroup = new THREE.Group();
    crownGroup.position.y = topY + 0.24;
    const halo = new THREE.Mesh(new THREE.TorusGeometry(0.54, 0.055, 8, 24), mats.gold);
    halo.rotation.x = Math.PI / 2;
    crownGroup.add(halo);
    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.2, 0), mats.gold);
    gem.position.y = 0.92;
    crownGroup.add(gem);
    const spire = new THREE.Mesh(new THREE.ConeGeometry(0.16, 1.08, 8), mats.gold);
    spire.position.y = topY + 0.54;
    group.add(crownGroup, spire);
    return { addedH: 1.22, crown: crownGroup, smoke: null };
  }

  // Default engineering detail: rooftop HVAC & elevator machine penthouse
  const mech = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.22, 0.46), mats.secondary);
  mech.position.set(-0.14, topY + 0.11, -0.1);
  const hvac1 = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.16, 10), mats.primary);
  hvac1.position.set(0.32, topY + 0.08, 0.18);
  const hvac2 = hvac1.clone();
  hvac2.position.set(0.32, topY + 0.08, -0.18);
  group.add(mech, hvac1, hvac2);
  return { addedH: 0.25, crown: null, smoke: null };
}

export function createArchitecturalPropertyModel(
  tile: BoardTile,
  level: number,
  ownerColor: string,
  districtColor: string,
  isMortgaged: boolean,
  nightMode: boolean
): BuiltArchitectureResult {
  const category = getPropertyArchitectureCategory({ ...tile, developmentLevel: level });
  const modelId = tile.buildingModelId || getDefaultBuildingModelForTile(tile.index, tile.district, tile.purchasePrice);
  const modelDef = getBuildingModelById(modelId);
  const group = new THREE.Group();
  const tex = getSharedProceduralTextures();

  const pal = modelDef.palette;
  const matPrimary = new THREE.MeshStandardMaterial({
    color: isMortgaged ? '#475569' : pal.primary,
    map: tex.travertineMarble,
    roughness: 0.46,
    metalness: 0.24,
  });
  const matSecondary = new THREE.MeshStandardMaterial({
    color: isMortgaged ? '#64748B' : pal.secondary,
    map: tex.travertineMarble,
    roughness: 0.58,
    metalness: 0.14,
  });
  const matGlass = new THREE.MeshPhysicalMaterial({
    color: isMortgaged ? '#1E293B' : nightMode ? '#E2F1FF' : pal.glass,
    map: nightMode ? tex.glassFacadeNight : tex.glassFacadeDay,
    emissive: isMortgaged ? '#000000' : nightMode ? pal.nightGlow : pal.glass,
    emissiveIntensity: isMortgaged ? 0 : nightMode ? 0.65 : level >= 4 ? 0.16 : 0.08,
    roughness: 0.08,
    metalness: 0.88,
    clearcoat: 1.0,
    clearcoatRoughness: 0.06,
    envMapIntensity: 1.55,
  });
  const matAccent = new THREE.MeshStandardMaterial({
    color: isMortgaged ? '#64748B' : pal.accent,
    roughness: 0.3,
    metalness: 0.62,
  });
  const matOwner = new THREE.MeshStandardMaterial({
    color: isMortgaged ? '#991B1B' : ownerColor,
    roughness: 0.26,
    metalness: 0.65,
  });
  const matGold = new THREE.MeshStandardMaterial({
    color: '#F5C84C',
    emissive: '#B45309',
    emissiveIntensity: nightMode ? 0.55 : 0.16,
    metalness: 0.92,
    roughness: 0.16,
  });
  const matNeon = new THREE.MeshStandardMaterial({
    color: isMortgaged ? '#475569' : pal.accent,
    emissive: isMortgaged ? '#000000' : pal.accent,
    emissiveIntensity: isMortgaged ? 0 : nightMode ? 2.65 : 1.25,
    roughness: 0.15,
    metalness: 0.25,
  });
  const matOwnerNeon = new THREE.MeshStandardMaterial({
    color: isMortgaged ? '#991B1B' : ownerColor,
    emissive: isMortgaged ? '#7F1D1D' : ownerColor,
    emissiveIntensity: isMortgaged ? 0.35 : nightMode ? 2.4 : 1.05,
    roughness: 0.16,
    metalness: 0.3,
  });

  // Grounded Contact Ambient Occlusion Pad + Grand 2-Tier Travertine Marble Podium
  group.add(createBuildingContactAOPlane(2.56, 2.56, 0.014));
  const podiumBase = new THREE.Mesh(
    new THREE.BoxGeometry(2.18, 0.14, 2.18),
    new THREE.MeshStandardMaterial({ color: '#1E293B', map: tex.cobblestone, roughness: 0.72 })
  );
  podiumBase.position.y = 0.07;
  podiumBase.castShadow = true;
  podiumBase.receiveShadow = true;
  group.add(podiumBase);

  const podium = new THREE.Mesh(
    new THREE.BoxGeometry(2.04, 0.14, 2.04),
    new THREE.MeshStandardMaterial({ color: '#E8E1D3', map: tex.travertineMarble, roughness: 0.54 })
  );
  podium.position.y = 0.2;
  podium.castShadow = true;
  podium.receiveShadow = true;
  group.add(podium);

  const collar = new THREE.Mesh(new THREE.BoxGeometry(2.14, 0.085, 2.14), matOwnerNeon);
  collar.position.y = 0.285;
  group.add(collar);

  // Welcoming Neon-Framed Entrance Canopy on Front Facade (+Z)
  const canopyRoof = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.065, 0.38), matGold);
  canopyRoof.position.set(0, 0.62, 0.88);
  const canopyNeonLip = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.032, 0.4), matNeon);
  canopyNeonLip.position.set(0, 0.585, 0.89);
  const lobbyGlow = new THREE.Mesh(
    new THREE.BoxGeometry(0.68, 0.3, 0.12),
    new THREE.MeshStandardMaterial({
      color: '#FEF3C7',
      emissive: '#F59E0B',
      emissiveIntensity: nightMode ? 2.1 : 0.85,
      roughness: 0.18,
    })
  );
  lobbyGlow.position.set(0, 0.46, 0.74);
  group.add(canopyRoof, canopyNeonLip, lobbyGlow);

  // Ornamental Planter Trees & Glowing Neon Bollard Lamps on Corners
  const leafMat = new THREE.MeshPhysicalMaterial({
    color: '#22A45A',
    roughness: 0.75,
    metalness: 0.0,
    sheen: 0.48,
    sheenRoughness: 0.65,
    sheenColor: new THREE.Color('#d9f99d'),
  });
  const trunkMat = new THREE.MeshStandardMaterial({ color: '#78350F', roughness: 0.9 });
  const bulbMat = new THREE.MeshStandardMaterial({
    color: '#E0F2FE',
    emissive: '#22D3EE',
    emissiveIntensity: nightMode ? 2.6 : 1.1,
    roughness: 0.15,
  });
  for (const [lx, lz] of [[-0.88, 0.88], [0.88, -0.88]]) {
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.036, 0.16, 6), trunkMat);
    trunk.position.set(lx, 0.38, lz);
    const leaf = new THREE.Mesh(new THREE.DodecahedronGeometry(0.13, 1), leafMat);
    leaf.position.set(lx, 0.52, lz);
    group.add(trunk, leaf);
  }
  for (const lx of [-0.62, 0.62]) {
    const lampPost = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.024, 0.28, 6), matGold);
    lampPost.position.set(lx, 0.44, 0.94);
    const lampHead = new THREE.Mesh(new THREE.SphereGeometry(0.048, 6, 6), bulbMat);
    lampHead.position.set(lx, 0.6, 0.94);
    group.add(lampPost, lampHead);
  }

  let topY = 0.33;
  const lv = Math.max(1, Math.min(5, level));
  const hScale = 0.66 + lv * 0.44; // Dramatic visible architectural growth from Level 1 to Level 5
  const mass = modelDef.massing;
  let spireCrown: THREE.Object3D | null = null;
  let smokeOrigin: THREE.Vector3 | null = null;

  // Build authentic composite architectural geometry per massing archetype
  if (mass === 'twin_bridge' || mass === 'world_trade_apex') {
    const h = (mass === 'world_trade_apex' ? 1.95 : 1.55) * hScale;
    const tGeo = new THREE.BoxGeometry(0.62, h, 0.78);
    const tL = new THREE.Mesh(tGeo, matPrimary);
    tL.position.set(-0.46, topY + h / 2, 0);
    tL.castShadow = true;
    const tR = tL.clone();
    tR.position.x = 0.46;
    const gL = new THREE.Mesh(new THREE.BoxGeometry(0.66, h * 0.88, 0.56), matGlass);
    gL.position.set(-0.46, topY + h / 2, 0);
    const gR = gL.clone();
    gR.position.x = 0.46;
    const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.22, 0.44), matAccent);
    bridge.position.set(0, topY + h * 0.62, 0);
    const bridgeGlass = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.14, 0.48), matGlass);
    bridgeGlass.position.set(0, topY + h * 0.62, 0);
    group.add(tL, tR, gL, gR, bridge, bridgeGlass);
    if (mass === 'world_trade_apex') {
      const lobby = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.34, 1.1), matSecondary);
      lobby.position.set(0, topY + 0.17, 0);
      group.add(lobby);
    }
    topY += h;
  } else if (mass === 'twisted_helix') {
    const segs = 4 + lv * 2;
    const segH = 0.34;
    for (let s = 0; s < segs; s++) {
      const shrink = 1 - s * 0.045;
      const plate = new THREE.Mesh(new THREE.BoxGeometry(1.22 * shrink, segH * 0.82, 1.22 * shrink), s % 2 === 0 ? matGlass : matPrimary);
      plate.position.y = topY + s * segH + segH * 0.5;
      plate.rotation.y = s * 0.18;
      plate.castShadow = true;
      const slab = new THREE.Mesh(new THREE.BoxGeometry(1.28 * shrink, 0.055, 1.28 * shrink), matAccent);
      slab.position.y = topY + (s + 1) * segH;
      slab.rotation.y = s * 0.18;
      group.add(plate, slab);
    }
    topY += segs * segH + 0.08;
  } else if (mass === 'diamond_spire') {
    const h = 1.85 * hScale;
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.82, h * 0.68, 6), matPrimary);
    base.position.y = topY + h * 0.34;
    base.castShadow = true;
    const facets = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.84, h * 0.62, 6), matGlass);
    facets.position.y = topY + h * 0.34;
    const taper = new THREE.Mesh(new THREE.ConeGeometry(0.68, h * 0.45, 6), matGlass);
    taper.position.y = topY + h * 0.68 + h * 0.225;
    const rib = new THREE.Mesh(new THREE.TorusGeometry(0.7, 0.045, 6, 6), matNeon);
    rib.rotation.x = Math.PI / 2;
    rib.position.y = topY + h * 0.68;
    group.add(base, facets, taper, rib);
    topY += h * 1.12;
  } else if (mass === 'golden_crown' || mass === 'imperial_spire') {
    const h1 = 1.15 * hScale;
    const h2 = 0.68 * hScale;
    const tier1 = new THREE.Mesh(new THREE.BoxGeometry(1.42, h1, 1.42), matPrimary);
    tier1.position.y = topY + h1 / 2;
    tier1.castShadow = true;
    const g1 = new THREE.Mesh(new THREE.BoxGeometry(1.46, h1 * 0.86, 1.14), matGlass);
    g1.position.y = topY + h1 / 2;
    const g2 = new THREE.Mesh(new THREE.BoxGeometry(1.14, h1 * 0.86, 1.46), matGlass);
    g2.position.y = topY + h1 / 2;
    const belt = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.12, 1.52), matGold);
    belt.position.y = topY + h1;
    const tier2 = new THREE.Mesh(new THREE.BoxGeometry(0.96, h2, 0.96), matGlass);
    tier2.position.y = topY + h1 + h2 / 2;
    const tier2Frame = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.1, 1.02), matGold);
    tier2Frame.position.y = topY + h1 + h2;
    group.add(tier1, g1, g2, belt, tier2, tier2Frame);
    topY += h1 + h2 + 0.06;
  } else if (mass === 'classical_bank') {
    const h = 1.05 * hScale;
    const body = new THREE.Mesh(new THREE.BoxGeometry(1.52, h, 1.32), matSecondary);
    body.position.y = topY + h / 2;
    body.castShadow = true;
    group.add(body);
    // Classical Roman/Neoclassical front columns
    const colGeo = new THREE.CylinderGeometry(0.065, 0.075, h * 0.86, 8);
    for (let i = -2; i <= 2; i++) {
      const col = new THREE.Mesh(colGeo, matSecondary);
      col.position.set(i * 0.3, topY + h * 0.43, 0.72);
      group.add(col);
    }
    const pediment = new THREE.Mesh(new THREE.ConeGeometry(1.12, 0.42, 4), matAccent);
    pediment.rotation.y = Math.PI / 4;
    pediment.scale.set(1.05, 1, 0.85);
    pediment.position.y = topY + h + 0.21;
    group.add(pediment);
    topY += h + 0.42;
  } else if (mass === 'cantilever_tech') {
    const h1 = 0.7 * hScale;
    const h2 = 0.75 * hScale;
    const low = new THREE.Mesh(new THREE.BoxGeometry(1.1, h1, 1.15), matPrimary);
    low.position.set(-0.22, topY + h1 / 2, 0);
    const upper = new THREE.Mesh(new THREE.BoxGeometry(1.48, h2, 1.05), matGlass);
    upper.position.set(0.14, topY + h1 + h2 / 2, 0);
    upper.castShadow = true;
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(1.54, 0.1, 1.12), matNeon);
    stripe.position.set(0.14, topY + h1 + 0.04, 0);
    group.add(low, upper, stripe);
    topY += h1 + h2;
  } else if (mass === 'eco_terraces') {
    const tiers = 2 + Math.min(3, lv);
    let cy = topY;
    for (let t = 0; t < tiers; t++) {
      const w = 1.66 - t * 0.26;
      const th = 0.42;
      const box = new THREE.Mesh(new THREE.BoxGeometry(w, th, w), t % 2 === 0 ? matSecondary : matPrimary);
      box.position.y = cy + th / 2;
      box.castShadow = true;
      const glassBand = new THREE.Mesh(new THREE.BoxGeometry(w + 0.04, th * 0.56, w * 0.82), matGlass);
      glassBand.position.y = cy + th / 2;
      const greenRim = new THREE.Mesh(
        new THREE.BoxGeometry(w + 0.08, 0.07, w + 0.08),
        new THREE.MeshStandardMaterial({ color: '#16A34A', roughness: 0.85 })
      );
      greenRim.position.y = cy + th;
      group.add(box, glassBand, greenRim);
      cy += th + 0.04;
    }
    topY = cy;
  } else if (mass === 'mall_dome' || mass === 'arcade_vault') {
    const h = 0.72 * hScale;
    const hall = new THREE.Mesh(new THREE.BoxGeometry(1.76, h, 1.56), matPrimary);
    hall.position.y = topY + h / 2;
    hall.castShadow = true;
    const store = new THREE.Mesh(new THREE.BoxGeometry(1.8, h * 0.65, 1.24), matGlass);
    store.position.y = topY + h * 0.45;
    const sign = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.18, 0.1), matNeon);
    sign.position.set(0, topY + h - 0.12, 0.82);
    group.add(hall, store, sign);
    if (mass === 'arcade_vault') {
      const vault = new THREE.Mesh(new THREE.CylinderGeometry(0.54, 0.54, 1.54, 12, 1, false, 0, Math.PI), matGlass);
      vault.rotation.z = Math.PI / 2;
      vault.rotation.y = Math.PI / 2;
      vault.position.y = topY + h;
      group.add(vault);
      topY += h + 0.54;
    } else {
      topY += h;
    }
  } else if (mass === 'resort_courtyard' || mass === 'palace_wings') {
    const h = 0.82 * hScale;
    const backWing = new THREE.Mesh(new THREE.BoxGeometry(1.68, h, 0.66), matSecondary);
    backWing.position.set(0, topY + h / 2, -0.45);
    backWing.castShadow = true;
    const leftWing = new THREE.Mesh(new THREE.BoxGeometry(0.52, h * 0.82, 1.2), matPrimary);
    leftWing.position.set(-0.58, topY + h * 0.41, 0.16);
    const rightWing = leftWing.clone();
    rightWing.position.x = 0.58;
    const pool = new THREE.Mesh(
      new THREE.BoxGeometry(0.64, 0.06, 0.82),
      new THREE.MeshStandardMaterial({ color: '#06B6D4', emissive: nightMode ? '#0891B2' : '#000000', emissiveIntensity: 0.45, roughness: 0.12 })
    );
    pool.position.set(0, topY + 0.04, 0.25);
    const roofTrim = new THREE.Mesh(new THREE.BoxGeometry(1.74, 0.1, 0.72), matAccent);
    roofTrim.position.set(0, topY + h + 0.05, -0.45);
    group.add(backWing, leftWing, rightWing, pool, roofTrim);
    topY += h + 0.12;
  } else if (mass === 'townhouse_row') {
    const count = 3;
    const h = 0.68 * hScale;
    for (let i = 0; i < count; i++) {
      const tx = (i - 1) * 0.56;
      const house = new THREE.Mesh(new THREE.BoxGeometry(0.5, h, 1.12), i % 2 === 0 ? matSecondary : matPrimary);
      house.position.set(tx, topY + h / 2, 0);
      house.castShadow = true;
      const gable = new THREE.Mesh(new THREE.ConeGeometry(0.42, 0.38, 4), matAccent);
      gable.rotation.y = Math.PI / 4;
      gable.position.set(tx, topY + h + 0.19, 0);
      group.add(house, gable);
    }
    topY += h + 0.38;
  } else if (mass === 'villa_pool') {
    const h = 0.56 * hScale;
    const villa = new THREE.Mesh(new THREE.BoxGeometry(1.26, h, 0.96), matSecondary);
    villa.position.set(-0.18, topY + h / 2, -0.18);
    villa.castShadow = true;
    const glass = new THREE.Mesh(new THREE.BoxGeometry(1.3, h * 0.62, 0.54), matGlass);
    glass.position.set(-0.18, topY + h / 2, -0.18);
    const roof = new THREE.Mesh(new THREE.BoxGeometry(1.44, 0.09, 1.12), matAccent);
    roof.position.set(-0.18, topY + h + 0.05, -0.18);
    const pool = new THREE.Mesh(
      new THREE.BoxGeometry(1.2, 0.05, 0.52),
      new THREE.MeshStandardMaterial({ color: '#38BDF8', roughness: 0.12, metalness: 0.4 })
    );
    pool.position.set(0.12, topY + 0.03, 0.56);
    group.add(villa, glass, roof, pool);
    topY += h + 0.14;
  } else if (mass === 'factory_sawtooth' || mass === 'warehouse_bays' || mass === 'gigafactory') {
    const h = 0.58 * hScale;
    const hall = new THREE.Mesh(new THREE.BoxGeometry(1.76, h, 1.48), matPrimary);
    hall.position.y = topY + h / 2;
    hall.castShadow = true;
    group.add(hall);
    if (mass === 'factory_sawtooth') {
      for (let i = -1; i <= 1; i++) {
        const ridge = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.22, 1.4), matAccent);
        ridge.position.set(i * 0.54, topY + h + 0.1, 0);
        ridge.rotation.z = 0.28;
        group.add(ridge);
      }
      topY += h + 0.22;
    } else {
      // Loading docks
      for (let d = -1; d <= 1; d++) {
        const bay = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.34, 0.08), matSecondary);
        bay.position.set(d * 0.52, topY + 0.17, 0.76);
        group.add(bay);
      }
      topY += h;
    }
  } else if (mass === 'solar_station') {
    const ctrl = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.58 * hScale, 0.86), matPrimary);
    ctrl.position.set(-0.42, topY + 0.29 * hScale, -0.35);
    const glass = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.3, 0.52), matGlass);
    glass.position.set(-0.42, topY + 0.34 * hScale, -0.35);
    group.add(ctrl, glass);
    const panelMat = new THREE.MeshStandardMaterial({ color: '#0284C7', metalness: 0.85, roughness: 0.18 });
    for (let r = 0; r < 2; r++) {
      for (let c = 0; c < 3; c++) {
        const p = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.04, 0.54), panelMat);
        p.position.set(-0.48 + c * 0.5, topY + 0.18, 0.12 + r * 0.54);
        p.rotation.x = 0.32;
        group.add(p);
      }
    }
    topY += 0.58 * hScale;
  } else if (mass === 'port_terminal') {
    const craneMat = new THREE.MeshStandardMaterial({ color: '#F59E0B', roughness: 0.4, metalness: 0.6 });
    const leg1 = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.35, 0.1), craneMat);
    leg1.position.set(-0.64, topY + 0.67, -0.4);
    const leg2 = leg1.clone();
    leg2.position.x = 0.64;
    const beam = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.12, 0.14), craneMat);
    beam.position.set(0, topY + 1.36, -0.4);
    group.add(leg1, leg2, beam);
    const cColors = ['#EF4444', '#3B82F6', '#22C55E', '#F97316'];
    for (let i = 0; i < 4; i++) {
      const box = new THREE.Mesh(
        new THREE.BoxGeometry(0.56, 0.26, 0.32),
        new THREE.MeshStandardMaterial({ color: cColors[i], roughness: 0.6 })
      );
      box.position.set(-0.32 + (i % 2) * 0.64, topY + 0.13 + Math.floor(i / 2) * 0.27, 0.32);
      group.add(box);
    }
    topY += 1.44;
  } else if (mass === 'hospital_cross') {
    const h = 1.15 * hScale;
    const armA = new THREE.Mesh(new THREE.BoxGeometry(1.62, h, 0.66), matPrimary);
    armA.position.y = topY + h / 2;
    armA.castShadow = true;
    const armB = new THREE.Mesh(new THREE.BoxGeometry(0.66, h, 1.62), matPrimary);
    armB.position.y = topY + h / 2;
    const gBand = new THREE.Mesh(new THREE.BoxGeometry(1.66, h * 0.68, 0.42), matGlass);
    gBand.position.y = topY + h / 2;
    const crossH = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.12, 0.08), matAccent);
    crossH.position.set(0, topY + h * 0.72, 0.84);
    const crossV = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.42, 0.08), matAccent);
    crossV.position.set(0, topY + h * 0.72, 0.84);
    group.add(armA, armB, gBand, crossH, crossV);
    topY += h;
  } else if (mass === 'biotech_cylinders') {
    const h = 1.1 * hScale;
    const c1 = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.52, h, 16), matPrimary);
    c1.position.set(-0.38, topY + h / 2, 0);
    c1.castShadow = true;
    const c2 = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.46, h * 0.82, 16), matGlass);
    c2.position.set(0.4, topY + h * 0.41, 0.12);
    const link = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.24, 0.32), matAccent);
    link.position.set(0, topY + h * 0.55, 0.05);
    group.add(c1, c2, link);
    topY += h;
  } else if (mass === 'library_rotunda') {
    const h = 0.88 * hScale;
    const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.76, 0.82, h, 20), matSecondary);
    drum.position.y = topY + h / 2;
    drum.castShadow = true;
    const win = new THREE.Mesh(new THREE.CylinderGeometry(0.78, 0.8, h * 0.52, 20), matGlass);
    win.position.y = topY + h / 2;
    group.add(drum, win);
    topY += h;
  } else if (mass === 'stadium_bowl') {
    const h = 0.62 * hScale;
    const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.92, 0.72, h, 20), matSecondary);
    bowl.position.y = topY + h / 2;
    bowl.castShadow = true;
    const field = new THREE.Mesh(
      new THREE.CylinderGeometry(0.64, 0.64, 0.06, 18),
      new THREE.MeshStandardMaterial({ color: '#16A34A', roughness: 0.85 })
    );
    field.position.y = topY + h + 0.01;
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.86, 0.09, 8, 24), matNeon);
    rim.rotation.x = Math.PI / 2;
    rim.position.y = topY + h + 0.05;
    group.add(bowl, field, rim);
    topY += h + 0.14;
  } else if (mass === 'opera_shells') {
    const base = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.28, 1.44), matSecondary);
    base.position.y = topY + 0.14;
    group.add(base);
    for (let i = -1; i <= 1; i++) {
      const shell = new THREE.Mesh(new THREE.SphereGeometry(0.52 - Math.abs(i) * 0.08, 14, 10, 0, Math.PI, 0, Math.PI * 0.72), matPrimary);
      shell.scale.set(0.9, 1.45, 0.68);
      shell.position.set(i * 0.44, topY + 0.24, 0);
      shell.castShadow = true;
      group.add(shell);
    }
    topY += 0.28 + 0.78;
  } else if (mass === 'cinema_marquee') {
    const h = 0.85 * hScale;
    const box = new THREE.Mesh(new THREE.BoxGeometry(1.62, h, 1.38), matPrimary);
    box.position.y = topY + h / 2;
    box.castShadow = true;
    const screen = new THREE.Mesh(new THREE.BoxGeometry(1.32, h * 0.56, 0.1), matNeon);
    screen.position.set(0, topY + h * 0.56, 0.72);
    const canopy = new THREE.Mesh(new THREE.BoxGeometry(1.44, 0.14, 0.36), matGold);
    canopy.position.set(0, topY + 0.32, 0.84);
    group.add(box, screen, canopy);
    topY += h;
  } else if (mass === 'university_quad') {
    const h = 0.76 * hScale;
    const wingF = new THREE.Mesh(new THREE.BoxGeometry(1.62, h, 0.44), matPrimary);
    wingF.position.set(0, topY + h / 2, -0.52);
    const wingL = new THREE.Mesh(new THREE.BoxGeometry(0.44, h * 0.88, 1.24), matPrimary);
    wingL.position.set(-0.58, topY + h * 0.44, 0.08);
    const wingR = wingL.clone();
    wingR.position.x = 0.58;
    const lawn = new THREE.Mesh(
      new THREE.BoxGeometry(0.72, 0.04, 0.82),
      new THREE.MeshStandardMaterial({ color: '#22C55E', roughness: 0.85 })
    );
    lawn.position.set(0, topY + 0.02, 0.16);
    group.add(wingF, wingL, wingR, lawn);
    topY += h;
  } else {
    // Curtain Tower, Stepped HQ, Atrium Plaza, Boutique Glass, Hotel Slab, Condo Balconies, Penthouse Crown
    const h = 1.22 * hScale;
    const w = mass === 'hotel_slab' ? 1.48 : mass === 'department_block' ? 1.62 : 1.28;
    const d = mass === 'hotel_slab' ? 0.92 : 1.28;
    const core = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), matPrimary);
    core.position.y = topY + h / 2;
    core.castShadow = true;
    group.add(core);

    const glassA = new THREE.Mesh(new THREE.BoxGeometry(w + 0.06, h * 0.86, d * 0.8), matGlass);
    glassA.position.y = topY + h / 2;
    const glassB = new THREE.Mesh(new THREE.BoxGeometry(w * 0.8, h * 0.86, d + 0.06), matGlass);
    glassB.position.y = topY + h / 2;
    group.add(glassA, glassB);

    if (mass === 'condo_balconies' || mass === 'penthouse_crown') {
      const floorBands = Math.min(6, lv + 1);
      for (let f = 1; f <= floorBands; f++) {
        const bal = new THREE.Mesh(new THREE.BoxGeometry(w + 0.14, 0.06, d + 0.14), matSecondary);
        bal.position.y = topY + (h / (floorBands + 1)) * f;
        group.add(bal);
      }
    }
    if (mass === 'stepped_hq' || mass === 'penthouse_crown') {
      const setbackH = 0.52 * hScale;
      const setback = new THREE.Mesh(new THREE.BoxGeometry(w * 0.68, setbackH, d * 0.68), matGlass);
      setback.position.y = topY + h + setbackH / 2;
      const trim = new THREE.Mesh(new THREE.BoxGeometry(w * 0.74, 0.09, d * 0.74), matAccent);
      trim.position.y = topY + h + setbackH;
      group.add(setback, trim);
      topY += setbackH + 0.06;
    } else {
      const fin = new THREE.Mesh(new THREE.BoxGeometry(w + 0.12, 0.1, d + 0.12), matAccent);
      fin.position.y = topY + h;
      group.add(fin);
    }
    topY += h + 0.05;
  }

  // Add distinct rooftop engineering / architectural feature
  const roofRes = addRooftopFeature(
    group,
    lv >= 5 ? 'crown_spire' : modelDef.roofFeature,
    topY,
    {
      primary: matPrimary,
      secondary: matSecondary,
      glass: matGlass,
      accent: matAccent,
      gold: matGold,
      owner: matOwner,
      neon: matNeon,
    },
    lv
  );
  topY += roofRes.addedH;
  if (roofRes.crown) spireCrown = roofRes.crown;
  if (roofRes.smoke) smokeOrigin = roofRes.smoke;

  // Architectural Neon Edge Ribbons & Rooftop Neon Crown Strip (scales up with building level!)
  if (!isMortgaged) {
    const bodySpanH = Math.max(0.45, topY - 0.52);
    const edgeStripGeo = new THREE.BoxGeometry(0.048, bodySpanH, 0.048);
    for (const [nx, nz] of [[-0.78, 0.78], [0.78, 0.78], [-0.78, -0.78], [0.78, -0.78]]) {
      const blade = new THREE.Mesh(edgeStripGeo, matNeon);
      blade.position.set(nx, 0.36 + bodySpanH / 2, nz);
      group.add(blade);
    }
    if (lv >= 2) {
      const crownRibbon = new THREE.Mesh(new THREE.TorusGeometry(0.72, 0.034, 6, 20), matNeon);
      crownRibbon.rotation.x = Math.PI / 2;
      crownRibbon.position.y = Math.max(0.85, topY - 0.16);
      group.add(crownRibbon);
    }
  }

  // Ownership corner flag/pillar indicator with glowing neon beacon
  const flagPole = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.72, 6), matGold);
  flagPole.position.set(0.86, 0.58, 0.86);
  const flagBanner = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.2, 0.045), matOwnerNeon);
  flagBanner.position.set(0.72, 0.82, 0.86);
  group.add(flagPole, flagBanner);

  // Glowing Neon District Trim Bar on Front Podium
  const distBar = new THREE.Mesh(
    new THREE.BoxGeometry(1.36, 0.068, 0.09),
    new THREE.MeshStandardMaterial({
      color: districtColor,
      emissive: districtColor,
      emissiveIntensity: nightMode ? 2.4 : 1.15,
      roughness: 0.2,
    })
  );
  distBar.position.set(0, 0.25, 1.04);
  group.add(distBar);

  return { group, height: topY, spireCrown, smokeOrigin, category, modelDef };
}
