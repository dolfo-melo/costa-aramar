import * as THREE from 'three';
import { makeCircleCollider, makeObbCollider, type ColliderBox } from './proceduralCity';
import { createRegionalArtAtlas, findRegionalSignPlacement, regionalAspect, REGIONAL_ROADSIDE_SIGNS } from './regionalArt';
import {
  CITIES,
  ROAD_NETWORK,
  getClosestRoadPose,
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

interface PortalPlacement {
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

const CITY_PORTAL_STYLES: Record<
  CityZone['id'],
  {
    boardBg: string;
    boardBorder: string;
    accentHex: string;
    accentNum: number;
    pillarColor: number;
    baseColor: number;
    roofColor: number;
    emissive: number;
    emissiveIntensity: number;
    routeLabel: string;
  }
> = {
  aramar: {
    boardBg: '#0f1b2d',
    boardBorder: '#f59e0b',
    accentHex: '#fbbf24',
    accentNum: 0xf59e0b,
    pillarColor: 0xdbe2ea,
    baseColor: 0x334155,
    roofColor: 0x1e293b,
    emissive: 0xf59e0b,
    emissiveIntensity: 0.72,
    routeLabel: 'SE-100 · SE-200',
  },
  'sao-jeronimo': {
    boardBg: '#2c1810',
    boardBorder: '#f59e0b',
    accentHex: '#fcd34d',
    accentNum: 0xd97706,
    pillarColor: 0xefe3ce,
    baseColor: 0x78716c,
    roofColor: 0x9a3d24,
    emissive: 0xfbbf24,
    emissiveIntensity: 0.55,
    routeLabel: 'SE-065 · CENTRO HISTÓRICO',
  },
  imaculada: {
    boardBg: '#1c152e',
    boardBorder: '#c084fc',
    accentHex: '#d8b4fe',
    accentNum: 0xa855f7,
    pillarColor: 0x475569,
    baseColor: 0x1f2937,
    roofColor: 0x312e81,
    emissive: 0xa855f7,
    emissiveIntensity: 0.78,
    routeLabel: 'SE-100 · POLO INDUSTRIAL',
  },
  'barra-mangues': {
    boardBg: '#092723',
    boardBorder: '#34d399',
    accentHex: '#6ee7b7',
    accentNum: 0x10b981,
    pillarColor: 0xede6d6,
    baseColor: 0x4d5d5b,
    roofColor: 0x0f766e,
    emissive: 0x10b981,
    emissiveIntensity: 0.65,
    routeLabel: 'SE-100 · ORLA LESTE',
  },
};

const PORTAL_PLACEMENTS: PortalPlacement[] = [
  // Aramar (3 primary bridge entries + south SE-200 entry)
  { cityId: 'aramar', roadId: 'ponte-aramar-jeronimo', t: 0.08, enteringForward: false, exitRoute: 'SÃO JERÔNIMO' },
  { cityId: 'aramar', roadId: 'ponte-aramar-imaculada', t: 0.08, enteringForward: false, exitRoute: 'IMACULADA' },
  { cityId: 'aramar', roadId: 'ponte-aramar-barra', t: 0.08, enteringForward: false, exitRoute: 'BARRA DOS MANGUES' },
  { cityId: 'aramar', roadId: 'acesso-aramar-sul-se200', t: 0.77, enteringForward: false, exitRoute: 'SE-200 · ORLA SUL' },

  // São Jerônimo (bridge from Aramar, north from Imaculada, west from Serra SE-065)
  { cityId: 'sao-jeronimo', roadId: 'ponte-aramar-jeronimo', t: 0.92, enteringForward: true, exitRoute: 'ARAMAR' },
  { cityId: 'sao-jeronimo', roadId: 'estrada-sj-imaculada', t: 0.16, enteringForward: false, exitRoute: 'IMACULADA' },
  { cityId: 'sao-jeronimo', roadId: 'acesso-sj-se065', t: 0.86, enteringForward: true, exitRoute: 'SE-065 · SERRA' },

  // Imaculada das Pedras (central bridge from Aramar, west road from SJ, north/west SE-100 industrial)
  { cityId: 'imaculada', roadId: 'ponte-aramar-imaculada', t: 0.93, enteringForward: true, exitRoute: 'ARAMAR' },
  { cityId: 'imaculada', roadId: 'estrada-sj-imaculada', t: 0.84, enteringForward: true, exitRoute: 'SÃO JERÔNIMO' },
  { cityId: 'imaculada', roadId: 'acesso-imaculada-norte', t: 0.45, enteringForward: false, exitRoute: 'SE-100 · NORTE' },

  // Barra dos Mangues (Manguezal bridge from Aramar, west SE-100, east Praia do Sol)
  { cityId: 'barra-mangues', roadId: 'ponte-aramar-barra', t: 0.92, enteringForward: true, exitRoute: 'ARAMAR' },
  { cityId: 'barra-mangues', roadId: 'acesso-barra-oeste', t: 0.82, enteringForward: true, exitRoute: 'SE-100 · IMACULADA' },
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
  const regionalArt = createRegionalArtAtlas(track);

  const galvanizedMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x94a3b8,
      roughness: 0.42,
      metalness: 0.72,
    })
  );
  const darkSteelMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.52,
      metalness: 0.65,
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

  const portalBoardCache = new Map<string, THREE.MeshStandardMaterial>();
  const regionalBackingMats = new Map<CityZone['id'], THREE.MeshStandardMaterial>();
  const getPortalBoardMat = (
    kicker: string,
    title: string,
    subtitle: string,
    bg: string,
    border: string,
    accent: string
  ) => {
    const key = `${kicker}|${title}|${subtitle}|${bg}|${border}`;
    const existing = portalBoardCache.get(key);
    if (existing) return existing;
    const tex = track(createPortalBoardTexture(kicker, title, subtitle, bg, border, accent));
    const mat = track(
      new THREE.MeshStandardMaterial({
        map: tex,
        roughness: 0.35,
        metalness: 0.12,
        emissive: new THREE.Color(0xffffff),
        emissiveMap: tex,
        emissiveIntensity: 0.22,
      })
    );
    windowGlowMats?.push(mat);
    portalBoardCache.set(key, mat);
    return mat;
  };

  PORTAL_PLACEMENTS.forEach((cfg) => {
    const city = cityById.get(cfg.cityId);
    const road = roadById.get(cfg.roadId);
    if (!city || !road) return;

    const style = CITY_PORTAL_STYLES[cfg.cityId];
    let t = cfg.t;
    let sample = samplePolylineAtT(road.smoothPoints, t);

    // Ensure pillars land cleanly on dry terrain (nudge inward toward city if bridge end is over water)
    const spanHalf = road.width * 0.5 + 3.4;
    const checkDry = (pt: Vec2, dir: Vec2) => {
      const rx = -dir.z;
      const rz = dir.x;
      return (
        !isWaterAt(pt.x + rx * spanHalf, pt.z + rz * spanHalf) &&
        !isWaterAt(pt.x - rx * spanHalf, pt.z - rz * spanHalf)
      );
    };

    const stepDir = cfg.enteringForward ? 0.04 : -0.04;
    let attempts = 0;
    while (!checkDry(sample.pos, sample.dir) && attempts < 10) {
      t = Math.max(0.02, Math.min(0.98, t + stepDir));
      sample = samplePolylineAtT(road.smoothPoints, t);
      attempts++;
    }

    // Travel vector entering the city
    const tx = cfg.enteringForward ? sample.dir.x : -sample.dir.x;
    const tz = cfg.enteringForward ? sample.dir.z : -sample.dir.z;

    const groundY = Math.max(
      0,
      getTerrainHeightAt(sample.pos.x, sample.pos.z)
    );
    const group = new THREE.Group();
    group.position.set(sample.pos.x, groundY, sample.pos.z);
    // Local +Z points toward oncoming drivers entering the city (-tx, -tz)
    group.rotation.y = Math.atan2(-tx, -tz);

    const beamClearance = 7.4;
    const beamH = 2.65;
    const boardW = Math.min(18.5, road.width + 2.8);
    const boardH = 2.95;
    const pillarH = beamClearance + beamH + 0.5;
    const totalSpan = spanHalf * 2;

    const pillarMat = track(
      new THREE.MeshStandardMaterial({
        color: style.pillarColor,
        roughness: cfg.cityId === 'imaculada' ? 0.45 : 0.72,
        metalness: cfg.cityId === 'imaculada' ? 0.62 : 0.14,
      })
    );
    const baseMat = track(
      new THREE.MeshStandardMaterial({
        color: style.baseColor,
        roughness: 0.78,
        metalness: 0.25,
      })
    );
    const roofMat = track(
      new THREE.MeshStandardMaterial({
        color: style.roofColor,
        roughness: cfg.cityId === 'sao-jeronimo' ? 0.72 : 0.38,
        metalness: cfg.cityId === 'sao-jeronimo' ? 0.1 : 0.48,
      })
    );
    const accentMat = track(
      new THREE.MeshStandardMaterial({
        color: style.accentNum,
        emissive: style.emissive,
        emissiveIntensity: style.emissiveIntensity,
        roughness: 0.28,
        metalness: 0.35,
      })
    );
    neonAccentMats?.push(accentMat);

    // Side piers + concrete safety bases
    const pierW = cfg.cityId === 'sao-jeronimo' ? 1.55 : 1.3;
    const pierD = cfg.cityId === 'sao-jeronimo' ? 1.7 : 1.45;
    const baseGeo = track(new THREE.BoxGeometry(pierW + 0.7, 1.35, pierD + 0.7));
    const pierGeo = track(new THREE.BoxGeometry(pierW, pillarH, pierD));
    const capGeo = track(new THREE.BoxGeometry(pierW + 0.55, 0.42, pierD + 0.55));

    [-spanHalf, spanHalf].forEach((sideX) => {
      const base = new THREE.Mesh(baseGeo, baseMat);
      base.position.set(sideX, 0.65, 0);
      group.add(base);

      const pier = new THREE.Mesh(pierGeo, pillarMat);
      pier.position.set(sideX, pillarH * 0.5, 0);
      pier.castShadow = true;
      pier.receiveShadow = true;
      group.add(pier);

      const cap = new THREE.Mesh(capGeo, accentMat);
      cap.position.set(sideX, pillarH + 0.15, 0);
      group.add(cap);

      // Register world-space circle collider for each pier (outside lane!)
      const cosY = Math.cos(group.rotation.y);
      const sinY = Math.sin(group.rotation.y);
      const wx = sample.pos.x + sideX * cosY;
      const wz = sample.pos.z - sideX * sinY;
      colliders.push(makeCircleCollider(wx, wz, Math.max(pierW, pierD) * 0.7));
    });

    // Main cross-beam frame
    const beamGeo = track(new THREE.BoxGeometry(totalSpan + pierW, beamH, 1.35));
    const beam = new THREE.Mesh(beamGeo, roofMat);
    beam.position.set(0, beamClearance + beamH * 0.5, 0);
    beam.castShadow = true;
    beam.receiveShadow = true;
    group.add(beam);

    // Subtle illuminated accent bar underneath beam
    const stripGeo = track(new THREE.BoxGeometry(totalSpan - 0.6, 0.18, 1.5));
    const lowerStrip = new THREE.Mesh(stripGeo, accentMat);
    lowerStrip.position.set(0, beamClearance + 0.08, 0);
    group.add(lowerStrip);

    // Distinct architectural crown per city
    if (cfg.cityId === 'sao-jeronimo') {
      // Colonial pitched terracotta tile roof over lintel
      const roofW = totalSpan + pierW + 1.4;
      const crownGeo = track(new THREE.BoxGeometry(roofW, 0.9, 2.35));
      const crown = new THREE.Mesh(crownGeo, roofMat);
      crown.position.set(0, beamClearance + beamH + 0.45, 0);
      group.add(crown);

      const ridgeGeo = track(new THREE.ConeGeometry(1.4, roofW, 4));
      ridgeGeo.rotateZ(Math.PI / 2);
      ridgeGeo.rotateX(Math.PI / 4);
      const ridge = new THREE.Mesh(ridgeGeo, roofMat);
      ridge.scale.set(1, 0.68, 1.05);
      ridge.position.set(0, beamClearance + beamH + 1.15, 0);
      group.add(ridge);
    } else if (cfg.cityId === 'barra-mangues') {
      // Sweeping coastal emerald arch crown
      const archGeo = track(new THREE.TorusGeometry(totalSpan * 0.51, 0.42, 8, 28, Math.PI));
      const arch = new THREE.Mesh(archGeo, accentMat);
      arch.position.set(0, beamClearance + beamH * 0.85, 0);
      arch.scale.set(1, 0.28, 1.2);
      group.add(arch);
    } else if (cfg.cityId === 'imaculada') {
      // Industrial truss top chord & vertical bracing struts
      const chordGeo = track(new THREE.BoxGeometry(totalSpan + pierW + 0.6, 0.36, 1.55));
      const chord = new THREE.Mesh(chordGeo, darkSteelMat);
      chord.position.set(0, beamClearance + beamH + 1.35, 0);
      group.add(chord);

      const strutGeo = track(new THREE.BoxGeometry(0.24, 1.35, 0.24));
      const struts = 7;
      for (let i = 0; i < struts; i++) {
        const sx = -totalSpan * 0.44 + (i / (struts - 1)) * (totalSpan * 0.88);
        const st = new THREE.Mesh(strutGeo, accentMat);
        st.position.set(sx, beamClearance + beamH + 0.68, 0.56);
        group.add(st);
        const stBack = new THREE.Mesh(strutGeo, accentMat);
        stBack.position.set(sx, beamClearance + beamH + 0.68, -0.56);
        group.add(stBack);
      }
    } else {
      // Aramar: Sleek dual golden coastal arch fins
      const finGeo = track(new THREE.BoxGeometry(totalSpan + pierW + 1.1, 0.44, 1.8));
      const fin = new THREE.Mesh(finGeo, accentMat);
      fin.position.set(0, beamClearance + beamH + 0.42, 0);
      group.add(fin);

      const peakGeo = track(new THREE.BoxGeometry(totalSpan * 0.54, 0.62, 1.6));
      const peak = new THREE.Mesh(peakGeo, roofMat);
      peak.position.set(0, beamClearance + beamH + 0.95, 0);
      group.add(peak);
    }

    // Front signboard (entering city: "BEM-VINDO A")
    const boardGeo = track(new THREE.PlaneGeometry(boardW, boardH));
    const welcomeMat = getPortalBoardMat(
      'BEM-VINDO A',
      city.name,
      city.subtitle,
      style.boardBg,
      style.boardBorder,
      style.accentHex
    );
    const frontBoard = new THREE.Mesh(boardGeo, welcomeMat);
    frontBoard.position.set(0, beamClearance + beamH * 0.5, 0.72);
    group.add(frontBoard);

    // Keep the welcome board as a fallback until the shared art has loaded.
    // Its backing, dimensions and portal structure stay intact. The exit
    // face and all directional road signs retain the original information.
    let identityBacking = regionalBackingMats.get(cfg.cityId);
    if (!identityBacking) {
      identityBacking = track(new THREE.MeshStandardMaterial({
        color: style.boardBg, roughness: 0.85, metalness: 0.05,
      }));
      regionalBackingMats.set(cfg.cityId, identityBacking);
    }
    const art = regionalArt.mount(cfg.cityId, boardW * 0.94, boardH * 0.94, () => {
      frontBoard.material = identityBacking!;
    });
    art.position.set(0, frontBoard.position.y, 0.735);
    group.add(art);

    // Rear signboard (exiting city: "BOA VIAGEM")
    const exitMat = getPortalBoardMat(
      'OBRIGADO PELA VISITA · BOA VIAGEM',
      city.name,
      `SAÍDA PARA: ${cfg.exitRoute}`,
      style.boardBg,
      style.boardBorder,
      style.accentHex
    );
    const backBoard = new THREE.Mesh(boardGeo, exitMat);
    backBoard.rotation.y = Math.PI;
    backBoard.position.set(0, beamClearance + beamH * 0.5, -0.72);
    group.add(backBoard);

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
      header: 'SE-100 Leste',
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
        { arrow: '↖', text: 'Morro Noroeste', dist: '1.0 km' },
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
      header: 'Rodovia SE-100',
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
      header: 'Rodovia SE-100',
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

    // Barra dos Mangues -> bridge south, SE-100 west, Praia do Sol east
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
      header: 'Rodovia SE-100',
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
      header: 'Morro Noroeste',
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

  // ==================== 3. REGIONAL IDENTITY PANELS ====================
  // The highway/terrain panels sit beyond the shoulder, not across the
  // driving line. Reuse the single atlas and a few inexpensive static meshes.
  const identityGroup = new THREE.Group();
  identityGroup.name = 'regional_identity_panels';
  const panelBacking = track(new THREE.MeshStandardMaterial({
    color: 0x20252b, roughness: 0.92, metalness: 0.03,
  }));
  const panelPostGeo = track(new THREE.BoxGeometry(0.22, 3.1, 0.25));
  const panelGeos = new Map<string, THREE.BoxGeometry>();
  for (const spec of REGIONAL_ROADSIDE_SIGNS) {
    const road = roadById.get(spec.roadId);
    if (!road) continue;
    const artHeight = 3.8;
    const artWidth = artHeight * regionalAspect(spec.id);
    const width = artWidth + 0.38, height = artHeight + 0.38, depth = 0.22;
    const pose = findRegionalSignPlacement(road, spec.t, width, depth, colliders);
    if (!pose) continue;
    const panel = new THREE.Group();
    panel.name = `regional_panel_${spec.id}`;
    panel.position.set(pose.x, pose.groundY, pose.z);
    panel.rotation.y = pose.yaw;

    let geo = panelGeos.get(spec.id);
    if (!geo) { geo = track(new THREE.BoxGeometry(width, height, depth)); panelGeos.set(spec.id, geo); }
    const backing = new THREE.Mesh(geo, panelBacking);
    backing.position.y = 4.7;
    panel.add(backing);
    for (const x of [-width * 0.32, width * 0.32]) {
      const post = new THREE.Mesh(panelPostGeo, galvanizedMat);
      post.position.set(x, 1.55, 0);
      panel.add(post);
      const cos = Math.cos(pose.yaw), sin = Math.sin(pose.yaw);
      colliders.push(makeObbCollider(pose.x + x * cos, pose.z - x * sin, 0.28, 0.3, pose.yaw));
    }
    const front = regionalArt.mount(spec.id, artWidth, artHeight);
    front.position.set(0, backing.position.y, depth / 2 + 0.012);
    panel.add(front);
    const back = regionalArt.mount(spec.id, artWidth, artHeight);
    back.position.set(0, backing.position.y, -depth / 2 - 0.012);
    back.rotation.y = Math.PI;
    panel.add(back);
    identityGroup.add(panel);
  }
  worldGroup.add(identityGroup);
}
