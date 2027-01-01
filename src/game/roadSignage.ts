import * as THREE from 'three';
import { createPortalArtMaterial, createPortalPlateGeometry, portalPlateAspect, type PortalSide } from './portalArt';
import { makeCircleCollider, type ColliderBox } from './proceduralCity';
import {
  CITIES,
  ROAD_NETWORK,
  getClosestRoadPose,
  getNearestRoadInfo,
  type RoadSegment,
  getTerrainHeightAt,
  isWaterAt,
  type CityZone,
  type Vec2,
} from './worldLayout';

export interface RoadSignageOptions {
  worldGroup: THREE.Group;
  colliders: ColliderBox[];
  track: <T extends { dispose: () => void }>(res: T) => T;
  neonAccentMats?: THREE.MeshStandardMaterial[];
  windowGlowMats?: THREE.MeshStandardMaterial[];
}

export interface PortalPlacement {
  cityId: CityZone['id'];
  roadId: string;
  /** Fraction (0..1) along the road segment, or 'start'/'end' hint */
  t: number;
  /** Travel direction entering the city along the road (true = forward along points[], false = reverse) */
  enteringForward: boolean;
  /** Optional custom route badge shown on the exit face */
  exitRoute: string;
}

interface SignLine {
  arrow?: '↑' | '←' | '→' | '↗' | '↖' | '↙' | '↘';
  text: string;
  dist?: string;
}

type SignTheme = 'highway' | 'service' | 'tourist';

interface SignPlacement {
  x: number;
  z: number;
  /** World direction that oncoming drivers are traveling toward (sign faces -dir) */
  travelDirX: number;
  travelDirZ: number;
  theme: SignTheme;
  header?: string;
  lines: SignLine[];
  width?: number;
  height?: number;
}

const CITY_PORTAL_STYLES = {
  aramar: { boardBg: '#0f1b2d', boardBorder: '#f59e0b', accentHex: '#fbbf24' },
  'sao-jeronimo': { boardBg: '#2c1810', boardBorder: '#f59e0b', accentHex: '#fcd34d' },
  imaculada: { boardBg: '#1c152e', boardBorder: '#c084fc', accentHex: '#d8b4fe' },
  'barra-mangues': { boardBg: '#092723', boardBorder: '#34d399', accentHex: '#6ee7b7' },
} as const;

export const PORTAL_PLACEMENTS: PortalPlacement[] = [
  // Aramar (3 primary bridge entries + south SE-200 entry)
  { cityId: 'aramar', roadId: 'ponte-aramar-jeronimo', t: 0.08, enteringForward: false, exitRoute: 'SÃO JERÔNIMO' },
  { cityId: 'aramar', roadId: 'ponte-aramar-imaculada', t: 0.08, enteringForward: false, exitRoute: 'IMACULADA' },
  { cityId: 'aramar', roadId: 'ponte-aramar-barra', t: 0.08, enteringForward: false, exitRoute: 'BARRA DOS MANGUES' },
  { cityId: 'aramar', roadId: 'acesso-aramar-sul-se200', t: 0.77, enteringForward: false, exitRoute: 'SE-200 · ORLA SUL' },

  // São Jerônimo (bridge from Aramar, north from Imaculada, west from Serra SE-065)
  { cityId: 'sao-jeronimo', roadId: 'ponte-aramar-jeronimo', t: 0.92, enteringForward: true, exitRoute: 'ARAMAR' },
  { cityId: 'sao-jeronimo', roadId: 'estrada-sj-imaculada', t: 0.16, enteringForward: false, exitRoute: 'IMACULADA' },
  { cityId: 'sao-jeronimo', roadId: 'acesso-sj-se065', t: 0.86, enteringForward: true, exitRoute: 'SE-065 · SERRA' },

  // Imaculada das Pedras (central bridge from Aramar, west road from SJ, north/west SE-200 industrial)
  { cityId: 'imaculada', roadId: 'ponte-aramar-imaculada', t: 0.93, enteringForward: true, exitRoute: 'ARAMAR' },
  { cityId: 'imaculada', roadId: 'estrada-sj-imaculada', t: 0.84, enteringForward: true, exitRoute: 'SÃO JERÔNIMO' },
  { cityId: 'imaculada', roadId: 'acesso-imaculada-norte', t: 0.45, enteringForward: false, exitRoute: 'SE-200 · NORTE' },

  // Barra dos Mangues (Manguezal bridge from Aramar, west SE-200, east Praia do Sol)
  { cityId: 'barra-mangues', roadId: 'ponte-aramar-barra', t: 0.92, enteringForward: true, exitRoute: 'ARAMAR' },
  { cityId: 'barra-mangues', roadId: 'acesso-barra-oeste', t: 0.82, enteringForward: true, exitRoute: 'SE-200 · IMACULADA' },
  { cityId: 'barra-mangues', roadId: 'acesso-barra-leste', t: 0.28, enteringForward: true, exitRoute: 'PRAIA DO SOL' },
];

