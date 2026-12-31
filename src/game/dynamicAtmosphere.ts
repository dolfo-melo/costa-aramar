import * as THREE from 'three';
import type { FogLevel, TimeOfDay } from './engine';

/** Full 24-hour cycle in real-time seconds (6 minutes = 360 seconds). */
export const DAY_CYCLE_DURATION_SEC = 360;

interface AtmosphereKeyframe {
  /** Normalized time of day in [0, 1): 0.00 = 00:00, 0.25 = 06:00, 0.50 = 12:00, 0.75 = 18:00 */
  t: number;
  bg: number;
  fog: number;
  fogDensity: number;
  sunColor: number;
  sunIntensity: number;
  sunX: number;
  sunY: number;
  sunZ: number;
  hemiSky: number;
  hemiGround: number;
  hemiIntensity: number;
  exposure: number;
  lampEmissive: number;
  neonEmissive: number;
  windowEmissive: number;
  bloomStrength: number;
  lampHaloOpacity: number;
  skyTop: number;
  skyHorizon: number;
  skySun: number;
  nightFactor: number;
  headlightFactor: number;
}

// Smoothly interpolated keyframes around a full 24h cycle.
// Night is dark enough for headlights to carve the road, with subtle 2000s indigo horizon & restrained neon accents.
const KEYFRAMES: AtmosphereKeyframe[] = [
  {
    // 00:00 — Deep 2000s Midnight
    t: 0.0,
    bg: 0x0d1525,
    fog: 0x17243b,
    fogDensity: 0.00215,
    sunColor: 0x9bb4db,
    sunIntensity: 0.90,
    sunX: -75,
    sunY: 120,
    sunZ: -105,
    hemiSky: 0xb8c9df,
    hemiGround: 0x687587,
    hemiIntensity: 1.03,
    exposure: 1.27,
    lampEmissive: 3.40,
    neonEmissive: 0.55,
    windowEmissive: 1.95,
    bloomStrength: 0.05,
    lampHaloOpacity: 0.83,
    skyTop: 0x010209,
    skyHorizon: 0x0c1532,
    skySun: 0xa7ccff,
    nightFactor: 1.0,
    headlightFactor: 1.0,
  },
  {
    // 04:48 — Late Night / Pre-Dawn
    t: 0.20,
    bg: 0x091024,
    fog: 0x0f1833,
    fogDensity: 0.00208,
    sunColor: 0x829cd4,
    sunIntensity: 0.64,
    sunX: -165,
    sunY: 32,
    sunZ: -95,
    hemiSky: 0xa9bfdf,
    hemiGround: 0x617185,
    hemiIntensity: 0.93,
    exposure: 1.23,
    lampEmissive: 3.15,
    neonEmissive: 0.35,
    windowEmissive: 1.6,
    bloomStrength: 0.04,
    lampHaloOpacity: 0.76,
    skyTop: 0x05091a,
    skyHorizon: 0x1d294d,
    skySun: 0xffb38a,
    nightFactor: 0.88,
    headlightFactor: 0.94,
  },
  {
    // 06:30 — Sunrise (Dawn)
    t: 0.27,
    bg: 0xbd7c5d,
    fog: 0xc98867,
    fogDensity: 0.00178,
    sunColor: 0xffb878,
    sunIntensity: 1.85,
    sunX: -185,
    sunY: 42,
    sunZ: -70,
    hemiSky: 0xd19c85,
    hemiGround: 0x353728,
    hemiIntensity: 0.56,
    exposure: 1.00,
    lampEmissive: 0.6,
    neonEmissive: 0.15,
    windowEmissive: 0.08,
    bloomStrength: 0.02,
    lampHaloOpacity: 0.15,
    skyTop: 0x3a4778,
    skyHorizon: 0xf29f6d,
    skySun: 0xffdfa0,
    nightFactor: 0.26,
    headlightFactor: 0.42,
  },
  {
    // 09:00 — Morning Daylight
    t: 0.375,
    bg: 0xbdd6e4,
    fog: 0xc4d8e2,
    fogDensity: 0.00148,
    sunColor: 0xfff3dc,
    sunIntensity: 2.65,
    sunX: -115,
    sunY: 168,
    sunZ: -35,
    hemiSky: 0xd2ebff,
    hemiGround: 0x4c5636,
    hemiIntensity: 0.84,
    exposure: 1.03,
    lampEmissive: 0.05,
    neonEmissive: 0.02,
    windowEmissive: 0.0,
    bloomStrength: 0.0,
    lampHaloOpacity: 0.0,
    skyTop: 0x2a69ac,
    skyHorizon: 0xd4e4e8,
    skySun: 0xfff3c8,
    nightFactor: 0.0,
    headlightFactor: 0.0,
  },
  {
    // 13:00 — Bright Coastal Noon
    t: 0.54,
    bg: 0xbcd4e2,
    fog: 0xc2d8e4,
    fogDensity: 0.00142,
    sunColor: 0xfff5e0,
    sunIntensity: 2.85,
    sunX: 85,
    sunY: 205,
    sunZ: 95,
    hemiSky: 0xd6ecff,
    hemiGround: 0x4f5838,
    hemiIntensity: 0.88,
    exposure: 1.04,
    lampEmissive: 0.05,
    neonEmissive: 0.02,
    windowEmissive: 0.0,
    bloomStrength: 0.0,
    lampHaloOpacity: 0.0,
    skyTop: 0x2563a8,
    skyHorizon: 0xd6e5e9,
    skySun: 0xfff5cf,
    nightFactor: 0.0,
    headlightFactor: 0.0,
  },
  {
    // 17:45 — Golden-Hour Sunset (iconic Costa de Aramar look!)
    t: 0.74,
    bg: 0xc18b6c,
    fog: 0xc08f6f,
    fogDensity: 0.00115,
    sunColor: 0xffc48a,
    sunIntensity: 2.95,
    sunX: 190,
    sunY: 29,
    sunZ: 115,
    hemiSky: 0xf4c3a2,
    hemiGround: 0x626149,
    hemiIntensity: 0.92,
    exposure: 1.04,
    lampEmissive: 1.35,
    neonEmissive: 0.2,
    windowEmissive: 0.27,
    bloomStrength: 0.02,
    lampHaloOpacity: 0.33,
    skyTop: 0x694049,
    skyHorizon: 0xf29d66,
    skySun: 0xffdfaa,
    nightFactor: 0.30,
    headlightFactor: 0.50,
  },
  {
    // 19:20 — Deep Dusk / Blue Hour
    t: 0.805,
    bg: 0x141a36,
    fog: 0x1a2040,
    fogDensity: 0.00198,
    sunColor: 0x7b98e8,
    sunIntensity: 0.73,
    sunX: 175,
    sunY: 18,
    sunZ: 120,
    hemiSky: 0xadb9d9,
    hemiGround: 0x646d82,
    hemiIntensity: 0.95,
    exposure: 1.10,
    lampEmissive: 2.95,
    neonEmissive: 0.32,
    windowEmissive: 1.35,
    bloomStrength: 0.04,
    lampHaloOpacity: 0.68,
    skyTop: 0x0a1029,
    skyHorizon: 0x38284f,
    skySun: 0xff9b6b,
    nightFactor: 0.82,
    headlightFactor: 0.90,
  },
  {
    // 20:45 — Full Night
    t: 0.865,
    bg: 0x0d1525,
    fog: 0x17243b,
    fogDensity: 0.00215,
    sunColor: 0x9bb4db,
    sunIntensity: 0.83,
    sunX: -75,
    sunY: 120,
    sunZ: -105,
    hemiSky: 0xb8c9df,
    hemiGround: 0x687587,
    hemiIntensity: 1.00,
    exposure: 1.23,
    lampEmissive: 3.40,
    neonEmissive: 0.55,
    windowEmissive: 1.95,
    bloomStrength: 0.05,
    lampHaloOpacity: 0.83,
    skyTop: 0x010209,
    skyHorizon: 0x0c1532,
    skySun: 0xa7ccff,
    nightFactor: 1.0,
    headlightFactor: 1.0,
  },
  {
    // 24:00 — Wrap back to Midnight
    t: 1.0,
    bg: 0x0d1525,
    fog: 0x17243b,
    fogDensity: 0.00215,
    sunColor: 0x9bb4db,
    sunIntensity: 0.90,
    sunX: -75,
    sunY: 120,
    sunZ: -105,
    hemiSky: 0xb8c9df,
    hemiGround: 0x687587,
    hemiIntensity: 1.03,
    exposure: 1.27,
    lampEmissive: 3.40,
    neonEmissive: 0.55,
    windowEmissive: 1.95,
    bloomStrength: 0.05,
    lampHaloOpacity: 0.83,
    skyTop: 0x010209,
    skyHorizon: 0x0c1532,
    skySun: 0xa7ccff,
    nightFactor: 1.0,
    headlightFactor: 1.0,
  },
];

