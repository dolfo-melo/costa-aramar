import { surfaceNoise } from './surfaceTextures';
import { buildBarraCoast } from './coastalDevelopment';
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { generateProceduralCity, makeCircleCollider, makeObbCollider, type ColliderBox } from './proceduralCity';
import { buildRoadSignageAndPortals } from './roadSignage';
import { buildStuntsWorld, type StuntWorldHandles } from './stuntsBuilder';
import { buildWorldFeatures, type WorldFeaturesHandles } from './worldFeaturesBuilder';
import type { ProceduralTextureSet } from './textures';
import {
  CITIES,
  LANDMARKS,
  ROAD_NETWORK,
  RURAL_HOMESTEADS,
  distToSegment,
  getClosestRoadDistance,
  getClosestRoadPoint,
  getNearestRoadInfo,
  getRoadJunctions,
  getSurfaceAt,
  getTerrainHeightAt,
  getZoneAt,
  isInsideAutodromoComplex,
  isWaterAt,
  type RoadSegment,
  type Vec2,
} from './worldLayout';

export type { ColliderBox };

export interface SkyUniforms {
  uTopColor: { value: THREE.Color };
  uHorizonColor: { value: THREE.Color };
  uFogColor: { value: THREE.Color };
  uFogStrength: { value: number };
  uSunColor: { value: THREE.Color };
  uSunDir: { value: THREE.Vector3 };
  uNightFactor: { value: number };
  uTime: { value: number };
}

export interface WorldHandles {
  worldGroup: THREE.Group;
  garageGroup: THREE.Group;
  waterMesh: THREE.Mesh;
  waterNormalTex: THREE.CanvasTexture;
  skyUniforms: SkyUniforms;
  streetLightMats: THREE.MeshStandardMaterial[];
  neonAccentMats: THREE.MeshStandardMaterial[];
  windowGlowMats: THREE.MeshStandardMaterial[];
  lampHaloMat: THREE.MeshBasicMaterial | null;
  lampGroundMat: THREE.MeshBasicMaterial | null;
  updateStreetLights: (x: number, z: number, factor: number) => void;
  colliders: ColliderBox[];
  stunts: StuntWorldHandles;
  features: WorldFeaturesHandles;
  dispose: () => void;
}

function getRoadY(road: RoadSegment, idx: number): number {
  if (road.tier === 'highway') return 0.24;
  if (road.tier === 'racetrack') return 0.215;
  if (road.tier === 'runway') return 0.19;
  if (road.tier === 'primary') return 0.165 + (idx % 10) * 0.001;
  if (road.tier === 'secondary') return 0.145 + (idx % 10) * 0.001;
  if (road.tier === 'dirt') return 0.112 + (idx % 10) * 0.001;
  return 0.125 + (idx % 10) * 0.001;
}

/** Keeps only position + normal (+ index) so disparate primitives merge cleanly */
function stripToPosNormal(geo: THREE.BufferGeometry): THREE.BufferGeometry {
  for (const key of Object.keys(geo.attributes)) {
    if (key !== 'position' && key !== 'normal') {
      geo.deleteAttribute(key);
    }
  }
  return geo;
}

/** Computes smooth right-hand unit normals along a polyline */
function computePolylineNormals(pts: Vec2[], closed: boolean): Vec2[] {
  const n = pts.length;
  const normals: Vec2[] = [];
  for (let i = 0; i < n; i++) {
    const prev = closed ? pts[(i - 1 + n) % n] : pts[Math.max(0, i - 1)];
    const next = closed ? pts[(i + 1) % n] : pts[Math.min(n - 1, i + 1)];
    const tx = next.x - prev.x;
    const tz = next.z - prev.z;
    const len = Math.hypot(tx, tz) || 1;
    // Right vector in XZ plane: (-tz, tx)
    normals.push({ x: -tz / len, z: tx / len });
  }
  return normals;
}

