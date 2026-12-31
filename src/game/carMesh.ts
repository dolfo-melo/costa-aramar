import * as THREE from 'three';
import { getCarBlueprint, type CarBlueprint, type ProfilePt } from './carBlueprints';
import { detachExperimentalVehicleVisual } from './experimentalVehicleModels';
import type { LightColor, RimStyle, SpoilerStyle, VehicleConfig, VehicleSpec } from './vehiclesData';

export interface CarRig {
  root: THREE.Group;           // World-positioned & heading-rotated group (bottom at y=0)
  bodyTilt: THREE.Group;       // Sprung mass tilted by pitch/roll weight transfer
  wheelFrontL: THREE.Group;    // Steers Y
  wheelFrontR: THREE.Group;    // Steers Y
  wheelSpin: THREE.Object3D[]; // All 4 wheels spin around X
  brakeLightMat: THREE.MeshStandardMaterial;
  rearLampAnchors: [THREE.Vector3, THREE.Vector3]; // Lens centers in bodyTilt local space
  headlightMat: THREE.MeshStandardMaterial;
  frontLampAnchors?: [THREE.Vector3, THREE.Vector3];
  neonLightMesh?: THREE.Mesh;
  nitroFlames?: THREE.Mesh[];
  policeBarRed?: THREE.MeshStandardMaterial;
  policeBarBlue?: THREE.MeshStandardMaterial;
  paintMat: THREE.MeshStandardMaterial | THREE.MeshPhysicalMaterial;
  visualNightFill?: number;
  headlightBeamMesh?: THREE.Mesh;
  headlightBeamMat?: THREE.MeshBasicMaterial;
  halfWidth: number;
  halfLength: number;
}

// Shared GPU material caches (never disposed by disposeCarRig)
let sharedTireMat: THREE.MeshStandardMaterial | null = null;
let sharedDiscMat: THREE.MeshStandardMaterial | null = null;
let sharedTrimDarkMat: THREE.MeshStandardMaterial | null = null;
let sharedPodGreyMat: THREE.MeshStandardMaterial | null = null;
let sharedChromeMat: THREE.MeshStandardMaterial | null = null;
let sharedPlateMat: THREE.MeshStandardMaterial | null = null;
let sharedPoliceBlackMat: THREE.MeshStandardMaterial | null = null;
let sharedAmberMat: THREE.MeshStandardMaterial | null = null;
let sharedRedAccentMat: THREE.MeshStandardMaterial | null = null;
let sharedWheelWellMat: THREE.MeshStandardMaterial | null = null;
let sharedCreamMat: THREE.MeshStandardMaterial | null = null;
const sharedCaliperMats = new Map<number, THREE.MeshStandardMaterial>();
const sharedRimMats = new Map<string, THREE.MeshStandardMaterial>();
const sharedWheelGeos = new Map<string, THREE.BufferGeometry>();
let sharedNitroFlameMat: THREE.MeshBasicMaterial | null = null;
let sharedNitroFlameGeo: THREE.BufferGeometry | null = null;
let sharedMirrorGeo: THREE.BufferGeometry | null = null;

function markShared<T extends THREE.Object3D | THREE.Material | THREE.BufferGeometry>(obj: T): T {
  obj.userData.shared = true;
  return obj;
}

function getSharedRoundedBoxGeo(w: number, h: number, d: number, radius: number, segs: number): THREE.BufferGeometry {
  const key = `rbox|${w.toFixed(2)}|${h.toFixed(2)}|${d.toFixed(2)}|${radius.toFixed(3)}|${segs}`;
  let geo = sharedWheelGeos.get(key);
  if (!geo) {
    const r = Math.min(radius, h * 0.44, d * 0.44);
    const hw = Math.max(0.01, w * 0.5 - r);
    const hh = Math.max(0.01, h * 0.5 - r);
    const shape = new THREE.Shape();
    shape.moveTo(-hw, -hh - r);
    shape.lineTo(hw, -hh - r);
    shape.quadraticCurveTo(hw + r, -hh - r, hw + r, -hh);
    shape.lineTo(hw + r, hh);
    shape.quadraticCurveTo(hw + r, hh + r, hw, hh + r);
    shape.lineTo(-hw, hh + r);
    shape.quadraticCurveTo(-hw - r, hh + r, -hw - r, hh);
    shape.lineTo(-hw - r, -hh);
    shape.quadraticCurveTo(-hw - r, -hh - r, -hw, -hh - r);
    geo = new THREE.ExtrudeGeometry(shape, {
      depth: Math.max(0.02, d - r * 2),
      bevelEnabled: true,
      bevelThickness: r,
      bevelSize: r * 0.85,
      bevelSegments: segs,
      curveSegments: segs + 2,
    });
    geo.center();
    geo.computeVertexNormals();
    markShared(geo);
    sharedWheelGeos.set(key, geo);
  }
  return geo;
}

function getSharedCarMats() {
  if (!sharedTireMat) {
    sharedTireMat = markShared(new THREE.MeshStandardMaterial({ color: 0x14161a, roughness: 0.9, metalness: 0.04 }));
    sharedDiscMat = markShared(new THREE.MeshStandardMaterial({ color: 0x262930, roughness: 0.55, metalness: 0.65 }));
    sharedTrimDarkMat = markShared(new THREE.MeshStandardMaterial({ color: 0x171a21, roughness: 0.72, metalness: 0.16 }));
    sharedPodGreyMat = markShared(new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.78, metalness: 0.08 }));
    sharedChromeMat = markShared(
      new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.12, metalness: 0.94, envMapIntensity: 0.0 })
    );
    sharedPlateMat = markShared(new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.5 }));
    sharedPoliceBlackMat = markShared(
      new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.26, metalness: 0.45, envMapIntensity: 0.0 })
    );
    sharedAmberMat = markShared(
      new THREE.MeshStandardMaterial({
        color: 0xf59e0b,
        emissive: 0xd97706,
        emissiveIntensity: 0.25,
        roughness: 0.22,
      })
    );
    sharedRedAccentMat = markShared(
      new THREE.MeshStandardMaterial({
        color: 0xdc2626,
        emissive: 0x7f1d1d,
        emissiveIntensity: 0.15,
        roughness: 0.35,
        metalness: 0.2,
      })
    );
    sharedWheelWellMat = markShared(new THREE.MeshStandardMaterial({ color: 0x0b0d12, roughness: 0.95, metalness: 0.02 }));
    sharedCreamMat = markShared(
      new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.28, metalness: 0.12, envMapIntensity: 0.0 })
    );
  }
  return {
    tireMat: sharedTireMat,
    discMat: sharedDiscMat!,
    trimDarkMat: sharedTrimDarkMat!,
    podGreyMat: sharedPodGreyMat!,
    chromeMat: sharedChromeMat!,
    plateMat: sharedPlateMat!,
    policeBlackMat: sharedPoliceBlackMat!,
    amberMat: sharedAmberMat!,
    redAccentMat: sharedRedAccentMat!,
    wheelWellMat: sharedWheelWellMat!,
    creamMat: sharedCreamMat!,
  };
}

function getCaliperMat(hex: number): THREE.MeshStandardMaterial {
  let m = sharedCaliperMats.get(hex);
  if (!m) {
    m = markShared(new THREE.MeshStandardMaterial({ color: hex, roughness: 0.35, metalness: 0.5 }));
    sharedCaliperMats.set(hex, m);
  }
  return m;
}

function getRimMat(rimColor: string, style: RimStyle): THREE.MeshStandardMaterial {
  const key = `${rimColor.toLowerCase()}|${style === 'turbo' ? 't' : 's'}`;
  let m = sharedRimMats.get(key);
  if (!m) {
    m = markShared(
      new THREE.MeshStandardMaterial({
        color: new THREE.Color(rimColor),
        roughness: style === 'turbo' ? 0.16 : 0.22,
        metalness: 0.88,
      })
    );
    sharedRimMats.set(key, m);
  }
  return m;
}

/** Disposes non-shared geometries and materials belonging to a CarRig */
export function disposeCarRig(rig: CarRig): void {
  detachExperimentalVehicleVisual(rig);
  const disposedGeos = new Set<THREE.BufferGeometry>();
  const disposedMats = new Set<THREE.Material>();
  rig.root.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      if (obj.geometry && !obj.geometry.userData.shared && !disposedGeos.has(obj.geometry)) {
        disposedGeos.add(obj.geometry);
        obj.geometry.dispose();
      }
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      mats.forEach((m) => {
        if (m && !m.userData.shared && !disposedMats.has(m)) {
          disposedMats.add(m);
          m.dispose();
        }
      });
    }
  });
}

function getHeadlightHex(c: LightColor): number {
  switch (c) {
    case 'yellow': return 0xfde047;
    case 'ice': return 0x7dd3fc;
    case 'purple': return 0xc084fc;
    default: return 0xfff7ed;
  }
}

/**
 * Converts normalized side profile coordinates into a smoothly filleted THREE.Shape in Z-Y plane,
 * rounding off harsh polygonal polygon corners while preserving iconic vehicle proportions.
 */
