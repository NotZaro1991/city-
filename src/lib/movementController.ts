import {
  BOARD_SIZE,
  buildExactTilePath,
  forwardTileDistance,
  getAvatarTileSlotPosition,
  getDirectionYaw,
  getTileWorldTransform,
  normalizeTileIndex,
  TILE_TOP_Y,
} from '../shared/boardCoordinates.ts';
import type { AvatarAnimState, MatchState, MovementControllerState, MovementRecord } from '../shared/types.ts';

export interface ControlledActorState {
  playerId: string;
  state: MovementControllerState;
  logicalTile: number;
  activeSequenceId: number;
  lastCompletedSequenceId: number;
  waypoints: number[]; // Ordered remaining intermediate tiles -> final destination
  currentPos: { x: number; y: number; z: number };
  restPos: { x: number; y: number; z: number }; // Exact settled position on logicalTile
  facingY: number;
  animState: AvatarAnimState;
  animStartedAt: number;
  landingTimerSec: number;
  diceDelaySec: number; // Wait briefly for 3D dice toss before starting walk
  moveSpeed: number;
  errorCount: number;
}

export interface MovementControllerHooks {
  onStepTile?: (playerId: string, tileIndex: number) => void;
  onLandingComplete?: (playerId: string, tileIndex: number, sequenceId: number) => void;
  onStateChange?: (playerId: string, state: MovementControllerState) => void;
}

/**
 * Centralized Character Movement Controller.
 *
 * Guarantees:
 * - Explicit state machine: IDLE -> ROLLING_DICE -> MOVEMENT_QUEUED -> MOVING -> LANDING -> LANDING_EVENT -> TURN_COMPLETED -> IDLE (plus ERROR_RECOVERY)
 * - Only one movement command executes at a time per actor; new authoritative moves queue cleanly without overwriting or teleporting
 * - Characters walk sequentially through every single intermediate tile center (zero diagonal shortcuts through buildings)
 * - Exact destination stop & ground alignment (y = TILE_TOP_Y)
 * - Landing callback fires strictly once per authoritative sequenceId
 * - Camera rotation/zoom never mutates logical tile coordinates or actor positions
 */
export class CharacterMovementController {
  private actors = new Map<string, ControlledActorState>();
  private processedSequences = new Set<number>();
  private landingEmittedSequences = new Set<number>();
  private pendingRollLockPlayerId: string | null = null;
  private pendingRollLockedAt = 0;
  private hooks: MovementControllerHooks;

  constructor(hooks: MovementControllerHooks = {}) {
    this.hooks = hooks;
  }

  reset(): void {
    this.actors.clear();
    this.processedSequences.clear();
    this.landingEmittedSequences.clear();
    this.pendingRollLockPlayerId = null;
    this.pendingRollLockedAt = 0;
  }

  /** Lock local player roll button immediately upon sending game:roll until server state & walk complete */
  beginDiceRollLock(playerId: string): boolean {
    if (this.isMovementActive(playerId)) return false;
    this.pendingRollLockPlayerId = playerId;
    this.pendingRollLockedAt = Date.now();
    const actor = this.actors.get(playerId);
    if (actor && (actor.state === 'IDLE' || actor.state === 'TURN_COMPLETED')) {
      this.transition(actor, 'ROLLING_DICE');
      actor.animState = 'dice_roll';
      actor.animStartedAt = Date.now();
    }
    return true;
  }

  /** Release pending roll lock if server rejected the roll command */
  abortDiceRollLock(playerId?: string): void {
    if (!playerId || this.pendingRollLockPlayerId === playerId) {
      this.pendingRollLockPlayerId = null;
      this.pendingRollLockedAt = 0;
    }
    if (playerId) {
      const actor = this.actors.get(playerId);
      if (actor && actor.state === 'ROLLING_DICE') {
        this.transition(actor, 'IDLE');
        actor.animState = 'idle';
      }
    }
  }

