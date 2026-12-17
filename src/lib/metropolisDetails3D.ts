import * as THREE from 'three';

/**
 * Shared architectural, structural engineering, urban forest landscaping,
 * and animated sky-traffic aircraft modules for the 3D Real Estate Metropolis.
 */

// ---------------------------------------------------------------------------
// 1. STRUCTURAL BEAM HELPER
// ---------------------------------------------------------------------------

const _upAxis = new THREE.Vector3(0, 1, 0);
const _beamDir = new THREE.Vector3();
const _beamMid = new THREE.Vector3();

export function createStructuralBeam(
  a: THREE.Vector3,
  b: THREE.Vector3,
  thickness: number,
  mat: THREE.Material
): THREE.Mesh {
  _beamDir.subVectors(b, a);
  const len = _beamDir.length();
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(thickness, Math.max(0.01, len), thickness), mat);
  _beamMid.addVectors(a, b).multiplyScalar(0.5);
  mesh.position.copy(_beamMid);
  if (len > 0.0001) {
    mesh.quaternion.setFromUnitVectors(_upAxis, _beamDir.normalize());
  }
  return mesh;
}

// ---------------------------------------------------------------------------
// 2. ARCHITECTURAL & STRUCTURAL ENGINEERING DETAILS FOR SKYSCRAPERS
// ---------------------------------------------------------------------------

export interface SkyscraperEngineeringOptions {
  x: number;
  baseY: number;
  z: number;
  w: number;
  h: number;
  d: number;
  steelMat: THREE.Material;
  darkMetalMat: THREE.Material;
  neonMat: THREE.Material;
  beaconMat: THREE.MeshStandardMaterial;
  diagrid?: boolean;
  helipad?: boolean;
  spireHeight?: number;
  mullions?: boolean;
}