function profileToShape(
  pts: ProfilePt[],
  hl: number,
  clearance: number,
  spanH: number,
  roundness = 0.24
): THREE.Shape {
  const worldPts = pts.map((p) => ({
    x: p.z * hl,
    y: clearance + p.y * spanH,
    rawY: p.y,
  }));
  const n = worldPts.length;
  const s = new THREE.Shape();
  if (n < 3) return s;

  for (let i = 0; i < n; i++) {
    const prev = worldPts[(i - 1 + n) % n];
    const curr = worldPts[i];
    const next = worldPts[(i + 1) % n];

    const dx1 = curr.x - prev.x;
    const dy1 = curr.y - prev.y;
    const len1 = Math.hypot(dx1, dy1) || 1;
    const dx2 = next.x - curr.x;
    const dy2 = next.y - curr.y;
    const len2 = Math.hypot(dx2, dy2) || 1;

    // Keep underside rocker nearly crisp while smoothly rounding upper fenders, hoods & windshields
    const cornerSmooth = curr.rawY < 0.08 ? roundness * 0.25 : roundness;
    const cut = Math.min(len1 * 0.34, len2 * 0.34, Math.min(len1, len2) * cornerSmooth + 0.055);
    const inX = curr.x - (dx1 / len1) * cut;
    const inY = curr.y - (dy1 / len1) * cut;
    const outX = curr.x + (dx2 / len2) * cut;
    const outY = curr.y + (dy2 / len2) * cut;

    if (i === 0) s.moveTo(inX, inY);
    else s.lineTo(inX, inY);
    s.quadraticCurveTo(curr.x, curr.y, outX, outY);
  }
  s.closePath();
  return s;
}

/**
 * Sculpts automotive tumblehome (inward roof taper), subtle waist barrel curve,
 * and aerodynamic front/rear bumper plan-view curvature so hulls never read like slabs.
 */
function deformCarGeo(
  geo: THREE.BufferGeometry,
  minY: number,
  maxY: number,
  topXTaper: number,
  hl: number,
  frontTaper = 1,
  isCabin = false
): void {
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const spanY = Math.max(0.01, maxY - minY);
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    const z = pos.getZ(i);
    const ty = THREE.MathUtils.clamp((y - minY) / spanY, 0, 1);

    // Tumblehome + gentle barrel curve along mid-door beltline
    const waistBulge = isCabin ? 1 : 1 + Math.sin(ty * Math.PI) * 0.032;
    x *= THREE.MathUtils.lerp(1, topXTaper, ty) * waistBulge;

    // Gentle aerodynamic plan-view curve at nose & tail corners
    const absZRatio = Math.abs(z) / Math.max(0.5, hl);
    if (absZRatio > 0.72) {
      const tipT = THREE.MathUtils.clamp((absZRatio - 0.72) / 0.28, 0, 1);
      x *= 1 - tipT * tipT * (z > 0 ? 0.075 : 0.055);
    }

    if (frontTaper < 0.999 && z > hl * 0.45) {
      const tz = THREE.MathUtils.clamp((z - hl * 0.45) / (hl * 0.55), 0, 1);
      x *= THREE.MathUtils.lerp(1, frontTaper, tz * tz);
    }

    // Crown the very top roof slightly across X so roofs aren't ruler-flat
    if (isCabin && ty > 0.85) {
      const centerFrac = 1 - Math.min(1, (Math.abs(x) / 0.85) ** 2);
      y += centerFrac * 0.028 * ((ty - 0.85) / 0.15);
    }

    pos.setX(i, x);
    pos.setY(i, y);
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
}

/** Returns approximate Y value along a profile polyline at a given Z */
function sampleProfileY(pts: ProfilePt[], targetZ: number, hl: number, clearance: number, spanH: number): number {
  const nz = targetZ / hl;
  let bestY = -Infinity;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % pts.length];
    if ((a.z <= nz && b.z >= nz) || (b.z <= nz && a.z >= nz)) {
      const t = Math.abs(b.z - a.z) < 0.0001 ? 0 : (nz - a.z) / (b.z - a.z);
      const y = a.y + (b.y - a.y) * t;
      if (y > bestY) bestY = y;
    }
  }
  return clearance + (bestY === -Infinity ? 0.5 : bestY) * spanH;
}

/** Builds a thin angled 3D bar (A/B/C/D pillar) connecting two points in (x, y, z) */
function makePillar(
  x0: number,
  y0: number,
  z0: number,
  x1: number,
  y1: number,
  z1: number,
  thickX: number,
  thickZ: number,
  mat: THREE.Material
): THREE.Mesh {
  const dx = x1 - x0;
  const dy = y1 - y0;
  const dz = z1 - z0;
  const len = Math.sqrt(dx * dx + dy * dy + dz * dz);
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(thickX, len, thickZ), mat);
  mesh.position.set((x0 + x1) * 0.5, (y0 + y1) * 0.5, (z0 + z1) * 0.5);
  const dir = new THREE.Vector3(dx, dy, dz).normalize();
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
  return mesh;
}

function getCachedWheelGeo(key: string, builder: () => THREE.BufferGeometry): THREE.BufferGeometry {
  let g = sharedWheelGeos.get(key);
  if (!g) {
    g = markShared(builder());
    sharedWheelGeos.set(key, g);
  }
  return g;
}

function buildWheelMesh(
  radius: number,
  width: number,
  style: RimStyle,
  rimColor: string,
  castShadow: boolean,
  isHighDetail = true
): THREE.Group {
  const g = new THREE.Group();
  const shared = getSharedCarMats();
  const segs = isHighDetail ? 26 : 16;
  const rKey = `${radius.toFixed(3)}|${width.toFixed(3)}|${segs}`;

  // Smooth LatheGeometry tire with rounded sidewall shoulders (eliminates octagonal tire edges!)
  const tireGeo = getCachedWheelGeo(`tire|${rKey}`, () => {
    const hw = width * 0.5;
    const innerR = radius * 0.66;
    const shR = radius * 0.94;
    const pts = [
      new THREE.Vector2(innerR, -hw * 0.88),
      new THREE.Vector2(radius * 0.82, -hw),
      new THREE.Vector2(shR, -hw * 0.95),
      new THREE.Vector2(radius, -hw * 0.72),
      new THREE.Vector2(radius, hw * 0.72),
      new THREE.Vector2(shR, hw * 0.95),
      new THREE.Vector2(radius * 0.82, hw),
      new THREE.Vector2(innerR, hw * 0.88),
      new THREE.Vector2(innerR, -hw * 0.88),
    ];
    const geo = new THREE.LatheGeometry(pts, segs);
    geo.rotateZ(Math.PI / 2);
    geo.computeVertexNormals();
    return geo;
  });
  const tire = new THREE.Mesh(tireGeo, shared.tireMat);
  tire.castShadow = castShadow;
  g.add(tire);

  // Inner dark brake rotor disc
  const discGeo = getCachedWheelGeo(`disc|${rKey}`, () => {
    const d = new THREE.CylinderGeometry(radius * 0.63, radius * 0.63, width * 0.72, isHighDetail ? 18 : 12);
    d.rotateZ(Math.PI / 2);
    return d;
  });
  g.add(new THREE.Mesh(discGeo, shared.discMat));

  // Painted brake caliper accent (skipped on traffic LOD for speed)
  if (isHighDetail) {
    const calMat = getCaliperMat(style === 'stock' ? 0x64748b : 0xef4444);
    const calGeo = getCachedWheelGeo(`cal|${rKey}`, () => new THREE.BoxGeometry(width * 0.72, radius * 0.28, radius * 0.21));
    const cal = new THREE.Mesh(calGeo, calMat);
    cal.position.set(0, radius * 0.24, radius * 0.20);
    g.add(cal);
  }

  // Stepped deep-dish Midnight Club 3 DUB rim lip barrel
  const rimMat = getRimMat(rimColor, style);
  const lipGeo = getCachedWheelGeo(`lip|${rKey}`, () => {
    const hw = width * 0.5 + 0.014;
    const pts = [
      new THREE.Vector2(radius * 0.61, hw * 0.3),
      new THREE.Vector2(radius * 0.675, hw * 0.96),
      new THREE.Vector2(radius * 0.69, hw),
      new THREE.Vector2(radius * 0.69, -hw),
      new THREE.Vector2(radius * 0.675, -hw * 0.96),
      new THREE.Vector2(radius * 0.61, -hw * 0.3),
    ];
    const geo = new THREE.LatheGeometry(pts, segs);
    geo.rotateZ(Math.PI / 2);
    geo.computeVertexNormals();
    return geo;
  });
  g.add(new THREE.Mesh(lipGeo, style === 'stock' ? rimMat : shared.chromeMat));

  // Sculpted wheel spokes (flush near outer dish so custom rims read sharply on every body kit)
  const spokeCount = style === 'mesh' ? 10 : style === 'turbo' ? 6 : style === 'spoke5' ? 5 : 4;
  const spokeThick = style === 'mesh' ? 0.024 : style === 'turbo' ? 0.058 : 0.038;
  const spokeGeo = getCachedWheelGeo(`spk|${rKey}|${style}`, () => {
    const box = new THREE.BoxGeometry(width * 0.96, radius * 1.24, spokeThick);
    return box;
  });

  for (let i = 0; i < spokeCount; i++) {
    const angle = (i / spokeCount) * Math.PI;
    const sp = new THREE.Mesh(spokeGeo, rimMat);
    sp.rotation.x = angle;
    g.add(sp);
  }

  // Rounded center hubcap
  const hubGeo = getCachedWheelGeo(`hub|${rKey}`, () => {
    const h = new THREE.CylinderGeometry(radius * 0.19, radius * 0.21, width + 0.042, isHighDetail ? 14 : 10);
    h.rotateZ(Math.PI / 2);
    return h;
  });
  g.add(new THREE.Mesh(hubGeo, style === 'stock' ? rimMat : shared.chromeMat));

  return g;
}