  /** Returns true if the given player (or any player when omitted) is currently rolling or walking */
  isMovementActive(playerId?: string): boolean {
    // Auto-expire stuck roll lock after 4.5s (network drop recovery)
    if (this.pendingRollLockPlayerId && Date.now() - this.pendingRollLockedAt > 4500) {
      this.pendingRollLockPlayerId = null;
    }
    if (playerId) {
      if (this.pendingRollLockPlayerId === playerId) return true;
      const actor = this.actors.get(playerId);
      if (!actor) return false;
      return (
        actor.state === 'ROLLING_DICE' ||
        actor.state === 'MOVEMENT_QUEUED' ||
        actor.state === 'MOVING' ||
        actor.state === 'LANDING'
      );
    }
    if (this.pendingRollLockPlayerId) return true;
    for (const actor of this.actors.values()) {
      if (
        actor.state === 'ROLLING_DICE' ||
        actor.state === 'MOVEMENT_QUEUED' ||
        actor.state === 'MOVING' ||
        actor.state === 'LANDING'
      ) {
        return true;
      }
    }
    return false;
  }

  getActor(playerId: string): ControlledActorState | undefined {
    return this.actors.get(playerId);
  }

  getAllActors(): IterableIterator<ControlledActorState> {
    return this.actors.values();
  }

  /**
   * Reconciles all actors with authoritative server MatchState.
   * Handles initial spawn, save/load exact placement, new authoritative MovementRecord,
   * and disconnect/reconnect recovery without ever sliding back to an old tile.
   */
  syncWithMatchState(state: MatchState, isInitialOrRestore = false): void {
    const boardSize = state.rules.boardSize || BOARD_SIZE;
    const aliveIds = new Set(state.players.map((p) => p.id));

    // Remove departed players
    for (const pid of this.actors.keys()) {
      if (!aliveIds.has(pid)) {
        this.actors.delete(pid);
      }
    }

    // Compute tile occupancy for tidy non-overlapping standing positions
    const occupancy = new Map<number, string[]>();
    for (const p of state.players) {
      if (p.isBankrupt) continue;
      const pos = normalizeTileIndex(p.position, boardSize);
      const arr = occupancy.get(pos) || [];
      arr.push(p.id);
      occupancy.set(pos, arr);
    }

    const lastMove = state.lastMovement || null;

    for (const p of state.players) {
      const targetTile = normalizeTileIndex(p.position, boardSize);
      const crowd = occupancy.get(targetTile) || [p.id];
      const slotIdx = Math.max(0, crowd.indexOf(p.id));
      const settledPos = getAvatarTileSlotPosition(targetTile, slotIdx, crowd.length);
      const tf = getTileWorldTransform(targetTile);

      let actor = this.actors.get(p.id);

      if (!actor || isInitialOrRestore) {
        // Snap cleanly to authoritative settled tile on initial mount or Save/Load restore
        actor = {
          playerId: p.id,
          state: 'IDLE',
          logicalTile: targetTile,
          activeSequenceId: lastMove?.playerId === p.id ? lastMove.sequenceId : 0,
          lastCompletedSequenceId: lastMove?.playerId === p.id ? lastMove.sequenceId : 0,
          waypoints: [],
          currentPos: { ...settledPos },
          restPos: { ...settledPos },
          facingY: tf.rotY + Math.PI,
          animState: 'idle',
          animStartedAt: Date.now(),
          landingTimerSec: 0,
          diceDelaySec: 0,
          moveSpeed: 9.8,
          errorCount: 0,
        };
        if (lastMove) {
          this.processedSequences.add(lastMove.sequenceId);
          this.landingEmittedSequences.add(lastMove.sequenceId);
        }
        this.actors.set(p.id, actor);
        continue;
      }

      // CRITICAL BUG FIX: Always keep restPos synchronized with the player's latest authoritative destination!
      actor.restPos = { ...settledPos };

      // Check if an authoritative new MovementRecord arrived for this player
      if (
        lastMove &&
        lastMove.playerId === p.id &&
        lastMove.sequenceId > 0 &&
        !this.processedSequences.has(lastMove.sequenceId)
      ) {
        this.enqueueAuthoritativeMove(actor, lastMove, boardSize);
      } else if (actor.logicalTile !== targetTile) {
        // Fallback reconciliation (e.g. reconnect after missed frames or legacy snapshot without lastMovement)
        const dist = forwardTileDistance(actor.logicalTile, targetTile, boardSize);
        if (dist > 0 && dist <= 18) {
          const path = buildExactTilePath(actor.logicalTile, dist, boardSize);
          actor.waypoints = [...actor.waypoints, ...path];
          actor.logicalTile = targetTile;
          actor.moveSpeed = path.length >= 9 ? 13.4 : 10.4;
          actor.diceDelaySec = 0;
          this.transition(actor, 'MOVEMENT_QUEUED');
        } else {
          // Large desync (>18 tiles after long disconnect): safe instant reconciliation to authoritative tile
          actor.waypoints = [];
          actor.logicalTile = targetTile;
          actor.currentPos = { ...settledPos };
          actor.facingY = tf.rotY + Math.PI;
          actor.animState = 'idle';
          this.transition(actor, 'ERROR_RECOVERY');
          this.transition(actor, 'IDLE');
        }
      }
    }
  }

