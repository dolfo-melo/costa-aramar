import { getClosestRoadPose, isWaterAt } from './worldLayout';

export interface StuntRamp {
  id: string;
  name: string;
  region: string;
  x: number;
  z: number;
  /** Direction (radians, atan2(dx, dz)) that cars launch toward */
  yaw: number;
  width: number;
  length: number;
  height: number;
  targetDist: number;
  reward: number;
}

export interface SmashBillboard {
  id: string;
  name: string;
  region: string;
  x: number;
  z: number;
  /** Facing rotation (radians, atan2(dx, dz)) of front face */
  yaw: number;
  reward: number;
  accentColor: string;
  slogan: string;
}

const RAW_STUNT_RAMPS: StuntRamp[] = [
  // Aramar & Coast
  {
    id: 'ramp-orla-aramar',
    name: 'Salto da Orla Sul',
    region: 'Aramar',
    x: 420,
    z: 695,
    yaw: Math.PI * 0.48,
    width: 9.5,
    length: 16,
    height: 3.8,
    targetDist: 34,
    reward: 2400,
  },
  {
    id: 'ramp-horto-sul',
    name: 'Rampa de Aramar Sul',
    region: 'Aramar Sul',
    x: 255,
    z: 830,
    yaw: -Math.PI * 0.4,
    width: 9.5,
    length: 15,
    height: 3.6,
    targetDist: 32,
    reward: 2200,
  },
  {
    id: 'ramp-costa-sw-dunas',
    name: 'Salto das Dunas SW',
    region: 'Costa Sudoeste',
    x: -985,
    z: 1058,
    yaw: -Math.PI * 0.5,
    width: 10.5,
    length: 16,
    height: 4.1,
    targetDist: 38,
    reward: 2600,
  },
  {
    id: 'ramp-praia-sw-oeste',
    name: 'Voo da Foz Sudoeste',
    region: 'Costa Sudoeste',
    x: -1295,
    z: 1042,
    yaw: Math.PI * 0.5,
    width: 10,
    length: 15,
    height: 3.7,
    targetDist: 34,
    reward: 2400,
  },
  {
    id: 'ramp-autodromo-ext',
    name: 'Rampa do Paddock',
    region: 'Autódromo',
    x: -255,
    z: 595,
    yaw: -Math.PI * 0.46,
    width: 9.5,
    length: 15,
    height: 3.6,
    targetDist: 35,
    reward: 2500,
  },
  {
    id: 'ramp-aeroporto-leste',
    name: 'Decolagem da Pista',
    region: 'Aeroporto',
    x: -365,
    z: 745,
    yaw: -Math.PI * 0.38,
    width: 11,
    length: 18,
    height: 4.3,
    targetDist: 44,
    reward: 3200,
  },

  // São Jerônimo & Serra Oeste
  {
    id: 'ramp-serra-alta',
    name: 'Salto da Serra Alta',
    region: 'São Jerônimo',
    x: -1495,
    z: 35,
    yaw: Math.PI * 0.92,
    width: 9.5,
    length: 15,
    height: 4.2,
    targetDist: 40,
    reward: 3000,
  },
  {
    id: 'ramp-vale-sj-sul',
    name: 'Rampa do Vale Sul',
    region: 'São Jerônimo',
    x: -1020,
    z: 355,
    yaw: Math.PI * 0.42,
    width: 9.5,
    length: 15,
    height: 3.6,
    targetDist: 32,
    reward: 2200,
  },
  {
    id: 'ramp-morro-nw',
    name: 'Salto da Serra Noroeste',
    region: 'Serra do Jerônimo',
    x: -1045,
    z: -955,
    yaw: Math.PI * 0.52,
    width: 10,
    length: 16,
    height: 4.3,
    targetDist: 42,
    reward: 3100,
  },
  {
    id: 'ramp-sj-entrada-norte',
    name: 'Rampa da Encosta Norte',
    region: 'São Jerônimo',
    x: -1285,
    z: -395,
    yaw: 0.1,
    width: 9.5,
    length: 15,
    height: 3.8,
    targetDist: 36,
    reward: 2600,
  },

  // Imaculada das Pedras & Sertão Norte
  {
    id: 'ramp-imac-industrial',
    name: 'Salto do Pátio Industrial',
    region: 'Imaculada',
    x: -165,
    z: -905,
    yaw: Math.PI * 0.5,
    width: 10.5,
    length: 16,
    height: 4.0,
    targetDist: 38,
    reward: 2800,
  },
  {
    id: 'ramp-sertao-norte',
    name: 'Rampa do Sertão',
    region: 'Sertão Norte',
    x: 205,
    z: -1012,
    yaw: Math.PI * 0.48,
    width: 10,
    length: 15,
    height: 3.9,
    targetDist: 36,
    reward: 2600,
  },
  {
    id: 'ramp-imac-orla-rio',
    name: 'Salto da Margem do Rio',
    region: 'Imaculada',
    x: 245,
    z: -345,
    yaw: -Math.PI * 0.44,
    width: 9.5,
    length: 15,
    height: 3.6,
    targetDist: 34,
    reward: 2500,
  },

  // Barra dos Mangues & Delta
  {
    id: 'ramp-delta-norte',
    name: 'Salto do Delta Norte',
    region: 'Delta Norte',
    x: 645,
    z: -945,
    yaw: Math.PI * 0.65,
    width: 10,
    length: 16,
    height: 3.9,
    targetDist: 36,
    reward: 2700,
  },
  {
    id: 'ramp-praia-sol',
    name: 'Voo da Praia do Sol',
    region: 'Barra dos Mangues',
    x: 1185,
    z: -718,
    yaw: Math.PI * 0.44,
    width: 10,
    length: 16,
    height: 4.0,
    targetDist: 38,
    reward: 2800,
  },
  {
    id: 'ramp-mangue-oeste',
    name: 'Rampa do Manguezal',
    region: 'Reserva de Mangue',
    x: 495,
    z: -145,
    yaw: -Math.PI * 0.08,
    width: 9.5,
    length: 15,
    height: 3.7,
    targetDist: 35,
    reward: 2500,
  },
];

