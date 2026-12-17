import * as THREE from 'three';
import { getFashionItem } from '../shared/avatarCatalog.ts';
import type { AvatarAnimState, AvatarConfig, SignatureCharacterId } from '../shared/types.ts';
import {
  createFlutedGownGeometry,
  createHairStrandGeometry,
  createSculptedHandGroup,
  createSculptedHeadGeometry,
  createSculptedLimbGeometry,
  createSculptedTorsoGeometry,
  createTailoredLapelGeometry,
  getFabricBumpTexture,
  getFabricRoughnessTexture,
  getHairAlbedoTexture,
  getRealisticIrisTexture,
  getSignatureAlbedoTexture,
  getSkinAlbedoTexture,
  type FabricTextureKind,
} from './avatarPBR.ts';

export interface HumanAvatarRig {
  root: THREE.Group;
  hips: THREE.Group;
  spine: THREE.Group;
  torso: THREE.Group;
  neckJoint: THREE.Group;
  head: THREE.Group;
  leftEye: THREE.Mesh;
  rightEye: THREE.Mesh;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftElbow: THREE.Group;
  rightElbow: THREE.Group;
  leftWrist: THREE.Group;
  rightWrist: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  leftKnee: THREE.Group;
  rightKnee: THREE.Group;
  leftAnkle: THREE.Group;
  rightAnkle: THREE.Group;
  wingsLeft: THREE.Group | null;
  wingsRight: THREE.Group | null;
  capeMesh: THREE.Object3D | null;
  auraGroup: THREE.Group | null;
  effectGroup: THREE.Group;
  baseHipsY: number;
}

