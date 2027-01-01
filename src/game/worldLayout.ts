export interface Vec2 {
  x: number;
  z: number;
}

export type ZoneType = 'residential' | 'business' | 'historical' | 'industrial';

export interface ZoningDistrict {
  id: string;
  cityId: CityZone['id'];
  zone: ZoneType;
  polygon: Vec2[];
  density: number;
}

export interface CityBlock {
  id: string;
  cityId: CityZone['id'];
  zone: ZoneType;
  cx: number;
  cz: number;
  width: number;
  depth: number;
  yaw: number;
  density: number;
  corners: Vec2[];
}

export interface CityZone {
  id: 'aramar' | 'sao-jeronimo' | 'imaculada' | 'barra-mangues';
  name: string;
  subtitle: string;
  center: Vec2;
  radius: number;
  themeColor: string;
  description: string;
}

export interface RoadSegment {
  id: string;
  name: string;
  points: Vec2[];
  /** Dense sampled curve points shared identically by 3D ribbons, minimap, physics, and colliders */
  smoothPoints: Vec2[];
  width: number;
  closed: boolean;
  surface: 'asphalt' | 'highway' | 'cobble' | 'runway' | 'racetrack' | 'dirt';
  tier: 'highway' | 'primary' | 'secondary' | 'local' | 'runway' | 'racetrack' | 'dirt';
  isBridge?: boolean;
}

export interface RaceEvent {
  id: string;
  name: string;
  city: string;
  type: 'Circuito' | 'Ponto a Ponto' | 'Arrancada' | 'Off-Road';
  difficulty: 'Fácil' | 'Médio' | 'Difícil';
  laps: number;
  reward: number;
  description: string;
  checkpoints: Vec2[];
  /** Exact road-following centerline polyline computed by the road graph router */
  routePath: Vec2[];
  closed: boolean;
  startHeading: number;
  opponents: string[];
  mapPos: Vec2;
  topDownCamera?: boolean;
  gridStyle?: 'staggered' | 'side_by_side';
}

export interface RuralHomestead {
  id: string;
  x: number;
  z: number;
  yaw: number;
  style: 'cottage' | 'ranch' | 'cabin' | 'barn' | 'chapel';
  wallTint: number;
  hasSilo?: boolean;
  hasFence?: boolean;
}

export interface LandmarkPoint {
  id: string;
  name: string;
  kind: 'garage' | 'dealership' | 'gas' | 'airport' | 'racetrack' | 'church' | 'beach' | 'industrial';
  pos: Vec2;
  /** Optional building center when interactive marker (`pos`) sits externally in front of the structure */
  structurePos?: Vec2;
  heading: number;
}

export interface PhotoSpot {
  id: string;
  tag: string;
  name: string;
  region: string;
  description: string;
  pos: Vec2;
  camPos: [number, number, number];
  lookAt: [number, number, number];
  fov: number;
  filename: string;
}

export const PHOTO_SPOTS: PhotoSpot[] = [
  {
    id: 'aramar',
    tag: '01 · Metrópole Costeira',
    name: 'Mirante de Aramar · Orla & Centro',
    region: 'Aramar',
    description: 'Panorâmica real da orla, centro financeiro, avenidas e porto histórico de Aramar.',
    pos: { x: 255, z: 655 },
    camPos: [470, 56, 735],
    lookAt: [230, 8, 430],
    fov: 54,
    filename: 'costa-de-aramar-01-aramar-ingame.jpg',
  },
  {
    id: 'sao-jeronimo',
    tag: '02 · Cidade Histórica',
    name: 'Mirante da Igreja Matriz',
    region: 'São Jerônimo',
    description: 'Vista real dos sobrados coloniais, ruas de pedra, Igreja Matriz e a serra oeste.',
    pos: { x: -585, z: 55 },
    camPos: [-455, 42, 195],
    lookAt: [-730, 6, -35],
    fov: 54,
    filename: 'costa-de-aramar-02-sao-jeronimo-ingame.jpg',
  },
  {
    id: 'imaculada',
    tag: '03 · Polo Industrial & Rio',
    name: 'Mirante de Imaculada Leste',
    region: 'Imaculada das Pedras',
    description: 'Enquadramento da expansão leste/sul de Imaculada, distrito industrial e margem do Rio Aramar.',
    pos: { x: 170, z: -390 },
    camPos: [255, 58, -145],
    lookAt: [-160, 8, -560],
    fov: 56,
    filename: 'costa-de-aramar-03-imaculada-ingame.jpg',
  },
  {
    id: 'barra-mangues',
    tag: '04 · Litoral Leste',
    name: 'Mirante da Praia do Sol',
    region: 'Barra dos Mangues',
    description: 'Panorâmica da Praia do Sol, porto leste e a reserva de manguezal de Barra dos Mangues.',
    pos: { x: 1150, z: -665 },
    camPos: [1315, 54, -825],
    lookAt: [890, 6, -490],
    fov: 54,
    filename: 'costa-de-aramar-04-barra-dos-mangues-ingame.jpg',
  },
  {
    id: 'autodromo',
    tag: '05 · Velocidade Máxima',
    name: 'Mirante do Autódromo & Aeroporto',
    region: 'Autódromo Costa de Aramar',
    description: 'Vista aérea da pista de alta velocidade, zebras, boxes, torre, arquibancadas e aeroporto ao lado.',
    pos: { x: -375, z: 528 },
    camPos: [-135, 62, 680],
    lookAt: [-545, 4, 480],
    fov: 56,
    filename: 'costa-de-aramar-05-autodromo-ingame.jpg',
  },
  {
    id: 'costa-sudoeste',
    tag: '06 · Praia & Serra Rural',
    name: 'Mirante da Costa Sudoeste',
    region: 'Costa Sudoeste',
    description: 'Vista da nova avenida beira-mar, dunas, coqueiros, ponte sobre a foz do rio e vila costeira.',
    pos: { x: -1055, z: 1075 },
    camPos: [-1445, 52, 1085],
    lookAt: [-880, 4, 965],
    fov: 56,
    filename: 'costa-de-aramar-06-costa-sudoeste-ingame.jpg',
  },
  {
    id: 'serra-oeste',
    tag: '07 · Zona Rural',
    name: 'Mirante da Serra Alta (Serra do Jerônimo)',
    region: 'Serra do Jerônimo',
    description: 'Estradas de terra na serra oeste junto à capelinha branca, celeiros, pastos e encostas verdes.',
    pos: { x: -1565, z: 10 },
    camPos: [-1695, 58, 125],
    lookAt: [-1440, 8, -95],
    fov: 56,
    filename: 'costa-de-aramar-07-serra-oeste-ingame.jpg',
  },
  {
    id: 'crista-norte',
    tag: '08 · Zona Rural',
    name: 'Mirante da Crista Norte da Serra do Jerônimo',
    region: 'Serra do Jerônimo',
    description: 'Vista alta da trilha de terra da crista norte, fazendas de montanha e a rodovia lá embaixo.',
    pos: { x: -970, z: -1015 },
    camPos: [-1235, 68, -1105],
    lookAt: [-740, 8, -860],
    fov: 56,
    filename: 'costa-de-aramar-08-crista-norte-ingame.jpg',
  },
  {
    id: 'sertao-norte',
    tag: '09 · Fazendas',
    name: 'Mirante do Sertão Norte',
    region: 'Sertão Norte',
    description: 'Panorâmica das lavouras, silos metálicos, celeiros e trilhas rurais atrás de Imaculada.',
    pos: { x: -120, z: -1035 },
    camPos: [-395, 48, -1125],
    lookAt: [45, 6, -935],
    fov: 56,
    filename: 'costa-de-aramar-09-sertao-norte-ingame.jpg',
  },
  {
    id: 'delta-norte',
    tag: '10 · Zona Rural',
    name: 'Mirante do Delta Norte',
    region: 'Delta & Fazendas',
    description: 'Enquadramento da ponte rural do delta norte, capela branca, rio e sítios arborizados.',
    pos: { x: 545, z: -975 },
    camPos: [765, 52, -1085],
    lookAt: [330, 6, -865],
    fov: 56,
    filename: 'costa-de-aramar-10-delta-norte-ingame.jpg',
  },
  {
    id: 'mangue-oeste',
    tag: '11 · Manguezal',
    name: 'Mirante do Mangue Oeste',
    region: 'Reserva de Mangue',
    description: 'Vista rural das trilhas do manguezal, canais e pontes ligando Barra dos Mangues a Aramar.',
    pos: { x: 520, z: -175 },
    camPos: [385, 46, -295],
    lookAt: [760, 4, -35],
    fov: 56,
    filename: 'costa-de-aramar-11-mangue-oeste-ingame.jpg',
  },
  {
    id: 'horto-aramar',
    tag: '12 · Bairro Residencial',
    name: 'Mirante de Aramar Sul',
    region: 'Aramar Sul',
    description: 'Bairros residenciais expandidos do sul de Aramar com avenidas arborizadas e acesso à nova Orla.',
    pos: { x: 80, z: 835 },
    camPos: [-110, 46, 945],
    lookAt: [215, 8, 665],
    fov: 56,
    filename: 'costa-de-aramar-12-horto-sul-ingame.jpg',
  },
];

// Calibrated 1:1 to the left 82.2% map panel of the 16:9 official reference map:
// Aspect = (16 * 0.822) / 9 = 1.461 -> 3300 / 2260 = 1.460
export const WORLD_BOUNDS = {
  minX: -1650,
  maxX: 1650,
  minZ: -1130,
  maxZ: 1130,
};

export function worldToMapUV(x: number, z: number): { u: number; v: number } {
  const u = (x - WORLD_BOUNDS.minX) / (WORLD_BOUNDS.maxX - WORLD_BOUNDS.minX);
  const v = (z - WORLD_BOUNDS.minZ) / (WORLD_BOUNDS.maxZ - WORLD_BOUNDS.minZ);
  return { u: Math.max(0.015, Math.min(0.985, u)), v: Math.max(0.015, Math.min(0.985, v)) };
}

function sampleCatmullRom2D(pts: Vec2[], closed: boolean, stepMeters = 14): Vec2[] {
  if (pts.length < 2) return pts.slice();
  if (pts.length === 2 && !closed) {
    const a = pts[0];
    const b = pts[1];
    const len = Math.hypot(b.x - a.x, b.z - a.z);
    const steps = Math.max(2, Math.ceil(len / stepMeters));
    const out: Vec2[] = [];
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      out.push({ x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t });
    }
    return out;
  }

  const n = pts.length;
  const segCount = closed ? n : n - 1;
  const out: Vec2[] = [];

  const getPt = (idx: number): Vec2 => {
    if (closed) return pts[((idx % n) + n) % n];
    if (idx < 0) return { x: pts[0].x * 2 - pts[1].x, z: pts[0].z * 2 - pts[1].z };
    if (idx >= n) return { x: pts[n - 1].x * 2 - pts[n - 2].x, z: pts[n - 1].z * 2 - pts[n - 2].z };
    return pts[idx];
  };

  const alpha = 0.4;
  for (let i = 0; i < segCount; i++) {
    const p0 = getPt(i - 1);
    const p1 = getPt(i);
    const p2 = getPt(i + 1);
    const p3 = getPt(i + 2);
    const segLen = Math.hypot(p2.x - p1.x, p2.z - p1.z);
    const steps = Math.max(3, Math.ceil(segLen / stepMeters));

    for (let s = 0; s < steps; s++) {
      const t = s / steps;
      const t2 = t * t;
      const t3 = t2 * t;
      const v0x = (p2.x - p0.x) * alpha;
      const v0z = (p2.z - p0.z) * alpha;
      const v1x = (p3.x - p1.x) * alpha;
      const v1z = (p3.z - p1.z) * alpha;

      const x =
        (2 * p1.x - 2 * p2.x + v0x + v1x) * t3 +
        (-3 * p1.x + 3 * p2.x - 2 * v0x - v1x) * t2 +
        v0x * t +
        p1.x;
      const z =
        (2 * p1.z - 2 * p2.z + v0z + v1z) * t3 +
        (-3 * p1.z + 3 * p2.z - 2 * v0z - v1z) * t2 +
        v0z * t +
        p1.z;
      out.push({ x, z });
    }
  }
  if (!closed) out.push({ ...pts[n - 1] });
  return out;
}

export function distToSegment(px: number, pz: number, ax: number, az: number, bx: number, bz: number): number {
  const vx = bx - ax;
  const vz = bz - az;
  const wx = px - ax;
  const wz = pz - az;
  const c1 = vx * wx + vz * wz;
  if (c1 <= 0) return Math.hypot(px - ax, pz - az);
  const c2 = vx * vx + vz * vz;
  if (c2 <= c1) return Math.hypot(px - bx, pz - bz);
  const b = c1 / c2;
  return Math.hypot(px - (ax + b * vx), pz - (az + b * vz));
}

export function pointInPoly(x: number, z: number, poly: Vec2[]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i].x;
    const zi = poly[i].z;
    const xj = poly[j].x;
    const zj = poly[j].z;
    const intersect = zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi + 1e-9) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

export const CITIES: CityZone[] = [
  {
    id: 'aramar',
    name: 'Aramar',
    subtitle: 'Centro Financeiro, Orla & Porto Histórico',
    center: { x: 250, z: 455 },
    radius: 470,
    themeColor: '#f59e0b',
    description: 'Centro vertical de negócios, bairros residenciais, porto histórico, aeroporto e concessionária.',
  },
  {
    id: 'sao-jeronimo',
    name: 'São Jerônimo',
    subtitle: 'Bairros Coloniais & Igreja Matriz',
    center: { x: -790, z: -20 },
    radius: 430,
    themeColor: '#d97706',
    description: 'Ruas de paralelepípedo, casarios, sobrados coloniais, Igreja Matriz e oficina.',
  },
  {
    id: 'imaculada',
    name: 'Imaculada das Pedras',
    subtitle: 'Distrito Industrial, Leste & Orla do Rio',
    center: { x: -290, z: -555 },
    radius: 480,
    themeColor: '#a855f7',
    description: 'Fábricas pesadas ao norte, galpões, centro comercial expandido a leste, orla do Rio Aramar e conjunto residencial.',
  },
  {
    id: 'barra-mangues',
    name: 'Barra dos Mangues',
    subtitle: 'Cidade Costeira, Marina & Porto',
    center: { x: 930, z: -505 },
    radius: 380,
    themeColor: '#10b981',
    description: 'Praia do Sol, marina comercial, porto histórico e travessia sobre a Reserva de Mangue.',
  },
];

// ==================== ZONING POLYGONS (ALIGNED 1:1 TO REFERENCE MAP) ====================
export const ZONING_DISTRICTS: ZoningDistrict[] = [
  // ---- SÃO JERÔNIMO (West, u: 0.12..0.40, v: 0.36..0.68) ----
  {
    id: 'sj-residencial',
    cityId: 'sao-jeronimo',
    zone: 'residential',
    density: 0.78,
    polygon: [
      { x: -1255, z: -290 },
      { x: -760, z: -290 },
      { x: -760, z: 220 },
      { x: -1255, z: 220 },
    ],
  },
  {
    id: 'sj-historico',
    cityId: 'sao-jeronimo',
    zone: 'historical',
    density: 0.88,
    polygon: [
      { x: -760, z: -290 },
      { x: -410, z: -290 },
      { x: -410, z: 220 },
      { x: -760, z: 220 },
    ],
  },

  // ---- IMACULADA DAS PEDRAS (North-Center, u: 0.25..0.55, v: 0.14..0.38) ----
  {
    id: 'imaculada-industrial',
    cityId: 'imaculada',
    zone: 'industrial',
    density: 0.85,
    polygon: [
      { x: -800, z: -885 },
      { x: 100, z: -885 },
      { x: 100, z: -690 },
      { x: -800, z: -690 },
    ],
  },
  {
    id: 'imaculada-residencial',
    cityId: 'imaculada',
    zone: 'residential',
    density: 0.82,
    polygon: [
      { x: -800, z: -690 },
      { x: -420, z: -690 },
      { x: -420, z: -340 },
      { x: -800, z: -340 },
    ],
  },
  {
    id: 'imaculada-negocios',
    cityId: 'imaculada',
    zone: 'business',
    density: 0.78,
    polygon: [
      { x: -420, z: -690 },
      { x: 100, z: -690 },
      { x: 100, z: -480 },
      { x: -420, z: -480 },
    ],
  },
  {
    id: 'imaculada-historico',
    cityId: 'imaculada',
    zone: 'historical',
    density: 0.78,
    polygon: [
      { x: -420, z: -480 },
      { x: 100, z: -480 },
      { x: 100, z: -340 },
      { x: -420, z: -340 },
    ],
  },
  {
    id: 'imaculada-leste-negocios',
    cityId: 'imaculada',
    zone: 'business',
    density: 0.82,
    polygon: [
      { x: 100, z: -690 },
      { x: 190, z: -690 },
      { x: 190, z: -480 },
      { x: 100, z: -480 },
    ],
  },
  {
    id: 'imaculada-leste-historico',
    cityId: 'imaculada',
    zone: 'historical',
    density: 0.82,
    polygon: [
      { x: 100, z: -480 },
      { x: 205, z: -480 },
      { x: 205, z: -265 },
      { x: 100, z: -265 },
    ],
  },
  {
    id: 'imaculada-sul-residencial',
    cityId: 'imaculada',
    zone: 'residential',
    density: 0.84,
    polygon: [
      { x: -250, z: -340 },
      { x: 100, z: -340 },
      { x: 100, z: -160 },
      { x: -250, z: -160 },
    ],
  },

  // ---- BARRA DOS MANGUES (NE Coast, u: 0.65..0.90, v: 0.14..0.44) ----
  {
    id: 'barra-residencial',
    cityId: 'barra-mangues',
    zone: 'residential',
    density: 0.82,
    polygon: [
      { x: 540, z: -760 },
      { x: 960, z: -760 },
      { x: 960, z: -605 },
      { x: 540, z: -605 },
    ],
  },
  {
    id: 'barra-negocios',
    cityId: 'barra-mangues',
    zone: 'business',
    density: 0.78,
    polygon: [
      { x: 540, z: -605 },
      { x: 960, z: -605 },
      { x: 960, z: -260 },
      { x: 540, z: -260 },
    ],
  },
  {
    id: 'barra-historico',
    cityId: 'barra-mangues',
    zone: 'historical',
    density: 0.84,
    polygon: [
      { x: 960, z: -605 },
      { x: 1325, z: -605 },
      { x: 1325, z: -260 },
      { x: 960, z: -260 },
    ],
  },

  // ---- ARAMAR (South-Center, u: 0.41..0.77, v: 0.55..0.86) ----
  {
    id: 'aramar-norte-residencial',
    cityId: 'aramar',
    zone: 'residential',
    density: 0.82,
    polygon: [
      { x: -175, z: 205 },
      { x: 465, z: 205 },
      { x: 465, z: 345 },
      { x: -175, z: 345 },
    ],
  },
  {
    id: 'aramar-oeste-residencial',
    cityId: 'aramar',
    zone: 'residential',
    density: 0.85,
    polygon: [
      { x: -175, z: 345 },
      { x: 25, z: 345 },
      { x: 25, z: 705 },
      { x: -175, z: 705 },
    ],
  },
  {
    id: 'aramar-centro-negocios',
    cityId: 'aramar',
    zone: 'business',
    density: 0.94,
    polygon: [
      { x: 25, z: 345 },
      { x: 465, z: 345 },
      { x: 465, z: 605 },
      { x: 25, z: 605 },
    ],
  },
  {
    id: 'aramar-sul-residencial',
    cityId: 'aramar',
    zone: 'residential',
    density: 0.82,
    polygon: [
      { x: 25, z: 605 },
      { x: 465, z: 605 },
      { x: 465, z: 705 },
      { x: 25, z: 705 },
    ],
  },
  {
    id: 'aramar-industrial-ne',
    cityId: 'aramar',
    zone: 'industrial',
    density: 0.8,
    polygon: [
      { x: 465, z: 205 },
      { x: 675, z: 205 },
      { x: 675, z: 450 },
      { x: 465, z: 450 },
    ],
  },
  {
    id: 'aramar-historico-porto',
    cityId: 'aramar',
    zone: 'historical',
    density: 0.88,
    polygon: [
      { x: 465, z: 450 },
      { x: 675, z: 450 },
      { x: 675, z: 705 },
      { x: 465, z: 705 },
    ],
  },
  {
    id: 'aramar-aeroporto-industrial',
    cityId: 'aramar',
    zone: 'industrial',
    density: 0.65,
    polygon: [
      { x: -640, z: 645 },
      { x: -185, z: 765 },
      { x: -215, z: 895 },
      { x: -670, z: 775 },
    ],
  },
  {
    id: 'aramar-sul-expansao-residencial',
    cityId: 'aramar',
    zone: 'residential',
    density: 0.86,
    polygon: [
      { x: -125, z: 655 },
      { x: 525, z: 655 },
      { x: 525, z: 555 },
      { x: 615, z: 555 },
      { x: 535, z: 655 },
      { x: 405, z: 775 },
      { x: 130, z: 910 },
      { x: -245, z: 938 },
      { x: -375, z: 905 },
      { x: -375, z: 855 },
      { x: -125, z: 825 },
    ],
  },
  {
    id: 'aramar-orla-leste-negocios',
    cityId: 'aramar',
    zone: 'business',
    density: 0.8,
    polygon: [
      { x: 620, z: 205 },
      { x: 735, z: 205 },
      { x: 895, z: 244 },
      { x: 895, z: 365 },
      { x: 620, z: 365 },
    ],
  },
  {
    id: 'aramar-orla-leste-residencial',
    cityId: 'aramar',
    zone: 'residential',
    density: 0.82,
    polygon: [
      { x: 620, z: 365 },
      { x: 895, z: 365 },
      { x: 895, z: 432 },
      { x: 855, z: 462 },
      { x: 774, z: 478 },
      { x: 620, z: 478 },
    ],
  },
  {
    id: 'aramar-orla-se-negocios',
    cityId: 'aramar',
    zone: 'business',
    density: 0.8,
    polygon: [
      { x: 545, z: 660 },
      { x: 645, z: 545 },
      { x: 774, z: 478 },
      { x: 855, z: 462 },
      { x: 808, z: 545 },
      { x: 752, z: 635 },
      { x: 682, z: 722 },
      { x: 642, z: 740 },
      { x: 545, z: 680 },
    ],
  },
  {
    id: 'aramar-orla-sul-negocios',
    cityId: 'aramar',
    zone: 'business',
    density: 0.78,
    polygon: [
      { x: -245, z: 950 },
      { x: 51, z: 930 },
      { x: 385, z: 785 },
      { x: 545, z: 660 },
      { x: 642, z: 660 },
      { x: 642, z: 984 },
      { x: -245, z: 984 },
    ],
  },
  {
    id: 'aramar-orla-rio-norte',
    cityId: 'aramar',
    zone: 'business',
    density: 0.8,
    polygon: [
      { x: -120, z: 250 },
      { x: -95, z: 184 },
      { x: -20, z: 146 },
      { x: 75, z: 124 },
      { x: 185, z: 112 },
      { x: 310, z: 122 },
      { x: 430, z: 152 },
      { x: 545, z: 186 },
      { x: 620, z: 210 },
      { x: 620, z: 250 },
    ],
  },
];