export const SMASH_BILLBOARDS: SmashBillboard[] = [
  // Aramar & South
  { id: 'bb-aramar-1', name: 'Outdoor Orla Sul', region: 'Aramar', x: 468, z: 697, yaw: -Math.PI * 0.5, reward: 1800, accentColor: '#f59e0b', slogan: 'QUEBRE!' },
  { id: 'bb-aramar-2', name: 'Outdoor Av. SE-200', region: 'Aramar Sul', x: 168, z: 865, yaw: 0.64, reward: 1600, accentColor: '#fb7185', slogan: 'ARAMAR!' },
  { id: 'bb-aramar-3', name: 'Outdoor Porto Leste', region: 'Aramar', x: 645, z: 595, yaw: -0.7, reward: 1800, accentColor: '#f97316', slogan: 'ESTILHACE!' },
  { id: 'bb-aramar-4', name: 'Outdoor Av. Atlântica', region: 'Orla de Aramar', x: 355, z: 944, yaw: Math.PI * 0.5, reward: 1800, accentColor: '#0ea5e9', slogan: 'ORLA!' },
  { id: 'bb-aramar-5', name: 'Outdoor Paddock', region: 'Autódromo', x: -308, z: 602, yaw: Math.PI * 0.52, reward: 2000, accentColor: '#ef4444', slogan: 'PÉ NO FUNDO!' },
  { id: 'bb-aramar-6', name: 'Outdoor Aeroporto', region: 'Aeroporto', x: -418, z: 722, yaw: Math.PI * 0.62, reward: 2200, accentColor: '#38bdf8', slogan: 'DECOLOU!' },

  // Costa Sudoeste
  { id: 'bb-sw-1', name: 'Outdoor Dunas SW', region: 'Costa Sudoeste', x: -1038, z: 1058, yaw: Math.PI * 0.5, reward: 1900, accentColor: '#fb923c', slogan: 'PRAIA!' },
  { id: 'bb-sw-2', name: 'Outdoor Foz Sudoeste', region: 'Costa Sudoeste', x: -1245, z: 1042, yaw: -Math.PI * 0.5, reward: 1900, accentColor: '#facc15', slogan: 'QUEBRE!' },
  { id: 'bb-sw-3', name: 'Outdoor Trevo SW', region: 'Costa Sudoeste', x: -645, z: 1068, yaw: -Math.PI * 0.48, reward: 1700, accentColor: '#f43f5e', slogan: 'TURBO!' },

  // São Jerônimo & West Rural
  { id: 'bb-sj-1', name: 'Outdoor Serra Alta', region: 'São Jerônimo', x: -1482, z: -18, yaw: 0.08, reward: 2100, accentColor: '#f59e0b', slogan: 'SERRA!' },
  { id: 'bb-sj-2', name: 'Outdoor Subida Oeste', region: 'São Jerônimo', x: -1315, z: 185, yaw: -0.25, reward: 1700, accentColor: '#fb7185', slogan: 'QUEBRE!' },
  { id: 'bb-sj-3', name: 'Outdoor Vale Sul', region: 'São Jerônimo', x: -975, z: 332, yaw: -0.65, reward: 1800, accentColor: '#f97316', slogan: 'ACELERA!' },
  { id: 'bb-sj-4', name: 'Outdoor Encosta Norte', region: 'São Jerônimo', x: -1278, z: -348, yaw: Math.PI * 0.92, reward: 1800, accentColor: '#eab308', slogan: 'MANCOS!' },
  { id: 'bb-sj-5', name: 'Outdoor Serra NW', region: 'Serra do Jerônimo', x: -992, z: -958, yaw: -Math.PI * 0.5, reward: 2200, accentColor: '#ec4899', slogan: 'INSANO!' },

  // Imaculada das Pedras & North Rural
  { id: 'bb-imac-1', name: 'Outdoor Pátio Industrial', region: 'Imaculada', x: -112, z: -905, yaw: -Math.PI * 0.5, reward: 2000, accentColor: '#c084fc', slogan: 'DESTRUA!' },
  { id: 'bb-imac-2', name: 'Outdoor Acesso Oeste', region: 'Imaculada', x: -792, z: -852, yaw: 0.35, reward: 1900, accentColor: '#a855f7', slogan: 'SE-200!' },
  { id: 'bb-imac-3', name: 'Outdoor Sertão Norte', region: 'Sertão Norte', x: 256, z: -1010, yaw: -Math.PI * 0.5, reward: 1900, accentColor: '#f59e0b', slogan: 'SERTÃO!' },
  { id: 'bb-imac-4', name: 'Outdoor Orla do Rio', region: 'Imaculada', x: 196, z: -332, yaw: 0.45, reward: 1800, accentColor: '#fb7185', slogan: 'QUEBRE!' },
  { id: 'bb-imac-5', name: 'Outdoor Rodovia Norte', region: 'Imaculada', x: -495, z: -315, yaw: 0.05, reward: 1700, accentColor: '#facc15', slogan: 'FURIOSOS!' },

  // Barra dos Mangues & Delta
  { id: 'bb-bm-1', name: 'Outdoor Delta Norte', region: 'Delta Norte', x: 688, z: -968, yaw: -0.95, reward: 2000, accentColor: '#34d399', slogan: 'DELTA!' },
  { id: 'bb-bm-2', name: 'Outdoor Praia do Sol', region: 'Barra dos Mangues', x: 1236, z: -708, yaw: -Math.PI * 0.55, reward: 2100, accentColor: '#10b981', slogan: 'PRAIA!' },
  { id: 'bb-bm-3', name: 'Outdoor Acesso Barra', region: 'Barra dos Mangues', x: 525, z: -632, yaw: -1.25, reward: 1800, accentColor: '#2dd4bf', slogan: 'BARRA!' },
  { id: 'bb-bm-4', name: 'Outdoor Mangue Oeste', region: 'Reserva de Mangue', x: 488, z: -96, yaw: Math.PI * 0.92, reward: 1800, accentColor: '#fb923c', slogan: 'QUEBRE!' },
  { id: 'bb-bm-5', name: 'Outdoor Porto da Barra', region: 'Barra dos Mangues', x: 1295, z: -468, yaw: 0.08, reward: 1900, accentColor: '#f43f5e', slogan: 'SMASH!' },
];