export interface AtmosphereState {
  bg: THREE.Color;
  fog: THREE.Color;
  fogDensity: number;
  sunColor: THREE.Color;
  sunIntensity: number;
  sunPos: THREE.Vector3;
  hemiSky: THREE.Color;
  hemiGround: THREE.Color;
  hemiIntensity: number;
  exposure: number;
  lampEmissive: number;
  neonEmissive: number;
  windowEmissive: number;
  bloomStrength: number;
  lampHaloOpacity: number;
  skyTop: THREE.Color;
  skyHorizon: THREE.Color;
  skySun: THREE.Color;
  nightFactor: number;
  headlightFactor: number;
  effectiveTimeOfDay: TimeOfDay;
  effectiveFogLevel: FogLevel;
  clockText: string;
}

const _cA = new THREE.Color();
const _cB = new THREE.Color();

export function createAtmosphereState(): AtmosphereState {
  return {
    bg: new THREE.Color(),
    fog: new THREE.Color(),
    fogDensity: 0.00115,
    sunColor: new THREE.Color(),
    sunIntensity: 2.95,
    sunPos: new THREE.Vector3(190, 50, 115),
    hemiSky: new THREE.Color(),
    hemiGround: new THREE.Color(),
    hemiIntensity: 0.92,
    exposure: 1.04,
    lampEmissive: 1.55,
    neonEmissive: 0.72,
    windowEmissive: 0.42,
    bloomStrength: 0.16,
    lampHaloOpacity: 0.34,
    skyTop: new THREE.Color(),
    skyHorizon: new THREE.Color(),
    skySun: new THREE.Color(),
    nightFactor: 0.3,
    headlightFactor: 0.5,
    effectiveTimeOfDay: 'sunset',
    effectiveFogLevel: 'medium',
    clockText: '17:45',
  };
}