export function addSkyscraperEngineeringDetails(
  parent: THREE.Object3D,
  opts: SkyscraperEngineeringOptions
): void {
  const {
    x,
    baseY,
    z,
    w,
    h,
    d,
    steelMat,
    darkMetalMat,
    neonMat,
    beaconMat,
    diagrid = true,
    helipad = false,
    spireHeight = 0,
    mullions = true,
  } = opts;

  const group = new THREE.Group();
  group.position.set(x, baseY, z);

  // Horizontal structural mechanical transfer floors & spandrel ledges
  const floorBands = Math.max(2, Math.floor(h / 3.4));
  for (let i = 1; i <= floorBands; i++) {
    const fy = (i / (floorBands + 0.35)) * h;
    const isMechFloor = i === Math.ceil(floorBands * 0.65);
    const bandH = isMechFloor ? 0.34 : 0.14;
    const band = new THREE.Mesh(
      new THREE.BoxGeometry(w + 0.16, bandH, d + 0.16),
      isMechFloor ? darkMetalMat : steelMat
    );
    band.position.y = fy;
    group.add(band);

    if (isMechFloor) {
      // Vivid neon architectural light belt wrapping the mechanical transfer floor
      const belt = new THREE.Mesh(new THREE.BoxGeometry(w + 0.24, 0.09, d + 0.24), neonMat);
      belt.position.y = fy + 0.12;
      group.add(belt);
    }
  }

  // Curtain-wall vertical aluminum/steel mullions on all 4 facades
  if (mullions) {
    const mullionStep = 0.85;
    const countX = Math.max(2, Math.floor(w / mullionStep));
    for (let ix = 1; ix < countX; ix++) {
      const mx = -w / 2 + (ix / countX) * w;
      const mFront = new THREE.Mesh(new THREE.BoxGeometry(0.06, h, 0.07), steelMat);
      mFront.position.set(mx, h / 2, d / 2 + 0.02);
      const mBack = new THREE.Mesh(new THREE.BoxGeometry(0.06, h, 0.07), steelMat);
      mBack.position.set(mx, h / 2, -d / 2 - 0.02);
      group.add(mFront, mBack);
    }
    const countZ = Math.max(2, Math.floor(d / mullionStep));
    for (let iz = 1; iz < countZ; iz++) {
      const mz = -d / 2 + (iz / countZ) * d;
      const mRight = new THREE.Mesh(new THREE.BoxGeometry(0.07, h, 0.06), steelMat);
      mRight.position.set(w / 2 + 0.02, h / 2, mz);
      const mLeft = new THREE.Mesh(new THREE.BoxGeometry(0.07, h, 0.06), steelMat);
      mLeft.position.set(-w / 2 - 0.02, h / 2, mz);
      group.add(mRight, mLeft);
    }
  }

  // External Structural Steel Diagrid X-Bracing Exoskeleton on front & side bays
  if (diagrid && h >= 5.5) {
    const tiers = Math.min(4, Math.max(2, Math.floor(h / 3.2)));
    const tierH = h / tiers;
    const hw = w / 2 + 0.06;
    const hd = d / 2 + 0.06;
    const p1 = new THREE.Vector3();
    const p2 = new THREE.Vector3();
    for (let t = 0; t < tiers; t++) {
      const y0 = t * tierH + 0.15;
      const y1 = (t + 1) * tierH - 0.1;
      // Front (+Z) & Back (-Z) X-braces
      for (const sz of [hd, -hd]) {
        p1.set(-hw + 0.08, y0, sz);
        p2.set(hw - 0.08, y1, sz);
        group.add(createStructuralBeam(p1, p2, 0.075, steelMat));
        p1.set(hw - 0.08, y0, sz);
        p2.set(-hw + 0.08, y1, sz);
        group.add(createStructuralBeam(p1, p2, 0.075, steelMat));
      }
      // Left (-X) & Right (+X) X-braces
      for (const sx of [hw, -hw]) {
        p1.set(sx, y0, -hd + 0.08);
        p2.set(sx, y1, hd - 0.08);
        group.add(createStructuralBeam(p1, p2, 0.075, steelMat));
        p1.set(sx, y0, hd - 0.08);
        p2.set(sx, y1, -hd + 0.08);
        group.add(createStructuralBeam(p1, p2, 0.075, steelMat));
      }
    }
  }

  // Rooftop Parapet Coping + HVAC Mechanical Penthouse & Cooling Fans
  const parapetH = 0.24;
  const parapetT = 0.14;
  const pN = new THREE.Mesh(new THREE.BoxGeometry(w + 0.08, parapetH, parapetT), steelMat);
  pN.position.set(0, h + parapetH / 2, -d / 2);
  const pS = new THREE.Mesh(new THREE.BoxGeometry(w + 0.08, parapetH, parapetT), steelMat);
  pS.position.set(0, h + parapetH / 2, d / 2);
  const pE = new THREE.Mesh(new THREE.BoxGeometry(parapetT, parapetH, d), steelMat);
  pE.position.set(w / 2, h + parapetH / 2, 0);
  const pW = new THREE.Mesh(new THREE.BoxGeometry(parapetT, parapetH, d), steelMat);
  pW.position.set(-w / 2, h + parapetH / 2, 0);
  group.add(pN, pS, pE, pW);

  if (helipad) {
    // Illuminated Rooftop Helipad with H Marking & Concentric Perimeter LED Ring
    const padRadius = Math.min(w, d) * 0.41;
    const padDeck = new THREE.Mesh(
      new THREE.CylinderGeometry(padRadius, padRadius * 1.04, 0.16, 24),
      darkMetalMat
    );
    padDeck.position.y = h + 0.18;
    const padRing = new THREE.Mesh(new THREE.TorusGeometry(padRadius * 0.9, 0.06, 8, 28), neonMat);
    padRing.rotation.x = Math.PI / 2;
    padRing.position.y = h + 0.28;
    const hLen = padRadius * 0.92;
    const hThick = Math.max(0.1, padRadius * 0.16);
    const hBarL = new THREE.Mesh(new THREE.BoxGeometry(hThick, 0.05, hLen), neonMat);
    hBarL.position.set(-padRadius * 0.28, h + 0.28, 0);
    const hBarR = new THREE.Mesh(new THREE.BoxGeometry(hThick, 0.05, hLen), neonMat);
    hBarR.position.set(padRadius * 0.28, h + 0.28, 0);
    const hBarMid = new THREE.Mesh(new THREE.BoxGeometry(padRadius * 0.56, 0.05, hThick), neonMat);
    hBarMid.position.set(0, h + 0.28, 0);
    group.add(padDeck, padRing, hBarL, hBarR, hBarMid);
  } else {
    // Mechanical HVAC Penthouse & Twin Chiller Cooling Units
    const hvacW = w * 0.48;
    const hvacD = d * 0.42;
    const hvacH = 0.62;
    const hvacBox = new THREE.Mesh(new THREE.BoxGeometry(hvacW, hvacH, hvacD), darkMetalMat);
    hvacBox.position.set(-w * 0.12, h + hvacH / 2, -d * 0.1);
    group.add(hvacBox);

    for (const fx of [-hvacW * 0.22, hvacW * 0.22]) {
      const fanHousing = new THREE.Mesh(
        new THREE.CylinderGeometry(0.24, 0.28, 0.22, 10),
        steelMat
      );
      fanHousing.position.set(-w * 0.12 + fx, h + hvacH + 0.11, -d * 0.1);
      group.add(fanHousing);
    }
  }

  // Structural Truss Telecom Mast with Aviation Obstruction Warning Beacon
  if (spireHeight > 0.5) {
    const mastBaseY = h + (helipad ? 0.26 : 0.62);
    const mastX = helipad ? w * 0.36 : w * 0.18;
    const mastZ = helipad ? -d * 0.36 : d * 0.14;
    const mastCore = new THREE.Mesh(
      new THREE.CylinderGeometry(0.04, 0.14, spireHeight, 6),
      steelMat
    );
    mastCore.position.set(mastX, mastBaseY + spireHeight / 2, mastZ);
    group.add(mastCore);

    // 3 Lattice Dish Rings along the mast
    for (let ri = 0; ri < 3; ri++) {
      const ry = mastBaseY + spireHeight * (0.28 + ri * 0.24);
      const rad = 0.24 - ri * 0.045;
      const collar = new THREE.Mesh(new THREE.TorusGeometry(rad, 0.032, 6, 12), neonMat);
      collar.rotation.x = Math.PI / 2;
      collar.position.set(mastX, ry, mastZ);
      group.add(collar);
    }

    // Blinking Red Aviation Obstruction Beacon at the tip
    const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 8), beaconMat);
    beacon.position.set(mastX, mastBaseY + spireHeight + 0.12, mastZ);
    group.add(beacon);
  }

  parent.add(group);
}