// Precomputed AABBs for ultra-fast getZoneAt() lookups (exact rectangle fast-path for orthogonal districts)
const ZONE_BOUNDS = ZONING_DISTRICTS.map((z) => {
  const xs = z.polygon.map((p) => p.x);
  const zs = z.polygon.map((p) => p.z);
  const isRect =
    z.polygon.length === 4 &&
    z.polygon.every((p) => (p.x === Math.min(...xs) || p.x === Math.max(...xs)) && (p.z === Math.min(...zs) || p.z === Math.max(...zs)));
  return {
    district: z,
    minX: Math.min(...xs),
    maxX: Math.max(...xs),
    minZ: Math.min(...zs),
    maxZ: Math.max(...zs),
    isRect,
  };
});

export function getZoneAt(x: number, z: number): ZoningDistrict | null {
  for (let i = 0; i < ZONE_BOUNDS.length; i++) {
    const zb = ZONE_BOUNDS[i];
    if (x < zb.minX || x > zb.maxX || z < zb.minZ || z > zb.maxZ) continue;
    if (zb.isRect || pointInPoly(x, z, zb.district.polygon)) {
      return zb.district;
    }
  }
  return null;
}

/** A narrow urban fringe includes the roads running along district borders.
 * Exact zoning always wins; shared edges cannot toggle between districts. */
export function getUrbanDistrictAt(x: number, z: number, margin = 12): ZoningDistrict | null {
  const exact = getZoneAt(x, z);
  if (exact) return exact;
  let result: ZoningDistrict | null = null;
  let closest = margin;
  for (const zb of ZONE_BOUNDS) {
    if (x < zb.minX - margin || x > zb.maxX + margin || z < zb.minZ - margin || z > zb.maxZ + margin) continue;
    const poly = zb.district.polygon;
    for (let i = 0; i < poly.length; i++) {
      const a = poly[i], b = poly[(i + 1) % poly.length];
      const dist = distToSegment(x, z, a.x, a.z, b.x, b.z);
      if (dist < closest) { closest = dist; result = zb.district; }
    }
  }
  return result;
}

// ==================== WATER BODIES (RIO ARAMAR, MANGUEZAL & ATLANTIC OCEAN) ====================
const RIO_ARAMAR_MAIN: Vec2[] = [
  { x: -1520, z: 1020 },
  { x: -1150, z: 710 },
  { x: -790, z: 430 },
  { x: -370, z: 215 },
  { x: -60, z: 65 },
  { x: 255, z: 10 },
  { x: 590, z: 105 },
  { x: 930, z: 295 },
  { x: 1320, z: 495 },
];

const RIO_ARAMAR_NORTH_CHANNEL: Vec2[] = [
  { x: 255, z: 10 },
  { x: 355, z: -225 },
  { x: 270, z: -535 },
  { x: 255, z: -765 },
  { x: 390, z: -985 },
];

export function isWaterAt(x: number, z: number): boolean {
  // Central Mangrove Fort Island stays dry
  if (x > 98 && x < 322 && z > -214 && z < -56) {
    const dxIsl = (x - 210) / 108;
    const dzIsl = (z + 135) / 76;
    if (dxIsl * dxIsl + dzIsl * dzIsl < 1) return false;
  }

  // All city urban zones strictly dry
  if (getZoneAt(x, z)) return false;

  // Atlantic Ocean to the East & South-East (matching reference map shoreline)
  if (x > 1445 && z > -580) return true;
  if (x > 940 && z > 370) return true;
  if (x > 650 && z > -340) {
    const oceanEdge = 1410 - (z + 340) * 0.72;
    if (x > oceanEdge) return true;
  }
  if (z > 985 && x > -340) return true;

  // Reserva de Mangue bay between Aramar NE and Barra South
  if (x > 610 && x < 950 && z > -170 && z < 100) {
    const dxMangue = (x - 780) / 165;
    const dzMangue = (z + 35) / 130;
    if (dxMangue * dxMangue + dzMangue * dzMangue < 1) return true;
  }

  // Rio Aramar main estuary channel (fast AABB guard)
  if (z > -105 && z < 1130 && x > -1630 && x < 1430) {
    const chanWidth = x < -600 ? 54 : x < 180 ? 86 : 102;
    for (let i = 0; i < RIO_ARAMAR_MAIN.length - 1; i++) {
      const a = RIO_ARAMAR_MAIN[i];
      const b = RIO_ARAMAR_MAIN[i + 1];
      if (distToSegment(x, z, a.x, a.z, b.x, b.z) < chanWidth) return true;
    }
  }

  // Rio Aramar north channel (fast AABB guard)
  if (x > 180 && x < 465 && z > -1055 && z < 80) {
    for (let i = 0; i < RIO_ARAMAR_NORTH_CHANNEL.length - 1; i++) {
      const a = RIO_ARAMAR_NORTH_CHANNEL[i];
      const b = RIO_ARAMAR_NORTH_CHANNEL[i + 1];
      if (distToSegment(x, z, a.x, a.z, b.x, b.z) < 64) return true;
    }
  }

  return false;
}

// ==================== HIGHWAY LOOP & INTER-CITY BACKBONE ====================
export const HIGHWAY_LOOP: Vec2[] = [
  // East SE-200 crossing Rio Aramar mouth & Reserva de Mangue
  { x: 645, z: 545 },
  { x: 960, z: 375 },
  { x: 1125, z: 145 },
  { x: 1085, z: -120 },
  // Climbing past Barra dos Mangues waterfront
  { x: 895, z: -305 },
  { x: 645, z: -475 },
  { x: 405, z: -665 },
  // Crossing North Delta bridge into Imaculada Industrial
  { x: 120, z: -830 },
  { x: -215, z: -915 },
  { x: -535, z: -945 },
  { x: -820, z: -855 },
  // Descending West SE-200 along Serra do Jerônimo backdrop
  { x: -1025, z: -640 },
  { x: -1305, z: -355 },
  { x: -1440, z: -45 },
  { x: -1430, z: 220 },
  { x: -1290, z: 495 },
  // Crossing SW river mouth bridge past Aeroporto (SE-200)
  { x: -990, z: 685 },
  { x: -645, z: 865 },
  { x: -245, z: 950 },
  { x: 130, z: 915 },
  { x: 385, z: 795 },
  { x: 545, z: 660 },
];

type RawRoadDef = Omit<RoadSegment, 'smoothPoints'>;

const ARAMAR_X = [-120, -20, 80, 190, 300, 410, 520, 620, 735];
const ARAMAR_Z = [250, 355, 455, 555, 655, 745, 835];

const IMACULADA_X = [-740, -610, -480, -350, -220, -90, 40, 170];
const IMACULADA_Z = [-830, -715, -600, -485, -390, -285, -180];

const BARRA_X = [600, 715, 830, 945, 1060, 1175, 1275];
const BARRA_Z = [-710, -605, -500, -395, -305];

const SJ_X = [-1180, -1060, -940, -820, -700, -585, -470];
const SJ_Z = [-245, -145, -45, 55, 155];

const PRIMARY_ROADS: RawRoadDef[] = [
  {
    id: 'rodovia-circular',
    name: 'Rodovia Circular SE-200',
    points: HIGHWAY_LOOP,
    width: 22,
    closed: true,
    surface: 'highway',
    tier: 'highway',
  },

  // ---- INTER-CITY BRIDGES & CONNECTORS ----
  {
    id: 'ponte-aramar-jeronimo',
    name: 'Ponte Aramar — São Jerônimo',
    points: [
      { x: -120, z: 250 },
      { x: -295, z: 152 },
      { x: -470, z: 55 },
    ],
    width: 15,
    closed: false,
    surface: 'asphalt',
    tier: 'primary',
    isBridge: true,
  },
  {
    id: 'ponte-aramar-imaculada',
    name: 'Ponte Rio Aramar Central',
    points: [
      { x: 190, z: 250 },
      { x: 120, z: -30 },
      { x: 55, z: -110 },
      { x: 40, z: -180 },
    ],
    width: 16,
    closed: false,
    surface: 'asphalt',
    tier: 'primary',
    isBridge: true,
  },
  {
    id: 'ponte-aramar-barra',
    name: 'Ponte do Manguezal (Aramar — Barra)',
    points: [
      { x: 620, z: 250 },
      { x: 705, z: 50 },
      { x: 805, z: -135 },
      { x: 830, z: -305 },
    ],
    width: 15,
    closed: false,
    surface: 'asphalt',
    tier: 'primary',
    isBridge: true,
  },
  {
    id: 'estrada-sj-imaculada',
    name: 'Estrada São Jerônimo — Imaculada',
    points: [
      { x: -470, z: -245 },
      { x: -475, z: -315 },
      { x: -480, z: -390 },
    ],
    width: 14,
    closed: false,
    surface: 'asphalt',
    tier: 'primary',
  },
  {
    id: 'acesso-sj-se065',
    name: 'Acesso Oeste SE-065 (Serra)',
    points: [
      { x: -1440, z: -45 },
      { x: -1180, z: -45 },
    ],
    width: 13,
    closed: false,
    surface: 'asphalt',
    tier: 'secondary',
  },
  {
    id: 'acesso-sj-sul-se065',
    name: 'Subida Sul da Serra (SE-065)',
    points: [
      { x: -1430, z: 220 },
      { x: -1180, z: 155 },
    ],
    width: 13,
    closed: false,
    surface: 'asphalt',
    tier: 'secondary',
  },
  {
    id: 'acesso-aramar-sul-se200',
    name: 'Av. Sul SE-200',
    points: [
      { x: 190, z: 655 },
      { x: 190, z: 835 },
      { x: 164, z: 870 },
      { x: 130, z: 915 },
      { x: 130, z: 948 },
    ],
    width: 14,
    closed: false,
    surface: 'asphalt',
    tier: 'primary',
  },
  {
    id: 'rua-residencial-sul-aramar',
    name: 'Av. Residencial Aramar Sul',
    points: [
      { x: -345, z: 896 },
      { x: -245, z: 904 },
      { x: -120, z: 894 },
      { x: -20, z: 892 },
      { x: 130, z: 890 },
      { x: 164, z: 870 },
      { x: 190, z: 835 },
      { x: 282, z: 816 },
      { x: 355, z: 775 },
      { x: 410, z: 745 },
      { x: 468, z: 685 },
      { x: 520, z: 645 },
      { x: 520, z: 555 },
    ],
    width: 11.5,
    closed: false,
    surface: 'asphalt',
    tier: 'secondary',
  },
  {
    id: 'acesso-res-sul-se200',
    name: 'Ligação Aramar Sul — SE-200',
    points: [
      { x: -245, z: 904 },
      { x: -245, z: 950 },
    ],
    width: 12,
    closed: false,
    surface: 'asphalt',
    tier: 'secondary',
  },
  {
    id: 'rua-res-sul-ligacao-oeste',
    name: 'Travessa Residencial Oeste',
    points: [
      { x: -20, z: 835 },
      { x: -20, z: 892 },
    ],
    width: 10.5,
    closed: false,
    surface: 'asphalt',
    tier: 'local',
  },
  {
    id: 'rua-res-sul-centro',
    name: 'Rua Residencial Sul Central',
    points: [
      { x: 80, z: 835 },
      { x: 80, z: 891 },
    ],
    width: 10,
    closed: false,
    surface: 'asphalt',
    tier: 'local',
  },
  {
    id: 'rua-res-sul-leste',
    name: 'Travessa Sul Leste',
    points: [
      { x: 300, z: 745 },
      { x: 300, z: 808 },
    ],
    width: 10.5,
    closed: false,
    surface: 'asphalt',
    tier: 'local',
  },
  // ---- ORLA DO RIO (BEIRA-RIO NORTE DE ARAMAR) ----
  {
    id: 'av-orla-norte',
    name: 'Av. Beira-Rio Norte — Orla do Rio',
    points: [
      { x: -120, z: 250 },
      { x: -65, z: 204 },
      { x: 0, z: 174 },
      { x: 80, z: 156 },
      { x: 170, z: 150 },
      { x: 300, z: 154 },
      { x: 410, z: 180 },
      { x: 520, z: 214 },
      { x: 620, z: 250 },
    ],
    width: 14,
    closed: false,
    surface: 'asphalt',
    tier: 'primary',
  },
  {
    id: 'rua-orla-norte-oeste',
    name: 'Travessa Beira-Rio Oeste',
    points: [
      { x: -20, z: 250 },
      { x: -20, z: 181 },
    ],
    width: 11,
    closed: false,
    surface: 'asphalt',
    tier: 'secondary',
  },
  {
    id: 'rua-orla-norte-lino',
    name: 'Alameda do Rio Central',
    points: [
      { x: 80, z: 250 },
      { x: 80, z: 156 },
    ],
    width: 11,
    closed: false,
    surface: 'asphalt',
    tier: 'secondary',
  },
  {
    id: 'rua-orla-norte-leste',
    name: 'Alameda Beira-Rio Leste',
    points: [
      { x: 300, z: 250 },
      { x: 300, z: 154 },
    ],
    width: 11,
    closed: false,
    surface: 'asphalt',
    tier: 'secondary',
  },
  {
    id: 'rua-orla-norte-mirante',
    name: 'Rua Mirante do Rio',
    points: [
      { x: 410, z: 250 },
      { x: 410, z: 180 },
    ],
    width: 11,
    closed: false,
    surface: 'asphalt',
    tier: 'secondary',
  },
  {
    id: 'rua-orla-norte-porto',
    name: 'Travessa Porto Norte',
    points: [
      { x: 520, z: 250 },
      { x: 520, z: 214 },
    ],
    width: 10.5,
    closed: false,
    surface: 'asphalt',
    tier: 'local',
  },
  // ---- ORLA DE ARAMAR (LESTE, BAÍA SE & SUL COSTEIRA — MALHA CONTÍNUA BEIRA-MAR) ----
  {
    id: 'orla-leste-avenida',
    name: 'Av. Beira-Mar da Orla Leste',
    points: [
      { x: 735, z: 250 },
      { x: 845, z: 250 },
      { x: 845, z: 355 },
      { x: 836, z: 432 },
      { x: 774, z: 478 },
    ],
    width: 14,
    closed: false,
    surface: 'asphalt',
    tier: 'primary',
  },
  {
    id: 'orla-leste-ligacao-centro',
    name: 'Alameda da Orla Leste',
    points: [
      { x: 735, z: 355 },
      { x: 845, z: 355 },
    ],
    width: 11,
    closed: false,
    surface: 'asphalt',
    tier: 'secondary',
  },
  {
    id: 'orla-leste-ligacao-sul',
    name: 'Rua da Praia Leste',
    points: [
      { x: 620, z: 455 },
      { x: 735, z: 455 },
      { x: 828, z: 438 },
    ],
    width: 11,
    closed: false,
    surface: 'asphalt',
    tier: 'secondary',
  },
  {
    id: 'av-orla-se',
    name: 'Av. Beira-Mar Sudeste — Orla de Aramar',
    points: [
      { x: 610, z: 740 },
      { x: 678, z: 652 },
      { x: 742, z: 564 },
      { x: 774, z: 478 },
    ],
    width: 14,
    closed: false,
    surface: 'asphalt',
    tier: 'primary',
  },
  {
    id: 'rua-orla-se-sul',
    name: 'Alameda da Baía SE',
    points: [
      { x: 545, z: 660 },
      { x: 678, z: 652 },
    ],
    width: 11.5,
    closed: false,
    surface: 'asphalt',
    tier: 'secondary',
  },
  {
    id: 'rua-orla-se-norte',
    name: 'Travessa Beira-Mar SE',
    points: [
      { x: 645, z: 545 },
      { x: 742, z: 564 },
    ],
    width: 11.5,
    closed: false,
    surface: 'asphalt',
    tier: 'secondary',
  },
  {
    id: 'av-orla-sul',
    name: 'Av. Atlântica — Orla de Aramar',
    points: [
      { x: 51, z: 930 },
      { x: 130, z: 948 },
      { x: 385, z: 948 },
      { x: 500, z: 948 },
      { x: 610, z: 948 },
      { x: 610, z: 838 },
      { x: 610, z: 740 },
    ],
    width: 14,
    closed: false,
    surface: 'asphalt',
    tier: 'primary',
  },
  {
    id: 'acesso-orla-se200-sul',
    name: 'Avenida da Orla Sul',
    points: [
      { x: 385, z: 795 },
      { x: 385, z: 838 },
      { x: 385, z: 948 },
    ],
    width: 13,
    closed: false,
    surface: 'asphalt',
    tier: 'secondary',
  },
  {
    id: 'rua-orla-sul-central',
    name: 'Rua dos Coqueiros (Orla)',
    points: [
      { x: 500, z: 740 },
      { x: 500, z: 838 },
      { x: 500, z: 948 },
    ],
    width: 12,
    closed: false,
    surface: 'asphalt',
    tier: 'secondary',
  },
  {
    id: 'av-orla-sul-interna',
    name: 'Alameda Brisa do Mar (Orla)',
    points: [
      { x: 385, z: 838 },
      { x: 500, z: 838 },
      { x: 610, z: 838 },
    ],
    width: 12,
    closed: false,
    surface: 'asphalt',
    tier: 'secondary',
  },
  {
    id: 'rua-orla-sul-norte',
    name: 'Travessa da Marina (Orla)',
    points: [
      { x: 500, z: 740 },
      { x: 610, z: 740 },
    ],
    width: 12,
    closed: false,
    surface: 'asphalt',
    tier: 'secondary',
  },
  {
    id: 'acesso-orla-porto-marina',
    name: 'Acesso Marina da Orla',
    points: [
      { x: 545, z: 660 },
      { x: 610, z: 740 },
    ],
    width: 12.5,
    closed: false,
    surface: 'asphalt',
    tier: 'secondary',
  },
  {
    id: 'rua-orla-sul-oeste',
    name: 'Av. das Dunas — Orla Sul',
    points: [
      { x: 260, z: 864 },
      { x: 260, z: 948 },
    ],
    width: 12,
    closed: false,
    surface: 'asphalt',
    tier: 'secondary',
  },
  {
    id: 'rua-orla-sul-brisa',
    name: 'Rua Brisa Costeira (Orla Sul)',
    points: [
      { x: 195, z: 896 },
      { x: 260, z: 896 },
      { x: 385, z: 896 },
    ],
    width: 11,
    closed: false,
    surface: 'asphalt',
    tier: 'local',
  },
  {
    id: 'acesso-aramar-leste-se100',
    name: 'Ligação Porto SE-200',
    points: [
      { x: 620, z: 555 },
      { x: 645, z: 545 },
    ],
    width: 14,
    closed: false,
    surface: 'asphalt',
    tier: 'primary',
  },
  {
    id: 'acesso-imaculada-norte',
    name: 'Acesso Industrial Norte SE-200',
    points: [
      { x: 40, z: -830 },
      { x: 120, z: -830 },
    ],
    width: 15,
    closed: false,
    surface: 'asphalt',
    tier: 'primary',
  },
  {
    id: 'acesso-imaculada-oeste',
    name: 'Acesso Industrial Oeste SE-200',
    points: [
      { x: -740, z: -830 },
      { x: -820, z: -855 },
    ],
    width: 15,
    closed: false,
    surface: 'asphalt',
    tier: 'primary',
  },
  {
    id: 'acesso-barra-oeste',
    name: 'Acesso Oeste Barra SE-200',
    points: [
      { x: 405, z: -665 },
      { x: 600, z: -605 },
    ],
    width: 15,
    closed: false,
    surface: 'asphalt',
    tier: 'primary',
  },
  {
    id: 'acesso-barra-leste',
    name: 'Av. Praia do Sol',
    points: [
      { x: 945, z: -710 },
      { x: 1150, z: -665 },
      { x: 1275, z: -605 },
      { x: 1275, z: -500 },
    ],
    width: 14,
    closed: false,
    surface: 'asphalt',
    tier: 'primary',
  },
  {
    id: 'acesso-barra-sul',
    name: 'Ligação Ponte Manguezal',
    points: [
      { x: 895, z: -305 },
      { x: 830, z: -305 },
    ],
    width: 15,
    closed: false,
    surface: 'asphalt',
    tier: 'primary',
  },
  {
    id: 'acesso-barra-centro',
    name: 'Av. Central da Barra (Sul)',
    points: [
      { x: 830, z: -305 },
      { x: 830, z: -395 },
    ],
    width: 14,
    closed: false,
    surface: 'asphalt',
    tier: 'primary',
  },
  {
    id: 'acesso-barra-porto-leste',
    name: 'Av. Cais da Barra',
    points: [
      { x: 895, z: -305 },
      { x: 945, z: -305 },
    ],
    width: 14,
    closed: false,
    surface: 'asphalt',
    tier: 'primary',
  },
  {
    id: 'terminal-barra',
    name: 'Acesso ao Terminal Portuário da Barra',
    points: [
      { x: 1245, z: -245 },
      { x: 1265, z: -224 },
      { x: 1300, z: -224 },
    ],
    width: 10,
    closed: false,
    surface: 'asphalt',
    tier: 'primary',
  },
  // Reconnect isolated SW block (bm-blk-0-3) across SE-200 to the rest of Barra dos Mangues
  {
    id: 'acesso-barra-ligacao-bm3',
    name: 'Ligação Oeste BM-3',
    points: [
      { x: 715, z: -395 },
      { x: 830, z: -395 },
    ],
    width: 12,
    closed: false,
    surface: 'asphalt',
    tier: 'secondary',
  },
  {
    id: 'acesso-barra-ligacao-bm4',
    name: 'Ligação Sul BM-4 (Ponte)',
    points: [
      { x: 715, z: -305 },
      { x: 830, z: -305 },
    ],
    width: 14,
    closed: false,
    surface: 'asphalt',
    tier: 'primary',
  },
  {
    id: 'acesso-barra-ligacao-v0',
    name: 'Continuação Av. Oeste (Barra)',
    points: [
      { x: 600, z: -605 },
      { x: 600, z: -395 },
    ],
    width: 14,
    closed: false,
    surface: 'asphalt',
    tier: 'primary',
  },
  {
    id: 'acesso-barra-ligacao-v1',
    name: 'Continuação Travessa BM-1',
    points: [
      { x: 715, z: -500 },
      { x: 715, z: -395 },
    ],
    width: 11,
    closed: false,
    surface: 'asphalt',
    tier: 'secondary',
  },
  {
    id: 'acesso-aeroporto',
    name: 'Av. do Aeroporto',
    points: [
      { x: -120, z: 555 },
      { x: -345, z: 620 },
      { x: -575, z: 700 },
      { x: -645, z: 865 },
    ],
    width: 14,
    closed: false,
    surface: 'asphalt',
    tier: 'secondary',
  },
  {
    id: 'pista-aeroporto',
    name: 'Pista do Aeroporto de Aramar',
    points: [
      { x: -560, z: 700 },
      { x: -125, z: 830 },
    ],
    width: 24,
    closed: false,
    surface: 'runway',
    tier: 'runway',
  },
  // ==================== ORLA & PONTE DA COSTA SUDOESTE ====================
  {
    id: 'estrada-orla-sudoeste',
    name: 'Av. Beira-Mar da Costa Sudoeste',
    points: [
      { x: -945, z: 860 },
      { x: -1095, z: 935 },
      { x: -1225, z: 1015 },
      { x: -1055, z: 1075 },
      { x: -790, z: 1085 },
      { x: -510, z: 1075 },
      { x: -395, z: 1025 },
      { x: -375, z: 965 },
    ],
    width: 12.5,
    closed: false,
    surface: 'asphalt',
    tier: 'secondary',
  },
  {
    id: 'ponte-praia-sudoeste',
    name: 'Ponte da Praia Sudoeste',
    points: [
      { x: -1480, z: 650 },
      { x: -1360, z: 825 },
      { x: -1225, z: 1015 },
    ],
    width: 12.5,
    closed: false,
    surface: 'asphalt',
    tier: 'secondary',
    isBridge: true,
  },
  // ==================== AUTÓDROMO INTERNACIONAL COSTA DE ARAMAR (NW OF AIRPORT) ====================
  {
    id: 'acesso-autodromo',
    name: 'Alameda do Autódromo',
    points: [
      { x: -345, z: 620 },
      { x: -375, z: 568 },
      { x: -375, z: 528 },
    ],
    width: 14,
    closed: false,
    surface: 'asphalt',
    tier: 'secondary',
  },
  {
    id: 'autodromo-externo',
    name: 'Autódromo Costa de Aramar — Anel Principal',
    points: [
      { x: -790, z: 620 },
      { x: -640, z: 598 },
      { x: -495, z: 562 },
      { x: -375, z: 528 },
      { x: -245, z: 495 },
      { x: -200, z: 425 },
      { x: -205, z: 345 },
      { x: -290, z: 318 },
      { x: -380, z: 350 },
      { x: -480, z: 410 },
      { x: -600, z: 468 },
      { x: -725, z: 518 },
      { x: -835, z: 575 },
      { x: -850, z: 615 },
    ],
    width: 22,
    closed: true,
    surface: 'racetrack',
    tier: 'racetrack',
  },
  {
    id: 'autodromo-miolo-leste',
    name: 'Autódromo — Miolo Técnico Leste',
    points: [
      { x: -380, z: 350 },
      { x: -332, z: 398 },
      { x: -385, z: 440 },
      { x: -342, z: 482 },
      { x: -375, z: 528 },
    ],
    width: 17,
    closed: false,
    surface: 'racetrack',
    tier: 'racetrack',
  },
  {
    id: 'autodromo-chicane-leste',
    name: 'Autódromo — Chicane da Baía',
    points: [
      { x: -290, z: 318 },
      { x: -295, z: 390 },
      { x: -255, z: 445 },
      { x: -245, z: 495 },
    ],
    width: 17,
    closed: false,
    surface: 'racetrack',
    tier: 'racetrack',
  },
  {
    id: 'autodromo-atalho-oeste',
    name: 'Autódromo — Atalho Club Oeste',
    points: [
      { x: -600, z: 468 },
      { x: -572, z: 512 },
      { x: -518, z: 526 },
      { x: -495, z: 562 },
    ],
    width: 17,
    closed: false,
    surface: 'racetrack',
    tier: 'racetrack',
  },
];