function buildRoadRibbonGeometry(
  points: Vec2[],
  width: number,
  closed: boolean,
  yOffset: number
): THREE.BufferGeometry {
  const pts = closed ? [...points, points[0]] : points;
  const normals = computePolylineNormals(points, closed);
  const halfW = width * 0.5;

  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  let accumDist = 0;
  for (let i = 0; i < pts.length; i++) {
    const pt = pts[i];
    const norm = normals[i % points.length];
    if (i > 0) {
      accumDist += Math.hypot(pt.x - pts[i - 1].x, pt.z - pts[i - 1].z);
    }

    positions.push(pt.x - norm.x * halfW, yOffset, pt.z - norm.z * halfW);
    positions.push(pt.x + norm.x * halfW, yOffset, pt.z + norm.z * halfW);

    const vCoord = accumDist / 14;
    uvs.push(0, vCoord);
    uvs.push(1, vCoord);

    if (i < pts.length - 1) {
      const a = i * 2;
      const b = a + 1;
      const c = a + 2;
      const d = a + 3;
      // CCW upward-facing (+Y normal) winding!
      indices.push(a, b, c);
      indices.push(b, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/** Builds a continuous extruded rectangular cross-section ribbon geometry along a bridge span */
function buildContinuousBoxRibbonGeometry(
  spanPts: Vec2[],
  lateralOffset: number,
  halfWidth: number,
  yBottom: number,
  yTop: number
): THREE.BufferGeometry {
  const normals = computePolylineNormals(spanPts, false);
  const positions: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i < spanPts.length; i++) {
    const p = spanPts[i];
    const n = normals[i];
    const cx = p.x + n.x * lateralOffset;
    const cz = p.z + n.z * lateralOffset;
    const lx = cx - n.x * halfWidth;
    const lz = cz - n.z * halfWidth;
    const rx = cx + n.x * halfWidth;
    const rz = cz + n.z * halfWidth;

    // 4 corners per slice: 0=BL, 1=BR, 2=TR, 3=TL
    positions.push(lx, yBottom, lz);
    positions.push(rx, yBottom, rz);
    positions.push(rx, yTop, rz);
    positions.push(lx, yTop, lz);

    if (i < spanPts.length - 1) {
      const s = i * 4;
      const t = s + 4;
      // Top face (+Y outward normal)
      indices.push(s + 3, s + 2, t + 3);
      indices.push(s + 2, t + 2, t + 3);
      // Left wall (outward normal)
      indices.push(s + 0, s + 3, t + 0);
      indices.push(s + 3, t + 3, t + 0);
      // Right wall (outward normal)
      indices.push(s + 2, s + 1, t + 2);
      indices.push(s + 1, t + 1, t + 2);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

export function buildCostaDeAramarWorld(
  textures: ProceduralTextureSet,
  isSoftwareGl: boolean,
  isMobile = false,
  tabletPerformance = false
): WorldHandles {
  const lowDetail = isSoftwareGl || isMobile;
  const worldGroup = new THREE.Group();
  const colliders: ColliderBox[] = [];
  const streetLightMats: THREE.MeshStandardMaterial[] = [];
  const neonAccentMats: THREE.MeshStandardMaterial[] = [];
  const windowGlowMats: THREE.MeshStandardMaterial[] = [];
  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  // ==================== 1. TERRAIN & WATER ====================
  const terrainW = 4400;
  const terrainD = 3400;
  const segW = isSoftwareGl ? 112 : isMobile ? 140 : 210;
  const segD = isSoftwareGl ? 88 : isMobile ? 108 : 162;
  const terrainGeo = track(new THREE.PlaneGeometry(terrainW, terrainD, segW, segD));
  terrainGeo.rotateX(-Math.PI / 2);

  const posAttr = terrainGeo.attributes.position;
  const terrainColors = new Float32Array(posAttr.count * 3);
  const vColor = new THREE.Color();
  for (let i = 0; i < posAttr.count; i++) {
    const x = posAttr.getX(i);
    const z = posAttr.getZ(i);
    const roadDist = getClosestRoadDistance(x, z);
    const zone = getZoneAt(x, z);
    const water = isWaterAt(x, z);
    let y = 0;
    if (water) {
      y = -4.2;
    } else if (zone || roadDist < 16) {
      y = 0;
    } else if (x > 910 && x < 1410 && z < -485 && z > -815) {
      y = -0.22;
    } else {
      y = getTerrainHeightAt(x, z);
    }
    posAttr.setY(i, y);

    // Zero-cost procedural biome vertex tinting (olive hills, dry golden pasture, warm sandy verge)
    const patch = surfaceNoise(x/4400+.5,z/3400+.5,12,10,111);
    const fine = surfaceNoise(x/4400+.5,z/3400+.5,39,32,112);
    if (water) {
      vColor.setRGB(0.28, 0.31, 0.24);
    } else if ((z > 980 && x > -1450 && x < -320) || getSurfaceAt(x, z) === 'sand') {
      // Warm sandy coastal verge along Costa Sudoeste & Orla de Aramar
      vColor.setRGB(0.76, 0.68, 0.46);
    } else if (y > 8) {
      // Elevated hills: deeper olive-green mottled with golden-brown rock/dry grass
      const dry = Math.max(0, Math.min(1, patch * 0.72 + fine * 0.28));
      vColor.setRGB(0.65 + dry * 0.21, 0.70 + dry * 0.12, 0.55 + dry * 0.12);
    } else if (roadDist < 24 && !zone) {
      // Sun-baked dusty ochre road shoulders along rural tracks
      vColor.setRGB(0.68, 0.6, 0.39);
    } else if (zone) {
      // Urban lots: muted earthy olive-slate so yards feel natural
      vColor.setRGB(0.74, 0.78, 0.61);
    } else {
      // Rural pastures: natural olive-green blended with golden-ochre patches
      const dry = Math.max(0, Math.min(1, patch * 0.8 + fine * 0.2));
      vColor.setRGB(0.62 + dry * 0.24, 0.74 + dry * 0.16, 0.53 + dry * 0.17);
    }
    terrainColors[i * 3] = vColor.r;
    terrainColors[i * 3 + 1] = vColor.g;
    terrainColors[i * 3 + 2] = vColor.b;
  }
  terrainGeo.setAttribute('color', new THREE.BufferAttribute(terrainColors, 3));
  terrainGeo.computeVertexNormals();

  const terrainMat = track(
    new THREE.MeshStandardMaterial({
      map: textures.grass,
      vertexColors: true,
      roughness: 0.94,
      metalness: 0.0,
    })
  );
  const terrain = new THREE.Mesh(terrainGeo, terrainMat);
  terrain.receiveShadow = true;
  worldGroup.add(terrain);

  // Procedural Atmospheric Sky Dome (gradient horizon + sun disc + wispy clouds + night stars)
  const skyUniforms: SkyUniforms = {
    uTopColor: { value: new THREE.Color(0x284b7a) },
    uHorizonColor: { value: new THREE.Color(0xe69f68) },
    uFogColor: { value: new THREE.Color(0xdca26e) },
    uFogStrength: { value: 1.0 },
    uSunColor: { value: new THREE.Color(0xffdfa3) },
    uSunDir: { value: new THREE.Vector3(0.68, 0.28, 0.67).normalize() },
    uNightFactor: { value: 0.0 },
    uTime: { value: 0.0 },
  };
  const skyGeo = track(new THREE.SphereGeometry(2900, isMobile ? 18 : 28, isMobile ? 12 : 16));
  const skyMat = track(
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: skyUniforms as unknown as Record<string, THREE.IUniform>,
      vertexShader: `
        varying vec3 vWorldDir;
        void main() {
          vWorldDir = normalize(position);
          gl_Position = projectionMatrix * viewMatrix * vec4(cameraPosition + position, 1.0);
        }
      `,
      fragmentShader: `
        uniform vec3 uTopColor;
        uniform vec3 uHorizonColor;
        uniform vec3 uFogColor;
        uniform float uFogStrength;
        uniform vec3 uSunColor;
        uniform vec3 uSunDir;
        uniform float uNightFactor;
        uniform float uTime;
        varying vec3 vWorldDir;

        float hash2(vec2 p) {
          return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
        }
        float noise2(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          float a = hash2(i);
          float b = hash2(i + vec2(1.0, 0.0));
          float c = hash2(i + vec2(0.0, 1.0));
          float d = hash2(i + vec2(1.0, 1.0));
          return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
        }

        void main() {
          vec3 dir = normalize(vWorldDir);
          float h = clamp(dir.y, 0.0, 1.0);
          float grad = pow(h, 0.42);
          vec3 col = mix(uHorizonColor, uTopColor, grad);

          // Dramatic golden-hour sun halo & luminous low horizon disc
          float sunDot = max(dot(dir, normalize(uSunDir)), 0.0);
          float broadGlow = pow(sunDot, 4.0) * 0.36;
          float halo = pow(sunDot, 14.0) * 0.52 + pow(sunDot, 88.0) * 0.72;
          float disc = smoothstep(0.9942, 0.9978, sunDot);
          float daylight = 1.0 - smoothstep(0.37, 0.86, uNightFactor);
          col += uSunColor * (broadGlow + halo + disc * 1.45) * daylight;

          // Layered warm sunlit wispy clouds (2 cheap noise octaves)
          if (dir.y > 0.015) {
            vec2 cuv = dir.xz / (dir.y + 0.19) * 1.25 + vec2(uTime * 0.006, uTime * 0.0022);
            float cl = noise2(cuv * 0.8) * 0.56 + noise2(cuv * 2.5 + 3.7) * 0.30 + noise2(cuv * 5.0 + 1.1) * 0.14;
            float band = smoothstep(0.02, 0.18, dir.y) * (1.0 - smoothstep(0.68, 0.97, dir.y));
            float cloudMask = smoothstep(0.43, 0.75, cl) * band;
            float cloudLit = smoothstep(0.48, 0.78, noise2(cuv + normalize(uSunDir).xz * 0.25));
            vec3 cloudDark = mix(uTopColor * 0.64, uHorizonColor * 0.52, 0.28);
            vec3 cloudBright = mix(uHorizonColor * 1.15, uSunColor * 1.18, 0.48 + sunDot * 0.36);
            vec3 cloudCol = mix(cloudDark, cloudBright, 0.35 + cloudLit * 0.65) * (1.0 - uNightFactor * 0.68);
            col = mix(col, cloudCol, cloudMask * (0.73 - uNightFactor * 0.28));
          }

          // Subtle upper-sky twilight/night stars
          if (uNightFactor > 0.42 && dir.y > 0.14) {
            vec2 suv = floor(dir.xz / max(0.18, dir.y) * 105.0);
            float st = hash2(suv);
            float starVis = step(0.9955, st) * smoothstep(0.14, 0.46, dir.y) * clamp((uNightFactor - 0.42) * 1.7, 0.0, 1.0);
            col += vec3(1.0, 0.93, 0.84) * starVis * (0.55 + 0.35 * sin(uTime * 2.1 + st * 40.0));
          }

          // Warm golden-apricot atmospheric horizon haze blending distant terrain & ocean seamlessly
          float horizonFalloff = mix(12.0, 3.6, clamp(uFogStrength, 0.2, 1.6));
          float mistAmt = exp(-max(dir.y, 0.0) * horizonFalloff);
          float sunVeil = pow(sunDot, 3.5) * (1.0 - uNightFactor * 0.75) * 0.42;
          vec3 horizonMist = mix(uFogColor, uSunColor, sunVeil * 0.46);
          col = mix(col, horizonMist, clamp(mistAmt * 0.98, 0.0, 0.99));

          gl_FragColor = vec4(col, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `,
    })
  );
  const skyDome = new THREE.Mesh(skyGeo, skyMat);
  skyDome.frustumCulled = false;
  worldGroup.add(skyDome);

  // Water (Rio Aramar, Reserva de Mangue, Atlantic Ocean) reflecting warm sunset tones
  const waterGeo = track(new THREE.PlaneGeometry(5600, 4600, 1, 1));
  waterGeo.rotateX(-Math.PI / 2);
  const waterMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x4e6f76,
      normalMap: textures.waterNormal,
      normalScale: new THREE.Vector2(0.3, 0.3),
      roughness: 0.34,
      metalness: 0.08,
      envMapIntensity: 0.0,
    })
  );
  const waterMesh = new THREE.Mesh(waterGeo, waterMat);
  waterMesh.position.y = -1.65;
  waterMesh.receiveShadow = !isMobile;
  worldGroup.add(waterMesh);

  // Coastal Sand Zones (Praia do Sol & dry Aramar SE Orla)
  const sandMat = track(
    new THREE.MeshStandardMaterial({
      map: textures.sand,
      roughness: 0.95,
      metalness: 0.0,
    })
  );
  const praiaGeo = track(new THREE.CircleGeometry(215, 28));
  praiaGeo.rotateX(-Math.PI / 2);
  const praiaSol = new THREE.Mesh(praiaGeo, sandMat);
  praiaSol.position.set(1145, -0.07, -625);
  praiaSol.scale.set(1.25, 1, 0.78);
  praiaSol.receiveShadow = true;
  worldGroup.add(praiaSol);

  // Orla de Aramar & Orla do Rio Norte Beaches (continuous chord-aligned sand + stone Calçadão boardwalk)
  const calcadaoMat = track(new THREE.MeshStandardMaterial({ map: textures.cobblePlain, color: 0xd6d3d1, roughness: 0.86 }));
  const addCoastalSegmentStrip = (
    ax: number,
    az: number,
    bx: number,
    bz: number,
    outwardDist: number,
    stripWidth: number,
    lenPad: number,
    y: number,
    mat: THREE.Material
  ) => {
    const dx = bx - ax;
    const dz = bz - az;
    const len = Math.hypot(dx, dz);
    if (len < 1) return;
    const tx = dx / len;
    const tz = dz / len;
    // Outward right-hand normal relative to direction A->B: (+tz, -tx)
    // West->East on North river gives (0, -1) (North); North->South on East ocean gives (1, 0) (East); East->West on South ocean gives (0, 1) (South).
    const nx = tz;
    const nz = -tx;
    const cx = (ax + bx) * 0.5 + nx * outwardDist;
    const cz = (az + bz) * 0.5 + nz * outwardDist;
    const geo = track(new THREE.PlaneGeometry(stripWidth, len + lenPad));
    geo.rotateX(-Math.PI / 2);
    const m = new THREE.Mesh(geo, mat);
    m.position.set(cx, y, cz);
    m.rotation.y = Math.atan2(dx, dz);
    m.receiveShadow = true;
    worldGroup.add(m);
  };

  // 1) Orla do Rio Norte (-120..620): continuous river sand + Calçadão north of Av. Beira-Rio
  const orlaNorteChords: Array<[number, number]> = [
    [-120, 250],
    [-65, 204],
    [0, 174],
    [80, 156],
    [170, 150],
    [300, 154],
    [410, 180],
    [520, 214],
    [620, 250],
  ];
  for (let i = 0; i < orlaNorteChords.length - 1; i++) {
    const [ax, az] = orlaNorteChords[i];
    const [bx, bz] = orlaNorteChords[i + 1];
    addCoastalSegmentStrip(ax, az, bx, bz, 10.6, 7.0, 6.0, 0.048, calcadaoMat);
    addCoastalSegmentStrip(ax, az, bx, bz, 25.0, 28.0, 12.0, 0.022, sandMat);
  }

  // 2) Orla Leste -> Orla SE Diagonal -> Orla Baía -> Orla Sul SW (-245..610): continuous Atlantic boardwalk & beach sand
  const orlaOceanChords: Array<{ a: [number, number]; b: [number, number]; roadHalfW: number; sandW: number }> = [
    { a: [845, 244], b: [845, 355], roadHalfW: 7.0, sandW: 36 },
    { a: [845, 355], b: [836, 432], roadHalfW: 7.0, sandW: 38 },
    { a: [836, 432], b: [774, 478], roadHalfW: 7.0, sandW: 40 },
    { a: [774, 478], b: [742, 564], roadHalfW: 7.0, sandW: 38 },
    { a: [742, 564], b: [678, 652], roadHalfW: 7.0, sandW: 38 },
    { a: [678, 652], b: [610, 740], roadHalfW: 7.0, sandW: 34 },
    { a: [610, 740], b: [610, 955], roadHalfW: 7.0, sandW: 30 },
    { a: [610, 948], b: [130, 948], roadHalfW: 7.0, sandW: 32 },
    { a: [130, 948], b: [51, 930], roadHalfW: 7.0, sandW: 34 },
    { a: [51, 930], b: [-245, 950], roadHalfW: 11.0, sandW: 34 },
  ];
  for (let i = 0; i < orlaOceanChords.length; i++) {
    const seg = orlaOceanChords[i];
    const [ax, az] = seg.a;
    const [bx, bz] = seg.b;
    const bwDist = seg.roadHalfW + 3.5;
    const sandDist = seg.roadHalfW + seg.sandW * 0.5;
    addCoastalSegmentStrip(ax, az, bx, bz, bwDist, 7.0, 6.0, 0.055, calcadaoMat);
    addCoastalSegmentStrip(ax, az, bx, bz, sandDist, seg.sandW, 14.0, 0.022, sandMat);
  }

  const costaSwSand = new THREE.Mesh(track(new THREE.PlaneGeometry(1065, 114)), sandMat);
  costaSwSand.rotation.x = -Math.PI / 2;
  costaSwSand.position.set(-885, 0.025, 1074);
  costaSwSand.receiveShadow = true;
  worldGroup.add(costaSwSand);

  // ==================== 2. URBAN PLAZAS & ROADS ====================
  const roadMats = {
    highway: track(
      new THREE.MeshStandardMaterial({
        map: textures.highway,
        ...(isMobile ? {} : { bumpMap: textures.asphaltBump, bumpScale: 0.025, roughnessMap: textures.asphaltRoughness }),
        roughness: 0.72,
        metalness: 0.0,
        envMapIntensity: 0.0,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      })
    ),
    asphalt: track(
      new THREE.MeshStandardMaterial({
        map: textures.asphalt,
        ...(isMobile ? {} : { bumpMap: textures.asphaltBump, bumpScale: 0.028, roughnessMap: textures.asphaltRoughness }),
        roughness: 0.75,
        metalness: 0.0,
        envMapIntensity: 0.0,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      })
    ),
    asphaltPlain: track(
      new THREE.MeshStandardMaterial({
        map: textures.asphaltPlain,
        ...(isMobile ? {} : { bumpMap: textures.asphaltBump, bumpScale: 0.024, roughnessMap: textures.asphaltRoughness }),
        roughness: 0.75,
        metalness: 0.0,
        envMapIntensity: 0.0,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
      })
    ),
    cobble: track(
      new THREE.MeshStandardMaterial({
        map: textures.cobble,
        ...(isMobile ? {} : { bumpMap: textures.asphaltBump, bumpScale: 0.055 }),
        roughness: 0.84,
        metalness: 0.0,
        envMapIntensity: 0.0,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      })
    ),
    cobblePlain: track(
      new THREE.MeshStandardMaterial({
        map: textures.cobblePlain,
        ...(isMobile ? {} : { bumpMap: textures.asphaltBump, bumpScale: 0.05 }),
        roughness: 0.84,
        metalness: 0.0,
        envMapIntensity: 0.0,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
      })
    ),
    runway: track(
      new THREE.MeshStandardMaterial({
        map: textures.runway,
        ...(isMobile ? {} : { bumpMap: textures.asphaltBump, bumpScale: 0.022, roughnessMap: textures.asphaltRoughness }),
        roughness: 0.72,
        metalness: 0.0,
        envMapIntensity: 0.0,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      })
    ),
    racetrack: track(
      new THREE.MeshStandardMaterial({
        color: 0xd0d2d6,
        map: textures.asphaltPlain,
        ...(isMobile ? {} : { bumpMap: textures.asphaltBump, bumpScale: 0.02, roughnessMap: textures.asphaltRoughness }),
        roughness: 0.68,
        metalness: 0.0,
        envMapIntensity: 0.0,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
      })
    ),
    dirt: track(
      new THREE.MeshStandardMaterial({
        map: textures.dirt,
        ...(isMobile ? {} : { bumpMap: textures.asphaltBump, bumpScale: 0.075 }),
        roughness: 0.94,
        metalness: 0.0,
        envMapIntensity: 0.0,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      })
    ),
    dirtPlain: track(
      new THREE.MeshStandardMaterial({
        map: textures.dirtPlain,
        ...(isMobile ? {} : { bumpMap: textures.asphaltBump, bumpScale: 0.07 }),
        roughness: 0.94,
        metalness: 0.0,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
      })
    ),
  };

  const concretePadMat = track(new THREE.MeshStandardMaterial({ map: textures.concrete, color: 0x777b81, roughness: 0.88, metalness: 0.04 }));
  const concreteLightMat = track(new THREE.MeshStandardMaterial({ map: textures.concrete, color: 0xb0b3b7, roughness: 0.82, metalness: 0.08 }));
  const cableMat = track(new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.7, roughness: 0.3 }));
  const beaconMat = track(
    new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xf59e0b, emissiveIntensity: 2.0 })
  );
  streetLightMats.push(beaconMat);
  const bridgeNeonMat = track(
    new THREE.MeshStandardMaterial({ color: 0x7dd3fc, emissive: 0x0ea5e9, emissiveIntensity: 0.9, roughness: 0.25 })
  );
  neonAccentMats.push(bridgeNeonMat);

  // Airport tarmac apron aligned precisely under the diagonal runway (-560,700 -> -125,830)
  const airportApronGroup = new THREE.Group();
  airportApronGroup.position.set(-342, 0.03, 765);
  airportApronGroup.rotation.y = -Math.atan2(130, 435);
  const airportApron = new THREE.Mesh(track(new THREE.PlaneGeometry(590, 146)), concretePadMat);
  airportApron.rotation.x = -Math.PI / 2;
  airportApron.receiveShadow = true;
  airportApronGroup.add(airportApron);
  worldGroup.add(airportApronGroup);

  // Geometry collectors to collapse ~250 road/bridge/landmark meshes into ~10 draw calls
  const roadGeosBySurface: Record<RoadSegment['surface'], THREE.BufferGeometry[]> = {
    highway: [],
    asphalt: [],
    cobble: [],
    runway: [],
    racetrack: [],
    dirt: [],
  };
  const bridgeConcreteGeos: THREE.BufferGeometry[] = [];
  const pylonConcreteGeos: THREE.BufferGeometry[] = [];
  const bridgeNeonGeos: THREE.BufferGeometry[] = [];
  const cableGeos: THREE.BufferGeometry[] = [];
  const beaconGeos: THREE.BufferGeometry[] = [];

  const pierBaseGeo = new THREE.CylinderGeometry(1.5, 2.0, 4.2, 16);
  stripToPosNormal(pierBaseGeo);
  const unitBoxGeo = new THREE.BoxGeometry(1, 1, 1);
  stripToPosNormal(unitBoxGeo);
  const unitSphereGeo = new THREE.SphereGeometry(1, 16, 12);
  stripToPosNormal(unitSphereGeo);
  const unitCylGeo = new THREE.CylinderGeometry(1, 1, 1, 8);
  stripToPosNormal(unitCylGeo);

  const tmpMat4 = new THREE.Matrix4();
  const tmpQuat = new THREE.Quaternion();
  const tmpPos = new THREE.Vector3();
  const tmpScale = new THREE.Vector3();
  const upVec = new THREE.Vector3(0, 1, 0);

  const appendCableStayedPylon = (x: number, z: number, heading: number, roadWidth: number) => {
    const pylonMatrix = new THREE.Matrix4().compose(
      new THREE.Vector3(x, 0, z),
      new THREE.Quaternion().setFromAxisAngle(upVec, heading),
      new THREE.Vector3(1, 1, 1)
    );
    const addLocalPart = (baseGeo: THREE.BufferGeometry, target: THREE.BufferGeometry[], lx: number, ly: number, lz: number, sx: number, sy: number, sz: number, rz = 0) => {
      const g = baseGeo.clone();
      tmpQuat.setFromAxisAngle(new THREE.Vector3(0, 0, 1), rz);
      tmpMat4.compose(tmpPos.set(lx, ly, lz), tmpQuat, tmpScale.set(sx, sy, sz));
      tmpMat4.premultiply(pylonMatrix);
      g.applyMatrix4(tmpMat4);
      target.push(g);
    };

    const half = roadWidth * 0.5 + 1.3;
    const legH = 38;
    addLocalPart(unitBoxGeo, pylonConcreteGeos, -half, legH * 0.5 - 3, 0, 1.5, legH, 2.0, -0.08);
    addLocalPart(unitBoxGeo, pylonConcreteGeos, half, legH * 0.5 - 3, 0, 1.5, legH, 2.0, 0.08);
    addLocalPart(unitBoxGeo, pylonConcreteGeos, 0, 22, 0, half * 2.1, 1.8, 2.0);
    addLocalPart(unitBoxGeo, pylonConcreteGeos, 0, 34, 0, half * 1.4, 2.2, 2.2);
    // Subtle 2000s cyan bridge crossbeam accent strips
    addLocalPart(unitBoxGeo, bridgeNeonGeos, 0, 22, 0, half * 1.98, 0.34, 2.14);
    addLocalPart(unitBoxGeo, bridgeNeonGeos, 0, 34, 0, half * 1.32, 0.34, 2.34);
    addLocalPart(unitSphereGeo, beaconGeos, 0, 36, 0, 0.7, 0.7, 0.7);

    [-half * 0.72, half * 0.72].forEach((ox) => {
      [-1, 1].forEach((dir) => {
        [12, 24, 34].forEach((reach) => {
          const start = new THREE.Vector3(ox, 33, 0);
          const end = new THREE.Vector3(ox * 1.2, 0.9, dir * reach);
          const len = start.distanceTo(end);
          const mid = start.clone().add(end).multiplyScalar(0.5);
          const cDir = end.clone().sub(start).normalize();
          const cg = unitCylGeo.clone();
          tmpQuat.setFromUnitVectors(upVec, cDir);
          tmpMat4.compose(mid, tmpQuat, tmpScale.set(0.08, len, 0.08));
          tmpMat4.premultiply(pylonMatrix);
          cg.applyMatrix4(tmpMat4);
          cableGeos.push(cg);
        });
      });
    });
  };

  // Build Smooth Road Ribbons + Continuous Curved Bridges + Parapet Colliders from smoothPoints (exact 1:1 with Minimap!)
  ROAD_NETWORK.forEach((road, roadIdx) => {
    const yBase = getRoadY(road, roadIdx);
    const pts = road.smoothPoints;
    roadGeosBySurface[road.surface].push(buildRoadRibbonGeometry(pts, road.width, road.closed, yBase));

    // Detect contiguous water spans along smoothPoints so bridges never have jagged overlapping boxes
    const seq = road.closed ? [...pts, pts[0]] : pts;
    const isBridgePt = seq.map((p) => isWaterAt(p.x, p.z));
    // Expand 1 shore vertex on each side for clean land-to-bridge anchoring
    const expanded = isBridgePt.slice();
    for (let i = 0; i < seq.length; i++) {
      if (isBridgePt[i]) {
        if (i > 0) expanded[i - 1] = true;
        if (i < seq.length - 1) expanded[i + 1] = true;
      }
    }

    const spans: Vec2[][] = [];
    let currentSpan: Vec2[] = [];
    for (let i = 0; i < seq.length; i++) {
      if (expanded[i]) {
        currentSpan.push(seq[i]);
      } else if (currentSpan.length > 0) {
        if (currentSpan.length >= 2) spans.push(currentSpan);
        currentSpan = [];
      }
    }
    if (currentSpan.length >= 2) spans.push(currentSpan);

    let pylonCount = 0;
    spans.forEach((span) => {
      // Smooth continuous concrete deck & parapet rails merged into shared concrete mesh
      bridgeConcreteGeos.push(buildContinuousBoxRibbonGeometry(span, 0, road.width * 0.5 + 1.2, -0.62, yBase - 0.03));
      const railOffset = road.width * 0.5 + 0.55;
      bridgeConcreteGeos.push(buildContinuousBoxRibbonGeometry(span, -railOffset, 0.34, yBase - 0.1, yBase + 0.92));
      bridgeConcreteGeos.push(buildContinuousBoxRibbonGeometry(span, railOffset, 0.34, yBase - 0.1, yBase + 0.92));

      // Physical bridge parapet colliders (aligned strictly to concrete guardrails, outside drivable lane)
      const spanNormals = computePolylineNormals(span, false);
      const colOffset = road.width * 0.5 + 0.85;
      const halfBox = 0.25;
      for (let i = 0; i < span.length - 1; i++) {
        const p0 = span[i];
        const p1 = span[i + 1];
        const n0 = spanNormals[i];
        const n1 = spanNormals[i + 1];
        const segLen = Math.hypot(p1.x - p0.x, p1.z - p0.z);
        const subSteps = Math.max(1, Math.round(segLen / 4.0));
        for (let s = 0; s < subSteps; s++) {
          const t = (s + 0.5) / subSteps;
          const bx = p0.x + (p1.x - p0.x) * t;
          const bz = p0.z + (p1.z - p0.z) * t;
          if (!isWaterAt(bx, bz)) continue;
          const nx = n0.x + (n1.x - n0.x) * t;
          const nz = n0.z + (n1.z - n0.z) * t;
          const nLen = Math.hypot(nx, nz) || 1;
          const ux = nx / nLen;
          const uz = nz / nLen;
          [-1, 1].forEach((side) => {
            const cx = bx + ux * colOffset * side;
            const cz = bz + uz * colOffset * side;
            if (getClosestRoadDistance(cx, cz) > 0.55) {
              colliders.push({
                minX: cx - halfBox,
                maxX: cx + halfBox,
                minZ: cz - halfBox,
                maxZ: cz + halfBox,
              });
            }
          });
        }
      }

      // Piers strictly over water points every ~36m
      let distSincePier = 0;
      for (let i = 1; i < span.length - 1; i++) {
        distSincePier += Math.hypot(span[i].x - span[i - 1].x, span[i].z - span[i - 1].z);
        if (distSincePier >= 36 && isWaterAt(span[i].x, span[i].z)) {
          distSincePier = 0;
          const pg = pierBaseGeo.clone();
          pg.translate(span[i].x, -2.5, span[i].z);
          bridgeConcreteGeos.push(pg);
        }
      }

      // Single centered cable-stayed pylon on major long spans
      if (
        (road.id === 'ponte-aramar-imaculada' || road.id === 'ponte-aramar-barra' || road.id === 'rodovia-circular') &&
        span.length >= 6 &&
        pylonCount < 2
      ) {
        const midIdx = Math.floor(span.length * 0.5);
        const mp = span[midIdx];
        if (isWaterAt(mp.x, mp.z)) {
          const prev = span[Math.max(0, midIdx - 1)];
          const next = span[Math.min(span.length - 1, midIdx + 1)];
          const heading = Math.atan2(next.x - prev.x, next.z - prev.z);
          appendCableStayedPylon(mp.x, mp.z, heading, road.width);
          pylonCount++;
        }
      }
    });
  });

  // Merge road ribbons by surface into <=4 draw calls
  (Object.keys(roadGeosBySurface) as Array<RoadSegment['surface']>).forEach((surface) => {
    const geos = roadGeosBySurface[surface];
    if (geos.length === 0) return;
    const merged = mergeGeometries(geos, false);
    geos.forEach((g) => g.dispose());
    if (merged) {
      track(merged);
      const mesh = new THREE.Mesh(merged, roadMats[surface]);
      mesh.receiveShadow = true;
      worldGroup.add(mesh);
    }
  });

  // Seamless Paved & Dirt Intersection Pads ("Entroncamentos") merged into 3 draw calls
  const junctions = getRoadJunctions();
  const unitCircleGeo = new THREE.CircleGeometry(1, 20);
  unitCircleGeo.rotateX(-Math.PI / 2);
  const asphaltPadGeos: THREE.BufferGeometry[] = [];
  const cobblePadGeos: THREE.BufferGeometry[] = [];
  const dirtPadGeos: THREE.BufferGeometry[] = [];
  junctions.forEach((j) => {
    const g = unitCircleGeo.clone();
    const r = j.radius * 1.12;
    g.scale(r, 1, r);
    g.translate(j.x, j.y, j.z);
    if (j.surface === 'cobble') cobblePadGeos.push(g);
    else if (j.surface === 'dirt') dirtPadGeos.push(g);
    else asphaltPadGeos.push(g);
  });
  unitCircleGeo.dispose();

  if (asphaltPadGeos.length > 0) {
    const merged = mergeGeometries(asphaltPadGeos, false);
    asphaltPadGeos.forEach((g) => g.dispose());
    if (merged) {
      track(merged);
      const m = new THREE.Mesh(merged, roadMats.asphaltPlain);
      m.receiveShadow = true;
      worldGroup.add(m);
    }
  }
  if (cobblePadGeos.length > 0) {
    const merged = mergeGeometries(cobblePadGeos, false);
    cobblePadGeos.forEach((g) => g.dispose());
    if (merged) {
      track(merged);
      const m = new THREE.Mesh(merged, roadMats.cobblePlain);
      m.receiveShadow = true;
      worldGroup.add(m);
    }
  }
  if (dirtPadGeos.length > 0) {
    const merged = mergeGeometries(dirtPadGeos, false);
    dirtPadGeos.forEach((g) => g.dispose());
    if (merged) {
      track(merged);
      const m = new THREE.Mesh(merged, roadMats.dirtPlain);
      m.receiveShadow = true;
      worldGroup.add(m);
    }
  }

  // Highway Jersey Barriers along circular SE-200 (wide gaps at all junctions & bridges)
  const hwRoad = ROAD_NETWORK.find((r) => r.id === 'rodovia-circular')!;
  const hwPts = hwRoad.smoothPoints;
  const hwNormals = computePolylineNormals(hwPts, true);
  const barrierPositions: Array<{ x: number; z: number; yaw: number }> = [];

  for (let i = 0; i < hwPts.length; i++) {
    const pt = hwPts[i];
    const next = hwPts[(i + 1) % hwPts.length];
    const n = hwNormals[i];
    const yaw = Math.atan2(next.x - pt.x, next.z - pt.z);

    // Skip barriers near any branch road junction or bridge over water
    let nearBranchRoad = false;
    for (const r of ROAD_NETWORK) {
      if (r.id === 'rodovia-circular') continue;
      const pts = r.smoothPoints;
      const count = r.closed ? pts.length : pts.length - 1;
      for (let j = 0; j < count; j++) {
        if (distToSegment(pt.x, pt.z, pts[j].x, pts[j].z, pts[(j + 1) % pts.length].x, pts[(j + 1) % pts.length].z) < 40) {
          nearBranchRoad = true;
          break;
        }
      }
      if (nearBranchRoad) break;
    }
    if (nearBranchRoad || isWaterAt(pt.x, pt.z)) continue;
    const offset = hwRoad.width * 0.5 + 1.1;
    const lx = pt.x + n.x * offset;
    const lz = pt.z + n.z * offset;
    const rx = pt.x - n.x * offset;
    const rz = pt.z - n.z * offset;
    if (!isWaterAt(lx, lz)) barrierPositions.push({ x: lx, z: lz, yaw });
    if (!isWaterAt(rx, rz)) barrierPositions.push({ x: rx, z: rz, yaw });
  }
  if (barrierPositions.length > 0) {
    const bGeo = track(new THREE.BoxGeometry(0.55, 0.85, 11.5));
    const bMesh = new THREE.InstancedMesh(bGeo, concreteLightMat, barrierPositions.length);
    const dObj = new THREE.Object3D();
    barrierPositions.forEach((bp, idx) => {
      dObj.position.set(bp.x, 0.44, bp.z);
      dObj.rotation.set(0, bp.yaw, 0);
      dObj.updateMatrix();
      bMesh.setMatrixAt(idx, dObj.matrix);
    });
    bMesh.instanceMatrix.needsUpdate = true;
    bMesh.computeBoundingSphere();
    worldGroup.add(bMesh);
  }

  // ==================== 2B. AUTÓDROMO INTERNACIONAL COSTA DE ARAMAR ====================
  {
    const curbRedMat = track(new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.68, metalness: 0.05 }));
    const curbWhiteMat = track(new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.68, metalness: 0.05 }));
    const gravelMat = track(new THREE.MeshStandardMaterial({ color: 0xc2b28f, roughness: 0.96, metalness: 0.0 }));
    const paddockWhiteMat = track(new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.55, metalness: 0.12 }));
    const paddockSlateMat = track(new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.5, metalness: 0.32 }));
    const paddockGlassMat = track(new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.18, metalness: 0.72, emissive: 0x0c4a6e, emissiveIntensity: 0.25 }));
    windowGlowMats.push(paddockGlassMat);
    const gantryRedMat = track(new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xdc2626, emissiveIntensity: 1.9 }));
    streetLightMats.push(gantryRedMat);
    const floodBulbMat = track(new THREE.MeshStandardMaterial({ color: 0xf8fafc, emissive: 0xfef3c7, emissiveIntensity: 2.1 }));
    streetLightMats.push(floodBulbMat);

    // Alternating red & white zebra curbs along BOTH edges of all Autódromo track segments
    const redCurbMats: THREE.Matrix4[] = [];
    const whiteCurbMats: THREE.Matrix4[] = [];
    const cObj = new THREE.Object3D();
    ROAD_NETWORK.filter((r) => r.tier === 'racetrack').forEach((road) => {
      const pts = road.smoothPoints;
      const norms = computePolylineNormals(pts, road.closed);
      const count = road.closed ? pts.length : pts.length - 1;
      const halfW = road.width * 0.5 + 0.58;
      let curbIdx = 0;
      for (let i = 0; i < count; i++) {
        const p0 = pts[i];
        const p1 = pts[(i + 1) % pts.length];
        const segLen = Math.hypot(p1.x - p0.x, p1.z - p0.z);
        if (segLen < 0.8) continue;
        const yaw = Math.atan2(p1.x - p0.x, p1.z - p0.z);
        const mx = (p0.x + p1.x) * 0.5;
        const mz = (p0.z + p1.z) * 0.5;
        const nx = (norms[i].x + norms[(i + 1) % pts.length].x) * 0.5;
        const nz = (norms[i].z + norms[(i + 1) % pts.length].z) * 0.5;
        const nLen = Math.hypot(nx, nz) || 1;
        const ux = nx / nLen;
        const uz = nz / nLen;
        const steps = Math.max(1, Math.round(segLen / 4.2));
        const pieceLen = segLen / steps;
        for (let s = 0; s < steps; s++) {
          const t = (s + 0.5) / steps - 0.5;
          const sx = mx + Math.sin(yaw) * (t * segLen);
          const sz = mz + Math.cos(yaw) * (t * segLen);
          [-1, 1].forEach((side) => {
            const cx = sx + ux * halfW * side;
            const cz = sz + uz * halfW * side;
            // Skip curb where an infield link branches into the outer loop (prevents red stripes cutting across intersections)
            if (road.id === 'autodromo-externo') {
              const nearLink =
                Math.hypot(cx + 380, cz - 350) < 16 ||
                Math.hypot(cx + 375, cz - 528) < 18 ||
                Math.hypot(cx + 290, cz - 318) < 16 ||
                Math.hypot(cx + 245, cz - 495) < 16 ||
                Math.hypot(cx + 600, cz - 468) < 16 ||
                Math.hypot(cx + 495, cz - 562) < 16;
              if (nearLink) return;
            }
            cObj.position.set(cx, 0.218, cz);
            cObj.rotation.set(0, yaw, 0);
            cObj.scale.set(1.18, 0.14, pieceLen + 0.08);
            cObj.updateMatrix();
            if ((curbIdx + s) % 2 === 0) redCurbMats.push(cObj.matrix.clone());
            else whiteCurbMats.push(cObj.matrix.clone());
          });
        }
        curbIdx++;
      }
    });
    const addInst = (geo: THREE.BufferGeometry, mat: THREE.Material, list: THREE.Matrix4[], cast = false) => {
      if (list.length === 0) return;
      const inst = new THREE.InstancedMesh(geo, mat, list.length);
      list.forEach((m, i) => inst.setMatrixAt(i, m));
      inst.instanceMatrix.needsUpdate = true;
      inst.receiveShadow = true;
      inst.castShadow = cast && !lowDetail;
      inst.computeBoundingSphere();
      worldGroup.add(inst);
    };
    const curbBoxGeo = track(new THREE.BoxGeometry(1, 1, 1));
    addInst(curbBoxGeo, curbRedMat, redCurbMats, false);
    addInst(curbBoxGeo, curbWhiteMat, whiteCurbMats, false);

    // Gravel runoff traps strictly outside major high-speed braking corners (no trees, clear escape space)
    const runoffSpecs: Array<{ x: number; z: number; rx: number; rz: number; yaw: number }> = [
      { x: -195, z: 342, rx: 32, rz: 20, yaw: 0.45 }, // Curva da Baía NE
      { x: -292, z: 306, rx: 28, rz: 15, yaw: -0.15 }, // Curva Norte
      { x: -862, z: 616, rx: 34, rz: 22, yaw: -0.25 }, // Hairpin Oeste
      { x: -735, z: 505, rx: 26, rz: 14, yaw: -0.42 }, // Entrada Oeste
    ];
    runoffSpecs.forEach((rs) => {
      const g = new THREE.Mesh(track(new THREE.CircleGeometry(1, 20)), gravelMat);
      g.rotation.x = -Math.PI / 2;
      g.rotation.z = rs.yaw;
      g.scale.set(rs.rx, rs.rz, 1);
      g.position.set(rs.x, 0.08, rs.z);
      g.receiveShadow = true;
      worldGroup.add(g);
    });

    // Main Straight Start/Finish Line & Gantry Arch at (-568, 580) spanning 22m-wide track
    const startX = -568;
    const startZ = 580;
    const startYaw = Math.atan2(145, -36);
    const startGroup = new THREE.Group();
    startGroup.position.set(startX, 0, startZ);
    startGroup.rotation.y = startYaw;

    // Painted checkered Start/Finish strip flush on tarmac
    const checkerTileGeo = track(new THREE.PlaneGeometry(1.85, 1.85));
    checkerTileGeo.rotateX(-Math.PI / 2);
    const chkWhite: THREE.Matrix4[] = [];
    const chkDark: THREE.Matrix4[] = [];
    for (let col = -5; col <= 5; col++) {
      for (let row = 0; row < 2; row++) {
        cObj.position.set(col * 1.9, 0.228, (row - 0.5) * 1.9);
        cObj.rotation.set(0, 0, 0);
        cObj.scale.set(1, 1, 1);
        cObj.updateMatrix();
        if ((col + row + 10) % 2 === 0) chkWhite.push(cObj.matrix.clone());
        else chkDark.push(cObj.matrix.clone());
      }
    }
    const chkWInst = new THREE.InstancedMesh(checkerTileGeo, curbWhiteMat, chkWhite.length);
    chkWhite.forEach((m, i) => chkWInst.setMatrixAt(i, m));
    chkWInst.instanceMatrix.needsUpdate = true;
    const chkDInst = new THREE.InstancedMesh(checkerTileGeo, paddockSlateMat, chkDark.length);
    chkDark.forEach((m, i) => chkDInst.setMatrixAt(i, m));
    chkDInst.instanceMatrix.needsUpdate = true;
    startGroup.add(chkWInst, chkDInst);

    // Steel Gantry Arch spanning strictly outside the 22m track (legs at x = ±12.8m, height = 8.4m)
    const legL = new THREE.Mesh(track(new THREE.BoxGeometry(1.1, 8.8, 1.1)), paddockSlateMat);
    legL.position.set(-12.8, 4.4, 0);
    const legR = legL.clone();
    legR.position.set(12.8, 4.4, 0);
    const beam = new THREE.Mesh(track(new THREE.BoxGeometry(27.0, 1.75, 1.65)), paddockSlateMat);
    beam.position.set(0, 8.4, 0);
    const stripe = new THREE.Mesh(track(new THREE.BoxGeometry(27.1, 0.36, 1.72)), curbRedMat);
    stripe.position.set(0, 9.25, 0);
    startGroup.add(legL, legR, beam, stripe);
    // 5 iconic starting light pods facing approaching cars
    for (let li = -2; li <= 2; li++) {
      const pod = new THREE.Mesh(track(new THREE.BoxGeometry(0.95, 0.72, 0.25)), gantryRedMat);
      pod.position.set(li * 2.4, 8.3, -0.88);
      startGroup.add(pod);
    }
    worldGroup.add(startGroup);
    // Exact OBB colliders strictly at gantry legs outside the asphalt
    [-12.8, 12.8].forEach((lx) => {
      const wx = startX + Math.cos(startYaw) * lx;
      const wz = startZ - Math.sin(startYaw) * lx;
      colliders.push(makeObbCollider(wx, wz, 1.2, 1.2, startYaw));
    });

    // Pit Building & Garages south of Start/Finish straight at (-555, 616) — clear of road & acesso
    const pitX = -555;
    const pitZ = 616;
    const pitGroup = new THREE.Group();
    pitGroup.position.set(pitX, 0, pitZ);
    pitGroup.rotation.y = startYaw - Math.PI * 0.5;
    const pitPad = new THREE.Mesh(track(new THREE.BoxGeometry(66, 0.14, 22)), concretePadMat);
    pitPad.position.y = 0.07;
    pitPad.receiveShadow = true;
    const pitBody = new THREE.Mesh(track(new THREE.BoxGeometry(58, 7.6, 14)), paddockWhiteMat);
    pitBody.position.y = 3.8;
    pitBody.castShadow = !lowDetail;
    pitBody.receiveShadow = true;
    const pitRoof = new THREE.Mesh(track(new THREE.BoxGeometry(62, 0.9, 17)), paddockSlateMat);
    pitRoof.position.y = 7.9;
    const pitAccent = new THREE.Mesh(track(new THREE.BoxGeometry(62.2, 0.48, 17.2)), curbRedMat);
    pitAccent.position.y = 8.45;
    const pitGlass = new THREE.Mesh(track(new THREE.BoxGeometry(54, 2.3, 14.3)), paddockGlassMat);
    pitGlass.position.y = 5.4;
    pitGroup.add(pitPad, pitBody, pitRoof, pitAccent, pitGlass);
    // 6 dark garage bay doors facing the track
    for (let bi = 0; bi < 6; bi++) {
      const bay = new THREE.Mesh(track(new THREE.BoxGeometry(6.8, 3.1, 0.3)), paddockSlateMat);
      bay.position.set(-22.5 + bi * 9.0, 1.65, -7.1);
      pitGroup.add(bay);
    }
    worldGroup.add(pitGroup);
    colliders.push(makeObbCollider(pitX, pitZ, 58.2, 14.2, startYaw - Math.PI * 0.5));

    // Race Control Tower (Torre de Cronometragem) beside Pit Building at (-495, 600)
    const towX = -495;
    const towZ = 600;
    const towerGroup = new THREE.Group();
    towerGroup.position.set(towX, 0, towZ);
    towerGroup.rotation.y = startYaw - Math.PI * 0.5;
    const tBase = new THREE.Mesh(track(new THREE.BoxGeometry(8.5, 11.5, 8.5)), paddockWhiteMat);
    tBase.position.y = 5.75;
    tBase.castShadow = !lowDetail;
    const tDeck = new THREE.Mesh(track(new THREE.BoxGeometry(11.4, 3.6, 10.6)), paddockGlassMat);
    tDeck.position.y = 12.8;
    const tCap = new THREE.Mesh(track(new THREE.BoxGeometry(12.2, 0.9, 11.4)), paddockSlateMat);
    tCap.position.y = 15.0;
    const tBeacon = new THREE.Mesh(track(new THREE.SphereGeometry(0.65, 10, 8)), gantryRedMat);
    tBeacon.position.y = 16.0;
    towerGroup.add(tBase, tDeck, tCap, tBeacon);
    worldGroup.add(towerGroup);
    colliders.push(makeObbCollider(towX, towZ, 8.8, 8.8, startYaw - Math.PI * 0.5));

    // 3 Covered Spectator Grandstands overlooking the straights & hairpin
    const standSpecs: Array<{ x: number; z: number; yaw: number; len: number; accent: number }> = [
      { x: -678, z: 560, yaw: startYaw - Math.PI * 0.5 + Math.PI, len: 42, accent: 0xf59e0b }, // Main Straight North Infield
      { x: -720, z: 646, yaw: 0.14, len: 38, accent: 0x0ea5e9 }, // West Hairpin
      { x: -260, z: 534, yaw: -0.25, len: 34, accent: 0xef4444 }, // East Exit Straight
    ];
    standSpecs.forEach((st) => {
      const sg = new THREE.Group();
      sg.position.set(st.x, 0, st.z);
      sg.rotation.y = st.yaw;
      const base = new THREE.Mesh(track(new THREE.BoxGeometry(st.len, 1.4, 12.5)), concreteLightMat);
      base.position.y = 0.7;
      const tier1 = new THREE.Mesh(
        track(new THREE.BoxGeometry(st.len - 1.2, 1.8, 9.2)),
        track(new THREE.MeshStandardMaterial({ color: st.accent, roughness: 0.72 }))
      );
      tier1.position.set(0, 2.2, 1.5);
      const tier2 = new THREE.Mesh(
        track(new THREE.BoxGeometry(st.len - 1.2, 1.9, 5.4)),
        paddockWhiteMat
      );
      tier2.position.set(0, 4.0, 3.3);
      const canopy = new THREE.Mesh(track(new THREE.BoxGeometry(st.len + 2, 0.55, 13.8)), paddockSlateMat);
      canopy.position.set(0, 7.6, 0.8);
      canopy.rotation.x = 0.1;
      sg.add(base, tier1, tier2, canopy);
      worldGroup.add(sg);
      colliders.push(makeObbCollider(st.x, st.z, st.len, 12.6, st.yaw));
    });

    // 12 Stadium Floodlight Masts around the track perimeter for dusk/night racing
    const floodPositions: Array<[number, number]> = [
      [-860, 560], [-825, 650], [-690, 622], [-595, 610], [-455, 578], [-320, 540],
      [-215, 505], [-178, 395], [-210, 305], [-335, 295], [-475, 375], [-680, 470],
    ];
    const mastMats: THREE.Matrix4[] = [];
    const headMats: THREE.Matrix4[] = [];
    floodPositions.forEach(([fx, fz]) => {
      cObj.position.set(fx, 8.5, fz);
      cObj.rotation.set(0, 0, 0);
      cObj.scale.set(0.45, 17, 0.45);
      cObj.updateMatrix();
      mastMats.push(cObj.matrix.clone());
      cObj.position.set(fx, 17.1, fz);
      cObj.scale.set(3.4, 0.85, 1.15);
      cObj.rotation.set(0, Math.atan2(-500 - fx, 480 - fz), 0);
      cObj.updateMatrix();
      headMats.push(cObj.matrix.clone());
    });
    const mastGeo = track(new THREE.BoxGeometry(1, 1, 1));
    addInst(mastGeo, paddockSlateMat, mastMats, false);
    addInst(mastGeo, floodBulbMat, headMats, false);
  }

  // ==================== 3. PROCEDURAL ZONING & BUILDINGS ====================
  generateProceduralCity(worldGroup, textures, colliders, streetLightMats, track, lowDetail, neonAccentMats, windowGlowMats);

  // ==================== 4. PORT CRANES, LIGHTHOUSE & ILHA DO FORTE (MERGED) ====================
  // Barra Eastern Harbor Quay & Gantry Crane anchored on shoreline (x=1438, z=-390)
  const quayGeo = unitBoxGeo.clone();
  quayGeo.scale(52, 2.8, 120);
  quayGeo.translate(1438, -0.35, -390);
  bridgeConcreteGeos.push(quayGeo);
  colliders.push({ minX: 1412, maxX: 1464, minZ: -450, maxZ: -330 });

  const craneYellowMat = track(new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.45, metalness: 0.4 }));
  const craneGeos: THREE.BufferGeometry[] = [];
  const craneRot = new THREE.Matrix4().compose(
    new THREE.Vector3(1442, 0, -390),
    new THREE.Quaternion().setFromAxisAngle(upVec, Math.PI * 0.5),
    new THREE.Vector3(1, 1, 1)
  );
  [-12, 12].forEach((ox) => {
    [-5, 5].forEach((oz) => {
      const leg = unitBoxGeo.clone();
      tmpMat4.makeScale(1.4, 22, 1.4).setPosition(ox, 11, oz).premultiply(craneRot);
      leg.applyMatrix4(tmpMat4);
      craneGeos.push(leg);
    });
  });
  const boomGeo = unitBoxGeo.clone();
  tmpMat4.makeScale(36, 2.0, 2.6).setPosition(0, 22.5, 0).premultiply(craneRot);
  boomGeo.applyMatrix4(tmpMat4);
  craneGeos.push(boomGeo);
  const mergedCrane = mergeGeometries(craneGeos, false);
  craneGeos.forEach((g) => g.dispose());
  if (mergedCrane) {
    track(mergedCrane);
    worldGroup.add(new THREE.Mesh(mergedCrane, craneYellowMat));
  }

  // Farol da Barra on scenic coastal cape (1432, -585)
  const stackRedMat = track(new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.52 }));
  const lhBase = new THREE.Mesh(
    track(new THREE.CylinderGeometry(2.6, 4.2, 28, 24)),
    track(new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.45 }))
  );
  lhBase.position.set(1432, 14, -585);
  const lhBand = new THREE.Mesh(track(new THREE.CylinderGeometry(3.2, 3.6, 8, 24)), stackRedMat);
  lhBand.position.set(1432, 16, -585);
  worldGroup.add(lhBase, lhBand);
  colliders.push(makeCircleCollider(1432, -585, 4.2));

  const lhBeaconGeo = unitSphereGeo.clone();
  lhBeaconGeo.scale(2.2, 2.2, 2.2);
  lhBeaconGeo.translate(1432, 30, -585);
  beaconGeos.push(lhBeaconGeo);

  // Central Mangrove Fort Island (merged)
  const fortWallMat = track(new THREE.MeshStandardMaterial({ color: 0xa8a29e, roughness: 0.88 }));
  const fortBaseGeo = stripToPosNormal(new THREE.CylinderGeometry(16, 19, 7.5, 24));
  fortBaseGeo.translate(210, 6.2, -135);
  const fortKeepGeo = stripToPosNormal(new THREE.CylinderGeometry(9.2, 10.2, 10, 24));
  fortKeepGeo.translate(210, 11.8, -135);
  const mergedFort = mergeGeometries([fortBaseGeo, fortKeepGeo], false);
  fortBaseGeo.dispose();
  fortKeepGeo.dispose();
  if (mergedFort) {
    track(mergedFort);
    worldGroup.add(new THREE.Mesh(mergedFort, fortWallMat));
  }
  colliders.push(makeCircleCollider(210, -135, 16.5));

  // Flush merged bridges, piers, pylons, cables, and beacons into 4 draw calls
  if (bridgeConcreteGeos.length > 0) {
    const merged = mergeGeometries(bridgeConcreteGeos, false);
    bridgeConcreteGeos.forEach((g) => g.dispose());
    if (merged) {
      track(merged);
      const m = new THREE.Mesh(merged, concreteLightMat);
      m.receiveShadow = true;
      worldGroup.add(m);
    }
  }
  if (pylonConcreteGeos.length > 0) {
    const merged = mergeGeometries(pylonConcreteGeos, false);
    pylonConcreteGeos.forEach((g) => g.dispose());
    if (merged) {
      track(merged);
      const m = new THREE.Mesh(merged, concreteLightMat);
      m.castShadow = !lowDetail;
      m.receiveShadow = true;
      worldGroup.add(m);
    }
  }
  if (cableGeos.length > 0) {
    const merged = mergeGeometries(cableGeos, false);
    cableGeos.forEach((g) => g.dispose());
    if (merged) {
      track(merged);
      worldGroup.add(new THREE.Mesh(merged, cableMat));
    }
  }
  if (bridgeNeonGeos.length > 0) {
    const merged = mergeGeometries(bridgeNeonGeos, false);
    bridgeNeonGeos.forEach((g) => g.dispose());
    if (merged) {
      track(merged);
      worldGroup.add(new THREE.Mesh(merged, bridgeNeonMat));
    }
  }
  if (beaconGeos.length > 0) {
    const merged = mergeGeometries(beaconGeos, false);
    beaconGeos.forEach((g) => g.dispose());
    if (merged) {
      track(merged);
      worldGroup.add(new THREE.Mesh(merged, beaconMat));
    }
  }

  pierBaseGeo.dispose();
  unitBoxGeo.dispose();
  unitSphereGeo.dispose();
  unitCylGeo.dispose();

  // ==================== 5. RURAL COTTAGES, BARNS, CHAPELS, SILOS & FENCES ====================
  const validHomesteads = RURAL_HOMESTEADS.filter(
    (h) => !isWaterAt(h.x, h.z) && getClosestRoadDistance(h.x, h.z) >= 8.0
  );
  if (validHomesteads.length > 0) {
    const cBoxGeo = track(new THREE.BoxGeometry(1, 1, 1));
    const cRoofGeo = track(new THREE.ConeGeometry(1, 1, 4));
    cRoofGeo.rotateY(Math.PI / 4);
    const cCylGeo = track(new THREE.CylinderGeometry(1, 1, 1, 18));

    const yardMat = track(new THREE.MeshStandardMaterial({ map: textures.dirtPlain, roughness: 0.96 }));
    const wallMat = track(new THREE.MeshStandardMaterial({ map: textures.plaster, color: 0xffffff, roughness: 0.88 }));
    const roofMat = track(new THREE.MeshStandardMaterial({ map: textures.roofTerracotta, roughness: 0.82 }));
    const timberMat = track(new THREE.MeshStandardMaterial({ map: textures.bark, color: 0x8d6b4c, roughness: 0.88 }));
    const siloMetalMat = track(new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.42, metalness: 0.55 }));
    const hayMat = track(new THREE.MeshStandardMaterial({ color: 0xd9a74a, roughness: 0.94 }));
    const goldCrossMat = track(new THREE.MeshStandardMaterial({ color: 0xfde68a, emissive: 0xf59e0b, emissiveIntensity: 0.55, roughness: 0.3 }));
    const cottageWinMat = track(
      new THREE.MeshStandardMaterial({
        color: 0xfef3c7,
        emissive: 0xfbbf24,
        emissiveIntensity: 0.75,
        roughness: 0.3,
      })
    );
    windowGlowMats.push(cottageWinMat);

    const yards = new THREE.InstancedMesh(cBoxGeo, yardMat, validHomesteads.length);
    const walls = new THREE.InstancedMesh(cBoxGeo, wallMat, validHomesteads.length);
    const roofs = new THREE.InstancedMesh(cRoofGeo, roofMat, validHomesteads.length);
    const doors = new THREE.InstancedMesh(cBoxGeo, timberMat, validHomesteads.length);
    const windows = new THREE.InstancedMesh(cBoxGeo, cottageWinMat, validHomesteads.length * 2);
    const posts = new THREE.InstancedMesh(cBoxGeo, timberMat, validHomesteads.length * 2);

    const siloMatrices: THREE.Matrix4[] = [];
    const fenceMatrices: THREE.Matrix4[] = [];
    const hayMatrices: THREE.Matrix4[] = [];
    const chapelWallMatrices: THREE.Matrix4[] = [];
    const chapelRoofMatrices: THREE.Matrix4[] = [];
    const crossMatrices: THREE.Matrix4[] = [];

    const rParent = new THREE.Matrix4();
    const rLocal = new THREE.Matrix4();
    const rPos = new THREE.Vector3();
    const rQuat = new THREE.Quaternion();
    const rEuler = new THREE.Euler();
    const rScale = new THREE.Vector3();
    const rColor = new THREE.Color();

    const makeWorldMatrix = (lx: number, ly: number, lz: number, sx: number, sy: number, sz: number, rz = 0): THREE.Matrix4 => {
      rPos.set(lx, ly, lz);
      rEuler.set(0, 0, rz);
      rQuat.setFromEuler(rEuler);
      rScale.set(sx, sy, sz);
      return new THREE.Matrix4().compose(rPos, rQuat, rScale).premultiply(rParent);
    };

    const applyLocal = (
      mesh: THREE.InstancedMesh,
      idx: number,
      lx: number,
      ly: number,
      lz: number,
      sx: number,
      sy: number,
      sz: number
    ) => {
      rPos.set(lx, ly, lz);
      rQuat.identity();
      rScale.set(sx, sy, sz);
      rLocal.compose(rPos, rQuat, rScale);
      rLocal.premultiply(rParent);
      mesh.setMatrixAt(idx, rLocal);
    };

    validHomesteads.forEach((h, idx) => {
      const isBarn = h.style === 'barn';
      const isChapel = h.style === 'chapel';
      const w = isBarn ? 12.2 : isChapel ? 6.6 : h.style === 'ranch' ? 10.6 : h.style === 'cabin' ? 7.6 : 8.6;
      const d = isBarn ? 9.2 : isChapel ? 10.0 : h.style === 'ranch' ? 8.2 : h.style === 'cabin' ? 6.8 : 7.4;
      const wallH = isBarn ? 5.1 : isChapel ? 4.8 : h.style === 'cabin' ? 3.5 : 3.9;
      const roofH = isBarn ? 3.2 : isChapel ? 2.8 : h.style === 'ranch' ? 2.6 : 2.9;
      const hy = getTerrainHeightAt(h.x, h.z);

      rPos.set(h.x, hy, h.z);
      rEuler.set(0, h.yaw, 0);
      rQuat.setFromEuler(rEuler);
      rScale.set(1, 1, 1);
      rParent.compose(rPos, rQuat, rScale);

      // Packed dirt front yard pad
      applyLocal(yards, idx, 0, 0.05, 0.9, w + 5.6, 0.1, d + 6.8);

      // Main structure body (tinted stucco / wood / barn red / chapel whitewash)
      applyLocal(walls, idx, 0, wallH * 0.5, 0, w, wallH, d);
      rColor.setHex(h.wallTint);
      walls.setColorAt(idx, rColor);

      // Overhanging terracotta hip roof
      applyLocal(roofs, idx, 0, wallH + roofH * 0.5 - 0.12, 0, (w + 1.8) * 0.78, roofH, (d + 2.2) * 0.78);

      // Front wooden door (wider double barn door or arched chapel door)
      applyLocal(doors, idx, 0, isBarn ? 1.65 : 1.2, d * 0.5 + 0.04, isBarn ? 3.1 : 1.35, isBarn ? 3.3 : 2.4, 0.14);

      // Glowing front windows flanking the door
      applyLocal(windows, idx * 2, -w * 0.3, wallH * 0.58, d * 0.5 + 0.04, 1.15, 1.05, 0.12);
      applyLocal(windows, idx * 2 + 1, w * 0.3, wallH * 0.58, d * 0.5 + 0.04, 1.15, 1.05, 0.12);

      // Front porch veranda timber posts (or chapel facade pillars)
      applyLocal(posts, idx * 2, -w * 0.42, 1.45, d * 0.5 + 1.15, 0.26, 2.9, 0.26);
      applyLocal(posts, idx * 2 + 1, w * 0.42, 1.45, d * 0.5 + 1.15, 0.26, 2.9, 0.26);

      // Chapel belfry steeple & glowing cross
      if (isChapel) {
        chapelWallMatrices.push(makeWorldMatrix(0, wallH + 2.2, d * 0.25, 2.1, 4.4, 2.1));
        chapelRoofMatrices.push(makeWorldMatrix(0, wallH + 5.25, d * 0.25, 1.75, 2.1, 1.75));
        crossMatrices.push(makeWorldMatrix(0, wallH + 6.95, d * 0.25, 0.18, 1.65, 0.18));
        crossMatrices.push(makeWorldMatrix(0, wallH + 7.25, d * 0.25, 0.95, 0.18, 0.18));
      }

      // Grain silo / elevated rural water tank & hay bales
      if (h.hasSilo || isBarn) {
        const sx = w * 0.5 + 2.3;
        siloMatrices.push(makeWorldMatrix(sx, 3.8, -d * 0.18, 1.65, 7.6, 1.65));
        hayMatrices.push(makeWorldMatrix(-w * 0.5 - 1.9, 0.65, d * 0.15, 0.72, 1.3, 0.72));
        hayMatrices.push(makeWorldMatrix(-w * 0.5 - 2.9, 0.65, d * 0.25, 0.72, 1.3, 0.72));
      }

      // Split-rail wooden pasture fence framing sides & rear
      if (h.hasFence) {
        const fw = w * 0.5 + 3.2;
        const fd = d * 0.5 + 3.6;
        // Side fence posts & rails
        [-fw, fw].forEach((fx) => {
          for (let fz = -fd; fz <= fd * 0.65; fz += 3.2) {
            fenceMatrices.push(makeWorldMatrix(fx, 0.65, fz, 0.18, 1.3, 0.18));
          }
          fenceMatrices.push(makeWorldMatrix(fx, 0.95, -fd * 0.18, 0.1, 0.14, fd * 1.65));
          fenceMatrices.push(makeWorldMatrix(fx, 0.52, -fd * 0.18, 0.1, 0.14, fd * 1.65));
        });
        // Back fence rail
        fenceMatrices.push(makeWorldMatrix(0, 0.95, -fd, fw * 2, 0.14, 0.1));
        fenceMatrices.push(makeWorldMatrix(0, 0.52, -fd, fw * 2, 0.14, 0.1));
      }

      // Exact oriented bounding box collider matching the building footprint
      colliders.push(makeObbCollider(h.x, h.z, w, d, h.yaw, 0));
    });

    [yards, walls, roofs, doors, windows, posts].forEach((inst) => {
      inst.instanceMatrix.needsUpdate = true;
      inst.receiveShadow = true;
      inst.computeBoundingSphere();
    });
    if (walls.instanceColor) walls.instanceColor.needsUpdate = true;
    walls.castShadow = !lowDetail;
    roofs.castShadow = !lowDetail;
    worldGroup.add(yards, walls, roofs, doors, windows, posts);

    const flushInst = (geo: THREE.BufferGeometry, mat: THREE.Material, mats: THREE.Matrix4[], cast = false) => {
      if (mats.length === 0) return;
      const inst = new THREE.InstancedMesh(geo, mat, mats.length);
      mats.forEach((m, i) => inst.setMatrixAt(i, m));
      inst.instanceMatrix.needsUpdate = true;
      inst.receiveShadow = true;
      inst.castShadow = cast && !lowDetail;
      inst.computeBoundingSphere();
      worldGroup.add(inst);
    };
    flushInst(cCylGeo, siloMetalMat, siloMatrices, true);
    flushInst(cBoxGeo, timberMat, fenceMatrices, false);
    flushInst(cCylGeo, hayMat, hayMatrices, false);
    flushInst(cBoxGeo, wallMat, chapelWallMatrices, true);
    flushInst(cRoofGeo, roofMat, chapelRoofMatrices, true);
    flushInst(cBoxGeo, goldCrossMat, crossMatrices, false);

    // Extra rural silhouettes: elevated farm windmills & timber water towers beside barns/silos
    const wmTowerMats: THREE.Matrix4[] = [];
    const wmRotorMats: THREE.Matrix4[] = [];
    const wtTankMats: THREE.Matrix4[] = [];
    const wtLegMats: THREE.Matrix4[] = [];
    validHomesteads.forEach((h, idx) => {
      if (h.style !== 'barn' && !h.hasSilo) return;
      const hy = getTerrainHeightAt(h.x, h.z);
      const isTower = idx % 2 === 0;
      const ox = -Math.sin(h.yaw) * 9.5 + Math.cos(h.yaw) * 10.5;
      const oz = -Math.cos(h.yaw) * 9.5 - Math.sin(h.yaw) * 10.5;
      const wx = h.x + ox;
      const wz = h.z + oz;
      if (isWaterAt(wx, wz) || getClosestRoadDistance(wx, wz) < 7.5) return;
      rPos.set(wx, hy, wz);
      rEuler.set(0, h.yaw, 0);
      rQuat.setFromEuler(rEuler);
      rScale.set(1, 1, 1);
      rParent.compose(rPos, rQuat, rScale);

      if (isTower) {
        // Elevated wooden water tank (Caixa d'água de fazenda)
        wtTankMats.push(makeWorldMatrix(0, 7.2, 0, 2.1, 3.0, 2.1));
        [[-1.2, -1.2], [1.2, -1.2], [-1.2, 1.2], [1.2, 1.2]].forEach(([lx, lz]) => {
          wtLegMats.push(makeWorldMatrix(lx, 2.9, lz, 0.34, 5.8, 0.34));
        });
      } else {
        // Tall rustic steel windmill mast & cross-blade rotor
        wmTowerMats.push(makeWorldMatrix(0, 6.2, 0, 0.65, 12.4, 0.65));
        wmRotorMats.push(makeWorldMatrix(0, 12.2, 0.58, 0.48, 5.6, 0.14, 0.35));
        wmRotorMats.push(makeWorldMatrix(0, 12.2, 0.58, 5.6, 0.48, 0.14, 0.35));
      }
    });
    flushInst(cBoxGeo, timberMat, wtLegMats, false);
    flushInst(cCylGeo, timberMat, wtTankMats, true);
    flushInst(cBoxGeo, siloMetalMat, wmTowerMats, false);
    flushInst(cBoxGeo, wallMat, wmRotorMats, false);

    // Cultivated plantation rows (coffee/corn/cane patches) in flat rural fields
    const cropPatches: Array<{ x: number; z: number; yaw: number; len: number; rows: number; tint: number }> = [
      { x: -165, z: -1028, yaw: 0.14, len: 42, rows: 5, tint: 0x5c7c2f }, // Sertão Norte
      { x: -455, z: -1032, yaw: -0.22, len: 38, rows: 4, tint: 0x9b8c3b }, // Sertão Oeste
      { x: 695, z: -965, yaw: 0.08, len: 46, rows: 5, tint: 0x4f752b }, // Delta Norte
      { x: 895, z: -985, yaw: -0.1, len: 40, rows: 4, tint: 0xa2913e }, // Delta Leste
      { x: -1045, z: 325, yaw: 0.25, len: 34, rows: 4, tint: 0x5f7d33 }, // Vale Sul SJ
      { x: -795, z: 985, yaw: 0.06, len: 40, rows: 4, tint: 0x9d8a39 }, // Várzea Sul
      { x: -985, z: 965, yaw: -0.14, len: 36, rows: 4, tint: 0x5c7c2f }, // Costa Sudoeste
      { x: -1485, z: -130, yaw: 1.48, len: 38, rows: 4, tint: 0x628031 }, // Serra Oeste
    ];
    const cropSoilMats: THREE.Matrix4[] = [];
    const cropRowMats: THREE.Matrix4[] = [];
    const cropRowColors: number[] = [];
    cropPatches.forEach((cp) => {
      if (isWaterAt(cp.x, cp.z) || getClosestRoadDistance(cp.x, cp.z) < 9.5) return;
      const cy = getTerrainHeightAt(cp.x, cp.z);
      const patchW = cp.rows * 3.4 + 2.4;
      rPos.set(cp.x, cy, cp.z);
      rEuler.set(0, cp.yaw, 0);
      rQuat.setFromEuler(rEuler);
      rScale.set(1, 1, 1);
      rParent.compose(rPos, rQuat, rScale);
      cropSoilMats.push(makeWorldMatrix(0, 0.03, 0, patchW, 0.06, cp.len));
      for (let r = 0; r < cp.rows; r++) {
        const rx = -patchW * 0.5 + 2.8 + r * 3.4;
        cropRowMats.push(makeWorldMatrix(rx, 0.32, 0, 1.35, 0.58, cp.len - 2.4));
        cropRowColors.push(cp.tint);
      }
    });
    flushInst(cBoxGeo, yardMat, cropSoilMats, false);
    if (cropRowMats.length > 0) {
      const cropMat = track(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.92 }));
      const cropInst = new THREE.InstancedMesh(cBoxGeo, cropMat, cropRowMats.length);
      cropRowMats.forEach((m, i) => {
        cropInst.setMatrixAt(i, m);
        rColor.setHex(cropRowColors[i]);
        cropInst.setColorAt(i, rColor);
      });
      cropInst.instanceMatrix.needsUpdate = true;
      if (cropInst.instanceColor) cropInst.instanceColor.needsUpdate = true;
      cropInst.receiveShadow = true;
      cropInst.computeBoundingSphere();
      worldGroup.add(cropInst);
    }
  }

  const isCoastalPropArea = buildBarraCoast(worldGroup, colliders, track, lowDetail, textures);

  // ==================== 6. INSTANCED TREES, BOULDERS & MORRO FORESTS ====================
  const regularTrees: Array<{ x: number; y: number; z: number; s: number }> = [];
  const palmTrees: Array<{ x: number; y: number; z: number; s: number }> = [];
  const morroRocks: Array<{ x: number; y: number; z: number; sx: number; sy: number; sz: number; yaw: number }> = [];
  const seeded = (seed: number) => {
    const x = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
    return x - Math.floor(x);
  };

  const infillLots = worldGroup.userData.aramarInfillLots as Array<{x:number; z:number; w:number; d:number}>;
  const isClearForTree = (tx: number, tz: number, minRoadDist = 11.5): boolean => {
    if (infillLots.some(l=>Math.abs(l.x-tx)<l.w/2+6&&Math.abs(l.z-tz)<l.d/2+6)) return false;
    if (isCoastalPropArea(tx, tz) || isWaterAt(tx, tz) || getZoneAt(tx, tz) || isInsideAutodromoComplex(tx, tz)) return false;
    if (getClosestRoadDistance(tx, tz) < minRoadDist) return false;
    for (let k = 0; k < RURAL_HOMESTEADS.length; k++) {
      if (Math.hypot(tx - RURAL_HOMESTEADS[k].x, tz - RURAL_HOMESTEADS[k].z) < 11.0) return false;
    }
    for (let k = 0; k < LANDMARKS.length; k++) {
      const lm = LANDMARKS[k];
      if (Math.hypot(tx - lm.pos.x, tz - lm.pos.z) < 20) return false;
      if (lm.structurePos && Math.hypot(tx - lm.structurePos.x, tz - lm.structurePos.z) < 22) return false;
    }
    return true;
  };

  const scatterCount = isMobile ? 620 : 950;
  for (let i = 0; i < scatterCount; i++) {
    const rx = -1850 + seeded(i * 3.1) * 3450;
    const rz = -1150 + seeded(i * 5.7) * 2230;
    if (!isClearForTree(rx, rz, 14.5)) continue;
    const ty = getTerrainHeightAt(rx, rz);
    const s = 0.82 + seeded(i * 9.3) * 0.68;
    const isPalm = rx > 850 || (rz > 490 && rx > 380);
    if (isPalm) {
      palmTrees.push({ x: rx, y: ty, z: rz, s });
    } else {
      regularTrees.push({ x: rx, y: ty, z: rz, s });
    }
  }

  // Dense woodland & morro hillside tree pockets ("Pontos de Mata & Zona Rural")
  const forestPockets: Array<{ minX: number; maxX: number; minZ: number; maxZ: number; count: number; coastal?: boolean }> = [
    { minX: -1360, maxX: -760, minZ: -690, maxZ: -305, count: 290 }, // Mata da Serra Oeste
    { minX: -435, maxX: 25, minZ: -365, maxZ: -85, count: 220 }, // Bosque & Ribeira do Rio Central
    { minX: 430, maxX: 1320, minZ: -1065, maxZ: -640, count: 400, coastal: true }, // Mata Atlântica & Fazendas do Delta Norte
    { minX: -1270, maxX: -670, minZ: 235, maxZ: 985, count: 310 }, // Mata do Sudoeste (Várzea & Vale SJ)
    { minX: 980, maxX: 1275, minZ: -285, maxZ: -105, count: 95, coastal: true }, // Cabo Leste da Barra
    { minX: -1780, maxX: -1260, minZ: -780, maxZ: 685, count: 540 }, // Encostas & Baixada do Morro Oeste
    { minX: -1420, maxX: -510, minZ: -1150, maxZ: -760, count: 340 }, // Crista & Encostas do Morro Noroeste
    { minX: -545, maxX: 210, minZ: -1120, maxZ: -840, count: 280 }, // Sertão Norte atrás de Imaculada
    { minX: 420, maxX: 630, minZ: -540, maxZ: -150, count: 140, coastal: true }, // Campos do Mangue Oeste
    { minX: -1150, maxX: -560, minZ: 155, maxZ: 365, count: 165 }, // Vale Sul de São Jerônimo
    { minX: -985, maxX: -240, minZ: 825, maxZ: 1055, count: 170 }, // Campos da Várzea Sul do Aeroporto
    { minX: -1405, maxX: -365, minZ: 915, maxZ: 1105, count: 220, coastal: true }, // Orla & Dunas da Costa Sudoeste
  ];
  forestPockets.forEach((p, pIdx) => {
    const pocketCount = isMobile ? Math.round(p.count * 0.62) : p.count;
    for (let i = 0; i < pocketCount; i++) {
      const seedBase = (pIdx + 1) * 1000 + i;
      const fx = p.minX + seeded(seedBase * 2.31) * (p.maxX - p.minX);
      const fz = p.minZ + seeded(seedBase * 4.17) * (p.maxZ - p.minZ);
      if (!isClearForTree(fx, fz, 10.5)) continue;
      const fy = getTerrainHeightAt(fx, fz);
      const fs = 0.85 + seeded(seedBase * 6.73) * 0.72;
      if (p.coastal && seeded(seedBase * 8.11) > 0.72) {
        palmTrees.push({ x: fx, y: fy, z: fz, s: fs * 0.98 });
      } else {
        regularTrees.push({ x: fx, y: fy, z: fz, s: fs });
      }
    }
  });

  // Hillside granite outcrops & roadside boulders on the Morro Oeste / Noroeste
  for (let i = 0; i < 160; i++) {
    const rx = -1780 + seeded(9100 + i * 3.7) * 1240;
    const rz = -1140 + seeded(9100 + i * 6.1) * 1620;
    if (rx > -1260 && rz > -760) continue;
    if (!isClearForTree(rx, rz, 10.0)) continue;
    const ry = getTerrainHeightAt(rx, rz);
    const scale = 1.6 + seeded(9100 + i * 8.9) * 3.6;
    morroRocks.push({
      x: rx,
      y: ry,
      z: rz,
      sx: scale * (0.9 + seeded(i * 1.3) * 0.6),
      sy: scale * (0.55 + seeded(i * 2.7) * 0.45),
      sz: scale * (0.9 + seeded(i * 4.1) * 0.6),
      yaw: seeded(i * 5.9) * Math.PI * 2,
    });
  }
  if (morroRocks.length > 0) {
    // Smooth organically sculpted granite outcrop (no raw faceted dodecahedron edges!)
    const rockGeo = track(new THREE.IcosahedronGeometry(1, 2));
    const rPos = rockGeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < rPos.count; i++) {
      const x = rPos.getX(i);
      const y = rPos.getY(i);
      const z = rPos.getZ(i);
      const disp =
        1 +
        0.16 * Math.sin(x * 2.9 + y * 2.1) +
        0.12 * Math.cos(z * 3.4 - y * 1.9) +
        0.08 * Math.sin((x + z) * 4.5);
      rPos.setXYZ(i, x * disp, y * (disp * 0.92), z * disp);
    }
    rPos.needsUpdate = true;
    rockGeo.computeVertexNormals();
    const rockMat = track(new THREE.MeshStandardMaterial({ map: textures.stone, color: 0xd5cfc7, roughness: 0.92, metalness: 0.03 }));
    const rockInst = new THREE.InstancedMesh(rockGeo, rockMat, morroRocks.length);
    const rObj = new THREE.Object3D();
    const rCol = new THREE.Color();
    morroRocks.forEach((rk, idx) => {
      rObj.position.set(rk.x, rk.y + rk.sy * 0.35, rk.z);
      rObj.rotation.set((idx % 3) * 0.25, rk.yaw, (idx % 5) * 0.18);
      rObj.scale.set(rk.sx, rk.sy, rk.sz);
      rObj.updateMatrix();
      rockInst.setMatrixAt(idx, rObj.matrix);
      const shade = 0.46 + (idx % 5) * 0.045;
      rCol.setRGB(shade, shade * 0.94, shade * 0.87);
      rockInst.setColorAt(idx, rCol);
    });
    rockInst.instanceMatrix.needsUpdate = true;
    if (rockInst.instanceColor) rockInst.instanceColor.needsUpdate = true;
    rockInst.receiveShadow = true;
    rockInst.computeBoundingSphere();
    worldGroup.add(rockInst);
  }

  for (let i = 0; i < 30; i++) {
    const ang = (i / 30) * Math.PI * 2 + seeded(i * 1.9) * 0.5;
    const rad = 26 + seeded(i * 4.3) * 50;
    const mx = 210 + Math.cos(ang) * rad;
    const mz = -135 + Math.sin(ang) * rad * 0.68;
    if (!isWaterAt(mx, mz) && getClosestRoadDistance(mx, mz) >= 14) {
      regularTrees.push({ x: mx, y: getTerrainHeightAt(mx, mz), z: mz, s: 0.9 + seeded(i * 2.2) * 0.45 });
    }
  }

  // Orla Sul, Orla SE, Orla Leste & Orla do Rio Norte beachfront coconut palms + colorful umbrellas & kiosks
  for (let px = 148; px <= 608; px += 22) {
    if (!isWaterAt(px, 961) && getClosestRoadDistance(px, 961) >= 4.5) {
      palmTrees.push({ x: px, y: 0, z: 961, s: 1.08 });
    }
  }
  // Orla Sul SW extension flush south of SE-200 / Av. Atlântica (-225..125)
  for (let px = -215; px <= 125; px += 24) {
    const tSw = Math.max(0, Math.min(1, (px + 245) / 296));
    const roadZ = px <= 51 ? 950 - 20 * tSw : 930 + ((px - 51) / 79) * 18;
    const roadHalf = px <= 51 ? 11 : 7;
    const pz = roadZ + roadHalf + 4.5;
    if (!isWaterAt(px, pz) && getClosestRoadDistance(px, pz) >= 4.2) {
      palmTrees.push({ x: px, y: 0, z: pz, s: 1.06 });
    }
  }
  for (let pz = 740; pz <= 940; pz += 22) {
    if (!isWaterAt(623, pz) && getClosestRoadDistance(623, pz) >= 4.5) {
      palmTrees.push({ x: 623, y: 0, z: pz, s: 1.08 });
    }
  }
  // Diagonal Orla SE beachfront palms along Av. Orla Leste / Av. Orla SE (z = 432..740)
  const sePalmChords: Array<[number, number, number, number]> = [
    [836, 432, 774, 478],
    [774, 478, 742, 564],
    [742, 564, 678, 652],
    [678, 652, 610, 740],
  ];
  sePalmChords.forEach(([ax, az, bx, bz]) => {
    const dx = bx - ax;
    const dz = bz - az;
    const len = Math.hypot(dx, dz);
    const nx = dz / len;
    const nz = -dx / len;
    const count = Math.max(2, Math.floor(len / 24));
    for (let k = 0; k < count; k++) {
      const t = (k + 0.5) / count;
      const px = ax + dx * t + nx * 12.2;
      const pz = az + dz * t + nz * 12.2;
      if (!isWaterAt(px, pz) && getClosestRoadDistance(px, pz) >= 4.5) {
        palmTrees.push({ x: px, y: 0, z: pz, s: 1.07 });
      }
    }
  });
  for (let pz = 252; pz <= 425; pz += 20) {
    if (!isWaterAt(858, pz) && getClosestRoadDistance(858, pz) >= 4.5) {
      palmTrees.push({ x: 858, y: 0, z: pz, s: 1.06 });
    }
  }
  // Open coastal lawn palms west of Av. da Orla Sul (x = 170..355, z = 885..928)
  for (let px = 175; px <= 350; px += 35) {
    if (!isWaterAt(px, 916) && getClosestRoadDistance(px, 916) >= 8) {
      palmTrees.push({ x: px, y: 0, z: 916, s: 1.02 });
    }
  }
  // Orla do Rio Norte coconut palms along full Beira-Rio boardwalk (-110..605)
  for (let i = 0; i < orlaNorteChords.length - 1; i++) {
    const [ax, az] = orlaNorteChords[i];
    const [bx, bz] = orlaNorteChords[i + 1];
    const dx = bx - ax;
    const dz = bz - az;
    const len = Math.hypot(dx, dz);
    const nx = dz / len;
    const nz = -dx / len;
    const count = Math.max(2, Math.floor(len / 24));
    for (let k = 0; k < count; k++) {
      const t = (k + 0.5) / count;
      const px = ax + dx * t + nx * 12.0;
      const pz = az + dz * t + nz * 12.0;
      if (px > 154 && px < 188) continue; // Keep bridge approach clear
      if (!isWaterAt(px, pz) && getClosestRoadDistance(px, pz) >= 4.4) {
        palmTrees.push({ x: px, y: 0, z: pz, s: 1.05 });
      }
    }
  }
  for (let i = 0; i < 24; i++) {
    const px = 965 + seeded(i * 8.1) * 320;
    const pz = -745 + seeded(i * 6.7) * 165;
    if (!isWaterAt(px, pz) && getClosestRoadDistance(px, pz) >= 11) {
      palmTrees.push({ x: px, y: 0, z: pz, s: 1.08 });
    }
  }

  // Beach umbrellas ("Guarda-sóis") & coastal kiosks ("Quiosques") aligned across Orla de Aramar & Orla do Rio Norte
  const umbrellaSpots: Array<[number, number]> = [
    [-195, 971], [-140, 969], [-80, 967], [-35, 965], [15, 962], [75, 965],
    [165, 972], [205, 974], [285, 972], [325, 974],
    [390, 972], [430, 974], [510, 972], [555, 974], [595, 972],
    [632, 895], [634, 805], [632, 755],
    // Diagonal SE shoreline umbrellas
    [662, 712], [696, 668], [730, 622], [762, 574], [792, 502], [835, 456],
    // Orla Leste umbrellas
    [874, 405], [876, 372], [876, 340], [878, 295], [876, 260],
    // Full Orla do Rio Norte river beach umbrellas (-90..560)
    [-85, 200], [-30, 170], [32, 148], [92, 134], [142, 131], [218, 131], [282, 135],
    [342, 146], [402, 162], [468, 182], [532, 204],
  ].filter(([ux, uz]) => !isWaterAt(ux, uz) && getClosestRoadDistance(ux, uz) >= 6.5) as Array<[number, number]>;
  const umbPoleGeo = track(new THREE.CylinderGeometry(0.06, 0.06, 2.5, 6));
  const umbCanopyGeo = track(new THREE.ConeGeometry(1.85, 0.72, 8));
  const umbPoleMat = track(new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.6 }));
  const umbCanopyMat = track(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.75 }));
  const umbPoles = new THREE.InstancedMesh(umbPoleGeo, umbPoleMat, umbrellaSpots.length);
  const umbCanopies = new THREE.InstancedMesh(umbCanopyGeo, umbCanopyMat, umbrellaSpots.length);
  const uObj = new THREE.Object3D();
  const uCol = new THREE.Color();
  const uPalette = [0xf59e0b, 0x0ea5e9, 0xef4444, 0x10b981, 0xf43f5e, 0xfacc15];
  umbrellaSpots.forEach(([ux, uz], idx) => {
    uObj.position.set(ux, 1.25, uz);
    uObj.rotation.set(0, 0, 0);
    uObj.scale.set(1, 1, 1);
    uObj.updateMatrix();
    umbPoles.setMatrixAt(idx, uObj.matrix);

    uObj.position.set(ux, 2.45, uz);
    uObj.rotation.set(((idx % 3) - 1) * 0.08, idx * 0.9, 0);
    uObj.updateMatrix();
    umbCanopies.setMatrixAt(idx, uObj.matrix);
    uCol.setHex(uPalette[idx % uPalette.length]);
    umbCanopies.setColorAt(idx, uCol);
  });
  umbPoles.instanceMatrix.needsUpdate = true;
  umbCanopies.instanceMatrix.needsUpdate = true;
  if (umbCanopies.instanceColor) umbCanopies.instanceColor.needsUpdate = true;
  umbPoles.computeBoundingSphere();
  umbCanopies.computeBoundingSphere();
  worldGroup.add(umbPoles, umbCanopies);

  // Orla Beachfront & Riverfront Kiosks evenly aligned along the Calçadão boardwalks
  const kioskWoodMat = track(new THREE.MeshStandardMaterial({ color: 0x7c4a24, roughness: 0.85 }));
  const kioskRoofMat = track(new THREE.MeshStandardMaterial({ color: 0xd9a74a, roughness: 0.9 }));
  const kioskGlowMat = track(new THREE.MeshStandardMaterial({ color: 0xfef3c7, emissive: 0xf59e0b, emissiveIntensity: 0.9 }));
  windowGlowMats.push(kioskGlowMat);
  const kioskPositions: Array<{ x: number; z: number; yaw: number }> = [
    { x: -75, z: 958, yaw: 0 },
    { x: 245, z: 960.5, yaw: 0 },
    { x: 468, z: 960.5, yaw: 0 },
    { x: 622, z: 850, yaw: Math.PI * 0.5 },
    { x: 696, z: 644, yaw: Math.atan2(68, 88) },
    { x: 794, z: 478, yaw: Math.atan2(62, 46) },
    { x: 857, z: 305, yaw: Math.PI * 0.5 },
    { x: -5, z: 162, yaw: Math.PI - 0.32 },
    { x: 118, z: 141, yaw: Math.PI },
    { x: 242, z: 140, yaw: Math.PI },
    { x: 432, z: 174, yaw: Math.PI + 0.28 },
  ].filter((kp) => !isWaterAt(kp.x, kp.z) && getClosestRoadDistance(kp.x, kp.z) >= 4.2);
  kioskPositions.forEach((kp) => {
    const kg = new THREE.Group();
    kg.position.set(kp.x, 0, kp.z);
    kg.rotation.y = kp.yaw;
    const base = new THREE.Mesh(track(new THREE.BoxGeometry(5.6, 2.4, 3.8)), kioskWoodMat);
    base.position.y = 1.2;
    const sign = new THREE.Mesh(track(new THREE.BoxGeometry(4.8, 0.55, 0.25)), kioskGlowMat);
    sign.position.set(0, 2.75, 2.0);
    const thatch = new THREE.Mesh(track(new THREE.ConeGeometry(4.8, 1.8, 4)), kioskRoofMat);
    thatch.rotation.y = Math.PI * 0.25;
    thatch.position.y = 3.55;
    kg.add(base, sign, thatch);
    worldGroup.add(kg);
    colliders.push(makeObbCollider(kp.x, kp.z, 5.8, 4.0, kp.yaw));
  });

  // Smooth flared organic tree trunk (LatheGeometry, 10 radial segs)
  const trunkProfile = [
    new THREE.Vector2(0.84, -3.6),
    new THREE.Vector2(0.62, -2.6),
    new THREE.Vector2(0.5, 0.0),
    new THREE.Vector2(0.38, 3.6),
  ];
  const trunkGeo = track(new THREE.LatheGeometry(trunkProfile, 10));
  trunkGeo.computeVertexNormals();
  const trunkMat = track(new THREE.MeshStandardMaterial({ map: textures.bark, color: 0xa08062, roughness: 0.92 }));

  // Smooth 4-lobe organic foliage canopy (replaces faceted Dodecahedron!)
  const lobe1 = new THREE.IcosahedronGeometry(2.85, 2);
  const lobe2 = new THREE.IcosahedronGeometry(2.45, 2);
  lobe2.translate(1.55, 0.45, 0.8);
  const lobe3 = new THREE.IcosahedronGeometry(2.35, 2);
  lobe3.translate(-1.45, 0.35, 0.9);
  const lobe4 = new THREE.IcosahedronGeometry(2.25, 2);
  lobe4.translate(-0.1, 1.35, -1.25);
  const crownGeo = track(mergeGeometries([lobe1, lobe2, lobe3, lobe4], false)!);
  lobe1.dispose();
  lobe2.dispose();
  lobe3.dispose();
  lobe4.dispose();
  crownGeo.computeVertexNormals();
  const crownMat = track(new THREE.MeshStandardMaterial({ map: textures.foliage, color: 0x8d9b70, roughness: 0.88 }));

  const dummy = new THREE.Object3D();
  const cTmp = new THREE.Color();

  if (regularTrees.length > 0) {
    const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, regularTrees.length);
    const crowns = new THREE.InstancedMesh(crownGeo, crownMat, regularTrees.length);
    regularTrees.forEach((tp, idx) => {
      dummy.position.set(tp.x, tp.y + 3.4 * tp.s, tp.z);
      dummy.scale.set(tp.s * 0.82, tp.s, tp.s * 0.82);
      dummy.rotation.set(0, idx * 1.2, 0);
      dummy.updateMatrix();
      trunks.setMatrixAt(idx, dummy.matrix);

      dummy.position.set(tp.x, tp.y + 7.2 * tp.s, tp.z);
      dummy.scale.set(tp.s * 1.08, tp.s * 0.92, tp.s * 1.08);
      dummy.updateMatrix();
      crowns.setMatrixAt(idx, dummy.matrix);

      // Natural olive-green & sunlit forest canopy variation matching references
      cTmp.setHSL(0.21 + (idx % 7) * 0.011, 0.28 + (idx % 3) * 0.04, 0.27 + (idx % 5) * 0.036);
      crowns.setColorAt(idx, cTmp);
    });
    trunks.instanceMatrix.needsUpdate = true;
    crowns.instanceMatrix.needsUpdate = true;
    if (crowns.instanceColor) crowns.instanceColor.needsUpdate = true;
    trunks.computeBoundingSphere();
    crowns.computeBoundingSphere();
    worldGroup.add(trunks, crowns);
  }

  if (palmTrees.length > 0) {
    // Tapered smooth palm trunk (10 radial segs)
    const pTrunkGeo = track(new THREE.CylinderGeometry(0.26, 0.52, 10.5, 10, 4));
    const ptPos = pTrunkGeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < ptPos.count; i++) {
      const yNorm = (ptPos.getY(i) + 5.25) / 10.5;
      ptPos.setX(i, ptPos.getX(i) + Math.sin(yNorm * Math.PI) * 0.45);
    }
    ptPos.needsUpdate = true;
    pTrunkGeo.computeVertexNormals();

    // Sculpted 7-frond arched coastal palm canopy (zero angular cones!)
    const frondParts: THREE.BufferGeometry[] = [];
    const baseHub = stripToPosNormal(new THREE.SphereGeometry(0.55, 12, 8));
    frondParts.push(baseHub);
    for (let f = 0; f < 7; f++) {
      const ang = (f / 7) * Math.PI * 2;
      const blade = new THREE.BoxGeometry(0.78, 0.07, 4.2, 2, 1, 6);
      const bp = blade.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < bp.count; i++) {
        const z = bp.getZ(i) + 2.1; // 0..4.2 from trunk outward
        const t = z / 4.2;
        const archY = Math.sin(t * Math.PI * 0.85) * 0.72 - t * t * 1.45;
        const taperW = Math.sin(Math.max(0.08, 1 - t * 0.85) * Math.PI * 0.5);
        bp.setX(i, bp.getX(i) * (0.45 + 0.75 * taperW));
        bp.setY(i, bp.getY(i) + archY);
        bp.setZ(i, z);
      }
      bp.needsUpdate = true;
      blade.computeVertexNormals();
      blade.rotateX(-0.08 + (f % 2) * 0.14);
      blade.rotateY(ang);
      frondParts.push(stripToPosNormal(blade));
    }
    const pFrondGeo = track(mergeGeometries(frondParts, false) ?? frondParts[0].clone());
    frondParts.forEach((g) => g.dispose());
    pFrondGeo.computeVertexNormals();

    const pTrunks = new THREE.InstancedMesh(pTrunkGeo, trunkMat, palmTrees.length);
    const pCrowns = new THREE.InstancedMesh(pFrondGeo, crownMat, palmTrees.length);
    palmTrees.forEach((tp, idx) => {
      const tilt = ((idx % 5) - 2) * 0.04;
      dummy.position.set(tp.x, tp.y + 5.1 * tp.s, tp.z);
      dummy.scale.set(tp.s * 0.85, tp.s, tp.s * 0.85);
      dummy.rotation.set(tilt, idx * 1.7, tilt);
      dummy.updateMatrix();
      pTrunks.setMatrixAt(idx, dummy.matrix);

      dummy.position.set(tp.x, tp.y + 10.2 * tp.s, tp.z);
      dummy.scale.set(tp.s * 1.08, tp.s * 0.95, tp.s * 1.08);
      dummy.rotation.set(0, idx * 0.8, 0);
      dummy.updateMatrix();
      pCrowns.setMatrixAt(idx, dummy.matrix);

      cTmp.setHSL(0.22 + (idx % 4) * 0.012, 0.34, 0.32 + (idx % 3) * 0.03);
      pCrowns.setColorAt(idx, cTmp);
    });
    pTrunks.instanceMatrix.needsUpdate = true;
    pCrowns.instanceMatrix.needsUpdate = true;
    if (pCrowns.instanceColor) pCrowns.instanceColor.needsUpdate = true;
    pTrunks.computeBoundingSphere();
    pCrowns.computeBoundingSphere();
    worldGroup.add(pTrunks, pCrowns);
  }

  // ==================== 6. INSTANCED STREETLIGHTS + GLOW HALOS ====================
  const poleMat = track(new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.45, metalness: 0.65 }));
  const lampBulbMat = track(
    new THREE.MeshStandardMaterial({ color: 0xfff5e6, emissive: 0xffe9c7, emissiveIntensity: 1.5 })
  );
  streetLightMats.push(lampBulbMat);
  let lampHaloMat: THREE.MeshBasicMaterial | null = null;
  let lampGroundMat: THREE.MeshBasicMaterial | null = null;

  const lampPlacements: Array<{ x: number; z: number; armOffsetZ: number; armOffsetX: number }> = [];
  for (let x = -110; x <= 600; x += 64) {
    [-9.2, 9.2].forEach((oz) => {
      if (getClosestRoadDistance(x, 455 + oz) >= 1.0) {
        lampPlacements.push({ x, z: 455 + oz, armOffsetX: 0, armOffsetZ: -oz * 0.14 });
      }
    });
  }
  for (let x = -720; x <= 20; x += 68) {
    [-9.2, 9.2].forEach((oz) => {
      if (getClosestRoadDistance(x, -600 + oz) >= 1.0) {
        lampPlacements.push({ x, z: -600 + oz, armOffsetX: 0, armOffsetZ: -oz * 0.14 });
      }
    });
  }
  for (let x = 620; x <= 1250; x += 68) {
    [-9.0, 9.0].forEach((oz) => {
      if (getClosestRoadDistance(x, -500 + oz) >= 1.0) {
        lampPlacements.push({ x, z: -500 + oz, armOffsetX: 0, armOffsetZ: -oz * 0.14 });
      }
    });
  }
  // Aramar Sul residential & Orla de Aramar beachfront promenade streetlights
  for (let x = -100; x <= 400; x += 72) {
    if (getClosestRoadDistance(x, 745 - 7.5) >= 1.0) {
      lampPlacements.push({ x, z: 745 - 7.5, armOffsetX: 0, armOffsetZ: 1.0 });
    }
  }
  for (let x = -190; x <= 115; x += 62) {
    const tSw = Math.max(0, Math.min(1, (x + 245) / 296));
    const roadZ = x <= 51 ? 950 - 20 * tSw : 930 + ((x - 51) / 79) * 18;
    const lx = x;
    const lz = roadZ + (x <= 51 ? 12.2 : 8.4);
    if (!isWaterAt(lx, lz) && getClosestRoadDistance(lx, lz) >= 1.0) {
      lampPlacements.push({ x: lx, z: lz, armOffsetX: 0, armOffsetZ: -1.2 });
    }
  }
  for (let x = 152; x <= 596; x += 55) {
    if (!isWaterAt(x, 939.5) && getClosestRoadDistance(x, 939.5) >= 1.0) {
      lampPlacements.push({ x, z: 939.5, armOffsetX: 0, armOffsetZ: 1.2 });
    }
  }
  for (let z = 755; z <= 925; z += 55) {
    if (!isWaterAt(601.5, z) && getClosestRoadDistance(601.5, z) >= 1.0) {
      lampPlacements.push({ x: 601.5, z, armOffsetX: 1.2, armOffsetZ: 0 });
    }
  }
  sePalmChords.forEach(([ax, az, bx, bz]) => {
    const dx = bx - ax;
    const dz = bz - az;
    const len = Math.hypot(dx, dz);
    const nx = dz / len;
    const nz = -dx / len;
    const lx = (ax + bx) * 0.5 - nx * 8.4;
    const lz = (az + bz) * 0.5 - nz * 8.4;
    if (!isWaterAt(lx, lz) && getClosestRoadDistance(lx, lz) >= 1.0) {
      lampPlacements.push({ x: lx, z: lz, armOffsetX: nx * 1.2, armOffsetZ: nz * 1.2 });
    }
  });
  for (let z = 262; z <= 420; z += 46) {
    if (!isWaterAt(836.5, z) && getClosestRoadDistance(836.5, z) >= 1.0) {
      lampPlacements.push({ x: 836.5, z, armOffsetX: 1.2, armOffsetZ: 0 });
    }
  }
  // Orla do Rio Norte waterfront streetlights across entire river curve (-95..590)
  for (let i = 0; i < orlaNorteChords.length - 1; i++) {
    const [ax, az] = orlaNorteChords[i];
    const [bx, bz] = orlaNorteChords[i + 1];
    const dx = bx - ax;
    const dz = bz - az;
    const len = Math.hypot(dx, dz);
    const nx = dz / len;
    const nz = -dx / len;
    for (const t of [0.28, 0.78]) {
      const lx = ax + dx * t - nx * 8.4;
      const lz = az + dz * t - nz * 8.4;
      if (lx > 158 && lx < 186) continue;
      if (!isWaterAt(lx, lz) && getClosestRoadDistance(lx, lz) >= 1.0) {
        lampPlacements.push({ x: lx, z: lz, armOffsetX: nx * 1.2, armOffsetZ: nz * 1.2 });
      }
    }
  }

  // Fill interior avenues and neighborhoods in each city, using the existing road centerlines.
  // The per-city cap and instancing keep the mobile geometry budget predictable.
  const cityCounts = new Map<string, number>();
  const capPerCity = lowDetail ? 105 : 175;
  const tierRank = (tier: RoadSegment['tier']) => tier === 'primary' ? 0 : tier === 'secondary' ? 1 : tier === 'local' ? 2 : 3;
  const urbanRoads = ROAD_NETWORK.filter(r => r.tier === 'primary' || r.tier === 'secondary' || r.tier === 'local')
    .sort((a, b) => tierRank(a.tier) - tierRank(b.tier));
  for (const road of urbanRoads) {
    if (road.isBridge) continue;
    const spacing = road.tier === 'local' ? (lowDetail ? 76 : 56) : (lowDetail ? 52 : 40);
    let remaining = spacing * 0.5;
    let sample = 0;
    const pts = road.smoothPoints;
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1], b = pts[i];
      const dx = b.x - a.x, dz = b.z - a.z;
      const len = Math.hypot(dx, dz);
      if (len < 0.001) continue;
      const nx = dz / len, nz = -dx / len;
      while (remaining <= len) {
        const x = a.x + dx * remaining / len, z = a.z + dz * remaining / len;
        const off = road.width * 0.5 + 2.0;
        const first = sample++ % 2 ? 1 : -1;
        for (const side of [first, -first]) {
          const lx = x + nx * off * side, lz = z + nz * off * side;
          const zone = getZoneAt(lx, lz) ?? getZoneAt(x, z);
          if (!zone || (cityCounts.get(zone.cityId) ?? 0) >= capPerCity) continue;
          if (isWaterAt(lx, lz) || getClosestRoadDistance(lx, lz) < 0.7) continue;
          if (lampPlacements.some(p => (p.x - lx) ** 2 + (p.z - lz) ** 2 < 17 ** 2)) continue;
          if (colliders.some(c => lx > c.minX - 0.25 && lx < c.maxX + 0.25 && lz > c.minZ - 0.25 && lz < c.maxZ + 0.25)) continue;
          lampPlacements.push({ x: lx, z: lz, armOffsetX: -nx * side * 2.1, armOffsetZ: -nz * side * 2.1 });
          cityCounts.set(zone.cityId, (cityCounts.get(zone.cityId) ?? 0) + 1);
          break;
        }
        remaining += spacing;
      }
      remaining -= len;
    }
  }

  const lampSources: Array<{ x: number; y: number; z: number; color: THREE.Color }> = [];
  if (lampPlacements.length > 0) {
    const count = lampPlacements.length;
    const poleInst = new THREE.InstancedMesh(track(new THREE.CylinderGeometry(0.10, 0.17, 8.5, lowDetail ? 6 : 8)), poleMat, count);
    const armInst = new THREE.InstancedMesh(track(new THREE.BoxGeometry(1, 0.14, 0.18)), poleMat, count);
    const bulbGeo = track(new THREE.BoxGeometry(0.95, 0.18, 0.38));
    const bulbInst = new THREE.InstancedMesh(bulbGeo, lampBulbMat, count);

    lampHaloMat = track(new THREE.MeshBasicMaterial({
      map: textures.lightHalo, color: 0xffffff, transparent: true,
      opacity: 0.42, depthWrite: false, blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide, toneMapped: false,
    }));
    const haloInst = new THREE.InstancedMesh(track(new THREE.PlaneGeometry(3.2, 3.2)), lampHaloMat, count * 2);

    // The old halo was a horizontal plane at the top of the pole. These soft
    // directional pools actually brighten the pavement and sidewalks below.
    lampGroundMat = track(new THREE.MeshBasicMaterial({
      map: textures.lightHalo, color: 0xffffff, transparent: true,
      opacity: 0.3, depthWrite: false, blending: THREE.AdditiveBlending,
      toneMapped: false, polygonOffset: true, polygonOffsetFactor: -1,
    }));
    const poolGeo = track(new THREE.PlaneGeometry(20, 32));
    poolGeo.rotateX(-Math.PI / 2);
    const groundInst = new THREE.InstancedMesh(poolGeo, lampGroundMat, count);
    const haloCol = new THREE.Color();

    lampPlacements.forEach((lp, idx) => {
      const groundY = getTerrainHeightAt(lp.x, lp.z);
      const ax = lp.armOffsetX, az = lp.armOffsetZ;
      const armLen = Math.hypot(ax, az);
      const yaw = Math.atan2(-az, ax);
      const bulbX = lp.x + ax, bulbZ = lp.z + az;
      dummy.position.set(lp.x, groundY + 4.25, lp.z);
      dummy.rotation.set(0, 0, 0); dummy.scale.set(1, 1, 1); dummy.updateMatrix();
      poleInst.setMatrixAt(idx, dummy.matrix);

      dummy.position.set(lp.x + ax * 0.5, groundY + 8.36, lp.z + az * 0.5);
      dummy.rotation.set(0, yaw, 0); dummy.scale.set(armLen + 0.25, 1, 1); dummy.updateMatrix();
      armInst.setMatrixAt(idx, dummy.matrix);
      dummy.position.set(bulbX, groundY + 8.38, bulbZ);
      dummy.scale.set(1, 1, 1); dummy.updateMatrix();
      bulbInst.setMatrixAt(idx, dummy.matrix);

      const zone = getZoneAt(lp.x, lp.z);
      const modern = zone?.cityId === 'aramar' || zone?.cityId === 'barra-mangues' || (lp.x > -240 && (lp.z > 100 || lp.x > 580));
      haloCol.setHex(modern ? (idx % 3 === 0 ? 0xb9dfff : 0xf7f4e7) : 0xffc77c);
      // Two crossed vertical halo planes stay visible when approaching from any direction.
      for (let h = 0; h < 2; h++) {
        dummy.rotation.set(0, h * Math.PI / 2, 0); dummy.updateMatrix();
        haloInst.setMatrixAt(idx * 2 + h, dummy.matrix);
        haloInst.setColorAt(idx * 2 + h, haloCol);
      }
      const roadPoint = getClosestRoadPoint(lp.x, lp.z);
      const poolX = bulbX + (roadPoint.x - bulbX) * 0.62;
      const poolZ = bulbZ + (roadPoint.z - bulbZ) * 0.62;
      const roadYaw = getNearestRoadInfo(lp.x, lp.z).yaw;
      dummy.position.set(poolX, getTerrainHeightAt(poolX, poolZ) + 0.285, poolZ);
      dummy.rotation.set(0, roadYaw, 0); dummy.scale.set(1, 1, 1); dummy.updateMatrix();
      groundInst.setMatrixAt(idx, dummy.matrix);
      groundInst.setColorAt(idx, haloCol);
      lampSources.push({ x: bulbX, y: groundY + 7.9, z: bulbZ, color: haloCol.clone() });
    });
    for (const inst of [poleInst, armInst, bulbInst, haloInst, groundInst]) {
      inst.instanceMatrix.needsUpdate = true;
      if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
      inst.computeBoundingSphere();
    }
    worldGroup.add(poleInst, armInst, bulbInst, haloInst, groundInst);
  }

  // Only nearby lamps use real lights. All distant lamps remain inexpensive
  // instances and light-pool textures; no extra shadow maps or hundreds of lights.
  const nearLights = Array.from({ length: tabletPerformance ? 1 : lowDetail ? 2 : 4 }, () => {
    const light = new THREE.PointLight(0xffffff, 0, 36, 2);
    worldGroup.add(light);
    return light;
  });
  let lastLightX = Infinity, lastLightZ = Infinity;
  let nearest: typeof lampSources = [];
  const updateStreetLights = (x: number, z: number, factor: number) => {
    if ((x - lastLightX) ** 2 + (z - lastLightZ) ** 2 > 7 ** 2) {
      lastLightX = x; lastLightZ = z;
      nearest = lampSources
        .filter(p => (p.x - x) ** 2 + (p.z - z) ** 2 < 52 ** 2)
        .sort((a, b) => ((a.x - x) ** 2 + (a.z - z) ** 2) - ((b.x - x) ** 2 + (b.z - z) ** 2))
        .slice(0, nearLights.length);
    }
    for (let i = 0; i < nearLights.length; i++) {
      const light = nearLights[i], source = nearest[i];
      if (!source || factor <= 0.01) { light.intensity = 0; continue; }
      light.position.set(source.x, source.y, source.z);
      light.color.copy(source.color);
      light.intensity = factor * 250;
    }
  };

  // ==================== 7. CITY ZONE MARKERS (INVISIBLE ANCHORS) ====================
  CITIES.forEach((city) => {
    const markerGeo = track(new THREE.TorusGeometry(4, 0.22, 8, 24));
    const markerMat = track(new THREE.MeshBasicMaterial({ color: city.themeColor, transparent: true, opacity: 0.0 }));
    const m = new THREE.Mesh(markerGeo, markerMat);
    m.position.set(city.center.x, 4, city.center.z);
    worldGroup.add(m);
  });

  // ==================== 7b. CITY ENTRANCE PORTALS & DIRECTIONAL SIGNS ====================
  buildRoadSignageAndPortals({ worldGroup, colliders, track, neonAccentMats, windowGlowMats });

  // ==================== 7c. STUNT JUMP RAMPS & DESTRUCTIBLE BILLBOARDS ====================
  const stunts = buildStuntsWorld(worldGroup, track);

  // ==================== 7d. SPEED TRAPS (RADARES) & PURSUIT BREAKERS ====================
  const features = buildWorldFeatures(worldGroup, track);

  // ==================== 8. DEDICATED GARAGE SHOWROOM BAY (MC3 DUB STYLE) ====================
  const garageGroup = new THREE.Group();
  garageGroup.position.set(0, -200, 0);
  garageGroup.visible = false;

  const gFloor = new THREE.Mesh(
    track(new THREE.CircleGeometry(18, 64)),
    track(
      new THREE.MeshStandardMaterial({
        map: textures.garageFloor,
        roughness: 0.85,
        metalness: 0.0,
        envMapIntensity: 0.0,
      })
    )
  );
  gFloor.rotation.x = -Math.PI / 2;
  gFloor.receiveShadow = true;
  garageGroup.add(gFloor);

  const ring = new THREE.Mesh(
    track(new THREE.RingGeometry(3.45, 3.72, 64)),
    track(
      new THREE.MeshStandardMaterial({
        color: 0xf59e0b,
        emissive: 0xf59e0b,
        emissiveIntensity: 0.35,
        side: THREE.DoubleSide,
      })
    )
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.02;
  garageGroup.add(ring);

  const outerCyanRing = new THREE.Mesh(
    track(new THREE.RingGeometry(4.55, 4.72, 64)),
    track(
      new THREE.MeshStandardMaterial({
        color: 0x38bdf8,
        emissive: 0x0ea5e9,
        emissiveIntensity: 0.3,
        side: THREE.DoubleSide,
      })
    )
  );
  outerCyanRing.rotation.x = -Math.PI / 2;
  outerCyanRing.position.y = 0.02;
  garageGroup.add(outerCyanRing);

  const bayWall = new THREE.Mesh(
    track(new THREE.CylinderGeometry(16, 16, 9, 48, 1, true)),
    track(new THREE.MeshStandardMaterial({ color: 0x0b101b, roughness: 0.65, metalness: 0.3, side: THREE.BackSide }))
  );
  bayWall.position.y = 4.5;
  garageGroup.add(bayWall);

  const stripMat = track(
    new THREE.MeshStandardMaterial({ color: 0xf8fafc, emissive: 0xe0f2fe, emissiveIntensity: 2.4 })
  );
  [-3.2, 0, 3.2].forEach((ox) => {
    const s = new THREE.Mesh(track(new THREE.BoxGeometry(0.45, 0.14, 9.5)), stripMat);
    s.position.set(ox, 5.8, 0);
    garageGroup.add(s);
  });

  const gKey = new THREE.PointLight(0xffe9c7, 36, 26, 1.4);
  gKey.position.set(5, 5.2, 6);
  const gRim = new THREE.PointLight(0x38bdf8, 22, 24, 1.4);
  gRim.position.set(-5, 3.5, -6);
  const gPink = new THREE.PointLight(0xec4899, 14, 20, 1.5);
  gPink.position.set(0, 3.2, -7.5);
  garageGroup.add(gKey, gRim, gPink);

  return {
    worldGroup,
    garageGroup,
    waterMesh,
    waterNormalTex: textures.waterNormal,
    skyUniforms,
    streetLightMats,
    neonAccentMats,
    windowGlowMats,
    lampHaloMat,
    lampGroundMat,
    updateStreetLights,
    colliders,
    stunts,
    features,
    dispose() {
      Object.values(roadMats).forEach((m) => m.dispose());
      disposables.forEach((d) => d.dispose());
    },
  };
}
