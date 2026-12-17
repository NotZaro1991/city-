import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RectAreaLightUniformsLib } from 'three/addons/lights/RectAreaLightUniformsLib.js';
import { createHumanAvatarRig, type HumanAvatarRig, updateAvatarRigAnimation } from '../lib/avatar3D.ts';
import type { AvatarAnimState, AvatarConfig } from '../shared/types.ts';

export type PreviewCameraAngle = 'front' | 'side' | 'back';
export type StudioLightingMood = 'ue5_studio' | 'midnight_runway' | 'golden_gala' | 'obsidian_editorial';

export interface PreviewCameraCommand {
  type:
    | 'front'
    | 'side'
    | 'back'
    | 'portrait'
    | 'full_body'
    | 'rotate_left'
    | 'rotate_right'
    | 'tilt_up'
    | 'tilt_down'
    | 'zoom_in'
    | 'zoom_out'
    | 'reset';
  seq: number;
}

interface AvatarPreview3DProps {
  avatar: AvatarConfig;
  animState?: AvatarAnimState;
  accentColor?: string;
  cameraAngle?: PreviewCameraAngle;
  zoomLevel?: number;
  autoRotate?: boolean;
  studioMood?: StudioLightingMood;
  cameraCommand?: PreviewCameraCommand | null;
  onRegisterCapture?: (captureFn: (() => string | null) | null) => void;
  className?: string;
}

function disposeGroup(obj: THREE.Object3D): void {
  obj.traverse((child) => {
    const mesh = child as THREE.Mesh;
    if (mesh.geometry) mesh.geometry.dispose();
    if (mesh.material) {
      if (Array.isArray(mesh.material)) mesh.material.forEach((m) => m.dispose());
      else mesh.material.dispose();
    }
  });
}

const STUDIO_MOOD_PRESETS: Record<
  StudioLightingMood,
  {
    bg: number;
    fog: number;
    keyColor: number;
    keyInt: number;
    rimColor: number;
    rimInt: number;
    fillColor: number;
    fillInt: number;
    haloColor: number;
    beamColor: number;
    floorColor: number;
    plinthColor: number;
    moteOpacity: number;
    beamOpacity: number;
  }
> = {
  ue5_studio: {
    bg: 0x1b2230,
    fog: 0x1b2230,
    keyColor: 0xffffff,
    keyInt: 2.55,
    rimColor: 0xcfe4ff,
    rimInt: 1.4,
    fillColor: 0xdbeafe,
    fillInt: 0.82,
    haloColor: 0x94a3b8,
    beamColor: 0xe2e8f0,
    floorColor: 0x1e2636,
    plinthColor: 0x252e40,
    moteOpacity: 0.16,
    beamOpacity: 0.025,
  },
  midnight_runway: {
    bg: 0x060b16,
    fog: 0x060b16,
    keyColor: 0xfff3dc,
    keyInt: 2.25,
    rimColor: 0x00e5ff,
    rimInt: 1.45,
    fillColor: 0xd4af37,
    fillInt: 0.65,
    haloColor: 0x00e5ff,
    beamColor: 0x38bdf8,
    floorColor: 0x060a14,
    plinthColor: 0x0d1322,
    moteOpacity: 0.62,
    beamOpacity: 0.045,
  },
  golden_gala: {
    bg: 0x0b0907,
    fog: 0x0b0907,
    keyColor: 0xffebc2,
    keyInt: 2.4,
    rimColor: 0xf5c84c,
    rimInt: 1.5,
    fillColor: 0xf97316,
    fillInt: 0.48,
    haloColor: 0xf5c84c,
    beamColor: 0xfde047,
    floorColor: 0x0b0907,
    plinthColor: 0x16120c,
    moteOpacity: 0.68,
    beamOpacity: 0.045,
  },
  obsidian_editorial: {
    bg: 0x080a10,
    fog: 0x080a10,
    keyColor: 0xffffff,
    keyInt: 2.35,
    rimColor: 0xa855f7,
    rimInt: 1.35,
    fillColor: 0x94a3b8,
    fillInt: 0.55,
    haloColor: 0xa855f7,
    beamColor: 0xc084fc,
    floorColor: 0x080a10,
    plinthColor: 0x111522,
    moteOpacity: 0.55,
    beamOpacity: 0.045,
  },
};

