import * as THREE from 'three';
import type { ProceduralTextureSet } from './textures';
import { BARRA_TERMINAL, getClosestRoadDistance, getTerrainHeightAt, getZoneAt, isWaterAt, LANDMARKS, RURAL_HOMESTEADS } from './worldLayout';
import { makeObbCollider, makeCircleCollider, type ColliderBox } from './proceduralCity';
import { SMASH_BILLBOARDS, STUNT_RAMPS } from './stuntsData';

type Track = <T extends { dispose(): void }>(item: T) => T;
type Point = { x: number; z: number };
const seed = (n: number) => {
  const v = Math.sin(n * 12.9898 + 78.233) * 43758.5453;
  return v - Math.floor(v);
};

export function buildBarraCoast(world: THREE.Group, colliders: ColliderBox[], track: Track, lowDetail: boolean, textures: ProceduralTextureSet) {
  const port = new THREE.Group();
  port.name = 'barra_port_terminal';
  const mangrove = new THREE.Group();
  mangrove.name = 'barra_mangrove_reserve';
  world.add(port, mangrove);

  const cube = track(new THREE.BoxGeometry(1, 1, 1));
  const cylinder = track(new THREE.CylinderGeometry(.5, .5, 1, 6));
  const canopy = track(new THREE.IcosahedronGeometry(1, 1));
  const materials = new Map<number, THREE.MeshStandardMaterial>();
  const material = (color: number) => {
    const map = color === 0x6b5340 ? textures.bark :
      color === 0x3b6235 || color === 0x4c743d ? textures.foliage :
      [0xa54e39,0x486a7d,0xbc913e,0x4e6268,0x49555a].includes(color) ? textures.metal :
      [0x777b79,0x696e6c,0x4d5352].includes(color) ? textures.concrete :
      color === 0xc7c9bd ? textures.plaster : undefined;
    if (!materials.has(color)) materials.set(color, track(new THREE.MeshStandardMaterial({ color, map: map ?? null, roughness: .85 })));
    return materials.get(color)!;
  };
  const dummy = new THREE.Object3D();
  const up = new THREE.Vector3(0, 1, 0);
  type Bucket = { group: THREE.Group; geo: THREE.BufferGeometry; mat: THREE.Material; transforms: THREE.Matrix4[] };
  const batches = new Map<string, Bucket>();
  function instance(group: THREE.Group, geo: THREE.BufferGeometry, color: number) {
    const mat = material(color);
    const key = group.name + geo.uuid + mat.uuid;
    let batch = batches.get(key);
    if (!batch) { batch = { group, geo, mat, transforms: [] }; batches.set(key, batch); }
    dummy.updateMatrix();
    batch.transforms.push(dummy.matrix.clone());
  }
  function box(x: number, y: number, z: number, w: number, h: number, d: number, color: number, yaw = 0) {
    dummy.position.set(x, y, z); dummy.rotation.set(0, yaw, 0); dummy.scale.set(w, h, d);
    instance(port, cube, color);
  }
  function branch(a: THREE.Vector3, b: THREE.Vector3, radius: number) {
    dummy.position.copy(a).lerp(b, .5);
    const delta = b.clone().sub(a);
    dummy.quaternion.setFromUnitVectors(up, delta.clone().normalize());
    dummy.scale.set(radius * 2, delta.length(), radius * 2);
    instance(mangrove, cylinder, 0x6b5340);
  }
  const t = BARRA_TERMINAL;
  // Low, drivable concrete apron beneath the new access road.
  box((t.minX+t.maxX)/2, .015, (t.minZ+t.maxZ)/2, t.maxX-t.minX, .14, t.maxZ-t.minZ, 0x777b79);
  // A fishing warehouse and small cargo stacks keep the road and central yard clear.
  box(1282, 3.8, -238, 23, 7.6, 8, 0xc7c9bd);
  box(1282, 7.8, -238, 24, .6, 9, 0x4e6268);
  box(1282, 2.5, -233.93, 9, 5, .12, 0x49555a);
  colliders.push(makeObbCollider(1282,-238,23,8));
  const containerColors = [0xa54e39, 0x486a7d, 0xbc913e];
  for (let i = 0; i < 3; i++) {
    const x = 1273+i*10.7;
    box(x, 1.45, -209, 9.4, 2.8, 5.1, containerColors[i]);
    if (i === 1) box(x, 4.25, -209, 9.4, 2.8, 5.1, containerColors[0]);
    colliders.push(makeObbCollider(x,-209,9.4,5.1));
  }
  // Real waterfront silhouette: pier, gantry, mooring posts and fishing boats.
  box(1332,.1,-224,55,1.15,12,0x696e6c);
  for (const x of [1312, 1329, 1346, 1357]) {
    for (const z of [-229,-219]) box(x,-1.25,z,1.1,3.3,1.1,0x4d5352);
  }
  // Restrict access to the non-drivable pier before the water boundary.
  box(1306,.6,-224,.6,1.15,14,0x56666a);
  colliders.push(makeObbCollider(1306,-224,.6,14));
  for (const x of [1342,1356]) for (const z of [-228,-220]) box(x,8,z,.8,16,.8,0xd9a52c);
  box(1349,16,-224,28,1.15,1.7,0xd9a52c);
  box(1358,12.1,-224,.15,6,.15,0x414b4d);
  box(1358,9,-224,1.2,.7,.6,0x414b4d);

  // Small original fishing trawlers, using simple inexpensive hulls and cabins.
  const hull = track(new THREE.CylinderGeometry(.52,.32,1,8));
  for (let i=0;i<3;i++) {
    const x=1352+i*16, z=i%2 ? -244 : -205;
    dummy.position.set(x,-1.25,z); dummy.rotation.set(0,Math.PI/2,0); dummy.scale.set(6,1.8,14);
    instance(port,hull, i%2 ? 0x39666a : 0x994c35);
    box(x-1,.0,z,5.5,1.2,3.7,0xe8d7ac);
    box(x-1,.75,z,5.7,.3,3.9,0x485c65);
    box(x+3,1.1,z,.14,3.4,.14,0x574b40);
  }

  const trees: Point[] = [];
  function nearShore(x: number,z: number) {
    const wet = isWaterAt(x,z);
    return [16,30].some(r => [[r,0],[-r,0],[0,r],[0,-r]].some(([dx,dz])=>isWaterAt(x+dx,z+dz)!==wet));
  }
  const target = lowDetail ? 92 : 150;
  // Cluster only in the southern reserve and western estuary, not city blocks or open sea.
  for (let i=0;i<1800 && trees.length<target;i++) {
    const west = i%3===0;
    const x = west ? 390+seed(i*3.1+30)*260 : 580+seed(i*3.1+30)*420;
    const z = west ? -480+seed(i*5.7+81)*430 : -250+seed(i*5.7+81)*380;
    if (getZoneAt(x,z) || !nearShore(x,z) || getClosestRoadDistance(x,z)<9 ||
        LANDMARKS.some(l=>Math.hypot(l.pos.x-x,l.pos.z-z)<24) ||
        RURAL_HOMESTEADS.some(h=>Math.hypot(h.x-x,h.z-z)<18) ||
        STUNT_RAMPS.some(r=>Math.hypot(r.x-x,r.z-z)<r.targetDist+18) ||
        SMASH_BILLBOARDS.some(b=>Math.hypot(b.x-x,b.z-z)<15) ||
        trees.some(p=>Math.hypot(p.x-x,p.z-z)<9) ||
        colliders.some(c=>x>c.minX-4&&x<c.maxX+4&&z>c.minZ-4&&z<c.maxZ+4)) continue;
    trees.push({x,z});
    const wet = isWaterAt(x,z);
    const baseY = wet ? -1.9 : getTerrainHeightAt(x,z);
    const height = 4.2+seed(i*7.2)*2.8;
    branch(new THREE.Vector3(x,baseY,z),new THREE.Vector3(x,baseY+height,z),.26);
    for(let j=0;j<4;j++) {
      const a=j*Math.PI/2+seed(i*11.2)*2;
      const r=1.6+seed(i+j*91)*1.1;
      branch(new THREE.Vector3(x+Math.cos(a)*r,baseY-.1,z+Math.sin(a)*r),
        new THREE.Vector3(x,baseY+height*.53,z),.12);
    }
    for(let j=0;j<2;j++) {
      dummy.position.set(x+(j===0?-1.1:1.1),baseY+height,z+(j===0?-.6:.6));
      dummy.rotation.set(0,seed(i*8+j)*Math.PI,0);
      const scale = 2.3+seed(i*13+j)*.9;
      dummy.scale.set(scale,scale*.7,scale);
      instance(mangrove,canopy,j===0?0x3b6235:0x4c743d);
    }
    if (!wet) colliders.push(makeCircleCollider(x,z,.8));
  }
  for (const {group,geo,mat,transforms} of batches.values()) {
    const mesh = track(new THREE.InstancedMesh(geo,mat,transforms.length));
    transforms.forEach((m,i)=>mesh.setMatrixAt(i,m));
    mesh.instanceMatrix.needsUpdate=true;
    mesh.computeBoundingSphere();
    mesh.receiveShadow = true;
    group.add(mesh);
  }
  mangrove.userData.treeCount=trees.length;
  port.userData.accessRoadId='terminal-barra';
  // Exclude regular tree scatter from the new terminal and mangrove crowns.
  return (x:number,z:number) => (x>=t.minX-6&&x<=t.maxX+6&&z>=t.minZ-6&&z<=t.maxZ+6) ||
    trees.some(p=>Math.hypot(p.x-x,p.z-z)<7);
}