function lerpColorHex(out: THREE.Color, aHex: number, bHex: number, alpha: number): void {
  _cA.setHex(aHex);
  _cB.setHex(bHex);
  out.copy(_cA).lerp(_cB, alpha);
}

/** Smooth organic dynamic fog multiplier oscillating gently between 0.52 (clear) and 1.60 (dense mist). */
export function sampleDynamicFogMult(weatherPhaseSec: number): number {
  const waveA = Math.sin(weatherPhaseSec * (Math.PI * 2 / 145)); // ~2m25s primary cycle
  const waveB = Math.sin(weatherPhaseSec * (Math.PI * 2 / 89) + 1.3); // secondary drift
  const norm = (waveA * 0.68 + waveB * 0.32 + 1) * 0.5; // 0..1
  return 0.52 + norm * 1.08;
}

export function timeOfDayToProgress(tod: TimeOfDay): number {
  if (tod === 'day') return 0.52;
  if (tod === 'night') return 0.96;
  return 0.74;
}

export function fogLevelToMult(level: FogLevel): number {
  if (level === 'light') return 0.54;
  if (level === 'dense') return 1.56;
  return 1.0;
}

export function fogMultToLevel(mult: number): FogLevel {
  if (mult < 0.78) return 'light';
  if (mult > 1.28) return 'dense';
  return 'medium';
}

export function formatDayClock(dayProgress: number): string {
  const wrapped = ((dayProgress % 1) + 1) % 1;
  const totalMinutes = Math.floor(wrapped * 24 * 60);
  const hh = Math.floor(totalMinutes / 60) % 24;
  const mm = totalMinutes % 60;
  return `${hh < 10 ? '0' : ''}${hh}:${mm < 10 ? '0' : ''}${mm}`;
}

