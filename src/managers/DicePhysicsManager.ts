import type * as THREE from 'three';
import { createDiceModel3D, type Dice3DHandle } from '../lib/diceModels3D';
import { DicePhysicsEngine3D } from '../lib/dicePhysics3D';
import { DICE_BY_ID, type DiceSkinId } from '../shared/neonCatalog';

// ==========================================
// 7. DicePhysicsManager — Coordinates 3D PBR Dice Models + Physics Engine + Audio
// ==========================================
export class DicePhysicsManager {
  public engine: DicePhysicsEngine3D;
  public handle1: Dice3DHandle;
  public handle2: Dice3DHandle;
  public activeDiceId: DiceSkinId;
  private parentGroup: THREE.Object3D;
  private dieSize: number;

  constructor(params: {
    parentGroup: THREE.Object3D;
    diceId: DiceSkinId;
    dieSize?: number;
    arenaHalfExtent?: number;
    floorY?: number;
    onImpact?: (intensity: number, isDiceToDice: boolean, soundProfile: string) => void;
  }) {
    this.parentGroup = params.parentGroup;
    this.activeDiceId = params.diceId;
    this.dieSize = params.dieSize ?? 1.48;

    this.handle1 = createDiceModel3D(params.diceId, this.dieSize);
    this.handle2 = createDiceModel3D(params.diceId, this.dieSize);
    this.parentGroup.add(this.handle1.group);
    this.parentGroup.add(this.handle2.group);

    const def = DICE_BY_ID[params.diceId] || DICE_BY_ID.classic_white;
    this.engine = new DicePhysicsEngine3D(this.handle1.group, this.handle2.group, {
      arenaHalfExtent: params.arenaHalfExtent ?? 3.6,
      floorY: params.floorY ?? 0.56,
      dieSize: this.dieSize,
      gravity: def.physics.gravity,
      restitution: def.physics.restitution,
      friction: def.physics.friction,
      onImpact: (intensity, isDiceToDice) => {
        const curDef = DICE_BY_ID[this.activeDiceId] || DICE_BY_ID.classic_white;
        params.onImpact?.(intensity, isDiceToDice, curDef.physics.soundProfile);
      },
    });
  }

  /** Hot-swaps both 3D dice models & tunes physics profile for the chosen dice skin */
  setDiceSkin(diceId: DiceSkinId): void {
    if (this.activeDiceId === diceId) return;
    this.activeDiceId = diceId;

    this.parentGroup.remove(this.handle1.group);
    this.parentGroup.remove(this.handle2.group);
    this.handle1.dispose();
    this.handle2.dispose();

    this.handle1 = createDiceModel3D(diceId, this.dieSize);
    this.handle2 = createDiceModel3D(diceId, this.dieSize);
    this.parentGroup.add(this.handle1.group);
    this.parentGroup.add(this.handle2.group);

    const def = DICE_BY_ID[diceId] || DICE_BY_ID.classic_white;
    this.engine.setMaterialProfile({
      gravity: def.physics.gravity,
      restitution: def.physics.restitution,
      friction: def.physics.friction,
    });
    this.engine.setDiceObjects(this.handle1.group, this.handle2.group);
  }

  throwDice(d1: number, d2: number): void {
    this.engine.throwDice(d1, d2);
  }

  snapToFaces(d1: number, d2: number): void {
    this.engine.snapToFaces(d1, d2);
  }

  update(dt: number, elapsed: number): boolean {
    const active = this.engine.step(dt);
    this.handle1.update(elapsed);
    this.handle2.update(elapsed);
    return active;
  }

  dispose(): void {
    this.parentGroup.remove(this.handle1.group);
    this.parentGroup.remove(this.handle2.group);
    this.handle1.dispose();
    this.handle2.dispose();
  }
}