/**
 * Adds a structural steel Warren-truss framework & bottom girder bracing to a skybridge.
 */
export function addSkybridgeTruss(
  parent: THREE.Object3D,
  center: THREE.Vector3,
  spanX: number,
  height: number,
  depthZ: number,
  steelMat: THREE.Material,
  neonMat: THREE.Material
): void {
  const g = new THREE.Group();
  g.position.copy(center);

  const bays = 6;
  const bayW = spanX / bays;
  const halfX = spanX / 2;
  const halfY = height / 2;
  const halfZ = depthZ / 2 + 0.06;

  // Top & Bottom Longitudinal Steel Chord Girders
  for (const sz of [-halfZ, halfZ]) {
    const topChord = new THREE.Mesh(new THREE.BoxGeometry(spanX, 0.1, 0.1), steelMat);
    topChord.position.set(0, halfY + 0.05, sz);
    const botChord = new THREE.Mesh(new THREE.BoxGeometry(spanX, 0.12, 0.12), steelMat);
    botChord.position.set(0, -halfY - 0.08, sz);
    const neonRail = new THREE.Mesh(new THREE.BoxGeometry(spanX + 0.06, 0.07, 0.07), neonMat);
    neonRail.position.set(0, -halfY - 0.16, sz);
    g.add(topChord, botChord, neonRail);

    // Warren-Truss Diagonals + Vertical Stiffeners
    const a = new THREE.Vector3();
    const b = new THREE.Vector3();
    for (let i = 0; i < bays; i++) {
      const x0 = -halfX + i * bayW;
      const x1 = x0 + bayW;
      if (i % 2 === 0) {
        a.set(x0, -halfY - 0.04, sz);
        b.set(x1, halfY + 0.04, sz);
      } else {
        a.set(x0, halfY + 0.04, sz);
        b.set(x1, -halfY - 0.04, sz);
      }
      g.add(createStructuralBeam(a, b, 0.065, steelMat));

      const post = new THREE.Mesh(new THREE.BoxGeometry(0.06, height + 0.12, 0.06), steelMat);
      post.position.set(x0, 0, sz);
      g.add(post);
    }
  }

  // Under-deck transverse steel cross-beams
  for (let i = 0; i <= bays; i++) {
    const bx = -halfX + i * bayW;
    const crossBeam = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.12, depthZ + 0.24), steelMat);
    crossBeam.position.set(bx, -halfY - 0.12, 0);
    g.add(crossBeam);
  }

  parent.add(g);
}

