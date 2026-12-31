import * as THREE from 'three';
import { getNearestRoadInfo, getTerrainHeightAt, isWaterAt, type RoadSegment, type Vec2 } from './worldLayout';
import type { ColliderBox } from './proceduralCity';

/** Original user-supplied image. All signs share the same GPU texture. */
export const REGIONAL_ATLAS = {
  path: 'assets/regions/regional-graffiti.png',
  width: 1774,
  height: 887,
} as const;

type PixelRect = readonly [left: number, top: number, right: number, bottom: number];
interface RegionalSprite {
  label: string;
  bounds: PixelRect;
  slices: readonly PixelRect[];
}

// The original transparent artwork has irregular rows. UV slices follow the
// gaps so drips from a neighboring graphic do not appear on another sign.
export const REGIONAL_SPRITES = {
  aramar: { label: 'Aramar', bounds: [36, 0, 883, 330], slices: [[36, 0, 883, 322], [250, 322, 310, 330]] },
  'sao-jeronimo': { label: 'São Jerônimo', bounds: [886, 0, 1740, 328], slices: [[886, 0, 1740, 328]] },
  imaculada: { label: 'Imaculada das Pedras', bounds: [14, 321, 875, 616], slices: [[665, 321, 722, 329], [175, 327, 250, 329], [14, 329, 875, 608], [255, 608, 640, 616]] },
  'barra-mangues': { label: 'Barra dos Mangues', bounds: [884, 329, 1774, 602], slices: [[884, 329, 1774, 602]] },
  serra: { label: 'Serra do Jerônimo', bounds: [0, 607, 610, 887], slices: [[0, 607, 245, 616], [0, 616, 610, 887]] },
  'se-200': { label: 'Rodovia Circular SE-200', bounds: [610, 610, 1158, 887], slices: [[610, 610, 1158, 887]] },
  rural: { label: 'Zona Rural', bounds: [1158, 601, 1774, 887], slices: [[1158, 601, 1774, 887]] },
} as const satisfies Record<string, RegionalSprite>;

export type RegionalArtId = keyof typeof REGIONAL_SPRITES;

export function regionalAspect(id: RegionalArtId): number {
  const [left, top, right, bottom] = REGIONAL_SPRITES[id].bounds;
  return (right - left) / (bottom - top);
}

