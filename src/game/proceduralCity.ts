import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { getRegionalTerritoryAt } from './regionalTerritories';
import { STUNT_RAMPS, SMASH_BILLBOARDS } from './stuntsData';
import type { ProceduralTextureSet } from './textures';
import {
  CITY_BLOCKS,
  LANDMARKS,
  ROAD_NETWORK,
  getZoneAt, getClosestRoadDistance, isWaterAt, isBeachSandAt,
  isInsideAirportApron, isInsideAutodromoComplex, PHOTO_SPOTS, RURAL_HOMESTEADS,
  distToSegment,
  type CityBlock,
  type ZoneType,
} from './worldLayout';

export interface ColliderBox {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  /** Exact oriented rectangle matching Three.js rotation.y = yaw (local X = (cos,-sin), local Z = (sin,cos)) */
  cx?: number;
  cz?: number;
  hx?: number;
  hz?: number;
  cos?: number;
  sin?: number;
  /** Optional exact circular collider (lighthouse, round fort) */
  circleRadius?: number;
}

export function makeObbCollider(
  x: number,
  z: number,
  w: number,
  d: number,
  yaw = 0,
  pad = 0
): ColliderBox {
  const hx = Math.max(0.05, w * 0.5 + pad);
  const hz = Math.max(0.05, d * 0.5 + pad);
  const cos = Math.cos(yaw);
  const sin = Math.sin(yaw);
  const ex = hx * Math.abs(cos) + hz * Math.abs(sin);
  const ez = hx * Math.abs(sin) + hz * Math.abs(cos);
  return {
    minX: x - ex,
    maxX: x + ex,
    minZ: z - ez,
    maxZ: z + ez,
    cx: x,
    cz: z,
    hx,
    hz,
    cos,
    sin,
  };
}

export function makeCircleCollider(x: number, z: number, radius: number): ColliderBox {
  const r = Math.max(0.1, radius);
  return {
    minX: x - r,
    maxX: x + r,
    minZ: z - r,
    maxZ: z + r,
    cx: x,
    cz: z,
    circleRadius: r,
  };
}

export interface ProceduralCityResult {
  placedBuildings: number;
  zoneCounts: Record<ZoneType, number>;
}

function seeded(seed: number): number {
  const x = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x);
}

export function isClearOfRoads(x: number, z: number, margin: number): boolean {
  for (let rIdx = 0; rIdx < ROAD_NETWORK.length; rIdx++) {
    const road = ROAD_NETWORK[rIdx];
    const pts = road.smoothPoints;
    const count = road.closed ? pts.length : pts.length - 1;
    const minReq = road.width * 0.5 + margin;
    for (let i = 0; i < count; i++) {
      const a = pts[i];
      const b = pts[(i + 1) % pts.length];
      if (distToSegment(x, z, a.x, a.z, b.x, b.z) < minReq) {
        return false;
      }
    }
  }
  return true;
}

function findBlockContaining(x: number, z: number): CityBlock | undefined {
  return CITY_BLOCKS.find(
    (b) =>
      x >= b.cx - b.width * 0.5 &&
      x <= b.cx + b.width * 0.5 &&
      z >= b.cz - b.depth * 0.5 &&
      z <= b.cz + b.depth * 0.5
  );
}

interface BatchEntry {
  matrix: THREE.Matrix4;
  color?: THREE.Color;
}

interface BatchBucket {
  geometry: THREE.BufferGeometry;
  material: THREE.Material;
  castShadow: boolean;
  entries: BatchEntry[];
}

/**
 * Collapses thousands of static building/roof/detail meshes into a few dozen
 * InstancedMesh draw calls while preserving exact transforms & shadow behavior.
 */
class StaticInstanceBatcher {
  private buckets = new Map<string, BatchBucket>();
  private parentMat = new THREE.Matrix4();
  private localMat = new THREE.Matrix4();
  private tmpPos = new THREE.Vector3();
  private tmpQuat = new THREE.Quaternion();
  private tmpEuler = new THREE.Euler();
  private tmpScale = new THREE.Vector3();

  public setGroupTransform(x: number, y: number, z: number, yaw = 0): void {
    this.tmpPos.set(x, y, z);
    this.tmpEuler.set(0, yaw, 0);
    this.tmpQuat.setFromEuler(this.tmpEuler);
    this.tmpScale.set(1, 1, 1);
    this.parentMat.compose(this.tmpPos, this.tmpQuat, this.tmpScale);
  }

  public add(
    geometry: THREE.BufferGeometry,
    material: THREE.Material,
    lx: number,
    ly: number,
    lz: number,
    sx: number,
    sy: number,
    sz: number,
    rotZ = 0,
    castShadow = false,
    tint?: number
  ): void {
    const key = `${geometry.uuid}|${material.uuid}|${castShadow ? 1 : 0}`;
    let bucket = this.buckets.get(key);
    if (!bucket) {
      bucket = { geometry, material, castShadow, entries: [] };
      this.buckets.set(key, bucket);
    }

    this.tmpPos.set(lx, ly, lz);
    this.tmpEuler.set(0, 0, rotZ);
    this.tmpQuat.setFromEuler(this.tmpEuler);
    this.tmpScale.set(sx, sy, sz);
    this.localMat.compose(this.tmpPos, this.tmpQuat, this.tmpScale);

    const matrix = new THREE.Matrix4().multiplyMatrices(this.parentMat, this.localMat);
    bucket.entries.push({
      matrix,
      color: tint !== undefined ? new THREE.Color(tint) : undefined,
    });
  }

  public flush(worldGroup: THREE.Group, isSoftwareGl: boolean): void {
    this.buckets.forEach((bucket) => {
      const count = bucket.entries.length;
      if (count === 0) return;
      const inst = new THREE.InstancedMesh(bucket.geometry, bucket.material, count);
      const hasColor = bucket.entries.some((e) => e.color !== undefined);
      const white = new THREE.Color(0xffffff);
      for (let i = 0; i < count; i++) {
        const entry = bucket.entries[i];
        inst.setMatrixAt(i, entry.matrix);
        if (hasColor) {
          inst.setColorAt(i, entry.color ?? white);
        }
      }
      inst.instanceMatrix.needsUpdate = true;
      if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
      inst.castShadow = bucket.castShadow && !isSoftwareGl;
      inst.receiveShadow = true;
      inst.computeBoundingSphere();
      worldGroup.add(inst);
    });
    this.buckets.clear();
  }
}