/**
 * Adds authentic civil/structural steel truss girders & reinforced concrete pier caps
 * underneath a waterfront/canal bridge.
 */
export function addBridgeEngineeringSubstructure(
  parent: THREE.Object3D,
  centerX: number,
  centerZ: number,
  rotY: number,
  span: number,
  deckWidth: number,
  deckY: number,
  steelMat: THREE.Material,
  concreteMat: THREE.Material,
  neonMat: THREE.Material
): void {
  const g = new THREE.Group();
  g.position.set(centerX, 0, centerZ);
  g.rotation.y = rotY;

  // Under-deck Twin Steel Box Girders + Neon Under-Arch Lighting
  for (const gx of [-deckWidth * 0.36, deckWidth * 0.36]) {
    const girder = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.38, span - 0.5), steelMat);
    girder.position.set(gx, deckY - 0.34, 0);
    const underLed = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.08, span - 0.8), neonMat);
    underLed.position.set(gx, deckY - 0.56, 0);
    g.add(girder, underLed);
  }

  // Transverse Steel Cross-Bracing Beams & Reinforced Concrete Bridge Piers
  const pierOffsets = [-span * 0.32, span * 0.32];
  for (const pz of pierOffsets) {
    // Hammerhead concrete pier cap
    const pierCap = new THREE.Mesh(new THREE.BoxGeometry(deckWidth + 0.6, 0.42, 0.72), concreteMat);
    pierCap.position.set(0, deckY - 0.66, pz);
    g.add(pierCap);

    // Twin cylindrical concrete caisson piers down into canal bed
    for (const px of [-deckWidth * 0.32, deckWidth * 0.32]) {
      const column = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.4, 2.2, 10), concreteMat);
      column.position.set(px, deckY - 1.8, pz);
      g.add(column);
    }
  }

  // Under-deck diagonal steel sway bracing
  const pA = new THREE.Vector3();
  const pB = new THREE.Vector3();
  const bays = 4;
  const bayLen = (span - 1.2) / bays;
  for (let i = 0; i < bays; i++) {
    const z0 = -(span - 1.2) / 2 + i * bayLen;
    const z1 = z0 + bayLen;
    pA.set(-deckWidth * 0.35, deckY - 0.44, z0);
    pB.set(deckWidth * 0.35, deckY - 0.44, z1);
    g.add(createStructuralBeam(pA, pB, 0.09, steelMat));
    pA.set(deckWidth * 0.35, deckY - 0.44, z0);
    pB.set(-deckWidth * 0.35, deckY - 0.44, z1);
    g.add(createStructuralBeam(pA, pB, 0.09, steelMat));
  }

  parent.add(g);
}

/**
 * Adds clean-tech industrial structural engineering details: pipe racks, overhead gantry truss,
 * cooling exhaust chimneys, and circular catwalk rings.
 */
