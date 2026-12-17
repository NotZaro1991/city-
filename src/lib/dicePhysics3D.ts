import * as THREE from 'three';

export interface RigidDiceBody {
  mesh: THREE.Object3D;
  position: THREE.Vector3;
  velocity: THREE.Vector3;
  quaternion: THREE.Quaternion;
  angularVelocity: THREE.Vector3;
  targetFace: number;
  targetQuat: THREE.Quaternion;
  settled: boolean;
  settleBlend: number;
  bounces: number;
}

export interface DicePhysicsConfig {
  arenaHalfExtent: number;
  floorY: number;
  dieSize: number;
  gravity: number;
  restitution: number;
  friction: number;
  onImpact?: (intensity: number, isDiceToDice: boolean) => void;
}

/**
 * Face mapping matching createDieTextures order:
 * materials = [px(1), nx(6), py(2), ny(5), pz(3), nz(4)]
 * Returns exact world quaternion that puts `faceValue` (1..6) facing +Y (upward).
 */
export function getQuaternionForTopFace(faceValue: number, yawRadians = 0): THREE.Quaternion {
  const baseEuler = new THREE.Euler(0, 0, 0, 'XYZ');
  switch (faceValue) {
    case 1: // +X -> +Y
      baseEuler.set(0, 0, Math.PI / 2);
      break;
    case 6: // -X -> +Y
      baseEuler.set(0, 0, -Math.PI / 2);
      break;
    case 2: // +Y -> +Y
      baseEuler.set(0, 0, 0);
      break;
    case 5: // -Y -> +Y
      baseEuler.set(Math.PI, 0, 0);
      break;
    case 3: // +Z -> +Y
      baseEuler.set(-Math.PI / 2, 0, 0);
      break;
    case 4: // -Z -> +Y
      baseEuler.set(Math.PI / 2, 0, 0);
      break;
    default:
      baseEuler.set(0, 0, 0);
  }
  const faceQ = new THREE.Quaternion().setFromEuler(baseEuler);
  const yawQ = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), yawRadians);
  // Apply face alignment first, then rotate around world +Y so top face stays strictly upward
  return yawQ.multiply(faceQ).normalize();
}

export class DicePhysicsEngine3D {
  public bodies: [RigidDiceBody, RigidDiceBody];
  public active = false;
  public elapsed = 0;
  public totalDuration = 1.65;
  public settledAll = true;
  private cfg: DicePhysicsConfig;
  private tmpAxis = new THREE.Vector3();
  private tmpDeltaQ = new THREE.Quaternion();
  private tmpDiff = new THREE.Vector3();

  constructor(die1: THREE.Object3D, die2: THREE.Object3D, config: Partial<DicePhysicsConfig> = {}) {
    this.cfg = {
      arenaHalfExtent: config.arenaHalfExtent ?? 3.6,
      floorY: config.floorY ?? 0.56,
      dieSize: config.dieSize ?? 1.48,
      gravity: config.gravity ?? -34,
      restitution: config.restitution ?? 0.52,
      friction: config.friction ?? 0.86,
      onImpact: config.onImpact,
    };

    const makeBody = (mesh: THREE.Object3D, x: number, z: number): RigidDiceBody => ({
      mesh,
      position: new THREE.Vector3(x, this.cfg.floorY + this.cfg.dieSize * 0.5, z),
      velocity: new THREE.Vector3(),
      quaternion: new THREE.Quaternion(),
      angularVelocity: new THREE.Vector3(),
      targetFace: 2,
      targetQuat: getQuaternionForTopFace(2, 0),
      settled: true,
      settleBlend: 1,
      bounces: 0,
    });

    this.bodies = [makeBody(die1, -1.25, 0.2), makeBody(die2, 1.25, -0.2)];
    this.syncMeshes();
  }

  /** Hot-swap the 3D dice models (e.g., when a player switches dice skin) */
  setDiceObjects(die1: THREE.Object3D, die2: THREE.Object3D): void {
    this.bodies[0].mesh = die1;
    this.bodies[1].mesh = die2;
    this.syncMeshes();
  }

  /** Tune weight/bounciness/friction per dice material style */
  setMaterialProfile(profile: { restitution?: number; friction?: number; gravity?: number }): void {
    if (typeof profile.restitution === 'number') this.cfg.restitution = profile.restitution;
    if (typeof profile.friction === 'number') this.cfg.friction = profile.friction;
    if (typeof profile.gravity === 'number') this.cfg.gravity = profile.gravity;
  }

