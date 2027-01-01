import { VehicleMotion, VEHICLE_STEP, MAX_FRAME_DELTA } from './vehicleMotion';
import { TABLET_GRAPHICS, TabletFramePacer, TabletRenderBudget, isTabletDevice, tabletPixelRatio } from './performanceProfile';
import { getDrivingRegionAt, type RegionalArtId } from './regionalArt';
import { PLAYER_HEADLIGHT } from './headlightProjection';
import * as THREE from 'three';

import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RacingAudio, type AmbientContext, type DrivingSurface } from './audio';
import { buildCarMesh, disposeCarRig, type CarRig } from './carMesh';
import { clearExperimentalVehicleModels, setExperimentalVehicleVisual } from './experimentalVehicleModels';
import { PlayerTaillightEffects } from './taillightTrails';
import { createProceduralTextures, type ProceduralTextureSet } from './textures';
import { readTextureQuality, resolveTextureSize } from './textureQuality';
import {
  VEHICLES,
  computeEffectiveStats,
  createDefaultConfig,
  getVehicleAccelRate,
  getVehicleById,
  getVehicleGearSpeeds,
  getVehicleTopSpeedKmh,
  pickCompatibleOpponents,
  type VehicleConfig,
  type VehicleSpec,
  type VehicleStats,
} from './vehiclesData';
import { buildCostaDeAramarWorld, type ColliderBox, type WorldHandles } from './worldBuilder';
import { buildCityPedestrians, type PedestriansHandle } from './pedestrians';
import { buildTrafficRoadGraph, type TrafficRoadGraph } from './aiTrafficGraph';
import {
  DAY_CYCLE_DURATION_SEC,
  createAtmosphereState,
  fogLevelToMult,
  sampleDynamicAtmosphere,
  sampleDynamicFogMult,
  timeOfDayToProgress,
  type AtmosphereState,
} from './dynamicAtmosphere';
import { sampleRampAt, type SmashBillboard, type StuntRamp } from './stuntsData';
import type { PursuitBreaker, SpeedTrap } from './worldFeaturesData';
import { INTRO_CUTSCENE_CHAPTERS } from './cutsceneData';
import { CITY_RACERS, buildRacerConfig, getChampionshipEventById, type CityRacer } from './championshipsData';
import {
  CITIES,
  DEFAULT_SPAWN,
  HIGHWAY_LOOP,
  LANDMARKS,
  PHOTO_SPOTS,
  RACE_EVENTS,
  ROAD_NETWORK,
  computeClosedRoadLoop,
  computeGpsRoute,
  getClosestRoadPoint,
  getClosestRoadPose,
  getSurfaceAt,
  getTerrainHeightAt,
  getZoneAt,
  isInsideAutodromoComplex,
  isWaterAt,
  type PhotoSpot,
  type RaceEvent,
  type Vec2,
} from './worldLayout';

export type GameMode = 'title' | 'cutscene' | 'freeroam' | 'race' | 'garage';
export type TimeOfDay = 'sunset' | 'day' | 'night';
export type FogLevel = 'light' | 'medium' | 'dense';
export type CameraMode = 'chase' | 'far' | 'hood' | 'topdown';
export type GarageCameraPreset = 'hero' | 'front' | 'side' | 'rear' | 'top34' | 'lights';
export type VenueCutsceneKind = 'garage' | 'dealership';
export type VenueCutscenePhase = 'enter' | 'exit';

export interface VenueCutsceneState {
  kind: VenueCutsceneKind;
  phase: VenueCutscenePhase;
  progress: number;
}

export interface GarageFraming {
  leftPx: number;
  rightPx: number;
  topPx: number;
  bottomPx: number;
}

export interface RaceChallengeOverride {
  bossRacerId: string;
  difficultyOverride?: RaceEvent['difficulty'];
}

export interface MapWaypoint {
  kind: 'event' | 'racer' | 'custom';
  id: string;
  label: string;
  x: number;
  z: number;
  color: string;
}

export interface MinimapActor {
  x: number;
  z: number;
  heading: number;
  kind:
    | 'player'
    | 'rival'
    | 'traffic'
    | 'police'
    | 'police-patrol'
    | 'checkpoint'
    | 'next-checkpoint'
    | 'start'
    | 'garage'
    | 'dealership'
    | 'gas'
    | 'event'
    | 'city-racer'
    | 'waypoint';
  color?: string;
}

export interface RacerProgress {
  id: string;
  name: string;
  vehicleName: string;
  isPlayer: boolean;
  position: number;
  lap: number;
  totalLaps: number;
  checkpointIdx: number;
  totalCheckpoints: number;
  checkpointsPassed: number;
  progressPct: number; // 0..100 total completion
  finished: boolean;
  finishTime: number | null;
  bestLapTime: number | null;
  color: string;
}

export interface RallyPaceNote {
  direction: 'left' | 'right' | 'straight' | 'finish';
  severity: 1 | 2 | 3 | 4 | 5 | 6;
  callText: string;
  distanceM: number;
  surfaceLabel: 'Terra' | 'Asfalto' | 'Misto';
  nextCallText?: string;
}

export interface RaceHUDState {
  eventId: string;
  eventName: string;
  type: RaceEvent['type'];
  introActive: boolean;
  introProgress: number;
  countdown: number; // >0 counting 3..2..1..0
  elapsed: number;
  currentLapTime: number;
  lastLapTime: number | null;
  bestLapTime: number | null;
  lap: number;
  totalLaps: number;
  checkpointIdx: number;
  checkpointsPassed: number;
  totalCheckpoints: number;
  totalCheckpointsInRace: number;
  distToCheckpointM: number;
  wrongWay: boolean;
  raceNotice: string | null;
  rallyNote: RallyPaceNote | null;
  position: number;
  totalRacers: number;
  finished: boolean;
  finishPosition: number;
  rewardEarned: number;
  racers: RacerProgress[];
  routePoints: Vec2[];
  closed: boolean;
}

export interface PoliceHUDState {
  active: boolean;
  heat: number; // 1..3
  evadeProgress: number; // 0..100
  bustedProgress: number; // 0..100
  status: 'none' | 'chase' | 'evading' | 'escaped' | 'busted';
  takedowns: number;
  targetHp: number | null;
  targetMaxHp: number;
}

export interface HudSnapshot {
  speedKmh: number;
  rpmNorm: number;
  gear: number;
  nitro: number; // 0..100
  playerHealth: number; // 0..100
  isDrifting: boolean;
  isBoosting: boolean;
  currentCity: string;
  regionId: RegionalArtId;
  surface: string;
  playerX: number;
  playerZ: number;
  playerHeading: number;
  nearGarage: boolean;
  nearDealership: boolean;
  nearGasStation: boolean;
  gasNotice: string | null;
  takedownActive: boolean;
  takedownReward: number;
  crashActive: boolean;
  crashKind: 'player' | 'rival' | null;
  crashLabel: string;
  nearEventId: string | null;
  nearRacerId: string | null;
  race: RaceHUDState | null;
  police: PoliceHUDState;
  minimapActors: MinimapActor[];
  waypointRoute: Vec2[];
  cityRacerPositions: Array<{ id: string; x: number; z: number; heading: number }>;
  collectibles: RandomCollectible[];
  clockText?: string;
  timeOfDay?: TimeOfDay;
  fogLevel?: FogLevel;
  dynamicWeather?: boolean;
}

export type CollectibleKind = 'cash' | 'vehicle' | 'crate';

export interface LockedVehicleEntry {
  id: string;
  name: string;
  brandName: string;
  category: string;
}

export interface RandomCollectible {
  id: string;
  kind: CollectibleKind;
  label: string;
  x: number;
  z: number;
  reward: number;
  vehicleId?: string;
  vehicleName?: string;
  vehicleCategory?: string;
}

export interface EngineCallbacks {
  onHudUpdate: (hud: HudSnapshot) => void;
  onRaceFinish: (
    event: RaceEvent,
    position: number,
    timeSec: number,
    reward: number,
    bestLapSec: number | null,
    standings: RacerProgress[]
  ) => void;
  onPoliceOutcome: (outcome: 'escaped' | 'busted' | 'takedown', reward: number) => void;
  onCutsceneUpdate?: (sceneIdx: number, sceneProgress: number, finished: boolean) => void;
  onVenueCutsceneUpdate?: (state: VenueCutsceneState | null, finished: boolean) => void;
  onPhotoSpotCaptured?: (spotId: string, dataUrl: string, fromCheckpoint: boolean) => void;
  onCollectibleFound?: (item: RandomCollectible) => void;
  onBillboardSmashed?: (billboard: SmashBillboard, reward: number) => void;
  onRampJump?: (ramp: StuntRamp, distMeters: number, airTimeSec: number, reward: number, beatTarget: boolean) => void;
  onSpeedTrapTriggered?: (trap: SpeedTrap, speedKmh: number, reward: number, isNewRecord: boolean) => void;
  onPursuitBreakerUsed?: (breaker: PursuitBreaker, copsDowned: number, bonusReward: number) => void;
}

interface AIActor {
  rig: CarRig;
  spec: VehicleSpec;
  x: number;
  z: number;
  heading: number;
  speed: number;
  curveT: number;
  laneOffset: number;
  targetLaneOffset: number;
  baseSpeed: number;
  maxSpeedMs?: number;
  effectiveStats?: VehicleStats;
  accelRate?: number;
  skillMult?: number;
  routeIdx: number;
  dirSign: number;
  steerAngle: number;
  bodyRoll: number;
  nitroBoost: number;
  isBraking: boolean;
  stuckTimer: number;
  // Optional custom racer identity (used in championships)
  displayId?: string;
  displayName?: string;
  displayColor?: string;
  // Race fields
  lap: number;
  checkpointIdx: number;
  checkpointsPassed: number;
  lapStartTime: number;
  bestLapTime: number | null;
  finished: boolean;
  finishTime: number | null;
  progress: number;
  progressPct: number;
  // Optional free-roaming road graph state (civilian traffic & peaceful police patrol)
  graphEdgeIdx?: number;
  nextGraphEdgeIdx?: number;
  edgeT?: number;
  speedFactor?: number;
  homeCenterX?: number;
  homeCenterZ?: number;
  homeRadius?: number;
  needEdgeResync?: boolean;
  // Race anti-circle / monotonic pure-pursuit fields
  routeCursor?: number;
  orbitTimer?: number;
  orbitCheckTimer?: number;
  orbitCheckX?: number;
  orbitCheckZ?: number;
  orbitCheckCursor?: number;
  orbitTurnAccum?: number;
  // Police patrol & health fields
  hp?: number;
  maxHp?: number;
  patrolPoints?: Vec2[];
  patrolIdx?: number;
  destroyed?: boolean;
  respawnTimer?: number;
  damageCooldown?: number;
  smokeAccum?: number;
  hpBarGroup?: THREE.Group;
  hpBarFill?: THREE.Mesh;
  hpBarMat?: THREE.MeshBasicMaterial;
}

interface CityRacerEntity {
  racer: CityRacer;
  rig: CarRig;
  beaconGroup: THREE.Group;
  diamondMesh: THREE.Mesh;
  diamondMat: THREE.MeshStandardMaterial;
  ringMesh: THREE.Mesh;
  ringMat: THREE.MeshBasicMaterial;
  beamMesh: THREE.Mesh;
  beamMat: THREE.MeshBasicMaterial;
  x: number;
  z: number;
  y: number;
  heading: number;
  defeated: boolean;
  patrolPoints: Vec2[];
  patrolIdx: number;
  graphEdgeIdx: number;
  nextGraphEdgeIdx: number;
  edgeT: number;
  homeCenterX: number;
  homeCenterZ: number;
  homeRadius: number;
  speed: number;
  baseSpeed: number;
  steerAngle: number;
  bodyRoll: number;
  isBraking: boolean;
}

interface ParticleItem {
  mesh: THREE.Mesh;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
}



const _vec3 = new THREE.Vector3();
const _targetPos = new THREE.Vector3();
const _lookAtPos = new THREE.Vector3();
const _tmpPt = new THREE.Vector3();
const _tmpTan = new THREE.Vector3();
const _skidDummy = new THREE.Object3D();
const _ambientCtx: AmbientContext = {
  coastalWeight: 0,
  urbanWeight: 0,
  industrialWeight: 0,
  natureWeight: 0,
  trafficDensity: 0,
  nearestTrafficDist: 999,
  nearestTrafficPan: 0,
  isHighwayOrCity: false,
  isNight: false,
};
const COLLIDER_CELL = 80;
const SKID_POOL_SIZE = 160;
const FIXED_DT = VEHICLE_STEP;

function wrapAngle(a: number): number {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

interface ObbHit {
  nx: number;
  nz: number;
  overlap: number;
}

const _obbHit: ObbHit = { nx: 0, nz: 0, overlap: 0 };

/**
 * Exact 2D Separating Axis Theorem (SAT) test between two oriented rectangles.
 * Three.js rotation.y = yaw maps local X -> (cos, -sin) and local Z -> (sin, cos).
 * `out.nx, out.nz` points from B toward A (add to A, subtract from B to separate).
 */
function testObbObb(
  ax: number,
  az: number,
  ahx: number,
  ahz: number,
  acos: number,
  asin: number,
  bx: number,
  bz: number,
  bhx: number,
  bhz: number,
  bcos: number,
  bsin: number,
  out: ObbHit
): boolean {
  const dx = ax - bx;
  const dz = az - bz;

  const a0x = acos;
  const a0z = -asin;
  const a1x = asin;
  const a1z = acos;
  const b0x = bcos;
  const b0z = -bsin;
  const b1x = bsin;
  const b1z = bcos;

  let minOverlap = Infinity;
  let bestNx = 0;
  let bestNz = 0;

  // Axis a0
  {
    const dist = dx * a0x + dz * a0z;
    const rB = bhx * Math.abs(b0x * a0x + b0z * a0z) + bhz * Math.abs(b1x * a0x + b1z * a0z);
    const overlap = ahx + rB - Math.abs(dist);
    if (overlap <= 0) return false;
    if (overlap < minOverlap) {
      minOverlap = overlap;
      const s = dist >= 0 ? 1 : -1;
      bestNx = a0x * s;
      bestNz = a0z * s;
    }
  }
  // Axis a1
  {
    const dist = dx * a1x + dz * a1z;
    const rB = bhx * Math.abs(b0x * a1x + b0z * a1z) + bhz * Math.abs(b1x * a1x + b1z * a1z);
    const overlap = ahz + rB - Math.abs(dist);
    if (overlap <= 0) return false;
    if (overlap < minOverlap) {
      minOverlap = overlap;
      const s = dist >= 0 ? 1 : -1;
      bestNx = a1x * s;
      bestNz = a1z * s;
    }
  }
  // Axis b0
  {
    const dist = dx * b0x + dz * b0z;
    const rA = ahx * Math.abs(a0x * b0x + a0z * b0z) + ahz * Math.abs(a1x * b0x + a1z * b0z);
    const overlap = rA + bhx - Math.abs(dist);
    if (overlap <= 0) return false;
    if (overlap < minOverlap) {
      minOverlap = overlap;
      const s = dist >= 0 ? 1 : -1;
      bestNx = b0x * s;
      bestNz = b0z * s;
    }
  }
  // Axis b1
  {
    const dist = dx * b1x + dz * b1z;
    const rA = ahx * Math.abs(a0x * b1x + a0z * b1z) + ahz * Math.abs(a1x * b1x + a1z * b1z);
    const overlap = rA + bhz - Math.abs(dist);
    if (overlap <= 0) return false;
    if (overlap < minOverlap) {
      minOverlap = overlap;
      const s = dist >= 0 ? 1 : -1;
      bestNx = b1x * s;
      bestNz = b1z * s;
    }
  }

  out.nx = bestNx;
  out.nz = bestNz;
  out.overlap = minOverlap;
  return true;
}

/**
 * Exact 2D OBB vs Circle test. `out.nx, out.nz` points from circle B toward OBB A.
 */
function testObbCircle(
  ax: number,
  az: number,
  ahx: number,
  ahz: number,
  acos: number,
  asin: number,
  bx: number,
  bz: number,
  br: number,
  out: ObbHit
): boolean {
  const dx = bx - ax;
  const dz = bz - az;
  // Project circle center into A's local frame (local X=(acos,-asin), local Z=(asin,acos))
  const lx = dx * acos - dz * asin;
  const lz = dx * asin + dz * acos;
  const cx = Math.max(-ahx, Math.min(ahx, lx));
  const cz = Math.max(-ahz, Math.min(ahz, lz));
  const ex = lx - cx;
  const ez = lz - cz;
  const distSq = ex * ex + ez * ez;
  if (distSq >= br * br) return false;

  if (distSq > 1e-8) {
    const dist = Math.sqrt(distSq);
    const lnx = -ex / dist;
    const lnz = -ez / dist;
    out.nx = lnx * acos + lnz * asin;
    out.nz = -lnx * asin + lnz * acos;
    out.overlap = br - dist;
  } else {
    const ox = ahx - Math.abs(lx);
    const oz = ahz - Math.abs(lz);
    if (ox < oz) {
      const lnx = lx >= 0 ? -1 : 1;
      out.nx = lnx * acos;
      out.nz = -lnx * asin;
      out.overlap = br + ox;
    } else {
      const lnz = lz >= 0 ? -1 : 1;
      out.nx = lnz * asin;
      out.nz = lnz * acos;
      out.overlap = br + oz;
    }
  }
  return true;
}

function testCarVsStatic(
  x: number,
  z: number,
  hw: number,
  hl: number,
  cos: number,
  sin: number,
  c: ColliderBox,
  out: ObbHit
): boolean {
  if (c.circleRadius !== undefined && c.cx !== undefined && c.cz !== undefined) {
    return testObbCircle(x, z, hw, hl, cos, sin, c.cx, c.cz, c.circleRadius, out);
  }
  if (c.cx !== undefined && c.cz !== undefined && c.hx !== undefined && c.hz !== undefined) {
    return testObbObb(
      x,
      z,
      hw,
      hl,
      cos,
      sin,
      c.cx,
      c.cz,
      c.hx,
      c.hz,
      c.cos ?? 1,
      c.sin ?? 0,
      out
    );
  }
  const bcx = (c.minX + c.maxX) * 0.5;
  const bcz = (c.minZ + c.maxZ) * 0.5;
  const bhx = (c.maxX - c.minX) * 0.5;
  const bhz = (c.maxZ - c.minZ) * 0.5;
  return testObbObb(x, z, hw, hl, cos, sin, bcx, bcz, bhx, bhz, 1, 0, out);
}

function testCarCarOBB(
  ax: number,
  az: number,
  aHeading: number,
  aRig: CarRig,
  bx: number,
  bz: number,
  bHeading: number,
  bRig: CarRig,
  out: ObbHit,
  shrinkW = 0.05,
  shrinkL = 0.07
): boolean {
  const dx = ax - bx;
  const dz = az - bz;
  const maxR = Math.hypot(aRig.halfWidth, aRig.halfLength) + Math.hypot(bRig.halfWidth, bRig.halfLength);
  if (dx * dx + dz * dz > maxR * maxR) return false;
  return testObbObb(
    ax,
    az,
    Math.max(0.55, aRig.halfWidth - shrinkW),
    Math.max(1.2, aRig.halfLength - shrinkL),
    Math.cos(aHeading),
    Math.sin(aHeading),
    bx,
    bz,
    Math.max(0.55, bRig.halfWidth - shrinkW),
    Math.max(1.2, bRig.halfLength - shrinkL),
    Math.cos(bHeading),
    Math.sin(bHeading),
    out
  );
}

export class AramarEngine {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private composer: EffectComposer | null = null;
  private bloomPass: UnrealBloomPass | null = null;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private textures: ProceduralTextureSet;
  private world: WorldHandles;
  private audio = new RacingAudio();
  private callbacks: EngineCallbacks;
  private isSoftwareGl: boolean;
  private isMobileDevice: boolean;
  private isTabletPerformance: boolean;
  private tabletBudget = new TabletRenderBudget();
  private tabletPacer = new TabletFramePacer();
  private loopRunning = false;
  private pendingGpuSync: WebGLSync | null = null;
  private frameCount = 0;

  // Lighting & Atmosphere
  private sunLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private fog: THREE.FogExp2;
  private timeOfDay: TimeOfDay = 'sunset';
  private fogLevel: FogLevel = 'medium';
  private dynamicWeatherEnabled = true;
  private dayProgress = 0.74; // Starts at iconic golden-hour sunset (17:45)
  private weatherPhaseSec = 55; // Starts near pleasant atmospheric fog
  private manualFogMult = 1.0;
  private useManualFogHold = false;
  private atmState: AtmosphereState = createAtmosphereState();
  private atmBgColor = new THREE.Color(0xb86d4c);
  private currentHeadlightFactor = 0.5;
  private playerHeadlightSpot: THREE.SpotLight | null = null;
  private playerHeadlightTarget: THREE.Object3D | null = null;
  private playerNeonLight: THREE.PointLight | null = null;

  // Mode & state
  private mode: GameMode = 'title';
  private paused = false;
  private cameraMode: CameraMode = 'chase';
  private rearViewEnabled = false;
  private rearViewWasActive = false;
  private frameId = 0;
  private lastTs = 0;
  private disposed = false;
  private hudAccum = 0;
  private simTime = 0;
  private physicsAccum = 0;
  private readonly vehicleMotion = new VehicleMotion();
  private camShake = 0;
  private camHeading = DEFAULT_SPAWN.heading;
  private camGroundY = 0;

  // Spatial hash grid for O(1) collision & AI avoidance probes
  private colliderGrid = new Map<string, number[]>();

  // Dynamic tire skid marks pool (1 draw call!)
  private skidMesh: THREE.InstancedMesh | null = null;
  private skidIdx = 0;
  private skidTimer = 0;

  // Player vehicle
  private playerSpec: VehicleSpec = getVehicleById('guara-brisa');
  private playerConfig: VehicleConfig = createDefaultConfig(this.playerSpec);
  private playerRig: CarRig;
  private experimentalVehicleModels = false;
  private px = DEFAULT_SPAWN.x;
  private pz = DEFAULT_SPAWN.z;
  private pvx = 0;
  private pvz = 0;
  private pHeading = DEFAULT_SPAWN.heading;
  private pSpeed = 0; // m/s signed
  private pSteer = 0;
  private pWheelSpin = 0;
  private pPitch = 0;
  private pRoll = 0;
  private pGroundY = 0.16;
  private nitro = 100;
  private isDrifting = false;
  private isBoosting = false;
  private lastGear = 1;
  private wasBoosting = false;
  private prevThrottle = 0;
  private prevRpmNorm = 0.14;

  // Garage showroom preview
  private garageRig: CarRig | null = null;
  private garageSpec: VehicleSpec | null = null;
  private garageOrbitYaw = 0.68;
  private garageOrbitPitch = 0.20;
  private garageOrbitDist = 5.6;
  private garageEffectiveDist = 5.6;
  private garageTargetYaw = 0.68;
  private garageTargetPitch = 0.20;
  private garageTargetDist = 5.6;
  private garageLerpingToPreset = false;
  private garageAutoSpin = true;
  private garageSpinPauseTimer = 0;
  private garageFraming: GarageFraming = { leftPx: 0, rightPx: 0, topPx: 0, bottomPx: 0 };
  private garageViewOffsetActive = false;
  private isDraggingOrbit = false;
  private lastPointerX = 0;
  private lastPointerY = 0;
  private activePointers = new Map<number, { x: number; y: number }>();
  private lastPinchDist = 0;

  // Input keys
  private keys = new Set<string>();
  private touchControls = { throttle: false, brake: false, left: false, right: false, drift: false, nitro: false };
  private touchSteerAxis: number | null = null;

  // Dynamic world entities
  private highwayCurve: THREE.CatmullRomCurve3;
  private trafficGraph: TrafficRoadGraph = buildTrafficRoadGraph();
  private trafficSpatialGrid = new Map<string, number[]>();
  private activeRaceCorridorCells = new Set<string>();
  private traffic: AIActor[] = [];
  private pedestrians: PedestriansHandle | null = null;
  private policeUnits: AIActor[] = [];
  private raceOpponents: AIActor[] = [];
  private cityRacers: CityRacerEntity[] = [];
  private defeatedRacerIds = new Set<string>();
  private activeWaypoint: MapWaypoint | null = null;
  private cachedWaypointRoute: Vec2[] = [];
  private lastRoutePlayerX = Infinity;
  private lastRoutePlayerZ = Infinity;
  private lastRouteTargetX = Infinity;
  private lastRouteTargetZ = Infinity;
  private routeRecomputeTimer = 0;
  private waypointBeaconGroup: THREE.Group;
  private waypointDiamond: THREE.Mesh;
  private waypointRing: THREE.Mesh;
  private waypointBeam: THREE.Mesh;
  private cutsceneCars: Array<{ rig: CarRig; spec: VehicleSpec }> = [];
  private cutsceneSceneIdx = 0;
  private cutsceneElapsed = 0;
  private cutsceneHudAccum = 0;
  private cutsceneDustAccum = 0;

  // Race state
  private activeRace: RaceEvent | null = null;
  private raceIntroTimer = 0;
  private readonly raceIntroDuration = 5.0;
  private raceCountdown = 0;
  private raceElapsed = 0;
  private playerLap = 1;
  private playerCpIdx = 0;
  private playerCheckpointsPassed = 0;
  private playerLapStartTime = 0;
  private playerLastLapTime: number | null = null;
  private playerBestLapTime: number | null = null;
  private playerFinishTime: number | null = null;
  private playerFinished = false;
  private playerFinishPos = 1;
  private raceWrongWay = false;
  private raceNotice: string | null = null;
  private raceNoticeTimer = 0;
  private lastCountdownBeep = 4;
  private checkpointGate: THREE.Group;
  private checkpointDirGroup!: THREE.Group;
  private checkpointFloorArrowGroup!: THREE.Group;
  private checkpointIndicatorGroup!: THREE.Group;
  private nextCheckpointBeacon: THREE.Group;
  private startFinishGate: THREE.Group;
  private finishMarker: THREE.Mesh;
  private trackMarkersGroup: THREE.Group;
  private trackRouteLine: THREE.Mesh | null = null;
  private rallySignAssets: {
    postGeo: THREE.CylinderGeometry;
    boardGeo: THREE.BoxGeometry;
    postMat: THREE.MeshStandardMaterial;
    leftMat: THREE.MeshStandardMaterial;
    rightMat: THREE.MeshStandardMaterial;
    leftTex: THREE.CanvasTexture;
    rightTex: THREE.CanvasTexture;
    coneGeo: THREE.ConeGeometry;
    coneMat: THREE.MeshStandardMaterial;
  } | null = null;
  private cachedCarPhotoKey = '';
  private cachedCarPhotoUrl: string | null = null;

  // Police state
  private policeActive = false;
  private policeHeat = 1;
  private policeStatus: PoliceHUDState['status'] = 'none';
  private evadeTimer = 0;
  private bustedTimer = 0;
  private outcomeBannerTimer = 0;
  private policeTakedowns = 0;
  private takedownTimer = 0;
  private readonly takedownDuration = 2.6;
  private takedownUnit: AIActor | null = null;
  private takedownPos = new THREE.Vector3();
  private takedownStartAngle = 0;
  private takedownReward = 1500;
  private explosionGroup: THREE.Group | null = null;
  private explosionParts: Array<{
    mesh: THREE.Mesh;
    vx: number;
    vy: number;
    vz: number;
    rx: number;
    rz: number;
    kind: 'core' | 'fire' | 'ring' | 'debris' | 'smoke';
  }> = [];
  private explosionAge = 0;
  private landmarkBeacons: Array<{
    group: THREE.Group;
    diamond: THREE.Mesh;
    ring: THREE.Mesh;
    isGas: boolean;
  }> = [];
  private photoSpotBeacons: Array<{
    spot: PhotoSpot;
    group: THREE.Group;
    diamond: THREE.Mesh;
    ring: THREE.Mesh;
    beam: THREE.Mesh;
    diamondMat: THREE.MeshStandardMaterial;
    ringMat: THREE.MeshBasicMaterial;
    beamMat: THREE.MeshBasicMaterial;
  }> = [];
  private collectedPhotoIds = new Set<string>();
  private collectibles: Array<{
    item: RandomCollectible;
    group: THREE.Group;
    mesh: THREE.Mesh;
    ring: THREE.Mesh;
    beam: THREE.Mesh;
  }> = [];
  private collectibleSeq = 0;
  private lockedVehiclePool: LockedVehicleEntry[] = [];
  private smashedBillboardIds = new Set<string>();
  private jumpedRampIds = new Set<string>();
  private smashShards: Array<{
    mesh: THREE.Mesh;
    vx: number;
    vy: number;
    vz: number;
    rx: number;
    ry: number;
    life: number;
    maxLife: number;
  }> = [];
  private shardGeo: THREE.BoxGeometry | null = null;
  private pAirY = 0;
  private pAirVy = 0;
  private isAirborne = false;
  private jumpAirTime = 0;
  private jumpStartX = 0;
  private jumpStartZ = 0;
  private activeJumpRamp: StuntRamp | null = null;
  private lastRampSample: StuntRamp | null = null;
  private speedTrapRecords = new Map<string, number>();
  private backfireTimer = 0;
  private nearMissCooldowns = new Map<number, number>();
  private oncomingNoticeCooldown = 0;
  private driftNitroNoticeCooldown = 0;
  private collectibleShared: {
    ringGeo: THREE.BufferGeometry;
    beamGeo: THREE.BufferGeometry;
    shortBeamGeo: THREE.BufferGeometry;
    cashGeo: THREE.BufferGeometry;
    vehicleGeo: THREE.BufferGeometry;
    crateGeo: THREE.BufferGeometry;
    mats: Record<CollectibleKind, { body: THREE.MeshStandardMaterial; ring: THREE.MeshBasicMaterial; beam: THREE.MeshBasicMaterial }>;
  } | null = null;
  private venueCutscene: {
    kind: VenueCutsceneKind;
    phase: VenueCutscenePhase;
    timer: number;
    duration: number;
    hudAccum: number;
    archX: number;
    archZ: number;
    streetZ: number;
    bayZ: number;
    groundY: number;
  } | null = null;

  // Slow-motion collision / rival shunt cutscene state
  private crashTimer = 0;
  private readonly crashDuration = 1.9;
  private crashKind: 'player' | 'rival' | null = null;
  private crashLabel = '';
  private crashTargetPos = new THREE.Vector3();
  private crashTargetActor: AIActor | null = null;
  private crashSpinVel = 0;
  private crashStartAngle = 0;
  private crashCooldown = 0;
  private crashParticleAccum = 0;
  // Vehicle durability, damage & gas station pit-stop state
  private playerHp = 100;
  private playerDamageCooldown = 0;
  private playerDestroyed = false;
  private gasNotice: string | null = null;
  private gasNoticeTimer = 0;
  private gasSoundTimer = 0;

  // Smoke, nitro & high-speed wind streak pools
  private particles: ParticleItem[] = [];
  private particleIdx = 0;
  private rearLightEffects: PlayerTaillightEffects;
  private playerBrakeLampsActive = false;

  // Context loss recovery handler refs
  private onResizeBound: () => void;
  private onKeyDownBound: (e: KeyboardEvent) => void;
  private onKeyUpBound: (e: KeyboardEvent) => void;
  private onPointerDownBound: (e: PointerEvent) => void;
  private onPointerMoveBound: (e: PointerEvent) => void;
  private onPointerUpBound: (e: PointerEvent) => void;
  private onWheelBound: (e: WheelEvent) => void;
  private onContextLostBound: (e: Event) => void;
  private onContextRestoredBound: () => void;

  constructor(container: HTMLElement, callbacks: EngineCallbacks) {
    this.container = container;
    this.callbacks = callbacks;

    this.isSoftwareGl = (() => {
      try {
        const gl = document.createElement('canvas').getContext('webgl2');
        if (!gl) return true;
        const ext = gl.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
        const gpu = String(gl.getParameter(param));
        gl.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    this.isMobileDevice =
      /Android|iPhone|iPad|iPod/i.test(navigator.userAgent) ||
      (navigator.maxTouchPoints > 1 && (window.innerWidth <= 1024 || window.matchMedia('(pointer: coarse)').matches));

    this.isTabletPerformance = !this.isSoftwareGl && this.isMobileDevice &&
      isTabletDevice(navigator.userAgent, window.screen?.width || window.innerWidth,
        window.screen?.height || window.innerHeight, navigator.maxTouchPoints || 0);

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl && !this.isMobileDevice,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.setPixelRatio(this.getRenderPixelRatio(
      container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight));
    // Tablet: retain baked soft contact shadows, but avoid the full extra
    // dynamic shadow-map render pass on every frame.
    this.renderer.shadowMap.enabled = !this.isSoftwareGl && !this.isTabletPerformance;
    this.renderer.shadowMap.type = this.isMobileDevice ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap;
    this.renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);

    this.renderer.domElement.style.touchAction = 'none';
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.fog = new THREE.FogExp2(0xdca26e, 0.00215);
    this.scene.fog = this.fog;



    this.camera = new THREE.PerspectiveCamera(
      62,
      (container.clientWidth || window.innerWidth) / (container.clientHeight || window.innerHeight),
      0.5,
      this.isTabletPerformance ? TABLET_GRAPHICS.drawDistance : this.isMobileDevice ? 1450 : 4600
    );

    // Three-point warm/cool outdoor rig with crisp texel-snapped shadow map
    this.hemiLight = new THREE.HemisphereLight(0xfde68a, 0x3b4a3f, 0.78);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xfff1d0, 2.35);
    this.sunLight.position.set(160, 110, 90);
    this.sunLight.castShadow = !this.isSoftwareGl && !this.isTabletPerformance;
    const shadowSize = this.isMobileDevice ? 512 : 2048;
    this.sunLight.shadow.mapSize.width = shadowSize;
    this.sunLight.shadow.mapSize.height = shadowSize;
    this.sunLight.shadow.camera.near = this.isMobileDevice ? 15 : 10;
    this.sunLight.shadow.camera.far = this.isMobileDevice ? 260 : 420;
    const d = this.isMobileDevice ? 54 : 88;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.0004;
    this.sunLight.shadow.normalBias = 0.025;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    // Build textures & Costa de Aramar world
    const textureSize = resolveTextureSize(readTextureQuality(), this.isSoftwareGl,
      (navigator as Navigator & { deviceMemory?: number }).deviceMemory,
      this.renderer.capabilities.maxTextureSize);
    this.textures = createProceduralTextures(this.renderer,
      this.isTabletPerformance ? TABLET_GRAPHICS.maxAnisotropy : this.isMobileDevice ? 4 : 16, textureSize);
    this.world = buildCostaDeAramarWorld(this.textures, this.isSoftwareGl, this.isMobileDevice, this.isTabletPerformance);
    this.scene.add(this.world.worldGroup);
    this.scene.add(this.world.garageGroup);
    this.buildColliderSpatialHash();

    // Instanced Tire Skid Mark Pool (1 draw call for entire city!)
    const skidGeo = new THREE.PlaneGeometry(0.36, 1.35);
    skidGeo.rotateX(-Math.PI / 2);
    const skidMat = new THREE.MeshBasicMaterial({
      color: 0x0b0d11,
      transparent: true,
      opacity: 0.44,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
    this.skidMesh = new THREE.InstancedMesh(skidGeo, skidMat, SKID_POOL_SIZE);
    this.skidMesh.frustumCulled = false;
    _skidDummy.scale.set(0, 0, 0);
    _skidDummy.updateMatrix();
    for (let i = 0; i < SKID_POOL_SIZE; i++) {
      this.skidMesh.setMatrixAt(i, _skidDummy.matrix);
    }
    this.skidMesh.instanceMatrix.needsUpdate = true;
    this.world.worldGroup.add(this.skidMesh);

    // Build highway spline for AI traffic
    this.highwayCurve = new THREE.CatmullRomCurve3(
      HIGHWAY_LOOP.map((p) => new THREE.Vector3(p.x, 0.14, p.z)),
      true,
      'catmullrom',
      0.4
    );

    // Selective restrained night bloom pipeline (desktop hardware WebGL only; skipped on software/mobile)
    if (!this.isSoftwareGl && !this.isMobileDevice) {
      const initW = container.clientWidth || window.innerWidth;
      const initH = container.clientHeight || window.innerHeight;
      const renderTarget = new THREE.WebGLRenderTarget(initW, initH, {
        type: THREE.HalfFloatType,
        samples: this.renderer.capabilities.isWebGL2 ? Math.min(4, this.renderer.capabilities.maxSamples) : 0,
      });
      this.composer = new EffectComposer(this.renderer, renderTarget);
      this.composer.setPixelRatio(this.renderer.getPixelRatio());
      this.composer.setSize(initW, initH);
      this.composer.addPass(new RenderPass(this.scene, this.camera));
      this.bloomPass = new UnrealBloomPass(new THREE.Vector2(initW, initH), 0.16, 0.42, 0.88);
      this.composer.addPass(this.bloomPass);
      this.composer.addPass(new OutputPass());
    }

    // Player car with soft ground headlight projection & feathered neon underglow
    this.playerRig = buildCarMesh(this.playerSpec, this.playerConfig, this.textures.contactShadow, {
      headlightGlowTex: this.textures.headlightGlow,
      neonUnderglowTex: this.textures.neonUnderglow,
    });
    this.playerRig.root.position.set(this.px, 0.16, this.pz);
    this.playerRig.root.rotation.y = this.pHeading;
    this.scene.add(this.playerRig.root);

    // Real dynamic headlight SpotLight + subtle undercar neon bounce PointLight mounted on player rig
    this.playerHeadlightSpot = new THREE.SpotLight(0xfff3d4, 0, 78, 0.62, 0.62, 1.15);
    this.playerHeadlightTarget = new THREE.Object3D();
    this.playerNeonLight = new THREE.PointLight(0x38bdf8, 0, 3.6, 2.0);
    this.attachPlayerHeadlightSpot();

    // Race checkpoint 3D arch beacon + next preview + start/finish checkered gantry
    this.checkpointGate = this.createCheckpointGate();
    this.checkpointGate.visible = false;
    this.scene.add(this.checkpointGate);

    this.nextCheckpointBeacon = this.createNextCheckpointBeacon();
    this.nextCheckpointBeacon.visible = false;
    this.scene.add(this.nextCheckpointBeacon);

    this.startFinishGate = this.createStartFinishGantry();
    this.startFinishGate.visible = false;
    this.scene.add(this.startFinishGate);

    this.trackMarkersGroup = new THREE.Group();
    this.scene.add(this.trackMarkersGroup);

    this.finishMarker = new THREE.Mesh(
      new THREE.CylinderGeometry(8.5, 8.5, 22, 20, 1, true),
      new THREE.MeshBasicMaterial({
        color: 0xf59e0b,
        transparent: true,
        opacity: 0.22,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    this.finishMarker.visible = false;
    this.scene.add(this.finishMarker);

    // 3D GPS Waypoint Beacon (visible in freeroam when player marks an event or racer on the map)
    this.waypointBeaconGroup = new THREE.Group();
    this.waypointBeaconGroup.visible = false;
    this.waypointDiamond = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.95, 0),
      new THREE.MeshStandardMaterial({
        color: 0x38bdf8,
        emissive: 0x38bdf8,
        emissiveIntensity: 1.8,
        roughness: 0.2,
        metalness: 0.35,
      })
    );
    this.waypointDiamond.position.y = 7.5;
    this.waypointBeaconGroup.add(this.waypointDiamond);
    const wpRingGeo = new THREE.RingGeometry(4.2, 5.2, 32);
    wpRingGeo.rotateX(-Math.PI / 2);
    this.waypointRing = new THREE.Mesh(
      wpRingGeo,
      new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.72,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    this.waypointRing.position.y = 0.22;
    this.waypointBeaconGroup.add(this.waypointRing);
    this.waypointBeam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.55, 2.2, 68, 12, 1, true),
      new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.16,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    this.waypointBeam.position.y = 34;
    this.waypointBeaconGroup.add(this.waypointBeam);
    this.scene.add(this.waypointBeaconGroup);

    // Smoke / drift particle pool
    const partGeo = new THREE.PlaneGeometry(0.9, 0.9);
    for (let i = 0; i < 48; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0xe2e8f0,
        map: this.textures.lightHalo,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      });
      const m = new THREE.Mesh(partGeo, mat);
      m.visible = false;
      this.scene.add(m);
      this.particles.push({ mesh: m, vx: 0, vy: 0, vz: 0, life: 0, maxLife: 0.6 });
    }

    // Actual red taillight trails replace the detached high-speed white streaks.
    this.rearLightEffects = new PlayerTaillightEffects(this.world.worldGroup, this.textures.lightHalo);

    // Spawn civilian traffic, sidewalk pedestrians, roaming police patrols, 12 city racers & landmark beacons
    this.spawnTraffic();
    this.pedestrians = buildCityPedestrians(this.world.worldGroup, this.isMobileDevice);
    this.spawnPoliceUnits();
    this.spawnCityRacers();
    this.spawnLandmarkBeacons();
    this.spawnPhotoSpotBeacons();
    this.spawnRandomCollectibles(16);

    // Apply initial lighting mood
    this.applyTimeOfDay('sunset');

    // Pre-warm shaders on real GPUs
    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    // Bind events
    this.onResizeBound = () => this.handleResize();
    this.onKeyDownBound = (e) => this.handleKeyDown(e);
    this.onKeyUpBound = (e) => this.handleKeyUp(e);
    this.onPointerDownBound = (e) => {
      this.audio.unlock();
      this.activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (this.mode === 'garage') {
        if (this.activePointers.size >= 2) {
          const pts = Array.from(this.activePointers.values());
          this.lastPinchDist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
          this.isDraggingOrbit = false;
        } else {
          this.isDraggingOrbit = true;
          this.lastPointerX = e.clientX;
          this.lastPointerY = e.clientY;
        }
      }
    };
    this.onPointerMoveBound = (e) => {
      if (this.activePointers.has(e.pointerId)) {
        this.activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      }
      if (this.mode !== 'garage') return;
      if (this.activePointers.size >= 2) {
        const pts = Array.from(this.activePointers.values());
        const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
        if (this.lastPinchDist > 0) {
          const delta = this.lastPinchDist - dist;
          this.garageOrbitDist = THREE.MathUtils.clamp(this.garageOrbitDist + delta * 0.015, 3.6, 9.6);
          this.garageTargetDist = this.garageOrbitDist;
          this.garageLerpingToPreset = false;
          this.garageSpinPauseTimer = 2.6;
        }
        this.lastPinchDist = dist;
        return;
      }
      if (this.isDraggingOrbit) {
        const dx = e.clientX - this.lastPointerX;
        const dy = e.clientY - this.lastPointerY;
        this.lastPointerX = e.clientX;
        this.lastPointerY = e.clientY;
        this.garageOrbitYaw -= dx * 0.0085;
        this.garageOrbitPitch = THREE.MathUtils.clamp(this.garageOrbitPitch + dy * 0.0055, 0.05, 0.68);
        this.garageTargetYaw = this.garageOrbitYaw;
        this.garageTargetPitch = this.garageOrbitPitch;
        this.garageLerpingToPreset = false;
        this.garageSpinPauseTimer = 2.6;
      }
    };
    this.onPointerUpBound = (e) => {
      this.activePointers.delete(e.pointerId);
      if (this.activePointers.size < 2) {
        this.lastPinchDist = 0;
      }
      if (this.activePointers.size === 1) {
        const remaining = Array.from(this.activePointers.values())[0];
        this.lastPointerX = remaining.x;
        this.lastPointerY = remaining.y;
        this.isDraggingOrbit = this.mode === 'garage';
      } else {
        this.isDraggingOrbit = false;
      }
    };
    this.onWheelBound = (e) => {
      if (this.mode === 'garage') {
        this.garageOrbitDist = THREE.MathUtils.clamp(this.garageOrbitDist + e.deltaY * 0.004, 3.6, 9.6);
        this.garageTargetDist = this.garageOrbitDist;
        this.garageLerpingToPreset = false;
        this.garageSpinPauseTimer = 2.4;
      }
    };
    this.onContextLostBound = (e) => {
      e.preventDefault();
      this.stopLoop();
    };
    this.onContextRestoredBound = () => {
      this.startLoop();
    };

    window.addEventListener('resize', this.onResizeBound);
    window.addEventListener('keydown', this.onKeyDownBound);
    window.addEventListener('keyup', this.onKeyUpBound);
    this.renderer.domElement.addEventListener('pointerdown', this.onPointerDownBound);
    window.addEventListener('pointermove', this.onPointerMoveBound);
    window.addEventListener('pointerup', this.onPointerUpBound);
    window.addEventListener('pointercancel', this.onPointerUpBound);
    this.renderer.domElement.addEventListener('wheel', this.onWheelBound, { passive: true });
    this.renderer.domElement.addEventListener('webglcontextlost', this.onContextLostBound);
    this.renderer.domElement.addEventListener('webglcontextrestored', this.onContextRestoredBound);

    this.lastTs = performance.now();
    this.startLoop();
  }

  private createCheckpointGate(): THREE.Group {
    const g = new THREE.Group();

    // Vertical overhead checkpoint target indicator (sleek downward chevron-pointer & diamond)
    const indicatorGroup = new THREE.Group();
    indicatorGroup.position.set(0, 9.2, 0);
    const indAmberMat = new THREE.MeshBasicMaterial({
      color: 0xf59e0b,
      transparent: true,
      opacity: 0.92,
      depthWrite: false,
    });
    const indGlowMat = new THREE.MeshBasicMaterial({
      color: 0xfef08a,
      transparent: true,
      opacity: 0.95,
      depthWrite: false,
    });
    const tipDown = new THREE.Mesh(new THREE.ConeGeometry(1.45, 2.7, 4), indAmberMat);
    tipDown.rotation.x = Math.PI;
    tipDown.rotation.y = Math.PI / 4;
    tipDown.position.set(0, -0.9, 0);
    const topCap = new THREE.Mesh(new THREE.ConeGeometry(1.45, 1.8, 4), indGlowMat);
    topCap.rotation.y = Math.PI / 4;
    topCap.position.set(0, 1.35, 0);
    indicatorGroup.add(tipDown, topCap);
    this.checkpointIndicatorGroup = indicatorGroup;

    // Floating overhead 3D directional arrow pointing toward the NEXT checkpoint (+Z local)
    const dirArrowGroup = new THREE.Group();
    dirArrowGroup.position.set(0, 5.1, 0);

    const arrowMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.94,
      depthWrite: false,
    });
    const arrowAccentMat = new THREE.MeshBasicMaterial({
      color: 0xfef08a,
      transparent: true,
      opacity: 0.95,
      depthWrite: false,
    });
    const shaft = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.68, 4.4), arrowMat);
    shaft.position.set(0, 0, -1.1);
    const head = new THREE.Mesh(new THREE.ConeGeometry(2.25, 3.6, 4), arrowAccentMat);
    head.rotation.x = Math.PI / 2;
    head.rotation.y = Math.PI / 4;
    head.scale.set(1.1, 1.0, 0.48);
    head.position.set(0, 0, 2.45);

    const tailChevL = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.48, 2.1), arrowAccentMat);
    tailChevL.position.set(-1.05, 0, -2.7);
    tailChevL.rotation.y = 0.58;
    const tailChevR = tailChevL.clone();
    tailChevR.position.x = 1.05;
    tailChevR.rotation.y = -0.58;

    dirArrowGroup.add(shaft, head, tailChevL, tailChevR);
    this.checkpointDirGroup = dirArrowGroup;

    // Ground-level directional chevron arrow pointing directly toward the NEXT checkpoint (+Z local)
    const floorArrowGroup = new THREE.Group();
    floorArrowGroup.position.set(0, 0.34, 0);
    const floorMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.92,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const floorTipMat = new THREE.MeshBasicMaterial({
      color: 0xfef08a,
      transparent: true,
      opacity: 0.95,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });

    const chevShape = new THREE.Shape();
    chevShape.moveTo(0, 4.8);
    chevShape.lineTo(3.4, 1.0);
    chevShape.lineTo(1.4, 1.0);
    chevShape.lineTo(1.4, -3.6);
    chevShape.lineTo(-1.4, -3.6);
    chevShape.lineTo(-1.4, 1.0);
    chevShape.lineTo(-3.4, 1.0);
    chevShape.closePath();
    const chevGeo = new THREE.ShapeGeometry(chevShape);
    chevGeo.rotateX(Math.PI / 2); // Shape +Y -> World +Z
    const floorArrowMesh = new THREE.Mesh(chevGeo, floorMat);

    const beakShape = new THREE.Shape();
    beakShape.moveTo(0, 10.5);
    beakShape.lineTo(2.8, 6.8);
    beakShape.lineTo(-2.8, 6.8);
    beakShape.closePath();
    const beakGeo = new THREE.ShapeGeometry(beakShape);
    beakGeo.rotateX(Math.PI / 2);
    const floorBeak = new THREE.Mesh(beakGeo, floorTipMat);

    floorArrowGroup.add(floorArrowMesh, floorBeak);
    this.checkpointFloorArrowGroup = floorArrowGroup;

    g.add(indicatorGroup, dirArrowGroup, floorArrowGroup);
    return g;
  }

  private createNextCheckpointBeacon(): THREE.Group {
    const g = new THREE.Group();
    const mat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.45,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(5.8, 7.6, 36),
      new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.48,
        side: THREE.DoubleSide,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.26;
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.8, 16, 18, 1, true), mat);
    beam.position.y = 8;
    g.add(ring, beam);
    return g;
  }

  private createStartFinishGantry(): THREE.Group {
    const g = new THREE.Group();
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 64;
    const ctx = c.getContext('2d')!;
    const sq = 16;
    for (let y = 0; y < 64; y += sq) {
      for (let x = 0; x < 256; x += sq) {
        ctx.fillStyle = ((x / sq + y / sq) % 2 === 0) ? '#f8fafc' : '#090b0f';
        ctx.fillRect(x, y, sq, sq);
      }
    }
    const checkerTex = new THREE.CanvasTexture(c);
    checkerTex.colorSpace = THREE.SRGBColorSpace;
    checkerTex.wrapS = THREE.RepeatWrapping;
    checkerTex.wrapT = THREE.RepeatWrapping;

    const steelMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.45, metalness: 0.72 });
    const postL = new THREE.Mesh(new THREE.BoxGeometry(0.9, 10.5, 0.9), steelMat);
    postL.position.set(-10.5, 5.25, 0);
    const postR = postL.clone();
    postR.position.x = 10.5;

    const bannerMat = new THREE.MeshStandardMaterial({
      map: checkerTex,
      emissive: 0xffffff,
      emissiveMap: checkerTex,
      emissiveIntensity: 0.32,
      roughness: 0.35,
    });
    const banner = new THREE.Mesh(new THREE.BoxGeometry(22, 2.2, 0.65), bannerMat);
    banner.position.set(0, 9.6, 0);

    const floorLine = new THREE.Mesh(
      new THREE.PlaneGeometry(19.6, 2.4),
      new THREE.MeshBasicMaterial({ map: checkerTex, side: THREE.DoubleSide })
    );
    floorLine.rotation.x = -Math.PI / 2;
    floorLine.position.y = 0.21;

    g.add(postL, postR, banner, floorLine);
    return g;
  }

  private getOrCreateTrackMarkerAssets() {
    if (this.rallySignAssets) return this.rallySignAssets;

    const makeArrowTex = (dir: 'left' | 'right') => {
      const c = document.createElement('canvas');
      c.width = 128;
      c.height = 64;
      const ctx = c.getContext('2d')!;
      ctx.fillStyle = '#ea580c';
      ctx.fillRect(0, 0, 128, 64);
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 6;
      ctx.strokeRect(3, 3, 122, 58);

      ctx.strokeStyle = '#fef08a';
      ctx.lineWidth = 10;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      const drawChevron = (cx: number) => {
        ctx.beginPath();
        if (dir === 'right') {
          ctx.moveTo(cx - 12, 16);
          ctx.lineTo(cx + 12, 32);
          ctx.lineTo(cx - 12, 48);
        } else {
          ctx.moveTo(cx + 12, 16);
          ctx.lineTo(cx - 12, 32);
          ctx.lineTo(cx + 12, 48);
        }
        ctx.stroke();
      };
      drawChevron(42);
      drawChevron(84);

      const tex = new THREE.CanvasTexture(c);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = Math.min(4, this.renderer.capabilities.getMaxAnisotropy());
      return tex;
    };

    const leftTex = makeArrowTex('left');
    const rightTex = makeArrowTex('right');
    const postGeo = new THREE.CylinderGeometry(0.09, 0.11, 2.5, 8);
    const boardGeo = new THREE.BoxGeometry(2.6, 1.25, 0.12);
    const postMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.6, metalness: 0.4 });
    const leftMat = new THREE.MeshStandardMaterial({
      map: leftTex,
      emissive: 0xf97316,
      emissiveMap: leftTex,
      emissiveIntensity: 0.35,
      roughness: 0.4,
    });
    const rightMat = new THREE.MeshStandardMaterial({
      map: rightTex,
      emissive: 0xf97316,
      emissiveMap: rightTex,
      emissiveIntensity: 0.35,
      roughness: 0.4,
    });
    const coneGeo = new THREE.ConeGeometry(0.46, 1.45, 6);
    const coneMat = new THREE.MeshStandardMaterial({
      color: 0xf97316,
      emissive: 0xf97316,
      emissiveIntensity: 0.5,
      roughness: 0.45,
    });

    this.rallySignAssets = { postGeo, boardGeo, postMat, leftMat, rightMat, leftTex, rightTex, coneGeo, coneMat };
    return this.rallySignAssets;
  }

  private rebuildTrackMarkers(ev: RaceEvent): void {
    while (this.trackMarkersGroup.children.length > 0) {
      const child = this.trackMarkersGroup.children[0];
      if (child === this.trackRouteLine) {
        this.trackRouteLine.geometry.dispose();
        (this.trackRouteLine.material as THREE.Material).dispose();
      }
      this.trackMarkersGroup.remove(child);
    }
    this.trackRouteLine = null;

    // Position Start/Finish checkered gantry at checkpoints[0]
    const p0 = ev.routePath[0] ?? ev.checkpoints[0];
    this.startFinishGate.position.set(p0.x, 0, p0.z);
    this.startFinishGate.rotation.y = ev.startHeading;
    this.startFinishGate.visible = true;

    const isRally = ev.type === 'Off-Road';
    const assets = this.getOrCreateTrackMarkerAssets();

    // Road-hugging glowing chevron arrow ribbon following ev.routePath strictly along road/trail!
    const pathPts = ev.routePath.length >= 2 ? ev.routePath : ev.checkpoints;
    const seq = ev.closed ? [...pathPts, pathPts[0]] : pathPts;
    const halfW = isRally ? 3.2 : 3.8;
    const positions: number[] = [];
    const uvs: number[] = [];
    const indices: number[] = [];
    let accumDist = 0;

    for (let i = 0; i < seq.length; i++) {
      const pt = seq[i];
      const prev = seq[Math.max(0, i - 1)];
      const next = seq[Math.min(seq.length - 1, i + 1)];
      let tx = next.x - prev.x;
      let tz = next.z - prev.z;
      const tLen = Math.hypot(tx, tz) || 1;
      tx /= tLen;
      tz /= tLen;
      const rx = -tz;
      const rz = tx;
      if (i > 0) accumDist += Math.hypot(pt.x - seq[i - 1].x, pt.z - seq[i - 1].z);

      positions.push(pt.x - rx * halfW, 0.36, pt.z - rz * halfW);
      positions.push(pt.x + rx * halfW, 0.36, pt.z + rz * halfW);
      const vCoord = accumDist / 16;
      uvs.push(0, vCoord);
      uvs.push(1, vCoord);

      if (i < seq.length - 1) {
        const a = i * 2;
        const b = a + 1;
        const c = a + 2;
        const d = a + 3;
        // CCW upward-facing (+Y normal) winding
        indices.push(a, b, c);
        indices.push(b, d, c);
      }
    }

    const ribbonGeo = new THREE.BufferGeometry();
    ribbonGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    ribbonGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    ribbonGeo.setIndex(indices);
    ribbonGeo.computeVertexNormals();
    const ribbonMat = new THREE.MeshBasicMaterial({
      map: this.textures.raceChevron,
      color: isRally ? 0xff9f43 : 0xffffff,
      transparent: true,
      opacity: isRally ? 0.94 : 0.9,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -4,
      polygonOffsetUnits: -4,
      side: THREE.DoubleSide,
    });
    this.trackRouteLine = new THREE.Mesh(ribbonGeo, ribbonMat);
    this.trackMarkersGroup.add(this.trackRouteLine);

    // Checkpoints are rendered exclusively via directional arrows + overhead indicator (no flanking cones)
    void assets;

    // Rallye Special Stage 3D Corner Chevron Boards on outside curves
    if (isRally && pathPts.length >= 5) {
      let lastSignDist = -999;
      let distWalked = 0;
      for (let i = 2; i < pathPts.length - 2; i++) {
        const pPrev = pathPts[i - 2];
        const pCurr = pathPts[i];
        const pNext = pathPts[i + 2];
        distWalked += Math.hypot(pathPts[i].x - pathPts[i - 1].x, pathPts[i].z - pathPts[i - 1].z);
        if (distWalked - lastSignDist < 54) continue;

        const inAng = Math.atan2(pCurr.x - pPrev.x, pCurr.z - pPrev.z);
        const outAng = Math.atan2(pNext.x - pCurr.x, pNext.z - pCurr.z);
        const turnDelta = wrapAngle(outAng - inAng);
        if (Math.abs(turnDelta) < 0.36) continue;

        const isLeftTurn = turnDelta > 0;
        // Outside shoulder: Right (-cos, +sin) for Left turns; Left (+cos, -sin) for Right turns
        const sideSign = isLeftTurn ? -1 : 1;
        const latX = Math.cos(inAng) * sideSign;
        const latZ = -Math.sin(inAng) * sideSign;
        const sx = pCurr.x + latX * 6.5;
        const sz = pCurr.z + latZ * 6.5;
        if (isWaterAt(sx, sz)) continue;
        const sy = getTerrainHeightAt(sx, sz);

        const signGroup = new THREE.Group();
        signGroup.position.set(sx, sy, sz);
        signGroup.rotation.y = inAng + Math.PI;

        const post = new THREE.Mesh(assets.postGeo, assets.postMat);
        post.position.y = 1.25;
        const board = new THREE.Mesh(assets.boardGeo, isLeftTurn ? assets.leftMat : assets.rightMat);
        board.position.y = 2.45;
        signGroup.add(post, board);
        this.trackMarkersGroup.add(signGroup);
        lastSignDist = distWalked;
      }
    }
  }

  private spawnTraffic(): void {
    const trafficModels = [
      'fiamma-vitta',
      'fiamma-polia',
      'fiamma-sereno',
      'guara-classico',
      'volker-foot',
      'volker-tuli',
      'norland-flor',
      'rivelle-lino',
      'bellier-67',
      'volker-cargo',
      'fiamma-dardo',
      'guara-nexus',
      'norland-kabo',
      'volker-vertice',
      'fiamma-stello',
      'guara-cheva',
      'guara-monzera',
      'volker-soberano',
      'volker-alvorada',
      'norland-valkir',
      'rivelle-megan',
    ];
    const colors = [
      '#e2e8f0',
      '#94a3b8',
      '#475569',
      '#dc2626',
      '#1d4ed8',
      '#eab308',
      '#15803d',
      '#0f172a',
      '#f8fafc',
      '#7c2d12',
      '#0ea5e9',
      '#ea580c',
      '#6366f1',
      '#14b8a6',
    ];

    const g = this.trafficGraph;
    if (g.edges.length === 0) return;

    // Streamed local traffic bubble: strictly max 50 active vehicles within 500m radius of the player
    const totalCount = this.isTabletPerformance ? TABLET_GRAPHICS.trafficCount : this.isMobileDevice ? 36 : 50;
    const spawnBuckets: Array<{ count: number; filter: (e: TrafficRoadGraph['edges'][number]) => boolean }> = [
      { count: Math.round(totalCount * 0.22), filter: (e) => e.tier === 'highway' },
      { count: Math.round(totalCount * 0.12), filter: (e) => e.isBridge },
      { count: Math.round(totalCount * 0.42), filter: (e) => !e.isBridge && (e.tier === 'primary' || e.tier === 'secondary') },
      { count: Math.round(totalCount * 0.18), filter: (e) => e.tier === 'local' },
      { count: totalCount, filter: (e) => e.tier === 'dirt' },
    ];

    let globalIdx = 0;
    for (let b = 0; b < spawnBuckets.length && globalIdx < totalCount; b++) {
      const bucket = spawnBuckets[b];
      const count = b === spawnBuckets.length - 1 ? totalCount - globalIdx : Math.min(bucket.count, totalCount - globalIdx);
      for (let k = 0; k < count && globalIdx < totalCount; k++) {
        let edgeIdx = g.pickEdgeInRing(DEFAULT_SPAWN.x, DEFAULT_SPAWN.z, 55, 485, bucket.filter);
        if (edgeIdx === -1) edgeIdx = g.pickEdgeInRing(DEFAULT_SPAWN.x, DEFAULT_SPAWN.z, 45, 490);
        if (edgeIdx === -1) edgeIdx = g.pickRandomEdge(bucket.filter);
        const edge = g.edges[edgeIdx];
        const edgeT = 0.12 + Math.random() * 0.76;
        const pos = g.sampleEdgeLane(edgeIdx, edgeT);
        const nextEdgeIdx = g.pickNextEdge(edgeIdx);
        const speedFactor = 0.8 + (globalIdx % 5) * 0.08 + Math.random() * 0.06;
        const baseSpeed = edge.maxSpeed * speedFactor;

        const modelId = trafficModels[globalIdx % trafficModels.length];
        const spec = getVehicleById(modelId);
        const cfg = createDefaultConfig(spec);
        cfg.paintColor = colors[globalIdx % colors.length];
        cfg.paintFinish = 'gloss';
        const rig = buildCarMesh(spec, cfg, this.textures.contactShadow, {
          isTraffic: true,
          headlightGlowTex: this.textures.headlightGlow,
        });
        if (rig.headlightBeamMesh && rig.headlightBeamMat) {
          rig.headlightBeamMesh.visible = this.currentHeadlightFactor > 0.08;
          rig.headlightBeamMat.opacity = THREE.MathUtils.clamp(this.currentHeadlightFactor * 0.78, 0, 0.78);
        }
        rig.headlightMat.emissiveIntensity = 1.8 + this.currentHeadlightFactor * 4.4;
        rig.brakeLightMat.emissiveIntensity = this.getDynamicBrakeLightIntensity(false);

        const yBase = getTerrainHeightAt(pos.x, pos.z) + 0.14;
        rig.root.position.set(pos.x, yBase, pos.z);
        this.world.worldGroup.add(rig.root);

        this.traffic.push({
          rig,
          spec,
          x: pos.x,
          z: pos.z,
          heading: Math.atan2(edge.tx, edge.tz),
          speed: baseSpeed * 0.9,
          curveT: edgeT,
          laneOffset: 0,
          targetLaneOffset: 0,
          baseSpeed,
          routeIdx: 0,
          dirSign: 1,
          steerAngle: 0,
          bodyRoll: 0,
          nitroBoost: 0,
          isBraking: false,
          stuckTimer: 0,
          graphEdgeIdx: edgeIdx,
          nextGraphEdgeIdx: nextEdgeIdx,
          edgeT,
          speedFactor,
          lap: 1,
          checkpointIdx: 0,
          checkpointsPassed: 0,
          lapStartTime: 0,
          bestLapTime: null,
          finished: false,
          finishTime: null,
          progress: 0,
          progressPct: 0,
        });
        globalIdx++;
      }
    }
  }

  private spawnPoliceUnits(): void {
    const policeSpec = getVehicleById('guara-supremo');
    // 4 regional patrol loops (one per city) so police cruisers actively roam the map!
    const patrolLoops: Vec2[][] = [
      // Aramar
      [
        { x: -120, z: 250 },
        { x: 620, z: 250 },
        { x: 620, z: 655 },
        { x: -20, z: 655 },
      ],
      // São Jerônimo
      [
        { x: -1060, z: -245 },
        { x: -470, z: -245 },
        { x: -470, z: 155 },
        { x: -1060, z: 155 },
      ],
      // Imaculada das Pedras
      [
        { x: -740, z: -830 },
        { x: 40, z: -830 },
        { x: 40, z: -390 },
        { x: -740, z: -390 },
      ],
      // Barra dos Mangues
      [
        { x: 600, z: -710 },
        { x: 1275, z: -710 },
        { x: 1275, z: -395 },
        { x: 600, z: -395 },
      ],
    ];

    const bgGeo = new THREE.PlaneGeometry(2.5, 0.34);
    const fillGeo = new THREE.PlaneGeometry(2.36, 0.2);
    // Anchor fill scale around its left edge so health drops smoothly left-to-right
    fillGeo.translate(1.18, 0, 0);

    for (let i = 0; i < patrolLoops.length; i++) {
      const cfg = createDefaultConfig(policeSpec);
      cfg.paintColor = '#f8fafc';
      const rig = buildCarMesh(policeSpec, cfg, this.textures.contactShadow, {
        isPolice: true,
        headlightGlowTex: this.textures.headlightGlow,
      });

      const looped = computeClosedRoadLoop(patrolLoops[i]);
      const patrolPoints = looped.length >= 2 ? looped : patrolLoops[i];
      const startPt = patrolPoints[0];
      const nextPt = patrolPoints[1] ?? startPt;
      const initHeading = Math.atan2(nextPt.x - startPt.x, nextPt.z - startPt.z);
      const y = getTerrainHeightAt(startPt.x, startPt.z) + 0.14;

      // Floating 3D health bar above each police cruiser
      const hpBarGroup = new THREE.Group();
      hpBarGroup.position.set(0, 2.55, 0);
      const bgMat = new THREE.MeshBasicMaterial({
        color: 0x090b0f,
        transparent: true,
        opacity: 0.85,
        side: THREE.DoubleSide,
        depthTest: false,
      });
      const bgMesh = new THREE.Mesh(bgGeo, bgMat);
      bgMesh.renderOrder = 20;
      const hpBarMat = new THREE.MeshBasicMaterial({
        color: 0x10b981,
        side: THREE.DoubleSide,
        depthTest: false,
      });
      const hpBarFill = new THREE.Mesh(fillGeo, hpBarMat);
      hpBarFill.position.set(-1.18, 0, 0.01);
      hpBarFill.renderOrder = 21;
      hpBarGroup.add(bgMesh, hpBarFill);
      hpBarGroup.visible = false;
      rig.root.add(hpBarGroup);

      rig.root.position.set(startPt.x, y, startPt.z);
      rig.root.rotation.y = initHeading;
      rig.root.visible = true;
      this.world.worldGroup.add(rig.root);

      const homeCx = patrolPoints.reduce((s, p) => s + p.x, 0) / Math.max(1, patrolPoints.length);
      const homeCz = patrolPoints.reduce((s, p) => s + p.z, 0) / Math.max(1, patrolPoints.length);
      const nearestEdge = this.trafficGraph.findNearestEdge(startPt.x, startPt.z, initHeading);
      const nextEdge = this.trafficGraph.pickNextEdge(nearestEdge.edgeIdx, { x: homeCx, z: homeCz, maxRadius: 560 });

      this.policeUnits.push({
        rig,
        spec: policeSpec,
        x: startPt.x,
        z: startPt.z,
        heading: initHeading,
        speed: 11,
        curveT: 0,
        laneOffset: 0,
        targetLaneOffset: 0,
        baseSpeed: 12.2 + (i % 2) * 1.4,
        routeIdx: 0,
        dirSign: 1,
        steerAngle: 0,
        bodyRoll: 0,
        nitroBoost: 100,
        isBraking: false,
        stuckTimer: 0,
        graphEdgeIdx: nearestEdge.edgeIdx,
        nextGraphEdgeIdx: nextEdge,
        edgeT: nearestEdge.t,
        homeCenterX: homeCx,
        homeCenterZ: homeCz,
        homeRadius: 560,
        needEdgeResync: false,
        lap: 1,
        checkpointIdx: 0,
        checkpointsPassed: 0,
        lapStartTime: 0,
        bestLapTime: null,
        finished: false,
        finishTime: null,
        progress: 0,
        progressPct: 0,
        hp: 100,
        maxHp: 100,
        patrolPoints,
        patrolIdx: 1 % patrolPoints.length,
        destroyed: false,
        respawnTimer: 0,
        damageCooldown: 0,
        smokeAccum: 0,
        hpBarGroup,
        hpBarFill,
        hpBarMat,
      });
    }
  }

  private spawnLandmarkBeacons(): void {
    const ringGeo = new THREE.RingGeometry(4.2, 5.1, 36);
    ringGeo.rotateX(-Math.PI / 2);
    const beamGeo = new THREE.CylinderGeometry(0.24, 1.8, 22, 16, 1, true);
    const diamondGeo = new THREE.OctahedronGeometry(0.95, 0);

    const targets = LANDMARKS.filter((l) => l.kind === 'dealership' || l.kind === 'garage' || l.kind === 'gas');
    const pillarGeo = new THREE.BoxGeometry(0.65, 5.2, 0.65);
    const headerGeo = new THREE.BoxGeometry(10.8, 0.85, 1.15);
    const stripGeo = new THREE.BoxGeometry(10.2, 0.24, 1.22);
    const bollardGeo = new THREE.BoxGeometry(0.38, 1.45, 0.38);
    const bollardCapGeo = new THREE.BoxGeometry(0.42, 0.24, 0.42);
    const frameMat = new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      roughness: 0.45,
      metalness: 0.6,
    });

    targets.forEach((lm) => {
      const isGas = lm.kind === 'gas';
      const hex = lm.kind === 'dealership' ? 0x38bdf8 : lm.kind === 'garage' ? 0x10b981 : 0xf59e0b;
      const group = new THREE.Group();
      const y = getTerrainHeightAt(lm.pos.x, lm.pos.z);
      group.position.set(lm.pos.x, y, lm.pos.z);
      group.rotation.y = lm.heading || 0;

      const ringMat = new THREE.MeshBasicMaterial({
        color: hex,
        transparent: true,
        opacity: isGas ? 0.78 : 0.72,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const ring = new THREE.Mesh(ringGeo, ringMat);
      ring.position.y = 0.12;
      if (isGas) ring.scale.setScalar(0.76);
      group.add(ring);

      const beamMat = new THREE.MeshBasicMaterial({
        color: hex,
        transparent: true,
        opacity: isGas ? 0.13 : 0.16,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const beam = new THREE.Mesh(beamGeo, beamMat);
      beam.position.y = 11.0;
      if (isGas) beam.scale.set(0.72, 0.82, 0.72);
      group.add(beam);

      const dMat = new THREE.MeshStandardMaterial({
        color: hex,
        emissive: hex,
        emissiveIntensity: 1.6,
        roughness: 0.2,
        metalness: 0.45,
      });
      const diamond = new THREE.Mesh(diamondGeo, dMat);
      diamond.position.y = isGas ? 3.5 : 4.6;
      group.add(diamond);

      const stripMat = new THREE.MeshStandardMaterial({
        color: hex,
        emissive: hex,
        emissiveIntensity: 1.8,
        roughness: 0.2,
      });

      if (isGas) {
        // Compact roadside pit-stop bollards framing the external repair pad (never encroaching on road)
        [-3.6, 3.6].forEach((ox) => {
          const post = new THREE.Mesh(bollardGeo, frameMat);
          post.position.set(ox, 0.72, 0);
          const cap = new THREE.Mesh(bollardCapGeo, stripMat);
          cap.position.set(ox, 1.56, 0);
          group.add(post, cap);
        });
      } else {
        // Architectural glowing neon entry arch portal facing the street for Garage & Dealership
        const pL = new THREE.Mesh(pillarGeo, frameMat);
        pL.position.set(-5.0, 2.6, 0);
        const pR = new THREE.Mesh(pillarGeo, frameMat);
        pR.position.set(5.0, 2.6, 0);
        const header = new THREE.Mesh(headerGeo, frameMat);
        header.position.set(0, 5.2, 0);
        const strip = new THREE.Mesh(stripGeo, stripMat);
        strip.position.set(0, 5.2, 0);
        group.add(pL, pR, header, strip);
      }

      this.world.worldGroup.add(group);
      this.landmarkBeacons.push({ group, diamond, ring, isGas });
    });
  }

  private spawnPhotoSpotBeacons(): void {
    const ringGeo = new THREE.RingGeometry(4.4, 5.2, 32);
    ringGeo.rotateX(-Math.PI / 2);
    const beamGeo = new THREE.CylinderGeometry(0.45, 2.2, 24, 12, 1, true);
    const diamondGeo = new THREE.OctahedronGeometry(0.95, 0);

    PHOTO_SPOTS.forEach((spot) => {
      const y = getTerrainHeightAt(spot.pos.x, spot.pos.z);
      const group = new THREE.Group();
      group.position.set(spot.pos.x, y, spot.pos.z);

      const ringMat = new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.72,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const ring = new THREE.Mesh(ringGeo, ringMat);
      ring.position.y = 0.28;
      group.add(ring);

      const beamMat = new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.16,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const beam = new THREE.Mesh(beamGeo, beamMat);
      beam.position.y = 12;
      group.add(beam);

      const diamondMat = new THREE.MeshStandardMaterial({
        color: 0x38bdf8,
        emissive: 0x0ea5e9,
        emissiveIntensity: 1.8,
        roughness: 0.2,
        metalness: 0.35,
      });
      const diamond = new THREE.Mesh(diamondGeo, diamondMat);
      diamond.position.y = 4.2;
      group.add(diamond);

      this.world.worldGroup.add(group);
      this.photoSpotBeacons.push({
        spot,
        group,
        diamond,
        ring,
        beam,
        diamondMat,
        ringMat,
        beamMat,
      });
    });
  }

  private ensureCollectibleResources() {
    if (this.collectibleShared) return this.collectibleShared;
    const ringGeo = new THREE.RingGeometry(1.75, 2.25, 20);
    ringGeo.rotateX(-Math.PI / 2);
    const beamGeo = new THREE.CylinderGeometry(0.18, 0.9, 10, 10, 1, true);
    const shortBeamGeo = new THREE.CylinderGeometry(0.14, 0.55, 3.2, 8, 1, true);
    const cashGeo = new THREE.OctahedronGeometry(0.75, 0);
    const vehicleGeo = new THREE.TorusKnotGeometry(0.58, 0.16, 28, 6);
    const crateGeo = new THREE.BoxGeometry(0.95, 0.95, 0.95);

    const makeSet = (hex: number, emissiveHex: number, ringOp: number, beamOp: number) => ({
      body: new THREE.MeshStandardMaterial({
        color: hex,
        emissive: emissiveHex,
        emissiveIntensity: 1.35,
        roughness: 0.25,
        metalness: 0.45,
      }),
      ring: new THREE.MeshBasicMaterial({
        color: hex,
        transparent: true,
        opacity: ringOp,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
      beam: new THREE.MeshBasicMaterial({
        color: hex,
        transparent: true,
        opacity: beamOp,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    });

    this.collectibleShared = {
      ringGeo,
      beamGeo,
      shortBeamGeo,
      cashGeo,
      vehicleGeo,
      crateGeo,
      mats: {
        cash: makeSet(0xfbbf24, 0xd97706, 0.42, 0.06),
        vehicle: makeSet(0xd946ef, 0xa21caf, 0.68, 0.13),
        crate: makeSet(0x10b981, 0x059669, 0.46, 0.08),
      },
    };
    return this.collectibleShared;
  }

  public setLockedVehiclePool(pool: LockedVehicleEntry[]): void {
    // The Veículopédia has one live token for EVERY locked classic (all eight
    // at the start of a career). Keep existing positions and the world budget
    // of 16 items; only swap non-vehicle slots when a token is missing.
    this.lockedVehiclePool = Array.from(new Map(pool.map(v => [v.id, v])).values());
    const poolById = new Map(this.lockedVehiclePool.map(v => [v.id, v]));
    const seen = new Set<string>();
    for (let i = this.collectibles.length - 1; i >= 0; i--) {
      const c = this.collectibles[i];
      if (c.item.kind !== 'vehicle') continue;
      const id = c.item.vehicleId;
      if (!id || !poolById.has(id) || seen.has(id)) {
        this.world.worldGroup.remove(c.group);
        this.collectibles.splice(i, 1);
      } else {
        seen.add(id);
      }
    }
    const targetVehCount = Math.min(16, this.lockedVehiclePool.length);
    while (seen.size < targetVehCount) {
      if (this.collectibles.length >= 16) {
        const swapIdx = this.collectibles.findIndex(c => c.item.kind !== 'vehicle');
        if (swapIdx < 0) break;
        this.world.worldGroup.remove(this.collectibles[swapIdx].group);
        this.collectibles.splice(swapIdx, 1);
      }
      const previous = this.collectibles.length;
      this.addOneRandomCollectible('vehicle');
      const item = this.collectibles[this.collectibles.length - 1]?.item;
      if (this.collectibles.length <= previous || item?.kind !== 'vehicle' || !item.vehicleId) break;
      seen.add(item.vehicleId);
    }
    while (this.collectibles.length < 16) this.addOneRandomCollectible('cash');
  }

  public getCollectiblesSnapshot(): RandomCollectible[] {
    return this.collectibles.map(c => c.item);
  }

  private pickRandomCollectibleSpot(): Vec2 {
    const eligibleRoads = ROAD_NETWORK.filter((r) => r.smoothPoints.length >= 2 && r.tier !== 'runway');
    for (let attempt = 0; attempt < 120; attempt++) {
      const road = eligibleRoads[Math.floor(Math.random() * eligibleRoads.length)];
      const idx = Math.floor(Math.random() * road.smoothPoints.length);
      const base = road.smoothPoints[idx];
      const angle = Math.random() * Math.PI * 2;
      // Tuck collectibles further off the road centerline (alleys, yards, hills, rural edges)
      const isRural = road.tier === 'dirt';
      const minOff = isRural ? 10 : 6.5;
      const maxOff = isRural ? 26 : 13.5;
      const offset = minOff + Math.random() * (maxOff - minOff);
      const x = base.x + Math.cos(angle) * offset;
      const z = base.z + Math.sin(angle) * offset;
      if (isWaterAt(x, z) || this.isPointBlocked(x, z, 2.5)) continue;
      if (Math.hypot(x - this.px, z - this.pz) < 110) continue;
      const tooClose = this.collectibles.some((c) => Math.hypot(c.item.x - x, c.item.z - z) < 135);
      if (tooClose) continue;
      return { x, z };
    }
    // Prefer a reachable road shoulder/center over placing successive tokens
    // at the same arbitrary first point if off-road trials were exhausted.
    for (const road of eligibleRoads) {
      for (let i = 0; i < road.smoothPoints.length; i += 4) {
        const { x, z } = road.smoothPoints[i];
        if (isWaterAt(x, z) || this.isPointBlocked(x, z, 2.5)) continue;
        if (Math.hypot(x - this.px, z - this.pz) < 110) continue;
        if (this.collectibles.some(c => Math.hypot(c.item.x - x, c.item.z - z) < 135)) continue;
        return { x, z };
      }
    }
    const fallback = eligibleRoads[0]?.smoothPoints[0] ?? { x: 0, z: 0 };
    return { x: fallback.x, z: fallback.z };
  }

  private pickAvailableLockedVehicle(): LockedVehicleEntry | null {
    const alreadySpawned = new Set(
      this.collectibles.filter((c) => c.item.kind === 'vehicle' && c.item.vehicleId).map((c) => c.item.vehicleId!)
    );
    const candidates = this.lockedVehiclePool.filter((v) => !alreadySpawned.has(v.id));
    if (candidates.length === 0) return null;
    return candidates[Math.floor(Math.random() * candidates.length)];
  }

  private addOneRandomCollectible(forcedKind?: CollectibleKind): void {
    const res = this.ensureCollectibleResources();
    const pos = this.pickRandomCollectibleSpot();
    let kind: CollectibleKind;
    let chosenVeh: LockedVehicleEntry | null = null;

    if (forcedKind === 'vehicle') {
      chosenVeh = this.pickAvailableLockedVehicle();
      kind = chosenVeh ? 'vehicle' : 'crate';
    } else if (forcedKind) {
      kind = forcedKind;
    } else {
      const roll = Math.random();
      if (roll < 0.35) {
        chosenVeh = this.pickAvailableLockedVehicle();
        kind = chosenVeh ? 'vehicle' : roll < 0.2 ? 'crate' : 'cash';
      } else if (roll < 0.8) {
        kind = 'cash';
      } else {
        kind = 'crate';
      }
    }

    const reward =
      kind === 'cash'
        ? 1500 + Math.floor(Math.random() * 5) * 500
        : kind === 'vehicle'
        ? 1000
        : 4000 + Math.floor(Math.random() * 3) * 1000;
    const label =
      kind === 'cash'
        ? `Maleta Oculta`
        : kind === 'vehicle' && chosenVeh
        ? `Ficha: ${chosenVeh.brandName} ${chosenVeh.name}`
        : `Caixa Rara Oculta`;
    const id = `col-${++this.collectibleSeq}`;
    const y = getTerrainHeightAt(pos.x, pos.z);
    const matSet = res.mats[kind];
    const bodyGeo = kind === 'cash' ? res.cashGeo : kind === 'vehicle' ? res.vehicleGeo : res.crateGeo;

    const group = new THREE.Group();
    group.position.set(pos.x, y, pos.z);
    const ring = new THREE.Mesh(res.ringGeo, matSet.ring);
    ring.position.y = 0.24;
    const beam = new THREE.Mesh(kind === 'vehicle' ? res.beamGeo : res.shortBeamGeo, matSet.beam);
    beam.position.y = kind === 'vehicle' ? 5 : 1.6;
    const mesh = new THREE.Mesh(bodyGeo, matSet.body);
    mesh.position.y = kind === 'vehicle' ? 1.9 : 1.45;
    group.add(ring, beam, mesh);
    this.world.worldGroup.add(group);

    this.collectibles.push({
      item: {
        id,
        kind,
        label,
        x: pos.x,
        z: pos.z,
        reward,
        ...(chosenVeh
          ? {
              vehicleId: chosenVeh.id,
              vehicleName: `${chosenVeh.brandName} ${chosenVeh.name}`,
              vehicleCategory: chosenVeh.category,
            }
          : {}),
      },
      group,
      mesh,
      ring,
      beam,
    });
  }

  private spawnRandomCollectibles(count: number): void {
    for (let i = 0; i < count; i++) {
      this.addOneRandomCollectible();
    }
  }

  public setCollectedPhotos(ids: string[]): void {
    this.collectedPhotoIds = new Set(ids);
    this.photoSpotBeacons.forEach((b) => {
      const done = this.collectedPhotoIds.has(b.spot.id);
      const hex = done ? 0x10b981 : 0x38bdf8;
      b.ringMat.color.setHex(hex);
      b.ringMat.opacity = done ? 0.32 : 0.72;
      b.beam.visible = !done;
      b.diamond.visible = !done;
      b.diamondMat.color.setHex(hex);
      b.diamondMat.emissive.setHex(done ? 0x059669 : 0x0ea5e9);
      b.beamMat.color.setHex(hex);
    });
  }

  public setStuntProgress(smashedIds: string[], jumpedIds: string[]): void {
    this.smashedBillboardIds = new Set(smashedIds);
    this.jumpedRampIds = new Set(jumpedIds);
    this.world.stunts.setSmashedIds(this.smashedBillboardIds);
  }

  public setSpeedTrapRecords(records: Record<string, number>): void {
    this.speedTrapRecords = new Map(Object.entries(records));
  }

  private spawnDebrisBurst(x: number, y: number, z: number, colorHexes: number[], count: number, spread = 7.5): void {
    if (!this.shardGeo) {
      this.shardGeo = new THREE.BoxGeometry(0.95, 0.72, 0.14);
    }
    const fwdX = Math.sin(this.pHeading);
    const fwdZ = Math.cos(this.pHeading);
    const baseSpeed = Math.max(9, Math.abs(this.pSpeed) * 0.65);

    for (let i = 0; i < count; i++) {
      const mat = new THREE.MeshStandardMaterial({
        color: colorHexes[i % colorHexes.length],
        roughness: 0.45,
        metalness: 0.2,
        transparent: true,
        opacity: 1,
      });
      const mesh = new THREE.Mesh(this.shardGeo, mat);
      mesh.position.set(
        x + (Math.random() - 0.5) * spread,
        y + (Math.random() - 0.2) * 3.2,
        z + (Math.random() - 0.5) * spread
      );
      mesh.rotation.set(Math.random() * Math.PI, Math.random() * Math.PI, Math.random() * Math.PI);
      const sc = 0.6 + Math.random() * 1.25;
      mesh.scale.set(sc, sc * (0.6 + Math.random() * 0.6), 1.15);
      this.world.worldGroup.add(mesh);

      const lateral = (Math.random() - 0.5) * 16;
      this.smashShards.push({
        mesh,
        vx: fwdX * (baseSpeed + Math.random() * 12) + -fwdZ * lateral,
        vy: 6.5 + Math.random() * 12,
        vz: fwdZ * (baseSpeed + Math.random() * 12) + fwdX * lateral,
        rx: (Math.random() - 0.5) * 12,
        ry: (Math.random() - 0.5) * 12,
        life: 0,
        maxLife: 1.7 + Math.random() * 0.9,
      });
    }
  }

  private spawnBillboardShards(bb: SmashBillboard): void {
    if (!this.shardGeo) {
      this.shardGeo = new THREE.BoxGeometry(0.95, 0.72, 0.14);
    }
    const baseY = Math.max(0, getTerrainHeightAt(bb.x, bb.z)) + 2.4;
    const accentColor = new THREE.Color(bb.accentColor);
    const whiteColor = new THREE.Color(0xf8fafc);
    const darkColor = new THREE.Color(0x1f2937);
    const colors = [accentColor, whiteColor, darkColor];

    const fwdX = Math.sin(this.pHeading);
    const fwdZ = Math.cos(this.pHeading);
    const baseSpeed = Math.max(10, Math.abs(this.pSpeed) * 0.72);

    for (let i = 0; i < 14; i++) {
      const mat = new THREE.MeshStandardMaterial({
        color: colors[i % colors.length],
        roughness: 0.45,
        metalness: 0.2,
        transparent: true,
        opacity: 1,
      });
      const mesh = new THREE.Mesh(this.shardGeo, mat);
      const spreadX = (Math.random() - 0.5) * 6.0;
      const spreadY = (Math.random() - 0.3) * 2.8;
      mesh.position.set(
        bb.x + spreadX * Math.cos(bb.yaw),
        baseY + spreadY,
        bb.z - spreadX * Math.sin(bb.yaw)
      );
      mesh.rotation.set(Math.random() * Math.PI, Math.random() * Math.PI, Math.random() * Math.PI);
      const sc = 0.55 + Math.random() * 1.1;
      mesh.scale.set(sc, sc * (0.6 + Math.random() * 0.6), 1);
      this.world.worldGroup.add(mesh);

      const lateral = (Math.random() - 0.5) * 14;
      this.smashShards.push({
        mesh,
        vx: fwdX * (baseSpeed + Math.random() * 10) + -fwdZ * lateral,
        vy: 5.5 + Math.random() * 10.5,
        vz: fwdZ * (baseSpeed + Math.random() * 10) + fwdX * lateral,
        rx: (Math.random() - 0.5) * 11,
        ry: (Math.random() - 0.5) * 11,
        life: 0,
        maxLife: 1.65 + Math.random() * 0.9,
      });
    }
  }

  public capturePhotoSpot(spotId: string): string | null {
    const spot = PHOTO_SPOTS.find((s) => s.id === spotId);
    if (!spot) return null;

    const prevFog = this.scene.fog;
    const prevWorldVis = this.world.worldGroup.visible;
    const prevGarageVis = this.world.garageGroup.visible;
    const prevPlayerVis = this.playerRig.root.visible;
    const prevGateVis = this.checkpointGate.visible;
    const prevNextVis = this.nextCheckpointBeacon.visible;
    const prevStartVis = this.startFinishGate.visible;
    const prevFinishVis = this.finishMarker.visible;
    const prevWpVis = this.waypointBeaconGroup.visible;
    const prevLandmarkVis = this.landmarkBeacons.map((b) => b.group.visible);
    const prevPhotoVis = this.photoSpotBeacons.map((b) => b.group.visible);
    const prevRacerBeaconVis = this.cityRacers.map((cr) => cr.beaconGroup.visible);
    const size = this.renderer.getSize(new THREE.Vector2());
    const prevPixelRatio = this.renderer.getPixelRatio();
    const prevFar = this.camera.far;

    try {
      this.world.worldGroup.visible = true;
      this.world.garageGroup.visible = false;
      this.playerRig.root.visible = false;
      this.checkpointGate.visible = false;
      this.nextCheckpointBeacon.visible = false;
      this.startFinishGate.visible = false;
      this.finishMarker.visible = false;
      this.waypointBeaconGroup.visible = false;
      this.landmarkBeacons.forEach((b) => {
        b.group.visible = false;
      });
      this.photoSpotBeacons.forEach((b) => {
        b.group.visible = false;
      });
      this.cityRacers.forEach((cr) => {
        cr.beaconGroup.visible = false;
      });

      // Soften fog slightly so the entire panoramic district reads crisply in the snapshot
      const fogColor = prevFog instanceof THREE.FogExp2 ? prevFog.color.getHex() : 0xdca26e;
      this.scene.fog = new THREE.FogExp2(fogColor, 0.00058);
      this.updateSunShadowAnchor(spot.lookAt[0], spot.lookAt[2]);

      const snapCam = new THREE.PerspectiveCamera(spot.fov, 16 / 9, 0.5, 4200);
      snapCam.position.set(spot.camPos[0], spot.camPos[1], spot.camPos[2]);
      snapCam.lookAt(spot.lookAt[0], spot.lookAt[1], spot.lookAt[2]);

      // Balanced 960x540 widescreen keeps crisp 3D fidelity while fitting all 6 photos in localStorage
      this.renderer.setPixelRatio(1);
      this.renderer.setSize(960, 540, false);
      this.renderer.render(this.scene, snapCam);
      const dataUrl = this.renderer.domElement.toDataURL('image/jpeg', 0.78);
      return dataUrl;
    } catch {
      return null;
    } finally {
      this.camera.far = prevFar;
      this.renderer.setPixelRatio(prevPixelRatio);
      this.renderer.setSize(size.x, size.y, false);
      this.scene.fog = prevFog;
      this.world.worldGroup.visible = prevWorldVis;
      this.world.garageGroup.visible = prevGarageVis;
      this.playerRig.root.visible = prevPlayerVis;
      this.checkpointGate.visible = prevGateVis;
      this.nextCheckpointBeacon.visible = prevNextVis;
      this.startFinishGate.visible = prevStartVis;
      this.finishMarker.visible = prevFinishVis;
      this.waypointBeaconGroup.visible = prevWpVis;
      this.landmarkBeacons.forEach((b, i) => {
        b.group.visible = prevLandmarkVis[i];
      });
      this.photoSpotBeacons.forEach((b, i) => {
        b.group.visible = prevPhotoVis[i];
      });
      this.cityRacers.forEach((cr, i) => {
        cr.beaconGroup.visible = prevRacerBeaconVis[i];
      });
      this.updateSunShadowAnchor();
      if (this.composer) {
        this.composer.render();
      } else {
        this.renderer.render(this.scene, this.camera);
      }
    }
  }

  private spawnCityRacers(): void {
    const diamondGeo = new THREE.OctahedronGeometry(0.62, 0);
    const ringGeo = new THREE.RingGeometry(2.6, 3.15, 28);
    ringGeo.rotateX(-Math.PI / 2);
    const beamGeo = new THREE.CylinderGeometry(0.18, 1.35, 16, 12, 1, true);

    CITY_RACERS.forEach((racer, idx) => {
      const spec = getVehicleById(racer.vehicleId);
      const cfg = buildRacerConfig(racer);
      const rig = buildCarMesh(spec, cfg, this.textures.contactShadow, {
        headlightGlowTex: this.textures.headlightGlow,
        neonUnderglowTex: this.textures.neonUnderglow,
      });

      // Build regional closed road loop for roaming city racer
      const looped = computeClosedRoadLoop(racer.patrolWaypoints);
      const patrolPoints: Vec2[] =
        looped.length >= 2
          ? looped
          : racer.patrolWaypoints.length >= 2
          ? racer.patrolWaypoints.slice()
          : [racer.spawnPos];
      const startIdx = patrolPoints.length > 1 ? Math.floor(((idx % 3) / 3) * patrolPoints.length) % patrolPoints.length : 0;
      const nextIdx = (startIdx + 1) % patrolPoints.length;
      const startPt = patrolPoints[startIdx];
      const nextPt = patrolPoints[nextIdx];
      const initHeading =
        patrolPoints.length > 1 && Math.hypot(nextPt.x - startPt.x, nextPt.z - startPt.z) > 0.5
          ? Math.atan2(nextPt.x - startPt.x, nextPt.z - startPt.z)
          : racer.spawnHeading;

      const x = startPt.x;
      const z = startPt.z;
      const y = getTerrainHeightAt(x, z) + 0.14;
      const baseSpeed =
        racer.difficulty === 'Difícil'
          ? 13.6
          : racer.difficulty === 'Médio'
          ? 12.1
          : 10.6;

      rig.root.position.set(x, y, z);
      rig.root.rotation.y = initHeading;
      this.world.worldGroup.add(rig.root);

      const accentHex = new THREE.Color(racer.accentColor).getHex();
      const beaconGroup = new THREE.Group();
      beaconGroup.position.set(x, y, z);

      const diamondMat = new THREE.MeshStandardMaterial({
        color: accentHex,
        emissive: accentHex,
        emissiveIntensity: 1.5,
        metalness: 0.4,
        roughness: 0.25,
      });
      const diamondMesh = new THREE.Mesh(diamondGeo, diamondMat);
      diamondMesh.position.y = 3.15;
      beaconGroup.add(diamondMesh);

      const ringMat = new THREE.MeshBasicMaterial({
        color: accentHex,
        transparent: true,
        opacity: 0.65,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const ringMesh = new THREE.Mesh(ringGeo, ringMat);
      ringMesh.position.y = 0.08;
      beaconGroup.add(ringMesh);

      const beamMat = new THREE.MeshBasicMaterial({
        color: accentHex,
        transparent: true,
        opacity: 0.16,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const beamMesh = new THREE.Mesh(beamGeo, beamMat);
      beamMesh.position.y = 8.0;
      beaconGroup.add(beamMesh);

      this.world.worldGroup.add(beaconGroup);

      const homeCx = patrolPoints.reduce((s, p) => s + p.x, 0) / Math.max(1, patrolPoints.length);
      const homeCz = patrolPoints.reduce((s, p) => s + p.z, 0) / Math.max(1, patrolPoints.length);
      const nearestEdge = this.trafficGraph.findNearestEdge(x, z, initHeading);
      const nextEdge = this.trafficGraph.pickNextEdge(nearestEdge.edgeIdx, { x: homeCx, z: homeCz, maxRadius: 480 });

      this.cityRacers.push({
        racer,
        rig,
        beaconGroup,
        diamondMesh,
        diamondMat,
        ringMesh,
        ringMat,
        beamMesh,
        beamMat,
        x,
        z,
        y,
        heading: initHeading,
        defeated: false,
        patrolPoints,
        patrolIdx: nextIdx,
        graphEdgeIdx: nearestEdge.edgeIdx,
        nextGraphEdgeIdx: nextEdge,
        edgeT: nearestEdge.t,
        homeCenterX: homeCx,
        homeCenterZ: homeCz,
        homeRadius: 480,
        speed: baseSpeed * 0.6,
        baseSpeed,
        steerAngle: 0,
        bodyRoll: 0,
        isBraking: false,
      });
    });
  }

  public setDefeatedRacers(ids: string[]): void {
    this.defeatedRacerIds = new Set(ids);
    this.cityRacers.forEach((cr) => {
      const defeated = this.defeatedRacerIds.has(cr.racer.id);
      cr.defeated = defeated;
      const col = defeated ? 0x10b981 : new THREE.Color(cr.racer.accentColor).getHex();
      cr.diamondMat.color.setHex(col);
      cr.diamondMat.emissive.setHex(col);
      cr.ringMat.color.setHex(col);
      cr.beamMat.color.setHex(col);
      cr.beamMat.opacity = defeated ? 0.09 : 0.16;
    });
  }

  public teleportToRacer(racerId: string): void {
    const cr = this.cityRacers.find((item) => item.racer.id === racerId);
    if (!cr) return;
    const backX = cr.x - Math.sin(cr.heading) * 9.5 - Math.cos(cr.heading) * 3.0;
    const backZ = cr.z - Math.cos(cr.heading) * 9.5 + Math.sin(cr.heading) * 3.0;
    const roadSafe = getClosestRoadPoint(backX, backZ);
    const tx = !isWaterAt(backX, backZ) && roadSafe.dist < 10 ? backX : roadSafe.x;
    const tz = !isWaterAt(backX, backZ) && roadSafe.dist < 10 ? backZ : roadSafe.z;
    this.teleportTo(tx, tz, cr.heading);
  }

  public setWaypoint(wp: MapWaypoint | null): void {
    this.activeWaypoint = wp;
    if (!wp) {
      this.waypointBeaconGroup.visible = false;
      this.cachedWaypointRoute = [];
      this.lastRoutePlayerX = Infinity;
      this.lastRoutePlayerZ = Infinity;
      this.lastRouteTargetX = Infinity;
      this.lastRouteTargetZ = Infinity;
      this.routeRecomputeTimer = 0;
      return;
    }
    // If tracking a roaming city racer, start from its live position
    let tx = wp.x;
    let tz = wp.z;
    if (wp.kind === 'racer') {
      const cr = this.cityRacers.find((item) => item.racer.id === wp.id);
      if (cr) {
        tx = cr.x;
        tz = cr.z;
        wp.x = tx;
        wp.z = tz;
      }
    }
    const y = getTerrainHeightAt(tx, tz);
    const hex = new THREE.Color(wp.color).getHex();
    (this.waypointDiamond.material as THREE.MeshStandardMaterial).color.setHex(hex);
    (this.waypointDiamond.material as THREE.MeshStandardMaterial).emissive.setHex(hex);
    (this.waypointRing.material as THREE.MeshBasicMaterial).color.setHex(hex);
    (this.waypointBeam.material as THREE.MeshBasicMaterial).color.setHex(hex);
    this.waypointBeaconGroup.position.set(tx, y, tz);
    this.waypointBeaconGroup.visible = this.mode === 'freeroam';
    this.cachedWaypointRoute = computeGpsRoute(this.px, this.pz, tx, tz);
    this.lastRoutePlayerX = this.px;
    this.lastRoutePlayerZ = this.pz;
    this.lastRouteTargetX = tx;
    this.lastRouteTargetZ = tz;
    this.routeRecomputeTimer = 0;
  }

  public skipRaceIntro(): void {
    if (this.mode === 'race' && this.raceIntroTimer > 0) {
      this.raceIntroTimer = 0;
      this.audio.playUiClick();
    }
  }

  // ==================== PUBLIC API FOR REACT ====================

  public setRearView(active: boolean): boolean {
    this.rearViewEnabled = active && !this.paused && (this.mode === 'freeroam' || this.mode === 'race');
    if (!active) this.keys.delete('KeyV');
    return this.rearViewEnabled;
  }

  public setPaused(paused: boolean): void {
    if (this.paused !== paused) {
      this.tabletBudget.resetSamples();
      this.tabletPacer.reset();
    }
    this.paused = paused;
    if (paused) {
      this.rearViewEnabled = false;
      this.keys.clear();
      this.touchControls = { throttle: false, brake: false, left: false, right: false, drift: false, nitro: false };
      this.touchSteerAxis = null;
      this.physicsAccum = 0;
      this.vehicleMotion.reset();
    }
  }

  public setMode(next: GameMode): void {
    this.vehicleMotion.reset();
    this.physicsAccum = 0;
    this.rearViewEnabled = false;
    this.rearViewWasActive = false;
    this.keys.delete('KeyV');
    this.rearLightEffects.reset();
    this.playerBrakeLampsActive = false;
    this.audio.unlock();
    this.paused = false;
    if (this.mode === 'cutscene' && next !== 'cutscene') {
      this.disposeCutsceneCars();
      this.camera.up.set(0, 1, 0);
    }
    if (next !== 'freeroam') {
      if (this.takedownTimer > 0) {
        this.takedownTimer = 0;
        if (this.takedownUnit) {
          this.takedownUnit.rig.root.visible = false;
          this.takedownUnit.rig.bodyTilt.rotation.set(0, 0, 0);
          this.takedownUnit = null;
        }
      }
      this.clearExplosionVfx();
      this.policeUnits.forEach((u) => {
        if (u.hpBarGroup) u.hpBarGroup.visible = false;
        u.rig.root.visible = false;
      });
    }
    this.finishCrashCutscene();
    this.mode = next;
    if (next === 'garage') {
      this.venueCutscene = null;
      this.hideAllParticles();
      this.scene.fog = null;
      this.world.worldGroup.visible = false;
      this.playerRig.root.visible = false;
      this.checkpointGate.visible = false;
      this.nextCheckpointBeacon.visible = false;
      this.startFinishGate.visible = false;
      this.finishMarker.visible = false;
      this.world.garageGroup.visible = true;
      this.garageOrbitYaw = 0.68;
      this.garageOrbitPitch = 0.20;
      this.garageOrbitDist = 5.6;
      this.garageEffectiveDist = 5.6;
      this.garageLerpingToPreset = false;
      this.garageSpinPauseTimer = 0.6;
      this.rebuildGarageCar(this.playerSpec, this.playerConfig);
    } else if (next === 'cutscene') {
      this.venueCutscene = null;
      if (this.garageViewOffsetActive) {
        this.camera.clearViewOffset();
        this.garageViewOffsetActive = false;
      }
      this.startCutscene(0);
    } else {
      if (this.garageViewOffsetActive) {
        this.camera.clearViewOffset();
        this.garageViewOffsetActive = false;
      }
      this.scene.fog = this.fog;
      this.world.garageGroup.visible = false;
      this.world.worldGroup.visible = true;
      this.playerRig.root.visible = true;
      if (next === 'freeroam') {
        this.clearRaceOpponents();
        this.activeRace = null;
        this.checkpointGate.visible = false;
        this.nextCheckpointBeacon.visible = false;
        this.startFinishGate.visible = false;
        this.finishMarker.visible = false;
        if (this.cameraMode === 'topdown') {
          this.cameraMode = 'chase';
          this.camera.up.set(0, 1, 0);
        }
      } else if (next === 'race') {
        this.venueCutscene = null;
        this.startFinishGate.visible = Boolean(this.activeRace);
        this.updateCheckpointVisual();
      }
    }
    this.applyContinuousAtmosphere();
  }

  public startVenueCutscene(kind: VenueCutsceneKind, phase: VenueCutscenePhase): void {
    this.audio.unlock();
    this.paused = false;
    if (this.policeActive) this.stopPoliceChase('none');
    if (this.takedownTimer > 0) {
      this.takedownTimer = 0;
      this.takedownUnit = null;
      this.clearExplosionVfx();
    }
    this.finishCrashCutscene();
    this.clearRaceOpponents();
    this.activeRace = null;
    this.hideAllParticles();
    if (this.garageViewOffsetActive) {
      this.camera.clearViewOffset();
      this.garageViewOffsetActive = false;
    }

    const lm = LANDMARKS.find((l) => l.kind === kind)!;
    const archX = lm.pos.x;
    const archZ = lm.pos.z;
    const roadPose = getClosestRoadPoint(archX, archZ);
    const streetZ = roadPose.z; // 355 for Aramar Dealership, -145 for São Jerônimo Garage
    const bayZ = archZ + 11.2; // just inside the open front bay mouth (facade is archZ + 9)
    const groundY = getTerrainHeightAt(archX, archZ);

    this.mode = 'freeroam';
    this.scene.fog = this.fog;
    this.world.garageGroup.visible = false;
    this.world.worldGroup.visible = true;
    this.playerRig.root.visible = true;
    this.checkpointGate.visible = false;
    this.nextCheckpointBeacon.visible = false;
    this.startFinishGate.visible = false;
    this.finishMarker.visible = false;

    this.pvx = 0;
    this.pvz = 0;
    this.pSpeed = 0;
    this.pSteer = 0;
    this.isDrifting = false;
    this.isBoosting = false;

    const duration = phase === 'enter' ? 2.3 : 2.1;
    this.venueCutscene = {
      kind,
      phase,
      timer: 0,
      duration,
      hudAccum: 0,
      archX,
      archZ,
      streetZ,
      bayZ,
      groundY,
    };

    if (phase === 'enter') {
      this.px = archX - 8.5;
      this.pz = streetZ + 0.5;
      this.pHeading = 0.52;
    } else {
      this.px = archX;
      this.pz = bayZ;
      this.pHeading = Math.PI;
    }
    this.pGroundY = getTerrainHeightAt(this.px, this.pz);
    this.camGroundY = this.pGroundY;
    this.playerRig.root.position.set(this.px, this.pGroundY, this.pz);
    this.playerRig.root.rotation.y = this.pHeading;
    this.syncHeadlightBeams(this.timeOfDay);
    this.applyVenueCutscenePose(0);
    this.callbacks.onVenueCutsceneUpdate?.({ kind, phase, progress: 0 }, false);
  }

  public skipVenueCutscene(): void {
    if (!this.venueCutscene) return;
    this.finishVenueCutscene();
  }

  private finishVenueCutscene(): void {
    const vc = this.venueCutscene;
    if (!vc) return;
    this.venueCutscene = null;
    if (vc.phase === 'exit') {
      this.px = vc.archX + 12.0;
      this.pz = vc.streetZ;
      this.pHeading = Math.PI * 0.5;
      this.pGroundY = getTerrainHeightAt(this.px, this.pz);
      this.camGroundY = this.pGroundY;
      this.pvx = 0;
      this.pvz = 0;
      this.pSpeed = 0;
      this.pSteer = 0;
      this.playerRig.root.position.set(this.px, this.pGroundY, this.pz);
      this.playerRig.root.rotation.y = this.pHeading;
      this.playerRig.brakeLightMat.emissiveIntensity = this.getDynamicBrakeLightIntensity(false);
      this.playerRig.wheelFrontL.rotation.y = 0;
      this.playerRig.wheelFrontR.rotation.y = 0;
      this.playerRig.bodyTilt.rotation.set(0, 0, 0);
      this.camera.fov = 56;
      this.camera.updateProjectionMatrix();
    } else {
      // Position car neatly facing outward on the street curb for whenever the player exits
      this.px = vc.archX;
      this.pz = vc.streetZ + 2.0;
      this.pHeading = Math.PI * 0.5;
      this.pGroundY = getTerrainHeightAt(this.px, this.pz);
    }
    this.callbacks.onVenueCutsceneUpdate?.({ kind: vc.kind, phase: vc.phase, progress: 1 }, true);
  }

  private applyVenueCutscenePose(progress: number): void {
    const vc = this.venueCutscene;
    if (!vc) return;
    const p = THREE.MathUtils.clamp(progress, 0, 1);
    const easeInOut = (t: number) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);
    const easeOut = (t: number) => 1 - Math.pow(1 - t, 3);

    const prevX = this.px;
    const prevZ = this.pz;
    let braking = false;
    let steer = 0;

    if (vc.phase === 'enter') {
      // Smooth curved approach from avenue centerline -> straight under glowing arch -> gently stops inside bay
      const t = easeInOut(p);
      const q0x = vc.archX - 10.5;
      const q0z = vc.streetZ;
      const q1x = vc.archX;
      const q1z = vc.streetZ + 1.5;
      const q2x = vc.archX;
      const q2z = vc.bayZ;
      const inv = 1 - t;
      this.px = inv * inv * q0x + 2 * inv * t * q1x + t * t * q2x;
      this.pz = inv * inv * q0z + 2 * inv * t * q1z + t * t * q2z;

      const dxdt = 2 * inv * (q1x - q0x) + 2 * t * (q2x - q1x);
      const dzdt = 2 * inv * (q1z - q0z) + 2 * t * (q2z - q1z);
      this.pHeading = Math.atan2(dxdt, dzdt);
      braking = p > 0.72;
      steer = p < 0.45 ? -0.28 * (1 - p / 0.45) : 0;

      // Cinematic low three-quarter front-side camera tracking the car into the glowing building
      const camT = easeOut(p);
      const camX = THREE.MathUtils.lerp(vc.archX + 10.5, vc.archX + 6.8, camT);
      const camZ = THREE.MathUtils.lerp(vc.streetZ - 3.5, vc.archZ - 3.2, camT);
      const camY = vc.groundY + THREE.MathUtils.lerp(2.3, 3.8, camT);
      this.camera.up.set(0, 1, 0);
      this.camera.position.set(camX, camY, camZ);
      this.camera.lookAt(
        THREE.MathUtils.lerp(this.px, vc.archX, camT * 0.45),
        vc.groundY + THREE.MathUtils.lerp(1.1, 2.3, camT),
        THREE.MathUtils.lerp(this.pz, vc.bayZ + 2.0, camT * 0.5)
      );
      const fov = THREE.MathUtils.lerp(50, 44, camT);
      if (Math.abs(this.camera.fov - fov) > 0.05) {
        this.camera.fov = fov;
        this.camera.updateProjectionMatrix();
      }
    } else {
      // Exit: rolls out from bay mouth -> straight under neon arch -> smoothly turns East onto avenue!
      const t = easeInOut(p);
      const q0x = vc.archX;
      const q0z = vc.bayZ;
      const q1x = vc.archX;
      const q1z = vc.streetZ + 0.5;
      const q2x = vc.archX + 12.0;
      const q2z = vc.streetZ;
      const inv = 1 - t;
      this.px = inv * inv * q0x + 2 * inv * t * q1x + t * t * q2x;
      this.pz = inv * inv * q0z + 2 * inv * t * q1z + t * t * q2z;

      const dxdt = 2 * inv * (q1x - q0x) + 2 * t * (q2x - q1x);
      const dzdt = 2 * inv * (q1z - q0z) + 2 * t * (q2z - q1z);
      this.pHeading = Math.atan2(dxdt, dzdt);
      steer = p > 0.35 && p < 0.85 ? -0.32 * Math.sin(((p - 0.35) / 0.5) * Math.PI) : 0;

      // Smooth sweep from heroic low entrance angle right into behind-car chase cam!
      const camT = easeInOut(p);
      const startCamX = vc.archX - 8.5;
      const startCamZ = vc.streetZ - 4.2;
      const startCamY = vc.groundY + 2.5;
      const endCamX = vc.archX + 12.0 - 7.8;
      const endCamZ = vc.streetZ;
      const endCamY = vc.groundY + 3.15;
      this.camera.up.set(0, 1, 0);
      this.camera.position.set(
        THREE.MathUtils.lerp(startCamX, endCamX, camT),
        THREE.MathUtils.lerp(startCamY, endCamY, camT),
        THREE.MathUtils.lerp(startCamZ, endCamZ, camT)
      );
      this.camera.lookAt(
        THREE.MathUtils.lerp(this.px, vc.archX + 18, camT * 0.4),
        vc.groundY + 1.25,
        THREE.MathUtils.lerp(this.pz, vc.streetZ, camT * 0.5)
      );
      const fov = THREE.MathUtils.lerp(45, 56, camT);
      if (Math.abs(this.camera.fov - fov) > 0.05) {
        this.camera.fov = fov;
        this.camera.updateProjectionMatrix();
      }
    }

    const moveDist = Math.hypot(this.px - prevX, this.pz - prevZ);
    this.pGroundY = getTerrainHeightAt(this.px, this.pz);
    this.camGroundY = this.pGroundY;
    this.playerRig.root.position.set(this.px, this.pGroundY, this.pz);
    this.playerRig.root.rotation.y = this.pHeading;
    this.playerRig.wheelFrontL.rotation.y = steer;
    this.playerRig.wheelFrontR.rotation.y = steer;
    this.playerRig.wheelSpin.forEach((w) => {
      w.rotation.x += moveDist * 2.6;
    });
    this.playerRig.brakeLightMat.emissiveIntensity = braking ? 3.5 : 0.9;
    this.playerRig.bodyTilt.rotation.x = braking ? 0.03 : vc.phase === 'exit' && p < 0.45 ? -0.025 : 0;
    if (this.playerRig.headlightBeamMesh && this.playerRig.headlightBeamMat) {
      this.playerRig.headlightBeamMesh.visible = false;
    }
  }

  public startCutscene(sceneIdx = 0): void {
    this.audio.unlock();
    this.paused = false;
    if (this.garageViewOffsetActive) {
      this.camera.clearViewOffset();
      this.garageViewOffsetActive = false;
    }
    this.clearRaceOpponents();
    if (this.policeActive) this.stopPoliceChase('none');
    this.activeRace = null;
    this.checkpointGate.visible = false;
    this.nextCheckpointBeacon.visible = false;
    this.startFinishGate.visible = false;
    this.finishMarker.visible = false;
    this.scene.fog = this.fog;
    this.world.garageGroup.visible = false;
    this.world.worldGroup.visible = true;
    this.playerRig.root.visible = false;
    this.mode = 'cutscene';
    this.cutsceneSceneIdx = Math.max(0, Math.min(INTRO_CUTSCENE_CHAPTERS.length - 1, sceneIdx));
    this.cutsceneElapsed = 0;
    this.cutsceneHudAccum = 0;
    this.cutsceneDustAccum = 0;
    this.ensureCutsceneCars();
    this.callbacks.onCutsceneUpdate?.(this.cutsceneSceneIdx, 0, false);
  }

  public jumpCutsceneScene(sceneIdx: number): void {
    if (this.mode !== 'cutscene') return;
    if (sceneIdx >= INTRO_CUTSCENE_CHAPTERS.length) {
      this.stopCutscene();
      this.callbacks.onCutsceneUpdate?.(INTRO_CUTSCENE_CHAPTERS.length - 1, 1, true);
      return;
    }
    this.cutsceneSceneIdx = Math.max(0, sceneIdx);
    this.cutsceneElapsed = 0;
    this.cutsceneHudAccum = 0;
    this.callbacks.onCutsceneUpdate?.(this.cutsceneSceneIdx, 0, false);
  }

  public stopCutscene(): void {
    this.disposeCutsceneCars();
    this.hideAllParticles();
    this.camera.up.set(0, 1, 0);
    if (this.mode === 'cutscene') {
      this.mode = 'title';
      this.playerRig.root.visible = true;
    }
  }

  private ensureCutsceneCars(): void {
    if (this.cutsceneCars.length > 0) return;
    const specs: Array<{ id: string; color: string }> = [
      { id: 'fiamma-furia', color: '#eab308' },
      { id: 'guara-tempest', color: '#0ea5e9' },
      { id: 'volker-sprint-gte', color: '#dc2626' },
    ];
    specs.forEach(({ id, color }) => {
      const spec = getVehicleById(id);
      const cfg = createDefaultConfig(spec);
      cfg.paintColor = color;
      cfg.paintFinish = 'metallic';
      cfg.spoiler = 'gt';
      const rig = buildCarMesh(spec, cfg, this.textures.contactShadow, {
        headlightGlowTex: this.textures.headlightGlow,
        neonUnderglowTex: this.textures.neonUnderglow,
      });
      rig.root.visible = false;
      this.world.worldGroup.add(rig.root);
      this.cutsceneCars.push({ rig, spec });
    });
  }

  private disposeCutsceneCars(): void {
    this.cutsceneCars.forEach(({ rig }) => {
      this.world.worldGroup.remove(rig.root);
      disposeCarRig(rig);
    });
    this.cutsceneCars = [];
  }

  public setExperimentalVehicleModels(enabled: boolean): void {
    this.rearLightEffects.reset();
    this.experimentalVehicleModels = enabled;
    this.cachedCarPhotoKey = '';
    this.cachedCarPhotoUrl = null;
    setExperimentalVehicleVisual(this.playerRig, this.playerSpec, enabled);
    if (this.garageRig && this.garageSpec) {
      setExperimentalVehicleVisual(this.garageRig, this.garageSpec, enabled);
    }
    if (!enabled) clearExperimentalVehicleModels();
  }

  public setPlayerVehicle(spec: VehicleSpec, config: VehicleConfig): void {
    this.rearLightEffects.reset();
    this.playerSpec = spec;
    this.playerConfig = config;
    this.cachedCarPhotoKey = '';
    this.cachedCarPhotoUrl = null;
    this.audio.setProfile(spec.soundProfile);

    // Rebuild driving car rig (disposing old GPU resources cleanly)
    this.scene.remove(this.playerRig.root);
    disposeCarRig(this.playerRig);
    this.playerRig = buildCarMesh(spec, config, this.textures.contactShadow, {
      headlightGlowTex: this.textures.headlightGlow,
      neonUnderglowTex: this.textures.neonUnderglow,
    });
    setExperimentalVehicleVisual(this.playerRig, spec, this.experimentalVehicleModels);
    this.playerRig.root.position.set(this.px, this.pGroundY, this.pz);
    this.playerRig.root.rotation.y = this.pHeading;
    this.playerRig.root.visible = this.mode !== 'garage';
    this.scene.add(this.playerRig.root);
    this.attachPlayerHeadlightSpot();
    this.syncHeadlightBeams(this.timeOfDay, this.currentHeadlightFactor);

    // Also refresh garage turntable car if open
    if (this.mode === 'garage') {
      this.rebuildGarageCar(spec, config);
    }
  }

  public previewInGarage(spec: VehicleSpec, config: VehicleConfig): void {
    this.rebuildGarageCar(spec, config);
  }

  public setGarageFraming(framing: GarageFraming): void {
    this.garageFraming = framing;
  }

  public setGarageAutoSpin(enabled: boolean): void {
    this.garageAutoSpin = enabled;
    if (enabled) this.garageSpinPauseTimer = 0;
  }

  public zoomGarageCamera(delta: number): void {
    this.garageOrbitDist = THREE.MathUtils.clamp(this.garageOrbitDist + delta, 3.6, 9.6);
    this.garageTargetDist = this.garageOrbitDist;
    this.garageLerpingToPreset = false;
    this.garageSpinPauseTimer = 2.6;
  }

  public setGarageCameraPreset(preset: GarageCameraPreset): void {
    switch (preset) {
      case 'front':
        this.garageTargetYaw = 0.34;
        this.garageTargetPitch = 0.14;
        this.garageTargetDist = 5.2;
        break;
      case 'lights':
        this.garageTargetYaw = 0.46;
        this.garageTargetPitch = 0.12;
        this.garageTargetDist = 5.4;
        break;
      case 'side':
        this.garageTargetYaw = 1.54;
        this.garageTargetPitch = 0.11;
        this.garageTargetDist = 5.1;
        break;
      case 'rear':
        this.garageTargetYaw = 2.58;
        this.garageTargetPitch = 0.21;
        this.garageTargetDist = 5.25;
        break;
      case 'top34':
        this.garageTargetYaw = 0.92;
        this.garageTargetPitch = 0.37;
        this.garageTargetDist = 5.85;
        break;
      case 'hero':
      default:
        this.garageTargetYaw = 0.68;
        this.garageTargetPitch = 0.20;
        this.garageTargetDist = 5.6;
        break;
    }
    this.garageOrbitDist = this.garageTargetDist;
    this.garageLerpingToPreset = true;
    this.garageSpinPauseTimer = 3.6;
  }

  private rebuildGarageCar(spec: VehicleSpec, config: VehicleConfig): void {
    if (this.garageRig) {
      this.world.garageGroup.remove(this.garageRig.root);
      disposeCarRig(this.garageRig);
    }
    this.garageRig = buildCarMesh(spec, config, this.textures.contactShadow, {
      headlightGlowTex: this.textures.headlightGlow,
      neonUnderglowTex: this.textures.neonUnderglow,
    });
    this.garageSpec = spec;
    setExperimentalVehicleVisual(this.garageRig, spec, this.experimentalVehicleModels);
    this.garageRig.root.position.set(0, 0.04, 0);
    if (this.garageRig.headlightBeamMesh && this.garageRig.headlightBeamMat) {
      this.garageRig.headlightBeamMesh.visible = true;
      this.garageRig.headlightBeamMat.opacity = 0.48;
    }
    if (this.garageRig.neonLightMesh) {
      const nm = this.garageRig.neonLightMesh.material as THREE.MeshBasicMaterial;
      nm.opacity = 0.82;
    }
    this.world.garageGroup.add(this.garageRig.root);
  }

  public capturePlayerVehiclePhoto(): string | null {
    const key = `${this.playerSpec.id}|${JSON.stringify(this.playerConfig)}`;
    if (this.cachedCarPhotoKey === key && this.cachedCarPhotoUrl) {
      return this.cachedCarPhotoUrl;
    }
    const prevFog = this.scene.fog;
    const prevWorldVis = this.world.worldGroup.visible;
    const prevGarageVis = this.world.garageGroup.visible;
    const prevPlayerVis = this.playerRig.root.visible;
    const prevGateVis = this.checkpointGate.visible;
    const prevNextVis = this.nextCheckpointBeacon.visible;
    const prevStartVis = this.startFinishGate.visible;
    const prevFinishVis = this.finishMarker.visible;
    const size = this.renderer.getSize(new THREE.Vector2());
    const prevPixelRatio = this.renderer.getPixelRatio();

    try {
      if (this.garageViewOffsetActive) {
        this.camera.clearViewOffset();
        this.garageViewOffsetActive = false;
      }
      this.rebuildGarageCar(this.playerSpec, this.playerConfig);

      this.scene.fog = null;
      this.world.worldGroup.visible = false;
      this.playerRig.root.visible = false;
      this.checkpointGate.visible = false;
      this.nextCheckpointBeacon.visible = false;
      this.startFinishGate.visible = false;
      this.finishMarker.visible = false;
      this.world.garageGroup.visible = true;

      const snapCam = new THREE.PerspectiveCamera(38, 16 / 9, 0.2, 60);
      const yaw = 0.62;
      const pitch = 0.14;
      const dist = 5.35;
      const cx = Math.sin(yaw) * Math.cos(pitch) * dist;
      const cy = Math.sin(pitch) * dist + 0.92;
      const cz = Math.cos(yaw) * Math.cos(pitch) * dist;
      snapCam.position.set(cx, -200 + cy, cz);
      snapCam.lookAt(0, -199.26, 0);

      this.renderer.setPixelRatio(1);
      this.renderer.setSize(640, 360, false);
      this.renderer.render(this.scene, snapCam);
      const dataUrl = this.renderer.domElement.toDataURL('image/jpeg', 0.9);

      this.cachedCarPhotoKey = key;
      this.cachedCarPhotoUrl = dataUrl;
      return dataUrl;
    } catch {
      return null;
    } finally {
      this.renderer.setPixelRatio(prevPixelRatio);
      this.renderer.setSize(size.x, size.y, false);
      this.scene.fog = prevFog;
      this.world.worldGroup.visible = prevWorldVis;
      this.world.garageGroup.visible = prevGarageVis;
      this.playerRig.root.visible = prevPlayerVis;
      this.checkpointGate.visible = prevGateVis;
      this.nextCheckpointBeacon.visible = prevNextVis;
      this.startFinishGate.visible = prevStartVis;
      this.finishMarker.visible = prevFinishVis;
      if (this.composer) {
        this.composer.render();
      } else {
        this.renderer.render(this.scene, this.camera);
      }
    }
  }

  public getDynamicBrakeLightIntensity(isBraking: boolean): number {
    const nightBoost = this.currentHeadlightFactor * 1.5;
    return isBraking ? 3.8 + nightBoost : 0.30 + nightBoost * 0.85;
  }

  private attachPlayerHeadlightSpot(): void {
    if (!this.playerHeadlightSpot || !this.playerHeadlightTarget) return;
    this.playerHeadlightSpot.distance = PLAYER_HEADLIGHT.reach;
    this.playerHeadlightSpot.angle = PLAYER_HEADLIGHT.angle;
    this.playerHeadlightSpot.penumbra = PLAYER_HEADLIGHT.penumbra;
    this.playerHeadlightSpot.decay = PLAYER_HEADLIGHT.decay;
    this.playerHeadlightSpot.color.copy(this.playerRig.headlightMat.color);
    this.playerRig.root.add(this.playerHeadlightSpot);
    this.playerRig.root.add(this.playerHeadlightTarget);
    this.playerHeadlightSpot.target = this.playerHeadlightTarget;
    this.updatePlayerHeadlightPosition();
    if (this.playerNeonLight) {
      this.playerNeonLight.position.set(0, 0.32, 0);
      this.playerRig.root.add(this.playerNeonLight);
    }
  }

  private updatePlayerHeadlightPosition(): void {
    const spot = this.playerHeadlightSpot;
    const target = this.playerHeadlightTarget;
    if (!spot || !target) return;
    const anchors = this.playerRig.frontLampAnchors;
    if (anchors) {
      // GLB and procedural anchors are stored in bodyTilt coordinates.
      // Apply suspension pitch/roll before positioning the root-mounted light.
      this.playerRig.bodyTilt.updateMatrix();
      spot.position.copy(anchors[0]).add(anchors[1]).multiplyScalar(0.5)
        .applyMatrix4(this.playerRig.bodyTilt.matrix);
    } else {
      spot.position.set(0, 0.82, this.playerRig.halfLength);
    }
    spot.position.z += PLAYER_HEADLIGHT.lensOffset;
    // Aim at the road in the vehicle's driving axis, slightly downward.
    // No detached geometry/white strip is drawn below the player car.
    target.position.set(spot.position.x, Math.min(spot.position.y - 0.12, PLAYER_HEADLIGHT.targetHeight),
      spot.position.z + PLAYER_HEADLIGHT.targetDistance);
  }

  public setTimeOfDay(tod: TimeOfDay): void {
    this.timeOfDay = tod;
    this.dayProgress = timeOfDayToProgress(tod);
    this.applyContinuousAtmosphere();
  }

  public setFogLevel(level: FogLevel): void {
    this.fogLevel = level;
    this.manualFogMult = fogLevelToMult(level);
    // Align weatherPhaseSec gently toward the chosen fog state so dynamic cycle flows smoothly from here
    this.useManualFogHold = !this.dynamicWeatherEnabled;
    if (level === 'light') this.weatherPhaseSec = 108;
    else if (level === 'dense') this.weatherPhaseSec = 36;
    else this.weatherPhaseSec = 0;
    this.applyContinuousAtmosphere();
  }

  public setDynamicWeather(enabled: boolean): void {
    this.dynamicWeatherEnabled = enabled;
    this.useManualFogHold = !enabled;
    this.applyContinuousAtmosphere();
  }

  public isDynamicWeather(): boolean {
    return this.dynamicWeatherEnabled;
  }

  public getFogLevel(): FogLevel {
    return this.fogLevel;
  }

  private syncHeadlightBeams(tod: TimeOfDay, hlFactor = tod === 'night' ? 1 : tod === 'sunset' ? 0.5 : 0): void {
    const show = hlFactor > 0.08;
    const otherBeamOp = THREE.MathUtils.clamp(hlFactor * 0.78, 0, 0.78);
    const lensEmissive = 1.8 + hlFactor * 4.4;
    const apply = (rig: CarRig, isPlayer: boolean, isBraking = false) => {
      if (rig.headlightBeamMesh && rig.headlightBeamMat) {
        // Player has one real forward-facing spotlight; don't stack a white ground plane.
        rig.headlightBeamMesh.visible = show && !isPlayer;
        rig.headlightBeamMat.opacity = isPlayer ? 0 : otherBeamOp;
      }
      rig.visualNightFill = isPlayer ? hlFactor * 0.20 : hlFactor * 0.07;
      rig.paintMat.emissive.copy(rig.paintMat.color);
      rig.paintMat.emissiveIntensity = rig.visualNightFill * 0.65;
      rig.headlightMat.emissiveIntensity = lensEmissive;
      rig.brakeLightMat.emissiveIntensity = this.getDynamicBrakeLightIntensity(isBraking);
      if (rig.neonLightMesh) {
        const nm = rig.neonLightMesh.material as THREE.MeshBasicMaterial;
        nm.opacity = 0.08 + hlFactor * 0.46;
      }
    };
    apply(this.playerRig, true, this.playerBrakeLampsActive);
    this.raceOpponents.forEach((o) => apply(o.rig, false, o.isBraking));
    this.policeUnits.forEach((u) => apply(u.rig, false, u.isBraking));
    this.cityRacers.forEach((cr) => apply(cr.rig, false, cr.isBraking));
    this.traffic.forEach((tr) => apply(tr.rig, false, tr.isBraking));

    if (this.playerHeadlightSpot) {
      // Unmistakable real beam illuminating asphalt, signs, portals & cars ahead in the dark
      const inGarage = this.mode === 'garage';
      this.updatePlayerHeadlightPosition();
      this.playerHeadlightSpot.visible = !inGarage && hlFactor > 0.05;
      this.playerHeadlightSpot.intensity = hlFactor > 0.05 ? Math.pow(hlFactor, 1.15) * 180 : 0;
    }
    if (this.playerNeonLight) {
      const hasNeon = Boolean(this.playerConfig.neonColor && this.playerConfig.neonColor !== 'none');
      const inGarage = this.mode === 'garage';
      this.playerNeonLight.visible = !inGarage && hasNeon && hlFactor > 0.08;
      if (hasNeon && this.playerConfig.neonColor !== 'none') {
        this.playerNeonLight.color.set(this.playerConfig.neonColor);
      }
      this.playerNeonLight.intensity = this.playerNeonLight.visible ? Math.pow(hlFactor, 1.25) * 3.2 : 0;
    }
  }

  private applyContinuousAtmosphere(): void {
    const fogMult = this.useManualFogHold
      ? this.manualFogMult
      : sampleDynamicFogMult(this.weatherPhaseSec);
    const s = this.atmState;
    sampleDynamicAtmosphere(this.dayProgress, fogMult, s);

    this.timeOfDay = s.effectiveTimeOfDay;
    this.fogLevel = s.effectiveFogLevel;
    this.currentHeadlightFactor = s.headlightFactor;

    this.atmBgColor.copy(s.bg);
    this.scene.background = this.atmBgColor;
    this.fog.color.copy(s.fog);
    this.fog.density = s.fogDensity;

    this.sunLight.color.copy(s.sunColor);
    this.sunLight.intensity = s.sunIntensity;
    this.hemiLight.color.copy(s.hemiSky);
    this.hemiLight.groundColor.copy(s.hemiGround);
    this.hemiLight.intensity = s.hemiIntensity;
    this.renderer.toneMappingExposure = s.exposure;

    const lampMats = this.world.streetLightMats;
    for (let i = 0; i < lampMats.length; i++) {
      lampMats[i].emissiveIntensity = s.lampEmissive;
    }
    const neonMats = this.world.neonAccentMats;
    for (let i = 0; i < neonMats.length; i++) {
      neonMats[i].emissiveIntensity = s.neonEmissive;
    }
    const winMats = this.world.windowGlowMats;
    for (let i = 0; i < winMats.length; i++) {
      winMats[i].emissiveIntensity = s.windowEmissive;
    }
    if (this.world.lampHaloMat) {
      this.world.lampHaloMat.opacity = s.lampHaloOpacity;
      this.world.lampHaloMat.visible = s.lampHaloOpacity > 0.01;
    }
    if (this.world.lampGroundMat) {
      this.world.lampGroundMat.opacity = s.lampHaloOpacity * 0.72;
      this.world.lampGroundMat.visible = s.lampHaloOpacity > 0.01;
    }
    this.world.updateStreetLights(this.px, this.pz, s.lampHaloOpacity);
    if (this.bloomPass) {
      const targetBloom = this.mode === 'garage' ? 0.20 : s.bloomStrength;
      this.bloomPass.strength = targetBloom;
      this.bloomPass.enabled = targetBloom > 0.015;
    }

    const sky = this.world.skyUniforms;
    sky.uTopColor.value.copy(s.skyTop);
    sky.uHorizonColor.value.copy(s.skyHorizon);
    sky.uSunColor.value.copy(s.skySun);
    sky.uSunDir.value.copy(s.sunPos).normalize();
    sky.uNightFactor.value = s.nightFactor;
    sky.uFogColor.value.copy(s.fog);
    sky.uFogStrength.value = fogMult;

    this.syncHeadlightBeams(s.effectiveTimeOfDay, s.headlightFactor);
  }

  private applyTimeOfDay(tod: TimeOfDay): void {
    this.dayProgress = timeOfDayToProgress(tod);
    this.applyContinuousAtmosphere();
  }

  public setAudioEnabled(on: boolean): void {
    this.audio.setEnabled(on);
  }

  public honk(): void {
    this.audio.unlock();
    this.audio.playHorn();
  }

  public playGarageSfx(): void {
    this.audio.unlock();
    this.audio.playGarageWrench();
  }

  public playUiSfx(): void {
    this.audio.unlock();
    this.audio.playUiClick();
  }

  public cycleCamera(): CameraMode {
    if (this.mode === 'race' && this.activeRace?.topDownCamera) {
      this.cameraMode =
        this.cameraMode === 'topdown' ? 'chase' : this.cameraMode === 'chase' ? 'far' : 'topdown';
    } else {
      this.cameraMode = this.cameraMode === 'chase' ? 'far' : this.cameraMode === 'far' ? 'hood' : 'chase';
    }
    return this.cameraMode;
  }

  public teleportTo(x: number, z: number, heading?: number): void {
    this.rearLightEffects.reset();
    this.playerBrakeLampsActive = false;
    const prevX = this.px;
    const prevZ = this.pz;
    const resolvedHeading =
      heading !== undefined
        ? heading
        : (() => {
            const pose = getClosestRoadPose(x, z);
            return pose.dist < 18 ? pose.heading : DEFAULT_SPAWN.heading;
          })();
    this.px = x;
    this.pz = z;
    this.pHeading = resolvedHeading;
    this.camHeading = resolvedHeading;
    this.pSpeed = 0;
    this.pvx = 0;
    this.pvz = 0;
    this.pSteer = 0;
    this.pPitch = 0;
    this.pRoll = 0;
    this.isDrifting = false;
    this.isBoosting = false;
    this.nitro = 100;
    this.pGroundY = getTerrainHeightAt(x, z) + 0.16;
    this.pAirY = 0;
    this.pAirVy = 0;
    this.isAirborne = false;
    this.activeJumpRamp = null;
    this.lastRampSample = null;
    this.jumpAirTime = 0;
    this.camGroundY = this.pGroundY;
    this.playerRig.root.position.set(x, this.pGroundY, z);
    this.playerRig.root.rotation.y = resolvedHeading;
    this.playerRig.bodyTilt.rotation.set(0, 0, 0);
    if (Math.hypot(x - prevX, z - prevZ) > 220) {
      this.repopulateTrafficAround(x, z);
    }
  }

  public resetCar(): void {
    const pose = getClosestRoadPose(this.px, this.pz);
    let heading = pose.heading;
    if (this.mode === 'race' && this.activeRace && !this.playerFinished) {
      const cp = this.activeRace.checkpoints[this.playerCpIdx] ?? this.activeRace.checkpoints[0];
      const toCpX = cp.x - pose.x;
      const toCpZ = cp.z - pose.z;
      const dot = Math.sin(heading) * toCpX + Math.cos(heading) * toCpZ;
      if (dot < 0) heading = wrapAngle(heading + Math.PI);
    } else {
      const delta = wrapAngle(heading - this.pHeading);
      if (Math.abs(delta) > Math.PI * 0.5) heading = wrapAngle(heading + Math.PI);
    }
    this.teleportTo(pose.x, pose.z, heading);
    this.audio.playUiClick();
  }

  public setTouchControl(key: keyof typeof this.touchControls, value: boolean): void {
    this.audio.unlock();
    this.touchControls[key] = value;
  }

  public setTouchSteerAxis(axis: number | null): void {
    this.audio.unlock();
    this.touchSteerAxis = axis === null ? null : THREE.MathUtils.clamp(axis, -1, 1);
  }

  public triggerPoliceChase(): void {
    this.audio.unlock();
    if (this.policeActive) {
      this.stopPoliceChase('none');
      return;
    }
    this.startPoliceChase();
  }

  private startPoliceChase(triggerUnit?: AIActor): void {
    if (this.mode !== 'freeroam') return;
    this.policeActive = true;
    this.policeStatus = 'chase';
    this.policeHeat = 1;
    this.evadeTimer = 0;
    this.bustedTimer = 0;
    this.outcomeBannerTimer = 0;
    this.audio.playPoliceDispatch();

    // Bring up to 2 nearest live patrol cruisers into balanced pursuit
    const sorted = this.policeUnits
      .filter((u) => !u.destroyed)
      .sort((a, b) => Math.hypot(a.x - this.px, a.z - this.pz) - Math.hypot(b.x - this.px, b.z - this.pz));

    sorted.slice(0, 2).forEach((u, i) => {
      if (triggerUnit && u === triggerUnit) {
        u.rig.root.visible = true;
        return;
      }
      const dist = Math.hypot(u.x - this.px, u.z - this.pz);
      if (dist > 140) {
        const backDist = 52 + i * 28;
        const side = i === 0 ? 6 : -6;
        const spawnX = this.px - Math.sin(this.pHeading) * backDist + side;
        const spawnZ = this.pz - Math.cos(this.pHeading) * backDist;
        const rp = getClosestRoadPoint(spawnX, spawnZ);
        u.x = rp.x;
        u.z = rp.z;
        u.heading = this.pHeading;
        u.speed = 16;
      }
      u.hp = u.maxHp ?? 100;
      this.updatePoliceHpBar(u);
      u.rig.root.visible = true;
      u.rig.root.position.set(u.x, getTerrainHeightAt(u.x, u.z) + 0.14, u.z);
    });
  }

  public skipTakedownCutscene(): void {
    if (this.takedownTimer > 0) {
      this.finishTakedownCutscene();
    }
  }

  private updatePoliceHpBar(u: AIActor): void {
    if (!u.hpBarFill || !u.hpBarMat) return;
    const maxHp = u.maxHp ?? 100;
    const ratio = THREE.MathUtils.clamp((u.hp ?? maxHp) / maxHp, 0.001, 1);
    u.hpBarFill.scale.x = ratio;
    const col = ratio > 0.55 ? 0x10b981 : ratio > 0.25 ? 0xf59e0b : 0xef4444;
    u.hpBarMat.color.setHex(col);
  }

  private clearExplosionVfx(): void {
    if (this.explosionGroup) {
      this.world.worldGroup.remove(this.explosionGroup);
      this.explosionParts.forEach((p) => {
        p.mesh.geometry.dispose();
        (p.mesh.material as THREE.Material).dispose();
      });
      this.explosionGroup = null;
      this.explosionParts = [];
    }
  }

  private spawnPoliceExplosion(u: AIActor): void {
    this.clearExplosionVfx();
    const g = new THREE.Group();
    const y = getTerrainHeightAt(u.x, u.z) + 0.9;
    g.position.set(u.x, y, u.z);

    // Bright white-yellow core flash
    const core = new THREE.Mesh(
      new THREE.SphereGeometry(1.1, 16, 12),
      new THREE.MeshBasicMaterial({ color: 0xfff7cc, transparent: true, opacity: 1 })
    );
    g.add(core);
    this.explosionParts.push({ mesh: core, vx: 0, vy: 0, vz: 0, rx: 0, rz: 0, kind: 'core' });

    // Expanding orange fireball puffs
    for (let i = 0; i < 6; i++) {
      const ang = (i / 6) * Math.PI * 2;
      const fire = new THREE.Mesh(
        new THREE.SphereGeometry(0.95 + Math.random() * 0.6, 12, 10),
        new THREE.MeshBasicMaterial({
          color: i % 2 === 0 ? 0xff6b00 : 0xffaa00,
          transparent: true,
          opacity: 0.95,
        })
      );
      fire.position.set(Math.cos(ang) * 0.6, Math.random() * 0.5, Math.sin(ang) * 0.6);
      g.add(fire);
      this.explosionParts.push({
        mesh: fire,
        vx: Math.cos(ang) * (2.5 + Math.random() * 3.5),
        vy: 3.5 + Math.random() * 4.5,
        vz: Math.sin(ang) * (2.5 + Math.random() * 3.5),
        rx: 0,
        rz: 0,
        kind: 'fire',
      });
    }

    // Expanding shockwave ring on the ground
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(1.2, 2.1, 32),
      new THREE.MeshBasicMaterial({
        color: 0xffd166,
        transparent: true,
        opacity: 0.9,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = -0.65;
    g.add(ring);
    this.explosionParts.push({ mesh: ring, vx: 0, vy: 0, vz: 0, rx: 0, rz: 0, kind: 'ring' });

    // Tumbling flaming debris chunks
    for (let i = 0; i < 14; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 6 + Math.random() * 14;
      const d = new THREE.Mesh(
        new THREE.BoxGeometry(0.35 + Math.random() * 0.4, 0.2 + Math.random() * 0.3, 0.4 + Math.random() * 0.5),
        new THREE.MeshBasicMaterial({ color: i % 3 === 0 ? 0xff7b00 : 0x1f2937 })
      );
      g.add(d);
      this.explosionParts.push({
        mesh: d,
        vx: Math.cos(ang) * spd,
        vy: 6.5 + Math.random() * 10,
        vz: Math.sin(ang) * spd,
        rx: (Math.random() - 0.5) * 14,
        rz: (Math.random() - 0.5) * 14,
        kind: 'debris',
      });
    }

    // Billowing dark smoke plumes
    for (let i = 0; i < 7; i++) {
      const ang = Math.random() * Math.PI * 2;
      const sm = new THREE.Mesh(
        new THREE.SphereGeometry(1.0 + Math.random() * 0.7, 10, 8),
        new THREE.MeshBasicMaterial({ color: 0x1e1e22, transparent: true, opacity: 0.78, depthWrite: false })
      );
      g.add(sm);
      this.explosionParts.push({
        mesh: sm,
        vx: Math.cos(ang) * (1.2 + Math.random() * 2.5),
        vy: 2.8 + Math.random() * 3.8,
        vz: Math.sin(ang) * (1.2 + Math.random() * 2.5),
        rx: 0,
        rz: 0,
        kind: 'smoke',
      });
    }

    this.world.worldGroup.add(g);
    this.explosionGroup = g;
    this.explosionAge = 0;
  }

  private stepExplosionVfx(dt: number): void {
    if (!this.explosionGroup) return;
    this.explosionAge += dt;
    const t = this.explosionAge;
    this.explosionParts.forEach((p) => {
      if (p.kind === 'core') {
        const s = 1 + t * 9.5;
        p.mesh.scale.setScalar(s);
        (p.mesh.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 1 - t * 2.4);
      } else if (p.kind === 'ring') {
        p.mesh.scale.setScalar(1 + t * 14);
        (p.mesh.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 0.9 - t * 1.4);
      } else if (p.kind === 'fire') {
        p.mesh.position.x += p.vx * dt;
        p.mesh.position.y += p.vy * dt;
        p.mesh.position.z += p.vz * dt;
        p.vy *= 0.96;
        p.mesh.scale.setScalar(1 + t * 3.2);
        (p.mesh.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 0.95 - t * 0.9);
      } else if (p.kind === 'debris') {
        p.mesh.position.x += p.vx * dt;
        p.mesh.position.y += p.vy * dt;
        p.mesh.position.z += p.vz * dt;
        p.vy -= 18 * dt;
        if (p.mesh.position.y < -0.6) {
          p.mesh.position.y = -0.6;
          p.vy = Math.abs(p.vy) * 0.32;
          p.vx *= 0.7;
          p.vz *= 0.7;
        }
        p.mesh.rotation.x += p.rx * dt;
        p.mesh.rotation.z += p.rz * dt;
      } else if (p.kind === 'smoke') {
        p.mesh.position.x += p.vx * dt;
        p.mesh.position.y += p.vy * dt;
        p.mesh.position.z += p.vz * dt;
        p.mesh.scale.setScalar(1 + t * 4.0);
        (p.mesh.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 0.78 - t * 0.38);
      }
    });
    if (this.takedownTimer <= 0 && t > 2.2) {
      this.clearExplosionVfx();
    }
  }

  private triggerPoliceTakedown(u: AIActor): void {
    u.destroyed = true;
    u.hp = 0;
    u.respawnTimer = 26;
    u.speed = 0;
    if (u.hpBarGroup) u.hpBarGroup.visible = false;
    u.rig.bodyTilt.rotation.z = 0.28;
    u.rig.bodyTilt.rotation.x = -0.14;
    u.rig.root.position.y = getTerrainHeightAt(u.x, u.z) + 0.55;

    this.policeTakedowns += 1;
    this.takedownUnit = u;
    this.takedownTimer = this.takedownDuration;
    this.takedownPos.set(u.x, getTerrainHeightAt(u.x, u.z) + 0.9, u.z);
    this.takedownStartAngle = Math.atan2(this.px - u.x, this.pz - u.z) + 0.55;
    this.camShake = 0.95;

    this.spawnPoliceExplosion(u);
    this.audio.playExplosion();
    this.audio.playCash();
    this.callbacks.onPoliceOutcome('takedown', this.takedownReward);
  }

  public skipCrashCutscene(): void {
    if (this.crashTimer > 0) {
      this.finishCrashCutscene();
    }
  }

  private triggerCrashCutscene(
    kind: 'player' | 'rival',
    x: number,
    z: number,
    label: string,
    actor: AIActor | null = null,
    spinSign = 1
  ): void {
    if (
      this.crashTimer > 0 ||
      this.crashCooldown > 0 ||
      this.takedownTimer > 0 ||
      this.venueCutscene ||
      this.mode === 'garage' ||
      this.mode === 'cutscene'
    ) {
      return;
    }
    if (this.mode === 'race' && (this.raceIntroTimer > 0 || this.raceCountdown > 0)) {
      return;
    }

    this.crashKind = kind;
    this.crashLabel = label;
    this.crashTimer = this.crashDuration;
    this.crashCooldown = 8.5;
    this.crashTargetActor = actor;
    this.crashSpinVel = kind === 'rival' ? spinSign * 5.8 : 0;
    this.crashParticleAccum = 0;

    // Apply immediate inertial opposite-direction recoil (push player and target away from each other)
    const pushAngle = kind === 'rival' && actor ? Math.atan2(actor.x - this.px, actor.z - this.pz) : this.pHeading + Math.PI;
    const recoilSpeed = 12.5;
    this.pvx = Math.sin(pushAngle) * recoilSpeed;
    this.pvz = Math.cos(pushAngle) * recoilSpeed;
    this.pSpeed = -Math.abs(this.pSpeed) * 0.45;
    this.pHeading = wrapAngle(this.pHeading + (Math.random() - 0.5) * 0.6);

    if (actor) {
      const oppPushAngle = pushAngle + Math.PI;
      actor.x += Math.sin(oppPushAngle) * 3.5;
      actor.z += Math.cos(oppPushAngle) * 3.5;
      actor.speed = Math.max(-5, actor.speed * 0.3);
      actor.heading = wrapAngle(actor.heading + spinSign * 0.45);
    }

    const baseY = getTerrainHeightAt(x, z) + 0.85;
    this.crashTargetPos.set(x, baseY, z);
    const refAngle =
      kind === 'rival'
        ? Math.atan2(this.px - x, this.pz - z) + 0.65
        : this.pHeading + Math.PI * 0.72;
    this.crashStartAngle = refAngle;
    this.camShake = Math.max(this.camShake, kind === 'player' ? 0.75 : 0.58);

    // Optimized lightweight burst of sparks & impact smoke (capped for zero frame drop)
    for (let i = 0; i < 8; i++) {
      const ang = (i / 8) * Math.PI * 2;
      const spd = 3.5 + Math.random() * 5;
      const col = i % 2 === 0 ? 0xfef08a : 0xf97316;
      this.spawnParticle(
        x + Math.sin(ang) * 0.6,
        baseY + 0.15,
        z + Math.cos(ang) * 0.6,
        Math.sin(ang) * spd,
        1.6 + Math.random() * 2.2,
        Math.cos(ang) * spd,
        col
      );
    }
  }

  private finishCrashCutscene(): void {
    if (this.crashTimer <= 0 && !this.crashKind && !this.playerDestroyed) return;
    this.crashTimer = 0;
    this.crashKind = null;
    this.crashLabel = '';
    this.pSpeed = 0;
    this.pvx = 0;
    this.pvz = 0;
    if (this.crashTargetActor) {
      this.crashTargetActor.rig.bodyTilt.rotation.x = 0;
      this.crashTargetActor.rig.bodyTilt.rotation.z = 0;
      this.crashTargetActor = null;
    }
    this.crashSpinVel = 0;

    if (this.playerDestroyed || this.playerHp <= 0) {
      this.respawnPlayer();
    }
  }

  private respawnPlayer(): void {
    this.playerDestroyed = false;
    this.playerHp = 100;
    this.nitro = Math.max(this.nitro, 60);
    this.pSpeed = 0;
    this.pvx = 0;
    this.pvz = 0;
    this.isBoosting = false;
    this.isDrifting = false;
    this.pPitch = 0;
    this.pRoll = 0;
    this.pSteer = 0;

    if (this.activeRace) {
      // Race: respawn at last cleared checkpoint facing next checkpoint
      const ev = this.activeRace;
      const cpIdx = THREE.MathUtils.clamp(this.playerCpIdx, 0, ev.checkpoints.length - 1);
      const cp = ev.checkpoints[cpIdx] ?? ev.checkpoints[0];
      const nextIdx = (cpIdx + 1) % ev.checkpoints.length;
      const nextCp = ev.checkpoints[nextIdx] ?? cp;
      const heading = Math.atan2(nextCp.x - cp.x, nextCp.z - cp.z);
      this.teleportTo(cp.x, cp.z, heading);
      this.raceNotice = '🚗 Veículo Reconstruído no Checkpoint!';
      this.raceNoticeTimer = 3.5;
    } else {
      // Free roam: respawn on nearest street centerline
      const roadPt = getClosestRoadPose(this.px, this.pz);
      this.teleportTo(roadPt.x, roadPt.z, roadPt.heading);
      this.gasNotice = '🚗 Veículo Reconstruído na Rua Mais Próxima!';
      this.gasNoticeTimer = 3.5;
    }
  }

  public damagePlayer(amount: number, reason: string): void {
    if (this.playerDamageCooldown > 0 || this.playerDestroyed || this.crashTimer > 0) return;
    if (amount < 4.5) return;
    this.playerDamageCooldown = 0.45;

    // Batidas reduzem exatamente 10% (ou 25% em batidas extremas)
    const damageStep = amount > 32 ? 25 : 10;
    this.playerHp = Math.max(0, this.playerHp - damageStep);

    // Dynamic collision sparks
    for (let s = 0; s < 6; s++) {
      this.spawnParticle(
        this.px + (Math.random() - 0.5) * 1.6,
        this.pGroundY + 0.65,
        this.pz + (Math.random() - 0.5) * 1.6,
        (Math.random() - 0.5) * 8,
        2 + Math.random() * 4,
        (Math.random() - 0.5) * 8,
        0xffd166
      );
    }

    if (this.playerHp <= 0) {
      this.playerDestroyed = true;
      this.audio.playExplosion();
      this.triggerCrashCutscene('player', this.px, this.pz, `💥 VEÍCULO DESTRUÍDO! (${reason})`);
    } else {
      this.audio.playImpact(0.75);
    }
  }

  private finishTakedownCutscene(): void {
    this.takedownTimer = 0;
    if (this.takedownUnit) {
      this.takedownUnit.rig.root.visible = false;
      this.takedownUnit.rig.bodyTilt.rotation.set(0, 0, 0);
      this.takedownUnit = null;
    }
    this.clearExplosionVfx();

    // If all pursuing units within range were destroyed, player instantly escapes!
    if (this.policeActive) {
      const remainingNear = this.policeUnits.filter(
        (u) => !u.destroyed && Math.hypot(u.x - this.px, u.z - this.pz) < 220
      );
      if (remainingNear.length === 0) {
        const reward = 2500 * this.policeHeat;
        this.stopPoliceChase('escaped');
        this.audio.playCash();
        this.callbacks.onPoliceOutcome('escaped', reward);
      }
    }
  }

  private stopPoliceChase(status: PoliceHUDState['status']): void {
    this.policeActive = false;
    this.policeStatus = status;
    this.evadeTimer = 0;
    this.bustedTimer = 0;
    this.outcomeBannerTimer = status === 'escaped' || status === 'busted' ? 3.5 : 0;
    // Keep surviving patrol units visible in freeroam so they seamlessly resume patrolling the map!
    this.policeUnits.forEach((u) => {
      if (u.hpBarGroup) u.hpBarGroup.visible = false;
      if (!u.destroyed) {
        u.hp = u.maxHp ?? 100;
        this.updatePoliceHpBar(u);
        u.rig.root.visible = this.mode === 'freeroam';
      }
    });
  }

  public startRace(eventId: string, challenge?: RaceChallengeOverride): void {
    const ev = getChampionshipEventById(eventId);
    if (!ev) return;

    this.audio.unlock();
    this.paused = false;
    if (this.garageViewOffsetActive) {
      this.camera.clearViewOffset();
      this.garageViewOffsetActive = false;
    }
    this.hideAllParticles();
    this.clearRaceOpponents();
    this.activeRace = ev;
    this.mode = 'race';
    this.world.garageGroup.visible = false;
    this.world.worldGroup.visible = true;
    this.playerRig.root.visible = true;

    const startPt = ev.checkpoints[0];
    const isDragGrid = ev.gridStyle === 'side_by_side' || ev.type === 'Arrancada';
    const rightX = Math.cos(ev.startHeading);
    const rightZ = -Math.sin(ev.startHeading);
    const playerLateral = isDragGrid ? -2.5 : 0;
    const playerBack = isDragGrid ? 4.2 : 6.0;

    this.px = startPt.x + rightX * playerLateral - Math.sin(ev.startHeading) * playerBack;
    this.pz = startPt.z + rightZ * playerLateral - Math.cos(ev.startHeading) * playerBack;
    this.pHeading = ev.startHeading;
    this.camHeading = ev.startHeading;
    this.pGroundY = getTerrainHeightAt(this.px, this.pz) + 0.16;
    this.camGroundY = this.pGroundY;
    this.pSpeed = 0;
    this.pvx = 0;
    this.pvz = 0;
    this.nitro = 100;
    this.playerRig.root.position.set(this.px, this.pGroundY, this.pz);
    this.playerRig.root.rotation.y = this.pHeading;

    this.cameraMode = ev.topDownCamera ? 'topdown' : this.cameraMode === 'topdown' ? 'chase' : this.cameraMode;
    if (ev.topDownCamera) {
      const rFwdX = Math.sin(ev.startHeading);
      const rFwdZ = Math.cos(ev.startHeading);
      const initX = startPt.x + rFwdX * 6;
      const initZ = startPt.z + rFwdZ * 6;
      this.camera.up.set(rFwdX, 0, rFwdZ);
      this.camera.position.set(initX, this.pGroundY + 50, initZ);
      this.camera.lookAt(initX, this.pGroundY + 0.5, initZ);
    } else {
      this.camera.up.set(0, 1, 0);
    }

    this.raceIntroTimer = this.raceIntroDuration;
    this.raceCountdown = 3.2;
    this.lastCountdownBeep = 4;
    this.raceElapsed = 0;
    this.playerLap = 1;
    this.playerCpIdx = ev.closed || ev.type === 'Arrancada' ? 1 : 0;
    this.playerCheckpointsPassed = 0;
    this.playerLapStartTime = 0;
    this.playerLastLapTime = null;
    this.playerBestLapTime = null;
    this.playerFinishTime = null;
    this.playerFinished = false;
    this.playerFinishPos = 1;
    this.raceWrongWay = false;
    this.raceNotice = null;
    this.raceNoticeTimer = 0;

    // Stop police during official race
    if (this.policeActive) this.stopPoliceChase('none');

    // Spawn 3 AI rivals compatible with the player's vehicle & tuning tier
    // Common tracks: +20–25% harder; Off-Road (rally): +10% harder
    const bossRacer = challenge ? CITY_RACERS.find((r) => r.id === challenge.bossRacerId) : undefined;
    const effectiveDifficulty = challenge?.difficultyOverride ?? bossRacer?.difficulty ?? ev.difficulty;
    const isOffRoadEvent = ev.type === 'Off-Road';
    const diffBand = isOffRoadEvent
      ? effectiveDifficulty === 'Fácil'
        ? [0.84, 0.89, 0.94]
        : effectiveDifficulty === 'Difícil'
        ? [0.94, 0.99, 1.04]
        : [0.89, 0.95, 1.0]
      : effectiveDifficulty === 'Fácil'
      ? [0.93, 0.96, 0.99]
      : effectiveDifficulty === 'Difícil'
      ? [1.0, 1.03, 1.06]
      : [0.97, 1.0, 1.03];
    const dragLanes = [-7.5, 2.5, 7.5];

    const customRivals = bossRacer
      ? [
          {
            id: bossRacer.id,
            name: `${bossRacer.name} "${bossRacer.nickname}"`,
            color: bossRacer.paintColor,
            spec: getVehicleById(bossRacer.vehicleId),
            config: buildRacerConfig(bossRacer),
          },
          ...bossRacer.crew.map((member) => {
            const mSpec = getVehicleById(member.vehicleId);
            const mCfg = createDefaultConfig(mSpec);
            mCfg.paintColor = member.paintColor;
            mCfg.paintFinish = 'metallic';
            return {
              id: member.id,
              name: member.name,
              color: member.paintColor,
              spec: mSpec,
              config: mCfg,
            };
          }),
        ]
      : null;

    const matchedRivals = customRivals
      ? customRivals.map((entry) => {
          const eff = computeEffectiveStats(entry.spec, entry.config);
          return {
            spec: entry.spec,
            config: entry.config,
            effectiveStats: eff,
            topSpeedKmh: getVehicleTopSpeedKmh(entry.spec, eff.vel),
            accelRate: getVehicleAccelRate(entry.spec, eff.ace),
            displayId: entry.id,
            displayName: entry.name,
            displayColor: entry.color,
          };
        })
      : pickCompatibleOpponents(this.playerSpec, this.playerConfig, ev.opponents, 3).map((r) => ({
          ...r,
          displayId: undefined,
          displayName: undefined,
          displayColor: undefined,
        }));

    matchedRivals.forEach(({ spec, config: cfg, effectiveStats, topSpeedKmh: oppTopKmh, accelRate, displayId, displayName, displayColor }, i) => {
      const rig = buildCarMesh(spec, cfg, this.textures.contactShadow, {
        headlightGlowTex: this.textures.headlightGlow,
        neonUnderglowTex: this.textures.neonUnderglow,
      });
      if (rig.headlightBeamMesh && rig.headlightBeamMat) {
        rig.headlightBeamMesh.visible = this.currentHeadlightFactor > 0.08;
        rig.headlightBeamMat.opacity = THREE.MathUtils.clamp(this.currentHeadlightFactor * 0.68, 0, 0.68);
      }
      rig.headlightMat.emissiveIntensity = 1.15 + this.currentHeadlightFactor * 4.4;
      const gridLateral = isDragGrid ? dragLanes[i] ?? 7.5 : (i % 2 === 0 ? -1 : 1) * 3.8;
      const gridBack = isDragGrid ? -4.2 : i === 0 ? 0 : -6;
      const ox = startPt.x + rightX * gridLateral + Math.sin(ev.startHeading) * gridBack;
      const oz = startPt.z + rightZ * gridLateral + Math.cos(ev.startHeading) * gridBack;
      rig.root.position.set(ox, getTerrainHeightAt(ox, oz) + 0.14, oz);
      rig.root.rotation.y = ev.startHeading;
      this.world.worldGroup.add(rig.root);

      const initLane = isDragGrid ? gridLateral : gridLateral * 0.75;
      const oppMaxMs = oppTopKmh / 3.6;
      // In championships, boss racer always takes the strongest pace slot
      const skillMult = bossRacer && i === 0 ? (diffBand[2] ?? 1.0) : diffBand[i] ?? 0.96;
      this.raceOpponents.push({
        rig,
        spec,
        x: ox,
        z: oz,
        heading: ev.startHeading,
        speed: 0,
        curveT: 0,
        laneOffset: initLane,
        targetLaneOffset: initLane,
        baseSpeed: oppMaxMs * skillMult,
        maxSpeedMs: oppMaxMs,
        effectiveStats,
        accelRate,
        skillMult,
        routeIdx: 0,
        dirSign: 1,
        steerAngle: 0,
        bodyRoll: 0,
        nitroBoost: 100,
        isBraking: false,
        stuckTimer: 0,
        routeCursor: 0,
        orbitTimer: 0,
        orbitCheckTimer: 0,
        orbitCheckX: ox,
        orbitCheckZ: oz,
        orbitCheckCursor: 0,
        orbitTurnAccum: 0,
        displayId,
        displayName,
        displayColor,
        lap: 1,
        checkpointIdx: ev.closed || ev.type === 'Arrancada' ? 1 : 0,
        checkpointsPassed: 0,
        lapStartTime: 0,
        bestLapTime: null,
        finished: false,
        finishTime: null,
        progress: 0,
        progressPct: 0,
      });
    });

    this.buildActiveRaceCorridor(ev);
    for (let i = 0; i < this.traffic.length; i++) {
      const tr = this.traffic[i];
      if (this.isOnActiveRaceTrack(tr.x, tr.z) || isInsideAutodromoComplex(tr.x, tr.z)) {
        this.relocateTrafficOffTrack(tr);
      }
    }

    this.rebuildTrackMarkers(ev);
    this.updateCheckpointVisual();
  }

  public exitRace(): void {
    this.clearRaceOpponents();
    this.activeRace = null;
    this.activeRaceCorridorCells.clear();
    this.raceIntroTimer = 0;
    this.checkpointGate.visible = false;
    this.nextCheckpointBeacon.visible = false;
    this.startFinishGate.visible = false;
    this.finishMarker.visible = false;
    while (this.trackMarkersGroup.children.length > 0) {
      this.trackMarkersGroup.remove(this.trackMarkersGroup.children[0]);
    }
    this.trackRouteLine = null;
    this.raceNotice = null;
    this.raceWrongWay = false;
    if (this.cameraMode === 'topdown') {
      this.cameraMode = 'chase';
      this.camera.up.set(0, 1, 0);
    }
    this.mode = 'freeroam';
  }

  private buildActiveRaceCorridor(ev: RaceEvent): void {
    this.activeRaceCorridorCells.clear();
    const CELL = 24;
    const stampPoint = (x: number, z: number) => {
      const cx = Math.floor(x / CELL);
      const cz = Math.floor(z / CELL);
      for (let dx = -1; dx <= 1; dx++) {
        for (let dz = -1; dz <= 1; dz++) {
          this.activeRaceCorridorCells.add(`${cx + dx},${cz + dz}`);
        }
      }
    };
    const path = ev.routePath.length >= 2 ? ev.routePath : ev.checkpoints;
    const segCount = ev.closed ? path.length : path.length - 1;
    for (let i = 0; i < segCount; i++) {
      const a = path[i];
      const b = path[(i + 1) % path.length];
      const len = Math.hypot(b.x - a.x, b.z - a.z);
      const steps = Math.max(1, Math.ceil(len / 12));
      for (let s = 0; s <= steps; s++) {
        const t = s / steps;
        stampPoint(a.x + (b.x - a.x) * t, a.z + (b.z - a.z) * t);
      }
    }
    for (let i = 0; i < ev.checkpoints.length; i++) {
      stampPoint(ev.checkpoints[i].x, ev.checkpoints[i].z);
    }
  }

  private isOnActiveRaceTrack(x: number, z: number): boolean {
    if (this.activeRaceCorridorCells.size === 0) return false;
    return this.activeRaceCorridorCells.has(`${Math.floor(x / 24)},${Math.floor(z / 24)}`);
  }

  private edgeTouchesActiveRace(edgeIdx: number): boolean {
    if (this.activeRaceCorridorCells.size === 0) return false;
    const g = this.trafficGraph;
    const e = g.edges[edgeIdx];
    if (!e) return false;
    const a = g.nodes[e.from];
    const b = g.nodes[e.to];
    return (
      this.isOnActiveRaceTrack(a.x, a.z) ||
      this.isOnActiveRaceTrack(b.x, b.z) ||
      this.isOnActiveRaceTrack((a.x + b.x) * 0.5, (a.z + b.z) * 0.5)
    );
  }

  private pickSafeNextTrafficEdge(edgeIdx: number): number {
    const g = this.trafficGraph;
    const candidate = g.pickNextEdge(edgeIdx);
    if (this.mode !== 'race' || this.activeRaceCorridorCells.size === 0) return candidate;
    if (!this.edgeTouchesActiveRace(candidate)) return candidate;

    const cur = g.edges[edgeIdx];
    if (!cur) return candidate;
    const node = g.nodes[cur.to];
    if (!node) return candidate;

    const safe: number[] = [];
    for (let i = 0; i < node.outEdges.length; i++) {
      const eid = node.outEdges[i];
      if (eid !== cur.revEdgeId && !this.edgeTouchesActiveRace(eid)) {
        safe.push(eid);
      }
    }
    if (safe.length > 0) {
      return safe[Math.floor(Math.random() * safe.length)];
    }
    // Turn back onto reverse edge rather than driving onto an active race track!
    return cur.revEdgeId;
  }

  private repopulateTrafficAround(cx: number, cz: number): void {
    const g = this.trafficGraph;
    if (g.edges.length === 0 || this.traffic.length === 0) return;
    const inRaceMode = this.mode === 'race' && this.activeRaceCorridorCells.size > 0;
    const filter = inRaceMode ? (e: TrafficRoadGraph['edges'][number]) => !this.edgeTouchesActiveRace(e.id) : undefined;
    for (let i = 0; i < this.traffic.length; i++) {
      const tr = this.traffic[i];
      let edgeIdx = g.pickEdgeInRing(cx, cz, 95, 485, filter);
      if (edgeIdx === -1) edgeIdx = g.pickEdgeInRing(cx, cz, 45, 495, filter);
      if (edgeIdx === -1) {
        tr.rig.root.visible = false;
        continue;
      }
      const edge = g.edges[edgeIdx];
      const edgeT = 0.15 + Math.random() * 0.7;
      const pos = g.sampleEdgeLane(edgeIdx, edgeT);
      tr.graphEdgeIdx = edgeIdx;
      tr.nextGraphEdgeIdx = this.pickSafeNextTrafficEdge(edgeIdx);
      tr.edgeT = edgeT;
      tr.x = pos.x;
      tr.z = pos.z;
      tr.heading = Math.atan2(edge.tx, edge.tz);
      tr.speed = edge.maxSpeed * (tr.speedFactor ?? 0.9);
      tr.isBraking = false;
      tr.rig.root.position.set(tr.x, getTerrainHeightAt(tr.x, tr.z) + 0.14, tr.z);
      tr.rig.root.rotation.y = tr.heading;
      tr.rig.root.visible = !inRaceMode || !this.isOnActiveRaceTrack(tr.x, tr.z);
    }
  }

  private relocateTrafficOffTrack(tr: AIActor): void {
    const g = this.trafficGraph;
    if (g.edges.length === 0) return;
    const filter = (e: TrafficRoadGraph['edges'][number]) => !this.edgeTouchesActiveRace(e.id);
    const view = this.isTabletPerformance ? 300 : this.isMobileDevice ? 360 : 495;
    const chosenIdx = g.pickEdgeInRing(this.px, this.pz, view + 35, view + 100, filter);
    tr.rig.root.visible = false;
    if (chosenIdx === -1) return;
    const edge = g.edges[chosenIdx];
    const edgeT = 0.2 + Math.random() * 0.6;
    const pos = g.sampleEdgeLane(chosenIdx, edgeT);
    if ((pos.x - this.px) ** 2 + (pos.z - this.pz) ** 2 <= (view + 25) ** 2) return;
    tr.graphEdgeIdx = chosenIdx;
    tr.nextGraphEdgeIdx = this.pickSafeNextTrafficEdge(chosenIdx);
    tr.edgeT = edgeT;
    tr.x = pos.x;
    tr.z = pos.z;
    tr.heading = Math.atan2(edge.tx, edge.tz);
    tr.speed = edge.maxSpeed * (tr.speedFactor ?? 0.9);
    tr.isBraking = false;
    tr.rig.root.position.set(tr.x, getTerrainHeightAt(tr.x, tr.z) + 0.14, tr.z);
    tr.rig.root.rotation.y = tr.heading;
  }

  private clearRaceOpponents(): void {
    this.raceOpponents.forEach((o) => {
      this.world.worldGroup.remove(o.rig.root);
      disposeCarRig(o.rig);
    });
    this.raceOpponents = [];
  }

  private buildColliderSpatialHash(): void {
    this.colliderGrid.clear();
    const list = this.world.colliders;
    for (let i = 0; i < list.length; i++) {
      const c = list[i];
      const cx0 = Math.floor(c.minX / COLLIDER_CELL);
      const cx1 = Math.floor(c.maxX / COLLIDER_CELL);
      const cz0 = Math.floor(c.minZ / COLLIDER_CELL);
      const cz1 = Math.floor(c.maxZ / COLLIDER_CELL);
      for (let gx = cx0; gx <= cx1; gx++) {
        for (let gz = cz0; gz <= cz1; gz++) {
          const key = `${gx},${gz}`;
          let arr = this.colliderGrid.get(key);
          if (!arr) {
            arr = [];
            this.colliderGrid.set(key, arr);
          }
          arr.push(i);
        }
      }
    }
  }

  private emitSkidMark(x: number, y: number, z: number, heading: number): void {
    if (!this.skidMesh) return;
    _skidDummy.position.set(x, y + 0.035, z);
    _skidDummy.rotation.set(0, heading, 0);
    _skidDummy.scale.set(1, 1, 1);
    _skidDummy.updateMatrix();
    this.skidMesh.setMatrixAt(this.skidIdx, _skidDummy.matrix);
    this.skidMesh.instanceMatrix.needsUpdate = true;
    this.skidIdx = (this.skidIdx + 1) % SKID_POOL_SIZE;
  }

  private getTotalCheckpointsInRace(ev: RaceEvent): number {
    if (ev.closed) return ev.checkpoints.length * ev.laps;
    if (ev.type === 'Arrancada') return Math.max(1, ev.checkpoints.length - 1);
    return ev.checkpoints.length;
  }

  private updateCheckpointVisual(): void {
    if (!this.activeRace || this.playerFinished) {
      this.checkpointGate.visible = false;
      this.nextCheckpointBeacon.visible = false;
      this.finishMarker.visible = false;
      return;
    }
    const ev = this.activeRace;
    const total = ev.checkpoints.length;
    const cp = ev.checkpoints[this.playerCpIdx];
    const prevIdx = (this.playerCpIdx - 1 + total) % total;
    const prevCp = ev.checkpoints[prevIdx];
    const nextIdx = (this.playerCpIdx + 1) % total;
    const nextCp = ev.checkpoints[nextIdx];
    const isFinalPoint = !ev.closed && this.playerCpIdx === total - 1;

    // Orient gate pillars and directional arrows cleanly along ev.routePath tangent
    // so curved corners always show the true next road direction instead of cutting diagonally across blocks!
    let incomingAng =
      !ev.closed && this.playerCpIdx === 0
        ? ev.startHeading
        : Math.atan2(cp.x - prevCp.x, cp.z - prevCp.z);
    let toNextAng = Math.atan2(nextCp.x - cp.x, nextCp.z - cp.z);

    if (ev.routePath.length >= 3) {
      const rp = ev.routePath;
      let nearestIdx = 0;
      let nearestD = Infinity;
      for (let i = 0; i < rp.length; i++) {
        const d = Math.hypot(rp[i].x - cp.x, rp[i].z - cp.z);
        if (d < nearestD) {
          nearestD = d;
          nearestIdx = i;
        }
      }
      if (nearestD < 28) {
        const backIdx = ev.closed ? (nearestIdx - 2 + rp.length) % rp.length : Math.max(0, nearestIdx - 2);
        const fwdIdx = ev.closed ? (nearestIdx + 2) % rp.length : Math.min(rp.length - 1, nearestIdx + 2);
        const farFwdIdx = ev.closed ? (nearestIdx + 4) % rp.length : Math.min(rp.length - 1, nearestIdx + 4);
        const pBack = rp[backIdx];
        const pCur = rp[nearestIdx];
        const pFwd = rp[fwdIdx];
        const pFarFwd = rp[farFwdIdx];
        if (!(!ev.closed && this.playerCpIdx === 0) && Math.hypot(pCur.x - pBack.x, pCur.z - pBack.z) > 2) {
          incomingAng = Math.atan2(pCur.x - pBack.x, pCur.z - pBack.z);
        }
        if (Math.hypot(pFarFwd.x - pCur.x, pFarFwd.z - pCur.z) > 4) {
          toNextAng = Math.atan2(pFarFwd.x - pCur.x, pFarFwd.z - pCur.z);
        } else if (Math.hypot(pFwd.x - pCur.x, pFwd.z - pCur.z) > 2) {
          toNextAng = Math.atan2(pFwd.x - pCur.x, pFwd.z - pCur.z);
        }
      }
    }

    this.checkpointGate.position.set(cp.x, getTerrainHeightAt(cp.x, cp.z), cp.z);
    this.checkpointGate.rotation.y = incomingAng;
    this.checkpointGate.visible = true;

    // Point both the floating 3D arrow and floor chevron directly toward the outgoing curve/road direction
    const relArrowYaw = isFinalPoint ? 0 : wrapAngle(toNextAng - incomingAng);
    this.checkpointIndicatorGroup.visible = true;
    this.checkpointDirGroup.visible = !isFinalPoint;
    this.checkpointFloorArrowGroup.visible = true;
    this.checkpointDirGroup.rotation.y = relArrowYaw;
    this.checkpointFloorArrowGroup.rotation.y = relArrowYaw;

    // Keep legacy cylinder/beacon hidden so checkpoints remain strictly arrows + indicator
    this.finishMarker.visible = false;
    this.nextCheckpointBeacon.visible = false;
  }

  // ==================== LOOP & EVENTS ====================

  private getRenderPixelRatio(w: number, h: number): number {
    const dpr = window.devicePixelRatio || 1;
    if (this.isTabletPerformance) return tabletPixelRatio(w, h, dpr, this.tabletBudget.scale);
    return this.isSoftwareGl ? 1 : this.isMobileDevice ? Math.min(dpr, 1.15) : Math.min(dpr, 2);
  }

  private handleResize(): void {
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setPixelRatio(this.getRenderPixelRatio(w, h));
    this.renderer.setSize(w, h);
    if (this.composer) {
      this.composer.setPixelRatio(this.renderer.getPixelRatio());
      this.composer.setSize(w, h);
    }
    if (this.bloomPass) {
      this.bloomPass.setSize(w, h);
    }
  }

  private handleKeyDown(e: KeyboardEvent): void {
    const code = e.code;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(code)) {
      e.preventDefault();
    }
    this.audio.unlock();
    if (this.paused) return;
    if (
      this.mode === 'race' &&
      this.raceIntroTimer > 0 &&
      (code === 'Space' || code === 'Enter' || code === 'KeyE') &&
      !e.repeat
    ) {
      this.skipRaceIntro();
      return;
    }
    this.keys.add(code);
    if (code === 'KeyC' && (this.mode === 'freeroam' || this.mode === 'race')) {
      this.cycleCamera();
      this.audio.playUiClick();
    } else if (code === 'KeyR' && (this.mode === 'freeroam' || this.mode === 'race')) {
      this.resetCar();
    } else if (code === 'KeyH' && (this.mode === 'freeroam' || this.mode === 'race') && !e.repeat) {
      this.honk();
    }
  }

  private handleKeyUp(e: KeyboardEvent): void {
    this.keys.delete(e.code);
  }

  private startLoop(): void {
    if (this.disposed || this.loopRunning) return;
    this.loopRunning = true;
    this.lastTs = performance.now();
    this.tabletPacer.reset();
    this.tabletBudget.resetSamples();

    const tick = (now: number) => {
      if (this.disposed || !this.loopRunning) return;
      if (this.isTabletPerformance) {
        const targetFps = this.paused ? TABLET_GRAPHICS.pausedFps : TABLET_GRAPHICS.targetFps;
        if (!this.tabletPacer.shouldRender(now, targetFps)) {
          this.frameId = requestAnimationFrame(tick);
          return;
        }
      }

      const elapsed = now - this.lastTs;
      const dt = Math.min(MAX_FRAME_DELTA, Math.max(0.001, elapsed / 1000));
      this.lastTs = now;
      this.simTime += dt;
      if (this.isTabletPerformance && !this.paused && this.tabletBudget.sample(elapsed)) {
        const w = this.container.clientWidth || window.innerWidth;
        const h = this.container.clientHeight || window.innerHeight;
        this.renderer.setPixelRatio(this.getRenderPixelRatio(w, h));
      }

      try {
        this.stepSimulation(dt);
        this.updatePlayerHeadlightPosition();
        if (this.composer) {
          this.composer.render();
        } else {
          this.renderer.render(this.scene, this.camera);
        }
      } finally {
        this.vehicleMotion.restore();
      }

      if (this.isSoftwareGl) {
        this.afterDraw(tick);
      } else {
        this.frameId = requestAnimationFrame(tick);
      }
    };
    this.frameId = requestAnimationFrame(tick);
  }

  private afterDraw(cb: (now: number) => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl || typeof gl.fenceSync !== 'function') {
      this.frameId = window.setTimeout(() => cb(performance.now()), 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    this.pendingGpuSync = sync;
    gl.flush();
    const poll = () => {
      if (this.disposed || !this.loopRunning) return;
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.pendingGpuSync = null;
        this.frameId = window.setTimeout(() => cb(performance.now()), 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private stopLoop(): void {
    this.loopRunning = false;
    cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.frameId);
    if (this.pendingGpuSync) {
      (this.renderer.getContext() as WebGL2RenderingContext).deleteSync(this.pendingGpuSync);
      this.pendingGpuSync = null;
    }
  }

  private spawnParticle(x: number, y: number, z: number, vx: number, vy: number, vz: number, colorHex: number): void {
    const p = this.particles[this.particleIdx];
    this.particleIdx = (this.particleIdx + 1) % this.particles.length;
    p.mesh.position.set(x, y, z);
    p.mesh.scale.setScalar(0.6);
    const mat = p.mesh.material as THREE.MeshBasicMaterial;
    mat.color.setHex(colorHex);
    mat.opacity = 0.26;
    p.mesh.quaternion.copy(this.camera.quaternion);
    p.mesh.visible = true;
    p.vx = vx;
    p.vy = vy;
    p.vz = vz;
    p.life = 0;
    p.maxLife = 0.45 + Math.random() * 0.25;
  }

  private hideAllParticles(): void {
    for (let i = 0; i < this.particles.length; i++) {
      this.particles[i].mesh.visible = false;
      this.particles[i].life = this.particles[i].maxLife;
    }
  }

  private forFixedVehicleRoots(fn: (root: THREE.Object3D) => void): void {
    fn(this.playerRig.root);
    for (const actor of this.raceOpponents) fn(actor.rig.root);
    for (const actor of this.policeUnits) fn(actor.rig.root);
  }

  private stepSimulation(dt: number): void {
    if (this.mode === 'garage') {
      if (this.garageLerpingToPreset) {
        const dyaw = wrapAngle(this.garageTargetYaw - this.garageOrbitYaw);
        const factor = 1 - Math.exp(-7 * dt);
        this.garageOrbitYaw += dyaw * factor;
        this.garageOrbitPitch = THREE.MathUtils.damp(this.garageOrbitPitch, this.garageTargetPitch, 7, dt);
        this.garageOrbitDist = THREE.MathUtils.damp(this.garageOrbitDist, this.garageTargetDist, 7, dt);
        if (
          Math.abs(dyaw) < 0.008 &&
          Math.abs(this.garageTargetPitch - this.garageOrbitPitch) < 0.005 &&
          Math.abs(this.garageTargetDist - this.garageOrbitDist) < 0.02
        ) {
          this.garageLerpingToPreset = false;
        }
      } else if (!this.isDraggingOrbit && this.garageRig) {
        if (this.garageSpinPauseTimer > 0) {
          this.garageSpinPauseTimer = Math.max(0, this.garageSpinPauseTimer - dt);
        } else if (this.garageAutoSpin) {
          this.garageOrbitYaw += dt * 0.22;
        }
      }

      const fullW = this.container.clientWidth || window.innerWidth;
      const fullH = this.container.clientHeight || window.innerHeight;
      const targetFov = fullH > fullW ? 48 : 42;
      const nextFov = THREE.MathUtils.damp(this.camera.fov, targetFov, 7, dt);
      if (Math.abs(nextFov - this.camera.fov) > 0.01) {
        this.camera.fov = nextFov;
      }

      const { leftPx, rightPx, topPx, bottomPx } = this.garageFraming;
      const visW = Math.max(180, fullW - leftPx - rightPx);
      const visH = Math.max(160, fullH - topPx - bottomPx);
      const visCenterX = leftPx + visW * 0.5;
      const visCenterY = topPx + visH * 0.5;
      const offX = fullW * 0.5 - visCenterX;
      const offY = fullH * 0.5 - visCenterY;
      this.camera.setViewOffset(fullW, fullH, offX, offY, fullW, fullH);
      this.camera.updateProjectionMatrix();
      this.garageViewOffsetActive = true;

      const halfW = this.garageRig?.halfWidth ?? 0.9;
      const halfL = this.garageRig?.halfLength ?? 2.15;
      const projHalfW =
        Math.abs(Math.cos(this.garageOrbitYaw)) * halfW +
        Math.abs(Math.sin(this.garageOrbitYaw)) * halfL +
        0.38;
      const tanHalfV = Math.tan(THREE.MathUtils.degToRad(this.camera.fov * 0.5));
      const tanHalfVisV = tanHalfV * (visH / Math.max(1, fullH));
      const tanHalfVisH = tanHalfV * (visW / Math.max(1, fullH));
      const minDistH = projHalfW / Math.max(0.12, tanHalfVisH);
      const minDistV = 1.42 / Math.max(0.12, tanHalfVisV);
      const desiredDist = Math.max(this.garageOrbitDist, Math.min(11.8, Math.max(minDistH, minDistV)));
      this.garageEffectiveDist = THREE.MathUtils.damp(this.garageEffectiveDist, desiredDist, 9, dt);

      const cx = Math.sin(this.garageOrbitYaw) * Math.cos(this.garageOrbitPitch) * this.garageEffectiveDist;
      const cy = Math.sin(this.garageOrbitPitch) * this.garageEffectiveDist + 0.92;
      const cz = Math.cos(this.garageOrbitYaw) * Math.cos(this.garageOrbitPitch) * this.garageEffectiveDist;
      this.camera.up.set(0, 1, 0);
      this.camera.position.set(cx, -200 + cy, cz);
      this.camera.lookAt(0, -199.22, 0);
      this.audio.update(dt, 0.1, 0, 0, 0, false, 'asphalt', false, 999, true);
      return;
    }

    if (this.isTabletPerformance && this.paused && (this.mode === 'freeroam' || this.mode === 'race')) {
      this.audio.update(dt, 0.1, 0, 0, 0, false, 'asphalt', false, 999, true);
      return;
    }

    this.frameCount++;
    if (this.frameCount % 8 === 0) this.world.updateStreetLights(this.px, this.pz, this.atmState.lampHaloOpacity);

    // Update ocean shimmer, ripple normal scrolling & sky clouds
    this.world.waterMesh.position.y = -1.65 + Math.sin(this.simTime * 1.4) * 0.07;
    this.world.waterNormalTex.offset.x = (this.simTime * 0.018) % 1;
    this.world.waterNormalTex.offset.y = (this.simTime * 0.011) % 1;
    this.world.skyUniforms.uTime.value = this.simTime;

    // Continuous 6-minute dynamic day/night & gradual fog weather cycle
    if (this.dynamicWeatherEnabled && !this.paused) {
      this.dayProgress = (this.dayProgress + dt / DAY_CYCLE_DURATION_SEC) % 1;
      this.weatherPhaseSec += dt;
      if (!this.isTabletPerformance || this.frameCount % 3 === 0) this.applyContinuousAtmosphere();
    }

    // Update civilian traffic & sidewalk pedestrians always (adds life to Title, Freeroam, Race!)
    this.stepTraffic(dt);
    this.pedestrians?.update(dt, this.simTime);

    // Update roaming city street racers & floating beacons (hidden during active race)
    const showRacers = this.mode !== 'race';
    for (let i = 0; i < this.cityRacers.length; i++) {
      const cr = this.cityRacers[i];
      const racerInView = !this.isTabletPerformance || ((cr.x - this.px) ** 2 + (cr.z - this.pz) ** 2 < 420 ** 2);
      cr.beaconGroup.visible = showRacers && racerInView;
      cr.rig.root.visible = showRacers && racerInView;
      if (!showRacers) continue;

      if (!this.paused && this.trafficGraph.edges.length > 0) {
        const distToPlayer = Math.hypot(this.px - cr.x, this.pz - cr.z);
        const yieldToPlayer = this.mode === 'freeroam' && distToPlayer < 14;
        const g = this.trafficGraph;
        const preferRegion = { x: cr.homeCenterX, z: cr.homeCenterZ, maxRadius: cr.homeRadius };

        let curEdge = g.edges[cr.graphEdgeIdx] ?? g.edges[0];
        let nextEdge = g.edges[cr.nextGraphEdgeIdx] ?? curEdge;
        const aNode = g.nodes[curEdge.from];
        const projT = ((cr.x - aNode.x) * curEdge.tx + (cr.z - aNode.z) * curEdge.tz) / Math.max(1, curEdge.len);
        const distToEnd = (1 - projT) * curEdge.len;
        const isUTurn = nextEdge.id === curEdge.revEdgeId;
        const switchThresh = isUTurn ? 0.94 : 0.96;

        if (projT >= switchThresh || (!isUTurn && distToEnd < 5.5)) {
          cr.graphEdgeIdx = nextEdge.id;
          curEdge = nextEdge;
          cr.nextGraphEdgeIdx = g.pickNextEdge(curEdge.id, preferRegion);
          nextEdge = g.edges[cr.nextGraphEdgeIdx] ?? curEdge;
        }
        const newStart = g.nodes[curEdge.from];
        cr.edgeT = THREE.MathUtils.clamp(
          ((cr.x - newStart.x) * curEdge.tx + (cr.z - newStart.z) * curEdge.tz) / Math.max(1, curEdge.len), 0, 1);

        const lookDist = THREE.MathUtils.clamp(10 + cr.speed * 0.55, 10, 24);
        const remDist = Math.max(0, (1 - cr.edgeT) * curEdge.len);
        let aimPos: { x: number; z: number };
        if (remDist >= lookDist) {
          aimPos = g.sampleEdgeLane(curEdge.id, cr.edgeT + lookDist / Math.max(1, curEdge.len));
        } else {
          const extra = lookDist - remDist;
          aimPos = g.sampleEdgeLane(nextEdge.id, Math.min(1, extra / Math.max(1, nextEdge.len)));
        }

        const dx = aimPos.x - cr.x;
        const dz = aimPos.z - cr.z;
        const desiredHeading = Math.hypot(dx, dz) > 0.4 ? Math.atan2(dx, dz) : cr.heading;
        const headingDelta = wrapAngle(desiredHeading - cr.heading);
        const turnDot = curEdge.tx * nextEdge.tx + curEdge.tz * nextEdge.tz;
        const junctionSlow = remDist < 22 ? (turnDot < 0.3 ? 0.58 : turnDot < 0.72 ? 0.8 : 1.0) : 1.0;
        const cornerFactor = Math.max(0.45, 1 - Math.abs(headingDelta) * 0.72) * junctionSlow;
        const desiredSpeed = yieldToPlayer ? 0 : cr.baseSpeed * cornerFactor;

        cr.isBraking = yieldToPlayer || desiredSpeed < cr.speed - 1.2;
        const accel = yieldToPlayer ? 14 : desiredSpeed > cr.speed ? 5.5 : 8.5;
        cr.speed = THREE.MathUtils.damp(cr.speed, desiredSpeed, accel, dt);
        if (cr.speed < 0.08 && yieldToPlayer) cr.speed = 0;

        if (cr.speed > 0.15) {
          const maxTurn = 3.2 * dt;
          cr.heading = wrapAngle(cr.heading + THREE.MathUtils.clamp(headingDelta, -maxTurn, maxTurn));
          cr.x += Math.sin(cr.heading) * cr.speed * dt;
          cr.z += Math.cos(cr.heading) * cr.speed * dt;
          cr.y = THREE.MathUtils.damp(cr.y, getTerrainHeightAt(cr.x, cr.z) + 0.14, 18, dt);
        }

        cr.steerAngle = THREE.MathUtils.damp(
          cr.steerAngle,
          cr.speed > 0.2 ? THREE.MathUtils.clamp(headingDelta * 2.1, -0.45, 0.45) : 0,
          8,
          dt
        );
        cr.bodyRoll = THREE.MathUtils.damp(
          cr.bodyRoll,
          THREE.MathUtils.clamp(headingDelta * cr.speed * 0.025, -0.06, 0.06),
          7,
          dt
        );

        cr.rig.root.position.set(cr.x, cr.y, cr.z);
        cr.rig.root.rotation.y = cr.heading;
        cr.rig.bodyTilt.rotation.z = cr.bodyRoll;
        cr.rig.wheelFrontL.rotation.y = cr.steerAngle;
        cr.rig.wheelFrontR.rotation.y = cr.steerAngle;
        cr.rig.brakeLightMat.emissiveIntensity = this.getDynamicBrakeLightIntensity(cr.isBraking);
        cr.rig.wheelSpin.forEach((w) => {
          w.rotation.x += cr.speed * dt * 2.5;
        });
        cr.beaconGroup.position.set(cr.x, cr.y, cr.z);
      }

      if (this.activeWaypoint?.kind === 'racer' && this.activeWaypoint.id === cr.racer.id) {
        this.activeWaypoint.x = cr.x;
        this.activeWaypoint.z = cr.z;
        this.waypointBeaconGroup.position.set(cr.x, cr.y, cr.z);
      }

      const phase = this.simTime * 2.2 + i * 0.7;
      cr.diamondMesh.rotation.y = this.simTime * 1.45 + i;
      cr.diamondMesh.position.y = 3.1 + Math.sin(phase) * 0.28;
      const pulse = 0.94 + Math.sin(phase * 1.3) * 0.08;
      cr.ringMesh.scale.setScalar(pulse);
    }

    // Animate GPS waypoint beacon in freeroam
    const showWp = this.mode === 'freeroam' && this.activeWaypoint !== null;
    this.waypointBeaconGroup.visible = showWp;
    if (showWp) {
      this.waypointDiamond.rotation.y = this.simTime * 1.9;
      this.waypointDiamond.position.y = 7.5 + Math.sin(this.simTime * 3.0) * 0.7;
      const wpPulse = 0.92 + Math.sin(this.simTime * 3.6) * 0.12;
      this.waypointRing.scale.setScalar(wpPulse);
    }

    // Track timer for throttled GPS waypoint route refresh
    if (this.activeWaypoint && this.mode === 'freeroam' && !this.paused) {
      this.routeRecomputeTimer += dt;
    }

    if (this.mode === 'cutscene') {
      this.stepCutscene(dt);
      return;
    }

    if (this.mode === 'title') {
      const ang = this.simTime * 0.22 + 0.55;
      const tx = this.px + Math.sin(ang) * 9.5;
      const tz = this.pz + Math.cos(ang) * 9.5;
      this.camera.up.set(0, 1, 0);
      this.camera.position.set(tx, 3.6, tz);
      const nextFov = THREE.MathUtils.damp(this.camera.fov, 54, 4, dt);
      if (Math.abs(nextFov - this.camera.fov) > 0.01) {
        this.camera.fov = nextFov;
        this.camera.updateProjectionMatrix();
      }
      this.camera.lookAt(this.px, 1.15, this.pz);
      this.updateSunShadowAnchor();
      const titleAmb = this.computeAmbientContext(this.px, this.pz, getSurfaceAt(this.px, this.pz));
      this.audio.update(dt, 0.1, 0, 0, 0, false, 'asphalt', false, 999, false, titleAmb, true);
      return;
    }

    if (this.paused && (this.mode === 'freeroam' || this.mode === 'race')) {
      this.audio.update(dt, 0.1, 0, 0, 0, false, 'asphalt', false, 999, true);
      return;
    }

    // Animate Dealership (Aramar), Garage (São Jerônimo) & External Gas Pit-Stop beacons
    const beaconVisDistSq = this.isMobileDevice ? 480 * 480 : 960 * 960;
    this.landmarkBeacons.forEach((b, i) => {
      const dx = b.group.position.x - this.px;
      const dz = b.group.position.z - this.pz;
      const inRange = dx * dx + dz * dz < beaconVisDistSq;
      b.group.visible = this.mode !== 'race' && inRange;
      if (b.group.visible) {
        const phase = this.simTime * 2.1 + i * 1.3;
        b.diamond.rotation.y = this.simTime * 1.35 + i;
        b.diamond.position.y = (b.isGas ? 3.5 : 4.6) + Math.sin(phase) * 0.35;
        const baseScale = b.isGas ? 0.76 : 1.0;
        b.ring.scale.setScalar(baseScale * (0.95 + Math.sin(phase * 1.2) * 0.08));
      }
    });

    // Animate Panoramic Photo Checkpoint beacons (sky-cyan when uncollected, subtle emerald when collected)
    this.photoSpotBeacons.forEach((b, i) => {
      const dx = b.group.position.x - this.px;
      const dz = b.group.position.z - this.pz;
      const inRange = dx * dx + dz * dz < beaconVisDistSq;
      b.group.visible = this.mode !== 'race' && this.mode !== 'garage' && inRange;
      if (b.group.visible) {
        const done = this.collectedPhotoIds.has(b.spot.id);
        const phase = this.simTime * 2.4 + i * 1.1;
        if (!done) {
          b.diamond.visible = true;
          b.beam.visible = true;
          b.diamond.rotation.y = this.simTime * 1.6 + i;
          b.diamond.position.y = 4.2 + Math.sin(phase) * 0.4;
          b.ring.scale.setScalar(0.92 + Math.sin(phase * 1.3) * 0.12);
        } else {
          b.diamond.visible = false;
          b.beam.visible = false;
          b.ring.scale.setScalar(0.9);
        }
      }
    });

    // Animate random open-world collectibles
    this.collectibles.forEach((c, i) => {
      const dx = c.group.position.x - this.px;
      const dz = c.group.position.z - this.pz;
      const inRange = dx * dx + dz * dz < beaconVisDistSq;
      c.group.visible = this.mode !== 'race' && this.mode !== 'garage' && inRange;
      if (c.group.visible) {
        const phase = this.simTime * 2.8 + i * 0.9;
        c.mesh.rotation.y = this.simTime * 2.2 + i;
        c.mesh.position.y = 2.2 + Math.sin(phase) * 0.45;
        c.ring.scale.setScalar(0.9 + Math.sin(phase * 1.4) * 0.14);
      }
    });

    // Garage / Dealership entrance & exit cutscene choreography
    if (this.venueCutscene) {
      this.rearLightEffects.reset();
      const vc = this.venueCutscene;
      vc.timer += dt;
      const progress = THREE.MathUtils.clamp(vc.timer / vc.duration, 0, 1);
      this.applyVenueCutscenePose(progress);
      this.updateSunShadowAnchor();
      const rpm = vc.phase === 'enter' ? (progress > 0.72 ? 0.16 : 0.34) : 0.44;
      const spd = vc.phase === 'enter' ? 9 * (1 - progress * 0.85) : 11 * progress;
      this.audio.update(dt, rpm, spd, 1, 0, false, 'asphalt', false, 999, false, undefined, true);
      vc.hudAccum += dt;
      if (vc.hudAccum >= 0.05 && progress < 1) {
        vc.hudAccum = 0;
        this.callbacks.onVenueCutsceneUpdate?.({ kind: vc.kind, phase: vc.phase, progress }, false);
      }
      if (progress >= 1) {
        this.finishVenueCutscene();
      }
      return;
    }

    // Slow-motion cinematic takedown cutscene when a police car explodes OR dramatic collision/rival shunt!
    if (this.crashCooldown > 0) this.crashCooldown = Math.max(0, this.crashCooldown - dt);
    const inTakedown = this.takedownTimer > 0;
    const inCrash = this.crashTimer > 0 && !inTakedown;
    const simDt = inTakedown ? dt * 0.22 : inCrash ? dt * 0.24 : dt;
    if (inTakedown) {
      this.takedownTimer = Math.max(0, this.takedownTimer - dt);
      this.stepExplosionVfx(simDt * 1.75);
      if (this.takedownTimer <= 0) {
        this.finishTakedownCutscene();
      }
    } else if (this.explosionGroup) {
      this.stepExplosionVfx(dt);
    }

    if (inCrash) {
      this.crashTimer = Math.max(0, this.crashTimer - dt);
      this.crashParticleAccum += dt;
      if (this.crashTargetActor && this.crashKind === 'rival') {
        const a = this.crashTargetActor;
        a.heading = wrapAngle(a.heading + this.crashSpinVel * simDt);
        this.crashSpinVel = THREE.MathUtils.damp(this.crashSpinVel, 0, 1.3, simDt);
        a.rig.root.rotation.y = a.heading;
        a.rig.bodyTilt.rotation.z = Math.sin((this.crashDuration - this.crashTimer) * 9) * 0.14;
        this.crashTargetPos.set(a.x, getTerrainHeightAt(a.x, a.z) + 0.85, a.z);
      } else {
        this.crashTargetPos.set(this.px, this.pGroundY + 0.85, this.pz);
      }
      if (this.crashParticleAccum >= 0.08) {
        this.crashParticleAccum = 0;
        const p = this.crashTargetPos;
        this.spawnParticle(
          p.x + (Math.random() - 0.5) * 1.6,
          p.y - 0.1,
          p.z + (Math.random() - 0.5) * 1.6,
          (Math.random() - 0.5) * 2.4,
          1.4 + Math.random() * 1.6,
          (Math.random() - 0.5) * 2.4,
          Math.random() < 0.45 ? 0xf97316 : 0xe2e8f0
        );
      }
      if (this.crashTimer <= 0) {
        this.finishCrashCutscene();
      }
    }

    // Fixed-timestep physics accumulator so steering, grip & suspension feel identical at any FPS!
    const stats = computeEffectiveStats(this.playerSpec, this.playerConfig);
    this.physicsAccum = Math.min(this.physicsAccum + simDt, MAX_FRAME_DELTA);
    while (this.physicsAccum + 1e-8 >= FIXED_DT) {
      this.forFixedVehicleRoots(root => this.vehicleMotion.before(root));
      if (!inTakedown) {
        this.stepPlayerPhysics(FIXED_DT, stats);
      }
      if (this.mode === 'race' && this.activeRace) {
        this.stepRace(FIXED_DT);
      }
      if (!inTakedown) {
        this.stepPolice(FIXED_DT);
      }
      this.forFixedVehicleRoots(root => this.vehicleMotion.after(root));
      this.physicsAccum = Math.max(0, this.physicsAccum - FIXED_DT);
    }

    // Update particles
    for (let i = 0; i < this.particles.length; i++) {
      const p = this.particles[i];
      if (p.life < p.maxLife && p.mesh.visible) {
        p.life += simDt;
        const frac = p.life / p.maxLife;
        p.mesh.position.x += p.vx * simDt;
        p.mesh.position.y += p.vy * simDt;
        p.mesh.position.z += p.vz * simDt;
        p.mesh.scale.setScalar(0.6 + frac * 1.55);
        p.mesh.quaternion.copy(this.camera.quaternion);
        (p.mesh.material as THREE.MeshBasicMaterial).opacity = (1 - frac) * 0.26;
        if (p.life >= p.maxLife) p.mesh.visible = false;
      }
    }

    if (this.outcomeBannerTimer > 0) {
      this.outcomeBannerTimer -= dt;
      if (this.outcomeBannerTimer <= 0 && !this.policeActive) {
        this.policeStatus = 'none';
      }
    }

    // Check Gas Station external pit-stop markers for repairs & nitro recharge
    const gasLandmarks = LANDMARKS.filter((l) => l.kind === 'gas');
    for (const gl of gasLandmarks) {
      const d = Math.hypot(this.px - gl.pos.x, this.pz - gl.pos.z);
      if (d < 11.5) {
        const needsRepair = this.playerHp < 100;
        const needsNitro = this.nitro < 100;
        if (needsRepair || needsNitro) {
          this.playerHp = Math.min(100, this.playerHp + 65 * dt);
          this.nitro = Math.min(100, this.nitro + 80 * dt);
          this.gasNotice = `⛽ ${gl.name} — Reparando Veículo & Recarregando Nitro!`;
          this.gasNoticeTimer = 2.2;
          if (Math.random() < 0.45) {
            this.spawnParticle(
              this.px + (Math.random() - 0.5) * 2.2,
              this.pGroundY + 0.3 + Math.random() * 0.9,
              this.pz + (Math.random() - 0.5) * 2.2,
              (Math.random() - 0.5) * 1.5,
              2.0,
              (Math.random() - 0.5) * 1.5,
              0x10b981
            );
          }
          this.gasSoundTimer -= dt;
          if (this.gasSoundTimer <= 0) {
            this.gasSoundTimer = 0.55;
            this.audio.playGarageWrench();
          }
        }
        break;
      }
    }

    // Check uncollected Panoramic Photo Spot Checkpoints in freeroam
    if (this.mode === 'freeroam' && !this.venueCutscene && !this.playerDestroyed) {
      for (const b of this.photoSpotBeacons) {
        if (this.collectedPhotoIds.has(b.spot.id)) continue;
        const d = Math.hypot(this.px - b.spot.pos.x, this.pz - b.spot.pos.z);
        if (d < 13.5) {
          this.collectedPhotoIds.add(b.spot.id);
          b.ringMat.color.setHex(0x10b981);
          b.ringMat.opacity = 0.32;
          b.diamond.visible = false;
          b.beam.visible = false;
          const dataUrl = this.capturePhotoSpot(b.spot.id);
          if (dataUrl) {
            this.playUiSfx();
            this.gasNotice = `📸 Foto panorâmica capturada: ${b.spot.name}`;
            this.gasNoticeTimer = 3.6;
            this.callbacks.onPhotoSpotCaptured?.(b.spot.id, dataUrl, true);
          }
          break;
        }
      }

      // Check Random Open-World Collectibles in freeroam
      for (let i = this.collectibles.length - 1; i >= 0; i--) {
        const c = this.collectibles[i];
        const d = Math.hypot(this.px - c.item.x, this.pz - c.item.z);
        if (d < 8.5) {
          this.world.worldGroup.remove(c.group);
          this.collectibles.splice(i, 1);
          if (c.item.kind === 'vehicle' && c.item.vehicleName) {
            this.gasNotice = `🔑 Veículopédia: ${c.item.vehicleName} liberado! (+R$ ${c.item.reward.toLocaleString('pt-BR')})`;
            // Remove unlocked vehicle from local pool immediately
            this.lockedVehiclePool = this.lockedVehiclePool.filter((v) => v.id !== c.item.vehicleId);
          } else {
            this.gasNotice = `${c.item.kind === 'crate' ? '💎' : '💰'} ${c.item.label}! +R$ ${c.item.reward.toLocaleString('pt-BR')}`;
          }
          this.gasNoticeTimer = 3.8;
          this.playUiSfx();
          this.callbacks.onCollectibleFound?.(c.item);
          // Respawn a fresh hidden collectible somewhere else on the map
          this.addOneRandomCollectible(c.item.kind === 'vehicle' ? 'vehicle' : undefined);
          break;
        }
      }
    }

    if (this.playerDamageCooldown > 0) this.playerDamageCooldown -= dt;
    if (this.gasNoticeTimer > 0) {
      this.gasNoticeTimer -= dt;
      if (this.gasNoticeTimer <= 0) this.gasNotice = null;
    }

    // Engine hood radiator steam & dark smoke particles when vehicle is damaged
    if (this.playerHp < 65 && !this.playerDestroyed && Math.random() < (this.playerHp < 25 ? 0.75 : 0.35)) {
      const fwdX = Math.sin(this.pHeading);
      const fwdZ = Math.cos(this.pHeading);
      const hoodX = this.px + fwdX * 1.5 + (Math.random() - 0.5) * 0.45;
      const hoodZ = this.pz + fwdZ * 1.5 + (Math.random() - 0.5) * 0.45;
      const col = this.playerHp < 25 ? (Math.random() < 0.28 ? 0xf97316 : 0x1e293b) : 0xd1d5db;
      this.spawnParticle(
        hoodX,
        this.pGroundY + 0.68,
        hoodZ,
        (Math.random() - 0.5) * 0.9,
        1.3 + Math.random() * 1.4,
        (Math.random() - 0.5) * 0.9,
        col
      );
    }

    if (!inCrash && !inTakedown && !this.playerDestroyed && this.crashTimer <= 0 && this.takedownTimer <= 0) {
      this.forFixedVehicleRoots(root => this.vehicleMotion.apply(root, this.physicsAccum / FIXED_DT));
    }

    // Tail ribbons follow the two actual lamp anchors, including the enlarged GLBs.
    if (!inCrash && !inTakedown && !this.playerDestroyed) {
      this.rearLightEffects.update(
        this.playerRig, this.playerBrakeLampsActive, this.isDrifting,
        Math.abs(this.pSpeed) * 3.6, this.currentHeadlightFactor, dt
      );
    } else {
      this.rearLightEffects.reset();
    }

    // Texel-snapped directional shadow camera eliminates shadow crawling/shimmer!
    this.updateSunShadowAnchor();

    // Update fluid chase camera (or dramatic slow-mo explosion orbit!)
    this.updateCamera(dt, stats);

    // Update HUD (10 Hz on mobile, ~12.5 Hz on desktop)
    this.hudAccum += dt;
    const hudInterval = this.isMobileDevice ? 0.1 : 0.08;
    if (this.hudAccum >= hudInterval) {
      this.hudAccum = 0;
      this.emitHudSnapshot(stats);
    }
  }

  private stepCutscene(dt: number): void {
    const chapters = INTRO_CUTSCENE_CHAPTERS;
    const ch = chapters[this.cutsceneSceneIdx];
    if (!ch) return;

    this.cutsceneElapsed += dt;
    if (this.cutsceneElapsed >= ch.duration) {
      if (this.cutsceneSceneIdx < chapters.length - 1) {
        this.cutsceneSceneIdx++;
        this.cutsceneElapsed = 0;
        this.cutsceneHudAccum = 0;
        this.callbacks.onCutsceneUpdate?.(this.cutsceneSceneIdx, 0, false);
        return;
      }
      this.stopCutscene();
      this.callbacks.onCutsceneUpdate?.(this.cutsceneSceneIdx, 1, true);
      return;
    }

    const t = THREE.MathUtils.clamp(this.cutsceneElapsed / ch.duration, 0, 1);
    const smooth = t * t * (3 - 2 * t);
    const glide = t * 0.65 + smooth * 0.35;

    this.ensureCutsceneCars();

    // Update particles during cutscene (rally dust)
    for (let i = 0; i < this.particles.length; i++) {
      const p = this.particles[i];
      if (p.life < p.maxLife && p.mesh.visible) {
        p.life += dt;
        const frac = p.life / p.maxLife;
        p.mesh.position.x += p.vx * dt;
        p.mesh.position.y += p.vy * dt;
        p.mesh.position.z += p.vz * dt;
        p.mesh.scale.setScalar(0.6 + frac * 1.55);
        p.mesh.quaternion.copy(this.camera.quaternion);
        (p.mesh.material as THREE.MeshBasicMaterial).opacity = (1 - frac) * 0.26;
        if (p.life >= p.maxLife) p.mesh.visible = false;
      }
    }

    if (ch.mode === 'street-race') {
      // 3 street racers blasting East down Av. Beira-Mar
      const leadOffsets = [0, -9, -18];
      const laneZs = [551.5, 555.0, 558.5];
      this.cutsceneCars.forEach((item, idx) => {
        item.rig.root.visible = true;
        const x = 40 + t * 320 + (leadOffsets[idx] ?? 0) + Math.sin(this.simTime * 2.1 + idx) * 2.5;
        const z = laneZs[idx] ?? 555;
        const y = getTerrainHeightAt(x, z) + 0.16;
        item.rig.root.position.set(x, y, z);
        item.rig.root.rotation.y = Math.PI * 0.5;
        item.rig.wheelSpin.forEach((w) => {
          w.rotation.x += 28 * dt;
        });
        if (item.rig.nitroFlames) {
          const boost = idx !== 1 || t > 0.35;
          const flicker = 0.8 + Math.sin(this.simTime * 50 + idx) * 0.25;
          item.rig.nitroFlames.forEach((fl) => {
            fl.visible = boost;
            if (boost) fl.scale.set(flicker, flicker, 0.9 + flicker * 0.5);
          });
        }
      });
    } else if (ch.mode === 'drag') {
      // 2 drag cars launching side-by-side along the diagonal airport runway (-550, 703) -> (-135, 827)
      const startX = -550;
      const startZ = 703;
      const endX = -135;
      const endZ = 827;
      const dragHeading = Math.atan2(endX - startX, endZ - startZ);
      const fwdX = Math.sin(dragHeading);
      const fwdZ = Math.cos(dragHeading);
      const rightX = Math.cos(dragHeading);
      const rightZ = -Math.sin(dragHeading);
      const accelT = t * 0.45 + t * t * 0.55;
      const midDist = 20 + accelT * 340;

      this.cutsceneCars.forEach((item, idx) => {
        if (idx >= 2) {
          item.rig.root.visible = false;
          return;
        }
        item.rig.root.visible = true;
        const lat = idx === 0 ? -3.4 : 3.4;
        const lead = idx === 0 ? accelT * 4.5 : -accelT * 1.5;
        const x = startX + fwdX * (midDist + lead) + rightX * lat;
        const z = startZ + fwdZ * (midDist + lead) + rightZ * lat;
        const y = getTerrainHeightAt(x, z) + 0.16;
        item.rig.root.position.set(x, y, z);
        item.rig.root.rotation.y = dragHeading;
        item.rig.wheelSpin.forEach((w) => {
          w.rotation.x += (16 + t * 34) * dt;
        });
        if (item.rig.nitroFlames) {
          const boost = t > 0.22;
          const flicker = 0.85 + Math.sin(this.simTime * 58 + idx) * 0.25;
          item.rig.nitroFlames.forEach((fl) => {
            fl.visible = boost;
            if (boost) fl.scale.set(flicker, flicker, 1.0 + flicker * 0.55);
          });
        }
      });

      // Signature 2D Top-Down Drag Camera tracking the side-by-side launch
      const midX = startX + fwdX * (midDist + 6);
      const midZ = startZ + fwdZ * (midDist + 6);
      const height = 38 + smooth * 14;
      this.camera.up.set(fwdX, 0, fwdZ);
      this.camera.position.set(midX, height, midZ);
      _lookAtPos.set(midX + fwdX * 4, 0.5, midZ + fwdZ * 4);
      this.camera.lookAt(_lookAtPos);
      const nextFov = THREE.MathUtils.lerp(ch.fovStart, ch.fovEnd, smooth);
      if (Math.abs(nextFov - this.camera.fov) > 0.01) {
        this.camera.fov = nextFov;
        this.camera.updateProjectionMatrix();
      }
      this.updateSunShadowAnchor(midX, midZ);
      const dragAmb = this.computeAmbientContext(midX, midZ, 'runway');
      this.audio.update(dt, 0.1, 0, 0, 0, false, 'runway', false, 999, false, dragAmb, true);
      this.cutsceneHudAccum += dt;
      if (this.cutsceneHudAccum >= 0.05) {
        this.cutsceneHudAccum = 0;
        this.callbacks.onCutsceneUpdate?.(this.cutsceneSceneIdx, t, false);
      }
      return;
    } else if (ch.mode === 'rally') {
      // 2 rally cars sliding down Serra Oeste dirt trail (-1305,-355) -> (-1140,-405) -> (-985,-490)
      const trailPts = [
        { x: -1330, z: -348 },
        { x: -1220, z: -380 },
        { x: -1120, z: -415 },
        { x: -1025, z: -468 },
      ];
      const sampleTrail = (u: number) => {
        const clamped = THREE.MathUtils.clamp(u, 0, 0.999);
        const scaled = clamped * (trailPts.length - 1);
        const i = Math.floor(scaled);
        const frac = scaled - i;
        const a = trailPts[i];
        const b = trailPts[Math.min(trailPts.length - 1, i + 1)];
        const x = THREE.MathUtils.lerp(a.x, b.x, frac);
        const z = THREE.MathUtils.lerp(a.z, b.z, frac);
        const ang = Math.atan2(b.x - a.x, b.z - a.z);
        return { x, z, ang };
      };

      this.cutsceneDustAccum += dt;
      const emitDust = this.cutsceneDustAccum >= 0.07;
      if (emitDust) this.cutsceneDustAccum = 0;

      this.cutsceneCars.forEach((item, idx) => {
        if (idx >= 2) {
          item.rig.root.visible = false;
          return;
        }
        item.rig.root.visible = true;
        const u = Math.max(0, t * 0.92 - idx * 0.14);
        const pose = sampleTrail(u);
        const y = getTerrainHeightAt(pose.x, pose.z) + 0.16;
        const driftYaw = Math.sin(u * Math.PI * 2.5 + idx) * 0.16;
        item.rig.root.position.set(pose.x, y, pose.z);
        item.rig.root.rotation.y = pose.ang + driftYaw;
        item.rig.wheelSpin.forEach((w) => {
          w.rotation.x += 22 * dt;
        });
        if (item.rig.nitroFlames) {
          item.rig.nitroFlames.forEach((fl) => {
            fl.visible = false;
          });
        }
        if (emitDust) {
          this.spawnParticle(
            pose.x - Math.sin(pose.ang) * 1.9,
            y + 0.25,
            pose.z - Math.cos(pose.ang) * 1.9,
            (Math.random() - 0.5) * 1.6,
            0.9 + Math.random() * 0.7,
            (Math.random() - 0.5) * 1.6,
            0xb48a5a
          );
        }
      });
    } else {
      this.cutsceneCars.forEach((item) => {
        item.rig.root.visible = false;
      });
    }

    // Standard sweeping cinematic camera
    const cx = THREE.MathUtils.lerp(ch.camStart[0], ch.camEnd[0], glide);
    const cz = THREE.MathUtils.lerp(ch.camStart[2], ch.camEnd[2], glide);
    const camGround = ch.terrainRelative ? getTerrainHeightAt(cx, cz) : 0;
    const cy = THREE.MathUtils.lerp(ch.camStart[1], ch.camEnd[1], glide) + camGround;

    const lx = THREE.MathUtils.lerp(ch.lookStart[0], ch.lookEnd[0], glide);
    const lz = THREE.MathUtils.lerp(ch.lookStart[2], ch.lookEnd[2], glide);
    const lookGround = ch.terrainRelative ? getTerrainHeightAt(lx, lz) : 0;
    const ly = THREE.MathUtils.lerp(ch.lookStart[1], ch.lookEnd[1], glide) + lookGround;

    this.camera.up.set(0, 1, 0);
    this.camera.position.set(cx, cy, cz);
    _lookAtPos.set(lx, ly, lz);
    this.camera.lookAt(_lookAtPos);
    const nextFov = THREE.MathUtils.lerp(ch.fovStart, ch.fovEnd, smooth);
    if (Math.abs(nextFov - this.camera.fov) > 0.01) {
      this.camera.fov = nextFov;
      this.camera.updateProjectionMatrix();
    }

    this.updateSunShadowAnchor(lx, lz);
    const cutAmb = this.computeAmbientContext(lx, lz, getSurfaceAt(lx, lz));
    this.audio.update(dt, 0.1, 0, 0, 0, false, 'asphalt', false, 999, false, cutAmb, true);

    this.cutsceneHudAccum += dt;
    if (this.cutsceneHudAccum >= 0.05) {
      this.cutsceneHudAccum = 0;
      this.callbacks.onCutsceneUpdate?.(this.cutsceneSceneIdx, t, false);
    }
  }

  private updateSunShadowAnchor(anchorX = this.px, anchorZ = this.pz): void {
    const mapSize = this.sunLight.shadow.mapSize.width || 1024;
    const frustumWidth = (this.sunLight.shadow.camera.right - this.sunLight.shadow.camera.left) || 176;
    const texelSize = frustumWidth / mapSize;
    const snapX = Math.round(anchorX / texelSize) * texelSize;
    const snapZ = Math.round(anchorZ / texelSize) * texelSize;
    this.sunLight.target.position.set(snapX, 0, snapZ);
    const sp = this.atmState.sunPos;
    this.sunLight.position.set(snapX + sp.x * 0.72, Math.max(22, sp.y * 0.88), snapZ + sp.z * 0.72);
  }

  private stepPlayerPhysics(dt: number, stats: ReturnType<typeof computeEffectiveStats>): void {
    const canDrive = !(this.mode === 'race' && (this.raceIntroTimer > 0 || this.raceCountdown > 0.25));

    const throttleInput = canDrive && (this.keys.has('KeyW') || this.keys.has('ArrowUp') || this.touchControls.throttle) ? 1 : 0;
    const brakeInput = canDrive && (this.keys.has('KeyS') || this.keys.has('ArrowDown') || this.touchControls.brake) ? 1 : 0;
    const leftInput = this.keys.has('KeyA') || this.keys.has('ArrowLeft') || this.touchControls.left ? 1 : 0;
    const rightInput = this.keys.has('KeyD') || this.keys.has('ArrowRight') || this.touchControls.right ? 1 : 0;
    const handbrake = canDrive && (this.keys.has('Space') || this.touchControls.drift);
    const nitroKey = canDrive && (this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') || this.keys.has('KeyN') || this.touchControls.nitro);

    const surface = getSurfaceAt(this.px, this.pz);
    const surfaceGrip =
      surface === 'racetrack'
        ? 1.08
        : surface === 'highway' || surface === 'runway'
        ? 1.0
        : surface === 'asphalt'
        ? 0.96
        : surface === 'cobble'
        ? 0.84
        : surface === 'dirt'
        ? 0.75
        : 0.62;
    const offroadDrag = surface === 'grass' || surface === 'sand' ? 2.4 : surface === 'dirt' ? 0.85 : 0;

    // Physics parameters derived directly from MatrizCarrosCostaAramar & ListaVeiculos!
    const topSpeedKmh = getVehicleTopSpeedKmh(this.playerSpec, stats.vel);
    const topSpeedMs = topSpeedKmh / 3.6;
    const accelRate = getVehicleAccelRate(this.playerSpec, stats.ace);
    const brakeRate = 18 + stats.fre * 0.28;
    const maxSteerAngle = 0.56 + (stats.ctr - 50) * 0.004;
    const steerResponsiveness = 4.6 + (stats.ctr / 100) * 3.8;
    const lateralGripBase = (4.8 + (stats.ade / 100) * 5.6) * surfaceGrip;

    // Nitro boost: punchy thrust + modest +12% temporary top speed ceiling (never 800 km/h!)
    this.isBoosting = nitroKey && this.nitro > 2 && throttleInput > 0;
    const speedBoostMult = this.isBoosting ? 1.12 : 1.0;
    const accelBoostMult = this.isBoosting ? 1.42 : 1.0;
    if (this.isBoosting) {
      this.nitro = Math.max(0, this.nitro - dt * 28);
    } else if (this.isDrifting) {
      this.nitro = Math.min(100, this.nitro + dt * 16);
    } else {
      this.nitro = Math.min(100, this.nitro + dt * 3.5);
    }

    // Progressive speed-sensitive steering + snappier center return for fluid handling
    const kbSteer = (this.keys.has('KeyA') || this.keys.has('ArrowLeft') ? 1 : 0) - (this.keys.has('KeyD') || this.keys.has('ArrowRight') ? 1 : 0);
    const touchDigitalSteer = (this.touchControls.left ? 1 : 0) - (this.touchControls.right ? 1 : 0);
    const steeringInput = kbSteer !== 0 ? kbSteer : this.touchSteerAxis !== null ? this.touchSteerAxis : touchDigitalSteer;
    const targetSteer = steeringInput * maxSteerAngle;
    const effSteerResp = steeringInput === 0 ? steerResponsiveness * 1.45 : steerResponsiveness * 1.15;
    this.pSteer = THREE.MathUtils.damp(this.pSteer, targetSteer, effSteerResp, dt);

    // Local forward & right basis vectors
    const fwdX = Math.sin(this.pHeading);
    const fwdZ = Math.cos(this.pHeading);
    const rightX = Math.cos(this.pHeading);
    const rightZ = -Math.sin(this.pHeading);

    let vForward = this.pvx * fwdX + this.pvz * fwdZ;
    let vLateral = this.pvx * rightX + this.pvz * rightZ;

    // Effective top speed (surface grip/drag reduces top speed off-road, on dirt & on cobble)
    const surfaceSpeedCap =
      surface === 'grass' ? 0.72 : surface === 'sand' ? 0.65 : surface === 'dirt' ? 0.86 : surface === 'cobble' ? 0.9 : 1.0;
    const targetTop = topSpeedMs * speedBoostMult * surfaceSpeedCap;

    // Auto-Drift Assist: when holding DRIFT (without manual reverse/full-stop brake),
    // the car automatically brakes down into corners and accelerates smoothly through the slide
    // so the player only needs to steer!
    const absSteer = Math.abs(steeringInput);
    const driftAutoActive = handbrake && brakeInput === 0 && vForward >= -0.5;
    let driftAutoBraking = false;
    if (driftAutoActive) {
      const sweetRatio = THREE.MathUtils.lerp(0.76, 0.56, Math.min(1, absSteer));
      const driftTargetSpeed = Math.max(Math.min(targetTop * 0.85, 22), targetTop * sweetRatio);
      if (vForward > driftTargetSpeed + 1.8) {
        // Auto-brake entering the curve to settle the nose cleanly into the apex
        const trimBrake = Math.min(brakeRate * 0.68, 12 + (vForward - driftTargetSpeed) * 1.45);
        vForward -= trimBrake * dt;
        driftAutoBraking = true;
      } else if (vForward < driftTargetSpeed) {
        // Auto-throttle sustaining the power-slide right around the bend and out of the corner
        const gapFrac = THREE.MathUtils.clamp((driftTargetSpeed - vForward) / Math.max(8, driftTargetSpeed), 0.28, 1.0);
        const driftDrive = accelRate * (0.62 + gapFrac * 0.42);
        vForward = Math.min(driftTargetSpeed, vForward + driftDrive * dt);
      } else {
        // Hold steady momentum inside the sweet spot
        vForward = THREE.MathUtils.damp(vForward, driftTargetSpeed, 3.4, dt);
      }
    }

    // Throttle / Brake / Reverse with real torque drop-off, quadratic drag & RPM limiter
    if (!driftAutoActive && throttleInput > 0) {
      if (vForward < targetTop) {
        const speedFrac = Math.max(0, vForward / Math.max(1, targetTop));
        // Strong low-gear pull tapering smoothly to 0 at redline top speed
        const torqueFactor = Math.max(0, 1 - Math.pow(speedFrac, 1.55));
        vForward += accelRate * accelBoostMult * (0.08 + torqueFactor * 0.92) * dt;
        // Never overshoot ceiling under throttle
        if (vForward > targetTop) vForward = targetTop;
      } else {
        // Gentle aerodynamic/engine-braking deceleration when coming down from nitro or off-road entry
        vForward = THREE.MathUtils.damp(vForward, targetTop, 3.2, dt);
      }
    }

    if (brakeInput > 0) {
      if (vForward > 1.5) {
        vForward -= brakeRate * dt;
      } else {
        vForward -= accelRate * 0.45 * dt;
        vForward = Math.max(-12, vForward);
      }
    }

    // Smooth coasting & quadratic aerodynamic drag when releasing throttle
    if (!driftAutoActive && throttleInput === 0 && brakeInput === 0) {
      const aeroDecel = (vForward * vForward) / (Math.max(25, topSpeedMs) * 18);
      const coastDecel = (2.1 + aeroDecel + offroadDrag * 1.6) * dt;
      if (Math.abs(vForward) <= coastDecel * 1.8) {
        vForward *= Math.max(0, 1 - dt * 3.8);
      } else {
        vForward -= Math.sign(vForward) * coastDecel;
      }
    } else if (offroadDrag > 0 && vForward > targetTop * 0.95) {
      vForward = THREE.MathUtils.damp(vForward, targetTop, 2.8, dt);
    }

    // Hard safety clamp preventing any physics impulse/collision from exceeding realistic bounds
    const absoluteMaxMs = topSpeedMs * 1.15;
    if (vForward > absoluteMaxMs) vForward = absoluteMaxMs;

    // Smooth speed-sensitive yaw with progressive drift counter-steer assist
    const speedFactor = THREE.MathUtils.clamp(Math.abs(vForward) / 8, 0, 1);
    const speedNorm = THREE.MathUtils.clamp(Math.abs(vForward) / Math.max(25, topSpeedMs), 0, 1);
    const highSpeedStability = 1 - speedNorm * (driftAutoActive ? 0.2 : 0.34);
    const turnDir = vForward >= -0.2 ? 1 : -1;
    const slipAssist = driftAutoActive ? THREE.MathUtils.clamp(-vLateral * 0.06, -0.45, 0.45) : 0;
    const yawGain = driftAutoActive ? 3.45 : 2.22;
    const yawRate = (this.pSteer * yawGain + slipAssist) * speedFactor * highSpeedStability * turnDir;
    this.pHeading = wrapAngle(this.pHeading + yawRate * dt);

    // Lateral friction (drift carves a juicy, controlled power-slide arc without spinning out!)
    const effGrip = driftAutoActive ? lateralGripBase * 0.24 : lateralGripBase * (1 + speedNorm * 0.12);
    vLateral *= Math.max(0, 1 - effGrip * dt);
    if (driftAutoActive) {
      // Gently kick the rear out into a natural curve-hugging drift angle proportional to steer
      const targetSlide = -steeringInput * Math.min(18, Math.abs(vForward) * 0.42);
      vLateral = THREE.MathUtils.damp(vLateral, targetSlide, 4.2, dt);
      const maxSlip = Math.max(6, Math.abs(vForward) * 0.62);
      vLateral = THREE.MathUtils.clamp(vLateral, -maxSlip, maxSlip);
    }

    // Recompute world velocity from new heading
    const nFwdX = Math.sin(this.pHeading);
    const nFwdZ = Math.cos(this.pHeading);
    const nRightX = Math.cos(this.pHeading);
    const nRightZ = -Math.sin(this.pHeading);

    this.pvx = nFwdX * vForward + nRightX * vLateral;
    this.pvz = nFwdZ * vForward + nRightZ * vLateral;
    this.pSpeed = vForward;

    // Move player
    const prevX = this.px;
    const prevZ = this.pz;
    this.px += this.pvx * dt;
    this.pz += this.pvz * dt;

    // Keep within outer ocean/map bounds (wide enough to drive around every western/northern rural farm)
    this.px = THREE.MathUtils.clamp(this.px, -1720, 1580);
    this.pz = THREE.MathUtils.clamp(this.pz, -1180, 1140);

    // Soft water guard when off bridges
    const surfAfter = getSurfaceAt(this.px, this.pz);
    const onRoad =
      surfAfter === 'highway' ||
      surfAfter === 'asphalt' ||
      surfAfter === 'cobble' ||
      surfAfter === 'runway' ||
      surfAfter === 'racetrack' ||
      surfAfter === 'dirt';
    if (!onRoad && isWaterAt(this.px, this.pz)) {
      this.px = prevX;
      this.pz = prevZ;
      this.pvx *= -0.3;
      this.pvz *= -0.3;
      this.pSpeed *= -0.3;
      this.camShake = Math.max(this.camShake, 0.2);
    }

    // Exact oriented-box (OBB) building/structure collisions with tangential wall-sliding
    const pHalfW = Math.max(0.55, this.playerRig.halfWidth - 0.05);
    const pHalfL = Math.max(1.2, this.playerRig.halfLength - 0.07);
    const pCos = Math.cos(this.pHeading);
    const pSin = Math.sin(this.pHeading);
    const pBroadR = Math.hypot(pHalfW, pHalfL) + 0.25;
    const gx0 = Math.floor((this.px - pBroadR) / COLLIDER_CELL);
    const gx1 = Math.floor((this.px + pBroadR) / COLLIDER_CELL);
    const gz0 = Math.floor((this.pz - pBroadR) / COLLIDER_CELL);
    const gz1 = Math.floor((this.pz + pBroadR) / COLLIDER_CELL);
    let maxWallImpact = 0;
    for (let gx = gx0; gx <= gx1; gx++) {
      for (let gz = gz0; gz <= gz1; gz++) {
        const bucket = this.colliderGrid.get(`${gx},${gz}`);
        if (!bucket) continue;
        for (let b = 0; b < bucket.length; b++) {
          const c = this.world.colliders[bucket[b]];
          if (
            this.px + pBroadR < c.minX ||
            this.px - pBroadR > c.maxX ||
            this.pz + pBroadR < c.minZ ||
            this.pz - pBroadR > c.maxZ
          ) {
            continue;
          }
          if (testCarVsStatic(this.px, this.pz, pHalfW, pHalfL, pCos, pSin, c, _obbHit)) {
            const nx = _obbHit.nx;
            const nz = _obbHit.nz;
            const push = _obbHit.overlap + 0.005;
            this.px += nx * push;
            this.pz += nz * push;

            // Remove only velocity going INTO the wall so grazing slides cleanly without invisible snags
            const vn = this.pvx * nx + this.pvz * nz;
            if (vn < 0) {
              const normalImpact = -vn;
              const bounce = normalImpact > 10 ? 0.24 : 0.02;
              this.pvx -= (1 + bounce) * vn * nx;
              this.pvz -= (1 + bounce) * vn * nz;
              // Gently dampen tangential speed on solid contact (keeps wall scrapes smooth)
              const scrapeDamp = normalImpact > 9 ? 0.84 : 0.96;
              this.pvx *= scrapeDamp;
              this.pvz *= scrapeDamp;
              this.pSpeed = this.pvx * pSin + this.pvz * pCos;
              if (normalImpact > maxWallImpact) maxWallImpact = normalImpact;
            }
          }
        }
      }
    }
    if (maxWallImpact > 0) {
      const impact = maxWallImpact / 28;
      if (impact > 0.16) {
        this.audio.playImpact(Math.min(1, impact));
        this.camShake = Math.max(this.camShake, Math.min(0.58, impact * 0.48));
      }
      if (maxWallImpact >= 8.0) {
        this.damagePlayer(Math.min(55, maxWallImpact * 1.35), 'Colisão em Estrutura');
      }
      if (maxWallImpact >= 24) {
        this.triggerCrashCutscene('player', this.px, this.pz, 'Colisão de Alto Impacto');
      }
    }

    // Car-to-traffic bumps (exact OBB contact!), reactive horns & passing Doppler whoosh
    const scrRightX = -Math.cos(this.pHeading);
    const scrRightZ = Math.sin(this.pHeading);
    for (let i = 0; i < this.traffic.length; i++) {
      const tr = this.traffic[i];
      if (this.mode === 'race' && this.isOnActiveRaceTrack(tr.x, tr.z)) continue;
      const dx = this.px - tr.x;
      const dz = this.pz - tr.z;
      if (dx > 12 || dx < -12 || dz > 12 || dz < -12) continue;
      const dist = Math.hypot(dx, dz);
      const pan = dist > 0.05 ? THREE.MathUtils.clamp(((-dx * scrRightX) + (-dz * scrRightZ)) / dist, -0.95, 0.95) : 0;
      if (testCarCarOBB(this.px, this.pz, this.pHeading, this.playerRig, tr.x, tr.z, tr.heading, tr.rig, _obbHit)) {
        const nx = _obbHit.nx;
        const nz = _obbHit.nz;
        const ov = _obbHit.overlap + 0.01;
        const tvx = Math.sin(tr.heading) * tr.speed;
        const tvz = Math.cos(tr.heading) * tr.speed;
        const relVx = this.pvx - tvx;
        const relVz = this.pvz - tvz;
        const relImpact = Math.hypot(relVx, relVz);
        const relNormal = Math.max(0, -(relVx * nx + relVz * nz));

        this.px += nx * ov * 0.58;
        this.pz += nz * ov * 0.58;
        if (relNormal > 0) {
          this.pvx += nx * Math.min(8.5, relNormal * 0.42 + 1.2);
          this.pvz += nz * Math.min(8.5, relNormal * 0.42 + 1.2);
          this.pSpeed = this.pvx * pSin + this.pvz * pCos;
        }

        // Physically shove and stop NPC vehicle when hit
        tr.x -= nx * ov * 0.65;
        tr.z -= nz * ov * 0.65;
        tr.speed = 0;
        tr.bodyRoll += (Math.random() - 0.5) * 0.25;
        tr.isBraking = true;

        this.camShake = Math.max(this.camShake, Math.min(0.45, 0.14 + relNormal * 0.015));
        this.audio.playImpact(Math.min(1, Math.max(0.32, relImpact / 30)));
        this.audio.playReactiveTrafficHorn(0.9, pan);
        if (relImpact >= 6.5) {
          this.damagePlayer(Math.min(50, relImpact * 1.25), 'Batida no Trânsito');
        }
        if (relImpact >= 25.5 && relNormal >= 14) {
          this.triggerCrashCutscene('player', this.px, this.pz, 'Batida no Trânsito');
        }
      } else if (dist < 11.5) {
        const rel = Math.hypot(this.pvx - Math.sin(tr.heading) * tr.speed, this.pvz - Math.cos(tr.heading) * tr.speed);
        if (rel > 10.5) {
          this.audio.playTrafficWhoosh(Math.min(1, rel / 38), pan);
        }
        if (dist < 7.2 && rel > 3.5 && Math.random() < 0.03) {
          this.audio.playReactiveTrafficHorn(0.75, pan);
        }
      }
    }

    // Drift detection, tire smoke & persistent road skid marks
    const driftAmount = Math.abs(vLateral) / Math.max(6, Math.abs(vForward));
    this.isDrifting = (handbrake || driftAmount > 0.24) && Math.abs(vForward) > 8;
    const onPavedRoad = onRoad && surfAfter !== 'dirt';
    const hardBraking = brakeInput > 0 && vForward > 14 && onPavedRoad;
    this.skidTimer += dt;
    if ((this.isDrifting || hardBraking) && onPavedRoad && this.skidTimer >= 0.045) {
      this.skidTimer = 0;
      const rearX = this.px - nFwdX * 1.32;
      const rearZ = this.pz - nFwdZ * 1.32;
      this.emitSkidMark(rearX + nRightX * 0.72, this.pGroundY, rearZ + nRightZ * 0.72, this.pHeading);
      this.emitSkidMark(rearX - nRightX * 0.72, this.pGroundY, rearZ - nRightZ * 0.72, this.pHeading);
    }
    if (this.isDrifting && Math.random() < 0.7) {
      const rearX = this.px - nFwdX * 1.45;
      const rearZ = this.pz - nFwdZ * 1.45;
      const smokeCol = surfAfter === 'dirt' ? 0xa6734e : surfAfter === 'sand' ? 0xd6bf92 : 0xe2e8f0;
      this.spawnParticle(rearX + nRightX * 0.75, this.pGroundY + 0.12, rearZ + nRightZ * 0.75, (Math.random() - 0.5) * 1.5, 1.3, (Math.random() - 0.5) * 1.5, smokeCol);
      this.spawnParticle(rearX - nRightX * 0.75, this.pGroundY + 0.12, rearZ - nRightZ * 0.75, (Math.random() - 0.5) * 1.5, 1.3, (Math.random() - 0.5) * 1.5, smokeCol);
    } else if ((surfAfter === 'dirt' || surfAfter === 'sand') && Math.abs(vForward) > 6.5 && Math.random() < 0.45) {
      const rearX = this.px - nFwdX * 1.45;
      const rearZ = this.pz - nFwdZ * 1.45;
      const dustCol = surfAfter === 'dirt' ? 0x9e6a45 : 0xd6bf92;
      this.spawnParticle(rearX + nRightX * 0.72, this.pGroundY + 0.1, rearZ + nRightZ * 0.72, (Math.random() - 0.5) * 1.1, 0.9, (Math.random() - 0.5) * 1.1, dustCol);
      this.spawnParticle(rearX - nRightX * 0.72, this.pGroundY + 0.1, rearZ - nRightZ * 0.72, (Math.random() - 0.5) * 1.1, 0.9, (Math.random() - 0.5) * 1.1, dustCol);
    }

    // Nitro exhaust spark/flame trail
    if (this.isBoosting && Math.random() < 0.85) {
      const exhX = this.px - nFwdX * 2.05;
      const exhZ = this.pz - nFwdZ * 2.05;
      this.spawnParticle(exhX, this.pGroundY + 0.24, exhZ, -nFwdX * 4, 0.4, -nFwdZ * 4, 0x38bdf8);
    }

    // Weight transfer body tilt (pitch on accel/brake, roll on cornering)
    const targetPitch = (brakeInput * 0.055) - (throttleInput * 0.032) - (this.isBoosting ? 0.025 : 0);
    const stabilityFactor = 1.15 - (stats.est / 100) * 0.48;
    const targetRoll = THREE.MathUtils.clamp(vLateral * 0.011 * stabilityFactor, -0.095, 0.095);
    this.pPitch = THREE.MathUtils.damp(this.pPitch, targetPitch, 9, dt);
    this.pRoll = THREE.MathUtils.damp(this.pRoll, targetRoll, 8, dt);

    // Smooth suspension ground follow + real parabolic ramp jump physics!
    const roadSurfaceY = surfAfter === 'highway' ? 0.24 : surfAfter === 'dirt' ? 0.115 : onRoad ? 0.17 : 0.04;
    const baseTerrainY = getTerrainHeightAt(this.px, this.pz) + roadSurfaceY;
    const rampHit = sampleRampAt(this.px, this.pz);

    if (rampHit) {
      const rampSurfaceY = Math.max(0, getTerrainHeightAt(rampHit.ramp.x, rampHit.ramp.z)) + rampHit.localY + 0.12;
      if (!this.isAirborne || rampSurfaceY >= this.pGroundY + this.pAirY - 0.5) {
        this.pGroundY = THREE.MathUtils.damp(this.pGroundY, rampSurfaceY, 26, dt);
        this.pAirY = 0;
        this.pAirVy = 0;
        this.isAirborne = false;
        this.lastRampSample = rampHit.ramp;
        // Tilt car nose up smoothly along the kicker curve
        const alignment = nFwdX * rampHit.fwdX + nFwdZ * rampHit.fwdZ;
        this.pPitch = THREE.MathUtils.damp(this.pPitch, -rampHit.slopeAngle * alignment, 16, dt);
      }
    } else if (this.lastRampSample && !this.isAirborne) {
      // Just left the ramp lip -> launch into real parabolic airtime if moving fast!
      const lr = this.lastRampSample;
      this.lastRampSample = null;
      const launchSpeed = Math.abs(this.pSpeed);
      if (launchSpeed > 13.5) {
        this.isAirborne = true;
        this.jumpAirTime = 0;
        this.jumpStartX = this.px;
        this.jumpStartZ = this.pz;
        this.activeJumpRamp = lr;
        this.pAirY = Math.max(0.15, this.pGroundY - baseTerrainY);
        this.pGroundY = baseTerrainY;
        const slopeFactor = Math.min(0.62, lr.height / Math.max(8, lr.length) * 1.48);
        this.pAirVy = Math.min(20.5, launchSpeed * slopeFactor + 2.4);
        this.audio.playNitroIgnite();
      }
    }

    if (this.isAirborne) {
      this.jumpAirTime += dt;
      this.pAirVy -= 21.5 * dt; // Arcade-tuned gravity for satisfying hang time
      this.pAirY += this.pAirVy * dt;
      this.pGroundY = THREE.MathUtils.damp(this.pGroundY, baseTerrainY, 12, dt);

      // Dynamic nose-up / nose-down attitude in mid-air
      const airPitch = THREE.MathUtils.clamp(-this.pAirVy * 0.022, -0.28, 0.28);
      this.pPitch = THREE.MathUtils.damp(this.pPitch, airPitch, 8, dt);

      if (this.pAirY <= 0) {
        // Touchdown!
        const airTime = this.jumpAirTime;
        const distMeters = Math.round(Math.hypot(this.px - this.jumpStartX, this.pz - this.jumpStartZ));
        const ramp = this.activeJumpRamp;
        this.pAirY = 0;
        this.pAirVy = 0;
        this.isAirborne = false;
        this.activeJumpRamp = null;
        this.pPitch = 0.09; // Landing suspension squat
        this.audio.playImpact(Math.min(1, 0.38 + airTime * 0.3));

        // Dust landing burst
        for (let p = 0; p < 8; p++) {
          this.spawnParticle(
            this.px + (Math.random() - 0.5) * 2.2,
            baseTerrainY + 0.2,
            this.pz + (Math.random() - 0.5) * 2.2,
            (Math.random() - 0.5) * 7,
            1.4 + Math.random() * 2.2,
            (Math.random() - 0.5) * 7,
            0xe2e8f0
          );
        }

        if (ramp && airTime >= 0.45 && distMeters >= 10) {
          const isFirst = !this.jumpedRampIds.has(ramp.id);
          const beatTarget = distMeters >= ramp.targetDist;
          if (isFirst) this.jumpedRampIds.add(ramp.id);
          const reward = isFirst
            ? ramp.reward + (beatTarget ? 800 : 0)
            : beatTarget
            ? Math.round(ramp.reward * 0.35)
            : Math.round(ramp.reward * 0.15);
          this.nitro = Math.min(100, this.nitro + (beatTarget ? 28 : 18));
          this.audio.playCash();
          this.gasNotice = `🚀 SALTO! ${distMeters} m · ${airTime.toFixed(1)}s no ar · +R$ ${reward.toLocaleString('pt-BR')}${
            beatTarget ? ' (META!)' : ''
          }`;
          this.gasNoticeTimer = 3.8;
          this.callbacks.onRampJump?.(ramp, distMeters, airTime, reward, beatTarget);
        }
      }
    } else if (!rampHit) {
      this.pGroundY = THREE.MathUtils.damp(this.pGroundY, baseTerrainY, 16, dt);
    }

    const totalCarY = this.pGroundY + this.pAirY;
    this.playerRig.root.position.set(this.px, totalCarY, this.pz);
    this.playerRig.root.rotation.y = this.pHeading;
    this.playerRig.bodyTilt.rotation.x = this.pPitch;
    this.playerRig.bodyTilt.rotation.z = this.pRoll;

    // Burnout-style Destructible Billboards collision (works in freeroam AND races!)
    const billboards = this.world.stunts.billboards;
    for (let i = 0; i < billboards.length; i++) {
      const bb = billboards[i];
      if (bb.smashed) continue;
      const dx = this.px - bb.spec.x;
      const dz = this.pz - bb.spec.z;
      if (dx * dx + dz * dz < 4.9 * 4.9 && totalCarY < getTerrainHeightAt(bb.spec.x, bb.spec.z) + 6.8) {
        bb.smashed = true;
        bb.intactPanel.visible = false;
        bb.brokenStubs.visible = true;
        this.smashedBillboardIds.add(bb.spec.id);
        this.spawnBillboardShards(bb.spec);
        this.nitro = Math.min(100, this.nitro + 28);
        this.audio.playImpact(0.95);
        this.audio.playCash();
        this.gasNotice = `💥 OUTDOOR QUEBRADO! ${bb.spec.name} · +R$ ${bb.spec.reward.toLocaleString('pt-BR')} · +Nitro`;
        this.gasNoticeTimer = 3.6;
        this.callbacks.onBillboardSmashed?.(bb.spec, bb.spec.reward);
      }
    }

    // Update flying billboard debris shards
    for (let i = this.smashShards.length - 1; i >= 0; i--) {
      const sh = this.smashShards[i];
      sh.life += dt;
      if (sh.life >= sh.maxLife) {
        this.world.worldGroup.remove(sh.mesh);
        (sh.mesh.material as THREE.Material).dispose();
        this.smashShards.splice(i, 1);
        continue;
      }
      sh.vy -= 22 * dt;
      sh.mesh.position.x += sh.vx * dt;
      sh.mesh.position.y += sh.vy * dt;
      sh.mesh.position.z += sh.vz * dt;
      sh.mesh.rotation.x += sh.rx * dt;
      sh.mesh.rotation.y += sh.ry * dt;
      const fade = 1 - Math.max(0, (sh.life - sh.maxLife * 0.55) / (sh.maxLife * 0.45));
      (sh.mesh.material as THREE.MeshStandardMaterial).opacity = fade;
    }

    // Wheel steer & roll
    this.playerRig.wheelFrontL.rotation.y = this.pSteer;
    this.playerRig.wheelFrontR.rotation.y = this.pSteer;
    this.pWheelSpin += (vForward / this.playerSpec.dimensions.wheelRadius) * dt;
    this.playerRig.wheelSpin.forEach((w) => {
      w.rotation.x = this.pWheelSpin;
    });

    // Dynamic brake light brightness & animated nitro + exhaust backfire flames
    this.playerRig.brakeLightMat.emissiveIntensity =
      this.getDynamicBrakeLightIntensity(this.playerBrakeLampsActive = brakeInput > 0 || handbrake || driftAutoBraking || this.isDrifting);
    if (this.backfireTimer > 0) this.backfireTimer = Math.max(0, this.backfireTimer - dt);
    const showFlame = this.isBoosting || this.backfireTimer > 0;
    if (this.playerRig.nitroFlames) {
      const flicker = 0.82 + Math.sin(this.simTime * 58) * 0.28;
      for (let f = 0; f < this.playerRig.nitroFlames.length; f++) {
        const fl = this.playerRig.nitroFlames[f];
        fl.visible = showFlame;
        if (showFlame) {
          const mul = this.isBoosting ? 1.0 : 0.78 + Math.random() * 0.35;
          fl.scale.set(flicker * mul, flicker * mul, (0.85 + flicker * 0.55) * mul);
        }
      }
    }
    if (this.backfireTimer > 0 && Math.random() < 0.75) {
      const exhX = this.px - nFwdX * 2.1;
      const exhZ = this.pz - nFwdZ * 2.1;
      this.spawnParticle(
        exhX,
        this.pGroundY + this.pAirY + 0.26,
        exhZ,
        -nFwdX * 6 + (Math.random() - 0.5) * 2,
        0.5 + Math.random() * 0.9,
        -nFwdZ * 6 + (Math.random() - 0.5) * 2,
        Math.random() < 0.5 ? 0xf97316 : 0xfacc15
      );
    }

    // Engine, transmission, wind, surface rumble & tire audio matched to each car's real top speed
    const speedKmh = Math.abs(this.pSpeed) * 3.6;
    const gearSpeeds = getVehicleGearSpeeds(this.playerSpec, topSpeedKmh);
    const maxGear = gearSpeeds.length - 1;
    let gear = 1;
    for (let g = 1; g < maxGear; g++) {
      if (speedKmh > gearSpeeds[g]) gear = Math.min(maxGear, g + 1);
    }
    const gMin = gearSpeeds[gear - 1];
    const gMax = gearSpeeds[gear];
    const rpmNorm = THREE.MathUtils.clamp((speedKmh - gMin) / Math.max(15, gMax - gMin), 0.14, 1.0);

    if (gear !== this.lastGear && speedKmh > 12) {
      this.audio.playGearShift(gear > this.lastGear);
      // Exhaust pop & flame burst on high-speed upshift!
      if (gear > this.lastGear && rpmNorm < 0.5 && speedKmh > 65) {
        this.backfireTimer = 0.22;
      }
    }
    this.lastGear = gear;

    if (this.isBoosting && !this.wasBoosting) {
      this.audio.playNitroIgnite();
    }
    this.wasBoosting = this.isBoosting;

    const hasTurbo = this.playerSpec.soundProfile === 'turbo4' || this.playerConfig.upgrades.turbo > 0;
    if (this.prevThrottle > 0 && throttleInput === 0 && this.prevRpmNorm > 0.68) {
      if (hasTurbo) this.audio.playTurboFlutter();
      if (speedKmh > 55) this.backfireTimer = 0.28; // Backfire pop on throttle lift-off!
    }
    this.prevThrottle = throttleInput;
    this.prevRpmNorm = rpmNorm;

    // ==================== RISK-TO-NITRO (Burnout / Midnight Club) ====================
    if (this.oncomingNoticeCooldown > 0) this.oncomingNoticeCooldown -= dt;
    if (this.driftNitroNoticeCooldown > 0) this.driftNitroNoticeCooldown -= dt;
    this.nearMissCooldowns.forEach((v, k) => {
      if (v - dt <= 0) this.nearMissCooldowns.delete(k);
      else this.nearMissCooldowns.set(k, v - dt);
    });

    // Drift refills nitro continuously
    if (this.isDrifting && Math.abs(this.pSpeed) > 10 && !this.isBoosting) {
      this.nitro = Math.min(100, this.nitro + 9.5 * dt);
      if (this.driftNitroNoticeCooldown <= 0 && !this.gasNotice) {
        this.gasNotice = '🔥 DRIFT! +Nitro';
        this.gasNoticeTimer = 1.1;
        this.driftNitroNoticeCooldown = 3.2;
      }
    }

    // Near Miss & Oncoming traffic checks
    if (speedKmh >= 75) {
      let passingOncoming = false;
      for (let ti = 0; ti < this.traffic.length; ti++) {
        const tr = this.traffic[ti];
        if (this.mode === 'race' && this.isOnActiveRaceTrack(tr.x, tr.z)) continue;
        const dx = tr.x - this.px;
        const dz = tr.z - this.pz;
        const dSq = dx * dx + dz * dz;
        if (dSq > 144) continue;
        const d = Math.sqrt(dSq);
        const trFwdX = Math.sin(tr.heading);
        const trFwdZ = Math.cos(tr.heading);
        const align = nFwdX * trFwdX + nFwdZ * trFwdZ;

        // Near Miss (passing tightly past a traffic car without crashing)
        if (d >= 2.25 && d <= 5.4 && !this.nearMissCooldowns.has(ti)) {
          this.nearMissCooldowns.set(ti, 1.8);
          this.nitro = Math.min(100, this.nitro + 12);
          this.audio.playTrafficWhoosh(0.85, 0);
          this.gasNotice =
            align < -0.35
              ? '⚡ FIO DE NAVALHA (CONTRAMÃO)! +Nitro'
              : '⚡ FIO DE NAVALHA! +Nitro';
          this.gasNoticeTimer = 1.65;
        }
        // Oncoming lane driving recharge
        if (align < -0.35 && d <= 10.5) {
          passingOncoming = true;
        }
      }
      if (passingOncoming && !this.isBoosting) {
        this.nitro = Math.min(100, this.nitro + 6.5 * dt);
        if (this.oncomingNoticeCooldown <= 0 && !this.gasNotice) {
          this.gasNotice = '↔ CONTRAMÃO! +Nitro';
          this.gasNoticeTimer = 1.25;
          this.oncomingNoticeCooldown = 2.6;
        }
      }
    }

    // ==================== SPEED TRAPS (NFSMW RADARES) ====================
    const traps = this.world.features.speedTraps;
    for (let i = 0; i < traps.length; i++) {
      const tr = traps[i];
      if (tr.cooldown > 0) tr.cooldown = Math.max(0, tr.cooldown - dt);
      if (tr.flashTimer > 0) {
        tr.flashTimer = Math.max(0, tr.flashTimer - dt);
        tr.flashMat.opacity = Math.min(0.85, (tr.flashTimer / 0.35) * 0.85);
      }
      if (tr.cooldown > 0) continue;
      const dx = this.px - tr.spec.x;
      const dz = this.pz - tr.spec.z;
      if (dx * dx + dz * dz < 11.5 * 11.5 && speedKmh >= 45) {
        tr.cooldown = 6.0;
        tr.flashTimer = 0.35;
        tr.flashMat.opacity = 0.85;
        const measured = Math.round(speedKmh);
        const prevBest = this.speedTrapRecords.get(tr.spec.id) ?? 0;
        const isNewRecord = measured > prevBest;
        const hitTarget = measured >= tr.spec.targetKmh;
        if (isNewRecord) this.speedTrapRecords.set(tr.spec.id, measured);
        const reward =
          isNewRecord && prevBest === 0
            ? tr.spec.reward + (hitTarget ? 900 : 0)
            : isNewRecord
            ? Math.round(tr.spec.reward * 0.5)
            : hitTarget
            ? Math.round(tr.spec.reward * 0.2)
            : 0;
        this.audio.playCheckpoint();
        if (reward > 0) this.audio.playCash();
        this.gasNotice = `📷 RADAR: ${measured} km/h${isNewRecord ? ' · NOVO RECORDE!' : ''}${
          reward > 0 ? ` +R$ ${reward.toLocaleString('pt-BR')}` : ''
        }`;
        this.gasNoticeTimer = 3.6;
        this.callbacks.onSpeedTrapTriggered?.(tr.spec, measured, reward, isNewRecord);
      }
    }

    // ==================== PURSUIT BREAKERS (NFSMW) ====================
    const breakers = this.world.features.pursuitBreakers;
    for (let i = 0; i < breakers.length; i++) {
      const pb = breakers[i];
      if (pb.broken) {
        pb.respawnTimer -= dt;
        if (pb.respawnTimer <= 0) {
          pb.broken = false;
          pb.intactGroup.visible = true;
          pb.brokenGroup.visible = false;
        }
        continue;
      }
      const dx = this.px - pb.spec.x;
      const dz = this.pz - pb.spec.z;
      if (dx * dx + dz * dz < 6.8 * 6.8) {
        pb.broken = true;
        pb.respawnTimer = 36;
        pb.intactGroup.visible = false;
        pb.brokenGroup.visible = true;
        this.camShake = Math.max(this.camShake, 0.72);
        this.nitro = Math.min(100, this.nitro + 24);
        const groundY = Math.max(0, getTerrainHeightAt(pb.spec.x, pb.spec.z)) + 2.5;
        this.spawnDebrisBurst(pb.spec.x, groundY, pb.spec.z, [0xdc2626, 0xfacc15, 0x334155], 18, 9);
        this.audio.playExplosion();

        // Take down any pursuing police cars caught in the collapse blast radius!
        let downed = 0;
        const rSq = pb.spec.radius * pb.spec.radius;
        for (let pi = 0; pi < this.policeUnits.length; pi++) {
          const cop = this.policeUnits[pi];
          if (cop.destroyed) continue;
          const cdx = cop.x - pb.spec.x;
          const cdz = cop.z - pb.spec.z;
          if (cdx * cdx + cdz * cdz <= rSq) {
            this.triggerPoliceTakedown(cop);
            downed++;
          }
        }
        const bonus = downed > 0 ? downed * 2500 : 0;
        if (downed > 0) {
          this.gasNotice = `🚧 PURSUIT BREAKER! ${downed} viatura(s) derrubada(s)! +R$ ${bonus.toLocaleString('pt-BR')}`;
        } else {
          this.gasNotice = `🚧 ${pb.spec.name} derrubado! +Nitro`;
        }
        this.gasNoticeTimer = 3.8;
        this.callbacks.onPursuitBreakerUsed?.(pb.spec, downed, bonus);
      }
    }

    let closestCop = 999;
    if (this.policeActive) {
      this.policeUnits.forEach((u) => {
        const d = Math.hypot(u.x - this.px, u.z - this.pz);
        if (d < closestCop) closestCop = d;
      });
    }
    const ambientCtx = this.computeAmbientContext(this.px, this.pz, surfAfter);
    this.audio.update(
      dt,
      rpmNorm,
      throttleInput,
      this.isDrifting ? 0.85 : 0,
      speedKmh,
      this.isBoosting,
      surfAfter,
      this.policeActive,
      closestCop,
      false,
      ambientCtx,
      false
    );
  }

  private computeAmbientContext(x: number, z: number, surface: DrivingSurface): AmbientContext {
    const zone = getZoneAt(x, z);
    let urbanWeight = 0;
    let industrialWeight = 0;
    let natureWeight = 0;

    if (zone) {
      if (zone.zone === 'industrial') {
        industrialWeight = 0.9;
        urbanWeight = 0.5;
      } else {
        urbanWeight = 0.88;
      }
    } else {
      natureWeight = 0.85;
    }

    let coastalWeight = 0;
    if (surface === 'sand' || isWaterAt(x, z)) {
      coastalWeight = 1.0;
    } else if (
      isWaterAt(x + 115, z) ||
      isWaterAt(x - 115, z) ||
      isWaterAt(x, z + 115) ||
      isWaterAt(x, z - 115)
    ) {
      coastalWeight = 0.75;
    } else if (
      isWaterAt(x + 240, z) ||
      isWaterAt(x - 240, z) ||
      isWaterAt(x, z + 240) ||
      isWaterAt(x, z - 240)
    ) {
      coastalWeight = 0.38;
    }

    // Measure live nearby civilian traffic density & nearest vehicle stereo angle
    const scrRightX = -Math.cos(this.pHeading);
    const scrRightZ = Math.sin(this.pHeading);
    let trafficAccum = 0;
    let nearestDist = 999;
    let nearestPan = 0;
    for (let i = 0; i < this.traffic.length; i++) {
      const tr = this.traffic[i];
      const dx = tr.x - x;
      const dz = tr.z - z;
      const d = Math.hypot(dx, dz);
      if (d < 165) {
        trafficAccum += Math.max(0, 1 - d / 165);
        if (d < nearestDist) {
          nearestDist = d;
          nearestPan = d > 0.1 ? THREE.MathUtils.clamp((dx * scrRightX + dz * scrRightZ) / d, -0.95, 0.95) : 0;
        }
      }
    }

    const isHighwayOrCity =
      surface === 'highway' || surface === 'asphalt' || surface === 'cobble' || urbanWeight > 0.25;

    _ambientCtx.coastalWeight = coastalWeight;
    _ambientCtx.urbanWeight = urbanWeight;
    _ambientCtx.industrialWeight = industrialWeight;
    _ambientCtx.natureWeight = natureWeight;
    _ambientCtx.trafficDensity = Math.min(1, trafficAccum * 0.42);
    _ambientCtx.nearestTrafficDist = nearestDist;
    _ambientCtx.nearestTrafficPan = nearestPan;
    _ambientCtx.isHighwayOrCity = isHighwayOrCity;
    _ambientCtx.isNight = this.timeOfDay === 'night';
    return _ambientCtx;
  }

  private isPointBlocked(x: number, z: number, radius = 1.4): boolean {
    const gx0 = Math.floor((x - radius) / COLLIDER_CELL);
    const gx1 = Math.floor((x + radius) / COLLIDER_CELL);
    const gz0 = Math.floor((z - radius) / COLLIDER_CELL);
    const gz1 = Math.floor((z + radius) / COLLIDER_CELL);
    for (let gx = gx0; gx <= gx1; gx++) {
      for (let gz = gz0; gz <= gz1; gz++) {
        const bucket = this.colliderGrid.get(`${gx},${gz}`);
        if (!bucket) continue;
        for (let b = 0; b < bucket.length; b++) {
          const c = this.world.colliders[bucket[b]];
          if (x + radius < c.minX || x - radius > c.maxX || z + radius < c.minZ || z - radius > c.maxZ) {
            continue;
          }
          if (c.circleRadius !== undefined && c.cx !== undefined && c.cz !== undefined) {
            const dx = x - c.cx;
            const dz = z - c.cz;
            const rr = c.circleRadius + radius;
            if (dx * dx + dz * dz < rr * rr) return true;
          } else if (c.cx !== undefined && c.cz !== undefined && c.hx !== undefined && c.hz !== undefined) {
            const cos = c.cos ?? 1;
            const sin = c.sin ?? 0;
            const dx = x - c.cx;
            const dz = z - c.cz;
            const lx = dx * cos - dz * sin;
            const lz = dx * sin + dz * cos;
            const cx = Math.max(-c.hx, Math.min(c.hx, lx));
            const cz = Math.max(-c.hz, Math.min(c.hz, lz));
            const ex = lx - cx;
            const ez = lz - cz;
            if (ex * ex + ez * ez < radius * radius) return true;
          } else {
            return true;
          }
        }
      }
    }
    const surf = getSurfaceAt(x, z);
    const onRoad =
      surf === 'highway' ||
      surf === 'asphalt' ||
      surf === 'cobble' ||
      surf === 'runway' ||
      surf === 'racetrack' ||
      surf === 'dirt';
    if (!onRoad && isWaterAt(x, z)) return true;
    return false;
  }

  private resolveActorCollisions(actor: AIActor): boolean {
    let hit = false;
    const hw = Math.max(0.55, actor.rig.halfWidth - 0.06);
    const hl = Math.max(1.2, actor.rig.halfLength - 0.08);
    const cos = Math.cos(actor.heading);
    const sin = Math.sin(actor.heading);
    const broadR = Math.hypot(hw, hl) + 0.25;
    const gx0 = Math.floor((actor.x - broadR) / COLLIDER_CELL);
    const gx1 = Math.floor((actor.x + broadR) / COLLIDER_CELL);
    const gz0 = Math.floor((actor.z - broadR) / COLLIDER_CELL);
    const gz1 = Math.floor((actor.z + broadR) / COLLIDER_CELL);
    for (let gx = gx0; gx <= gx1; gx++) {
      for (let gz = gz0; gz <= gz1; gz++) {
        const bucket = this.colliderGrid.get(`${gx},${gz}`);
        if (!bucket) continue;
        for (let b = 0; b < bucket.length; b++) {
          const c = this.world.colliders[bucket[b]];
          if (
            actor.x + broadR < c.minX ||
            actor.x - broadR > c.maxX ||
            actor.z + broadR < c.minZ ||
            actor.z - broadR > c.maxZ
          ) {
            continue;
          }
          if (testCarVsStatic(actor.x, actor.z, hw, hl, cos, sin, c, _obbHit)) {
            actor.x += _obbHit.nx * (_obbHit.overlap + 0.005);
            actor.z += _obbHit.nz * (_obbHit.overlap + 0.005);
            actor.speed *= 0.62;
            hit = true;
          }
        }
      }
    }
    return hit;
  }

  private computeObstacleAvoidance(x: number, z: number, heading: number, lookDist = 16): number {
    const fwdHit = this.isPointBlocked(x + Math.sin(heading) * lookDist, z + Math.cos(heading) * lookDist, 1.8);
    const leftAng = heading + 0.48;
    const rightAng = heading - 0.48;
    const leftHit = this.isPointBlocked(x + Math.sin(leftAng) * (lookDist * 0.85), z + Math.cos(leftAng) * (lookDist * 0.85), 1.6);
    const rightHit = this.isPointBlocked(x + Math.sin(rightAng) * (lookDist * 0.85), z + Math.cos(rightAng) * (lookDist * 0.85), 1.6);

    if (!fwdHit && !leftHit && !rightHit) return 0;
    if (leftHit && !rightHit) return -0.85; // steer right
    if (rightHit && !leftHit) return 0.85; // steer left
    if (fwdHit) {
      const leftFar = this.isPointBlocked(x + Math.sin(heading + 0.85) * 14, z + Math.cos(heading + 0.85) * 14, 1.6);
      return leftFar ? -1.1 : 1.1;
    }
    return 0;
  }

  private stepTraffic(dt: number): void {
    const g = this.trafficGraph;
    if (g.edges.length === 0 || this.traffic.length === 0) return;

    const visDist = this.isTabletPerformance ? 300 : this.isMobileDevice ? 360 : 495;
    const visDistSq = visDist ** 2;
    const recycleMinR = visDist + 35;
    const recycleMaxR = visDist + 100;
    const maxBubbleDistSq = (recycleMaxR + 55) ** 2;
    const farSimDistSq = (visDist + 25) ** 2;
    const canRecycle = this.mode === 'freeroam' || this.mode === 'race' || this.mode === 'title';
    let recycledThisFrame = 0;
    const camRefX = this.mode === 'cutscene' ? this.camera.position.x : this.px;
    const camRefZ = this.mode === 'cutscene' ? this.camera.position.z : this.pz;

    // Rebuild O(N) spatial grid for fast car-ahead / intersection spacing queries
    const T_CELL = 32;
    const grid = this.trafficSpatialGrid;
    grid.clear();
    for (let i = 0; i < this.traffic.length; i++) {
      const tr = this.traffic[i];
      const key = `${Math.floor(tr.x / T_CELL)},${Math.floor(tr.z / T_CELL)}`;
      let bucket = grid.get(key);
      if (!bucket) {
        bucket = [];
        grid.set(key, bucket);
      }
      bucket.push(i);
    }

    const inRaceMode = this.mode === 'race' && this.activeRaceCorridorCells.size > 0;
    const raceEdgeFilter = inRaceMode ? (e: TrafficRoadGraph['edges'][number]) => !this.edgeTouchesActiveRace(e.id) : undefined;

    for (let i = 0; i < this.traffic.length; i++) {
      const tr = this.traffic[i];
      if (inRaceMode && this.isOnActiveRaceTrack(tr.x, tr.z)) {
        this.relocateTrafficOffTrack(tr);
        if (this.isOnActiveRaceTrack(tr.x, tr.z)) continue;
      }

      const camDx = tr.x - camRefX;
      const camDz = tr.z - camRefZ;
      const distToRefSq = camDx * camDx + camDz * camDz;
      const outsideBubble = distToRefSq > maxBubbleDistSq;
      const onRestrictedTrack = inRaceMode && this.isOnActiveRaceTrack(tr.x, tr.z);
      const isVisible = !outsideBubble && !onRestrictedTrack && distToRefSq < visDistSq;
      const wasVisible = tr.rig.root.visible;
      tr.rig.root.visible = isVisible;

      // Respawn only beyond the visible bubble, never in front of the player.
      if (outsideBubble) {
        if (canRecycle && (recycledThisFrame < 12 || distToRefSq > 600 * 600)) {
          const newEdgeIdx = g.pickEdgeInRing(camRefX, camRefZ, recycleMinR, recycleMaxR, raceEdgeFilter);
          if (newEdgeIdx !== -1) {
            const newEdge = g.edges[newEdgeIdx];
            const newT = 0.2 + Math.random() * 0.6;
            const pos = g.sampleEdgeLane(newEdgeIdx, newT);
            const rcx = Math.floor(pos.x / T_CELL);
            const rcz = Math.floor(pos.z / T_CELL);
            let crowded = false;
            const checkBucket = grid.get(`${rcx},${rcz}`);
            if (checkBucket) {
              for (let k = 0; k < checkBucket.length; k++) {
                const other = this.traffic[checkBucket[k]];
                if ((other.x - pos.x) * (other.x - pos.x) + (other.z - pos.z) * (other.z - pos.z) < 196) {
                  crowded = true;
                  break;
                }
              }
            }
            const newDistSq = (pos.x - camRefX) ** 2 + (pos.z - camRefZ) ** 2;
            if (!crowded && newDistSq > recycleMinR ** 2 && newDistSq < maxBubbleDistSq) {
              const speedFactor = tr.speedFactor ?? 0.92;
              tr.graphEdgeIdx = newEdgeIdx;
              tr.nextGraphEdgeIdx = this.pickSafeNextTrafficEdge(newEdgeIdx);
              tr.edgeT = newT;
              tr.x = pos.x;
              tr.z = pos.z;
              tr.heading = Math.atan2(newEdge.tx, newEdge.tz);
              tr.speed = newEdge.maxSpeed * speedFactor;
              tr.isBraking = false;
              const groundY = getTerrainHeightAt(tr.x, tr.z) + 0.14;
              tr.rig.root.position.set(tr.x, groundY, tr.z);
              tr.rig.root.rotation.y = tr.heading;
              recycledThisFrame++;
            }
          }
        }
        continue;
      }

      // All visible traffic receives a full update each rendered frame.
      // Only hidden actors use the cheap kinematic route follower.
      const isFar = distToRefSq > farSimDistSq;
      const effDt = dt;

      let curEdge = g.edges[tr.graphEdgeIdx ?? 0] ?? g.edges[0];
      let nextEdge = g.edges[tr.nextGraphEdgeIdx ?? curEdge.id] ?? curEdge;
      const speedFactor = tr.speedFactor ?? 0.92;
      const cruiseSpeed = curEdge.maxSpeed * speedFactor;

      if (isFar) {

        // Ultra-fast kinematic roam along the random road graph when far from player/camera
        let remaining = cruiseSpeed * effDt;
        let nextT = THREE.MathUtils.clamp(tr.edgeT ?? 0, 0, 1);
        for (let hop = 0; hop < 6; hop++) {
          const length = Math.max(1, curEdge.len);
          const toEnd = (1 - nextT) * length;
          if (remaining < toEnd) { nextT += remaining / length; break; }
          remaining -= toEnd;
          tr.graphEdgeIdx = nextEdge.id;
          curEdge = nextEdge;
          tr.nextGraphEdgeIdx = this.pickSafeNextTrafficEdge(curEdge.id);
          nextEdge = g.edges[tr.nextGraphEdgeIdx] ?? curEdge;
          nextT = 0;
        }
        tr.edgeT = nextT;
        const pos = g.sampleEdgeLane(curEdge.id, nextT);
        tr.x = pos.x;
        tr.z = pos.z;
        tr.heading = Math.atan2(curEdge.tx, curEdge.tz);
        tr.speed = cruiseSpeed;
        tr.isBraking = false;
        continue;
      }

      // Near player/camera: smooth pure-pursuit cornering + O(1) spatial traffic spacing + player dodge
      let targetSpeed = cruiseSpeed;
      tr.isBraking = false;

      const fwdX = Math.sin(tr.heading);
      const fwdZ = Math.cos(tr.heading);
      const cx = Math.floor(tr.x / T_CELL);
      const cz = Math.floor(tr.z / T_CELL);

      for (let gx = -1; gx <= 1; gx++) {
        for (let gz = -1; gz <= 1; gz++) {
          const bucket = grid.get(`${cx + gx},${cz + gz}`);
          if (!bucket) continue;
          for (let b = 0; b < bucket.length; b++) {
            const j = bucket[b];
            if (j === i) continue;
            const other = this.traffic[j];
            const dx = other.x - tr.x;
            const dz = other.z - tr.z;
            const along = dx * fwdX + dz * fwdZ;
            if (along <= 0 || along >= 20) continue;
            const lateral = Math.abs(dx * fwdZ - dz * fwdX);
            if (lateral < 3.2) {
              if (along < 7.2) {
                targetSpeed = 0;
                tr.isBraking = true;
              } else {
                const factor = (along - 7.2) / 12.8;
                targetSpeed = Math.min(targetSpeed, other.speed * (0.65 + factor * 0.35));
                if (targetSpeed < tr.speed - 2.2) tr.isBraking = true;
              }
            }
          }
        }
      }

      // React to Player ahead (brake & subtly swerve toward right shoulder)
      let targetLaneShift = 0;
      if ((this.mode === 'freeroam' || this.mode === 'race') && distToRefSq < 2500) {
        const pdx = this.px - tr.x;
        const pdz = this.pz - tr.z;
        const pAlong = pdx * fwdX + pdz * fwdZ;
        const pLateralSigned = pdx * fwdZ - pdz * fwdX;
        if (pAlong > 0 && pAlong < 28 && Math.abs(pLateralSigned) < 4.5) {
          tr.isBraking = true;
          targetSpeed = pAlong < 12 ? 0 : Math.min(targetSpeed, 6);
          const dodgeDir = pLateralSigned >= 0 ? -1 : 1;
          targetLaneShift = THREE.MathUtils.clamp(dodgeDir * 2.1, -2.3, 2.3);
        }
      }
      tr.laneOffset = THREE.MathUtils.damp(tr.laneOffset, targetLaneShift, 3.2, effDt);

      // Project real position onto current directed edge & transition smoothly at intersections
      const aNode = g.nodes[curEdge.from];
      const projT = ((tr.x - aNode.x) * curEdge.tx + (tr.z - aNode.z) * curEdge.tz) / Math.max(1, curEdge.len);
      const remDist = (1 - projT) * curEdge.len;
      const isUTurn = nextEdge.id === curEdge.revEdgeId;
      if (projT >= (isUTurn ? 0.94 : 0.96) || (!isUTurn && remDist < 5.0)) {
        tr.graphEdgeIdx = nextEdge.id;
        curEdge = nextEdge;
        tr.nextGraphEdgeIdx = this.pickSafeNextTrafficEdge(curEdge.id);
        nextEdge = g.edges[tr.nextGraphEdgeIdx] ?? curEdge;
      }
      const newANode = g.nodes[curEdge.from];
      const edgeT = THREE.MathUtils.clamp(
        ((tr.x - newANode.x) * curEdge.tx + (tr.z - newANode.z) * curEdge.tz) / Math.max(1, curEdge.len),
        0,
        1
      );
      tr.edgeT = edgeT;

      // Pure-pursuit aim point smoothly fillets corners from current edge onto next edge
      const lookDist = THREE.MathUtils.clamp(8.5 + tr.speed * 0.55, 8.5, 24);
      const curRem = Math.max(0, (1 - edgeT) * curEdge.len);
      let aimPos: { x: number; z: number };
      if (curRem >= lookDist) {
        aimPos = g.sampleEdgeLane(curEdge.id, edgeT + lookDist / Math.max(1, curEdge.len), tr.laneOffset);
      } else {
        const extra = lookDist - curRem;
        aimPos = g.sampleEdgeLane(nextEdge.id, Math.min(1, extra / Math.max(1, nextEdge.len)), tr.laneOffset);
      }

      const desiredHeading = Math.atan2(aimPos.x - tr.x, aimPos.z - tr.z);
      const headingDelta = wrapAngle(desiredHeading - tr.heading);
      const turnDot = curEdge.tx * nextEdge.tx + curEdge.tz * nextEdge.tz;
      if (curRem < 22 && turnDot < 0.72) {
        targetSpeed = Math.min(targetSpeed, cruiseSpeed * (turnDot < 0.3 ? 0.58 : 0.78));
      }
      if (Math.abs(headingDelta) > 0.38) {
        targetSpeed = Math.min(targetSpeed, cruiseSpeed * Math.max(0.5, 1 - Math.abs(headingDelta) * 0.45));
      }

      tr.speed = THREE.MathUtils.damp(tr.speed, targetSpeed, tr.isBraking ? 4.8 : 2.3, effDt);
      tr.heading = wrapAngle(tr.heading + THREE.MathUtils.clamp(headingDelta, -3.4 * effDt, 3.4 * effDt));
      tr.x += Math.sin(tr.heading) * tr.speed * effDt;
      tr.z += Math.cos(tr.heading) * tr.speed * effDt;

      // Safety re-snap if a collision knocked the NPC far off its current edge
      const distFromEdge = Math.hypot(
        tr.x - (newANode.x + curEdge.tx * (edgeT * curEdge.len) + curEdge.nx * curEdge.laneOffset),
        tr.z - (newANode.z + curEdge.tz * (edgeT * curEdge.len) + curEdge.nz * curEdge.laneOffset)
      );
      if (distFromEdge > 18) {
        const snap = g.findNearestEdge(tr.x, tr.z, tr.heading);
        if (inRaceMode && this.edgeTouchesActiveRace(snap.edgeIdx)) {
          this.relocateTrafficOffTrack(tr);
          continue;
        }
        tr.graphEdgeIdx = snap.edgeIdx;
        tr.nextGraphEdgeIdx = this.pickSafeNextTrafficEdge(snap.edgeIdx);
        tr.edgeT = snap.t;
      }

      if (isVisible) {
        const groundY = getTerrainHeightAt(tr.x, tr.z) + 0.14;
        tr.steerAngle = THREE.MathUtils.damp(tr.steerAngle, THREE.MathUtils.clamp(headingDelta * 2.1, -0.45, 0.45), 8, effDt);
        tr.bodyRoll = THREE.MathUtils.damp(tr.bodyRoll, THREE.MathUtils.clamp(headingDelta * tr.speed * 0.025, -0.06, 0.06), 7, effDt);

        tr.rig.root.position.set(tr.x, wasVisible ? THREE.MathUtils.damp(tr.rig.root.position.y, groundY, 18, effDt) : groundY, tr.z);
        tr.rig.root.rotation.y = tr.heading;
        tr.rig.bodyTilt.rotation.z = tr.bodyRoll;
        tr.rig.wheelFrontL.rotation.y = tr.steerAngle;
        tr.rig.wheelFrontR.rotation.y = tr.steerAngle;
        tr.rig.headlightMat.emissiveIntensity = 1.8 + this.currentHeadlightFactor * 4.4;
        tr.rig.brakeLightMat.emissiveIntensity = this.getDynamicBrakeLightIntensity(tr.isBraking);
        if (tr.rig.headlightBeamMesh && tr.rig.headlightBeamMat) {
          tr.rig.headlightBeamMesh.visible = this.currentHeadlightFactor > 0.08;
          tr.rig.headlightBeamMat.opacity = THREE.MathUtils.clamp(this.currentHeadlightFactor * 0.78, 0, 0.78);
        }
        const spinDelta = tr.speed * effDt * 2.5;
        for (let w = 0; w < tr.rig.wheelSpin.length; w++) {
          tr.rig.wheelSpin[w].rotation.x += spinDelta;
        }
      }
    }
  }

  private setRaceNotice(msg: string, duration = 2.4): void {
    this.raceNotice = msg;
    this.raceNoticeTimer = duration;
  }

  private buildSortedStandings(ev: RaceEvent): RacerProgress[] {
    const totalInRace = this.getTotalCheckpointsInRace(ev);
    const activeCp = ev.checkpoints[this.playerCpIdx] ?? ev.checkpoints[0];
    const playerDistToCp = Math.hypot(this.px - activeCp.x, this.pz - activeCp.z);
    const playerFrac = this.playerFinished
      ? 1
      : Math.min(0.96, Math.max(0, 1 - playerDistToCp / 260));
    const playerProgressScore = this.playerFinished
      ? totalInRace + 100 - (this.playerFinishTime ?? 0) * 0.001
      : this.playerCheckpointsPassed + playerFrac;

    const list: Array<RacerProgress & { score: number }> = [
      {
        id: 'player',
        name: 'Você',
        vehicleName: `${this.playerSpec.name}`,
        isPlayer: true,
        position: 1,
        lap: this.playerLap,
        totalLaps: ev.laps,
        checkpointIdx: this.playerCpIdx,
        totalCheckpoints: ev.checkpoints.length,
        checkpointsPassed: this.playerCheckpointsPassed,
        progressPct: this.playerFinished
          ? 100
          : Math.min(99, Math.round(((this.playerCheckpointsPassed + playerFrac * 0.85) / totalInRace) * 100)),
        finished: this.playerFinished,
        finishTime: this.playerFinishTime,
        bestLapTime: this.playerBestLapTime,
        color: '#f59e0b',
        score: playerProgressScore,
      },
      ...this.raceOpponents.map((opp, idx) => ({
        id: opp.displayId ?? `rival-${idx}`,
        name: opp.displayName ?? opp.spec.brandName.split(' ')[0],
        vehicleName: opp.spec.name,
        isPlayer: false,
        position: idx + 2,
        lap: opp.lap,
        totalLaps: ev.laps,
        checkpointIdx: opp.checkpointIdx,
        totalCheckpoints: ev.checkpoints.length,
        checkpointsPassed: opp.checkpointsPassed,
        progressPct: opp.finished ? 100 : Math.min(99, Math.round(opp.progressPct)),
        finished: opp.finished,
        finishTime: opp.finishTime,
        bestLapTime: opp.bestLapTime,
        color: opp.displayColor ?? '#38bdf8',
        score: opp.finished ? totalInRace + 100 - (opp.finishTime ?? 999) * 0.001 : opp.progress,
      })),
    ];

    list.sort((a, b) => b.score - a.score);
    return list.map(({ score: _score, ...r }, idx) => ({ ...r, position: idx + 1 }));
  }

  private stepRace(dt: number): void {
    const ev = this.activeRace;
    if (!ev) return;

    if (this.raceIntroTimer > 0) {
      this.raceIntroTimer = Math.max(0, this.raceIntroTimer - dt);
      return;
    }

    if (this.raceCountdown > 0) {
      this.raceCountdown -= dt;
      const sec = Math.ceil(this.raceCountdown);
      if (sec < this.lastCountdownBeep && sec >= 0) {
        this.lastCountdownBeep = sec;
        this.audio.playBeep(sec === 0);
        if (sec === 0) this.setRaceNotice('Largada!', 1.2);
      }
      return;
    }

    if (!this.playerFinished) {
      this.raceElapsed += dt;
    }

    if (this.raceNoticeTimer > 0) {
      this.raceNoticeTimer -= dt;
      if (this.raceNoticeTimer <= 0) this.raceNotice = null;
    }

    // Animate checkpoint indicator + floating directional arrow + scroll asphalt chevrons forward
    if (this.checkpointIndicatorGroup.visible) {
      this.checkpointIndicatorGroup.position.y = 9.0 + Math.sin(this.simTime * 4.2) * 0.55;
      this.checkpointIndicatorGroup.rotation.y += dt * 1.8;
    }
    if (this.checkpointDirGroup.visible) {
      this.checkpointDirGroup.position.y = 5.1 + Math.sin(this.simTime * 4.5) * 0.45;
    }
    this.textures.raceChevron.offset.y -= dt * 0.85;

    const totalInRace = this.getTotalCheckpointsInRace(ev);
    const hitRadius = ev.type === 'Arrancada' ? 24 : 22;

    // Check sequential player checkpoint hit & wrong-way indicator
    if (!this.playerFinished) {
      const cp = ev.checkpoints[this.playerCpIdx];
      const dx = cp.x - this.px;
      const dz = cp.z - this.pz;
      const distToCp = Math.hypot(dx, dz);

      if (this.pSpeed > 5) {
        const toCpAng = Math.atan2(dx, dz);
        const headingErr = Math.abs(wrapAngle(toCpAng - this.pHeading));
        this.raceWrongWay = headingErr > Math.PI * 0.68;
      } else {
        this.raceWrongWay = false;
      }

      if (distToCp < hitRadius) {
        this.playerCheckpointsPassed++;

        const crossedStartFinish = ev.closed && this.playerCpIdx === 0;
        const finishedPointToPoint = !ev.closed && this.playerCpIdx === ev.checkpoints.length - 1;

        if (crossedStartFinish) {
          const lapDuration = this.raceElapsed - this.playerLapStartTime;
          this.playerLapStartTime = this.raceElapsed;
          this.playerLastLapTime = lapDuration;
          if (this.playerBestLapTime === null || lapDuration < this.playerBestLapTime) {
            this.playerBestLapTime = lapDuration;
          }

          if (this.playerLap < ev.laps) {
            this.audio.playLapComplete();
            this.playerLap++;
            this.playerCpIdx = 1 % ev.checkpoints.length;
            this.setRaceNotice(
              this.playerLap === ev.laps ? `Última Volta! (${this.playerLap}/${ev.laps})` : `Volta ${this.playerLap}/${ev.laps}`,
              2.6
            );
          } else {
            this.finishPlayerRace(ev);
          }
        } else if (finishedPointToPoint) {
          this.finishPlayerRace(ev);
        } else {
          this.audio.playCheckpoint();
          this.playerCpIdx = (this.playerCpIdx + 1) % ev.checkpoints.length;
          if (ev.closed && this.playerCpIdx === 0 && this.playerLap === ev.laps) {
            this.setRaceNotice('Reta final até a chegada!', 2.0);
          } else {
            this.setRaceNotice(`Checkpoint ${this.playerCheckpointsPassed}/${totalInRace}`, 1.2);
          }
        }
        this.updateCheckpointVisual();
      }
    } else {
      this.raceWrongWay = false;
    }

    const playerActiveCp = ev.checkpoints[this.playerCpIdx] ?? ev.checkpoints[0];
    const playerProgressScore =
      this.playerCheckpointsPassed + Math.min(0.96, Math.max(0, 1 - Math.hypot(this.px - playerActiveCp.x, this.pz - playerActiveCp.z) / 260));

    // Step Smart Competitive Race AI Opponents (corner braking, apex lines, overtaking, nitro, separation)
    this.raceOpponents.forEach((opp, oppIdx) => {
      if (opp.finished) {
        opp.speed = THREE.MathUtils.damp(opp.speed, 0, 2.5, dt);
        opp.isBraking = opp.speed > 2;
        opp.rig.brakeLightMat.emissiveIntensity = this.getDynamicBrakeLightIntensity(opp.isBraking);
        return;
      }

      const cp = ev.checkpoints[opp.checkpointIdx];
      const dx = cp.x - opp.x;
      const dz = cp.z - opp.z;
      const dist = Math.hypot(dx, dz);

      // Monotonic local-windowed pure-pursuit along ev.routePath so rivals NEVER snap to another branch or circle at junctions!
      const rPath = ev.routePath.length >= 2 ? ev.routePath : ev.checkpoints;
      const rpLen = rPath.length;
      const prevCursor = Math.max(0, Math.min(rpLen - 1, opp.routeCursor ?? 0));
      const wrapRpIdx = (idx: number) => (ev.closed ? ((idx % rpLen) + rpLen) % rpLen : Math.max(0, Math.min(rpLen - 1, idx)));
      const oppFwdX = Math.sin(opp.heading);
      const oppFwdZ = Math.cos(opp.heading);

      let nearestRpIdx = prevCursor;
      let nearestRpScore = Infinity;
      let nearestRawDist = Infinity;
      const backWin = 2;
      const fwdWin = 12;
      for (let off = -backWin; off <= fwdWin; off++) {
        const k = wrapRpIdx(prevCursor + off);
        if (!ev.closed && (prevCursor + off < 0 || prevCursor + off >= rpLen)) continue;
        const pt = rPath[k];
        const d = Math.hypot(pt.x - opp.x, pt.z - opp.z);
        const nxt = rPath[wrapRpIdx(k + 1)];
        const tdx = nxt.x - pt.x;
        const tdz = nxt.z - pt.z;
        const tLen = Math.hypot(tdx, tdz) || 1;
        const alignDot = (tdx / tLen) * oppFwdX + (tdz / tLen) * oppFwdZ;
        // Penalize jumping backwards or onto an opposing/crossing branch at 2-3 way junctions
        const backPenalty = off < 0 ? 9 : 0;
        const dirPenalty = (1 - alignDot) * 6.5;
        const score = d + backPenalty + dirPenalty;
        if (score < nearestRpScore) {
          nearestRpScore = score;
          nearestRpIdx = k;
          nearestRawDist = d;
        }
      }

      // Only run a wider recovery search if the opponent was knocked far off the track (>68m)
      if (nearestRawDist > 68) {
        for (let k = 0; k < rpLen; k++) {
          const d = Math.hypot(rPath[k].x - opp.x, rPath[k].z - opp.z);
          const cpBias = Math.hypot(rPath[k].x - cp.x, rPath[k].z - cp.z) * 0.25;
          if (d + cpBias < nearestRpScore) {
            nearestRpScore = d + cpBias;
            nearestRpIdx = k;
          }
        }
      }
      opp.routeCursor = nearestRpIdx;

      // Speed-scaled arc-length pure-pursuit lookahead (always outside the car's turning radius to prevent orbiting!)
      const sampleArcAhead = (startIdx: number, targetDist: number): Vec2 => {
        let curIdx = startIdx;
        let walked = 0;
        let steps = 0;
        while (walked < targetDist && steps < rpLen) {
          const nextIdx = ev.closed ? (curIdx + 1) % rpLen : Math.min(rpLen - 1, curIdx + 1);
          if (nextIdx === curIdx) return rPath[curIdx];
          const a = rPath[curIdx];
          const b = rPath[nextIdx];
          const segLen = Math.hypot(b.x - a.x, b.z - a.z);
          if (walked + segLen >= targetDist && segLen > 0.01) {
            const frac = (targetDist - walked) / segLen;
            return { x: a.x + (b.x - a.x) * frac, z: a.z + (b.z - a.z) * frac };
          }
          walked += segLen;
          curIdx = nextIdx;
          steps++;
        }
        return rPath[curIdx];
      };

      const lookDist = THREE.MathUtils.clamp(19 + opp.speed * 0.68, 19, 46);
      const farDist = lookDist + THREE.MathUtils.clamp(22 + opp.speed * 0.55, 22, 48);
      const lookPt = sampleArcAhead(nearestRpIdx, lookDist);
      const farPt = sampleArcAhead(nearestRpIdx, farDist);

      // Compute segment heading + upcoming corner angle for apex & braking lookahead
      const segAngle = Math.atan2(lookPt.x - opp.x, lookPt.z - opp.z);
      const nextSegAngle = Math.atan2(farPt.x - lookPt.x, farPt.z - lookPt.z);
      const upcomingTurn = wrapAngle(nextSegAngle - segAngle);
      const turnSharpness = Math.abs(upcomingTurn);

      // Default racing line hugs inside of curves, then smoothly centers at sharp 2/3-way junctions!
      const isDragEvent = ev.gridStyle === 'side_by_side' || ev.type === 'Arrancada';
      const junctionCenterFactor = isDragEvent
        ? 1.0
        : THREE.MathUtils.clamp(1 - Math.max(0, turnSharpness - 0.34) * 1.25, 0, 1);
      const baseLine = isDragEvent ? opp.targetLaneOffset : (oppIdx - 1) * 2.2;
      let desiredLane = isDragEvent
        ? baseLine
        : dist < 68 && (ev.closed || opp.checkpointIdx < ev.checkpoints.length - 1)
        ? THREE.MathUtils.clamp(Math.sign(upcomingTurn) * -2.8 + baseLine * 0.35, -4.6, 4.6) * junctionCenterFactor
        : baseLine * junctionCenterFactor;

      // Dynamic overtaking: inspect traffic, player, and other rivals ahead
      const fwdX = oppFwdX;
      const fwdZ = oppFwdZ;
      const rightX = Math.cos(opp.heading);
      const rightZ = -Math.sin(opp.heading);
      let blockSlowdown = 1.0;

      const checkAhead = (ox: number, oz: number, oSpeed: number) => {
        if (isDragEvent) return; // Parallel drag racers stay strictly in their assigned strip lane
        const adx = ox - opp.x;
        const adz = oz - opp.z;
        const along = adx * fwdX + adz * fwdZ;
        if (along > 0.5 && along < 26) {
          const latSigned = adx * rightX + adz * rightZ;
          if (Math.abs(latSigned) < 3.0) {
            const passSide = latSigned >= 0 ? -4.2 : 4.2;
            desiredLane = THREE.MathUtils.clamp(passSide, -5.0, 5.0) * Math.max(0.25, junctionCenterFactor);
            if (along < 9 && oSpeed < opp.speed) {
              blockSlowdown = Math.min(blockSlowdown, 0.72);
            }
          }
        }
      };

      checkAhead(this.px, this.pz, Math.abs(this.pSpeed));
      this.raceOpponents.forEach((other, j) => {
        if (j !== oppIdx && !other.finished) checkAhead(other.x, other.z, other.speed);
      });
      for (let t = 0; t < this.traffic.length; t++) {
        checkAhead(this.traffic[t].x, this.traffic[t].z, this.traffic[t].speed);
      }

      opp.targetLaneOffset = desiredLane;
      opp.laneOffset = THREE.MathUtils.damp(opp.laneOffset, opp.targetLaneOffset, 3.8, dt);

      // Aim point shifted laterally onto the road racing line following ev.routePath
      const segRightX = Math.cos(segAngle);
      const segRightZ = -Math.sin(segAngle);
      const aimX = lookPt.x + segRightX * opp.laneOffset;
      const aimZ = lookPt.z + segRightZ * opp.laneOffset;

      const targetAngle = Math.atan2(aimX - opp.x, aimZ - opp.z);
      const avoidBias = this.computeObstacleAvoidance(opp.x, opp.z, opp.heading, 14);
      const angDiff = wrapAngle(targetAngle - opp.heading) + avoidBias * 0.55;

      const oppStats = opp.effectiveStats ?? opp.spec.stats;
      const maxTurnRate = 2.6 + (oppStats.ctr / 100) * 1.15;
      const steerStep = THREE.MathUtils.clamp(angDiff, -maxTurnRate * dt, maxTurnRate * dt);
      opp.heading = wrapAngle(opp.heading + steerStep);

      // Track-specific difficulty tuning (+20-25% on common tracks, +10% on Off-Road)
      const isOffRoadEvent = ev.type === 'Off-Road';
      const cornerCap = isOffRoadEvent ? 0.46 : 0.42;
      const cornerSlope = isOffRoadEvent ? 0.4 : 0.36;
      const turnCap = isOffRoadEvent ? 0.49 : 0.44;
      const cornerApproachFactor =
        turnSharpness > 0.25 ? 1 - Math.min(cornerCap, (turnSharpness - 0.22) * cornerSlope) : 1.0;
      const currentTurnSlow = 1 - THREE.MathUtils.clamp((Math.abs(angDiff) - 0.08) * turnCap, 0, turnCap);

      const oppSurface = getSurfaceAt(opp.x, opp.z);
      const oppSurfaceCap =
        oppSurface === 'grass'
          ? 0.72
          : oppSurface === 'sand'
          ? 0.65
          : oppSurface === 'dirt'
          ? 0.86
          : oppSurface === 'cobble'
          ? 0.9
          : 1.0;

      // Competitive pacing with modest rubber-banding tuned separately for paved vs rally
      const gap = playerProgressScore - opp.progress;
      const paceAdj =
        gap < 0
          ? isOffRoadEvent
            ? THREE.MathUtils.clamp(1 + gap * 0.14, 0.83, 1.0)
            : THREE.MathUtils.clamp(1 + gap * 0.08, 0.91, 1.0)
          : isOffRoadEvent
          ? THREE.MathUtils.clamp(1 + gap * 0.045, 1.0, 1.05)
          : THREE.MathUtils.clamp(1 + gap * 0.06, 1.0, 1.07);
      const canDragNitro = isDragEvent && opp.speed > opp.baseSpeed * 0.48 && gap > 0.04;
      const nitroGapThreshold = isOffRoadEvent ? 0.2 : 0.14;
      const usingNitro =
        Math.abs(angDiff) < 0.1 &&
        dist > 55 &&
        opp.speed > opp.baseSpeed * 0.4 &&
        opp.nitroBoost > 22 &&
        (gap > nitroGapThreshold || canDragNitro);

      if (usingNitro) {
        opp.nitroBoost = Math.max(0, opp.nitroBoost - dt * 28);
        if (Math.random() < 0.6) {
          this.spawnParticle(opp.x - fwdX * 1.9, 0.38, opp.z - fwdZ * 1.9, -fwdX * 3.5, 0.4, -fwdZ * 3.5, 0x38bdf8);
        }
      } else {
        opp.nitroBoost = Math.min(100, opp.nitroBoost + dt * (isOffRoadEvent ? 4.4 : 5.0));
      }

      const boostMult = usingNitro ? (isOffRoadEvent ? 1.09 : 1.11) : 1.0;
      const skillFactor = opp.skillMult ?? 0.98;
      const speedCapMult = Math.max(1.0, Math.min(1.08, skillFactor));
      const maxAllowedSpeed = (opp.maxSpeedMs ?? opp.baseSpeed) * speedCapMult * oppSurfaceCap * boostMult;
      const desiredSpeed = Math.min(
        maxAllowedSpeed,
        opp.baseSpeed * oppSurfaceCap * cornerApproachFactor * currentTurnSlow * blockSlowdown * paceAdj * boostMult
      );
      opp.isBraking = desiredSpeed < opp.speed - 2.6;

      // Torque-curve acceleration balanced with player launches & corner exits
      const oppAccel = opp.accelRate ?? getVehicleAccelRate(opp.spec, oppStats.ace);
      const oppBrake = 16 + oppStats.fre * 0.25;
      const accelScale = isOffRoadEvent ? 0.91 : 0.95;
      if (opp.speed < desiredSpeed) {
        const speedFrac = Math.max(0, opp.speed / Math.max(1, maxAllowedSpeed));
        const torqueFactor = Math.max(0, 1 - Math.pow(speedFrac, 1.55));
        const accelBoostMult = usingNitro ? (isOffRoadEvent ? 1.27 : 1.32) : 1.0;
        opp.speed = Math.min(
          desiredSpeed,
          opp.speed + oppAccel * accelBoostMult * skillFactor * accelScale * (0.1 + torqueFactor * 0.9) * dt
        );
      } else {
        const decel = opp.isBraking ? oppBrake : 9.5;
        opp.speed = Math.max(desiredSpeed, opp.speed - decel * dt);
      }

      opp.x += Math.sin(opp.heading) * opp.speed * dt;
      opp.z += Math.cos(opp.heading) * opp.speed * dt;
      const hitWall = this.resolveActorCollisions(opp);

      // High-speed orbit / circling detector at junctions (catches continuous spinning even when speed > 0!)
      opp.orbitTurnAccum = (opp.orbitTurnAccum ?? 0) + Math.abs(steerStep);
      opp.orbitCheckTimer = (opp.orbitCheckTimer ?? 0) + dt;
      if (opp.orbitCheckTimer >= 0.7) {
        const ox0 = opp.orbitCheckX ?? opp.x;
        const oz0 = opp.orbitCheckZ ?? opp.z;
        const moved = Math.hypot(opp.x - ox0, opp.z - oz0);
        const curDiff = Math.abs(nearestRpIdx - (opp.orbitCheckCursor ?? nearestRpIdx));
        const isOrbiting =
          (opp.orbitTurnAccum > 2.2 && (moved < 24 || curDiff === 0)) ||
          (moved < 10 && opp.speed > 4.5 && dist > 18);
        opp.orbitTimer = isOrbiting ? (opp.orbitTimer ?? 0) + opp.orbitCheckTimer : Math.max(0, (opp.orbitTimer ?? 0) - 0.6);
        opp.orbitCheckX = opp.x;
        opp.orbitCheckZ = opp.z;
        opp.orbitCheckCursor = nearestRpIdx;
        opp.orbitTurnAccum = 0;
        opp.orbitCheckTimer = 0;
      }

      const needsRecovery = (hitWall || opp.speed < 3.5) && dist > 16;
      if (needsRecovery) {
        opp.stuckTimer += dt;
      } else {
        opp.stuckTimer = Math.max(0, opp.stuckTimer - dt * 2);
      }

      if (opp.stuckTimer > 1.1 || (opp.orbitTimer ?? 0) >= 1.4) {
        const recoverPt = sampleArcAhead(nearestRpIdx, 26);
        const toRecX = recoverPt.x - opp.x;
        const toRecZ = recoverPt.z - opp.z;
        const toRecLen = Math.hypot(toRecX, toRecZ) || 1;
        opp.x += (toRecX / toRecLen) * Math.min(3.5, toRecLen * 0.5);
        opp.z += (toRecZ / toRecLen) * Math.min(3.5, toRecLen * 0.5);
        opp.heading = Math.atan2(toRecX, toRecZ);
        opp.laneOffset = 0;
        opp.speed = Math.max(opp.speed, 10);
        opp.stuckTimer = 0;
        opp.orbitTimer = 0;
        opp.orbitTurnAccum = 0;
      }

      // Exact OBB physical separation with Player, other Rivals & NPC Traffic
      if (testCarCarOBB(this.px, this.pz, this.pHeading, this.playerRig, opp.x, opp.z, opp.heading, opp.rig, _obbHit)) {
        const nx = _obbHit.nx;
        const nz = _obbHit.nz;
        const overlap = _obbHit.overlap + 0.01;
        const relVx = this.pvx - Math.sin(opp.heading) * opp.speed;
        const relVz = this.pvz - Math.cos(opp.heading) * opp.speed;
        const relSpd = Math.hypot(relVx, relVz);
        const relNormal = Math.max(0, -(relVx * nx + relVz * nz));
        this.px += nx * overlap * 0.52;
        this.pz += nz * overlap * 0.52;
        opp.x -= nx * overlap * 0.48;
        opp.z -= nz * overlap * 0.48;
        if (relNormal > 0) {
          this.pvx += nx * Math.min(6.5, relNormal * 0.35 + 0.9);
          this.pvz += nz * Math.min(6.5, relNormal * 0.35 + 0.9);
        }
        const heavyShunt = relNormal >= 14 && (relSpd >= 16 || Math.abs(this.pSpeed) >= 28);
        if (heavyShunt) {
          this.damagePlayer(Math.min(30, relSpd * 1.05), 'Impacto com Rival');
          opp.speed *= 0.25;
          opp.x -= nx * 1.4;
          opp.z -= nz * 1.4;
          const cross = (Math.sin(this.pHeading) * -nz) - (Math.cos(this.pHeading) * -nx);
          const spinSign = cross >= 0 ? 1 : -1;
          opp.heading = wrapAngle(opp.heading + spinSign * 0.65);
          this.camShake = Math.max(this.camShake, 0.62);
          this.audio.playImpact(Math.min(1, 0.7 + relSpd / 30));
          this.triggerCrashCutscene(
            'rival',
            opp.x,
            opp.z,
            `${opp.displayName ?? opp.spec.name} Desestabilizado!`,
            opp,
            spinSign
          );
        } else {
          opp.speed *= 0.86;
          if (relNormal >= 5.0) {
            this.damagePlayer(Math.min(18, relNormal * 0.75), 'Contato com Rival');
          }
          if (relNormal >= 2.0) {
            this.camShake = Math.max(this.camShake, 0.22);
            this.audio.playImpact(Math.min(0.65, 0.2 + relNormal * 0.03));
          }
        }
      }
      for (let j = oppIdx + 1; j < this.raceOpponents.length; j++) {
        const other = this.raceOpponents[j];
        if (testCarCarOBB(other.x, other.z, other.heading, other.rig, opp.x, opp.z, opp.heading, opp.rig, _obbHit)) {
          const nx = _obbHit.nx;
          const nz = _obbHit.nz;
          const push = (_obbHit.overlap + 0.01) * 0.5;
          opp.x -= nx * push;
          opp.z -= nz * push;
          other.x += nx * push;
          other.z += nz * push;
          opp.speed *= 0.9;
          other.speed *= 0.9;
        }
      }

      // Rival vs Civilian Traffic collisions (exact OBB contact)
      for (let t = 0; t < this.traffic.length; t++) {
        const tr = this.traffic[t];
        if (this.isOnActiveRaceTrack(tr.x, tr.z)) continue;
        if (Math.abs(tr.x - opp.x) > 8 || Math.abs(tr.z - opp.z) > 8) continue;
        if (testCarCarOBB(tr.x, tr.z, tr.heading, tr.rig, opp.x, opp.z, opp.heading, opp.rig, _obbHit)) {
          const nx = _obbHit.nx;
          const nz = _obbHit.nz;
          const ov = _obbHit.overlap + 0.01;
          opp.x -= nx * ov * 0.7;
          opp.z -= nz * ov * 0.7;
          tr.x += nx * ov * 0.45;
          tr.z += nz * ov * 0.45;
          opp.speed *= 0.35;
          opp.heading = wrapAngle(opp.heading + (Math.random() - 0.5) * 0.65);
          tr.speed = 0;
          tr.isBraking = true;
          tr.bodyRoll += 0.2;
        }
      }

      // Visual steering, roll & brake lights
      opp.steerAngle = THREE.MathUtils.damp(opp.steerAngle, THREE.MathUtils.clamp(angDiff * 0.7, -0.45, 0.45), 9, dt);
      opp.bodyRoll = THREE.MathUtils.damp(opp.bodyRoll, THREE.MathUtils.clamp(angDiff * opp.speed * 0.012, -0.08, 0.08), 8, dt);

      opp.rig.root.position.set(opp.x, getTerrainHeightAt(opp.x, opp.z) + 0.14, opp.z);
      opp.rig.root.rotation.y = opp.heading;
      opp.rig.bodyTilt.rotation.z = opp.bodyRoll;
      opp.rig.wheelFrontL.rotation.y = opp.steerAngle;
      opp.rig.wheelFrontR.rotation.y = opp.steerAngle;
      opp.rig.brakeLightMat.emissiveIntensity = this.getDynamicBrakeLightIntensity(opp.isBraking);
      if (opp.rig.headlightBeamMesh && opp.rig.headlightBeamMat) {
        opp.rig.headlightBeamMesh.visible = this.currentHeadlightFactor > 0.08;
      }
      if (opp.rig.nitroFlames) {
        const flicker = 0.8 + Math.sin(this.simTime * 52 + oppIdx) * 0.25;
        for (let f = 0; f < opp.rig.nitroFlames.length; f++) {
          const fl = opp.rig.nitroFlames[f];
          fl.visible = usingNitro;
          if (usingNitro) fl.scale.set(flicker, flicker, 0.8 + flicker * 0.5);
        }
      }
      opp.rig.wheelSpin.forEach((w) => {
        w.rotation.x += opp.speed * dt * 2.5;
      });

      const nextCp = ev.closed
        ? ev.checkpoints[(opp.checkpointIdx + 1) % ev.checkpoints.length]
        : ev.checkpoints[Math.min(ev.checkpoints.length - 1, opp.checkpointIdx + 1)];
      const passedCpPlane =
        dist < 38 &&
        (!ev.closed || opp.checkpointIdx !== 0 || opp.checkpointsPassed > 0) &&
        nextCp !== cp &&
        (opp.x - cp.x) * (nextCp.x - cp.x) + (opp.z - cp.z) * (nextCp.z - cp.z) > 0 &&
        (cp.x - opp.x) * oppFwdX + (cp.z - opp.z) * oppFwdZ < 0;

      if (dist < (ev.type === 'Arrancada' ? 24 : 26) || passedCpPlane) {
        opp.checkpointsPassed++;
        const crossedStartFinish = ev.closed && opp.checkpointIdx === 0;
        const finishedP2P = !ev.closed && opp.checkpointIdx === ev.checkpoints.length - 1;

        if (crossedStartFinish) {
          const lapTime = this.raceElapsed - opp.lapStartTime;
          opp.lapStartTime = this.raceElapsed;
          if (opp.bestLapTime === null || lapTime < opp.bestLapTime) opp.bestLapTime = lapTime;
          if (opp.lap < ev.laps) {
            opp.lap++;
            opp.checkpointIdx = 1 % ev.checkpoints.length;
          } else {
            opp.finished = true;
            opp.finishTime = this.raceElapsed;
            opp.progressPct = 100;
          }
        } else if (finishedP2P) {
          opp.finished = true;
          opp.finishTime = this.raceElapsed;
          opp.progressPct = 100;
        } else {
          opp.checkpointIdx = (opp.checkpointIdx + 1) % ev.checkpoints.length;
        }
      }
      const segFrac = Math.min(0.96, Math.max(0, 1 - dist / 260));
      opp.progress = opp.checkpointsPassed + segFrac;
      opp.progressPct = opp.finished ? 100 : Math.min(99, ((opp.checkpointsPassed + segFrac * 0.85) / totalInRace) * 100);
    });
  }

  private finishPlayerRace(ev: RaceEvent): void {
    this.playerFinished = true;
    this.playerFinishTime = this.raceElapsed;
    const aheadCount = this.raceOpponents.filter((o) => o.finished).length;
    this.playerFinishPos = 1 + aheadCount;
    const rewardMult = this.playerFinishPos === 1 ? 1.0 : this.playerFinishPos === 2 ? 0.55 : this.playerFinishPos === 3 ? 0.3 : 0.15;
    const reward = Math.round(ev.reward * rewardMult);
    const standings = this.buildSortedStandings(ev);
    this.setRaceNotice(`Chegada! ${this.playerFinishPos}º Lugar`, 3.0);
    if (this.playerFinishPos <= 3) {
      this.audio.playRaceVictory();
    } else {
      this.audio.playCash();
    }
    this.callbacks.onRaceFinish(ev, this.playerFinishPos, this.raceElapsed, reward, this.playerBestLapTime, standings);
  }

  private stepPolice(dt: number): void {
    // Hide roaming police during active races to keep tracks clean
    if (this.mode !== 'freeroam') {
      this.policeUnits.forEach((u) => {
        u.rig.root.visible = false;
      });
      return;
    }

    const strobe = Math.sin(this.simTime * (this.policeActive ? 18 : 6.5)) > 0;
    let closest = 999;

    for (let i = 0; i < this.policeUnits.length; i++) {
      const u = this.policeUnits[i];

      // Handle destroyed patrol unit respawn timer
      if (u.destroyed) {
        u.respawnTimer = Math.max(0, (u.respawnTimer ?? 0) - dt);
        if (u.respawnTimer <= 0) {
          const pts = u.patrolPoints;
          if (pts && pts.length > 0) {
            const p = pts[0];
            u.x = p.x;
            u.z = p.z;
            u.patrolIdx = 1 % pts.length;
            const n = pts[u.patrolIdx];
            u.heading = Math.atan2(n.x - p.x, n.z - p.z);
          }
          u.destroyed = false;
          u.needEdgeResync = true;
          u.hp = u.maxHp ?? 100;
          u.speed = 10;
          u.rig.bodyTilt.rotation.set(0, 0, 0);
          u.rig.root.visible = true;
          this.updatePoliceHpBar(u);
        }
        continue;
      }

      u.rig.root.visible = true;
      if ((u.damageCooldown ?? 0) > 0) u.damageCooldown = Math.max(0, (u.damageCooldown ?? 0) - dt);

      if (u.rig.policeBarRed && u.rig.policeBarBlue) {
        const hi = this.policeActive ? 4.2 : 2.3;
        u.rig.policeBarRed.emissiveIntensity = strobe ? hi : 0.18;
        u.rig.policeBarBlue.emissiveIntensity = strobe ? 0.18 : hi;
      }

      const dist = Math.hypot(this.px - u.x, this.pz - u.z);
      if (this.policeActive && dist < closest) closest = dist;

      // Keep floating HP bar visible during chase or whenever damaged, facing camera
      const hp = u.hp ?? 100;
      const maxHp = u.maxHp ?? 100;
      if (u.hpBarGroup) {
        u.hpBarGroup.visible = (this.policeActive && dist < 130) || hp < maxHp;
        if (u.hpBarGroup.visible) {
          u.hpBarGroup.quaternion.copy(this.camera.quaternion);
        }
      }

      // Damaged smoke trail from engine hood
      if (hp <= 45) {
        u.smokeAccum = (u.smokeAccum ?? 0) + dt;
        if (u.smokeAccum >= 0.08) {
          u.smokeAccum = 0;
          const hoodX = u.x + Math.sin(u.heading) * 1.4;
          const hoodZ = u.z + Math.cos(u.heading) * 1.4;
          this.spawnParticle(
            hoodX,
            getTerrainHeightAt(hoodX, hoodZ) + 0.95,
            hoodZ,
            (Math.random() - 0.5) * 1.4,
            2.2 + Math.random(),
            (Math.random() - 0.5) * 1.4,
            hp <= 22 ? 0xff5a00 : 0x374151
          );
        }
      }

      if (!this.policeActive || dist > 195) {
        // Free-roaming regional road patrol using directed road graph (no fixed rectangle loops!)
        const g = this.trafficGraph;
        if (g.edges.length > 0) {
          if (u.needEdgeResync || u.graphEdgeIdx === undefined) {
            const snap = g.findNearestEdge(u.x, u.z, u.heading);
            u.graphEdgeIdx = snap.edgeIdx;
            u.nextGraphEdgeIdx = g.pickNextEdge(snap.edgeIdx, {
              x: u.homeCenterX ?? u.x,
              z: u.homeCenterZ ?? u.z,
              maxRadius: u.homeRadius ?? 560,
            });
            u.edgeT = snap.t;
            u.needEdgeResync = false;
          }
          const preferRegion = {
            x: u.homeCenterX ?? 0,
            z: u.homeCenterZ ?? 0,
            maxRadius: u.homeRadius ?? 560,
          };
          let curEdge = g.edges[u.graphEdgeIdx] ?? g.edges[0];
          let nextEdge = g.edges[u.nextGraphEdgeIdx ?? curEdge.id] ?? curEdge;
          const aNode = g.nodes[curEdge.from];
          const projT = ((u.x - aNode.x) * curEdge.tx + (u.z - aNode.z) * curEdge.tz) / Math.max(1, curEdge.len);
          const remDist = (1 - projT) * curEdge.len;
          const isUTurn = nextEdge.id === curEdge.revEdgeId;
          if (projT >= (isUTurn ? 0.94 : 0.96) || (!isUTurn && remDist < 5.5)) {
            u.graphEdgeIdx = nextEdge.id;
            curEdge = nextEdge;
            u.nextGraphEdgeIdx = g.pickNextEdge(curEdge.id, preferRegion);
            nextEdge = g.edges[u.nextGraphEdgeIdx] ?? curEdge;
          }
          u.edgeT = THREE.MathUtils.clamp(projT, 0, 1);

          const lookDist = THREE.MathUtils.clamp(10 + u.speed * 0.55, 10, 24);
          const curRem = Math.max(0, (1 - u.edgeT) * curEdge.len);
          const aimPos =
            curRem >= lookDist
              ? g.sampleEdgeLane(curEdge.id, u.edgeT + lookDist / Math.max(1, curEdge.len))
              : g.sampleEdgeLane(nextEdge.id, Math.min(1, (lookDist - curRem) / Math.max(1, nextEdge.len)));

          const desiredHeading = Math.atan2(aimPos.x - u.x, aimPos.z - u.z);
          const diff = wrapAngle(desiredHeading - u.heading);
          const turnDot = curEdge.tx * nextEdge.tx + curEdge.tz * nextEdge.tz;
          const junctionSlow = curRem < 22 ? (turnDot < 0.3 ? 0.58 : turnDot < 0.72 ? 0.8 : 1.0) : 1.0;
          u.heading = wrapAngle(u.heading + THREE.MathUtils.clamp(diff, -2.75 * dt, 2.75 * dt));
          const cornerSlow = Math.max(0.48, 1 - Math.abs(diff) * 0.65) * junctionSlow;
          u.speed = THREE.MathUtils.damp(u.speed, u.baseSpeed * cornerSlow, 3.2, dt);
          u.isBraking = cornerSlow < 0.72;
          u.x += Math.sin(u.heading) * u.speed * dt;
          u.z += Math.cos(u.heading) * u.speed * dt;
          u.steerAngle = THREE.MathUtils.damp(u.steerAngle, THREE.MathUtils.clamp(diff * 1.8, -0.42, 0.42), 8, dt);
          u.bodyRoll = THREE.MathUtils.damp(u.bodyRoll, THREE.MathUtils.clamp(diff * u.speed * 0.02, -0.055, 0.055), 7, dt);
        }
      } else {
        u.needEdgeResync = true;
        // Balanced active pursuit (fun, fair, escapable & rammable!)
        const leadSec = 0.34;
        const flankSign = i % 2 === 0 ? 1 : -1;
        const aimX = this.px + this.pvx * leadSec + flankSign * 2.5 * Math.cos(this.pHeading);
        const aimZ = this.pz + this.pvz * leadSec - flankSign * 2.5 * Math.sin(this.pHeading);
        const dx = aimX - u.x;
        const dz = aimZ - u.z;

        let targetAng = Math.atan2(dx, dz);
        const avoidSteer = this.computeObstacleAvoidance(u.x, u.z, u.heading, 18);

        if (u.speed < 4.0 && dist > 12) {
          u.stuckTimer += dt;
        } else {
          u.stuckTimer = Math.max(0, u.stuckTimer - dt * 2);
        }
        if (u.stuckTimer > 0.9) {
          const roadPt = getClosestRoadPoint(u.x, u.z);
          targetAng = Math.atan2(roadPt.x - u.x, roadPt.z - u.z);
        }

        const diff = wrapAngle(targetAng - u.heading) + avoidSteer * 0.95;
        u.heading = wrapAngle(u.heading + THREE.MathUtils.clamp(diff, -2.95 * dt, 2.95 * dt));

        // Balanced speed curve — never brutally faster than player!
        const catchUp = dist > 85 ? 1.12 : dist > 30 ? 0.98 : 0.88;
        const sharpPenalty = Math.abs(avoidSteer) > 0.4 ? 0.72 : 1.0;
        const desired = Math.max(19, (Math.abs(this.pSpeed) * catchUp + 2.5 + this.policeHeat * 1.4) * sharpPenalty);
        u.isBraking = desired < u.speed - 4;
        u.speed = THREE.MathUtils.damp(u.speed, Math.min(44, desired), 2.7, dt);

        const prevX = u.x;
        const prevZ = u.z;
        u.x += Math.sin(u.heading) * u.speed * dt;
        u.z += Math.cos(u.heading) * u.speed * dt;

        const surf = getSurfaceAt(u.x, u.z);
        const onRoad =
          surf === 'highway' ||
          surf === 'asphalt' ||
          surf === 'cobble' ||
          surf === 'runway' ||
          surf === 'racetrack' ||
          surf === 'dirt';
        if (!onRoad && isWaterAt(u.x, u.z)) {
          u.x = prevX;
          u.z = prevZ;
          u.heading = wrapAngle(u.heading + 1.2 * dt);
          u.speed *= 0.4;
        }
        this.resolveActorCollisions(u);

        u.steerAngle = THREE.MathUtils.damp(u.steerAngle, THREE.MathUtils.clamp(diff * 0.62, -0.46, 0.46), 9, dt);
        u.bodyRoll = THREE.MathUtils.damp(u.bodyRoll, THREE.MathUtils.clamp(diff * u.speed * 0.011, -0.08, 0.08), 8, dt);
      }

      u.rig.root.position.set(u.x, getTerrainHeightAt(u.x, u.z) + 0.14, u.z);
      u.rig.root.rotation.y = u.heading;
      u.rig.bodyTilt.rotation.z = u.bodyRoll;
      u.rig.wheelFrontL.rotation.y = u.steerAngle;
      u.rig.wheelFrontR.rotation.y = u.steerAngle;
      u.rig.brakeLightMat.emissiveIntensity = this.getDynamicBrakeLightIntensity(u.isBraking);
      if (u.rig.headlightBeamMesh && u.rig.headlightBeamMat) {
        u.rig.headlightBeamMesh.visible = this.currentHeadlightFactor > 0.08;
      }
      u.rig.wheelSpin.forEach((w) => {
        w.rotation.x += u.speed * dt * 2.5;
      });

      // Exact OBB ram collision with player — deals damage & triggers chase or takedown explosion!
      if (testCarCarOBB(this.px, this.pz, this.pHeading, this.playerRig, u.x, u.z, u.heading, u.rig, _obbHit)) {
        const nx = _obbHit.nx;
        const nz = _obbHit.nz;
        const ov = _obbHit.overlap + 0.01;
        this.px += nx * ov * 0.6;
        this.pz += nz * ov * 0.6;
        u.x -= nx * ov * 0.4;
        u.z -= nz * ov * 0.4;
        this.pvx += nx * 4.2;
        this.pvz += nz * 4.2;

        const uvx = Math.sin(u.heading) * u.speed;
        const uvz = Math.cos(u.heading) * u.speed;
        const relSpeed = Math.hypot(this.pvx - uvx, this.pvz - uvz);
        this.camShake = Math.max(this.camShake, Math.min(0.65, 0.28 + relSpeed * 0.015));

        if (!this.policeActive) {
          this.startPoliceChase(u);
        }

        if ((u.damageCooldown ?? 0) <= 0) {
          u.damageCooldown = 0.45;
          const dmg = Math.round(THREE.MathUtils.clamp(relSpeed * 2.1 + (this.isBoosting ? 18 : 8), 20, 58));
          u.hp = Math.max(0, (u.hp ?? 100) - dmg);
          this.updatePoliceHpBar(u);
          this.audio.playImpact(Math.min(1, 0.45 + relSpeed * 0.025));
          this.damagePlayer(Math.min(42, relSpeed * 1.25), 'Colisão com Viatura');

          // Sparks burst
          for (let s = 0; s < 5; s++) {
            this.spawnParticle(
              u.x + nx * 1.4,
              getTerrainHeightAt(u.x, u.z) + 0.85,
              u.z + nz * 1.4,
              (Math.random() - 0.5) * 9,
              3 + Math.random() * 4,
              (Math.random() - 0.5) * 9,
              0xffd166
            );
          }

          if (u.hp <= 0) {
            this.triggerPoliceTakedown(u);
            return;
          }
        } else {
          this.audio.playImpact(0.4);
        }
      }
    }

    if (!this.policeActive) return;

    // Balanced Heat / Evade / Busted logic
    if (closest > 95) {
      this.policeStatus = 'evading';
      this.evadeTimer += dt;
      this.bustedTimer = Math.max(0, this.bustedTimer - dt * 2.2);
      if (this.evadeTimer >= 6.5) {
        const reward = 2500 * this.policeHeat;
        this.stopPoliceChase('escaped');
        this.audio.playCash();
        this.callbacks.onPoliceOutcome('escaped', reward);
      }
    } else {
      this.policeStatus = 'chase';
      this.evadeTimer = Math.max(0, this.evadeTimer - dt * 1.1);
      if (closest < 7.5 && Math.abs(this.pSpeed) < 4.5) {
        this.bustedTimer += dt;
        if (this.bustedTimer >= 4.8) {
          this.stopPoliceChase('busted');
          this.callbacks.onPoliceOutcome('busted', -1000);
        }
      } else {
        this.bustedTimer = Math.max(0, this.bustedTimer - dt * 2.8);
      }
    }
  }

  private updateCamera(dt: number, stats: ReturnType<typeof computeEffectiveStats>): void {
    // Dramatic slow-motion explosion takedown orbit camera!
    if (this.takedownTimer > 0) {
      const p = THREE.MathUtils.clamp(1 - this.takedownTimer / this.takedownDuration, 0, 1);
      const orbitAng = this.takedownStartAngle + p * 1.35;
      const dist = THREE.MathUtils.lerp(13.5, 9.2, Math.sin(p * Math.PI * 0.7));
      const height = THREE.MathUtils.lerp(4.2, 2.7, p);
      const shakeAmt = this.camShake * Math.max(0, 1 - p * 1.6);
      this.camShake = Math.max(0, this.camShake - dt * 1.2);
      const sx = (Math.random() - 0.5) * shakeAmt;
      const sy = (Math.random() - 0.5) * shakeAmt * 0.6;
      this.camera.up.set(0, 1, 0);
      this.camera.position.set(
        this.takedownPos.x + Math.sin(orbitAng) * dist + sx,
        this.takedownPos.y + height + sy,
        this.takedownPos.z + Math.cos(orbitAng) * dist
      );
      this.camera.lookAt(this.takedownPos.x, this.takedownPos.y + 0.6, this.takedownPos.z);
      const targetFov = 46 + (1 - p) * 14;
      if (Math.abs(targetFov - this.camera.fov) > 0.05) {
        this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 8, dt);
        this.camera.updateProjectionMatrix();
      }
      return;
    }

    // Dramatic slow-motion collision / rival shunt orbit camera!
    if (this.crashTimer > 0) {
      const p = THREE.MathUtils.clamp(1 - this.crashTimer / this.crashDuration, 0, 1);
      const orbitAng = this.crashStartAngle + p * (this.crashKind === 'rival' ? 1.15 : 0.92);
      const dist = THREE.MathUtils.lerp(11.4, 7.8, Math.sin(p * Math.PI * 0.72));
      const height = THREE.MathUtils.lerp(3.4, 2.2, p);
      const shakeAmt = this.camShake * Math.max(0, 1 - p * 1.9);
      this.camShake = Math.max(0, this.camShake - dt * 1.4);
      const sx = (Math.random() - 0.5) * shakeAmt;
      const sy = (Math.random() - 0.5) * shakeAmt * 0.55;
      this.camera.up.set(0, 1, 0);
      this.camera.position.set(
        this.crashTargetPos.x + Math.sin(orbitAng) * dist + sx,
        this.crashTargetPos.y + height + sy,
        this.crashTargetPos.z + Math.cos(orbitAng) * dist
      );
      this.camera.lookAt(this.crashTargetPos.x, this.crashTargetPos.y + 0.45, this.crashTargetPos.z);
      const targetFov = 48 + (1 - p) * 12;
      if (Math.abs(targetFov - this.camera.fov) > 0.05) {
        this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 8, dt);
        this.camera.updateProjectionMatrix();
      }
      return;
    }

    const visualX = this.playerRig.root.position.x;
    const visualZ = this.playerRig.root.position.z;
    const visualHeading = this.playerRig.root.rotation.y;
    const fwdX = Math.sin(visualHeading);
    const fwdZ = Math.cos(visualHeading);
    const speedRatio = THREE.MathUtils.clamp(Math.abs(this.pSpeed) / 62, 0, 1);
    this.camGroundY = THREE.MathUtils.damp(this.camGroundY, this.pGroundY, 9, dt);

    // Pre-race aerial cutscene (after loading screen, before 3-2-1 countdown)
    if (this.mode === 'race' && this.activeRace && this.raceIntroTimer > 0) {
      const ev = this.activeRace;
      const p = THREE.MathUtils.clamp(1 - this.raceIntroTimer / this.raceIntroDuration, 0, 1);
      const p0 = ev.checkpoints[0];
      const rFwdX = Math.sin(ev.startHeading);
      const rFwdZ = Math.cos(ev.startHeading);
      const rRightX = Math.cos(ev.startHeading);
      const rRightZ = -Math.sin(ev.startHeading);
      const gridY = getTerrainHeightAt(p0.x, p0.z) + 0.6;

      if (ev.topDownCamera) {
        // Drag strip intro: low runway flyby along lined-up cars -> crane rise into top-down camera
        const ease = (x: number) => x * x * (3 - 2 * x);
        const targetFov = 46;
        if (Math.abs(this.camera.fov - targetFov) > 0.1) {
          this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 6, dt);
          this.camera.updateProjectionMatrix();
        }
        if (p < 0.56) {
          const t = ease(p / 0.56);
          const cx = p0.x + rFwdX * THREE.MathUtils.lerp(42, 4, t) + rRightX * THREE.MathUtils.lerp(24, -18, t);
          const cz = p0.z + rFwdZ * THREE.MathUtils.lerp(42, 4, t) + rRightZ * THREE.MathUtils.lerp(24, -18, t);
          const cy = gridY + THREE.MathUtils.lerp(18, 4.5, t);
          this.camera.up.set(0, 1, 0);
          this.camera.position.set(cx, cy, cz);
          this.camera.lookAt(p0.x + rFwdX * 2, gridY + 0.8, p0.z + rFwdZ * 2);
        } else {
          const t = ease((p - 0.56) / 0.44);
          const startX = p0.x + rFwdX * 4 - rRightX * 18;
          const startZ = p0.z + rFwdZ * 4 - rRightZ * 18;
          const startY = gridY + 4.5;
          const endX = p0.x + rFwdX * 6;
          const endZ = p0.z + rFwdZ * 6;
          const endY = this.camGroundY + 50;
          this.camera.position.set(
            THREE.MathUtils.lerp(startX, endX, t),
            THREE.MathUtils.lerp(startY, endY, t),
            THREE.MathUtils.lerp(startZ, endZ, t)
          );
          // Blend up vector smoothly into top-down orientation
          this.camera.up
            .set(rFwdX * t, 1 - t * 0.99, rFwdZ * t)
            .normalize();
          this.camera.lookAt(p0.x + rFwdX * 6, gridY + 0.5, p0.z + rFwdZ * 6);
        }
      } else {
        // Circuit / Sprint / Rally intro: wide aerial sweep of scenery -> low grid orbit around all 4 cars -> chase handoff
        const ease = (x: number) => x * x * (3 - 2 * x);
        const chaseDist = 7.5;
        const chaseH = 2.85;
        const chaseX = visualX - fwdX * chaseDist;
        const chaseZ = visualZ - fwdZ * chaseDist;
        const chaseY = this.camGroundY + chaseH;

        const targetFov = p < 0.82 ? 50 : 58;
        this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 4, dt);
        this.camera.updateProjectionMatrix();
        this.camera.up.set(0, 1, 0);

        if (p < 0.46) {
          const t = ease(p / 0.46);
          const cx = p0.x + rFwdX * THREE.MathUtils.lerp(72, 18, t) + rRightX * THREE.MathUtils.lerp(-42, 22, t);
          const cz = p0.z + rFwdZ * THREE.MathUtils.lerp(72, 18, t) + rRightZ * THREE.MathUtils.lerp(-42, 22, t);
          const cy = gridY + THREE.MathUtils.lerp(34, 8.5, t);
          this.camera.position.set(cx, cy, cz);
          this.camera.lookAt(
            p0.x + rFwdX * THREE.MathUtils.lerp(18, -2, t),
            gridY + THREE.MathUtils.lerp(2.2, 0.9, t),
            p0.z + rFwdZ * THREE.MathUtils.lerp(18, -2, t)
          );
        } else if (p < 0.82) {
          const t = (p - 0.46) / 0.36;
          const ang = THREE.MathUtils.lerp(0.85, Math.PI - 0.52, ease(t));
          const rad = THREE.MathUtils.lerp(14.5, 10.5, t);
          const cx = p0.x + (rRightX * Math.sin(ang) + rFwdX * Math.cos(ang)) * rad;
          const cz = p0.z + (rRightZ * Math.sin(ang) + rFwdZ * Math.cos(ang)) * rad;
          const cy = gridY + THREE.MathUtils.lerp(4.2, 2.9, t);
          this.camera.position.set(cx, cy, cz);
          this.camera.lookAt(p0.x - rFwdX * 3.5, gridY + 0.9, p0.z - rFwdZ * 3.5);
        } else {
          const t = ease((p - 0.82) / 0.18);
          const orbitAng = Math.PI - 0.52;
          const startX = p0.x + (rRightX * Math.sin(orbitAng) + rFwdX * Math.cos(orbitAng)) * 10.5;
          const startZ = p0.z + (rRightZ * Math.sin(orbitAng) + rFwdZ * Math.cos(orbitAng)) * 10.5;
          const startY = gridY + 2.9;
          this.camera.position.set(
            THREE.MathUtils.lerp(startX, chaseX, t),
            THREE.MathUtils.lerp(startY, chaseY, t),
            THREE.MathUtils.lerp(startZ, chaseZ, t)
          );
          const lookX = THREE.MathUtils.lerp(p0.x - rFwdX * 3.5, visualX + fwdX * 6.2, t);
          const lookZ = THREE.MathUtils.lerp(p0.z - rFwdZ * 3.5, visualZ + fwdZ * 6.2, t);
          this.camera.lookAt(lookX, gridY + 1.1, lookZ);
        }
      }
      return;
    }

    // Toggled touch rear view or held V; same camera and no extra GPU pass.
    const lookingBack = (this.rearViewEnabled || this.keys.has('KeyV')) &&
      (this.mode === 'freeroam' || this.mode === 'race');
    if (lookingBack) {
      this.rearViewWasActive = true;
      this.camera.up.set(0, 1, 0);
      const distance = 6.1 + speedRatio * 0.30;
      this.camera.position.set(visualX + fwdX * distance, this.camGroundY + 2.65, visualZ + fwdZ * distance);
      this.camera.lookAt(visualX - fwdX * 7.0, this.camGroundY + 1.05, visualZ - fwdZ * 7.0);
      this.camera.fov = 61 + speedRatio * 8;
      this.camera.updateProjectionMatrix();
      return;
    }
    const returningFromRear = this.rearViewWasActive;
    this.rearViewWasActive = false;
    if (returningFromRear) this.camHeading = visualHeading;

    if (this.cameraMode === 'topdown' && this.mode === 'race' && this.activeRace) {
      const ev = this.activeRace;
      const rFwdX = Math.sin(ev.startHeading);
      const rFwdZ = Math.cos(ev.startHeading);
      const rRightX = Math.cos(ev.startHeading);
      const rRightZ = -Math.sin(ev.startHeading);
      const p0 = ev.checkpoints[0];

      const relX = visualX - p0.x;
      const relZ = visualZ - p0.z;
      const along = relX * rFwdX + relZ * rFwdZ;
      const lat = relX * rRightX + relZ * rRightZ;
      const clampedLat = lat * 0.35;
      const lead = 6.5 + speedRatio * 9.5;

      const lookX = p0.x + rFwdX * (along + lead) + rRightX * clampedLat;
      const lookZ = p0.z + rFwdZ * (along + lead) + rRightZ * clampedLat;

      const targetFov = 46 + speedRatio * 4 + (this.isBoosting ? 2.5 : 0);
      const nextFov = THREE.MathUtils.damp(this.camera.fov, targetFov, 7, dt);
      if (Math.abs(nextFov - this.camera.fov) > 0.01) {
        this.camera.fov = nextFov;
        this.camera.updateProjectionMatrix();
      }

      const tanHalf = Math.tan(THREE.MathUtils.degToRad(this.camera.fov * 0.5));
      const minHorizHalf = 17.5;
      const neededH = minHorizHalf / (tanHalf * Math.max(0.42, this.camera.aspect));
      const height = Math.max(44, Math.min(76, neededH));

      _targetPos.set(lookX, this.camGroundY + height, lookZ);
      if (this.camShake > 0.01) {
        _targetPos.x += (Math.random() - 0.5) * this.camShake;
        _targetPos.z += (Math.random() - 0.5) * this.camShake;
        this.camShake = Math.max(0, this.camShake - dt * 2.6);
      }

      this.camera.up.set(rFwdX, 0, rFwdZ);
      this.camera.position.lerp(_targetPos, returningFromRear ? 1 : 1 - Math.exp(-12 * dt));
      _vec3.set(lookX, this.camGroundY + 0.5, lookZ);
      this.camera.lookAt(_vec3);
      return;
    }

    this.camera.up.set(0, 1, 0);

    const highSpeedIntensity = THREE.MathUtils.clamp((Math.abs(this.pSpeed) - 34) / 24, 0, 1);
    const speedVibration = highSpeedIntensity > 0 ? Math.sin(this.simTime * 46) * 0.016 * highSpeedIntensity : 0;

    if (this.cameraMode === 'hood') {
      _targetPos.set(visualX + fwdX * 0.95, this.pGroundY + 1.22 + speedVibration * 0.6, visualZ + fwdZ * 0.95);
      this.camera.position.copy(_targetPos);
      _lookAtPos.set(visualX + fwdX * 26, this.pGroundY + 1.02, visualZ + fwdZ * 26);
      this.camera.lookAt(_lookAtPos);
    } else {
      // Smooth heading lag with subtle drift swing-out so corners feel fluid & cinematic
      const headingLag = this.isDrifting ? 4.8 : 7.8;
      this.camHeading = wrapAngle(this.camHeading + wrapAngle(visualHeading - this.camHeading) * (1 - Math.exp(-headingLag * dt)));
      const cFwdX = Math.sin(this.camHeading);
      const cFwdZ = Math.cos(this.camHeading);

      const isPortraitAspect = this.camera.aspect < 1;
      const portraitDistBoost = isPortraitAspect ? Math.min(1.6, (1 - this.camera.aspect) * 2.8) : 0;
      const dist =
        (this.cameraMode === 'far' ? 10.2 + speedRatio * 0.8 : 6.55 + speedRatio * 0.65 + (this.isBoosting ? 0.85 : 0)) +
        portraitDistBoost;
      const height =
        (this.cameraMode === 'far' ? 3.85 + speedRatio * 0.2 : 2.38 + speedRatio * 0.18) +
        portraitDistBoost * 0.24 +
        speedVibration;
      _targetPos.set(visualX - cFwdX * dist, this.camGroundY + height, visualZ - cFwdZ * dist);

      if (this.camShake > 0.01) {
        _targetPos.x += (Math.random() - 0.5) * this.camShake;
        _targetPos.y += (Math.random() - 0.5) * this.camShake * 0.65;
        this.camShake = Math.max(0, this.camShake - dt * 2.6);
      }

      this.camera.position.lerp(_targetPos, returningFromRear ? 1 : 1 - Math.exp(-12.5 * dt));
      const lookAhead = 7.4 + speedRatio * 4.4;
      _vec3.set(
        visualX + (fwdX * 0.65 + cFwdX * 0.35) * lookAhead,
        this.camGroundY + 1.04 + (stats.ctr > 78 ? 0 : 0.03),
        visualZ + (fwdZ * 0.65 + cFwdZ * 0.35) * lookAhead
      );
      this.camera.lookAt(_vec3);
    }

    const portraitFovBoost = this.camera.aspect < 1 ? Math.min(11, (1 - this.camera.aspect) * 18) : 0;
    const speedFov = Math.pow(THREE.MathUtils.clamp(Math.abs(this.pSpeed) / 56, 0, 1.0), 1.1) * 16;
    const targetFov = 58 + speedFov + (this.isBoosting ? 5.5 : 0) + portraitFovBoost;
    const nextFov = THREE.MathUtils.damp(this.camera.fov, targetFov, 7.5, dt);
    if (Math.abs(nextFov - this.camera.fov) > 0.01) {
      this.camera.fov = nextFov;
      this.camera.updateProjectionMatrix();
    }
  }

  private emitHudSnapshot(stats: ReturnType<typeof computeEffectiveStats>): void {
    const speedKmh = Math.round(Math.abs(this.pSpeed) * 3.6);
    const topSpeedKmh = getVehicleTopSpeedKmh(this.playerSpec, stats.vel);
    const gearSpeeds = getVehicleGearSpeeds(this.playerSpec, topSpeedKmh);
    const maxGear = gearSpeeds.length - 1;
    let gear = 1;
    if (this.pSpeed < -1) gear = 0; // Reverse
    else {
      for (let g = 1; g < maxGear; g++) {
        if (speedKmh > gearSpeeds[g]) gear = Math.min(maxGear, g + 1);
      }
    }
    const gMin = gear > 0 ? gearSpeeds[gear - 1] : 0;
    const gMax = gear > 0 ? gearSpeeds[gear] : 40;
    const rpmNorm = THREE.MathUtils.clamp((speedKmh - gMin) / Math.max(15, gMax - gMin), 0.14, 1.0);

    // The same geographic rule drives the location text and region splash.
    const drivingRegion = getDrivingRegionAt(this.px, this.pz);

    const garageL = LANDMARKS.find((l) => l.kind === 'garage')!;
    const dealershipL = LANDMARKS.find((l) => l.kind === 'dealership')!;
    const gasLandmarks = LANDMARKS.filter((l) => l.kind === 'gas');
    const nearGarage =
      this.mode === 'freeroam' && !this.venueCutscene && Math.hypot(this.px - garageL.pos.x, this.pz - garageL.pos.z) < 36;
    const nearDealership =
      this.mode === 'freeroam' &&
      !this.venueCutscene &&
      Math.hypot(this.px - dealershipL.pos.x, this.pz - dealershipL.pos.z) < 36;
    const nearGasStation =
      this.mode === 'freeroam' &&
      gasLandmarks.some((g) => Math.hypot(this.px - g.pos.x, this.pz - g.pos.z) < 19);

    let nearEventId: string | null = null;
    let nearRacerId: string | null = null;
    if (this.mode === 'freeroam') {
      let bestRacerDist = 28;
      for (const cr of this.cityRacers) {
        const d = Math.hypot(this.px - cr.x, this.pz - cr.z);
        if (d < bestRacerDist) {
          bestRacerDist = d;
          nearRacerId = cr.racer.id;
        }
      }
      if (!nearRacerId) {
        for (const ev of RACE_EVENTS) {
          if (Math.hypot(this.px - ev.mapPos.x, this.pz - ev.mapPos.z) < 40) {
            nearEventId = ev.id;
            break;
          }
        }
      }
    }

    const actors: MinimapActor[] = [
      { x: this.px, z: this.pz, heading: this.pHeading, kind: 'player', color: '#f59e0b' },
      { x: garageL.pos.x, z: garageL.pos.z, heading: 0, kind: 'garage', color: '#10b981' },
      { x: dealershipL.pos.x, z: dealershipL.pos.z, heading: 0, kind: 'dealership', color: '#38bdf8' },
    ];
    gasLandmarks.forEach((g) => {
      actors.push({ x: g.pos.x, z: g.pos.z, heading: 0, kind: 'gas', color: '#f59e0b' });
    });
    this.traffic.forEach((tr) => {
      if (this.mode === 'race' && this.isOnActiveRaceTrack(tr.x, tr.z)) return;
      const dx = tr.x - this.px;
      const dz = tr.z - this.pz;
      if (dx * dx + dz * dz > 500 * 500) return;
      actors.push({ x: tr.x, z: tr.z, heading: tr.heading, kind: 'traffic' });
    });
    if (this.mode === 'freeroam') {
      this.policeUnits.forEach((u) => {
        if (u.destroyed) return;
        actors.push({
          x: u.x,
          z: u.z,
          heading: u.heading,
          kind: this.policeActive ? 'police' : 'police-patrol',
        });
      });
    }
    if (this.activeRace) {
      this.raceOpponents.forEach((o) =>
        actors.push({ x: o.x, z: o.z, heading: o.heading, kind: 'rival', color: o.displayColor })
      );
      const startPt = this.activeRace.checkpoints[0];
      actors.push({ x: startPt.x, z: startPt.z, heading: 0, kind: 'start', color: '#f8fafc' });
      if (!this.playerFinished) {
        const cp = this.activeRace.checkpoints[this.playerCpIdx];
        const nextIdx = (this.playerCpIdx + 1) % this.activeRace.checkpoints.length;
        const isFinalP2P = !this.activeRace.closed && this.playerCpIdx === this.activeRace.checkpoints.length - 1;
        const ncp = this.activeRace.checkpoints[nextIdx];
        const cpDirHeading = Math.atan2(ncp.x - cp.x, ncp.z - cp.z);
        actors.push({
          x: cp.x,
          z: cp.z,
          heading: isFinalP2P ? NaN : cpDirHeading,
          kind: 'checkpoint',
          color: '#fbbf24',
        });
        if (!isFinalP2P) {
          actors.push({ x: ncp.x, z: ncp.z, heading: 0, kind: 'next-checkpoint', color: '#38bdf8' });
        }
      }
    } else {
      RACE_EVENTS.forEach((ev) => actors.push({ x: ev.mapPos.x, z: ev.mapPos.z, heading: 0, kind: 'event' }));
      this.cityRacers.forEach((cr) =>
        actors.push({
          x: cr.x,
          z: cr.z,
          heading: cr.heading,
          kind: 'city-racer',
          color: cr.defeated ? '#10b981' : cr.racer.accentColor,
        })
      );
      if (this.activeWaypoint) {
        const wp = this.activeWaypoint;
        const playerMoved = Math.hypot(this.px - this.lastRoutePlayerX, this.pz - this.lastRoutePlayerZ);
        const targetMoved = Math.hypot(wp.x - this.lastRouteTargetX, wp.z - this.lastRouteTargetZ);
        if (
          this.cachedWaypointRoute.length < 2 ||
          playerMoved > 22 ||
          targetMoved > 18 ||
          this.routeRecomputeTimer >= 1.0
        ) {
          this.cachedWaypointRoute = computeGpsRoute(this.px, this.pz, wp.x, wp.z);
          this.lastRoutePlayerX = this.px;
          this.lastRoutePlayerZ = this.pz;
          this.lastRouteTargetX = wp.x;
          this.lastRouteTargetZ = wp.z;
          this.routeRecomputeTimer = 0;
        }
        actors.push({
          x: wp.x,
          z: wp.z,
          heading: 0,
          kind: 'waypoint',
          color: wp.color,
        });
      }
    }

    let raceHud: RaceHUDState | null = null;
    if (this.activeRace) {
      const ev = this.activeRace;
      const racers = this.buildSortedStandings(ev);
      const playerStanding = racers.find((r) => r.isPlayer);
      const cp = ev.checkpoints[this.playerCpIdx] ?? ev.checkpoints[0];
      const distToCp = Math.round(Math.hypot(this.px - cp.x, this.pz - cp.z));
      const totalInRace = this.getTotalCheckpointsInRace(ev);

      raceHud = {
        eventId: ev.id,
        eventName: ev.name,
        type: ev.type,
        introActive: this.raceIntroTimer > 0,
        introProgress: THREE.MathUtils.clamp(1 - this.raceIntroTimer / this.raceIntroDuration, 0, 1),
        countdown: Math.max(0, this.raceCountdown),
        elapsed: this.raceElapsed,
        currentLapTime: Math.max(0, this.raceElapsed - this.playerLapStartTime),
        lastLapTime: this.playerLastLapTime,
        bestLapTime: this.playerBestLapTime,
        lap: this.playerLap,
        totalLaps: ev.laps,
        checkpointIdx: this.playerCpIdx,
        checkpointsPassed: this.playerCheckpointsPassed,
        totalCheckpoints: ev.checkpoints.length,
        totalCheckpointsInRace: totalInRace,
        distToCheckpointM: this.playerFinished ? 0 : distToCp,
        wrongWay: this.raceWrongWay,
        raceNotice: this.raceNotice,
        rallyNote: ev.type === 'Off-Road' && !this.playerFinished ? this.computeRallyPaceNote(ev) : null,
        position: playerStanding ? playerStanding.position : 1,
        totalRacers: racers.length,
        finished: this.playerFinished,
        finishPosition: this.playerFinishPos,
        rewardEarned: this.playerFinished
          ? Math.round(ev.reward * (this.playerFinishPos === 1 ? 1 : this.playerFinishPos === 2 ? 0.55 : this.playerFinishPos === 3 ? 0.3 : 0.15))
          : 0,
        racers,
        routePoints: ev.routePath,
        closed: ev.closed,
      };
    }

    const surfaceLabels: Record<string, string> = {
      highway: 'Rodovia',
      asphalt: 'Asfalto',
      cobble: 'Paralelepípedo',
      runway: 'Pista Aeroporto',
      racetrack: 'Autódromo',
      dirt: 'Estrada de Terra',
      grass: 'Off-road',
      sand: 'Areia',
    };

    void stats;
    let nearestPoliceHp: number | null = null;
    if (this.policeActive) {
      let bestD = Infinity;
      for (const u of this.policeUnits) {
        if (u.destroyed) continue;
        const d = Math.hypot(this.px - u.x, this.pz - u.z);
        if (d < bestD) {
          bestD = d;
          nearestPoliceHp = Math.round(u.hp ?? 100);
        }
      }
    }

    this.callbacks.onHudUpdate({
      speedKmh,
      rpmNorm,
      gear,
      nitro: Math.round(this.nitro),
      playerHealth: Math.round(this.playerHp),
      isDrifting: this.isDrifting,
      isBoosting: this.isBoosting,
      currentCity: drivingRegion.label,
      regionId: drivingRegion.id,
      surface: surfaceLabels[getSurfaceAt(this.px, this.pz)] ?? 'Asfalto',
      playerX: this.px,
      playerZ: this.pz,
      playerHeading: this.pHeading,
      nearGarage,
      nearDealership,
      nearGasStation,
      gasNotice: this.gasNotice,
      takedownActive: this.takedownTimer > 0,
      takedownReward: this.takedownReward,
      crashActive: this.crashTimer > 0,
      crashKind: this.crashKind,
      crashLabel: this.crashLabel,
      nearEventId,
      nearRacerId,
      race: raceHud,
      police: {
        active: this.policeActive,
        heat: this.policeHeat,
        evadeProgress: Math.min(100, (this.evadeTimer / 6.5) * 100),
        bustedProgress: Math.min(100, (this.bustedTimer / 4.8) * 100),
        status: this.policeStatus,
        takedowns: this.policeTakedowns,
        targetHp: nearestPoliceHp,
        targetMaxHp: 100,
      },
      minimapActors: actors,
      waypointRoute: this.activeWaypoint && !this.activeRace ? this.cachedWaypointRoute : [],
      cityRacerPositions: this.cityRacers.map((cr) => ({
        id: cr.racer.id,
        x: cr.x,
        z: cr.z,
        heading: cr.heading,
      })),
      collectibles: this.getCollectiblesSnapshot(),
      clockText: this.atmState.clockText,
      timeOfDay: this.timeOfDay,
      fogLevel: this.fogLevel,
      dynamicWeather: this.dynamicWeatherEnabled,
    });
  }

  private computeRallyPaceNote(ev: RaceEvent): RallyPaceNote {
    const pts = ev.routePath.length >= 3 ? ev.routePath : ev.checkpoints;
    const n = pts.length;

    // Locate nearest forward-aligned route index near the player
    let nearIdx = 0;
    let bestScore = Infinity;
    for (let i = 0; i < n; i++) {
      const d = Math.hypot(pts[i].x - this.px, pts[i].z - this.pz);
      if (d > 140 && bestScore < 140) continue;
      let pen = 0;
      if (i < n - 1 || ev.closed) {
        const nx = pts[(i + 1) % n];
        const segAng = Math.atan2(nx.x - pts[i].x, nx.z - pts[i].z);
        if (Math.abs(wrapAngle(segAng - this.pHeading)) > Math.PI * 0.6) pen = 35;
      }
      if (d + pen < bestScore) {
        bestScore = d + pen;
        nearIdx = i;
      }
    }

    // Measure upcoming surface mix over the next ~110m
    let dirtCount = 0;
    let pavedCount = 0;
    let walkDist = 0;
    const maxSteps = Math.min(n - 1, 24);
    for (let s = 0; s < maxSteps && walkDist < 120; s++) {
      const idx = ev.closed ? (nearIdx + s) % n : Math.min(n - 1, nearIdx + s);
      const nextIdx = ev.closed ? (idx + 1) % n : Math.min(n - 1, idx + 1);
      walkDist += Math.hypot(pts[nextIdx].x - pts[idx].x, pts[nextIdx].z - pts[idx].z);
      const surf = getSurfaceAt(pts[idx].x, pts[idx].z);
      if (surf === 'dirt' || surf === 'grass') dirtCount++;
      else pavedCount++;
    }
    const surfaceLabel: RallyPaceNote['surfaceLabel'] =
      dirtCount > 0 && pavedCount > 0 ? 'Misto' : dirtCount > 0 ? 'Terra' : 'Asfalto';

    // Check remaining distance to finish on open rally stages
    if (!ev.closed) {
      let remToEnd = 0;
      for (let i = nearIdx; i < n - 1; i++) {
        remToEnd += Math.hypot(pts[i + 1].x - pts[i].x, pts[i + 1].z - pts[i].z);
      }
      if (remToEnd < 115 && this.playerCpIdx >= ev.checkpoints.length - 2) {
        return {
          direction: 'finish',
          severity: 6,
          callText: 'Chegada à Frente · Acelera!',
          distanceM: Math.max(10, Math.round(remToEnd)),
          surfaceLabel,
        };
      }
    }

    // Scan ahead up to 230m grouping continuous curves into crisp co-driver calls
    interface DetectedTurn {
      direction: 'left' | 'right';
      severity: 1 | 2 | 3 | 4 | 5;
      distanceM: number;
      label: string;
    }
    const turns: DetectedTurn[] = [];
    let cumDist = 0;
    let curSign = 0;
    let curSum = 0;
    let curStartDist = 0;

    const flushTurn = () => {
      const absDeg = (Math.abs(curSum) * 180) / Math.PI;
      if (curSign !== 0 && absDeg >= 16) {
        const direction: 'left' | 'right' = curSign > 0 ? 'left' : 'right';
        const dirWord = direction === 'left' ? 'Esquerda' : 'Direita';
        let severity: 1 | 2 | 3 | 4 | 5 = 5;
        let desc = 'Aberta';
        if (absDeg >= 115) {
          severity = 1;
          desc = 'Grampo!';
        } else if (absDeg >= 82) {
          severity = 2;
          desc = 'Muito Fechada';
        } else if (absDeg >= 54) {
          severity = 3;
          desc = 'Fechada';
        } else if (absDeg >= 32) {
          severity = 4;
          desc = 'Média';
        }
        turns.push({
          direction,
          severity,
          distanceM: Math.max(10, Math.round(curStartDist / 5) * 5),
          label: `${dirWord} ${severity} · ${desc}`,
        });
      }
      curSign = 0;
      curSum = 0;
    };

    const segLimit = ev.closed ? Math.min(n - 1, 28) : Math.min(n - 2 - nearIdx, 28);
    for (let s = 0; s < segLimit && cumDist < 235; s++) {
      const i0 = ev.closed ? (nearIdx + s) % n : nearIdx + s;
      const i1 = ev.closed ? (i0 + 1) % n : i0 + 1;
      const i2 = ev.closed ? (i0 + 2) % n : i0 + 2;
      const pA = pts[i0];
      const pB = pts[i1];
      const pC = pts[i2];
      const segLen = Math.hypot(pB.x - pA.x, pB.z - pA.z);
      const a0 = Math.atan2(pB.x - pA.x, pB.z - pA.z);
      const a1 = Math.atan2(pC.x - pB.x, pC.z - pB.z);
      const dAng = wrapAngle(a1 - a0);
      const sgn = Math.abs(dAng) > 0.09 ? Math.sign(dAng) : 0;

      if (sgn === 0) {
        if (curSign !== 0 && cumDist - curStartDist > 26) {
          flushTurn();
        }
      } else if (curSign === 0) {
        curSign = sgn;
        curSum = dAng;
        curStartDist = cumDist + segLen * 0.5;
      } else if (sgn === curSign) {
        curSum += dAng;
      } else {
        flushTurn();
        curSign = sgn;
        curSum = dAng;
        curStartDist = cumDist + segLen * 0.5;
      }
      cumDist += segLen;
    }
    flushTurn();

    if (turns.length === 0) {
      return {
        direction: 'straight',
        severity: 6,
        callText: 'Reta Rápida · Pé embaixo',
        distanceM: Math.max(40, Math.round(cumDist / 10) * 10),
        surfaceLabel,
      };
    }

    const first = turns[0];
    const second = turns[1];
    return {
      direction: first.direction,
      severity: first.severity,
      callText: first.label,
      distanceM: first.distanceM,
      surfaceLabel,
      nextCallText: second ? `${second.label} (${second.distanceM}m)` : undefined,
    };
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.stopLoop();
    window.removeEventListener('resize', this.onResizeBound);
    window.removeEventListener('keydown', this.onKeyDownBound);
    window.removeEventListener('keyup', this.onKeyUpBound);
    this.renderer.domElement.removeEventListener('pointerdown', this.onPointerDownBound);
    window.removeEventListener('pointermove', this.onPointerMoveBound);
    window.removeEventListener('pointerup', this.onPointerUpBound);
    window.removeEventListener('pointercancel', this.onPointerUpBound);
    this.renderer.domElement.removeEventListener('wheel', this.onWheelBound);
    this.renderer.domElement.removeEventListener('webglcontextlost', this.onContextLostBound);
    this.renderer.domElement.removeEventListener('webglcontextrestored', this.onContextRestoredBound);

    if (this.rallySignAssets) {
      this.rallySignAssets.postGeo.dispose();
      this.rallySignAssets.boardGeo.dispose();
      this.rallySignAssets.postMat.dispose();
      this.rallySignAssets.leftMat.dispose();
      this.rallySignAssets.rightMat.dispose();
      this.rallySignAssets.leftTex.dispose();
      this.rallySignAssets.rightTex.dispose();
      this.rallySignAssets.coneGeo.dispose();
      this.rallySignAssets.coneMat.dispose();
      this.rallySignAssets = null;
    }

    this.shardGeo?.dispose();
    this.shardGeo = null;
    this.smashShards.forEach((sh) => {
      this.world.worldGroup.remove(sh.mesh);
      (sh.mesh.material as THREE.Material).dispose();
    });
    this.smashShards = [];

    this.clearRaceOpponents();
    this.disposeCutsceneCars();
    this.traffic.forEach((tr) => {
      this.world.worldGroup.remove(tr.rig.root);
      disposeCarRig(tr.rig);
    });
    this.traffic = [];
    this.pedestrians?.dispose();
    this.pedestrians = null;
    const disposeObjectTree = (obj: THREE.Object3D) => {
      obj.traverse((child) => {
        if ((child as THREE.Mesh).isMesh) {
          const m = child as THREE.Mesh;
          m.geometry?.dispose();
          const mats = Array.isArray(m.material) ? m.material : [m.material];
          mats.forEach((mat) => {
            if (!mat) return;
            const std = mat as THREE.MeshStandardMaterial;
            std.map?.dispose();
            std.emissiveMap?.dispose();
            mat.dispose();
          });
        }
      });
    };

    const disposedGeos = new Set<THREE.BufferGeometry>();
    this.clearExplosionVfx();
    this.landmarkBeacons.forEach((b) => {
      this.world.worldGroup.remove(b.group);
      b.group.traverse((child) => {
        if ((child as THREE.Mesh).isMesh) {
          const m = child as THREE.Mesh;
          if (m.geometry && !disposedGeos.has(m.geometry)) {
            disposedGeos.add(m.geometry);
            m.geometry.dispose();
          }
          const mats = Array.isArray(m.material) ? m.material : [m.material];
          mats.forEach((mat) => mat?.dispose());
        }
      });
    });
    this.landmarkBeacons = [];
    this.rearLightEffects.dispose();
    this.policeUnits.forEach((u) => {
      this.world.worldGroup.remove(u.rig.root);
      if (u.hpBarGroup) {
        u.rig.root.remove(u.hpBarGroup);
        u.hpBarGroup.traverse((child) => {
          if ((child as THREE.Mesh).isMesh) {
            const m = child as THREE.Mesh;
            if (m.geometry && !disposedGeos.has(m.geometry)) {
              disposedGeos.add(m.geometry);
              m.geometry.dispose();
            }
            const mats = Array.isArray(m.material) ? m.material : [m.material];
            mats.forEach((mat) => mat?.dispose());
          }
        });
      }
      disposeCarRig(u.rig);
    });
    this.policeUnits = [];
    this.cityRacers.forEach((cr, idx) => {
      this.world.worldGroup.remove(cr.rig.root);
      disposeCarRig(cr.rig);
      this.world.worldGroup.remove(cr.beaconGroup);
      if (idx === 0) {
        cr.diamondMesh.geometry.dispose();
        cr.ringMesh.geometry.dispose();
        cr.beamMesh.geometry.dispose();
      }
      cr.diamondMat.dispose();
      cr.ringMat.dispose();
      cr.beamMat.dispose();
    });
    this.cityRacers = [];
    this.scene.remove(this.playerRig.root);
    disposeCarRig(this.playerRig);
    if (this.garageRig) {
      this.world.garageGroup.remove(this.garageRig.root);
      disposeCarRig(this.garageRig);
      this.garageRig = null;
    }
    clearExperimentalVehicleModels();

    if (this.skidMesh) {
      this.skidMesh.geometry.dispose();
      (this.skidMesh.material as THREE.Material).dispose();
      this.skidMesh = null;
    }
    this.particles.forEach((p, idx) => {
      this.scene.remove(p.mesh);
      if (idx === 0) p.mesh.geometry.dispose();
      (p.mesh.material as THREE.Material).dispose();
    });
    this.particles = [];

    disposeObjectTree(this.checkpointGate);
    disposeObjectTree(this.nextCheckpointBeacon);
    disposeObjectTree(this.startFinishGate);
    disposeObjectTree(this.finishMarker);
    disposeObjectTree(this.waypointBeaconGroup);
    if (this.trackRouteLine) {
      this.trackRouteLine.geometry.dispose();
      (this.trackRouteLine.material as THREE.Material).dispose();
      this.trackRouteLine = null;
    }
    if (this.scene.environment) {
      this.scene.environment.dispose();
      this.scene.environment = null;
    }

    this.audio.dispose();
    this.world.dispose();
    this.textures.dispose();
    if (this.bloomPass) {
      this.bloomPass.dispose();
      this.bloomPass = null;
    }
    if (this.composer) {
      this.composer.dispose();
      this.composer = null;
    }
    this.renderer.dispose();
    this.renderer.forceContextLoss();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}

export const MAP_DATA = { CITIES, LANDMARKS, RACE_EVENTS, VEHICLES };
export type { Vec2 };