// ==================== STRUCTURED CITY BLOCK & COLLATERAL STREET GENERATOR ====================
interface GridSpec {
  cityId: CityZone['id'];
  prefix: string;
  xLines: number[];
  zLines: number[];
  /** Indices of xLines that are primary avenues (wider) */
  primaryX: number[];
  /** Indices of zLines that are primary avenues (wider) */
  primaryZ: number[];
  /** Default road width for collateral/local streets */
  localWidth: number;
  primaryWidth: number;
  defaultSurface: 'asphalt' | 'cobble';
}

const CITY_GRIDS: GridSpec[] = [
  {
    cityId: 'aramar',
    prefix: 'ar',
    xLines: ARAMAR_X,
    zLines: ARAMAR_Z,
    primaryX: [0, 3, 7], // -120, 190, 620
    primaryZ: [0, 2, 4], // 250, 455, 655
    localWidth: 10,
    primaryWidth: 15,
    defaultSurface: 'asphalt',
  },
  {
    cityId: 'imaculada',
    prefix: 'im',
    xLines: IMACULADA_X,
    zLines: IMACULADA_Z,
    primaryX: [0, 2, 6, 7], // -740, -480, 40, 170
    primaryZ: [0, 2, 4, 6], // -830, -600, -390, -180
    localWidth: 10.5,
    primaryWidth: 15,
    defaultSurface: 'asphalt',
  },
  {
    cityId: 'barra-mangues',
    prefix: 'bm',
    xLines: BARRA_X,
    zLines: BARRA_Z,
    primaryX: [0, 2, 6], // 600, 830, 1275
    primaryZ: [0, 2, 4], // -710, -500, -305
    localWidth: 10,
    primaryWidth: 14,
    defaultSurface: 'asphalt',
  },
  {
    cityId: 'sao-jeronimo',
    prefix: 'sj',
    xLines: SJ_X,
    zLines: SJ_Z,
    primaryX: [0, 4, 6], // -1180, -700, -470
    primaryZ: [0, 2, 4], // -245, -45, 155
    localWidth: 9.5,
    primaryWidth: 12.5,
    defaultSurface: 'cobble',
  },
];

// Build exact street-bounded CityBlocks + emit EVERY primary & collateral grid street!
const generatedGridRoads: RawRoadDef[] = [];
export const CITY_BLOCKS: CityBlock[] = [];

const hwRoadPre = sampleCatmullRom2D(HIGHWAY_LOOP, true, 16);
const isBlockClearOfHighway = (minX: number, maxX: number, minZ: number, maxZ: number, margin: number): boolean => {
  const padMinX = minX - margin;
  const padMaxX = maxX + margin;
  const padMinZ = minZ - margin;
  const padMaxZ = maxZ + margin;
  for (let i = 0; i < hwRoadPre.length; i++) {
    const p = hwRoadPre[i];
    if (p.x >= padMinX && p.x <= padMaxX && p.z >= padMinZ && p.z <= padMaxZ) {
      return false;
    }
  }
  return true;
};

const APRON_UX = 435 / Math.hypot(435, 130);
const APRON_UZ = 130 / Math.hypot(435, 130);
export function isInsideAirportApron(x: number, z: number, pad = 10): boolean {
  const dx = x + 342;
  const dz = z - 765;
  const along = dx * APRON_UX + dz * APRON_UZ;
  const across = -dx * APRON_UZ + dz * APRON_UX;
  return Math.abs(along) < 295 + pad && across > -(74 + pad) && across < 72 + pad;
}

CITY_GRIDS.forEach((g) => {
  const cols = g.xLines.length - 1;
  const rows = g.zLines.length - 1;
  const activeBlock: boolean[][] = Array.from({ length: cols }, () => Array(rows).fill(false));

  // 1. Validate every candidate block cell (must be dry, inside a city zone, clear of highway across entire footprint)
  for (let ix = 0; ix < cols; ix++) {
    const x0 = g.xLines[ix];
    const x1 = g.xLines[ix + 1];
    const wLeft = (g.primaryX.includes(ix) ? g.primaryWidth : g.localWidth) * 0.5;
    const wRight = (g.primaryX.includes(ix + 1) ? g.primaryWidth : g.localWidth) * 0.5;
    const innerX0 = x0 + wLeft;
    const innerX1 = x1 - wRight;

    for (let iz = 0; iz < rows; iz++) {
      if (g.cityId === 'aramar' && ix === 6 && iz === 5) continue;
      const z0 = g.zLines[iz];
      const z1 = g.zLines[iz + 1];
      const wTop = (g.primaryZ.includes(iz) ? g.primaryWidth : g.localWidth) * 0.5;
      const wBot = (g.primaryZ.includes(iz + 1) ? g.primaryWidth : g.localWidth) * 0.5;
      const innerZ0 = z0 + wTop;
      const innerZ1 = z1 - wBot;

      const bw = innerX1 - innerX0;
      const bd = innerZ1 - innerZ0;
      if (bw < 32 || bd < 32) continue;

      const cx = (innerX0 + innerX1) * 0.5;
      const cz = (innerZ0 + innerZ1) * 0.5;

      // Ensure center is inside a zone for this city and clear of water/highway
      const zoneMatch = getZoneAt(cx, cz);
      if (!zoneMatch || zoneMatch.cityId !== g.cityId) continue;

      const corners: Vec2[] = [
        { x: innerX0, z: innerZ0 },
        { x: innerX1, z: innerZ0 },
        { x: innerX1, z: innerZ1 },
        { x: innerX0, z: innerZ1 },
      ];
      if (corners.some((c) => isWaterAt(c.x, c.z) || isInsideAirportApron(c.x, c.z, 8))) continue;
      if (isInsideAirportApron(cx, cz, 8)) continue;
      if (!isBlockClearOfHighway(innerX0, innerX1, innerZ0, innerZ1, 16)) continue;

      activeBlock[ix][iz] = true;
      CITY_BLOCKS.push({
        id: `${g.prefix}-blk-${ix}-${iz}`,
        cityId: g.cityId,
        zone: zoneMatch.zone,
        cx,
        cz,
        width: bw,
        depth: bd,
        yaw: 0,
        density: zoneMatch.density,
        corners,
      });
    }
  }

  // 2. Emit continuous horizontal streets (Z lines) & vertical streets (X lines) covering ALL active blocks
  for (let iz = 0; iz <= rows; iz++) {
    const z = g.zLines[iz];
    const isPrimary = g.primaryZ.includes(iz);
    const width = isPrimary ? g.primaryWidth : g.localWidth;
    let startIx = -1;
    for (let ix = 0; ix <= cols; ix++) {
      const hasAdj =
        ix < cols && ((iz > 0 && activeBlock[ix][iz - 1]) || (iz < rows && activeBlock[ix][iz]));
      if (hasAdj && startIx === -1) {
        startIx = ix;
      } else if (!hasAdj && startIx !== -1) {
        const pts: Vec2[] = [];
        for (let k = startIx; k <= ix; k++) {
          pts.push({ x: g.xLines[k], z });
        }
        const midX = (g.xLines[startIx] + g.xLines[ix]) * 0.5;
        const zm = getZoneAt(midX, z);
        const surf: 'asphalt' | 'cobble' =
          g.cityId === 'sao-jeronimo' && zm?.zone === 'historical'
            ? 'cobble'
            : g.cityId === 'sao-jeronimo' && isPrimary && startIx >= 3
            ? 'cobble'
            : zm?.zone === 'historical' && !isPrimary
            ? 'cobble'
            : g.defaultSurface === 'cobble' && zm?.zone !== 'residential'
            ? 'cobble'
            : 'asphalt';
        generatedGridRoads.push({
          id: `${g.prefix}-h-${iz}-${startIx}`,
          name: isPrimary ? `Avenida ${g.prefix.toUpperCase()}-${iz}` : `Rua Colateral ${g.prefix.toUpperCase()}-${iz}`,
          points: pts,
          width,
          closed: false,
          surface: surf,
          tier: isPrimary ? 'primary' : 'local',
        });
        startIx = -1;
      }
    }
  }

  for (let ix = 0; ix <= cols; ix++) {
    const x = g.xLines[ix];
    const isPrimary = g.primaryX.includes(ix);
    const width = isPrimary ? g.primaryWidth : g.localWidth;
    let startIz = -1;
    for (let iz = 0; iz <= rows; iz++) {
      const hasAdj =
        iz < rows && ((ix > 0 && activeBlock[ix - 1][iz]) || (ix < cols && activeBlock[ix][iz]));
      if (hasAdj && startIz === -1) {
        startIz = iz;
      } else if (!hasAdj && startIz !== -1) {
        const pts: Vec2[] = [];
        for (let k = startIz; k <= iz; k++) {
          pts.push({ x, z: g.zLines[k] });
        }
        const midZ = (g.zLines[startIz] + g.zLines[iz]) * 0.5;
        const zm = getZoneAt(x, midZ);
        const surf: 'asphalt' | 'cobble' =
          g.cityId === 'sao-jeronimo' && zm?.zone === 'historical'
            ? 'cobble'
            : zm?.zone === 'historical' && !isPrimary
            ? 'cobble'
            : g.defaultSurface === 'cobble' && zm?.zone !== 'residential'
            ? 'cobble'
            : 'asphalt';
        generatedGridRoads.push({
          id: `${g.prefix}-v-${ix}-${startIz}`,
          name: isPrimary ? `Avenida N-S ${g.prefix.toUpperCase()}-${ix}` : `Rua Travessa ${g.prefix.toUpperCase()}-${ix}`,
          points: pts,
          width,
          closed: false,
          surface: surf,
          tier: isPrimary ? 'primary' : 'local',
        });
        startIz = -1;
      }
    }
  }
});

// Pocket residential & waterfront blocks filling wedge corners cleanly clear of roads & SE-200
const POCKET_BLOCKS: Array<{
  id: string;
  cityId: CityZone['id'];
  zone: ZoneType;
  cx: number;
  cz: number;
  width: number;
  depth: number;
  density: number;
}> = [
  { id: 'ar-res-pocket-c1', cityId: 'aramar', zone: 'residential', cx: 30, cz: 863, width: 88, depth: 40, density: 0.85 },
  { id: 'ar-sul-com-c2', cityId: 'aramar', zone: 'business', cx: 117, cz: 862, width: 58, depth: 40, density: 0.82 },
  { id: 'ar-res-pocket-e1', cityId: 'aramar', zone: 'residential', cx: 239, cz: 780, width: 74, depth: 48, density: 0.84 },
  { id: 'ar-sul-res-e2', cityId: 'aramar', zone: 'residential', cx: 332, cz: 762, width: 46, depth: 24, density: 0.82 },
  { id: 'ar-sul-com-ne', cityId: 'aramar', zone: 'business', cx: 438, cz: 676, width: 46, depth: 30, density: 0.82 },
  { id: 'ar-res-pocket-ne1', cityId: 'aramar', zone: 'residential', cx: 551, cz: 583, width: 44, depth: 36, density: 0.84 },
  { id: 'ar-orla-sul-res-1', cityId: 'aramar', zone: 'residential', cx: 234, cz: 924, width: 38, depth: 30, density: 0.80 },
  { id: 'ar-orla-sul-res-2', cityId: 'aramar', zone: 'residential', cx: 322.5, cz: 921, width: 103, depth: 36, density: 0.82 },
  { id: 'ar-orla-sul-com-oeste', cityId: 'aramar', zone: 'business', cx: 349, cz: 874, width: 54, depth: 28, density: 0.80 },
  { id: 'ar-orla-sul-blk-1', cityId: 'aramar', zone: 'business', cx: 442.5, cz: 893, width: 98, depth: 94, density: 0.78 },
  { id: 'ar-orla-sul-blk-2', cityId: 'aramar', zone: 'business', cx: 555, cz: 893, width: 94, depth: 94, density: 0.78 },
  { id: 'ar-orla-sul-blk-3', cityId: 'aramar', zone: 'residential', cx: 555, cz: 789, width: 94, depth: 82, density: 0.80 },
  { id: 'ar-orla-sul-blk-4', cityId: 'aramar', zone: 'business', cx: 466, cz: 812, width: 52, depth: 36, density: 0.78 },
  { id: 'ar-orla-leste-blk-1', cityId: 'aramar', zone: 'business', cx: 790, cz: 302.5, width: 96, depth: 91, density: 0.78 },
  { id: 'ar-orla-se-blk-1', cityId: 'aramar', zone: 'business', cx: 614, cz: 684, width: 28, depth: 22, density: 0.78 },
  { id: 'ar-orla-se-blk-2', cityId: 'aramar', zone: 'business', cx: 656, cz: 604, width: 52, depth: 40, density: 0.78 },
  { id: 'ar-orla-norte-blk-1', cityId: 'aramar', zone: 'residential', cx: 30, cz: 214, width: 80, depth: 50, density: 0.80 },
  { id: 'ar-orla-norte-blk-2', cityId: 'aramar', zone: 'business', cx: 121, cz: 202, width: 64, depth: 66, density: 0.80 },
  { id: 'ar-orla-norte-blk-3', cityId: 'aramar', zone: 'business', cx: 248, cz: 202, width: 88, depth: 66, density: 0.80 },
  { id: 'ar-orla-norte-blk-4', cityId: 'aramar', zone: 'residential', cx: 355, cz: 218, width: 92, depth: 44, density: 0.80 },
  { id: 'ar-orla-norte-blk-5', cityId: 'aramar', zone: 'business', cx: 452, cz: 228, width: 66, depth: 26, density: 0.78 },
];