export const STUNT_RAMPS: StuntRamp[] = RAW_STUNT_RAMPS.map((r) => {
  const pose = getClosestRoadPose(r.x, r.z);
  const minClearance = r.width * 0.5 + 10.6;
  if (pose.dist >= minClearance) return r;

  // Compute road tangent & right-hand shoulder vector
  let rtx = Math.sin(pose.heading);
  let rtz = Math.cos(pose.heading);
  const wantX = Math.sin(r.yaw);
  const wantZ = Math.cos(r.yaw);
  if (rtx * wantX + rtz * wantZ < 0) {
    rtx = -rtx;
    rtz = -rtz;
  }
  const rx = -rtz;
  const rz = rtx;
  // Choose whichever side the original ramp was already leaning toward
  const sideDot = (r.x - pose.x) * rx + (r.z - pose.z) * rz;
  const preferredSign = sideDot >= 0 ? 1 : -1;
  const offset = minClearance + 1.2;

  let nx = pose.x + rx * offset * preferredSign;
  let nz = pose.z + rz * offset * preferredSign;
  if (isWaterAt(nx, nz)) {
    nx = pose.x - rx * offset * preferredSign;
    nz = pose.z - rz * offset * preferredSign;
  }
  return {
    ...r,
    x: nx,
    z: nz,
    yaw: Math.atan2(rtx, rtz),
  };
});

