import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  createArchitecturalPropertyModel,
  createEmptyLandPlot,
} from '../lib/architecture3D.ts';
import {
  createHumanAvatarRig,
  type HumanAvatarRig,
  updateAvatarRigAnimation,
} from '../lib/avatar3D.ts';
import { DicePhysicsManager } from '../managers/DicePhysicsManager.ts';
import { isValidDiceId, type DiceSkinId } from '../shared/neonCatalog.ts';
import { CharacterMovementController } from '../lib/movementController.ts';
import { soundFx } from '../lib/soundFx.ts';
import { getSharedProceduralTextures } from '../lib/proceduralTextures3D.ts';
import {
  createSurroundingWorld3D,
  type EnvironmentTimeOfDay,
  type EnvironmentWeather,
} from '../lib/surroundingWorld3D.ts';
import {
  createOrganicBroadleafCanopyGeometry,
  createOrganicFoliageMaterial,
  createOrganicPineCanopyGeometry,
} from '../lib/photorealisticMiniature3D.ts';
import {
  addIndustrialEngineeringDetails,
  addSkybridgeTruss,
  addSkyscraperEngineeringDetails,
  createAircraftFleet,
  createParkGazebo,
} from '../lib/metropolisDetails3D.ts';
import { createDefaultAvatar } from '../shared/avatarCatalog.ts';
import {
  HALF_SPAN,
  TILE_CENTER_Y,
  TILE_STEP,
  TILE_THICKNESS,
  TILE_TOP_Y,
  getTileWorldTransform,
} from '../shared/boardCoordinates.ts';
import {
  DISTRICT_META,
  getParcelOwnershipStatus,
  getPropertyCategoryShortTag,
  getTileCityDistrict,
  MEGA_CITY_DISTRICTS,
  RANK_BADGE_META,
  type ParcelOwnershipVisual,
} from '../shared/gameCatalog.ts';
import type {
  BoardTile,
  CityDistrictId,
  GameSettings,
  MapFilterMode,
  MatchState,
  PlayerRankTier,
  SpecialTileEventCategory,
} from '../shared/types.ts';

export { getTileWorldTransform };
export type { EnvironmentTimeOfDay, EnvironmentWeather };

/**
 * Shared deterministic tile filter matcher for both the 3D Mega Business City viewport
 * and the Interactive Mega City Map modal.
 */
export function doesTileMatchMapFilter(
  state: MatchState,
  tile: BoardTile,
  filter: MapFilterMode,
  viewerPlayerId: string | null | undefined
): boolean {
  if (!filter || filter === 'all') return true;
  if (filter.startsWith('district:')) {
    const targetDist = filter.slice('district:'.length) as CityDistrictId;
    return getTileCityDistrict(tile) === targetDist;
  }
  switch (filter) {
    case 'my_properties':
      return Boolean(viewerPlayerId) && tile.tileType === 'property' && tile.ownerId === viewerPlayerId;
    case 'competitor_properties':
      return Boolean(tile.ownerId) && tile.tileType === 'property' && tile.ownerId !== viewerPlayerId;
    case 'available_properties':
      return tile.tileType === 'property' && !tile.ownerId;
    case 'businesses':
      return state.businesses.some((b) => b.tileIndex === tile.index);
    case 'companies':
      return (state.corporations || []).some((c) => c.tileIndex === tile.index);
    case 'takeover_targets':
      return (state.corporations || []).some(
        (c) =>
          c.tileIndex === tile.index &&
          c.ownerId !== viewerPlayerId &&
          state.round >= c.defenseShieldUntilRound &&
          state.round >= c.takeoverCooldownUntilRound
      );
    case 'auctions':
      return (
        (state.activeAuction?.status === 'active' && state.activeAuction.tileIndex === tile.index) ||
        (state.activeTakeoverAuction?.status === 'active' && state.activeTakeoverAuction.tileIndex === tile.index)
      );
    case 'under_construction':
      return tile.tileType === 'property' && Boolean(tile.ownerId) && tile.developmentLevel > 0 && tile.developmentLevel < 5;
    default:
      return true;
  }
}

export type CameraPresetMode =
  | 'overview'
  | 'land_inspect'
  | 'street_level'
  | 'focus_active'
  | 'harbor'
  | 'focus_selected';

export interface HoverTileInfo {
  tileIndex: number;
  clientX: number;
  clientY: number;
}

export interface CameraCommand {
  type:
    | 'reset'
    | 'focus_player'
    | 'focus_property'
    | 'land_inspect'
    | 'street_level'
    | 'zoom_in'
    | 'zoom_out'
    | 'tilt_up'
    | 'tilt_down'
    | 'rotate_left'
    | 'rotate_right';
  playerId?: string;
  tileIndex?: number;
  seq: number;
}

interface IsometricBoard3DProps {
  state: MatchState;
  selectedTileIndex: number | null;
  onSelectTile: (index: number) => void;
  onHoverTile?: (info: HoverTileInfo | null) => void;
  nightMode: boolean;
  timeOfDay?: EnvironmentTimeOfDay;
  weather?: EnvironmentWeather;
  cameraPreset: CameraPresetMode;
  activePlayerId?: string | null;
  settings?: GameSettings;
  cameraCommand?: CameraCommand | null;
  autoFollowActive?: boolean;
  autoFocusSelected?: boolean;
  cameraLocked?: boolean;
  cinematicDice?: boolean;
  mapFilter?: MapFilterMode;
  inspectionMode?: boolean;
  viewerPlayerId?: string | null;
  equippedDiceId?: DiceSkinId;
  paused?: boolean;
  movementControllerRef?: React.MutableRefObject<CharacterMovementController | null>;
  onMovementBusyChange?: (busy: boolean) => void;
}

interface BuildingAnimEntry {
  wrapper: THREE.Group;
  currentMesh: THREE.Group;
  outgoingMesh: THREE.Group | null;
  fxGroup: THREE.Group | null;
  ownerId: string | null;
  level: number;
  isMortgaged: boolean;
  buildingModelId: string | undefined;
  animProgress: number;
  isUpgrading: boolean;
  targetHeight: number;
  spireCrown: THREE.Object3D | null;
  smokeWorldPos: THREE.Vector3 | null;
}

interface PlayerMarkerRig {
  arrowGroup: THREE.Group;
  arrowMat: THREE.MeshStandardMaterial;
  groundRing: THREE.Mesh;
  pulseRing: THREE.Mesh;
  shadowDisc: THREE.Mesh;
  labelSprite: THREE.Sprite;
  labelSig: string;
}

interface AvatarVisualEntry {
  rig: HumanAvatarRig;
  marker: PlayerMarkerRig;
  avatarSig: string;
  playerColor: string;
  lastServerAnimAt: number;
  emoteAnim: MatchState['players'][number]['animState'] | null;
  emoteStartedAt: number;
}

const DEFAULT_CAM_POS = new THREE.Vector3(64, 68, 64);
const DEFAULT_CAM_LOOK = new THREE.Vector3(0, 0, 0);
const AVATAR_SCALE = 1.84;
const BUILDING_SCALE = 1.66;

function computeBoardFitFrustum(aspect: number): number {
  const safeAsp = Math.max(0.65, aspect);
  // Guarantee all 60 perimeter slots (±43.5 world span, ~125 projected diagonal) fit simultaneously with zero clipping
  return Math.max(92, 136 / safeAsp);
}

function splitThaiTitleLines(name: string): [string, string] {
  const words = name.trim().split(/\s+/);
  if (words.length > 1) {
    const mid = Math.ceil(words.length / 2);
    return [words.slice(0, mid).join(' ').slice(0, 15), words.slice(mid).join(' ').slice(0, 15)];
  }
  if (name.length <= 12) return [name, ''];
  const cut = Math.ceil(name.length / 2);
  return [name.slice(0, cut), name.slice(cut, cut + 14)];
}

// Ultra-Sharp 1024x1024 Neon Corporate Real Estate Land Parcel Texture
// Neon Green = Player-Owned | Neon Gold = Available | Neon Red = Competitor | Neon Blue = Auction
function createTileLabelTexture(
  tile: BoardTile,
  maxAnisotropy: number,
  parcelStatus: ParcelOwnershipVisual,
  ownerColor?: string | null,
  ownerName?: string
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 1024;
  const ctx = canvas.getContext('2d')!;

  const groupHeaderColor = tile.groupColor || DISTRICT_META[tile.district]?.color || '#2563EB';
  const isSpecial = tile.tileType !== 'property';
  const statusHex = isSpecial
    ? tile.tileType === 'bonus'
      ? '#00FF9D'
      : '#00D8FF'
    : parcelStatus.hex;
  const catShortTag = getPropertyCategoryShortTag(tile);

  // Deep Graphite Black & Midnight Navy corporate deed base
  if (tile.tileType === 'bonus') {
    ctx.fillStyle = '#051D17';
  } else if (isSpecial) {
    ctx.fillStyle = '#081226';
  } else if (parcelStatus.status === 'owned_mine') {
    ctx.fillStyle = '#051A14';
  } else if (parcelStatus.status === 'auction') {
    ctx.fillStyle = '#06182B';
  } else if (parcelStatus.status === 'owned_rival') {
    ctx.fillStyle = '#1E0810';
  } else {
    ctx.fillStyle = '#090F1D';
  }
  ctx.fillRect(0, 0, 1024, 1024);

  // Subtle architectural grid lines inside graphite deed plate
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.08)';
  ctx.lineWidth = 3;
  for (let g = 128; g < 1024; g += 128) {
    ctx.beginPath();
    ctx.moveTo(g, 250);
    ctx.lineTo(g, 976);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(48, g);
    ctx.lineTo(976, g);
    ctx.stroke();
  }

  // Recessed Midnight Navy inner card surface
  ctx.fillStyle = isSpecial ? '#0D1C38' : '#0D1528';
  ctx.fillRect(58, 266, 908, 700);

  // Luminous Neon Ownership Perimeter Line (Green / Gold / Red / Blue)
  ctx.strokeStyle = statusHex;
  ctx.lineWidth = isSpecial ? 36 : 54;
  ctx.strokeRect(24, 24, 976, 976);

  // Inner metallic silver-cyan hairline survey frame
  ctx.strokeStyle = isSpecial ? 'rgba(0, 216, 255, 0.72)' : 'rgba(226, 232, 240, 0.35)';
  ctx.lineWidth = 6;
  ctx.strokeRect(58, 58, 908, 908);

  // Corporate District Accent Header Band
  const headerGrad = ctx.createLinearGradient(50, 50, 974, 256);
  headerGrad.addColorStop(0, '#0B1325');
  headerGrad.addColorStop(0.55, tile.tileType === 'bonus' ? '#047857' : groupHeaderColor);
  headerGrad.addColorStop(1, '#091122');
  ctx.fillStyle = headerGrad;
  ctx.fillRect(50, 50, 924, 206);

  // Bright Neon Ownership Divider Bar
  ctx.fillStyle = statusHex;
  ctx.fillRect(50, 252, 924, 24);

  // Unique Deed Number & Lot Index (#01..#60)
  ctx.shadowColor = 'rgba(0, 0, 0, 0.85)';
  ctx.shadowBlur = 8;
  ctx.shadowOffsetY = 3;
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '800 66px "JetBrains Mono", monospace';
  ctx.textAlign = 'left';
  const leftCode = tile.deedNumber ? tile.deedNumber : `DEED-${String(tile.index + 1).padStart(3, '0')}`;
  ctx.fillText(leftCode, 76, 148);
  ctx.font = '700 42px "JetBrains Mono", monospace';
  ctx.fillStyle = statusHex;
  ctx.fillText(`LOT #${String(tile.index + 1).padStart(2, '0')} / 60`, 78, 218);

  // Crisp Category Indicator Box (top-right)
  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;
  ctx.fillStyle = 'rgba(6, 10, 20, 0.84)';
  ctx.fillRect(674, 88, 274, 124);
  ctx.strokeStyle = statusHex;
  ctx.lineWidth = 6;
  ctx.strokeRect(674, 88, 274, 124);
  ctx.fillStyle = '#F8FAFC';
  ctx.font = '800 50px "JetBrains Mono", "Kanit", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(catShortTag, 811, 168);

  // High-Contrast Pure White Property Name
  const [line1, line2] = splitThaiTitleLines(tile.name);
  ctx.textAlign = 'center';
  ctx.font = line2
    ? '800 94px "Kanit", "Noto Sans Thai", sans-serif'
    : '800 108px "Kanit", "Noto Sans Thai", sans-serif';
  ctx.fillStyle = '#FFFFFF';
  ctx.shadowColor = 'rgba(0, 0, 0, 0.9)';
  ctx.shadowBlur = 10;
  ctx.shadowOffsetY = 4;
  if (line2) {
    ctx.fillText(line1, 512, 412);
    ctx.fillText(line2, 512, 530);
  } else {
    ctx.fillText(line1, 512, 476);
  }
  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;

  // Ownership Status & Owner Strip
  if (tile.tileType === 'property') {
    ctx.fillStyle = '#060B17';
    ctx.fillRect(72, 600, 880, 124);
    ctx.fillStyle = statusHex;
    ctx.fillRect(72, 600, 34, 124);
    ctx.fillRect(918, 600, 34, 124);
    ctx.strokeStyle = statusHex;
    ctx.lineWidth = 7;
    ctx.strokeRect(72, 600, 880, 124);

    if (parcelStatus.status === 'auction') {
      ctx.fillStyle = '#00D8FF';
      ctx.font = '800 60px "Kanit", "Noto Sans Thai", sans-serif';
      ctx.fillText('AUCTION · ประมูลสด', 512, 682);
    } else if (ownerName && ownerColor) {
      ctx.fillStyle = '#FFFFFF';
      ctx.font = '800 58px "Kanit", "Noto Sans Thai", sans-serif';
      const stars = tile.developmentLevel > 0 ? '★'.repeat(tile.developmentLevel) : 'DEED';
      const prefix = parcelStatus.status === 'owned_mine' ? 'OWNED · ' : '';
      ctx.fillText(`${prefix}${ownerName.slice(0, 9)} · L${tile.developmentLevel} ${stars}`, 512, 682);
    } else {
      ctx.fillStyle = '#FFD166';
      ctx.font = '800 56px "Kanit", "Noto Sans Thai", sans-serif';
      ctx.fillText('AVAILABLE · ว่างพร้อมซื้อ', 512, 682);
    }
  }

  // Graphite Black Valuation Footer with Luminous Metallic Gold Price
  const priceVal = tile.ownerId ? tile.marketValue : tile.purchasePrice;
  const formattedPrice =
    priceVal >= 1_000_000
      ? `฿${(priceVal / 1_000_000).toFixed(2)}M`
      : `฿${Math.round(priceVal / 1000)}K`;
  const footer =
    tile.purchasePrice > 0
      ? formattedPrice
      : tile.tileType === 'start'
      ? '+฿120K'
      : tile.tileType === 'bonus'
      ? '+DIVIDEND'
      : tile.tileType === 'lucky_wheel'
      ? 'WHEEL'
      : tile.tileType === 'tax'
      ? 'TAX'
      : 'METRO HUB';

  ctx.fillStyle = '#04070F';
  ctx.fillRect(126, 770, 772, 160);
  ctx.strokeStyle = statusHex;
  ctx.lineWidth = 9;
  ctx.strokeRect(126, 770, 772, 160);

  ctx.fillStyle = tile.tileType === 'bonus' ? '#00FF9D' : '#FFD166';
  ctx.font = '800 106px "JetBrains Mono", "Kanit", sans-serif';
  ctx.fillText(footer, 512, 886);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(16, maxAnisotropy);
  return tex;
}

// Compact Floating Overhead Deed & Price Beacon Sprite (visible in Inspection Mode or when zoomed in)
function createParcelBeaconTexture(
  tile: BoardTile,
  parcelStatus: ParcelOwnershipVisual
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 320;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;

  const hex = tile.tileType === 'property' ? parcelStatus.hex : '#00D8FF';
  ctx.fillStyle = 'rgba(6, 10, 20, 0.94)';
  ctx.fillRect(4, 4, 312, 120);
  ctx.fillStyle = hex;
  ctx.fillRect(4, 4, 312, 12);
  ctx.strokeStyle = hex;
  ctx.lineWidth = 5;
  ctx.strokeRect(4, 4, 312, 120);

  ctx.fillStyle = hex;
  ctx.font = '800 26px "JetBrains Mono", monospace';
  ctx.textAlign = 'left';
  ctx.fillText(`#${String(tile.index + 1).padStart(2, '0')} ${getPropertyCategoryShortTag(tile)}`, 18, 48);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '800 32px "JetBrains Mono", "Kanit", sans-serif';
  ctx.textAlign = 'left';
  const val = tile.ownerId ? tile.marketValue : tile.purchasePrice;
  const priceStr =
    val > 0
      ? val >= 1_000_000
        ? `฿${(val / 1_000_000).toFixed(2)}M`
        : `฿${Math.round(val / 1000)}K`
      : tile.name.slice(0, 10);
  ctx.fillText(priceStr, 18, 98);

  if (tile.tileType === 'property') {
    ctx.fillStyle = '#94A3B8';
    ctx.font = '700 24px "JetBrains Mono", monospace';
    ctx.textAlign = 'right';
    ctx.fillText(`L${tile.developmentLevel}`, 300, 96);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// Always-readable floating Player Marker Sprite (#Number · Name · Rank)
function createPlayerLabelTexture(
  playerNumber: number,
  name: string,
  playerColor: string,
  rankTier: PlayerRankTier,
  isActive: boolean
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 144;
  const ctx = canvas.getContext('2d')!;

  const rankMeta = RANK_BADGE_META[rankTier] || RANK_BADGE_META.bronze;

  const x = 14;
  const y = 16;
  const w = 484;
  const h = 112;
  const r = 24;
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();

  ctx.fillStyle = isActive ? 'rgba(9, 20, 40, 0.96)' : 'rgba(9, 18, 35, 0.88)';
  ctx.fill();
  ctx.lineWidth = isActive ? 8 : 5;
  ctx.strokeStyle = isActive ? '#F5C84C' : playerColor;
  ctx.stroke();

  ctx.fillStyle = playerColor;
  ctx.beginPath();
  ctx.arc(68, 72, 34, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#071020';
  ctx.font = '800 38px "JetBrains Mono", "Kanit", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(`P${playerNumber}`, 68, 74);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '700 40px "Kanit", "Noto Sans Thai", sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(name.slice(0, 12), 118, 56);

  ctx.fillStyle = rankMeta.color;
  ctx.font = '700 28px "Kanit", "Noto Sans Thai", sans-serif';
  ctx.fillText(`${rankMeta.icon} ${rankMeta.labelTh}${isActive ? ' · ตาเดิน' : ''}`, 118, 98);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createPlayerMarkerRig(
  playerNumber: number,
  name: string,
  playerColor: string,
  rankTier: PlayerRankTier,
  isActive: boolean
): PlayerMarkerRig {
  const arrowGroup = new THREE.Group();
  const arrowMat = new THREE.MeshStandardMaterial({
    color: playerColor,
    emissive: playerColor,
    emissiveIntensity: isActive ? 0.68 : 0.3,
    roughness: 0.25,
    metalness: 0.4,
  });
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xf5c84c,
    emissive: 0xb45309,
    emissiveIntensity: 0.25,
    roughness: 0.25,
    metalness: 0.85,
  });

  const cone = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.54, 8), arrowMat);
  cone.rotation.x = Math.PI;
  cone.position.y = 0.28;
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.42, 8), arrowMat);
  stem.position.y = 0.72;
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.045, 8, 18), goldMat);
  collar.rotation.x = Math.PI / 2;
  collar.position.y = 0.52;
  arrowGroup.add(cone, stem, collar);
  arrowGroup.position.y = 2.66;

  // Flush contact shadow disc directly on tile surface (prevents floating appearance)
  const shadowDisc = new THREE.Mesh(
    new THREE.CircleGeometry(0.46, 24),
    new THREE.MeshBasicMaterial({
      color: 0x020617,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
    })
  );
  shadowDisc.rotation.x = -Math.PI / 2;
  shadowDisc.position.y = 0.008;

  // Flush ground selection ring in player's exact identity color
  const groundRing = new THREE.Mesh(
    new THREE.RingGeometry(0.46, 0.64, 28),
    new THREE.MeshBasicMaterial({
      color: playerColor,
      transparent: true,
      opacity: 0.92,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  groundRing.rotation.x = -Math.PI / 2;
  groundRing.position.y = 0.015;

  // Active pulsing halo ring flush on ground
  const pulseRing = new THREE.Mesh(
    new THREE.RingGeometry(0.68, 0.88, 28),
    new THREE.MeshBasicMaterial({
      color: 0xf5c84c,
      transparent: true,
      opacity: isActive ? 0.78 : 0,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  pulseRing.rotation.x = -Math.PI / 2;
  pulseRing.position.y = 0.012;
  pulseRing.visible = isActive;

  const labelTex = createPlayerLabelTexture(playerNumber, name, playerColor, rankTier, isActive);
  const labelMat = new THREE.SpriteMaterial({
    map: labelTex,
    transparent: true,
    depthTest: false,
  });
  const labelSprite = new THREE.Sprite(labelMat);
  labelSprite.position.set(0, 3.85, 0);
  labelSprite.scale.set(3.2, 0.9, 1);
  labelSprite.renderOrder = 25;

  return {
    arrowGroup,
    arrowMat,
    groundRing,
    pulseRing,
    shadowDisc,
    labelSprite,
    labelSig: `${playerNumber}_${name}_${playerColor}_${rankTier}_${isActive ? 1 : 0}`,
  };
}

function createSpecialEventSign(category: SpecialTileEventCategory, title: string): THREE.Group {
  const g = new THREE.Group();
  const colorMap: Record<SpecialTileEventCategory, string> = {
    lucky: '#22C55E',
    unlucky: '#EF4444',
    tax: '#F97316',
    bank: '#3B82F6',
    auction: '#F5C84C',
    investment: '#06B6D4',
    economic: '#A855F7',
    reward: '#EAB308',
    mystery: '#EC4899',
  };
  const col = colorMap[category] || '#F5C84C';

  const beaconMat = new THREE.MeshBasicMaterial({
    color: col,
    transparent: true,
    opacity: 0.34,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const beacon = new THREE.Mesh(new THREE.CylinderGeometry(0.72, 1.15, 4.6, 16, 1, true), beaconMat);
  beacon.position.y = 2.3;
  g.add(beacon);

  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = 'rgba(11, 22, 44, 0.94)';
  ctx.fillRect(8, 8, 496, 112);
  ctx.strokeStyle = col;
  ctx.lineWidth = 10;
  ctx.strokeRect(8, 8, 496, 112);
  ctx.fillStyle = '#F8FAFC';
  ctx.font = '700 42px "Kanit", "Noto Sans Thai", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(title.slice(0, 18), 256, 66);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false }));
  sprite.position.y = 5.4;
  sprite.scale.set(4.8, 1.2, 1);
  sprite.renderOrder = 30;
  g.add(sprite);

  return g;
}

function disposeObject3D(root: THREE.Object3D): void {
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.geometry) mesh.geometry.dispose();
    if (mesh.material) {
      if (Array.isArray(mesh.material)) {
        mesh.material.forEach((m) => {
          const sm = m as THREE.MeshStandardMaterial;
          if (sm.map && !sm.map.userData?.shared) sm.map.dispose();
          m.dispose();
        });
      } else {
        const sm = mesh.material as THREE.MeshStandardMaterial;
        if (sm.map && !sm.map.userData?.shared) sm.map.dispose();
        mesh.material.dispose();
      }
    }
  });
}

function createUpgradeBurstFX(maxHeight: number, ownerColor: string): THREE.Group {
  const fx = new THREE.Group();
  const h = Math.max(2.6, maxHeight / BUILDING_SCALE + 1.2);
  const ringMat = new THREE.MeshBasicMaterial({
    color: 0xf5c84c,
    transparent: true,
    opacity: 0.95,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.95, 1.32, 24), ringMat);
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.25;
  ring.name = 'fx_ring';
  fx.add(ring);

  const beamMat = new THREE.MeshBasicMaterial({
    color: ownerColor,
    transparent: true,
    opacity: 0.28,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.92, 1.12, Math.max(3.0, maxHeight + 1.8), 16, 1, true), beamMat);
  beam.position.y = Math.max(1.5, (maxHeight + 1.8) / 2);
  beam.name = 'fx_beam';
  fx.add(beam);

  // Miniature 3D Construction Tower Crane + Perimeter Scaffolding during Property Upgrade
  const craneMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    emissive: 0xb45309,
    emissiveIntensity: 0.4,
    roughness: 0.35,
    metalness: 0.55,
    transparent: true,
    opacity: 0.95,
  });
  const scaffoldMat = new THREE.MeshStandardMaterial({
    color: 0x94a3b8,
    roughness: 0.5,
    metalness: 0.7,
    transparent: true,
    opacity: 0.88,
  });
  const craneGroup = new THREE.Group();
  craneGroup.name = 'fx_crane';
  const mast = new THREE.Mesh(new THREE.BoxGeometry(0.18, h, 0.18), craneMat);
  mast.position.set(0.95, h / 2, 0.95);
  craneGroup.add(mast);

  const jibPivot = new THREE.Group();
  jibPivot.position.set(0.95, h, 0.95);
  jibPivot.name = 'fx_crane_jib';
  const jib = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.14, 0.16), craneMat);
  jib.position.set(-0.65, 0.08, 0);
  const counter = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.24, 0.26), scaffoldMat);
  counter.position.set(0.45, 0.06, 0);
  const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, h * 0.42, 5), scaffoldMat);
  cable.position.set(-1.35, -h * 0.21, 0);
  const hook = new THREE.Mesh(new THREE.OctahedronGeometry(0.14, 0), ringMat);
  hook.position.set(-1.35, -h * 0.42, 0);
  jibPivot.add(jib, counter, cable, hook);
  craneGroup.add(jibPivot);

  // 4 slender scaffolding corner poles
  for (const sx of [-1.05, 1.05]) {
    for (const sz of [-1.05, 1.05]) {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, h * 0.78, 5), scaffoldMat);
      pole.position.set(sx, h * 0.39, sz);
      craneGroup.add(pole);
    }
  }
  fx.add(craneGroup);

  const sparkGeo = new THREE.OctahedronGeometry(0.12, 0);
  const sparkMat = new THREE.MeshBasicMaterial({ color: 0xfde68a, transparent: true, opacity: 1 });
  for (let i = 0; i < 10; i++) {
    const spark = new THREE.Mesh(sparkGeo, sparkMat);
    const angle = (i / 10) * Math.PI * 2;
    const rad = 0.8 + (i % 3) * 0.28;
    spark.position.set(Math.cos(angle) * rad, 0.2 + (i % 4) * 0.3, Math.sin(angle) * rad);
    spark.userData = { angle, rad, speed: 1.5 + (i % 3) * 0.55, baseY: spark.position.y };
    spark.name = 'fx_spark';
    fx.add(spark);
  }
  return fx;
}

