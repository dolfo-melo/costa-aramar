import * as THREE from 'three';
import { ROAD_NETWORK, getTerrainHeightAt, isWaterAt } from './worldLayout';

interface PedAgent {
  x0: number;
  z0: number;
  tx: number;
  tz: number;
  span: number;
  offset: number;
  speed: number;
  phase: number;
  dir: 1 | -1;
}

export interface PedestriansHandle {
  update: (dt: number, elapsed: number) => void;
  dispose: () => void;
}

/**
 * Lightweight instanced pedestrians strolling along sidewalks in all 4 cities.
 * Uses 3 InstancedMeshes total (legs, torso, head) for ~150 lively citizens at near-zero CPU/GPU cost.
 */
export function buildCityPedestrians(worldGroup: THREE.Group, isMobile: boolean): PedestriansHandle {
  const targetCount = isMobile ? 48 : 84;
  const agents: PedAgent[] = [];

  // Prefer paved urban city streets for realistic sidewalk foot traffic
  const urbanRoads = ROAD_NETWORK.filter(
    (r) =>
      !r.closed &&
      (r.tier === 'primary' || r.tier === 'secondary') &&
      r.surface !== 'highway' &&
      r.surface !== 'runway' &&
      r.surface !== 'racetrack' &&
      !r.isBridge &&
      r.smoothPoints.length >= 2
  );

  let seed = 1337;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  for (let attempt = 0; attempt < targetCount * 4 && agents.length < targetCount; attempt++) {
    const road = urbanRoads[Math.floor(rand() * urbanRoads.length)];
    if (!road) break;
    const idx = Math.floor(rand() * Math.max(1, road.smoothPoints.length - 1));
    const p0 = road.smoothPoints[idx];
    const p1 = road.smoothPoints[Math.min(road.smoothPoints.length - 1, idx + 1)];
    const dx = p1.x - p0.x;
    const dz = p1.z - p0.z;
    const len = Math.hypot(dx, dz);
    if (len < 6) continue;
    const tx = dx / len;
    const tz = dz / len;
    const rx = -tz;
    const rz = tx;

    const side = rand() < 0.5 ? 1 : -1;
    const sidewalkDist = road.width * 0.5 + 2.35 + rand() * 0.9;
    const midX = p0.x + dx * rand();
    const midZ = p0.z + dz * rand();
    const sx = midX + rx * sidewalkDist * side;
    const sz = midZ + rz * sidewalkDist * side;

    if (isWaterAt(sx, sz)) continue;
    agents.push({
      x0: sx,
      z0: sz,
      tx,
      tz,
      span: 14 + rand() * 24,
      offset: (rand() - 0.5) * 20,
      speed: 1.3 + rand() * 1.15,
      phase: rand() * Math.PI * 2,
      dir: rand() < 0.5 ? 1 : -1,
    });
  }

  const count = agents.length;
  const legGeo = new THREE.BoxGeometry(0.28, 0.78, 0.24);
  const torsoGeo = new THREE.BoxGeometry(0.46, 0.66, 0.28);
  const headGeo = new THREE.SphereGeometry(0.21, 7, 6);

  const legMat = new THREE.MeshStandardMaterial({ roughness: 0.85, metalness: 0.05 });
  const torsoMat = new THREE.MeshStandardMaterial({ roughness: 0.78, metalness: 0.05 });
  const headMat = new THREE.MeshStandardMaterial({ roughness: 0.82, metalness: 0.05 });

  const legsInst = new THREE.InstancedMesh(legGeo, legMat, count);
  const torsosInst = new THREE.InstancedMesh(torsoGeo, torsoMat, count);
  const headsInst = new THREE.InstancedMesh(headGeo, headMat, count);

  const shirtPalette = [
    0xe11d48, 0x2563eb, 0xf59e0b, 0x10b981, 0xf8fafc,
    0x7c3aed, 0xea580c, 0x06b6d4, 0xfacc15, 0x334155,
  ];
  const pantsPalette = [0x1e293b, 0x334155, 0x3f6212, 0x1e3a8a, 0x57534e];
  const skinPalette = [0xf1c27d, 0xe0ac69, 0xc68642, 0x8d5524, 0xf5d0a9];

  const color = new THREE.Color();
  for (let i = 0; i < count; i++) {
    color.setHex(pantsPalette[i % pantsPalette.length]);
    legsInst.setColorAt(i, color);
    color.setHex(shirtPalette[(i * 3) % shirtPalette.length]);
    torsosInst.setColorAt(i, color);
    color.setHex(skinPalette[(i * 5) % skinPalette.length]);
    headsInst.setColorAt(i, color);
  }
  if (legsInst.instanceColor) legsInst.instanceColor.needsUpdate = true;
  if (torsosInst.instanceColor) torsosInst.instanceColor.needsUpdate = true;
  if (headsInst.instanceColor) headsInst.instanceColor.needsUpdate = true;

  const group = new THREE.Group();
  group.name = 'city_pedestrians';
  group.add(legsInst, torsosInst, headsInst);
  worldGroup.add(group);

  const dummy = new THREE.Object3D();
  const baseHeights = agents.map((a) => Math.max(0, getTerrainHeightAt(a.x0, a.z0)) + 0.14);

  const update = (dt: number, elapsed: number) => {
    for (let i = 0; i < count; i++) {
      const a = agents[i];
      a.offset += a.speed * a.dir * dt;
      if (a.offset > a.span) {
        a.offset = a.span;
        a.dir = -1;
      } else if (a.offset < -a.span) {
        a.offset = -a.span;
        a.dir = 1;
      }
      const x = a.x0 + a.tx * a.offset;
      const z = a.z0 + a.tz * a.offset;
      const y = baseHeights[i];
      const bob = Math.abs(Math.sin(elapsed * 5.2 + a.phase)) * 0.055;
      const yaw = Math.atan2(a.tx * a.dir, a.tz * a.dir);

      dummy.rotation.set(0, yaw, 0);
      dummy.scale.set(1, 1, 1);

      dummy.position.set(x, y + 0.39, z);
      dummy.updateMatrix();
      legsInst.setMatrixAt(i, dummy.matrix);

      dummy.position.set(x, y + 1.09 + bob, z);
      dummy.updateMatrix();
      torsosInst.setMatrixAt(i, dummy.matrix);

      dummy.position.set(x, y + 1.62 + bob, z);
      dummy.updateMatrix();
      headsInst.setMatrixAt(i, dummy.matrix);
    }
    legsInst.instanceMatrix.needsUpdate = true;
    torsosInst.instanceMatrix.needsUpdate = true;
    headsInst.instanceMatrix.needsUpdate = true;
  };

  update(0, 0);
  legsInst.computeBoundingSphere();
  torsosInst.computeBoundingSphere();
  headsInst.computeBoundingSphere();

  return {
    update,
    dispose() {
      worldGroup.remove(group);
      legGeo.dispose();
      torsoGeo.dispose();
      headGeo.dispose();
      legMat.dispose();
      torsoMat.dispose();
      headMat.dispose();
    },
  };
}