export interface RampSample {
  ramp: StuntRamp;
  /** Height offset above ground directly beneath the car */
  localY: number;
  /** Normalized progress along ramp length (0 = entry, 1 = launch lip) */
  t: number;
  /** World unit launch direction */
  fwdX: number;
  fwdZ: number;
  /** Pitch slope (radians) */
  slopeAngle: number;
}

/**
 * Checks whether (x, z) is on any jump ramp deck and returns the exact height
 * and slope for smooth physics lifting and parabolic launching.
 */
export function sampleRampAt(x: number, z: number): RampSample | null {
  for (let i = 0; i < STUNT_RAMPS.length; i++) {
    const r = STUNT_RAMPS[i];
    const dx = x - r.x;
    const dz = z - r.z;
    const halfW = r.width * 0.5 + 0.55;
    const halfL = r.length * 0.5 + 0.45;
    // Quick bounding circle cull
    const maxR = Math.max(halfW, halfL) + 1.5;
    if (dx * dx + dz * dz > maxR * maxR) continue;

    const sinY = Math.sin(r.yaw);
    const cosY = Math.cos(r.yaw);
    // Local forward along launch dir (sinY, cosY) and local right (cosY, -sinY)
    const along = dx * sinY + dz * cosY;
    const across = dx * cosY - dz * sinY;

    if (Math.abs(across) <= halfW && along >= -halfL && along <= halfL) {
      const t = Math.max(0, Math.min(1, (along + r.length * 0.5) / r.length));
      // Smooth curved kicker profile (gentle entry, crisp launch lip!)
      const localY = r.height * Math.pow(t, 1.32);
      const slopeTan = (1.32 * r.height * Math.pow(Math.max(0.08, t), 0.32)) / r.length;
      return {
        ramp: r,
        localY,
        t,
        fwdX: sinY,
        fwdZ: cosY,
        slopeAngle: Math.atan(slopeTan),
      };
    }
  }
  return null;
}