export function addIndustrialEngineeringDetails(
  parent: THREE.Object3D,
  steelMat: THREE.Material,
  chromePipeMat: THREE.Material,
  neonCyan: THREE.Material,
  neonEmerald: THREE.Material,
  beaconMat: THREE.Material
): void {
  // Overhead Structural Steel Gantry Frame spanning across the industrial pad
  for (const gz of [-1.85, 1.85]) {
    for (const gx of [-2.35, 2.35]) {
      const col = new THREE.Mesh(new THREE.BoxGeometry(0.16, 3.6, 0.16), steelMat);
      col.position.set(gx, 1.8, gz);
      parent.add(col);
    }
    const beam = new THREE.Mesh(new THREE.BoxGeometry(4.9, 0.18, 0.18), steelMat);
    beam.position.set(0, 3.55, gz);
    parent.add(beam);
  }
  // Longitudinal crane rail + glowing cyan safety bar
  const craneRail = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.2, 3.9), steelMat);
  craneRail.position.set(1.25, 3.65, 0);
  const craneLight = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 3.8), neonCyan);
  craneLight.position.set(1.25, 3.78, 0);
  parent.add(craneRail, craneLight);

  // Twin Elevated Stainless Process Pipe Racks connecting silos to main hall
  for (const py of [2.75, 3.05]) {
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 3.1, 8), chromePipeMat);
    pipe.rotation.z = Math.PI / 2;
    pipe.position.set(0.3, py, 0);
    parent.add(pipe);
  }

  // Tall Clean-Tech Exhaust Chimney with Catwalk Rings & Aviation Warning Light
  const chimney = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.38, 5.4, 12), steelMat);
  chimney.position.set(1.75, 2.7, -1.65);
  const ring1 = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.05, 6, 14), neonEmerald);
  ring1.rotation.x = Math.PI / 2;
  ring1.position.set(1.75, 4.1, -1.65);
  const ring2 = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.05, 6, 14), neonCyan);
  ring2.rotation.x = Math.PI / 2;
  ring2.position.set(1.75, 5.05, -1.65);
  const tipBeacon = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 8), beaconMat);
  tipBeacon.position.set(1.75, 5.52, -1.65);
  parent.add(chimney, ring1, ring2, tipBeacon);
}

// ---------------------------------------------------------------------------
// 3. DETAILED 3D FLYING AIRCRAFT FLEET (Commercial Airliners & Executive Jet)
// ---------------------------------------------------------------------------

export interface AircraftUnit {
  root: THREE.Group;
  strobeMats: THREE.MeshBasicMaterial[];
  cabinMat: THREE.MeshStandardMaterial;
  landingBeamMat: THREE.MeshBasicMaterial;
  contrailMat: THREE.MeshBasicMaterial;
  pathType: 'crossA' | 'crossB' | 'orbit';
  altitude: number;
  speed: number;
  phase: number;
  prevPos: THREE.Vector3;
  prevYaw: number;
}

export interface AircraftFleetController {
  group: THREE.Group;
  units: AircraftUnit[];
  update: (dt: number, elapsed: number, isNight: boolean, isSunset: boolean) => void;
}