function createDoubleDiceBurstFX(): THREE.Group {
  const g = new THREE.Group();
  const ring1 = new THREE.Mesh(
    new THREE.RingGeometry(1.5, 2.2, 36),
    new THREE.MeshBasicMaterial({
      color: 0xf5c84c,
      transparent: true,
      opacity: 0.95,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  ring1.rotation.x = -Math.PI / 2;
  ring1.position.y = 0.55;
  ring1.name = 'dbl_ring1';

  const ring2 = new THREE.Mesh(
    new THREE.RingGeometry(2.3, 2.8, 36),
    new THREE.MeshBasicMaterial({
      color: 0xfef08a,
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  ring2.rotation.x = -Math.PI / 2;
  ring2.position.y = 0.65;
  ring2.name = 'dbl_ring2';

  g.add(ring1, ring2);

  const gemGeo = new THREE.OctahedronGeometry(0.24, 0);
  const gemMat = new THREE.MeshBasicMaterial({ color: 0xfde047, transparent: true, opacity: 1 });
  for (let i = 0; i < 12; i++) {
    const gem = new THREE.Mesh(gemGeo, gemMat);
    const a = (i / 12) * Math.PI * 2;
    gem.position.set(Math.cos(a) * 1.5, 0.85, Math.sin(a) * 1.5);
    gem.userData = { a, speed: 1.8 + (i % 3) * 0.5 };
    gem.name = 'dbl_spark';
    g.add(gem);
  }
  return g;
}

function createCornerLandmark(type: 'start' | 'auction' | 'stock' | 'bank'): THREE.Group {
  const g = new THREE.Group();
  const tex = getSharedProceduralTextures();
  const neonHex =
    type === 'start' ? 0x00f0ff : type === 'auction' ? 0xff2a85 : type === 'stock' ? 0xa855f7 : 0x00ff9d;
  const neonMat = new THREE.MeshStandardMaterial({
    color: neonHex,
    emissive: neonHex,
    emissiveIntensity: 2.3,
    roughness: 0.16,
    metalness: 0.3,
  });
  const goldMat = new THREE.MeshStandardMaterial({
    color: '#F5C84C',
    emissive: '#B45309',
    emissiveIntensity: 0.45,
    metalness: 0.9,
    roughness: 0.18,
  });
  const marbleMat = new THREE.MeshStandardMaterial({
    color: '#EFE9DD',
    map: tex.travertineMarble,
    metalness: 0.08,
    roughness: 0.56,
  });
  const navyMat = new THREE.MeshPhysicalMaterial({
    color: '#254D7A',
    map: tex.glassFacadeDay,
    metalness: 0.62,
    roughness: 0.16,
    clearcoat: 0.9,
  });
  const copperMat = new THREE.MeshStandardMaterial({ color: '#1F8A8C', metalness: 0.64, roughness: 0.28 });

  // Grand 2-tier classical marble podium with glowing neon perimeter trim
  const step1 = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.24, 3.8), marbleMat);
  step1.position.y = 0.12;
  step1.receiveShadow = true;
  const base = new THREE.Mesh(new THREE.BoxGeometry(3.3, 0.28, 3.3), marbleMat);
  base.position.y = 0.36;
  base.castShadow = true;
  base.receiveShadow = true;
  const trim = new THREE.Mesh(new THREE.BoxGeometry(3.46, 0.12, 3.46), neonMat);
  trim.position.y = 0.52;
  g.add(step1, base, trim);

  if (type === 'start') {
    for (const sx of [-1.02, 1.02]) {
      const pier = new THREE.Mesh(new THREE.BoxGeometry(0.66, 2.55, 0.92), marbleMat);
      pier.position.set(sx, 1.82, 0);
      pier.castShadow = true;
      const cap = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.18, 1.08), neonMat);
      cap.position.set(sx, 3.12, 0);
      g.add(pier, cap);
      for (const cz of [-0.34, 0.34]) {
        const col = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 2.35, 10), marbleMat);
        col.position.set(sx + (sx > 0 ? 0.36 : -0.36), 1.72, cz);
        g.add(col);
      }
    }
    const entablature = new THREE.Mesh(new THREE.BoxGeometry(3.05, 0.52, 1.08), marbleMat);
    entablature.position.set(0, 3.44, 0);
    const goldFrieze = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.16, 1.2), neonMat);
    goldFrieze.position.set(0, 3.74, 0);
    const crest = new THREE.Group();
    crest.position.set(0, 4.45, 0);
    crest.name = 'spin_crest';
    const orb = new THREE.Mesh(new THREE.OctahedronGeometry(0.58, 1), goldMat);
    const halo = new THREE.Mesh(new THREE.TorusGeometry(0.86, 0.08, 8, 24), neonMat);
    halo.rotation.x = Math.PI / 3;
    crest.add(orb, halo);
    g.add(entablature, goldFrieze, crest);
  } else if (type === 'auction') {
    const hall = new THREE.Mesh(new THREE.CylinderGeometry(1.24, 1.38, 1.75, 20), marbleMat);
    hall.position.y = 1.42;
    hall.castShadow = true;
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 1.72, 8), marbleMat);
      col.position.set(Math.cos(a) * 1.44, 1.42, Math.sin(a) * 1.44);
      g.add(col);
    }
    const cornice = new THREE.Mesh(new THREE.TorusGeometry(1.44, 0.13, 8, 24), neonMat);
    cornice.rotation.x = Math.PI / 2;
    cornice.position.y = 2.34;
    const dome = new THREE.Mesh(new THREE.SphereGeometry(1.25, 20, 14, 0, Math.PI * 2, 0, Math.PI / 2), copperMat);
    dome.position.y = 2.34;
    const lantern = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.34, 0.45, 10), neonMat);
    lantern.position.y = 3.72;
    const finial = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.85, 8), goldMat);
    finial.position.y = 4.35;
    g.add(hall, cornice, dome, lantern, finial);
  } else if (type === 'stock') {
    const t1 = new THREE.Mesh(new THREE.BoxGeometry(1.12, 4.1, 1.12), navyMat);
    t1.position.set(-0.72, 2.58, -0.22);
    t1.castShadow = true;
    const t2 = new THREE.Mesh(new THREE.BoxGeometry(1.12, 5.1, 1.12), navyMat);
    t2.position.set(0.7, 3.08, 0.22);
    t2.castShadow = true;
    const spire1 = new THREE.Mesh(new THREE.ConeGeometry(0.45, 1.2, 4), neonMat);
    spire1.rotation.y = Math.PI / 4;
    spire1.position.set(-0.72, 5.2, -0.22);
    const spire2 = new THREE.Mesh(new THREE.ConeGeometry(0.45, 1.5, 4), neonMat);
    spire2.rotation.y = Math.PI / 4;
    spire2.position.set(0.7, 6.35, 0.22);
    const bridge = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.52, 0.64), neonMat);
    bridge.position.set(0, 3.05, 0);
    const ticker = new THREE.Mesh(new THREE.TorusGeometry(1.58, 0.1, 8, 28), neonMat);
    ticker.rotation.x = Math.PI / 2;
    ticker.position.set(0, 1.6, 0);
    ticker.name = 'spin_crest';
    g.add(t1, t2, spire1, spire2, bridge, ticker);
  } else {
    const body = new THREE.Mesh(new THREE.BoxGeometry(2.55, 2.05, 2.3), marbleMat);
    body.position.y = 1.56;
    body.castShadow = true;
    for (let i = -2; i <= 2; i++) {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 1.95, 10), marbleMat);
      col.position.set(i * 0.52, 1.52, 1.24);
      g.add(col);
    }
    const cornice = new THREE.Mesh(new THREE.BoxGeometry(2.88, 0.24, 2.78), neonMat);
    cornice.position.y = 2.66;
    const roof = new THREE.Mesh(new THREE.ConeGeometry(2.05, 1.15, 4), goldMat);
    roof.rotation.y = Math.PI / 4;
    roof.position.y = 3.35;
    g.add(body, cornice, roof);
  }
  return g;
}

function createHarborShip(kind: 'cruise' | 'cargo'): THREE.Group {
  const g = new THREE.Group();
  const hull = new THREE.Mesh(
    new THREE.BoxGeometry(2.35, 0.68, 6.4),
    new THREE.MeshStandardMaterial({ color: kind === 'cruise' ? '#F8FAFC' : '#991B1B', roughness: 0.45, metalness: 0.2 })
  );
  hull.position.y = 0.34;
  const neonTrim = new THREE.Mesh(
    new THREE.BoxGeometry(2.44, 0.1, 6.48),
    new THREE.MeshStandardMaterial({
      color: kind === 'cruise' ? 0x00f0ff : 0xfde047,
      emissive: kind === 'cruise' ? 0x00f0ff : 0xfde047,
      emissiveIntensity: 2.2,
      roughness: 0.16,
    })
  );
  neonTrim.position.y = 0.64;
  g.add(hull, neonTrim);

  if (kind === 'cruise') {
    const deck1 = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.66, 4.9), new THREE.MeshStandardMaterial({ color: '#E2E8F0', roughness: 0.4 }));
    deck1.position.set(0, 0.96, -0.1);
    const deck2 = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.56, 3.55), new THREE.MeshStandardMaterial({ color: '#38BDF8', emissive: '#0284C7', emissiveIntensity: 0.9, roughness: 0.22, metalness: 0.6 }));
    deck2.position.set(0, 1.54, -0.2);
    const funnel = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.34, 0.85, 10), new THREE.MeshStandardMaterial({ color: '#1D4ED8', roughness: 0.35 }));
    funnel.position.set(0, 2.12, -1.1);
    g.add(deck1, deck2, funnel);
  } else {
    const colors = ['#2563EB', '#EA580C', '#059669', '#D4AF37'];
    for (let i = 0; i < 4; i++) {
      const box = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.62, 0.95), new THREE.MeshStandardMaterial({ color: colors[i % colors.length], roughness: 0.55 }));
      box.position.set(0, 0.96, -1.5 + i * 1.1);
      g.add(box);
    }
    const bridge = new THREE.Mesh(new THREE.BoxGeometry(1.82, 1.2, 0.86), new THREE.MeshStandardMaterial({ color: '#F1F5F9', roughness: 0.4 }));
    bridge.position.set(0, 1.24, -2.5);
    g.add(bridge);
  }
  return g;
}

function createFerrisWheel(): { group: THREE.Group; wheel: THREE.Group } {
  const group = new THREE.Group();
  const steelMat = new THREE.MeshStandardMaterial({ color: '#E2E8F0', metalness: 0.65, roughness: 0.3 });
  const neonOuterRim = new THREE.MeshStandardMaterial({
    color: 0xff2a85,
    emissive: 0xff2a85,
    emissiveIntensity: 2.6,
    roughness: 0.16,
  });
  const neonInnerRim = new THREE.MeshStandardMaterial({
    color: 0x00f0ff,
    emissive: 0x00f0ff,
    emissiveIntensity: 2.4,
    roughness: 0.16,
  });

  const base = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.42, 2.8), new THREE.MeshStandardMaterial({ color: '#1E293B', roughness: 0.7 }));
  base.position.y = 0.21;
  group.add(base);

  for (const sx of [-1.2, 1.2]) {
    const leg1 = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, 4.6, 8), steelMat);
    leg1.position.set(sx, 2.3, -0.55);
    leg1.rotation.x = 0.2;
    const leg2 = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, 4.6, 8), steelMat);
    leg2.position.set(sx, 2.3, 0.55);
    leg2.rotation.x = -0.2;
    group.add(leg1, leg2);
  }

  const wheel = new THREE.Group();
  wheel.position.set(0, 4.3, 0);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(3.15, 0.15, 8, 28), neonOuterRim);
  const innerRim = new THREE.Mesh(new THREE.TorusGeometry(2.15, 0.1, 8, 24), neonInnerRim);
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 1.1, 12), neonInnerRim);
  hub.rotation.x = Math.PI / 2;
  wheel.add(rim, innerRim, hub);

  const cabinColors = [0x00f0ff, 0xfde047, 0xff2a85, 0x00ff9d, 0xa855f7, 0x38bdf8];
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const spoke = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 6.2, 6), steelMat);
    spoke.rotation.z = a;
    if (i < 6) wheel.add(spoke);

    const cabin = new THREE.Mesh(
      new THREE.BoxGeometry(0.56, 0.56, 0.64),
      new THREE.MeshStandardMaterial({
        color: cabinColors[i % cabinColors.length],
        emissive: cabinColors[i % cabinColors.length],
        emissiveIntensity: 2.1,
        roughness: 0.2,
      })
    );
    cabin.position.set(Math.cos(a) * 3.15, Math.sin(a) * 3.15, 0);
    wheel.add(cabin);
  }

  group.add(wheel);
  return { group, wheel };
}

function easeOutBack(t: number): number {
  const c1 = 1.45;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
}

