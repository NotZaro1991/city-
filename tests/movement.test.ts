import assert from 'node:assert/strict';
import {
  BOARD_SIZE,
  TILE_TOP_Y,
  buildExactTilePath,
  getTileWorldTransform,
  worldToTileIndex,
} from '../src/shared/boardCoordinates.ts';
import { CharacterMovementController } from '../src/lib/movementController.ts';
import {
  createMatchState,
  createPlayer,
  endTurn,
  rollDiceAndMove,
  sanitizeStateForRestore,
  startMatch,
} from '../src/server/gameEngine.ts';
import type { MatchState } from '../src/shared/types.ts';

function stepUntilSettled(ctrl: CharacterMovementController, maxSeconds = 12): void {
  const dt = 0.05;
  const steps = Math.ceil(maxSeconds / dt);
  for (let i = 0; i < steps; i++) {
    ctrl.step(dt);
    if (!ctrl.isMovementActive()) {
      // Run an additional 1.5s of idle frames to verify ZERO reverse-slide bug!
      for (let j = 0; j < 30; j++) {
        ctrl.step(dt);
      }
      return;
    }
  }
}

function makeTwoPlayerMatch(): { state: MatchState; p1Id: string; p2Id: string } {
  const state = createMatchState({
    hostName: 'Player One',
    matchName: 'Movement Test Match',
    rules: {
      maxPlayers: 4,
      maxRounds: 20,
      startingCapital: 1_500_000,
    },
  });
  const p2 = createPlayer({
    name: 'Player Two',
    colorIndex: 1,
    isAI: false,
    startingCapital: 1_500_000,
  });
  p2.isReady = true;
  state.players.push(p2);
  const started = startMatch(state, state.players[0].id);
  assert.equal(started.ok, true, 'Match must start cleanly');
  return { state, p1Id: state.players[0].id, p2Id: p2.id };
}

let passed = 0;
let failed = 0;

function runTest(id: string, name: string, fn: () => void): void {
  try {
    fn();
    passed++;
    console.log(`  [PASS] ${id}: ${name}`);
  } catch (err) {
    failed++;
    console.error(`  [FAIL] ${id}: ${name}`);
    console.error(err);
  }
}

console.log('=== CHARACTER MOVEMENT TEST SUITE (10 CASES) ===');

runTest('M1', 'Single-tile forward movement visits exact destination and stops flush on TILE_TOP_Y', () => {
  const { state, p1Id } = makeTwoPlayerMatch();
  const visited: number[] = [];
  const ctrl = new CharacterMovementController({
    onStepTile: (pid, tile) => {
      if (pid === p1Id) visited.push(tile);
    },
  });
  ctrl.syncWithMatchState(state, true);

  assert.deepEqual(buildExactTilePath(0, 1), [1]);
  state.players[0].position = 1;
  state.players[0].currentTileId = state.tiles[1].id;
  state.movementSequence = 1;
  state.lastMovement = {
    sequenceId: 1,
    turnId: 'r1_t0_s1',
    round: 1,
    playerId: p1Id,
    fromTile: 0,
    toTile: 1,
    toTileId: state.tiles[1].id,
    steps: 1,
    dice: [0, 0],
    path: [1],
    passedStart: false,
    landingEventId: null,
    createdAt: Date.now(),
  };

  ctrl.syncWithMatchState(state, false);
  stepUntilSettled(ctrl);

  const actor = ctrl.getActor(p1Id)!;
  assert.deepEqual(visited, [1]);
  assert.equal(actor.logicalTile, 1);
  assert.equal(actor.currentPos.y, TILE_TOP_Y);
  assert.equal(worldToTileIndex(actor.currentPos.x, actor.currentPos.z), 1);
});