function buildDetailedAircraftMesh(
  fuselageHex: number,
  accentHex: number,
  scale: number
): {
  root: THREE.Group;
  strobeMats: THREE.MeshBasicMaterial[];
  cabinMat: THREE.MeshStandardMaterial;
  landingBeamMat: THREE.MeshBasicMaterial;
  contrailMat: THREE.MeshBasicMaterial;
} {
  const root = new THREE.Group();
  root.scale.setScalar(scale);

  const bodyMat = new THREE.MeshPhysicalMaterial({
    color: fuselageHex,
    roughness: 0.24,
    metalness: 0.48,
    clearcoat: 0.85,
  });
  const bellyMat = new THREE.MeshStandardMaterial({
    color: 0x94a3b8,
    roughness: 0.34,
    metalness: 0.62,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: accentHex,
    emissive: accentHex,
    emissiveIntensity: 0.55,
    roughness: 0.26,
    metalness: 0.42,
  });
  const cockpitMat = new THREE.MeshPhysicalMaterial({
    color: 0x091326,
    emissive: 0x38bdf8,
    emissiveIntensity: 0.7,
    roughness: 0.08,
    metalness: 0.9,
    clearcoat: 1.0,
  });
  const cabinMat = new THREE.MeshStandardMaterial({
    color: 0xfef3c7,
    emissive: 0xffd166,
    emissiveIntensity: 2.2,
    roughness: 0.15,
  });
  const engineMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    roughness: 0.32,
    metalness: 0.78,
  });
  const turbineGlowMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });

  // Main cylindrical fuselage (pointing along +Z)
  const fuselage = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.28, 3.5, 14), bodyMat);
  fuselage.rotation.x = Math.PI / 2;
  root.add(fuselage);

  // Aerodynamic nose cone (+Z front)
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.32, 1.05, 14), bodyMat);
  nose.rotation.x = Math.PI / 2;
  nose.position.z = 2.26;
  root.add(nose);

  // Tapered tail cone (-Z rear)
  const tailCone = new THREE.Mesh(new THREE.ConeGeometry(0.28, 1.15, 12), bodyMat);
  tailCone.rotation.x = -Math.PI / 2;
  tailCone.position.z = -2.32;
  root.add(tailCone);

  // Belly fairing
  const belly = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.18, 2.2), bellyMat);
  belly.position.set(0, -0.24, 0.1);
  root.add(belly);

  // Cockpit Wraparound Windshield
  const cockpit = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.16, 0.48), cockpitMat);
  cockpit.position.set(0, 0.17, 1.72);
  cockpit.rotation.x = 0.24;
  root.add(cockpit);

  // Illuminated Passenger Cabin Window Strips (Port & Starboard)
  for (const sx of [-0.31, 0.31]) {
    const winStrip = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.08, 2.45), cabinMat);
    winStrip.position.set(sx, 0.08, 0.15);
    const liveryStripe = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.07, 3.15), accentMat);
    liveryStripe.position.set(sx, -0.04, 0.05);
    root.add(winStrip, liveryStripe);
  }

  // Swept Main Wings (Left & Right) + Upturned Winglets
  for (const side of [-1, 1]) {
    const wing = new THREE.Mesh(new THREE.BoxGeometry(2.35, 0.08, 0.78), bodyMat);
    wing.position.set(side * 1.18, -0.06, 0.08);
    wing.rotation.y = side * -0.34;
    wing.rotation.z = side * 0.045;
    root.add(wing);

    // Swept winglet at tip
    const winglet = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.42, 0.36), accentMat);
    winglet.position.set(side * 2.28, 0.14, -0.34);
    winglet.rotation.z = side * -0.22;
    root.add(winglet);

    // Underwing Turbofan Jet Engine Nacelle + Glowing Intake Ring
    const pylon = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.22, 0.42), engineMat);
    pylon.position.set(side * 0.88, -0.18, 0.28);
    const nacelle = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.15, 0.78, 12), engineMat);
    nacelle.rotation.x = Math.PI / 2;
    nacelle.position.set(side * 0.88, -0.3, 0.38);
    const intakeGlow = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.024, 6, 12), turbineGlowMat);
    intakeGlow.position.set(side * 0.88, -0.3, 0.78);
    root.add(pylon, nacelle, intakeGlow);
  }

  // Horizontal Tail Stabilizers
  for (const side of [-1, 1]) {
    const hStab = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.06, 0.44), bodyMat);
    hStab.position.set(side * 0.52, 0.06, -2.06);
    hStab.rotation.y = side * -0.3;
    root.add(hStab);
  }

  // Swept Vertical Tail Fin with Airline Livery
  const vTail = new THREE.Mesh(new THREE.BoxGeometry(0.09, 1.02, 0.78), accentMat);
  vTail.position.set(0, 0.56, -1.96);
  vTail.rotation.x = -0.32;
  root.add(vTail);

  // Aviation Navigation Lights: Red (Port / Left = +X when facing +Z) & Green (Starboard / Right = -X)
  const portRed = new THREE.Mesh(
    new THREE.SphereGeometry(0.11, 8, 8),
    new THREE.MeshBasicMaterial({ color: 0xff1744 })
  );
  portRed.position.set(2.32, 0.08, -0.32);

  const starboardGreen = new THREE.Mesh(
    new THREE.SphereGeometry(0.11, 8, 8),
    new THREE.MeshBasicMaterial({ color: 0x00ff66 })
  );
  starboardGreen.position.set(-2.32, 0.08, -0.32);

  // Blinking White Anti-Collision Strobe Beacons (Top Fuselage + Tail Tip)
  const strobeTopMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 1 });
  const strobeTop = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 8), strobeTopMat);
  strobeTop.position.set(0, 0.38, 0.25);

  const strobeTailMat = new THREE.MeshBasicMaterial({ color: 0xffe4e6, transparent: true, opacity: 1 });
  const strobeTail = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 8), strobeTailMat);
  strobeTail.position.set(0, 1.06, -2.14);
  root.add(portRed, starboardGreen, strobeTop, strobeTail);

  // Forward Nose Landing Headlight Cone (Translucent Additive Beam)
  const landingBeamMat = new THREE.MeshBasicMaterial({
    color: 0xe0f2fe,
    transparent: true,
    opacity: 0.26,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const landingBeam = new THREE.Mesh(new THREE.ConeGeometry(0.55, 3.6, 10, 1, true), landingBeamMat);
  landingBeam.rotation.x = -Math.PI / 2;
  landingBeam.position.set(0, -0.14, 4.35);
  root.add(landingBeam);

  // Twin Translucent Jet Contrail Ribbons trailing behind the turbofan engines
  const contrailMat = new THREE.MeshBasicMaterial({
    color: 0xe2e8f0,
    transparent: true,
    opacity: 0.28,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  for (const side of [-1, 1]) {
    const trail = new THREE.Mesh(new THREE.ConeGeometry(0.28, 7.6, 7, 1, true), contrailMat);
    trail.rotation.x = Math.PI / 2;
    trail.position.set(side * 0.88, -0.28, -4.1);
    root.add(trail);
  }

  return {
    root,
    strobeMats: [strobeTopMat, strobeTailMat],
    cabinMat,
    landingBeamMat,
    contrailMat,
  };
}

export function createAircraftFleet(isLowQuality: boolean): AircraftFleetController {
  const group = new THREE.Group();
  const specs: {
    fuselage: number;
    accent: number;
    scale: number;
    pathType: 'crossA' | 'crossB' | 'orbit';
    altitude: number;
    speed: number;
    phase: number;
  }[] = [
    {
      fuselage: 0xf8fafc,
      accent: 0x00e5ff,
      scale: 1.24,
      pathType: 'crossA',
      altitude: 25.5,
      speed: 0.135,
      phase: 0.4,
    },
    {
      fuselage: 0xf1f5f9,
      accent: 0xff1e8e,
      scale: 1.12,
      pathType: 'crossB',
      altitude: 28.8,
      speed: 0.115,
      phase: 2.55,
    },
    {
      fuselage: 0xe2e8f0,
      accent: 0xffd600,
      scale: 0.96,
      pathType: 'orbit',
      altitude: 22.8,
      speed: 0.165,
      phase: 4.3,
    },
  ];

  const activeSpecs = isLowQuality ? specs.slice(0, 2) : specs;
  const units: AircraftUnit[] = activeSpecs.map((sp) => {
    const built = buildDetailedAircraftMesh(sp.fuselage, sp.accent, sp.scale);
    group.add(built.root);
    return {
      ...built,
      pathType: sp.pathType,
      altitude: sp.altitude,
      speed: sp.speed,
      phase: sp.phase,
      prevPos: new THREE.Vector3(0, sp.altitude, 0),
      prevYaw: 0,
    };
  });

  const targetPos = new THREE.Vector3();

  const samplePath = (type: 'crossA' | 'crossB' | 'orbit', t: number, alt: number, out: THREE.Vector3) => {
    if (type === 'crossA') {
      // Sweeping figure-8 directly over the central metropolis & financial district
      out.set(
        Math.sin(t) * 62,
        alt + Math.sin(t * 2.0) * 1.1,
        Math.sin(t * 2.0) * 34
      );
    } else if (type === 'crossB') {
      // Diagonal wide-area crossing corridor (NW -> SE -> NE -> SW)
      out.set(
        Math.cos(t * 2.0) * 38 + Math.sin(t) * 24,
        alt + Math.cos(t * 1.5) * 0.9,
        Math.cos(t) * 64
      );
    } else {
      // High-altitude executive elliptical patrol over the 60-slot board perimeter
      out.set(
        Math.cos(t) * 44,
        alt + Math.sin(t * 2.4) * 0.75,
        Math.sin(t) * 48
      );
    }
  };

  // Pre-seed initial positions so frame 1 has clean orientation
  for (const u of units) {
    samplePath(u.pathType, u.phase, u.altitude, u.prevPos);
    u.root.position.copy(u.prevPos);
  }

  const update = (dt: number, elapsed: number, isNight: boolean, isSunset: boolean) => {
    for (let i = 0; i < units.length; i++) {
      const u = units[i];
      const t = elapsed * u.speed + u.phase;
      samplePath(u.pathType, t, u.altitude, targetPos);

      const dx = targetPos.x - u.prevPos.x;
      const dy = targetPos.y - u.prevPos.y;
      const dz = targetPos.z - u.prevPos.z;
      const horizDist = Math.hypot(dx, dz);

      if (horizDist > 0.0005) {
        const yaw = Math.atan2(dx, dz);
        const yawDelta = Math.atan2(Math.sin(yaw - u.prevYaw), Math.cos(yaw - u.prevYaw));
        const turnRate = dt > 0.0001 ? yawDelta / dt : 0;
        const bankAngle = THREE.MathUtils.clamp(-turnRate * 0.55, -0.42, 0.42);
        const pitchAngle = THREE.MathUtils.clamp(-Math.atan2(dy, horizDist), -0.18, 0.18);

        u.root.position.copy(targetPos);
        u.root.rotation.set(pitchAngle, yaw, THREE.MathUtils.lerp(u.root.rotation.z, bankAngle, Math.min(1, dt * 6)));
        u.prevYaw = yaw;
      } else {
        u.root.position.copy(targetPos);
      }
      u.prevPos.copy(targetPos);

      // Aviation strobe double-flash pulse (~1.2s cadence)
      const strobeCycle = (elapsed * 1.15 + i * 0.37) % 1;
      const flashOn = strobeCycle < 0.08 || (strobeCycle > 0.16 && strobeCycle < 0.24);
      u.strobeMats[0].opacity = flashOn ? 1.0 : 0.12;
      u.strobeMats[1].opacity = flashOn ? 0.95 : 0.18;

      // Dynamic Night / Sunset / Day Cabin Glow & Landing Beam
      u.cabinMat.emissiveIntensity = isNight ? 3.2 : isSunset ? 1.9 : 0.7;
      u.landingBeamMat.opacity = isNight ? 0.34 : isSunset ? 0.2 : 0.07;
      u.contrailMat.opacity = isNight ? 0.16 : isSunset ? 0.26 : 0.34;
    }
  };

  return { group, units, update };
}

// ---------------------------------------------------------------------------
// 4. PARK GAZEBO / PERGOLA & BENCH BUILDER
// ---------------------------------------------------------------------------

export function createParkGazebo(
  x: number,
  y: number,
  z: number,
  neonMat: THREE.Material
): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, y, z);

  const stoneMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.65, metalness: 0.12 });
  const timberMat = new THREE.MeshStandardMaterial({ color: 0x7c4a2d, roughness: 0.72, metalness: 0.08 });
  const roofMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.38, metalness: 0.56 });

  const deck = new THREE.Mesh(new THREE.CylinderGeometry(1.45, 1.58, 0.18, 8), stoneMat);
  deck.position.y = 0.09;
  g.add(deck);

  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 1.55, 6), timberMat);
    col.position.set(Math.cos(a) * 1.18, 0.92, Math.sin(a) * 1.18);
    g.add(col);
  }

  const roof = new THREE.Mesh(new THREE.ConeGeometry(1.72, 0.76, 8), roofMat);
  roof.position.y = 2.02;
  const trim = new THREE.Mesh(new THREE.TorusGeometry(1.52, 0.055, 6, 16), neonMat);
  trim.rotation.x = Math.PI / 2;
  trim.position.y = 1.68;
  g.add(roof, trim);

  return g;
}