POCKET_BLOCKS.forEach((pb) => {
  const hw = pb.width * 0.5;
  const hd = pb.depth * 0.5;
  CITY_BLOCKS.push({
    ...pb,
    yaw: 0,
    corners: [
      { x: pb.cx - hw, z: pb.cz - hd },
      { x: pb.cx + hw, z: pb.cz - hd },
      { x: pb.cx + hw, z: pb.cz + hd },
      { x: pb.cx - hw, z: pb.cz + hd },
    ],
  });
});

// ==================== FOREST DIRT ROADS ("ESTRADAS DE TERRA NA MATA") ====================
const DIRT_ROADS: RawRoadDef[] = [
  // ---- MATA DA SERRA OESTE (entre São Jerônimo, SE-065 e Imaculada) ----
  {
    id: 'estrada-terra-serra-norte',
    name: 'Estrada de Terra da Serra Oeste',
    points: [
      { x: -1180, z: -245 },
      { x: -1140, z: -405 },
      { x: -985, z: -490 },
      { x: -920, z: -610 },
      { x: -740, z: -600 },
    ],
    width: 8.5,
    closed: false,
    surface: 'dirt',
    tier: 'dirt',
  },
  {
    id: 'estrada-terra-serra-encosta',
    name: 'Trilha da Encosta (SE-065)',
    points: [
      { x: -1305, z: -355 },
      { x: -1140, z: -405 },
      { x: -1025, z: -640 },
    ],
    width: 8,
    closed: false,
    surface: 'dirt',
    tier: 'dirt',
  },
  {
    id: 'estrada-terra-serra-atalho',
    name: 'Caminho dos Sítios da Serra',
    points: [
      { x: -940, z: -245 },
      { x: -985, z: -365 },
      { x: -985, z: -490 },
    ],
    width: 7.5,
    closed: false,
    surface: 'dirt',
    tier: 'dirt',
  },

  // ---- BOSQUE DO RIO CENTRAL (entre São Jerônimo e Imaculada Sul) ----
  {
    id: 'estrada-terra-bosque-central',
    name: 'Estrada do Bosque Central',
    points: [
      { x: -470, z: -245 },
      { x: -355, z: -265 },
      { x: -220, z: -285 },
    ],
    width: 8.5,
    closed: false,
    surface: 'dirt',
    tier: 'dirt',
  },
  {
    id: 'estrada-terra-bosque-sitio',
    name: 'Atalho do Bosque das Palmeiras',
    points: [
      { x: -355, z: -265 },
      { x: -295, z: -340 },
      { x: -220, z: -390 },
    ],
    width: 7.5,
    closed: false,
    surface: 'dirt',
    tier: 'dirt',
  },

  // ---- MATA ATLÂNTICA NORTE (atrás de Barra dos Mangues e Praia do Sol) ----
  {
    id: 'estrada-terra-barra-norte',
    name: 'Estrada Rural da Mata Norte',
    points: [
      { x: 600, z: -710 },
      { x: 655, z: -835 },
      { x: 860, z: -915 },
      { x: 1110, z: -885 },
      { x: 1260, z: -750 },
      { x: 1150, z: -665 },
    ],
    width: 8.5,
    closed: false,
    surface: 'dirt',
    tier: 'dirt',
  },
  {
    id: 'estrada-terra-barra-delta',
    name: 'Trilha do Delta Norte',
    points: [
      { x: 405, z: -665 },
      { x: 520, z: -810 },
      { x: 655, z: -835 },
    ],
    width: 8,
    closed: false,
    surface: 'dirt',
    tier: 'dirt',
  },
  {
    id: 'estrada-terra-cabo-leste',
    name: 'Trilha do Cabo da Barra',
    points: [
      { x: 1085, z: -120 },
      { x: 1200, z: -140 },
      { x: 1100, z: -220 },
      { x: 945, z: -305 },
    ],
    width: 8,
    closed: false,
    surface: 'dirt',
    tier: 'dirt',
  },

  // ---- MATA DO SUDOESTE (entre São Jerônimo Sul, Várzea e Aeroporto) ----
  {
    id: 'estrada-terra-mata-sudoeste',
    name: 'Estrada da Mata Sudoeste',
    points: [
      { x: -1180, z: 155 },
      { x: -1160, z: 330 },
      { x: -1220, z: 430 },
      { x: -1290, z: 495 },
    ],
    width: 8.5,
    closed: false,
    surface: 'dirt',
    tier: 'dirt',
  },
  {
    id: 'estrada-terra-varzea-sul',
    name: 'Trilha da Várzea & Aeroporto',
    points: [
      { x: -990, z: 685 },
      { x: -920, z: 745 },
      { x: -860, z: 810 },
      { x: -760, z: 860 },
      { x: -645, z: 865 },
    ],
    width: 8,
    closed: false,
    surface: 'dirt',
    tier: 'dirt',
  },
  // ---- ZONA RURAL DO MORRO (SERRA OESTE & NOROESTE FORA DA SE-065) ----
  {
    id: 'estrada-terra-morro-sul',
    name: 'Estrada Rural do Pé da Serra (Sul)',
    points: [
      { x: -1430, z: 220 },
      { x: -1510, z: 365 },
      { x: -1400, z: 470 },
      { x: -1290, z: 495 },
    ],
    width: 8,
    closed: false,
    surface: 'dirt',
    tier: 'dirt',
  },
  {
    id: 'estrada-terra-morro-oeste',
    name: 'Estrada da Serra Alta (Serra do Jerônimo)',
    points: [
      { x: -1430, z: 220 },
      { x: -1545, z: 165 },
      { x: -1565, z: 10 },
      { x: -1555, z: -165 },
      { x: -1515, z: -315 },
      { x: -1305, z: -355 },
    ],
    width: 8.5,
    closed: false,
    surface: 'dirt',
    tier: 'dirt',
  },
  {
    id: 'estrada-terra-morro-acesso',
    name: 'Subida da Capelinha (SE-065)',
    points: [
      { x: -1440, z: -45 },
      { x: -1565, z: 10 },
    ],
    width: 7.5,
    closed: false,
    surface: 'dirt',
    tier: 'dirt',
  },
  {
    id: 'estrada-terra-morro-norte',
    name: 'Estrada Rural da Serra Noroeste',
    points: [
      { x: -1305, z: -355 },
      { x: -1395, z: -515 },
      { x: -1325, z: -670 },
      { x: -1190, z: -785 },
      { x: -1035, z: -895 },
      { x: -820, z: -855 },
    ],
    width: 8.5,
    closed: false,
    surface: 'dirt',
    tier: 'dirt',
  },
  {
    id: 'estrada-terra-crista-norte',
    name: 'Trilha da Crista da Serra Norte',
    points: [
      { x: -1190, z: -785 },
      { x: -1210, z: -960 },
      { x: -970, z: -1015 },
      { x: -660, z: -1035 },
      { x: -535, z: -945 },
    ],
    width: 8,
    closed: false,
    surface: 'dirt',
    tier: 'dirt',
  },
  // ---- SERTÃO NORTE & FAZENDAS ATRÁS DE IMACULADA ----
  {
    id: 'estrada-terra-sertao-norte',
    name: 'Estrada Rural do Sertão Norte',
    points: [
      { x: -535, z: -945 },
      { x: -340, z: -1035 },
      { x: -120, z: -1035 },
      { x: 85, z: -965 },
      { x: 120, z: -830 },
    ],
    width: 8.5,
    closed: false,
    surface: 'dirt',
    tier: 'dirt',
  },
  {
    id: 'estrada-terra-fazenda-norte',
    name: 'Atalho das Fazendas (Imaculada Norte)',
    points: [
      { x: -120, z: -1035 },
      { x: -215, z: -915 },
    ],
    width: 7.5,
    closed: false,
    surface: 'dirt',
    tier: 'dirt',
  },
  // ---- CAMPOS DO DELTA & MANGUE OESTE (BARRA NORTE/OESTE) ----
  {
    id: 'estrada-terra-delta-fazendas',
    name: 'Estrada das Fazendas do Delta',
    points: [
      { x: 520, z: -810 },
      { x: 545, z: -975 },
      { x: 760, z: -1010 },
      { x: 995, z: -985 },
      { x: 1110, z: -885 },
    ],
    width: 8.5,
    closed: false,
    surface: 'dirt',
    tier: 'dirt',
  },
  {
    id: 'estrada-terra-mangue-oeste',
    name: 'Estrada Rural do Mangue Oeste',
    points: [
      { x: 645, z: -475 },
      { x: 505, z: -420 },
      { x: 465, z: -265 },
      { x: 520, z: -175 },
      { x: 625, z: -245 },
      { x: 830, z: -305 },
    ],
    width: 8,
    closed: false,
    surface: 'dirt',
    tier: 'dirt',
  },
  // ---- VALE SUL DE SÃO JERÔNIMO & RIBEIRA DO BOSQUE CENTRAL ----
  {
    id: 'estrada-terra-vale-sj-sul',
    name: 'Estrada do Vale Sul (São Jerônimo)',
    points: [
      { x: -1180, z: 155 },
      { x: -1060, z: 275 },
      { x: -890, z: 320 },
      { x: -725, z: 265 },
      { x: -585, z: 155 },
    ],
    width: 8.5,
    closed: false,
    surface: 'dirt',
    tier: 'dirt',
  },
  {
    id: 'estrada-terra-ribeira-central',
    name: 'Trilha da Ribeira do Bosque',
    points: [
      { x: -470, z: -245 },
      { x: -375, z: -135 },
      { x: -255, z: -125 },
      { x: -220, z: -180 },
    ],
    width: 8,
    closed: false,
    surface: 'dirt',
    tier: 'dirt',
  },
  // ---- HORTO DE ARAMAR & VÁRZEA SUL DO AEROPORTO ----
  {
    id: 'estrada-terra-campos-sul',
    name: 'Estrada dos Campos da Várzea Sul',
    points: [
      { x: -990, z: 685 },
      { x: -945, z: 860 },
      { x: -760, z: 975 },
      { x: -485, z: 1005 },
      { x: -375, z: 965 },
      { x: -245, z: 950 },
    ],
    width: 8.5,
    closed: false,
    surface: 'dirt',
    tier: 'dirt',
  },
  // ---- CABO LESTE & EXTENSÃO DO MORRO SUL ----
  {
    id: 'estrada-terra-cabo-costao',
    name: 'Trilha do Costão da Barra',
    points: [
      { x: 1085, z: -120 },
      { x: 1175, z: -185 },
      { x: 1245, z: -245 },
      { x: 1275, z: -305 },
    ],
    width: 7.5,
    closed: false,
    surface: 'dirt',
    tier: 'dirt',
  },
  {
    id: 'estrada-terra-morro-sul-ext',
    name: 'Estrada Rural da Baixada da Serra',
    points: [
      { x: -1510, z: 365 },
      { x: -1585, z: 515 },
      { x: -1480, z: 650 },
      { x: -1290, z: 665 },
      { x: -1290, z: 495 },
    ],
    width: 8,
    closed: false,
    surface: 'dirt',
    tier: 'dirt',
  },
  // ---- LIGAÇÃO TRANS-RURAL NORTE (SERTÃO ↔ DELTA) E ORLA SUL DO HORTO ----
  {
    id: 'estrada-terra-ponte-delta-norte',
    name: 'Ponte Rural do Delta Norte',
    points: [
      { x: 85, z: -965 },
      { x: 245, z: -1025 },
      { x: 410, z: -1020 },
      { x: 545, z: -975 },
    ],
    width: 8.5,
    closed: false,
    surface: 'dirt',
    tier: 'dirt',
    isBridge: true,
  },
  // ---- DUNAS & PRAIA DA COSTA SUDOESTE ----
  {
    id: 'estrada-terra-dunas-sudoeste',
    name: 'Trilha das Dunas da Costa Sudoeste',
    points: [
      { x: -1225, z: 1015 },
      { x: -1365, z: 1068 },
      { x: -1160, z: 1096 },
      { x: -895, z: 1055 },
      { x: -760, z: 975 },
    ],
    width: 8,
    closed: false,
    surface: 'dirt',
    tier: 'dirt',
  },
];

// ==================== RURAL WOODLAND COTTAGES ("CASINHAS NA MATA & ZONA RURAL DO MORRO") ====================
export const RURAL_HOMESTEADS: RuralHomestead[] = [
  // Mata da Serra Oeste
  { id: 'casa-serra-1', x: -1115, z: -365, yaw: 1.9, style: 'cottage', wallTint: 0xf4efe6, hasFence: true },
  { id: 'casa-serra-2', x: -1180, z: -430, yaw: 0.4, style: 'ranch', wallTint: 0xe8c78b, hasFence: true },
  { id: 'casa-serra-3', x: -1028, z: -445, yaw: 2.4, style: 'cabin', wallTint: 0xa8764d },
  { id: 'casa-serra-4', x: -948, z: -522, yaw: -1.1, style: 'cottage', wallTint: 0xeed6c4 },
  { id: 'casa-serra-5', x: -955, z: -638, yaw: 0.2, style: 'ranch', wallTint: 0xcbd5c0, hasSilo: true },
  { id: 'casa-serra-6', x: -835, z: -632, yaw: 3.0, style: 'cottage', wallTint: 0xd4e2ea },
  { id: 'casa-serra-7', x: -1018, z: -360, yaw: 1.5, style: 'cabin', wallTint: 0xa8764d },
  { id: 'casa-serra-8', x: -1235, z: -335, yaw: 0.2, style: 'cottage', wallTint: 0xf4efe6 },

  // Bosque do Rio Central
  { id: 'casa-bosque-1', x: -348, z: -292, yaw: 0.1, style: 'cottage', wallTint: 0xf4efe6, hasFence: true },
  { id: 'casa-bosque-2', x: -335, z: -225, yaw: 3.05, style: 'ranch', wallTint: 0xe8c78b },
  { id: 'casa-bosque-3', x: -285, z: -155, yaw: 3.1, style: 'cabin', wallTint: 0xa8764d },
  { id: 'casa-bosque-4', x: -385, z: -172, yaw: 0.35, style: 'cottage', wallTint: 0xd4e2ea },
  { id: 'casa-bosque-5', x: -265, z: -315, yaw: 1.2, style: 'cottage', wallTint: 0xeed6c4 },

  // Mata Atlântica Norte (Barra Norte)
  { id: 'casa-barra-1', x: 500, z: -768, yaw: 2.3, style: 'cottage', wallTint: 0xf4efe6 },
  { id: 'casa-barra-2', x: 632, z: -870, yaw: 0.4, style: 'ranch', wallTint: 0xe8c78b, hasFence: true },
  { id: 'casa-barra-3', x: 755, z: -910, yaw: 2.75, style: 'cabin', wallTint: 0xa8764d },
  { id: 'casa-barra-4', x: 878, z: -880, yaw: -0.2, style: 'cottage', wallTint: 0xd4e2ea },
  { id: 'casa-barra-5', x: 1005, z: -925, yaw: 3.1, style: 'ranch', wallTint: 0xcbd5c0, hasSilo: true },
  { id: 'casa-barra-6', x: 1138, z: -905, yaw: 2.5, style: 'cottage', wallTint: 0xeed6c4 },
  { id: 'casa-barra-7', x: 1245, z: -815, yaw: -1.1, style: 'cabin', wallTint: 0xa8764d },
  { id: 'casa-barra-8', x: 1290, z: -725, yaw: -2.0, style: 'cottage', wallTint: 0xf4efe6 },

  // Cabo Leste da Barra
  { id: 'casa-cabo-1', x: 1225, z: -162, yaw: 0.6, style: 'cabin', wallTint: 0xa8764d },
  { id: 'casa-cabo-2', x: 1042, z: -228, yaw: 2.2, style: 'cottage', wallTint: 0xd4e2ea },

  // Mata do Sudoeste (Serra-Várzea-Aeroporto)
  { id: 'casa-sudoeste-1', x: -1135, z: 315, yaw: -1.4, style: 'cottage', wallTint: 0xe8c78b },
  { id: 'casa-sudoeste-2', x: -1240, z: 370, yaw: 1.1, style: 'ranch', wallTint: 0xf4efe6, hasFence: true },
  { id: 'casa-sudoeste-3', x: -1245, z: 425, yaw: 2.1, style: 'cabin', wallTint: 0xa8764d },
  { id: 'casa-sudoeste-4', x: -895, z: 835, yaw: -2.6, style: 'cottage', wallTint: 0xcbd5c0 },
  { id: 'casa-sudoeste-5', x: -770, z: 905, yaw: 2.8, style: 'cottage', wallTint: 0xeed6c4 },
  { id: 'casa-sudoeste-6', x: -755, z: 892, yaw: 3.1, style: 'ranch', wallTint: 0xd4e2ea },

  // Zona Rural do Morro (Serra Oeste & Noroeste) — Sítios, Celeiros & Capelinhas
  { id: 'casa-morro-1', x: -1542, z: 310, yaw: 1.35, style: 'ranch', wallTint: 0xe8c78b, hasFence: true },
  { id: 'celeiro-morro-1', x: -1465, z: 385, yaw: -0.4, style: 'barn', wallTint: 0x9e3f2d, hasSilo: true, hasFence: true },
  { id: 'casa-morro-2', x: -1580, z: 120, yaw: 1.65, style: 'cottage', wallTint: 0xf4efe6, hasFence: true },
  { id: 'capela-morro-oeste', x: -1598, z: -20, yaw: 1.55, style: 'chapel', wallTint: 0xf8fafc },
  { id: 'casa-morro-3', x: -1512, z: 65, yaw: -1.45, style: 'cabin', wallTint: 0xa8764d },
  { id: 'casa-morro-4', x: -1595, z: -150, yaw: 1.6, style: 'ranch', wallTint: 0xeed6c4, hasFence: true, hasSilo: true },
  { id: 'celeiro-morro-2', x: -1565, z: -240, yaw: 1.25, style: 'barn', wallTint: 0x8f3929, hasSilo: true },
  { id: 'casa-morro-5', x: -1480, z: -265, yaw: -1.8, style: 'cottage', wallTint: 0xcbd5c0 },
  { id: 'casa-morro-6', x: -1435, z: -485, yaw: 1.15, style: 'ranch', wallTint: 0xf4efe6, hasFence: true },
  { id: 'casa-morro-7', x: -1360, z: -555, yaw: -1.9, style: 'cabin', wallTint: 0xa8764d },
  { id: 'celeiro-morro-3', x: -1365, z: -690, yaw: 0.9, style: 'barn', wallTint: 0x9e3f2d, hasSilo: true, hasFence: true },
  { id: 'casa-morro-8', x: -1235, z: -700, yaw: -2.2, style: 'cottage', wallTint: 0xd4e2ea, hasFence: true },
  { id: 'casa-morro-9', x: -1155, z: -865, yaw: -0.6, style: 'ranch', wallTint: 0xe8c78b, hasFence: true },
  { id: 'capela-crista-norte', x: -1248, z: -935, yaw: 0.95, style: 'chapel', wallTint: 0xf8fafc },
  { id: 'casa-morro-10', x: -1025, z: -955, yaw: 2.9, style: 'cabin', wallTint: 0xa8764d },
  { id: 'celeiro-morro-4', x: -915, z: -1045, yaw: 0.1, style: 'barn', wallTint: 0x8f3929, hasSilo: true, hasFence: true },
  { id: 'casa-morro-11', x: -795, z: -990, yaw: -0.2, style: 'ranch', wallTint: 0xeed6c4, hasFence: true },
  { id: 'casa-morro-12', x: -645, z: -1072, yaw: 0.25, style: 'cottage', wallTint: 0xf4efe6, hasFence: true },

  // Sertão Norte & Fazendas de Imaculada
  { id: 'casa-sertao-1', x: -372, z: -1068, yaw: 0.1, style: 'ranch', wallTint: 0xe8c78b, hasFence: true },
  { id: 'celeiro-sertao-1', x: -245, z: -1078, yaw: -0.2, style: 'barn', wallTint: 0x9e3f2d, hasSilo: true, hasFence: true },
  { id: 'casa-sertao-2', x: -132, z: -972, yaw: 2.8, style: 'cottage', wallTint: 0xf4efe6, hasFence: true },
  { id: 'casa-sertao-3', x: -38, z: -1068, yaw: 0.3, style: 'ranch', wallTint: 0xcbd5c0, hasSilo: true },
  { id: 'celeiro-sertao-2', x: 110, z: -1012, yaw: -0.5, style: 'barn', wallTint: 0x8f3929, hasSilo: true, hasFence: true },
  { id: 'casa-sertao-4', x: 42, z: -932, yaw: 2.4, style: 'cabin', wallTint: 0xa8764d },

  // Campos do Delta & Mangue Oeste
  { id: 'casa-delta-1', x: 505, z: -948, yaw: 1.4, style: 'ranch', wallTint: 0xf4efe6, hasFence: true },
  { id: 'celeiro-delta-1', x: 642, z: -1042, yaw: 0.15, style: 'barn', wallTint: 0x9e3f2d, hasSilo: true, hasFence: true },
  { id: 'casa-delta-2', x: 795, z: -1052, yaw: -0.2, style: 'cottage', wallTint: 0xd4e2ea, hasFence: true },
  { id: 'casa-delta-3', x: 965, z: -1028, yaw: 0.4, style: 'ranch', wallTint: 0xeed6c4, hasSilo: true },
  { id: 'casa-mangue-1', x: 448, z: -388, yaw: 1.5, style: 'cabin', wallTint: 0xa8764d, hasFence: true },
  { id: 'casa-mangue-2', x: 432, z: -245, yaw: 1.2, style: 'cottage', wallTint: 0xf4efe6, hasFence: true },
  { id: 'capela-mangue', x: 505, z: -345, yaw: -0.4, style: 'chapel', wallTint: 0xf8fafc },

  // Vale Sul de São Jerônimo & Ribeira do Bosque
  { id: 'casa-vale-sj-1', x: -1085, z: 235, yaw: -1.1, style: 'cottage', wallTint: 0xf4efe6, hasFence: true },
  { id: 'celeiro-vale-sj-1', x: -955, z: 358, yaw: 0.2, style: 'barn', wallTint: 0x9e3f2d, hasSilo: true, hasFence: true },
  { id: 'casa-vale-sj-2', x: -820, z: 282, yaw: 2.9, style: 'ranch', wallTint: 0xe8c78b, hasFence: true },
  { id: 'casa-vale-sj-3', x: -692, z: 295, yaw: -0.6, style: 'cottage', wallTint: 0xcbd5c0 },
  { id: 'casa-ribeira-1', x: -340, z: -102, yaw: 0.1, style: 'cabin', wallTint: 0xa8764d, hasFence: true },
  { id: 'casa-ribeira-2', x: -168, z: -85, yaw: -0.25, style: 'cottage', wallTint: 0xd4e2ea, hasFence: true },
  { id: 'casa-ribeira-3', x: -75, z: -185, yaw: 1.8, style: 'ranch', wallTint: 0xeed6c4 },

  // Várzea Sul & Baixada do Morro
  { id: 'casa-varzea-sul-1', x: -985, z: 895, yaw: 0.9, style: 'ranch', wallTint: 0xf4efe6, hasFence: true },
  { id: 'celeiro-varzea-sul-1', x: -725, z: 1015, yaw: 0.1, style: 'barn', wallTint: 0x8f3929, hasSilo: true, hasFence: true },
  { id: 'casa-varzea-sul-2', x: -515, z: 1042, yaw: -0.15, style: 'cottage', wallTint: 0xe8c78b, hasFence: true },
  { id: 'casa-baixada-1', x: -1615, z: 485, yaw: 1.4, style: 'ranch', wallTint: 0xeed6c4, hasFence: true },
  { id: 'casa-baixada-2', x: -1490, z: 695, yaw: 0.2, style: 'cottage', wallTint: 0xf4efe6, hasFence: true },
  { id: 'casa-baixada-3', x: -1330, z: 618, yaw: 2.2, style: 'cabin', wallTint: 0xa8764d },
  // Corredor Trans-Rural Norte (Ponte do Delta)
  { id: 'celeiro-ponte-delta-1', x: 195, z: -1068, yaw: 0.25, style: 'barn', wallTint: 0x9e3f2d, hasSilo: true, hasFence: true },
  { id: 'casa-ponte-delta-1', x: 148, z: -992, yaw: 2.9, style: 'ranch', wallTint: 0xe8c78b, hasFence: true },
  { id: 'capela-delta-norte', x: 468, z: -1058, yaw: -0.2, style: 'chapel', wallTint: 0xf8fafc },
  // Vila & Praia da Costa Sudoeste (inferior esquerdo)
  { id: 'casa-costa-sw-1', x: -1095, z: 985, yaw: -0.45, style: 'cottage', wallTint: 0xf4efe6, hasFence: true },
  { id: 'casa-costa-sw-2', x: -1165, z: 942, yaw: 2.45, style: 'cottage', wallTint: 0xd4e2ea },
  { id: 'casa-costa-sw-3', x: -1308, z: 1025, yaw: 0.65, style: 'cabin', wallTint: 0xa8764d },
  { id: 'casa-costa-sw-4', x: -1212, z: 1058, yaw: 0.15, style: 'cottage', wallTint: 0xeed6c4, hasFence: true },
  { id: 'capela-costa-sw', x: -1052, z: 1028, yaw: 0.05, style: 'chapel', wallTint: 0xf8fafc },
  { id: 'casa-costa-sw-5', x: -948, z: 1032, yaw: 0.0, style: 'ranch', wallTint: 0xe8c78b, hasFence: true },
  { id: 'celeiro-costa-sw-1', x: -645, z: 1042, yaw: -0.1, style: 'barn', wallTint: 0x9e3f2d, hasSilo: true, hasFence: true },
  { id: 'casa-costa-sw-6', x: -455, z: 1098, yaw: 2.7, style: 'cottage', wallTint: 0xcbd5c0, hasFence: true },
];