export function createHumanAvatarRig(config: AvatarConfig, fallbackColor = '#D4AF37'): HumanAvatarRig {
  const root = new THREE.Group();
  const sig: SignatureCharacterId | null = config.signatureModel ?? null;

  const isPinstripeCeo = sig === 'pinstripe_ceo';
  const isCrimsonHeiress = sig === 'crimson_heiress';
  const isStreetMaverick = sig === 'street_maverick';
  const isRoyalMonarch = sig === 'royal_monarch';

  const buildScaleX = config.build === 'athletic' ? 1.09 : config.build === 'slim' ? 0.91 : 1.0;
  const isFemale = isCrimsonHeiress || config.gender === 'female';
  const torsoWidth = (isFemale ? 0.365 : 0.43) * buildScaleX;
  const shoulderOffset = torsoWidth * 0.53 + 0.044;

  const upperItem = getFashionItem(config.upper);
  const lowerItem = getFashionItem(config.lower);
  const shoesItem = getFashionItem(config.shoes);
  const hatItem = getFashionItem(config.headwear);
  const hairItem = getFashionItem(config.hairStyle);
  const glassItem = getFashionItem(config.glasses);
  const neckItem = getFashionItem(config.neck);
  const backItem = getFashionItem(config.back);
  const handItem = getFashionItem(config.hand);
  const auraItem = getFashionItem(config.aura);

  const matStyle = upperItem?.materialStyle || 'matte';
  const isNeonUpper = !sig && (matStyle === 'neon' || upperItem?.id === 'up_cyber_jacket');
  const isMetalUpper = !sig && (matStyle === 'metallic' || upperItem?.id === 'up_golden_suit');
  const isSilkUpper = !sig && matStyle === 'silk';
  const isVelvetUpper = isRoyalMonarch || (!sig && matStyle === 'velvet');
  const isLeatherUpper = isStreetMaverick || (!sig && matStyle === 'leather');

  const fabricKind: FabricTextureKind = isSilkUpper
    ? 'silk'
    : isVelvetUpper
    ? 'velvet'
    : isLeatherUpper
    ? 'leather'
    : isMetalUpper
    ? 'brocade'
    : 'wool';

  const upperBump = getFabricBumpTexture(fabricKind);
  const upperRough = getFabricRoughnessTexture(fabricKind);
  const lowerBump = getFabricBumpTexture(isStreetMaverick ? 'denim_weave' : 'wool');
  const lowerRough = getFabricRoughnessTexture(isStreetMaverick ? 'denim_weave' : 'wool');
  const leatherBump = getFabricBumpTexture('leather');
  const leatherRough = getFabricRoughnessTexture('leather');
  const brocadeBump = getFabricBumpTexture('brocade');
  const skinBump = getFabricBumpTexture('skin');
  const skinRough = getFabricRoughnessTexture('skin');
  const hairBump = getFabricBumpTexture('hair');
  const hairRough = getFabricRoughnessTexture('hair');

  const pinstripeMap = isPinstripeCeo ? getSignatureAlbedoTexture('pinstripe') : null;
  const ermineMap = isRoyalMonarch ? getSignatureAlbedoTexture('ermine_fur') : null;
  const royalBrocadeMap = isRoyalMonarch ? getSignatureAlbedoTexture('royal_brocade') : null;
  const denimMap = isStreetMaverick ? getSignatureAlbedoTexture('denim') : null;

  const resolvedSkinHex = config.skinTone || '#EBC3A1';
  const resolvedHairHex = config.hairColor || '#1B1D24';

  // --- PRODUCTION PBR SKIN, HAIR, FABRIC & HARDWARE MATERIALS ---
  const skinMat = new THREE.MeshPhysicalMaterial({
    color: '#FFFFFF',
    map: getSkinAlbedoTexture(resolvedSkinHex),
    roughness: 0.56,
    roughnessMap: skinRough,
    metalness: 0.01,
    sheen: 0.28,
    sheenRoughness: 0.68,
    sheenColor: new THREE.Color('#FFA98F'),
    clearcoat: 0.08,
    clearcoatRoughness: 0.52,
    bumpMap: skinBump,
    bumpScale: 0.0026,
  });

  const hairMat = new THREE.MeshPhysicalMaterial({
    color: '#FFFFFF',
    map: getHairAlbedoTexture(resolvedHairHex),
    roughness: 0.36,
    roughnessMap: hairRough,
    metalness: 0.12,
    sheen: 0.45,
    sheenRoughness: 0.38,
    sheenColor: new THREE.Color(resolvedHairHex).lerp(new THREE.Color('#FFF8E7'), 0.4),
    clearcoat: 0.38,
    clearcoatRoughness: 0.34,
    bumpMap: hairBump,
    bumpScale: 0.007,
  });

  const resolvedUpperColor = isPinstripeCeo
    ? '#FFFFFF'
    : isCrimsonHeiress
    ? '#CF1B28'
    : isStreetMaverick
    ? '#4D5147'
    : isRoyalMonarch
    ? '#FFFFFF'
    : upperItem?.color || fallbackColor;

  const upperMat = new THREE.MeshPhysicalMaterial({
    color: resolvedUpperColor,
    map: isPinstripeCeo ? pinstripeMap : isRoyalMonarch ? royalBrocadeMap : null,
    roughness: isMetalUpper ? 0.22 : isSilkUpper ? 0.28 : isLeatherUpper ? 0.42 : isVelvetUpper ? 0.8 : 0.64,
    roughnessMap: upperRough,
    metalness: isMetalUpper ? 0.84 : isSilkUpper ? 0.22 : isLeatherUpper ? 0.1 : 0.06,
    sheen: isCrimsonHeiress ? 0.58 : isVelvetUpper ? 0.92 : isSilkUpper ? 0.68 : isLeatherUpper ? 0.18 : 0.42,
    sheenRoughness: isVelvetUpper ? 0.42 : 0.58,
    sheenColor: new THREE.Color(isCrimsonHeiress ? '#FF6B78' : upperItem?.accentColor || '#FFFFFF').lerp(
      new THREE.Color('#FFFFFF'),
      0.35
    ),
    clearcoat: isLeatherUpper ? 0.34 : isMetalUpper ? 0.35 : 0.03,
    clearcoatRoughness: isLeatherUpper ? 0.36 : 0.32,
    bumpMap: upperBump,
    bumpScale: isVelvetUpper ? 0.009 : isLeatherUpper ? 0.0075 : 0.006,
  });

  const accentMat = new THREE.MeshPhysicalMaterial({
    color: isCrimsonHeiress ? '#111827' : isRoyalMonarch ? '#D9AE4E' : upperItem?.accentColor || '#F5C84C',
    emissive: isNeonUpper ? (upperItem?.accentColor || '#00E5FF') : '#000000',
    emissiveIntensity: isNeonUpper ? 0.92 : 0,
    roughness: isMetalUpper || isRoyalMonarch ? 0.18 : 0.28,
    metalness: isMetalUpper || isRoyalMonarch ? 0.88 : 0.6,
    clearcoat: 0.45,
    bumpMap: brocadeBump,
    bumpScale: 0.004,
  });

  const goldHardwareMat = new THREE.MeshPhysicalMaterial({
    color: '#E5BD5C',
    roughness: 0.16,
    metalness: 0.95,
    anisotropy: 0.65,
    clearcoat: 0.55,
    clearcoatRoughness: 0.15,
  });

  const rubyGemMat = new THREE.MeshPhysicalMaterial({
    color: '#B91C1C',
    emissive: '#7F1D1D',
    emissiveIntensity: 0.35,
    roughness: 0.06,
    metalness: 0.22,
    ior: 1.77,
    clearcoat: 1.0,
  });

  const platinumMat = new THREE.MeshPhysicalMaterial({
    color: '#E2E8F0',
    roughness: 0.15,
    metalness: 0.94,
    anisotropy: 0.6,
    clearcoat: 0.6,
  });

  const gunmetalMat = new THREE.MeshPhysicalMaterial({
    color: '#2B303A',
    roughness: 0.28,
    metalness: 0.85,
    clearcoat: 0.35,
  });

  const crispShirtMat = new THREE.MeshPhysicalMaterial({
    color: '#F8FAFC',
    roughness: 0.46,
    metalness: 0.02,
    sheen: 0.34,
    bumpMap: getFabricBumpTexture('cotton'),
    bumpScale: 0.003,
  });

  const lowerMat = new THREE.MeshPhysicalMaterial({
    color: isPinstripeCeo
      ? '#FFFFFF'
      : isCrimsonHeiress
      ? '#CF1B28'
      : isStreetMaverick
      ? '#FFFFFF'
      : isRoyalMonarch
      ? '#161B28'
      : lowerItem?.color || '#182235',
    map: isPinstripeCeo ? pinstripeMap : isStreetMaverick ? denimMap : null,
    roughness: isStreetMaverick ? 0.82 : 0.66,
    roughnessMap: lowerRough,
    metalness: 0.04,
    sheen: isCrimsonHeiress ? 0.52 : 0.28,
    sheenRoughness: 0.64,
    bumpMap: lowerBump,
    bumpScale: isStreetMaverick ? 0.0085 : 0.006,
  });

  const shoeMat = new THREE.MeshPhysicalMaterial({
    color: isPinstripeCeo
      ? '#241B17'
      : isCrimsonHeiress
      ? '#E5C672'
      : isStreetMaverick
      ? '#F4F6F9'
      : isRoyalMonarch
      ? '#231D1A'
      : shoesItem?.color || '#0B111E',
    roughness: isCrimsonHeiress ? 0.14 : isStreetMaverick ? 0.38 : 0.24,
    roughnessMap: isCrimsonHeiress ? null : leatherRough,
    metalness: isCrimsonHeiress || shoesItem?.id === 'shoes_champion_gold' ? 0.92 : isStreetMaverick ? 0.04 : 0.16,
    clearcoat: isStreetMaverick ? 0.28 : 0.72,
    clearcoatRoughness: 0.2,
    bumpMap: isCrimsonHeiress ? null : leatherBump,
    bumpScale: 0.004,
  });

  const beltLeatherMat = new THREE.MeshPhysicalMaterial({
    color: '#191614',
    roughness: 0.34,
    roughnessMap: leatherRough,
    metalness: 0.1,
    clearcoat: 0.42,
    bumpMap: leatherBump,
    bumpScale: 0.0055,
  });

  const ermineMat = new THREE.MeshPhysicalMaterial({
    color: '#FFFFFF',
    map: ermineMap,
    roughness: 0.94,
    metalness: 0.01,
    sheen: 0.88,
    sheenColor: new THREE.Color('#FFFFFF'),
    bumpMap: getFabricBumpTexture('velvet'),
    bumpScale: 0.014,
  });

  // Ground identification ring
  const baseRing = new THREE.Mesh(
    new THREE.RingGeometry(0.32, 0.4, 40),
    new THREE.MeshBasicMaterial({ color: fallbackColor, side: THREE.DoubleSide, transparent: true, opacity: 0.72 })
  );
  baseRing.rotation.x = -Math.PI / 2;
  baseRing.position.y = 0.012;
  root.add(baseRing);

  // REALISTIC 7.5-HEAD ANATOMICAL HUMANOID SKELETON (~1.86m executive silhouette, grounded cleanly at y=0)
  const baseHipsY = 0.77;
  const hips = new THREE.Group();
  hips.position.y = baseHipsY;
  root.add(hips);

  const pelvisGeo = createSculptedLimbGeometry(
    torsoWidth * 0.43,
    torsoWidth * (isFemale ? 0.48 : 0.44),
    torsoWidth * (isFemale ? 0.47 : 0.43),
    0.16,
    0.002
  );
  pelvisGeo.scale(1.0, 1.0, 0.68);
  const pelvis = new THREE.Mesh(pelvisGeo, lowerMat);
  pelvis.castShadow = true;
  pelvis.receiveShadow = true;
  hips.add(pelvis);

  // Realistic trouser fly seam, belt loops & pocket welt stitching on denim/slacks
  if (isStreetMaverick || isPinstripeCeo) {
    const waistband = new THREE.Mesh(
      new THREE.CylinderGeometry(torsoWidth * 0.435, torsoWidth * 0.44, 0.045, 24),
      lowerMat
    );
    waistband.scale.set(1.0, 1.0, 0.69);
    waistband.position.y = 0.055;
    hips.add(waistband);
    if (isStreetMaverick) {
      const flyBtn = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.01, 12), gunmetalMat);
      flyBtn.rotation.x = Math.PI / 2;
      flyBtn.position.set(0, 0.052, torsoWidth * 0.305);
      hips.add(flyBtn);
    }
  }

  const silhouette = upperItem?.silhouette || upperItem?.styleKey || 'suit';
  const isGown = !sig && (silhouette === 'evening_gown' || silhouette === 'empress_gown' || upperItem?.styleKey === 'gown');
  const isDress = !sig && (silhouette === 'cocktail_dress' || silhouette === 'cape_dress' || upperItem?.styleKey === 'dress');

  // Royal Monarch Floor-Length Embroidered Sapphire Robe Skirt
  if (isRoyalMonarch) {
    const royalSkirt = new THREE.Mesh(
      createFlutedGownGeometry(torsoWidth * 0.46, torsoWidth * 0.96, 0.68, 12),
      upperMat
    );
    royalSkirt.position.y = -0.31;
    royalSkirt.castShadow = true;
    royalSkirt.receiveShadow = true;

    const centerPanel = new THREE.Mesh(
      new THREE.CylinderGeometry(0.082, 0.148, 0.66, 10, 1, false, -0.35, 0.7),
      new THREE.MeshPhysicalMaterial({ color: '#14171F', roughness: 0.58, sheen: 0.55, bumpMap: brocadeBump, bumpScale: 0.009 })
    );
    centerPanel.position.set(0, -0.305, 0.15);

    // Gold border trim along center panel edges
    for (const side of [-1, 1]) {
      const panelEdge = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.65, 0.014), goldHardwareMat);
      panelEdge.position.set(side * 0.058, -0.305, 0.21 + Math.abs(side) * 0.01);
      panelEdge.rotation.z = side * 0.05;
      hips.add(panelEdge);
    }

    const goldHem = new THREE.Mesh(new THREE.TorusGeometry(torsoWidth * 1.0, 0.026, 12, 40), goldHardwareMat);
    goldHem.rotation.x = Math.PI / 2;
    goldHem.position.y = -0.635;

    const diagonalBelt = new THREE.Mesh(new THREE.TorusGeometry(torsoWidth * 0.52, 0.018, 10, 32), goldHardwareMat);
    diagonalBelt.rotation.x = Math.PI / 2 + 0.36;
    diagonalBelt.position.set(0, -0.08, 0.02);

    hips.add(royalSkirt, centerPanel, goldHem, diagonalBelt);
  } else if (isGown) {
    const gownSkirt = new THREE.Mesh(
      createFlutedGownGeometry(torsoWidth * 0.45, torsoWidth * 0.92, 0.69, 14),
      upperMat
    );
    gownSkirt.position.y = -0.315;
    gownSkirt.castShadow = true;
    const gownHem = new THREE.Mesh(new THREE.TorusGeometry(torsoWidth * 0.98, 0.02, 12, 40), accentMat);
    gownHem.rotation.x = Math.PI / 2;
    gownHem.position.y = -0.65;
    hips.add(gownSkirt, gownHem);
  } else if (isDress || (!sig && lowerItem?.styleKey === 'skirt')) {
    const skirtMat = isDress ? upperMat : lowerMat;
    const skirt = new THREE.Mesh(createFlutedGownGeometry(torsoWidth * 0.46, torsoWidth * 0.66, 0.38, 12), skirtMat);
    skirt.position.y = -0.19;
    skirt.castShadow = true;
    hips.add(skirt);
  }

  // --- MULTI-JOINT ARTICULATED HUMAN LEGS (HIP -> THIGH -> KNEE -> CALF -> ANKLE -> FOOTWEAR) ---
  interface ArticulatedLegRig {
    hip: THREE.Group;
    knee: THREE.Group;
    ankle: THREE.Group;
  }

  const createLeg = (side: -1 | 1): ArticulatedLegRig => {
    const legGroup = new THREE.Group();
    legGroup.position.set(side * (torsoWidth * 0.245), -0.055, 0);

    const isBareLeg = isDress || (!sig && lowerItem?.styleKey === 'skirt');
    const legMat = isBareLeg ? skinMat : lowerMat;
    const foldAmp = isBareLeg ? 0 : isStreetMaverick ? 0.0038 : 0.0022;

    // Anatomical hip joint cap to prevent seam gaps during deep strides
    const hipCap = new THREE.Mesh(new THREE.SphereGeometry(isFemale ? 0.072 : 0.078, 14, 12), legMat);
    hipCap.scale.set(1.0, 0.92, 0.96);
    legGroup.add(hipCap);

    // Anatomically sculpted thigh (length 0.335m)
    const thigh = new THREE.Mesh(
      createSculptedLimbGeometry(isFemale ? 0.071 : 0.078, isFemale ? 0.064 : 0.071, isFemale ? 0.052 : 0.057, 0.335, foldAmp),
      legMat
    );
    thigh.position.y = -0.168;
    thigh.castShadow = true;
    thigh.receiveShadow = true;
    legGroup.add(thigh);

    // Articulated Knee Joint Pivot
    const kneeJoint = new THREE.Group();
    kneeJoint.position.set(0, -0.335, 0);
    legGroup.add(kneeJoint);

    const kneeCap = new THREE.Mesh(new THREE.SphereGeometry(isFemale ? 0.051 : 0.056, 16, 12), legMat);
    kneeCap.scale.set(0.95, 0.92, 1.02);
    kneeCap.castShadow = true;
    kneeJoint.add(kneeCap);

    // Sculpted calf / flared couture trouser hem / slim stacked denim (attached to kneeJoint!)
    const calfTopR = isCrimsonHeiress ? 0.052 : 0.057;
    const calfMidR = isCrimsonHeiress ? 0.056 : isStreetMaverick ? 0.054 : 0.057;
    const calfBotR = isCrimsonHeiress ? 0.086 : isStreetMaverick ? 0.046 : 0.05;
    const calf = new THREE.Mesh(
      createSculptedLimbGeometry(calfTopR, calfMidR, calfBotR, 0.33, foldAmp * 1.1),
      legMat
    );
    calf.position.y = -0.165;
    calf.castShadow = true;
    calf.receiveShadow = true;
    kneeJoint.add(calf);

    // Sharp vertical pressed trouser crease split across thigh & calf so it bends cleanly at the knee
    if (isPinstripeCeo || isCrimsonHeiress) {
      const thighCrease = new THREE.Mesh(new THREE.BoxGeometry(0.0055, 0.3, 0.011), lowerMat);
      thighCrease.position.set(0, -0.165, 0.058);
      legGroup.add(thighCrease);
      const calfCrease = new THREE.Mesh(new THREE.BoxGeometry(0.0055, 0.3, 0.011), lowerMat);
      calfCrease.position.set(0, -0.16, 0.054);
      kneeJoint.add(calfCrease);
    }

    // Trouser cuff hem thickness
    if (!isBareLeg && !isRoyalMonarch && !isGown) {
      const hemRing = new THREE.Mesh(new THREE.TorusGeometry(calfBotR, 0.007, 8, 20), lowerMat);
      hemRing.rotation.x = Math.PI / 2;
      hemRing.position.y = -0.322;
      kneeJoint.add(hemRing);
    }

    // Articulated Ankle Joint Pivot + Handcrafted Multi-Part Footwear
    const ankleJoint = new THREE.Group();
    ankleJoint.position.set(0, -0.33, 0);
    ankleJoint.rotation.y = side * 0.06; // subtle natural outward foot stance
    kneeJoint.add(ankleJoint);

    const shoeGroup = new THREE.Group();
    shoeGroup.position.set(0, -0.022, 0.032);

    if (isCrimsonHeiress) {
      // Metallic Champagne-Gold Pointed Stiletto Pumps with sculpted vamp & arch
      const pumpBody = new THREE.Mesh(new THREE.ConeGeometry(0.054, 0.205, 18), shoeMat);
      pumpBody.rotation.x = Math.PI / 2;
      pumpBody.scale.set(0.88, 1.0, 0.62);
      pumpBody.position.set(0, -0.008, 0.046);
      pumpBody.castShadow = true;

      const ankleFoot = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.03, 0.085, 14), skinMat);
      ankleFoot.position.set(0, 0.036, -0.014);

      const outsole = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.01, 0.14), beltLeatherMat);
      outsole.position.set(0, -0.028, 0.032);

      const stiletto = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.0055, 0.072, 12), shoeMat);
      stiletto.position.set(0, -0.038, -0.044);
      shoeGroup.add(pumpBody, ankleFoot, outsole, stiletto);
    } else if (isStreetMaverick) {
      // Crisp White Luxury Leather Sneakers with stitched toe-cap, tongue, eyelets & vulcanized cupsole
      const sneakerVamp = new THREE.Mesh(new THREE.SphereGeometry(0.062, 18, 14), shoeMat);
      sneakerVamp.scale.set(0.95, 0.72, 1.88);
      sneakerVamp.position.set(0, 0.008, 0.028);
      sneakerVamp.castShadow = true;

      const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.055, 0.074, 18), shoeMat);
      collar.position.set(0, 0.032, -0.032);

      const laceMat = new THREE.MeshStandardMaterial({ color: '#FFFFFF', roughness: 0.78 });
      for (let l = 0; l < 4; l++) {
        const lace = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.046, 8), laceMat);
        lace.rotation.z = Math.PI / 2;
        lace.position.set(0, 0.038 - l * 0.008, 0.018 + l * 0.017);
        shoeGroup.add(lace);
      }

      const cupsole = new THREE.Mesh(
        new THREE.CylinderGeometry(0.064, 0.066, 0.03, 20),
        new THREE.MeshStandardMaterial({ color: '#E2E8F0', roughness: 0.48 })
      );
      cupsole.scale.set(0.98, 1, 1.92);
      cupsole.position.set(0, -0.032, 0.024);
      shoeGroup.add(sneakerVamp, collar, cupsole);
    } else {
      // Polished Goodyear-Welted Executive Oxfords / Gold-Trimmed Royal Boots
      const vamp = new THREE.Mesh(new THREE.SphereGeometry(0.062, 18, 14), shoeMat);
      vamp.scale.set(0.92, 0.68, 1.86);
      vamp.position.set(0, 0.01, 0.026);
      vamp.castShadow = true;

      const toeCapSeam = new THREE.Mesh(new THREE.TorusGeometry(0.044, 0.004, 8, 16, Math.PI), shoeMat);
      toeCapSeam.rotation.x = Math.PI / 2.6;
      toeCapSeam.position.set(0, 0.018, 0.072);

      const heelCounter = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.053, 0.08, 16), shoeMat);
      heelCounter.position.set(0, 0.03, -0.036);

      for (let l = 0; l < 3; l++) {
        const lace = new THREE.Mesh(new THREE.CylinderGeometry(0.0032, 0.0032, 0.034, 6), beltLeatherMat);
        lace.rotation.z = Math.PI / 2;
        lace.position.set(0, 0.038 - l * 0.007, 0.012 + l * 0.014);
        shoeGroup.add(lace);
      }

      const sole = new THREE.Mesh(
        new THREE.CylinderGeometry(0.062, 0.066, 0.024, 18),
        isRoyalMonarch ? goldHardwareMat : beltLeatherMat
      );
      sole.scale.set(0.98, 1, 1.9);
      sole.position.set(0, -0.032, 0.022);

      const heelBlock = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.03, 0.038, 12), beltLeatherMat);
      heelBlock.position.set(0, -0.038, -0.048);

      shoeGroup.add(vamp, toeCapSeam, heelCounter, sole, heelBlock);
    }

    ankleJoint.add(shoeGroup);
    return { hip: legGroup, knee: kneeJoint, ankle: ankleJoint };
  };

  const leftLegRig = createLeg(-1);
  const rightLegRig = createLeg(1);
  const leftLeg = leftLegRig.hip;
  const rightLeg = rightLegRig.hip;
  const leftKnee = leftLegRig.knee;
  const rightKnee = rightLegRig.knee;
  const leftAnkle = leftLegRig.ankle;
  const rightAnkle = rightLegRig.ankle;
  hips.add(leftLeg, rightLeg);

  // --- ARTICULATED SPINE & TORSO: LUMBAR PIVOT -> TAILORED CHEST ---
  const spine = new THREE.Group();
  spine.position.y = 0.065;
  hips.add(spine);

  const torso = new THREE.Group();
  torso.position.y = 0;
  spine.add(torso);

  const chestWidth =
    !sig && (silhouette === 'oversized_hoodie' || silhouette === 'quilted_puffer') ? torsoWidth * 1.12 : torsoWidth;
  const chestDepth = !sig && silhouette === 'quilted_puffer' ? 0.3 : 0.245;

  const torsoMesh = new THREE.Mesh(
    createSculptedTorsoGeometry(chestWidth, chestDepth, 0.52, isFemale),
    upperMat
  );
  torsoMesh.castShadow = true;
  torsoMesh.receiveShadow = true;
  torso.add(torsoMesh);

  // Structured Anatomical Shoulder Seams
  for (const side of [-1, 1]) {
    const shoulderPad = new THREE.Mesh(new THREE.SphereGeometry(0.086, 18, 14), upperMat);
    shoulderPad.scale.set(isCrimsonHeiress ? 1.24 : 1.16, 0.64, 1.1);
    shoulderPad.position.set(side * (chestWidth * 0.45), 0.46, 0);
    shoulderPad.castShadow = true;
    torso.add(shoulderPad);
  }

  // --- SIGNATURE 1: BESPOKE 3-PIECE PINSTRIPE CEO ---
  if (isPinstripeCeo) {
    // Crisp white dress shirt spread collar & placket
    const shirtV = new THREE.Mesh(new THREE.CylinderGeometry(0.082, 0.042, 0.22, 18), crispShirtMat);
    shirtV.scale.set(1.12, 1, 0.32);
    shirtV.position.set(0, 0.39, chestDepth * 0.41);

    const dressCollar = new THREE.Mesh(new THREE.TorusGeometry(0.084, 0.017, 12, 24), crispShirtMat);
    dressCollar.rotation.x = Math.PI / 2;
    dressCollar.position.set(0, 0.51, 0.005);

    // Sculpted Dark Silk Windsor Tie with Tie Dimple & Tie Clip
    const darkTieMat = new THREE.MeshPhysicalMaterial({
      color: '#1C1613',
      roughness: 0.26,
      sheen: 0.72,
      bumpMap: getFabricBumpTexture('silk'),
      bumpScale: 0.002,
    });
    const tieKnot = new THREE.Mesh(new THREE.ConeGeometry(0.025, 0.042, 6), darkTieMat);
    tieKnot.rotation.x = Math.PI;
    tieKnot.scale.set(1.05, 1, 0.65);
    tieKnot.position.set(0, 0.465, chestDepth * 0.488);
    const tieBlade = new THREE.Mesh(new THREE.ConeGeometry(0.032, 0.205, 4), darkTieMat);
    tieBlade.scale.set(1, 1, 0.3);
    tieBlade.rotation.z = Math.PI;
    tieBlade.position.set(0, 0.362, chestDepth * 0.495);

    // 3-Piece Pinstripe Waistcoat with 4 Horn Buttons + Real Buttonhole Welts
    const vestPanel = new THREE.Mesh(new THREE.BoxGeometry(0.118, 0.255, 0.024), upperMat);
    vestPanel.position.set(0, 0.16, chestDepth * 0.45);
    for (let b = 0; b < 4; b++) {
      const btn = new THREE.Mesh(new THREE.CylinderGeometry(0.0105, 0.0105, 0.01, 12), beltLeatherMat);
      btn.rotation.x = Math.PI / 2;
      btn.position.set(0, 0.088 + b * 0.055, chestDepth * 0.495);
      torso.add(btn);
    }

    // Beveled ExtrudeGeometry Notched Jacket Lapels + Pocket Flaps + Ticket Pocket
    for (const side of [-1, 1] as const) {
      const lapel = new THREE.Mesh(createTailoredLapelGeometry(side, 0.31, 0.072), upperMat);
      lapel.position.set(side * 0.052, 0.34, chestDepth * 0.458);
      lapel.rotation.y = -side * 0.18;
      lapel.castShadow = true;

      const pocketFlap = new THREE.Mesh(new THREE.BoxGeometry(0.088, 0.026, 0.02), upperMat);
      pocketFlap.position.set(side * 0.125, 0.09, chestDepth * 0.45);
      const pocketWelt = new THREE.Mesh(new THREE.BoxGeometry(0.088, 0.006, 0.022), beltLeatherMat);
      pocketWelt.position.set(side * 0.125, 0.104, chestDepth * 0.452);
      torso.add(lapel, pocketFlap, pocketWelt);
    }

    // Folded Crisp White Presidential Pocket Square
    const whitePocketSquare = new THREE.Mesh(new THREE.ConeGeometry(0.026, 0.04, 4), crispShirtMat);
    whitePocketSquare.position.set(0.105, 0.368, chestDepth * 0.492);
    whitePocketSquare.rotation.z = -0.22;

    // Tailored Jacket Skirt Hem with subtle center vent depth
    const blazerHem = new THREE.Mesh(
      createSculptedLimbGeometry(chestWidth * 0.45, chestWidth * 0.48, chestWidth * 0.505, 0.18, 0.002),
      upperMat
    );
    blazerHem.scale.set(1, 1, (chestDepth / chestWidth) * 1.07);
    blazerHem.position.set(0, -0.055, -0.005);

    torso.add(shirtV, dressCollar, tieKnot, tieBlade, vestPanel, whitePocketSquare, blazerHem);
  }
  // --- SIGNATURE 2: CRIMSON HAUTE COUTURE HEIRESS ---
  else if (isCrimsonHeiress) {
    // Deep-V sculptural open couture blazer neckline with realistic sternum contour
    const deepV = new THREE.Mesh(new THREE.ConeGeometry(0.066, 0.275, 16), skinMat);
    deepV.rotation.z = Math.PI;
    deepV.scale.set(1, 1, 0.34);
    deepV.position.set(0, 0.375, chestDepth * 0.435);

    // Beveled Crimson Haute Couture Peaked Lapels & Tailored Pocket Flaps
    for (const side of [-1, 1] as const) {
      const lapel = new THREE.Mesh(createTailoredLapelGeometry(side, 0.31, 0.068), upperMat);
      lapel.position.set(side * 0.042, 0.35, chestDepth * 0.458);
      lapel.rotation.y = -side * 0.19;
      lapel.castShadow = true;

      const flap = new THREE.Mesh(new THREE.BoxGeometry(0.074, 0.024, 0.018), upperMat);
      flap.position.set(side * 0.105, 0.08, chestDepth * 0.44);
      torso.add(lapel, flap);
    }

    // Signature Single Obsidian Couture Button with Gold Rim
    const singleBtn = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.014, 16), beltLeatherMat);
    singleBtn.rotation.x = Math.PI / 2;
    singleBtn.position.set(0, 0.21, chestDepth * 0.478);

    // Sculpted Split Couture Blazer Peplum with subtle fold flare
    const peplum = new THREE.Mesh(
      createSculptedLimbGeometry(chestWidth * 0.41, chestWidth * 0.48, chestWidth * 0.56, 0.2, 0.0025),
      upperMat
    );
    peplum.scale.set(1, 1, (chestDepth / chestWidth) * 1.07);
    peplum.position.set(0, -0.062, -0.006);

    torso.add(deepV, singleBtn, peplum);
  }
  // --- SIGNATURE 3: LUXURY STREETWEAR MAVERICK ---
  else if (isStreetMaverick) {
    const blackHoodieMat = new THREE.MeshPhysicalMaterial({
      color: '#161920',
      roughness: 0.86,
      sheen: 0.32,
      bumpMap: getFabricBumpTexture('cotton'),
      bumpScale: 0.006,
    });
    const ribMat = new THREE.MeshPhysicalMaterial({
      color: '#383B33',
      roughness: 0.82,
      bumpMap: getFabricBumpTexture('wool'),
      bumpScale: 0.008,
    });

    // Inner Black Heavyweight Cotton Hoodie + Layered Draped Hood + Drawstrings + Silver Curb Chain
    const hoodieFront = new THREE.Mesh(new THREE.BoxGeometry(chestWidth * 0.44, 0.48, 0.044), blackHoodieMat);
    hoodieFront.position.set(0, 0.255, chestDepth * 0.438);

    const hoodieCollar = new THREE.Mesh(new THREE.TorusGeometry(0.118, 0.044, 16, 28), blackHoodieMat);
    hoodieCollar.rotation.x = Math.PI / 2;
    hoodieCollar.position.set(0, 0.5, -0.015);

    const rearHoodFold = new THREE.Mesh(new THREE.SphereGeometry(0.14, 18, 12), blackHoodieMat);
    rearHoodFold.scale.set(1.25, 0.55, 0.85);
    rearHoodFold.position.set(0, 0.485, -0.115);

    const silverChain = new THREE.Mesh(new THREE.TorusGeometry(0.082, 0.0085, 10, 28), platinumMat);
    silverChain.rotation.x = Math.PI / 2.25;
    silverChain.position.set(0, 0.435, chestDepth * 0.445);

    for (const dx of [-0.036, 0.036]) {
      const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.0052, 0.0052, 0.135, 8), blackHoodieMat);
      cord.position.set(dx, 0.42, chestDepth * 0.505);
      const aglet = new THREE.Mesh(new THREE.CylinderGeometry(0.0064, 0.0064, 0.022, 8), platinumMat);
      aglet.position.set(dx, 0.352, chestDepth * 0.505);
      torso.add(cord, aglet);
    }

    // Bomber Jacket Realistic Metal Zipper Rails + Pull Tab + Slanted Welt Pockets + Ribbed Waistband
    for (const side of [-1, 1]) {
      const zipTape = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.46, 0.024), beltLeatherMat);
      zipTape.position.set(side * (chestWidth * 0.225), 0.25, chestDepth * 0.456);
      const zipTeeth = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.45, 0.028), platinumMat);
      zipTeeth.position.set(side * (chestWidth * 0.218), 0.25, chestDepth * 0.46);
      const slashPocket = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.125, 0.02), upperMat);
      slashPocket.position.set(side * (chestWidth * 0.36), 0.16, chestDepth * 0.415);
      slashPocket.rotation.z = side * 0.32;
      torso.add(zipTape, zipTeeth, slashPocket);
    }
    const zipPull = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.028, 0.012), platinumMat);
    zipPull.position.set(-chestWidth * 0.218, 0.055, chestDepth * 0.48);

    const bomberHem = new THREE.Mesh(
      new THREE.CylinderGeometry(chestWidth * 0.455, chestWidth * 0.44, 0.078, 28),
      ribMat
    );
    bomberHem.scale.set(1, 1, (chestDepth / chestWidth) * 1.09);
    bomberHem.position.set(0, 0.04, 0);

    torso.add(hoodieFront, hoodieCollar, rearHoodFold, silverChain, zipPull, bomberHem);
  }
  // --- SIGNATURE 4: SOVEREIGN SAPPHIRE ROYAL MONARCH ---
  else if (isRoyalMonarch) {
    const royalCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.092, 0.114, 0.105, 24), upperMat);
    royalCollar.position.y = 0.525;
    const collarGoldRim = new THREE.Mesh(new THREE.TorusGeometry(0.094, 0.008, 10, 24), goldHardwareMat);
    collarGoldRim.rotation.x = Math.PI / 2;
    collarGoldRim.position.y = 0.568;
    const whiteRuffle = new THREE.Mesh(new THREE.TorusGeometry(0.088, 0.016, 10, 24), crispShirtMat);
    whiteRuffle.rotation.x = Math.PI / 2;
    whiteRuffle.position.y = 0.578;

    // Opulent Spotted White Ermine Fur Mantle draped across shoulders & chest
    const ermineMantle = new THREE.Mesh(new THREE.TorusGeometry(chestWidth * 0.5, 0.09, 18, 36), ermineMat);
    ermineMantle.rotation.x = Math.PI / 2;
    ermineMantle.scale.set(1.18, 0.86, 1.0);
    ermineMantle.position.set(0, 0.475, -0.01);
    ermineMantle.castShadow = true;

    // Braided Gold Shoulder Cords + Gold Tassels + Ruby Medallion Clasp
    const goldCord1 = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.016, 10, 28, Math.PI * 0.9), goldHardwareMat);
    goldCord1.rotation.z = Math.PI * 1.06;
    goldCord1.position.set(0.02, 0.43, chestDepth * 0.48);

    const goldCord2 = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.013, 10, 28, Math.PI * 0.85), goldHardwareMat);
    goldCord2.rotation.z = Math.PI * 1.08;
    goldCord2.position.set(0.03, 0.4, chestDepth * 0.485);

    const medallion = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.044, 0.022, 20), goldHardwareMat);
    medallion.rotation.x = Math.PI / 2;
    medallion.position.set(0.145, 0.445, chestDepth * 0.52);
    const medallionRuby = new THREE.Mesh(new THREE.SphereGeometry(0.024, 16, 14), rubyGemMat);
    medallionRuby.position.set(0.145, 0.445, chestDepth * 0.54);

    // Double-Layered Royal Leather & Embossed Gold Belt with Ruby Buckle
    const royalBelt = new THREE.Mesh(
      new THREE.CylinderGeometry(chestWidth * 0.46, chestWidth * 0.47, 0.092, 28),
      goldHardwareMat
    );
    royalBelt.scale.set(1, 1, (chestDepth / chestWidth) * 1.09);
    royalBelt.position.set(0, 0.06, 0);

    const beltMedallion = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.044, 0.022, 20), goldHardwareMat);
    beltMedallion.rotation.x = Math.PI / 2;
    beltMedallion.position.set(0, 0.06, chestDepth * 0.51);
    const beltRuby = new THREE.Mesh(new THREE.SphereGeometry(0.024, 16, 14), rubyGemMat);
    beltRuby.position.set(0, 0.06, chestDepth * 0.53);

    const placket = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.42, 0.022), goldHardwareMat);
    placket.position.set(0, 0.28, chestDepth * 0.465);

    torso.add(
      royalCollar,
      collarGoldRim,
      whiteRuffle,
      ermineMantle,
      goldCord1,
      goldCord2,
      medallion,
      medallionRuby,
      royalBelt,
      beltMedallion,
      beltRuby,
      placket
    );
  }
  // --- STANDARD CUSTOMIZABLE 50-OUTFIT HAUTE COUTURE SILHOUETTES ---
  else {
    if (!isGown && silhouette !== 'oversized_hoodie' && silhouette !== 'kimono_wrap') {
      const beltRing = new THREE.Mesh(
        new THREE.CylinderGeometry(chestWidth * 0.44, chestWidth * 0.44, 0.046, 26),
        beltLeatherMat
      );
      beltRing.scale.set(1.0, 1.0, (chestDepth / chestWidth) * 1.05);
      beltRing.position.set(0, 0.05, 0);
      torso.add(beltRing);

      const buckleFrame = new THREE.Mesh(new THREE.BoxGeometry(0.064, 0.05, 0.018), goldHardwareMat);
      buckleFrame.position.set(0, 0.05, chestDepth * 0.45);
      torso.add(buckleFrame);
    }

    if (silhouette === 'quilted_puffer') {
      for (let q = 0; q < 4; q++) {
        const puff = new THREE.Mesh(new THREE.TorusGeometry(chestWidth * 0.42, 0.046, 12, 26), upperMat);
        puff.rotation.x = Math.PI / 2;
        puff.scale.set(1.05, 0.68, 1);
        puff.position.y = 0.1 + q * 0.11;
        torso.add(puff);
      }
    } else if (silhouette === 'oversized_hoodie') {
      const hood = new THREE.Mesh(new THREE.SphereGeometry(0.175, 18, 12), upperMat);
      hood.scale.set(1.22, 0.62, 1.12);
      hood.position.set(0, 0.51, -0.09);
      torso.add(hood);
    } else if (silhouette === 'tuxedo_bowtie') {
      const bib = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.07, 0.34, 16), crispShirtMat);
      bib.scale.set(1.15, 1, 0.35);
      bib.position.set(0, 0.33, chestDepth * 0.4);
      const bowL = new THREE.Mesh(new THREE.ConeGeometry(0.032, 0.07, 12), accentMat);
      bowL.rotation.z = -Math.PI / 2;
      bowL.position.set(-0.042, 0.47, chestDepth * 0.49);
      const bowR = bowL.clone();
      bowR.rotation.z = Math.PI / 2;
      bowR.position.x = 0.042;
      torso.add(bib, bowL, bowR);
    } else if (silhouette === 'exo_armor' || silhouette === 'emperor_mantle') {
      for (const side of [-1, 1]) {
        const pauldron = new THREE.Mesh(new THREE.SphereGeometry(0.115, 18, 12), accentMat);
        pauldron.scale.set(1.25, 0.65, 1.15);
        pauldron.position.set(side * (torsoWidth * 0.54), 0.47, 0);
        torso.add(pauldron);
      }
      const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.048, 1), accentMat);
      core.position.set(0, 0.35, chestDepth * 0.52);
      torso.add(core);
    } else {
      const shirtV = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.055, 0.3, 16), crispShirtMat);
      shirtV.scale.set(1.1, 1, 0.32);
      shirtV.position.set(0, 0.35, chestDepth * 0.4);
      torso.add(shirtV);
      for (const side of [-1, 1] as const) {
        const lapel = new THREE.Mesh(createTailoredLapelGeometry(side, 0.29, 0.068), upperMat);
        lapel.position.set(side * 0.046, 0.35, chestDepth * 0.456);
        lapel.rotation.y = -side * 0.18;
        torso.add(lapel);
      }
      const brooch = new THREE.Mesh(new THREE.OctahedronGeometry(0.017, 1), goldHardwareMat);
      brooch.position.set(-0.088, 0.4, chestDepth * 0.485);
      torso.add(brooch);
    }

    if (
      upperItem?.styleKey === 'royal_coat' ||
      upperItem?.styleKey === 'long_coat' ||
      silhouette === 'trench_overcoat' ||
      silhouette === 'couture_tailcoat' ||
      silhouette === 'emperor_mantle' ||
      silhouette === 'tech_trench'
    ) {
      const coatTail = new THREE.Mesh(createFlutedGownGeometry(chestWidth * 0.48, chestWidth * 0.62, 0.34, 6), upperMat);
      coatTail.position.set(0, -0.13, -0.015);
      coatTail.castShadow = true;
      torso.add(coatTail);
    }
  }

  // NECK ACCESSORIES
  if (neckItem && !isPinstripeCeo && !isRoyalMonarch && !isStreetMaverick) {
    const neckMat = new THREE.MeshPhysicalMaterial({
      color: neckItem.color,
      metalness: neckItem.styleKey === 'chain' ? 0.94 : 0.22,
      roughness: neckItem.styleKey === 'chain' ? 0.14 : 0.32,
      sheen: neckItem.styleKey === 'chain' ? 0 : 0.75,
      emissive: neckItem.id === 'neck_diamond_chain' ? '#67E8F9' : '#000000',
      emissiveIntensity: neckItem.id === 'neck_diamond_chain' ? 0.55 : 0,
      clearcoat: 0.4,
    });
    if (neckItem.styleKey === 'tie') {
      const knot = new THREE.Mesh(new THREE.SphereGeometry(0.025, 12, 10), neckMat);
      knot.position.set(0, 0.465, chestDepth * 0.485);
      const blade = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.26, 4), neckMat);
      blade.scale.set(1, 1, 0.35);
      blade.rotation.z = Math.PI;
      blade.position.set(0, 0.32, chestDepth * 0.495);
      torso.add(knot, blade);
    } else if (neckItem.styleKey === 'chain') {
      const chain = new THREE.Mesh(new THREE.TorusGeometry(0.105, 0.016, 12, 28), neckMat);
      chain.rotation.x = Math.PI / 2.25;
      chain.position.set(0, 0.46, 0.055);
      torso.add(chain);
    } else {
      const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.118, 0.04, 14, 24), neckMat);
      scarf.rotation.x = Math.PI / 2;
      scarf.position.set(0, 0.51, 0.005);
      torso.add(scarf);
    }
  }

  // --- ANATOMICAL ARMS, WRINKLED SLEEVES, WATCHES & 5-FINGER ARTICULATED HANDS ---
  const tattooMat = isStreetMaverick
    ? new THREE.MeshPhysicalMaterial({
        color: '#FFFFFF',
        map: getSignatureAlbedoTexture('tribal_tattoo'),
        roughness: 0.54,
        roughnessMap: skinRough,
        bumpMap: skinBump,
        bumpScale: 0.0024,
      })
    : skinMat;

  // --- MULTI-JOINT ARTICULATED ARMS (SHOULDER -> UPPER ARM -> ELBOW -> FOREARM -> WRIST -> 5-FINGER HAND) ---
  interface ArticulatedArmRig {
    shoulder: THREE.Group;
    elbow: THREE.Group;
    wrist: THREE.Group;
  }

  const createArm = (side: -1 | 1): ArticulatedArmRig => {
    const armGroup = new THREE.Group();
    armGroup.position.set(side * shoulderOffset, 0.46, 0);

    // Sculpted deltoid shoulder joint cap (seamless when raising arms)
    const deltoidCap = new THREE.Mesh(new THREE.SphereGeometry(isFemale ? 0.058 : 0.066, 16, 12), upperMat);
    deltoidCap.scale.set(0.95, 1.05, 0.96);
    deltoidCap.castShadow = true;
    armGroup.add(deltoidCap);

    const upperSleeve = new THREE.Mesh(
      createSculptedLimbGeometry(
        isFemale ? 0.056 : 0.065,
        isFemale ? 0.05 : 0.06,
        isFemale ? 0.044 : 0.051,
        0.23,
        isStreetMaverick ? 0.0038 : 0.002
      ),
      upperMat
    );
    upperSleeve.position.y = -0.115;
    upperSleeve.castShadow = true;
    armGroup.add(upperSleeve);

    // Street Maverick bicep bomber utility zip pocket
    if (isStreetMaverick && side === -1) {
      const zipPocket = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.088, 0.062), upperMat);
      zipPocket.position.set(-0.056, -0.105, 0);
      const pocketZip = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.072, 0.01), platinumMat);
      pocketZip.position.set(-0.07, -0.105, 0.014);
      armGroup.add(zipPocket, pocketZip);
    }

    // Articulated Elbow Joint Pivot
    const elbowJoint = new THREE.Group();
    elbowJoint.position.set(0, -0.228, 0);
    armGroup.add(elbowJoint);

    const isRolledTattooArm = isStreetMaverick && side === 1;
    const forearmMat = isRolledTattooArm ? tattooMat : upperMat;

    const elbowCap = new THREE.Mesh(
      new THREE.SphereGeometry(isFemale ? 0.043 : 0.05, 14, 12),
      isRolledTattooArm ? beltLeatherMat : upperMat
    );
    elbowCap.scale.set(0.96, 0.94, 0.98);
    elbowCap.castShadow = true;
    elbowJoint.add(elbowCap);

    const forearmSleeve = new THREE.Mesh(
      createSculptedLimbGeometry(
        isRolledTattooArm ? 0.047 : isFemale ? 0.045 : 0.052,
        isRolledTattooArm ? 0.043 : isFemale ? 0.041 : 0.047,
        isRolledTattooArm ? 0.035 : isFemale ? 0.035 : 0.04,
        0.21,
        isRolledTattooArm ? 0 : isStreetMaverick ? 0.0035 : 0.0018
      ),
      forearmMat
    );
    forearmSleeve.position.y = -0.105;
    forearmSleeve.castShadow = true;
    elbowJoint.add(forearmSleeve);

    if (isRolledTattooArm) {
      const rolledCuff = new THREE.Mesh(new THREE.TorusGeometry(0.052, 0.015, 12, 22), beltLeatherMat);
      rolledCuff.rotation.x = Math.PI / 2;
      rolledCuff.position.y = -0.008;
      elbowJoint.add(rolledCuff);
    } else if (isRoyalMonarch) {
      const royalCuff = new THREE.Mesh(new THREE.CylinderGeometry(0.054, 0.066, 0.092, 20), goldHardwareMat);
      royalCuff.position.y = -0.145;
      const laceRuffle = new THREE.Mesh(new THREE.TorusGeometry(0.046, 0.017, 12, 20), crispShirtMat);
      laceRuffle.rotation.x = Math.PI / 2;
      laceRuffle.position.y = -0.198;
      elbowJoint.add(royalCuff, laceRuffle);
    } else if (!isCrimsonHeiress && !isStreetMaverick) {
      const shirtCuff = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.043, 0.036, 18), crispShirtMat);
      shirtCuff.position.y = -0.192;
      const cufflink = new THREE.Mesh(new THREE.SphereGeometry(0.01, 10, 8), goldHardwareMat);
      cufflink.position.set(side * 0.044, -0.192, 0);
      elbowJoint.add(shirtCuff, cufflink);
    }

    // Designer Luxury Watch
    if ((isStreetMaverick && side === 1) || (!isStreetMaverick && !isRoyalMonarch && side === -1)) {
      const watchMat = isStreetMaverick ? gunmetalMat : goldHardwareMat;
      const watchBand = new THREE.Mesh(new THREE.TorusGeometry(0.04, 0.009, 10, 22), watchMat);
      watchBand.rotation.x = Math.PI / 2;
      watchBand.position.y = -0.194;
      const watchCase = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.014, 18), watchMat);
      watchCase.rotation.z = Math.PI / 2;
      watchCase.position.set(side * 0.042, -0.194, 0.011);
      const watchDial = new THREE.Mesh(
        new THREE.CylinderGeometry(0.017, 0.017, 0.016, 18),
        new THREE.MeshPhysicalMaterial({ color: '#0A1628', roughness: 0.06, clearcoat: 1.0 })
      );
      watchDial.rotation.z = Math.PI / 2;
      watchDial.position.set(side * 0.044, -0.194, 0.011);
      elbowJoint.add(watchBand, watchCase, watchDial);
    }

    // Articulated Wrist Pivot + 5-Finger Realistic Human Hand
    const wristJoint = new THREE.Group();
    wristJoint.position.set(0, -0.208, 0);
    elbowJoint.add(wristJoint);

    const handGroup = createSculptedHandGroup(side, skinMat, isStreetMaverick ? beltLeatherMat : null);
    handGroup.position.set(0, 0, 0);
    wristJoint.add(handGroup);

    return { shoulder: armGroup, elbow: elbowJoint, wrist: wristJoint };
  };

  const leftArmRig = createArm(-1);
  const rightArmRig = createArm(1);
  const leftArm = leftArmRig.shoulder;
  const rightArm = rightArmRig.shoulder;
  const leftElbow = leftArmRig.elbow;
  const rightElbow = rightArmRig.elbow;
  const leftWrist = leftArmRig.wrist;
  const rightWrist = rightArmRig.wrist;
  torso.add(leftArm, rightArm);

  // HAND ACCESSORY (attached to articulated rightWrist so props move naturally with bent elbow)
  if (handItem) {
    const handMat = new THREE.MeshPhysicalMaterial({
      color: handItem.color,
      metalness: handItem.styleKey === 'briefcase' ? 0.3 : 0.88,
      roughness: handItem.styleKey === 'briefcase' ? 0.28 : 0.16,
      clearcoat: 0.55,
      bumpMap: handItem.styleKey === 'briefcase' ? leatherBump : null,
      bumpScale: 0.004,
    });
    if (handItem.styleKey === 'briefcase') {
      const bag = new THREE.Mesh(new THREE.BoxGeometry(0.076, 0.23, 0.31), handMat);
      bag.position.set(0.044, -0.175, 0.02);
      bag.castShadow = true;
      const handle = new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.009, 8, 16, Math.PI), goldHardwareMat);
      handle.rotation.y = Math.PI / 2;
      handle.position.set(0.044, -0.06, 0.02);
      rightWrist.add(bag, handle);
    } else if (handItem.styleKey === 'cane') {
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.012, 0.78, 14), handMat);
      shaft.position.set(0.036, -0.22, 0.095);
      shaft.rotation.x = 0.14;
      const gem = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.048, 1),
        new THREE.MeshPhysicalMaterial({ color: '#E0F2FE', emissive: '#00E5FF', emissiveIntensity: 0.72, roughness: 0.06, clearcoat: 1.0 })
      );
      gem.position.set(0.036, 0.18, 0.14);
      rightWrist.add(shaft, gem);
    } else if (handItem.styleKey === 'tablet') {
      const frame = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.22, 0.16), platinumMat);
      frame.position.set(0.048, -0.065, 0.085);
      frame.rotation.x = -0.35;
      const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.14, 0.2), new THREE.MeshBasicMaterial({ color: '#00E5FF' }));
      screen.rotation.y = Math.PI / 2;
      screen.position.set(0.012, 0, 0);
      frame.add(screen);
      rightWrist.add(frame);
    }
  }

  // BACK ACCESSORIES (Floor-Sweeping Ermine Royal Cape / Wings / Cape)
  let wingsLeft: THREE.Group | null = null;
  let wingsRight: THREE.Group | null = null;
  let capeMesh: THREE.Object3D | null = null;

  if (isRoyalMonarch) {
    const capeGroup = new THREE.Group();
    capeGroup.position.set(0, 0.47, -0.14);

    const capeGeo = new THREE.CylinderGeometry(torsoWidth * 0.56, torsoWidth * 1.15, 1.18, 24, 8, true, Math.PI * 0.55, Math.PI * 0.9);
    const cape = new THREE.Mesh(
      capeGeo,
      new THREE.MeshPhysicalMaterial({
        color: '#211B33',
        roughness: 0.8,
        sheen: 0.88,
        sheenColor: new THREE.Color('#4C3F78'),
        bumpMap: getFabricBumpTexture('velvet'),
        bumpScale: 0.008,
        side: THREE.DoubleSide,
      })
    );
    cape.position.set(0, -0.58, 0.16);
    cape.rotation.x = 0.09;
    cape.castShadow = true;

    for (const side of [-1, 1]) {
      const ermineTrim = new THREE.Mesh(new THREE.CapsuleGeometry(0.048, 1.12, 8, 16), ermineMat);
      ermineTrim.position.set(side * (torsoWidth * 0.72), -0.56, -0.02);
      ermineTrim.rotation.z = side * 0.19;
      ermineTrim.rotation.x = 0.09;
      capeGroup.add(ermineTrim);
    }
    const bottomErmine = new THREE.Mesh(new THREE.TorusGeometry(torsoWidth * 1.12, 0.048, 12, 32, Math.PI * 0.92), ermineMat);
    bottomErmine.rotation.x = Math.PI / 2;
    bottomErmine.rotation.z = Math.PI * 0.04;
    bottomErmine.position.set(0, -1.14, 0.05);

    capeGroup.add(cape, bottomErmine);
    torso.add(capeGroup);
    capeMesh = capeGroup;
  } else if (backItem) {
    if (backItem.styleKey === 'wings' || backItem.styleKey === 'cyber_wings') {
      const isCyber = backItem.styleKey === 'cyber_wings';
      const wingMat = new THREE.MeshPhysicalMaterial({
        color: backItem.color,
        emissive: backItem.color,
        emissiveIntensity: isCyber ? 0.9 : 0.3,
        metalness: isCyber ? 0.45 : 0.92,
        roughness: 0.16,
        clearcoat: 0.8,
      });
      const makeWing = (dir: -1 | 1): THREE.Group => {
        const wg = new THREE.Group();
        wg.position.set(dir * 0.075, 0.41, -0.145);
        for (let f = 0; f < 5; f++) {
          const len = 0.5 - f * 0.065;
          const feather = new THREE.Mesh(new THREE.CapsuleGeometry(0.028 - f * 0.0025, len, 6, 12), wingMat);
          feather.scale.set(1, 1, 0.35);
          feather.position.set(dir * (0.24 - f * 0.02), 0.16 - f * 0.085, -0.025 * f);
          feather.rotation.z = dir * (1.28 - f * 0.2);
          wg.add(feather);
        }
        return wg;
      };
      wingsLeft = makeWing(-1);
      wingsRight = makeWing(1);
      torso.add(wingsLeft, wingsRight);
    } else if (backItem.styleKey === 'cape') {
      const capeGroup = new THREE.Group();
      capeGroup.position.set(0, 0.47, -0.13);
      const capeGeo = new THREE.CylinderGeometry(torsoWidth * 0.44, torsoWidth * 0.72, 0.9, 18, 6, true, Math.PI * 0.65, Math.PI * 0.7);
      const cape = new THREE.Mesh(
        capeGeo,
        new THREE.MeshPhysicalMaterial({ color: backItem.color, roughness: 0.72, sheen: 0.85, side: THREE.DoubleSide })
      );
      cape.position.set(0, -0.44, 0.14);
      cape.rotation.x = 0.12;
      capeGroup.add(cape);
      torso.add(capeGroup);
      capeMesh = capeGroup;
    }
  }

  // --- NECK & HEAD: ARTICULATED CERVICAL PIVOT + SCULPTED ANATOMICAL HEAD ---
  const neckJoint = new THREE.Group();
  neckJoint.position.y = 0.53;
  torso.add(neckJoint);

  // Anatomical neck with sternocleidomastoid taper
  const neck = new THREE.Mesh(
    createSculptedLimbGeometry(isFemale ? 0.046 : 0.055, isFemale ? 0.048 : 0.057, isFemale ? 0.058 : 0.068, 0.125, 0),
    skinMat
  );
  neck.position.y = 0.042;
  neck.castShadow = true;
  neckJoint.add(neck);

  const head = new THREE.Group();
  head.position.y = 0.06;
  neckJoint.add(head);

  // Parametric sculpted anatomical head mesh (cranium, orbital sockets, cheekbones, jaw, chin & nose bridge)
  const sculptedHead = new THREE.Mesh(createSculptedHeadGeometry(isFemale), skinMat);
  sculptedHead.position.y = 0.155;
  sculptedHead.castShadow = true;
  sculptedHead.receiveShadow = true;
  head.add(sculptedHead);

  // Sculpted nasal alar wings for close-up portrait realism
  for (const side of [-1, 1]) {
    const nostrilWing = new THREE.Mesh(new THREE.SphereGeometry(0.0105, 10, 8), skinMat);
    nostrilWing.scale.set(1.1, 0.82, 0.95);
    nostrilWing.position.set(side * 0.012, 0.122, 0.144);
    head.add(nostrilWing);
  }

  // Sculpted Royal Beard & Mustache for Sovereign Royal Monarch
  if (isRoyalMonarch) {
    const beardMat = new THREE.MeshPhysicalMaterial({
      color: '#3B281E',
      roughness: 0.84,
      bumpMap: hairBump,
      bumpScale: 0.008,
    });
    const beardGeo = new THREE.SphereGeometry(0.11, 22, 16, 0, Math.PI * 2, Math.PI * 0.5, Math.PI * 0.5);
    const beard = new THREE.Mesh(beardGeo, beardMat);
    beard.scale.set(0.84, 0.92, 0.94);
    beard.position.set(0, 0.092, 0.025);
    const mustacheL = new THREE.Mesh(new THREE.CapsuleGeometry(0.0085, 0.028, 5, 10), beardMat);
    mustacheL.rotation.z = Math.PI / 2 - 0.16;
    mustacheL.position.set(-0.017, 0.104, 0.132);
    const mustacheR = new THREE.Mesh(new THREE.CapsuleGeometry(0.0085, 0.028, 5, 10), beardMat);
    mustacheR.rotation.z = Math.PI / 2 + 0.16;
    mustacheR.position.set(0.017, 0.104, 0.132);
    head.add(beard, mustacheL, mustacheR);
  }

  // Sculpted Multi-Part Ears (Helix Rim + Inner Concha + Earlobe)
  for (const side of [-1, 1]) {
    const earGroup = new THREE.Group();
    earGroup.position.set(side * (isFemale ? 0.124 : 0.132), 0.146, -0.006);
    earGroup.rotation.y = side * 0.22;

    const earHelix = new THREE.Mesh(new THREE.TorusGeometry(0.022, 0.0075, 10, 18, Math.PI * 1.45), skinMat);
    earHelix.scale.set(0.65, 1.25, 0.85);
    earHelix.rotation.z = side === 1 ? -0.4 : 2.3;

    const earLobe = new THREE.Mesh(new THREE.SphereGeometry(0.013, 10, 8), skinMat);
    earLobe.scale.set(0.55, 1.0, 0.8);
    earLobe.position.set(0, -0.024, 0.003);

    earGroup.add(earHelix, earLobe);
    head.add(earGroup);

    if (isCrimsonHeiress || isStreetMaverick) {
      const earring = new THREE.Mesh(new THREE.OctahedronGeometry(0.009, 1), isCrimsonHeiress ? goldHardwareMat : platinumMat);
      earring.position.set(side * (isFemale ? 0.128 : 0.136), 0.118, 0.002);
      head.add(earring);
    }
  }

  // Photorealistic Multi-Layer Recessed Eyes (Sclera, Radial Iris Texture, Cornea Specular, Eyelids & Lashes)
  const scleraMat = new THREE.MeshPhysicalMaterial({ color: '#F5F7FA', roughness: 0.12, clearcoat: 1.0 });
  const irisHex = isRoyalMonarch ? '#2563EB' : config.faceStyle === 'royal' ? '#1E40AF' : config.faceStyle === 'sharp' ? '#3B281E' : '#4A311E';
  const irisTex = getRealisticIrisTexture(irisHex);
  const irisDiscMat = new THREE.MeshPhysicalMaterial({
    color: '#FFFFFF',
    map: irisTex,
    roughness: 0.05,
    metalness: 0.05,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
  });
  const lashMat = new THREE.MeshStandardMaterial({ color: '#141214', roughness: 0.65 });
  const browMat = new THREE.MeshPhysicalMaterial({
    color: resolvedHairHex,
    roughness: 0.68,
    bumpMap: hairBump,
    bumpScale: 0.005,
  });

  const makeEye = (side: -1 | 1): THREE.Mesh => {
    const eyeMesh = new THREE.Mesh(new THREE.SphereGeometry(0.0195, 18, 16), scleraMat);
    eyeMesh.scale.set(1.06, 0.84, 0.82);
    eyeMesh.position.set(side * 0.046, 0.163, 0.122);

    // Textured radial iris + pupil + dual softbox catchlights
    const irisDisc = new THREE.Mesh(new THREE.CircleGeometry(0.0112, 20), irisDiscMat);
    irisDisc.position.set(0, 0, 0.0192);
    eyeMesh.add(irisDisc);

    // Sculpted Upper & Lower Eyelid Folds + Dark Lash Line
    const upperLid = new THREE.Mesh(
      new THREE.TorusGeometry(0.0205, 0.0046, 8, 18, Math.PI),
      skinMat
    );
    upperLid.position.set(side * 0.046, 0.165, 0.126);
    upperLid.rotation.z = side * 0.08;

    const lashLine = new THREE.Mesh(
      new THREE.TorusGeometry(0.0195, isFemale ? 0.0026 : 0.0018, 6, 16, Math.PI),
      lashMat
    );
    lashLine.position.set(side * 0.046, 0.164, 0.13);
    lashLine.rotation.z = side * 0.08;

    const lowerLid = new THREE.Mesh(
      new THREE.TorusGeometry(0.019, 0.0032, 6, 14, Math.PI),
      skinMat
    );
    lowerLid.rotation.z = Math.PI - side * 0.05;
    lowerLid.position.set(side * 0.046, 0.16, 0.126);

    // Tapered sculpted eyebrow arch
    const browCurve = [
      new THREE.Vector3(side * 0.022, 0.193, 0.134),
      new THREE.Vector3(side * 0.048, 0.199 + (isFemale ? 0.003 : 0), 0.132),
      new THREE.Vector3(side * 0.075, 0.192 - (config.faceStyle === 'sharp' ? 0.003 : 0), 0.118),
    ];
    const brow = new THREE.Mesh(
      createHairStrandGeometry(browCurve, isFemale ? 0.0046 : 0.0068, 0.35, 10),
      browMat
    );

    head.add(upperLid, lashLine, lowerLid, brow);
    return eyeMesh;
  };

  const leftEye = makeEye(-1);
  const rightEye = makeEye(1);
  head.add(leftEye, rightEye);

  // Sculpted Cupid's Bow Upper & Lower Lips
  const lipMat = new THREE.MeshPhysicalMaterial({
    color: isCrimsonHeiress ? '#C42032' : isFemale ? '#AE505C' : '#9F5C52',
    roughness: isCrimsonHeiress ? 0.22 : isFemale ? 0.3 : 0.48,
    clearcoat: isCrimsonHeiress ? 0.72 : isFemale ? 0.45 : 0.14,
  });
  const lipSpan = config.faceStyle === 'friendly' ? 0.028 : 0.024;
  for (const side of [-1, 1]) {
    const upperBow = new THREE.Mesh(new THREE.CapsuleGeometry(0.0052, lipSpan * 0.55, 6, 10), lipMat);
    upperBow.rotation.z = Math.PI / 2 - side * 0.18;
    upperBow.position.set(side * (lipSpan * 0.35), 0.094, 0.128);
    head.add(upperBow);
  }
  const lowerLip = new THREE.Mesh(new THREE.CapsuleGeometry(0.0068, lipSpan * 0.85, 6, 12), lipMat);
  lowerLip.rotation.z = Math.PI / 2;
  lowerLip.position.set(0, 0.085, 0.127);
  head.add(lowerLip);

  // --- STRAND-LAYERED SCULPTED HAIR (TUBE RIBBONS + DIRECTIONAL ANISOTROPY) ---
  const hairStyleKey = hairItem?.styleKey || 'slick';
  const hairCap = new THREE.Mesh(
    new THREE.SphereGeometry(0.149, 30, 22, 0, Math.PI * 2, 0, Math.PI * 0.58),
    hairMat
  );
  hairCap.scale.set(isFemale ? 0.91 : 0.96, 1.12, 1.02);
  hairCap.position.set(0, 0.168, -0.008);
  hairCap.castShadow = true;
  head.add(hairCap);

  if (isCrimsonHeiress) {
    // Layered Flowing Champagne-Blonde Strands sweeping gracefully over left shoulder & framing face
    const strands: { pts: THREE.Vector3[]; r: number }[] = [
      // Right-to-left sweeping crown part & long shoulder cascade (front-left)
      {
        pts: [
          new THREE.Vector3(-0.04, 0.315, 0.03),
          new THREE.Vector3(0.07, 0.285, 0.09),
          new THREE.Vector3(0.122, 0.17, 0.078),
          new THREE.Vector3(0.118, 0.03, 0.085),
          new THREE.Vector3(0.105, -0.1, 0.095),
        ],
        r: 0.038,
      },
      {
        pts: [
          new THREE.Vector3(-0.01, 0.312, 0.055),
          new THREE.Vector3(0.095, 0.255, 0.065),
          new THREE.Vector3(0.138, 0.13, 0.045),
          new THREE.Vector3(0.135, -0.02, 0.065),
          new THREE.Vector3(0.128, -0.13, 0.075),
        ],
        r: 0.034,
      },
      // Opposite side face-framing wave tucked behind right shoulder
      {
        pts: [
          new THREE.Vector3(-0.04, 0.31, 0.045),
          new THREE.Vector3(-0.118, 0.24, 0.065),
          new THREE.Vector3(-0.138, 0.12, 0.015),
          new THREE.Vector3(-0.132, -0.03, -0.04),
          new THREE.Vector3(-0.115, -0.12, -0.06),
        ],
        r: 0.035,
      },
      // Layered back hair volume curtains
      {
        pts: [
          new THREE.Vector3(-0.065, 0.285, -0.06),
          new THREE.Vector3(-0.095, 0.16, -0.12),
          new THREE.Vector3(-0.102, 0.01, -0.115),
          new THREE.Vector3(-0.092, -0.11, -0.1),
        ],
        r: 0.048,
      },
      {
        pts: [
          new THREE.Vector3(0, 0.295, -0.075),
          new THREE.Vector3(0, 0.16, -0.132),
          new THREE.Vector3(0, 0.01, -0.125),
          new THREE.Vector3(0, -0.12, -0.105),
        ],
        r: 0.052,
      },
      {
        pts: [
          new THREE.Vector3(0.065, 0.285, -0.06),
          new THREE.Vector3(0.095, 0.16, -0.12),
          new THREE.Vector3(0.102, 0.01, -0.115),
          new THREE.Vector3(0.095, -0.11, -0.095),
        ],
        r: 0.048,
      },
    ];
    for (const s of strands) {
      const m = new THREE.Mesh(createHairStrandGeometry(s.pts, s.r, 0.32, 18), hairMat);
      m.castShadow = true;
      head.add(m);
    }
  } else if (isPinstripeCeo || isRoyalMonarch || hairStyleKey === 'slick') {
    // Sculpted Executive Side-Parted Layered Hair Strands (multiple sweeping locks across forehead & crown)
    const sweepLocks = [
      [
        new THREE.Vector3(-0.075, 0.275, 0.072),
        new THREE.Vector3(-0.01, 0.312, 0.095),
        new THREE.Vector3(0.078, 0.292, 0.065),
        new THREE.Vector3(0.118, 0.235, 0.005),
      ],
      [
        new THREE.Vector3(-0.06, 0.295, 0.03),
        new THREE.Vector3(0.015, 0.325, 0.045),
        new THREE.Vector3(0.095, 0.285, 0.01),
        new THREE.Vector3(0.125, 0.215, -0.05),
      ],
      [
        new THREE.Vector3(-0.088, 0.265, 0.045),
        new THREE.Vector3(-0.126, 0.228, 0.005),
        new THREE.Vector3(-0.128, 0.17, -0.035),
      ],
    ];
    for (const pts of sweepLocks) {
      const lock = new THREE.Mesh(createHairStrandGeometry(pts, 0.032, 0.38, 14), hairMat);
      lock.castShadow = true;
      head.add(lock);
    }
    // Crisp tapered sideburns
    for (const side of [-1, 1]) {
      const sideburn = new THREE.Mesh(new THREE.CapsuleGeometry(0.012, 0.048, 5, 10), hairMat);
      sideburn.position.set(side * 0.124, 0.172, 0.025);
      head.add(sideburn);
    }
  } else {
    // Custom Fashion Mall Hairstyles enhanced with strand-ribbon layering
    const fringeSweep = new THREE.Mesh(
      createHairStrandGeometry(
        [
          new THREE.Vector3(-0.08, 0.275, 0.075),
          new THREE.Vector3(0.01, 0.305, 0.095),
          new THREE.Vector3(0.095, 0.268, 0.058),
        ],
        0.034,
        0.35,
        14
      ),
      hairMat
    );
    head.add(fringeSweep);

    if (hairStyleKey === 'bob' || hairStyleKey === 'waves') {
      for (const side of [-1, 1]) {
        const waveLock = new THREE.Mesh(
          createHairStrandGeometry(
            [
              new THREE.Vector3(side * 0.09, 0.27, 0.04),
              new THREE.Vector3(side * 0.135, 0.16, 0.015),
              new THREE.Vector3(side * 0.125, 0.04, -0.01),
            ],
            0.038,
            0.34,
            16
          ),
          hairMat
        );
        head.add(waveLock);
      }
      const backWaves = new THREE.Mesh(new THREE.CylinderGeometry(0.135, 0.155, 0.24, 22), hairMat);
      backWaves.scale.set(0.95, 1, 0.56);
      backWaves.position.set(0, 0.078, -0.096);
      head.add(backWaves);
    } else if (hairStyleKey === 'ponytail') {
      const clasp = new THREE.Mesh(new THREE.TorusGeometry(0.042, 0.012, 10, 20), goldHardwareMat);
      clasp.rotation.x = Math.PI / 4;
      clasp.position.set(0, 0.21, -0.158);
      const tail = new THREE.Mesh(
        createHairStrandGeometry(
          [
            new THREE.Vector3(0, 0.21, -0.16),
            new THREE.Vector3(0, 0.14, -0.225),
            new THREE.Vector3(0, 0.01, -0.245),
            new THREE.Vector3(0, -0.12, -0.215),
          ],
          0.048,
          0.22,
          18
        ),
        hairMat
      );
      head.add(clasp, tail);
    } else if (hairStyleKey === 'spiky') {
      for (let s = -2; s <= 2; s++) {
        const lock = new THREE.Mesh(
          createHairStrandGeometry(
            [
              new THREE.Vector3(s * 0.038, 0.275, 0.03),
              new THREE.Vector3(s * 0.048, 0.345 - Math.abs(s) * 0.012, 0.055),
              new THREE.Vector3(s * 0.062, 0.39 - Math.abs(s) * 0.018, 0.072),
            ],
            0.028,
            0.14,
            10
          ),
          hairMat
        );
        head.add(lock);
      }
    }
  }

  // GLASSES
  if (glassItem) {
    if (glassItem.styleKey === 'visor') {
      const visor = new THREE.Mesh(
        new THREE.CylinderGeometry(0.148, 0.148, 0.06, 26, 1, true, -Math.PI * 0.34, Math.PI * 0.68),
        new THREE.MeshPhysicalMaterial({
          color: glassItem.color,
          emissive: glassItem.color,
          emissiveIntensity: 0.9,
          transparent: true,
          opacity: 0.85,
          roughness: 0.06,
          clearcoat: 1.0,
          side: THREE.DoubleSide,
        })
      );
      visor.position.set(0, 0.165, 0.015);
      head.add(visor);
    } else {
      const lensMat = new THREE.MeshPhysicalMaterial({
        color: glassItem.styleKey === 'aviator' ? '#080E1A' : '#E2E8F0',
        metalness: 0.88,
        roughness: 0.08,
        clearcoat: 1.0,
        transparent: glassItem.styleKey === 'frames',
        opacity: glassItem.styleKey === 'frames' ? 0.32 : 0.92,
      });
      const frameMat = new THREE.MeshPhysicalMaterial({
        color: glassItem.accentColor || '#E5BD5C',
        metalness: 0.94,
        roughness: 0.14,
      });
      for (const side of [-1, 1]) {
        const rim = new THREE.Mesh(new THREE.TorusGeometry(0.034, 0.004, 8, 20), frameMat);
        rim.scale.set(1.12, 0.82, 1);
        rim.position.set(side * 0.048, 0.163, 0.148);
        const lens = new THREE.Mesh(new THREE.CircleGeometry(0.032, 18), lensMat);
        lens.scale.set(1.1, 0.8, 1);
        lens.position.set(side * 0.048, 0.163, 0.148);
        head.add(rim, lens);
      }
      const bridge = new THREE.Mesh(new THREE.CylinderGeometry(0.0036, 0.0036, 0.03, 8), frameMat);
      bridge.rotation.z = Math.PI / 2;
      bridge.position.set(0, 0.17, 0.15);
      head.add(bridge);
    }
  }

  // HEADWEAR (Stitched 6-Panel Backwards Snapback / Chased Gothic Ruby Crown / Designer Hats)
  if (isStreetMaverick) {
    const capMat = new THREE.MeshPhysicalMaterial({
      color: '#4B5056',
      roughness: 0.78,
      sheen: 0.28,
      bumpMap: getFabricBumpTexture('cotton'),
      bumpScale: 0.005,
    });
    const capDome = new THREE.Mesh(new THREE.SphereGeometry(0.158, 28, 18, 0, Math.PI * 2, 0, Math.PI * 0.54), capMat);
    capDome.scale.set(0.98, 0.98, 1.05);
    capDome.position.set(0, 0.192, -0.008);
    // Crown top button
    const capButton = new THREE.Mesh(new THREE.SphereGeometry(0.015, 10, 8), capMat);
    capButton.scale.set(1, 0.55, 1);
    capButton.position.set(0, 0.348, -0.008);
    // Curved rear snapback visor
    const rearVisor = new THREE.Mesh(
      new THREE.CylinderGeometry(0.125, 0.142, 0.015, 22, 1, false, Math.PI * 0.65, Math.PI * 0.7),
      capMat
    );
    rearVisor.position.set(0, 0.2, -0.105);
    rearVisor.rotation.x = 0.22;
    // Front snapback cutout strap & stray dark fringe strand matching reference
    const snapStrap = new THREE.Mesh(new THREE.BoxGeometry(0.078, 0.02, 0.014), beltLeatherMat);
    snapStrap.position.set(0, 0.23, 0.145);
    const strayStrand = new THREE.Mesh(
      createHairStrandGeometry(
        [
          new THREE.Vector3(0.038, 0.235, 0.132),
          new THREE.Vector3(0.022, 0.212, 0.138),
          new THREE.Vector3(0.008, 0.194, 0.137),
        ],
        0.008,
        0.2,
        8
      ),
      hairMat
    );
    head.add(capDome, capButton, rearVisor, snapStrap, strayStrand);
  } else if (isRoyalMonarch || hatItem?.styleKey === 'crown') {
    const crownBand = new THREE.Mesh(new THREE.CylinderGeometry(0.138, 0.12, 0.082, 28), goldHardwareMat);
    crownBand.position.y = 0.325;
    const crownRim = new THREE.Mesh(new THREE.TorusGeometry(0.124, 0.011, 10, 28), goldHardwareMat);
    crownRim.rotation.x = Math.PI / 2;
    crownRim.position.y = 0.292;
    head.add(crownBand, crownRim);

    const spikeCount = 8;
    for (let c = 0; c < spikeCount; c++) {
      const ang = (c / spikeCount) * Math.PI * 2;
      const isPrimary = c % 2 === 0;
      const spike = new THREE.Mesh(
        new THREE.ConeGeometry(isPrimary ? 0.028 : 0.019, isPrimary ? 0.132 : 0.084, 6),
        goldHardwareMat
      );
      spike.position.set(Math.cos(ang) * 0.122, isPrimary ? 0.415 : 0.39, Math.sin(ang) * 0.122);
      head.add(spike);
    }
    const crownRuby = new THREE.Mesh(new THREE.OctahedronGeometry(0.022, 1), rubyGemMat);
    crownRuby.position.set(0, 0.335, 0.132);
    head.add(crownRuby);
  } else if (hatItem) {
    const hatMat = new THREE.MeshPhysicalMaterial({
      color: hatItem.color,
      metalness: 0.16,
      roughness: 0.58,
      sheen: 0.5,
    });
    const bandMat = new THREE.MeshPhysicalMaterial({
      color: hatItem.accentColor || '#E5BD5C',
      metalness: 0.88,
      roughness: 0.18,
    });
    if (hatItem.styleKey === 'tophat') {
      const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.225, 0.23, 0.02, 28), hatMat);
      brim.position.y = 0.305;
      const band = new THREE.Mesh(new THREE.CylinderGeometry(0.138, 0.138, 0.045, 28), bandMat);
      band.position.y = 0.335;
      const top = new THREE.Mesh(new THREE.CylinderGeometry(0.148, 0.134, 0.24, 28), hatMat);
      top.position.y = 0.445;
      head.add(brim, band, top);
    } else if (hatItem.styleKey === 'fedora') {
      const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.245, 0.018, 28), hatMat);
      brim.position.y = 0.298;
      const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.118, 0.15, 0.13, 24), hatMat);
      crown.position.y = 0.365;
      const ribbon = new THREE.Mesh(new THREE.CylinderGeometry(0.148, 0.152, 0.035, 24), bandMat);
      ribbon.position.y = 0.32;
      head.add(brim, crown, ribbon);
    } else {
      const beret = new THREE.Mesh(new THREE.SphereGeometry(0.188, 24, 14), hatMat);
      beret.scale.set(1.08, 0.44, 1.08);
      beret.rotation.z = -0.14;
      beret.position.set(0.022, 0.32, -0.015);
      head.add(beret);
    }
  }

  // AURA EFFECTS
  let auraGroup: THREE.Group | null = null;
  if (auraItem) {
    auraGroup = new THREE.Group();
    const auraColor = auraItem.color;
    const ringMat = new THREE.MeshBasicMaterial({
      color: auraColor,
      transparent: true,
      opacity: 0.62,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.43, 0.53, 36), ringMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.028;
    auraGroup.add(ring);

    const shardGeo = new THREE.OctahedronGeometry(0.046, 1);
    const shardMat = new THREE.MeshPhysicalMaterial({
      color: auraItem.accentColor || auraColor,
      emissive: auraColor,
      emissiveIntensity: 0.85,
      roughness: 0.08,
      metalness: 0.72,
      clearcoat: 1.0,
    });
    const shardCount = auraItem.styleKey === 'diamond_orbit' ? 6 : 4;
    for (let i = 0; i < shardCount; i++) {
      const ang = (i / shardCount) * Math.PI * 2;
      const shard = new THREE.Mesh(shardGeo, shardMat);
      shard.position.set(Math.cos(ang) * 0.52, 0.4 + (i % 3) * 0.34, Math.sin(ang) * 0.52);
      auraGroup.add(shard);
    }
    root.add(auraGroup);
  }

  // CELEBRATION / PURCHASE / VICTORY FX BURST GROUP
  const effectGroup = new THREE.Group();
  effectGroup.visible = false;
  const fxColors = [0xf5c84c, 0x00e5ff, 0x00ff9d, 0xa855f7, 0xfef08a];
  const fxGeo = new THREE.OctahedronGeometry(0.05, 1);
  for (let i = 0; i < 10; i++) {
    const p = new THREE.Mesh(
      fxGeo,
      new THREE.MeshBasicMaterial({ color: fxColors[i % fxColors.length], transparent: true, opacity: 0.92 })
    );
    p.userData = { angle: (i / 10) * Math.PI * 2, speed: 1.1 + (i % 3) * 0.4, radius: 0.36 + (i % 2) * 0.2 };
    effectGroup.add(p);
  }
  root.add(effectGroup);

  return {
    root,
    hips,
    spine,
    torso,
    neckJoint,
    head,
    leftEye,
    rightEye,
    leftArm,
    rightArm,
    leftElbow,
    rightElbow,
    leftWrist,
    rightWrist,
    leftLeg,
    rightLeg,
    leftKnee,
    rightKnee,
    leftAnkle,
    rightAnkle,
    wingsLeft,
    wingsRight,
    capeMesh,
    auraGroup,
    effectGroup,
    baseHipsY,
  };
}

