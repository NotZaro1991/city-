import * as THREE from 'three';
import type { NeonBusinessCategoryId } from '../shared/neonCatalog';

export interface BusinessModel3DHandle {
  group: THREE.Group;
  update: (elapsed: number) => void;
  dispose: () => void;
}

/**
 * Handcrafted, architecturally distinct 3D PBR miniature buildings for all 15 business categories.
 * Guarantees 100% unique visual identity for every business category (zero image reuse!).
 */
export function createBusinessModel3D(categoryId: NeonBusinessCategoryId): BusinessModel3DHandle {
  const group = new THREE.Group();
  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const animators: ((t: number) => void)[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    materials.push(m);
    return m;
  };

  const addBox = (
    w: number,
    h: number,
    d: number,
    x: number,
    y: number,
    z: number,
    mat: THREE.Material,
    rotY = 0
  ) => {
    const mesh = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w, h, d)), mat);
    mesh.position.set(x, y, z);
    mesh.rotation.y = rotY;
    group.add(mesh);
    return mesh;
  };

  const addCyl = (
    rt: number,
    rb: number,
    h: number,
    seg: number,
    x: number,
    y: number,
    z: number,
    mat: THREE.Material
  ) => {
    const mesh = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(rt, rb, h, seg)), mat);
    mesh.position.set(x, y, z);
    group.add(mesh);
    return mesh;
  };

  // Shared Neon Pedestal Base
  const baseMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      metalness: 0.5,
      roughness: 0.45,
    })
  );
  const rimCyanMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x00f5ff,
      emissive: 0x00f5ff,
      emissiveIntensity: 1.4,
      roughness: 0.2,
    })
  );
  const rimMagentaMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xff28c8,
      emissive: 0xff28c8,
      emissiveIntensity: 1.3,
      roughness: 0.2,
    })
  );
  const rimGoldMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffd700,
      emissive: 0xf59e0b,
      emissiveIntensity: 1.2,
      metalness: 0.8,
      roughness: 0.2,
    })
  );
  const glassBlueMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0x38bdf8,
      emissive: 0x0284c7,
      emissiveIntensity: 0.48,
      metalness: 0.2,
      roughness: 0.12,
      clearcoat: 1,
    })
  );
  const warmGlowMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xfef3c7,
      emissive: 0xf59e0b,
      emissiveIntensity: 1.15,
      roughness: 0.25,
    })
  );

  // Pedestal slab + neon rim
  addBox(3.4, 0.24, 3.4, 0, -0.12, 0, baseMat);
  addBox(3.48, 0.06, 3.48, 0, -0.22, 0, rimCyanMat);

  switch (categoryId) {
    case 'restaurant': {
      // Modern Fine-Dining Bistro with red/cream striped awning & glowing rooftop neon crest
      const wallMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xfef2f2, roughness: 0.4 }));
      const roofMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.35 }));
      const stripeRed = trackMat(new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0x991b1b, emissiveIntensity: 0.35 }));
      const stripeWhite = trackMat(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.3 }));

      addBox(2.3, 1.5, 1.9, 0, 0.75, -0.2, wallMat);
      addBox(2.45, 0.22, 2.05, 0, 1.6, -0.2, roofMat);
      // Warm bistro front windows
      addBox(1.85, 0.82, 0.08, 0, 0.62, 0.76, warmGlowMat);
      // Striped canopy awning
      for (let i = -4; i <= 4; i++) {
        const m = i % 2 === 0 ? stripeRed : stripeWhite;
        const slat = addBox(0.24, 0.1, 0.72, i * 0.24, 1.16, 1.02, m);
        slat.rotation.x = 0.28;
      }
      // Rooftop neon marquee sign
      addBox(1.5, 0.46, 0.14, 0, 2.0, 0.1, rimMagentaMat);
      addBox(1.36, 0.32, 0.16, 0, 2.0, 0.1, warmGlowMat);
      // Outdoor dining tables
      addCyl(0.26, 0.26, 0.05, 12, -0.75, 0.32, 1.18, stripeWhite);
      addCyl(0.05, 0.05, 0.32, 8, -0.75, 0.16, 1.18, baseMat);
      addCyl(0.26, 0.26, 0.05, 12, 0.75, 0.32, 1.18, stripeWhite);
      addCyl(0.05, 0.05, 0.32, 8, 0.75, 0.16, 1.18, baseMat);
      break;
    }

    case 'cafe': {
      // Specialty Timber & Glass Cafe with iconic sculptural 3D Steaming Coffee Cup on roof!
      const woodMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.55 }));
      const creamMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xfffbeb, roughness: 0.35 }));
      const cupMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xfef3c7, emissive: 0xd97706, emissiveIntensity: 0.35, roughness: 0.22 }));

      addBox(2.15, 1.32, 1.85, 0, 0.66, -0.15, woodMat);
      addBox(1.85, 0.85, 1.9, 0, 0.56, -0.15, warmGlowMat);
      addBox(2.35, 0.18, 2.05, 0, 1.4, -0.15, creamMat);
      // Neon amber roof strip
      addBox(2.4, 0.07, 2.1, 0, 1.5, -0.15, rimGoldMat);
      // Iconic giant 3D coffee cup sculpture on rooftop
      addCyl(0.46, 0.34, 0.68, 20, 0, 1.86, -0.1, cupMat);
      const handleGeo = trackGeo(new THREE.TorusGeometry(0.18, 0.05, 8, 18));
      const handle = new THREE.Mesh(handleGeo, cupMat);
      handle.position.set(0.45, 1.88, -0.1);
      group.add(handle);
      // Animated rising glowing steam rings
      const steam1 = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.16, 0.03, 8, 16)), rimCyanMat);
      steam1.rotation.x = Math.PI / 2;
      steam1.position.set(0, 2.38, -0.1);
      group.add(steam1);
      animators.push((t) => {
        steam1.position.y = 2.32 + ((t * 0.35) % 0.45);
        steam1.scale.setScalar(0.85 + Math.sin(t * 2.5) * 0.18);
      });
      // Patio umbrella
      addCyl(0.04, 0.04, 0.72, 8, 0.95, 0.36, 1.05, woodMat);
      addCyl(0.05, 0.55, 0.22, 8, 0.95, 0.76, 1.05, rimGoldMat);
      break;
    }

    case 'hospital': {
      // High-tech Medical Center with glowing Medical Cross & Helipad
      const whiteMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.25 }));
      const redCrossMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xef4444, emissiveIntensity: 1.5 }));
      const emeraldMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x10b981, emissive: 0x10b981, emissiveIntensity: 1.1 }));

      addBox(2.4, 2.05, 1.75, 0, 1.02, -0.15, whiteMat);
      addBox(1.15, 0.9, 1.95, -0.8, 0.45, 0.2, whiteMat);
      // Glass curtain bands
      for (let f = 0; f < 3; f++) {
        addBox(2.46, 0.26, 1.8, 0, 0.45 + f * 0.58, -0.15, glassBlueMat);
      }
      // Glowing 3D Medical Cross emblem on front tower
      addBox(0.56, 0.18, 0.14, 0.35, 1.65, 0.78, redCrossMat);
      addBox(0.18, 0.56, 0.14, 0.35, 1.65, 0.78, redCrossMat);
      // Rooftop Helipad
      addCyl(0.72, 0.76, 0.12, 24, 0, 2.12, -0.15, baseMat);
      const heliRing = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.66, 0.035, 8, 28)), emeraldMat);
      heliRing.rotation.x = Math.PI / 2;
      heliRing.position.set(0, 2.2, -0.15);
      group.add(heliRing);
      // Glowing "H" bars on helipad
      addBox(0.08, 0.03, 0.52, -0.18, 2.2, -0.15, rimCyanMat);
      addBox(0.08, 0.03, 0.52, 0.18, 2.2, -0.15, rimCyanMat);
      addBox(0.42, 0.03, 0.08, 0, 2.2, -0.15, rimCyanMat);
      break;
    }

    case 'university': {
      // Prestige Neon-Classic University with Clock Tower, Pillars & Golden Dome
      const stoneMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.4 }));
      const roofBlueMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x1e3a8a, metalness: 0.4, roughness: 0.3 }));

      addBox(2.55, 1.35, 1.7, 0, 0.68, -0.1, stoneMat);
      addBox(1.1, 2.25, 1.2, 0, 1.12, -0.1, stoneMat);
      // Classical columns in front
      for (const cx of [-0.9, -0.45, 0.45, 0.9]) {
        addCyl(0.09, 0.11, 1.15, 12, cx, 0.58, 0.86, stoneMat);
      }
      // Pediment & roof
      addBox(2.65, 0.16, 1.9, 0, 1.42, 0.0, roofBlueMat);
      // Clock face glowing cyan
      addCyl(0.28, 0.28, 0.08, 20, 0, 1.85, 0.52, rimCyanMat).rotation.x = Math.PI / 2;
      // Golden dome & spire
      const dome = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.52, 20, 14, 0, Math.PI * 2, 0, Math.PI / 2)), rimGoldMat);
      dome.position.set(0, 2.24, -0.1);
      group.add(dome);
      addCyl(0.03, 0.08, 0.55, 8, 0, 2.9, -0.1, rimGoldMat);
      // Windows
      addBox(2.2, 0.42, 1.76, 0, 0.72, -0.1, glassBlueMat);
      break;
    }

    case 'gas_station': {
      // Futuristic Neon EV Supercharger + Energy Station with sweeping illuminated canopy
      const silverMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.7, roughness: 0.2 }));
      const darkMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.4 }));

      // Sweeping cantilevered canopy
      addBox(2.65, 0.22, 1.85, -0.1, 1.52, 0.15, silverMat);
      addBox(2.72, 0.09, 1.92, -0.1, 1.65, 0.15, rimCyanMat);
      addBox(2.72, 0.07, 1.92, -0.1, 1.4, 0.15, rimMagentaMat);
      // Support pillars
      addBox(0.18, 1.48, 0.18, -0.95, 0.74, 0.15, darkMat);
      addBox(0.18, 1.48, 0.18, 0.75, 0.74, 0.15, darkMat);
      // 3 glowing EV / fuel dispensers
      for (const dx of [-0.55, 0.0, 0.55]) {
        addBox(0.24, 0.72, 0.34, dx, 0.36, 0.45, darkMat);
        addBox(0.2, 0.24, 0.36, dx, 0.52, 0.45, rimCyanMat);
      }
      // Convenience shop cube at rear
      addBox(1.5, 0.95, 0.85, -0.45, 0.48, -0.95, glassBlueMat);
      addBox(1.58, 0.12, 0.92, -0.45, 0.98, -0.95, rimGoldMat);
      // Tall illuminated energy pylon totem
      addBox(0.32, 2.45, 0.18, 1.25, 1.22, 0.95, darkMat);
      addBox(0.26, 0.45, 0.22, 1.25, 2.05, 0.95, rimCyanMat);
      addBox(0.26, 0.32, 0.22, 1.25, 1.52, 0.95, rimGoldMat);
      break;
    }

    case 'real_estate': {
      // Twin Staggered Luxury Glass Skyscrapers with Illuminated Sky-Bridge & Golden Crown
      const towerMat = trackMat(new THREE.MeshPhysicalMaterial({ color: 0x0f172a, metalness: 0.75, roughness: 0.18, clearcoat: 0.9 }));

      // Tower A (taller)
      addBox(1.12, 2.75, 1.12, -0.68, 1.38, -0.2, towerMat);
      // Tower B
      addBox(1.02, 2.15, 1.02, 0.72, 1.08, 0.25, towerMat);
      // Glowing glass floor bands
      for (let f = 0; f < 6; f++) {
        addBox(1.16, 0.16, 1.16, -0.68, 0.38 + f * 0.4, -0.2, glassBlueMat);
      }
      for (let f = 0; f < 5; f++) {
        addBox(1.06, 0.15, 1.06, 0.72, 0.32 + f * 0.38, 0.25, rimCyanMat);
      }
      // Illuminated Sky-Bridge connecting both towers
      addBox(1.1, 0.26, 0.44, 0.02, 1.68, 0.02, rimGoldMat);
      // Penthouse crown & spire
      addBox(0.75, 0.22, 0.75, -0.68, 2.86, -0.2, rimGoldMat);
      addCyl(0.02, 0.07, 0.68, 8, -0.68, 3.25, -0.2, rimCyanMat);
      break;
    }

    case 'tech_company': {
      // Futuristic AI & Cloud Tech Campus with Floating Holographic Orbital Rings!
      const titaniumMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.85, roughness: 0.2 }));

      // Octagonal tech HQ base
      addCyl(1.18, 1.32, 0.75, 8, 0, 0.38, 0, titaniumMat);
      addCyl(0.82, 0.98, 1.55, 8, 0, 1.35, 0, glassBlueMat);
      addCyl(0.45, 0.62, 0.6, 8, 0, 2.38, 0, titaniumMat);
      addCyl(0.03, 0.1, 0.75, 8, 0, 2.95, 0, rimCyanMat);
      // Orbiting neon holographic rings
      const orb1 = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(1.15, 0.045, 10, 36)), rimCyanMat);
      orb1.rotation.x = Math.PI / 2.4;
      orb1.position.y = 1.65;
      group.add(orb1);

      const orb2 = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.95, 0.04, 10, 36)), rimMagentaMat);
      orb2.rotation.x = -Math.PI / 2.8;
      orb2.rotation.y = 0.5;
      orb2.position.y = 1.85;
      group.add(orb2);

      animators.push((t) => {
        orb1.rotation.z = t * 1.1;
        orb2.rotation.z = -t * 1.5;
      });
      break;
    }

    case 'logistics': {
      // Automated Smart Logistics Hub with Loading Bays, Cargo Trucks & Gantry Crane
      const warehouseMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.55, roughness: 0.35 }));
      const emeraldMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x10b981, emissive: 0x10b981, emissiveIntensity: 1.1 }));
      const truckMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.3 }));

      addBox(2.55, 1.15, 1.55, 0, 0.58, -0.45, warehouseMat);
      // Glowing emerald roof trim
      addBox(2.62, 0.09, 1.62, 0, 1.18, -0.45, emeraldMat);
      // Solar panel roof rows
      for (const sx of [-0.75, 0, 0.75]) {
        const panel = addBox(0.58, 0.06, 1.15, sx, 1.28, -0.45, glassBlueMat);
        panel.rotation.x = 0.18;
      }
      // 3 Illuminated Loading Docks + Cargo Trucks
      for (const dx of [-0.78, 0, 0.78]) {
        addBox(0.46, 0.52, 0.08, dx, 0.28, 0.34, warmGlowMat);
        // Parked delivery truck
        addBox(0.36, 0.36, 0.65, dx, 0.24, 0.88, truckMat);
        addBox(0.34, 0.26, 0.24, dx, 0.18, 1.28, rimCyanMat);
      }
      // Yellow gantry crane arch
      addBox(0.12, 1.55, 0.12, -1.25, 0.78, 0.85, rimGoldMat);
      addBox(0.12, 1.55, 0.12, 1.25, 0.78, 0.85, rimGoldMat);
      addBox(2.68, 0.14, 0.18, 0, 1.58, 0.85, rimGoldMat);
      break;
    }

    case 'shopping_center': {
      // Lifestyle Shopping Center with Luminous Neon Glass Atrium Dome & Plaza
      const whiteMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.3 }));
      const purpleGlass = trackMat(
        new THREE.MeshPhysicalMaterial({
          color: 0xc084fc,
          emissive: 0xa020f0,
          emissiveIntensity: 0.72,
          roughness: 0.1,
          clearcoat: 1,
        })
      );

      // Curved twin wings
      addBox(1.1, 1.2, 1.75, -0.82, 0.6, -0.15, whiteMat, 0.18);
      addBox(1.1, 1.2, 1.75, 0.82, 0.6, -0.15, whiteMat, -0.18);
      // Glowing ribbon storefronts
      addBox(1.14, 0.35, 1.78, -0.82, 0.45, -0.15, rimMagentaMat, 0.18);
      addBox(1.14, 0.35, 1.78, 0.82, 0.45, -0.15, rimCyanMat, -0.18);
      // Central glass atrium dome
      const dome = new THREE.Mesh(
        trackGeo(new THREE.SphereGeometry(0.88, 24, 16, 0, Math.PI * 2, 0, Math.PI / 2)),
        purpleGlass
      );
      dome.position.set(0, 0.92, -0.15);
      group.add(dome);
      const domeRing = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.88, 0.05, 10, 32)), rimGoldMat);
      domeRing.rotation.x = Math.PI / 2;
      domeRing.position.set(0, 0.94, -0.15);
      group.add(domeRing);
      // Courtyard fountain
      addCyl(0.45, 0.5, 0.12, 20, 0, 0.06, 1.08, rimCyanMat);
      addCyl(0.08, 0.16, 0.38, 12, 0, 0.25, 1.08, glassBlueMat);
      break;
    }

    // Also support 3D interactive preview for the 6 flagship categories (which use generated JPGs for cards)
    case 'bank': {
      const marble = trackMat(new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.25 }));
      addBox(2.4, 1.6, 1.85, 0, 0.8, 0, marble);
      for (const cx of [-0.85, -0.28, 0.28, 0.85]) addCyl(0.11, 0.12, 1.45, 12, cx, 0.72, 0.98, marble);
      addBox(2.55, 0.24, 2.08, 0, 1.72, 0.08, rimCyanMat);
      addBox(1.4, 0.45, 0.2, 0, 2.1, 0.8, rimGoldMat);
      break;
    }
    case 'hotel': {
      const facade = trackMat(new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.65, roughness: 0.25 }));
      addBox(1.8, 2.8, 1.5, 0, 1.4, 0, facade);
      for (let f = 0; f < 6; f++) addBox(1.86, 0.18, 1.56, 0, 0.35 + f * 0.42, 0, warmGlowMat);
      addBox(1.4, 0.24, 1.1, 0, 2.92, 0, rimGoldMat);
      break;
    }
    case 'mall': {
      const wall = trackMat(new THREE.MeshStandardMaterial({ color: 0x312e81, roughness: 0.3 }));
      addBox(2.6, 1.45, 1.9, 0, 0.72, 0, wall);
      addBox(2.2, 0.9, 1.96, 0, 0.72, 0, glassBlueMat);
      addBox(2.7, 0.16, 2.0, 0, 1.52, 0, rimMagentaMat);
      break;
    }
    case 'factory': {
      const steel = trackMat(new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.6, roughness: 0.4 }));
      addBox(2.4, 1.25, 1.8, 0, 0.62, 0.1, steel);
      addCyl(0.18, 0.24, 1.4, 12, -0.65, 1.85, -0.4, steel);
      addCyl(0.18, 0.24, 1.65, 12, 0.15, 1.98, -0.4, steel);
      addBox(2.48, 0.1, 1.86, 0, 1.28, 0.1, rimGoldMat);
      break;
    }
    case 'cinema': {
      const purple = trackMat(new THREE.MeshStandardMaterial({ color: 0x3b0764, roughness: 0.35 }));
      addBox(2.3, 1.65, 1.85, 0, 0.82, 0, purple);
      addBox(1.8, 0.45, 0.28, 0, 1.28, 1.0, rimMagentaMat);
      addBox(1.6, 0.3, 0.3, 0, 1.28, 1.02, rimGoldMat);
      break;
    }
    case 'amusement_park': {
      // Iconic animated Ferris Wheel
      const wheelRing = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(1.15, 0.06, 10, 36)), rimMagentaMat);
      wheelRing.position.set(0, 1.55, 0);
      group.add(wheelRing);
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4;
        const pod = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.24, 0.24, 0.24)), i % 2 === 0 ? rimGoldMat : rimCyanMat);
        pod.position.set(Math.cos(a) * 1.15, Math.sin(a) * 1.15, 0);
        wheelRing.add(pod);
      }
      addBox(0.14, 1.75, 0.14, -0.45, 0.82, 0.25, baseMat);
      addBox(0.14, 1.75, 0.14, 0.45, 0.82, 0.25, baseMat);
      animators.push((t) => {
        wheelRing.rotation.z = t * 0.55;
      });
      break;
    }
  }

  const update = (elapsed: number) => {
    for (const fn of animators) fn(elapsed);
  };

  const dispose = () => {
    for (const g of geometries) g.dispose();
    for (const m of materials) m.dispose();
  };

  return { group, update, dispose };
}

