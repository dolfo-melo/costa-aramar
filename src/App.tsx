/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Camera,
  Car,
  ChevronDown,
  ChevronUp,
  CloudFog,
  Flag,
  Gamepad2,
  Images,
  Map as MapIcon,
  MapPin,
  Megaphone,
  Moon,
  MoreHorizontal,
  Pause,
  Play,
  Radio as RadioIcon,
  RotateCcw,
  ArrowDownToLine,
  ShieldAlert,
  SkipBack,
  SkipForward,
  Sun,
  Sunset,
  Trophy,
  Volume2,
  VolumeX,
  Wrench,
  X,
} from 'lucide-react';
import { ChampionshipPanel } from './components/ChampionshipPanel';
import { DealershipPanel } from './components/DealershipPanel';
import { GalleryModal } from './components/GalleryModal';
import { GaragePanel } from './components/GaragePanel';
import { IntroCutsceneOverlay } from './components/IntroCutsceneOverlay';
import { MapModal } from './components/MapModal';
import { Minimap } from './components/Minimap';
import { PauseModal } from './components/PauseModal';
import { RaceLoadingOverlay } from './components/RaceLoadingOverlay';
import { RacerChallengeModal } from './components/RacerChallengeModal';
import { RadioModal } from './components/RadioModal';
import { RallyPaceNoteHud } from './components/RallyPaceNoteHud';
import { ScreenLoadingOverlay } from './components/ScreenLoadingOverlay';
import { SplashScreen } from './components/SplashScreen';
import { StarterSelectOverlay } from './components/StarterSelectOverlay';
import { TouchControls, type TouchActionKey } from './components/TouchControls';
import {
  AramarEngine,
  type FogLevel,
  type GarageCameraPreset,
  type GarageFraming,
  type HudSnapshot,
  type MapWaypoint,
  type RaceChallengeOverride,
  type RacerProgress,
  type TimeOfDay,
  type VenueCutsceneKind,
  type VenueCutsceneState,
} from './game/engine';
import {
  CITY_RACERS,
  applyChampionshipRoundResult,
  createChampionship,
  getChampionshipEventById,
  sortChampionshipStandings,
  type ChampionshipLength,
  type ChampionshipState,
  type CityRacer,
} from './game/championshipsData';
import { GameRadio, type RadioState } from './game/radio';
import {
  SPORTS_UNLOCK_BY_EVENT,
  STARTER_BUDGET,
  VEHICLES,
  createDefaultConfig,
  getUnlockedVehiclesForEvent,
  getVehicleById,
  getVehicleUnlockHint,
  isVehicleUnlocked,
  pickRandomStarterVehicles,
  type VehicleConfig,
  type VehicleSpec,
} from './game/vehiclesData';
import { DEFAULT_SPAWN, PHOTO_SPOTS, RACE_EVENTS, type PhotoSpot, type RaceEvent } from './game/worldLayout';

type UIOverlay =
  | 'none'
  | 'title'
  | 'cutscene'
  | 'starter'
  | 'pause'
  | 'garage'
  | 'dealership'
  | 'venue-cutscene'
  | 'map'
  | 'gallery'
  | 'radio'
  | 'challenge'
  | 'championship';
type TouchControlKey = 'throttle' | 'brake' | 'left' | 'right' | 'drift' | 'nitro';

const EMPTY_TOUCH: Record<TouchControlKey, boolean> = {
  throttle: false,
  brake: false,
  left: false,
  right: false,
  drift: false,
  nitro: false,
};

interface DeviceLayout {
  width: number;
  height: number;
  isPortrait: boolean;
  isTablet: boolean;
  hasTouch: boolean;
}

function getDeviceLayout(): DeviceLayout {
  if (typeof window === 'undefined') {
    return { width: 1280, height: 800, isPortrait: false, isTablet: false, hasTouch: false };
  }
  const width = window.innerWidth;
  const height = window.innerHeight;
  const isPortrait = height > width;
  const hasTouch =
    window.matchMedia('(pointer: coarse)').matches ||
    (typeof navigator !== 'undefined' && navigator.maxTouchPoints > 0) ||
    'ontouchstart' in window;
  const mobileUA = typeof navigator !== 'undefined' && /iPhone|iPod|Android.*Mobile/i.test(navigator.userAgent);
  const isTablet = Math.min(width, height) >= 600 && !mobileUA;
  return { width, height, isPortrait, isTablet, hasTouch };
}

interface SaveData {
  hasStarted: boolean;
  credits: number;
  ownedIds: string[];
  activeVehicleId: string;
  configs: Record<string, VehicleConfig>;
  wonEvents: string[];
  defeatedRacers: Record<string, ChampionshipLength[]>;
  activeChampionship: ChampionshipState | null;
  collectiblesFound?: number;
  unlockedVehicleIds?: string[];
  smashedBillboardIds?: string[];
  jumpedRampIds?: string[];
  bestJumpMeters?: number;
  speedTrapRecords?: Record<string, number>;
}

const SAVE_KEY = 'mancos-e-furiosos-save-v1';
const PHOTOS_KEY = 'mancos-e-furiosos-photos-v1';

function loadPhotos(): Record<string, string> {
  try {
    const raw = window.localStorage.getItem(PHOTOS_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return {};
    const out: Record<string, string> = {};
    Object.entries(parsed as Record<string, unknown>).forEach(([k, v]) => {
      if (typeof v === 'string' && v.startsWith('data:image/')) {
        out[k] = v;
      }
    });
    return out;
  } catch {
    return {};
  }
}

function savePhotos(photos: Record<string, string>): void {
  try {
    window.localStorage.setItem(PHOTOS_KEY, JSON.stringify(photos));
  } catch {
    // Ignore storage quota errors safely; photos stay usable in current session
  }
}

function createEmptySave(): SaveData {
  const displayCar = getVehicleById('guara-brisa');
  return {
    hasStarted: false,
    credits: STARTER_BUDGET,
    ownedIds: [],
    activeVehicleId: displayCar.id,
    configs: {},
    wonEvents: [],
    defeatedRacers: {},
    activeChampionship: null,
    collectiblesFound: 0,
    unlockedVehicleIds: [],
    smashedBillboardIds: [],
    jumpedRampIds: [],
    bestJumpMeters: 0,
    speedTrapRecords: {},
  };
}

const VALID_VEHICLE_IDS = new Set(VEHICLES.map((v) => v.id));

function sanitizeVehicleConfig(spec: VehicleSpec, raw: unknown): VehicleConfig {
  const def = createDefaultConfig(spec);
  if (!raw || typeof raw !== 'object') return def;
  const r = raw as Partial<VehicleConfig>;
  const rawUp: Partial<VehicleConfig['upgrades']> =
    r.upgrades && typeof r.upgrades === 'object' ? r.upgrades : {};
  const clampUpgrade = (n: unknown) =>
    typeof n === 'number' && Number.isFinite(n) ? Math.max(0, Math.min(3, Math.round(n))) : 0;

  return {
    paintColor: typeof r.paintColor === 'string' && r.paintColor ? r.paintColor : def.paintColor,
    paintFinish:
      r.paintFinish === 'metallic' || r.paintFinish === 'matte' || r.paintFinish === 'gloss' || r.paintFinish === 'pearl'
        ? r.paintFinish
        : def.paintFinish,
    bodyKit:
      r.bodyKit === 'stock' || r.bodyKit === 'street' || r.bodyKit === 'wide' ? r.bodyKit : def.bodyKit,
    rimStyle:
      r.rimStyle === 'stock' || r.rimStyle === 'spoke5' || r.rimStyle === 'mesh' || r.rimStyle === 'turbo'
        ? r.rimStyle
        : def.rimStyle,
    rimColor: typeof r.rimColor === 'string' && r.rimColor ? r.rimColor : def.rimColor,
    spoiler:
      r.spoiler === 'none' || r.spoiler === 'lip' || r.spoiler === 'gt' || r.spoiler === 'wing'
        ? r.spoiler
        : def.spoiler,
    decal:
      r.decal === 'none' || r.decal === 'stripe' || r.decal === 'side' || r.decal === 'number'
        ? r.decal
        : def.decal,
    decalColor: typeof r.decalColor === 'string' && r.decalColor ? r.decalColor : def.decalColor,
    headlightColor:
      r.headlightColor === 'white' ||
      r.headlightColor === 'yellow' ||
      r.headlightColor === 'ice' ||
      r.headlightColor === 'purple'
        ? r.headlightColor
        : def.headlightColor,
    neonColor: typeof r.neonColor === 'string' && r.neonColor ? r.neonColor : def.neonColor,
    windowTint:
      typeof r.windowTint === 'number' && Number.isFinite(r.windowTint)
        ? Math.max(0.25, Math.min(0.95, r.windowTint))
        : def.windowTint,
    upgrades: {
      engine: clampUpgrade(rawUp.engine),
      transmission: clampUpgrade(rawUp.transmission),
      suspension: clampUpgrade(rawUp.suspension),
      brakes: clampUpgrade(rawUp.brakes),
      turbo: clampUpgrade(rawUp.turbo),
    },
  };
}

function loadSave(): SaveData {
  const empty = createEmptySave();
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return empty;
    const parsed = JSON.parse(raw) as Partial<SaveData>;
    const rawOwned = Array.isArray(parsed.ownedIds) ? parsed.ownedIds : [];
    const ownedIds = Array.from(
      new Set(rawOwned.filter((id): id is string => typeof id === 'string' && VALID_VEHICLE_IDS.has(id)))
    );
    const hasStarted =
      typeof parsed.hasStarted === 'boolean' ? parsed.hasStarted && ownedIds.length > 0 : ownedIds.length > 0;
    if (!hasStarted || ownedIds.length === 0) return empty;

    const activeVehicleId =
      typeof parsed.activeVehicleId === 'string' && ownedIds.includes(parsed.activeVehicleId)
        ? parsed.activeVehicleId
        : ownedIds[0];

    const rawConfigs =
      parsed.configs && typeof parsed.configs === 'object' ? (parsed.configs as Record<string, unknown>) : {};
    const configs: Record<string, VehicleConfig> = {};
    for (const id of ownedIds) {
      const spec = getVehicleById(id);
      configs[id] = sanitizeVehicleConfig(spec, rawConfigs[id]);
    }

    const wonEvents = Array.isArray(parsed.wonEvents)
      ? parsed.wonEvents.filter((id): id is string => typeof id === 'string')
      : [];
    const baseUnlocked = Array.isArray(parsed.unlockedVehicleIds)
      ? parsed.unlockedVehicleIds.filter(
          (id): id is string => typeof id === 'string' && VALID_VEHICLE_IDS.has(id)
        )
      : [];
    // Retroactively unlock Sports cars for Autódromo races already won
    wonEvents.forEach((evId) => {
      const unlockedIds = getUnlockedVehiclesForEvent(evId, baseUnlocked);
      unlockedIds.forEach((id) => {
        if (!baseUnlocked.includes(id)) {
          baseUnlocked.push(id);
        }
      });
    });

    return {
      hasStarted: true,
      credits:
        typeof parsed.credits === 'number' && Number.isFinite(parsed.credits)
          ? Math.max(0, Math.round(parsed.credits))
          : STARTER_BUDGET,
      ownedIds,
      activeVehicleId,
      configs,
      wonEvents,
      defeatedRacers:
        parsed.defeatedRacers && typeof parsed.defeatedRacers === 'object'
          ? (parsed.defeatedRacers as Record<string, ChampionshipLength[]>)
          : {},
      activeChampionship:
        parsed.activeChampionship &&
        typeof parsed.activeChampionship === 'object' &&
        Array.isArray(parsed.activeChampionship.eventIds)
          ? parsed.activeChampionship
          : null,
      collectiblesFound:
        typeof parsed.collectiblesFound === 'number' && Number.isFinite(parsed.collectiblesFound)
          ? Math.max(0, Math.round(parsed.collectiblesFound))
          : 0,
      unlockedVehicleIds: Array.from(new Set(baseUnlocked)),
      smashedBillboardIds: Array.isArray(parsed.smashedBillboardIds)
        ? Array.from(new Set(parsed.smashedBillboardIds.filter((id): id is string => typeof id === 'string')))
        : [],
      jumpedRampIds: Array.isArray(parsed.jumpedRampIds)
        ? Array.from(new Set(parsed.jumpedRampIds.filter((id): id is string => typeof id === 'string')))
        : [],
      bestJumpMeters:
        typeof parsed.bestJumpMeters === 'number' && Number.isFinite(parsed.bestJumpMeters)
          ? Math.max(0, Math.round(parsed.bestJumpMeters))
          : 0,
      speedTrapRecords:
        parsed.speedTrapRecords && typeof parsed.speedTrapRecords === 'object'
          ? Object.fromEntries(
              Object.entries(parsed.speedTrapRecords as Record<string, unknown>).filter(
                (entry): entry is [string, number] =>
                  typeof entry[0] === 'string' && typeof entry[1] === 'number' && Number.isFinite(entry[1])
              )
            )
          : {},
    };
  } catch {
    return empty;
  }
}