// Sample road curves: straight grid streets keep crisp rectilinear corners!
const ALL_RAW_ROADS: RawRoadDef[] = [...PRIMARY_ROADS, ...generatedGridRoads, ...DIRT_ROADS];

export const ROAD_NETWORK: RoadSegment[] = ALL_RAW_ROADS.map((r) => ({
  ...r,
  smoothPoints:
    r.tier === 'local' || (r.tier === 'primary' && !r.isBridge && !r.id.startsWith('acesso-') && !r.id.startsWith('estrada-') && !r.id.startsWith('ponte-') && r.id !== 'av-orla-norte')
      ? sampleStraightPolyline(r.points, 20)
      : sampleCatmullRom2D(r.points, r.closed, r.id === 'rodovia-circular' ? 16 : r.tier === 'dirt' ? 10 : 12),
}));

function sampleStraightPolyline(pts: Vec2[], stepMeters = 20): Vec2[] {
  const out: Vec2[] = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i];
    const b = pts[i + 1];
    const len = Math.hypot(b.x - a.x, b.z - a.z);
    const steps = Math.max(1, Math.ceil(len / stepMeters));
    for (let s = 0; s < steps; s++) {
      const t = s / steps;
      out.push({ x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t });
    }
  }
  out.push({ ...pts[pts.length - 1] });
  return out;
}

// ==================== FAST SPATIAL HASH FOR ROAD SEGMENTS ====================
interface SpatialRoadSeg {
  roadId: string;
  ax: number;
  az: number;
  bx: number;
  bz: number;
  halfW: number;
  width: number;
  surface: RoadSegment['surface'];
}

const CELL_SIZE = 120;
const roadSpatialMap = new Map<string, SpatialRoadSeg[]>();

ROAD_NETWORK.forEach((road) => {
  const pts = road.smoothPoints;
  const count = road.closed ? pts.length : pts.length - 1;
  const halfW = road.width * 0.5;
  for (let i = 0; i < count; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % pts.length];
    const seg: SpatialRoadSeg = {
      roadId: road.id,
      ax: a.x,
      az: a.z,
      bx: b.x,
      bz: b.z,
      halfW,
      width: road.width,
      surface: road.surface,
    };
    const pad = halfW + 52;
    const cx0 = Math.floor((Math.min(a.x, b.x) - pad) / CELL_SIZE);
    const cx1 = Math.floor((Math.max(a.x, b.x) + pad) / CELL_SIZE);
    const cz0 = Math.floor((Math.min(a.z, b.z) - pad) / CELL_SIZE);
    const cz1 = Math.floor((Math.max(a.z, b.z) + pad) / CELL_SIZE);
    for (let cx = cx0; cx <= cx1; cx++) {
      for (let cz = cz0; cz <= cz1; cz++) {
        const key = `${cx},${cz}`;
        let list = roadSpatialMap.get(key);
        if (!list) {
          list = [];
          roadSpatialMap.set(key, list);
        }
        list.push(seg);
      }
    }
  }
});

/** Identify the actual road occupied by the player. A road counts only inside
 * its paved ribbon, never from the nearest road in surrounding countryside.
 * At junctions choose the nearest centerline (not the widest road). */
export function getOccupiedRoadId(x: number, z: number): string | null {
  const bucket = roadSpatialMap.get(`${Math.floor(x / CELL_SIZE)},${Math.floor(z / CELL_SIZE)}`);
  let bestId: string | null = null;
  let bestDistance = Infinity;
  if (bucket) for (const s of bucket) {
    const distance = distToSegment(x, z, s.ax, s.az, s.bx, s.bz);
    if (distance <= s.halfW && (distance < bestDistance - 0.01 ||
      (Math.abs(distance - bestDistance) <= 0.01 && bestId === 'rodovia-circular' && s.roadId !== bestId))) {
      bestDistance = distance;
      bestId = s.roadId;
    }
  }
  return bestId;
}

export function getNearestRoadInfo(x: number, z: number): { dist: number; yaw: number; roadWidth: number } {
  const key = `${Math.floor(x / CELL_SIZE)},${Math.floor(z / CELL_SIZE)}`;
  const bucket = roadSpatialMap.get(key);
  let bestDist = Infinity;
  let bestYaw = 0;
  let bestW = 12;

  if (bucket) {
    for (let i = 0; i < bucket.length; i++) {
      const s = bucket[i];
      const d = distToSegment(x, z, s.ax, s.az, s.bx, s.bz) - s.halfW;
      if (d < bestDist) {
        bestDist = d;
        bestYaw = Math.atan2(s.bx - s.ax, s.bz - s.az);
        bestW = s.width;
      }
    }
    return { dist: bestDist, yaw: bestYaw, roadWidth: bestW };
  }

  // Fallback for far outer mountains
  for (let i = 0; i < hwRoadPre.length; i++) {
    const a = hwRoadPre[i];
    const b = hwRoadPre[(i + 1) % hwRoadPre.length];
    const d = distToSegment(x, z, a.x, a.z, b.x, b.z) - 11;
    if (d < bestDist) {
      bestDist = d;
      bestYaw = Math.atan2(b.x - a.x, b.z - a.z);
      bestW = 22;
    }
  }
  return { dist: bestDist, yaw: bestYaw, roadWidth: bestW };
}

const ORLA_NORTE_PROFILE: Array<{ x: number; roadZ: number; shoreZ: number }> = [
  { x: -120, roadZ: 250, shoreZ: 184 },
  { x: -65, roadZ: 204, shoreZ: 164 },
  { x: 0, roadZ: 174, shoreZ: 138 },
  { x: 80, roadZ: 156, shoreZ: 122 },
  { x: 170, roadZ: 150, shoreZ: 112 },
  { x: 300, roadZ: 154, shoreZ: 122 },
  { x: 410, roadZ: 180, shoreZ: 148 },
  { x: 520, roadZ: 214, shoreZ: 180 },
  { x: 620, roadZ: 250, shoreZ: 208 },
];

function sampleOrlaNorteZ(x: number): { roadZ: number; shoreZ: number } | null {
  if (x < -120 || x > 620) return null;
  for (let i = 0; i < ORLA_NORTE_PROFILE.length - 1; i++) {
    const a = ORLA_NORTE_PROFILE[i];
    const b = ORLA_NORTE_PROFILE[i + 1];
    if (x >= a.x && x <= b.x) {
      const t = (x - a.x) / Math.max(1, b.x - a.x);
      return {
        roadZ: a.roadZ + (b.roadZ - a.roadZ) * t,
        shoreZ: a.shoreZ + (b.shoreZ - a.shoreZ) * t,
      };
    }
  }
  return null;
}

const ORLA_SE_SHORE_LINE: Array<{ z: number; roadX: number; shoreX: number }> = [
  { z: 432, roadX: 836, shoreX: 895 },
  { z: 478, roadX: 774, shoreX: 855 },
  { z: 564, roadX: 742, shoreX: 798 },
  { z: 652, roadX: 678, shoreX: 734 },
  { z: 740, roadX: 610, shoreX: 658 },
];

function sampleOrlaSeX(z: number): { roadX: number; shoreX: number } | null {
  if (z < 432 || z > 740) return null;
  for (let i = 0; i < ORLA_SE_SHORE_LINE.length - 1; i++) {
    const a = ORLA_SE_SHORE_LINE[i];
    const b = ORLA_SE_SHORE_LINE[i + 1];
    if (z >= a.z && z <= b.z) {
      const t = (z - a.z) / Math.max(1, b.z - a.z);
      return {
        roadX: a.roadX + (b.roadX - a.roadX) * t,
        shoreX: a.shoreX + (b.shoreX - a.shoreX) * t,
      };
    }
  }
  return null;
}

export function isBeachSandAt(x: number, z: number): boolean {
  if (x > 910 && x < 1410 && z < -485 && z > -815) return true;
  // Orla Sul beach strip south of SE-200 & Av. Atlântica (z = 954..985)
  if (x >= -260 && x <= 642 && z >= 954 && z <= 985) return true;
  // Orla SE bay beach east of Av. Atlântica (x = 617..646, z = 680..985)
  if (x >= 617 && x <= 646 && z >= 680 && z <= 985) return true;
  // Orla SE diagonal beachfront from Orla Leste (z=432) down to Orla Sul Bay (z=740)
  if (z >= 432 && z <= 740 && x >= 615 && x <= 900) {
    const se = sampleOrlaSeX(z);
    if (se && x >= se.roadX + 5 && x <= se.shoreX + 2) return true;
  }
  // Orla Leste beach east of Av. Beira-Mar (x = 852..896, z = 244..436)
  if (x >= 848 && x <= 896 && z >= 244 && z <= 436) return true;
  // Full continuous Orla do Rio Norte riverfront beach along Rio Aramar (-120..620)
  if (x >= -120 && x <= 620 && z >= 110 && z <= 246) {
    const n = sampleOrlaNorteZ(x);
    if (n && z >= n.shoreZ - 2 && z <= n.roadZ - 4) return true;
  }
  if (x > -1420 && x < -350 && z > 1018) return true;
  return false;
}

/** Landside terminal: the fishing pier beyond the coastline remains scenery. */
export const BARRA_TERMINAL = { minX: 1259, maxX: 1305, minZ: -244, maxZ: -204 } as const;
export function isBarraTerminalAt(x: number, z: number): boolean {
  return x >= BARRA_TERMINAL.minX && x <= BARRA_TERMINAL.maxX &&
    z >= BARRA_TERMINAL.minZ && z <= BARRA_TERMINAL.maxZ && !isWaterAt(x, z);
}

export function getSurfaceAt(x: number, z: number): 'asphalt' | 'highway' | 'cobble' | 'runway' | 'racetrack' | 'dirt' | 'grass' | 'sand' {
  const key = `${Math.floor(x / CELL_SIZE)},${Math.floor(z / CELL_SIZE)}`;
  const bucket = roadSpatialMap.get(key);
  if (bucket) {
    for (let i = 0; i < bucket.length; i++) {
      const s = bucket[i];
      if (distToSegment(x, z, s.ax, s.az, s.bx, s.bz) <= s.halfW + 1.8) {
        return s.surface;
      }
    }
  }
  if (isBarraTerminalAt(x, z)) return 'asphalt';
  if (isBeachSandAt(x, z)) return 'sand';
  return 'grass';
}

const AUTODROMO_COMPLEX_POLY: Vec2[] = [
  { x: -895, z: 590 },
  { x: -755, z: 480 },
  { x: -490, z: 360 },
  { x: -305, z: 280 },
  { x: -175, z: 315 },
  { x: -175, z: 505 },
  { x: -245, z: 548 },
  { x: -465, z: 625 },
  { x: -610, z: 648 },
  { x: -755, z: 672 },
  { x: -885, z: 650 },
];

export function isInsideAutodromoComplex(x: number, z: number): boolean {
  if (x < -900 || x > -170 || z < 275 || z > 678) return false;
  return pointInPoly(x, z, AUTODROMO_COMPLEX_POLY);
}

// Background & Rural Foothill Mountain Range (Serra do Jerônimo surrounding the West & NW rural zone)
export function getTerrainHeightAt(x: number, z: number): number {
  let rawH = 0;

  if (x < -1490) {
    const t = Math.min(1, (-1490 - x) / 380);
    const zEnv = Math.max(0, 1 - Math.abs(z - 15) / 1060);
    const ridge = Math.sin(x * 0.011) * Math.cos(z * 0.009) * 0.5 + 0.5;
    rawH = Math.max(rawH, t * t * zEnv * (52 + ridge * 42));
  }

  if (z < -975 && x < -175) {
    const t = Math.min(1, (-975 - z) / 310);
    const xEnv = Math.max(0, 1 - Math.abs(x + 935) / 960);
    rawH = Math.max(rawH, t * t * xEnv * 54);
  }

  // Rolling rural pasture knolls inside the West/NW morro valleys (carved automatically around roads)
  if (x < -1040 && z < 450 && z > -980) {
    const knoll = Math.sin(x * 0.014) * Math.cos(z * 0.013) * 0.5 + 0.5;
    rawH = Math.max(rawH, knoll * 16);
  }

  // Central Mangrove Island gentle mound
  const dxIsl = (x - 210) / 102;
  const dzIsl = (z + 135) / 70;
  const islMask = Math.max(0, 1 - (dxIsl * dxIsl + dzIsl * dzIsl));
  if (islMask > 0) {
    rawH = Math.max(rawH, islMask * 4.0);
  }

  if (rawH <= 0.01) return 0;

  const roadDist = getClosestRoadDistance(x, z);
  if (roadDist < 48) return 0;
  const fade = Math.min(1, (roadDist - 48) / 70);
  return rawH * fade;
}

export function getClosestRoadDistance(x: number, z: number): number {
  return getNearestRoadInfo(x, z).dist;
}

export function getClosestRoadPoint(x: number, z: number): { x: number; z: number; dist: number } {
  let bestDist = Infinity;
  let bestX = x;
  let bestZ = z;
  const key = `${Math.floor(x / CELL_SIZE)},${Math.floor(z / CELL_SIZE)}`;
  const list = roadSpatialMap.get(key);
  if (list) {
    for (let i = 0; i < list.length; i++) {
      const s = list[i];
      const vx = s.bx - s.ax;
      const vz = s.bz - s.az;
      const c2 = vx * vx + vz * vz;
      const t = c2 > 0 ? Math.max(0, Math.min(1, ((x - s.ax) * vx + (z - s.az) * vz) / c2)) : 0;
      const px = s.ax + t * vx;
      const pz = s.az + t * vz;
      const d = Math.hypot(x - px, z - pz);
      if (d < bestDist) {
        bestDist = d;
        bestX = px;
        bestZ = pz;
      }
    }
    return { x: bestX, z: bestZ, dist: bestDist };
  }
  return { x: DEFAULT_SPAWN.x, z: DEFAULT_SPAWN.z, dist: Math.hypot(x - DEFAULT_SPAWN.x, z - DEFAULT_SPAWN.z) };
}

export function getClosestRoadPose(x: number, z: number): { x: number; z: number; heading: number; dist: number } {
  let bestDist = Infinity;
  let bestX = x;
  let bestZ = z;
  let bestHeading = DEFAULT_SPAWN.heading;
  const gx = Math.floor(x / CELL_SIZE);
  const gz = Math.floor(z / CELL_SIZE);

  // Search 3x3 nearby spatial hash cells so off-road cars always find the truly closest paved/dirt road
  for (let dx = -1; dx <= 1; dx++) {
    for (let dz = -1; dz <= 1; dz++) {
      const list = roadSpatialMap.get(`${gx + dx},${gz + dz}`);
      if (!list) continue;
      for (let i = 0; i < list.length; i++) {
        const s = list[i];
        const vx = s.bx - s.ax;
        const vz = s.bz - s.az;
        const c2 = vx * vx + vz * vz;
        const t = c2 > 0 ? Math.max(0, Math.min(1, ((x - s.ax) * vx + (z - s.az) * vz) / c2)) : 0;
        const px = s.ax + t * vx;
        const pz = s.az + t * vz;
        const d = Math.hypot(x - px, z - pz);
        if (d < bestDist) {
          bestDist = d;
          bestX = px;
          bestZ = pz;
          bestHeading = Math.atan2(vx, vz);
        }
      }
    }
  }

  if (bestDist < Infinity) {
    return { x: bestX, z: bestZ, heading: bestHeading, dist: bestDist };
  }

  // Global fallback if very far out at sea/mountain edge
  const node = graphNodes[findClosestGraphNode(x, z)];
  if (node) {
    const neighbor = node.edges[0] ? graphNodes[node.edges[0].to] : null;
    const heading = neighbor ? Math.atan2(neighbor.x - node.x, neighbor.z - node.z) : DEFAULT_SPAWN.heading;
    return { x: node.x, z: node.z, heading, dist: Math.hypot(x - node.x, z - node.z) };
  }

  return {
    x: DEFAULT_SPAWN.x,
    z: DEFAULT_SPAWN.z,
    heading: DEFAULT_SPAWN.heading,
    dist: Math.hypot(x - DEFAULT_SPAWN.x, z - DEFAULT_SPAWN.z),
  };
}