  private enqueueAuthoritativeMove(
    actor: ControlledActorState,
    move: MovementRecord,
    boardSize: number
  ): void {
    // Validate dice and path integrity
    const validDice =
      Array.isArray(move.dice) &&
      move.dice.length === 2 &&
      move.dice[0] >= 1 &&
      move.dice[0] <= 6 &&
      move.dice[1] >= 1 &&
      move.dice[1] <= 6;

    const expectedSteps = validDice ? move.dice[0] + move.dice[1] : move.steps;
    const validatedPath =
      Array.isArray(move.path) && move.path.length === expectedSteps
        ? move.path.map((idx) => normalizeTileIndex(idx, boardSize))
        : buildExactTilePath(move.fromTile, expectedSteps, boardSize);

    this.processedSequences.add(move.sequenceId);
    if (this.pendingRollLockPlayerId === actor.playerId) {
      this.pendingRollLockPlayerId = null;
    }

    // If actor is still finishing an earlier walk, append seamlessly instead of overwriting/teleporting!
    if (actor.waypoints.length > 0) {
      const tailTile = actor.waypoints[actor.waypoints.length - 1];
      if (tailTile !== normalizeTileIndex(move.fromTile, boardSize)) {
        const bridgeDist = forwardTileDistance(tailTile, move.fromTile, boardSize);
        if (bridgeDist > 0 && bridgeDist <= 12) {
          actor.waypoints.push(...buildExactTilePath(tailTile, bridgeDist, boardSize));
        }
      }
      actor.waypoints.push(...validatedPath);
    } else {
      actor.waypoints = [...validatedPath];
      // Brief pause while the 3D dice bounce before stepping off
      actor.diceDelaySec = 0.28;
    }

    actor.logicalTile = normalizeTileIndex(move.toTile, boardSize);
    actor.activeSequenceId = move.sequenceId;
    actor.moveSpeed = validatedPath.length >= 9 ? 13.8 : 10.6;
    actor.animStartedAt = Date.now();
    this.transition(actor, 'MOVEMENT_QUEUED');
  }