  /**
   * Launch realistic 3D rigid-body dice throw that deterministically lands
   * on the exact server-authoritative `[d1, d2]` values facing upward.
   */
  throwDice(d1: number, d2: number): void {
    const half = this.cfg.dieSize * 0.5;
    const minY = this.cfg.floorY + half;
    const targets = [d1, d2];

    const throwDir = Math.random() * Math.PI * 2;
    const dirX = Math.cos(throwDir);
    const dirZ = Math.sin(throwDir);

    this.bodies.forEach((b, idx) => {
      const side = idx === 0 ? -1 : 1;
      b.targetFace = targets[idx];
      const finalYaw = (Math.random() - 0.5) * 0.9 + side * 0.22;
      b.targetQuat.copy(getQuaternionForTopFace(targets[idx], finalYaw));

      // Spawn high above opposite edge of center plaza with slight spread
      b.position.set(
        -dirX * 3.1 + side * 1.15 + (Math.random() - 0.5) * 0.4,
        minY + 4.8 + idx * 0.75,
        -dirZ * 3.1 - side * 0.85 + (Math.random() - 0.5) * 0.4
      );
      // Forward toss impulse toward center so both dice collide & tumble naturally
      b.velocity.set(
        dirX * (4.2 + Math.random() * 1.8) - side * 1.1,
        2.6 + Math.random() * 1.8,
        dirZ * (4.2 + Math.random() * 1.8) + side * 0.8
      );
      b.quaternion.setFromEuler(
        new THREE.Euler(Math.random() * Math.PI * 2, Math.random() * Math.PI * 2, Math.random() * Math.PI * 2)
      );
      b.angularVelocity.set(
        (Math.random() > 0.5 ? 1 : -1) * (10 + Math.random() * 8),
        (Math.random() > 0.5 ? 1 : -1) * (8 + Math.random() * 6),
        (Math.random() > 0.5 ? 1 : -1) * (10 + Math.random() * 8)
      );
      b.settled = false;
      b.settleBlend = 0;
      b.bounces = 0;
    });

    this.active = true;
    this.settledAll = false;
    this.elapsed = 0;
    this.syncMeshes();
  }

  /** Instantly place dice resting with exact server face values (e.g. on reconnect/load) */
  snapToFaces(d1: number, d2: number): void {
    const half = this.cfg.dieSize * 0.5;
    const restY = this.cfg.floorY + half;
    const faces = [d1, d2];
    this.bodies.forEach((b, idx) => {
      b.targetFace = faces[idx];
      b.targetQuat.copy(getQuaternionForTopFace(faces[idx], idx === 0 ? -0.2 : 0.24));
      b.position.set(idx === 0 ? -1.25 : 1.25, restY, idx === 0 ? 0.18 : -0.18);
      b.velocity.set(0, 0, 0);
      b.angularVelocity.set(0, 0, 0);
      b.quaternion.copy(b.targetQuat);
      b.settled = true;
      b.settleBlend = 1;
    });
    this.active = false;
    this.settledAll = true;
    this.syncMeshes();
  }