export function sampleDynamicAtmosphere(
  dayProgress: number,
  fogMult: number,
  out: AtmosphereState
): void {
  const t = ((dayProgress % 1) + 1) % 1;

  let k0 = KEYFRAMES[0];
  let k1 = KEYFRAMES[KEYFRAMES.length - 1];
  for (let i = 0; i < KEYFRAMES.length - 1; i++) {
    if (t >= KEYFRAMES[i].t && t <= KEYFRAMES[i + 1].t) {
      k0 = KEYFRAMES[i];
      k1 = KEYFRAMES[i + 1];
      break;
    }
  }
  const span = Math.max(0.0001, k1.t - k0.t);
  const rawAlpha = (t - k0.t) / span;
  // Smoothstep eases transitions gently through dawn, dusk & midnight
  const a = rawAlpha * rawAlpha * (3 - 2 * rawAlpha);

  lerpColorHex(out.bg, k0.bg, k1.bg, a);
  lerpColorHex(out.fog, k0.fog, k1.fog, a);
  lerpColorHex(out.sunColor, k0.sunColor, k1.sunColor, a);
  lerpColorHex(out.hemiSky, k0.hemiSky, k1.hemiSky, a);
  lerpColorHex(out.hemiGround, k0.hemiGround, k1.hemiGround, a);
  lerpColorHex(out.skyTop, k0.skyTop, k1.skyTop, a);
  lerpColorHex(out.skyHorizon, k0.skyHorizon, k1.skyHorizon, a);
  lerpColorHex(out.skySun, k0.skySun, k1.skySun, a);

  // Subtle mist desaturation when fog grows dense (day/sunset gets softer; night stays moody dark!)
  if (fogMult > 1.05) {
    const mistBlend = Math.min(0.32, (fogMult - 1.05) * 0.45);
    const night = k0.nightFactor + (k1.nightFactor - k0.nightFactor) * a;
    _cA.setHex(night > 0.65 ? 0x09101f : 0xcad6dc);
    out.fog.lerp(_cA, mistBlend * (night > 0.65 ? 0.5 : 0.75));
    out.skyHorizon.lerp(_cA, mistBlend * 0.65);
  }

  out.fogDensity = (k0.fogDensity + (k1.fogDensity - k0.fogDensity) * a) * fogMult;
  out.sunIntensity = k0.sunIntensity + (k1.sunIntensity - k0.sunIntensity) * a;
  out.sunPos.set(
    k0.sunX + (k1.sunX - k0.sunX) * a,
    k0.sunY + (k1.sunY - k0.sunY) * a,
    k0.sunZ + (k1.sunZ - k0.sunZ) * a
  );
  out.hemiIntensity = k0.hemiIntensity + (k1.hemiIntensity - k0.hemiIntensity) * a;
  out.exposure = k0.exposure + (k1.exposure - k0.exposure) * a;
  out.lampEmissive = k0.lampEmissive + (k1.lampEmissive - k0.lampEmissive) * a;
  out.neonEmissive = k0.neonEmissive + (k1.neonEmissive - k0.neonEmissive) * a;
  out.windowEmissive = k0.windowEmissive + (k1.windowEmissive - k0.windowEmissive) * a;
  out.bloomStrength = k0.bloomStrength + (k1.bloomStrength - k0.bloomStrength) * a;
  out.lampHaloOpacity = k0.lampHaloOpacity + (k1.lampHaloOpacity - k0.lampHaloOpacity) * a;
  out.nightFactor = k0.nightFactor + (k1.nightFactor - k0.nightFactor) * a;
  out.headlightFactor = k0.headlightFactor + (k1.headlightFactor - k0.headlightFactor) * a;

  out.effectiveTimeOfDay =
    out.nightFactor >= 0.62 ? 'night' : out.nightFactor >= 0.16 ? 'sunset' : 'day';
  out.effectiveFogLevel = fogMultToLevel(fogMult);
  out.clockText = formatDayClock(t);
}