/** Builds distinctive front fascia (grille + headlights + fog lamps) from the car's real-life blueprint */
function addFrontFascia(
  bodyTilt: THREE.Group,
  bp: CarBlueprint,
  totalWidth: number,
  hw: number,
  hl: number,
  clearance: number,
  spanH: number,
  headlightMat: THREE.MeshStandardMaterial,
  shared: ReturnType<typeof getSharedCarMats>,
  isTraffic: boolean
) {
  const fTaper = bp.frontTaper ?? 1;
  const frontW = totalWidth * THREE.MathUtils.lerp(1, fTaper, 0.72);
  const fhw = frontW * 0.5;
  const baseY = clearance + bp.frontFasciaY * spanH;
  const frontZ = hl + 0.02;
  const { trimDarkMat, chromeMat, amberMat, redAccentMat } = shared;

  // Grille variations
  switch (bp.grille) {
    case 'rect_slat': {
      const gW = frontW * 0.42;
      const g = new THREE.Mesh(new THREE.BoxGeometry(gW, 0.13, 0.05), trimDarkMat);
      g.position.set(0, baseY - 0.01, frontZ + 0.01);
      bodyTilt.add(g);
      const slat = new THREE.Mesh(new THREE.BoxGeometry(gW * 0.94, 0.02, 0.06), chromeMat);
      slat.position.set(0, baseY - 0.01, frontZ + 0.02);
      bodyTilt.add(slat);
      break;
    }
    case 'oval': {
      // Classic Ford Ka / Fiesta / Escort oval intake
      const gGeo = new THREE.CylinderGeometry(0.11, 0.11, 0.06, 12);
      gGeo.rotateX(Math.PI / 2);
      gGeo.scale(frontW * 1.45, 0.58, 1);
      const g = new THREE.Mesh(gGeo, trimDarkMat);
      g.position.set(0, baseY - 0.03, frontZ + 0.01);
      bodyTilt.add(g);
      const ring = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.04, 0.07), chromeMat);
      ring.position.set(0, baseY - 0.03, frontZ + 0.02);
      bodyTilt.add(ring);
      break;
    }
    case 'trapezoid': {
      // Astra G / Focus Mk1 / Tempra bold trapezoid
      const g = new THREE.Mesh(new THREE.BoxGeometry(frontW * 0.44, 0.16, 0.06), trimDarkMat);
      g.position.set(0, baseY - 0.01, frontZ + 0.015);
      bodyTilt.add(g);
      const bar = new THREE.Mesh(new THREE.BoxGeometry(frontW * 0.46, 0.026, 0.07), chromeMat);
      bar.position.set(0, baseY + 0.015, frontZ + 0.02);
      bodyTilt.add(bar);
      break;
    }
    case 'dual_slot': {
      // Renault Clio Mk2 twin-slot nose with center badge diamond
      const sGeo = new THREE.BoxGeometry(frontW * 0.19, 0.08, 0.06);
      const sL = new THREE.Mesh(sGeo, trimDarkMat);
      sL.position.set(frontW * 0.15, baseY + 0.01, frontZ + 0.015);
      const sR = sL.clone();
      sR.position.x = -sL.position.x;
      const diamond = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.07, 0.06), chromeMat);
      diamond.rotation.z = Math.PI / 4;
      diamond.position.set(0, baseY + 0.01, frontZ + 0.025);
      bodyTilt.add(sL, sR, diamond);
      break;
    }
    case 'egg_crate': {
      // Opala Diplomata wide chrome egg-crate grille
      const gW = frontW * 0.56;
      const frame = new THREE.Mesh(new THREE.BoxGeometry(gW, 0.19, 0.06), chromeMat);
      frame.position.set(0, baseY, frontZ + 0.01);
      const inner = new THREE.Mesh(new THREE.BoxGeometry(gW - 0.04, 0.14, 0.07), trimDarkMat);
      inner.position.set(0, baseY, frontZ + 0.015);
      bodyTilt.add(frame, inner);
      for (let i = -2; i <= 2; i++) {
        const rib = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.14, 0.08), chromeMat);
        rib.position.set(i * (gW * 0.15), baseY, frontZ + 0.02);
        bodyTilt.add(rib);
      }
      break;
    }
    case 'chrome_slat': {
      // Omega / Passat executive chrome horizontal slats
      const gW = frontW * 0.48;
      const back = new THREE.Mesh(new THREE.BoxGeometry(gW, 0.15, 0.05), trimDarkMat);
      back.position.set(0, baseY, frontZ + 0.015);
      bodyTilt.add(back);
      for (let i = -1; i <= 1; i++) {
        const slat = new THREE.Mesh(new THREE.BoxGeometry(gW + 0.01, 0.02, 0.07), chromeMat);
        slat.position.set(0, baseY + i * 0.045, frontZ + 0.022);
        bodyTilt.add(slat);
      }
      break;
    }
    case 'gti_red': {
      // Golf GTI Mk3 iconic black grille + red stripe!
      const gW = frontW * 0.48;
      const back = new THREE.Mesh(new THREE.BoxGeometry(gW, 0.14, 0.06), trimDarkMat);
      back.position.set(0, baseY, frontZ + 0.015);
      const redTop = new THREE.Mesh(new THREE.BoxGeometry(gW + 0.02, 0.025, 0.07), redAccentMat);
      redTop.position.set(0, baseY + 0.058, frontZ + 0.022);
      const redBot = redTop.clone();
      redBot.position.y = baseY - 0.058;
      const badge = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.04, 0.07), redAccentMat);
      badge.position.set(gW * 0.3, baseY, frontZ + 0.024);
      bodyTilt.add(back, redTop, redBot, badge);
      break;
    }
    case 'center_bar': {
      // Peugeot 106/306, Palio, Corsa, Siena slim emblem bar
      const bar = new THREE.Mesh(new THREE.BoxGeometry(frontW * 0.42, 0.09, 0.06), trimDarkMat);
      bar.position.set(0, baseY, frontZ + 0.015);
      const emblem = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.06, 0.07), chromeMat);
      emblem.position.set(0, baseY, frontZ + 0.02);
      bodyTilt.add(bar, emblem);
      break;
    }
    case 'slit': {
      // Calibra / Vectra GSI / Tipo / Logus razor-thin aero slit
      const slit = new THREE.Mesh(new THREE.BoxGeometry(frontW * 0.46, 0.06, 0.06), trimDarkMat);
      slit.position.set(0, baseY - 0.01, frontZ + 0.02);
      bodyTilt.add(slit);
      break;
    }
    case 'wide_intake': {
      // Lobini H1, Fiat Coupé, Bianco S aggressive low air mouth
      const mouth = new THREE.Mesh(new THREE.BoxGeometry(frontW * 0.56, 0.14, 0.08), trimDarkMat);
      mouth.position.set(0, clearance + 0.16, frontZ + 0.02);
      bodyTilt.add(mouth);
      break;
    }
    case 'v_nose': {
      // Classic VW Kombi V-emblem & front crease badge
      const vBadge = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.04, 14), chromeMat);
      vBadge.rotation.x = Math.PI / 2;
      vBadge.position.set(0, baseY + 0.14, frontZ + 0.03);
      const vent = new THREE.Mesh(new THREE.BoxGeometry(frontW * 0.44, 0.07, 0.05), trimDarkMat);
      vent.position.set(0, baseY + 0.36, frontZ + 0.01);
      bodyTilt.add(vBadge, vent);
      break;
    }
    case 'none': {
      // Rear-engine classics (Fusca, Puma GT) — clean smooth hood w/ subtle badge
      const badge = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.03, 10), chromeMat);
      badge.rotation.x = Math.PI / 2;
      badge.position.set(0, baseY + 0.09, frontZ + 0.01);
      bodyTilt.add(badge);
      break;
    }
  }

  // Headlight variations
  const hlX = fhw - (bp.headlight === 'round' ? 0.24 : 0.26);
  const hlZ = frontZ + 0.01;
  switch (bp.headlight) {
    case 'round': {
      // Classic Fusca & Kombi chrome-ringed round lamps
      const rimGeo = new THREE.CylinderGeometry(0.15, 0.15, 0.07, 16);
      rimGeo.rotateX(Math.PI / 2);
      const lensGeo = new THREE.CylinderGeometry(0.125, 0.125, 0.08, 16);
      lensGeo.rotateX(Math.PI / 2);
      [-1, 1].forEach((s) => {
        const rim = new THREE.Mesh(rimGeo, chromeMat);
        rim.position.set(s * (hw - 0.24), baseY + 0.02, hlZ - 0.01);
        const lens = new THREE.Mesh(lensGeo, headlightMat);
        lens.position.set(s * (hw - 0.24), baseY + 0.02, hlZ + 0.01);
        bodyTilt.add(rim, lens);
      });
      break;
    }
    case 'quad_round': {
      // Opala classic twin round lamps per side!
      const housingGeo = new THREE.BoxGeometry(0.42, 0.18, 0.06);
      const lensGeo = new THREE.CylinderGeometry(0.078, 0.078, 0.08, 14);
      lensGeo.rotateX(Math.PI / 2);
      [-1, 1].forEach((s) => {
        const hx = s * (fhw - 0.28);
        const housing = new THREE.Mesh(housingGeo, trimDarkMat);
        housing.position.set(hx, baseY + 0.01, hlZ);
        const l1 = new THREE.Mesh(lensGeo, headlightMat);
        l1.position.set(hx - 0.1, baseY + 0.01, hlZ + 0.015);
        const l2 = new THREE.Mesh(lensGeo, headlightMat);
        l2.position.set(hx + 0.1, baseY + 0.01, hlZ + 0.015);
        bodyTilt.add(housing, l1, l2);
      });
      break;
    }
    case 'faired_round': {
      // Fiat Coupé & Puma GT swept-back oval-covered round lamps!
      const podGeo = new THREE.SphereGeometry(0.115, 12, 10);
      podGeo.scale(1.15, 0.85, 1.35);
      [-1, 1].forEach((s) => {
        const pod = new THREE.Mesh(podGeo, headlightMat);
        pod.position.set(s * (fhw - 0.23), baseY + 0.05, hlZ - 0.14);
        bodyTilt.add(pod);
      });
      break;
    }
    case 'popup_pod': {
      // Bianco S recessed slim nose lamps + closed black pop-up lids
      const lidGeo = new THREE.BoxGeometry(0.28, 0.05, 0.24);
      const slitGeo = new THREE.BoxGeometry(0.24, 0.07, 0.06);
      [-1, 1].forEach((s) => {
        const lx = s * (fhw - 0.24);
        const lid = new THREE.Mesh(lidGeo, trimDarkMat);
        lid.position.set(lx, baseY + 0.12, hlZ - 0.22);
        const slit = new THREE.Mesh(slitGeo, headlightMat);
        slit.position.set(lx, baseY + 0.01, hlZ + 0.01);
        bodyTilt.add(lid, slit);
      });
      break;
    }
    case 'projector_twin': {
      // Lobini H1 recessed twin projector supercar headlights
      const wellGeo = new THREE.BoxGeometry(0.32, 0.11, 0.12);
      const lensGeo = new THREE.CylinderGeometry(0.048, 0.048, 0.1, 12);
      lensGeo.rotateX(Math.PI / 2);
      [-1, 1].forEach((s) => {
        const lx = s * (fhw - 0.25);
        const well = new THREE.Mesh(wellGeo, trimDarkMat);
        well.position.set(lx, baseY + 0.08, hlZ - 0.12);
        const p1 = new THREE.Mesh(lensGeo, headlightMat);
        p1.position.set(lx - 0.07, baseY + 0.08, hlZ - 0.08);
        const p2 = new THREE.Mesh(lensGeo, headlightMat);
        p2.position.set(lx + 0.07, baseY + 0.08, hlZ - 0.08);
        bodyTilt.add(well, p1, p2);
      });
      break;
    }
    case 'oval': {
      // Corsa B, Classic, Fiesta friendly oval lamps
      const geo = new THREE.CylinderGeometry(0.08, 0.08, 0.08, 12);
      geo.rotateX(Math.PI / 2);
      geo.scale(1.9, 1.05, 1);
      [-1, 1].forEach((s) => {
        const lamp = new THREE.Mesh(geo, headlightMat);
        lamp.position.set(s * hlX, baseY + 0.02, hlZ);
        lamp.rotation.y = s * -0.14;
        bodyTilt.add(lamp);
      });
      break;
    }
    case 'teardrop': {
      // Palio, Siena, Clio curvy swept teardrop headlights
      const geo = new THREE.BoxGeometry(0.34, 0.14, 0.09);
      [-1, 1].forEach((s) => {
        const lamp = new THREE.Mesh(geo, headlightMat);
        lamp.position.set(s * hlX, baseY + 0.02, hlZ - 0.01);
        lamp.rotation.z = s * 0.16;
        lamp.rotation.y = s * -0.16;
        bodyTilt.add(lamp);
      });
      break;
    }
    case 'triangular': {
      // Ford Ka Mk1 & Focus Mk1 iconic New Edge triangular headlights!
      const triGeo = new THREE.ConeGeometry(0.15, 0.34, 3);
      triGeo.rotateZ(Math.PI / 2);
      [-1, 1].forEach((s) => {
        const lamp = new THREE.Mesh(triGeo, headlightMat);
        lamp.scale.set(1, 0.72, 0.32);
        lamp.position.set(s * (fhw - 0.24), baseY + 0.03, hlZ - 0.01);
        lamp.rotation.y = s * -0.22;
        lamp.rotation.z = s > 0 ? Math.PI : 0;
        bodyTilt.add(lamp);
      });
      break;
    }
    case 'feline': {
      // Peugeot 106/306 & Astra G sleek angled feline eyes
      const geo = new THREE.BoxGeometry(0.36, 0.1, 0.09);
      [-1, 1].forEach((s) => {
        const lamp = new THREE.Mesh(geo, headlightMat);
        lamp.position.set(s * hlX, baseY + 0.015, hlZ);
        lamp.rotation.z = s * 0.22;
        lamp.rotation.y = s * -0.15;
        bodyTilt.add(lamp);
      });
      break;
    }
    case 'slim': {
      // Tipo, Tempra, Calibra, Vectra GSI, Escort razor-slim headlights
      const geo = new THREE.BoxGeometry(0.38, 0.085, 0.08);
      [-1, 1].forEach((s) => {
        const lamp = new THREE.Mesh(geo, headlightMat);
        lamp.position.set(s * (fhw - 0.27), baseY + 0.01, hlZ + 0.01);
        lamp.rotation.y = s * -0.1;
        bodyTilt.add(lamp);
      });
      break;
    }
    default: {
      // Crisp rectangular (Uno, Prêmio, Gol, Kadett, Polo, Passat, Golf, Omega, Supermini)
      const geo = new THREE.BoxGeometry(0.32, 0.13, 0.08);
      const indGeo = new THREE.BoxGeometry(0.08, 0.125, 0.082);
      [-1, 1].forEach((s) => {
        const lamp = new THREE.Mesh(geo, headlightMat);
        lamp.position.set(s * (fhw - 0.29), baseY, hlZ + 0.01);
        bodyTilt.add(lamp);
        if (!isTraffic) {
          const ind = new THREE.Mesh(indGeo, amberMat);
          ind.position.set(s * (fhw - 0.12), baseY, hlZ + 0.006);
          bodyTilt.add(ind);
        }
      });
      break;
    }
  }

  // Optional lower fog lamps on sporty/luxury trims
  if (bp.fogLights && !isTraffic) {
    const fogGeo = new THREE.CylinderGeometry(0.048, 0.048, 0.06, 10);
    fogGeo.rotateX(Math.PI / 2);
    [-1, 1].forEach((s) => {
      const fog = new THREE.Mesh(fogGeo, headlightMat);
      fog.position.set(s * (fhw - 0.28), clearance + 0.15, hl + 0.06);
      bodyTilt.add(fog);
    });
  }
}