export const AvatarPreview3D: React.FC<AvatarPreview3DProps> = ({
  avatar,
  animState = 'idle',
  accentColor = '#D4AF37',
  cameraAngle = 'front',
  zoomLevel = 1,
  autoRotate = false,
  studioMood = 'ue5_studio',
  cameraCommand = null,
  onRegisterCapture,
  className = 'w-full h-full',
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const avatarRef = useRef(avatar);
  const animStateRef = useRef<AvatarAnimState>(animState);
  const animChangedAtRef = useRef<number>(Date.now());
  const accentRef = useRef(accentColor);
  const autoRotateRef = useRef(autoRotate);
  const rebuildRigRef = useRef<(() => void) | null>(null);
  const applyMoodRef = useRef<((mood: StudioLightingMood) => void) | null>(null);
  const targetCamPosRef = useRef<THREE.Vector3 | null>(null);
  const targetLookAtRef = useRef<THREE.Vector3 | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const lastCmdSeqRef = useRef<number>(0);

  avatarRef.current = avatar;
  accentRef.current = accentColor;
  autoRotateRef.current = autoRotate;

  useEffect(() => {
    animStateRef.current = animState;
    animChangedAtRef.current = Date.now();
  }, [animState]);

  useEffect(() => {
    rebuildRigRef.current?.();
  }, [avatar, accentColor]);

  useEffect(() => {
    applyMoodRef.current?.(studioMood);
  }, [studioMood]);

  useEffect(() => {
    const dist = THREE.MathUtils.clamp(3.38 / Math.max(0.65, zoomLevel), 1.75, 5.1);
    if (cameraAngle === 'side') {
      targetCamPosRef.current = new THREE.Vector3(dist, 1.3, 0.25);
      targetLookAtRef.current = new THREE.Vector3(0, 1.0, 0);
    } else if (cameraAngle === 'back') {
      targetCamPosRef.current = new THREE.Vector3(0, 1.32, -dist);
      targetLookAtRef.current = new THREE.Vector3(0, 1.0, 0);
    } else {
      // Classic front three-quarter game character showcase view
      targetCamPosRef.current = new THREE.Vector3(dist * 0.32, 1.32, dist * 0.94);
      targetLookAtRef.current = new THREE.Vector3(0, 1.0, 0);
    }
  }, [cameraAngle, zoomLevel]);

  // Execute imperative 360° horizontal & vertical camera commands
  useEffect(() => {
    if (!cameraCommand || cameraCommand.seq === lastCmdSeqRef.current) return;
    lastCmdSeqRef.current = cameraCommand.seq;
    const cam = cameraRef.current;
    const ctrl = controlsRef.current;
    if (!cam || !ctrl) return;

    const offset = cam.position.clone().sub(ctrl.target);
    const sph = new THREE.Spherical().setFromVector3(offset);

    switch (cameraCommand.type) {
      case 'reset':
      case 'full_body':
      case 'front':
        targetLookAtRef.current = new THREE.Vector3(0, 1.0, 0);
        targetCamPosRef.current = new THREE.Vector3(1.08, 1.32, 3.18);
        return;
      case 'side':
        targetLookAtRef.current = new THREE.Vector3(0, 1.0, 0);
        targetCamPosRef.current = new THREE.Vector3(3.3, 1.3, 0.22);
        return;
      case 'back':
        targetLookAtRef.current = new THREE.Vector3(0, 1.0, 0);
        targetCamPosRef.current = new THREE.Vector3(0, 1.32, -3.35);
        return;
      case 'portrait':
        targetLookAtRef.current = new THREE.Vector3(0, 1.48, 0);
        targetCamPosRef.current = new THREE.Vector3(0.42, 1.56, 1.72);
        return;
      case 'rotate_left':
        sph.theta -= Math.PI / 5;
        break;
      case 'rotate_right':
        sph.theta += Math.PI / 5;
        break;
      case 'tilt_up':
        sph.phi = THREE.MathUtils.clamp(sph.phi - 0.22, 0.22, Math.PI - 0.42);
        break;
      case 'tilt_down':
        sph.phi = THREE.MathUtils.clamp(sph.phi + 0.22, 0.22, Math.PI - 0.42);
        break;
      case 'zoom_in':
        sph.radius = THREE.MathUtils.clamp(sph.radius * 0.84, 1.45, 4.9);
        break;
      case 'zoom_out':
        sph.radius = THREE.MathUtils.clamp(sph.radius * 1.18, 1.45, 4.9);
        break;
    }

    const nextPos = ctrl.target.clone().add(new THREE.Vector3().setFromSpherical(sph));
    targetCamPosRef.current = nextPos;
    targetLookAtRef.current = ctrl.target.clone();
  }, [cameraCommand]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = (() => {
      const gl = document.createElement('canvas').getContext('webgl2');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    const width = container.clientWidth || 380;
    const height = container.clientHeight || 480;

    const initialMood = STUDIO_MOOD_PRESETS[studioMood];
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(initialMood.bg);
    scene.fog = new THREE.FogExp2(initialMood.fog, 0.085);

    const camera = new THREE.PerspectiveCamera(32, width / height, 0.1, 45);
    camera.position.set(1.08, 1.32, 3.18);
    cameraRef.current = camera;

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: true,
    });
    renderer.setSize(width, height);
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.16;
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(renderer.domElement);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmrem.dispose();

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.07;
    controls.enablePan = false;
    controls.minDistance = 1.45;
    controls.maxDistance = 4.9;
    // Allow full 360° horizontal & generous vertical showcase tilt (hero low-angle to couture top-down)
    controls.minPolarAngle = 0.22;
    controls.maxPolarAngle = Math.PI - 0.42;
    controls.target.set(0, 1.0, 0);
    controls.addEventListener('start', () => {
      targetCamPosRef.current = null;
      targetLookAtRef.current = null;
    });
    controlsRef.current = controls;

    // AAA / UE5 Multi-Point Character Studio Lighting + Softbox Area Lights
    const hemi = new THREE.HemisphereLight(0xdbeafe, 0x090d16, 0.72);
    const key = new THREE.DirectionalLight(initialMood.keyColor, initialMood.keyInt);
    key.position.set(2.8, 4.8, 3.6);
    key.castShadow = !isSoftwareGl;
    if (key.castShadow) {
      key.shadow.mapSize.set(1024, 1024);
      key.shadow.camera.left = -1.6;
      key.shadow.camera.right = 1.6;
      key.shadow.camera.top = 2.4;
      key.shadow.camera.bottom = -0.5;
      key.shadow.camera.near = 0.5;
      key.shadow.camera.far = 14;
      key.shadow.bias = -0.0005;
      key.shadow.normalBias = 0.02;
    }
    const rim = new THREE.DirectionalLight(initialMood.rimColor, initialMood.rimInt);
    rim.position.set(-3.0, 3.4, -3.2);
    const fill = new THREE.DirectionalLight(initialMood.fillColor, initialMood.fillInt);
    fill.position.set(-2.6, 1.8, 3.2);
    const underLight = new THREE.PointLight(initialMood.haloColor, 0.65, 3.4);
    underLight.position.set(0, 0.14, 0.45);
    scene.add(hemi, key, rim, fill, underLight);

    // Dual UE5 Studio Softbox Panels for elongated specular highlights on skin, hair, leather & gold
    if (!isSoftwareGl) {
      RectAreaLightUniformsLib.init();
      const keySoftbox = new THREE.RectAreaLight(0xfff8ee, 2.2, 2.2, 2.6);
      keySoftbox.position.set(2.1, 2.2, 2.4);
      keySoftbox.lookAt(0, 1.15, 0);
      const rimSoftbox = new THREE.RectAreaLight(0xdbeafe, 1.8, 1.8, 2.4);
      rimSoftbox.position.set(-2.2, 1.9, -1.9);
      rimSoftbox.lookAt(0, 1.15, 0);
      scene.add(keySoftbox, rimSoftbox);
    }

    // Soft radial contact shadow disc directly under the character's shoes for solid grounding
    const shadowCanvas = document.createElement('canvas');
    shadowCanvas.width = 128;
    shadowCanvas.height = 128;
    const sctx = shadowCanvas.getContext('2d');
    if (sctx) {
      const grad = sctx.createRadialGradient(64, 64, 6, 64, 64, 60);
      grad.addColorStop(0, 'rgba(0,0,0,0.58)');
      grad.addColorStop(0.55, 'rgba(0,0,0,0.22)');
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      sctx.fillStyle = grad;
      sctx.fillRect(0, 0, 128, 128);
    }
    const contactShadowTex = new THREE.CanvasTexture(shadowCanvas);
    const contactShadow = new THREE.Mesh(
      new THREE.PlaneGeometry(1.18, 1.18),
      new THREE.MeshBasicMaterial({
        map: contactShadowTex,
        transparent: true,
        depthWrite: false,
      })
    );
    contactShadow.rotation.x = -Math.PI / 2;
    contactShadow.position.y = 0.005;
    scene.add(contactShadow);

    // Tiered Obsidian Marble & Brushed Gold Haute Couture Showcase Pedestal
    const pedestalGroup = new THREE.Group();
    const topPlinthMat = new THREE.MeshPhysicalMaterial({
      color: initialMood.plinthColor,
      roughness: 0.2,
      metalness: 0.42,
      clearcoat: 0.85,
      clearcoatRoughness: 0.14,
    });
    const topPlinth = new THREE.Mesh(
      new THREE.CylinderGeometry(0.86, 0.94, 0.14, 48),
      topPlinthMat
    );
    topPlinth.position.y = -0.07;
    topPlinth.receiveShadow = true;

    const lowerPlinth = new THREE.Mesh(
      new THREE.CylinderGeometry(1.06, 1.18, 0.12, 48),
      new THREE.MeshPhysicalMaterial({
        color: 0x0b101d,
        roughness: 0.28,
        metalness: 0.55,
        clearcoat: 0.6,
      })
    );
    lowerPlinth.position.y = -0.2;
    lowerPlinth.receiveShadow = true;

    const goldRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.9, 0.024, 14, 56),
      new THREE.MeshPhysicalMaterial({
        color: 0xe7c266,
        metalness: 0.95,
        roughness: 0.15,
        clearcoat: 0.7,
      })
    );
    goldRing.rotation.x = Math.PI / 2;
    goldRing.position.y = 0.005;

    const haloMat = new THREE.MeshBasicMaterial({
      color: initialMood.haloColor,
      transparent: true,
      opacity: 0.58,
      side: THREE.DoubleSide,
    });
    const outerGlow = new THREE.Mesh(new THREE.RingGeometry(1.02, 1.07, 56), haloMat);
    outerGlow.rotation.x = -Math.PI / 2;
    outerGlow.position.y = -0.135;

    // Subtle reflective studio floor
    const studioFloorMat = new THREE.MeshPhysicalMaterial({
      color: initialMood.floorColor,
      roughness: 0.26,
      metalness: 0.42,
      clearcoat: 0.45,
    });
    const studioFloor = new THREE.Mesh(new THREE.CircleGeometry(7.5, 48), studioFloorMat);
    studioFloor.rotation.x = -Math.PI / 2;
    studioFloor.position.y = -0.26;
    studioFloor.receiveShadow = true;

    // Soft overhead cinematic spotlight volumetric cone
    const beamMat = new THREE.MeshBasicMaterial({
      color: initialMood.beamColor,
      transparent: true,
      opacity: initialMood.beamOpacity,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const spotlightCone = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 1.42, 4.2, 32, 1, true), beamMat);
    spotlightCone.position.y = 1.9;

    // Floating golden bokeh dust motes for AAA cinematic atmosphere
    const moteCount = 44;
    const motePos = new Float32Array(moteCount * 3);
    for (let i = 0; i < moteCount; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = 0.65 + Math.random() * 1.45;
      motePos[i * 3] = Math.cos(a) * r;
      motePos[i * 3 + 1] = 0.15 + Math.random() * 2.25;
      motePos[i * 3 + 2] = Math.sin(a) * r;
    }
    const moteGeo = new THREE.BufferGeometry();
    moteGeo.setAttribute('position', new THREE.BufferAttribute(motePos, 3));
    const moteMat = new THREE.PointsMaterial({
      color: 0xfde68a,
      size: 0.032,
      transparent: true,
      opacity: initialMood.moteOpacity,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const motes = new THREE.Points(moteGeo, moteMat);

    pedestalGroup.add(topPlinth, lowerPlinth, goldRing, outerGlow, studioFloor, spotlightCone, motes);
    scene.add(pedestalGroup);

    const applyMood = (mood: StudioLightingMood) => {
      const preset = STUDIO_MOOD_PRESETS[mood];
      scene.background = new THREE.Color(preset.bg);
      if (scene.fog instanceof THREE.FogExp2) {
        scene.fog.color.setHex(preset.fog);
      }
      key.color.setHex(preset.keyColor);
      key.intensity = preset.keyInt;
      rim.color.setHex(preset.rimColor);
      rim.intensity = preset.rimInt;
      fill.color.setHex(preset.fillColor);
      fill.intensity = preset.fillInt;
      underLight.color.setHex(preset.haloColor);
      haloMat.color.setHex(preset.haloColor);
      beamMat.color.setHex(preset.beamColor);
      beamMat.opacity = preset.beamOpacity;
      topPlinthMat.color.setHex(preset.plinthColor);
      studioFloorMat.color.setHex(preset.floorColor);
      moteMat.opacity = preset.moteOpacity;
    };
    applyMoodRef.current = applyMood;

    const avatarHolder = new THREE.Group();
    scene.add(avatarHolder);
    let currentRig: HumanAvatarRig | null = null;

    const rebuildRig = () => {
      if (currentRig) {
        avatarHolder.remove(currentRig.root);
        disposeGroup(currentRig.root);
      }
      currentRig = createHumanAvatarRig(avatarRef.current, accentRef.current);
      avatarHolder.add(currentRig.root);
    };
    rebuildRigRef.current = rebuildRig;
    rebuildRig();

    // Register snapshot export function for HD Character Showcase capture
    onRegisterCapture?.(() => {
      renderer.render(scene, camera);
      try {
        return renderer.domElement.toDataURL('image/png');
      } catch {
        return null;
      }
    });

    const handleResize = () => {
      if (!mountRef.current) return;
      const w = mountRef.current.clientWidth || 380;
      const h = mountRef.current.clientHeight || 480;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    const resizeObs = new ResizeObserver(handleResize);
    resizeObs.observe(container);
    window.addEventListener('resize', handleResize);

    const clock = new THREE.Clock();
    let frameId = 0;
    let disposed = false;

    const afterDraw = (cb: () => void) => {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const st = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (st === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 6);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 75);
        }
      };
      frameId = window.setTimeout(poll, 6);
    };

    const tick = () => {
      if (disposed) return;
      const dt = Math.min(clock.getDelta(), 0.1);
      const elapsed = clock.getElapsedTime();
      const age = (Date.now() - animChangedAtRef.current) / 1000;

      if (currentRig) {
        updateAvatarRigAnimation(currentRig, animStateRef.current, dt, elapsed, age);
      }

      if (autoRotateRef.current && !targetCamPosRef.current) {
        avatarHolder.rotation.y += dt * 0.55;
      }
      goldRing.rotation.z += dt * 0.2;
      motes.rotation.y += dt * 0.08;
      motes.position.y = Math.sin(elapsed * 0.65) * 0.06;

      if (targetCamPosRef.current) {
        camera.position.lerp(targetCamPosRef.current, Math.min(1, dt * 6.5));
        if (targetLookAtRef.current) {
          controls.target.lerp(targetLookAtRef.current, Math.min(1, dt * 6.5));
        }
        if (camera.position.distanceTo(targetCamPosRef.current) < 0.035) {
          targetCamPosRef.current = null;
          targetLookAtRef.current = null;
        }
      }

      controls.update();
      renderer.render(scene, camera);

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    };
    tick();

    return () => {
      disposed = true;
      onRegisterCapture?.(null);
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      resizeObs.disconnect();
      window.removeEventListener('resize', handleResize);
      controls.dispose();
      envTex.dispose();
      contactShadowTex.dispose();
      disposeGroup(scene);
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  return <div ref={mountRef} className={className} />;
};
