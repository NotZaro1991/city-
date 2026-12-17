import * as THREE from 'three';
import type { VisualModelId } from '../shared/empireTypes';

export function detectSoftwareWebGL(renderer: THREE.WebGLRenderer): boolean {
  try {
    const gl = renderer.getContext();
    const debugInfo = gl.getExtension('WEBGL_debug_renderer_info');
    if (!debugInfo) return false;
    const rendererStr = String(gl.getParameter(debugInfo.UNMASKED_RENDERER_WEBGL) || '');
    return /swiftshader|llvmpipe|software|mesa|angle.*swiftshader/i.test(rendererStr);
  } catch {
    return false;
  }
}

export function disposeObject3D(root: THREE.Object3D): void {
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.geometry) {
      mesh.geometry.dispose();
    }
    if (mesh.material) {
      if (Array.isArray(mesh.material)) {
        mesh.material.forEach((m) => m.dispose());
      } else {
        mesh.material.dispose();
      }
    }
  });
}

function makeMat(
  color: THREE.ColorRepresentation,
  roughness: number,
  metalness: number,
  extra?: Partial<THREE.MeshStandardMaterialParameters>
): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color,
    roughness,
    metalness,
    ...extra,
  });
}

function addPart(
  parent: THREE.Group,
  geo: THREE.BufferGeometry,
  mat: THREE.Material,
  x: number,
  y: number,
  z: number,
  rotY = 0,
  isWindow = false
): THREE.Mesh {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.rotation.y = rotY;
  m.castShadow = true;
  m.receiveShadow = true;
  if (isWindow) {
    m.userData.isWindowEmissive = true;
  }
  parent.add(m);
  return m;
}

/**
 * Builds a composite PBR procedural 3D miniature model grounded at y = 0.
 * Scales architectural height, trim detailing, and prestige crowns by assetLevel (1..5).
 */