/** Builds distinctive rear fascia (taillights + optional louvers/panels) from the car's real-life blueprint */
function addRearFascia(
  bodyTilt: THREE.Group,
  bp: CarBlueprint,
  totalWidth: number,
  hw: number,
  hl: number,
  clearance: number,
  spanH: number,
  brakeLightMat: THREE.MeshStandardMaterial,
  shared: ReturnType<typeof getSharedCarMats>,
  isTraffic: boolean
) {
  const baseY = clearance + bp.rearFasciaY * spanH;
  const rz = -hl - 0.02;
  const { trimDarkMat, amberMat } = shared;

  switch (bp.taillight) {
    case 'vertical': {
      // Uno, Palio, Corsa B, Ka, Fiesta, Clio tall vertical hatch corner lights!
      const geo = new THREE.BoxGeometry(0.14, 0.32, 0.08);
      [-1, 1].forEach((s) => {
        const tl = new THREE.Mesh(geo, brakeLightMat);
        tl.position.set(s * (hw - 0.12), baseY + 0.05, rz + 0.01);
        bodyTilt.add(tl);
      });
      break;
    }
    case 'vertical_oval': {
      // Classic Fusca & Kombi compact oval rear taillights
      const geo = new THREE.CylinderGeometry(0.065, 0.065, 0.08, 12);
      geo.rotateX(Math.PI / 2);
      geo.scale(0.85, 1.5, 1);
      [-1, 1].forEach((s) => {
        const tl = new THREE.Mesh(geo, brakeLightMat);
        tl.position.set(s * (hw - 0.19), baseY + 0.02, rz);
        bodyTilt.add(tl);
      });
      break;
    }
    case 'round_twin': {
      // Fiat Coupé & Puma GT twin round taillights per side!
      const lensGeo = new THREE.CylinderGeometry(0.072, 0.072, 0.08, 14);
      lensGeo.rotateX(Math.PI / 2);
      [-1, 1].forEach((s) => {
        const rx = s * (hw - 0.25);
        const l1 = new THREE.Mesh(lensGeo, brakeLightMat);
        l1.position.set(rx - 0.08, baseY, rz);
        const l2 = new THREE.Mesh(lensGeo, brakeLightMat);
        l2.position.set(rx + 0.08, baseY, rz);
        bodyTilt.add(l1, l2);
      });
      break;
    }
    case 'round_quad': {
      // Opala, Bianco S, Lobini H1 iconic quad round lamps set in dark rear panel!
      const panel = new THREE.Mesh(new THREE.BoxGeometry(totalWidth - 0.2, 0.18, 0.05), trimDarkMat);
      panel.position.set(0, baseY, rz + 0.02);
      bodyTilt.add(panel);
      const lensGeo = new THREE.CylinderGeometry(0.068, 0.068, 0.08, 14);
      lensGeo.rotateX(Math.PI / 2);
      [-1, 1].forEach((s) => {
        const rx = s * (hw - 0.28);
        const l1 = new THREE.Mesh(lensGeo, brakeLightMat);
        l1.position.set(rx - 0.09, baseY, rz);
        const l2 = new THREE.Mesh(lensGeo, brakeLightMat);
        l2.position.set(rx + 0.09, baseY, rz);
        bodyTilt.add(l1, l2);
      });
      break;
    }
    case 'full_bar': {
      // Tipo, Tempra, Calibra, Logus iconic full-width 90s light bar!
      const bar = new THREE.Mesh(new THREE.BoxGeometry(totalWidth - 0.16, 0.13, 0.07), brakeLightMat);
      bar.position.set(0, baseY, rz);
      const center = new THREE.Mesh(new THREE.BoxGeometry(totalWidth * 0.36, 0.11, 0.08), trimDarkMat);
      center.position.set(0, baseY, rz - 0.004);
      bodyTilt.add(bar, center);
      break;
    }
    case 'trapezoid': {
      // Gol G3, Peugeot 106, Peugeot 306 angled corner lights
      const geo = new THREE.BoxGeometry(0.28, 0.2, 0.08);
      [-1, 1].forEach((s) => {
        const tl = new THREE.Mesh(geo, brakeLightMat);
        tl.position.set(s * (hw - 0.22), baseY + 0.01, rz);
        tl.rotation.z = s * -0.14;
        bodyTilt.add(tl);
      });
      break;
    }
    case 'triangular': {
      // Ford Focus Mk1 high angular tail clusters
      const triGeo = new THREE.ConeGeometry(0.14, 0.28, 3);
      triGeo.rotateZ(Math.PI / 2);
      [-1, 1].forEach((s) => {
        const tl = new THREE.Mesh(triGeo, brakeLightMat);
        tl.scale.set(1, 0.85, 0.34);
        tl.position.set(s * (hw - 0.2), baseY + 0.02, rz);
        tl.rotation.z = s > 0 ? Math.PI : 0;
        bodyTilt.add(tl);
      });
      break;
    }
    case 'tiny_square': {
      // Gurgel Supermini compact square lamps
      const geo = new THREE.BoxGeometry(0.16, 0.14, 0.08);
      [-1, 1].forEach((s) => {
        const tl = new THREE.Mesh(geo, brakeLightMat);
        tl.position.set(s * (hw - 0.18), baseY, rz);
        bodyTilt.add(tl);
      });
      break;
    }
    case 'wrap_exec': {
      // Omega, Passat, Vectra GSI, Astra, Golf GTI, Siena, Classic, Escort
      const geo = new THREE.BoxGeometry(0.4, 0.15, 0.1);
      const revGeo = new THREE.BoxGeometry(0.14, 0.055, 0.105);
      [-1, 1].forEach((s) => {
        const tl = new THREE.Mesh(geo, brakeLightMat);
        tl.position.set(s * (hw - 0.24), baseY, rz + 0.01);
        bodyTilt.add(tl);
        if (!isTraffic) {
          const rev = new THREE.Mesh(revGeo, amberMat);
          rev.position.set(s * (hw - 0.15), baseY + 0.045, rz + 0.008);
          bodyTilt.add(rev);
        }
      });
      break;
    }
    default: {
      // Wide rectangular (Prêmio, Polo Classic, Kadett)
      const geo = new THREE.BoxGeometry(0.42, 0.14, 0.08);
      [-1, 1].forEach((s) => {
        const tl = new THREE.Mesh(geo, brakeLightMat);
        tl.position.set(s * (hw - 0.26), baseY, rz);
        bodyTilt.add(tl);
      });
      break;
    }
  }

  // Rear engine deck cooling louvers (Fusca, Puma GT, Bianco S, Lobini H1)
  if (bp.rearLouvers && !isTraffic) {
    const slatGeo = new THREE.BoxGeometry(totalWidth * 0.44, 0.022, 0.05);
    for (let i = 0; i < 4; i++) {
      const slat = new THREE.Mesh(slatGeo, trimDarkMat);
      slat.position.set(0, clearance + spanH * 0.56 - i * 0.045, -hl + 0.22 - i * 0.04);
      bodyTilt.add(slat);
    }
  }
}

