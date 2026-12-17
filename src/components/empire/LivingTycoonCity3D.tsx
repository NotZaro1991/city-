import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  Sun,
  Sunset,
  Moon,
  CloudRain,
  CloudFog,
  Sparkles,
  ChevronDown,
  ChevronUp,
  Compass,
  Car,
  Users,
} from 'lucide-react';
import { CITY_DISTRICTS, DISTRICT_ORDER } from '../../shared/empireCatalog';
import type {
  CityDistrictId,
  CityVisualInstanceRecord,
  PersistentAssetRecord,
} from '../../shared/empireTypes';
import { buildEmpireAssetModel3D, detectSoftwareWebGL, disposeObject3D } from '../../lib/empireModels3D';

type TimeOfDayMode = 'day' | 'sunset' | 'night' | 'auto';
type WeatherMode = 'clear' | 'rain' | 'mist';

interface LivingTycoonCity3DProps {
  cityInstances: CityVisualInstanceRecord[];
  assets: PersistentAssetRecord[];
  selectedAssetId: string | null;
  onSelectAsset: (assetId: string) => void;
  onOpenShowcase: (assetId: string) => void;
}

interface TrafficAgent {
  mesh: THREE.Group;
  axis: 'x' | 'z';
  laneCoord: number;
  dir: 1 | -1;
  pos: number;
  speed: number;
  limit: number;
}

interface NpcAgent {
  mesh: THREE.Group;
  centerX: number;
  centerZ: number;
  radius: number;
  angle: number;
  speed: number;
  bobPhase: number;
}