function formatRaceTime(sec: number): string {
  const mins = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  const tenths = Math.floor((sec % 1) * 10);
  return `${String(mins).padStart(2, '0')}:${String(s).padStart(2, '0')}.${tenths}`;
}

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<AramarEngine | null>(null);
  const radioRef = useRef<GameRadio | null>(null);

  const [save, setSave] = useState<SaveData>(() => loadSave());
  const [capturedPhotos, setCapturedPhotos] = useState<Record<string, string>>(() => loadPhotos());
  const [photoFlash, setPhotoFlash] = useState(false);
  const [overlay, setOverlay] = useState<UIOverlay>('title');
  const [timeOfDay, setTimeOfDay] = useState<TimeOfDay>('sunset');
  const [fogLevel, setFogLevel] = useState<FogLevel>('medium');
  const [dynamicWeather, setDynamicWeather] = useState(true);
  const [audioOn, setAudioOn] = useState(true);
  const [radioState, setRadioState] = useState<RadioState | null>(null);
  const [previewSpec, setPreviewSpec] = useState<VehicleSpec>(() => getVehicleById(loadSave().activeVehicleId));
  const [toast, setToast] = useState<string | null>(null);
  const [showMobileStandings, setShowMobileStandings] = useState(false);
  const [showPhoneMenu, setShowPhoneMenu] = useState(false);
  const [rearView, setRearView] = useState(false);
  const [engineReady, setEngineReady] = useState(false);
  const [phoneMenuTab, setPhoneMenuTab] = useState<'drive' | 'world' | 'audio'>('drive');
  useEffect(() => { if (overlay !== 'none') setShowPhoneMenu(false); }, [overlay]);
  const [touchActive, setTouchActive] = useState<Record<TouchControlKey, boolean>>(EMPTY_TOUCH);
  const [device, setDevice] = useState<DeviceLayout>(() => getDeviceLayout());
  const [experimentalVehicleModels, setExperimentalVehicleModels] = useState(false);
  const [touchOverride, setTouchOverride] = useState<boolean | null>(null);
  const [garageAutoSpin, setGarageAutoSpin] = useState(true);
  const [challengeRacer, setChallengeRacer] = useState<CityRacer | null>(null);
  const [waypoint, setWaypoint] = useState<MapWaypoint | null>(null);
  const [raceResult, setRaceResult] = useState<{
    event: RaceEvent;
    position: number;
    timeSec: number;
    reward: number;
    bestLapSec: number | null;
    standings: RacerProgress[];
    championshipSummary?: {
      championship: ChampionshipState;
      pointsEarned: number;
      playerFinalRank: number;
      justCompleted: boolean;
      bonusAwarded: number;
    };
    unlockedVehicles?: VehicleSpec[];
  } | null>(null);
  const [loadingRace, setLoadingRace] = useState<{
    event: RaceEvent;
    carPhotoUrl: string | null;
    challenge?: RaceChallengeOverride;
  } | null>(null);
  const [screenLoading, setScreenLoading] = useState<{
    title: string;
    subtitle: string;
    tip: string;
    durationMs: number;
    targetOverlay: UIOverlay;
    targetMode: 'title' | 'freeroam' | 'garage';
    previewActive?: boolean;
    exitVenueKind?: VenueCutsceneKind;
    startup?: boolean;
  } | null>({
    title: 'Mancos e Furiosos',
    subtitle: 'Costa de Aramar',
    tip: `Carregando 4 cidades, pista do aeroporto e ${VEHICLES.length} veículos nacionais.`,
    durationMs: 820,
    startup: true,
    targetOverlay: 'title',
    targetMode: 'title',
  });

  const [hud, setHud] = useState<HudSnapshot>({
    speedKmh: 0,
    rpmNorm: 0.14,
    gear: 1,
    nitro: 100,
    playerHealth: 100,
    isDrifting: false,
    isBoosting: false,
    currentCity: 'Aramar',
    surface: 'Asfalto',
    playerX: DEFAULT_SPAWN.x,
    playerZ: DEFAULT_SPAWN.z,
    playerHeading: DEFAULT_SPAWN.heading,
    nearGarage: false,
    nearDealership: false,
    nearGasStation: false,
    gasNotice: null,
    nearEventId: null,
    nearRacerId: null,
    race: null,
    police: {
      active: false,
      heat: 1,
      evadeProgress: 0,
      bustedProgress: 0,
      status: 'none',
      takedowns: 0,
      targetHp: null,
      targetMaxHp: 100,
    },
    takedownActive: false,
    takedownReward: 1500,
    crashActive: false,
    crashKind: null,
    crashLabel: '',
    minimapActors: [],
    waypointRoute: [],
    cityRacerPositions: [],
    collectibles: [],
  });

  const [confirmNewGame, setConfirmNewGame] = useState(false);
  const [cutsceneState, setCutsceneState] = useState({ sceneIdx: 0, sceneProgress: 0 });
  const [starterChoices, setStarterChoices] = useState<VehicleSpec[]>(() => pickRandomStarterVehicles(3));
  const [selectedStarterId, setSelectedStarterId] = useState<string>(() => starterChoices[0]?.id ?? 'guara-brisa');
  const [starterPaint, setStarterPaint] = useState<string>(() => starterChoices[0]?.defaultColor ?? '#f59e0b');
  const starterChoicesRef = useRef<VehicleSpec[]>(starterChoices);
  starterChoicesRef.current = starterChoices;
  const activeChampRef = useRef<ChampionshipState | null>(save.activeChampionship);
  activeChampRef.current = save.activeChampionship;
  const racingInChampRef = useRef(false);
  const [venueCutscene, setVenueCutscene] = useState<VenueCutsceneState | null>(null);
  const activeSpecRef = useRef<VehicleSpec>(getVehicleById(save.activeVehicleId));
  const activeConfigRef = useRef<VehicleConfig>(
    save.configs[save.activeVehicleId] ?? createDefaultConfig(getVehicleById(save.activeVehicleId))
  );
  activeSpecRef.current = getVehicleById(save.activeVehicleId);
  activeConfigRef.current = save.configs[save.activeVehicleId] ?? createDefaultConfig(activeSpecRef.current);

  // Sync defeated city racer beacons whenever save updates
  useEffect(() => {
    const defeatedIds = Object.entries(save.defeatedRacers)
      .filter(([, lens]) => lens && lens.length > 0)
      .map(([id]) => id);
    engineRef.current?.setDefeatedRacers(defeatedIds);
  }, [save.defeatedRacers]);

  // Sync active GPS waypoint beacon in 3D world & minimap
  useEffect(() => {
    engineRef.current?.setWaypoint(waypoint);
  }, [waypoint]);

  // Persist save changes to local session storage (wipe on reset until starter car is purchased)
  useEffect(() => {
    try {
      if (save.hasStarted && save.ownedIds.length > 0) {
        localStorage.setItem(SAVE_KEY, JSON.stringify(save));
      } else {
        localStorage.removeItem(SAVE_KEY);
      }
    } catch {
      // ignore storage quota errors
    }
  }, [save]);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((curr) => (curr === msg ? null : curr));
    }, 3200);
  }, []);

  const handleSetWaypoint = useCallback(
    (wp: MapWaypoint | null) => {
      setWaypoint(wp);
      engineRef.current?.playUiSfx();
      if (wp) showToast(`Marcado no minimapa: ${wp.label}`);
    },
    [showToast]
  );

  const handleReturnToRoad = useCallback(() => {
    engineRef.current?.resetCar();
    showToast('Retornou para a pista mais próxima.');
  }, [showToast]);

  // Auto-clear custom GPS waypoint upon arriving close to it
  useEffect(() => {
    if (!waypoint || waypoint.kind !== 'custom' || hud.race || overlay !== 'none') return;
    const dist = Math.hypot(hud.playerX - waypoint.x, hud.playerZ - waypoint.z);
    if (dist < 18) {
      setWaypoint(null);
      engineRef.current?.playUiSfx();
      showToast('Você chegou ao destino!');
    }
  }, [waypoint, hud.playerX, hud.playerZ, hud.race, overlay, showToast]);

  const lastRallyAlertRef = useRef<string>('');
  useEffect(() => {
    const note = hud.race?.rallyNote;
    if (!note || !hud.race || hud.race.introActive || hud.race.countdown > 0 || overlay !== 'none') {
      if (!hud.race) lastRallyAlertRef.current = '';
      return;
    }
    if (note.severity <= 3 && note.distanceM <= 125 && note.direction !== 'straight' && note.direction !== 'finish') {
      const key = `${hud.race.eventId}:${hud.race.lap}:${note.direction}:${note.severity}:${note.callText}`;
      if (lastRallyAlertRef.current !== key) {
        lastRallyAlertRef.current = key;
        engineRef.current?.playUiSfx();
      }
    }
  }, [hud.race, overlay]);

  const autoShowTouch = device.hasTouch || device.isPortrait || device.width < 1024;
  const showTouchHud = touchOverride ?? autoShowTouch;

  useEffect(() => {
    let timer: number | undefined;
    const syncLayout = () => setDevice(getDeviceLayout());
    const handleOrientationChange = () => {
      syncLayout();
      if (timer !== undefined) window.clearTimeout(timer);
      timer = window.setTimeout(syncLayout, 140);
    };
    const coarseMq = window.matchMedia('(pointer: coarse)');
    const screenOrientation = window.screen?.orientation;
    window.addEventListener('resize', syncLayout);
    window.addEventListener('orientationchange', handleOrientationChange);
    screenOrientation?.addEventListener?.('change', handleOrientationChange);
    coarseMq.addEventListener?.('change', syncLayout);
    return () => {
      if (timer !== undefined) window.clearTimeout(timer);
      window.removeEventListener('resize', syncLayout);
      window.removeEventListener('orientationchange', handleOrientationChange);
      screenOrientation?.removeEventListener?.('change', handleOrientationChange);
      coarseMq.removeEventListener?.('change', syncLayout);
    };
  }, []);

  const setTouchControl = useCallback((key: TouchActionKey | TouchControlKey, active: boolean) => {
    engineRef.current?.setTouchControl(key, active);
    setTouchActive((prev) => (prev[key] === active ? prev : { ...prev, [key]: active }));
  }, []);

  const handleSteerAxisChange = useCallback((axis: number | null) => {
    engineRef.current?.setTouchSteerAxis(axis);
  }, []);

  const releaseAllTouch = useCallback(() => {
    (Object.keys(EMPTY_TOUCH) as TouchControlKey[]).forEach((key) => {
      engineRef.current?.setTouchControl(key, false);
    });
    engineRef.current?.setTouchSteerAxis(null);
    engineRef.current?.setRearView(false);
    setRearView(false);
    setTouchActive(EMPTY_TOUCH);
  }, []);

  useEffect(() => {
    if (overlay !== 'none' || loadingRace !== null || screenLoading !== null || !showTouchHud) {
      releaseAllTouch();
    }
    const shouldPauseEngine =
      overlay === 'pause' ||
      overlay === 'map' ||
      overlay === 'radio' ||
      overlay === 'challenge' ||
      overlay === 'championship' ||
      loadingRace !== null ||
      screenLoading !== null;
    engineRef.current?.setPaused(shouldPauseEngine);
  }, [overlay, loadingRace, screenLoading, showTouchHud, releaseAllTouch]);

  useEffect(() => {
    const onBlur = () => releaseAllTouch();
    const onVisibility = () => {
      if (document.hidden) releaseAllTouch();
    };
    window.addEventListener('blur', onBlur);
    window.addEventListener('orientationchange', onBlur);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('blur', onBlur);
      window.removeEventListener('orientationchange', onBlur);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [releaseAllTouch]);

  // Initialize Three.js engine once
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const initialSave = loadSave();
    const activeSpec = getVehicleById(initialSave.activeVehicleId);
    const activeCfg = initialSave.configs[activeSpec.id] ?? createDefaultConfig(activeSpec);

    const engine = new AramarEngine(container, {
      onHudUpdate: (snapshot) => {
        setHud(snapshot);
        if (snapshot.timeOfDay) {
          setTimeOfDay((curr) => (curr === snapshot.timeOfDay ? curr : snapshot.timeOfDay!));
        }
        if (snapshot.fogLevel) {
          setFogLevel((curr) => (curr === snapshot.fogLevel ? curr : snapshot.fogLevel!));
        }
        if (typeof snapshot.dynamicWeather === 'boolean') {
          setDynamicWeather((curr) => (curr === snapshot.dynamicWeather ? curr : snapshot.dynamicWeather!));
        }
      },
      onRaceFinish: (event, position, timeSec, reward, bestLapSec, standings) => {
        const currentChamp = activeChampRef.current;
        const isChampRound =
          racingInChampRef.current &&
          currentChamp !== null &&
          !currentChamp.completed &&
          currentChamp.eventIds[currentChamp.currentRound] === event.id;

        if (isChampRound && currentChamp) {
          const { next, playerPointsEarned, playerFinalRank, justCompleted } = applyChampionshipRoundResult(
            currentChamp,
            event,
            standings,
            position,
            timeSec
          );
          const bonusAwarded = justCompleted && playerFinalRank === 1 ? next.bonusReward : 0;
          const finalChamp: ChampionshipState =
            bonusAwarded > 0 ? { ...next, bonusClaimed: true } : next;
          const prevUnlocked = save.unlockedVehicleIds ?? [];
          const rewardIds = position === 1 ? getUnlockedVehiclesForEvent(event.id, prevUnlocked) : [];
          const newlyUnlockedIds = rewardIds.filter((id) => !prevUnlocked.includes(id));
          const newlyUnlockedSpecs = newlyUnlockedIds.map((id) => getVehicleById(id));

          setRaceResult({
            event,
            position,
            timeSec,
            reward,
            bestLapSec,
            standings,
            championshipSummary: {
              championship: finalChamp,
              pointsEarned: playerPointsEarned,
              playerFinalRank,
              justCompleted,
              bonusAwarded,
            },
            unlockedVehicles: newlyUnlockedSpecs,
          });
          setSave((prev) => {
            const prevLens = prev.defeatedRacers[finalChamp.racerId] ?? [];
            const nextDefeated =
              bonusAwarded > 0 && !prevLens.includes(finalChamp.length)
                ? { ...prev.defeatedRacers, [finalChamp.racerId]: [...prevLens, finalChamp.length] }
                : prev.defeatedRacers;
            const currentUnlocked = prev.unlockedVehicleIds ?? [];
            const nextUnlocked = Array.from(new Set([...currentUnlocked, ...rewardIds]));
            return {
              ...prev,
              credits: prev.credits + reward + bonusAwarded,
              wonEvents:
                position === 1 && !prev.wonEvents.includes(event.id)
                  ? [...prev.wonEvents, event.id]
                  : prev.wonEvents,
              unlockedVehicleIds: nextUnlocked,
              activeChampionship: finalChamp,
              defeatedRacers: nextDefeated,
            };
          });
          if (bonusAwarded > 0) {
            showToast(`Campeão de ${finalChamp.championshipName}! Bônus +R$ ${bonusAwarded.toLocaleString('pt-BR')}`);
          }
          newlyUnlockedSpecs.forEach((sp) => {
            showToast(`🏆 Esportivo liberado: ${sp.brandName} ${sp.name}!`);
          });
        } else {
          const prevUnlocked = save.unlockedVehicleIds ?? [];
          const rewardIds = position === 1 ? getUnlockedVehiclesForEvent(event.id, prevUnlocked) : [];
          const newlyUnlockedIds = rewardIds.filter((id) => !prevUnlocked.includes(id));
          const newlyUnlockedSpecs = newlyUnlockedIds.map((id) => getVehicleById(id));

          setRaceResult({
            event,
            position,
            timeSec,
            reward,
            bestLapSec,
            standings,
            unlockedVehicles: newlyUnlockedSpecs,
          });
          setSave((prev) => {
            const currentUnlocked = prev.unlockedVehicleIds ?? [];
            const nextUnlocked = Array.from(new Set([...currentUnlocked, ...rewardIds]));
            return {
              ...prev,
              credits: prev.credits + reward,
              wonEvents:
                position === 1 && !prev.wonEvents.includes(event.id)
                  ? [...prev.wonEvents, event.id]
                  : prev.wonEvents,
              unlockedVehicleIds: nextUnlocked,
            };
          });
          newlyUnlockedSpecs.forEach((sp) => {
            showToast(`🏆 Esportivo liberado: ${sp.brandName} ${sp.name}!`);
          });
        }
      },
      onPoliceOutcome: (outcome, delta) => {
        setSave((prev) => ({
          ...prev,
          credits: Math.max(0, prev.credits + delta),
        }));
        if (outcome === 'takedown') {
          showToast(`Viatura destruída! +R$ ${delta.toLocaleString('pt-BR')}`);
        } else if (outcome === 'escaped') {
          showToast(`Fuga concluída! +R$ ${delta.toLocaleString('pt-BR')}`);
        } else {
          showToast(`Abordado pela polícia! Multa de R$ ${Math.abs(delta).toLocaleString('pt-BR')}`);
        }
      },
      onCutsceneUpdate: (sceneIdx, sceneProgress, finished) => {
        setCutsceneState({ sceneIdx, sceneProgress });
        if (finished) {
          const first = starterChoicesRef.current[0] ?? getVehicleById('guara-brisa');
          setSelectedStarterId(first.id);
          setStarterPaint(first.defaultColor);
          setOverlay('starter');
          engine.setMode('garage');
          const cfg = { ...createDefaultConfig(first), paintColor: first.defaultColor };
          engine.previewInGarage(first, cfg);
        }
      },
      onVenueCutsceneUpdate: (state, finished) => {
        if (!finished) {
          setVenueCutscene(state);
          return;
        }
        setVenueCutscene(null);
        if (!state) return;
        if (state.phase === 'enter') {
          if (state.kind === 'dealership') {
            setPreviewSpec(activeSpecRef.current);
            setOverlay('dealership');
          } else {
            setOverlay('garage');
          }
          engine.setMode('garage');
          engine.previewInGarage(activeSpecRef.current, activeConfigRef.current);
        } else {
          setOverlay('none');
        }
      },
      onPhotoSpotCaptured: (spotId, dataUrl, fromCheckpoint) => {
        setCapturedPhotos((prev) => {
          const next = { ...prev, [spotId]: dataUrl };
          savePhotos(next);
          return next;
        });
        if (fromCheckpoint) {
          setPhotoFlash(true);
          window.setTimeout(() => setPhotoFlash(false), 240);
        }
      },
      onCollectibleFound: (item) => {
        setSave((prev) => {
          const prevUnlocked = prev.unlockedVehicleIds ?? [];
          const nextUnlocked =
            item.kind === 'vehicle' && item.vehicleId && !prevUnlocked.includes(item.vehicleId)
              ? [...prevUnlocked, item.vehicleId]
              : prevUnlocked;
          return {
            ...prev,
            credits: prev.credits + item.reward,
            collectiblesFound: (prev.collectiblesFound ?? 0) + 1,
            unlockedVehicleIds: nextUnlocked,
          };
        });
        if (item.kind === 'vehicle' && item.vehicleName) {
          showToast(`Veículopédia: ${item.vehicleName} liberado na Concessionária!`);
        }
      },
      onBillboardSmashed: (billboard, reward) => {
        setSave((prev) => {
          const prevBb = prev.smashedBillboardIds ?? [];
          if (prevBb.includes(billboard.id)) return prev;
          return {
            ...prev,
            credits: prev.credits + reward,
            smashedBillboardIds: [...prevBb, billboard.id],
          };
        });
      },
      onRampJump: (ramp, distMeters, _airTimeSec, reward) => {
        setSave((prev) => {
          const prevRamps = prev.jumpedRampIds ?? [];
          const nextRamps = prevRamps.includes(ramp.id) ? prevRamps : [...prevRamps, ramp.id];
          return {
            ...prev,
            credits: prev.credits + reward,
            jumpedRampIds: nextRamps,
            bestJumpMeters: Math.max(prev.bestJumpMeters ?? 0, distMeters),
          };
        });
      },
      onSpeedTrapTriggered: (trap, speedKmh, reward, isNewRecord) => {
        setSave((prev) => {
          const prevRecs = prev.speedTrapRecords ?? {};
          const nextRecs = isNewRecord ? { ...prevRecs, [trap.id]: speedKmh } : prevRecs;
          return {
            ...prev,
            credits: prev.credits + reward,
            speedTrapRecords: nextRecs,
          };
        });
      },
      onPursuitBreakerUsed: (_breaker, _copsDowned, bonusReward) => {
        if (bonusReward > 0) {
          setSave((prev) => ({
            ...prev,
            credits: prev.credits + bonusReward,
          }));
        }
      },
    });

    const defeatedIds = Object.entries(initialSave.defeatedRacers)
      .filter(([, lens]) => lens && lens.length > 0)
      .map(([id]) => id);
    engine.setDefeatedRacers(defeatedIds);
    engine.setCollectedPhotos(Object.keys(loadPhotos()));
    engine.setStuntProgress(initialSave.smashedBillboardIds ?? [], initialSave.jumpedRampIds ?? []);
    engine.setSpeedTrapRecords(initialSave.speedTrapRecords ?? {});
    engine.setLockedVehiclePool(
      VEHICLES.filter(
        (v) =>
          v.category === 'Clássico' &&
          !isVehicleUnlocked(v, initialSave.ownedIds, initialSave.unlockedVehicleIds ?? [])
      ).map((v) => ({
        id: v.id,
        name: v.name,
        brandName: v.brandName,
        category: v.category,
      }))
    );
    engine.setPlayerVehicle(activeSpec, activeCfg);
    engineRef.current = engine;
    setEngineReady(true);

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, [showToast]);

  // Keep open-world Veículopédia pool strictly synced with locked Clássicos
  useEffect(() => {
    const unlocked = save.unlockedVehicleIds ?? [];
    engineRef.current?.setLockedVehiclePool(
      VEHICLES.filter((v) => v.category === 'Clássico' && !isVehicleUnlocked(v, save.ownedIds, unlocked)).map((v) => ({
        id: v.id,
        name: v.name,
        brandName: v.brandName,
        category: v.category,
      }))
    );
  }, [save.ownedIds, save.unlockedVehicleIds]);

  // Initialize dual-station radio (Aramar FM shuffled MP3s + persistent custom playlist)
  useEffect(() => {
    const radio = new GameRadio();
    radioRef.current = radio;
    radio.setAudioContextMode('menu');
    const unsub = radio.subscribe((st) => setRadioState(st));
    const onFirstGesture = () => {
      radio.unlockAndStartIfActive();
    };
    window.addEventListener('pointerdown', onFirstGesture, { passive: true });
    window.addEventListener('keydown', onFirstGesture, { passive: true });
    return () => {
      window.removeEventListener('pointerdown', onFirstGesture);
      window.removeEventListener('keydown', onFirstGesture);
      unsub();
      radio.dispose();
      radioRef.current = null;
    };
  }, []);

  // Play Jazz on loadings, title, garage, dealership, and pause; keep Wipeout Pulse across intro cutscene and starter selection; racing tracks during gameplay
  useEffect(() => {
    const mode =
      screenLoading !== null || loadingRace !== null
        ? 'menu'
        : overlay === 'cutscene' || overlay === 'starter'
        ? 'cutscene'
        : overlay === 'title' ||
          overlay === 'garage' ||
          overlay === 'dealership' ||
          overlay === 'pause' ||
          overlay === 'venue-cutscene'
        ? 'menu'
        : 'gameplay';
    radioRef.current?.setAudioContextMode(mode);
  }, [overlay, screenLoading, loadingRace]);

  const loadingRaceRef = useRef(loadingRace);
  loadingRaceRef.current = loadingRace;
  const screenLoadingRef = useRef(screenLoading);
  screenLoadingRef.current = screenLoading;
  const returnOverlayRef = useRef<'none' | 'title' | 'pause'>('none');
  const galleryReturnRef = useRef<'none' | 'title' | 'pause' | 'map'>('title');

  const activeSpec = getVehicleById(save.activeVehicleId);
  const activeConfig = save.configs[activeSpec.id] ?? createDefaultConfig(activeSpec);

  const handleStartRace = useCallback((eventId: string, challenge?: RaceChallengeOverride) => {
    const ev = getChampionshipEventById(eventId);
    if (!ev) return;
    racingInChampRef.current = Boolean(challenge);
    setRaceResult(null);
    setOverlay('none');
    setWaypoint((curr) => (curr && curr.kind === 'event' && curr.id === eventId ? null : curr));
    engineRef.current?.playUiSfx();
    radioRef.current?.unlockAndStartIfActive();
    const carPhotoUrl = engineRef.current?.capturePlayerVehiclePhoto() ?? null;
    setLoadingRace({ event: ev, carPhotoUrl, challenge });
  }, []);

  const handleStartChampionship = useCallback(
    (racer: CityRacer, length: ChampionshipLength) => {
      const champ = createChampionship(racer, length, activeSpec);
      setSave((prev) => ({ ...prev, activeChampionship: champ }));
      setChallengeRacer(null);
      const firstEventId = champ.eventIds[0];
      handleStartRace(firstEventId, {
        bossRacerId: racer.id,
        difficultyOverride: racer.difficulty,
      });
    },
    [activeSpec, handleStartRace]
  );

  const handleStartNextChampRound = useCallback(() => {
    const champ = activeChampRef.current;
    if (!champ || champ.completed) return;
    const evId = champ.eventIds[champ.currentRound];
    if (!evId) return;
    handleStartRace(evId, {
      bossRacerId: champ.racerId,
      difficultyOverride: champ.difficulty,
    });
  }, [handleStartRace]);

  const handleAbandonChampionship = useCallback(() => {
    setSave((prev) => ({ ...prev, activeChampionship: null }));
    setOverlay('none');
    racingInChampRef.current = false;
    engineRef.current?.playUiSfx();
    showToast('Campeonato encerrado.');
  }, [showToast]);

  const handleChallengeRacer = useCallback((racer: CityRacer) => {
    returnOverlayRef.current = 'none';
    setWaypoint((curr) => (curr && curr.kind === 'racer' && curr.id === racer.id ? null : curr));
    setChallengeRacer(racer);
    setOverlay('challenge');
    engineRef.current?.playUiSfx();
  }, []);

  const handleTeleportToRacer = useCallback((racerId: string) => {
    setChallengeRacer(null);
    setOverlay('none');
    engineRef.current?.setMode('freeroam');
    engineRef.current?.teleportToRacer(racerId);
    engineRef.current?.playUiSfx();
  }, []);

  const handleCompleteRaceLoading = useCallback(() => {
    const target = loadingRaceRef.current;
    if (!target) return;
    setLoadingRace(null);
    engineRef.current?.startRace(target.event.id, target.challenge);
  }, []);

  const handleCompleteScreenLoading = useCallback(() => {
    const next = screenLoadingRef.current;
    if (!next) return;
    setScreenLoading(null);
    if (next.exitVenueKind) {
      setOverlay('venue-cutscene');
      engineRef.current?.startVenueCutscene(next.exitVenueKind, 'exit');
      return;
    }
    setOverlay(next.targetOverlay);
    engineRef.current?.setMode(next.targetMode);
    if (next.previewActive) {
      engineRef.current?.previewInGarage(activeSpec, activeConfig);
    }
  }, [activeSpec, activeConfig]);

  const handleRestartRace = useCallback(() => {
    if (!hud.race) return;
    const champ = activeChampRef.current;
    const challenge =
      racingInChampRef.current && champ && !champ.completed
        ? { bossRacerId: champ.racerId, difficultyOverride: champ.difficulty }
        : undefined;
    handleStartRace(hud.race.eventId, challenge);
  }, [hud.race, handleStartRace]);

  // Global keyboard shortcuts for overlays & pause
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (loadingRace || screenLoading) return;
      if (overlay === 'cutscene' || overlay === 'starter') return;
      if (overlay === 'venue-cutscene') {
        if (e.code === 'Space' || e.code === 'Enter' || e.code === 'Escape') {
          e.preventDefault();
          engineRef.current?.skipVenueCutscene();
        }
        return;
      }
      if (hud.takedownActive && (e.code === 'Space' || e.code === 'Enter' || e.code === 'Escape')) {
        e.preventDefault();
        engineRef.current?.skipTakedownCutscene();
        return;
      }
      if (hud.crashActive && (e.code === 'Space' || e.code === 'Enter' || e.code === 'Escape')) {
        e.preventDefault();
        engineRef.current?.skipCrashCutscene();
        return;
      }
      if (e.code === 'KeyM' && overlay !== 'title') {
        e.preventDefault();
        if (overlay === 'map') {
          const backTo = returnOverlayRef.current;
          setOverlay(backTo);
          if (backTo === 'none' && engineRef.current && !hud.race) engineRef.current.setMode('freeroam');
        } else {
          returnOverlayRef.current = overlay === 'pause' ? 'pause' : 'none';
          setOverlay('map');
        }
      } else if (e.code === 'KeyT' && overlay !== 'title') {
        e.preventDefault();
        radioRef.current?.unlockAndStartIfActive();
        if (overlay === 'radio') {
          setOverlay(returnOverlayRef.current);
        } else {
          returnOverlayRef.current = overlay === 'pause' ? 'pause' : 'none';
          setOverlay('radio');
        }
      } else if (e.code === 'KeyG' && (overlay === 'garage' || overlay === 'pause' || (overlay === 'none' && hud.nearGarage))) {
        e.preventDefault();
        if (overlay === 'garage') {
          const backTo = returnOverlayRef.current;
          if (backTo === 'none' && !hud.race) {
            setOverlay('venue-cutscene');
            engineRef.current?.startVenueCutscene('garage', 'exit');
          } else {
            setOverlay(backTo);
            engineRef.current?.setMode(backTo === 'title' ? 'title' : hud.race ? 'race' : 'freeroam');
          }
        } else {
          returnOverlayRef.current = overlay === 'pause' ? 'pause' : 'none';
          setOverlay('venue-cutscene');
          engineRef.current?.startVenueCutscene('garage', 'enter');
        }
      } else if (e.code === 'KeyE' && overlay === 'none') {
        if (hud.nearDealership) {
          returnOverlayRef.current = 'none';
          setPreviewSpec(activeSpec);
          setOverlay('venue-cutscene');
          engineRef.current?.startVenueCutscene('dealership', 'enter');
        } else if (hud.nearGarage) {
          returnOverlayRef.current = 'none';
          setOverlay('venue-cutscene');
          engineRef.current?.startVenueCutscene('garage', 'enter');
        } else if (hud.nearRacerId) {
          const racer = CITY_RACERS.find((r) => r.id === hud.nearRacerId);
          if (racer) handleChallengeRacer(racer);
        } else if (hud.nearEventId) {
          handleStartRace(hud.nearEventId);
        }
      } else if ((e.code === 'Escape' || e.code === 'KeyP') && overlay === 'none' && !raceResult) {
        e.preventDefault();
        engineRef.current?.playUiSfx();
        setOverlay('pause');
      } else if ((e.code === 'Escape' || e.code === 'KeyP') && overlay === 'pause') {
        e.preventDefault();
        engineRef.current?.playUiSfx();
        setOverlay('none');
      } else if (e.code === 'Escape' && overlay !== 'none' && overlay !== 'title') {
        const backTo = returnOverlayRef.current;
        setOverlay(backTo);
        engineRef.current?.setMode(backTo === 'title' ? 'title' : hud.race ? 'race' : 'freeroam');
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [
    overlay,
    loadingRace,
    screenLoading,
    raceResult,
    hud.nearGarage,
    hud.nearDealership,
    hud.nearRacerId,
    hud.nearEventId,
    hud.race,
    hud.takedownActive,
    hud.crashActive,
    activeSpec,
    activeConfig,
    handleStartRace,
    handleChallengeRacer,
  ]);

  const enterStarterSelection = useCallback(() => {
    const first = starterChoicesRef.current[0] ?? getVehicleById('guara-brisa');
    setSelectedStarterId(first.id);
    setStarterPaint(first.defaultColor);
    setOverlay('starter');
    engineRef.current?.setMode('garage');
    engineRef.current?.previewInGarage(first, { ...createDefaultConfig(first), paintColor: first.defaultColor });
  }, []);

  const beginNewGameFlow = useCallback(() => {
    setConfirmNewGame(false);
    setRaceResult(null);
    returnOverlayRef.current = 'none';
    const freshSave = createEmptySave();
    try {
      localStorage.removeItem(SAVE_KEY);
    } catch {
      // ignore storage quota errors
    }
    setSave(freshSave);

    const choices = pickRandomStarterVehicles(3);
    starterChoicesRef.current = choices;
    setStarterChoices(choices);
    setSelectedStarterId(choices[0]?.id ?? 'guara-brisa');
    setStarterPaint(choices[0]?.defaultColor ?? '#f59e0b');
    setCutsceneState({ sceneIdx: 0, sceneProgress: 0 });

    engineRef.current?.exitRace();
    engineRef.current?.teleportTo(DEFAULT_SPAWN.x, DEFAULT_SPAWN.z, DEFAULT_SPAWN.heading);
    const defaultSpec = getVehicleById(freshSave.activeVehicleId);
    engineRef.current?.setPlayerVehicle(defaultSpec, createDefaultConfig(defaultSpec));
    engineRef.current?.playUiSfx();
    radioRef.current?.unlockAndStartIfActive();
    setOverlay('cutscene');
    engineRef.current?.startCutscene(0);
  }, []);

  const handleRequestNewGame = useCallback(() => {
    engineRef.current?.playUiSfx();
    if (save.hasStarted && save.ownedIds.length > 0) {
      setConfirmNewGame(true);
    } else {
      beginNewGameFlow();
    }
  }, [save.hasStarted, save.ownedIds.length, beginNewGameFlow]);

  const handleSelectStarterCar = useCallback((spec: VehicleSpec) => {
    setSelectedStarterId(spec.id);
    setStarterPaint(spec.defaultColor);
    engineRef.current?.previewInGarage(spec, { ...createDefaultConfig(spec), paintColor: spec.defaultColor });
    engineRef.current?.playUiSfx();
  }, []);

  const handleSelectStarterPaint = useCallback(
    (hex: string) => {
      setStarterPaint(hex);
      const spec = starterChoicesRef.current.find((c) => c.id === selectedStarterId) ?? starterChoicesRef.current[0];
      if (!spec) return;
      engineRef.current?.previewInGarage(spec, { ...createDefaultConfig(spec), paintColor: hex });
      engineRef.current?.playUiSfx();
    },
    [selectedStarterId]
  );

  const handleConfirmStarterPurchase = useCallback(() => {
    const spec = starterChoicesRef.current.find((c) => c.id === selectedStarterId) ?? starterChoicesRef.current[0];
    if (!spec) return;
    const cfg: VehicleConfig = { ...createDefaultConfig(spec), paintColor: starterPaint };
    const remaining = Math.max(0, STARTER_BUDGET - spec.price);
    const nextSave: SaveData = {
      hasStarted: true,
      credits: remaining,
      ownedIds: [spec.id],
      activeVehicleId: spec.id,
      configs: { [spec.id]: cfg },
      wonEvents: [],
      defeatedRacers: {},
      activeChampionship: null,
      collectiblesFound: 0,
      unlockedVehicleIds: [],
      smashedBillboardIds: [],
      jumpedRampIds: [],
      bestJumpMeters: 0,
      speedTrapRecords: {},
    };
    setSave(nextSave);
    engineRef.current?.setPlayerVehicle(spec, cfg);
    engineRef.current?.playGarageSfx();
    radioRef.current?.unlockAndStartIfActive();
    showToast(`${spec.brandName} ${spec.name} comprado! Boa corrida em Costa de Aramar.`);
    returnOverlayRef.current = 'none';
    setScreenLoading({
      title: 'Oficina São Jerônimo · Costa de Aramar',
      subtitle: `${spec.brandName} ${spec.name}`,
      tip: 'Use Esc ou P para pausar, C para câmera e M para abrir o mapa de eventos.',
      durationMs: 2000,
      targetOverlay: 'venue-cutscene',
      targetMode: 'freeroam',
      exitVenueKind: 'garage',
    });
  }, [selectedStarterId, starterPaint, showToast]);

  const openFreeroam = () => {
    setRaceResult(null);
    returnOverlayRef.current = 'none';
    engineRef.current?.playUiSfx();
    radioRef.current?.unlockAndStartIfActive();
    setScreenLoading({
      title: 'Modo Livre · Costa de Aramar',
      subtitle: `${activeSpec.brandName} ${activeSpec.name}`,
      tip: 'Use Esc ou P para pausar, C para câmera e M para abrir o mapa de eventos.',
      durationMs: 560,
      targetOverlay: 'none',
      targetMode: 'freeroam',
    });
  };

  const openGarage = () => {
    setRaceResult(null);
    if (overlay !== 'map') {
      returnOverlayRef.current = overlay === 'title' ? 'title' : overlay === 'pause' ? 'pause' : 'none';
    }
    engineRef.current?.playUiSfx();
    setOverlay('venue-cutscene');
    engineRef.current?.startVenueCutscene('garage', 'enter');
  };

  const openDealership = () => {
    setRaceResult(null);
    if (overlay !== 'map') {
      returnOverlayRef.current = overlay === 'title' ? 'title' : overlay === 'pause' ? 'pause' : 'none';
    }
    setPreviewSpec(activeSpec);
    engineRef.current?.playUiSfx();
    setOverlay('venue-cutscene');
    engineRef.current?.startVenueCutscene('dealership', 'enter');
  };

  const backToMainMenu = () => {
    setRaceResult(null);
    returnOverlayRef.current = 'none';
    if (hud.race) engineRef.current?.exitRace();
    engineRef.current?.playUiSfx();
    setScreenLoading({
      title: 'Mancos e Furiosos',
      subtitle: 'Menu Principal',
      tip: 'Seu saldo, veículos e vitórias ficam salvos automaticamente.',
      durationMs: 520,
      targetOverlay: 'title',
      targetMode: 'title',
    });
  };

  const closeShowroom = () => {
    const backTo = returnOverlayRef.current;
    const leavingKind = overlay === 'dealership' ? 'dealership' : 'garage';
    engineRef.current?.playUiSfx();
    if (backTo === 'none' && !hud.race) {
      setOverlay('venue-cutscene');
      engineRef.current?.startVenueCutscene(leavingKind, 'exit');
    } else {
      setOverlay(backTo);
      engineRef.current?.setMode(backTo === 'title' ? 'title' : hud.race ? 'race' : 'freeroam');
    }
  };

  const handleGarageCameraPreset = useCallback((preset: GarageCameraPreset) => {
    engineRef.current?.setGarageCameraPreset(preset);
  }, []);

  const handleGarageZoom = useCallback((delta: number) => {
    engineRef.current?.zoomGarageCamera(delta);
  }, []);

  const handleToggleGarageAutoSpin = useCallback(() => {
    setGarageAutoSpin((prev) => {
      const next = !prev;
      engineRef.current?.setGarageAutoSpin(next);
      return next;
    });
  }, []);

  const handleGarageFramingChange = useCallback((framing: GarageFraming) => {
    engineRef.current?.setGarageFraming(framing);
  }, []);

  const isPhoneLandscape = !device.isTablet && !device.isPortrait;
  const isShowroomSideLayout = !device.isPortrait && device.width >= 580;
  const isShowroomCompactHeight = device.height <= 500;

  const handlePreviewConfig = useCallback(
    (previewConfig: VehicleConfig) => {
      engineRef.current?.previewInGarage(activeSpec, previewConfig);
    },
    [activeSpec]
  );

  const handleUpdateConfig = (nextConfig: VehicleConfig, cost = 0, label = 'Modificação instalada') => {
    setSave((prev) => ({
      ...prev,
      credits: Math.max(0, prev.credits - cost),
      configs: { ...prev.configs, [activeSpec.id]: nextConfig },
    }));
    engineRef.current?.setPlayerVehicle(activeSpec, nextConfig);
    engineRef.current?.playGarageSfx();
    if (cost > 0) showToast(`${label}! (-R$ ${cost.toLocaleString('pt-BR')})`);
    else showToast(`${label}!`);
  };

  const handleSelectDealerPreview = (spec: VehicleSpec) => {
    setPreviewSpec(spec);
    const cfg = save.configs[spec.id] ?? createDefaultConfig(spec);
    engineRef.current?.previewInGarage(spec, cfg);
    engineRef.current?.playUiSfx();
  };

  const handleBuyOrEquip = (spec: VehicleSpec) => {
    const owned = save.ownedIds.includes(spec.id);
    if (!owned) {
      if (!isVehicleUnlocked(spec, save.ownedIds, save.unlockedVehicleIds ?? [])) {
        const hint = getVehicleUnlockHint(spec);
        showToast(
          hint.kind === 'sport_race'
            ? `Esportivo bloqueado! ${hint.label}.`
            : 'Clássico bloqueado! Encontre a ficha dele na Veículopédia.'
        );
        return;
      }
      if (save.credits < spec.price) {
        showToast('Saldo insuficiente para comprar este veículo.');
        return;
      }
      const cfg = save.configs[spec.id] ?? createDefaultConfig(spec);
      setSave((prev) => ({
        ...prev,
        credits: prev.credits - spec.price,
        ownedIds: [...prev.ownedIds, spec.id],
        activeVehicleId: spec.id,
        configs: { ...prev.configs, [spec.id]: cfg },
      }));
      engineRef.current?.setPlayerVehicle(spec, cfg);
      engineRef.current?.playGarageSfx();
      showToast(`${spec.brandName} ${spec.name} adquirido e equipado!`);
    } else {
      const cfg = save.configs[spec.id] ?? createDefaultConfig(spec);
      setSave((prev) => ({ ...prev, activeVehicleId: spec.id }));
      engineRef.current?.setPlayerVehicle(spec, cfg);
      engineRef.current?.playGarageSfx();
      showToast(`${spec.name} equipado.`);
    }
  };



  const handleTeleport = (x: number, z: number) => {
    setOverlay('none');
    engineRef.current?.setMode('freeroam');
    engineRef.current?.teleportTo(x, z);
    engineRef.current?.playUiSfx();
  };

  const cycleTimeOfDay = () => {
    const next: TimeOfDay = timeOfDay === 'sunset' ? 'day' : timeOfDay === 'day' ? 'night' : 'sunset';
    setTimeOfDay(next);
    engineRef.current?.setTimeOfDay(next);
    engineRef.current?.playUiSfx();
  };

  const cycleFogLevel = () => {
    const next: FogLevel = fogLevel === 'medium' ? 'dense' : fogLevel === 'dense' ? 'light' : 'medium';
    setFogLevel(next);
    engineRef.current?.setFogLevel(next);
    engineRef.current?.playUiSfx();
    showToast(
      next === 'dense'
        ? 'Neblina: Densa (atmosfera costeira forte)'
        : next === 'light'
        ? 'Neblina: Leve (horizonte aberto)'
        : 'Neblina: Atmosférica'
    );
  };

  const toggleDynamicWeather = () => {
    const next = !dynamicWeather;
    setDynamicWeather(next);
    engineRef.current?.setDynamicWeather(next);
    engineRef.current?.playUiSfx();
    showToast(next ? 'Clima dinâmico ativado (dia de 6 min)' : 'Clima e horário fixos');
  };

  const toggleAudio = () => {
    const next = !audioOn;
    setAudioOn(next);
    engineRef.current?.setAudioEnabled(next);
    radioRef.current?.setGlobalMuted(!next);
  };

  const openRadio = () => {
    if (overlay !== 'map') {
      returnOverlayRef.current = overlay === 'title' ? 'title' : overlay === 'pause' ? 'pause' : 'none';
    }
    radioRef.current?.unlockAndStartIfActive();
    setOverlay('radio');
    engineRef.current?.playUiSfx();
  };

  const handleAddRadioFiles = async (files: FileList | File[]) => {
    const count = (await radioRef.current?.addCustomFiles(files)) ?? 0;
    if (count > 0) {
      showToast(`${count} ${count === 1 ? 'música adicionada' : 'músicas adicionadas'} à Minha Rádio!`);
    }
  };

  const nearbyEvent = hud.nearEventId ? RACE_EVENTS.find((r) => r.id === hud.nearEventId) : null;
  const nearbyRacer = hud.nearRacerId ? CITY_RACERS.find((r) => r.id === hud.nearRacerId) : null;
  const activeChamp = save.activeChampionship && !save.activeChampionship.completed ? save.activeChampionship : null;
  const activeChampRank = activeChamp
    ? sortChampionshipStandings(activeChamp.standings).findIndex((s) => s.isPlayer) + 1
    : 0;

  return (
    <div className={`relative h-full w-full overflow-hidden bg-[#090b0f] ${isPhoneLandscape ? 'phone-landscape' : ''}`}>
      {/* Dedicated isolated WebGL canvas container */}
      <div ref={mountRef} className="fixed inset-0 z-0 touch-none" />

      {/* TITLE SCREEN OVERLAY (open 3D golden-hour Orla scene remains visible!) */}
      {overlay === 'title' && (
        <div className="title-overlay pointer-events-none fixed inset-0 z-10 flex flex-col justify-between p-4 pt-safe pb-safe sm:p-6 md:p-10">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0 max-w-xl">
              <div className="text-[11px] font-semibold tracking-[0.2em] text-amber-300 uppercase sm:text-xs">
                Costa de Aramar
              </div>
              <h1 className="font-display mt-0.5 text-3xl font-bold italic tracking-tight text-white drop-shadow-[0_4px_18px_rgba(0,0,0,0.65)] sm:mt-1 sm:text-5xl md:text-6xl">
                Mancos e Furiosos
              </h1>
              <p className="mt-1.5 max-w-md text-xs text-slate-200 drop-shadow sm:mt-2 sm:text-sm [@media(max-height:460px)]:hidden">
                Quatro cidades ligadas pela rodovia circular, {VEHICLES.length} veículos nacionais inspirados nos clássicos dos anos 90 e 2000, oficina modular e perseguições.
              </p>
            </div>
            <div className="pointer-events-auto flex shrink-0 items-center gap-2">
              <button
                onClick={openRadio}
                title="Rádio"
                className="flex h-11 w-11 items-center justify-center rounded-lg border border-white/15 bg-[#0a0d12]/80 text-slate-200 hover:border-amber-400/60 cursor-pointer sm:h-9 sm:w-9"
              >
                <RadioIcon className="h-4 w-4 text-amber-400" />
              </button>
              <button
                onClick={cycleTimeOfDay}
                title="Alternar horário"
                className="flex h-11 w-11 items-center justify-center rounded-lg border border-white/15 bg-[#0a0d12]/80 text-slate-200 hover:border-amber-400/60 cursor-pointer sm:h-9 sm:w-9"
              >
                {timeOfDay === 'sunset' ? <Sunset className="h-4 w-4 text-amber-400" /> : timeOfDay === 'day' ? <Sun className="h-4 w-4 text-yellow-300" /> : <Moon className="h-4 w-4 text-sky-300" />}
              </button>
              <button
                onClick={cycleFogLevel}
                title={`Neblina: ${fogLevel === 'dense' ? 'Densa' : fogLevel === 'light' ? 'Leve' : 'Atmosférica'}`}
                className="flex h-11 w-11 items-center justify-center rounded-lg border border-white/15 bg-[#0a0d12]/80 text-slate-200 hover:border-amber-400/60 cursor-pointer sm:h-9 sm:w-9"
              >
                <CloudFog className={`h-4 w-4 ${fogLevel === 'dense' ? 'text-amber-300' : fogLevel === 'light' ? 'text-slate-400' : 'text-sky-300'}`} />
              </button>
              <button
                onClick={toggleAudio}
                title="Som"
                className="flex h-11 w-11 items-center justify-center rounded-lg border border-white/15 bg-[#0a0d12]/80 text-slate-200 hover:border-amber-400/60 cursor-pointer sm:h-9 sm:w-9"
              >
                {audioOn ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4 text-slate-400" />}
              </button>
            </div>
          </div>

          <div className="pointer-events-auto flex flex-col items-stretch justify-between gap-2.5 sm:gap-4 md:flex-row md:items-end">
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2 sm:gap-2.5">
                <button
                  onClick={openFreeroam}
                  disabled={!save.hasStarted}
                  title={save.hasStarted ? 'Continuar sessão salva na Costa de Aramar' : 'Inicie um novo jogo para criar seu save'}
                  className={`font-display min-h-[46px] rounded-lg px-6 py-3 text-base font-bold tracking-wide shadow-xl transition-transform whitespace-nowrap sm:px-7 sm:py-3.5 sm:text-lg ${
                    save.hasStarted
                      ? 'bg-amber-500 text-slate-950 hover:scale-[1.02] hover:bg-amber-400 cursor-pointer'
                      : 'border border-white/15 bg-[#0a0d12]/70 text-slate-500 cursor-not-allowed'
                  }`}
                >
                  Continuar Jogo
                </button>
                <button
                  onClick={handleRequestNewGame}
                  className={`font-display min-h-[46px] rounded-lg px-5 py-3 text-base font-bold tracking-wide shadow-xl transition-transform whitespace-nowrap cursor-pointer sm:px-6 sm:py-3.5 sm:text-lg ${
                    !save.hasStarted
                      ? 'bg-amber-500 text-slate-950 hover:scale-[1.02] hover:bg-amber-400'
                      : 'border border-white/25 bg-[#0a0d12]/88 text-white hover:border-amber-400/70 hover:text-amber-300'
                  }`}
                >
                  Iniciar Novo Jogo
                </button>
              </div>

              {save.hasStarted && (
                <div className="grid grid-cols-3 gap-2 sm:flex sm:flex-wrap sm:items-center sm:gap-2">
                  <button
                    onClick={() => {
                      returnOverlayRef.current = 'title';
                      engineRef.current?.playUiSfx();
                      setOverlay('map');
                    }}
                    className="flex min-h-[42px] items-center justify-center gap-1.5 rounded-lg border border-amber-400/50 bg-[#0a0d12]/88 px-3 py-2 text-xs font-semibold text-amber-300 hover:border-amber-400 cursor-pointer whitespace-nowrap sm:gap-2 sm:px-4 sm:text-sm"
                  >
                    <Flag className="h-4 w-4 text-amber-400" />
                    Corridas
                  </button>
                  <button
                    onClick={openGarage}
                    className="flex min-h-[42px] items-center justify-center gap-1.5 rounded-lg border border-white/20 bg-[#0a0d12]/85 px-3 py-2 text-xs font-semibold text-white hover:border-amber-400/60 cursor-pointer whitespace-nowrap sm:gap-2 sm:px-4 sm:text-sm"
                  >
                    <Wrench className="h-4 w-4 text-amber-400" />
                    Garagem
                  </button>
                  <button
                    onClick={openDealership}
                    className="flex min-h-[42px] items-center justify-center gap-1.5 rounded-lg border border-white/20 bg-[#0a0d12]/85 px-3 py-2 text-xs font-semibold text-white hover:border-amber-400/60 cursor-pointer whitespace-nowrap sm:gap-2 sm:px-4 sm:text-sm"
                  >
                    <Car className="h-4 w-4 text-sky-400" />
                    <span className="sm:hidden">Carros</span>
                    <span className="hidden sm:inline">{VEHICLES.length} Veículos</span>
                  </button>
                </div>
              )}

              <div>
                <button
                  onClick={() => {
                    galleryReturnRef.current = 'title';
                    engineRef.current?.playUiSfx();
                    setOverlay('gallery');
                  }}
                  className="flex min-h-[38px] items-center justify-center gap-2 rounded-lg border border-amber-400/45 bg-[#0a0d12]/85 px-3.5 py-2 text-xs font-semibold text-amber-200 hover:border-amber-400 hover:text-amber-100 cursor-pointer whitespace-nowrap"
                >
                  <Images className="h-4 w-4 text-amber-300" />
                  Panoramas das Áreas (Download)
                </button>
              </div>

              <div className="hidden text-[11px] text-slate-300 drop-shadow sm:block">
                WASD Dirigir · Espaço Drift · Shift Nitro · C Câmera · V Olhar atrás · R Reset · Esc Pausa
              </div>
            </div>

            <div className="flex items-center justify-between rounded-lg border border-white/15 bg-[#0a0d12]/82 px-3.5 py-2 sm:block sm:px-4 sm:py-2.5 sm:text-right">
              {save.hasStarted ? (
                <>
                  <div className="text-[11px] text-slate-400">
                    <span className="hidden sm:inline">Save local · {save.ownedIds.length} {save.ownedIds.length === 1 ? 'carro' : 'carros'} · </span>
                    <span className="font-mono-nums text-amber-400">
                      R$ {save.credits.toLocaleString('pt-BR')}
                    </span>
                  </div>
                  <div className="font-display truncate text-sm font-bold text-white sm:text-base">
                    {activeSpec.brandName} {activeSpec.name}
                  </div>
                </>
              ) : (
                <>
                  <div className="text-[11px] text-slate-400">Sessão Local</div>
                  <div className="font-display truncate text-sm font-bold text-amber-300 sm:text-base">
                    Nenhum progresso salvo
                  </div>
                </>
              )}
            </div>
          </div>

          {/* Confirm New Game Wipe Dialog */}
          {confirmNewGame && (
            <div className="pointer-events-auto fixed inset-0 z-30 flex items-center justify-center bg-black/75 p-4">
              <div className="w-full max-w-sm rounded-xl border border-amber-500/40 bg-[#090d16] p-5 shadow-2xl">
                <div className="text-[11px] font-semibold text-amber-400">Reiniciar Progresso</div>
                <h3 className="font-display mt-1 text-xl font-bold italic text-white">
                  Iniciar Novo Jogo?
                </h3>
                <p className="mt-2 text-xs leading-relaxed text-slate-300">
                  Isso vai apagar seu save atual da sessão local (R$ {save.credits.toLocaleString('pt-BR')},{' '}
                  {save.ownedIds.length} {save.ownedIds.length === 1 ? 'veículo' : 'veículos'} e{' '}
                  {save.wonEvents.length} {save.wonEvents.length === 1 ? 'vitória' : 'vitórias'}) e iniciar a
                  introdução.
                </p>
                <div className="mt-5 flex gap-2">
                  <button
                    onClick={() => setConfirmNewGame(false)}
                    className="min-h-[42px] flex-1 rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-xs font-semibold text-slate-200 hover:bg-white/10 cursor-pointer"
                  >
                    Cancelar
                  </button>
                  <button
                    onClick={beginNewGameFlow}
                    className="min-h-[42px] flex-1 rounded-lg bg-amber-500 px-3 py-2 text-xs font-bold text-slate-950 hover:bg-amber-400 cursor-pointer"
                  >
                    Reiniciar Save
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* INTRODUCTORY CUTSCENE */}
      {overlay === 'cutscene' && (
        <IntroCutsceneOverlay
          sceneIdx={cutsceneState.sceneIdx}
          sceneProgress={cutsceneState.sceneProgress}
          onJumpScene={(idx) => engineRef.current?.jumpCutsceneScene(idx)}
          onSkip={() => {
            engineRef.current?.stopCutscene();
            enterStarterSelection();
          }}
        />
      )}

      {/* STARTER VEHICLE PURCHASE (1 OF 3 RANDOM SLOW CARS) */}
      {overlay === 'starter' && (
        <StarterSelectOverlay
          choices={starterChoices}
          selectedId={selectedStarterId}
          paintColor={starterPaint}
          isSideLayout={isShowroomSideLayout}
          compactHeight={isShowroomCompactHeight}
          autoSpin={garageAutoSpin}
          onSelectCar={handleSelectStarterCar}
          onSelectPaint={handleSelectStarterPaint}
          onCameraPreset={handleGarageCameraPreset}
          onZoom={handleGarageZoom}
          onToggleAutoSpin={handleToggleGarageAutoSpin}
          onFramingChange={handleGarageFramingChange}
          onConfirmPurchase={handleConfirmStarterPurchase}
        />
      )}

      {/* PRE-RACE AERIAL CUTSCENE — CLEAN CORNER SKIP ONLY */}
      {overlay === 'none' && hud.race?.introActive && (
        <div className="pointer-events-none fixed inset-0 z-20 p-4 pt-safe pb-safe sm:p-6">
          <button
            onClick={() => engineRef.current?.skipRaceIntro()}
            className="pointer-events-auto absolute right-4 bottom-4 flex min-h-[42px] items-center gap-1.5 rounded-lg border border-white/25 bg-[#0a0d12]/80 px-4 py-2 text-xs font-bold text-white shadow-xl backdrop-blur-sm transition-colors hover:border-amber-400/70 hover:bg-[#0a0d12]/95 cursor-pointer sm:right-6 sm:bottom-6"
          >
            <SkipForward className="h-3.5 w-3.5 text-amber-400" />
            <span>Pular</span>
          </button>
        </div>
      )}

      {/* POLICE TAKEDOWN SLOW-MO EXPLOSION CUTSCENE */}
      {overlay === 'none' && hud.takedownActive && (
        <div className="pointer-events-none fixed inset-0 z-20 flex flex-col items-center justify-between p-4 pt-safe pb-safe sm:p-6">
          <div className="mt-4 rounded-xl border border-amber-400/60 bg-[#0a0d12]/78 px-5 py-2.5 text-center shadow-2xl backdrop-blur-sm sm:mt-8">
            <div className="font-display text-2xl font-bold italic tracking-wide text-amber-400 sm:text-4xl">
              VIATURA DESTRUÍDA!
            </div>
            <div className="font-mono-nums mt-0.5 text-xs font-bold text-emerald-400 sm:text-sm">
              +R$ {hud.takedownReward.toLocaleString('pt-BR')}
            </div>
          </div>
          <button
            onClick={() => engineRef.current?.skipTakedownCutscene()}
            className="pointer-events-auto self-end flex min-h-[42px] items-center gap-1.5 rounded-lg border border-white/25 bg-[#0a0d12]/80 px-4 py-2 text-xs font-bold text-white shadow-xl backdrop-blur-sm transition-colors hover:border-amber-400/70 hover:bg-[#0a0d12]/95 cursor-pointer"
          >
            <SkipForward className="h-3.5 w-3.5 text-amber-400" />
            <span>Pular</span>
          </button>
        </div>
      )}

      {/* GARAGE / DEALERSHIP ENTRANCE & EXIT CUTSCENE */}
      {overlay === 'venue-cutscene' && venueCutscene && (() => {
        const isDealer = venueCutscene.kind === 'dealership';
        const isEnter = venueCutscene.phase === 'enter';
        const p = venueCutscene.progress;
        const fadeOpacity = isEnter
          ? Math.max(0, Math.min(1, (p - 0.78) / 0.22))
          : Math.max(0, Math.min(1, (0.20 - p) / 0.20));
        return (
          <div className="pointer-events-none fixed inset-0 z-25 flex flex-col justify-between">
            {/* Soft threshold black transition fade */}
            <div
              className="pointer-events-none fixed inset-0 bg-[#05070c]"
              style={{ opacity: fadeOpacity }}
            />
            {/* Top thin cinematic bar */}
            <div className="relative z-10 flex h-12 sm:h-14 items-center bg-gradient-to-b from-black/85 to-transparent px-4 sm:px-6">
              <div className="flex items-center gap-2">
                <span
                  className={`h-2.5 w-2.5 rounded-full ${isDealer ? 'bg-sky-400' : 'bg-emerald-400'}`}
                />
                <span className="font-display text-sm sm:text-base font-bold italic text-white">
                  {isDealer ? 'Concessionária Costa de Aramar' : 'Oficina São Jerônimo'}
                </span>
                <span className="hidden sm:inline text-xs text-slate-300">
                  · {isEnter ? (isDealer ? 'Entrando no showroom...' : 'Entrando na oficina...') : 'Saindo para a pista...'}
                </span>
              </div>
            </div>
            {/* Bottom thin cinematic bar + corner skip button */}
            <div className="relative z-10 flex h-16 items-center justify-end bg-gradient-to-t from-black/85 to-transparent px-4 pb-safe sm:px-6">
              <button
                onClick={() => engineRef.current?.skipVenueCutscene()}
                className="pointer-events-auto flex min-h-[40px] items-center gap-1.5 rounded-lg border border-white/25 bg-[#0a0d12]/82 px-4 py-2 text-xs font-bold text-white shadow-xl backdrop-blur-sm transition-colors hover:border-amber-400/70 hover:bg-[#0a0d12]/95 cursor-pointer"
              >
                <SkipForward className="h-3.5 w-3.5 text-amber-400" />
                <span>Pular</span>
              </button>
            </div>
          </div>
        );
      })()}

      {/* SLOW-MO COLLISION / RIVAL SHUNT CUTSCENE */}
      {overlay === 'none' && !hud.takedownActive && hud.crashActive && (
        <div className="pointer-events-none fixed inset-0 z-20 flex flex-col items-center justify-between p-4 pt-safe pb-safe sm:p-6">
          <div
            className={`mt-4 rounded-xl border bg-[#0a0d12]/78 px-5 py-2.5 text-center shadow-2xl backdrop-blur-sm sm:mt-8 ${
              hud.crashKind === 'rival' ? 'border-amber-400/65' : 'border-red-500/65'
            }`}
          >
            <div
              className={`font-display text-2xl font-bold italic tracking-wide sm:text-4xl ${
                hud.crashKind === 'rival' ? 'text-amber-400' : 'text-red-400'
              }`}
            >
              {hud.crashKind === 'rival' ? 'RIVAL BATIDO!' : 'COLISÃO!'}
            </div>
            {hud.crashLabel && (
              <div className="mt-0.5 text-xs font-semibold text-slate-200 sm:text-sm">
                {hud.crashLabel}
              </div>
            )}
          </div>
          <button
            onClick={() => engineRef.current?.skipCrashCutscene()}
            className="pointer-events-auto self-end flex min-h-[42px] items-center gap-1.5 rounded-lg border border-white/25 bg-[#0a0d12]/80 px-4 py-2 text-xs font-bold text-white shadow-xl backdrop-blur-sm transition-colors hover:border-amber-400/70 hover:bg-[#0a0d12]/95 cursor-pointer"
          >
            <SkipForward className="h-3.5 w-3.5 text-amber-400" />
            <span>Pular</span>
          </button>
        </div>
      )}

      {/* ACTIVE DRIVING / RACE HUD */}
      {overlay === 'none' && !hud.race?.introActive && !hud.takedownActive && !hud.crashActive && (
        <div className="pointer-events-none fixed inset-0 z-10 flex flex-col justify-between px-safe pt-safe pb-safe">
          {/* Top Bar */}
          <div className="flex items-start justify-between gap-2 sm:gap-4">
            {/* Top-left: Location + Active Race / Police */}
            <div className="min-w-0 space-y-1.5 sm:space-y-2">
              <div
                className={`pointer-events-auto inline-flex items-center rounded-lg border border-white/12 bg-[#0a0d12]/84 ${
                  !device.isTablet
                    ? 'max-w-[162px] gap-1 px-2 py-1'
                    : 'max-w-[175px] gap-1.5 px-2.5 py-1.5 sm:max-w-none sm:gap-2 sm:px-3'
                }`}
              >
                <span className={`font-display truncate font-bold text-white ${!device.isTablet ? 'text-[10px]' : 'text-xs sm:text-sm'}`}>
                  {hud.currentCity}
                </span>
                <span className="hidden text-slate-500 sm:inline">·</span>
                <span className={`hidden whitespace-nowrap text-slate-300 ${!device.isTablet ? '' : 'sm:inline text-xs'}`}>
                  {hud.surface}
                </span>
                <span className="text-slate-500">·</span>
                <span className={`font-mono-nums shrink-0 font-semibold text-amber-400 whitespace-nowrap ${!device.isTablet ? 'text-[10px]' : 'text-[11px] sm:text-xs'}`}>
                  R$ {save.credits.toLocaleString('pt-BR')}
                </span>
              </div>

              {/* Active Championship Compact Chip */}
              {activeChamp && !hud.race && (
                <div>
                  <button
                    onClick={() => {
                      returnOverlayRef.current = 'none';
                      setOverlay('championship');
                      engineRef.current?.playUiSfx();
                    }}
                    className="pointer-events-auto inline-flex max-w-[200px] items-center gap-1 rounded-lg border border-amber-400/45 bg-[#0a0d12]/88 px-2 py-0.5 text-[10px] font-semibold text-amber-300 shadow-lg hover:border-amber-400 cursor-pointer sm:max-w-[240px] sm:px-2.5 sm:py-1 sm:text-[11px]"
                  >
                    <Trophy className="h-3 w-3 shrink-0 sm:h-3.5 sm:w-3.5" />
                    <span className="truncate">
                      {activeChamp.currentRound + 1}/{activeChamp.length} · {activeChampRank}º
                    </span>
                  </button>
                </div>
              )}

              {/* Active GPS Waypoint Pill */}
              {waypoint && !hud.race && (() => {
                const liveRacer =
                  waypoint.kind === 'racer'
                    ? hud.cityRacerPositions.find((p) => p.id === waypoint.id)
                    : undefined;
                const tx = liveRacer ? liveRacer.x : waypoint.x;
                const tz = liveRacer ? liveRacer.z : waypoint.z;
                const distM = Math.round(Math.hypot(hud.playerX - tx, hud.playerZ - tz));
                return (
                  <div>
                    <div className="pointer-events-auto inline-flex max-w-[175px] items-center gap-1 rounded-lg border border-sky-400/55 bg-[#0a0d12]/88 px-2 py-0.5 text-[10px] font-semibold text-sky-300 shadow-lg sm:max-w-[240px] sm:gap-1.5 sm:px-2.5 sm:py-1 sm:text-[11px]">
                      <MapPin className="h-3 w-3 shrink-0 sm:h-3.5 sm:w-3.5" style={{ color: waypoint.color }} />
                      <span className="truncate">{waypoint.label}</span>
                      <span className="font-mono-nums shrink-0 text-white">{distM}m</span>
                      <button
                        onClick={() => setWaypoint(null)}
                        aria-label="Limpar destino"
                        className="ml-0.5 rounded p-0.5 text-slate-400 hover:bg-white/10 hover:text-white cursor-pointer"
                      >
                        <X className="h-2.5 w-2.5 sm:h-3 sm:w-3" />
                      </button>
                    </div>
                  </div>
                );
              })()}

              {/* Compact Touch / Portrait Race Telemetry Card */}
              {hud.race && (showTouchHud || device.isPortrait) && (
                <div
                  className={`race-hud-card pointer-events-auto rounded-lg border border-amber-500/45 bg-[#0a0d12]/90 shadow-xl ${
                    !device.isTablet ? 'w-[162px] p-1.5' : 'w-[198px] p-2 sm:w-64'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className={`truncate font-bold text-amber-400 ${!device.isTablet ? 'text-[10px]' : 'text-[11px]'}`}>
                      {hud.race.eventName}
                    </span>
                    <div className="flex shrink-0 items-center gap-0.5">
                      <button
                        onClick={handleRestartRace}
                        title="Reiniciar corrida"
                        className="flex h-5 w-5 items-center justify-center rounded bg-sky-500/15 text-sky-300 hover:bg-sky-500/30 cursor-pointer sm:h-6 sm:w-6"
                      >
                        <RotateCcw className="h-2.5 w-2.5 sm:h-3 sm:w-3" />
                      </button>
                      <button
                        onClick={() => engineRef.current?.exitRace()}
                        className="rounded px-1 py-0.5 text-[9px] font-semibold text-slate-300 hover:bg-white/10 hover:text-white cursor-pointer whitespace-nowrap sm:px-1.5 sm:text-[10px]"
                      >
                        Sair
                      </button>
                    </div>
                  </div>

                  <div className="race-hud-metrics mt-1.5 grid grid-cols-4 gap-1 border-b border-white/10 pb-1.5 text-center">
                    <div>
                      <div className="text-[9px] text-slate-400">Pos</div>
                      <div className="font-display font-mono-nums text-xs font-bold text-white">
                        {hud.race.position}º/{hud.race.totalRacers}
                      </div>
                    </div>
                    <div>
                      <div className="text-[9px] text-slate-400">Volta</div>
                      <div className="font-display font-mono-nums text-xs font-bold text-white">
                        {hud.race.lap}/{hud.race.totalLaps}
                      </div>
                    </div>
                    <div>
                      <div className="text-[9px] text-slate-400">CP</div>
                      <div className="font-display font-mono-nums text-xs font-bold text-sky-300">
                        {hud.race.checkpointsPassed}/{hud.race.totalCheckpointsInRace}
                      </div>
                    </div>
                    <div>
                      <div className="text-[9px] text-slate-400">Tempo</div>
                      <div className="font-mono-nums text-[10px] font-bold leading-4 text-amber-300">
                        {formatRaceTime(hud.race.elapsed)}
                      </div>
                    </div>
                  </div>

                  <div className="mt-1.5 flex items-center gap-2">
                    <div className="relative h-2 flex-1 overflow-hidden rounded-full bg-white/10">
                      <div
                        className="h-full bg-amber-500/40 transition-all duration-150"
                        style={{ width: `${hud.race.racers.find((r) => r.isPlayer)?.progressPct ?? 0}%` }}
                      />
                      {hud.race.racers.map((r) => (
                        <div
                          key={r.id}
                          className={`absolute top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full border border-[#090b0f] ${
                            r.isPlayer ? 'z-10 h-2.5 w-2.5 bg-amber-400' : 'h-2 w-2 bg-sky-400'
                          }`}
                          style={{ left: `${Math.max(4, Math.min(96, r.progressPct))}%` }}
                        />
                      ))}
                    </div>
                    <button
                      onClick={() => setShowMobileStandings((s) => !s)}
                      className="flex items-center gap-0.5 rounded bg-white/8 px-1.5 py-0.5 text-[10px] font-medium text-slate-200 cursor-pointer"
                    >
                      <span>{hud.race.distToCheckpointM}m</span>
                      {showMobileStandings ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
                    </button>
                  </div>

                  {showMobileStandings && (
                    <div className="mt-1.5 space-y-0.5 border-t border-white/10 pt-1.5">
                      {hud.race.racers.map((r) => (
                        <div
                          key={r.id}
                          className={`flex items-center justify-between rounded px-1 py-0.5 text-[10px] ${
                            r.isPlayer ? 'bg-amber-500/18 font-semibold text-white' : 'text-slate-300'
                          }`}
                        >
                          <div className="flex min-w-0 items-center gap-1">
                            <span className="font-mono-nums w-3.5 text-amber-400">{r.position}º</span>
                            <span className="truncate">{r.isPlayer ? 'Você' : r.vehicleName}</span>
                          </div>
                          <span className="font-mono-nums shrink-0 text-[9px] text-slate-400">
                            {r.finished ? formatRaceTime(r.finishTime ?? 0) : `${r.progressPct}%`}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* Desktop Race Telemetry & Live Standings Card */}
              {hud.race && !showTouchHud && !device.isPortrait && (
                <div className="pointer-events-auto w-72 rounded-lg border border-amber-500/45 bg-[#0a0d12]/92 p-3 shadow-xl">
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-xs font-bold text-amber-400">{hud.race.eventName}</span>
                    <div className="flex shrink-0 items-center gap-2">
                      <button
                        onClick={handleRestartRace}
                        title="Reiniciar corrida"
                        className="flex items-center gap-1 rounded bg-sky-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-sky-300 hover:bg-sky-500/30 cursor-pointer whitespace-nowrap"
                      >
                        <RotateCcw className="h-3 w-3" />
                        Reiniciar
                      </button>
                      <button
                        onClick={() => engineRef.current?.exitRace()}
                        className="text-[11px] text-slate-400 hover:text-white cursor-pointer whitespace-nowrap"
                      >
                        Sair
                      </button>
                    </div>
                  </div>

                  {/* Key Race Counters: Rank, Lap, Checkpoint, Time */}
                  <div className="mt-2 grid grid-cols-4 gap-1.5 border-b border-white/10 pb-2 text-center">
                    <div>
                      <div className="text-[10px] text-slate-400">Pos.</div>
                      <div className="font-display font-mono-nums text-base font-bold text-white">
                        {hud.race.position}º/{hud.race.totalRacers}
                      </div>
                    </div>
                    <div>
                      <div className="text-[10px] text-slate-400">Volta</div>
                      <div className="font-display font-mono-nums text-base font-bold text-white">
                        {hud.race.lap}/{hud.race.totalLaps}
                      </div>
                    </div>
                    <div>
                      <div className="text-[10px] text-slate-400">CP</div>
                      <div className="font-display font-mono-nums text-base font-bold text-sky-300">
                        {hud.race.checkpointsPassed}/{hud.race.totalCheckpointsInRace}
                      </div>
                    </div>
                    <div>
                      <div className="text-[10px] text-slate-400">Próx.</div>
                      <div className="font-mono-nums text-xs font-bold leading-6 text-amber-300">
                        {hud.race.distToCheckpointM}m
                      </div>
                    </div>
                  </div>

                  {/* Lap & Total Timers */}
                  <div className="mt-2 flex items-center justify-between text-[11px] text-slate-300">
                    <div>
                      <span className="text-slate-400">Total </span>
                      <span className="font-mono-nums font-semibold text-white">{formatRaceTime(hud.race.elapsed)}</span>
                    </div>
                    <div>
                      <span className="text-slate-400">Volta </span>
                      <span className="font-mono-nums font-semibold text-amber-300">
                        {formatRaceTime(hud.race.currentLapTime)}
                      </span>
                    </div>
                  </div>
                  {hud.race.bestLapTime !== null && (
                    <div className="mt-0.5 text-right text-[10px] text-emerald-400 font-mono-nums">
                      Melhor volta: {formatRaceTime(hud.race.bestLapTime)}
                    </div>
                  )}

                  {/* Track Progress Ribbon (all 4 racers plotted 0% -> 100%) */}
                  <div className="mt-2.5">
                    <div className="mb-1 flex items-center justify-between text-[10px] text-slate-400">
                      <span>Progresso na Pista</span>
                      <span className="font-mono-nums text-amber-400">
                        {hud.race.racers.find((r) => r.isPlayer)?.progressPct ?? 0}%
                      </span>
                    </div>
                    <div className="relative h-2.5 w-full overflow-hidden rounded-full bg-white/10">
                      <div
                        className="h-full bg-amber-500/35 transition-all duration-150"
                        style={{ width: `${hud.race.racers.find((r) => r.isPlayer)?.progressPct ?? 0}%` }}
                      />
                      {hud.race.racers.map((r) => (
                        <div
                          key={r.id}
                          title={`${r.position}º ${r.vehicleName} (${r.progressPct}%)`}
                          className={`absolute top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full border border-[#090b0f] transition-all duration-150 ${
                            r.isPlayer ? 'z-10 h-3.5 w-3.5 bg-amber-400' : 'h-2.5 w-2.5 bg-sky-400'
                          }`}
                          style={{ left: `${Math.max(4, Math.min(96, r.progressPct))}%` }}
                        />
                      ))}
                    </div>
                  </div>

                  {/* Live Standings List */}
                  <div className="mt-2.5 space-y-1 border-t border-white/10 pt-2">
                    {hud.race.racers.map((r) => (
                      <div
                        key={r.id}
                        className={`flex items-center justify-between rounded px-1.5 py-0.5 text-[11px] ${
                          r.isPlayer ? 'bg-amber-500/18 font-semibold text-white' : 'text-slate-300'
                        }`}
                      >
                        <div className="flex min-w-0 items-center gap-1.5">
                          <span className="font-mono-nums w-4 text-amber-400">{r.position}º</span>
                          <span className="truncate">{r.isPlayer ? `Você (${r.vehicleName})` : r.vehicleName}</span>
                        </div>
                        <span className="font-mono-nums shrink-0 text-[10px] text-slate-400">
                          {r.finished
                            ? formatRaceTime(r.finishTime ?? 0)
                            : `V${r.lap} · ${r.progressPct}%`}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Police Chase Alert + Target Cruiser HP */}
              {hud.police.active && (
                <div className="w-[196px] rounded-lg border border-red-500/50 bg-[#0a0d12]/90 p-2 sm:w-64 sm:p-2.5">
                  <div className="flex items-center justify-between text-[11px] font-bold sm:text-xs">
                    <span className={hud.police.status === 'evading' ? 'text-sky-400' : 'text-red-400'}>
                      {hud.police.status === 'evading' ? 'Escapando...' : 'Perseguição'}
                    </span>
                    <span className="font-mono-nums text-amber-400">
                      Nível {hud.police.heat}
                      {hud.police.takedowns > 0 ? ` · ${hud.police.takedowns}x` : ''}
                    </span>
                  </div>
                  <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-white/10">
                    <div
                      className={`h-full transition-all ${hud.police.status === 'evading' ? 'bg-sky-400' : 'bg-red-500'}`}
                      style={{
                        width: `${hud.police.status === 'evading' ? hud.police.evadeProgress : hud.police.bustedProgress}%`,
                      }}
                    />
                  </div>
                  {hud.police.targetHp !== null && (
                    <div className="mt-2 border-t border-white/10 pt-1.5">
                      <div className="flex items-center justify-between text-[10px] font-semibold text-slate-300">
                        <span>Viatura</span>
                        <span className="font-mono-nums text-white">
                          {hud.police.targetHp}/{hud.police.targetMaxHp} HP
                        </span>
                      </div>
                      <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-white/10">
                        <div
                          className={`h-full transition-all ${
                            hud.police.targetHp / Math.max(1, hud.police.targetMaxHp) > 0.55
                              ? 'bg-emerald-400'
                              : hud.police.targetHp / Math.max(1, hud.police.targetMaxHp) > 0.28
                              ? 'bg-amber-400'
                              : 'bg-red-500'
                          }`}
                          style={{
                            width: `${Math.max(0, Math.min(100, Math.round((hud.police.targetHp / Math.max(1, hud.police.targetMaxHp)) * 100)))}%`,
                          }}
                        />
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Top-right: Quick Nav (compact 1-row on phones, full on tablets/desktop) + Minimap */}
            <div className="flex shrink-0 flex-col items-end gap-1 sm:gap-2">
              {!device.isTablet ? (
                <div className="pointer-events-auto flex flex-col items-end gap-1">
                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => {
                        returnOverlayRef.current = 'none';
                        setOverlay('map');
                      }}
                      title="Corridas e Mapa"
                      className="flex h-8 w-8 items-center justify-center rounded-lg border border-amber-500/40 bg-[#0a0d12]/88 text-amber-300 cursor-pointer"
                    >
                      <Flag className="h-3.5 w-3.5 text-amber-400" />
                    </button>
                    <button
                      onClick={() => engineRef.current?.cycleCamera()}
                      title="Alternar câmera"
                      className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/12 bg-[#0a0d12]/88 text-sky-300 cursor-pointer"
                    >
                      <Camera className="h-3.5 w-3.5" />
                    </button>
                      <button
                        type="button"
                        aria-label="Segure para olhar para trás"
                        title="Olhar para trás (segure V)"
                        aria-pressed={rearView}
                        onPointerDown={(e) => {
                          if (e.pointerType === 'mouse' && e.button !== 0) return;
                          e.preventDefault();
                          try { e.currentTarget.setPointerCapture(e.pointerId); } catch { return; }
                          engineRef.current?.setRearView(true);
                          setRearView(true);
                        }}
                        onPointerUp={(e) => {
                          if (e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId);
                          engineRef.current?.setRearView(false);
                          setRearView(false);
                        }}
                        onPointerCancel={() => { engineRef.current?.setRearView(false); setRearView(false); }}
                        onLostPointerCapture={() => { engineRef.current?.setRearView(false); setRearView(false); }}
                        className={`rear-view-button flex h-8 w-8 touch-none items-center justify-center rounded-lg border cursor-pointer ${rearView ? 'border-amber-400 bg-amber-500/35 text-amber-200' : 'border-white/12 bg-[#0a0d12]/88 text-sky-300'}`}
                      >
                        <ArrowDownToLine className="h-3.5 w-3.5" />
                      </button>
                    <button
                      onClick={handleReturnToRoad}
                      title="Retornar para a pista mais próxima"
                      aria-label="Retornar para a pista"
                      className="flex h-8 w-8 items-center justify-center rounded-lg border border-amber-400/40 bg-[#0a0d12]/88 text-amber-300 cursor-pointer"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                    </button>
                    <button
                      onClick={() => setShowPhoneMenu((v) => !v)}
                      title="Mais opções"
                      aria-label="Mais opções"
                      className={`flex h-8 w-8 items-center justify-center rounded-lg border cursor-pointer ${
                        showPhoneMenu
                          ? 'border-amber-400 bg-amber-500/25 text-amber-200'
                          : 'border-white/12 bg-[#0a0d12]/88 text-slate-200'
                      }`}
                    >
                      <MoreHorizontal className="h-3.5 w-3.5" />
                    </button>
                    <button
                      onClick={() => {
                        engineRef.current?.playUiSfx();
                        setOverlay('pause');
                      }}
                      title="Pausar"
                      className="flex h-8 w-8 items-center justify-center rounded-lg border border-amber-500/40 bg-[#0a0d12]/88 text-amber-300 cursor-pointer"
                    >
                      <Pause className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  {showPhoneMenu && (
                    <div className="w-[192px] rounded-lg border border-white/15 bg-[#0a0d12]/94 p-1 shadow-xl">
                      <div className="flex gap-1 border-b border-white/10 pb-1">
                        {([{id:'drive',label:'Jogo'},{id:'world',label:'Clima'},{id:'audio',label:'Som'}] as const).map(item => (
                          <button key={item.id} aria-pressed={phoneMenuTab === item.id} onClick={() => setPhoneMenuTab(item.id)}
                            className={`min-h-[32px] flex-1 rounded px-1 text-[10px] font-bold ${phoneMenuTab === item.id ? 'bg-amber-500 text-slate-950' : 'text-slate-300'}`}>
                            {item.label}
                          </button>
                        ))}
                      </div>
                      <div className="flex justify-end gap-1 pt-1">
                      {phoneMenuTab === 'drive' && <>
                      <button
                        onClick={() => engineRef.current?.triggerPoliceChase()}
                        title="Polícia"
                        className={`flex h-9 w-10 items-center justify-center rounded border cursor-pointer ${
                          hud.police.active
                            ? 'border-red-500 bg-red-600/30 text-red-200'
                            : 'border-white/12 bg-white/5 text-red-400'
                        }`}
                      >
                        <ShieldAlert className="h-3.5 w-3.5" />
                      </button>
                      <button
                        onClick={() => setTouchOverride((curr) => !(curr ?? autoShowTouch))}
                        title="Comandos de toque"
                        className={`flex h-9 w-10 items-center justify-center rounded border cursor-pointer ${
                          showTouchHud ? 'border-amber-400/60 bg-amber-500/20 text-amber-300' : 'border-white/12 bg-white/5 text-slate-300'
                        }`}
                      >
                        <Gamepad2 className="h-3.5 w-3.5" />
                      </button>
                      <button
                        onClick={() => engineRef.current?.honk()}
                        title="Buzinar"
                        className="flex h-9 w-10 items-center justify-center rounded border border-white/12 bg-white/5 text-amber-300 cursor-pointer"
                      >
                        <Megaphone className="h-3.5 w-3.5" />
                      </button>
                      </>}
                      {phoneMenuTab === 'world' && <>
                      <button
                        onClick={cycleTimeOfDay}
                        title="Horário"
                        className="flex h-9 w-10 items-center justify-center rounded border border-white/12 bg-white/5 text-slate-200 cursor-pointer"
                      >
                        {timeOfDay === 'sunset' ? <Sunset className="h-3.5 w-3.5 text-amber-400" /> : timeOfDay === 'day' ? <Sun className="h-3.5 w-3.5 text-yellow-300" /> : <Moon className="h-3.5 w-3.5 text-sky-300" />}
                      </button>
                      <button
                        onClick={cycleFogLevel}
                        title="Neblina"
                        className="flex h-9 w-10 items-center justify-center rounded border border-white/12 bg-white/5 text-slate-200 cursor-pointer"
                      >
                        <CloudFog className={`h-3.5 w-3.5 ${fogLevel === 'dense' ? 'text-amber-300' : fogLevel === 'light' ? 'text-slate-400' : 'text-sky-300'}`} />
                      </button>
                      </>}
                      {phoneMenuTab === 'audio' && <>
                      <button
                        onClick={openRadio}
                        title="Rádio"
                        className="flex h-9 w-10 items-center justify-center rounded border border-white/12 bg-white/5 text-slate-200 cursor-pointer"
                      >
                        <RadioIcon className={`h-3.5 w-3.5 ${radioState?.isPlaying && !radioState?.globalMuted ? 'text-amber-400' : 'text-slate-400'}`} />
                      </button>
                      <button
                        onClick={toggleAudio}
                        title="Som"
                        className="flex h-9 w-10 items-center justify-center rounded border border-white/12 bg-white/5 text-slate-200 cursor-pointer"
                      >
                        {audioOn ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5 text-slate-400" />}
                      </button>
                      </>}
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <div className="pointer-events-auto flex max-w-[260px] flex-wrap justify-end gap-1.5 lg:max-w-none">
                  <button
                    onClick={() => {
                      returnOverlayRef.current = 'none';
                      setOverlay('map');
                    }}
                    title="Corridas e Mapa"
                    className="flex h-8 w-auto items-center justify-center gap-1.5 rounded-lg border border-amber-500/40 bg-[#0a0d12]/88 px-2.5 text-xs font-semibold text-amber-300 hover:border-amber-400 cursor-pointer whitespace-nowrap"
                  >
                    <Flag className="h-3.5 w-3.5 text-amber-400" />
                    <span className="hidden lg:inline">Corridas</span>
                  </button>
                  <button
                    onClick={() => engineRef.current?.triggerPoliceChase()}
                    title={hud.police.active ? 'Encerrar perseguição' : 'Ativar perseguição policial'}
                    className={`flex h-8 w-auto items-center justify-center gap-1.5 rounded-lg border px-2.5 text-xs font-semibold cursor-pointer whitespace-nowrap ${
                      hud.police.active
                        ? 'border-red-500 bg-red-600/30 text-red-200'
                        : 'border-white/12 bg-[#0a0d12]/88 text-slate-100 hover:border-red-400/60'
                    }`}
                  >
                    <ShieldAlert className="h-3.5 w-3.5 text-red-400" />
                    <span className="hidden lg:inline">Polícia</span>
                  </button>
                  <button
                    onClick={() => setTouchOverride((curr) => !(curr ?? autoShowTouch))}
                    title={showTouchHud ? 'Ocultar comandos de toque' : 'Ativar comandos de toque'}
                    className={`flex h-8 w-8 items-center justify-center rounded-lg border cursor-pointer ${
                      showTouchHud
                        ? 'border-amber-400/60 bg-amber-500/20 text-amber-300'
                        : 'border-white/12 bg-[#0a0d12]/88 text-slate-300 hover:border-amber-400/60'
                    }`}
                  >
                    <Gamepad2 className="h-3.5 w-3.5" />
                  </button>
                  {showTouchHud && (
                    <>
                      <button
                        onClick={() => engineRef.current?.cycleCamera()}
                        title="Alternar câmera"
                        className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/12 bg-[#0a0d12]/88 text-slate-200 hover:border-amber-400/60 cursor-pointer"
                      >
                        <Camera className="h-3.5 w-3.5 text-sky-300" />
                      </button>
                      <button
                        type="button"
                        aria-label="Segure para olhar para trás"
                        title="Olhar para trás (segure V)"
                        aria-pressed={rearView}
                        onPointerDown={(e) => {
                          if (e.pointerType === 'mouse' && e.button !== 0) return;
                          e.preventDefault();
                          try { e.currentTarget.setPointerCapture(e.pointerId); } catch { return; }
                          engineRef.current?.setRearView(true);
                          setRearView(true);
                        }}
                        onPointerUp={(e) => {
                          if (e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId);
                          engineRef.current?.setRearView(false);
                          setRearView(false);
                        }}
                        onPointerCancel={() => { engineRef.current?.setRearView(false); setRearView(false); }}
                        onLostPointerCapture={() => { engineRef.current?.setRearView(false); setRearView(false); }}
                        className={`rear-view-button flex h-8 w-8 touch-none items-center justify-center rounded-lg border cursor-pointer ${rearView ? 'border-amber-400 bg-amber-500/35 text-amber-200' : 'border-white/12 bg-[#0a0d12]/88 text-sky-300'}`}
                      >
                        <ArrowDownToLine className="h-3.5 w-3.5" />
                      </button>
                      <button
                        onClick={handleReturnToRoad}
                        title="Retornar para a pista mais próxima (R)"
                        aria-label="Retornar para a pista mais próxima"
                        className="flex h-8 items-center justify-center gap-1 rounded-lg border border-amber-400/40 bg-[#0a0d12]/88 px-2.5 text-[11px] font-semibold text-amber-200 hover:border-amber-400/80 cursor-pointer whitespace-nowrap"
                      >
                        <RotateCcw className="h-3.5 w-3.5 text-amber-300" />
                        <span>Retornar</span>
                      </button>
                    </>
                  )}
                  <button
                    onClick={cycleTimeOfDay}
                    title={`Horário: ${hud.clockText ?? '17:45'}${dynamicWeather ? ' (dinâmico)' : ' (fixo)'}`}
                    className="flex h-8 items-center justify-center gap-1 rounded-lg border border-white/12 bg-[#0a0d12]/88 px-2 text-[11px] font-semibold tabular-nums text-slate-200 hover:border-amber-400/60 cursor-pointer"
                  >
                    {timeOfDay === 'sunset' ? <Sunset className="h-3.5 w-3.5 text-amber-400" /> : timeOfDay === 'day' ? <Sun className="h-3.5 w-3.5 text-yellow-300" /> : <Moon className="h-3.5 w-3.5 text-sky-300" />}
                    <span className="hidden xl:inline">{hud.clockText ?? '17:45'}</span>
                  </button>
                  <button
                    onClick={cycleFogLevel}
                    title={`Neblina: ${fogLevel === 'dense' ? 'Densa' : fogLevel === 'light' ? 'Leve' : 'Atmosférica'}`}
                    className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/12 bg-[#0a0d12]/88 text-slate-200 hover:border-amber-400/60 cursor-pointer"
                  >
                    <CloudFog className={`h-3.5 w-3.5 ${fogLevel === 'dense' ? 'text-amber-300' : fogLevel === 'light' ? 'text-slate-400' : 'text-sky-300'}`} />
                  </button>
                  <button
                    onClick={() => engineRef.current?.honk()}
                    title="Buzinar (H)"
                    className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/12 bg-[#0a0d12]/88 text-slate-200 hover:border-amber-400/60 cursor-pointer"
                  >
                    <Megaphone className="h-3.5 w-3.5 text-amber-300" />
                  </button>
                  <button
                    onClick={openRadio}
                    title="Rádio (T)"
                    className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/12 bg-[#0a0d12]/88 text-slate-200 hover:border-amber-400/60 cursor-pointer"
                  >
                    <RadioIcon className={`h-3.5 w-3.5 ${radioState?.isPlaying && !radioState?.globalMuted ? 'text-amber-400' : 'text-slate-400'}`} />
                  </button>
                  <button
                    onClick={toggleAudio}
                    title="Som"
                    className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/12 bg-[#0a0d12]/88 text-slate-200 hover:border-amber-400/60 cursor-pointer"
                  >
                    {audioOn ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5 text-slate-400" />}
                  </button>
                  <button
                    onClick={() => {
                      engineRef.current?.playUiSfx();
                      setOverlay('pause');
                    }}
                    title="Pausar (Esc / P)"
                    className="flex h-8 w-auto items-center justify-center gap-1 rounded-lg border border-amber-500/40 bg-[#0a0d12]/88 px-2.5 text-xs font-semibold text-amber-300 hover:border-amber-400 cursor-pointer whitespace-nowrap"
                  >
                    <Pause className="h-3.5 w-3.5" />
                    <span className="hidden lg:inline">Pausa</span>
                  </button>
                </div>
              )}

              <div className={`pointer-events-auto ${!device.isTablet && showPhoneMenu ? 'hidden' : ''}`}>
                <Minimap
                  playerX={hud.playerX}
                  playerZ={hud.playerZ}
                  playerHeading={hud.playerHeading}
                  actors={hud.minimapActors}
                  routePoints={hud.race?.routePoints}
                  routeClosed={hud.race?.closed}
                  waypointRoute={hud.waypointRoute}
                  compact={!device.isTablet}
                  onClickMap={() => {
                    returnOverlayRef.current = 'none';
                    setOverlay('map');
                  }}
                />
              </div>
            </div>
          </div>

          {/* MIDDLE-LEFT ALERTS DOCK: keeps the center of the road completely unobstructed! */}
          <div className="pointer-events-none fixed left-0 top-1/2 z-10 flex max-w-[170px] -translate-y-1/2 flex-col items-start gap-1.5 pl-safe sm:max-w-[235px]">
            {hud.gasNotice && overlay === 'none' && (
              <div className="rounded-lg border border-amber-400/80 bg-[#0a0d12]/90 px-2.5 py-1.5 text-left font-display text-[11px] font-bold leading-snug text-amber-300 shadow-xl backdrop-blur-sm sm:px-3 sm:text-xs animate-pulse">
                {hud.gasNotice}
              </div>
            )}
            {hud.playerHealth <= 25 && overlay === 'none' && !hud.crashActive && (
              <div className="rounded-lg border border-red-500/80 bg-red-950/88 px-2.5 py-1.5 text-left font-display text-[10px] font-bold leading-snug text-red-200 shadow-lg backdrop-blur-sm sm:px-3 sm:text-xs animate-pulse">
                ⚠️ Dano Crítico! Procure um Posto ou Oficina
              </div>
            )}
            {hud.race && !hud.race.introActive && hud.race.raceNotice && hud.race.countdown <= 0 && !hud.race.wrongWay && (
              <div className="rounded-lg border border-amber-400/60 bg-[#0a0d12]/90 px-2.5 py-1 text-left font-display text-[11px] font-bold text-amber-300 shadow-lg backdrop-blur-sm sm:px-3 sm:text-xs">
                {hud.race.raceNotice}
              </div>
            )}
          </div>

          {/* TOP-CENTER RALLY PACE NOTE: stays high at the top edge so the road ahead stays completely unobstructed */}
          {hud.race && !hud.race.introActive && hud.race.rallyNote && hud.race.countdown <= 0 && !hud.race.wrongWay && (
            <div
              className={`pointer-events-none fixed left-1/2 z-10 -translate-x-1/2 pt-safe max-w-[92vw] ${
                !device.isTablet ? 'top-12' : 'top-2.5'
              }`}
            >
              <RallyPaceNoteHud note={hud.race.rallyNote} compact={!device.isTablet} />
            </div>
          )}

          {/* Center ONLY for Start Countdown / Wrong Way + compact Touch Proximity Prompts */}
          <div className="flex flex-col items-center justify-center gap-1.5 px-2">
            {hud.race && !hud.race.introActive && hud.race.countdown > 0.1 && (
              <div className="font-display text-6xl font-bold italic text-amber-400 drop-shadow-[0_6px_24px_rgba(0,0,0,0.85)] sm:text-8xl">
                {Math.ceil(hud.race.countdown)}
              </div>
            )}
            {hud.race && !hud.race.introActive && hud.race.wrongWay && hud.race.countdown <= 0 && (
              <div className="rounded-lg border border-red-500/70 bg-red-950/90 px-3 py-1 text-center font-display text-xs font-bold tracking-wide text-red-200 shadow-lg sm:px-4 sm:py-1.5 sm:text-base">
                Sentido Inverso! Retorne ao Checkpoint
              </div>
            )}

            {/* Touch tappable proximity prompts (phones compact, tablets comfortable) */}
            {!hud.race && showTouchHud && (hud.nearGarage || hud.nearDealership || nearbyRacer || nearbyEvent) && (
              <div className="pointer-events-auto flex flex-wrap items-center justify-center gap-1.5 sm:gap-2">
                {hud.nearDealership && (
                  <button
                    onClick={openDealership}
                    className={`flex items-center gap-1.5 rounded-lg border border-sky-400/70 bg-[#0a0d12]/90 font-semibold text-sky-300 shadow-lg cursor-pointer ${
                      !device.isTablet ? 'min-h-[36px] px-2.5 py-1.5 text-[11px]' : 'min-h-[44px] px-3.5 py-2 text-xs'
                    }`}
                  >
                    <Car className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                    Concessionária
                  </button>
                )}
                {hud.nearGarage && (
                  <button
                    onClick={openGarage}
                    className={`flex items-center gap-1.5 rounded-lg border border-emerald-400/70 bg-[#0a0d12]/90 font-semibold text-emerald-300 shadow-lg cursor-pointer ${
                      !device.isTablet ? 'min-h-[36px] px-2.5 py-1.5 text-[11px]' : 'min-h-[44px] px-3.5 py-2 text-xs'
                    }`}
                  >
                    <Wrench className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                    Oficina
                  </button>
                )}
                {nearbyRacer && (
                  <button
                    onClick={() => handleChallengeRacer(nearbyRacer)}
                    className={`flex items-center gap-1.5 rounded-lg border border-amber-400/80 bg-[#0a0d12]/90 font-semibold text-amber-300 shadow-lg cursor-pointer ${
                      !device.isTablet ? 'min-h-[36px] px-2.5 py-1.5 text-[11px]' : 'min-h-[44px] px-3.5 py-2 text-xs'
                    }`}
                  >
                    <Trophy className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                    Desafiar: {nearbyRacer.nickname}
                  </button>
                )}
                {nearbyEvent && !nearbyRacer && (
                  <button
                    onClick={() => handleStartRace(nearbyEvent.id)}
                    className={`flex items-center gap-1.5 rounded-lg border border-amber-400/70 bg-[#0a0d12]/90 font-semibold text-amber-300 shadow-lg cursor-pointer ${
                      !device.isTablet ? 'min-h-[36px] px-2.5 py-1.5 text-[11px]' : 'min-h-[44px] px-3.5 py-2 text-xs'
                    }`}
                  >
                    <Flag className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                    Correr: {nearbyEvent.name}
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Bottom Bar: Separated Touch Controls (Mobile & Tablet, Portrait & Landscape) or Desktop HUD */}
          {showTouchHud ? (
            <TouchControls
              isPortrait={device.isPortrait}
              isTablet={device.isTablet}
              speedKmh={hud.speedKmh}
              gear={hud.gear}
              rpmNorm={hud.rpmNorm}
              nitro={hud.nitro}
              playerHealth={hud.playerHealth}
              isBoosting={hud.isBoosting}
              isDrifting={hud.isDrifting}
              touchActive={{
                throttle: touchActive.throttle,
                brake: touchActive.brake,
                drift: touchActive.drift,
                nitro: touchActive.nitro,
              }}
              onTouchAction={setTouchControl}
              onSteerAxisChange={handleSteerAxisChange}
            />
          ) : (
            <div className="flex items-end justify-between gap-4">
              {/* Desktop Context Prompt, Compact Radio Tuner & Key Hint */}
              <div className="flex flex-col items-start gap-2">
                {hud.nearDealership && !hud.race && (
                  <button
                    onClick={openDealership}
                    className="pointer-events-auto flex items-center gap-2 rounded-lg border border-sky-400/60 bg-[#0a0d12]/90 px-3.5 py-2 text-xs font-semibold text-sky-300 cursor-pointer hover:border-sky-300"
                  >
                    <Car className="h-3.5 w-3.5" />
                    Concessionária (E)
                  </button>
                )}
                {hud.nearGarage && !hud.race && (
                  <button
                    onClick={openGarage}
                    className="pointer-events-auto flex items-center gap-2 rounded-lg border border-emerald-400/60 bg-[#0a0d12]/90 px-3.5 py-2 text-xs font-semibold text-emerald-300 cursor-pointer hover:border-emerald-300"
                  >
                    <Wrench className="h-3.5 w-3.5" />
                    Oficina / Garagem (E)
                  </button>
                )}
                {nearbyRacer && !hud.race && (
                  <button
                    onClick={() => handleChallengeRacer(nearbyRacer)}
                    className="pointer-events-auto flex items-center gap-2 rounded-lg border border-amber-400/80 bg-[#0a0d12]/90 px-3.5 py-2 text-xs font-semibold text-amber-300 cursor-pointer"
                  >
                    <Trophy className="h-3.5 w-3.5" />
                    {nearbyRacer.name} "{nearbyRacer.nickname}" — Pressione E para desafiar
                  </button>
                )}
                {nearbyEvent && !nearbyRacer && !hud.race && (
                  <button
                    onClick={() => handleStartRace(nearbyEvent.id)}
                    className="pointer-events-auto flex items-center gap-2 rounded-lg border border-amber-400/60 bg-[#0a0d12]/90 px-3.5 py-2 text-xs font-semibold text-amber-300 cursor-pointer"
                  >
                    <Flag className="h-3.5 w-3.5" />
                    {nearbyEvent.name} — Pressione E para correr
                  </button>
                )}
                {radioState && (
                  <div className="pointer-events-auto flex items-center gap-2.5 rounded-lg border border-white/12 bg-[#0a0d12]/88 px-3 py-1.5 shadow-lg">
                    <button
                      onClick={openRadio}
                      title="Abrir Rádio (T)"
                      className="flex min-w-0 items-center gap-2 text-left hover:text-amber-300 cursor-pointer"
                    >
                      <RadioIcon className="h-3.5 w-3.5 shrink-0 text-amber-400" />
                      <div className="max-w-[205px] truncate text-[11px]">
                        <span className="font-semibold text-white">{radioState.currentTitle}</span>
                        <span className="mx-1 text-slate-500">·</span>
                        <span className="text-slate-400">
                          {radioState.station === 'aramar-fm' ? 'Aramar FM' : 'Minha Rádio'}
                        </span>
                      </div>
                    </button>
                    <div className="flex items-center gap-1 border-l border-white/10 pl-2">
                      <button
                        onClick={() => radioRef.current?.prevTrack()}
                        aria-label="Faixa anterior"
                        className="flex h-7 w-7 items-center justify-center rounded text-slate-300 hover:bg-white/10 hover:text-white cursor-pointer"
                      >
                        <SkipBack className="h-3.5 w-3.5" />
                      </button>
                      <button
                        onClick={() => radioRef.current?.togglePlay()}
                        aria-label={radioState.isPlaying ? 'Pausar rádio' : 'Tocar rádio'}
                        className="flex h-7 w-7 items-center justify-center rounded bg-amber-500/20 text-amber-300 hover:bg-amber-500/35 cursor-pointer"
                      >
                        {radioState.isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                      </button>
                      <button
                        onClick={() => radioRef.current?.nextTrack()}
                        aria-label="Próxima faixa"
                        className="flex h-7 w-7 items-center justify-center rounded text-slate-300 hover:bg-white/10 hover:text-white cursor-pointer"
                      >
                        <SkipForward className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                )}
                <div className="rounded-md bg-[#0a0d12]/72 px-3 py-1 text-[11px] text-slate-300">
                  WASD Dirigir · Espaço Drift · Shift Nitro · H Buzina · C Câmera · R Retornar · T Rádio · M Mapa · Esc Pausa
                </div>
              </div>

              {/* Desktop Speedometer & Nitro Gauge */}
              <div className="w-48 rounded-xl border border-white/15 bg-[#0a0d12]/88 px-4 py-3 shadow-xl">
                <div className="flex items-baseline justify-between">
                  <div className="font-display font-mono-nums text-4xl font-bold italic leading-none text-white">
                    {String(hud.speedKmh).padStart(3, '0')}
                  </div>
                  <div className="text-right">
                    <div className="text-[10px] font-medium text-slate-400">KM/H</div>
                    <div className="font-display font-mono-nums text-base font-bold text-amber-400">
                      {hud.gear === 0 ? 'R' : `${hud.gear}ª`}
                    </div>
                  </div>
                </div>

                {/* RPM Bar */}
                <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                  <div
                    className={`h-full transition-all duration-75 ${hud.rpmNorm > 0.86 ? 'bg-red-500' : 'bg-amber-400'}`}
                    style={{ width: `${Math.round(hud.rpmNorm * 100)}%` }}
                  />
                </div>

                {/* Nitro Bar */}
                <div className="mt-2 flex items-center gap-2">
                  <span className="text-[10px] font-semibold text-sky-400">NOS</span>
                  <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/10">
                    <div
                      className={`h-full transition-all duration-75 ${hud.isBoosting ? 'bg-sky-300' : 'bg-sky-500'}`}
                      style={{ width: `${hud.nitro}%` }}
                    />
                  </div>
                  <span className="font-mono-nums w-7 text-right text-[10px] text-slate-300">{hud.nitro}</span>
                </div>

                {/* Vehicle Health / Durability Bar */}
                <div className="mt-1.5 flex items-center gap-2">
                  <span
                    className={`text-[10px] font-semibold ${
                      hud.playerHealth > 60
                        ? 'text-emerald-400'
                        : hud.playerHealth > 25
                        ? 'text-amber-400'
                        : 'text-red-500 animate-pulse'
                    }`}
                  >
                    HP
                  </span>
                  <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/10">
                    <div
                      className={`h-full transition-all duration-150 ${
                        hud.playerHealth > 60
                          ? 'bg-emerald-500'
                          : hud.playerHealth > 25
                          ? 'bg-amber-400'
                          : 'bg-red-500'
                      }`}
                      style={{ width: `${hud.playerHealth}%` }}
                    />
                  </div>
                  <span className="font-mono-nums w-7 text-right text-[10px] text-slate-300">
                    {hud.playerHealth}%
                  </span>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* RACE FINISH MODAL */}
      {raceResult && overlay === 'none' && (
        <div className="phone-modal-overlay fixed inset-0 z-25 flex items-center justify-center bg-black/65 p-3 pt-safe pb-safe sm:p-4">
          <div className="phone-scroll-panel custom-scroll max-h-[92dvh] w-full max-w-sm overflow-y-auto rounded-xl border border-amber-500/40 bg-[#0a0d12] p-4 text-center shadow-2xl sm:p-6">
            <div className="text-xs font-semibold uppercase tracking-widest text-amber-400">
              {raceResult.event.name}
            </div>
            <div className="font-display mt-1 text-3xl font-bold italic text-white sm:text-5xl">
              {raceResult.position}º Lugar
            </div>
            <div className="mt-3 flex justify-center gap-4 text-xs text-slate-300 sm:gap-6">
              <div>
                <div className="text-slate-400">Tempo</div>
                <div className="font-mono-nums mt-0.5 text-sm font-bold text-white sm:text-base">
                  {formatRaceTime(raceResult.timeSec)}
                </div>
              </div>
              {raceResult.bestLapSec !== null && (
                <div>
                  <div className="text-slate-400">Melhor Volta</div>
                  <div className="font-mono-nums mt-0.5 text-sm font-bold text-sky-400 sm:text-base">
                    {formatRaceTime(raceResult.bestLapSec)}
                  </div>
                </div>
              )}
              <div>
                <div className="text-slate-400">Prêmio</div>
                <div className="font-mono-nums mt-0.5 text-sm font-bold text-emerald-400 sm:text-base">
                  +R$ {raceResult.reward.toLocaleString('pt-BR')}
                </div>
              </div>
            </div>

            {raceResult.unlockedVehicles && raceResult.unlockedVehicles.length > 0 && (
              <div className="mt-3 rounded-lg border border-amber-400/40 bg-amber-500/15 p-2.5 text-center">
                <div className="flex items-center justify-center gap-1.5 text-xs font-bold text-amber-300">
                  <Trophy className="h-4 w-4 text-amber-400" />
                  <span>Veículo Desbloqueado na Concessionária!</span>
                </div>
                <div className="mt-1.5 flex flex-wrap items-center justify-center gap-2">
                  {raceResult.unlockedVehicles.map((v) => (
                    <span key={v.id} className="rounded border border-amber-400/30 bg-black/40 px-2.5 py-1 text-xs font-semibold text-white">
                      {v.brandName} {v.name} ({v.category})
                    </span>
                  ))}
                </div>
              </div>
            )}

            {raceResult.standings.length > 0 && (
              <div className="mt-4 space-y-1 rounded-lg border border-white/10 bg-white/4 p-2.5 text-left">
                {raceResult.standings.map((r) => (
                  <div
                    key={r.id}
                    className={`flex items-center justify-between gap-2 rounded px-2 py-1 text-xs ${
                      r.isPlayer ? 'bg-amber-500/20 font-semibold text-white' : 'text-slate-300'
                    }`}
                  >
                    <div className="flex min-w-0 items-center gap-2">
                      <span className="font-mono-nums w-5 shrink-0 text-amber-400">{r.position}º</span>
                      <span className="truncate">{r.isPlayer ? `Você (${r.vehicleName})` : `${r.name} ${r.vehicleName}`}</span>
                    </div>
                    <span className="font-mono-nums shrink-0 text-[11px] text-slate-400">
                      {r.finished ? formatRaceTime(r.finishTime ?? 0) : `${r.progressPct}%`}
                    </span>
                  </div>
                ))}
              </div>
            )}
            {raceResult.championshipSummary && (
              <div className="mt-4 rounded-lg border border-amber-500/40 bg-amber-500/8 p-3 text-left">
                <div className="flex items-center justify-between gap-2 text-[11px] font-bold uppercase tracking-wider text-amber-400">
                  <span className="flex items-center gap-1.5 truncate">
                    <Trophy className="h-3.5 w-3.5 shrink-0" />
                    {raceResult.championshipSummary.championship.championshipName}
                  </span>
                  <span className="font-mono-nums shrink-0 text-emerald-400">
                    +{raceResult.championshipSummary.pointsEarned} pts
                  </span>
                </div>
                <div className="mt-1 text-[11px] text-slate-300">
                  {raceResult.championshipSummary.justCompleted
                    ? `Resultado Final: ${raceResult.championshipSummary.playerFinalRank}º Geral` +
                      (raceResult.championshipSummary.bonusAwarded > 0
                        ? ` · Bônus +R$ ${raceResult.championshipSummary.bonusAwarded.toLocaleString('pt-BR')}`
                        : '')
                    : `Etapa ${raceResult.championshipSummary.championship.roundHistory.length}/${raceResult.championshipSummary.championship.length}`}
                </div>
                <div className="mt-2 space-y-1">
                  {sortChampionshipStandings(raceResult.championshipSummary.championship.standings).map((s, idx) => (
                    <div
                      key={s.id}
                      className={`flex items-center justify-between gap-2 rounded px-2 py-1 text-[11px] ${
                        s.isPlayer ? 'bg-amber-500/20 font-semibold text-white' : 'text-slate-300'
                      }`}
                    >
                      <div className="flex min-w-0 items-center gap-1.5">
                        <span className="font-mono-nums w-4 shrink-0 text-amber-400">{idx + 1}º</span>
                        <span className="truncate">{s.isPlayer ? 'Você' : s.name}</span>
                      </div>
                      <span className="font-mono-nums shrink-0 font-bold text-white">{s.points} pts</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="mt-5 flex flex-wrap gap-2 sm:flex-nowrap">
              {raceResult.championshipSummary && !raceResult.championshipSummary.justCompleted ? (
                <button
                  onClick={handleStartNextChampRound}
                  className="min-h-[44px] flex-1 rounded-lg bg-amber-500 px-3 py-2.5 text-xs font-bold text-slate-950 hover:bg-amber-400 cursor-pointer whitespace-nowrap"
                >
                  Próxima Etapa ({raceResult.championshipSummary.championship.currentRound + 1}/
                  {raceResult.championshipSummary.championship.length})
                </button>
              ) : raceResult.championshipSummary?.justCompleted ? (
                <button
                  onClick={() => {
                    const r = CITY_RACERS.find((x) => x.id === raceResult.championshipSummary!.championship.racerId);
                    setRaceResult(null);
                    engineRef.current?.exitRace();
                    if (r) handleChallengeRacer(r);
                  }}
                  className="min-h-[44px] flex-1 rounded-lg bg-amber-500 px-3 py-2.5 text-xs font-bold text-slate-950 hover:bg-amber-400 cursor-pointer whitespace-nowrap"
                >
                  Revanche
                </button>
              ) : (
                <button
                  onClick={() => handleStartRace(raceResult.event.id)}
                  className="min-h-[44px] flex-1 rounded-lg bg-amber-500 px-3 py-2.5 text-xs font-bold text-slate-950 hover:bg-amber-400 cursor-pointer whitespace-nowrap"
                >
                  Reiniciar Corrida
                </button>
              )}
              <button
                onClick={() => {
                  setRaceResult(null);
                  engineRef.current?.exitRace();
                  setOverlay('map');
                }}
                className="min-h-[44px] flex-1 rounded-lg border border-white/15 bg-white/5 px-3 py-2.5 text-xs font-semibold text-white hover:bg-white/10 cursor-pointer whitespace-nowrap"
              >
                Eventos
              </button>
              <button
                onClick={() => {
                  setRaceResult(null);
                  engineRef.current?.exitRace();
                }}
                className="min-h-[44px] rounded-lg border border-white/15 px-4 py-2.5 text-xs font-semibold text-slate-300 hover:text-white cursor-pointer whitespace-nowrap"
              >
                Livre
              </button>
            </div>
          </div>
        </div>
      )}

      {/* GARAGE PANEL */}
      {overlay === 'garage' && (
        <GaragePanel
          spec={activeSpec}
          config={activeConfig}
          ownedIds={save.ownedIds}
          configs={save.configs}
          credits={save.credits}
          isSideLayout={isShowroomSideLayout}
          compactHeight={isShowroomCompactHeight}
          autoSpin={garageAutoSpin}
          onSelectVehicle={(v) => handleBuyOrEquip(v)}
          onPreviewConfig={handlePreviewConfig}
          onUpdateConfig={handleUpdateConfig}
          onCameraPreset={handleGarageCameraPreset}
          onZoom={handleGarageZoom}
          onToggleAutoSpin={handleToggleGarageAutoSpin}
          onFramingChange={handleGarageFramingChange}
          onClose={closeShowroom}
        />
      )}

      {/* DEALERSHIP PANEL */}
      {overlay === 'dealership' && (
        <DealershipPanel
          credits={save.credits}
          ownedIds={save.ownedIds}
          unlockedVehicleIds={save.unlockedVehicleIds ?? []}
          activeVehicleId={save.activeVehicleId}
          previewVehicle={previewSpec}
          isSideLayout={isShowroomSideLayout}
          compactHeight={isShowroomCompactHeight}
          autoSpin={garageAutoSpin}
          onSelectPreview={handleSelectDealerPreview}
          onBuyOrEquip={handleBuyOrEquip}
          onCameraPreset={handleGarageCameraPreset}
          onZoom={handleGarageZoom}
          onToggleAutoSpin={handleToggleGarageAutoSpin}
          onFramingChange={handleGarageFramingChange}
          onClose={closeShowroom}
        />
      )}

      {/* INTERACTIVE MAP MODAL */}
      {overlay === 'map' && (
        <MapModal
          playerX={hud.playerX}
          playerZ={hud.playerZ}
          waypoint={waypoint}
          waypointRoute={hud.waypointRoute}
          cityRacerPositions={hud.cityRacerPositions}
          onSetWaypoint={handleSetWaypoint}
          onClose={() => {
            const backTo = returnOverlayRef.current;
            setOverlay(backTo);
            if (backTo === 'none' && !hud.race) engineRef.current?.setMode('freeroam');
          }}
          onStartRace={(id) => handleStartRace(id)}
          onChallengeRacer={handleChallengeRacer}
          onTeleport={handleTeleport}
          onTeleportToRacer={handleTeleportToRacer}
          onOpenGarage={openGarage}
          onOpenGallery={() => {
            galleryReturnRef.current = 'map';
            engineRef.current?.playUiSfx();
            setOverlay('gallery');
          }}
          collectedPhotos={Object.keys(capturedPhotos)}
          collectibles={hud.collectibles}
          collectiblesFound={save.collectiblesFound ?? 0}
          smashedBillboardIds={save.smashedBillboardIds ?? []}
          jumpedRampIds={save.jumpedRampIds ?? []}
          bestJumpMeters={save.bestJumpMeters ?? 0}
          speedTrapRecords={save.speedTrapRecords ?? {}}
          wonEvents={save.wonEvents}
          defeatedRacers={save.defeatedRacers}
        />
      )}

      {/* PANORAMIC CUTSCENE GALLERY & DOWNLOAD MODAL */}
      {overlay === 'gallery' && (
        <GalleryModal
          photos={capturedPhotos}
          onCaptureSpot={(spotId) => {
            const eng = engineRef.current;
            if (!eng) return;
            const dataUrl = eng.capturePhotoSpot(spotId);
            if (!dataUrl) {
              showToast('Não foi possível capturar a foto agora.');
              return;
            }
            eng.playUiSfx();
            setPhotoFlash(true);
            window.setTimeout(() => setPhotoFlash(false), 220);
            setCapturedPhotos((prev) => {
              const next = { ...prev, [spotId]: dataUrl };
              savePhotos(next);
              eng.setCollectedPhotos(Object.keys(next));
              return next;
            });
            showToast('Foto panorâmica capturada no gráfico do jogo!');
          }}
          onCaptureAll={async (onProgress, signal) => {
            const eng = engineRef.current;
            if (!eng) return;
            const results: Record<string, string> = {};
            for (let i = 0; i < PHOTO_SPOTS.length; i++) {
              // Give the WebView a frame to display progress and process input between renders.
              await new Promise<void>(resolve => requestAnimationFrame(() => resolve()));
              if (signal.aborted || engineRef.current !== eng) break;
              const spot = PHOTO_SPOTS[i];
              const url = eng.capturePhotoSpot(spot.id);
              if (url) results[spot.id] = url;
              onProgress(i + 1);
            }
            const captured = Object.keys(results).length;
            if (captured > 0 && engineRef.current === eng) {
              setCapturedPhotos(prev => {
                const next = { ...prev, ...results };
                savePhotos(next);
                eng.setCollectedPhotos(Object.keys(next));
                return next;
              });
              if (!signal.aborted) {
                eng.playUiSfx();
                showToast(`${captured} fotos panorâmicas capturadas!`);
              }
            }
          }}
          onSetWaypoint={(spot: PhotoSpot) => {
            handleSetWaypoint({
              kind: 'custom',
              id: `photo-${spot.id}`,
              label: spot.name,
              x: spot.pos.x,
              z: spot.pos.z,
              color: '#38bdf8',
            });
            setOverlay('none');
            if (!hud.race) engineRef.current?.setMode('freeroam');
            showToast(`GPS traçado para ${spot.name}`);
          }}
          onTeleportToSpot={(spot: PhotoSpot) => {
            handleTeleport(spot.pos.x, spot.pos.z);
          }}
          onClose={() => {
            const backTo = galleryReturnRef.current;
            engineRef.current?.playUiSfx();
            setOverlay(backTo);
            if (backTo === 'none' && !hud.race) engineRef.current?.setMode('freeroam');
          }}
        />
      )}

      {/* CITY RACER CHALLENGE MODAL (3 / 5 / 10 RACES) */}
      {overlay === 'challenge' && challengeRacer && (
        <RacerChallengeModal
          racer={challengeRacer}
          defeatedLengths={save.defeatedRacers[challengeRacer.id] ?? []}
          activeChampionship={save.activeChampionship}
          onStartChampionship={handleStartChampionship}
          onResumeActive={() => {
            setChallengeRacer(null);
            setOverlay('championship');
          }}
          onTeleportToRacer={() => handleTeleportToRacer(challengeRacer.id)}
          onClose={() => {
            setChallengeRacer(null);
            setOverlay(returnOverlayRef.current);
          }}
        />
      )}

      {/* ACTIVE CHAMPIONSHIP PANEL */}
      {overlay === 'championship' && save.activeChampionship && (
        <ChampionshipPanel
          championship={save.activeChampionship}
          onStartNextRound={handleStartNextChampRound}
          onAbandon={handleAbandonChampionship}
          onClose={() => setOverlay(returnOverlayRef.current)}
        />
      )}

      {/* RADIO & CUSTOM PLAYLIST MODAL */}
      {overlay === 'radio' && radioState && (
        <RadioModal
          state={radioState}
          onClose={() => setOverlay(returnOverlayRef.current)}
          onSetStation={(st) => radioRef.current?.setStation(st)}
          onTogglePlay={() => radioRef.current?.togglePlay()}
          onPrev={() => radioRef.current?.prevTrack()}
          onNext={() => radioRef.current?.nextTrack()}
          onSetVolume={(v) => radioRef.current?.setVolume(v)}
          onSelectGenerated={(idx) => radioRef.current?.selectGeneratedTrack(idx)}
          onSelectCustom={(idx) => radioRef.current?.selectCustomTrack(idx)}
          onAddFiles={handleAddRadioFiles}
          onRemoveCustom={(id) => void radioRef.current?.removeCustomTrack(id)}
        />
      )}

      {/* PAUSE MENU */}
      {overlay === 'pause' && (
        <PauseModal
          currentCity={hud.currentCity}
          race={hud.race}
          timeOfDay={timeOfDay}
          fogLevel={fogLevel}
          dynamicWeather={dynamicWeather}
          audioOn={audioOn}
          showTouchHud={showTouchHud}
          experimentalVehicleModels={experimentalVehicleModels}
          onToggleExperimentalVehicleModels={() => {
            const enabled = !experimentalVehicleModels;
            engineRef.current?.setExperimentalVehicleModels(enabled);
            setExperimentalVehicleModels(enabled);
          }}
          onResume={() => {
            engineRef.current?.playUiSfx();
            setOverlay('none');
          }}
          onRestartRace={handleRestartRace}
          onExitRace={() => {
            engineRef.current?.playUiSfx();
            engineRef.current?.exitRace();
            setOverlay('none');
          }}
          onOpenMap={() => {
            returnOverlayRef.current = 'pause';
            engineRef.current?.playUiSfx();
            setOverlay('map');
          }}
          onOpenGarage={openGarage}
          onOpenDealership={openDealership}
          onOpenRadio={openRadio}
          onOpenGallery={() => {
            galleryReturnRef.current = 'pause';
            engineRef.current?.playUiSfx();
            setOverlay('gallery');
          }}
          onCycleTime={cycleTimeOfDay}
          onCycleFog={cycleFogLevel}
          onToggleDynamicWeather={toggleDynamicWeather}
          onToggleAudio={toggleAudio}
          onToggleTouch={() => setTouchOverride((curr) => !(curr ?? autoShowTouch))}
          onBackToMainMenu={backToMainMenu}
        />
      )}

      {/* MIDNIGHT CLUB 3 STYLE RACE LOADING SCREEN */}
      {loadingRace && (
        <RaceLoadingOverlay
          event={loadingRace.event}
          vehicleSpec={activeSpec}
          vehicleConfig={activeConfig}
          carPhotoUrl={loadingRace.carPhotoUrl}
          phoneCompact={isPhoneLandscape}
          onComplete={handleCompleteRaceLoading}
        />
      )}

      {/* QUICK BOOT & SCENE TRANSITION LOADING */}
      {screenLoading?.startup && <SplashScreen ready={engineReady} onComplete={handleCompleteScreenLoading} />}
      {screenLoading && !screenLoading.startup && (
        <ScreenLoadingOverlay
          title={screenLoading.title}
          subtitle={screenLoading.subtitle}
          tip={screenLoading.tip}
          durationMs={screenLoading.durationMs}
          onComplete={handleCompleteScreenLoading}
        />
      )}

      {/* CAMERA SHUTTER FLASH */}
      {photoFlash && (
        <div className="pointer-events-none fixed inset-0 z-50 bg-white/85 transition-opacity duration-200" />
      )}

      {/* TOAST */}
      {toast && (
        <div className="pointer-events-none fixed left-1/2 top-5 z-40 -translate-x-1/2 rounded-lg border border-amber-400/50 bg-[#0a0d12]/95 px-4 py-2 text-xs font-semibold text-white shadow-xl">
          {toast}
        </div>
      )}
    </div>
  );
}