/** Unit-height mesh; both dimensions are scaled together when mounted. */
export function createRegionalArtGeometry(id: RegionalArtId): THREE.BufferGeometry {
  const { bounds, slices } = REGIONAL_SPRITES[id];
  const [left, top, right, bottom] = bounds;
  const centerX = (left + right) / 2;
  const centerY = (top + bottom) / 2;
  const height = bottom - top;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  for (const [x0, y0, x1, y1] of slices) {
    const vertexOffset = positions.length / 3;
    for (const [x, y] of [[x0, y1], [x1, y1], [x1, y0], [x0, y0]]) {
      positions.push((x - centerX) / height, (centerY - y) / height, 0);
      uvs.push(x / REGIONAL_ATLAS.width, 1 - y / REGIONAL_ATLAS.height);
    }
    indices.push(vertexOffset, vertexOffset + 1, vertexOffset + 2, vertexOffset, vertexOffset + 2, vertexOffset + 3);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
  return geo;
}

type Track = <T extends { dispose: () => void }>(res: T) => T;

/** No extra point lights, per-sign canvases or texture copies. */
export function createRegionalArtAtlas(track: Track) {
  let active = true;
  let ready = false;
  let failed = false;
  const waiting = new Set<() => void>();
  track({ dispose() { active = false; waiting.clear(); } });

  const texture = track(new THREE.TextureLoader().load(
    `${import.meta.env?.BASE_URL ?? '/'}${REGIONAL_ATLAS.path}`,
    (loaded) => {
      if (!active) { loaded.dispose(); return; }
      if (loaded.image?.width !== REGIONAL_ATLAS.width || loaded.image?.height !== REGIONAL_ATLAS.height) {
        console.warn('Regional art atlas has unexpected dimensions; original signage is retained.');
        failed = true;
        waiting.clear();
        return;
      }
      ready = true;
      for (const show of waiting) show();
      waiting.clear();
    },
    undefined,
    () => { failed = true; waiting.clear(); if (active) console.warn('Regional art unavailable; original signage is retained.'); },
  ));
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 2;
  // The PNG has a real alpha channel. A cutout avoids sorting large
  // transparent rectangles and expensive blended layers on mobile.
  const material = track(new THREE.MeshStandardMaterial({
    map: texture,
    emissiveMap: texture,
    emissive: 0xffffff,
    emissiveIntensity: 0.36,
    roughness: 0.88,
    metalness: 0,
    alphaTest: 0.07,
  }));
  const geometries = new Map<RegionalArtId, THREE.BufferGeometry>();

  function mount(id: RegionalArtId, maxWidth: number, maxHeight: number, onReady?: () => void) {
    let geometry = geometries.get(id);
    if (!geometry) { geometry = track(createRegionalArtGeometry(id)); geometries.set(id, geometry); }
    const mesh = new THREE.Mesh(geometry, material);
    mesh.name = `regional_art_${id}`;
    mesh.scale.setScalar(Math.min(maxHeight, maxWidth / regionalAspect(id)));
    mesh.visible = false;
    const show = () => { mesh.visible = true; onReady?.(); };
    if (ready) show();
    else if (active && !failed) waiting.add(show);
    return mesh;
  }
  return { mount };
}

export const REGIONAL_ROADSIDE_SIGNS = [
  { id: 'serra', roadId: 'estrada-terra-morro-oeste', t: 0.34 },
  { id: 'serra', roadId: 'estrada-terra-morro-norte', t: 0.43 },
  { id: 'se-200', roadId: 'rodovia-circular', t: 0.81 },
  { id: 'se-200', roadId: 'rodovia-circular', t: 0.91 },
  { id: 'rural', roadId: 'estrada-terra-sertao-norte', t: 0.46 },
  { id: 'rural', roadId: 'estrada-terra-vale-sj-sul', t: 0.53 },
] as const satisfies ReadonlyArray<{ id: RegionalArtId; roadId: string; t: number }>;

function sampleRoad(road: RoadSegment, fraction: number) {
  const pts = road.smoothPoints;
  const lengths = pts.slice(1).map((p, i) => Math.hypot(p.x - pts[i].x, p.z - pts[i].z));
  const total = lengths.reduce((sum, value) => sum + value, 0);
  let remaining = total * fraction;
  for (let i = 0; i < lengths.length; i++) {
    const length = lengths[i];
    if (remaining <= length && length > 0.0001) {
      const a = pts[i], b = pts[i + 1];
      const dx = (b.x - a.x) / length, dz = (b.z - a.z) / length;
      return { x: a.x + dx * remaining, z: a.z + dz * remaining, dx, dz };
    }
    remaining -= length;
  }
  return null;
}

export interface RegionalSignPlacement extends Vec2 {
  yaw: number;
  groundY: number;
}

/** Search both shoulders and nearby positions. The full panel must be outside
 * every road ribbon, on dry ground and clear of buildings/obstacles. */
export function findRegionalSignPlacement(
  road: RoadSegment, fraction: number, width: number, depth: number, colliders: readonly ColliderBox[] = []
): RegionalSignPlacement | null {
  for (const shift of [0, 0.025, -0.025, 0.055, -0.055, 0.1, -0.1]) {
    const p = sampleRoad(road, Math.max(0.02, Math.min(0.98, fraction + shift)));
    if (!p) continue;
    for (const side of [1, -1]) {
      for (const clearance of [4, 7, 11, 16]) {
        const offset = road.width * 0.5 + width * 0.5 + clearance;
        const rightX = -p.dz, rightZ = p.dx;
        const x = p.x + rightX * offset * side, z = p.z + rightZ * offset * side;
        const yaw = Math.atan2(-p.dx, -p.dz);
        const c = Math.cos(yaw), s = Math.sin(yaw);
        const ex = Math.abs(c) * width / 2 + Math.abs(s) * depth / 2 + 1;
        const ez = Math.abs(s) * width / 2 + Math.abs(c) * depth / 2 + 1;
        if (colliders.some(box => box.minX < x + ex && box.maxX > x - ex && box.minZ < z + ez && box.maxZ > z - ez)) continue;
        const samples: Vec2[] = [];
        for (const lx of [-width / 2, 0, width / 2]) {
          for (const lz of [-depth / 2, 0, depth / 2]) {
            samples.push({ x: x + lx * c + lz * s, z: z - lx * s + lz * c });
          }
        }
        if (samples.some(q => isWaterAt(q.x, q.z) || getNearestRoadInfo(q.x, q.z).dist < 2)) continue;
        const heights = samples.map(q => Math.max(0, getTerrainHeightAt(q.x, q.z)));
        if (Math.max(...heights) - Math.min(...heights) > 0.8) continue;
        return { x, z, yaw, groundY: Math.max(...heights) };
      }
    }
  }
  return null;
}