// ==================== LANDMARKS (EXACTLY INSIDE DESIGNATED CITY BLOCKS) ====================
export const LANDMARKS: LandmarkPoint[] = [
  {
    id: 'concessionaria-aramar',
    name: 'Concessionária Costa de Aramar',
    kind: 'dealership',
    pos: { x: 245, z: 372 }, // Aramar Centro curbside facing avenue z=355
    heading: Math.PI,
  },
  {
    id: 'oficina-sao-jeronimo',
    name: 'Oficina São Jerônimo',
    kind: 'garage',
    pos: { x: -880, z: -130 }, // São Jerônimo curbside facing street z=-145
    heading: Math.PI,
  },
  {
    id: 'posto-orla',
    name: 'Posto PetroAramar — Orla',
    kind: 'gas',
    structurePos: { x: 465, z: 585 }, // Inside block ar-blk-5-3 facing North toward street z=555
    pos: { x: 465, z: 567.5 }, // External repair pad right outside canopy, clear of street
    heading: Math.PI,
  },
  {
    id: 'posto-aramar-centro',
    name: 'Posto Estrela — Aramar Centro',
    kind: 'gas',
    structurePos: { x: 246, z: 282 }, // Inside block ar-blk-3-0 facing North toward avenue z=250
    pos: { x: 246, z: 264.5 }, // External repair pad right outside canopy, clear of avenue
    heading: Math.PI,
  },
  {
    id: 'posto-rodovia-sul',
    name: 'Posto Parada Real — Rodovia SE-200',
    kind: 'gas',
    structurePos: { x: -280, z: 568 }, // Clear off-road lot north of Acesso Aeroporto
    pos: { x: -275.1, z: 584.8 }, // External repair pad beside road apron, clear of asphalt
    heading: 0.281,
  },
  {
    id: 'posto-sao-jeronimo',
    name: 'Posto Jerônimo Auto — São Jerônimo',
    kind: 'gas',
    structurePos: { x: -642, z: -213 }, // Inside block sj-blk-4-0 facing North toward z=-245
    pos: { x: -642, z: -230.5 }, // External repair pad right outside canopy, clear of street
    heading: Math.PI,
  },
  {
    id: 'posto-imaculada',
    name: 'Posto Mirante — Imaculada das Pedras',
    kind: 'gas',
    structurePos: { x: -414, z: -797 }, // Inside block im-blk-2-0 facing North toward z=-830
    pos: { x: -414, z: -814.5 }, // External repair pad right outside canopy, clear of street
    heading: Math.PI,
  },
  {
    id: 'posto-barra-mangues',
    name: 'Posto Mar Aberto — Barra dos Mangues',
    kind: 'gas',
    structurePos: { x: 888.5, z: -425.5 }, // Inside block bm-blk-2-2 facing South toward z=-395
    pos: { x: 888.5, z: -408 }, // External repair pad right outside canopy, clear of street
    heading: 0,
  },
  {
    id: 'posto-serra-rural',
    name: 'Posto & Borracharia da Serra',
    kind: 'gas',
    structurePos: { x: -1355, z: -80 }, // Rural clearing north of Acesso Oeste SE-065
    pos: { x: -1355, z: -62.5 }, // External repair pad beside road apron, clear of asphalt
    heading: 0,
  },
  {
    id: 'posto-sertao-norte',
    name: 'Posto Fazenda Real — Sertão Norte',
    kind: 'gas',
    structurePos: { x: -35, z: -962 }, // Rural clearing south of Estrada Rural do Sertão Norte
    pos: { x: -35, z: -979.5 }, // External repair pad right off the dirt trail
    heading: Math.PI,
  },
  {
    id: 'posto-costa-sudoeste',
    name: 'Posto Sol Poente — Costa Sudoeste',
    kind: 'gas',
    structurePos: { x: -790, z: 1052 }, // South Coast clearing north of Av. Beira-Mar SW
    pos: { x: -790, z: 1069.5 }, // External repair pad beside coastal road, clear of asphalt
    heading: 0,
  },
  {
    id: 'aeroporto',
    name: 'Aeroporto de Aramar',
    kind: 'airport',
    pos: { x: -550, z: 705 },
    heading: Math.atan2(435, 130),
  },
  {
    id: 'autodromo-aramar',
    name: 'Autódromo Costa de Aramar',
    kind: 'racetrack',
    pos: { x: -375, z: 528 }, // Paddock access junction on south main straight
    structurePos: { x: -555, z: 616 }, // Pit building & garages south of Start/Finish straight
    heading: Math.atan2(145, -36),
  },
  {
    id: 'igreja-matriz',
    name: 'Igreja Matriz de São Jerônimo',
    kind: 'church',
    pos: { x: -642, z: 5 }, // São Jerônimo Historic Plaza block (-700..-585, -45..55)
    heading: 0,
  },
  {
    id: 'praia-sol',
    name: 'Praia do Sol',
    kind: 'beach',
    pos: { x: 1120, z: -740 },
    heading: Math.PI * 0.75,
  },
  {
    id: 'orla-aramar',
    name: 'Orla de Aramar',
    kind: 'beach',
    pos: { x: 445, z: 948 },
    heading: Math.PI * 0.5,
  },
  {
    id: 'orla-rio-norte',
    name: 'Orla do Rio (Beira-Rio Norte)',
    kind: 'beach',
    pos: { x: 245, z: 162 },
    heading: Math.PI * 0.5,
  },
  {
    id: 'praia-sudoeste',
    name: 'Praia da Costa Sudoeste',
    kind: 'beach',
    pos: { x: -1060, z: 1098 },
    heading: 0,
  },
  {
    id: 'distrito-industrial',
    name: 'Distrito Industrial',
    kind: 'industrial',
    pos: { x: -480, z: -715 },
    heading: Math.PI * 0.5,
  },
];

// Spawn right on Av. Beira-Mar / Centro of Aramar facing East (+X)
export const DEFAULT_SPAWN = {
  x: 190,
  z: 455,
  heading: Math.PI * 0.5,
};

// Fast-travel spawn directly on the new Orla de Aramar oceanfront boulevard
export const ORLA_SPAWN = {
  x: 445,
  z: 948,
  heading: Math.PI * 0.5,
};

// ==================== ROAD-GRAPH SHORTEST-PATH ROUTER ====================
// Guarantees EVERY race event routePath traces strictly along paved ROAD_NETWORK centerlines!
interface GraphNode {
  id: number;
  x: number;
  z: number;
  edges: Array<{ to: number; w: number }>;
}

const graphNodes: GraphNode[] = [];
const nodeKeyMap = new Map<string, number>();

function getOrCreateNode(x: number, z: number): number {
  const rx = Math.round(x / 8) * 8;
  const rz = Math.round(z / 8) * 8;
  const key = `${rx},${rz}`;
  const existing = nodeKeyMap.get(key);
  if (existing !== undefined) return existing;
  // Also merge within 12m radius for crisp T/cross-junction stitching
  for (let i = 0; i < graphNodes.length; i++) {
    const n = graphNodes[i];
    if (Math.hypot(n.x - x, n.z - z) < 12) {
      nodeKeyMap.set(key, i);
      return i;
    }
  }
  const id = graphNodes.length;
  graphNodes.push({ id, x, z, edges: [] });
  nodeKeyMap.set(key, id);
  return id;
}

function addGraphEdge(a: number, b: number, weightMult = 1.0): void {
  if (a === b) return;
  const na = graphNodes[a];
  const nb = graphNodes[b];
  const d = Math.hypot(nb.x - na.x, nb.z - na.z) * weightMult;
  if (!na.edges.some((e) => e.to === b)) na.edges.push({ to: b, w: d });
  if (!nb.edges.some((e) => e.to === a)) nb.edges.push({ to: a, w: d });
}

// Populate graph from all roads (paved races strictly prefer paved tiers; dirt penalty prevents paved races from ever leaking onto dirt trails)
ROAD_NETWORK.forEach((road) => {
  const pts = road.smoothPoints;
  const mult =
    road.tier === 'racetrack'
      ? 0.90
      : road.tier === 'highway'
      ? 0.92
      : road.tier === 'primary'
      ? 0.96
      : road.tier === 'local'
      ? 1.15
      : road.tier === 'dirt'
      ? 1.65
      : 1.0;
  let prev = getOrCreateNode(pts[0].x, pts[0].z);
  for (let i = 1; i < pts.length; i++) {
    const curr = getOrCreateNode(pts[i].x, pts[i].z);
    addGraphEdge(prev, curr, mult);
    prev = curr;
  }
  if (road.closed) {
    addGraphEdge(prev, getOrCreateNode(pts[0].x, pts[0].z), mult);
  }
});

function findClosestGraphNode(x: number, z: number): number {
  let best = 0;
  let bestD = Infinity;
  for (let i = 0; i < graphNodes.length; i++) {
    const n = graphNodes[i];
    const d = Math.hypot(n.x - x, n.z - z);
    if (d < bestD) {
      bestD = d;
      best = i;
    }
  }
  return best;
}

function shortestPathNodes(startId: number, endId: number): Vec2[] {
  if (startId === endId) return [{ x: graphNodes[startId].x, z: graphNodes[startId].z }];
  const n = graphNodes.length;
  const dist = new Float64Array(n);
  const prev = new Int32Array(n);
  const visited = new Uint8Array(n);
  dist.fill(Infinity);
  prev.fill(-1);
  dist[startId] = 0;

  for (let iter = 0; iter < n; iter++) {
    let u = -1;
    let bestD = Infinity;
    for (let i = 0; i < n; i++) {
      if (!visited[i] && dist[i] < bestD) {
        bestD = dist[i];
        u = i;
      }
    }
    if (u === -1 || u === endId) break;
    visited[u] = 1;
    const edges = graphNodes[u].edges;
    for (let k = 0; k < edges.length; k++) {
      const e = edges[k];
      const nd = dist[u] + e.w;
      if (nd < dist[e.to]) {
        dist[e.to] = nd;
        prev[e.to] = u;
      }
    }
  }

  if (prev[endId] === -1) {
    return [
      { x: graphNodes[startId].x, z: graphNodes[startId].z },
      { x: graphNodes[endId].x, z: graphNodes[endId].z },
    ];
  }
  const path: Vec2[] = [];
  let cur = endId;
  while (cur !== -1) {
    path.push({ x: graphNodes[cur].x, z: graphNodes[cur].z });
    cur = prev[cur];
  }
  path.reverse();
  return path;
}

export function snapToRoadNode(x: number, z: number): Vec2 {
  const n = graphNodes[findClosestGraphNode(x, z)];
  return n ? { x: n.x, z: n.z } : { x, z };
}

export function computeRoadRoute(checkpoints: Vec2[], closed: boolean): Vec2[] {
  const out: Vec2[] = [];
  const count = closed ? checkpoints.length : checkpoints.length - 1;
  for (let i = 0; i < count; i++) {
    const a = checkpoints[i];
    const b = checkpoints[(i + 1) % checkpoints.length];
    const nA = findClosestGraphNode(a.x, a.z);
    const nB = findClosestGraphNode(b.x, b.z);
    const seg = shortestPathNodes(nA, nB);
    for (let k = 0; k < seg.length; k++) {
      const p = seg[k];
      const last = out[out.length - 1];
      if (!last || Math.hypot(p.x - last.x, p.z - last.z) > 4) {
        out.push(p);
      }
    }
  }
  return out;
}

/**
 * Inserts intermediate curve-guiding checkpoints along `routePath` wherever the road
 * bends sharply (> ~48 deg across a ~24m chord) and no existing checkpoint is nearby.
 * Preserves exact route traversal order so neither players nor AI ever backtrack.
 */
export function enrichCheckpointsWithCurves(
  baseCheckpoints: Vec2[],
  routePath: Vec2[],
  closed: boolean,
  minSpacing = 46,
  turnDotThreshold = 0.66
): Vec2[] {
  if (routePath.length < 5 || baseCheckpoints.length < 2) {
    return baseCheckpoints;
  }

  // Locate each base checkpoint's forward index on routePath
  const entries: Array<{ rpIdx: number; pt: Vec2; isBase: boolean }> = [];
  let searchFrom = 0;
  for (let c = 0; c < baseCheckpoints.length; c++) {
    const cp = baseCheckpoints[c];
    let bestIdx = searchFrom;
    let bestD = Infinity;
    for (let i = searchFrom; i < routePath.length; i++) {
      const d = Math.hypot(routePath[i].x - cp.x, routePath[i].z - cp.z);
      if (d < bestD) {
        bestD = d;
        bestIdx = i;
      }
      if (d < 10 && i > searchFrom) break;
    }
    if (bestD > 35) {
      // Fallback global search in case of tight wraps
      for (let i = 0; i < routePath.length; i++) {
        const d = Math.hypot(routePath[i].x - cp.x, routePath[i].z - cp.z);
        if (d < bestD) {
          bestD = d;
          bestIdx = i;
        }
      }
    }
    entries.push({ rpIdx: bestIdx, pt: cp, isBase: true });
    if (bestIdx >= searchFrom) searchFrom = bestIdx;
  }

  // Detect sharp bends on routePath using a 2-step (~24-36m) chord to ignore tiny 10m graph-snap jitter
  const n = routePath.length;
  const startI = closed ? 0 : 2;
  const endI = closed ? n : n - 2;
  const step = 2;

  for (let i = startI; i < endI; i++) {
    const pPrev = routePath[closed ? (i - step + n) % n : i - step];
    const pCur = routePath[i];
    const pNext = routePath[closed ? (i + step) % n : i + step];
    const ux = pCur.x - pPrev.x;
    const uz = pCur.z - pPrev.z;
    const vx = pNext.x - pCur.x;
    const vz = pNext.z - pCur.z;
    const lu = Math.hypot(ux, uz);
    const lv = Math.hypot(vx, vz);
    if (lu < 12 || lv < 12) continue;
    const dot = (ux * vx + uz * vz) / (lu * lv);
    if (dot < turnDotThreshold) {
      const tooClose = entries.some((e) => Math.hypot(e.pt.x - pCur.x, e.pt.z - pCur.z) < minSpacing);
      if (!tooClose) {
        entries.push({ rpIdx: i, pt: { x: pCur.x, z: pCur.z }, isBase: false });
      }
    }
  }

  // Sort strictly along route traversal order; preserve exact start checkpoint at index 0
  entries.sort((a, b) => a.rpIdx - b.rpIdx);
  const startEntryIdx = entries.findIndex((e) => e.isBase && Math.hypot(e.pt.x - baseCheckpoints[0].x, e.pt.z - baseCheckpoints[0].z) < 2);
  if (startEntryIdx > 0 && closed) {
    const rotated = entries.slice(startEntryIdx).concat(entries.slice(0, startEntryIdx));
    return rotated.map((e) => e.pt);
  }
  return entries.map((e) => e.pt);
}

export function computeGpsRoute(fromX: number, fromZ: number, toX: number, toZ: number): Vec2[] {
  const nA = findClosestGraphNode(fromX, fromZ);
  const nB = findClosestGraphNode(toX, toZ);
  const seg = shortestPathNodes(nA, nB);
  const out: Vec2[] = [{ x: fromX, z: fromZ }];
  for (let i = 0; i < seg.length; i++) {
    const p = seg[i];
    const last = out[out.length - 1];
    if (!last || Math.hypot(p.x - last.x, p.z - last.z) > 6) {
      out.push(p);
    }
  }
  const endLast = out[out.length - 1];
  if (!endLast || Math.hypot(toX - endLast.x, toZ - endLast.z) > 4) {
    out.push({ x: toX, z: toZ });
  }
  return out;
}

export function computeClosedRoadLoop(waypoints: Vec2[]): Vec2[] {
  if (waypoints.length < 2) return waypoints.slice();
  return computeRoadRoute(waypoints, true);
}

// ==================== 17 RACE EVENTS (ALL CHECKPOINTS DIRECTLY ON REAL ROADS!) ====================
type RawRaceDef = Omit<RaceEvent, 'routePath' | 'startHeading'>;