  /**
   * Advances all actors by frame delta `dt` seconds.
   * Pure world-space math — zero dependency on Three.js camera transform.
   */
  step(dt: number): void {
    const safeDt = Math.max(0, Math.min(dt, 0.1));
    const now = Date.now();

    for (const actor of this.actors.values()) {
      // 1. Queued movement waiting for brief dice bounce
      if (actor.state === 'MOVEMENT_QUEUED') {
        if (actor.diceDelaySec > 0) {
          actor.diceDelaySec = Math.max(0, actor.diceDelaySec - safeDt);
          actor.animState = 'dice_roll';
          continue;
        }
        if (actor.waypoints.length > 0) {
          this.transition(actor, 'MOVING');
          actor.animState = actor.waypoints.length >= 9 ? 'run' : 'move';
          actor.animStartedAt = now;
        } else {
          this.transition(actor, 'IDLE');
          actor.animState = 'idle';
        }
      }

      // 2. Step-by-step tile traversal along exact tile centers
      if (actor.state === 'MOVING') {
        if (actor.waypoints.length === 0) {
          this.enterLanding(actor, now);
          continue;
        }

        const isFinalWaypoint = actor.waypoints.length === 1;
        const nextTile = actor.waypoints[0];
        const nextWorld = isFinalWaypoint ? actor.restPos : getTileWorldTransform(nextTile);

        const dx = nextWorld.x - actor.currentPos.x;
        const dz = nextWorld.z - actor.currentPos.z;
        const dist = Math.hypot(dx, dz);

        if (dist > 0.03) {
          actor.facingY = getDirectionYaw(actor.currentPos.x, actor.currentPos.z, nextWorld.x, nextWorld.z, actor.facingY);
          const stepDist = Math.min(dist, safeDt * actor.moveSpeed);
          actor.currentPos.x += (dx / dist) * stepDist;
          actor.currentPos.z += (dz / dist) * stepDist;
          actor.currentPos.y = TILE_TOP_Y;
          actor.animState = actor.waypoints.length >= 8 ? 'run' : 'move';
        } else {
          // Arrived cleanly at intermediate or final tile center
          actor.currentPos.x = nextWorld.x;
          actor.currentPos.y = TILE_TOP_Y;
          actor.currentPos.z = nextWorld.z;
          actor.waypoints.shift();
          this.hooks.onStepTile?.(actor.playerId, nextTile);

          if (actor.waypoints.length === 0) {
            this.enterLanding(actor, now);
          }
        }
        continue;
      }

      // 3. Landing settle -> trigger landing event strictly once -> return to IDLE
      if (actor.state === 'LANDING') {
        actor.landingTimerSec -= safeDt;
        actor.currentPos.y = TILE_TOP_Y;
        if (actor.landingTimerSec <= 0) {
          this.transition(actor, 'LANDING_EVENT');
          if (actor.activeSequenceId > 0 && !this.landingEmittedSequences.has(actor.activeSequenceId)) {
            this.landingEmittedSequences.add(actor.activeSequenceId);
            actor.lastCompletedSequenceId = actor.activeSequenceId;
            this.hooks.onLandingComplete?.(actor.playerId, actor.logicalTile, actor.activeSequenceId);
          }
          this.transition(actor, 'TURN_COMPLETED');
          this.transition(actor, 'IDLE');
          actor.animState = 'idle';
          actor.animStartedAt = now;
        }
        continue;
      }

      // 4. IDLE / TURN_COMPLETED: gently settle to crowd slot position on the SAME tile (never another tile!)
      const dx = actor.restPos.x - actor.currentPos.x;
      const dz = actor.restPos.z - actor.currentPos.z;
      const dist = Math.hypot(dx, dz);
      if (dist > 0.005) {
        const blend = Math.min(1, safeDt * 10);
        actor.currentPos.x += dx * blend;
        actor.currentPos.z += dz * blend;
      } else {
        actor.currentPos.x = actor.restPos.x;
        actor.currentPos.z = actor.restPos.z;
      }
      actor.currentPos.y = TILE_TOP_Y;

      // Return temporary emote animations back to idle cleanly
      if (actor.animState !== 'idle') {
        const ageSec = (now - actor.animStartedAt) / 1000;
        if (ageSec > 2.2 && actor.state === 'IDLE') {
          actor.animState = 'idle';
        }
      }
    }
  }

  /** Force-complete any active animation cleanly (e.g., on error recovery or instant test settle) */
  forceSettleAll(): void {
    const now = Date.now();
    for (const actor of this.actors.values()) {
      actor.waypoints = [];
      actor.currentPos = { ...actor.restPos, y: TILE_TOP_Y };
      if (actor.activeSequenceId > 0 && !this.landingEmittedSequences.has(actor.activeSequenceId)) {
        this.landingEmittedSequences.add(actor.activeSequenceId);
        actor.lastCompletedSequenceId = actor.activeSequenceId;
        this.hooks.onLandingComplete?.(actor.playerId, actor.logicalTile, actor.activeSequenceId);
      }
      this.transition(actor, 'IDLE');
      actor.animState = 'idle';
      actor.animStartedAt = now;
    }
    this.pendingRollLockPlayerId = null;
  }

  private enterLanding(actor: ControlledActorState, now: number): void {
    actor.currentPos = { ...actor.restPos, y: TILE_TOP_Y };
    const tf = getTileWorldTransform(actor.logicalTile);
    actor.facingY = tf.rotY + Math.PI; // Face inward toward board/property
    actor.animState = 'landing';
    actor.animStartedAt = now;
    actor.landingTimerSec = 0.38;
    this.transition(actor, 'LANDING');
  }

  private transition(actor: ControlledActorState, next: MovementControllerState): void {
    if (actor.state === next) return;
    actor.state = next;
    this.hooks.onStateChange?.(actor.playerId, next);
  }
}
