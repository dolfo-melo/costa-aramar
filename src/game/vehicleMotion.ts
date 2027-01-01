import * as THREE from 'three';

export const VEHICLE_STEP = 1 / 60;
export const MAX_FRAME_DELTA = 6 * VEHICLE_STEP;

/** Render-only interpolation: the authoritative transform is restored after the draw. */
interface PosePair {
  previous: THREE.Vector3;
  current: THREE.Vector3;
  previousYaw: number;
  currentYaw: number;
}

export class VehicleMotion {
  private poses = new WeakMap<THREE.Object3D, PosePair>();
  private applied: Array<[THREE.Object3D, PosePair]> = [];

  reset(): void {
    this.restore();
    this.poses = new WeakMap();
  }

  before(root: THREE.Object3D): void {
    let pose = this.poses.get(root);
    if (!pose) {
      pose = { previous: root.position.clone(), current: root.position.clone(),
        previousYaw: root.rotation.y, currentYaw: root.rotation.y };
      this.poses.set(root, pose);
    }
    pose.previous.copy(root.position);
    pose.previousYaw = root.rotation.y;
  }

  after(root: THREE.Object3D): void {
    const pose = this.poses.get(root);
    if (!pose) return;
    pose.current.copy(root.position);
    pose.currentYaw = root.rotation.y;
    // Respawns, swaps and teleports must not sweep across the map.
    if (pose.previous.distanceToSquared(pose.current) > 100) {
      pose.previous.copy(pose.current);
      pose.previousYaw = pose.currentYaw;
    }
  }

  apply(root: THREE.Object3D, alpha: number): void {
    const pose = this.poses.get(root);
    if (!pose || !root.visible) return;
    if (root.position.distanceToSquared(pose.current) > 1e-8 ||
      Math.abs(root.rotation.y - pose.currentYaw) > 1e-6) {
      this.poses.delete(root);
      return;
    }
    const t = THREE.MathUtils.clamp(alpha, 0, 1);
    root.position.lerpVectors(pose.previous, pose.current, t);
    const angle = pose.currentYaw - pose.previousYaw;
    root.rotation.y = pose.previousYaw + Math.atan2(Math.sin(angle), Math.cos(angle)) * t;
    this.applied.push([root, pose]);
  }

  restore(): void {
    for (const [root, pose] of this.applied) {
      root.position.copy(pose.current);
      root.rotation.y = pose.currentYaw;
    }
    this.applied.length = 0;
  }
}