const RAW_RACES: RawRaceDef[] = [
  {
    id: 'circuito-orla-aramar',
    name: 'Circuito da Orla & Centro',
    city: 'Aramar',
    type: 'Circuito',
    difficulty: 'Fácil',
    laps: 2,
    reward: 7200,
    description: 'Contorne o centro financeiro, o porto histórico e a avenida litorânea SE-200 de Aramar.',
    closed: true,
    mapPos: { x: 190, z: 250 },
    opponents: ['fiamma-polia', 'volker-foot', 'norland-kabo'],
    checkpoints: [
      { x: -120, z: 250 },
      { x: 190, z: 250 },
      { x: 620, z: 250 },
      { x: 620, z: 555 },
      { x: 520, z: 555 },
      { x: 520, z: 655 },
      { x: 190, z: 655 },
      { x: -120, z: 655 },
      { x: -120, z: 455 },
    ],
  },
  {
    id: 'bairros-aramar',
    name: 'Tour dos Bairros & Aeroporto',
    city: 'Aramar',
    type: 'Circuito',
    difficulty: 'Fácil',
    laps: 2,
    reward: 8200,
    description: 'Explore as ruas colaterais residenciais, a Avenida do Aeroporto e a rodovia sul de Aramar.',
    closed: true,
    mapPos: { x: -20, z: 455 },
    opponents: ['fiamma-vitta', 'guara-classico', 'volker-tuli'],
    checkpoints: [
      { x: -120, z: 555 },
      { x: -345, z: 620 },
      { x: -575, z: 700 },
      { x: -645, z: 865 },
      { x: -245, z: 950 },
      { x: 130, z: 915 },
      { x: 190, z: 655 },
      { x: 410, z: 655 },
      { x: 410, z: 355 },
      { x: -20, z: 355 },
      { x: -20, z: 555 },
    ],
  },
  {
    id: 'aramar-sao-jeronimo',
    name: 'Desafio das Pontes: Aramar → São Jerônimo',
    city: 'Aramar → São Jerônimo',
    type: 'Ponto a Ponto',
    difficulty: 'Fácil',
    laps: 1,
    reward: 9600,
    description: 'Do porto histórico ao coração colonial: cruze Aramar, a Ponte Oeste e a Igreja Matriz até os bairros da Serra.',
    closed: false,
    mapPos: { x: 520, z: 555 },
    opponents: ['rivelle-lino', 'bellier-67', 'fiamma-sereno'],
    checkpoints: [
      { x: 520, z: 555 },
      { x: 300, z: 455 },
      { x: 190, z: 250 },
      { x: -120, z: 250 },
      { x: -470, z: 55 },
      { x: -585, z: -45 },
      { x: -940, z: -45 },
      { x: -1060, z: -145 },
    ],
  },
  {
    id: 'ladeiras-sao-jeronimo',
    name: 'Paralelepípedos de São Jerônimo',
    city: 'São Jerônimo',
    type: 'Circuito',
    difficulty: 'Médio',
    laps: 2,
    reward: 9800,
    description: 'Traçado técnico entre casarios coloniais, praças de pedra e a Igreja Matriz.',
    closed: true,
    mapPos: { x: -470, z: 55 },
    opponents: ['bellier-elan', 'rivelle-lino', 'norland-flor'],
    checkpoints: [
      { x: -470, z: 155 },
      { x: -470, z: -245 },
      { x: -820, z: -245 },
      { x: -820, z: -45 },
      { x: -585, z: -45 },
      { x: -585, z: 55 },
      { x: -700, z: 55 },
      { x: -700, z: 155 },
    ],
  },
  {
    id: 'encostas-sao-jeronimo',
    name: 'Encostas da Serra (São Jerônimo)',
    city: 'São Jerônimo',
    type: 'Circuito',
    difficulty: 'Médio',
    laps: 2,
    reward: 11200,
    description: 'Alterne entre as ruas residenciais de São Jerônimo e os trechos rápidos da rodovia SE-200 na base da Serra.',
    closed: true,
    mapPos: { x: -940, z: -45 },
    opponents: ['norland-flor', 'volker-vertice', 'guara-nexus'],
    checkpoints: [
      { x: -820, z: -245 },
      { x: -1180, z: -245 },
      { x: -1180, z: -45 },
      { x: -1440, z: -45 },
      { x: -1430, z: 220 },
      { x: -1180, z: 155 },
      { x: -820, z: 155 },
    ],
  },
  {
    id: 'serra-imaculada',
    name: 'Rota da Serra: São Jerônimo → Imaculada',
    city: 'São Jerônimo → Imaculada',
    type: 'Ponto a Ponto',
    difficulty: 'Médio',
    laps: 1,
    reward: 11800,
    description: 'Saia da zona oeste de São Jerônimo rumo ao centro comercial e às fábricas de Imaculada das Pedras.',
    closed: false,
    mapPos: { x: -1180, z: 155 },
    opponents: ['fiamma-dardo', 'volker-cargo', 'guara-nexus'],
    checkpoints: [
      { x: -1180, z: 155 },
      { x: -820, z: 55 },
      { x: -470, z: -245 },
      { x: -480, z: -390 },
      { x: 40, z: -390 },
      { x: 40, z: -715 },
      { x: -740, z: -715 },
    ],
  },
  {
    id: 'circuito-industrial-imaculada',
    name: 'Circuito das Chaminés (Imaculada)',
    city: 'Imaculada das Pedras',
    type: 'Circuito',
    difficulty: 'Médio',
    laps: 2,
    reward: 11500,
    description: 'Acelere pela reta norte da SE-200 e domine as curvas entre galpões logísticos e o centro comercial.',
    closed: true,
    mapPos: { x: -480, z: -830 },
    opponents: ['guara-vektor-rs', 'volker-cargo', 'norland-kabo'],
    checkpoints: [
      { x: -740, z: -830 },
      { x: 40, z: -830 },
      { x: 40, z: -390 },
      { x: -480, z: -390 },
      { x: -480, z: -600 },
      { x: -740, z: -600 },
    ],
  },
  {
    id: 'delta-aramar-imaculada',
    name: 'Expresso da Ponte Central (Aramar → Imaculada)',
    city: 'Aramar → Imaculada',
    type: 'Ponto a Ponto',
    difficulty: 'Médio',
    laps: 1,
    reward: 12400,
    description: 'Do sul de Aramar pela ponte estaiada da Ilha do Forte cruzando todo o tecido urbano de Imaculada.',
    closed: false,
    mapPos: { x: 300, z: 655 },
    opponents: ['guara-imperador', 'norland-axis', 'fiamma-granvia'],
    checkpoints: [
      { x: 300, z: 655 },
      { x: 520, z: 655 },
      { x: 520, z: 355 },
      { x: 190, z: 250 },
      { x: 40, z: -390 },
      { x: -90, z: -485 },
      { x: -480, z: -485 },
      { x: -480, z: -830 },
      { x: -740, z: -830 },
    ],
  },
  {
    id: 'manguezal-aramar-barra',
    name: 'Travessia do Manguezal (Aramar → Barra)',
    city: 'Aramar → Barra',
    type: 'Ponto a Ponto',
    difficulty: 'Médio',
    laps: 1,
    reward: 12800,
    description: 'Do centro de Aramar sobre a Reserva de Mangue até a orla e as dunas da Praia do Sol.',
    closed: false,
    mapPos: { x: 80, z: 455 },
    opponents: ['austrino-cuguar', 'volker-sprint-gte', 'guara-vektor-rs'],
    checkpoints: [
      { x: 80, z: 455 },
      { x: 520, z: 455 },
      { x: 620, z: 250 },
      { x: 830, z: -305 },
      { x: 830, z: -395 },
      { x: 1175, z: -395 },
      { x: 1275, z: -605 },
      { x: 945, z: -710 },
      { x: 600, z: -710 },
    ],
  },
  {
    id: 'praia-porto-barra',
    name: 'Circuito Litorâneo da Barra dos Mangues',
    city: 'Barra dos Mangues',
    type: 'Circuito',
    difficulty: 'Fácil',
    laps: 2,
    reward: 10200,
    description: 'Percorra a Praia do Sol, o cais histórico, a marina e o trecho costeiro da SE-200 sem rodeios.',
    closed: true,
    mapPos: { x: 830, z: -710 },
    opponents: ['fiamma-polia', 'rivelle-lino', 'bellier-elan'],
    checkpoints: [
      { x: 600, z: -710 },
      { x: 945, z: -710 },
      { x: 1275, z: -605 },
      { x: 1275, z: -305 },
      { x: 895, z: -305 },
      { x: 600, z: -395 },
      { x: 600, z: -605 },
    ],
  },
  {
    id: 'arrancada-aeroporto-curta',
    name: 'Tiro Curto do Aeroporto (260m)',
    city: 'Aramar',
    type: 'Arrancada',
    difficulty: 'Fácil',
    laps: 1,
    reward: 6200,
    description: 'Duelo rápido lado a lado no trecho central da pista do Aeroporto de Aramar com visão 2D de cima.',
    closed: false,
    topDownCamera: true,
    gridStyle: 'side_by_side',
    mapPos: { x: -455, z: 731 },
    opponents: ['fiamma-polia', 'guara-classico', 'volker-tuli'],
    checkpoints: [
      { x: -460, z: 730 },
      { x: -315, z: 773 },
      { x: -180, z: 814 },
    ],
  },
  {
    id: 'arrancada-aeroporto',
    name: 'Arrancada do Aeroporto (450m)',
    city: 'Aramar',
    type: 'Arrancada',
    difficulty: 'Médio',
    laps: 1,
    reward: 8800,
    description: 'Toda a extensão da pista diagonal do Aeroporto de Aramar lado a lado. Quem aciona o nitro na hora certa leva!',
    closed: false,
    topDownCamera: true,
    gridStyle: 'side_by_side',
    mapPos: { x: -550, z: 703 },
    opponents: ['guara-imperador', 'fiamma-granvia', 'austrino-cuguar'],
    checkpoints: [
      { x: -550, z: 703 },
      { x: -342, z: 765 },
      { x: -135, z: 827 },
    ],
  },
  {
    id: 'arrancada-aeroporto-turbo',
    name: 'Duelo Turbo da Pista (Leste → Oeste)',
    city: 'Aramar',
    type: 'Arrancada',
    difficulty: 'Difícil',
    laps: 1,
    reward: 13800,
    description: 'Arrancada máxima em sentido inverso pela pista larga do Aeroporto de Aramar contra os carros mais rápidos.',
    closed: false,
    topDownCamera: true,
    gridStyle: 'side_by_side',
    mapPos: { x: -145, z: 824 },
    opponents: ['guara-tempest', 'fiamma-furia', 'volker-sprint-gte'],
    checkpoints: [
      { x: -135, z: 827 },
      { x: -342, z: 765 },
      { x: -550, z: 703 },
    ],
  },
  {
    id: 'sprint-industrial-barra',
    name: 'Sprint Industrial — Praia do Sol',
    city: 'Imaculada → Barra',
    type: 'Ponto a Ponto',
    difficulty: 'Médio',
    laps: 1,
    reward: 13500,
    description: 'Cruze toda Imaculada das Pedras, o Delta Norte e as avenidas litorâneas até a Praia do Sol.',
    closed: false,
    mapPos: { x: -740, z: -600 },
    opponents: ['guara-vektor-rs', 'norland-axis', 'guara-supremo'],
    checkpoints: [
      { x: -740, z: -600 },
      { x: -740, z: -830 },
      { x: -220, z: -830 },
      { x: -220, z: -485 },
      { x: 40, z: -485 },
      { x: 40, z: -830 },
      { x: 405, z: -665 },
      { x: 600, z: -605 },
      { x: 1175, z: -500 },
      { x: 1275, z: -605 },
      { x: 945, z: -710 },
    ],
  },
  {
    id: 'triangulo-metropolitano',
    name: 'Triângulo das Águas (3 Cidades)',
    city: 'Aramar → Barra → Imaculada',
    type: 'Ponto a Ponto',
    difficulty: 'Difícil',
    laps: 1,
    reward: 17500,
    description: 'Do centro de Aramar pela orla da SE-200 até Praia do Sol e o distrito industrial de Imaculada.',
    closed: false,
    mapPos: { x: -120, z: 555 },
    opponents: ['fiamma-furia', 'guara-tempest', 'volker-sprint-gte'],
    checkpoints: [
      { x: -120, z: 555 },
      { x: 190, z: 455 },
      { x: 620, z: 555 },
      { x: 1125, z: 145 },
      { x: 1085, z: -120 },
      { x: 945, z: -305 },
      { x: 1275, z: -305 },
      { x: 1275, z: -605 },
      { x: 945, z: -710 },
      { x: 600, z: -710 },
      { x: 405, z: -665 },
      { x: 120, z: -830 },
      { x: -480, z: -830 },
      { x: -740, z: -600 },
    ],
  },
  {
    id: 'travessia-serra-litoral',
    name: 'Travessia Serra ao Mar',
    city: 'São Jerônimo → Aramar → Barra',
    type: 'Ponto a Ponto',
    difficulty: 'Difícil',
    laps: 1,
    reward: 18500,
    description: 'De ponta a ponta no mapa: desça a Serra do Jerônimo, atravesse Aramar e termine na Praia do Sol!',
    closed: false,
    mapPos: { x: -1440, z: -45 },
    opponents: ['guara-tempest', 'austrino-cuguar', 'norland-axis'],
    checkpoints: [
      { x: -1440, z: -45 },
      { x: -700, z: 55 },
      { x: -470, z: 55 },
      { x: -120, z: 250 },
      { x: 190, z: 455 },
      { x: 620, z: 250 },
      { x: 830, z: -305 },
      { x: 830, z: -500 },
      { x: 1275, z: -500 },
      { x: 1275, z: -605 },
      { x: 945, z: -710 },
    ],
  },
  {
    id: 'circuito-aeroporto-pontes',
    name: 'Circuito das Três Pontes & Aeroporto',
    city: 'Aramar → São Jerônimo → Imaculada',
    type: 'Circuito',
    difficulty: 'Difícil',
    laps: 1,
    reward: 19500,
    description: 'Rota técnica ligando a ponte sudoeste da SE-200, a Serra, as ruas de Imaculada e a Ponte Central.',
    closed: true,
    mapPos: { x: 190, z: 655 },
    opponents: ['volker-sprint-gte', 'fiamma-furia', 'guara-vektor-rs'],
    checkpoints: [
      { x: 190, z: 655 },
      { x: 130, z: 915 },
      { x: -645, z: 865 },
      { x: -990, z: 685 },
      { x: -1430, z: 220 },
      { x: -1180, z: 155 },
      { x: -700, z: 55 },
      { x: -470, z: -245 },
      { x: -480, z: -600 },
      { x: 40, z: -600 },
      { x: 40, z: -390 },
      { x: 190, z: 250 },
    ],
  },
  {
    id: 'volta-costa-aramar',
    name: 'Volta da Costa (SE-200)',
    city: 'Circular Metropolitana',
    type: 'Circuito',
    difficulty: 'Difícil',
    laps: 1,
    reward: 22000,
    description: 'A prova clássica: toda a rodovia circular SE-200 contornando as 4 cidades.',
    closed: true,
    mapPos: { x: 960, z: 375 },
    opponents: ['fiamma-furia', 'volker-sprint-gte', 'guara-tempest'],
    checkpoints: [
      { x: 645, z: 545 },
      { x: 1125, z: 145 },
      { x: 895, z: -305 },
      { x: 405, z: -665 },
      { x: -215, z: -915 },
      { x: -820, z: -855 },
      { x: -1305, z: -355 },
      { x: -1430, z: 220 },
      { x: -990, z: 685 },
      { x: -245, z: 950 },
      { x: 385, z: 795 },
    ],
  },
  {
    id: 'copa-quatro-cidades',
    name: 'Grande Copa Costa de Aramar',
    city: 'Todas as 4 Cidades',
    type: 'Circuito',
    difficulty: 'Difícil',
    laps: 1,
    reward: 28000,
    description: 'O tour definitivo: atravesse o coração urbano de Aramar, Barra, Imaculada e São Jerônimo!',
    closed: true,
    mapPos: { x: 190, z: 455 },
    opponents: ['guara-tempest', 'fiamma-furia', 'guara-supremo'],
    checkpoints: [
      { x: 190, z: 455 },
      { x: 620, z: 250 },
      { x: 830, z: -305 },
      { x: 830, z: -605 },
      { x: 600, z: -710 },
      { x: 405, z: -665 },
      { x: 120, z: -830 },
      { x: -480, z: -830 },
      { x: -480, z: -390 },
      { x: -470, z: -245 },
      { x: -470, z: 55 },
      { x: -120, z: 250 },
    ],
  },
  // ==================== 4 OFF-ROAD RALLIES (WOODLAND DIRT TRAILS) ====================
  {
    id: 'rally-mata-serra',
    name: 'Rally da Mata da Serra',
    city: 'São Jerônimo → Imaculada',
    type: 'Off-Road',
    difficulty: 'Médio',
    laps: 1,
    reward: 13200,
    description: 'Estradas de terra entre casinhas rurais e mata fechada da Serra Oeste até o Bosque do Rio Central.',
    closed: false,
    mapPos: { x: -1140, z: -405 },
    opponents: ['guara-brisa', 'volker-crisolina', 'norland-flor'],
    checkpoints: [
      { x: -1180, z: -245 },
      { x: -1140, z: -405 },
      { x: -985, z: -365 },
      { x: -940, z: -245 },
      { x: -700, z: -245 },
      { x: -470, z: -245 },
      { x: -320, z: -260 },
      { x: -150, z: -250 },
      { x: -40, z: -270 },
      { x: 40, z: -390 },
    ],
  },
  {
    id: 'trilha-barra-norte',
    name: 'Trilha dos Sítios (Barra Norte)',
    city: 'Barra dos Mangues',
    type: 'Off-Road',
    difficulty: 'Fácil',
    laps: 2,
    reward: 11800,
    description: 'Circuito misto pela mata atlântica norte atrás da Praia do Sol, passando por sítios e curvas de terra batida.',
    closed: true,
    mapPos: { x: 860, z: -915 },
    opponents: ['fiamma-vitta', 'volker-foot', 'bellier-67'],
    checkpoints: [
      { x: 600, z: -710 },
      { x: 655, z: -835 },
      { x: 860, z: -915 },
      { x: 1110, z: -885 },
      { x: 1260, z: -750 },
      { x: 1150, z: -665 },
      { x: 945, z: -710 },
    ],
  },
  {
    id: 'rally-bosque-aeroporto',
    name: 'Rally da Várzea & Aeroporto',
    city: 'São Jerônimo → Aramar',
    type: 'Off-Road',
    difficulty: 'Médio',
    laps: 1,
    reward: 12600,
    description: 'Desça a mata sudoeste de São Jerônimo em trilhas sinuosas de barro até a pista do Aeroporto de Aramar.',
    closed: false,
    mapPos: { x: -1160, z: 330 },
    opponents: ['volker-cargo', 'guara-nexus', 'fiamma-polia'],
    checkpoints: [
      { x: -1180, z: 155 },
      { x: -1160, z: 330 },
      { x: -1290, z: 495 },
      { x: -990, z: 685 },
      { x: -860, z: 810 },
      { x: -645, z: 865 },
      { x: -575, z: 700 },
      { x: -345, z: 620 },
      { x: -120, z: 555 },
    ],
  },
  {
    id: 'grande-rally-offroad',
    name: 'Grande Rally das Matas',
    city: 'Serra → Bosque → Barra',
    type: 'Off-Road',
    difficulty: 'Difícil',
    laps: 1,
    reward: 21500,
    description: 'Travessia off-road ligando todos os trechos de terra da Serra Oeste, Bosque Central e Mata Norte da Barra!',
    closed: false,
    mapPos: { x: -985, z: -490 },
    opponents: ['norland-convoy', 'volker-monarca', 'guara-astrikos'],
    checkpoints: [
      { x: -1305, z: -355 },
      { x: -1140, z: -405 },
      { x: -985, z: -490 },
      { x: -920, z: -610 },
      { x: -740, z: -600 },
      { x: -480, z: -600 },
      { x: -480, z: -390 },
      { x: -470, z: -245 },
      { x: -320, z: -260 },
      { x: -40, z: -270 },
      { x: 40, z: -390 },
      { x: 40, z: -830 },
      { x: 120, z: -830 },
      { x: 405, z: -665 },
      { x: 520, z: -810 },
      { x: 655, z: -835 },
      { x: 860, z: -915 },
      { x: 1110, z: -885 },
      { x: 1260, z: -750 },
      { x: 1150, z: -665 },
    ],
  },
  {
    id: 'subida-morro-oeste',
    name: 'Rali da Zona Rural da Serra do Jerônimo',
    city: 'Serra do Jerônimo',
    type: 'Off-Road',
    difficulty: 'Médio',
    laps: 2,
    reward: 14500,
    description: 'Circuito off-road pelos sítios, cercas e pela Capelinha da Serra Alta na zona rural da serra oeste.',
    closed: true,
    mapPos: { x: -1565, z: 10 },
    opponents: ['norland-flor', 'volker-crisolina', 'guara-brisa'],
    checkpoints: [
      { x: -1440, z: -45 },
      { x: -1565, z: 10 },
      { x: -1555, z: -165 },
      { x: -1515, z: -315 },
      { x: -1305, z: -355 },
      { x: -1152, z: -383 },
      { x: -1180, z: -245 },
      { x: -1180, z: -45 },
    ],
  },
  {
    id: 'circuito-crista-morro',
    name: 'Desafio da Crista da Serra',
    city: 'Serra do Jerônimo → Imaculada',
    type: 'Off-Road',
    difficulty: 'Difícil',
    laps: 1,
    reward: 17800,
    description: 'Estágio de rallye completo pela zona rural da serra, do pé da serra ao sul até a crista noroeste e as fazendas de Imaculada.',
    closed: false,
    mapPos: { x: -1395, z: -515 },
    opponents: ['volker-monarca', 'norland-convoy', 'guara-astrikos'],
    checkpoints: [
      { x: -1290, z: 495 },
      { x: -1510, z: 365 },
      { x: -1430, z: 220 },
      { x: -1545, z: 165 },
      { x: -1565, z: 10 },
      { x: -1515, z: -315 },
      { x: -1305, z: -355 },
      { x: -1395, z: -515 },
      { x: -1325, z: -670 },
      { x: -1190, z: -785 },
      { x: -1210, z: -960 },
      { x: -970, z: -1015 },
      { x: -660, z: -1035 },
      { x: -535, z: -945 },
      { x: -215, z: -915 },
      { x: 120, z: -830 },
    ],
  },
  {
    id: 'rally-sertao-norte',
    name: 'Rallye do Sertão Norte & Delta',
    city: 'Imaculada → Barra',
    type: 'Off-Road',
    difficulty: 'Difícil',
    laps: 1,
    reward: 18400,
    description: 'Especial de rallye em alta velocidade pelas fazendas do Sertão Norte, campos do Delta e estradas de terra atrás da Praia do Sol.',
    closed: false,
    mapPos: { x: -340, z: -1035 },
    opponents: ['guara-astrikos', 'volker-monarca', 'norland-convoy'],
    checkpoints: [
      { x: -660, z: -1035 },
      { x: -535, z: -945 },
      { x: -340, z: -1035 },
      { x: -120, z: -1035 },
      { x: 85, z: -965 },
      { x: 120, z: -830 },
      { x: 405, z: -665 },
      { x: 520, z: -810 },
      { x: 545, z: -975 },
      { x: 760, z: -1010 },
      { x: 995, z: -985 },
      { x: 1110, z: -885 },
      { x: 1260, z: -750 },
      { x: 1150, z: -665 },
    ],
  },
  {
    id: 'rally-horto-varzea',
    name: 'Rallye da Várzea & Aramar Sul',
    city: 'São Jerônimo → Aramar',
    type: 'Off-Road',
    difficulty: 'Fácil',
    laps: 1,
    reward: 11400,
    description: 'Roteiro misto pelo Vale Sul de São Jerônimo, baixada da serra e várzea do aeroporto chegando aos bairros residenciais de Aramar Sul.',
    closed: false,
    mapPos: { x: -890, z: 320 },
    opponents: ['guara-brisa', 'fiamma-vitta', 'volker-crisolina'],
    checkpoints: [
      { x: -585, z: 155 },
      { x: -725, z: 265 },
      { x: -890, z: 320 },
      { x: -1060, z: 275 },
      { x: -1160, z: 330 },
      { x: -1290, z: 495 },
      { x: -990, z: 685 },
      { x: -945, z: 860 },
      { x: -760, z: 975 },
      { x: -485, z: 1005 },
      { x: -245, z: 950 },
      { x: 130, z: 915 },
      { x: 190, z: 835 },
      { x: 410, z: 745 },
      { x: 410, z: 655 },
    ],
  },
  {
    id: 'circuito-fazendas-norte',
    name: 'Circuito das Fazendas do Norte',
    city: 'Imaculada → Barra (Rural)',
    type: 'Off-Road',
    difficulty: 'Médio',
    laps: 1,
    reward: 15800,
    description: 'Cruze a nova Ponte Rural do Delta Norte entre celeiros, silos e plantações atrás de Imaculada e Praia do Sol.',
    closed: true,
    mapPos: { x: 245, z: -1025 },
    opponents: ['norland-convoy', 'volker-monarca', 'guara-brisa'],
    checkpoints: [
      { x: -120, z: -1035 },
      { x: 85, z: -965 },
      { x: 245, z: -1025 },
      { x: 410, z: -1020 },
      { x: 545, z: -975 },
      { x: 520, z: -810 },
      { x: 405, z: -665 },
      { x: 120, z: -830 },
      { x: -215, z: -915 },
    ],
  },
  {
    id: 'rali-horto-praia-sul',
    name: 'Avenida Atlântica · Orla de Aramar',
    city: 'Aramar',
    type: 'Ponto a Ponto',
    difficulty: 'Médio',
    laps: 1,
    reward: 12800,
    description: 'Acelere à beira-mar por toda a nova Orla de Aramar, da Avenida Atlântica ao calçadão da Orla Leste.',
    closed: false,
    mapPos: { x: 445, z: 948 },
    opponents: ['fiamma-stello', 'guara-nexus', 'volker-vertice'],
    checkpoints: [
      { x: 130, z: 915 },
      { x: 130, z: 948 },
      { x: 385, z: 948 },
      { x: 500, z: 948 },
      { x: 610, z: 948 },
      { x: 610, z: 740 },
      { x: 545, z: 660 },
      { x: 645, z: 545 },
      { x: 845, z: 443 },
      { x: 845, z: 355 },
      { x: 845, z: 250 },
      { x: 735, z: 250 },
    ],
  },
  // ==================== NOVAS CORRIDAS DAS CIDADES DO INTERIOR ====================
  {
    id: 'volta-matriz-sao-jeronimo',
    name: 'Volta da Oficina & Matriz',
    city: 'São Jerônimo',
    type: 'Circuito',
    difficulty: 'Fácil',
    laps: 2,
    reward: 7800,
    description: 'Circuito rápido saindo da Oficina São Jerônimo, passando pelas ruas residenciais e contornando a Igreja Matriz.',
    closed: true,
    mapPos: { x: -940, z: -145 },
    opponents: ['fiamma-polia', 'volker-foot', 'bellier-67'],
    checkpoints: [
      { x: -940, z: -145 },
      { x: -700, z: -145 },
      { x: -700, z: -45 },
      { x: -585, z: -45 },
      { x: -585, z: 55 },
      { x: -820, z: 55 },
      { x: -1060, z: 55 },
      { x: -1060, z: -145 },
    ],
  },
  {
    id: 'arrancada-avenida-sj',
    name: 'Racha da Reta Colonial (SJ)',
    city: 'São Jerônimo',
    type: 'Arrancada',
    difficulty: 'Fácil',
    laps: 1,
    reward: 5800,
    description: 'Duelo direto lado a lado na reta principal de São Jerônimo em frente à oficina.',
    closed: false,
    topDownCamera: true,
    gridStyle: 'side_by_side',
    mapPos: { x: -1160, z: -145 },
    opponents: ['fiamma-vitta', 'guara-classico', 'volker-tuli'],
    checkpoints: [
      { x: -1160, z: -145 },
      { x: -940, z: -145 },
      { x: -715, z: -145 },
    ],
  },
  {
    id: 'circuito-centro-imaculada',
    name: 'Circuito Comercial de Imaculada',
    city: 'Imaculada das Pedras',
    type: 'Circuito',
    difficulty: 'Fácil',
    laps: 2,
    reward: 8600,
    description: 'Costure os quarteirões comerciais, residenciais e históricos de Imaculada das Pedras em curvas de 90 graus.',
    closed: true,
    mapPos: { x: -350, z: -600 },
    opponents: ['rivelle-lino', 'norland-kabo', 'fiamma-sereno'],
    checkpoints: [
      { x: -350, z: -600 },
      { x: -90, z: -600 },
      { x: -90, z: -390 },
      { x: -480, z: -390 },
      { x: -610, z: -485 },
      { x: -610, z: -715 },
      { x: -350, z: -715 },
    ],
  },
  {
    id: 'sprint-imaculada-sj',
    name: 'Descida Industrial: Imaculada → SJ',
    city: 'Imaculada → São Jerônimo',
    type: 'Ponto a Ponto',
    difficulty: 'Médio',
    laps: 1,
    reward: 10800,
    description: 'Largada entre as chaminés de Imaculada descendo direto para os paralelepípedos históricos de São Jerônimo.',
    closed: false,
    mapPos: { x: -220, z: -830 },
    opponents: ['fiamma-dardo', 'guara-nexus', 'volker-cargo'],
    checkpoints: [
      { x: -220, z: -830 },
      { x: -610, z: -830 },
      { x: -610, z: -600 },
      { x: -480, z: -600 },
      { x: -480, z: -390 },
      { x: -470, z: -245 },
      { x: -585, z: -45 },
      { x: -820, z: 55 },
      { x: -1060, z: 155 },
    ],
  },
  {
    id: 'circuito-oeste-barra',
    name: 'Circuito das Docas & Oeste (Barra)',
    city: 'Barra dos Mangues',
    type: 'Circuito',
    difficulty: 'Médio',
    laps: 2,
    reward: 10400,
    description: 'Percorra o setor oeste recém-conectado da Barra dos Mangues, cruzando a SE-200 até o cais e a zona comercial.',
    closed: true,
    mapPos: { x: 600, z: -395 },
    opponents: ['bellier-elan', 'norland-flor', 'volker-vertice'],
    checkpoints: [
      { x: 600, z: -395 },
      { x: 600, z: -605 },
      { x: 830, z: -605 },
      { x: 945, z: -500 },
      { x: 945, z: -305 },
      { x: 715, z: -305 },
      { x: 600, z: -305 },
    ],
  },
  {
    id: 'arrancada-beira-barra',
    name: 'Tiro Rápido da Barra (Orla)',
    city: 'Barra dos Mangues',
    type: 'Arrancada',
    difficulty: 'Médio',
    laps: 1,
    reward: 7400,
    description: 'Reta rápida de 460m na avenida central de Barra dos Mangues rumo à Praia do Sol.',
    closed: false,
    topDownCamera: true,
    gridStyle: 'side_by_side',
    mapPos: { x: 720, z: -605 },
    opponents: ['fiamma-dardo', 'guara-nexus', 'rivelle-lino'],
    checkpoints: [
      { x: 715, z: -605 },
      { x: 945, z: -605 },
      { x: 1175, z: -605 },
    ],
  },
  // ==================== AUTÓDROMO INTERNACIONAL COSTA DE ARAMAR (6 VARIEDADES / CATEGORIAS) ====================
  {
    id: 'autodromo-alta-velocidade',
    name: 'GP Anel de Alta Velocidade (Superesportivos)',
    city: 'Autódromo Costa de Aramar',
    type: 'Circuito',
    difficulty: 'Difícil',
    laps: 6,
    reward: 24000,
    description: 'Traçado externo completo de 1,52 km sem chicanes: pé no fundo na reta principal, Curva da Baía e hairpin oeste em 6 voltas eletrizantes.',
    closed: true,
    mapPos: { x: -568, z: 580 },
    opponents: ['guara-imperador', 'fiamma-furia', 'volker-sprint-gte', 'guara-vektor-rs'],
    checkpoints: [
      { x: -640, z: 598 },
      { x: -495, z: 562 },
      { x: -375, z: 528 },
      { x: -245, z: 495 },
      { x: -200, z: 425 },
      { x: -205, z: 345 },
      { x: -290, z: 318 },
      { x: -380, z: 350 },
      { x: -480, z: 410 },
      { x: -600, z: 468 },
      { x: -725, z: 518 },
      { x: -835, z: 575 },
      { x: -850, z: 615 },
    ],
  },
  {
    id: 'autodromo-endurance',
    name: 'Endurance da Costa (10 Voltas · GT)',
    city: 'Autódromo Costa de Aramar',
    type: 'Circuito',
    difficulty: 'Difícil',
    laps: 10,
    reward: 42000,
    description: 'Maratona de resistência em 10 voltas no anel externo de alta velocidade. Administre o dano, os pneus e o nitro até a bandeirada!',
    closed: true,
    mapPos: { x: -725, z: 518 },
    opponents: ['guara-supremo', 'guara-tempest', 'norland-valkir', 'volker-monarca'],
    checkpoints: [
      { x: -640, z: 598 },
      { x: -495, z: 562 },
      { x: -375, z: 528 },
      { x: -245, z: 495 },
      { x: -200, z: 425 },
      { x: -205, z: 345 },
      { x: -290, z: 318 },
      { x: -380, z: 350 },
      { x: -480, z: 410 },
      { x: -600, z: 468 },
      { x: -725, z: 518 },
      { x: -835, z: 575 },
      { x: -850, z: 615 },
    ],
  },
  {
    id: 'autodromo-gp-tecnico',
    name: 'GP Técnico da Baía (Esportivos & Cupês)',
    city: 'Autódromo Costa de Aramar',
    type: 'Circuito',
    difficulty: 'Médio',
    laps: 5,
    reward: 19500,
    description: 'Combina a reta principal e o hairpin oeste com a Chicane da Baía no setor leste. Frenagem tardia e retomada forte!',
    closed: true,
    mapPos: { x: -295, z: 390 },
    opponents: ['fiamma-dardo', 'guara-astrikos', 'volker-vertice', 'austrino-cuguar'],
    checkpoints: [
      { x: -640, z: 598 },
      { x: -495, z: 562 },
      { x: -375, z: 528 },
      { x: -245, z: 495 },
      { x: -255, z: 445 },
      { x: -295, z: 390 },
      { x: -290, z: 318 },
      { x: -380, z: 350 },
      { x: -480, z: 410 },
      { x: -600, z: 468 },
      { x: -725, z: 518 },
      { x: -850, z: 615 },
    ],
  },
  {
    id: 'autodromo-nacional-leste',
    name: 'Copa Nacional Leste (Populares & Clássicos)',
    city: 'Autódromo Costa de Aramar',
    type: 'Circuito',
    difficulty: 'Fácil',
    laps: 8,
    reward: 11500,
    description: 'Circuito leste rápido e compacto com 8 voltas em pelotão cerrado, passando pelo Miolo Técnico e a Curva Leste.',
    closed: true,
    mapPos: { x: -205, z: 345 },
    opponents: ['fiamma-polia', 'guara-classico', 'volker-foot', 'bellier-67'],
    checkpoints: [
      { x: -375, z: 528 },
      { x: -245, z: 495 },
      { x: -200, z: 425 },
      { x: -205, z: 345 },
      { x: -290, z: 318 },
      { x: -380, z: 350 },
      { x: -332, z: 398 },
      { x: -385, z: 440 },
      { x: -342, z: 482 },
    ],
  },
  {
    id: 'autodromo-club-drift',
    name: 'Copa Club & Drift Oeste (JDM & RWD)',
    city: 'Autódromo Costa de Aramar',
    type: 'Circuito',
    difficulty: 'Médio',
    laps: 7,
    reward: 14800,
    description: '7 voltas rápidas no setor oeste usando o Atalho Club e o grande hairpin de raio longo — perfeito para drift e cupês médios.',
    closed: true,
    mapPos: { x: -835, z: 575 },
    opponents: ['guara-monzera', 'guara-cheva', 'rivelle-megan', 'fiamma-stello'],
    checkpoints: [
      { x: -640, z: 598 },
      { x: -495, z: 562 },
      { x: -518, z: 526 },
      { x: -572, z: 512 },
      { x: -600, z: 468 },
      { x: -725, z: 518 },
      { x: -835, z: 575 },
      { x: -850, z: 615 },
    ],
  },
  {
    id: 'autodromo-misto-utilitarios',
    name: 'Desafio Utilitários & SUVs (Miolo Central)',
    city: 'Autódromo Costa de Aramar',
    type: 'Circuito',
    difficulty: 'Médio',
    laps: 6,
    reward: 13500,
    description: 'Circuito interno técnico de 6 voltas unindo o Miolo Técnico Leste ao Atalho Club Oeste. Disputa de torque e estabilidade!',
    closed: true,
    mapPos: { x: -480, z: 410 },
    opponents: ['norland-convoy', 'norland-axis', 'volker-cargo', 'volker-soberano'],
    checkpoints: [
      { x: -495, z: 562 },
      { x: -375, z: 528 },
      { x: -342, z: 482 },
      { x: -385, z: 440 },
      { x: -332, z: 398 },
      { x: -380, z: 350 },
      { x: -480, z: 410 },
      { x: -600, z: 468 },
      { x: -572, z: 512 },
      { x: -518, z: 526 },
    ],
  },
  // ---- EXPANSÃO DE IMACULADA LESTE & COSTA SUDOESTE ----
  {
    id: 'circuito-imaculada-leste',
    name: 'Circuito Imaculada Leste & Orla do Rio',
    city: 'Imaculada das Pedras',
    type: 'Circuito',
    difficulty: 'Médio',
    laps: 3,
    reward: 14200,
    description: 'Cruza os novos quarteirões comerciais e históricos a leste de Imaculada, descendo até a orla sul do Rio Aramar.',
    closed: true,
    mapPos: { x: 170, z: -485 },
    opponents: ['guara-vektor-rs', 'fiamma-dardo', 'norland-axis'],
    checkpoints: [
      { x: -90, z: -600 },
      { x: 40, z: -600 },
      { x: 170, z: -600 },
      { x: 170, z: -390 },
      { x: 170, z: -285 },
      { x: 40, z: -285 },
      { x: 40, z: -180 },
      { x: -220, z: -180 },
      { x: -220, z: -390 },
      { x: -90, z: -390 },
    ],
  },
  {
    id: 'rally-costa-sudoeste',
    name: 'Rallye da Costa Sudoeste & Dunas',
    city: 'Costa Sudoeste',
    type: 'Off-Road',
    difficulty: 'Médio',
    laps: 2,
    reward: 12800,
    description: 'Aceleração nas areias e dunas da Praia Sudoeste, ligando o asfalto beira-mar à trilha de terra entre os coqueiros.',
    closed: true,
    mapPos: { x: -1055, z: 1075 },
    opponents: ['guara-brisa', 'volker-crisolina', 'norland-flor'],
    checkpoints: [
      { x: -1225, z: 1015 },
      { x: -1365, z: 1068 },
      { x: -1160, z: 1096 },
      { x: -895, z: 1055 },
      { x: -760, z: 975 },
      { x: -485, z: 1005 },
      { x: -375, z: 965 },
      { x: -510, z: 1075 },
      { x: -790, z: 1085 },
      { x: -1055, z: 1075 },
    ],
  },
  {
    id: 'sprint-morro-costa-sw',
    name: 'Baixada da Serra → Costa Sudoeste',
    city: 'Serra do Jerônimo → Costa Sudoeste',
    type: 'Ponto a Ponto',
    difficulty: 'Médio',
    laps: 1,
    reward: 11200,
    description: 'Descida rápida pela Baixada da Serra cruzando a nova Ponte da Praia Sudoeste até a vila costeira.',
    closed: false,
    mapPos: { x: -1360, z: 825 },
    opponents: ['guara-astrikos', 'fiamma-stello', 'volker-cargo'],
    checkpoints: [
      { x: -1585, z: 515 },
      { x: -1480, z: 650 },
      { x: -1360, z: 825 },
      { x: -1225, z: 1015 },
      { x: -1055, z: 1075 },
      { x: -790, z: 1085 },
      { x: -510, z: 1075 },
      { x: -375, z: 965 },
    ],
  },
];

