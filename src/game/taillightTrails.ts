import * as THREE from 'three';
import type { CarRig } from './carMesh';

const SEGMENTS = 16;
const SAMPLE_INTERVAL = 1 / 45;
const LIFE = 0.34;
type Sample = { x: number; y: number; z: number; intensity: number; time: number };

/** Two world-space red ribbons with transparent edges; no per-frame geometry allocation. */
export class TaillightTrailSystem {
  private readonly mesh: [THREE.Mesh, THREE.Mesh];
  private readonly mat: THREE.MeshBasicMaterial;
  private readonly history: [Sample[], Sample[]] = [[], []];
  private time = 0;
  private sampleTimer = 0;

  constructor(private readonly parent: THREE.Object3D) {
    this.mat = new THREE.MeshBasicMaterial({
      vertexColors: true, transparent: true, depthWrite: false,
      blending: THREE.NormalBlending, side: THREE.DoubleSide, toneMapped: false,
    });
    const makeRibbon = () => {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(SEGMENTS * 9), 3).setUsage(THREE.DynamicDrawUsage));
      geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(SEGMENTS * 12), 4).setUsage(THREE.DynamicDrawUsage));
      const indices: number[] = [];
      for (let i = 0; i < SEGMENTS - 1; i++) {
        for (let j = 0; j < 2; j++) {
          const n = i * 3 + j;
          indices.push(n, n + 1, n + 3, n + 3, n + 1, n + 4);
        }
      }
      geo.setIndex(indices);
      geo.setDrawRange(0, 0);
      const m = new THREE.Mesh(geo, this.mat);
      m.frustumCulled = false;
      m.visible = false;
      parent.add(m);
      return m;
    };
    this.mesh = [makeRibbon(), makeRibbon()];
  }

  update(left: THREE.Vector3, right: THREE.Vector3, braking: boolean, drifting: boolean, speedKmh: number, night: number, dt: number): void {
    this.time += Math.min(dt, 0.1);
    this.sampleTimer += dt;
    const moving = speedKmh > 5;
    const intensity = braking || drifting ? 0.95 : 0.20 + 0.25 * night;
    const shouldSample = moving && this.sampleTimer >= SAMPLE_INTERVAL;
    for (let side = 0; side < 2; side++) {
      const point = side === 0 ? left : right;
      const history = this.history[side];
      const mesh = this.mesh[side];
      if (history.length && point.distanceToSquared(history[0]) > 100) history.length = 0;
      if (shouldSample) {
        history.unshift({ x: point.x, y: point.y, z: point.z, intensity, time: this.time });
        while (history.length >= SEGMENTS) history.pop();
      }
      while (history.length && this.time - history[history.length - 1].time > LIFE) history.pop();
      const count = moving ? Math.min(SEGMENTS, history.length + 1) : history.length;
      mesh.geometry.setDrawRange(0, Math.max(0, count - 1) * 12);
      mesh.visible = count > 1;
      if (!mesh.visible) continue;
      const pos = mesh.geometry.attributes.position as THREE.BufferAttribute;
      const color = mesh.geometry.attributes.color as THREE.BufferAttribute;
      for (let i = 0; i < count; i++) {
        const live = moving && i === 0;
        const pt = live ? point : history[i - (moving ? 1 : 0)];
        const age = live ? 0 : (this.time - history[i - (moving ? 1 : 0)].time) / LIFE;
        const strength = live ? intensity : history[i - (moving ? 1 : 0)].intensity;
        const alpha = Math.pow(Math.max(0, 1 - age), 1.55) * strength;
        const half = (0.028 + strength * 0.074) * (1 - Math.min(age, 1) * 0.65);
        for (let j = 0; j < 3; j++) {
          const n = i * 3 + j;
          pos.setXYZ(n, pt.x, pt.y + (j - 1) * half, pt.z);
          // Alpha is zero at the ribbon edges; its center remains saturated red.
          color.setXYZW(n, 1, 0.015, 0.009, j === 1 ? alpha : 0);
        }
      }
      pos.needsUpdate = true;
      color.needsUpdate = true;
    }
    if (shouldSample) this.sampleTimer %= SAMPLE_INTERVAL;
  }

  reset(): void {
    this.history[0].length = this.history[1].length = 0;
    this.sampleTimer = 0;
    for (const m of this.mesh) m.visible = false;
  }

  dispose(): void {
    for (const m of this.mesh) { m.removeFromParent(); m.geometry.dispose(); }
    this.mat.dispose();
  }
}

/** Player-only lens halos also work on baked, single-mesh GLBs. */
export class PlayerTaillightEffects {
  private readonly trails: TaillightTrailSystem;
  private readonly halos: [THREE.Sprite, THREE.Sprite];
  private readonly material: THREE.SpriteMaterial;
  private readonly positions = [new THREE.Vector3(), new THREE.Vector3()] as const;
  private previousAnchors: CarRig['rearLampAnchors'] | null = null;

  constructor(parent: THREE.Object3D, texture: THREE.Texture) {
    this.trails = new TaillightTrailSystem(parent);
    this.material = new THREE.SpriteMaterial({
      map: texture, color: 0xff1525, transparent: true, opacity: 0,
      depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false,
    });
    this.halos = [new THREE.Sprite(this.material), new THREE.Sprite(this.material)];
    for (const h of this.halos) { h.visible = false; parent.add(h); }
  }

  update(rig: CarRig, braking: boolean, drifting: boolean, speedKmh: number, night: number, dt: number): void {
    if (this.previousAnchors !== rig.rearLampAnchors) {
      this.trails.reset();
      this.previousAnchors = rig.rearLampAnchors;
    }
    const active = braking || drifting;
    rig.bodyTilt.updateWorldMatrix(true, false);
    this.material.opacity = active ? 0.94 : 0.10 + night * 0.40;
    for (let i = 0; i < 2; i++) {
      const pos = this.positions[i].copy(rig.rearLampAnchors[i]).applyMatrix4(rig.bodyTilt.matrixWorld);
      const halo = this.halos[i];
      halo.position.copy(pos);
      halo.visible = true;
      const s = active ? 0.60 : 0.36;
      halo.scale.set(s, s, 1);
    }
    this.trails.update(this.positions[0], this.positions[1], braking, drifting, speedKmh, night, dt);
  }

  reset(): void {
    this.trails.reset();
    for (const h of this.halos) h.visible = false;
  }

  dispose(): void {
    this.trails.dispose();
    for (const h of this.halos) h.removeFromParent();
    this.material.dispose();
  }
}