const IsometricBoard3DInner: React.FC<IsometricBoard3DProps> = ({
  state,
  selectedTileIndex,
  onSelectTile,
  onHoverTile,
  nightMode,
  timeOfDay,
  weather = 'clear',
  cameraPreset,
  settings,
  cameraCommand,
  autoFollowActive = true,
  autoFocusSelected = false,
  cameraLocked = false,
  cinematicDice = true,
  mapFilter = 'all',
  inspectionMode = false,
  viewerPlayerId = null,
  equippedDiceId = 'classic_white',
  movementControllerRef,
  onMovementBusyChange,
  paused = false,
}) => {
  const resolvedTimeOfDay: EnvironmentTimeOfDay = timeOfDay ?? (nightMode ? 'night' : 'day');
  const mountRef = useRef<HTMLDivElement | null>(null);
  const stateRef = useRef<MatchState>(state);
  const selectedRef = useRef<number | null>(selectedTileIndex);
  const hoveredRef = useRef<number | null>(null);
  const nightRef = useRef<boolean>(resolvedTimeOfDay === 'night');
  const timeOfDayRef = useRef<EnvironmentTimeOfDay>(resolvedTimeOfDay);
  const weatherRef = useRef<EnvironmentWeather>(weather);
  const settingsRef = useRef<GameSettings | undefined>(settings);
  const onSelectRef = useRef(onSelectTile);
  const onHoverRef = useRef(onHoverTile);
  const autoFollowRef = useRef<boolean>(autoFollowActive);
  const autoFocusSelectedRef = useRef<boolean>(autoFocusSelected);
  const cameraLockedRef = useRef<boolean>(cameraLocked);
  const cinematicDiceRef = useRef<boolean>(cinematicDice);
  const mapFilterRef = useRef<MapFilterMode>(mapFilter);
  const inspectionModeRef = useRef<boolean>(inspectionMode);
  const viewerIdRef = useRef<string | null>(viewerPlayerId);
  const equippedDiceIdRef = useRef<DiceSkinId>(equippedDiceId);
  const onMovementBusyRef = useRef(onMovementBusyChange);
  const pausedRef = useRef<boolean>(paused);

  const cameraTargetRef = useRef<{ pos: THREE.Vector3; look: THREE.Vector3; zoom?: number } | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const cameraRef = useRef<THREE.OrthographicCamera | null>(null);

  stateRef.current = state;
  selectedRef.current = selectedTileIndex;
  nightRef.current = resolvedTimeOfDay === 'night';
  timeOfDayRef.current = resolvedTimeOfDay;
  weatherRef.current = weather;
  settingsRef.current = settings;
  onSelectRef.current = onSelectTile;
  onHoverRef.current = onHoverTile;
  autoFollowRef.current = autoFollowActive;
  autoFocusSelectedRef.current = autoFocusSelected;
  cameraLockedRef.current = cameraLocked;
  cinematicDiceRef.current = cinematicDice;
  mapFilterRef.current = mapFilter;
  inspectionModeRef.current = inspectionMode;
  viewerIdRef.current = viewerPlayerId;
  equippedDiceIdRef.current = equippedDiceId;
  onMovementBusyRef.current = onMovementBusyChange;
  pausedRef.current = paused;

  const syncBuildingsRef = useRef<((forceThemeRefresh?: boolean) => void) | null>(null);
  const syncEnvRef = useRef<((tod: EnvironmentTimeOfDay, w: EnvironmentWeather) => void) | null>(null);
  const triggerDiceAnimRef = useRef<((d1: number, d2: number) => void) | null>(null);
  const syncDiceSkinRef = useRef<((diceId: DiceSkinId) => void) | null>(null);
  const triggerDoubleFxRef = useRef<(() => void) | null>(null);
  const syncSpecialSignRef = useRef<(() => void) | null>(null);
  const localControllerRef = useRef<CharacterMovementController | null>(null);

  const lastDiceTimestampRef = useRef<number>(state.lastDiceRollAt);
  const lastDoubleTimestampRef = useRef<number>(state.lastDoubleEvent?.rolledAt || 0);
  const lastTakeoverIdRef = useRef<string | null>(state.lastTakeoverEvent?.id || null);
  const lastCmdSeqRef = useRef<number>(0);
  const lastMatchIdRef = useRef<string>(state.matchId);

  useEffect(() => {
    const matchChanged = lastMatchIdRef.current !== state.matchId;
    if (matchChanged) {
      lastMatchIdRef.current = state.matchId;
      localControllerRef.current?.reset();
    }
    syncBuildingsRef.current?.(false);
  }, [
    state.matchId,
    state.tiles,
    state.players,
    state.businesses,
    state.corporations,
    state.activeAuction?.id,
    state.activeTakeoverAuction?.id,
    state.turnIndex,
    state.movementSequence,
    state.lastMovement?.sequenceId,
    selectedTileIndex,
    mapFilter,
    inspectionMode,
    viewerPlayerId,
  ]);

  // Trigger Takeover Cinematic Camera Focus & Celebration Effect
  useEffect(() => {
    const evt = state.lastTakeoverEvent;
    if (!evt || evt.id === lastTakeoverIdRef.current) return;
    lastTakeoverIdRef.current = evt.id;
    soundFx.doubleDiceFanfare();
    triggerDoubleFxRef.current?.();
    if (!cameraLockedRef.current) {
      const tf = getTileWorldTransform(evt.tileIndex);
      cameraTargetRef.current = {
        pos: new THREE.Vector3(tf.x + 19, 21, tf.z + 19),
        look: new THREE.Vector3(tf.x, 1.2, tf.z),
        zoom: 1.54,
      };
    }
  }, [state.lastTakeoverEvent?.id]);

  useEffect(() => {
    syncSpecialSignRef.current?.();
  }, [state.activeSpecialEvent?.id]);

  useEffect(() => {
    syncEnvRef.current?.(resolvedTimeOfDay, weather);
  }, [resolvedTimeOfDay, weather]);

  useEffect(() => {
    const controls = controlsRef.current;
    if (!controls) return;
    controls.zoomSpeed = settings?.cameraZoomSpeed || 1.0;
    const locked = Boolean(cameraLocked);
    controls.enableRotate = !locked && settings?.cameraRotateEnabled !== false;
    controls.enablePan = !locked;
    controls.enableZoom = !locked;
  }, [settings?.cameraZoomSpeed, settings?.cameraRotateEnabled, cameraLocked]);

  useEffect(() => {
    const roller =
      state.players[state.turnIndex] ||
      state.players.find((p) => p.id === viewerPlayerId) ||
      null;
    const candidate =
      roller && !roller.isAI && roller.equippedDiceId && isValidDiceId(roller.equippedDiceId)
        ? roller.equippedDiceId
        : equippedDiceId;
    syncDiceSkinRef.current?.(candidate);
  }, [equippedDiceId, state.turnIndex, state.players, viewerPlayerId]);

  useEffect(() => {
    if (state.lastDice && state.lastDiceRollAt !== lastDiceTimestampRef.current) {
      lastDiceTimestampRef.current = state.lastDiceRollAt;
      triggerDiceAnimRef.current?.(state.lastDice[0], state.lastDice[1]);
    }
  }, [state.lastDice, state.lastDiceRollAt]);

  useEffect(() => {
    if (state.lastDoubleEvent && state.lastDoubleEvent.rolledAt !== lastDoubleTimestampRef.current) {
      lastDoubleTimestampRef.current = state.lastDoubleEvent.rolledAt;
      triggerDoubleFxRef.current?.();
      soundFx.doubleDiceFanfare();
    }
  }, [state.lastDoubleEvent?.rolledAt]);

  // Execute explicit Free Camera HUD commands (reset, focus, zoom, tilt, rotate)
  useEffect(() => {
    if (!cameraCommand || cameraCommand.seq === lastCmdSeqRef.current) return;
    lastCmdSeqRef.current = cameraCommand.seq;
    const cam = cameraRef.current;
    const controls = controlsRef.current;
    if (!cam || !controls) return;

    if (cameraCommand.type === 'reset') {
      cameraTargetRef.current = {
        pos: DEFAULT_CAM_POS.clone(),
        look: DEFAULT_CAM_LOOK.clone(),
        zoom: 1.0,
      };
      return;
    }

    if (cameraCommand.type === 'focus_player') {
      const targetPlayer =
        (cameraCommand.playerId
          ? stateRef.current.players.find((p) => p.id === cameraCommand.playerId)
          : stateRef.current.players[stateRef.current.turnIndex % Math.max(1, stateRef.current.players.length)]) ||
        stateRef.current.players[0];
      if (targetPlayer) {
        const actor = localControllerRef.current?.getActor(targetPlayer.id);
        const fx = actor ? actor.currentPos.x : getTileWorldTransform(targetPlayer.position).x;
        const fz = actor ? actor.currentPos.z : getTileWorldTransform(targetPlayer.position).z;
        cameraTargetRef.current = {
          pos: new THREE.Vector3(fx + 20, 22, fz + 20),
          look: new THREE.Vector3(fx, 1.0, fz),
          zoom: 1.42,
        };
      }
      return;
    }

    if (cameraCommand.type === 'focus_property' || cameraCommand.type === 'land_inspect') {
      const idx =
        cameraCommand.tileIndex ??
        selectedRef.current ??
        stateRef.current.players[stateRef.current.turnIndex % Math.max(1, stateRef.current.players.length)]?.position ??
        0;
      const tf = getTileWorldTransform(idx);
      const isInspect = cameraCommand.type === 'land_inspect';
      cameraTargetRef.current = {
        pos: new THREE.Vector3(tf.x + (isInspect ? 15 : 19), isInspect ? 23 : 21, tf.z + (isInspect ? 15 : 19)),
        look: new THREE.Vector3(tf.x, 1.0, tf.z),
        zoom: isInspect ? 1.92 : 1.56,
      };
      return;
    }

    if (cameraCommand.type === 'street_level') {
      const idx =
        cameraCommand.tileIndex ??
        selectedRef.current ??
        stateRef.current.players[stateRef.current.turnIndex % Math.max(1, stateRef.current.players.length)]?.position ??
        0;
      const tf = getTileWorldTransform(idx);
      const dirX = Math.sin(tf.rotY);
      const dirZ = Math.cos(tf.rotY);
      cameraTargetRef.current = {
        pos: new THREE.Vector3(tf.x + dirX * 22 + dirZ * 14, 8.2, tf.z + dirZ * 22 - dirX * 14),
        look: new THREE.Vector3(tf.x, 2.2, tf.z),
        zoom: 2.35,
      };
      return;
    }

    if (cameraCommand.type === 'zoom_in' || cameraCommand.type === 'zoom_out') {
      const nextZoom = THREE.MathUtils.clamp(
        cam.zoom * (cameraCommand.type === 'zoom_in' ? 1.24 : 0.8),
        controls.minZoom,
        controls.maxZoom
      );
      cameraTargetRef.current = {
        pos: cam.position.clone(),
        look: controls.target.clone(),
        zoom: nextZoom,
      };
      return;
    }

    const offset = cam.position.clone().sub(controls.target);
    const sph = new THREE.Spherical().setFromVector3(offset);
    if (cameraCommand.type === 'rotate_left') sph.theta += Math.PI / 6;
    if (cameraCommand.type === 'rotate_right') sph.theta -= Math.PI / 6;
    if (cameraCommand.type === 'tilt_up') sph.phi = THREE.MathUtils.clamp(sph.phi - 0.16, 0.24, 1.46);
    if (cameraCommand.type === 'tilt_down') sph.phi = THREE.MathUtils.clamp(sph.phi + 0.16, 0.24, 1.46);
    offset.setFromSpherical(sph);
    cameraTargetRef.current = {
      pos: controls.target.clone().add(offset),
      look: controls.target.clone(),
    };
  }, [cameraCommand]);

  useEffect(() => {
    if (cameraLockedRef.current) return;
    if (cameraPreset === 'overview') {
      cameraTargetRef.current = {
        pos: DEFAULT_CAM_POS.clone(),
        look: DEFAULT_CAM_LOOK.clone(),
        zoom: 1.0,
      };
    } else if (cameraPreset === 'harbor') {
      cameraTargetRef.current = {
        pos: new THREE.Vector3(-44, 34, 44),
        look: new THREE.Vector3(-4, 0, 4),
        zoom: 1.08,
      };
    } else if (cameraPreset === 'land_inspect') {
      const idx =
        selectedTileIndex ??
        stateRef.current.players[stateRef.current.turnIndex % Math.max(1, stateRef.current.players.length)]?.position ??
        0;
      const tf = getTileWorldTransform(idx);
      cameraTargetRef.current = {
        pos: new THREE.Vector3(tf.x + 15, 23, tf.z + 15),
        look: new THREE.Vector3(tf.x, 1.0, tf.z),
        zoom: 1.92,
      };
    } else if (cameraPreset === 'street_level') {
      const idx =
        selectedTileIndex ??
        stateRef.current.players[stateRef.current.turnIndex % Math.max(1, stateRef.current.players.length)]?.position ??
        0;
      const tf = getTileWorldTransform(idx);
      const dirX = Math.sin(tf.rotY);
      const dirZ = Math.cos(tf.rotY);
      cameraTargetRef.current = {
        pos: new THREE.Vector3(tf.x + dirX * 22 + dirZ * 14, 8.2, tf.z + dirZ * 22 - dirX * 14),
        look: new THREE.Vector3(tf.x, 2.2, tf.z),
        zoom: 2.35,
      };
    } else if (cameraPreset === 'focus_selected' && selectedTileIndex !== null) {
      const tf = getTileWorldTransform(selectedTileIndex);
      cameraTargetRef.current = {
        pos: new THREE.Vector3(tf.x + 19, 21, tf.z + 19),
        look: new THREE.Vector3(tf.x, 1.0, tf.z),
        zoom: 1.56,
      };
    } else if (cameraPreset === 'focus_active') {
      const active = stateRef.current.players[stateRef.current.turnIndex % Math.max(1, stateRef.current.players.length)];
      if (active) {
        const tf = getTileWorldTransform(active.position);
        cameraTargetRef.current = {
          pos: new THREE.Vector3(tf.x + 21, 23, tf.z + 21),
          look: new THREE.Vector3(tf.x, 1.0, tf.z),
          zoom: 1.36,
        };
      }
    }
  }, [cameraPreset, state.turnIndex, selectedTileIndex]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const quality = settingsRef.current?.graphics || 'high';
    const isLowQuality = quality === 'low';

    const isSoftwareGl = (() => {
      const gl = document.createElement('canvas').getContext('webgl2');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;
    const aspect = width / height;
    let frustumSize = computeBoardFitFrustum(aspect); // Dynamically auto-fits all 60 slots into viewport with zero clipping

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(nightRef.current ? 0x050914 : 0x7cb2d8);
    scene.fog = new THREE.FogExp2(nightRef.current ? 0x050914 : 0x7cb2d8, 0.0022);

    const camera = new THREE.OrthographicCamera(
      (frustumSize * aspect) / -2,
      (frustumSize * aspect) / 2,
      frustumSize / 2,
      frustumSize / -2,
      0.1,
      680
    );
    camera.position.copy(DEFAULT_CAM_POS);
    camera.lookAt(DEFAULT_CAM_LOOK);
    cameraRef.current = camera;

    const resScale = settingsRef.current?.resolutionScale || 1;
    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl && !isLowQuality,
      powerPreference: 'high-performance',
    });
    renderer.setSize(width, height);
    renderer.setPixelRatio(
      isSoftwareGl ? 1 : Math.min(window.devicePixelRatio * resScale, isLowQuality ? 1.15 : 1.75)
    );
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.shadowMap.enabled = !isSoftwareGl && !isLowQuality;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(renderer.domElement);

    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const texPack = getSharedProceduralTextures(maxAniso);

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTex = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmremGenerator.dispose();

    // Crisp Procedural Sky Dome (Day / Sunset / Night)
    const skyDomeMat = new THREE.MeshBasicMaterial({
      map: nightRef.current ? texPack.skyDomeNight : texPack.skyDomeDay,
      side: THREE.BackSide,
      fog: false,
      depthWrite: false,
    });
    const skyDome = new THREE.Mesh(new THREE.SphereGeometry(360, 24, 16), skyDomeMat);
    scene.add(skyDome);

    // Intuitive 360° Free Camera Controls (Board-Focused Zoom & Pan Bounds):
    // Left Mouse Hold & Drag = Rotate 360°, Right/Middle Mouse Drag = Pan, Wheel = Zoom, Single Left Click = Select Tile
    const controls = new OrbitControls(camera, renderer.domElement);
    controlsRef.current = controls;
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.065;
    controls.rotateSpeed = 0.85;
    controls.enablePan = !cameraLockedRef.current;
    controls.screenSpacePanning = false;
    controls.zoomSpeed = settingsRef.current?.cameraZoomSpeed || 1.0;
    controls.enableRotate = !cameraLockedRef.current && settingsRef.current?.cameraRotateEnabled !== false;
    controls.enableZoom = !cameraLockedRef.current;
    controls.minZoom = 0.78; // Auto-fitted full 60-slot overview with tight framing
    controls.maxZoom = 3.6;
    controls.minAzimuthAngle = -Infinity;
    controls.maxAzimuthAngle = Infinity;
    controls.minPolarAngle = 0.24;
    controls.maxPolarAngle = 1.46; // Allow dramatic Street-Level low-angle metropolitan inspection!
    controls.mouseButtons = {
      LEFT: THREE.MOUSE.ROTATE,
      MIDDLE: THREE.MOUSE.PAN,
      RIGHT: THREE.MOUSE.PAN,
    };
    controls.touches = {
      ONE: THREE.TOUCH.ROTATE,
      TWO: THREE.TOUCH.DOLLY_PAN,
    };
    controls.target.copy(DEFAULT_CAM_LOOK);
    controls.addEventListener('start', () => {
      cameraTargetRef.current = null;
    });

    const preventContextMenu = (e: MouseEvent) => e.preventDefault();
    renderer.domElement.addEventListener('contextmenu', preventContextMenu);

    let contextLost = false;
    const handleContextLost = (e: Event) => {
      e.preventDefault();
      contextLost = true;
    };
    const handleContextRestored = () => {
      contextLost = false;
    };
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', handleContextRestored);

    // Sculptural 3-Point Atmospheric Lighting + Warm Horizon Accent (Day + Night dynamic switching)
    const hemiLight = new THREE.HemisphereLight(0xb8e0ff, 0x3b4859, 1.08);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff2d6, 1.85);
    keyLight.position.set(68, 88, 54);
    keyLight.castShadow = !isSoftwareGl && !isLowQuality;
    keyLight.shadow.mapSize.width = quality === 'low' ? 1024 : 2048;
    keyLight.shadow.mapSize.height = quality === 'low' ? 1024 : 2048;
    keyLight.shadow.camera.left = -84;
    keyLight.shadow.camera.right = 84;
    keyLight.shadow.camera.top = 84;
    keyLight.shadow.camera.bottom = -84;
    keyLight.shadow.camera.far = 260;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x00d8ff, 0.78);
    rimLight.position.set(-64, 38, -56);
    scene.add(rimLight);

    const warmFillLight = new THREE.DirectionalLight(0x818cf8, 0.45);
    warmFillLight.position.set(-46, 26, 62);
    scene.add(warmFillLight);

    // Controlled Neon Corporate City PointLights (Cyan, Electric Blue, Neon Purple, Metallic Gold, Emerald — zero cartoon pink)
    const neonPointLights: { light: THREE.PointLight; dayInt: number; nightInt: number }[] = [];
    const addCityNeonLight = (hex: number, x: number, y: number, z: number, distance: number, dayInt: number, nightInt: number) => {
      const pl = new THREE.PointLight(hex, nightRef.current ? nightInt : dayInt, distance, 1.45);
      pl.position.set(x, y, z);
      scene.add(pl);
      neonPointLights.push({ light: pl, dayInt, nightInt });
    };
    addCityNeonLight(0x00e5ff, 0, 15, 0, 66, 16, 52);
    addCityNeonLight(0x3b82f6, 26, 13, -24, 58, 12, 40);
    addCityNeonLight(0xa855f7, -26, 13, -24, 58, 12, 38);
    addCityNeonLight(0xd4af37, 26, 13, 24, 58, 12, 38);
    addCityNeonLight(0x00ff9d, -26, 13, 24, 58, 12, 36);

    // Shared Neon Corporate Emissive Materials
    const boardNeonMats: { mat: THREE.MeshStandardMaterial; dayBase: number; nightBase: number; phase: number }[] = [];
    const makeBoardNeonMat = (hex: number, dayBase = 1.25, nightBase = 2.85, phase = 0) => {
      const m = new THREE.MeshStandardMaterial({
        color: hex,
        emissive: hex,
        emissiveIntensity: nightRef.current ? nightBase : dayBase,
        roughness: 0.14,
        metalness: 0.34,
      });
      boardNeonMats.push({ mat: m, dayBase, nightBase, phase });
      return m;
    };
    const boardNeonCyan = makeBoardNeonMat(0x00f5ff, 1.35, 4.1, 0.0);
    const boardNeonMagenta = makeBoardNeonMat(0xff1493, 1.3, 4.0, 1.5); // Vivid Neon Magenta
    const boardNeonGold = makeBoardNeonMat(0xffd600, 1.25, 3.6, 2.8);
    const boardNeonEmerald = makeBoardNeonMat(0x00ff88, 1.25, 3.85, 4.1);
    const boardNeonBlue = makeBoardNeonMat(0x3b82f6, 1.3, 3.8, 2.1);
    const centralBeaconMat = new THREE.MeshStandardMaterial({
      color: 0xff1744,
      emissive: 0xff1744,
      emissiveIntensity: 3.6,
      roughness: 0.12,
    });

    // 1. Compact Neon Corporate Surrounding Metropolis framing the 90x90 60-Slot Board
    const surroundingWorld = createSurroundingWorld3D({
      isLowQuality,
      isSoftwareGl,
      initialNight: nightRef.current,
    });
    scene.add(surroundingWorld.group);

    // 2. Graphite Black & Midnight Navy 90x90 Grand Corporate Board Foundation
    const islandOuter = HALF_SPAN * 2 + TILE_STEP + 3.6; // 90.0 x 90.0
    const seawall = new THREE.Mesh(
      new THREE.BoxGeometry(islandOuter, 1.88, islandOuter),
      new THREE.MeshStandardMaterial({
        color: 0x0b101b,
        roughness: 0.42,
        metalness: 0.58,
      })
    );
    seawall.position.y = -0.94;
    seawall.receiveShadow = true;
    scene.add(seawall);

    const sidewalkPad = new THREE.Mesh(
      new THREE.BoxGeometry(islandOuter - 0.55, 0.16, islandOuter - 0.55),
      new THREE.MeshStandardMaterial({
        color: 0x111a2d,
        map: texPack.cobblestone,
        roughness: 0.56,
        metalness: 0.32,
      })
    );
    sidewalkPad.position.y = 0.02; // top = 0.10 (cleanly above seawall 0.00)
    sidewalkPad.receiveShadow = true;
    scene.add(sidewalkPad);

    // Dual Illuminated Neon Cyan & Electric Purple Perimeter Lines framing all 4 board edges
    const goldRim = new THREE.Mesh(
      new THREE.BoxGeometry(islandOuter + 0.42, 0.16, islandOuter + 0.42),
      boardNeonCyan
    );
    goldRim.position.y = -0.06;
    const lowerNeonTrim = new THREE.Mesh(
      new THREE.BoxGeometry(islandOuter + 0.52, 0.12, islandOuter + 0.52),
      boardNeonBlue
    );
    lowerNeonTrim.position.y = -0.46;
    scene.add(goldRim, lowerNeonTrim);

    // Inner Ring Charcoal Asphalt Boulevard with Strictly Separated Y-Layers (ZERO Z-fighting!)
    const roadRingOuter = HALF_SPAN * 2 - TILE_STEP * 2.55; // ~67.23
    const neonOuterBoulevard = new THREE.Mesh(
      new THREE.BoxGeometry(roadRingOuter + 0.32, 0.08, roadRingOuter + 0.32),
      boardNeonBlue
    );
    neonOuterBoulevard.position.y = 0.11; // top = 0.15
    scene.add(neonOuterBoulevard);

    const innerRoadMat = new THREE.MeshStandardMaterial({
      color: 0x101726,
      map: texPack.asphalt,
      roughness: 0.65,
      metalness: 0.0,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const roadBase = new THREE.Mesh(
      new THREE.BoxGeometry(roadRingOuter, 0.1, roadRingOuter),
      innerRoadMat
    );
    roadBase.position.y = 0.15; // top = 0.20
    roadBase.receiveShadow = true;
    scene.add(roadBase);

    // Central Metropolis Deck — Midnight Navy Architectural Terrace + Controlled Emerald Urban Park
    const innerSpan = HALF_SPAN * 2 - TILE_STEP * 3.75; // ~60.75
    const neonInnerBoulevard = new THREE.Mesh(
      new THREE.BoxGeometry(innerSpan + 0.36, 0.1, innerSpan + 0.36),
      boardNeonCyan
    );
    neonInnerBoulevard.position.y = 0.2; // top = 0.25
    scene.add(neonInnerBoulevard);

    const parkGrass = new THREE.Mesh(
      new THREE.BoxGeometry(innerSpan, 0.14, innerSpan),
      new THREE.MeshPhysicalMaterial({
        color: 0x246b42, // Rich lush emerald urban park lawn with organic backlit sheen
        map: texPack.parkGrass,
        roughness: 0.75,
        metalness: 0.0,
        sheen: 0.38,
        sheenRoughness: 0.68,
        sheenColor: new THREE.Color(0xbef264),
      })
    );
    parkGrass.position.y = 0.23; // top = 0.30
    parkGrass.receiveShadow = true;
    scene.add(parkGrass);

    // Sculpted Manicured Emerald Lawn Terraces & Garden Strips inside the Central Metropolis Park
    const lushLawnMat = new THREE.MeshStandardMaterial({
      color: 0x359e5a,
      map: texPack.parkGrass,
      roughness: 0.8,
      metalness: 0.04,
    });
    const lawnCurbMat = new THREE.MeshStandardMaterial({
      color: 0x94a3b8,
      roughness: 0.55,
      metalness: 0.28,
    });
    const lawnBeds: { x: number; z: number; w: number; d: number }[] = [
      { x: -7.2, z: -16.8, w: 6.2, d: 11.2 }, // NW Central Lawn
      { x: 7.4, z: -11.5, w: 5.4, d: 8.4 }, // NE Forest Lawn
      { x: 7.2, z: 16.2, w: 5.6, d: 10.4 }, // SE Park Lawn
      { x: -16.2, z: 6.4, w: 7.2, d: 4.8 }, // SW Pond-Side Lawn
      { x: -7.4, z: 19.6, w: 5.6, d: 8.2 }, // SW South Forest Meadow
    ];
    for (const lb of lawnBeds) {
      const curb = new THREE.Mesh(new THREE.BoxGeometry(lb.w + 0.36, 0.06, lb.d + 0.36), lawnCurbMat);
      curb.position.set(lb.x, 0.31, lb.z);
      const bed = new THREE.Mesh(new THREE.BoxGeometry(lb.w, 0.07, lb.d), lushLawnMat);
      bed.position.set(lb.x, 0.32, lb.z);
      bed.receiveShadow = true;
      scene.add(curb, bed);
    }
    // Architectural Park Gazebos tucked cleanly on Central Forest Lawns
    scene.add(
      createParkGazebo(-7.4, 0.35, 19.6, boardNeonEmerald),
      createParkGazebo(7.4, 0.35, -11.5, boardNeonCyan)
    );

    // 4 Separate Radial Dark-Granite Corporate Boulevards (zero X/Z intersection overlap)
    const pathMat = new THREE.MeshStandardMaterial({
      color: 0x1a2438,
      map: texPack.cobblestone,
      roughness: 0.48,
      metalness: 0.34,
    });
    const armLen = innerSpan / 2 - 10.0; // ~20.37
    const armMid = 9.8 + armLen / 2;
    for (const sign of [-1, 1]) {
      const segX = new THREE.Mesh(new THREE.BoxGeometry(armLen, 0.05, 3.1), pathMat);
      segX.position.set(sign * armMid, 0.325, 0);
      segX.receiveShadow = true;
      const segZ = new THREE.Mesh(new THREE.BoxGeometry(3.1, 0.05, armLen), pathMat);
      segZ.position.set(0, 0.325, sign * armMid);
      segZ.receiveShadow = true;
      const inlayX = new THREE.Mesh(new THREE.BoxGeometry(armLen - 0.4, 0.03, 0.2), boardNeonCyan);
      inlayX.position.set(sign * armMid, 0.365, 0);
      const inlayZ = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.03, armLen - 0.4), boardNeonMagenta);
      inlayZ.position.set(0, 0.365, sign * armMid);
      scene.add(segX, segZ, inlayX, inlayZ);
    }

    // Central Graphite & Metallic Gold Financial Hub Dice Arena Plaza
    const plazaStepMat = new THREE.MeshStandardMaterial({
      color: 0x141d30,
      roughness: 0.36,
      metalness: 0.52,
    });
    const plazaGoldMat = new THREE.MeshStandardMaterial({ color: 0xd4af37, metalness: 0.92, roughness: 0.18 });
    const plazaOuterStep = new THREE.Mesh(new THREE.CylinderGeometry(9.4, 9.9, 0.14, 48), plazaStepMat);
    plazaOuterStep.position.y = 0.32;
    plazaOuterStep.receiveShadow = true;
    scene.add(plazaOuterStep);

    const plazaMoat = new THREE.Mesh(
      new THREE.RingGeometry(8.45, 9.15, 48),
      new THREE.MeshPhysicalMaterial({
        color: 0x0ea5e9,
        emissive: 0x00f0ff,
        emissiveIntensity: 0.95,
        roughness: 0.1,
        metalness: 0.35,
        clearcoat: 0.9,
      })
    );
    plazaMoat.rotation.x = -Math.PI / 2;
    plazaMoat.position.y = 0.41;
    scene.add(plazaMoat);

    const plazaSideMat = new THREE.MeshStandardMaterial({ color: 0x162a4b, roughness: 0.42, metalness: 0.35 });
    const plazaTopMat = new THREE.MeshStandardMaterial({
      map: texPack.plazaMosaic,
      roughness: 0.34,
      metalness: 0.22,
    });
    const plazaPad = new THREE.Mesh(
      new THREE.CylinderGeometry(8.35, 8.65, 0.24, 48),
      [plazaSideMat, plazaTopMat, plazaSideMat]
    );
    plazaPad.position.y = 0.33; // top = 0.45 (flush with dice floorY = 0.46)
    plazaPad.receiveShadow = true;
    scene.add(plazaPad);

    const plazaRing = new THREE.Mesh(new THREE.TorusGeometry(8.42, 0.2, 12, 56), boardNeonCyan);
    plazaRing.rotation.x = Math.PI / 2;
    plazaRing.position.y = 0.48;
    const plazaOuterNeonRing = new THREE.Mesh(new THREE.TorusGeometry(9.5, 0.14, 10, 56), boardNeonMagenta);
    plazaOuterNeonRing.rotation.x = Math.PI / 2;
    plazaOuterNeonRing.position.y = 0.41;
    scene.add(plazaRing, plazaOuterNeonRing);

    // 4 Neon-Crowned Art-Deco Obelisk Lanterns at the diagonal corners of the Central Plaza
    const obeliskBulbMat = new THREE.MeshStandardMaterial({
      color: 0xe0f2fe,
      emissive: 0x00f0ff,
      emissiveIntensity: nightRef.current ? 3.2 : 1.5,
      roughness: 0.15,
    });
    for (let oi = 0; oi < 4; oi++) {
      const ang = (oi * Math.PI) / 2 + Math.PI / 4;
      const ox = Math.cos(ang) * 9.85;
      const oz = Math.sin(ang) * 9.85;
      const ped = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.78, 0.96), plazaStepMat);
      ped.position.set(ox, 0.68, oz);
      const obelisk = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.32, 2.2, 4), plazaGoldMat);
      obelisk.rotation.y = Math.PI / 4;
      obelisk.position.set(ox, 2.12, oz);
      const obeliskStripe = new THREE.Mesh(
        new THREE.TorusGeometry(0.36, 0.06, 8, 16),
        oi % 2 === 0 ? boardNeonCyan : boardNeonMagenta
      );
      obeliskStripe.rotation.x = Math.PI / 2;
      obeliskStripe.position.set(ox, 1.94, oz);
      const orb = new THREE.Mesh(new THREE.OctahedronGeometry(0.32, 0), obeliskBulbMat);
      orb.position.set(ox, 3.49, oz);
      scene.add(ped, obelisk, obeliskStripe, orb);
    }

    // Reflective Graphite-Granite Water Feature & Architectural Skywalk Bridge (SW Tech Park)
    const pondX = -15.6;
    const pondZ = 15.6;
    const pondRim = new THREE.Mesh(new THREE.TorusGeometry(5.6, 0.24, 10, 40), plazaStepMat);
    pondRim.rotation.x = Math.PI / 2;
    pondRim.position.set(pondX, 0.36, pondZ);
    const pondNeonRim = new THREE.Mesh(new THREE.TorusGeometry(5.36, 0.09, 8, 40), boardNeonCyan);
    pondNeonRim.rotation.x = Math.PI / 2;
    pondNeonRim.position.set(pondX, 0.44, pondZ);
    const pondMat = new THREE.MeshPhysicalMaterial({
      color: 0x07263d,
      map: texPack.oceanRipple,
      emissive: 0x024c73,
      emissiveIntensity: 0.45,
      roughness: 0.1,
      metalness: 0.42,
      clearcoat: 0.95,
    });
    const pond = new THREE.Mesh(new THREE.CylinderGeometry(5.48, 5.48, 0.1, 36), pondMat);
    pond.position.set(pondX, 0.34, pondZ);
    scene.add(pondRim, pondNeonRim, pond);

    const vBridge = new THREE.Group();
    vBridge.position.set(pondX, 0.42, pondZ);
    vBridge.rotation.y = Math.PI / 4;
    const bridgeSteelMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.32, metalness: 0.78 });
    for (let seg = -3; seg <= 3; seg++) {
      const archH = Math.cos((seg / 3.4) * (Math.PI / 2)) * 0.78;
      const plank = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.16, 1.9), bridgeSteelMat);
      plank.position.set(seg * 1.1, 0.16 + archH, 0);
      plank.rotation.z = -Math.sin((seg / 3.4) * (Math.PI / 2)) * 0.2;
      vBridge.add(plank);
      for (const rz of [-0.88, 0.88]) {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.65, 6), plazaGoldMat);
        post.position.set(seg * 1.1, 0.48 + archH, rz);
        const cap = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.08, 0.12), boardNeonCyan);
        cap.position.set(seg * 1.1, 0.84 + archH, rz);
        vBridge.add(post, cap);
      }
    }
    scene.add(vBridge);

    const fountainJet = new THREE.Mesh(
      new THREE.CylinderGeometry(0.14, 0.46, 1.9, 12, 1, true),
      new THREE.MeshBasicMaterial({ color: 0x00e5ff, transparent: true, opacity: 0.78, side: THREE.DoubleSide })
    );
    fountainJet.position.set(pondX + 2.2, 1.25, pondZ - 2.1);
    scene.add(fountainJet);

    // =========================================================================
    // CENTRAL FUTURISTIC CORPORATE METROPOLIS (Strictly inside ±24.5, zero obstruction of 60 outer slots)
    // Includes: Financial Skyscrapers, Investment Bank, Luxury Condos, Corporate HQ,
    // Shopping Mall, 5-Star Hotel, High-Tech Industrial Hub, Moving Glass Elevators & LED Market Ticker
    // =========================================================================
    const centerGlassMat = new THREE.MeshPhysicalMaterial({
      color: 0x1e3a5f,
      map: nightRef.current ? texPack.glassFacadeNight : texPack.glassFacadeDay,
      emissive: 0x0ea5e9,
      emissiveIntensity: nightRef.current ? 0.56 : 0.14,
      roughness: 0.08,
      metalness: 0.88,
      clearcoat: 1.0,
      clearcoatRoughness: 0.06,
      envMapIntensity: 1.55,
    });
    const centerStoneMat = new THREE.MeshStandardMaterial({
      color: 0x182235, // Sleek dark architectural steel/graphite facade
      roughness: 0.36,
      metalness: 0.64,
    });
    const centerObsidianMat = new THREE.MeshStandardMaterial({
      color: 0x0d1424,
      roughness: 0.28,
      metalness: 0.72,
    });

    // Moving Exterior Glass Elevators Array (animated smoothly in render loop)
    const centralElevators: { mesh: THREE.Mesh; minY: number; maxY: number; speed: number; phase: number }[] = [];
    const elevatorCarGeo = new THREE.BoxGeometry(0.46, 0.62, 0.42);
    const elevatorCarMat = new THREE.MeshStandardMaterial({
      color: 0xe0f2fe,
      emissive: 0x00e5ff,
      emissiveIntensity: 2.6,
      roughness: 0.1,
      metalness: 0.45,
    });

    // Shared Central Corporate Financial LED Ticker Canvas (updated at ~8Hz)
    const centerTickerCanvas = document.createElement('canvas');
    centerTickerCanvas.width = 512;
    centerTickerCanvas.height = 96;
    const centerTickerCtx = centerTickerCanvas.getContext('2d')!;
    const centerTickerTex = new THREE.CanvasTexture(centerTickerCanvas);
    centerTickerTex.colorSpace = THREE.SRGBColorSpace;
    const centerTickerMat = new THREE.MeshBasicMaterial({ map: centerTickerTex });
    let centerTickerScroll = 0;
    let centerTickerAccum = 0;
    const drawCentralTicker = (offsetPx: number) => {
      centerTickerCtx.fillStyle = '#040812';
      centerTickerCtx.fillRect(0, 0, 512, 96);
      centerTickerCtx.strokeStyle = '#00E5FF';
      centerTickerCtx.lineWidth = 4;
      centerTickerCtx.strokeRect(3, 3, 506, 90);
      centerTickerCtx.font = '800 32px "JetBrains Mono", monospace';
      centerTickerCtx.fillStyle = '#00FF9D';
      const line = '  APEX HQ +4.8%  ·  METRO REIT +6.2%  ·  GOLD BONDS +2.1%  ·  NEON INDEX 4,820 ▲  ';
      const w = centerTickerCtx.measureText(line).width;
      const x = -(offsetPx % w);
      centerTickerCtx.fillText(line, x, 60);
      centerTickerCtx.fillText(line, x + w, 60);
      centerTickerTex.needsUpdate = true;
    };
    drawCentralTicker(0);

    // Shared Structural Steel Material for Central Metropolis Engineering Frameworks
    const structSteelMat = new THREE.MeshStandardMaterial({
      color: 0x94a3b8,
      roughness: 0.28,
      metalness: 0.84,
    });
    const chromePipeMat = new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      roughness: 0.18,
      metalness: 0.92,
    });

    // 1) NE Quadrant (+X, -Z): Financial District Skyscraper Cluster & Investment Bank HQ
    const finTowerSpecs = [
      { x: 15.8, z: -15.8, w: 3.6, h: 12.6, d: 3.6, spire: true, helipad: false, neon: boardNeonCyan, elev: true },
      { x: 21.0, z: -14.2, w: 2.8, h: 8.8, d: 2.8, spire: true, helipad: false, neon: boardNeonMagenta, elev: false },
      { x: 13.8, z: -21.0, w: 2.9, h: 9.8, d: 2.9, spire: true, helipad: true, neon: boardNeonGold, elev: true },
      { x: 20.6, z: -20.6, w: 2.5, h: 6.4, d: 2.5, spire: false, helipad: true, neon: boardNeonEmerald, elev: false },
    ];
    for (const [idx, cspec] of finTowerSpecs.entries()) {
      const base = new THREE.Mesh(new THREE.BoxGeometry(cspec.w + 1.0, 0.52, cspec.d + 1.0), centerObsidianMat);
      base.position.set(cspec.x, 0.48, cspec.z);
      const shaft = new THREE.Mesh(new THREE.BoxGeometry(cspec.w, cspec.h, cspec.d), centerGlassMat);
      shaft.position.set(cspec.x, 0.72 + cspec.h / 2, cspec.z);
      shaft.castShadow = !isSoftwareGl && !isLowQuality;
      for (const nx of [-cspec.w * 0.5, cspec.w * 0.5]) {
        for (const nz of [-cspec.d * 0.5, cspec.d * 0.5]) {
          const rib = new THREE.Mesh(new THREE.BoxGeometry(0.14, cspec.h, 0.14), cspec.neon);
          rib.position.set(cspec.x + nx, 0.72 + cspec.h / 2, cspec.z + nz);
          scene.add(rib);
        }
      }
      const tier2 = new THREE.Mesh(new THREE.BoxGeometry(cspec.w * 0.7, cspec.h * 0.24, cspec.d * 0.7), centerStoneMat);
      tier2.position.set(cspec.x, 0.72 + cspec.h + cspec.h * 0.12, cspec.z);
      const cap = new THREE.Mesh(new THREE.BoxGeometry(cspec.w * 0.78, 0.24, cspec.d * 0.78), cspec.neon);
      cap.position.set(cspec.x, 0.72 + cspec.h * 1.24 + 0.12, cspec.z);
      scene.add(base, shaft, tier2, cap);
      if (cspec.spire) {
        const needle = new THREE.Mesh(new THREE.ConeGeometry(0.24, 3.0, 6), cspec.neon);
        needle.position.set(cspec.x, 0.72 + cspec.h * 1.24 + 1.65, cspec.z);
        const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.17, 8, 8), centralBeaconMat);
        beacon.position.set(cspec.x, 0.72 + cspec.h * 1.24 + 3.2, cspec.z);
        scene.add(needle, beacon);
      }
      // Authentic Engineering Exoskeleton: Diagrid X-Bracing, Mullions, HVAC Penthouse, Helipad & Mast
      addSkyscraperEngineeringDetails(scene, {
        x: cspec.x,
        baseY: 0.72,
        z: cspec.z,
        w: cspec.w,
        h: cspec.h,
        d: cspec.d,
        steelMat: structSteelMat,
        darkMetalMat: centerObsidianMat,
        neonMat: cspec.neon,
        beaconMat: centralBeaconMat,
        diagrid: !isLowQuality && cspec.h >= 8.5,
        helipad: cspec.helipad,
        spireHeight: cspec.spire ? 0 : 2.1,
        mullions: !isLowQuality,
      });
      if (cspec.elev) {
        const shaftRail = new THREE.Mesh(new THREE.BoxGeometry(0.56, cspec.h - 0.8, 0.16), centerObsidianMat);
        shaftRail.position.set(cspec.x, 0.72 + cspec.h / 2, cspec.z + cspec.d * 0.5 + 0.08);
        const car = new THREE.Mesh(elevatorCarGeo, elevatorCarMat);
        car.position.set(cspec.x, 2.2, cspec.z + cspec.d * 0.5 + 0.22);
        scene.add(shaftRail, car);
        centralElevators.push({
          mesh: car,
          minY: 1.5,
          maxY: 0.72 + cspec.h - 0.8,
          speed: 0.42 + idx * 0.11,
          phase: idx * 1.9,
        });
      }
    }
    // Illuminated Financial District LED Market Ticker Crown
    const tickerBoard = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.9, 0.18), centerTickerMat);
    tickerBoard.position.set(15.8, 12.2, -13.85);
    scene.add(tickerBoard);

    // 2) NW Quadrant (-X, -Z): Corporate HQ Twin Towers & Luxury Obsidian Condominiums with Truss Skybridge
    const nwGroup = new THREE.Group();
    nwGroup.position.set(-16.8, 0.30, -16.8);
    const nwPodium = new THREE.Mesh(new THREE.BoxGeometry(10.8, 0.64, 7.6), centerObsidianMat);
    nwPodium.position.y = 0.32;
    const nwPodiumTrim = new THREE.Mesh(new THREE.BoxGeometry(11.0, 0.14, 7.8), boardNeonMagenta);
    nwPodiumTrim.position.y = 0.64;
    nwGroup.add(nwPodium, nwPodiumTrim);

    const condoSpecs = [
      { ox: -2.8, oz: -0.4, w: 3.2, h: 10.4, d: 3.2, neon: boardNeonMagenta },
      { ox: 2.8, oz: 0.4, w: 3.0, h: 8.6, d: 3.0, neon: boardNeonCyan },
    ];
    for (const [ci, cs] of condoSpecs.entries()) {
      const tower = new THREE.Mesh(new THREE.BoxGeometry(cs.w, cs.h, cs.d), centerGlassMat);
      tower.position.set(cs.ox, 0.64 + cs.h / 2, cs.oz);
      tower.castShadow = !isSoftwareGl && !isLowQuality;
      const crown = new THREE.Mesh(new THREE.BoxGeometry(cs.w + 0.22, 0.24, cs.d + 0.22), cs.neon);
      crown.position.set(cs.ox, 0.64 + cs.h + 0.1, cs.oz);
      const terrace = new THREE.Mesh(
        new THREE.BoxGeometry(cs.w + 0.28, 0.16, cs.d + 0.28),
        boardNeonEmerald
      );
      terrace.position.set(cs.ox, 0.64 + cs.h * 0.55, cs.oz);
      nwGroup.add(tower, crown, terrace);

      addSkyscraperEngineeringDetails(nwGroup, {
        x: cs.ox,
        baseY: 0.64,
        z: cs.oz,
        w: cs.w,
        h: cs.h,
        d: cs.d,
        steelMat: structSteelMat,
        darkMetalMat: centerObsidianMat,
        neonMat: cs.neon,
        beaconMat: centralBeaconMat,
        diagrid: !isLowQuality,
        helipad: ci === 1,
        spireHeight: ci === 0 ? 3.2 : 1.6,
        mullions: !isLowQuality,
      });

      if (ci === 0) {
        const car = new THREE.Mesh(elevatorCarGeo, elevatorCarMat);
        car.position.set(-16.8 + cs.ox, 2.5, -16.8 + cs.oz + cs.d * 0.5 + 0.22);
        scene.add(car);
        centralElevators.push({
          mesh: car,
          minY: 1.6,
          maxY: 0.94 + cs.h - 0.8,
          speed: 0.36,
          phase: 3.2,
        });
      }
    }
    // Structural Warren-Truss Architectural Skybridge connecting Twin Corporate HQ Towers
    const skybridge = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.72, 1.45), plazaGoldMat);
    skybridge.position.set(0, 6.2, 0);
    const skybridgeNeon = new THREE.Mesh(new THREE.BoxGeometry(5.68, 0.12, 1.56), boardNeonGold);
    skybridgeNeon.position.set(0, 6.62, 0);
    nwGroup.add(skybridge, skybridgeNeon);
    addSkybridgeTruss(nwGroup, new THREE.Vector3(0, 6.2, 0), 5.6, 0.84, 1.48, structSteelMat, boardNeonCyan);
    scene.add(nwGroup);

    // 3) SE Quadrant (+X, +Z): Grand Futuristic Commercial Shopping Mall & 5-Star Executive Hotel
    const seGroup = new THREE.Group();
    seGroup.position.set(16.8, 0.30, 16.8);
    const mallPodium = new THREE.Mesh(new THREE.BoxGeometry(9.6, 0.58, 7.6), centerObsidianMat);
    mallPodium.position.y = 0.29;
    const mallTrim = new THREE.Mesh(new THREE.BoxGeometry(9.8, 0.14, 7.8), boardNeonGold);
    mallTrim.position.y = 0.58;
    const mallAtrium = new THREE.Mesh(new THREE.BoxGeometry(7.2, 2.7, 5.2), centerGlassMat);
    mallAtrium.position.set(-0.6, 1.92, 0.4);
    mallAtrium.castShadow = !isSoftwareGl && !isLowQuality;
    // Steel Structural Roof Ribs spanning the Shopping Mall Glass Atrium
    for (const rx of [-3.4, -1.6, 0.2, 2.0]) {
      const rib = new THREE.Mesh(new THREE.BoxGeometry(0.16, 2.86, 5.44), structSteelMat);
      rib.position.set(rx, 1.96, 0.4);
      const ribNeon = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 5.5), boardNeonMagenta);
      ribNeon.position.set(rx, 3.42, 0.4);
      seGroup.add(rib, ribNeon);
    }
    const mallSign = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.76, 0.16), centerTickerMat);
    mallSign.position.set(-0.6, 3.05, 3.08);
    // 5-Star Executive Curved Glass Hotel Tower rising behind the Mall Atrium
    const hotelShaft = new THREE.Mesh(new THREE.CylinderGeometry(2.15, 2.35, 9.4, 20), centerGlassMat);
    hotelShaft.position.set(2.4, 5.2, -1.6);
    hotelShaft.castShadow = !isSoftwareGl && !isLowQuality;
    // Vertical Structural Exoskeleton Fin Columns around the Curved Hotel Tower
    for (let fi = 0; fi < 8; fi++) {
      const fa = (fi / 8) * Math.PI * 2;
      const fin = new THREE.Mesh(new THREE.BoxGeometry(0.12, 9.4, 0.18), structSteelMat);
      fin.position.set(2.4 + Math.cos(fa) * 2.28, 5.2, -1.6 + Math.sin(fa) * 2.28);
      fin.rotation.y = -fa;
      seGroup.add(fin);
    }
    const hotelRing1 = new THREE.Mesh(new THREE.TorusGeometry(2.26, 0.11, 8, 28), boardNeonGold);
    hotelRing1.rotation.x = Math.PI / 2;
    hotelRing1.position.set(2.4, 9.8, -1.6);
    const hotelRing2 = new THREE.Mesh(new THREE.TorusGeometry(2.34, 0.09, 8, 28), boardNeonCyan);
    hotelRing2.rotation.x = Math.PI / 2;
    hotelRing2.position.set(2.4, 6.4, -1.6);
    const hotelHelipad = new THREE.Mesh(new THREE.CylinderGeometry(1.78, 1.85, 0.16, 20), centerStoneMat);
    hotelHelipad.position.set(2.4, 10.0, -1.6);
    // Illuminated Helipad "H" Marking + Perimeter LED Ring + Aviation Beacon
    const hPadRing = new THREE.Mesh(new THREE.TorusGeometry(1.56, 0.06, 8, 24), boardNeonEmerald);
    hPadRing.rotation.x = Math.PI / 2;
    hPadRing.position.set(2.4, 10.1, -1.6);
    const hBar1 = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.05, 1.35), boardNeonGold);
    hBar1.position.set(2.02, 10.1, -1.6);
    const hBar2 = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.05, 1.35), boardNeonGold);
    hBar2.position.set(2.78, 10.1, -1.6);
    const hBarC = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.05, 0.18), boardNeonGold);
    hBarC.position.set(2.4, 10.1, -1.6);
    const hotelMast = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.1, 2.4, 6), structSteelMat);
    hotelMast.position.set(3.85, 11.1, -2.6);
    const hotelBeacon = new THREE.Mesh(new THREE.SphereGeometry(0.15, 8, 8), centralBeaconMat);
    hotelBeacon.position.set(3.85, 12.38, -2.6);
    seGroup.add(
      mallPodium,
      mallTrim,
      mallAtrium,
      mallSign,
      hotelShaft,
      hotelRing1,
      hotelRing2,
      hotelHelipad,
      hPadRing,
      hBar1,
      hBar2,
      hBarC,
      hotelMast,
      hotelBeacon
    );
    scene.add(seGroup);

    const hotelElev = new THREE.Mesh(elevatorCarGeo, elevatorCarMat);
    hotelElev.position.set(16.8 + 2.4, 2.5, 16.8 - 1.6 + 2.42);
    scene.add(hotelElev);
    centralElevators.push({
      mesh: hotelElev,
      minY: 1.5,
      maxY: 9.3,
      speed: 0.48,
      phase: 4.7,
    });

    // 4) SW Clean-Tech Industrial Complex adjacent to Reflective Water Park (with Full Structural Engineering)
    const indGroup = new THREE.Group();
    indGroup.position.set(-21.6, 0.30, 8.6);
    const indBase = new THREE.Mesh(new THREE.BoxGeometry(4.8, 2.4, 5.2), centerStoneMat);
    indBase.position.y = 1.2;
    indBase.castShadow = !isSoftwareGl && !isLowQuality;
    const indStrip = new THREE.Mesh(new THREE.BoxGeometry(4.92, 0.14, 5.32), boardNeonEmerald);
    indStrip.position.y = 2.42;
    for (const sz of [-1.2, 1.2]) {
      const silo = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.74, 3.8, 12), centerObsidianMat);
      silo.position.set(-1.3, 1.9, sz);
      const siloGlow = new THREE.Mesh(new THREE.TorusGeometry(0.72, 0.07, 6, 16), boardNeonCyan);
      siloGlow.rotation.x = Math.PI / 2;
      siloGlow.position.set(-1.3, 3.6, sz);
      indGroup.add(silo, siloGlow);
    }
    indGroup.add(indBase, indStrip);
    addIndustrialEngineeringDetails(
      indGroup,
      structSteelMat,
      chromePipeMat,
      boardNeonCyan,
      boardNeonEmerald,
      centralBeaconMat
    );
    scene.add(indGroup);

    // Glowing Neon Cyan Dashed Center Road Stripes along Inner Boulevard (InstancedMesh)
    const dummy = new THREE.Object3D();
    const tint = new THREE.Color();
    const roadR = HALF_SPAN - TILE_STEP * 1.58; // ~31.97
    const dashPositions: { x: number; z: number; rotY: number }[] = [];
    for (let s = 0; s < 4; s++) {
      for (let k = -16; k <= 16; k++) {
        const offset = k * 1.9;
        if (s === 0) dashPositions.push({ x: offset, z: roadR, rotY: 0 });
        else if (s === 1) dashPositions.push({ x: -roadR, z: offset, rotY: Math.PI / 2 });
        else if (s === 2) dashPositions.push({ x: offset, z: -roadR, rotY: 0 });
        else dashPositions.push({ x: roadR, z: offset, rotY: Math.PI / 2 });
      }
    }
    const dashInst = new THREE.InstancedMesh(
      new THREE.BoxGeometry(1.0, 0.04, 0.16),
      boardNeonGold,
      dashPositions.length
    );
    dashPositions.forEach((d, i) => {
      dummy.position.set(d.x, 0.23, d.z);
      dummy.rotation.set(0, d.rotY, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      dashInst.setMatrixAt(i, dummy.matrix);
    });
    dashInst.computeBoundingSphere();
    scene.add(dashInst);

    // 3. Lush Multi-Species Urban Forest Park (Broadleaf Groves + Multi-Tier Pine Forest strictly inside ±25.5)
    const isClearParkSpot = (tx: number, tz: number) => {
      if (Math.abs(tx) > 25.2 || Math.abs(tz) > 25.2) return false;
      if (Math.hypot(tx, tz) < 10.9) return false;
      if (Math.abs(tx) < 2.8 || Math.abs(tz) < 2.8) return false;
      if (Math.hypot(tx - pondX, tz - pondZ) < 6.4) return false;
      if (Math.hypot(tx + 16.8, tz + 16.8) < 6.8) return false;
      if (Math.hypot(tx - 16.8, tz - 16.8) < 6.8) return false;
      if (Math.hypot(tx + 21.6, tz - 8.6) < 4.4) return false;
      if (tx > 11.4 && tz < -11.4) return false;
      if (Math.hypot(tx + 7.4, tz - 19.6) < 2.3 || Math.hypot(tx - 7.4, tz + 11.5) < 2.3) return false;
      return true;
    };

    const treeSeeds: { x: number; z: number; sc: number; phase: number; blossom: number }[] = [];
    const centralPineSeeds: { x: number; z: number; sc: number; phase: number }[] = [];
    const totalParkCandidates = isLowQuality ? 96 : 168;
    for (let i = 0; i < totalParkCandidates; i++) {
      const ang = (i / totalParkCandidates) * Math.PI * 2 + (i % 5) * 0.07;
      const r = 11.4 + (i % 5) * 3.25;
      const tx = Math.cos(ang) * r;
      const tz = Math.sin(ang) * r;
      if (!isClearParkSpot(tx, tz)) continue;
      if (i % 2 === 0) {
        treeSeeds.push({ x: tx, z: tz, sc: 0.95 + (i % 4) * 0.16, phase: i * 0.7, blossom: i % 9 === 0 ? 1 : 0 });
      } else {
        centralPineSeeds.push({ x: tx, z: tz, sc: 0.92 + (i % 4) * 0.18, phase: i * 0.53 });
      }
    }

    const castTreeShadows = !isSoftwareGl && !isLowQuality;
    const trunkInst = new THREE.InstancedMesh(
      new THREE.CylinderGeometry(0.12, 0.19, 0.94, 7),
      new THREE.MeshStandardMaterial({ color: 0x5c3a21, roughness: 0.88 }),
      Math.max(1, treeSeeds.length)
    );
    const canopyInst = new THREE.InstancedMesh(
      createOrganicBroadleafCanopyGeometry(),
      createOrganicFoliageMaterial({ roughness: 0.75, vertexColors: true }),
      Math.max(1, treeSeeds.length)
    );
    canopyInst.castShadow = castTreeShadows;
    canopyInst.receiveShadow = true;
    treeSeeds.forEach((tr, idx) => {
      dummy.position.set(tr.x, 0.3 + 0.46 * tr.sc, tr.z);
      dummy.scale.set(tr.sc, tr.sc, tr.sc);
      dummy.rotation.set(0, tr.phase, 0);
      dummy.updateMatrix();
      trunkInst.setMatrixAt(idx, dummy.matrix);

      dummy.position.set(tr.x, 0.3 + 1.18 * tr.sc, tr.z);
      dummy.scale.set(tr.sc * 0.92, tr.sc * 0.92, tr.sc * 0.92);
      dummy.updateMatrix();
      canopyInst.setMatrixAt(idx, dummy.matrix);
      if (tr.blossom) {
        tint.setHex(idx % 2 === 0 ? 0xfbbf24 : 0x34d399);
      } else {
        tint.setHSL(0.35 + ((idx % 5) - 2) * 0.015, 0.56, 0.33 + (idx % 3) * 0.045);
      }
      canopyInst.setColorAt(idx, tint);
    });
    trunkInst.computeBoundingSphere();
    canopyInst.computeBoundingSphere();
    scene.add(trunkInst, canopyInst);

    // Organic Multi-Tiered Evergreen Pine Forest Trees inside Central Park
    if (centralPineSeeds.length > 0) {
      const cPineTrunk = new THREE.InstancedMesh(
        new THREE.CylinderGeometry(0.1, 0.18, 0.86, 7),
        new THREE.MeshStandardMaterial({ color: 0x4e321a, roughness: 0.9 }),
        centralPineSeeds.length
      );
      const cPineCanopy = new THREE.InstancedMesh(
        createOrganicPineCanopyGeometry(),
        createOrganicFoliageMaterial({ roughness: 0.75, vertexColors: true }),
        centralPineSeeds.length
      );
      cPineCanopy.castShadow = castTreeShadows;
      cPineCanopy.receiveShadow = true;
      centralPineSeeds.forEach((p, idx) => {
        dummy.position.set(p.x, 0.3 + 0.42 * p.sc, p.z);
        dummy.scale.set(p.sc, p.sc, p.sc);
        dummy.rotation.set(0, p.phase, 0);
        dummy.updateMatrix();
        cPineTrunk.setMatrixAt(idx, dummy.matrix);

        dummy.position.set(p.x, 0.3 + 0.72 * p.sc, p.z);
        dummy.scale.set(p.sc * 0.8, p.sc * 0.85, p.sc * 0.8);
        dummy.updateMatrix();
        cPineCanopy.setMatrixAt(idx, dummy.matrix);
        tint.setHSL(0.39 + ((idx % 4) - 1.5) * 0.014, 0.56, 0.29 + (idx % 3) * 0.035);
        cPineCanopy.setColorAt(idx, tint);
      });
      cPineTrunk.computeBoundingSphere();
      cPineCanopy.computeBoundingSphere();
      scene.add(cPineTrunk, cPineCanopy);
    }

    // Neon Waterfront Ferris Wheel & Canal Ships positioned cleanly clear of outer boulevard (±52.0) & bridges
    const { group: ferrisGroup, wheel: ferrisWheel } = createFerrisWheel();
    ferrisGroup.position.set(58.2, -0.22, 58.2);
    ferrisGroup.scale.setScalar(1.08);
    ferrisGroup.rotation.y = -Math.PI / 4;
    scene.add(ferrisGroup);

    const cruiseShip = createHarborShip('cruise');
    cruiseShip.position.set(-47.1, -1.36, 18.0);
    cruiseShip.scale.setScalar(1.08);
    scene.add(cruiseShip);

    const cargoShip = createHarborShip('cargo');
    cargoShip.rotation.y = Math.PI / 2;
    cargoShip.position.set(-20.0, -1.36, 47.1);
    cargoShip.scale.setScalar(1.08);
    scene.add(cargoShip);

    // Neon Streetlamps along Inner Boulevard (alternating electric cyan & magenta globes)
    const lampCoordsCyan: [number, number][] = [];
    const lampCoordsPink: [number, number][] = [];
    for (let s = 0; s < 4; s++) {
      for (let k = -5; k <= 5; k += 2) {
        const off = k * 4.8;
        const lr = roadR - 2.0;
        const target = (s + Math.abs(k)) % 2 === 0 ? lampCoordsCyan : lampCoordsPink;
        if (s === 0) target.push([off, lr]);
        else if (s === 1) target.push([-lr, off]);
        else if (s === 2) target.push([off, -lr]);
        else target.push([lr, off]);
      }
    }
    const allInnerLamps = [...lampCoordsCyan, ...lampCoordsPink];
    const lampPoleInst = new THREE.InstancedMesh(
      new THREE.CylinderGeometry(0.06, 0.085, 2.05, 6),
      new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.78, roughness: 0.28 }),
      allInnerLamps.length
    );
    const lampBulbMat = new THREE.MeshStandardMaterial({
      color: 0xe0f2fe,
      emissive: 0x00f5ff,
      emissiveIntensity: nightRef.current ? 3.8 : 1.15,
      roughness: 0.14,
    });
    const lampBulbPinkMat = new THREE.MeshStandardMaterial({
      color: 0xfce7f3,
      emissive: 0xff1493,
      emissiveIntensity: nightRef.current ? 3.7 : 1.1,
      roughness: 0.14,
    });
    const lampBulbCyanInst = new THREE.InstancedMesh(new THREE.SphereGeometry(0.22, 8, 8), lampBulbMat, lampCoordsCyan.length);
    const lampBulbPinkInst = new THREE.InstancedMesh(new THREE.SphereGeometry(0.22, 8, 8), lampBulbPinkMat, lampCoordsPink.length);
    allInnerLamps.forEach(([lx, lz], i) => {
      dummy.position.set(lx, 1.15, lz);
      dummy.scale.set(1, 1, 1);
      dummy.rotation.set(0, 0, 0);
      dummy.updateMatrix();
      lampPoleInst.setMatrixAt(i, dummy.matrix);
    });
    lampCoordsCyan.forEach(([lx, lz], i) => {
      dummy.position.set(lx, 2.24, lz);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      lampBulbCyanInst.setMatrixAt(i, dummy.matrix);
    });
    lampCoordsPink.forEach(([lx, lz], i) => {
      dummy.position.set(lx, 2.24, lz);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      lampBulbPinkInst.setMatrixAt(i, dummy.matrix);
    });
    scene.add(lampPoleInst, lampBulbCyanInst, lampBulbPinkInst);

    // Multi-Aircraft Commercial & Executive Sky Fleet flying across the Metropolis + Soft Drifting Clouds
    const aircraftFleet = createAircraftFleet(isLowQuality);
    scene.add(aircraftFleet.group);

    const cloudCount = isLowQuality ? 6 : 12;
    const cloudMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.94, transparent: true, opacity: 0.72 });
    const cloudInst = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(2.1, 1), cloudMat, cloudCount);
    cloudInst.frustumCulled = false;
    const cloudSeeds = Array.from({ length: cloudCount }, (_, i) => ({
      x: -70 + i * 13.0,
      y: 22.0 + (i % 3) * 2.6,
      z: -52 + (i % 4) * 32,
      speed: 0.52 + (i % 3) * 0.22,
      scale: 1.2 + (i % 3) * 0.45,
    }));
    scene.add(cloudInst);

    // 4. 60 High-Resolution Ownership-Coded Real Estate Land Parcels with Elevation & Glowing Boundaries
    const clickables: THREE.Object3D[] = [];
    const tileMeshes = new Map<
      number,
      {
        mesh: THREE.Mesh;
        boundaryMesh: THREE.Mesh;
        beaconSprite: THREE.Sprite;
        ownerKey: string;
        selectedSig: boolean;
        elevOffset: number;
      }
    >();

    const highlightRing = new THREE.Mesh(
      new THREE.RingGeometry(2.85, 3.56, 4),
      new THREE.MeshBasicMaterial({ color: 0x00e5ff, side: THREE.DoubleSide, transparent: true, opacity: 0.96 })
    );
    highlightRing.rotation.x = -Math.PI / 2;
    highlightRing.rotation.z = Math.PI / 4;
    highlightRing.position.y = TILE_TOP_Y + 0.46;
    highlightRing.visible = false;
    scene.add(highlightRing);

    const hoverRing = new THREE.Mesh(
      new THREE.RingGeometry(2.72, 3.24, 4),
      new THREE.MeshBasicMaterial({ color: 0xffd166, side: THREE.DoubleSide, transparent: true, opacity: 0.88 })
    );
    hoverRing.rotation.x = -Math.PI / 2;
    hoverRing.rotation.z = Math.PI / 4;
    hoverRing.position.y = TILE_TOP_Y + 0.24;
    hoverRing.visible = false;
    scene.add(hoverRing);

    const tileGeo = new THREE.BoxGeometry(TILE_STEP - 0.18, TILE_THICKNESS, TILE_STEP - 0.18);
    const parcelBoundaryGeo = new THREE.RingGeometry(2.44, 2.74, 4);
    const sideMat = new THREE.MeshStandardMaterial({
      color: 0x0d1526,
      roughness: 0.42,
      metalness: 0.48,
    });

    // Instanced Corner Survey Bollards framing every property lot for clear land boundaries
    const bollardCoords: [number, number, number][] = [];
    stateRef.current.tiles.forEach((tile) => {
      const tf = getTileWorldTransform(tile.index);
      const owner = tile.ownerId ? stateRef.current.players.find((p) => p.id === tile.ownerId) : null;
      const pStatus = getParcelOwnershipStatus(stateRef.current, tile, viewerIdRef.current);
      const isSel = selectedRef.current === tile.index;
      const topTex = createTileLabelTexture(tile, maxAniso, pStatus, owner?.color, owner?.name);
      const topMat = new THREE.MeshStandardMaterial({ map: topTex, roughness: 0.48, metalness: 0.16 });
      const mesh = new THREE.Mesh(tileGeo, [sideMat, sideMat, topMat, sideMat, sideMat, sideMat]);
      mesh.position.set(tf.x, TILE_CENTER_Y, tf.z);
      mesh.rotation.y = tf.rotY;
      mesh.receiveShadow = true;
      mesh.userData.tileIndex = tile.index;
      mesh.layers.enable(1);
      scene.add(mesh);
      clickables.push(mesh);

      // Glowing 3D Neon Parcel Boundary Frame (Green / Gold / Red / Blue)
      const bMat = new THREE.MeshBasicMaterial({
        color: pStatus.hexNum,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: tile.tileType === 'property' ? 0.9 : 0.42,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
      });
      const boundaryMesh = new THREE.Mesh(parcelBoundaryGeo, bMat);
      boundaryMesh.rotation.x = -Math.PI / 2;
      boundaryMesh.rotation.z = Math.PI / 4;
      boundaryMesh.position.set(tf.x, TILE_TOP_Y + 0.03, tf.z);
      scene.add(boundaryMesh);

      // Overhead Price & Deed Inspection Beacon Sprite (revealed in Inspection Mode or zoomed-in)
      const beaconTex = createParcelBeaconTexture(tile, pStatus);
      const beaconSprite = new THREE.Sprite(
        new THREE.SpriteMaterial({ map: beaconTex, transparent: true, depthTest: false })
      );
      beaconSprite.position.set(tf.x, TILE_TOP_Y + 2.35, tf.z);
      beaconSprite.scale.set(4.5, 1.8, 1);
      beaconSprite.visible = false;
      beaconSprite.renderOrder = 12;
      scene.add(beaconSprite);

      if (tile.tileType === 'property') {
        const half = TILE_STEP * 0.45;
        bollardCoords.push(
          [tf.x - half, TILE_TOP_Y + 0.14, tf.z - half],
          [tf.x + half, TILE_TOP_Y + 0.14, tf.z - half],
          [tf.x - half, TILE_TOP_Y + 0.14, tf.z + half],
          [tf.x + half, TILE_TOP_Y + 0.14, tf.z + half]
        );
      }

      tileMeshes.set(tile.index, {
        mesh,
        boundaryMesh,
        beaconSprite,
        ownerKey: `${tile.ownerId || 'none'}_${tile.developmentLevel}_${tile.marketValue}_${pStatus.status}`,
        selectedSig: isSel,
        elevOffset: 0,
      });
    });

    const bollardInst = new THREE.InstancedMesh(
      new THREE.CylinderGeometry(0.06, 0.08, 0.26, 6),
      new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.72, roughness: 0.28 }),
      bollardCoords.length
    );
    bollardCoords.forEach(([bx, by, bz], i) => {
      dummy.position.set(bx, by, bz);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      bollardInst.setMatrixAt(i, dummy.matrix);
    });
    bollardInst.computeBoundingSphere();
    scene.add(bollardInst);

    // 4 Grand Neon-Lit Beaux-Arts Corner Landmarks positioned cleanly inside 60-tile corners [0, 15, 30, 45]
    const cornerConfigs: { idx: number; type: 'start' | 'auction' | 'stock' | 'bank'; dx: number; dz: number }[] = [
      { idx: 0, type: 'start', dx: -5.1, dz: -5.1 },
      { idx: 15, type: 'auction', dx: 5.1, dz: -5.1 },
      { idx: 30, type: 'stock', dx: 5.1, dz: 5.1 },
      { idx: 45, type: 'bank', dx: -5.1, dz: 5.1 },
    ];
    const cornerGroups: THREE.Group[] = [];
    const cornerCrests: THREE.Object3D[] = [];
    for (const cc of cornerConfigs) {
      const tf = getTileWorldTransform(cc.idx);
      const lm = createCornerLandmark(cc.type);
      lm.position.set(tf.x + cc.dx, 0.2, tf.z + cc.dz);
      scene.add(lm);
      cornerGroups.push(lm);
      const crest = lm.getObjectByName('spin_crest');
      if (crest) cornerCrests.push(crest);
    }

    // 4b. Mega Business City 8-District Neon Waterfront Plazas (Positioned cleanly outside outer road in dedicated open bays)
    const districtZonesGroup = new THREE.Group();
    const districtAccentSpecs: { id: CityDistrictId; x: number; z: number; towerH: number; style: 'ring' | 'spire' | 'dome' | 'crane' }[] = [
      { id: 'financial', x: -46.8, z: 56.8, towerH: 9.8, style: 'spire' },
      { id: 'commercial', x: 46.8, z: -56.8, towerH: 7.4, style: 'dome' },
      { id: 'residential', x: -46.8, z: -56.8, towerH: 6.4, style: 'dome' },
      { id: 'industrial', x: 56.8, z: -46.2, towerH: 7.2, style: 'crane' },
      { id: 'technology', x: 46.8, z: 56.8, towerH: 8.6, style: 'ring' },
      { id: 'tourism', x: 56.8, z: 46.2, towerH: 8.0, style: 'spire' },
      { id: 'public_services', x: -56.8, z: 46.2, towerH: 6.4, style: 'dome' },
      { id: 'landmark', x: -56.8, z: -46.2, towerH: 10.8, style: 'spire' },
    ];
    for (const spec of districtAccentSpecs) {
      const info = MEGA_CITY_DISTRICTS[spec.id];
      const baseColor = new THREE.Color(info.color);
      const zone = new THREE.Group();
      zone.position.set(spec.x, -0.22, spec.z);

      const plaza = new THREE.Mesh(
        new THREE.CylinderGeometry(2.35, 2.7, 0.5, 18),
        new THREE.MeshStandardMaterial({
          color: 0xe6dfd2,
          map: texPack.travertineMarble,
          roughness: 0.6,
          metalness: 0.14,
        })
      );
      plaza.position.y = 0.25;
      zone.add(plaza);

      const ringMat = new THREE.MeshStandardMaterial({
        color: baseColor,
        emissive: baseColor,
        emissiveIntensity: nightRef.current ? 2.8 : 1.35,
        roughness: 0.16,
        metalness: 0.4,
      });
      boardNeonMats.push({ mat: ringMat, dayBase: 1.35, nightBase: 2.8, phase: spec.x * 0.1 });

      const accentRing = new THREE.Mesh(new THREE.TorusGeometry(2.25, 0.12, 8, 28), ringMat);
      accentRing.rotation.x = Math.PI / 2;
      accentRing.position.y = 0.54;
      zone.add(accentRing);

      if (spec.style === 'ring') {
        const ringHQ = new THREE.Mesh(
          new THREE.TorusGeometry(1.55, 0.42, 12, 24),
          new THREE.MeshStandardMaterial({ color: 0x312e81, roughness: 0.2, metalness: 0.8 })
        );
        ringHQ.rotation.x = Math.PI / 2;
        ringHQ.position.y = 1.25;
        const holoCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.76, 0), ringMat);
        holoCore.position.y = 2.85;
        zone.add(ringHQ, holoCore);
      } else if (spec.style === 'spire') {
        const body = new THREE.Mesh(new THREE.BoxGeometry(1.85, spec.towerH, 1.85), centerGlassMat);
        body.position.y = 0.5 + spec.towerH / 2;
        const crown = new THREE.Mesh(new THREE.ConeGeometry(1.2, 2.4, 4), ringMat);
        crown.position.y = 0.5 + spec.towerH + 1.2;
        crown.rotation.y = Math.PI / 4;
        zone.add(body, crown);
      } else if (spec.style === 'dome') {
        const hall = new THREE.Mesh(new THREE.CylinderGeometry(1.65, 1.9, 2.05, 16), centerStoneMat);
        hall.position.y = 1.52;
        const dome = new THREE.Mesh(
          new THREE.SphereGeometry(1.6, 18, 12, 0, Math.PI * 2, 0, Math.PI / 2),
          new THREE.MeshStandardMaterial({ color: baseColor, emissive: baseColor, emissiveIntensity: 0.65, roughness: 0.24, metalness: 0.58 })
        );
        dome.position.y = 2.55;
        zone.add(hall, dome);
      } else {
        const depot = new THREE.Mesh(
          new THREE.BoxGeometry(2.5, 1.9, 1.9),
          new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.62, metalness: 0.35 })
        );
        depot.position.y = 1.45;
        const gantry = new THREE.Mesh(new THREE.BoxGeometry(0.4, spec.towerH, 0.4), ringMat);
        gantry.position.set(1.1, 0.5 + spec.towerH / 2, 0);
        const arm = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.3, 0.3), ringMat);
        arm.position.set(0.2, spec.towerH + 0.15, 0);
        zone.add(depot, gantry, arm);
      }
      districtZonesGroup.add(zone);
    }
    scene.add(districtZonesGroup);

    // 4c. Dynamic Status / Takeover / Auction / Filter Overlay Rings on Enlarged Board Tiles
    const statusRingsGroup = new THREE.Group();
    scene.add(statusRingsGroup);
    const tileStatusRings = new Map<number, THREE.Mesh>();
    const statusRingGeo = new THREE.RingGeometry(2.22, 2.72, 4);
    stateRef.current.tiles.forEach((tile) => {
      const tf = getTileWorldTransform(tile.index);
      const ringMat = new THREE.MeshBasicMaterial({
        color: 0xf5c84c,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.88,
      });
      const ring = new THREE.Mesh(statusRingGeo, ringMat);
      ring.rotation.x = -Math.PI / 2;
      ring.rotation.z = Math.PI / 4;
      ring.position.set(tf.x, TILE_TOP_Y + 0.04, tf.z);
      ring.visible = false;
      statusRingsGroup.add(ring);
      tileStatusRings.set(tile.index, ring);
    });

    // 5. 50-Model 3D Miniature City Registry (Positioned cleanly behind tile lane at tf.buildingX/Z)
    const buildingsGroup = new THREE.Group();
    scene.add(buildingsGroup);
    const buildingEntries = new Map<number, BuildingAnimEntry>();
    let firstSync = true;

    // 5b. Floating Special Event 3D Board Sign
    let activeEventSign: THREE.Group | null = null;
    let activeEventSignId: string | null = null;
    const syncSpecialSign = () => {
      const evt = stateRef.current.activeSpecialEvent;
      if (!evt) {
        if (activeEventSign) {
          scene.remove(activeEventSign);
          disposeObject3D(activeEventSign);
          activeEventSign = null;
          activeEventSignId = null;
        }
        return;
      }
      if (activeEventSignId === evt.id) return;
      if (activeEventSign) {
        scene.remove(activeEventSign);
        disposeObject3D(activeEventSign);
      }
      const tf = getTileWorldTransform(evt.tileIndex);
      const sign = createSpecialEventSign(evt.category, evt.titleTh);
      sign.position.set(tf.x, TILE_TOP_Y + 0.08, tf.z);
      scene.add(sign);
      activeEventSign = sign;
      activeEventSignId = evt.id;
    };
    syncSpecialSignRef.current = syncSpecialSign;
    syncSpecialSign();

    // 6. Centralized Character Movement Controller + Articulated 3D Human Avatars
    let lastReportedBusy = false;
    const movementController = new CharacterMovementController({
      onStateChange: () => {
        const busy = movementController.isMovementActive();
        if (busy !== lastReportedBusy) {
          lastReportedBusy = busy;
          onMovementBusyRef.current?.(busy);
        }
      },
      onLandingComplete: () => {
        const busy = movementController.isMovementActive();
        if (busy !== lastReportedBusy) {
          lastReportedBusy = busy;
          onMovementBusyRef.current?.(busy);
        }
      },
    });
    localControllerRef.current = movementController;
    if (movementControllerRef) {
      movementControllerRef.current = movementController;
    }

    const avatarMap = new Map<string, AvatarVisualEntry>();

    const syncAvatars = (isInitialOrRestore: boolean) => {
      const curState = stateRef.current;
      const curPlayers = curState.players;
      const activePlayer = curPlayers[curState.turnIndex % Math.max(1, curPlayers.length)];
      const aliveIds = new Set(curPlayers.map((p) => p.id));

      // Reconcile authoritative logical positions & queued tile paths first
      movementController.syncWithMatchState(curState, isInitialOrRestore);

      for (const [pid, entry] of avatarMap.entries()) {
        if (!aliveIds.has(pid)) {
          scene.remove(entry.rig.root);
          disposeObject3D(entry.rig.root);
          avatarMap.delete(pid);
        }
      }

      curPlayers.forEach((p, idx) => {
        const avCfg = p.avatar || createDefaultAvatar(p.avatarIndex);
        const avSig = JSON.stringify(avCfg) + p.color;
        const actor = movementController.getActor(p.id);
        const isActive = activePlayer?.id === p.id;
        const rankTier: PlayerRankTier = p.rankTier || 'bronze';
        const playerNumber = idx + 1;

        let entry = avatarMap.get(p.id);
        if (!entry) {
          const rig = createHumanAvatarRig(avCfg, p.color);
          const pos = actor?.currentPos || getTileWorldTransform(p.position);
          rig.root.position.set(pos.x, TILE_TOP_Y, pos.z);
          rig.root.scale.setScalar(AVATAR_SCALE);
          const marker = createPlayerMarkerRig(playerNumber, p.name, p.color, rankTier, isActive);
          rig.root.add(marker.shadowDisc, marker.arrowGroup, marker.groundRing, marker.pulseRing, marker.labelSprite);
          scene.add(rig.root);

          entry = {
            rig,
            marker,
            avatarSig: avSig,
            playerColor: p.color,
            lastServerAnimAt: p.animUpdatedAt || 0,
            emoteAnim: null,
            emoteStartedAt: 0,
          };
          avatarMap.set(p.id, entry);
        } else {
          if (entry.avatarSig !== avSig) {
            const prevPos = entry.rig.root.position.clone();
            const prevRotY = entry.rig.root.rotation.y;
            scene.remove(entry.rig.root);
            disposeObject3D(entry.rig.root);

            const nextRig = createHumanAvatarRig(avCfg, p.color);
            nextRig.root.position.copy(prevPos);
            nextRig.root.rotation.y = prevRotY;
            nextRig.root.scale.setScalar(AVATAR_SCALE);
            const nextMarker = createPlayerMarkerRig(playerNumber, p.name, p.color, rankTier, isActive);
            nextRig.root.add(
              nextMarker.shadowDisc,
              nextMarker.arrowGroup,
              nextMarker.groundRing,
              nextMarker.pulseRing,
              nextMarker.labelSprite
            );
            scene.add(nextRig.root);
            entry.rig = nextRig;
            entry.marker = nextMarker;
            entry.avatarSig = avSig;
            entry.playerColor = p.color;
          } else {
            const nextLabelSig = `${playerNumber}_${p.name}_${p.color}_${rankTier}_${isActive ? 1 : 0}`;
            if (entry.marker.labelSig !== nextLabelSig) {
              const spriteMat = entry.marker.labelSprite.material as THREE.SpriteMaterial;
              spriteMat.map?.dispose();
              spriteMat.map = createPlayerLabelTexture(playerNumber, p.name, p.color, rankTier, isActive);
              spriteMat.needsUpdate = true;
              entry.marker.arrowMat.emissiveIntensity = isActive ? 0.72 : 0.28;
              entry.marker.pulseRing.visible = isActive;
              entry.marker.labelSig = nextLabelSig;
            }
          }

          if (p.animUpdatedAt && p.animUpdatedAt !== entry.lastServerAnimAt) {
            entry.lastServerAnimAt = p.animUpdatedAt;
            if (
              p.animState === 'purchase' ||
              p.animState === 'victory' ||
              p.animState === 'defeat' ||
              p.animState === 'greeting'
            ) {
              entry.emoteAnim = p.animState;
              entry.emoteStartedAt = Date.now();
            }
          }
        }
        entry.rig.root.visible = !p.isBankrupt;
      });
    };

    const syncBuildings = (forceThemeRefresh = false) => {
      const curState = stateRef.current;
      const selIdx = selectedRef.current;
      if (selIdx !== null && curState.tiles[selIdx]) {
        const stf = getTileWorldTransform(selIdx);
        highlightRing.position.set(stf.x, TILE_TOP_Y + 0.05, stf.z);
        highlightRing.visible = true;
      } else {
        highlightRing.visible = false;
      }

      const curFilter = mapFilterRef.current || 'all';
      const viewerId = viewerIdRef.current;

      for (const tile of curState.tiles) {
        const tm = tileMeshes.get(tile.index);
        if (!tm) continue;
        const isSel = selIdx === tile.index;
        const pStatus = getParcelOwnershipStatus(curState, tile, viewerId);
        const nextKey = `${tile.ownerId || 'none'}_${tile.developmentLevel}_${tile.marketValue}_${pStatus.status}`;
        if (tm.ownerKey !== nextKey || tm.selectedSig !== isSel) {
          const owner = tile.ownerId ? curState.players.find((p) => p.id === tile.ownerId) : null;
          if (tm.ownerKey !== nextKey) {
            const mats = tm.mesh.material as THREE.MeshStandardMaterial[];
            const oldTop = mats[2];
            const newTex = createTileLabelTexture(tile, maxAniso, pStatus, owner?.color, owner?.name);
            oldTop.map?.dispose();
            oldTop.map = newTex;
            oldTop.needsUpdate = true;

            const oldBeaconMat = tm.beaconSprite.material as THREE.SpriteMaterial;
            const newBeaconTex = createParcelBeaconTexture(tile, pStatus);
            oldBeaconMat.map?.dispose();
            oldBeaconMat.map = newBeaconTex;
            oldBeaconMat.needsUpdate = true;

            const bMat = tm.boundaryMesh.material as THREE.MeshBasicMaterial;
            bMat.color.setHex(pStatus.hexNum);
            bMat.opacity = tile.tileType === 'property' ? 0.92 : 0.42;
            tm.ownerKey = nextKey;
          }
          tm.selectedSig = isSel;
        }

        // Dynamic Map Filter + Takeover Target + Active Auction status rings
        const mats = tm.mesh.material as THREE.MeshStandardMaterial[];
        const topMat = mats[2];
        const matchesFilter = doesTileMatchMapFilter(curState, tile, curFilter, viewerId);
        if (curFilter !== 'all') {
          topMat.color.setHex(matchesFilter ? 0xffffff : 0x55647c);
        } else {
          topMat.color.setHex(0xffffff);
        }

        const ring = tileStatusRings.get(tile.index);
        if (ring) {
          const rMat = ring.material as THREE.MeshBasicMaterial;
          const isAuctionTile = pStatus.status === 'auction';
          const isTakeoverTarget = (curState.corporations || []).some(
            (c) =>
              c.tileIndex === tile.index &&
              c.ownerId !== viewerId &&
              curState.round >= c.defenseShieldUntilRound &&
              curState.round >= c.takeoverCooldownUntilRound
          );

          if (isAuctionTile) {
            rMat.color.setHex(0x38bdf8); // Blue for Active Auction
            ring.visible = true;
          } else if (curFilter !== 'all' && matchesFilter) {
            rMat.color.setHex(
              curFilter.startsWith('district:')
                ? new THREE.Color(MEGA_CITY_DISTRICTS[curFilter.slice('district:'.length) as CityDistrictId].color).getHex()
                : 0x38bdf8
            );
            ring.visible = true;
          } else if (curFilter === 'takeover_targets' && isTakeoverTarget) {
            rMat.color.setHex(0xef4444);
            ring.visible = true;
          } else {
            ring.visible = false;
          }
        }
      }

      for (const tile of curState.tiles) {
        if (tile.tileType !== 'property') continue;
        const owner = tile.ownerId ? curState.players.find((p) => p.id === tile.ownerId) : null;
        const level = owner ? Math.max(1, tile.developmentLevel) : 0;
        const prev = buildingEntries.get(tile.index);
        const distColor = DISTRICT_META[tile.district]?.color || '#3B82F6';
        const tf = getTileWorldTransform(tile.index);

        const changed =
          !prev ||
          forceThemeRefresh ||
          prev.ownerId !== (owner?.id || null) ||
          prev.level !== level ||
          prev.isMortgaged !== tile.isMortgaged ||
          prev.buildingModelId !== tile.buildingModelId;

        if (!changed) continue;

        let builtGroup: THREE.Group;
        let builtHeight = 0.4;
        let spireCrown: THREE.Object3D | null = null;
        let smokeWorldPos: THREE.Vector3 | null = null;

        if (!owner || level === 0) {
          builtGroup = createEmptyLandPlot(distColor);
        } else {
          const built = createArchitecturalPropertyModel(
            tile,
            level,
            owner.color,
            distColor,
            tile.isMortgaged,
            nightRef.current
          );
          builtGroup = built.group;
          builtHeight = built.height * BUILDING_SCALE;
          spireCrown = built.spireCrown;
          if (built.smokeOrigin) {
            const localSmoke = built.smokeOrigin
              .clone()
              .multiplyScalar(BUILDING_SCALE)
              .applyAxisAngle(new THREE.Vector3(0, 1, 0), tf.rotY);
            smokeWorldPos = new THREE.Vector3(
              tf.buildingX + localSmoke.x,
              TILE_TOP_Y + localSmoke.y,
              tf.buildingZ + localSmoke.z
            );
          }
        }

        if (!prev) {
          const wrapper = new THREE.Group();
          wrapper.position.set(tf.buildingX, TILE_TOP_Y, tf.buildingZ);
          wrapper.rotation.y = tf.rotY;
          wrapper.scale.setScalar(BUILDING_SCALE);
          wrapper.add(builtGroup);

          const shouldAnimate = !firstSync && level > 0;
          let fxGroup: THREE.Group | null = null;
          if (shouldAnimate && owner) {
            builtGroup.scale.set(0.84, 0.08, 0.84);
            fxGroup = createUpgradeBurstFX(builtHeight, owner.color);
            wrapper.add(fxGroup);
          }

          buildingsGroup.add(wrapper);
          buildingEntries.set(tile.index, {
            wrapper,
            currentMesh: builtGroup,
            outgoingMesh: null,
            fxGroup,
            ownerId: owner?.id || null,
            level,
            isMortgaged: tile.isMortgaged,
            buildingModelId: tile.buildingModelId,
            animProgress: shouldAnimate ? 0 : 1,
            isUpgrading: shouldAnimate,
            targetHeight: builtHeight,
            spireCrown,
            smokeWorldPos,
          });
        } else {
          const isArchitecturalChange =
            (level > prev.level || prev.buildingModelId !== tile.buildingModelId) && !forceThemeRefresh && Boolean(owner);
          if (prev.outgoingMesh) {
            prev.wrapper.remove(prev.outgoingMesh);
            disposeObject3D(prev.outgoingMesh);
            prev.outgoingMesh = null;
          }
          if (prev.fxGroup) {
            prev.wrapper.remove(prev.fxGroup);
            disposeObject3D(prev.fxGroup);
            prev.fxGroup = null;
          }

          if (isArchitecturalChange && owner) {
            prev.outgoingMesh = prev.currentMesh;
            builtGroup.scale.set(0.86, 0.14, 0.86);
            prev.wrapper.add(builtGroup);
            const fx = createUpgradeBurstFX(builtHeight, owner.color);
            prev.wrapper.add(fx);
            prev.currentMesh = builtGroup;
            prev.fxGroup = fx;
            prev.animProgress = 0;
            prev.isUpgrading = true;
          } else {
            prev.wrapper.remove(prev.currentMesh);
            disposeObject3D(prev.currentMesh);
            prev.wrapper.add(builtGroup);
            prev.currentMesh = builtGroup;
            prev.animProgress = 1;
            prev.isUpgrading = false;
          }

          prev.ownerId = owner?.id || null;
          prev.level = level;
          prev.isMortgaged = tile.isMortgaged;
          prev.buildingModelId = tile.buildingModelId;
          prev.targetHeight = builtHeight;
          prev.spireCrown = spireCrown;
          prev.smokeWorldPos = smokeWorldPos;
        }
      }

      syncAvatars(firstSync);
      firstSync = false;
    };

    syncBuildingsRef.current = syncBuildings;
    syncBuildings(false);

    // 7. Realistic 3D PBR Rigid-Body Dice Pair (15 Distinct Collectible Models) + Double Burst FX
    const dieSize = 2.15;
    const diceContainer = new THREE.Group();
    scene.add(diceContainer);

    const initialRoller = stateRef.current.players[stateRef.current.turnIndex];
    const initialDiceSkin: DiceSkinId =
      initialRoller && !initialRoller.isAI && initialRoller.equippedDiceId && isValidDiceId(initialRoller.equippedDiceId)
        ? initialRoller.equippedDiceId
        : equippedDiceIdRef.current || 'classic_white';

    const diceManager = new DicePhysicsManager({
      parentGroup: diceContainer,
      diceId: initialDiceSkin,
      dieSize,
      arenaHalfExtent: 6.0,
      floorY: 0.46,
      onImpact: (intensity, isDiceToDice) => {
        soundFx.diceImpact(intensity, isDiceToDice);
      },
    });
    const dicePhysics = diceManager.engine;
    diceManager.snapToFaces(stateRef.current.lastDice?.[0] || 6, stateRef.current.lastDice?.[1] || 6);

    syncDiceSkinRef.current = (nextSkin: DiceSkinId) => {
      diceManager.setDiceSkin(nextSkin);
    };

    let doubleFxGroup: THREE.Group | null = null;
    let doubleFxTimer = 0;

    triggerDoubleFxRef.current = () => {
      if (doubleFxGroup) {
        scene.remove(doubleFxGroup);
        disposeObject3D(doubleFxGroup);
      }
      doubleFxGroup = createDoubleDiceBurstFX();
      scene.add(doubleFxGroup);
      doubleFxTimer = 1.8;
    };

    triggerDiceAnimRef.current = (d1: number, d2: number) => {
      const roller = stateRef.current.players[stateRef.current.turnIndex];
      const skin: DiceSkinId =
        roller && !roller.isAI && roller.equippedDiceId && isValidDiceId(roller.equippedDiceId)
          ? roller.equippedDiceId
          : equippedDiceIdRef.current || 'classic_white';
      diceManager.setDiceSkin(skin);
      diceManager.throwDice(d1, d2);
      if (cinematicDiceRef.current && !cameraLockedRef.current) {
        cameraTargetRef.current = {
          pos: new THREE.Vector3(24, 26, 24),
          look: new THREE.Vector3(0, 1.0, 0),
          zoom: 1.56,
        };
      }
    };

    // 8. Living City System (Inner Ring Vehicles with Headlights, Light Cones, Taillights & Cabin Glow + Pedestrians)
    const carCount = isLowQuality ? 10 : 20;
    const carBodyInst = new THREE.InstancedMesh(
      new THREE.BoxGeometry(0.76, 0.28, 1.38),
      new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.22, metalness: 0.52, clearcoat: 0.85 }),
      carCount
    );
    const carCabinMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      emissive: 0xffd27d,
      emissiveIntensity: nightRef.current ? 1.25 : 0.14,
      roughness: 0.14,
      metalness: 0.72,
    });
    const carCabinInst = new THREE.InstancedMesh(
      new THREE.BoxGeometry(0.6, 0.22, 0.72),
      carCabinMat,
      carCount
    );
    const carNeonInst = new THREE.InstancedMesh(
      new THREE.BoxGeometry(0.9, 0.07, 1.5),
      boardNeonCyan,
      carCount
    );
    const innerHeadlightMat = new THREE.MeshStandardMaterial({
      color: 0xfffbeb,
      emissive: 0xfff3c4,
      emissiveIntensity: nightRef.current ? 4.6 : 1.05,
      roughness: 0.1,
    });
    const innerTaillightMat = new THREE.MeshStandardMaterial({
      color: 0xff1e42,
      emissive: 0xff1744,
      emissiveIntensity: nightRef.current ? 4.0 : 1.0,
      roughness: 0.12,
    });
    const innerHeadBeamMat = new THREE.MeshBasicMaterial({
      color: 0xfff6d6,
      transparent: true,
      opacity: nightRef.current ? 0.36 : 0.06,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const carHeadlightInst = new THREE.InstancedMesh(
      new THREE.BoxGeometry(0.66, 0.11, 0.1),
      innerHeadlightMat,
      carCount
    );
    const carTaillightInst = new THREE.InstancedMesh(
      new THREE.BoxGeometry(0.66, 0.1, 0.1),
      innerTaillightMat,
      carCount
    );
    const innerBeamGeo = new THREE.ConeGeometry(0.68, 2.5, 8, 1, true);
    innerBeamGeo.rotateX(-Math.PI / 2);
    const carBeamInst = new THREE.InstancedMesh(innerBeamGeo, innerHeadBeamMat, carCount);

    carBodyInst.frustumCulled = false;
    carCabinInst.frustumCulled = false;
    carNeonInst.frustumCulled = false;
    carHeadlightInst.frustumCulled = false;
    carTaillightInst.frustumCulled = false;
    carBeamInst.frustumCulled = false;
    const carColors = [0x1e293b, 0x0f172a, 0x334155, 0x1d4ed8, 0xcbd5e1, 0xd4af37, 0x0e7490];
    const carSeeds = Array.from({ length: carCount }, (_, i) => {
      tint.setHex(carColors[i % carColors.length]);
      carBodyInst.setColorAt(i, tint);
      return { t: i / carCount, speed: 0.014 + (i % 4) * 0.0032, lane: i % 2 === 0 ? 1 : -1 };
    });
    scene.add(
      carBodyInst,
      carCabinInst,
      carNeonInst,
      carHeadlightInst,
      carTaillightInst,
      carBeamInst
    );

    const pedCount = isLowQuality ? 10 : 26;
    const pedInst = new THREE.InstancedMesh(
      new THREE.CapsuleGeometry(0.11, 0.3, 4, 6),
      new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.58 }),
      pedCount
    );
    pedInst.frustumCulled = false;
    const pedSeeds = Array.from({ length: pedCount }, (_, i) => {
      tint.setHSL((i * 0.13) % 1, 0.65, 0.62);
      pedInst.setColorAt(i, tint);
      return {
        axis: i % 2 === 0 ? 'x' : 'z',
        offset: ((i % 3) - 1) * 0.78,
        phase: (i / pedCount) * Math.PI * 2,
        speed: 0.26 + (i % 4) * 0.06,
      };
    });
    scene.add(pedInst);

    const smokeCount = isLowQuality ? 8 : 18;
    const smokeMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.95, transparent: true, opacity: 0.48 });
    const smokeInst = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(0.28, 0), smokeMat, smokeCount);
    smokeInst.frustumCulled = false;
    scene.add(smokeInst);

    // 8b. Weather System: Instanced Atmospheric Raindrops (Zero-GC per-frame animation)
    const rainCount = isLowQuality ? 90 : 240;
    const rainMat = new THREE.MeshBasicMaterial({
      color: 0xbae6fd,
      transparent: true,
      opacity: 0.48,
      depthWrite: false,
    });
    const rainInst = new THREE.InstancedMesh(new THREE.BoxGeometry(0.055, 1.55, 0.055), rainMat, rainCount);
    rainInst.frustumCulled = false;
    rainInst.visible = weatherRef.current === 'rain';
    const rainSeeds = Array.from({ length: rainCount }, (_, i) => ({
      x: ((i * 37.3) % 136) - 68,
      y: (i * 11.7) % 34,
      z: ((i * 53.9) % 136) - 68,
      speed: 22 + (i % 5) * 4.2,
    }));
    scene.add(rainInst);

    syncEnvRef.current = (tod: EnvironmentTimeOfDay, w: EnvironmentWeather) => {
      const isNight = tod === 'night';
      const isSunset = tod === 'sunset';
      const isRain = w === 'rain';
      const isFog = w === 'fog';

      skyDome.visible = true;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.15;

      const bg = isRain
        ? isNight
          ? 0x050b16
          : isSunset
          ? 0x2d243b
          : 0x455a73
        : isFog
        ? isNight
          ? 0x0d182b
          : isSunset
          ? 0x6b475d
          : 0x9fb5c8
        : isNight
        ? 0x050e1f
        : isSunset
        ? 0x5c3658
        : 0x7cb2d8;
      const fogDensity = isFog
        ? 0.0056
        : isRain
        ? 0.0038
        : isNight
        ? 0.0023
        : isSunset
        ? 0.0024
        : 0.0018;
      scene.background = new THREE.Color(bg);
      scene.fog = new THREE.FogExp2(bg, fogDensity);

      skyDomeMat.map = isNight ? texPack.skyDomeNight : isSunset ? texPack.skyDomeSunset : texPack.skyDomeDay;
      skyDomeMat.needsUpdate = true;

      if (isSunset) {
        keyLight.position.set(84, 38, -42);
        keyLight.color.setHex(0xff9d52);
        keyLight.intensity = isRain ? 0.98 : 1.55;
        hemiLight.color.setHex(0xfdba74);
        hemiLight.groundColor.setHex(0x312442);
        hemiLight.intensity = isRain ? 0.68 : 0.88;
        warmFillLight.color.setHex(0xf472b6);
        warmFillLight.intensity = 0.56;
        rimLight.color.setHex(0x818cf8);
        rimLight.intensity = 0.65;
      } else if (isNight) {
        keyLight.position.set(68, 88, 54);
        keyLight.color.setHex(0x93c5fd);
        keyLight.intensity = isRain ? 0.42 : 0.58;
        hemiLight.color.setHex(0x38bdf8);
        hemiLight.groundColor.setHex(0x0f172a);
        hemiLight.intensity = 0.48;
        warmFillLight.color.setHex(0xf472b6);
        warmFillLight.intensity = 0.34;
        rimLight.color.setHex(0x38bdf8);
        rimLight.intensity = 0.72;
      } else {
        keyLight.position.set(68, 88, 54);
        keyLight.color.setHex(isRain ? 0xdbeafe : 0xfff2d6);
        keyLight.intensity = isRain ? 1.15 : isFog ? 1.38 : 1.78;
        hemiLight.color.setHex(isRain ? 0x94a3b8 : 0xb8e0ff);
        hemiLight.groundColor.setHex(0x3b4859);
        hemiLight.intensity = isRain ? 0.82 : 1.02;
        warmFillLight.color.setHex(0xf472b6);
        warmFillLight.intensity = isRain ? 0.24 : 0.42;
        rimLight.color.setHex(0x38bdf8);
        rimLight.intensity = 0.72;
      }

      // Wet specular inner boulevard asphalt during Rain; matte PBR 0.65 in dry weather
      innerRoadMat.roughness = isRain ? 0.22 : 0.65;
      innerRoadMat.metalness = isRain ? 0.44 : 0.0;
      innerRoadMat.needsUpdate = true;

      rainInst.visible = isRain;
      cloudMat.opacity = isFog ? 0.88 : isRain ? 0.82 : 0.72;
      cloudMat.color.setHex(isRain ? 0x64748b : isSunset ? 0xfed7aa : 0xffffff);

      centerGlassMat.map = isNight
        ? texPack.glassFacadeNight
        : isSunset
        ? texPack.glassFacadeSunset
        : texPack.glassFacadeDay;
      centerGlassMat.emissiveIntensity = isNight ? 1.02 : isSunset ? 0.48 : 0.14;
      centerGlassMat.needsUpdate = true;

      surroundingWorld.setEnvironmentMode(tod, w);

      // Sync Inner Ring Vehicle Headlights, Beams, Taillights & Interior Cabin Glow
      carCabinMat.emissiveIntensity = isNight ? 1.35 : isSunset ? 0.72 : 0.12;
      innerHeadlightMat.emissiveIntensity = isNight ? 4.8 : isSunset ? 2.9 : 1.05;
      innerTaillightMat.emissiveIntensity = isNight ? 4.2 : isSunset ? 2.5 : 1.0;
      innerHeadBeamMat.opacity = isNight ? 0.36 : isSunset ? 0.2 : 0.05;

      lampBulbMat.emissiveIntensity = isNight ? 3.8 : isSunset ? 2.4 : 1.25;
      lampBulbPinkMat.emissiveIntensity = isNight ? 3.7 : isSunset ? 2.3 : 1.2;
      obeliskBulbMat.emissiveIntensity = isNight ? 3.9 : isSunset ? 2.5 : 1.5;
      for (const pl of neonPointLights) {
        pl.light.intensity = isNight ? pl.nightInt * 1.25 : isSunset ? (pl.dayInt + pl.nightInt) * 0.65 : pl.dayInt;
      }
      for (const bn of boardNeonMats) {
        bn.mat.emissiveIntensity = isNight ? bn.nightBase : isSunset ? (bn.dayBase + bn.nightBase) * 0.62 : bn.dayBase;
      }
      syncBuildings(true);
    };
    syncEnvRef.current(timeOfDayRef.current, weatherRef.current);

    // 9. Keyboard Free Camera Controls
    // F = Focus active player | R / Home / 0 = Reset camera | WASD/Arrows = Pan | Q/E = Rotate | Z/X = Tilt | +/- = Zoom
    const pressedKeys = new Set<string>();
    const handleKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      const lower = e.key.toLowerCase();

      if (lower === 'r' || e.key === 'Home' || e.key === '0') {
        cameraTargetRef.current = {
          pos: DEFAULT_CAM_POS.clone(),
          look: DEFAULT_CAM_LOOK.clone(),
          zoom: 1.0,
        };
        return;
      }

      if (lower === 'f') {
        const active =
          stateRef.current.players[stateRef.current.turnIndex % Math.max(1, stateRef.current.players.length)];
        if (active) {
          const actor = movementController.getActor(active.id);
          const fx = actor ? actor.currentPos.x : getTileWorldTransform(active.position).x;
          const fz = actor ? actor.currentPos.z : getTileWorldTransform(active.position).z;
          cameraTargetRef.current = {
            pos: new THREE.Vector3(fx + 20, 22, fz + 20),
            look: new THREE.Vector3(fx, 1.0, fz),
            zoom: 1.42,
          };
        }
        return;
      }

      pressedKeys.add(lower);
    };
    const handleKeyUp = (e: KeyboardEvent) => {
      pressedKeys.delete(e.key.toLowerCase());
    };
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);

    // Pointer Interaction (Hover Deed Raycast + Left Single Click = Select Tile + Double Click = Focus Property)
    const raycaster = new THREE.Raycaster();
    raycaster.layers.set(1);
    const pointer = new THREE.Vector2();
    let downX = 0;
    let downY = 0;
    let downButton = 0;
    let isPointerDown = false;
    let lastClickTile = -1;
    let lastClickAt = 0;
    let lastHoverRaycast = 0;

    const handlePointerDown = (e: PointerEvent) => {
      downX = e.clientX;
      downY = e.clientY;
      downButton = e.button;
      isPointerDown = true;
    };

    const handlePointerMove = (e: PointerEvent) => {
      if (isPointerDown) {
        if (hoveredRef.current !== null) {
          hoveredRef.current = null;
          hoverRing.visible = false;
          onHoverRef.current?.(null);
        }
        return;
      }
      const now = performance.now();
      if (now - lastHoverRaycast < 38) return; // Throttled hover raycast for 60fps fluidity
      lastHoverRaycast = now;

      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(clickables, false);
      if (hits.length > 0) {
        const idx = hits[0].object.userData.tileIndex;
        if (typeof idx === 'number') {
          hoveredRef.current = idx;
          const tf = getTileWorldTransform(idx);
          hoverRing.position.set(tf.x, TILE_TOP_Y + 0.24, tf.z);
          hoverRing.visible = selectedRef.current !== idx;
          renderer.domElement.style.cursor = 'pointer';
          onHoverRef.current?.({ tileIndex: idx, clientX: e.clientX, clientY: e.clientY });
          return;
        }
      }
      if (hoveredRef.current !== null) {
        hoveredRef.current = null;
        hoverRing.visible = false;
        renderer.domElement.style.cursor = '';
        onHoverRef.current?.(null);
      }
    };

    const handlePointerLeave = () => {
      isPointerDown = false;
      if (hoveredRef.current !== null) {
        hoveredRef.current = null;
        hoverRing.visible = false;
        renderer.domElement.style.cursor = '';
        onHoverRef.current?.(null);
      }
    };

    const handlePointerUp = (e: PointerEvent) => {
      isPointerDown = false;
      if (downButton !== 0) return;
      if (Math.hypot(e.clientX - downX, e.clientY - downY) > 6) return;
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(clickables, false);
      if (hits.length > 0) {
        const idx = hits[0].object.userData.tileIndex;
        if (typeof idx === 'number') {
          const now = Date.now();
          if (
            !cameraLockedRef.current &&
            (autoFocusSelectedRef.current || (idx === lastClickTile && now - lastClickAt < 380))
          ) {
            const tf = getTileWorldTransform(idx);
            cameraTargetRef.current = {
              pos: new THREE.Vector3(tf.x + 17, 22, tf.z + 17),
              look: new THREE.Vector3(tf.x, 1.0, tf.z),
              zoom: 1.72,
            };
          }
          lastClickTile = idx;
          lastClickAt = now;
          onSelectRef.current(idx);
        }
      }
    };

    renderer.domElement.addEventListener('pointerdown', handlePointerDown);
    renderer.domElement.addEventListener('pointermove', handlePointerMove);
    renderer.domElement.addEventListener('pointerleave', handlePointerLeave);
    renderer.domElement.addEventListener('pointerup', handlePointerUp);

    const handleResize = () => {
      if (!mountRef.current) return;
      const w = mountRef.current.clientWidth;
      const h = mountRef.current.clientHeight;
      if (w < 10 || h < 10) return;
      const asp = w / h;
      frustumSize = computeBoardFitFrustum(asp);
      camera.left = (frustumSize * asp) / -2;
      camera.right = (frustumSize * asp) / 2;
      camera.top = frustumSize / 2;
      camera.bottom = frustumSize / -2;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', handleResize);
    const resizeObserver = new ResizeObserver(() => handleResize());
    resizeObserver.observe(container);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    const _v = new THREE.Vector3();
    const _fwd = new THREE.Vector3();
    const _right = new THREE.Vector3();
    const _sph = new THREE.Spherical();
    const _offset = new THREE.Vector3();
    const _carDummy = new THREE.Object3D();
    const _pedDummy = new THREE.Object3D();
    const _smokeDummy = new THREE.Object3D();
    const _cloudDummy = new THREE.Object3D();
    const _treeDummy = new THREE.Object3D();
    const _rainDummy = new THREE.Object3D();
    const clock = new THREE.Clock();
    let frameId = 0;
    let disposed = false;
    let isTabHidden = document.hidden;

    const handleVisibilityChange = () => {
      isTabHidden = document.hidden;
      if (!isTabHidden) {
        clock.getDelta(); // Reset delta cleanly on tab resume
      }
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);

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
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 75);
        }
      };
      frameId = window.setTimeout(poll, 5);
    };

    let lastRenderAt = 0;
    let treeSwayAccum = 0;

    const tick = () => {
      if (disposed) return;

      // Pause/throttle background animations & GPU work cleanly when browser tab is inactive or board is hidden
      if (isTabHidden || contextLost || pausedRef.current) {
        clock.getDelta();
        frameId = window.setTimeout(tick, 180);
        return;
      }

      const fpsCap = settingsRef.current?.fpsLimit || 60;
      const minFrameMs = 1000 / Math.max(30, fpsCap);
      const nowMs = performance.now();
      if (!isSoftwareGl && nowMs - lastRenderAt < minFrameMs * 0.88) {
        frameId = requestAnimationFrame(tick);
        return;
      }
      lastRenderAt = nowMs;

      const animAllowed = settingsRef.current?.animationsEnabled !== false && !settingsRef.current?.reducedMotion;
      const dt = Math.min(clock.getDelta(), 0.1);
      const elapsed = clock.getElapsedTime();

      // 0. Continuous Keyboard Free Camera Movement
      if (!cameraLockedRef.current && pressedKeys.size > 0) {
        const panSpeed = (26 * dt) / Math.max(0.5, camera.zoom);
        camera.getWorldDirection(_fwd);
        _fwd.y = 0;
        if (_fwd.lengthSq() > 0.0001) _fwd.normalize();
        _right.crossVectors(_fwd, camera.up).normalize();

        let moved = false;
        if (pressedKeys.has('w') || pressedKeys.has('arrowup')) {
          camera.position.addScaledVector(_fwd, panSpeed);
          controls.target.addScaledVector(_fwd, panSpeed);
          moved = true;
        }
        if (pressedKeys.has('s') || pressedKeys.has('arrowdown')) {
          camera.position.addScaledVector(_fwd, -panSpeed);
          controls.target.addScaledVector(_fwd, -panSpeed);
          moved = true;
        }
        if (pressedKeys.has('a') || pressedKeys.has('arrowleft')) {
          camera.position.addScaledVector(_right, -panSpeed);
          controls.target.addScaledVector(_right, -panSpeed);
          moved = true;
        }
        if (pressedKeys.has('d') || pressedKeys.has('arrowright')) {
          camera.position.addScaledVector(_right, panSpeed);
          controls.target.addScaledVector(_right, panSpeed);
          moved = true;
        }

        if (pressedKeys.has('q') || pressedKeys.has('e') || pressedKeys.has('z') || pressedKeys.has('x')) {
          _offset.copy(camera.position).sub(controls.target);
          _sph.setFromVector3(_offset);
          if (pressedKeys.has('q')) _sph.theta += 1.65 * dt;
          if (pressedKeys.has('e')) _sph.theta -= 1.65 * dt;
          if (pressedKeys.has('z')) _sph.phi = THREE.MathUtils.clamp(_sph.phi - 1.05 * dt, 0.28, 1.42);
          if (pressedKeys.has('x')) _sph.phi = THREE.MathUtils.clamp(_sph.phi + 1.05 * dt, 0.28, 1.42);
          _offset.setFromSpherical(_sph);
          camera.position.copy(controls.target).add(_offset);
          moved = true;
        }

        if (pressedKeys.has('=') || pressedKeys.has('+')) {
          camera.zoom = THREE.MathUtils.clamp(camera.zoom * (1 + 1.4 * dt), controls.minZoom, controls.maxZoom);
          camera.updateProjectionMatrix();
          moved = true;
        }
        if (pressedKeys.has('-') || pressedKeys.has('_')) {
          camera.zoom = THREE.MathUtils.clamp(camera.zoom * (1 - 1.4 * dt), controls.minZoom, controls.maxZoom);
          camera.updateProjectionMatrix();
          moved = true;
        }

        if (moved) {
          cameraTargetRef.current = null;
        }
      }

      // A. Animate 3D Property Development Transitions & Collect Factory Smoke Chimneys
      const smokeSources: THREE.Vector3[] = [];
      for (const [, entry] of buildingEntries.entries()) {
        if (entry.smokeWorldPos) smokeSources.push(entry.smokeWorldPos);

        if (entry.spireCrown && animAllowed) {
          entry.spireCrown.rotation.y += dt * 1.15;
          entry.spireCrown.position.y = entry.targetHeight / BUILDING_SCALE - 1.0 + Math.sin(elapsed * 2.4) * 0.08;
        }

        if (!entry.isUpgrading) continue;
        entry.animProgress = Math.min(1, entry.animProgress + dt * 0.85);
        const t = entry.animProgress;
        const springY = Math.max(0.06, easeOutBack(t));
        const smoothXZ = 0.86 + 0.14 * (1 - Math.pow(1 - t, 3));

        entry.currentMesh.scale.set(smoothXZ, springY, smoothXZ);
        entry.currentMesh.rotation.y = (1 - Math.min(1, t * 1.4)) * 0.22;

        if (entry.outgoingMesh) {
          const outT = Math.min(1, t * 2.4);
          const s = Math.max(0.01, 1 - outT);
          entry.outgoingMesh.scale.set(s, s, s);
          if (outT >= 1) {
            entry.wrapper.remove(entry.outgoingMesh);
            disposeObject3D(entry.outgoingMesh);
            entry.outgoingMesh = null;
          }
        }

        if (entry.fxGroup) {
          const fade = Math.max(0, 1 - Math.pow(t, 1.8));
          entry.fxGroup.children.forEach((child) => {
            if (child.name === 'fx_ring') {
              const m = child as THREE.Mesh;
              m.position.y = 0.25 + t * (entry.targetHeight + 0.7);
              const rs = 1 + t * 0.75;
              m.scale.set(rs, rs, 1);
              (m.material as THREE.MeshBasicMaterial).opacity = fade * 0.9;
            } else if (child.name === 'fx_beam') {
              const m = child as THREE.Mesh;
              (m.material as THREE.MeshBasicMaterial).opacity = fade * 0.34;
            } else if (child.name === 'fx_crane') {
              const jib = child.getObjectByName('fx_crane_jib');
              if (jib) jib.rotation.y += dt * 2.4;
              child.traverse((o) => {
                const m = o as THREE.Mesh;
                if (m.material && !Array.isArray(m.material) && 'opacity' in m.material) {
                  (m.material as THREE.MeshStandardMaterial).opacity = fade * 0.95;
                }
              });
            } else if (child.name === 'fx_spark') {
              const m = child as THREE.Mesh;
              const ud = m.userData as { angle: number; rad: number; speed: number; baseY: number };
              const a = ud.angle + t * 2.5;
              const r = ud.rad + t * 0.38;
              m.position.set(
                Math.cos(a) * r,
                ud.baseY + t * (entry.targetHeight + 1.2) * ud.speed * 0.55,
                Math.sin(a) * r
              );
              m.rotation.y += dt * 5;
              (m.material as THREE.MeshBasicMaterial).opacity = fade;
            }
          });
          if (t >= 1) {
            entry.wrapper.remove(entry.fxGroup);
            disposeObject3D(entry.fxGroup);
            entry.fxGroup = null;
          }
        }

        if (t >= 1) {
          entry.currentMesh.scale.set(1, 1, 1);
          entry.currentMesh.rotation.y = 0;
          entry.isUpgrading = false;
        }
      }

      // B. Authoritative CharacterMovementController Step + Visual Rig Sync
      movementController.step(dt);

      const nowEpoch = Date.now();
      const curState = stateRef.current;
      const activePlayer = curState.players[curState.turnIndex % Math.max(1, curState.players.length)];
      const labelZoomComp = THREE.MathUtils.clamp(1 / Math.max(0.52, camera.zoom), 0.55, 1.85);

      for (const [pid, av] of avatarMap.entries()) {
        const actor = movementController.getActor(pid);
        if (!actor) continue;
        const isActive = activePlayer?.id === pid;

        // Apply exact ground-aligned world position directly from authoritative controller
        av.rig.root.position.set(actor.currentPos.x, TILE_TOP_Y, actor.currentPos.z);

        const angleDiff = Math.atan2(
          Math.sin(actor.facingY - av.rig.root.rotation.y),
          Math.cos(actor.facingY - av.rig.root.rotation.y)
        );
        av.rig.root.rotation.y += angleDiff * Math.min(1, dt * 12);

        // Auto-follow active walking player smoothly without mutating world coordinates
        if (
          isActive &&
          actor.state === 'MOVING' &&
          autoFollowRef.current &&
          !cameraLockedRef.current &&
          !dicePhysics.active
        ) {
          const followDelta = _v.set(actor.currentPos.x - controls.target.x, 0, actor.currentPos.z - controls.target.z);
          const lerpAmt = Math.min(1, dt * 3.8);
          controls.target.addScaledVector(followDelta, lerpAmt);
          camera.position.addScaledVector(followDelta, lerpAmt);
        }

        // Animate floating 3D location arrow & ground ring
        const bob = animAllowed
          ? Math.sin(elapsed * (isActive ? 4.4 : 2.6) + actor.logicalTile) * (isActive ? 0.16 : 0.09)
          : 0;
        av.marker.arrowGroup.position.y = 2.66 + bob;
        if (animAllowed) av.marker.arrowGroup.rotation.y += dt * (isActive ? 2.2 : 0.9);
        if (isActive) {
          const pulse = 1 + Math.sin(elapsed * 5.2) * 0.16;
          av.marker.pulseRing.scale.set(pulse, pulse, 1);
          (av.marker.pulseRing.material as THREE.MeshBasicMaterial).opacity = 0.55 + Math.sin(elapsed * 5.2) * 0.25;
        }
        av.marker.labelSprite.scale.set(3.05 * labelZoomComp, 0.86 * labelZoomComp, 1);

        // Determine active animation clip (walk/run/landing from controller, or short purchase/victory emote when idle)
        let activeAnim = actor.animState;
        let animAge = (nowEpoch - actor.animStartedAt) / 1000;
        if (actor.state === 'IDLE' && av.emoteAnim) {
          const emoteAge = (nowEpoch - av.emoteStartedAt) / 1000;
          if (emoteAge < 2.2) {
            activeAnim = av.emoteAnim;
            animAge = emoteAge;
          } else {
            av.emoteAnim = null;
          }
        }
        if (animAllowed) {
          updateAvatarRigAnimation(av.rig, activeAnim, dt, elapsed, animAge);
        }
      }

      // C. Realistic 3D PBR Rigid-Body Dice Simulation + Animated Aura FX
      diceManager.update(dt, elapsed);

      if (doubleFxGroup && doubleFxTimer > 0) {
        doubleFxTimer = Math.max(0, doubleFxTimer - dt);
        const t = 1 - doubleFxTimer / 1.8;
        const fade = Math.max(0, 1 - Math.pow(t, 1.6));
        doubleFxGroup.children.forEach((child) => {
          if (child.name === 'dbl_ring1') {
            const m = child as THREE.Mesh;
            const s = 1 + t * 2.1;
            m.scale.set(s, s, 1);
            (m.material as THREE.MeshBasicMaterial).opacity = fade * 0.9;
          } else if (child.name === 'dbl_ring2') {
            const m = child as THREE.Mesh;
            const s = 1 + t * 1.45;
            m.scale.set(s, s, 1);
            m.position.y = 0.65 + t * 2.4;
            (m.material as THREE.MeshBasicMaterial).opacity = fade * 0.8;
          } else if (child.name === 'dbl_spark') {
            const m = child as THREE.Mesh;
            const ud = m.userData as { a: number; speed: number };
            const ang = ud.a + t * 3.2;
            const rad = 1.5 + t * 3.6;
            m.position.set(Math.cos(ang) * rad, 0.85 + t * 3.6 * ud.speed * 0.55, Math.sin(ang) * rad);
            m.rotation.y += dt * 6;
            (m.material as THREE.MeshBasicMaterial).opacity = fade;
          }
        });
        if (doubleFxTimer <= 0) {
          scene.remove(doubleFxGroup);
          disposeObject3D(doubleFxGroup);
          doubleFxGroup = null;
        }
      }

      if (activeEventSign && animAllowed) {
        activeEventSign.position.y = TILE_TOP_Y + 0.08 + Math.sin(elapsed * 3.2) * 0.14;
      }

      if (animAllowed) {
        // D. Living City Vehicles with Headlights, Projected Beams, Red Taillights & Interior Cabin Glow
        for (let i = 0; i < carSeeds.length; i++) {
          const c = carSeeds[i];
          c.t = (c.t + dt * c.speed) % 1;
          const p = c.t * 4;
          const side = Math.floor(p);
          const u = p - side;
          const r = roadR + c.lane * 0.54;
          let cx = 0;
          let cz = 0;
          let rot = 0;
          if (side === 0) {
            cx = r - u * r * 2;
            cz = r;
            rot = -Math.PI / 2;
          } else if (side === 1) {
            cx = -r;
            cz = r - u * r * 2;
            rot = Math.PI;
          } else if (side === 2) {
            cx = -r + u * r * 2;
            cz = -r;
            rot = Math.PI / 2;
          } else {
            cx = r;
            cz = -r + u * r * 2;
            rot = 0;
          }
          const fwdX = Math.sin(rot);
          const fwdZ = Math.cos(rot);

          _carDummy.position.set(cx, 0.39, cz);
          _carDummy.rotation.set(0, rot, 0);
          _carDummy.scale.set(1, 1, 1);
          _carDummy.updateMatrix();
          carBodyInst.setMatrixAt(i, _carDummy.matrix);

          _carDummy.position.set(cx, 0.62, cz);
          _carDummy.updateMatrix();
          carCabinInst.setMatrixAt(i, _carDummy.matrix);

          _carDummy.position.set(cx, 0.25, cz);
          _carDummy.updateMatrix();
          carNeonInst.setMatrixAt(i, _carDummy.matrix);

          // Front Warm-White Headlights
          _carDummy.position.set(cx + fwdX * 0.72, 0.42, cz + fwdZ * 0.72);
          _carDummy.updateMatrix();
          carHeadlightInst.setMatrixAt(i, _carDummy.matrix);

          // Rear Red Taillights
          _carDummy.position.set(cx - fwdX * 0.72, 0.42, cz - fwdZ * 0.72);
          _carDummy.updateMatrix();
          carTaillightInst.setMatrixAt(i, _carDummy.matrix);

          // Translucent Projected Headlight Cone on the Asphalt
          _carDummy.position.set(cx + fwdX * 1.9, 0.4, cz + fwdZ * 1.9);
          _carDummy.scale.set(1, 0.34, 1);
          _carDummy.updateMatrix();
          carBeamInst.setMatrixAt(i, _carDummy.matrix);
        }
        carBodyInst.instanceMatrix.needsUpdate = true;
        carCabinInst.instanceMatrix.needsUpdate = true;
        carNeonInst.instanceMatrix.needsUpdate = true;
        carHeadlightInst.instanceMatrix.needsUpdate = true;
        carTaillightInst.instanceMatrix.needsUpdate = true;
        carBeamInst.instanceMatrix.needsUpdate = true;

        // E. Living City Pedestrians (skip matrix math when LOD hidden)
        if (pedInst.visible) {
          const walkLimit = innerSpan / 2 - 2.0;
          for (let i = 0; i < pedSeeds.length; i++) {
            const p = pedSeeds[i];
            const posVal = Math.sin(elapsed * p.speed + p.phase) * walkLimit;
            const bob = Math.abs(Math.sin(elapsed * 8 + i)) * 0.05;
            if (p.axis === 'x') {
              _pedDummy.position.set(posVal, 0.42 + bob, p.offset);
            } else {
              _pedDummy.position.set(p.offset, 0.42 + bob, posVal);
            }
            _pedDummy.scale.set(1, 1, 1);
            _pedDummy.updateMatrix();
            pedInst.setMatrixAt(i, _pedDummy.matrix);
          }
          pedInst.instanceMatrix.needsUpdate = true;
        }

        // F. Factory Smoke Puffs (skip GPU upload when no active smoke sources or LOD hidden)
        if (smokeInst.visible && smokeSources.length > 0) {
          for (let i = 0; i < smokeCount; i++) {
            const src = smokeSources[i % smokeSources.length];
            const life = (elapsed * 0.45 + i * 0.21) % 1;
            const sc = 0.5 + life * 1.55;
            _smokeDummy.position.set(src.x + life * 0.65, src.y + life * 2.6, src.z - life * 0.48);
            _smokeDummy.scale.set(sc, sc, sc);
            _smokeDummy.updateMatrix();
            smokeInst.setMatrixAt(i, _smokeDummy.matrix);
          }
          smokeInst.instanceMatrix.needsUpdate = true;
        } else if (smokeSources.length === 0) {
          smokeInst.visible = false;
        }

        // G. Gentle Tree Canopy Wind Sway (throttled ~20Hz)
        treeSwayAccum += dt;
        if (treeSwayAccum > 0.05) {
          treeSwayAccum = 0;
          for (let i = 0; i < treeSeeds.length; i++) {
            const tr = treeSeeds[i];
            const sway = Math.sin(elapsed * 1.6 + tr.phase) * 0.07;
            _treeDummy.position.set(tr.x + sway * 0.4, 0.3 + 1.18 * tr.sc, tr.z);
            _treeDummy.rotation.set(sway, tr.phase, sway * 0.6);
            _treeDummy.scale.set(tr.sc * 0.92, tr.sc * 0.92, tr.sc * 0.92);
            _treeDummy.updateMatrix();
            canopyInst.setMatrixAt(i, _treeDummy.matrix);
          }
          canopyInst.instanceMatrix.needsUpdate = true;
        }

        // H. Clouds, Pond Fountain, Ferris Wheel, Canal Ships, Aircraft, Corner Crests & Living Neon Shimmer
        for (let i = 0; i < cloudSeeds.length; i++) {
          const cl = cloudSeeds[i];
          cl.x += dt * cl.speed;
          if (cl.x > 74) cl.x = -74;
          _cloudDummy.position.set(cl.x, cl.y, cl.z);
          _cloudDummy.scale.set(cl.scale * 1.8, cl.scale * 0.65, cl.scale);
          _cloudDummy.updateMatrix();
          cloudInst.setMatrixAt(i, _cloudDummy.matrix);
        }
        cloudInst.instanceMatrix.needsUpdate = true;

        const curTod = timeOfDayRef.current;
        const isNightNow = curTod === 'night';
        const isSunsetNow = curTod === 'sunset';
        for (let i = 0; i < boardNeonMats.length; i++) {
          const bn = boardNeonMats[i];
          const base = isNightNow ? bn.nightBase : isSunsetNow ? (bn.dayBase + bn.nightBase) * 0.62 : bn.dayBase;
          bn.mat.emissiveIntensity = base + Math.sin(elapsed * 2.2 + bn.phase) * (isNightNow ? 0.42 : 0.18);
        }

        // Animated Street Lights vivid neon illumination shimmer
        const lampBaseCyan = isNightNow ? 3.8 : isSunsetNow ? 2.4 : 1.15;
        const lampBasePurple = isNightNow ? 3.7 : isSunsetNow ? 2.3 : 1.1;
        lampBulbMat.emissiveIntensity = lampBaseCyan + Math.sin(elapsed * 2.6) * 0.32;
        lampBulbPinkMat.emissiveIntensity = lampBasePurple + Math.cos(elapsed * 2.6) * 0.32;

        // Animated Exterior Glass Elevators on Central Corporate Skyscrapers
        for (let i = 0; i < centralElevators.length; i++) {
          const el = centralElevators[i];
          const raw = (Math.sin(elapsed * el.speed + el.phase) + 1) * 0.5;
          // Smoothstep floor dwell at bottom lobby & penthouse sky-lobby
          const eased = raw * raw * (3 - 2 * raw);
          el.mesh.position.y = el.minY + (el.maxY - el.minY) * eased;
        }

        // Central Financial District Scrolling LED Market Ticker (~8Hz)
        centerTickerAccum += dt;
        if (centerTickerAccum >= 0.125) {
          centerTickerScroll += centerTickerAccum * 58;
          centerTickerAccum = 0;
          drawCentralTicker(centerTickerScroll);
        }

        // Animated Falling Rain Weather System (InstancedMesh, Zero GC)
        if (rainInst.visible) {
          for (let i = 0; i < rainSeeds.length; i++) {
            const r = rainSeeds[i];
            r.y -= dt * r.speed;
            r.x -= dt * 2.4;
            if (r.y < 0) {
              r.y = 32 + (i % 5) * 1.4;
              r.x = ((i * 37.3 + elapsed * 7) % 136) - 68;
            }
            _rainDummy.position.set(r.x, r.y, r.z);
            _rainDummy.rotation.set(0, 0, 0.12);
            _rainDummy.scale.set(1, 1, 1);
            _rainDummy.updateMatrix();
            rainInst.setMatrixAt(i, _rainDummy.matrix);
          }
          rainInst.instanceMatrix.needsUpdate = true;
        }

        fountainJet.scale.set(1 + Math.sin(elapsed * 5) * 0.08, 0.92 + Math.sin(elapsed * 4.2) * 0.14, 1 + Math.sin(elapsed * 5) * 0.08);
        surroundingWorld.update(dt, elapsed);
        ferrisWheel.rotation.z += dt * 0.24;
        cruiseShip.position.y = -1.36 + Math.sin(elapsed * 1.4) * 0.1;
        cargoShip.position.y = -1.36 + Math.cos(elapsed * 1.2) * 0.09;

        // Blinking Red Aviation Obstruction Beacons on Central Skyscraper Spires
        const centralAvPulse = Math.sin(elapsed * 4.2 + 0.8) > 0.15 ? 4.5 : 0.35;
        centralBeaconMat.emissiveIntensity = isNightNow
          ? centralAvPulse
          : isSunsetNow
          ? centralAvPulse * 0.78
          : centralAvPulse * 0.45;

        // Multi-Aircraft Commercial & Executive Sky Fleet Flying Across the Metropolis
        aircraftFleet.update(dt, elapsed, isNightNow, isSunsetNow);

        for (let i = 0; i < cornerCrests.length; i++) {
          cornerCrests[i].rotation.y += dt * 1.3;
        }
      }

      // Smooth Damped Selection, Hover & Property Inspection Mode Parcel Elevation + Overhead Beacons
      const selTileNow = selectedRef.current;
      const hovTileNow = hoveredRef.current;
      const isInspectNow = inspectionModeRef.current;
      const showZoomBeacons = isInspectNow || camera.zoom >= 1.52;
      const beaconScale = THREE.MathUtils.clamp(1 / Math.max(0.7, camera.zoom), 0.52, 1.35);
      for (const [tIdx, tm] of tileMeshes.entries()) {
        const targetElev =
          tIdx === selTileNow ? 0.38 : tIdx === hovTileNow ? 0.18 : isInspectNow ? 0.1 : 0;
        if (Math.abs(tm.elevOffset - targetElev) > 0.001) {
          tm.elevOffset = THREE.MathUtils.damp(tm.elevOffset, targetElev, 11, dt);
          tm.mesh.position.y = TILE_CENTER_Y + tm.elevOffset;
          tm.boundaryMesh.position.y = TILE_TOP_Y + 0.03 + tm.elevOffset;
          const bEntry = buildingEntries.get(tIdx);
          if (bEntry) bEntry.wrapper.position.y = TILE_TOP_Y + tm.elevOffset;
        }
        const bMat = tm.boundaryMesh.material as THREE.MeshBasicMaterial;
        bMat.opacity = isInspectNow || tIdx === selTileNow || tIdx === hovTileNow ? 1.0 : 0.86;

        const showThisBeacon = showZoomBeacons || tIdx === selTileNow || tIdx === hovTileNow;
        tm.beaconSprite.visible = showThisBeacon;
        if (showThisBeacon) {
          tm.beaconSprite.position.y = TILE_TOP_Y + 2.35 + tm.elevOffset;
          tm.beaconSprite.scale.set(4.5 * beaconScale, 1.8 * beaconScale, 1);
        }
      }

      if (highlightRing.visible && selTileNow !== null) {
        const tmSel = tileMeshes.get(selTileNow);
        const pulse = 1 + Math.sin(elapsed * 4.5) * 0.055;
        highlightRing.scale.set(pulse, pulse, 1);
        highlightRing.position.y = TILE_TOP_Y + 0.08 + (tmSel?.elevOffset || 0);
      }
      if (hoverRing.visible && hovTileNow !== null) {
        const tmHov = tileMeshes.get(hovTileNow);
        hoverRing.position.y = TILE_TOP_Y + 0.07 + (tmHov?.elevOffset || 0);
      }

      // Smooth Exponential-Damped Camera Transition
      if (cameraTargetRef.current) {
        const dampAlpha = 1 - Math.exp(-5.4 * dt);
        camera.position.lerp(cameraTargetRef.current.pos, dampAlpha);
        controls.target.lerp(cameraTargetRef.current.look, dampAlpha);
        let zoomDone = true;
        if (typeof cameraTargetRef.current.zoom === 'number') {
          camera.zoom = THREE.MathUtils.lerp(camera.zoom, cameraTargetRef.current.zoom, dampAlpha);
          camera.updateProjectionMatrix();
          zoomDone = Math.abs(camera.zoom - cameraTargetRef.current.zoom) < 0.015;
        }
        if (
          camera.position.distanceTo(cameraTargetRef.current.pos) < 0.14 &&
          controls.target.distanceTo(cameraTargetRef.current.look) < 0.14 &&
          zoomDone
        ) {
          cameraTargetRef.current = null;
        }
      }

      // Distance-based LOD optimization: hide ultra-fine pedestrians, bollards & smoke when zoomed far out
      const showMicroDetail = camera.zoom >= 0.85;
      pedInst.visible = showMicroDetail;
      smokeInst.visible = showMicroDetail;
      bollardInst.visible = camera.zoom >= 1.05;

      // Enforce Tight Board-Focused Camera Pan Boundaries & keep camera.position synced to prevent angle drift
      const prevTargetX = controls.target.x;
      const prevTargetY = controls.target.y;
      const prevTargetZ = controls.target.z;
      controls.target.x = THREE.MathUtils.clamp(controls.target.x, -36, 36);
      controls.target.z = THREE.MathUtils.clamp(controls.target.z, -36, 36);
      controls.target.y = THREE.MathUtils.clamp(controls.target.y, -1, 10);
      const dxClamp = controls.target.x - prevTargetX;
      const dyClamp = controls.target.y - prevTargetY;
      const dzClamp = controls.target.z - prevTargetZ;
      if (dxClamp !== 0 || dyClamp !== 0 || dzClamp !== 0) {
        camera.position.x += dxClamp;
        camera.position.y += dyClamp;
        camera.position.z += dzClamp;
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
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('resize', handleResize);
      resizeObserver.disconnect();
      centerTickerTex.dispose();
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      renderer.domElement.removeEventListener('contextmenu', preventContextMenu);
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', handleContextRestored);
      renderer.domElement.removeEventListener('pointerdown', handlePointerDown);
      renderer.domElement.removeEventListener('pointermove', handlePointerMove);
      renderer.domElement.removeEventListener('pointerleave', handlePointerLeave);
      renderer.domElement.removeEventListener('pointerup', handlePointerUp);
      if (movementControllerRef) {
        movementControllerRef.current = null;
      }
      localControllerRef.current = null;
      diceManager.dispose();
      controls.dispose();
      envTex.dispose();
      disposeObject3D(scene);
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [settings?.graphics, settings?.resolutionScale]);

  return <div ref={mountRef} className="w-full h-full cursor-grab active:cursor-grabbing select-none" />;
};

export const IsometricBoard3D = React.memo(IsometricBoard3DInner);