export const RACE_EVENTS: RaceEvent[] = RAW_RACES.map((ev) => {
  // Drag strip on airport runway is a pure straight line
  const routePath =
    ev.type === 'Arrancada'
      ? sampleStraightPolyline(ev.checkpoints, 16)
      : computeRoadRoute(ev.checkpoints, ev.closed);
  const checkpoints =
    ev.type === 'Arrancada'
      ? ev.checkpoints
      : enrichCheckpointsWithCurves(ev.checkpoints, routePath, ev.closed);
  const p0 = routePath[0] ?? checkpoints[0];
  const p1 = routePath[1] ?? checkpoints[1] ?? p0;
  const startHeading = Math.atan2(p1.x - p0.x, p1.z - p0.z);
  return {
    ...ev,
    checkpoints,
    routePath,
    startHeading,
  };
});

export function getRoadJunctions(): Array<{ x: number; z: number; radius: number; y: number; surface: 'asphalt' | 'cobble' | 'dirt' }> {
  const junctions: Array<{ x: number; z: number; radius: number; y: number; surface: 'asphalt' | 'cobble' | 'dirt' }> = [];
  // Matches worldBuilder getRoadY() exactly so junction pads sit cleanly 0.008m above crossing urban roads
  // without z-fighting or getting buried beneath primary roads!
  const tierY = (tier: RoadSegment['tier'], idx: number) =>
    tier === 'highway'
      ? 0.24
      : tier === 'racetrack'
      ? 0.215
      : tier === 'runway'
      ? 0.19
      : tier === 'primary'
      ? 0.165 + (idx % 10) * 0.001
      : tier === 'secondary'
      ? 0.145 + (idx % 10) * 0.001
      : tier === 'dirt'
      ? 0.112 + (idx % 10) * 0.001
      : 0.125 + (idx % 10) * 0.001;

  const pushUnique = (x: number, z: number, radius: number, y: number, surface: 'asphalt' | 'cobble' | 'dirt') => {
    for (let i = 0; i < junctions.length; i++) {
      const j = junctions[i];
      if (Math.hypot(j.x - x, j.z - z) < Math.max(j.radius, radius) * 1.15) {
        j.radius = Math.max(j.radius, radius);
        j.y = Math.max(j.y, y);
        if (surface === 'asphalt') j.surface = 'asphalt';
        else if (surface === 'cobble' && j.surface === 'dirt') j.surface = 'cobble';
        return;
      }
    }
    junctions.push({ x, z, radius, y, surface });
  };

  for (let i = 0; i < ROAD_NETWORK.length; i++) {
    const rA = ROAD_NETWORK[i];
    const ptsA = rA.points;
    const countA = rA.closed ? ptsA.length : ptsA.length - 1;
    for (let j = i + 1; j < ROAD_NETWORK.length; j++) {
      const rB = ROAD_NETWORK[j];
      const ptsB = rB.points;
      const countB = rB.closed ? ptsB.length : ptsB.length - 1;

      for (let a = 0; a < countA; a++) {
        const p1 = ptsA[a];
        const p2 = ptsA[(a + 1) % ptsA.length];
        for (let b = 0; b < countB; b++) {
          const q1 = ptsB[b];
          const q2 = ptsB[(b + 1) % ptsB.length];
          const bothDirt = rA.surface === 'dirt' && rB.surface === 'dirt';
          const oneDirtOnePaved = (rA.surface === 'dirt') !== (rB.surface === 'dirt');
          if (oneDirtOnePaved) continue; // Dirt trails naturally tuck under paved road edges without protruding asphalt pads

          if (Math.hypot(p1.x - q1.x, p1.z - q1.z) < 8 && !isWaterAt(p1.x, p1.z)) {
            const topY = Math.max(tierY(rA.tier, i), tierY(rB.tier, j));
            const isHw = rA.tier === 'highway' || rB.tier === 'highway';
            pushUnique(
              p1.x,
              p1.z,
              Math.max(rA.width, rB.width) * 0.62,
              isHw ? 0.232 : topY + 0.008,
              bothDirt ? 'dirt' : rA.surface === 'cobble' && rB.surface === 'cobble' ? 'cobble' : 'asphalt'
            );
          } else if (distToSegment((p1.x + p2.x) * 0.5, (p1.z + p2.z) * 0.5, q1.x, q1.z, q2.x, q2.z) < 9.5) {
            const jx = (p1.x + p2.x + q1.x + q2.x) * 0.25;
            const jz = (p1.z + p2.z + q1.z + q2.z) * 0.25;
            if (!isWaterAt(jx, jz)) {
              const topY = Math.max(tierY(rA.tier, i), tierY(rB.tier, j));
              const isHw = rA.tier === 'highway' || rB.tier === 'highway';
              pushUnique(
                jx,
                jz,
                Math.max(rA.width, rB.width) * 0.62,
                isHw ? 0.232 : topY + 0.008,
                bothDirt ? 'dirt' : rA.surface === 'cobble' && rB.surface === 'cobble' ? 'cobble' : 'asphalt'
              );
            }
          }
        }
      }
    }
  }
  return junctions;
}