export function generateProceduralCity(
  worldGroup: THREE.Group,
  textures: ProceduralTextureSet,
  colliders: ColliderBox[],
  streetLightMats: THREE.MeshStandardMaterial[],
  track: <T extends { dispose: () => void }>(item: T) => T,
  isSoftwareGl: boolean,
  neonAccentMats: THREE.MeshStandardMaterial[] = streetLightMats,
  windowGlowMats: THREE.MeshStandardMaterial[] = streetLightMats
): ProceduralCityResult {
  const zoneCounts: Record<ZoneType, number> = {
    residential: 0,
    business: 0,
    historical: 0,
    industrial: 0,
  };
  const reservedBlocks = new Set<string>();
  const batcher = new StaticInstanceBatcher();

  // Shared unit geometries (smoother curved segments)
  const unitBox = track(new THREE.BoxGeometry(1, 1, 1));
  const hipRoofGeo = track(new THREE.ConeGeometry(0.72, 1, 4));
  hipRoofGeo.rotateY(Math.PI / 4);
  // The colonial reference uses elongated hipped ceramic roofs rather than
  // square pyramids. Shared ridge geometry keeps all houses instanced.
  const houseRoofGeo = track(new THREE.BufferGeometry());
  {
    const fl = [-0.5, -0.5, -0.5], fr = [0.5, -0.5, -0.5];
    const bl = [-0.5, -0.5, 0.5], br = [0.5, -0.5, 0.5];
    const rf = [0, 0.5, -0.22], rb = [0, 0.5, 0.22];
    const positions: number[] = [], uvs: number[] = [];
    const face = (a: number[], b: number[], c: number[], uv: number[]) => {
      positions.push(...a, ...b, ...c); uvs.push(...uv);
    };
    face(fl, rf, fr, [0,0, 0.5,1, 1,0]);
    face(bl, br, rb, [0,0, 1,0, 0.5,1]);
    face(fl, bl, rb, [0,0, 1,0, 0.78,1]);
    face(fl, rb, rf, [0,0, 0.78,1, 0.22,1]);
    face(fr, rf, rb, [0,0, 0.22,1, 0.78,1]);
    face(fr, rb, br, [0,0, 0.78,1, 1,0]);
    houseRoofGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    houseRoofGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    houseRoofGeo.computeVertexNormals();
  }
  const cylUnit = track(new THREE.CylinderGeometry(0.5, 0.5, 1, 20));
  const coneUnit = track(new THREE.ConeGeometry(0.52, 1, 20));

  // Shared Materials (consolidated so batcher maximizes draw-call merging!)
  const sidewalkMat = track(
    new THREE.MeshStandardMaterial({
      map: textures.sidewalk,
      color: 0xbcb5aa,
      roughness: 0.84,
      metalness: 0.04,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    })
  );
  const grassYardMat = track(
    new THREE.MeshStandardMaterial({ map: textures.grassYard, color: 0xc4cbb4, roughness: 0.94, metalness: 0.0 })
  );
  const concretePadMat = track(new THREE.MeshStandardMaterial({ map: textures.concrete, color: 0x878788, roughness: 0.88, metalness: 0.04 }));
  const concreteLightMat = track(new THREE.MeshStandardMaterial({ map: textures.concrete, color: 0xc5beb4, roughness: 0.82, metalness: 0.06 }));
  const darkSteelMat = track(new THREE.MeshStandardMaterial({ color: 0x1e242e, roughness: 0.38, metalness: 0.72 }));
  const darkTimberMat = track(new THREE.MeshStandardMaterial({ map: textures.bark, color: 0x8d6b4c, roughness: 0.86 }));
  const bayDoorMat = track(new THREE.MeshStandardMaterial({ color: 0x1c222a, roughness: 0.42, metalness: 0.55 }));
  const shopWindowMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x1c222a,
      emissive: 0xf7cf86,
      emissiveIntensity: 0.35,
      roughness: 0.14,
      metalness: 0.65,
    })
  );
  windowGlowMats.push(shopWindowMat);

  const roofTerracottaMat = track(
    new THREE.MeshStandardMaterial({ map: textures.roofTerracotta, color: 0xffffff, roughness: 0.84, metalness: 0.02 })
  );
  const roofSlateMat = track(new THREE.MeshStandardMaterial({ map: textures.stone, color: 0x777775, roughness: 0.84, metalness: 0.06 }));
  const roofRustMat = track(new THREE.MeshStandardMaterial({ map: textures.metal, color: 0xa76042, roughness: 0.78, metalness: 0.2 }));

  const crownGlowMat = track(
    new THREE.MeshStandardMaterial({ color: 0xfde68a, emissive: 0xf59e0b, emissiveIntensity: 0.9, roughness: 0.22 })
  );
  const neonCyanMat = track(
    new THREE.MeshStandardMaterial({ color: 0x7dd3fc, emissive: 0x0ea5e9, emissiveIntensity: 0.9, roughness: 0.22 })
  );
  const neonEmeraldMat = track(
    new THREE.MeshStandardMaterial({ color: 0x6ee7b7, emissive: 0x10b981, emissiveIntensity: 0.85, roughness: 0.22 })
  );
  const neonMagentaMat = track(
    new THREE.MeshStandardMaterial({ color: 0xf472b6, emissive: 0xdb2777, emissiveIntensity: 0.9, roughness: 0.22 })
  );
  neonAccentMats.push(crownGlowMat, neonCyanMat, neonEmeraldMat, neonMagentaMat);

  // Single instanced material per facade texture, tinted via per-instance color for crisp variety & minimal draw calls!
  const glassFacadeMat = track(
    new THREE.MeshStandardMaterial({
      map: textures.facadeGlass,
      emissive: 0xffffff,
      emissiveMap: textures.facadeGlassEmissive,
      emissiveIntensity: 0.0,
      color: 0xffffff,
      roughness: 0.27,
      metalness: 0.25,
      envMapIntensity: 0.0,
    })
  );
  const modernFacadeMat = track(
    new THREE.MeshStandardMaterial({
      map: textures.facadeModern,
      emissive: 0xffffff,
      emissiveMap: textures.facadeModernEmissive,
      emissiveIntensity: 0.0,
      color: 0xffffff,
      roughness: 0.65,
      metalness: 0.06,
      envMapIntensity: 0.0,
    })
  );
  windowGlowMats.push(glassFacadeMat, modernFacadeMat);
  // Match floors to building height, rather than using the same 20-story
  // window pattern on a 5m shop. Shared texture sources keep memory low.
  const facadeAtHeight = (source: THREE.MeshStandardMaterial, repeatY: number) => {
    const result = track(source.clone());
    if (source.map) {
      result.map = track(source.map.clone());
      result.map.repeat.y = repeatY;
      result.map.needsUpdate = true;
    }
    if (source.emissiveMap) {
      result.emissiveMap = track(source.emissiveMap.clone());
      result.emissiveMap.repeat.y = repeatY;
      result.emissiveMap.needsUpdate = true;
    }
    windowGlowMats.push(result);
    return result;
  };
  const midModernFacadeMat = facadeAtHeight(modernFacadeMat, 0.5);
  const lowModernFacadeMat = facadeAtHeight(modernFacadeMat, 0.25);
  const midGlassFacadeMat = facadeAtHeight(glassFacadeMat, 0.45);

  const resWallBaseMat = track(
    new THREE.MeshStandardMaterial({ map: textures.plaster, color: 0xffffff, roughness: 0.82, metalness: 0.03 })
  );
  const colonialBaseMat = track(
    new THREE.MeshStandardMaterial({ map: textures.facadeColonial, color: 0xffffff, roughness: 0.84 })
  );
  const awningBaseMat = track(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.64 }));
  const indBaseMat = track(
    new THREE.MeshStandardMaterial({ map: textures.facadeIndustrial, color: 0xffffff, roughness: 0.72, metalness: 0.24 })
  );
  const containerBaseMat = track(new THREE.MeshStandardMaterial({ map: textures.metal, color: 0xffffff, roughness: 0.6 }));

  const stackWhiteMat = track(new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.6 }));
  const stackRedMat = track(new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.55 }));
  const siloMetalMat = track(new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.34, metalness: 0.7 }));
  const fountainWaterMat = track(
    new THREE.MeshStandardMaterial({ color: 0x0ea5e9, roughness: 0.14, metalness: 0.35 })
  );
  const pierWoodMat = track(new THREE.MeshStandardMaterial({ map: textures.bark, color: 0xab8865, roughness: 0.85 }));
  const hullMat = track(new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.34 }));
  const cabinMat = track(new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.38 }));

  const glassTints = [0xe3edf0, 0xbdd6e3, 0xc9d5d7, 0xe8e0d1];
  const modernTints = [0xf4efe4, 0xe8e5de, 0xf0e4ce, 0xd2d2cc, 0xe2e8e9];
  const resWallTints = [0xf2e2c4, 0xead0c6, 0xd9dfe3, 0xdbe0cf, 0xe8cfa0, 0xede6da, 0xe8c7b0];
  const colonialTints = [0xf0e2c6, 0xe8c2b5, 0xcbd8df, 0xd5dac4, 0xe8cc99, 0xe6d3c7, 0xe8be9e, 0xf2eadb];
  const awningTints = [0x9e3b2e, 0x2c6482, 0xb8742b, 0x3e6b43, 0x6c4c48];
  const indTints = [0xbfb4a2, 0xa69c90, 0xd2ccc1, 0xa69a88];
  const containerTints = [0x9e3b2e, 0x2e6485, 0xb88628, 0x3f6e44];

  const registerCollider = (x: number, z: number, w: number, d: number, yaw = 0, pad = 0) => {
    colliders.push(makeObbCollider(x, z, w, d, yaw, pad));
  };

  const addBox = (
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    mat: THREE.Material,
    castShadow = false,
    tint?: number,
    rotZ = 0
  ) => {
    batcher.add(unitBox, mat, x, y, z, w, h, d, rotZ, castShadow, tint);
  };

  // ==================== 1. RENDER EVERY CITY BLOCK SIDEWALK / CURB PAD ====================
  if (CITY_BLOCKS.length > 0) {
    const blockPadGeo = track(new THREE.BoxGeometry(1, 0.16, 1));
    const blockPads = new THREE.InstancedMesh(blockPadGeo, sidewalkMat, CITY_BLOCKS.length);
    const dummy = new THREE.Object3D();
    CITY_BLOCKS.forEach((b, idx) => {
      dummy.position.set(b.cx, 0.04, b.cz);
      dummy.rotation.set(0, b.yaw, 0);
      dummy.scale.set(b.width, 1, b.depth);
      dummy.updateMatrix();
      blockPads.setMatrixAt(idx, dummy.matrix);
    });
    blockPads.instanceMatrix.needsUpdate = true;
    blockPads.receiveShadow = true;
    blockPads.computeBoundingSphere();
    worldGroup.add(blockPads);

    const grassBlocks = CITY_BLOCKS.filter((b) => b.zone === 'residential');
    const concBlocks = CITY_BLOCKS.filter((b) => b.zone === 'industrial');
    if (grassBlocks.length > 0) {
      const gInst = new THREE.InstancedMesh(unitBox, grassYardMat, grassBlocks.length);
      grassBlocks.forEach((b, idx) => {
        dummy.position.set(b.cx, 0.13, b.cz);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(Math.max(4, b.width - 7), 0.04, Math.max(4, b.depth - 7));
        dummy.updateMatrix();
        gInst.setMatrixAt(idx, dummy.matrix);
      });
      gInst.instanceMatrix.needsUpdate = true;
      gInst.receiveShadow = true;
      gInst.computeBoundingSphere();
      worldGroup.add(gInst);
    }
    if (concBlocks.length > 0) {
      const cInst = new THREE.InstancedMesh(unitBox, concretePadMat, concBlocks.length);
      concBlocks.forEach((b, idx) => {
        dummy.position.set(b.cx, 0.13, b.cz);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(Math.max(4, b.width - 5), 0.04, Math.max(4, b.depth - 5));
        dummy.updateMatrix();
        cInst.setMatrixAt(idx, dummy.matrix);
      });
      cInst.instanceMatrix.needsUpdate = true;
      cInst.receiveShadow = true;
      cInst.computeBoundingSphere();
      worldGroup.add(cInst);
    }
  }

  // ==================== 2. SIGNATURE LANDMARKS INSIDE RESERVED BLOCKS ====================
  const addColonialChurch = (x: number, z: number, yaw: number, scale = 1.0, twinTowers = true, withFountain = false) => {
    const blk = findBlockContaining(x, z);
    if (blk) reservedBlocks.add(blk.id);
    batcher.setGroupTransform(x, 0.12, z, yaw);
    const churchTint = colonialTints[7];
    const trimTint = awningTints[2];

    const nw = 20 * scale;
    const nh = 13 * scale;
    const nd = 28 * scale;
    addBox(0, nh * 0.5, 0, nw, nh, nd, colonialBaseMat, true, churchTint);
    batcher.add(hipRoofGeo, roofTerracottaMat, 0, nh + 2.3 * scale, 0, nw * 1.05, 4.6 * scale, nd * 1.04, 0, false);
    addBox(0, 3.2 * scale, nd * 0.5 + 0.25, 4.2 * scale, 6.4 * scale, 0.6, bayDoorMat);

    const towerOffsets = twinTowers ? [-nw * 0.38, nw * 0.38] : [0];
    towerOffsets.forEach((ox) => {
      const tw = 5.2 * scale;
      const th = (twinTowers ? 24 : 20) * scale;
      addBox(ox, th * 0.5, nd * 0.43, tw, th, tw, colonialBaseMat, true, churchTint);
      batcher.add(hipRoofGeo, roofTerracottaMat, ox, th + 3.0 * scale, nd * 0.43, tw * 1.05, 6.0 * scale, tw * 1.05);
      addBox(ox, th + 6.8 * scale, nd * 0.43, 0.3, 2.0 * scale, 0.3, awningBaseMat, false, trimTint);
      addBox(ox, th + 7.2 * scale, nd * 0.43, 1.2 * scale, 0.3, 0.3, awningBaseMat, false, trimTint);
    });

    if (withFountain) {
      batcher.add(cylUnit, concreteLightMat, 0, 0.55, nd * 0.5 + 16, 9.0, 1.1, 9.0);
      batcher.add(cylUnit, fountainWaterMat, 0, 0.72, nd * 0.5 + 16, 7.6, 0.9, 7.6);
    }

    registerCollider(x, z, nw, nd, yaw);
    zoneCounts.historical++;
  };

  const churchL = LANDMARKS.find((l) => l.kind === 'church')!;
  addColonialChurch(churchL.pos.x, churchL.pos.z - 6, 0, 1.02, true, true);
  addColonialChurch(570, 505, 0, 0.85, true, true);
  addColonialChurch(-25, -437, 0, 0.72, false, false);
  addColonialChurch(1117, -447, 0, 0.75, false, false);

  // Concessionária Costa de Aramar (glass showroom facing North toward avenue z=355)
  const dealerL = LANDMARKS.find((l) => l.kind === 'dealership')!;
  {
    const blk = findBlockContaining(dealerL.pos.x, dealerL.pos.z);
    if (blk) reservedBlocks.add(blk.id);
    const dx = dealerL.pos.x;
    const dz = dealerL.pos.z + 18; // building center behind arch at z=372 (front facade z=381)
    batcher.setGroupTransform(dx, 0.12, dz, Math.PI);
    // Paved driveway apron leading from the street through the arch into the showroom bay
    addBox(0, 0.03, 18.0, 14.0, 0.08, 22.0, concretePadMat);
    // Modern sleek glass showroom volume
    addBox(0, 5.2, 0, 34, 10.4, 18, glassFacadeMat, true, glassTints[0]);
    // Dark steel cantilevered roof canopy extending over entrance drop-off
    addBox(0, 10.6, 2.2, 36.4, 0.9, 23.2, darkSteelMat, true);
    // Side vertical architectural fins framing the showroom
    [-16.8, 16.8].forEach((ox) => addBox(ox, 5.2, 1.0, 1.2, 10.4, 20.0, darkSteelMat));
    // Glowing cyan neon fascia sign across the North entrance
    addBox(0, 11.4, 13.7, 26, 0.85, 0.65, neonCyanMat);
    addBox(0, 6.2, 13.2, 12.6, 0.35, 0.5, neonCyanMat);
    // Recessed open showroom entry bay facing North (+Z in yaw=PI local frame)
    addBox(0, 2.8, 9.05, 11.2, 5.6, 0.55, bayDoorMat);
    [-6.2, 6.2].forEach((ox) => addBox(ox, 2.8, 9.2, 0.9, 5.6, 1.4, darkSteelMat));
    // Flanked exterior illuminated display windows
    [-11.8, 11.8].forEach((ox) => addBox(ox, 2.6, 9.15, 7.6, 4.4, 0.25, shopWindowMat));
    // Solid collider kept slightly behind bay mouth so entrance/exit cutscenes glide cleanly inside
    registerCollider(dx, dz + 2.5, 34, 13);
  }

  // Oficina São Jerônimo (industrial workshop facing North toward street z=-145)
  const garageL = LANDMARKS.find((l) => l.kind === 'garage')!;
  {
    const blk = findBlockContaining(garageL.pos.x, garageL.pos.z);
    if (blk) reservedBlocks.add(blk.id);
    const gx = garageL.pos.x;
    const gz = garageL.pos.z + 18; // building center behind arch at z=-130 (front facade z=-121)
    batcher.setGroupTransform(gx, 0.12, gz, Math.PI);
    // Concrete driveway apron linking street directly to the garage bay
    addBox(0, 0.03, 17.5, 14.0, 0.08, 21.0, concretePadMat);
    // Main industrial garage body
    addBox(0, 4.6, 0, 28, 9.2, 18, darkSteelMat, true);
    addBox(0, 9.6, 1.2, 30.0, 1.0, 21.0, concreteLightMat);
    // Center primary open service bay facing North + twin flanking tool bays
    addBox(0, 2.75, 9.05, 9.8, 5.5, 0.55, bayDoorMat);
    [-9.5, 9.5].forEach((ox) => addBox(ox, 2.5, 9.05, 6.4, 5.0, 0.45, bayDoorMat));
    [-5.4, 5.4].forEach((ox) => addBox(ox, 2.8, 9.2, 0.85, 5.6, 1.2, concreteLightMat));
    // Glowing emerald neon fascia & bay header facing street
    addBox(0, 10.9, 11.4, 22, 1.15, 0.75, neonEmeraldMat);
    addBox(0, 5.8, 9.4, 10.6, 0.35, 0.5, neonEmeraldMat);
    // Solid collider kept slightly behind bay mouth so entrance/exit cutscenes glide cleanly inside
    registerCollider(gx, gz + 2.5, 28, 13);
  }

  // Network of Gas Stations & Pit Stops across all cities and highway (strictly inside construction lots)
  const gasLandmarks = LANDMARKS.filter((l) => l.kind === 'gas');
  gasLandmarks.forEach((gasL) => {
    const px = gasL.structurePos?.x ?? gasL.pos.x;
    const pz = gasL.structurePos?.z ?? gasL.pos.z;
    const blk = findBlockContaining(px, pz);
    if (blk) reservedBlocks.add(blk.id);
    const yaw = gasL.heading || 0;
    batcher.setGroupTransform(px, 0.12, pz, yaw);
    // Paved forecourt lot under the station (leaves street completely clear)
    addBox(0, -0.04, -1, 23, 0.12, 25, concretePadMat);
    // Canopy & glowing fascia
    addBox(0, 5.2, 4, 22, 0.9, 14, awningBaseMat, false, awningTints[0]);
    addBox(0, 5.25, 11.05, 22.1, 0.34, 0.25, crownGlowMat);
    [-6.5, 6.5].forEach((ox) => {
      batcher.add(cylUnit, concreteLightMat, ox, 2.6, 4, 0.85, 5.2, 0.85);
      addBox(ox * 0.45, 0.95, 4, 1.2, 1.9, 0.9, crownGlowMat);
    });
    // Convenience store / office rear block + properly rotated world collider
    addBox(0, 2.1, -9, 18, 4.2, 8, modernFacadeMat, false, modernTints[0]);
    const offX = px - 9 * Math.sin(yaw);
    const offZ = pz - 9 * Math.cos(yaw);
    registerCollider(offX, offZ, 18, 8, yaw);
  });

  // Aeroporto Hangars & Control Tower
  const airportYaw = Math.atan2(435, 130);
  const hangarArchGeo = track(new THREE.CylinderGeometry(10, 10, 34, 20, 1, false, 0, Math.PI));
  hangarArchGeo.rotateZ(Math.PI / 2);
  hangarArchGeo.rotateY(Math.PI / 2);
  const addAirportHangar = (x: number, z: number, yaw: number) => {
    batcher.setGroupTransform(x, 0.08, z, yaw);
    addBox(0, 4.2, 0, 20, 8.4, 34, indBaseMat, true, indTints[2]);
    batcher.add(hangarArchGeo, concreteLightMat, 0, 8.4, 0, 1, 0.55, 1);
    registerCollider(x, z, 20, 34, yaw);
    zoneCounts.industrial++;
  };
  addAirportHangar(-460, 775, airportYaw);
  addAirportHangar(-360, 805, airportYaw);
  {
    const tx = -235;
    const tz = 842;
    batcher.setGroupTransform(tx, 0.08, tz, airportYaw);
    addBox(0, 5.5, 0, 18, 11, 40, glassFacadeMat, true, glassTints[0]);
    batcher.add(cylUnit, concreteLightMat, 0, 12, 26, 6.8, 24, 6.8);
    batcher.add(cylUnit, glassFacadeMat, 0, 26, 26, 10.5, 5, 10.5, 0, false, glassTints[1]);
    batcher.add(coneUnit, darkSteelMat, 0, 29.8, 26, 11.2, 2.8, 11.2);
    registerCollider(tx, tz, 18, 40, airportYaw);
    zoneCounts.industrial++;
  }

  // Waterfront Piers & Boats (anchored on true shoreline, extending east/southeast into Atlantic water)
  const addPierWithBoat = (px: number, pz: number, yaw: number, length: number) => {
    batcher.setGroupTransform(px, -0.45, pz, yaw);
    addBox(0, 0, length * 0.5, 8, 0.7, length, pierWoodMat);
    addBox(7.5, -0.7, length * 0.72, 4.2, 1.6, 11.5, hullMat);
    addBox(7.5, 0.6, length * 0.72, 2.8, 1.5, 4.4, cabinMat);
  };
  addPierWithBoat(802, 535, 0.97, 54);
  addPierWithBoat(738, 634, 0.97, 56);
  addPierWithBoat(1442, -495, Math.PI * 0.5, 56);
  addPierWithBoat(1382, -305, Math.PI * 0.5, 56);
  // Orla do Rio Norte riverfront observation decks & boats
  addPierWithBoat(105, 122, Math.PI, 34);
  addPierWithBoat(255, 120, Math.PI, 36);
  addPierWithBoat(435, 155, Math.PI, 32);

  // ==================== 3. BLOCK-BY-BLOCK ARCHITECTURAL BUILDERS ====================
  let totalPlaced = 0;
  let globalIdx = 1;

  const spawnHouse = (x: number, z: number, w: number, d: number, yaw: number, idx: number) => {
    const isSobrado = seeded(idx * 3.17) > 0.52;
    const h = isSobrado ? 7.6 + seeded(idx * 2.9) * 1.8 : 4.2 + seeded(idx * 2.9) * 1.2;
    batcher.setGroupTransform(x, 0.12, z, yaw);
    const roofMat = idx % 6 === 0 ? roofSlateMat : roofTerracottaMat;
    addBox(0, h * 0.5, 0, w, h, d, resWallBaseMat, false, resWallTints[idx % resWallTints.length]);
    batcher.add(houseRoofGeo, roofMat, 0, h + 1.10, 0, w * 1.09, 2.2, d * 1.09);
    addBox(0, 1.4, d * 0.5 + 0.11, w * 0.46, 1.5, 0.2, shopWindowMat);
    if (isSobrado) {
      addBox(0, h * 0.54, d * 0.5 + 0.9, w * 0.7, 0.35, 1.8, concreteLightMat);
      addBox(0, h * 0.54 + 0.65, d * 0.5 + 1.7, w * 0.7, 0.85, 0.2, darkSteelMat);
      addBox(0, h * 0.76, d * 0.5 + 0.11, w * 0.52, 1.4, 0.2, shopWindowMat);
    } else {
      addBox(0, 3.0, d * 0.5 + 0.9, w * 0.76, 0.32, 1.8, roofMat);
      addBox(-w * 0.3, 1.5, d * 0.5 + 1.6, 0.32, 3.0, 0.32, concreteLightMat);
      addBox(w * 0.3, 1.5, d * 0.5 + 1.6, 0.32, 3.0, 0.32, concreteLightMat);
    }
    registerCollider(x, z, w, d, yaw);
    zoneCounts.residential++;
    totalPlaced++;
  };

  const spawnColonial = (x: number, z: number, w: number, d: number, yaw: number, idx: number) => {
    const isSobrado = seeded(idx * 5.23) > 0.44;
    const h = isSobrado ? 8.2 + seeded(idx * 1.9) * 1.8 : 4.8 + seeded(idx * 1.9) * 1.1;
    batcher.setGroupTransform(x, 0.12, z, yaw);
    addBox(0, h * 0.5, 0, w, h, d, colonialBaseMat, false, colonialTints[idx % colonialTints.length]);
    batcher.add(houseRoofGeo, roofTerracottaMat, 0, h + 1.20, 0, w * 1.1, 2.4, d * 1.1);
    if (isSobrado) {
      addBox(0, h * 0.55, d * 0.5 + 0.75, w * 0.84, 0.34, 1.5, darkTimberMat);
      addBox(0, h * 0.55 + 0.65, d * 0.5 + 1.4, w * 0.84, 0.9, 0.22, darkTimberMat);
    }
    registerCollider(x, z, w, d, yaw);
    zoneCounts.historical++;
    totalPlaced++;
  };

  const spawnBusinessBuilding = (
    x: number,
    z: number,
    w: number,
    d: number,
    yaw: number,
    idx: number,
    kind: 'high' | 'mid' | 'shop' | 'low'
  ) => {
    batcher.setGroupTransform(x, 0.12, z, yaw);
    if (kind === 'high') {
      const h = 38 + seeded(idx * 6.1) * 30;
      const podiumH = Math.min(6.8, h * 0.18);
      const crownNeon = idx % 5 === 0 ? neonCyanMat : concreteLightMat;
      addBox(0, podiumH * 0.5, 0, w + 1.6, podiumH, d + 1.6, darkSteelMat);
      addBox(0, podiumH + 0.25, 0, w + 1.75, 0.45, d + 1.75, crownNeon);
      if (idx % 4 === 0) {
        // Sleek cylindrical glass skyscraper (breaks square silhouette monotony!)
        const diam = Math.min(w, d) * 0.96;
        batcher.add(cylUnit, glassFacadeMat, 0, podiumH + (h - podiumH) * 0.5, 0, diam, h - podiumH, diam, 0, true, glassTints[idx % glassTints.length]);
        batcher.add(cylUnit, crownNeon, 0, h - 0.5, 0, diam + 0.5, 0.85, diam + 0.5);
        batcher.add(cylUnit, concretePadMat, 0, h + 1.4, 0, diam * 0.62, 2.8, diam * 0.62);
      } else if (idx % 2 === 0) {
        addBox(0, podiumH + (h - podiumH) * 0.5, 0, w, h - podiumH, d, glassFacadeMat, true, glassTints[idx % glassTints.length]);
        addBox(0, h + 1.6, 0, w * 0.6, 3.2, d * 0.6, concretePadMat);
        addBox(0, h - 0.5, 0, w + 0.45, 0.85, d + 0.45, crownNeon);
      } else {
        addBox(0, podiumH + (h - podiumH) * 0.5, 0, w, h - podiumH, d, modernFacadeMat, true, modernTints[idx % modernTints.length]);
        addBox(0, h + 1.6, 0, w * 0.6, 3.2, d * 0.6, concretePadMat);
        addBox(0, h - 0.5, 0, w + 0.45, 0.85, d + 0.45, crownNeon);
      }
      // Street-level concrete slabs, balcony bands and narrow vertical accents
      // evoke the residential towers on the Aracaju shoreline.
      if (idx % 4 !== 0) {
        const bands = isSoftwareGl ? 3 : 5;
        for (let k = 1; k <= bands; k++) {
          const by = podiumH + (h - podiumH) * k / (bands + 1);
          addBox(0, by, d * 0.5 + 0.20, w + 0.18, 0.22, 0.65, concreteLightMat);
          addBox(0, by, -d * 0.5 - 0.20, w + 0.18, 0.22, 0.65, concreteLightMat);
        }
      }
    } else if (kind === 'shop') {
      const h = 5.4 + seeded(idx * 6.1) * 2.2;
      const shopNeon = idx % 3 === 0 ? neonMagentaMat : idx % 2 === 0 ? crownGlowMat : neonCyanMat;
      addBox(0, h * 0.5, 0, w, h, d, lowModernFacadeMat, false, modernTints[idx % modernTints.length]);
      addBox(0, 1.8, d * 0.5 + 0.12, w * 0.84, 2.7, 0.2, shopWindowMat);
      addBox(0, 3.55, d * 0.5 + 1.15, w * 0.9, 0.5, 2.2, awningBaseMat, false, awningTints[idx % awningTints.length]);
      addBox(0, h - 0.55, d * 0.5 + 0.22, w * 0.78, 0.85, 0.25, shopNeon);
    } else {
      const h = kind === 'mid' ? 16 + seeded(idx * 6.1) * 12 : 9.2 + seeded(idx * 6.1) * 4.5;
      const useGlass = kind === 'mid' && idx % 3 === 0;
      addBox(
        0,
        h * 0.5,
        0,
        w,
        h,
        d,
        useGlass ? midGlassFacadeMat : kind === 'mid' ? midModernFacadeMat : lowModernFacadeMat,
        kind === 'mid',
        useGlass ? glassTints[idx % glassTints.length] : modernTints[idx % modernTints.length]
      );
      addBox(0, h + 0.45, 0, w * 0.96, 0.9, d * 0.96, concretePadMat);
      addBox(0, 1.9, d * 0.5 + 0.14, w * 0.62, 3.4, 0.28, darkSteelMat);
      if (kind === 'mid') {
        addBox(-w * 0.22, h + 1.5, 0, w * 0.25, 1.4, d * 0.28, concreteLightMat);
        for (let k = 1; k <= 3; k++) {
          const y = h * k / 4;
          addBox(0, y, d * 0.5 + 0.23, w + 0.16, 0.24, 0.75, concreteLightMat);
        }
      }
    }
    registerCollider(x, z, w, d, yaw);
    zoneCounts.business++;
    totalPlaced++;
  };

  const spawnIndustrialHall = (x: number, z: number, w: number, d: number, yaw: number, idx: number, isLarge: boolean) => {
    const h = isLarge ? 12 + seeded(idx * 5.7) * 5.5 : 6.8 + seeded(idx * 5.7) * 2.4;
    batcher.setGroupTransform(x, 0.12, z, yaw);
    addBox(0, h * 0.5, 0, w, h, d, indBaseMat, isLarge, indTints[idx % indTints.length]);
    if (isLarge) {
      const ridgeCount = Math.max(2, Math.floor(w / 14));
      const ridgeW = w / ridgeCount;
      for (let i = 0; i < ridgeCount; i++) {
        const rx = -w * 0.5 + ridgeW * (i + 0.5);
        addBox(rx, h + 1.0, 0, ridgeW * 0.9, 2.2, d + 0.4, roofRustMat, false, undefined, 0.14);
      }
      if (idx % 3 === 0) {
        const sh = 34 + (idx % 3) * 6;
        batcher.add(cylUnit, stackWhiteMat, w * 0.36, sh * 0.5, -d * 0.32, 4.2, sh, 4.2);
        batcher.add(cylUnit, stackRedMat, w * 0.36, sh - 5, -d * 0.32, 4.45, 5.5, 4.45);
      } else if (idx % 3 === 1) {
        [-w * 0.25, 0].forEach((ox) => {
          batcher.add(cylUnit, siloMetalMat, ox, (h + 5) * 0.5, -d * 0.5 - 3.8, 6.5, h + 5, 6.5);
          batcher.add(coneUnit, darkSteelMat, ox, h + 6.2, -d * 0.5 - 3.8, 6.8, 2.4, 6.8);
        });
      }
    } else {
      addBox(0, h + 0.65, 0, w + 0.6, 1.3, d + 0.6, roofRustMat);
      addBox(0, 2.3, d * 0.5 + 0.15, w * 0.45, 4.6, 0.28, bayDoorMat);
      if (idx % 2 === 0 && w > 18) {
        addBox(w * 0.5 + 2.8, 1.8, 0, 3.6, 3.6, 8.2, containerBaseMat, false, containerTints[idx % containerTints.length]);
      }
    }
    registerCollider(x, z, w, d, yaw);
    zoneCounts.industrial++;
    totalPlaced++;
  };

  const yardTrees: Array<{ x: number; z: number; s: number }> = [];

  CITY_BLOCKS.forEach((block, bIdx) => {
    if (reservedBlocks.has(block.id)) return;
    const minX = block.cx - block.width * 0.5;
    const maxX = block.cx + block.width * 0.5;
    const minZ = block.cz - block.depth * 0.5;
    const maxZ = block.cz + block.depth * 0.5;
    const setback = 3.2;

    if (block.zone === 'industrial') {
      const innerW = block.width - setback * 2;
      const innerD = block.depth - setback * 2;
      const useSingleLarge = seeded(bIdx * 7.13) > 0.35 || innerW < 62;
      if (useSingleLarge) {
        const fw = Math.min(innerW - 6, 48);
        const fd = Math.min(innerD - 10, 34);
        if (isClearOfRoads(block.cx, block.cz, Math.hypot(fw, fd) * 0.45)) {
          spawnIndustrialHall(block.cx, block.cz, fw, fd, 0, globalIdx++, true);
        }
      } else {
        const cw = (innerW - 10) * 0.5;
        const cd = (innerD - 10) * 0.5;
        const offs = [
          [-cw * 0.5 - 3, -cd * 0.5 - 3, Math.PI],
          [cw * 0.5 + 3, -cd * 0.5 - 3, Math.PI],
          [-cw * 0.5 - 3, cd * 0.5 + 3, 0],
          [cw * 0.5 + 3, cd * 0.5 + 3, 0],
        ];
        offs.forEach(([ox, oz, yaw]) => {
          const lx = block.cx + ox;
          const lz = block.cz + oz;
          if (isClearOfRoads(lx, lz, Math.min(cw, cd) * 0.48)) {
            spawnIndustrialHall(lx, lz, Math.min(cw - 4, 24), Math.min(cd - 4, 18), yaw, globalIdx++, false);
          }
        });
      }
      return;
    }

    if (block.zone === 'business') {
      const isOrlaBlock = block.id.startsWith('ar-orla-') || block.id === 'ar-blk-7-0' || block.id.startsWith('ar-res-pocket-');
      if (isOrlaBlock) {
        const orlaSetback = 2.8;
        const innerW = block.width - orlaSetback * 2;
        const innerD = block.depth - orlaSetback * 2;
        const cols = Math.max(3, Math.floor(innerW / 21));
        const rows = Math.max(3, Math.floor(innerD / 21));
        const cellW = innerW / cols;
        const cellD = innerD / rows;
        for (let r = 0; r < rows; r++) {
          for (let c = 0; c < cols; c++) {
            const lx = minX + orlaSetback + (c + 0.5) * cellW;
            const lz = minZ + orlaSetback + (r + 0.5) * cellD;
            const yaw = r === 0 ? Math.PI : r === rows - 1 ? 0 : c === 0 ? -Math.PI * 0.5 : Math.PI * 0.5;
            const facesBoardwalk = block.id.startsWith('ar-orla-norte-') || block.id.startsWith('ar-orla-sul-')
              ? r === 0 || r === rows - 1
              : r === rows - 1 || c === cols - 1;
            const kind: 'mid' | 'shop' | 'low' = facesBoardwalk
              ? (r + c) % 2 === 0
                ? 'shop'
                : 'low'
              : (r + c) % 2 === 0
              ? 'mid'
              : 'low';
            const bw = Math.min(cellW - 3.5, 18);
            const bd = Math.min(cellD - 3.5, 15);
            if (isClearOfRoads(lx, lz, Math.max(bw, bd) * 0.44)) {
              spawnBusinessBuilding(lx, lz, bw, bd, yaw, globalIdx++, kind);
            }
          }
        }
        yardTrees.push({ x: block.cx - 6, z: block.cz, s: 0.85 });
        yardTrees.push({ x: block.cx + 6, z: block.cz, s: 0.82 });
        return;
      }

      const roll = seeded(bIdx * 4.31);
      if (roll < 0.32 * block.density && block.width >= 58 && block.depth >= 58) {
        const tw = Math.min(28, block.width * 0.36);
        const td = Math.min(28, block.depth * 0.36);
        const ox = seeded(bIdx * 2.1) > 0.5 ? block.width * 0.14 : 0;
        if (isClearOfRoads(block.cx + ox, block.cz, Math.max(tw, td) * 0.45)) {
          spawnBusinessBuilding(block.cx + ox, block.cz, tw, td, 0, globalIdx++, 'high');
        }
        if (block.width > 74 && isClearOfRoads(block.cx - block.width * 0.25, block.cz + block.depth * 0.18, 9.5)) {
          spawnBusinessBuilding(block.cx - block.width * 0.25, block.cz + block.depth * 0.18, 18, 16, 0, globalIdx++, 'shop');
        }
      } else {
        const innerW = block.width - setback * 2;
        const innerD = block.depth - setback * 2;
        const cols = Math.max(2, Math.floor(innerW / 32));
        const rows = Math.max(2, Math.floor(innerD / 30));
        const cellW = innerW / cols;
        const cellD = innerD / rows;
        for (let r = 0; r < rows; r++) {
          for (let c = 0; c < cols; c++) {
            const isEdge = r === 0 || r === rows - 1 || c === 0 || c === cols - 1;
            if (!isEdge) continue;
            const lx = minX + setback + (c + 0.5) * cellW;
            const lz = minZ + setback + (r + 0.5) * cellD;
            const yaw = r === 0 ? Math.PI : r === rows - 1 ? 0 : c === 0 ? -Math.PI * 0.5 : Math.PI * 0.5;
            const kRoll = seeded(globalIdx * 3.7);
            const kind = kRoll < 0.16 && block.density > 0.85 ? 'high' : kRoll < 0.54 ? 'mid' : kRoll < 0.8 ? 'shop' : 'low';
            const bw = Math.min(cellW - 4.5, 22);
            const bd = Math.min(cellD - 4.5, 19);
            if (isClearOfRoads(lx, lz, Math.max(bw, bd) * 0.45)) {
              spawnBusinessBuilding(lx, lz, bw, bd, yaw, globalIdx++, kind);
            }
          }
        }
      }
      return;
    }

    const isHist = block.zone === 'historical';
    const lotD = isHist ? 14 : 15;
    const lotSpan = isHist ? 16 : 20;
    const innerW = block.width - setback * 2;
    const innerD = block.depth - setback * 2;

    const nxCount = Math.max(2, Math.floor(innerW / lotSpan));
    const stepX = innerW / nxCount;
    for (let i = 0; i < nxCount; i++) {
      const lx = minX + setback + (i + 0.5) * stepX;
      const bw = Math.min(stepX - (isHist ? 2.2 : 4.2), isHist ? 14 : 15);
      const bd = Math.min(lotD, innerD * 0.34);

      const nz = minZ + setback + bd * 0.5;
      if (isClearOfRoads(lx, nz, Math.max(bw, bd) * 0.46)) {
        if (isHist) spawnColonial(lx, nz, bw, bd, Math.PI, globalIdx++);
        else spawnHouse(lx, nz, bw, bd, Math.PI, globalIdx++);
      }
      const sz = maxZ - setback - bd * 0.5;
      if (isClearOfRoads(lx, sz, Math.max(bw, bd) * 0.46)) {
        if (isHist) spawnColonial(lx, sz, bw, bd, 0, globalIdx++);
        else spawnHouse(lx, sz, bw, bd, 0, globalIdx++);
      }
    }

    const sideSpace = innerD - lotD * 2 - 6;
    if (sideSpace >= 16) {
      const nzCount = Math.max(1, Math.floor(sideSpace / (lotSpan * 0.95)));
      const stepZ = sideSpace / nzCount;
      for (let j = 0; j < nzCount; j++) {
        const lz = minZ + setback + lotD + 3 + (j + 0.5) * stepZ;
        const bw = Math.min(stepZ - (isHist ? 2.2 : 4.2), isHist ? 13 : 14);
        const bd = Math.min(lotD, innerW * 0.32);

        const wx = minX + setback + bd * 0.5;
        if (isClearOfRoads(wx, lz, Math.max(bw, bd) * 0.46)) {
          if (isHist) spawnColonial(wx, lz, bw, bd, -Math.PI * 0.5, globalIdx++);
          else spawnHouse(wx, lz, bw, bd, -Math.PI * 0.5, globalIdx++);
        }
        const ex = maxX - setback - bd * 0.5;
        if (isClearOfRoads(ex, lz, Math.max(bw, bd) * 0.46)) {
          if (isHist) spawnColonial(ex, lz, bw, bd, Math.PI * 0.5, globalIdx++);
          else spawnHouse(ex, lz, bw, bd, Math.PI * 0.5, globalIdx++);
        }
      }
    }

    if (!isHist && block.width > 58 && block.depth > 58) {
      yardTrees.push({
        x: block.cx + (seeded(bIdx * 1.7) - 0.5) * 14,
        z: block.cz + (seeded(bIdx * 2.9) - 0.5) * 14,
        s: 0.72 + seeded(bIdx * 4.1) * 0.35,
      });
    }
  });

  // Fill selected vacant urban lots of Aramar, retaining waterfronts, parks,
  // historic buildings and the airfield. Existing materials/batches are reused.
  const infillLots: Array<{x:number;z:number;w:number;d:number;inside:boolean}> = [];
  const candidates: Array<{x:number;z:number;inside:boolean;score:number}> = [];
  for (let z=190;z<955;z+=20) for(let x=-580;x<870;x+=20) {
    const zone = getZoneAt(x,z);
    if (zone ? zone.cityId !== 'aramar' || (zone.zone !== 'business' && zone.zone !== 'residential') : getRegionalTerritoryAt(x,z)!=='aramar') continue;
    const block = findBlockContaining(x,z);
    if (block && reservedBlocks.has(block.id)) continue;
    // Leave a proportion of residential courtyards green; favour gaps along streets.
    if (block && zone?.zone === 'residential' && seeded(x*17+z*23)<.65) continue;
    const rd = getClosestRoadDistance(x,z);
    if (rd<12 || rd>49) continue;
    candidates.push({x,z,inside:Boolean(block),score:(block?1:0)+seeded(x*3.4+z*2.1)});
  }
  candidates.sort((a,b)=>a.score-b.score);
  const cap = isSoftwareGl ? 46 : 70;
  for (const c of candidates) {
    if(infillLots.length>=cap) break;
    const {x,z,inside}=c;
    const zone=getZoneAt(x,z);
    const b = 12 + Math.floor(seeded(x+z*1.3)*5);
    const w=b, d=b+2;
    const ex=w/2+3.5, ez=d/2+3.5;
    // Check full footprint, not only center; keep reserved attractions intact.
    if (colliders.some(p=>p.minX<x+ex+3&&p.maxX>x-ex-3&&p.minZ<z+ez+3&&p.maxZ>z-ez-3)) continue;
    const corners=[[-ex,-ez],[-ex,ez],[ex,-ez],[ex,ez],[0,0]];
    if(corners.some(([dx,dz])=>{
      const tx=x+dx,tz=z+dz;
      const district=getZoneAt(tx,tz);
      return (district ? district.cityId!=='aramar' || district.zone==='industrial'||district.zone==='historical' : getRegionalTerritoryAt(tx,tz)!=='aramar') || isWaterAt(tx,tz)||isBeachSandAt(tx,tz)||
        isInsideAirportApron(tx,tz,15)||isInsideAutodromoComplex(tx,tz)||getClosestRoadDistance(tx,tz)<4;
    })) continue;
    if(LANDMARKS.some(l=>Math.hypot(l.pos.x-x,l.pos.z-z)<39 ||
       (l.structurePos && Math.hypot(l.structurePos.x-x,l.structurePos.z-z)<39)) ||
       PHOTO_SPOTS.some(p=>Math.hypot(p.pos.x-x,p.pos.z-z)<24) ||
       RURAL_HOMESTEADS.some(h=>Math.hypot(h.x-x,h.z-z)<23) ||
       STUNT_RAMPS.some(r=>Math.hypot(r.x-x,r.z-z)<r.targetDist+25) ||
       SMASH_BILLBOARDS.some(b=>Math.hypot(b.x-x,b.z-z)<24)) continue;
    if(infillLots.some(p=>Math.hypot(p.x-x,p.z-z)<25)) continue;
    if(!inside){
      batcher.setGroupTransform(x,0,z);
      addBox(0,.075,0,w+5,.15,d+5,sidewalkMat);
    }
    const kind=zone?.zone==='business' && infillLots.length%7===0?'high':
      (!zone || zone.zone==='residential') && infillLots.length%3===0?'low':'mid';
    spawnBusinessBuilding(x,z,w,d,0,globalIdx++,kind);
    // Preserve existing trees except where they would intersect a new building.
    for(let i=yardTrees.length-1;i>=0;i--) {
      const t=yardTrees[i];
      if(Math.abs(x-t.x)<ex+2&&Math.abs(z-t.z)<ez+2) yardTrees.splice(i,1);
    }
    infillLots.push({x,z,w,d,inside});
  }
  worldGroup.userData.aramarInfillLots=infillLots;

  // Flush all batched city geometry into ~25 ultra-fast InstancedMesh draw calls!
  batcher.flush(worldGroup, isSoftwareGl);

  // Courtyard trees in 2 instanced draw calls with smooth organic multi-lobe canopies
  if (yardTrees.length > 0) {
    const tGeo = track(new THREE.CylinderGeometry(0.28, 0.5, 5.5, 10));
    const tMat = track(new THREE.MeshStandardMaterial({ color: 0x6b4f35, roughness: 0.92 }));
    const lobeA = new THREE.IcosahedronGeometry(2.55, 2);
    const lobeB = new THREE.IcosahedronGeometry(2.15, 2);
    lobeB.translate(1.25, 0.6, 0.65);
    const lobeC = new THREE.IcosahedronGeometry(2.1, 2);
    lobeC.translate(-1.2, 0.45, -0.7);
    const cGeo = track(mergeGeometries([lobeA, lobeB, lobeC], false)!);
    lobeA.dispose();
    lobeB.dispose();
    lobeC.dispose();
    cGeo.computeVertexNormals();
    const cMat = track(new THREE.MeshStandardMaterial({ color: 0x2f6b2f, roughness: 0.86 }));
    const tInst = new THREE.InstancedMesh(tGeo, tMat, yardTrees.length);
    const cInst = new THREE.InstancedMesh(cGeo, cMat, yardTrees.length);
    const dObj = new THREE.Object3D();
    const cTmp = new THREE.Color();
    yardTrees.forEach((tr, idx) => {
      dObj.position.set(tr.x, 2.75 * tr.s, tr.z);
      dObj.scale.set(tr.s, tr.s, tr.s);
      dObj.rotation.set(0, idx * 1.1, 0);
      dObj.updateMatrix();
      tInst.setMatrixAt(idx, dObj.matrix);
      dObj.position.set(tr.x, 5.8 * tr.s, tr.z);
      dObj.scale.set(tr.s * 1.05, tr.s * 0.9, tr.s * 1.05);
      dObj.updateMatrix();
      cInst.setMatrixAt(idx, dObj.matrix);
      cTmp.setHSL(0.28 + (idx % 5) * 0.014, 0.46, 0.25 + (idx % 4) * 0.035);
      cInst.setColorAt(idx, cTmp);
    });
    tInst.instanceMatrix.needsUpdate = true;
    cInst.instanceMatrix.needsUpdate = true;
    if (cInst.instanceColor) cInst.instanceColor.needsUpdate = true;
    tInst.computeBoundingSphere();
    cInst.computeBoundingSphere();
    worldGroup.add(tInst, cInst);
  }

  return {
    placedBuildings: totalPlaced,
    zoneCounts,
  };
}