/**
 * Realistic multi-joint articulated humanoid kinematics (spine, neck, elbows, wrists, knees, ankles)
 * Supports all 11 animations with smooth damped blending.
 */
export function updateAvatarRigAnimation(
  rig: HumanAvatarRig,
  animState: AvatarAnimState,
  dt: number,
  elapsed: number,
  stateAge: number
): void {
  const damp = (cur: number, tgt: number, lambda = 13) => THREE.MathUtils.damp(cur, tgt, lambda, dt);

  const blinkCycle = elapsed % 3.8;
  const eyeScaleY = blinkCycle > 3.68 ? 0.12 : 0.84;
  rig.leftEye.scale.y = eyeScaleY;
  rig.rightEye.scale.y = eyeScaleY;

  if (rig.auraGroup) {
    rig.auraGroup.rotation.y += dt * 1.25;
    rig.auraGroup.children.forEach((c, idx) => {
      if (idx > 0) {
        c.position.y = 0.44 + (idx % 3) * 0.28 + Math.sin(elapsed * 2.8 + idx) * 0.08;
        c.rotation.y += dt * 2.2;
      }
    });
  }

  if (rig.wingsLeft && rig.wingsRight) {
    const flapSpeed = animState === 'run' || animState === 'victory' ? 10 : animState === 'move' ? 8 : 3.0;
    const flapAmp = animState === 'victory' || animState === 'fashion_pose' ? 0.38 : 0.2;
    const flap = Math.sin(elapsed * flapSpeed) * flapAmp;
    rig.wingsLeft.rotation.y = -0.25 + flap;
    rig.wingsRight.rotation.y = 0.25 - flap;
  }
  if (rig.capeMesh) {
    rig.capeMesh.rotation.x =
      animState === 'run'
        ? 0.48 + Math.sin(elapsed * 14) * 0.08
        : animState === 'move'
        ? 0.28 + Math.sin(elapsed * 10) * 0.06
        : 0.05 + Math.sin(elapsed * 1.8) * 0.025;
  }

  let hipsY = rig.baseHipsY;
  let hipsZ = 0;
  let spineX = 0;
  let spineY = 0;
  let torsoX = 0;
  let torsoY = 0;
  let neckX = 0;
  let headX = 0;
  let headY = 0;

  let lLegX = 0;
  let rLegX = 0;
  let lKneeX = 0.04;
  let rKneeX = 0.04;
  let lAnkleX = 0;
  let rAnkleX = 0;

  let lArmX = 0;
  let rArmX = 0;
  let lArmZ = 0.08;
  let rArmZ = -0.08;
  let lElbowX = -0.18;
  let rElbowX = -0.18;
  let lWristX = 0;
  let rWristX = 0;
  let showFx = false;

  if (animState === 'move') {
    // Natural human stride with realistic knee flexion, heel-toe ankle roll & counter-swinging bent elbows
    const phase = elapsed * 10.5;
    const s = Math.sin(phase);
    const c = Math.cos(phase);
    lLegX = s * 0.52;
    rLegX = -s * 0.52;
    lKneeX = Math.max(0.05, -c * 0.62 + 0.16);
    rKneeX = Math.max(0.05, c * 0.62 + 0.16);
    lAnkleX = s * 0.18 - lKneeX * 0.28;
    rAnkleX = -s * 0.18 - rKneeX * 0.28;

    lArmX = -s * 0.48;
    rArmX = s * 0.48;
    lElbowX = -0.28 - Math.max(0, -s) * 0.36;
    rElbowX = -0.28 - Math.max(0, s) * 0.36;

    hipsY = rig.baseHipsY + Math.abs(Math.sin(phase)) * 0.055;
    hipsZ = s * 0.035;
    spineX = 0.05;
    spineY = s * 0.055;
    torsoY = s * 0.05;
    headY = -s * 0.04;
  } else if (animState === 'run') {
    // Dynamic sprint kinematics with deep knee drive & pumping bent elbows
    const phase = elapsed * 15.5;
    const s = Math.sin(phase);
    const c = Math.cos(phase);
    lLegX = s * 0.85;
    rLegX = -s * 0.85;
    lKneeX = Math.max(0.12, -c * 1.15 + 0.32);
    rKneeX = Math.max(0.12, c * 1.15 + 0.32);
    lAnkleX = s * 0.28 - lKneeX * 0.22;
    rAnkleX = -s * 0.28 - rKneeX * 0.22;

    lArmX = -s * 0.82;
    rArmX = s * 0.82;
    lElbowX = -1.05 - Math.max(0, -s) * 0.35;
    rElbowX = -1.05 - Math.max(0, s) * 0.35;

    hipsY = rig.baseHipsY + Math.abs(Math.sin(phase)) * 0.11;
    hipsZ = s * 0.05;
    spineX = 0.16;
    torsoX = 0.06;
    spineY = s * 0.09;
    torsoY = s * 0.08;
    neckX = -0.14;
  } else if (animState === 'turn') {
    const spin = Math.sin(elapsed * 3.0);
    spineY = spin * 0.32;
    torsoY = spin * 0.38;
    headY = spin * 0.34;
    lArmZ = 0.18;
    rArmZ = -0.18;
    lElbowX = -0.26;
    rElbowX = -0.26;
    hipsY = rig.baseHipsY + Math.abs(Math.cos(elapsed * 3.0)) * 0.02;
  } else if (animState === 'dice_roll') {
    const shake = Math.sin(elapsed * 18);
    rArmX = -1.12 + shake * 0.28;
    rArmZ = -0.24;
    rElbowX = -1.18 + shake * 0.32;
    rWristX = shake * 0.35;
    lArmX = -0.32;
    lElbowX = -0.52;
    spineX = 0.1;
    torsoY = -0.2 + shake * 0.07;
    lKneeX = 0.14;
    rKneeX = 0.14;
    hipsY = rig.baseHipsY - 0.035 + Math.abs(shake) * 0.03;
  } else if (animState === 'landing') {
    const t = Math.min(1, stateAge / 0.55);
    const bounce = Math.sin(t * Math.PI);
    hipsY = rig.baseHipsY + bounce * 0.18 - (1 - bounce) * 0.04;
    lLegX = -bounce * 0.28;
    rLegX = bounce * 0.28;
    lKneeX = 0.38 * (1 - bounce) + 0.12;
    rKneeX = 0.38 * (1 - bounce) + 0.12;
    lArmZ = 0.38 * bounce + 0.12;
    rArmZ = -0.38 * bounce - 0.12;
    lElbowX = -0.45;
    rElbowX = -0.45;
  } else if (animState === 'purchase') {
    const cheer = Math.sin(elapsed * 8) * 0.2;
    hipsY = rig.baseHipsY + Math.abs(Math.sin(elapsed * 6)) * 0.1;
    rArmX = -2.25 + cheer;
    lArmX = -1.95 - cheer;
    rArmZ = -0.32;
    lArmZ = 0.32;
    lElbowX = -0.42;
    rElbowX = -0.38;
    spineX = -0.05;
    headY = Math.sin(elapsed * 4) * 0.16;
    showFx = true;
  } else if (animState === 'victory') {
    const beat = elapsed * 7.2;
    const hop = Math.abs(Math.sin(beat));
    hipsY = rig.baseHipsY + hop * 0.19;
    spineY = Math.sin(beat * 0.5) * 0.2;
    torsoY = Math.sin(beat * 0.5) * 0.2;
    lArmX = -2.42 + Math.sin(beat) * 0.28;
    rArmX = -2.42 - Math.sin(beat) * 0.28;
    lArmZ = 0.38;
    rArmZ = -0.38;
    lElbowX = -0.35 - Math.abs(Math.sin(beat)) * 0.3;
    rElbowX = -0.35 - Math.abs(Math.cos(beat)) * 0.3;
    lLegX = Math.sin(beat) * 0.26;
    rLegX = -Math.sin(beat) * 0.26;
    lKneeX = hop * 0.35 + 0.08;
    rKneeX = hop * 0.35 + 0.08;
    headY = Math.sin(beat * 0.7) * 0.2;
    showFx = true;
  } else if (animState === 'defeat') {
    hipsY = rig.baseHipsY - 0.1;
    spineX = 0.2;
    torsoX = 0.14;
    neckX = 0.16;
    headX = 0.22;
    lKneeX = 0.28;
    rKneeX = 0.28;
    lArmX = 0.24;
    rArmX = 0.24;
    lElbowX = -0.14;
    rElbowX = -0.14;
    lArmZ = 0.04;
    rArmZ = -0.04;
  } else if (animState === 'greeting') {
    const wave = Math.sin(elapsed * 9) * 0.3;
    rArmX = -2.15;
    rArmZ = -0.32 + wave * 0.5;
    rElbowX = -0.68 + wave * 0.38;
    rWristX = wave * 0.25;
    lArmZ = 0.12;
    lElbowX = -0.22;
    headY = Math.sin(elapsed * 2.5) * 0.14;
    hipsY = rig.baseHipsY + Math.sin(elapsed * 3) * 0.018;
  } else if (animState === 'fashion_pose') {
    spineY = 0.14 + Math.sin(elapsed * 1.1) * 0.05;
    torsoY = 0.14 + Math.sin(elapsed * 1.1) * 0.05;
    headY = -0.2;
    lArmX = -0.12;
    lArmZ = 0.28;
    lElbowX = -0.78;
    rArmX = -0.06;
    rArmZ = -0.15;
    rElbowX = -0.22;
    lLegX = -0.12;
    lKneeX = 0.18;
    rLegX = 0.1;
    rKneeX = 0.04;
    hipsZ = 0.045;
    hipsY = rig.baseHipsY + 0.008 + Math.sin(elapsed * 1.9) * 0.008;
    showFx = false;
  } else {
    // Realistic Standing Executive Idle: subtle chest breathing, relaxed bent elbows, micro head turn
    const breath = Math.sin(elapsed * 1.9) * 0.012;
    hipsY = rig.baseHipsY + breath * 0.65;
    spineX = breath * 1.1;
    torsoY = Math.sin(elapsed * 0.72) * 0.028;
    headY = Math.sin(elapsed * 0.78) * 0.085;
    lArmX = Math.sin(elapsed * 1.5) * 0.022;
    rArmX = -Math.sin(elapsed * 1.5) * 0.022;
    lArmZ = 0.08 + breath;
    rArmZ = -0.08 - breath;
    lElbowX = -0.19 - breath * 1.5;
    rElbowX = -0.19 - breath * 1.5;
    lKneeX = 0.045;
    rKneeX = 0.045;
  }

  rig.hips.position.y = damp(rig.hips.position.y, hipsY);
  rig.hips.rotation.z = damp(rig.hips.rotation.z, hipsZ);
  rig.spine.rotation.x = damp(rig.spine.rotation.x, spineX);
  rig.spine.rotation.y = damp(rig.spine.rotation.y, spineY);
  rig.torso.rotation.x = damp(rig.torso.rotation.x, torsoX);
  rig.torso.rotation.y = damp(rig.torso.rotation.y, torsoY);
  rig.neckJoint.rotation.x = damp(rig.neckJoint.rotation.x, neckX);
  rig.head.rotation.x = damp(rig.head.rotation.x, headX);
  rig.head.rotation.y = damp(rig.head.rotation.y, headY);

  rig.leftLeg.rotation.x = damp(rig.leftLeg.rotation.x, lLegX);
  rig.rightLeg.rotation.x = damp(rig.rightLeg.rotation.x, rLegX);
  rig.leftKnee.rotation.x = damp(rig.leftKnee.rotation.x, lKneeX);
  rig.rightKnee.rotation.x = damp(rig.rightKnee.rotation.x, rKneeX);
  rig.leftAnkle.rotation.x = damp(rig.leftAnkle.rotation.x, lAnkleX);
  rig.rightAnkle.rotation.x = damp(rig.rightAnkle.rotation.x, rAnkleX);

  rig.leftArm.rotation.x = damp(rig.leftArm.rotation.x, lArmX);
  rig.rightArm.rotation.x = damp(rig.rightArm.rotation.x, rArmX);
  rig.leftArm.rotation.z = damp(rig.leftArm.rotation.z, lArmZ);
  rig.rightArm.rotation.z = damp(rig.rightArm.rotation.z, rArmZ);
  rig.leftElbow.rotation.x = damp(rig.leftElbow.rotation.x, lElbowX);
  rig.rightElbow.rotation.x = damp(rig.rightElbow.rotation.x, rElbowX);
  rig.leftWrist.rotation.x = damp(rig.leftWrist.rotation.x, lWristX);
  rig.rightWrist.rotation.x = damp(rig.rightWrist.rotation.x, rWristX);

  rig.effectGroup.visible = showFx;
  if (showFx) {
    rig.effectGroup.children.forEach((child, idx) => {
      const ud = child.userData as { angle: number; speed: number; radius: number };
      const p = (elapsed * ud.speed + idx * 0.13) % 1.5;
      const a = ud.angle + elapsed * 2.4;
      child.position.set(
        Math.cos(a) * (ud.radius + p * 0.24),
        0.34 + p * 1.4,
        Math.sin(a) * (ud.radius + p * 0.24)
      );
      child.rotation.x += dt * 4.2;
      child.rotation.y += dt * 4.2;
    });
  }
}