export const LivingTycoonCity3D: React.FC<LivingTycoonCity3DProps> = ({
  cityInstances,
  assets,
  selectedAssetId,
  onSelectAsset,
  onOpenShowcase,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const cameraGoalRef = useRef<{ pos: THREE.Vector3; target: THREE.Vector3 } | null>(null);

  const [timeMode, setTimeMode] = useState<TimeOfDayMode>('auto');
  const [weatherMode, setWeatherMode] = useState<WeatherMode>('clear');
  const [showTraffic, setShowTraffic] = useState(true);
  const [showNpcs, setShowNpcs] = useState(true);
  const [activeDistrict, setActiveDistrict] = useState<CityDistrictId | 'overview'>('overview');
  const [dockExpanded, setDockExpanded] = useState(true);
  const [contextLost, setContextLost] = useState(false);

  const timeModeRef = useRef<TimeOfDayMode>(timeMode);
  const weatherModeRef = useRef<WeatherMode>(weatherMode);
  const showTrafficRef = useRef(showTraffic);
  const showNpcsRef = useRef(showNpcs);
  const onSelectAssetRef = useRef(onSelectAsset);

  useEffect(() => {
    timeModeRef.current = timeMode;
  }, [timeMode]);
  useEffect(() => {
    weatherModeRef.current = weatherMode;
  }, [weatherMode]);
  useEffect(() => {
    showTrafficRef.current = showTraffic;
  }, [showTraffic]);
  useEffect(() => {
    showNpcsRef.current = showNpcs;
  }, [showNpcs]);
  useEffect(() => {
    onSelectAssetRef.current = onSelectAsset;
  }, [onSelectAsset]);

  // Dynamic asset meshes group ref so adding/upgrading assets updates the 3D city seamlessly
  const ownedBuildingsGroupRef = useRef<THREE.Group | null>(null);
  const clickableRootsRef = useRef<THREE.Object3D[]>([]);
  const windowMaterialsRef = useRef<THREE.MeshStandardMaterial[]>([]);

  // Rebuild player-owned 3D building instances whenever cityInstances changes
  const syncOwnedInstances = (isNightNow: boolean) => {
    const group = ownedBuildingsGroupRef.current;
    if (!group) return;

    while (group.children.length > 0) {
      const child = group.children[0];
      group.remove(child);
      disposeObject3D(child);
    }
    clickableRootsRef.current = [];
    windowMaterialsRef.current = [];

    for (const inst of cityInstances) {
      const building = buildEmpireAssetModel3D(
        inst.visual_model_id,
        inst.asset_level,
        inst.accent_color,
        isNightNow
      );
      building.position.set(inst.pos_x, 0.22, inst.pos_z);
      building.rotation.y = inst.rotation_y;
      building.userData.assetId = inst.asset_id;

      // Owner beacon ring around owned property
      const ringGeo = new THREE.RingGeometry(1.52, 1.68, 28);
      const ringMat = new THREE.MeshBasicMaterial({
        color: inst.asset_id === selectedAssetId ? 0x00e5ff : 0xd4af37,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: inst.asset_id === selectedAssetId ? 0.92 : 0.48,
      });
      const ring = new THREE.Mesh(ringGeo, ringMat);
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = 0.04;
      building.add(ring);

      building.traverse((child) => {
        child.userData.assetId = inst.asset_id;
        const mesh = child as THREE.Mesh;
        if (mesh.isMesh && mesh.userData.isWindowEmissive) {
          const mat = mesh.material as THREE.MeshStandardMaterial;
          if (mat && mat.emissive) {
            windowMaterialsRef.current.push(mat);
          }
        }
      });

      group.add(building);
      clickableRootsRef.current.push(building);
    }
  };

  useEffect(() => {
    syncOwnedInstances(timeModeRef.current === 'night');
  }, [cityInstances, selectedAssetId]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const width = Math.max(320, container.clientWidth);
    const height = Math.max(360, container.clientHeight);

    const scene = new THREE.Scene();
    const skyColor = new THREE.Color(0x0b1528);
    scene.background = skyColor;
    scene.fog = new THREE.FogExp2(0x0b1528, 0.011);

    const camera = new THREE.PerspectiveCamera(38, width / height, 0.5, 220);
    camera.position.set(30, 26, 32);
    cameraRef.current = camera;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    } catch {
      setContextLost(true);
      return;
    }

    const isSoftwareGl = detectSoftwareWebGL(renderer);
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const handleLost = (e: Event) => {
      e.preventDefault();
      setContextLost(true);
    };
    const handleRestored = () => setContextLost(false);
    renderer.domElement.addEventListener('webglcontextlost', handleLost);
    renderer.domElement.addEventListener('webglcontextrestored', handleRestored);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.06;
    controls.minDistance = 12;
    controls.maxDistance = 68;
    controls.maxPolarAngle = Math.PI * 0.45;
    controls.target.set(0, 0.5, 0);
    controls.update();
    controlsRef.current = controls;

    // Stop camera glide if user manually drags
    const cancelGoal = () => {
      cameraGoalRef.current = null;
    };
    controls.addEventListener('start', cancelGoal);

    // Dynamic Lighting Rig
    const hemiLight = new THREE.HemisphereLight(0x93c5fd, 0x0f172a, 0.72);
    scene.add(hemiLight);

    const sunLight = new THREE.DirectionalLight(0xfff1d0, 2.0);
    sunLight.position.set(24, 34, 18);
    if (!isSoftwareGl) {
      sunLight.castShadow = true;
      sunLight.shadow.mapSize.set(1024, 1024);
      sunLight.shadow.camera.near = 5;
      sunLight.shadow.camera.far = 95;
      sunLight.shadow.camera.left = -32;
      sunLight.shadow.camera.right = 32;
      sunLight.shadow.camera.top = 32;
      sunLight.shadow.camera.bottom = -32;
    }
    scene.add(sunLight);

    // Static Miniature City Base Architecture
    const staticCity = new THREE.Group();
    scene.add(staticCity);

    // Surrounding Deep Ocean & Architectural Diorama Island Slab
    const oceanMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(160, 160),
      new THREE.MeshStandardMaterial({ color: 0x071a2f, roughness: 0.18, metalness: 0.55 })
    );
    oceanMesh.rotation.x = -Math.PI / 2;
    oceanMesh.position.y = -0.62;
    staticCity.add(oceanMesh);

    const islandSlab = new THREE.Mesh(
      new THREE.BoxGeometry(46, 0.85, 34),
      new THREE.MeshStandardMaterial({ color: 0x101827, roughness: 0.68, metalness: 0.18 })
    );
    islandSlab.position.y = -0.21;
    islandSlab.receiveShadow = true;
    staticCity.add(islandSlab);

    const islandTrim = new THREE.Mesh(
      new THREE.BoxGeometry(46.4, 0.12, 34.4),
      new THREE.MeshStandardMaterial({ color: 0xd4af37, roughness: 0.28, metalness: 0.84 })
    );
    islandTrim.position.y = 0.18;
    staticCity.add(islandTrim);

    // Main Boulevard Roads (Asphalt + Golden Center Lines)
    const roadMat = new THREE.MeshStandardMaterial({ color: 0x1e2533, roughness: 0.85, metalness: 0.08 });
    const stripeMat = new THREE.MeshBasicMaterial({ color: 0xe2e8f0 });
    // Horizontal Central Avenue (z = 0) & Outer Perimeter Loops
    for (const rz of [-15.2, 0, 15.2]) {
      const road = new THREE.Mesh(new THREE.BoxGeometry(44.2, 0.04, 2.2), roadMat);
      road.position.set(0, 0.23, rz);
      road.receiveShadow = true;
      staticCity.add(road);
      for (let x = -20; x <= 20; x += 2.6) {
        const dash = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.05, 0.1), stripeMat);
        dash.position.set(x, 0.235, rz);
        staticCity.add(dash);
      }
    }
    // Vertical District Dividers (x = -21.2, -7, 7, 21.2)
    for (const rx of [-21.2, -7, 7, 21.2]) {
      const road = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.04, 32.4), roadMat);
      road.position.set(rx, 0.23, 0);
      road.receiveShadow = true;
      staticCity.add(road);
    }

    // 6 District Ground Pads, Trees & Streetlamps
    const lampBulbMats: THREE.MeshStandardMaterial[] = [];
    const poleMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.4, metalness: 0.7 });
    const treeTrunkMat = new THREE.MeshStandardMaterial({ color: 0x5c3d2e, roughness: 0.9 });
    const treeLeafMat = new THREE.MeshStandardMaterial({ color: 0x166534, roughness: 0.82 });

    for (const distId of DISTRICT_ORDER) {
      const spec = CITY_DISTRICTS[distId];
      const pad = new THREE.Mesh(
        new THREE.BoxGeometry(11.6, 0.08, 12.6),
        new THREE.MeshStandardMaterial({ color: spec.groundTint, roughness: 0.86, metalness: 0.06 })
      );
      pad.position.set(spec.centerX, 0.21, spec.centerZ);
      pad.receiveShadow = true;
      staticCity.add(pad);

      // Subtle glowing district border frame
      const border = new THREE.Mesh(
        new THREE.BoxGeometry(11.78, 0.05, 12.78),
        new THREE.MeshStandardMaterial({
          color: spec.accentColor,
          roughness: 0.35,
          metalness: 0.6,
          emissive: new THREE.Color(spec.accentColor),
          emissiveIntensity: 0.35,
        })
      );
      border.position.set(spec.centerX, 0.195, spec.centerZ);
      staticCity.add(border);

      // Vacant plot concrete foundations so empty slots look like planned luxury parcels
      for (const slot of spec.slots) {
        const plotPad = new THREE.Mesh(
          new THREE.BoxGeometry(2.55, 0.03, 2.55),
          new THREE.MeshStandardMaterial({ color: 0x263145, roughness: 0.85, metalness: 0.1 })
        );
        plotPad.position.set(slot.x, 0.255, slot.z);
        plotPad.receiveShadow = true;
        staticCity.add(plotPad);
      }

      // Corner Miniature Trees & Streetlamps
      const corners: [number, number][] = [
        [spec.centerX - 5.2, spec.centerZ - 5.7],
        [spec.centerX + 5.2, spec.centerZ - 5.7],
        [spec.centerX - 5.2, spec.centerZ + 5.7],
        [spec.centerX + 5.2, spec.centerZ + 5.7],
      ];
      for (const [cx, cz] of corners) {
        const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 0.4, 6), treeTrunkMat);
        trunk.position.set(cx, 0.44, cz);
        staticCity.add(trunk);
        const foliage = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.85, 7), treeLeafMat);
        foliage.position.set(cx, 0.92, cz);
        foliage.castShadow = !isSoftwareGl;
        staticCity.add(foliage);
      }

      // Streetlamp along boulevard edge
      const lampZ = spec.centerZ < 0 ? -1.45 : 1.45;
      for (const lx of [spec.centerX - 3.2, spec.centerX + 3.2]) {
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 1.35, 6), poleMat);
        pole.position.set(lx, 0.9, lampZ);
        staticCity.add(pole);
        const bulbMat = new THREE.MeshStandardMaterial({
          color: 0xfef3c7,
          emissive: new THREE.Color(0xffca63),
          emissiveIntensity: 0.5,
          roughness: 0.2,
        });
        lampBulbMats.push(bulbMat);
        const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 8), bulbMat);
        bulb.position.set(lx, 1.6, lampZ);
        staticCity.add(bulb);
      }
    }

    // Owned Buildings Dynamic Layer
    const ownedGroup = new THREE.Group();
    scene.add(ownedGroup);
    ownedBuildingsGroupRef.current = ownedGroup;
    syncOwnedInstances(timeModeRef.current === 'night');

    // Animated Traffic System (18 miniature luxury vehicles)
    const trafficGroup = new THREE.Group();
    scene.add(trafficGroup);
    const trafficAgents: TrafficAgent[] = [];
    const carColors = [0x00e5ff, 0xd4af37, 0xf43f5e, 0xe2e8f0, 0x38bdf8, 0xa855f7];
    const headlightMat = new THREE.MeshBasicMaterial({ color: 0xfef9c3 });

    const createCar = (colorHex: number): THREE.Group => {
      const car = new THREE.Group();
      const body = new THREE.Mesh(
        new THREE.BoxGeometry(0.72, 0.22, 0.36),
        new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.25, metalness: 0.72 })
      );
      body.position.y = 0.16;
      car.add(body);
      const cabin = new THREE.Mesh(
        new THREE.BoxGeometry(0.36, 0.16, 0.3),
        new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.12, metalness: 0.85 })
      );
      cabin.position.set(-0.04, 0.31, 0);
      car.add(cabin);
      const headL = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 0.08), headlightMat);
      headL.position.set(0.36, 0.16, 0.11);
      const headR = headL.clone();
      headR.position.z = -0.11;
      car.add(headL, headR);
      return car;
    };

    for (let i = 0; i < 18; i++) {
      const isX = i < 10;
      const dir: 1 | -1 = i % 2 === 0 ? 1 : -1;
      const lanesX = [-15.2, 0, 15.2];
      const lanesZ = [-21.2, -7, 7, 21.2];
      const laneBase = isX ? lanesX[i % lanesX.length] : lanesZ[i % lanesZ.length];
      const laneOffset = dir * 0.42;
      const car = createCar(carColors[i % carColors.length]);
      car.position.y = 0.25;
      trafficGroup.add(car);
      trafficAgents.push({
        mesh: car,
        axis: isX ? 'x' : 'z',
        laneCoord: laneBase + laneOffset,
        dir,
        pos: ((i * 7.3) % 38) - 19,
        speed: 3.4 + (i % 4) * 0.75,
        limit: isX ? 21 : 15,
      });
    }

    // Animated Citizens (NPCs walking around all 6 districts)
    const npcGroup = new THREE.Group();
    scene.add(npcGroup);
    const npcAgents: NpcAgent[] = [];
    const outfitColors = [0x38bdf8, 0xfbbf24, 0xf472b6, 0x34d399, 0xc084fc, 0xf8fafc];
    const headMat = new THREE.MeshStandardMaterial({ color: 0xfde68a, roughness: 0.7 });

    for (let i = 0; i < 24; i++) {
      const distSpec = CITY_DISTRICTS[DISTRICT_ORDER[i % DISTRICT_ORDER.length]];
      const npc = new THREE.Group();
      const torso = new THREE.Mesh(
        new THREE.CylinderGeometry(0.08, 0.1, 0.28, 6),
        new THREE.MeshStandardMaterial({ color: outfitColors[i % outfitColors.length], roughness: 0.75 })
      );
      torso.position.y = 0.18;
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.075, 8, 8), headMat);
      head.position.y = 0.38;
      npc.add(torso, head);
      npc.position.y = 0.25;
      npcGroup.add(npc);
      npcAgents.push({
        mesh: npc,
        centerX: distSpec.centerX,
        centerZ: distSpec.centerZ,
        radius: 3.2 + (i % 3) * 1.15,
        angle: (i / 24) * Math.PI * 2,
        speed: (0.28 + (i % 4) * 0.08) * (i % 2 === 0 ? 1 : -1),
        bobPhase: i * 1.1,
      });
    }

    // Weather Rain Particle System
    const rainCount = 420;
    const rainPositions = new Float32Array(rainCount * 3);
    for (let i = 0; i < rainCount; i++) {
      rainPositions[i * 3] = (Math.random() - 0.5) * 48;
      rainPositions[i * 3 + 1] = Math.random() * 24 + 1;
      rainPositions[i * 3 + 2] = (Math.random() - 0.5) * 36;
    }
    const rainGeo = new THREE.BufferGeometry();
    rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPositions, 3));
    const rainMat = new THREE.PointsMaterial({
      color: 0x93c5fd,
      size: 0.22,
      transparent: true,
      opacity: 0.72,
    });
    const rainPoints = new THREE.Points(rainGeo, rainMat);
    rainPoints.visible = false;
    scene.add(rainPoints);

    // Click Raycaster for selecting owned buildings
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let pointerDownXY = { x: 0, y: 0 };

    const onPointerDown = (ev: PointerEvent) => {
      pointerDownXY = { x: ev.clientX, y: ev.clientY };
    };
    const onPointerUp = (ev: PointerEvent) => {
      const moved = Math.hypot(ev.clientX - pointerDownXY.x, ev.clientY - pointerDownXY.y);
      if (moved > 6) return; // Ignore orbit drag
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(clickableRootsRef.current, true);
      if (hits.length > 0) {
        const assetId = hits[0].object.userData.assetId as string | undefined;
        if (assetId) {
          onSelectAssetRef.current(assetId);
        }
      }
    };
    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointerup', onPointerUp);

    // Pre-allocated colors for zero-GC lighting interpolation
    const daySky = new THREE.Color(0x1f3b66);
    const sunsetSky = new THREE.Color(0x2d1b36);
    const nightSky = new THREE.Color(0x060b18);
    const curSky = new THREE.Color();

    const clock = new THREE.Clock();
    let disposed = false;
    let rafId = 0;

    const tick = () => {
      if (disposed) return;
      const dt = Math.min(0.05, clock.getDelta());
      const elapsed = clock.getElapsedTime();

      // Smooth Camera District Glide
      if (cameraGoalRef.current) {
        camera.position.lerp(cameraGoalRef.current.pos, Math.min(1, dt * 4.5));
        controls.target.lerp(cameraGoalRef.current.target, Math.min(1, dt * 4.5));
        if (camera.position.distanceTo(cameraGoalRef.current.pos) < 0.25) {
          cameraGoalRef.current = null;
        }
      }

      // Dynamic Day / Sunset / Night Cycle
      let nightFactor = 0; // 0 = day, 0.5 = sunset, 1 = night
      const tMode = timeModeRef.current;
      if (tMode === 'day') nightFactor = 0;
      else if (tMode === 'sunset') nightFactor = 0.52;
      else if (tMode === 'night') nightFactor = 1;
      else nightFactor = 0.5 + 0.5 * Math.sin(elapsed * 0.14);

      if (nightFactor < 0.5) {
        curSky.copy(daySky).lerp(sunsetSky, nightFactor * 2);
      } else {
        curSky.copy(sunsetSky).lerp(nightSky, (nightFactor - 0.5) * 2);
      }
      scene.background = curSky;

      const wMode = weatherModeRef.current;
      const fogDensity = wMode === 'mist' ? 0.025 : wMode === 'rain' ? 0.017 : 0.0095;
      (scene.fog as THREE.FogExp2).color.copy(curSky);
      (scene.fog as THREE.FogExp2).density = fogDensity;

      // Sun trajectory & intensity
      const sunAngle = THREE.MathUtils.lerp(1.1, 0.15, nightFactor);
      sunLight.position.set(Math.cos(sunAngle) * 32, Math.max(8, Math.sin(sunAngle) * 38), 18);
      sunLight.intensity = THREE.MathUtils.lerp(2.25, 0.55, nightFactor);
      sunLight.color.setHex(nightFactor > 0.72 ? 0x60a5fa : nightFactor > 0.35 ? 0xffa96b : 0xfff3d6);
      hemiLight.intensity = THREE.MathUtils.lerp(0.88, 0.42, nightFactor);

      // Streetlamp & building window emissive response
      const lampIntensity = THREE.MathUtils.lerp(0.15, 2.2, nightFactor);
      for (const m of lampBulbMats) m.emissiveIntensity = lampIntensity;
      const winIntensity = THREE.MathUtils.lerp(0.16, 1.25, nightFactor);
      for (const m of windowMaterialsRef.current) m.emissiveIntensity = winIntensity;

      // Update Traffic
      trafficGroup.visible = showTrafficRef.current;
      if (showTrafficRef.current) {
        for (const car of trafficAgents) {
          car.pos += car.speed * car.dir * dt;
          if (car.pos > car.limit) car.pos = -car.limit;
          if (car.pos < -car.limit) car.pos = car.limit;
          if (car.axis === 'x') {
            car.mesh.position.set(car.pos, 0.25, car.laneCoord);
            car.mesh.rotation.y = car.dir === 1 ? 0 : Math.PI;
          } else {
            car.mesh.position.set(car.laneCoord, 0.25, car.pos);
            car.mesh.rotation.y = car.dir === 1 ? -Math.PI / 2 : Math.PI / 2;
          }
        }
      }

      // Update Walking Citizens
      npcGroup.visible = showNpcsRef.current;
      if (showNpcsRef.current) {
        for (const npc of npcAgents) {
          npc.angle += npc.speed * dt;
          const x = npc.centerX + Math.cos(npc.angle) * npc.radius;
          const z = npc.centerZ + Math.sin(npc.angle) * npc.radius;
          const bob = Math.abs(Math.sin(elapsed * 6 + npc.bobPhase)) * 0.04;
          npc.mesh.position.set(x, 0.25 + bob, z);
        }
      }

      // Update Rain Particles
      rainPoints.visible = wMode === 'rain';
      if (wMode === 'rain') {
        const posAttr = rainGeo.getAttribute('position') as THREE.BufferAttribute;
        for (let i = 0; i < rainCount; i++) {
          let y = posAttr.getY(i) - 18 * dt;
          if (y < 0.2) y = 22 + Math.random() * 4;
          posAttr.setY(i, y);
        }
        posAttr.needsUpdate = true;
      }

      controls.update();
      renderer.render(scene, camera);

      if (isSoftwareGl) {
        window.setTimeout(() => {
          if (!disposed) rafId = requestAnimationFrame(tick);
        }, 42);
      } else {
        rafId = requestAnimationFrame(tick);
      }
    };
    rafId = requestAnimationFrame(tick);

    const ro = new ResizeObserver(() => {
      if (disposed || !containerRef.current) return;
      const w = Math.max(300, containerRef.current.clientWidth);
      const h = Math.max(300, containerRef.current.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    ro.observe(container);

    return () => {
      disposed = true;
      cancelAnimationFrame(rafId);
      ro.disconnect();
      controls.removeEventListener('start', cancelGoal);
      controls.dispose();
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('webglcontextlost', handleLost);
      renderer.domElement.removeEventListener('webglcontextrestored', handleRestored);
      disposeObject3D(staticCity);
      disposeObject3D(ownedGroup);
      disposeObject3D(trafficGroup);
      disposeObject3D(npcGroup);
      rainGeo.dispose();
      rainMat.dispose();
      envTex.dispose();
      pmrem.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  const focusDistrict = (dist: CityDistrictId | 'overview') => {
    setActiveDistrict(dist);
    if (dist === 'overview') {
      cameraGoalRef.current = {
        pos: new THREE.Vector3(30, 26, 32),
        target: new THREE.Vector3(0, 0.5, 0),
      };
      return;
    }
    const spec = CITY_DISTRICTS[dist];
    cameraGoalRef.current = {
      pos: new THREE.Vector3(...spec.cameraPos),
      target: new THREE.Vector3(spec.centerX, 0.6, spec.centerZ),
    };
  };

  const selectedAsset = assets.find((a) => a.asset_id === selectedAssetId) || null;

  return (
    <div className="relative w-full h-full min-h-[480px] bg-[#060B18] rounded-xl overflow-hidden border border-amber-400/20 select-none">
      <div ref={containerRef} className="w-full h-full cursor-grab active:cursor-grabbing" />

      {contextLost && (
        <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#060B18] text-slate-200 p-6">
          <p className="text-sm font-semibold text-amber-300">กำลังกู้คืนมุมมอง 3D Living Tycoon City...</p>
        </div>
      )}

      {/* Top-Left Compact City Summary Plate (Opaque dark surface, zero backdrop-blur over WebGL) */}
      <div className="absolute top-3 left-3 px-3.5 py-2 rounded-lg bg-[#080E1E]/95 border border-amber-400/25 max-w-xs">
        <div className="text-[10px] uppercase tracking-[0.18em] text-amber-400 font-semibold">
          Living Tycoon City · 6 Districts
        </div>
        <div className="text-xs text-slate-300 mt-0.5 tabular-nums">
          อาคารและทรัพย์สินในเมือง: <strong className="text-cyan-300">{cityInstances.length}</strong> แห่ง · คลิกที่อาคารเพื่อตรวจสอบ
        </div>
      </div>

      {/* Selected Building Inspector Card (Right Top, only when user clicks an owned 3D asset) */}
      {selectedAsset && (
        <div className="absolute top-3 right-3 w-72 rounded-xl bg-[#080E1E]/95 border border-cyan-400/40 p-3.5 shadow-2xl">
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="text-[10px] uppercase tracking-[0.16em] text-cyan-400 font-semibold">
                {CITY_DISTRICTS[selectedAsset.district].nameTh} · Lv.{selectedAsset.asset_level}
              </div>
              <h4 className="text-sm font-bold text-slate-100 mt-0.5 leading-snug">
                {selectedAsset.name_th}
              </h4>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2 mt-3 text-xs tabular-nums">
            <div className="bg-slate-900/90 rounded-lg p-2 border border-slate-800">
              <div className="text-[10px] text-slate-400">มูลค่าปัจจุบัน</div>
              <div className="font-bold text-amber-300">
                {selectedAsset.current_value.toLocaleString('th-TH')} ฿
              </div>
            </div>
            <div className="bg-slate-900/90 rounded-lg p-2 border border-slate-800">
              <div className="text-[10px] text-slate-400">รายได้ / รอบ</div>
              <div className="font-bold text-emerald-400">
                +{selectedAsset.income.toLocaleString('th-TH')} ฿
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onOpenShowcase(selectedAsset.asset_id)}
            className="mt-3 w-full py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs transition-colors"
          >
            เปิดดูโมเดล 360° และอัปเกรด
          </button>
        </div>
      )}

      {/* Collapsible Bottom Control Dock (Zero backdrop-filter over WebGL) */}
      <div className="absolute bottom-3 left-1/2 -translate-x-1/2 w-[95%] max-w-4xl rounded-xl bg-[#080E1E]/95 border border-slate-700/90 shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-3 py-1.5 border-b border-slate-800/80">
          <div className="flex items-center gap-2 text-[11px] font-semibold text-slate-300">
            <Compass className="w-3.5 h-3.5 text-amber-400" />
            <span>ควบคุมเขตเมือง · สภาพอากาศ · กลางวัน/กลางคืน</span>
          </div>
          <button
            type="button"
            onClick={() => setDockExpanded((v) => !v)}
            className="flex items-center gap-1 text-[11px] text-slate-400 hover:text-slate-100 px-1.5 py-0.5 rounded"
          >
            <span>{dockExpanded ? 'พับแถบ' : 'ขยายแถบ'}</span>
            {dockExpanded ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronUp className="w-3.5 h-3.5" />}
          </button>
        </div>

        {dockExpanded && (
          <div className="p-2.5 flex flex-wrap items-center justify-between gap-2">
            {/* 6 Districts + Overview Camera Switcher */}
            <div className="flex flex-wrap items-center gap-1">
              <button
                type="button"
                onClick={() => focusDistrict('overview')}
                className={`px-2.5 py-1 rounded text-[11px] font-semibold transition-colors whitespace-nowrap ${
                  activeDistrict === 'overview'
                    ? 'bg-amber-500 text-slate-950'
                    : 'bg-slate-900 text-slate-300 hover:bg-slate-800 border border-slate-700/80'
                }`}
              >
                ภาพรวมเมือง
              </button>
              {DISTRICT_ORDER.map((distId) => {
                const d = CITY_DISTRICTS[distId];
                const count = cityInstances.filter((c) => c.district === distId).length;
                return (
                  <button
                    key={distId}
                    type="button"
                    onClick={() => focusDistrict(distId)}
                    className={`px-2 py-1 rounded text-[11px] font-medium transition-colors whitespace-nowrap tabular-nums ${
                      activeDistrict === distId
                        ? 'bg-cyan-500/25 text-cyan-200 border border-cyan-400/60'
                        : 'bg-slate-900 text-slate-300 hover:bg-slate-800 border border-slate-800'
                    }`}
                  >
                    {d.nameTh} ({count})
                  </button>
                );
              })}
            </div>

            {/* Environment Controls: Time, Weather, Traffic, NPCs */}
            <div className="flex flex-wrap items-center gap-1.5">
              <div className="flex items-center bg-slate-900 rounded-lg p-0.5 border border-slate-800">
                {(
                  [
                    { id: 'auto', icon: Sparkles, label: 'อัตโนมัติ' },
                    { id: 'day', icon: Sun, label: 'กลางวัน' },
                    { id: 'sunset', icon: Sunset, label: 'เย็น' },
                    { id: 'night', icon: Moon, label: 'กลางคืน' },
                  ] as const
                ).map((item) => {
                  const Icon = item.icon;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setTimeMode(item.id)}
                      title={item.label}
                      className={`px-2 py-1 rounded text-[11px] flex items-center gap-1 transition-colors ${
                        timeMode === item.id
                          ? 'bg-amber-500/25 text-amber-300'
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      <Icon className="w-3 h-3" />
                      <span className="hidden sm:inline">{item.label}</span>
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center bg-slate-900 rounded-lg p-0.5 border border-slate-800">
                {(
                  [
                    { id: 'clear', icon: Sun, label: 'โปร่ง' },
                    { id: 'rain', icon: CloudRain, label: 'ฝนตก' },
                    { id: 'mist', icon: CloudFog, label: 'หมอก' },
                  ] as const
                ).map((w) => {
                  const Icon = w.icon;
                  return (
                    <button
                      key={w.id}
                      type="button"
                      onClick={() => setWeatherMode(w.id)}
                      title={w.label}
                      className={`px-2 py-1 rounded text-[11px] flex items-center gap-1 transition-colors ${
                        weatherMode === w.id
                          ? 'bg-cyan-500/25 text-cyan-300'
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      <Icon className="w-3 h-3" />
                      <span className="hidden md:inline">{w.label}</span>
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={() => setShowTraffic((v) => !v)}
                title="เปิด/ปิด การจราจร"
                className={`p-1.5 rounded-lg border text-xs transition-colors ${
                  showTraffic
                    ? 'bg-emerald-500/15 border-emerald-400/40 text-emerald-300'
                    : 'bg-slate-900 border-slate-800 text-slate-500'
                }`}
              >
                <Car className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setShowNpcs((v) => !v)}
                title="เปิด/ปิด ประชากร NPC"
                className={`p-1.5 rounded-lg border text-xs transition-colors ${
                  showNpcs
                    ? 'bg-emerald-500/15 border-emerald-400/40 text-emerald-300'
                    : 'bg-slate-900 border-slate-800 text-slate-500'
                }`}
              >
                <Users className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