function createPortalBoardTexture(
  kicker: string,
  title: string,
  subtitle: string,
  bg: string,
  border: string,
  accent: string
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Subtle horizontal accent bars
  ctx.fillStyle = border;
  ctx.fillRect(0, 0, canvas.width, 14);
  ctx.fillRect(0, canvas.height - 14, canvas.width, 14);

  // Inner crisp double-border frame
  ctx.strokeStyle = 'rgba(255,255,255,0.28)';
  ctx.lineWidth = 4;
  ctx.strokeRect(22, 24, canvas.width - 44, canvas.height - 48);

  // Kicker
  ctx.fillStyle = accent;
  ctx.font = '700 28px Inter, system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(kicker.toUpperCase(), canvas.width / 2, 66);

  // City Name (auto-sized for long names like Imaculada das Pedras)
  ctx.fillStyle = '#ffffff';
  const fontSize = title.length > 18 ? 64 : title.length > 14 ? 74 : 86;
  ctx.font = `900 ${fontSize}px Inter, system-ui, sans-serif`;
  ctx.fillText(title.toUpperCase(), canvas.width / 2, 134);

  // Subtitle / Route badge
  ctx.fillStyle = 'rgba(241, 245, 249, 0.88)';
  ctx.font = '600 26px Inter, system-ui, sans-serif';
  ctx.fillText(subtitle, canvas.width / 2, 198);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

function createDirectionalSignTexture(
  theme: SignTheme,
  header: string | undefined,
  lines: SignLine[]
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 768;
  canvas.height = 384;
  const ctx = canvas.getContext('2d')!;

  const palette =
    theme === 'service'
      ? { bg: '#1544a8', accent: '#93c5fd', border: '#ffffff' }
      : theme === 'tourist'
      ? { bg: '#6d4119', accent: '#fde68a', border: '#ffffff' }
      : { bg: '#0c6b3a', accent: '#bbf7d0', border: '#ffffff' };

  ctx.fillStyle = palette.bg;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Crisp rounded white Brazilian DNIT border
  ctx.strokeStyle = palette.border;
  ctx.lineWidth = 14;
  ctx.strokeRect(14, 14, canvas.width - 28, canvas.height - 28);

  const hasHeader = Boolean(header);
  if (hasHeader && header) {
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.fillRect(21, 21, canvas.width - 42, 62);
    ctx.fillStyle = palette.accent;
    ctx.font = '800 30px Inter, system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(header.toUpperCase(), canvas.width / 2, 54);
  }

  const startY = hasHeader ? 128 : 88;
  const availH = hasHeader ? 215 : 252;
  const rowStep = lines.length > 1 ? availH / (lines.length - 1) : 0;

  lines.forEach((line, idx) => {
    const y = lines.length === 1 ? (hasHeader ? 228 : 194) : startY + idx * rowStep;

    // Divider line between rows
    if (idx > 0) {
      ctx.strokeStyle = 'rgba(255,255,255,0.28)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(46, y - rowStep * 0.5);
      ctx.lineTo(canvas.width - 46, y - rowStep * 0.5);
      ctx.stroke();
    }

    ctx.fillStyle = '#ffffff';
    ctx.textBaseline = 'middle';

    // Arrow on left
    const textX = line.arrow ? 126 : 56;
    if (line.arrow) {
      ctx.font = '900 58px Inter, system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(line.arrow, 80, y + 2);
    }

    // Destination text
    ctx.textAlign = 'left';
    const maxFont = lines.length >= 3 ? 42 : 48;
    const adjusted = line.text.length > 20 ? maxFont - 7 : maxFont;
    ctx.font = `800 ${adjusted}px Inter, system-ui, sans-serif`;
    ctx.fillText(line.text.toUpperCase(), textX, y);

    // Distance on right
    if (line.dist) {
      ctx.textAlign = 'right';
      ctx.fillStyle = palette.accent;
      ctx.font = '700 34px Inter, system-ui, sans-serif';
      ctx.fillText(line.dist, canvas.width - 48, y);
    }
  });

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

function samplePolylineAtT(pts: Vec2[], t: number): { pos: Vec2; dir: Vec2 } {
  const n = pts.length;
  if (n < 2) return { pos: pts[0] ?? { x: 0, z: 0 }, dir: { x: 0, z: 1 } };

  const segLens: number[] = [];
  let total = 0;
  for (let i = 0; i < n - 1; i++) {
    const l = Math.hypot(pts[i + 1].x - pts[i].x, pts[i + 1].z - pts[i].z);
    segLens.push(l);
    total += l;
  }
  const target = Math.max(0, Math.min(1, t)) * total;
  let acc = 0;
  for (let i = 0; i < n - 1; i++) {
    const segLen = segLens[i];
    if (acc + segLen >= target || i === n - 2) {
      const local = segLen > 0.001 ? Math.max(0, Math.min(1, (target - acc) / segLen)) : 0;
      const dx = pts[i + 1].x - pts[i].x;
      const dz = pts[i + 1].z - pts[i].z;
      const dLen = Math.hypot(dx, dz) || 1;
      return {
        pos: {
          x: pts[i].x + dx * local,
          z: pts[i].z + dz * local,
        },
        dir: { x: dx / dLen, z: dz / dLen },
      };
    }
    acc += segLen;
  }
  return { pos: pts[0], dir: { x: 0, z: 1 } };
}

const PORTAL_POST_RADIUS = 1.1;
export const PORTAL_CLEARANCE = 6.4;

export interface PortalPose {
  pos: Vec2;
  dir: Vec2;
  yaw: number;
  spanHalf: number;
  groundY: number;
  posts: readonly Vec2[];
}

/** Keep columns off the road and on dry ground, accounting for surroundings.
 * Try the original placement first, then nearby positions along the same road. */
export function resolvePortalPose(cfg: PortalPlacement, road: RoadSegment, colliders: readonly ColliderBox[] = []): PortalPose | null {
  const inward = cfg.enteringForward ? 1 : -1;
  const shifts = [0];
  for (let i = 1; i <= 18; i++) shifts.push(i * .025 * inward, -i * .025 * inward);
  const margins = cfg.roadId === 'acesso-imaculada-norte' ? [3.4, 4.5, 5.8, 7, 9, 11, 13, 15, 17, 19, 21, 23, 25, 27] : [3.4, 4.5, 5.8, 7];
  for (const margin of margins) {
    for (const shift of shifts) {
      const t = Math.max(.015, Math.min(.985, cfg.t + shift));
      const { pos, dir } = samplePolylineAtT(road.smoothPoints, t);
      const spanHalf = road.width * .5 + margin;
      const yaw = Math.atan2(-dir.x * inward, -dir.z * inward);
      const posts = [-1, 1].map(side => ({
        x: pos.x + Math.cos(yaw) * spanHalf * side,
        z: pos.z - Math.sin(yaw) * spanHalf * side,
      }));
      const clear = posts.every(p => {
        if (getNearestRoadInfo(p.x, p.z).dist < PORTAL_POST_RADIUS + .25) return false;
        for (const ox of [-1.2, 0, 1.2]) for (const oz of [-1.2, 0, 1.2]) {
          if (isWaterAt(p.x + ox, p.z + oz)) return false;
        }
        return !colliders.some(c => c.maxX > p.x - PORTAL_POST_RADIUS && c.minX < p.x + PORTAL_POST_RADIUS &&
          c.maxZ > p.z - PORTAL_POST_RADIUS && c.minZ < p.z + PORTAL_POST_RADIUS);
      });
      if (clear) return { pos, dir, yaw, spanHalf, posts, groundY: Math.max(0, getTerrainHeightAt(pos.x, pos.z)) };
    }
  }
  return null;
}

function createHazardTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#d7a021';
  ctx.fillRect(0, 0, 128, 128);
  ctx.fillStyle = '#252322';
  for (let x = -128; x < 256; x += 48) {
    ctx.beginPath();
    ctx.moveTo(x, 128); ctx.lineTo(x + 24, 128);
    ctx.lineTo(x + 152, 0); ctx.lineTo(x + 128, 0);
    ctx.closePath(); ctx.fill();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function formatDistFrom(x: number, z: number, tx: number, tz: number): string {
  const d = Math.hypot(tx - x, tz - z);
  if (d >= 1000) return `${(d / 1000).toFixed(1)} km`;
  return `${Math.max(100, Math.round(d / 50) * 50)} m`;
}

export function buildRoadSignageAndPortals({
  worldGroup,
  colliders,
  track,
  neonAccentMats,
  windowGlowMats,
}: RoadSignageOptions): void {
  const cityById = new Map<CityZone['id'], CityZone>(CITIES.map((c) => [c.id, c]));
  const roadById = new Map(ROAD_NETWORK.map((r) => [r.id, r]));

  const galvanizedMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x94a3b8,
      roughness: 0.42,
      metalness: 0.72,
    })
  );
  const signBackMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x64748b,
      roughness: 0.55,
      metalness: 0.55,
    })
  );

  // ==================== 1. CITY ENTRANCE PORTALS (PÓRTICOS) ====================
  const portalGroup = new THREE.Group();
  portalGroup.name = 'city_portals';

  // All portals share one artwork atlas, 8 UV geometries, one unit box and
  // four common construction materials. No new real-time lights or shadows.
  const plateMeshes: THREE.Mesh[] = [];
  const fallbackRequests: Array<() => void> = [];
  let atlasState: 'loading' | 'ready' | 'failed' = 'loading';
  const artMat = createPortalArtMaterial(track, () => {
    atlasState = 'ready';
    for (const mesh of plateMeshes) mesh.visible = true;
    fallbackRequests.length = 0;
  }, () => {
    atlasState = 'failed';
    for (const createFallback of fallbackRequests) createFallback();
    fallbackRequests.length = 0;
  });
  const plateGeometries = new Map<string, THREE.PlaneGeometry>();
  const getPlateGeometry = (city: CityZone['id'], side: PortalSide) => {
    const key = `${city}:${side}`;
    let geo = plateGeometries.get(key);
    if (!geo) { geo = track(createPortalPlateGeometry(city, side)); plateGeometries.set(key, geo); }
    return geo;
  };

  const boxGeo = track(new THREE.BoxGeometry(1, 1, 1));
  const portalSteel = track(new THREE.MeshStandardMaterial({ color: 0x514c46, roughness: .7, metalness: .48 }));
  const hazardMat = track(new THREE.MeshStandardMaterial({
    map: track(createHazardTexture()), roughness: .72, metalness: .14,
    emissive: 0x8b6522, emissiveIntensity: .13,
  }));
  const footingMat = track(new THREE.MeshStandardMaterial({ color: 0x77736b, roughness: .86 }));
  const lampMat = track(new THREE.MeshStandardMaterial({
    color: 0xffc25c, emissive: 0xffa72f, emissiveIntensity: .7, roughness: .32,
  }));
  neonAccentMats?.push(lampMat);

  const fallbackCache = new Map<string, THREE.MeshStandardMaterial>();
  const fallbackMaterial = (cfg: PortalPlacement, city: CityZone, side: PortalSide) => {
    const key = `${cfg.cityId}:${side}`;
    let mat = fallbackCache.get(key);
    if (!mat) {
      const style = CITY_PORTAL_STYLES[cfg.cityId];
      const tex = track(createPortalBoardTexture(
        side === 'entry' ? 'SEJA BEM-VINDO A' : 'VOLTE SEMPRE A', city.name, city.subtitle,
        style.boardBg, style.boardBorder, style.accentHex));
      mat = track(new THREE.MeshStandardMaterial({ map: tex, roughness: .55, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: .65, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }));
      fallbackCache.set(key, mat);
    }
    return mat;
  };

  PORTAL_PLACEMENTS.forEach(cfg => {
    const city = cityById.get(cfg.cityId);
    const road = roadById.get(cfg.roadId);
    if (!city || !road) return;
    const pose = resolvePortalPose(cfg, road, colliders);
    if (!pose) {
      console.warn('No safe portal position for', cfg.cityId, cfg.roadId);
      return;
    }
    const { pos, yaw, spanHalf, groundY, posts } = pose;
    const group = new THREE.Group();
    group.name = `portal_${cfg.cityId}_${cfg.roadId}`;
    group.position.set(pos.x, groundY, pos.z);
    group.rotation.y = yaw;
    const boardW = 2 * spanHalf - 1.8;
    const boardH = Math.max(boardW / portalPlateAspect(cfg.cityId, 'entry'), boardW / portalPlateAspect(cfg.cityId, 'exit'));
    const topY = PORTAL_CLEARANCE + boardH;
    const centerY = PORTAL_CLEARANCE + boardH / 2;
    const boardDepth = .72;

    // Batch each repeated 3D component by material. This leaves only four
    // instanced construction draws plus two textured faces per portal.
    const batches = new Map<THREE.Material, THREE.Matrix4[]>();
    const dummy = new THREE.Object3D();
    const box = (mat: THREE.Material, x: number, y: number, z: number, w: number, h: number, d: number, rz = 0, rx = 0) => {
      dummy.position.set(x, y, z);
      dummy.rotation.set(rx, 0, rz);
      dummy.scale.set(w, h, d);
      dummy.updateMatrix();
      const matrices = batches.get(mat) ?? [];
      matrices.push(dummy.matrix.clone());
      batches.set(mat, matrices);
    };
    const brace = (ax: number, ay: number, bx: number, by: number, z: number) => {
      const dx = bx - ax, dy = by - ay;
      box(portalSteel, (ax + bx) / 2, (ay + by) / 2, z, .18, Math.hypot(dx, dy), .18, -Math.atan2(dx, dy));
    };
    // Physical upright supports; individual footing levels follow the terrain.
    [-1, 1].forEach((side, i) => {
      const x = spanHalf * side;
      const foot = Math.max(0, getTerrainHeightAt(posts[i].x, posts[i].z)) - groundY;
      box(footingMat, x, foot + .34, 0, 2.0, .68, 1.85);
      box(hazardMat, x, foot + 1.47, 0, 1.56, 1.72, 1.50);
      const columnBottom = foot + 2.15;
      if (topY > columnBottom) box(portalSteel, x, (topY + columnBottom) / 2, 0, .82, topY - columnBottom, .82);
      // Cross braces at the upper corners like the reference steel truss.
      const innerX = x - side * 1.20;
      const baseY = PORTAL_CLEARANCE + .22;
      for (const z of [-.17, .17]) {
        brace(x, baseY, innerX, topY - .20, z);
        brace(innerX, baseY, x, topY - .20, z + Math.sign(z) * .19);
      }
      colliders.push(makeCircleCollider(posts[i].x, posts[i].z, PORTAL_POST_RADIUS));
    });

    // Flat steel backing, rugged edge frame and a top chord.
    box(portalSteel, 0, centerY, 0, boardW + .14, boardH + .1, boardDepth);
    box(portalSteel, 0, topY + .12, 0, 2 * spanHalf + .9, .3, .94);
    // Three warm LED housings on each face. Emissive lenses do not create a
    // point-light pool or a shadow-map pass; the sign itself is always legible.
    for (const side of [-1, 1]) {
      for (const u of [-.34, 0, .34]) {
        const x = boardW * u;
        box(portalSteel, x, topY + .51, side * .45, .96, .57, .76, 0, side * .20);
        box(lampMat, x, topY + .38, side * .84, .74, .16, .08, 0, side * .20);
      }
    }
    for (const [mat, matrices] of batches) {
      const mesh = new THREE.InstancedMesh(boxGeo, mat, matrices.length);
      matrices.forEach((m, i) => mesh.setMatrixAt(i, m));
      mesh.instanceMatrix.needsUpdate = true;
      mesh.computeBoundingSphere();
      track(mesh);
      group.add(mesh);
    }

    // Facing front is the entry face; the opposite mesh uses its own exit UV
    // crop and a 180° rotation (never a mirrored welcome sign).
    for (const side of ['entry', 'exit'] as const) {
      const sign = new THREE.Mesh(getPlateGeometry(cfg.cityId, side), artMat);
      sign.name = `portal_${side}_${cfg.cityId}`;
      const faceDir = side === 'entry' ? 1 : -1;
      sign.position.set(0, centerY, faceDir * (boardDepth / 2 + .16));
      sign.rotation.y = side === 'entry' ? 0 : Math.PI;
      sign.scale.setScalar(boardW);
      sign.visible = atlasState === 'ready';
      group.add(sign);
      plateMeshes.push(sign);
      const createFallback = () => {
        const geo = track(new THREE.PlaneGeometry(boardW, boardH));
        const fallback = new THREE.Mesh(geo, fallbackMaterial(cfg, city, side));
        fallback.position.copy(sign.position);
        fallback.rotation.copy(sign.rotation);
        group.add(fallback);
      };
      if (atlasState === 'failed') createFallback();
      else if (atlasState === 'loading') fallbackRequests.push(createFallback);
    }
    portalGroup.add(group);
  });

  worldGroup.add(portalGroup);

  // ==================== 2. DIRECTIONAL HIGHWAY & TOURIST SIGNS (PLACAS) ====================
  const signsGroup = new THREE.Group();
  signsGroup.name = 'directional_signs';

  const aramar = cityById.get('aramar')!;
  const sj = cityById.get('sao-jeronimo')!;
  const imac = cityById.get('imaculada')!;
  const barra = cityById.get('barra-mangues')!;

  const signSpecs: SignPlacement[] = [
    // Aramar -> bridges north/west/east
    {
      x: -48,
      z: 274,
      travelDirX: -0.87,
      travelDirZ: -0.49,
      theme: 'highway',
      header: 'Saída Oeste · Ponte',
      lines: [
        { arrow: '↑', text: 'São Jerônimo', dist: formatDistFrom(-48, 274, sj.center.x, sj.center.z) },
        { arrow: '↖', text: 'Serra Alta', dist: '1.4 km' },
      ],
    },
    {
      x: 208,
      z: 278,
      travelDirX: -0.25,
      travelDirZ: -0.97,
      theme: 'highway',
      header: 'Ponte Rio Aramar',
      lines: [
        { arrow: '↑', text: 'Imaculada', dist: formatDistFrom(208, 278, imac.center.x, imac.center.z) },
        { arrow: '↗', text: 'Barra dos Mangues', dist: formatDistFrom(208, 278, barra.center.x, barra.center.z) },
      ],
    },
    {
      x: 638,
      z: 274,
      travelDirX: 0.4,
      travelDirZ: -0.92,
      theme: 'highway',
      header: 'Ponte do Manguezal',
      lines: [
        { arrow: '↑', text: 'Barra dos Mangues', dist: formatDistFrom(638, 274, barra.center.x, barra.center.z) },
        { arrow: '→', text: 'Praia do Sol', dist: '1.1 km' },
      ],
    },

    // Aramar -> Autódromo / Aeroporto / Serviços
    {
      x: -175,
      z: 508,
      travelDirX: -0.96,
      travelDirZ: 0.28,
      theme: 'service',
      header: 'Complexo Esportivo',
      lines: [
        { arrow: '↑', text: 'Autódromo', dist: '250 m' },
        { arrow: '←', text: 'Aeroporto', dist: '450 m' },
      ],
    },
    {
      x: -320,
      z: 785,
      travelDirX: -0.75,
      travelDirZ: -0.66,
      theme: 'service',
      header: 'Acesso SE-200',
      lines: [
        { arrow: '↑', text: 'Autódromo / Pista', dist: '350 m' },
        { arrow: '→', text: 'Aramar Centro', dist: formatDistFrom(-320, 785, aramar.center.x, aramar.center.z) },
      ],
    },
    {
      x: 245,
      z: 392,
      travelDirX: 0,
      travelDirZ: -1,
      theme: 'service',
      lines: [
        { arrow: '→', text: 'Concessionária', dist: '50 m' },
        { arrow: '↑', text: 'Centro / Porto', dist: '200 m' },
      ],
      width: 5.2,
      height: 2.6,
    },

    // Aramar South / SE-200 highway approaches
    {
      x: 112,
      z: 938,
      travelDirX: 0.22,
      travelDirZ: -0.97,
      theme: 'highway',
      header: 'Rodovia SE-200',
      lines: [
        { arrow: '↑', text: 'Aramar Centro', dist: formatDistFrom(112, 938, aramar.center.x, aramar.center.z) },
        { arrow: '←', text: 'Costa Sudoeste', dist: '1.1 km' },
        { arrow: '→', text: 'Porto / Orla', dist: '700 m' },
      ],
    },
    {
      x: 685,
      z: 595,
      travelDirX: -0.62,
      travelDirZ: -0.78,
      theme: 'highway',
      header: 'SE-200 Leste',
      lines: [
        { arrow: '←', text: 'Aramar', dist: formatDistFrom(685, 595, aramar.center.x, aramar.center.z) },
        { arrow: '↑', text: 'Barra dos Mangues', dist: formatDistFrom(685, 595, barra.center.x, barra.center.z) },
      ],
    },
    {
      x: -760,
      z: 1055,
      travelDirX: -0.95,
      travelDirZ: 0.3,
      theme: 'tourist',
      header: 'Rota Turística',
      lines: [
        { arrow: '↑', text: 'Costa Sudoeste', dist: '350 m' },
        { arrow: '→', text: 'Praia & Dunas', dist: '500 m' },
      ],
    },

    // São Jerônimo -> bridges & rural mountain exits
    {
      x: -512,
      z: 36,
      travelDirX: 0.87,
      travelDirZ: 0.49,
      theme: 'highway',
      header: 'Saída Leste · Ponte',
      lines: [
        { arrow: '↑', text: 'Aramar', dist: formatDistFrom(-512, 36, aramar.center.x, aramar.center.z) },
        { arrow: '↗', text: 'Aeroporto / Autódromo', dist: '750 m' },
      ],
    },
    {
      x: -492,
      z: -215,
      travelDirX: -0.06,
      travelDirZ: -1,
      theme: 'highway',
      header: 'Saída Norte',
      lines: [
        { arrow: '↑', text: 'Imaculada das Pedras', dist: formatDistFrom(-492, -215, imac.center.x, imac.center.z) },
        { arrow: '↗', text: 'Sertão Norte', dist: '950 m' },
      ],
    },
    {
      x: -898,
      z: -118,
      travelDirX: 1,
      travelDirZ: 0,
      theme: 'service',
      lines: [
        { arrow: '↑', text: 'Oficina São Jerônimo', dist: '50 m' },
        { arrow: '→', text: 'Igreja Matriz', dist: '250 m' },
      ],
      width: 5.2,
      height: 2.6,
    },
    {
      x: -1158,
      z: -62,
      travelDirX: -1,
      travelDirZ: 0,
      theme: 'tourist',
      header: 'SE-065 · Zona Rural',
      lines: [
        { arrow: '↑', text: 'Serra Alta', dist: '450 m' },
        { arrow: '↖', text: 'Serra do Jerônimo', dist: '1.0 km' },
      ],
    },
    {
      x: -1458,
      z: -25,
      travelDirX: 1,
      travelDirZ: 0,
      theme: 'highway',
      header: 'Descida da Serra',
      lines: [
        { arrow: '↑', text: 'São Jerônimo', dist: formatDistFrom(-1458, -25, sj.center.x, sj.center.z) },
        { arrow: '→', text: 'Aramar', dist: formatDistFrom(-1458, -25, aramar.center.x, aramar.center.z) },
      ],
    },

    // Imaculada das Pedras -> highway, rural north, bridges
    {
      x: 18,
      z: -206,
      travelDirX: 0.25,
      travelDirZ: 0.97,
      theme: 'highway',
      header: 'Ponte Rio Aramar',
      lines: [
        { arrow: '↑', text: 'Aramar', dist: formatDistFrom(18, -206, aramar.center.x, aramar.center.z) },
        { arrow: '↙', text: 'Autódromo', dist: '1.0 km' },
      ],
    },
    {
      x: -460,
      z: -418,
      travelDirX: 0.06,
      travelDirZ: 1,
      theme: 'highway',
      header: 'Saída Sul',
      lines: [
        { arrow: '↑', text: 'São Jerônimo', dist: formatDistFrom(-460, -418, sj.center.x, sj.center.z) },
        { arrow: '←', text: 'Oficina Central', dist: '550 m' },
      ],
    },
    {
      x: 138,
      z: -862,
      travelDirX: -0.98,
      travelDirZ: 0.2,
      theme: 'highway',
      header: 'Rodovia SE-200',
      lines: [
        { arrow: '↑', text: 'Imaculada', dist: formatDistFrom(138, -862, imac.center.x, imac.center.z) },
        { arrow: '→', text: 'Sertão Norte', dist: '350 m' },
      ],
    },
    {
      x: -855,
      z: -875,
      travelDirX: 0.85,
      travelDirZ: 0.52,
      theme: 'highway',
      header: 'Rodovia SE-200',
      lines: [
        { arrow: '↑', text: 'Imaculada das Pedras', dist: formatDistFrom(-855, -875, imac.center.x, imac.center.z) },
        { arrow: '→', text: 'São Jerônimo', dist: formatDistFrom(-855, -875, sj.center.x, sj.center.z) },
      ],
    },
    {
      x: -102,
      z: -992,
      travelDirX: 0.9,
      travelDirZ: -0.44,
      theme: 'tourist',
      header: 'Estrada Rural',
      lines: [
        { arrow: '↑', text: 'Delta Norte', dist: '650 m' },
        { arrow: '→', text: 'Barra dos Mangues', dist: formatDistFrom(-102, -992, barra.center.x, barra.center.z) },
      ],
    },
    {
      x: 525,
      z: -955,
      travelDirX: 0.82,
      travelDirZ: 0.57,
      theme: 'tourist',
      header: 'Ponte do Delta',
      lines: [
        { arrow: '↑', text: 'Barra dos Mangues', dist: formatDistFrom(525, -955, barra.center.x, barra.center.z) },
        { arrow: '←', text: 'Imaculada', dist: formatDistFrom(525, -955, imac.center.x, imac.center.z) },
      ],
    },

    // Barra dos Mangues -> bridge south, SE-200 west, Praia do Sol east
    {
      x: 805,
      z: -275,
      travelDirX: -0.4,
      travelDirZ: 0.92,
      theme: 'highway',
      header: 'Ponte do Manguezal',
      lines: [
        { arrow: '↑', text: 'Aramar', dist: formatDistFrom(805, -275, aramar.center.x, aramar.center.z) },
        { arrow: '→', text: 'Mangue Oeste', dist: '450 m' },
      ],
    },
    {
      x: 580,
      z: -628,
      travelDirX: -0.92,
      travelDirZ: -0.39,
      theme: 'highway',
      header: 'Rodovia SE-200',
      lines: [
        { arrow: '↑', text: 'Imaculada', dist: formatDistFrom(580, -628, imac.center.x, imac.center.z) },
        { arrow: '↗', text: 'Delta Norte', dist: '400 m' },
      ],
    },
    {
      x: 1125,
      z: -688,
      travelDirX: 0.94,
      travelDirZ: 0.34,
      theme: 'tourist',
      header: 'Litoral Leste',
      lines: [
        { arrow: '↑', text: 'Praia do Sol', dist: '150 m' },
        { arrow: '→', text: 'Porto / Marina', dist: '350 m' },
      ],
    },

    // Key rural junctions & scenic overlooks
    {
      x: 495,
      z: -165,
      travelDirX: 0.9,
      travelDirZ: -0.44,
      theme: 'tourist',
      header: 'Reserva de Mangue',
      lines: [
        { arrow: '↑', text: 'Barra dos Mangues', dist: formatDistFrom(495, -165, barra.center.x, barra.center.z) },
        { arrow: '←', text: 'Imaculada', dist: formatDistFrom(495, -165, imac.center.x, imac.center.z) },
      ],
    },
    {
      x: -1015,
      z: -985,
      travelDirX: 0.95,
      travelDirZ: 0.3,
      theme: 'tourist',
      header: 'Serra do Jerônimo',
      lines: [
        { arrow: '↑', text: 'Sertão Norte', dist: '900 m' },
        { arrow: '→', text: 'São Jerônimo', dist: formatDistFrom(-1015, -985, sj.center.x, sj.center.z) },
      ],
    },
    {
      x: -662,
      z: 36,
      travelDirX: 0.3,
      travelDirZ: -0.95,
      theme: 'tourist',
      lines: [
        { arrow: '↑', text: 'Igreja Matriz', dist: '80 m' },
        { arrow: '←', text: 'Oficina', dist: '300 m' },
      ],
      width: 5.0,
      height: 2.5,
    },
    {
      x: 68,
      z: 890,
      travelDirX: 1,
      travelDirZ: 0,
      theme: 'highway',
      header: 'Aramar Sul · Residencial',
      lines: [
        { arrow: '↑', text: 'Aramar Centro', dist: formatDistFrom(68, 890, aramar.center.x, aramar.center.z) },
        { arrow: '→', text: 'Orla de Aramar', dist: '420 m' },
      ],
    },
    {
      x: 156,
      z: 948,
      travelDirX: 1,
      travelDirZ: 0,
      theme: 'tourist',
      header: 'Orla de Aramar',
      lines: [
        { arrow: '↑', text: 'Av. Atlântica & Praia', dist: '100 m' },
        { arrow: '→', text: 'Calçadão / Quiosques', dist: '250 m' },
      ],
    },
    {
      x: 742,
      z: 455,
      travelDirX: 1,
      travelDirZ: 0,
      theme: 'tourist',
      header: 'Orla Leste',
      lines: [
        { arrow: '↑', text: 'Praia Leste', dist: '120 m' },
        { arrow: '←', text: 'Centro / Porto', dist: formatDistFrom(742, 455, aramar.center.x, aramar.center.z) },
      ],
    },
    {
      x: 112,
      z: 250,
      travelDirX: 1,
      travelDirZ: 0,
      theme: 'tourist',
      header: 'Orla do Rio (Norte)',
      lines: [
        { arrow: '←', text: 'Av. Beira-Rio & Calçadão', dist: '90 m' },
        { arrow: '↑', text: 'Ponte Rio Aramar', dist: '120 m' },
      ],
    },
  ];

  const poleGeo = track(new THREE.CylinderGeometry(0.11, 0.14, 5.2, 8));

  signSpecs.forEach((s) => {
    const pose = getClosestRoadPose(s.x, s.z);
    // Align unit tangent to the real road heading, choosing the side matching s.travelDir
    let rtx = Math.sin(pose.heading);
    let rtz = Math.cos(pose.heading);
    const wantLen = Math.hypot(s.travelDirX, s.travelDirZ) || 1;
    const wantX = s.travelDirX / wantLen;
    const wantZ = s.travelDirZ / wantLen;
    if (rtx * wantX + rtz * wantZ < 0) {
      rtx = -rtx;
      rtz = -rtz;
    }

    // Place cleanly on the RIGHT-hand shoulder of oncoming traffic: forward × up = (-rtz, 0, rtx)
    const rightX = -rtz;
    const rightZ = rtx;
    const shoulderDist = 12.6;
    let sx = pose.x + rightX * shoulderDist;
    let sz = pose.z + rightZ * shoulderDist;
    if (isWaterAt(sx, sz)) {
      sx = pose.x - rightX * shoulderDist;
      sz = pose.z - rightZ * shoulderDist;
    }
    if (isWaterAt(sx, sz)) return;

    const w = s.width ?? 6.2;
    const h = s.height ?? 3.1;
    const groundY = Math.max(0, getTerrainHeightAt(sx, sz));

    const sg = new THREE.Group();
    sg.position.set(sx, groundY, sz);
    // Front (+Z) faces oncoming drivers (-rtx, -rtz), dead-on perpendicular to the road!
    sg.rotation.y = Math.atan2(-rtx, -rtz);

    const postOffsetX = w * 0.32;
    [-postOffsetX, postOffsetX].forEach((px) => {
      const pole = new THREE.Mesh(poleGeo, galvanizedMat);
      pole.position.set(px, 2.6, -0.14);
      sg.add(pole);
    });

    const backGeo = track(new THREE.BoxGeometry(w + 0.16, h + 0.16, 0.16));
    const back = new THREE.Mesh(backGeo, signBackMat);
    back.position.set(0, 4.45, -0.06);
    back.castShadow = true;
    sg.add(back);

    const tex = track(createDirectionalSignTexture(s.theme, s.header, s.lines));
    const faceMat = track(
      new THREE.MeshStandardMaterial({
        map: tex,
        roughness: 0.36,
        metalness: 0.1,
        emissive: new THREE.Color(0xffffff),
        emissiveMap: tex,
        emissiveIntensity: 0.16,
      })
    );
    windowGlowMats?.push(faceMat);
    const faceGeo = track(new THREE.PlaneGeometry(w, h));
    const face = new THREE.Mesh(faceGeo, faceMat);
    face.position.set(0, 4.45, 0.03);
    sg.add(face);

    signsGroup.add(sg);
  });

  worldGroup.add(signsGroup);
}