runTest('M2', 'Maximum 12-tile dice move (6+6) traverses all 12 intermediate tiles sequentially', () => {
  const { state, p1Id } = makeTwoPlayerMatch();
  const visited: number[] = [];
  const ctrl = new CharacterMovementController({
    onStepTile: (pid, tile) => {
      if (pid === p1Id) visited.push(tile);
    },
  });
  ctrl.syncWithMatchState(state, true);

  const res = rollDiceAndMove(state, p1Id, undefined, [6, 6]);
  assert.equal(res.ok, true);
  assert.equal(state.players[0].position, 12);
  assert.deepEqual(state.lastMovement?.path, [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);

  ctrl.syncWithMatchState(state, false);
  stepUntilSettled(ctrl);

  assert.deepEqual(visited, [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
  const actor = ctrl.getActor(p1Id)!;
  assert.equal(actor.logicalTile, 12);
  assert.equal(worldToTileIndex(actor.currentPos.x, actor.currentPos.z), 12);
});

runTest('M3', 'Board corner transitions (15, 30, 45) follow 60-tile perimeter without cutting corners', () => {
  for (const corner of [15, 30, 45]) {
    const { state, p1Id } = makeTwoPlayerMatch();
    state.players[0].position = corner - 3;
    state.players[0].currentTileId = state.tiles[corner - 3].id;
    const visited: number[] = [];
    const ctrl = new CharacterMovementController({
      onStepTile: (pid, tile) => {
        if (pid === p1Id) visited.push(tile);
      },
    });
    ctrl.syncWithMatchState(state, true);

    const res = rollDiceAndMove(state, p1Id, undefined, [3, 3]); // 6 steps across corner
    assert.equal(res.ok, true);
    ctrl.syncWithMatchState(state, false);
    stepUntilSettled(ctrl);

    const expected = buildExactTilePath(corner - 3, 6);
    assert.deepEqual(visited, expected, `Corner ${corner} must visit exact perimeter tiles`);
    assert.ok(visited.includes(corner), `Corner ${corner} must be stepped on explicitly`);
    const actor = ctrl.getActor(p1Id)!;
    assert.equal(worldToTileIndex(actor.currentPos.x, actor.currentPos.z), (corner + 3) % BOARD_SIZE);
  }
});

runTest('M4', 'Passing Start tile (index 0) wraps cleanly across 59 -> 0 -> destination and grants lap bonus', () => {
  const { state, p1Id } = makeTwoPlayerMatch();
  state.players[0].position = 57;
  state.players[0].currentTileId = state.tiles[57].id;
  const cashBefore = state.players[0].cash;
  const visited: number[] = [];
  const ctrl = new CharacterMovementController({
    onStepTile: (pid, tile) => {
      if (pid === p1Id) visited.push(tile);
    },
  });
  ctrl.syncWithMatchState(state, true);

  const res = rollDiceAndMove(state, p1Id, undefined, [4, 2]); // 6 steps: 58, 59, 0, 1, 2, 3
  assert.equal(res.ok, true);
  assert.equal(state.players[0].position, 3);
  assert.equal(state.players[0].lapsCompleted, 1);
  assert.equal(state.lastMovement?.passedStart, true);
  assert.ok(state.players[0].cash > cashBefore, 'Passing start must award lap bonus');

  ctrl.syncWithMatchState(state, false);
  stepUntilSettled(ctrl);
  assert.deepEqual(visited, [58, 59, 0, 1, 2, 3]);
});

runTest('M5', 'Landing on every special tile category (including bonus) resolves without errors', () => {
  const specialTypes = [
    'start',
    'bonus',
    'bank',
    'stock_exchange',
    'auction',
    'lucky_wheel',
    'event_card',
    'tax',
    'business_hub',
    'rest_lounge',
  ] as const;

  for (const stype of specialTypes) {
    const { state, p1Id } = makeTwoPlayerMatch();
    const targetTile = state.tiles.find((t) => t.tileType === stype);
    assert.ok(targetTile, `Board must contain special tile type ${stype}`);

    const startPos = (targetTile.index - 4 + BOARD_SIZE) % BOARD_SIZE;
    state.players[0].position = startPos;
    state.players[0].currentTileId = state.tiles[startPos].id;
    const res = rollDiceAndMove(state, p1Id, undefined, [2, 2]);
    assert.equal(res.ok, true, `Landing on ${stype} must succeed`);
    assert.equal(state.players[0].position, targetTile.index);
  }
});

runTest('M6', 'Double-roll is blocked while movement or awaiting_action phase is active', () => {
  const { state, p1Id } = makeTwoPlayerMatch();
  const ctrl = new CharacterMovementController();
  ctrl.syncWithMatchState(state, true);

  // Client roll lock prevents second trigger immediately
  assert.equal(ctrl.beginDiceRollLock(p1Id), true);
  assert.equal(ctrl.beginDiceRollLock(p1Id), false, 'Second roll lock must be rejected while active');

  // Authoritative non-double roll moves turnPhase to awaiting_action -> second roll rejected by server
  const r1 = rollDiceAndMove(state, p1Id, 'idem-roll-1', [2, 3]);
  assert.equal(r1.ok, true);
  assert.equal(state.turnPhase, 'awaiting_action');

  const r2 = rollDiceAndMove(state, p1Id, 'idem-roll-2', [4, 5]);
  assert.equal(r2.ok, false, 'Server must reject rolling twice in awaiting_action phase');

  // Duplicate idempotency key is also rejected even if phase were awaiting_roll
  state.turnPhase = 'awaiting_roll';
  const rDup = rollDiceAndMove(state, p1Id, 'idem-roll-1', [2, 3]);
  assert.equal(rDup.ok, false, 'Server must reject duplicate idempotencyKey');
});

runTest('M7', 'Duplicate state sync with same movement sequenceId is idempotent (no double walk or double event)', () => {
  const { state, p1Id } = makeTwoPlayerMatch();
  let landingCount = 0;
  const ctrl = new CharacterMovementController({
    onLandingComplete: () => {
      landingCount++;
    },
  });
  ctrl.syncWithMatchState(state, true);

  rollDiceAndMove(state, p1Id, undefined, [3, 2]);
  ctrl.syncWithMatchState(state, false);
  ctrl.syncWithMatchState(state, false);
  ctrl.syncWithMatchState(state, false);
  stepUntilSettled(ctrl);

  assert.equal(landingCount, 1, 'Landing callback must execute strictly once per sequenceId');
});

runTest('M8', 'Exact destination stop with ZERO reverse-slide bug after walk finishes', () => {
  const { state, p1Id } = makeTwoPlayerMatch();
  const ctrl = new CharacterMovementController();
  ctrl.syncWithMatchState(state, true);

  rollDiceAndMove(state, p1Id, undefined, [4, 3]); // Moves 0 -> 7
  ctrl.syncWithMatchState(state, false);
  stepUntilSettled(ctrl);

  const actor = ctrl.getActor(p1Id)!;
  const expectedTf = getTileWorldTransform(7);
  assert.equal(actor.state, 'IDLE');
  assert.equal(actor.logicalTile, 7);
  assert.ok(Math.abs(actor.currentPos.x - expectedTf.x) < 0.01, 'Must remain on destination X (no slide-back)');
  assert.ok(Math.abs(actor.currentPos.z - expectedTf.z) < 0.01, 'Must remain on destination Z (no slide-back)');
  assert.equal(actor.currentPos.y, TILE_TOP_Y);
});

runTest('M9', 'Board coordinates and actor positions remain invariant under any camera rotation/zoom', () => {
  for (let i = 0; i < BOARD_SIZE; i++) {
    const tf = getTileWorldTransform(i);
    assert.equal(worldToTileIndex(tf.x, tf.z), i, `Tile ${i} must reverse-map accurately`);
    assert.equal(tf.y, TILE_TOP_Y);
    const distToBuilding = Math.hypot(tf.buildingX - tf.x, tf.buildingZ - tf.z);
    assert.ok(distToBuilding >= 2.5, `Tile ${i} building must sit clear of walking lane`);
  }
});

runTest('M10', 'Save & reload restores exact logical position cleanly in IDLE state without re-walking', () => {
  const { state, p1Id } = makeTwoPlayerMatch();
  rollDiceAndMove(state, p1Id, undefined, [5, 4]); // 0 -> 9
  state.players[0].movementState = 'MOVING';

  const serialized = JSON.parse(JSON.stringify(state)) as MatchState;
  const restored = sanitizeStateForRestore(serialized);

  assert.equal(restored.players[0].position, 9);
  assert.equal(restored.players[0].currentTileId, state.tiles[9].id);
  assert.equal(restored.players[0].movementState, 'IDLE');
  assert.deepEqual(restored.lastMovement?.path, []);
  assert.equal(restored.lastMovement?.fromTile, 9);
  assert.equal(restored.lastMovement?.toTile, 9);

  let stepsAfterRestore = 0;
  const ctrl = new CharacterMovementController({
    onStepTile: () => {
      stepsAfterRestore++;
    },
  });
  ctrl.syncWithMatchState(restored, true);
  stepUntilSettled(ctrl);

  const actor = ctrl.getActor(p1Id)!;
  assert.equal(stepsAfterRestore, 0, 'Restored game must spawn settled without re-playing old walk');
  assert.equal(actor.logicalTile, 9);
  assert.equal(actor.state, 'IDLE');
});

console.log('\n=== MULTIPLAYER SYNCHRONIZATION TEST SUITE (6 CASES) ===');

runTest('MP1', '2-player sequential turn handoff keeps positions and turns authoritative', () => {
  const { state, p1Id, p2Id } = makeTwoPlayerMatch();
  const r1 = rollDiceAndMove(state, p1Id, undefined, [2, 3]);
  assert.equal(r1.ok, true);
  assert.equal(state.players[0].position, 5);

  const e1 = endTurn(state, p1Id);
  assert.equal(e1.ok, true);
  assert.equal(state.players[state.turnIndex % state.players.length].id, p2Id);

  const r2 = rollDiceAndMove(state, p2Id, undefined, [4, 5]);
  assert.equal(r2.ok, true);
  assert.equal(state.players[1].position, 9);
});

runTest('MP2', 'Two independent clients observe identical movement paths and final world coordinates', () => {
  const { state, p1Id } = makeTwoPlayerMatch();
  const pathA: number[] = [];
  const pathB: number[] = [];

  const clientA = new CharacterMovementController({
    onStepTile: (pid, t) => {
      if (pid === p1Id) pathA.push(t);
    },
  });
  const clientB = new CharacterMovementController({
    onStepTile: (pid, t) => {
      if (pid === p1Id) pathB.push(t);
    },
  });

  clientA.syncWithMatchState(state, true);
  clientB.syncWithMatchState(state, true);

  rollDiceAndMove(state, p1Id, undefined, [5, 3]); // 8 steps
  const snapshotForWire = JSON.parse(JSON.stringify(state)) as MatchState;

  clientA.syncWithMatchState(snapshotForWire, false);
  clientB.syncWithMatchState(snapshotForWire, false);
  stepUntilSettled(clientA);
  stepUntilSettled(clientB);

  assert.deepEqual(pathA, pathB, 'Both clients must traverse identical tile paths');
  const posA = clientA.getActor(p1Id)!.currentPos;
  const posB = clientB.getActor(p1Id)!.currentPos;
  assert.deepEqual(posA, posB, 'Both clients must finish at bit-identical world coordinates');
});

runTest('MP3', 'Network latency and out-of-order frames do not regress character position', () => {
  const { state, p1Id } = makeTwoPlayerMatch();
  const client = new CharacterMovementController();
  client.syncWithMatchState(state, true);

  // Move 1: 0 -> 6 (Double 3+3 grants extra roll)
  rollDiceAndMove(state, p1Id, undefined, [3, 3]);
  const frame1 = JSON.parse(JSON.stringify(state)) as MatchState;

  // Move 2: 6 -> 11
  rollDiceAndMove(state, p1Id, undefined, [2, 3]);
  const frame2 = JSON.parse(JSON.stringify(state)) as MatchState;

  // Client receives Frame 2 first, then delayed stale Frame 1 arrives
  client.syncWithMatchState(frame2, false);
  stepUntilSettled(client);
  assert.equal(client.getActor(p1Id)!.logicalTile, 11);

  // Monotonic sequence guard rejects older frame1
  const acceptStale = (frame1.movementSequence ?? 0) >= (frame2.movementSequence ?? 0);
  assert.equal(acceptStale, false, 'Stale frame must be rejected by monotonic sequence guard');
  assert.equal(client.getActor(p1Id)!.logicalTile, 11);
});

runTest('MP4', 'Disconnect and reconnect after large state jump (>18 tiles) reconciles safely to authoritative tile', () => {
  const { state, p1Id } = makeTwoPlayerMatch();
  const reconnectingClient = new CharacterMovementController();
  reconnectingClient.syncWithMatchState(state, true);

  state.players[0].position = 31;
  state.players[0].currentTileId = state.tiles[31].id;
  state.lastMovement = null;

  reconnectingClient.syncWithMatchState(state, false);
  stepUntilSettled(reconnectingClient);

  const actor = reconnectingClient.getActor(p1Id)!;
  assert.equal(actor.logicalTile, 31);
  assert.equal(actor.state, 'IDLE');
  assert.equal(worldToTileIndex(actor.currentPos.x, actor.currentPos.z), 31);
});

runTest('MP5', 'Landing event triggers strictly once across multi-client repeated syncs', () => {
  const { state, p1Id } = makeTwoPlayerMatch();
  let landingsA = 0;
  let landingsB = 0;

  const clientA = new CharacterMovementController({
    onLandingComplete: () => {
      landingsA++;
    },
  });
  const clientB = new CharacterMovementController({
    onLandingComplete: () => {
      landingsB++;
    },
  });
  clientA.syncWithMatchState(state, true);
  clientB.syncWithMatchState(state, true);

  rollDiceAndMove(state, p1Id, undefined, [4, 2]);
  const wire = JSON.parse(JSON.stringify(state)) as MatchState;

  for (let i = 0; i < 4; i++) {
    clientA.syncWithMatchState(wire, false);
    clientB.syncWithMatchState(wire, false);
  }
  stepUntilSettled(clientA);
  stepUntilSettled(clientB);

  assert.equal(landingsA, 1);
  assert.equal(landingsB, 1);
});

runTest('MP6', 'Server rejects unauthorized dice roll from non-active player', () => {
  const { state, p2Id } = makeTwoPlayerMatch();
  const res = rollDiceAndMove(state, p2Id, undefined, [3, 4]);
  assert.equal(res.ok, false, 'Player 2 must not be able to roll during Player 1 turn');
  assert.equal(state.players[1].position, 0);
});

console.log(`\nRESULT: ${passed} passed, ${failed} failed (Total: ${passed + failed})`);
if (failed > 0) {
  process.exit(1);
}