export function buildEmpireAssetModel3D(
  modelId: VisualModelId,
  assetLevel = 1,
  accentHex = '#D4AF37',
  isNight = false
): THREE.Group {
  const level = Math.max(1, Math.min(5, Math.floor(assetLevel)));
  const root = new THREE.Group();
  const accent = new THREE.Color(accentHex);

  const concreteMat = makeMat(0xe2e8f0, 0.72, 0.08);
  const darkSlateMat = makeMat(0x1e293b, 0.48, 0.32);
  const warmStoneMat = makeMat(0xd6c7b2, 0.78, 0.05);
  const goldMat = makeMat(0xd4af37, 0.24, 0.88, {
    emissive: new THREE.Color(0x5a4208),
    emissiveIntensity: isNight ? 0.45 : 0.12,
  });
  const glassMat = makeMat(0x38bdf8, 0.12, 0.72, {
    emissive: new THREE.Color(isNight ? 0x00d8ff : 0x0b2540),
    emissiveIntensity: isNight ? 0.9 : 0.14,
  });
  const warmWindowMat = makeMat(0xfef08a, 0.18, 0.4, {
    emissive: new THREE.Color(0xffbe55),
    emissiveIntensity: isNight ? 1.25 : 0.18,
  });
  const accentMat = makeMat(accent, 0.28, 0.65, {
    emissive: accent,
    emissiveIntensity: isNight ? 0.75 : 0.18,
  });
  const lawnMat = makeMat(0x1f6b47, 0.88, 0.02);
  const waterMat = makeMat(0x0ea5e9, 0.1, 0.45, {
    emissive: new THREE.Color(0x0369a1),
    emissiveIntensity: isNight ? 0.4 : 0.12,
  });

  // Grounded Luxury Plinth Base (bottom sits strictly at y = 0)
  addPart(root, new THREE.BoxGeometry(2.6, 0.16, 2.6), darkSlateMat, 0, 0.08, 0);
  addPart(root, new THREE.BoxGeometry(2.7, 0.04, 2.7), goldMat, 0, 0.02, 0);

  const baseH = 0.16;

  switch (modelId) {
    case 'villa_modern':
    case 'mansion_estate': {
      const isMansion = modelId === 'mansion_estate';
      // Lawn courtyard + pool
      addPart(root, new THREE.BoxGeometry(2.44, 0.05, 2.44), lawnMat, 0, baseH + 0.025, 0);
      addPart(root, new THREE.BoxGeometry(0.95, 0.06, 0.62), waterMat, 0.56, baseH + 0.035, 0.68);
      // Main wings
      const mainH = (isMansion ? 0.72 : 0.52) + level * 0.1;
      addPart(root, new THREE.BoxGeometry(1.5, mainH, 1.15), warmStoneMat, -0.32, baseH + mainH / 2, -0.25);
      addPart(root, new THREE.BoxGeometry(0.95, mainH * 0.75, 0.85), concreteMat, 0.55, baseH + (mainH * 0.75) / 2, -0.45);
      // Panoramic windows
      addPart(root, new THREE.BoxGeometry(1.25, mainH * 0.45, 0.08), warmWindowMat, -0.32, baseH + mainH * 0.55, 0.32, 0, true);
      // Overhanging architectural roof
      addPart(root, new THREE.BoxGeometry(1.75, 0.09, 1.38), darkSlateMat, -0.32, baseH + mainH + 0.045, -0.25);
      if (isMansion || level >= 3) {
        addPart(root, new THREE.BoxGeometry(1.05, 0.42, 0.85), concreteMat, -0.32, baseH + mainH + 0.28, -0.3);
        addPart(root, new THREE.BoxGeometry(0.84, 0.22, 0.08), warmWindowMat, -0.32, baseH + mainH + 0.28, 0.13, 0, true);
        addPart(root, new THREE.BoxGeometry(1.22, 0.07, 1.0), goldMat, -0.32, baseH + mainH + 0.52, -0.3);
      }
      // Cypress trees
      for (const [tx, tz] of [[-1.02, 0.85], [1.02, -0.95]]) {
        addPart(root, new THREE.CylinderGeometry(0.04, 0.06, 0.25, 6), makeMat(0x5c3d2e, 0.9, 0), tx, baseH + 0.13, tz);
        addPart(root, new THREE.ConeGeometry(0.18, 0.55, 7), makeMat(0x166534, 0.82, 0.02), tx, baseH + 0.45, tz);
      }
      break;
    }

    case 'condo_glass_tower':
    case 'sky_penthouse_tower': {
      const isPenthouse = modelId === 'sky_penthouse_tower';
      const towerH = (isPenthouse ? 2.15 : 1.55) + level * 0.34;
      // Podium lobby
      addPart(root, new THREE.BoxGeometry(2.15, 0.34, 2.05), darkSlateMat, 0, baseH + 0.17, 0);
      addPart(root, new THREE.BoxGeometry(1.9, 0.18, 2.1), warmWindowMat, 0, baseH + 0.16, 0, 0, true);
      // Main residential shaft
      addPart(root, new THREE.BoxGeometry(1.42, towerH, 1.32), concreteMat, 0, baseH + 0.34 + towerH / 2, 0);
      // Layered glass window ribbons + balconies
      const floors = 3 + level;
      for (let i = 0; i < floors; i++) {
        const fy = baseH + 0.52 + (i / floors) * (towerH - 0.22);
        addPart(root, new THREE.BoxGeometry(1.48, 0.11, 1.38), i % 2 === 0 ? glassMat : warmWindowMat, 0, fy, 0, 0, true);
      }
      // Crown terrace & spire
      addPart(root, new THREE.BoxGeometry(1.56, 0.1, 1.46), goldMat, 0, baseH + 0.34 + towerH + 0.05, 0);
      if (isPenthouse || level >= 3) {
        addPart(root, new THREE.CylinderGeometry(0.42, 0.48, 0.18, 12), darkSlateMat, 0, baseH + 0.34 + towerH + 0.18, 0);
        addPart(root, new THREE.TorusGeometry(0.32, 0.03, 8, 20), accentMat, 0, baseH + 0.34 + towerH + 0.28, 0);
      }
      break;
    }

    case 'prime_land_park':
    case 'waterfront_land': {
      const isWater = modelId === 'waterfront_land';
      addPart(root, new THREE.BoxGeometry(2.45, 0.08, 2.45), lawnMat, 0, baseH + 0.04, 0);
      if (isWater) {
        addPart(root, new THREE.BoxGeometry(2.42, 0.09, 0.95), waterMat, 0, baseH + 0.045, 0.72);
        // Timber pier
        addPart(root, new THREE.BoxGeometry(0.45, 0.08, 0.92), warmStoneMat, 0, baseH + 0.1, 0.55);
      } else {
        // Central stone fountain plaza
        addPart(root, new THREE.CylinderGeometry(0.62, 0.68, 0.12, 16), concreteMat, 0, baseH + 0.12, 0);
        addPart(root, new THREE.CylinderGeometry(0.48, 0.48, 0.06, 16), waterMat, 0, baseH + 0.18, 0);
      }
      // Corner golden boundary bollards & landscaped trees
      const treeSpots: [number, number][] = [[-0.85, -0.75], [0.85, -0.75], [-0.82, 0.15], [0.82, 0.15]];
      for (const [tx, tz] of treeSpots) {
        addPart(root, new THREE.CylinderGeometry(0.05, 0.07, 0.28, 6), makeMat(0x5c3d2e, 0.9, 0), tx, baseH + 0.18, tz);
        addPart(root, new THREE.DodecahedronGeometry(0.24 + level * 0.02, 0), makeMat(0x15803d, 0.85, 0.02), tx, baseH + 0.46, tz);
      }
      // Architectural pavilion at higher levels
      addPart(root, new THREE.BoxGeometry(0.85, 0.06, 0.85), goldMat, 0, baseH + 0.65 + level * 0.05, -0.55);
      for (const [px, pz] of [[-0.34, -0.88], [0.34, -0.88], [-0.34, -0.22], [0.34, -0.22]]) {
        addPart(root, new THREE.CylinderGeometry(0.04, 0.04, 0.56 + level * 0.05, 8), concreteMat, px, baseH + 0.36, pz);
      }
      break;
    }

    case 'boutique_hotel':
    case 'grand_resort_hotel': {
      const isResort = modelId === 'grand_resort_hotel';
      const h = (isResort ? 1.8 : 1.25) + level * 0.28;
      // Grand entrance canopy + pool terrace
      addPart(root, new THREE.BoxGeometry(2.38, 0.22, 2.32), warmStoneMat, 0, baseH + 0.11, 0);
      addPart(root, new THREE.BoxGeometry(1.1, 0.07, 0.55), waterMat, 0, baseH + 0.23, 0.78);
      // Curved twin hotel wings
      addPart(root, new THREE.BoxGeometry(1.85, h, 0.98), concreteMat, 0, baseH + 0.22 + h / 2, -0.3);
      if (isResort) {
        addPart(root, new THREE.BoxGeometry(0.65, h * 0.78, 1.32), warmStoneMat, -0.82, baseH + 0.22 + (h * 0.78) / 2, 0.05);
        addPart(root, new THREE.BoxGeometry(0.65, h * 0.78, 1.32), warmStoneMat, 0.82, baseH + 0.22 + (h * 0.78) / 2, 0.05);
      }
      // Warm hospitality window bands
      const rows = 3 + level;
      for (let i = 0; i < rows; i++) {
        const y = baseH + 0.4 + (i / rows) * (h - 0.2);
        addPart(root, new THREE.BoxGeometry(1.9, 0.1, 1.02), warmWindowMat, 0, y, -0.3, 0, true);
      }
      // Golden Rooftop Crown Sign
      addPart(root, new THREE.BoxGeometry(1.96, 0.12, 1.08), goldMat, 0, baseH + 0.22 + h + 0.06, -0.3);
      addPart(root, new THREE.BoxGeometry(0.95, 0.18, 0.14), accentMat, 0, baseH + 0.22 + h + 0.22, 0.12, 0, true);
      break;
    }

    case 'tech_corp_hq':
    case 'global_bank_tower': {
      const isBank = modelId === 'global_bank_tower';
      const mainH = (isBank ? 2.45 : 1.85) + level * 0.36;
      // Monumental granite base
      addPart(root, new THREE.BoxGeometry(2.24, 0.42, 2.24), darkSlateMat, 0, baseH + 0.21, 0);
      // Stepped glass skyscraper body
      addPart(root, new THREE.BoxGeometry(1.62, mainH * 0.68, 1.62), glassMat, 0, baseH + 0.42 + (mainH * 0.68) / 2, 0, 0, true);
      addPart(root, new THREE.BoxGeometry(1.18, mainH * 0.36, 1.18), darkSlateMat, 0, baseH + 0.42 + mainH * 0.68 + (mainH * 0.36) / 2, 0);
      // Vertical structural fins
      for (const sx of [-0.78, 0, 0.78]) {
        addPart(root, new THREE.BoxGeometry(0.1, mainH * 0.72, 1.68), isBank ? goldMat : concreteMat, sx, baseH + 0.42 + (mainH * 0.72) / 2, 0);
      }
      // Luminous crown accent & comms spire
      addPart(root, new THREE.BoxGeometry(1.26, 0.12, 1.26), accentMat, 0, baseH + 0.42 + mainH + 0.05, 0, 0, true);
      addPart(root, new THREE.CylinderGeometry(0.03, 0.08, 0.72 + level * 0.1, 8), goldMat, 0, baseH + 0.42 + mainH + 0.44, 0);
      break;
    }

    case 'smart_factory_plant':
    case 'clean_energy_gigafactory': {
      const isGiga = modelId === 'clean_energy_gigafactory';
      const hallH = 0.82 + level * 0.12;
      // Main industrial production hall
      addPart(root, new THREE.BoxGeometry(2.15, hallH, 1.48), darkSlateMat, 0, baseH + hallH / 2, -0.15);
      // Sawtooth roof + solar panel arrays
      for (let i = -1; i <= 1; i++) {
        addPart(root, new THREE.BoxGeometry(0.6, 0.08, 1.38), glassMat, i * 0.68, baseH + hallH + 0.07, -0.15, 0, true);
      }
      // Twin twin-band silos / clean energy turbines
      for (const sx of [-0.72, -0.22]) {
        addPart(root, new THREE.CylinderGeometry(0.15, 0.2, 1.18 + level * 0.18, 12), concreteMat, sx, baseH + 0.59 + level * 0.09, -0.78);
        addPart(root, new THREE.CylinderGeometry(0.17, 0.17, 0.1, 12), accentMat, sx, baseH + 1.05 + level * 0.16, -0.78, 0, true);
      }
      // Loading bay & glowing control room
      addPart(root, new THREE.BoxGeometry(0.85, 0.42, 0.6), concreteMat, 0.58, baseH + 0.21, 0.72);
      addPart(root, new THREE.BoxGeometry(0.68, 0.18, 0.08), warmWindowMat, 0.58, baseH + 0.26, 1.02, 0, true);
      if (isGiga) {
        addPart(root, new THREE.TorusGeometry(0.32, 0.05, 8, 18), accentMat, 0.65, baseH + hallH + 0.42, -0.65, 0, true);
      }
      break;
    }

    case 'stock_exchange_obelisk': {
      const obH = 1.65 + level * 0.28;
      // Stepped financial amphitheater
      addPart(root, new THREE.CylinderGeometry(1.12, 1.24, 0.26, 8), darkSlateMat, 0, baseH + 0.13, 0);
      addPart(root, new THREE.CylinderGeometry(0.85, 0.96, 0.22, 8), goldMat, 0, baseH + 0.36, 0);
      // Crystalline obelisk monument
      addPart(root, new THREE.CylinderGeometry(0.12, 0.48, obH, 4), glassMat, 0, baseH + 0.47 + obH / 2, 0, Math.PI / 4, true);
      // Floating orbital ticker rings
      addPart(root, new THREE.TorusGeometry(0.68, 0.04, 8, 28), accentMat, 0, baseH + 0.95, 0, 0, true);
      addPart(root, new THREE.TorusGeometry(0.52, 0.035, 8, 24), goldMat, 0, baseH + 1.45, 0);
      break;
    }

    case 'sovereign_bond_vault': {
      const vaultH = 1.05 + level * 0.16;
      // Neoclassical granite steps & columns
      addPart(root, new THREE.BoxGeometry(2.2, 0.26, 2.0), warmStoneMat, 0, baseH + 0.13, 0);
      addPart(root, new THREE.BoxGeometry(1.76, vaultH, 1.42), darkSlateMat, 0, baseH + 0.26 + vaultH / 2, -0.08);
      for (const cx of [-0.72, -0.24, 0.24, 0.72]) {
        addPart(root, new THREE.CylinderGeometry(0.08, 0.09, vaultH, 10), concreteMat, cx, baseH + 0.26 + vaultH / 2, 0.72);
      }
      // Golden vault seal & pediment roof
      addPart(root, new THREE.CylinderGeometry(0.32, 0.32, 0.12, 18), goldMat, 0, baseH + 0.26 + vaultH * 0.52, 0.65);
      addPart(root, new THREE.ConeGeometry(1.38, 0.52, 4), goldMat, 0, baseH + 0.26 + vaultH + 0.26, 0, Math.PI / 4);
      break;
    }

    case 'hypercar_gallery':
    case 'superyacht_marina': {
      const isYacht = modelId === 'superyacht_marina';
      if (isYacht) {
        // Luxury marina basin + docked superyacht
        addPart(root, new THREE.BoxGeometry(2.38, 0.14, 2.38), waterMat, 0, baseH + 0.07, 0);
        addPart(root, new THREE.BoxGeometry(2.38, 0.2, 0.52), warmStoneMat, 0, baseH + 0.12, -0.92);
        // Superyacht hull + multi-tier deck
        addPart(root, new THREE.BoxGeometry(1.85, 0.28, 0.64), concreteMat, 0, baseH + 0.24, 0.18);
        addPart(root, new THREE.ConeGeometry(0.34, 0.52, 4), concreteMat, 1.15, baseH + 0.24, 0.18, Math.PI / 4);
        addPart(root, new THREE.BoxGeometry(1.22, 0.22 + level * 0.05, 0.5), glassMat, -0.1, baseH + 0.48, 0.18, 0, true);
        addPart(root, new THREE.BoxGeometry(0.75, 0.14, 0.36), goldMat, -0.15, baseH + 0.66 + level * 0.05, 0.18);
      } else {
        // Glass showroom pavilion + sculpted hypercar centerpiece
        addPart(root, new THREE.CylinderGeometry(1.12, 1.18, 0.16, 24), darkSlateMat, 0, baseH + 0.08, 0);
        addPart(root, new THREE.CylinderGeometry(0.95, 0.95, 0.06, 24), goldMat, 0, baseH + 0.18, 0);
        // Sculpted hypercar silhouette
        addPart(root, new THREE.BoxGeometry(1.38, 0.24, 0.66), accentMat, 0, baseH + 0.36, 0);
        addPart(root, new THREE.BoxGeometry(0.68, 0.18, 0.54), glassMat, -0.05, baseH + 0.54, 0, 0, true);
        // Illuminated canopy ring
        addPart(root, new THREE.TorusGeometry(1.04, 0.05, 10, 28), goldMat, 0, baseH + 1.05 + level * 0.08, 0);
        for (const angle of [0, Math.PI * 0.5, Math.PI, Math.PI * 1.5]) {
          addPart(
            root,
            new THREE.CylinderGeometry(0.04, 0.05, 0.92 + level * 0.08, 8),
            darkSlateMat,
            Math.cos(angle) * 1.02,
            baseH + 0.56,
            Math.sin(angle) * 1.02
          );
        }
      }
      break;
    }

    case 'royal_art_pavilion':
    case 'celestial_crown_monument':
    default: {
      const isCrown = modelId === 'celestial_crown_monument';
      addPart(root, new THREE.CylinderGeometry(1.06, 1.2, 0.32, 12), darkSlateMat, 0, baseH + 0.16, 0);
      addPart(root, new THREE.CylinderGeometry(0.84, 0.94, 0.24, 12), goldMat, 0, baseH + 0.44, 0);
      if (isCrown) {
        // Golden imperial crown sculpture with glowing diamond core
        addPart(root, new THREE.TorusGeometry(0.56, 0.1, 10, 24), goldMat, 0, baseH + 0.86, 0);
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * Math.PI * 2;
          addPart(
            root,
            new THREE.ConeGeometry(0.12, 0.52 + level * 0.08, 5),
            goldMat,
            Math.cos(a) * 0.52,
            baseH + 1.15 + level * 0.04,
            Math.sin(a) * 0.52
          );
        }
        addPart(root, new THREE.OctahedronGeometry(0.36 + level * 0.04, 0), glassMat, 0, baseH + 1.48 + level * 0.08, 0, 0, true);
      } else {
        // Avant-garde museum dome & golden sculpture
        addPart(root, new THREE.SphereGeometry(0.76, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.55), concreteMat, 0, baseH + 0.54, 0);
        addPart(root, new THREE.TorusKnotGeometry(0.28 + level * 0.03, 0.07, 42, 8), accentMat, 0, baseH + 1.42 + level * 0.06, 0, 0, true);
      }
      break;
    }
  }

  return root;
}