export function buildCarMesh(
  spec: VehicleSpec,
  config: VehicleConfig,
  contactShadowTex: THREE.CanvasTexture | null,
  options?: {
    isPolice?: boolean;
    isTraffic?: boolean;
    headlightGlowTex?: THREE.CanvasTexture | null;
    neonUnderglowTex?: THREE.CanvasTexture | null;
  }
): CarRig {
  const root = new THREE.Group();
  const bodyTilt = new THREE.Group();
  root.add(bodyTilt);

  const bp = getCarBlueprint(spec);
  const { length, width, height, wheelbase, wheelRadius, clearance } = spec.dimensions;
  const hl = length * 0.5;
  const spanH = height - clearance;
  const kitWiden = config.bodyKit === 'wide' ? 0.14 : config.bodyKit === 'street' ? 0.06 : 0;
  const totalWidth = width + kitWiden;
  const hw = totalWidth * 0.5;
  const isPolice = Boolean(options?.isPolice);
  const isTraffic = Boolean(options?.isTraffic);
  const shared = getSharedCarMats();
  const { trimDarkMat, podGreyMat, chromeMat, wheelWellMat } = shared;

  // Paint material matching finish selection — rich Midnight Club 3 DUB glossy clearcoat & pearl depth
  const finishProps =
    config.paintFinish === 'matte'
      ? { roughness: 0.62, metalness: 0.18, clearcoat: 0.14, clearcoatRoughness: 0.42, env: 0.08, irid: 0 }
      : config.paintFinish === 'gloss'
      ? { roughness: 0.13, metalness: 0.34, clearcoat: 1.0, clearcoatRoughness: 0.04, env: 0.12, irid: 0 }
      : config.paintFinish === 'pearl'
      ? { roughness: 0.12, metalness: 0.68, clearcoat: 1.0, clearcoatRoughness: 0.04, env: 0.12, irid: 0.42 }
      : { roughness: 0.16, metalness: 0.72, clearcoat: 1.0, clearcoatRoughness: 0.05, env: 0.12, irid: 0 };

  const paintMat = isTraffic
    ? new THREE.MeshStandardMaterial({
        color: new THREE.Color(config.paintColor),
        roughness: 0.24,
        metalness: 0.52,
        envMapIntensity: 0.0,
      })
    : new THREE.MeshPhysicalMaterial({
        color: isPolice ? new THREE.Color('#f1f5f9') : new THREE.Color(config.paintColor),
        roughness: finishProps.roughness,
        metalness: finishProps.metalness,
        clearcoat: finishProps.clearcoat,
        clearcoatRoughness: finishProps.clearcoatRoughness,
        iridescence: finishProps.irid,
        iridescenceIOR: 1.38,
        envMapIntensity: finishProps.env,
      });

  const roofPaintMat =
    bp.twoToneRoof && !isPolice
      ? shared.creamMat
      : paintMat;

  const glassMat = isTraffic
    ? new THREE.MeshStandardMaterial({
        color: 0x09101d,
        roughness: 0.08,
        metalness: 0.55,
        transparent: true,
        opacity: 0.86,
        envMapIntensity: 0.0,
      })
    : new THREE.MeshPhysicalMaterial({
        color: 0x080f1c,
        roughness: 0.04,
        metalness: 0.32,
        transparent: true,
        opacity: Math.max(0.58, Math.min(0.95, config.windowTint)),
        clearcoat: 1.0,
        clearcoatRoughness: 0.03,
        envMapIntensity: 0.0,
      });

  // 1. Primary sculpted lower hull via smoothly filleted profile + generous automotive bevel
  const baseBevel = bp.bevelSize ?? 0.042;
  const bodyBevel = isTraffic ? Math.min(0.032, baseBevel * 0.7) : Math.max(0.042, baseBevel * 1.18);
  const bodyWidth = totalWidth - 0.1 - bodyBevel * 1.45;
  const hullShape = profileToShape(bp.bodyProfile, hl, clearance, spanH, isTraffic ? 0.16 : 0.25);
  const hullGeo = new THREE.ExtrudeGeometry(hullShape, {
    depth: bodyWidth,
    bevelEnabled: true,
    bevelThickness: bodyBevel * 1.35,
    bevelSize: bodyBevel * 0.78,
    bevelSegments: isTraffic ? 1 : 4,
    curveSegments: isTraffic ? 6 : 12,
  });
  hullGeo.translate(0, 0, -bodyWidth * 0.5);
  hullGeo.rotateY(-Math.PI / 2);
  deformCarGeo(hullGeo, clearance, clearance + spanH * 0.62, 0.94, hl, bp.frontTaper ?? 1, false);
  const bodyMesh = new THREE.Mesh(hullGeo, paintMat);
  bodyMesh.castShadow = !isTraffic;
  bodyMesh.receiveShadow = true;
  bodyTilt.add(bodyMesh);

  // Police black hood/doors livery
  if (isPolice) {
    const bandGeo = getSharedRoundedBoxGeo(totalWidth + 0.015, spanH * 0.44, wheelbase * 0.75, 0.03, 1);
    const band = new THREE.Mesh(bandGeo, shared.policeBlackMat);
    band.position.set(0, clearance + spanH * 0.28, 0);
    bodyTilt.add(band);
  }

  // 2. Tapered sculpted dark-glass greenhouse (smooth filleted pillars & subtle dome crown!)
  const cabWidth = totalWidth * bp.cabinWidthRatio - 0.04;
  const cabShape = profileToShape(bp.cabinProfile, hl, clearance, spanH, isTraffic ? 0.14 : 0.22);
  const cabMinY = Math.min(...bp.cabinProfile.map((p) => p.y)) * spanH + clearance;
  const cabMaxY = Math.max(...bp.cabinProfile.map((p) => p.y)) * spanH + clearance;
  const cabGeo = new THREE.ExtrudeGeometry(cabShape, {
    depth: cabWidth,
    bevelEnabled: true,
    bevelThickness: isTraffic ? 0.02 : 0.032,
    bevelSize: isTraffic ? 0.012 : 0.022,
    bevelSegments: isTraffic ? 1 : 3,
    curveSegments: isTraffic ? 5 : 9,
  });
  cabGeo.translate(0, 0, -cabWidth * 0.5);
  cabGeo.rotateY(-Math.PI / 2);
  deformCarGeo(cabGeo, cabMinY, cabMaxY, bp.roofTaper, hl, 1, true);
  const cabMesh = new THREE.Mesh(cabGeo, glassMat);
  cabMesh.castShadow = !isTraffic;
  bodyTilt.add(cabMesh);

  // 3. Smooth crowned painted roof cap sitting flush atop the tapered greenhouse
  const roofPts = bp.cabinProfile.filter((p) => p.y >= 0.92);
  const roofZs = (roofPts.length >= 2 ? roofPts : bp.cabinProfile).map((p) => p.z * hl);
  const roofFrontZ = Math.max(...roofZs);
  const roofRearZ = Math.min(...roofZs);
  const roofLen = Math.max(0.32, roofFrontZ - roofRearZ + 0.12);
  const roofW = cabWidth * bp.roofTaper + 0.06;
  const roofY = cabMaxY;
  const roofGeo = getSharedRoundedBoxGeo(roofW, 0.085, roofLen, 0.028, isTraffic ? 1 : 2);
  const roofCap = new THREE.Mesh(roofGeo, roofPaintMat);
  roofCap.position.set(0, roofY + 0.016, (roofFrontZ + roofRearZ) * 0.5);
  roofCap.castShadow = !isTraffic;
  bodyTilt.add(roofCap);

  // Kombi classic two-tone curved upper fascia band around top of windows
  if (bp.twoToneRoof) {
    const capTrimGeo = getSharedRoundedBoxGeo(totalWidth - 0.05, 0.085, length * 0.93, 0.03, 1);
    const capTrim = new THREE.Mesh(capTrimGeo, roofPaintMat);
    capTrim.position.set(0, roofY - 0.018, 0);
    bodyTilt.add(capTrim);
  }

  // 4. Painted A/B/C pillars framing the windows (gives authentic real-life side read!)
  const cp = bp.cabinProfile;
  const wsBase = cp[1] ?? cp[0];
  const wsTop = cp[2] ?? cp[0];
  const rearTop = cp[cp.length - 1] ?? cp[0];
  const rearBase = cp[0];
  const botHalfX = cabWidth * 0.5;
  const topHalfX = cabWidth * bp.roofTaper * 0.5;

  [-1, 1].forEach((side) => {
    // A-pillar
    bodyTilt.add(
      makePillar(
        side * botHalfX,
        clearance + wsBase.y * spanH,
        wsBase.z * hl,
        side * topHalfX,
        clearance + wsTop.y * spanH,
        wsTop.z * hl,
        0.048,
        0.068,
        roofPaintMat
      )
    );
    // C-pillar (extra thick on Golf GTI Mk3!)
    const cThick = bp.thickCPillar ? 0.16 : 0.085;
    bodyTilt.add(
      makePillar(
        side * botHalfX,
        clearance + rearBase.y * spanH,
        rearBase.z * hl,
        side * topHalfX,
        clearance + rearTop.y * spanH,
        rearTop.z * hl,
        0.05,
        cThick,
        roofPaintMat
      )
    );
    // B-pillar
    if (!isTraffic) {
      const bz = (wsTop.z + rearTop.z) * 0.5 * hl;
      bodyTilt.add(
        makePillar(
          side * (botHalfX + 0.005),
          clearance + 0.52 * spanH,
          bz,
          side * (topHalfX + 0.005),
          roofY - 0.01,
          bz,
          0.032,
          0.06,
          trimDarkMat
        )
      );
    }
  });

  // Optional chrome window beltline trim (Opala, Omega, Passat, Vectra GSI, Fusca, Kombi, Puma)
  if (bp.chromeWindowTrim && !isTraffic) {
    const beltLen = (wsBase.z - rearBase.z) * hl;
    const beltZ = (wsBase.z + rearBase.z) * 0.5 * hl;
    const beltY = clearance + wsBase.y * spanH;
    const chGeo = new THREE.BoxGeometry(0.025, 0.026, beltLen);
    [-1, 1].forEach((s) => {
      const strip = new THREE.Mesh(chGeo, chromeMat);
      strip.position.set(s * (botHalfX + 0.02), beltY, beltZ);
      bodyTilt.add(strip);
    });
  }

  // 5. Recessed dark wheel wells (tucked strictly behind the rim face so custom wheels show on stock/street/wide!) + iconic fender treatments
  const halfWB = wheelbase * 0.5;
  const wheelW = Math.max(0.22, width * 0.145);
  const wellGeo = new THREE.CylinderGeometry(wheelRadius * 1.09, wheelRadius * 1.09, wheelW * 0.58, 12);
  wellGeo.rotateZ(Math.PI / 2);
  [-1, 1].forEach((sx) => {
    [halfWB, -halfWB].forEach((wz) => {
      const well = new THREE.Mesh(wellGeo, wheelWellMat);
      well.position.set(sx * (hw - wheelW * 0.72), wheelRadius + 0.01, wz);
      bodyTilt.add(well);
    });
  });

  if (bp.fender === 'beetle_bulge') {
    // Iconic bulbous rounded Fusca & Puma GT fenders!
    const fGeo = new THREE.CylinderGeometry(wheelRadius * 1.36, wheelRadius * 1.36, 0.24, 14, 1, false, 0, Math.PI);
    fGeo.rotateZ(Math.PI / 2);
    [-1, 1].forEach((sx) => {
      [halfWB, -halfWB].forEach((wz) => {
        const fender = new THREE.Mesh(fGeo, paintMat);
        fender.position.set(sx * (hw - 0.16), wheelRadius - 0.02, wz);
        fender.scale.set(0.95, 1.0, 1.24);
        bodyTilt.add(fender);
      });
    });
  } else if (bp.fender === 'kadett_skirt') {
    // Iconic Opel/Chevrolet Kadett flat-topped rear wheel arch skirt!
    const skirtGeo = new THREE.BoxGeometry(0.11, wheelRadius * 0.85, wheelRadius * 2.15);
    [-1, 1].forEach((sx) => {
      const skirt = new THREE.Mesh(skirtGeo, paintMat);
      skirt.position.set(sx * (hw - 0.04), wheelRadius * 1.48, -halfWB);
      bodyTilt.add(skirt);
    });
  } else if (bp.fender === 'flared' || config.bodyKit === 'wide') {
    // Muscular flared arches on sports cars & hot hatches
    const archGeo = new THREE.CylinderGeometry(wheelRadius * 1.24, wheelRadius * 1.24, 0.13, 12, 1, false, 0, Math.PI);
    archGeo.rotateZ(Math.PI / 2);
    [-1, 1].forEach((sx) => {
      [halfWB, -halfWB].forEach((wz) => {
        const arch = new THREE.Mesh(archGeo, paintMat);
        arch.position.set(sx * (hw - 0.07), wheelRadius + 0.02, wz);
        bodyTilt.add(arch);
      });
    });
  } else if (bp.fender === 'cladding') {
    // Black plastic arch cladding (Uno, Corsa, Ka, Golf GTI, Supermini)
    const cladGeo = new THREE.CylinderGeometry(wheelRadius * 1.19, wheelRadius * 1.19, 0.085, 12, 1, false, 0, Math.PI);
    cladGeo.rotateZ(Math.PI / 2);
    [-1, 1].forEach((sx) => {
      [halfWB, -halfWB].forEach((wz) => {
        const arch = new THREE.Mesh(cladGeo, bp.bumper === 'pod_grey' ? podGreyMat : trimDarkMat);
        arch.position.set(sx * (hw - 0.045), wheelRadius + 0.02, wz);
        bodyTilt.add(arch);
      });
    });
  } else if (bp.fender === 'side_scoop') {
    // Aggressive mid-engine air intakes on Lobini H1!
    const scoopGeo = new THREE.BoxGeometry(0.14, 0.24, 0.42);
    [-1, 1].forEach((sx) => {
      const scoop = new THREE.Mesh(scoopGeo, trimDarkMat);
      scoop.position.set(sx * (hw - 0.02), clearance + spanH * 0.34, -0.35);
      bodyTilt.add(scoop);
    });
  }

  // 6. Sculpted rounded front & rear bumpers + side skirts / trims
  const bumperExtra = config.bodyKit === 'wide' ? 0.09 : config.bodyKit === 'street' ? 0.05 : 0;
  const bumperMat =
    config.bodyKit !== 'stock'
      ? paintMat
      : bp.bumper === 'chrome'
      ? chromeMat
      : bp.bumper === 'pod_grey'
      ? podGreyMat
      : bp.bumper === 'dark' || bp.bumper === 'splitter'
      ? trimDarkMat
      : paintMat;

  const frontBumperW = totalWidth * (bp.frontTaper ? THREE.MathUtils.lerp(1, bp.frontTaper, 0.65) : 1) + bumperExtra;
  const frontBumperH = (bp.bumper === 'pod_grey' ? 0.28 : bp.bumper === 'chrome' ? 0.14 : 0.21) + bumperExtra * 0.4;
  const frontBumperD = bp.bumper === 'pod_grey' ? 0.32 : 0.27;
  const frontBumper = new THREE.Mesh(
    getSharedRoundedBoxGeo(frontBumperW, frontBumperH, frontBumperD, 0.048, isTraffic ? 1 : 2),
    bumperMat
  );
  frontBumper.position.set(0, clearance + (bp.bumper === 'chrome' ? 0.13 : 0.1), hl - 0.05);
  frontBumper.castShadow = !isTraffic;
  bodyTilt.add(frontBumper);

  if (bp.bumper === 'splitter' && !isTraffic) {
    const lip = new THREE.Mesh(getSharedRoundedBoxGeo(totalWidth + 0.08, 0.042, 0.32, 0.015, 1), trimDarkMat);
    lip.position.set(0, clearance + 0.015, hl - 0.02);
    bodyTilt.add(lip);
  }

  const rearBumperH = (bp.bumper === 'pod_grey' ? 0.28 : bp.bumper === 'chrome' ? 0.14 : 0.22) + bumperExtra * 0.4;
  const rearBumperD = bp.bumper === 'pod_grey' ? 0.3 : 0.25;
  const rearBumper = new THREE.Mesh(
    getSharedRoundedBoxGeo(totalWidth + bumperExtra, rearBumperH, rearBumperD, 0.046, isTraffic ? 1 : 2),
    bumperMat
  );
  rearBumper.position.set(0, clearance + (bp.bumper === 'chrome' ? 0.14 : 0.11), -hl + 0.05);
  rearBumper.castShadow = !isTraffic;
  bodyTilt.add(rearBumper);

  // Sculpted side skirts / iconic trims
  const skirtMat = config.bodyKit === 'stock' ? (bp.bumper === 'pod_grey' ? podGreyMat : trimDarkMat) : paintMat;
  const skirtGeo = getSharedRoundedBoxGeo(0.11 + bumperExtra * 0.5, 0.12, wheelbase * 0.84, 0.026, 1);
  [-1, 1].forEach((s) => {
    const skirt = new THREE.Mesh(skirtGeo, skirtMat);
    skirt.position.set(s * (hw - 0.02), clearance + 0.04, 0);
    bodyTilt.add(skirt);
  });

  if (bp.sideTrim === 'running_board') {
    // Classic Fusca step running boards
    const rbGeo = new THREE.BoxGeometry(0.16, 0.05, wheelbase * 0.68);
    [-1, 1].forEach((s) => {
      const rb = new THREE.Mesh(rbGeo, trimDarkMat);
      rb.position.set(s * (hw + 0.02), clearance + 0.06, 0);
      bodyTilt.add(rb);
    });
  } else if (bp.sideTrim === 'black_strip' || bp.sideTrim === 'chrome_strip') {
    const stripGeo = new THREE.BoxGeometry(0.03, 0.04, wheelbase * 0.86);
    const sMat = bp.sideTrim === 'chrome_strip' ? chromeMat : trimDarkMat;
    [-1, 1].forEach((s) => {
      const strip = new THREE.Mesh(stripGeo, sMat);
      strip.position.set(s * (hw + 0.004), clearance + spanH * 0.26, 0);
      bodyTilt.add(strip);
    });
  } else if (bp.sideTrim === 'bangle_slash' && !isTraffic) {
    // Iconic Fiat Coupé Chris Bangle diagonal creases over wheel arches!
    const slashGeo = new THREE.BoxGeometry(0.045, 0.035, 0.62);
    [-1, 1].forEach((s) => {
      const slF = new THREE.Mesh(slashGeo, trimDarkMat);
      slF.position.set(s * (hw + 0.005), clearance + spanH * 0.36, halfWB - 0.1);
      slF.rotation.x = 0.28;
      const slR = slF.clone();
      slR.position.z = -halfWB + 0.1;
      slR.rotation.x = -0.28;
      bodyTilt.add(slF, slR);
    });
  }

  // 7. License plates
  const frontPlate = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.12, 0.03), shared.plateMat);
  frontPlate.position.set(0, clearance + 0.13, hl + 0.09);
  const rearPlate = frontPlate.clone();
  rearPlate.position.set(0, clearance + 0.24, -hl - 0.06);
  bodyTilt.add(frontPlate, rearPlate);

  // 8. Unique Front & Rear Fascias from Blueprint
  const hlHex = getHeadlightHex(config.headlightColor);
  const headlightMat = new THREE.MeshStandardMaterial({
    color: hlHex,
    emissive: hlHex,
    emissiveIntensity: 0.35,
    roughness: 0.15,
  });
  addFrontFascia(bodyTilt, bp, totalWidth, hw, hl, clearance, spanH, headlightMat, shared, isTraffic);

  const brakeLightMat = new THREE.MeshStandardMaterial({
    color: 0xb91c1c,
    emissive: 0xff071b,
    emissiveIntensity: 0.9,
    roughness: 0.2,
  });
  addRearFascia(bodyTilt, bp, totalWidth, hw, hl, clearance, spanH, brakeLightMat, shared, isTraffic);
  // Derive exact procedural lamp centers from the fascia rather than wheel positions.
  const rearLampAnchors: [THREE.Vector3, THREE.Vector3] = [
    new THREE.Vector3(), new THREE.Vector3(),
  ];
  const lensCounts = [0, 0];
  for (const child of bodyTilt.children) {
    if (!(child instanceof THREE.Mesh) || child.material !== brakeLightMat) continue;
    if (Math.abs(child.position.x) < 0.08) continue; // full-width bars use their outer ends
    const side = child.position.x < 0 ? 0 : 1;
    rearLampAnchors[side].add(child.position);
    lensCounts[side]++;
  }
  for (let i = 0; i < 2; i++) {
    if (lensCounts[i]) rearLampAnchors[i].multiplyScalar(1 / lensCounts[i]);
    else rearLampAnchors[i].set((i === 0 ? -1 : 1) * (hw - 0.18), clearance + bp.rearFasciaY * spanH, -hl);
    rearLampAnchors[i].z -= 0.065;
  }

  // 9. Aerodynamic teardrop side mirrors (replaces blocky box mirrors!)
  const mirZ = wsBase.z * hl - 0.12;
  const mirY = clearance + wsBase.y * spanH + 0.06;
  if (!sharedMirrorGeo) {
    const mg = new THREE.SphereGeometry(0.085, 12, 8);
    mg.scale(1.22, 0.62, 0.86);
    sharedMirrorGeo = markShared(mg);
  }
  [-1, 1].forEach((s) => {
    const mir = new THREE.Mesh(sharedMirrorGeo!, paintMat);
    mir.position.set(s * (hw + 0.045), mirY, mirZ);
    mir.rotation.y = s * -0.18;
    bodyTilt.add(mir);
  });

  // 10. Characteristic Exhaust Pipe(s) + Midnight Club 3 Nitro Flame Cones
  const exhR = bp.exhaust === 'pea_shooter' ? 0.038 : 0.054;
  const exhGeo = new THREE.CylinderGeometry(exhR, exhR, 0.26, 14);
  exhGeo.rotateX(Math.PI / 2);
  const exhaustTips: Array<{ x: number; y: number; z: number }> = [];
  if (bp.exhaust === 'dual_center') {
    [-0.1, 0.1].forEach((ox) => {
      const p = new THREE.Mesh(exhGeo, chromeMat);
      p.position.set(ox, clearance + 0.07, -hl - 0.06);
      bodyTilt.add(p);
      exhaustTips.push({ x: ox, y: clearance + 0.07, z: -hl - 0.19 });
    });
  } else if (bp.exhaust === 'square_dual') {
    const sqGeo = getSharedRoundedBoxGeo(0.12, 0.065, 0.22, 0.015, 1);
    [-0.08, 0.08].forEach((ox) => {
      const p = new THREE.Mesh(sqGeo, chromeMat);
      p.position.set(-hw + 0.34 + ox, clearance + 0.065, -hl - 0.05);
      bodyTilt.add(p);
      exhaustTips.push({ x: -hw + 0.34 + ox, y: clearance + 0.065, z: -hl - 0.16 });
    });
  } else if (bp.exhaust === 'dual' || bp.exhaust === 'pea_shooter' || config.upgrades.turbo >= 2) {
    [-1, 1].forEach((s) => {
      const px = s * (hw - (bp.exhaust === 'pea_shooter' ? 0.42 : 0.32));
      const p = new THREE.Mesh(exhGeo, chromeMat);
      p.position.set(px, clearance + 0.065, -hl - 0.06);
      bodyTilt.add(p);
      exhaustTips.push({ x: px, y: clearance + 0.065, z: -hl - 0.19 });
    });
  } else {
    const exhL = new THREE.Mesh(exhGeo, chromeMat);
    exhL.position.set(-hw + 0.32, clearance + 0.06, -hl - 0.06);
    bodyTilt.add(exhL);
    exhaustTips.push({ x: -hw + 0.32, y: clearance + 0.06, z: -hl - 0.19 });
  }

  let nitroFlames: THREE.Mesh[] | undefined;
  if (!isTraffic && !isPolice) {
    if (!sharedNitroFlameGeo) {
      const fg = new THREE.ConeGeometry(0.065, 0.65, 12, 1, true);
      fg.rotateX(-Math.PI / 2);
      fg.translate(0, 0, -0.325);
      sharedNitroFlameGeo = markShared(fg);
    }
    if (!sharedNitroFlameMat) {
      sharedNitroFlameMat = markShared(
        new THREE.MeshBasicMaterial({
          color: 0x38bdf8,
          transparent: true,
          opacity: 0.9,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
          side: THREE.DoubleSide,
        })
      );
    }
    nitroFlames = exhaustTips.map((tip) => {
      const flame = new THREE.Mesh(sharedNitroFlameGeo!, sharedNitroFlameMat!);
      flame.position.set(tip.x, tip.y, tip.z);
      flame.visible = false;
      bodyTilt.add(flame);
      return flame;
    });
  }

  // 11. Factory integrated hatch roof spoiler / sporty deck lip
  const deckY = sampleProfileY(bp.bodyProfile, -hl * 0.85, hl, clearance, spanH);
  if (bp.roofSpoiler && config.spoiler === 'none') {
    const rSpoil = new THREE.Mesh(new THREE.BoxGeometry(roofW * 0.96, 0.045, 0.2), paintMat);
    rSpoil.position.set(0, roofY + 0.015, roofRearZ - 0.08);
    rSpoil.rotation.x = 0.08;
    bodyTilt.add(rSpoil);
  }
  if (bp.deckLip && config.spoiler === 'none') {
    const dLip = new THREE.Mesh(new THREE.BoxGeometry(totalWidth - 0.2, 0.055, 0.14), trimDarkMat);
    dLip.position.set(0, deckY + 0.025, -hl + 0.12);
    bodyTilt.add(dLip);
  }

  // 12. Decals / Liveries
  if (config.decal !== 'none' && !isPolice) {
    const decalMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(config.decalColor),
      roughness: 0.32,
      metalness: 0.2,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    if (config.decal === 'stripe') {
      const strGeo = new THREE.BoxGeometry(0.2, 0.025, length * 0.82);
      const hoodY = sampleProfileY(bp.bodyProfile, hl * 0.65, hl, clearance, spanH);
      [-0.14, 0.14].forEach((ox) => {
        const s = new THREE.Mesh(strGeo, decalMat);
        s.position.set(ox, hoodY + 0.01, 0);
        bodyTilt.add(s);
      });
      const roofS = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.025, roofLen * 0.88), decalMat);
      roofS.position.set(0, roofY + 0.048, (roofFrontZ + roofRearZ) * 0.5);
      bodyTilt.add(roofS);
    } else if (config.decal === 'side') {
      const sideGeo = new THREE.BoxGeometry(0.03, 0.13, wheelbase * 0.82);
      [-1, 1].forEach((s) => {
        const sideM = new THREE.Mesh(sideGeo, decalMat);
        sideM.position.set(s * (hw + 0.006), clearance + spanH * 0.34, 0);
        bodyTilt.add(sideM);
      });
    } else if (config.decal === 'number') {
      const sqGeo = new THREE.BoxGeometry(0.03, 0.32, 0.4);
      [-1, 1].forEach((s) => {
        const sq = new THREE.Mesh(sqGeo, decalMat);
        sq.position.set(s * (hw + 0.008), clearance + spanH * 0.36, 0.05);
        bodyTilt.add(sq);
      });
    }
  }

  // 13. Custom Aerodynamics / Spoilers (sculpted rounded blades & endplates)
  const spoilerStyle: SpoilerStyle = isPolice ? 'none' : config.spoiler;
  if (spoilerStyle !== 'none') {
    const spMat = spoilerStyle === 'gt' || spoilerStyle === 'wing' ? trimDarkMat : paintMat;
    if (spoilerStyle === 'lip') {
      const lip = new THREE.Mesh(getSharedRoundedBoxGeo(totalWidth - 0.18, 0.06, 0.16, 0.02, 1), spMat);
      lip.position.set(0, deckY + 0.04, -hl + 0.14);
      bodyTilt.add(lip);
    } else {
      const wingH = spoilerStyle === 'wing' ? 0.32 : 0.22;
      const wingW = spoilerStyle === 'wing' ? totalWidth + 0.1 : totalWidth - 0.08;
      const blade = new THREE.Mesh(getSharedRoundedBoxGeo(wingW, 0.05, 0.28, 0.018, 2), spMat);
      blade.position.set(0, deckY + wingH, -hl + 0.18);
      blade.rotation.x = 0.12;
      blade.castShadow = !isTraffic;
      const strutGeo = getSharedRoundedBoxGeo(0.05, wingH, 0.14, 0.015, 1);
      const endGeo = getSharedRoundedBoxGeo(0.032, 0.16, 0.32, 0.012, 1);
      [-1, 1].forEach((s) => {
        const st = new THREE.Mesh(strutGeo, spMat);
        st.position.set(s * wingW * 0.32, deckY + wingH * 0.5, -hl + 0.18);
        const end = new THREE.Mesh(endGeo, spMat);
        end.position.set(s * wingW * 0.5, deckY + wingH, -hl + 0.18);
        bodyTilt.add(st, end);
      });
      bodyTilt.add(blade);
    }
  }

  // 14. Optional Police Lightbar
  let policeBarRed: THREE.MeshStandardMaterial | undefined;
  let policeBarBlue: THREE.MeshStandardMaterial | undefined;
  if (isPolice) {
    const barBase = new THREE.Mesh(getSharedRoundedBoxGeo(roofW * 0.78, 0.06, 0.26, 0.02, 1), trimDarkMat);
    barBase.position.set(0, roofY + 0.065, (roofFrontZ + roofRearZ) * 0.5);
    policeBarRed = new THREE.MeshStandardMaterial({
      color: 0xef4444,
      emissive: 0xef4444,
      emissiveIntensity: 3.0,
    });
    policeBarBlue = new THREE.MeshStandardMaterial({
      color: 0x3b82f6,
      emissive: 0x3b82f6,
      emissiveIntensity: 0.4,
    });
    const podGeo = getSharedRoundedBoxGeo(roofW * 0.32, 0.11, 0.22, 0.035, 1);
    const redPod = new THREE.Mesh(podGeo, policeBarRed);
    redPod.position.set(-roofW * 0.2, roofY + 0.125, barBase.position.z);
    const bluePod = new THREE.Mesh(podGeo, policeBarBlue);
    bluePod.position.set(roofW * 0.2, roofY + 0.125, barBase.position.z);
    bodyTilt.add(barBase, redPod, bluePod);
  }

  // 15. Four articulated wheels (smooth cached LatheGeometry tires + deep-dish DUB rims visible on all body kits!)
  const trackX = hw - wheelW * 0.24 + (config.bodyKit === 'wide' ? 0.04 : config.bodyKit === 'street' ? 0.02 : 0);
  const effRimStyle: RimStyle = isPolice ? 'stock' : config.rimStyle;
  const effRimColor = isPolice ? '#1e293b' : config.rimColor;
  const hiDetailWheels = !isTraffic;

  const wheelFrontL = new THREE.Group();
  wheelFrontL.position.set(trackX, wheelRadius, halfWB);
  const meshFL = buildWheelMesh(wheelRadius, wheelW, effRimStyle, effRimColor, hiDetailWheels, hiDetailWheels);
  wheelFrontL.add(meshFL);

  const wheelFrontR = new THREE.Group();
  wheelFrontR.position.set(-trackX, wheelRadius, halfWB);
  const meshFR = buildWheelMesh(wheelRadius, wheelW, effRimStyle, effRimColor, hiDetailWheels, hiDetailWheels);
  wheelFrontR.add(meshFR);

  const meshRL = buildWheelMesh(wheelRadius, wheelW, effRimStyle, effRimColor, hiDetailWheels, hiDetailWheels);
  meshRL.position.set(trackX, wheelRadius, -halfWB);

  const meshRR = buildWheelMesh(wheelRadius, wheelW, effRimStyle, effRimColor, hiDetailWheels, hiDetailWheels);
  meshRR.position.set(-trackX, wheelRadius, -halfWB);

  root.add(wheelFrontL, wheelFrontR, meshRL, meshRR);

  // 16. Ground contact shadow + optional neon underglow + ground headlight cone projection
  if (contactShadowTex) {
    const shMat = new THREE.MeshBasicMaterial({
      map: contactShadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.72,
    });
    const shMesh = new THREE.Mesh(new THREE.PlaneGeometry(totalWidth * 1.45, length * 1.32), shMat);
    shMesh.rotation.x = -Math.PI / 2;
    shMesh.position.y = 0.04;
    root.add(shMesh);
  }

  let headlightBeamMesh: THREE.Mesh | undefined = undefined;
  let headlightBeamMat: THREE.MeshBasicMaterial | undefined = undefined;
  if (options?.headlightGlowTex) {
    headlightBeamMat = new THREE.MeshBasicMaterial({
      map: options.headlightGlowTex,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      color: isTraffic ? 0xfffaee : hlHex,
    });
    const beamW = totalWidth * 3.65;
    const beamL = 27.0;
    const beamGeo = new THREE.PlaneGeometry(beamW, beamL);
    beamGeo.translate(0, beamL * 0.5, 0);
    // Plane local +Y becomes world -Z when laid flat: flip the geometry
    // so its bright origin starts at the bumper and the wash extends forward (+Z).
    beamGeo.rotateZ(Math.PI);
    headlightBeamMesh = new THREE.Mesh(beamGeo, headlightBeamMat);
    headlightBeamMesh.rotation.x = -Math.PI / 2;
    headlightBeamMesh.position.set(0, 0.075, hl);
    headlightBeamMesh.visible = false;
    root.add(headlightBeamMesh);
  }

  let neonLightMesh: THREE.Mesh | undefined = undefined;
  if (options?.neonUnderglowTex && config.neonColor && config.neonColor !== 'none') {
    const neonMat = new THREE.MeshBasicMaterial({
      map: options.neonUnderglowTex,
      color: config.neonColor,
      transparent: true,
      opacity: 0.68,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    });
    neonLightMesh = new THREE.Mesh(new THREE.PlaneGeometry(totalWidth * 2.05, length * 1.55), neonMat);
    neonLightMesh.rotation.x = -Math.PI / 2;
    neonLightMesh.position.y = 0.045;
    root.add(neonLightMesh);
  }

  return {
    root,
    bodyTilt,
    wheelFrontL,
    wheelFrontR,
    wheelSpin: [meshFL, meshFR, meshRL, meshRR],
    brakeLightMat,
    rearLampAnchors,
    headlightMat,
    neonLightMesh,
    nitroFlames,
    policeBarRed,
    policeBarBlue,
    paintMat,
    headlightBeamMesh,
    headlightBeamMat,
    halfWidth: hw,
    halfLength: hl,
  };
}