  step(dtRaw: number): boolean {
    if (!this.active) return false;
    const dt = Math.min(0.033, Math.max(0.001, dtRaw));
    this.elapsed += dt;

    const half = this.cfg.dieSize * 0.5;
    const minY = this.cfg.floorY + half;
    const arena = this.cfg.arenaHalfExtent;

    // 1. Integrate gravity, linear & angular velocity, and board surface collision
    for (const b of this.bodies) {
      if (b.settled) continue;

      b.velocity.y += this.cfg.gravity * dt;
      b.position.addScaledVector(b.velocity, dt);

      // Integrate angular velocity quaternion
      const angSpeed = b.angularVelocity.length();
      if (angSpeed > 0.001) {
        this.tmpAxis.copy(b.angularVelocity).divideScalar(angSpeed);
        this.tmpDeltaQ.setFromAxisAngle(this.tmpAxis, angSpeed * dt);
        b.quaternion.premultiply(this.tmpDeltaQ).normalize();
      }

      // Floor collision with realistic bounce, friction & rolling torque damping
      if (b.position.y < minY) {
        b.position.y = minY;
        const impactSpeed = Math.abs(b.velocity.y);
        if (impactSpeed > 1.35) {
          b.bounces += 1;
          b.velocity.y = impactSpeed * this.cfg.restitution;
          b.velocity.x *= this.cfg.friction;
          b.velocity.z *= this.cfg.friction;
          // Impart realistic surface friction torque
          b.angularVelocity.x = b.angularVelocity.x * 0.72 + b.velocity.z * 0.9;
          b.angularVelocity.z = b.angularVelocity.z * 0.72 - b.velocity.x * 0.9;
          b.angularVelocity.y *= 0.74;
          this.cfg.onImpact?.(Math.min(1, impactSpeed / 12), false);
        } else {
          b.velocity.y = 0;
          b.velocity.x *= Math.pow(0.09, dt);
          b.velocity.z *= Math.pow(0.09, dt);
          b.angularVelocity.multiplyScalar(Math.pow(0.06, dt));
        }
      }

      // Arena rim bounce so dice always remain inside central plaza
      if (b.position.x > arena) {
        b.position.x = arena;
        b.velocity.x = -Math.abs(b.velocity.x) * 0.65;
        this.cfg.onImpact?.(0.35, false);
      } else if (b.position.x < -arena) {
        b.position.x = -arena;
        b.velocity.x = Math.abs(b.velocity.x) * 0.65;
        this.cfg.onImpact?.(0.35, false);
      }
      if (b.position.z > arena) {
        b.position.z = arena;
        b.velocity.z = -Math.abs(b.velocity.z) * 0.65;
        this.cfg.onImpact?.(0.35, false);
      } else if (b.position.z < -arena) {
        b.position.z = -arena;
        b.velocity.z = Math.abs(b.velocity.z) * 0.65;
        this.cfg.onImpact?.(0.35, false);
      }
    }

    // 2. Dice-to-dice elastic sphere-proxy collision
    const [b1, b2] = this.bodies;
    this.tmpDiff.subVectors(b2.position, b1.position);
    const dist = this.tmpDiff.length();
    const minDist = this.cfg.dieSize * 1.06;
    if (dist > 0.0001 && dist < minDist) {
      const normal = this.tmpDiff.divideScalar(dist);
      const overlap = (minDist - dist) * 0.5;
      b1.position.addScaledVector(normal, -overlap);
      b2.position.addScaledVector(normal, overlap);

      const relVelX = b2.velocity.x - b1.velocity.x;
      const relVelY = b2.velocity.y - b1.velocity.y;
      const relVelZ = b2.velocity.z - b1.velocity.z;
      const velAlongNormal = relVelX * normal.x + relVelY * normal.y + relVelZ * normal.z;

      if (velAlongNormal < 0) {
        const j = -(1 + 0.62) * velAlongNormal * 0.5;
        b1.velocity.addScaledVector(normal, -j);
        b2.velocity.addScaledVector(normal, j);
        // Transfer angular kick on contact
        b1.angularVelocity.y += (Math.random() - 0.5) * 4;
        b2.angularVelocity.y -= (Math.random() - 0.5) * 4;
        this.cfg.onImpact?.(Math.min(1.1, Math.abs(velAlongNormal) / 8), true);
      }
    }

    // 3. Smooth authoritative settling alignment so the final face is 100% exact
    const settleStart = 0.82;
    let allSettled = true;
    for (const b of this.bodies) {
      if (this.elapsed >= settleStart) {
        const blendSpeed = 1 - Math.exp(-7.5 * dt);
        b.quaternion.slerp(b.targetQuat, blendSpeed);
        b.angularVelocity.multiplyScalar(Math.pow(0.04, dt));
        b.velocity.x *= Math.pow(0.12, dt);
        b.velocity.z *= Math.pow(0.12, dt);

        const quatDist = 1 - Math.abs(b.quaternion.dot(b.targetQuat));
        const speedSq = b.velocity.lengthSq();
        if (this.elapsed >= this.totalDuration || (b.position.y <= minY + 0.01 && speedSq < 0.03 && quatDist < 0.002)) {
          b.position.y = minY;
          b.velocity.set(0, 0, 0);
          b.angularVelocity.set(0, 0, 0);
          b.quaternion.copy(b.targetQuat);
          b.settled = true;
        }
      }
      if (!b.settled) allSettled = false;
    }

    if (allSettled) {
      this.active = false;
      this.settledAll = true;
    }

    this.syncMeshes();
    return this.active;
  }

  private syncMeshes(): void {
    for (const b of this.bodies) {
      b.mesh.position.copy(b.position);
      b.mesh.quaternion.copy(b.quaternion);
    }
  }
}
