/**
 * Authoritative 60-Tile Grand Metropolitan Board Coordinate & Path System
 * for BUSINESS TYCOON ONLINE.
 *
 * Strictly separates logical board indices (0..59, 15 tiles per side, corners at 0, 15, 30, 45)
 * from visual 3D world coordinates. Camera transformations (pan, zoom, tilt, 360° orbit)
 * NEVER modify these coordinates.
 */

export const BOARD_SIZE = 60;
export const TILES_PER_SIDE = 15;
export const CORNER_INDICES = [0, 15, 30, 45] as const;

// Grand Architectural 60-tile scale: 5.4 world units per tile (81.0 x 81.0 tile perimeter, 90.0 x 90.0 board deck)
export const TILE_STEP = 5.4;
export const HALF_SPAN = (TILES_PER_SIDE / 2) * TILE_STEP; // 40.5
export const TILE_THICKNESS = 0.42;
export const TILE_CENTER_Y = 0.16;
export const TILE_TOP_Y = TILE_CENTER_Y + TILE_THICKNESS / 2; // 0.37 exact ground flush surface
export const BUILDING_INWARD_OFFSET = 4.95; // Generous setback along inner grand boulevard for landmark buildings

export interface TileLogicalCoord {
  tileIndex: number;
  side: 0 | 1 | 2 | 3; // 0=South (E->W), 1=West (S->N), 2=North (W->E), 3=East (N->S)
  offset: number; // 0..14 along side
  gridX: number; // Logical integer 0..15
  gridZ: number; // Logical integer 0..15
  isCorner: boolean;
}

export interface TileWorldTransform extends TileLogicalCoord {
  x: number;
  y: number;
  z: number;
  inwardX: number;
  inwardZ: number;
  outwardX: number;
  outwardZ: number;
  rotY: number;
  buildingX: number;
  buildingZ: number;
}

export function normalizeTileIndex(index: number, boardSize = BOARD_SIZE): number {
  const safeSize = Math.max(4, Math.floor(boardSize));
  const intIdx = Math.trunc(Number.isFinite(index) ? index : 0);
  return ((intIdx % safeSize) + safeSize) % safeSize;
}

export function getTileLogicalCoords(index: number): TileLogicalCoord {
  const tileIndex = normalizeTileIndex(index, BOARD_SIZE);
  const side = Math.floor(tileIndex / TILES_PER_SIDE) as 0 | 1 | 2 | 3;
  const offset = tileIndex % TILES_PER_SIDE;
  const isCorner = offset === 0;

  if (side === 0) {
    return { tileIndex, side, offset, gridX: TILES_PER_SIDE - offset, gridZ: TILES_PER_SIDE, isCorner };
  }
  if (side === 1) {
    return { tileIndex, side, offset, gridX: 0, gridZ: TILES_PER_SIDE - offset, isCorner };
  }
  if (side === 2) {
    return { tileIndex, side, offset, gridX: offset, gridZ: 0, isCorner };
  }
  return { tileIndex, side, offset, gridX: TILES_PER_SIDE, gridZ: offset, isCorner };
}

export function getTileWorldTransform(index: number): TileWorldTransform {
  const logical = getTileLogicalCoords(index);
  const { side, offset } = logical;

  let x = 0;
  let z = 0;
  let inwardX = 0;
  let inwardZ = 0;
  let rotY = 0;

  if (side === 0) {
    x = HALF_SPAN - offset * TILE_STEP;
    z = HALF_SPAN;
    inwardX = 0;
    inwardZ = -1;
    rotY = 0;
  } else if (side === 1) {
    x = -HALF_SPAN;
    z = HALF_SPAN - offset * TILE_STEP;
    inwardX = 1;
    inwardZ = 0;
    rotY = Math.PI / 2;
  } else if (side === 2) {
    x = -HALF_SPAN + offset * TILE_STEP;
    z = -HALF_SPAN;
    inwardX = 0;
    inwardZ = 1;
    rotY = Math.PI;
  } else {
    x = HALF_SPAN;
    z = -HALF_SPAN + offset * TILE_STEP;
    inwardX = -1;
    inwardZ = 0;
    rotY = -Math.PI / 2;
  }

  return {
    ...logical,
    x,
    y: TILE_TOP_Y,
    z,
    inwardX,
    inwardZ,
    outwardX: -inwardX,
    outwardZ: -inwardZ,
    rotY,
    buildingX: x + inwardX * BUILDING_INWARD_OFFSET,
    buildingZ: z + inwardZ * BUILDING_INWARD_OFFSET,
  };
}

/**
 * Reliable world-to-tile reverse lookup (camera-independent).
 * Finds the nearest logical board tile (0..59) to any world (x, z) point.
 */
export function worldToTileIndex(x: number, z: number): number {
  let bestIndex = 0;
  let bestDistSq = Infinity;
  for (let i = 0; i < BOARD_SIZE; i++) {
    const tf = getTileWorldTransform(i);
    const dx = x - tf.x;
    const dz = z - tf.z;
    const d2 = dx * dx + dz * dz;
    if (d2 < bestDistSq) {
      bestDistSq = d2;
      bestIndex = i;
    }
  }
  return bestIndex;
}

/**
 * Computes the exact step-by-step intermediate tile sequence from fromTile for `steps` forward moves.
 * Preserves every single intermediate tile around all 4 corners (0, 15, 30, 45) and across Start (0).
 */
export function buildExactTilePath(fromTile: number, steps: number, boardSize = BOARD_SIZE): number[] {
  const safeSteps = Math.max(0, Math.min(boardSize * 2, Math.trunc(steps)));
  const start = normalizeTileIndex(fromTile, boardSize);
  const path: number[] = [];
  for (let s = 1; s <= safeSteps; s++) {
    path.push((start + s) % boardSize);
  }
  return path;
}

/**
 * Computes forward tile distance from `fromTile` to `toTile` along the clockwise 60-tile path.
 */
export function forwardTileDistance(fromTile: number, toTile: number, boardSize = BOARD_SIZE): number {
  const a = normalizeTileIndex(fromTile, boardSize);
  const b = normalizeTileIndex(toTile, boardSize);
  return (b - a + boardSize) % boardSize;
}

/**
 * Returns the exact standing position on a tile:
 * - Centered cleanly on the tile when alone
 * - Arranged in a tight ring inside the tile boundaries when multiple players share a tile
 *   (radius <= 0.78 keeps everyone comfortably inside TILE_STEP=3.45 and clear of buildings)
 */
export function getAvatarTileSlotPosition(
  tileIndex: number,
  slotIndex: number,
  crowdSize: number
): { x: number; y: number; z: number } {
  const tf = getTileWorldTransform(tileIndex);
  if (crowdSize <= 1) {
    return { x: tf.x, y: TILE_TOP_Y, z: tf.z };
  }
  const safeIdx = Math.max(0, slotIndex);
  const angle = (safeIdx / crowdSize) * Math.PI * 2 + Math.PI / 4;
  const radius = Math.min(1.26, 0.68 + crowdSize * 0.07);
  return {
    x: tf.x + Math.cos(angle) * radius,
    y: TILE_TOP_Y,
    z: tf.z + Math.sin(angle) * radius,
  };
}

/**
 * Returns the exact heading yaw in radians (Three.js +Z forward convention) from A to B.
 */
export function getDirectionYaw(fromX: number, fromZ: number, toX: number, toZ: number, fallbackYaw = 0): number {
  const dx = toX - fromX;
  const dz = toZ - fromZ;
  if (dx * dx + dz * dz < 1e-6) return fallbackYaw;
  return Math.atan2(dx, dz);
}