// ==========================================
// SINGLE-CONTEXT POOLED 3D BUSINESS THUMBNAIL STUDIO
// ==========================================
const bizThumbCache = new Map<NeonBusinessCategoryId, string>();
let sharedBizRenderer: THREE.WebGLRenderer | null = null;

function getSharedBizRenderer(): THREE.WebGLRenderer | null {
  if (typeof document === 'undefined') return null;
  if (!sharedBizRenderer) {
    try {
      const canvas = document.createElement('canvas');
      canvas.width = 256;
      canvas.height = 256;
      sharedBizRenderer = new THREE.WebGLRenderer({
        canvas,
        antialias: true,
        alpha: true,
        preserveDrawingBuffer: true,
      });
      sharedBizRenderer.setPixelRatio(1);
      sharedBizRenderer.setSize(256, 256, false);
      sharedBizRenderer.toneMapping = THREE.ACESFilmicToneMapping;
      sharedBizRenderer.toneMappingExposure = 1.25;
    } catch {
      return null;
    }
  }
  return sharedBizRenderer;
}

export function renderBusinessThumbnailDataUrl(categoryId: NeonBusinessCategoryId): string {
  const cached = bizThumbCache.get(categoryId);
  if (cached) return cached;

  const renderer = getSharedBizRenderer();
  if (!renderer) return '';

  const scene = new THREE.Scene();
  // Deep futuristic neon studio background
  scene.background = new THREE.Color('#09112A');

  const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 40);
  camera.position.set(4.8, 3.85, 5.2);
  camera.lookAt(0, 0.95, 0);

  const hemi = new THREE.HemisphereLight(0x88ccff, 0x1e1b4b, 1.3);
  scene.add(hemi);

  const keyLight = new THREE.DirectionalLight(0xffffff, 2.2);
  keyLight.position.set(5, 8, 5);
  scene.add(keyLight);

  const rimCyan = new THREE.PointLight(0x00f5ff, 4.2, 16);
  rimCyan.position.set(-4.5, 3, 3.5);
  scene.add(rimCyan);

  const rimMagenta = new THREE.PointLight(0xff28c8, 3.6, 16);
  rimMagenta.position.set(4.5, 2.2, -3.5);
  scene.add(rimMagenta);

  const handle = createBusinessModel3D(categoryId);
  handle.group.rotation.y = -0.35;
  handle.update(0.6);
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
    bizThumbCache.set(categoryId, dataUrl);
  }
  return dataUrl;
}
