import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Camera, Car, Check, Eye, EyeOff, Flag, Fuel, Gauge, Images, MapPin, Navigation, RotateCcw, ShieldAlert, TrendingUp, Trophy, Wrench, X, Zap, ZoomIn, ZoomOut } from 'lucide-react';
import { CITY_RACERS, type ChampionshipLength, type CityRacer } from '../game/championshipsData';
import type { MapWaypoint, RandomCollectible } from '../game/engine';
import { SMASH_BILLBOARDS, STUNT_RAMPS } from '../game/stuntsData';
import { PURSUIT_BREAKERS, SPEED_TRAPS } from '../game/worldFeaturesData';
import {
  CITIES,
  LANDMARKS,
  ORLA_SPAWN,
  PHOTO_SPOTS,
  RACE_EVENTS,
  WORLD_BOUNDS,
  getClosestRoadPoint,
  worldToMapUV,
  type RaceEvent,
  type Vec2,
} from '../game/worldLayout';
import { buildStaticWorldCanvas } from './Minimap';

interface MapModalProps {
  playerX: number;
  playerZ: number;
  waypoint: MapWaypoint | null;
  waypointRoute?: Vec2[];
  cityRacerPositions?: Array<{ id: string; x: number; z: number; heading: number }>;
  onSetWaypoint: (wp: MapWaypoint | null) => void;
  onClose: () => void;
  onStartRace: (eventId: string) => void;
  onChallengeRacer: (racer: CityRacer) => void;
  onTeleport: (x: number, z: number) => void;
  onTeleportToRacer: (racerId: string) => void;
  onOpenGarage: () => void;
  onOpenGallery?: () => void;
  collectedPhotos?: string[];
  collectibles?: RandomCollectible[];
  collectiblesFound?: number;
  smashedBillboardIds?: string[];
  jumpedRampIds?: string[];
  bestJumpMeters?: number;
  speedTrapRecords?: Record<string, number>;
  wonEvents: string[];
  defeatedRacers: Record<string, ChampionshipLength[]>;
}

type MapLayerKey =
  | 'races'
  | 'racers'
  | 'garages'
  | 'dealerships'
  | 'gas'
  | 'photos'
  | 'ramps'
  | 'billboards'
  | 'radars'
  | 'breakers'
  | 'collectibles';

const MAP_LAYERS_KEY = 'mancos-e-furiosos-map-layers-v1';

const DEFAULT_LAYERS: Record<MapLayerKey, boolean> = {
  races: true,
  racers: false,
  garages: true,
  dealerships: true,
  gas: true,
  photos: false,
  ramps: false,
  billboards: false,
  radars: false,
  breakers: false,
  collectibles: false,
};

const LAYER_META: Array<{ key: MapLayerKey; label: string; dot: string }> = [
  { key: 'races', label: 'Corridas', dot: '#f59e0b' },
  { key: 'racers', label: 'Corredores', dot: '#a855f7' },
  { key: 'garages', label: 'Garagens', dot: '#10b981' },
  { key: 'dealerships', label: 'Concess.', dot: '#0ea5e9' },
  { key: 'gas', label: 'Postos', dot: '#fbbf24' },
  { key: 'photos', label: 'Fotos', dot: '#38bdf8' },
  { key: 'ramps', label: 'Rampas', dot: '#f97316' },
  { key: 'billboards', label: 'Outdoors', dot: '#fb7185' },
  { key: 'radars', label: 'Radares', dot: '#06b6d4' },
  { key: 'breakers', label: 'Breakers', dot: '#ef4444' },
  { key: 'collectibles', label: 'Veículos', dot: '#d946ef' },
];

function loadMapLayers(): Record<MapLayerKey, boolean> {
  try {
    const raw = window.localStorage.getItem(MAP_LAYERS_KEY);
    if (!raw) return { ...DEFAULT_LAYERS };
    const parsed = JSON.parse(raw) as Partial<Record<MapLayerKey, unknown>>;
    const next = { ...DEFAULT_LAYERS };
    (Object.keys(DEFAULT_LAYERS) as MapLayerKey[]).forEach((k) => {
      if (typeof parsed[k] === 'boolean') next[k] = parsed[k] as boolean;
    });
    return next;
  } catch {
    return { ...DEFAULT_LAYERS };
  }
}

type EventFilter =
  | 'all'
  | 'autodromo'
  | 'racers'
  | 'drag'
  | 'offroad'
  | 'intercity'
  | 'aramar'
  | 'sao-jeronimo'
  | 'imaculada'
  | 'barra';

const FILTERS: Array<{ id: EventFilter; label: string }> = [
  { id: 'all', label: `Todas (${RACE_EVENTS.length})` },
  { id: 'autodromo', label: 'Autódromo' },
  { id: 'racers', label: `Corredores (${CITY_RACERS.length})` },
  { id: 'drag', label: 'Arrancada' },
  { id: 'offroad', label: 'Rallye' },
  { id: 'intercity', label: 'Entre Cidades' },
  { id: 'aramar', label: 'Aramar' },
  { id: 'sao-jeronimo', label: 'S. Jerônimo' },
  { id: 'imaculada', label: 'Imaculada' },
  { id: 'barra', label: 'Barra' },
];

export function fitMapViewport(width: number, height: number, ratio: number) {
  if (width <= 0 || height <= 0 || ratio <= 0) return null;
  const fittedWidth = Math.floor(Math.min(width, height * ratio));
  return { width: fittedWidth, height: Math.floor(fittedWidth / ratio) };
}

export function MapModal({
  playerX,
  playerZ,
  waypoint,
  waypointRoute,
  cityRacerPositions,
  onSetWaypoint,
  onClose,
  onStartRace,
  onChallengeRacer,
  onTeleport,
  onTeleportToRacer,
  onOpenGarage,
  onOpenGallery,
  collectedPhotos = [],
  collectibles = [],
  collectiblesFound = 0,
  smashedBillboardIds = [],
  jumpedRampIds = [],
  bestJumpMeters = 0,
  speedTrapRecords = {},
  wonEvents,
  defeatedRacers,
}: MapModalProps) {
  const [tab, setTab] = useState<'map' | 'events' | 'vehicles' | 'filters'>('map');
  const [filter, setFilter] = useState<EventFilter>('all');
  const [viewMode, setViewMode] = useState<'game' | 'ref'>('game');
  const [hoveredEventId, setHoveredEventId] = useState<string | null>(null);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [layers, setLayers] = useState<Record<MapLayerKey, boolean>>(() => loadMapLayers());
  const vehicleTokens = collectibles.filter(col => col.kind === 'vehicle' && col.vehicleId)
    .sort((a,b) => (a.vehicleName ?? a.label).localeCompare(b.vehicleName ?? b.label, 'pt-BR'));

  const toggleLayer = (key: MapLayerKey) => {
    setLayers((prev) => {
      const next = { ...prev, [key]: !prev[key] };
      try {
        window.localStorage.setItem(MAP_LAYERS_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  };

  const setAllLayers = (visible: boolean) => {
    const next: Record<MapLayerKey, boolean> = {
      races: visible,
      racers: visible,
      garages: visible,
      dealerships: visible,
      gas: visible,
      photos: visible,
      ramps: visible,
      billboards: visible,
      radars: visible,
      breakers: visible,
      collectibles: visible,
    };
    setLayers(next);
    try {
      window.localStorage.setItem(MAP_LAYERS_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage errors
    }
  };
  const showEssentialLayers = () => {
    const next = { ...DEFAULT_LAYERS };
    setLayers(next);
    try { window.localStorage.setItem(MAP_LAYERS_KEY, JSON.stringify(next)); } catch {}
  };
  const mapCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const mapViewportRef = useRef<HTMLDivElement | null>(null);
  const mapInnerRef = useRef<HTMLDivElement | null>(null);
  const [fitSize, setFitSize] = useState<{ width: number; height: number } | null>(null);
  // Measure the available frame instead of sizing from the device width.
  // This also works on Android WebViews without CSS container-query units.
  useLayoutEffect(() => {
    if (tab !== 'map') return;
    const frame = mapViewportRef.current;
    if (!frame) return;
    const ratio = viewMode === 'game' ? 330 / 226 : 16 / 9;
    const fit = () => {
      const size = fitMapViewport(frame.clientWidth, frame.clientHeight, ratio);
      if (size) setFitSize(prev => prev?.width === size.width && prev.height === size.height ? prev : size);
    };
    fit();
    const observer = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(fit) : null;
    observer?.observe(frame);
    window.addEventListener('resize', fit);
    return () => {
      observer?.disconnect();
      window.removeEventListener('resize', fit);
    };
  }, [tab, viewMode]);
  const dragRef = useRef<{
    active: boolean;
    moved: boolean;
    startX: number;
    startY: number;
    origPanX: number;
    origPanY: number;
  }>({ active: false, moved: false, startX: 0, startY: 0, origPanX: 0, origPanY: 0 });
  const pinchRef = useRef<{ active: boolean; startDist: number; startZoom: number }>({
    active: false,
    startDist: 1,
    startZoom: 1,
  });
  const staticWorld = useMemo(() => buildStaticWorldCanvas(), []);

  const playerUV = worldToMapUV(playerX, playerZ);
  const garage = LANDMARKS.find((l) => l.kind === 'garage')!;
  const garageUV = worldToMapUV(garage.pos.x, garage.pos.z);
  const dealership = LANDMARKS.find((l) => l.kind === 'dealership')!;
  const dealershipUV = worldToMapUV(dealership.pos.x, dealership.pos.z);

  const filteredEvents = useMemo(() => {
    if (filter === 'racers') return [];
    if (filter === 'all') return RACE_EVENTS;
    if (filter === 'autodromo') {
      return RACE_EVENTS.filter((ev) => ev.id.startsWith('autodromo-'));
    }
    if (filter === 'drag') {
      return RACE_EVENTS.filter((ev) => ev.type === 'Arrancada');
    }
    if (filter === 'offroad') {
      return RACE_EVENTS.filter((ev) => ev.type === 'Off-Road');
    }
    if (filter === 'intercity') {
      return RACE_EVENTS.filter(
        (ev) => ev.city.includes('→') || ev.city.includes('Circular') || ev.city.includes('Todas')
      );
    }
    if (filter === 'aramar') {
      return RACE_EVENTS.filter((ev) => ev.city === 'Aramar' || ev.city.startsWith('Aramar →'));
    }
    if (filter === 'sao-jeronimo') {
      return RACE_EVENTS.filter((ev) => ev.city.includes('São Jerônimo'));
    }
    if (filter === 'imaculada') {
      return RACE_EVENTS.filter((ev) => ev.city.includes('Imaculada'));
    }
    return RACE_EVENTS.filter((ev) => ev.city.includes('Barra'));
  }, [filter]);

  const highlightedEvent = useMemo(
    () => RACE_EVENTS.find((e) => e.id === hoveredEventId) ?? null,
    [hoveredEventId]
  );

  // Paint crisp 1:1 interactive live map canvas (matching 3D world & Minimap pixel-for-pixel!)
  useEffect(() => {
    if (viewMode !== 'game') return;
    const canvas = mapCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);
    ctx.drawImage(staticWorld, 0, 0, w, h);

    const toPx = (wx: number, wz: number) => ({
      x: ((wx - WORLD_BOUNDS.minX) / (WORLD_BOUNDS.maxX - WORLD_BOUNDS.minX)) * w,
      y: ((wz - WORLD_BOUNDS.minZ) / (WORLD_BOUNDS.maxZ - WORLD_BOUNDS.minZ)) * h,
    });

    // City Names
    ctx.font = '700 18px Inter, system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    CITIES.forEach((c) => {
      const lblZ = c.id === 'aramar' ? c.center.z - 180 : c.center.z - 225;
      const p = toPx(c.center.x, lblZ);
      ctx.lineWidth = 4;
      ctx.strokeStyle = 'rgba(9, 13, 20, 0.85)';
      ctx.strokeText(c.name.toUpperCase(), p.x, p.y);
      ctx.fillStyle = '#f8fafc';
      ctx.fillText(c.name.toUpperCase(), p.x, p.y);
    });
    {
      const orlaLbl = toPx(415, 1020);
      ctx.font = '700 13px Inter, system-ui, sans-serif';
      ctx.lineWidth = 3.5;
      ctx.strokeStyle = 'rgba(9, 13, 20, 0.85)';
      ctx.strokeText('ORLA DE ARAMAR', orlaLbl.x, orlaLbl.y);
      ctx.fillStyle = '#fde68a';
      ctx.fillText('ORLA DE ARAMAR', orlaLbl.x, orlaLbl.y);

      const orlaRioLbl = toPx(255, 104);
      ctx.strokeText('ORLA DO RIO', orlaRioLbl.x, orlaRioLbl.y);
      ctx.fillStyle = '#86efac';
      ctx.fillText('ORLA DO RIO', orlaRioLbl.x, orlaRioLbl.y);
    }

    // Highlight hovered race event routePath directly along real roads!
    if (highlightedEvent && highlightedEvent.routePath.length > 1) {
      const pts = highlightedEvent.routePath;
      ctx.beginPath();
      pts.forEach((pt, idx) => {
        const lp = toPx(pt.x, pt.z);
        if (idx === 0) ctx.moveTo(lp.x, lp.y);
        else ctx.lineTo(lp.x, lp.y);
      });
      if (highlightedEvent.closed) ctx.closePath();
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.88)';
      ctx.lineWidth = 8;
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      ctx.stroke();

      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 4.2;
      ctx.stroke();
    }

    // Draw solid blue road-following GPS route (matching yellow race route styling!)
    if (waypoint && waypointRoute && waypointRoute.length > 1) {
      ctx.save();
      ctx.beginPath();
      waypointRoute.forEach((pt, idx) => {
        const lp = toPx(pt.x, pt.z);
        if (idx === 0) ctx.moveTo(lp.x, lp.y);
        else ctx.lineTo(lp.x, lp.y);
      });
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.88)';
      ctx.lineWidth = 8;
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      ctx.stroke();

      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 4.2;
      ctx.stroke();
      ctx.restore();
    } else if (waypoint) {
      // Fallback dashed GPS line if route isn't cached yet
      const pFrom = toPx(playerX, playerZ);
      const pTo = toPx(waypoint.x, waypoint.z);
      ctx.save();
      ctx.setLineDash([12, 8]);
      ctx.strokeStyle = waypoint.color || '#38bdf8';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(pFrom.x, pFrom.y);
      ctx.lineTo(pTo.x, pTo.y);
      ctx.stroke();
      ctx.restore();
    }
  }, [viewMode, staticWorld, highlightedEvent, waypoint, waypointRoute, playerX, playerZ]);

  const pinXScale = viewMode === 'ref' ? 82.2 : 100;
  // Gently counter-scale pins when zoomed so closely clustered markers separate cleanly
  const pinScale = 1 / Math.pow(zoom, 0.48);

  const clampPan = (px: number, py: number, z: number) => {
    const vp = mapViewportRef.current;
    const inner = mapInnerRef.current;
    if (!vp || !inner || z <= 1.001) return { x: 0, y: 0 };
    const maxX = Math.max(0, (inner.clientWidth * z - vp.clientWidth) * 0.5);
    const maxY = Math.max(0, (inner.clientHeight * z - vp.clientHeight) * 0.5);
    return {
      x: Math.max(-maxX, Math.min(maxX, px)),
      y: Math.max(-maxY, Math.min(maxY, py)),
    };
  };

  const applyZoom = (nextZoom: number) => {
    const clamped = Math.max(1, Math.min(4, Math.round(nextZoom * 100) / 100));
    setZoom(clamped);
    setPan((prev) => clampPan(prev.x, prev.y, clamped));
  };

  const resetZoom = () => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  };

  const handleWheelZoom = (e: React.WheelEvent<HTMLDivElement>) => {
    e.preventDefault();
    const delta = e.deltaY < 0 ? 0.35 : -0.35;
    applyZoom(zoom + delta);
  };

  const handleMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    dragRef.current = {
      active: zoom > 1.01,
      moved: false,
      startX: e.clientX,
      startY: e.clientY,
      origPanX: pan.x,
      origPanY: pan.y,
    };
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const d = dragRef.current;
    if (!d.active) return;
    const dx = e.clientX - d.startX;
    const dy = e.clientY - d.startY;
    if (Math.hypot(dx, dy) > 5) d.moved = true;
    setPan(clampPan(d.origPanX + dx, d.origPanY + dy, zoom));
  };

  const handleMouseUp = () => {
    dragRef.current.active = false;
  };

  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    if (e.touches.length === 2) {
      const dist = Math.hypot(
        e.touches[0].clientX - e.touches[1].clientX,
        e.touches[0].clientY - e.touches[1].clientY
      );
      pinchRef.current = { active: true, startDist: Math.max(10, dist), startZoom: zoom };
      dragRef.current.active = false;
      dragRef.current.moved = true;
    } else if (e.touches.length === 1 && zoom > 1.01) {
      dragRef.current = {
        active: true,
        moved: false,
        startX: e.touches[0].clientX,
        startY: e.touches[0].clientY,
        origPanX: pan.x,
        origPanY: pan.y,
      };
    }
  };

  const handleTouchMove = (e: React.TouchEvent<HTMLDivElement>) => {
    if (e.touches.length === 2 && pinchRef.current.active) {
      const dist = Math.hypot(
        e.touches[0].clientX - e.touches[1].clientX,
        e.touches[0].clientY - e.touches[1].clientY
      );
      const nextZ = pinchRef.current.startZoom * (dist / pinchRef.current.startDist);
      applyZoom(nextZ);
    } else if (e.touches.length === 1 && dragRef.current.active) {
      const dx = e.touches[0].clientX - dragRef.current.startX;
      const dy = e.touches[0].clientY - dragRef.current.startY;
      if (Math.hypot(dx, dy) > 5) dragRef.current.moved = true;
      setPan(clampPan(dragRef.current.origPanX + dx, dragRef.current.origPanY + dy, zoom));
    }
  };

  const handleTouchEnd = () => {
    pinchRef.current.active = false;
    dragRef.current.active = false;
  };

  const getLiveRacerPos = (racer: CityRacer) => {
    const live = cityRacerPositions?.find((p) => p.id === racer.id);
    return live ? { x: live.x, z: live.z } : racer.spawnPos;
  };

  const handleMapClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (dragRef.current.moved) {
      dragRef.current.moved = false;
      return;
    }
    const target = mapInnerRef.current ?? e.currentTarget;
    const rect = target.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const clickXNorm = (e.clientX - rect.left) / rect.width;
    const clickYNorm = (e.clientY - rect.top) / rect.height;
    const u = viewMode === 'ref' ? clickXNorm / 0.822 : clickXNorm;
    if (u < 0 || u > 1 || clickYNorm < 0 || clickYNorm > 1) return;

    const rawX = WORLD_BOUNDS.minX + u * (WORLD_BOUNDS.maxX - WORLD_BOUNDS.minX);
    const rawZ = WORLD_BOUNDS.minZ + clickYNorm * (WORLD_BOUNDS.maxZ - WORLD_BOUNDS.minZ);
    const snapped = getClosestRoadPoint(rawX, rawZ);

    let label = 'Ponto no Mapa';
    let bestDist = Infinity;
    for (const c of CITIES) {
      const d = Math.hypot(snapped.x - c.center.x, snapped.z - c.center.z);
      if (d < bestDist) {
        bestDist = d;
        if (d < c.radius + 220) {
          label = `Ponto em ${c.name}`;
        }
      }
    }

    onSetWaypoint({
      kind: 'custom',
      id: `custom-${Math.round(snapped.x)}-${Math.round(snapped.z)}`,
      label,
      x: snapped.x,
      z: snapped.z,
      color: '#38bdf8',
    });
  };

  return (
    <div className="map-modal-overlay fixed inset-0 z-30 flex items-center justify-center bg-black/80">
      <div className="map-modal-panel flex h-full w-full max-w-6xl min-h-0 flex-col gap-2 overflow-hidden rounded-xl border border-white/15 bg-[#0a0d12] p-2 shadow-2xl sm:p-3">
        <header className="map-modal-header flex shrink-0 items-center justify-between gap-2">
          <div className="min-w-0">
            <h2 className="font-display truncate text-base font-bold text-white">Costa de Aramar</h2>
            <p className="hidden text-[11px] text-slate-400 sm:block">{wonEvents.length}/{RACE_EVENTS.length} eventos vencidos</p>
          </div>
          <nav aria-label="Seções do mapa" className="map-modal-tabs flex min-w-0 items-center gap-1">
            {([{ id: 'map', label: 'Mapa' }, { id: 'events', label: 'Eventos' }, { id: 'vehicles', label: `Fichas (${vehicleTokens.length})` }, { id: 'filters', label: 'Filtros' }] as const).map(item => (
              <button key={item.id} type="button" aria-pressed={tab === item.id} onClick={() => setTab(item.id)}
                className={`min-h-[40px] rounded-lg px-3 text-xs font-bold whitespace-nowrap ${tab === item.id ? 'bg-amber-500 text-slate-950' : 'bg-white/6 text-slate-300'}`}>
                {item.label}
              </button>
            ))}
          </nav>
          <button onClick={onClose} className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-white/15 text-white" aria-label="Fechar mapa">
            <X className="h-5 w-5" />
          </button>
        </header>
        <div className={`${tab === 'map' ? 'flex' : 'hidden'} min-h-0 flex-1 flex-col gap-1.5`}>
          <div className="map-mode-bar flex shrink-0 flex-wrap items-center justify-between gap-1 px-1">
            <div className="flex items-center gap-1.5">
              <button
                onClick={() => { setViewMode('game'); resetZoom(); }}
                className={`rounded px-2.5 py-1 text-[11px] font-semibold cursor-pointer ${
                  viewMode === 'game'
                    ? 'bg-amber-500 text-slate-950'
                    : 'bg-white/6 text-slate-300 hover:bg-white/12'
                }`}
              >
                Mapa do Jogo 1:1
              </button>
              <button
                onClick={() => { setViewMode('ref'); resetZoom(); }}
                className={`rounded px-2.5 py-1 text-[11px] font-semibold cursor-pointer ${
                  viewMode === 'ref'
                    ? 'bg-amber-500 text-slate-950'
                    : 'bg-white/6 text-slate-300 hover:bg-white/12'
                }`}
              >
                Referência Oficial
              </button>
              {onOpenGallery && (
                <button
                  onClick={onOpenGallery}
                  className="flex items-center gap-1 rounded border border-amber-400/40 bg-amber-500/12 px-2.5 py-1 text-[11px] font-semibold text-amber-300 hover:bg-amber-500/22 cursor-pointer whitespace-nowrap"
                >
                  <Images className="h-3.5 w-3.5" />
                  Panoramas
                </button>
              )}
            </div>
            {waypoint && (
              <button onClick={() => onSetWaypoint(null)} className="shrink-0 rounded border border-sky-400/40 px-2 py-1 text-[11px] text-sky-300">Limpar GPS</button>
            )}
          </div>

          <div className="map-fit-frame relative flex min-h-0 flex-1 items-center justify-center overflow-hidden rounded-lg border border-white/10 bg-[#0b1722]">
            {/* Floating Zoom Controls */}
            <div className="absolute right-2.5 top-2.5 z-30 flex items-center gap-1 rounded-lg border border-white/20 bg-[#0a0d12]/88 p-1 shadow-xl backdrop-blur-sm">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  applyZoom(zoom - 0.5);
                }}
                disabled={zoom <= 1}
                aria-label="Reduzir zoom"
                className="flex h-7 w-7 items-center justify-center rounded bg-white/8 text-white hover:bg-white/18 disabled:opacity-35 cursor-pointer"
              >
                <ZoomOut className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  resetZoom();
                }}
                title="Resetar zoom"
                className="font-mono-nums flex h-7 min-w-[40px] items-center justify-center rounded px-1.5 text-[11px] font-bold text-amber-300 hover:bg-white/10 cursor-pointer"
              >
                {zoom.toFixed(1)}×
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  applyZoom(zoom + 0.5);
                }}
                disabled={zoom >= 4}
                aria-label="Aumentar zoom"
                className="flex h-7 w-7 items-center justify-center rounded bg-white/8 text-white hover:bg-white/18 disabled:opacity-35 cursor-pointer"
              >
                <ZoomIn className="h-3.5 w-3.5" />
              </button>
              {zoom > 1.01 && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    resetZoom();
                  }}
                  aria-label="Centralizar mapa"
                  className="flex h-7 w-7 items-center justify-center rounded bg-white/8 text-slate-300 hover:bg-white/18 cursor-pointer"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            <div
              ref={mapViewportRef}
              onWheel={handleWheelZoom}
              onMouseDown={handleMouseDown}
              onMouseMove={handleMouseMove}
              onMouseUp={handleMouseUp}
              onMouseLeave={handleMouseUp}
              onTouchStart={handleTouchStart}
              onTouchMove={handleTouchMove}
              onTouchEnd={handleTouchEnd}
              onTouchCancel={handleTouchEnd}
              onClick={handleMapClick}
              title="Role para dar zoom · Arraste para mover · Clique para traçar rota GPS"
              className={`map-fit-viewport absolute inset-0 flex items-center justify-center overflow-hidden rounded select-none touch-none ${zoom > 1.01 ? 'cursor-grab active:cursor-grabbing' : 'cursor-crosshair'}`}
              style={{ '--map-ratio': viewMode === 'game' ? 330/226 : 16/9 } as React.CSSProperties}
            >
              <div
                ref={mapInnerRef}
                className="map-fit-inner relative flex-none origin-center"
                style={{
                  width: fitSize?.width,
                  height: fitSize?.height,
                  transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
                }}
              >
              {viewMode === 'game' ? (
                <canvas
                  ref={mapCanvasRef}
                  width={1122}
                  height={768}
                  className="block h-full w-full"
                />
              ) : (
                <img
                  src="/assets/aistudio/Creating_procedural_game_map_3023109a_2K_9f854d77.jpg"
                  alt="Mapa Geográfico de Zoneamento — Costa de Aramar"
                  referrerPolicy="no-referrer"
                  className="block h-full w-full object-fill"
                />
              )}

              {/* Interactive Event Pins */}
              {layers.races && RACE_EVENTS.map((ev: RaceEvent) => {
                const uv = worldToMapUV(ev.mapPos.x, ev.mapPos.z);
                const won = wonEvents.includes(ev.id);
                const isOffroad = ev.type === 'Off-Road';
                const isIntercity =
                  ev.city.includes('→') || ev.city.includes('Circular') || ev.city.includes('Todas');
                const isHovered = hoveredEventId === ev.id;
                const isMarked = waypoint?.kind === 'event' && waypoint.id === ev.id;
                return (
                  <button
                    key={ev.id}
                    onMouseEnter={() => setHoveredEventId(ev.id)}
                    onMouseLeave={() => setHoveredEventId(null)}
                    onClick={(e) => {
                      e.stopPropagation();
                      if (isMarked) {
                        onSetWaypoint(null);
                      } else {
                        onSetWaypoint({
                          kind: 'event',
                          id: ev.id,
                          label: ev.name,
                          x: ev.mapPos.x,
                          z: ev.mapPos.z,
                          color: '#38bdf8',
                        });
                      }
                    }}
                    title={`${ev.name} — Clique para ${isMarked ? 'desmarcar' : 'marcar no minimapa'}`}
                    className={`absolute flex h-[18px] w-[18px] sm:h-5 sm:w-5 items-center justify-center rounded-full border-[1.5px] shadow-md transition-colors cursor-pointer ${
                      isMarked
                        ? 'border-sky-300 ring-2 ring-sky-400/60 z-20'
                        : isHovered
                        ? 'border-white z-10'
                        : 'border-white/90'
                    } ${
                      isMarked
                        ? 'bg-sky-400 text-slate-950'
                        : won
                        ? 'bg-emerald-400 text-slate-950'
                        : ev.id.startsWith('autodromo-')
                        ? 'bg-red-500 text-white'
                        : isOffroad
                        ? 'bg-orange-400 text-slate-950'
                        : isIntercity
                        ? 'bg-sky-400 text-slate-950'
                        : 'bg-amber-500 text-slate-950'
                    }`}
                    style={{
                      left: `${uv.u * pinXScale}%`,
                      top: `${uv.v * 100}%`,
                      transform: `translate(-50%, -50%) scale(${(isMarked || isHovered ? 1.2 : 1) * pinScale})`,
                    }}
                  >
                    {isMarked ? (
                      <MapPin className="h-2.5 w-2.5" />
                    ) : won ? (
                      <Check className="h-2.5 w-2.5 stroke-[2.8]" />
                    ) : (
                      <Flag className="h-2.5 w-2.5" />
                    )}
                  </button>
                );
              })}

              {/* Interactive City Racer Pins (Diamond Championships — live roaming positions!) */}
              {layers.racers && CITY_RACERS.map((racer) => {
                const livePos = getLiveRacerPos(racer);
                const uv = worldToMapUV(livePos.x, livePos.z);
                const beaten = (defeatedRacers[racer.id]?.length ?? 0) > 0;
                const isMarked = waypoint?.kind === 'racer' && waypoint.id === racer.id;
                return (
                  <button
                    key={racer.id}
                    onClick={(e) => {
                      e.stopPropagation();
                      if (isMarked) {
                        onSetWaypoint(null);
                      } else {
                        onSetWaypoint({
                          kind: 'racer',
                          id: racer.id,
                          label: `${racer.name} "${racer.nickname}"`,
                          x: livePos.x,
                          z: livePos.z,
                          color: racer.accentColor,
                        });
                      }
                    }}
                    title={`${racer.name} "${racer.nickname}" — Clique para ${isMarked ? 'desmarcar' : 'marcar no minimapa'}`}
                    className={`absolute flex h-[17px] w-[17px] sm:h-[19px] sm:w-[19px] items-center justify-center rounded-[3px] border-[1.5px] shadow-md cursor-pointer ${
                      isMarked ? 'border-sky-300 ring-2 ring-sky-400/60 z-20' : 'border-white/90 z-10'
                    }`}
                    style={{
                      left: `${uv.u * pinXScale}%`,
                      top: `${uv.v * 100}%`,
                      backgroundColor: beaten ? '#10b981' : racer.accentColor,
                      transform: `translate(-50%, -50%) rotate(45deg) scale(${(isMarked ? 1.2 : 1) * pinScale})`,
                    }}
                  >
                    <Trophy className="h-2.5 w-2.5 -rotate-45 text-slate-950" />
                  </button>
                );
              })}

              {/* Custom GPS Waypoint Pin */}
              {waypoint?.kind === 'custom' && (() => {
                const wpUV = worldToMapUV(waypoint.x, waypoint.z);
                return (
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      onSetWaypoint(null);
                    }}
                    title={`${waypoint.label} — Clique para limpar rota`}
                    className="absolute flex h-5 w-5 items-center justify-center rounded-full border-[1.5px] border-white bg-sky-400 text-slate-950 ring-2 ring-sky-400/55 shadow-md z-20 cursor-pointer"
                    style={{
                      left: `${wpUV.u * pinXScale}%`,
                      top: `${wpUV.v * 100}%`,
                      transform: `translate(-50%, -50%) scale(${1.12 * pinScale})`,
                    }}
                  >
                    <MapPin className="h-3 w-3" />
                  </button>
                );
              })()}

              {/* Dealership Pin — Aramar */}
              {layers.dealerships && (
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  onSetWaypoint({
                    kind: 'custom',
                    id: dealership.id,
                    label: dealership.name,
                    x: dealership.pos.x,
                    z: dealership.pos.z,
                    color: '#38bdf8',
                  });
                }}
                title={`${dealership.name} (Aramar) — Clique para traçar rota GPS`}
                className="absolute flex h-5 w-5 sm:h-[22px] sm:w-[22px] items-center justify-center rounded-full border-[1.5px] border-white bg-sky-500 text-slate-950 shadow-md cursor-pointer z-10"
                style={{
                  left: `${dealershipUV.u * pinXScale}%`,
                  top: `${dealershipUV.v * 100}%`,
                  transform: `translate(-50%, -50%) scale(${pinScale})`,
                }}
              >
                <Car className="h-3 w-3" />
              </button>
              )}

              {/* Garage / Workshop Pin — São Jerônimo */}
              {layers.garages && (
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  onSetWaypoint({
                    kind: 'custom',
                    id: garage.id,
                    label: garage.name,
                    x: garage.pos.x,
                    z: garage.pos.z,
                    color: '#10b981',
                  });
                }}
                title={`${garage.name} (São Jerônimo) — Clique para traçar rota GPS`}
                className="absolute flex h-5 w-5 sm:h-[22px] sm:w-[22px] items-center justify-center rounded-full border-[1.5px] border-white bg-emerald-500 text-slate-950 shadow-md cursor-pointer z-10"
                style={{
                  left: `${garageUV.u * pinXScale}%`,
                  top: `${garageUV.v * 100}%`,
                  transform: `translate(-50%, -50%) scale(${pinScale})`,
                }}
              >
                <Wrench className="h-3 w-3" />
              </button>
              )}

              {/* Gas Stations / Pit Stops Pins (Vehicle Repairs & Nitro Refill) */}
              {layers.gas && LANDMARKS.filter((l) => l.kind === 'gas').map((gas) => {
                const gasUV = worldToMapUV(gas.pos.x, gas.pos.z);
                const isMarked = waypoint?.kind === 'custom' && waypoint.id === gas.id;
                return (
                  <button
                    key={gas.id}
                    onClick={(e) => {
                      e.stopPropagation();
                      if (isMarked) {
                        onSetWaypoint(null);
                      } else {
                        onSetWaypoint({
                          kind: 'custom',
                          id: gas.id,
                          label: gas.name,
                          x: gas.pos.x,
                          z: gas.pos.z,
                          color: '#f59e0b',
                        });
                      }
                    }}
                    title={`${gas.name} — Posto & Pit Stop (Repara Veículo e Enche Nitro) — Clique para traçar rota GPS`}
                    className={`absolute flex h-[17px] w-[17px] sm:h-[19px] sm:w-[19px] items-center justify-center rounded-full border-[1.5px] shadow-md cursor-pointer z-10 ${
                      isMarked
                        ? 'border-amber-300 bg-amber-400 text-slate-950 ring-2 ring-amber-400/60'
                        : 'border-white/90 bg-amber-500 text-slate-950'
                    }`}
                    style={{
                      left: `${gasUV.u * pinXScale}%`,
                      top: `${gasUV.v * 100}%`,
                      transform: `translate(-50%, -50%) scale(${(isMarked ? 1.2 : 1) * pinScale})`,
                    }}
                  >
                    <Fuel className="h-2.5 w-2.5" />
                  </button>
                );
              })}

              {/* Panoramic Photo Checkpoint Pins */}
              {layers.photos && PHOTO_SPOTS.map((spot) => {
                const spotUV = worldToMapUV(spot.pos.x, spot.pos.z);
                const done = collectedPhotos.includes(spot.id);
                const isMarked = waypoint?.kind === 'custom' && waypoint.id === `photo-${spot.id}`;
                return (
                  <button
                    key={spot.id}
                    onClick={(e) => {
                      e.stopPropagation();
                      if (isMarked) {
                        onSetWaypoint(null);
                      } else {
                        onSetWaypoint({
                          kind: 'custom',
                          id: `photo-${spot.id}`,
                          label: spot.name,
                          x: spot.pos.x,
                          z: spot.pos.z,
                          color: done ? '#10b981' : '#38bdf8',
                        });
                      }
                    }}
                    title={`${spot.name} — ${done ? 'Foto coletada' : 'Checkpoint de Foto Panorâmica'} — Clique para traçar rota GPS`}
                    className={`absolute flex h-[17px] w-[17px] sm:h-[19px] sm:w-[19px] items-center justify-center rounded-full border-[1.5px] shadow-md cursor-pointer z-10 ${
                      isMarked
                        ? 'border-sky-200 bg-sky-400 text-slate-950 ring-2 ring-sky-400/60'
                        : done
                        ? 'border-white/90 bg-emerald-500 text-slate-950'
                        : 'border-white/90 bg-sky-500 text-slate-950'
                    }`}
                    style={{
                      left: `${spotUV.u * pinXScale}%`,
                      top: `${spotUV.v * 100}%`,
                      transform: `translate(-50%, -50%) scale(${(isMarked ? 1.2 : 1) * pinScale})`,
                    }}
                  >
                    <Camera className="h-2.5 w-2.5" />
                  </button>
                );
              })}

              {/* Hidden Vehicle Unlock Pins (Veículopédia only — cash & crates stay hidden on map!) */}
              {layers.collectibles &&
                collectibles
                  .filter((col) => col.kind === 'vehicle')
                  .map((col) => {
                    const cUV = worldToMapUV(col.x, col.z);
                    const isMarked = waypoint?.kind === 'custom' && waypoint.id === col.id;
                    const label = col.vehicleName
                      ? `Veículopédia: ${col.vehicleName}`
                      : col.label;
                    return (
                      <button
                        key={col.id}
                        onClick={(e) => {
                          e.stopPropagation();
                          if (isMarked) {
                            onSetWaypoint(null);
                          } else {
                            onSetWaypoint({
                              kind: 'custom',
                              id: col.id,
                              label,
                              x: col.x,
                              z: col.z,
                              color: '#d946ef',
                            });
                          }
                        }}
                        title={`${label}${col.vehicleCategory ? ` (${col.vehicleCategory})` : ''} — Clique para traçar rota`}
                        className={`absolute flex h-[17px] w-[17px] sm:h-[19px] sm:w-[19px] items-center justify-center rounded-[3px] border-[1.5px] bg-fuchsia-500 text-white shadow-md cursor-pointer z-10 ${
                          isMarked ? 'border-white ring-2 ring-fuchsia-300/80 z-20' : 'border-white/90'
                        }`}
                        style={{
                          left: `${cUV.u * pinXScale}%`,
                          top: `${cUV.v * 100}%`,
                          transform: `translate(-50%, -50%) rotate(45deg) scale(${(isMarked ? 1.25 : 1) * pinScale})`,
                        }}
                      >
                        <Car className="h-2.5 w-2.5 -rotate-45" />
                      </button>
                    );
                  })}

              {/* Stunt Jump Ramp Pins */}
              {layers.ramps &&
                STUNT_RAMPS.map((r) => {
                  const rUV = worldToMapUV(r.x, r.z);
                  const done = jumpedRampIds.includes(r.id);
                  const isMarked = waypoint?.kind === 'custom' && waypoint.id === `ramp-${r.id}`;
                  return (
                    <button
                      key={r.id}
                      onClick={(e) => {
                        e.stopPropagation();
                        if (isMarked) {
                          onSetWaypoint(null);
                        } else {
                          onSetWaypoint({
                            kind: 'custom',
                            id: `ramp-${r.id}`,
                            label: `${r.name} (Meta: ${r.targetDist}m)`,
                            x: r.x,
                            z: r.z,
                            color: done ? '#10b981' : '#f97316',
                          });
                        }
                      }}
                      title={`${r.name} — ${done ? 'Salto concluído' : `Meta: ${r.targetDist}m`} — Clique para traçar rota`}
                      className={`absolute flex h-[16px] w-[16px] sm:h-[18px] sm:w-[18px] items-center justify-center rounded-sm border-[1.5px] shadow-md cursor-pointer z-10 ${
                        isMarked
                          ? 'border-white bg-orange-400 text-slate-950 ring-2 ring-orange-300/70 z-20'
                          : done
                          ? 'border-white/80 bg-emerald-500/85 text-slate-950'
                          : 'border-white/90 bg-orange-500 text-slate-950'
                      }`}
                      style={{
                        left: `${rUV.u * pinXScale}%`,
                        top: `${rUV.v * 100}%`,
                        transform: `translate(-50%, -50%) scale(${(isMarked ? 1.25 : 1) * pinScale})`,
                      }}
                    >
                      <TrendingUp className="h-2.5 w-2.5" />
                    </button>
                  );
                })}

              {/* Smashable Billboard Pins */}
              {layers.billboards &&
                SMASH_BILLBOARDS.map((b) => {
                  const done = smashedBillboardIds.includes(b.id);
                  if (done) return null; // Keep map clean once smashed!
                  const bUV = worldToMapUV(b.x, b.z);
                  const isMarked = waypoint?.kind === 'custom' && waypoint.id === `bb-${b.id}`;
                  return (
                    <button
                      key={b.id}
                      onClick={(e) => {
                        e.stopPropagation();
                        if (isMarked) {
                          onSetWaypoint(null);
                        } else {
                          onSetWaypoint({
                            kind: 'custom',
                            id: `bb-${b.id}`,
                            label: `${b.name} (+R$ ${b.reward.toLocaleString('pt-BR')})`,
                            x: b.x,
                            z: b.z,
                            color: '#fb7185',
                          });
                        }
                      }}
                      title={`${b.name} (+R$ ${b.reward.toLocaleString('pt-BR')}) — Atravesse para quebrar`}
                      className={`absolute flex h-[15px] w-[15px] sm:h-[17px] sm:w-[17px] items-center justify-center rounded-full border-[1.5px] bg-rose-500 text-white shadow-md cursor-pointer z-10 ${
                        isMarked ? 'border-white ring-2 ring-rose-300/80 z-20' : 'border-white/85'
                      }`}
                      style={{
                        left: `${bUV.u * pinXScale}%`,
                        top: `${bUV.v * 100}%`,
                        transform: `translate(-50%, -50%) scale(${(isMarked ? 1.25 : 1) * pinScale})`,
                      }}
                    >
                      <Zap className="h-2 w-2" />
                    </button>
                  );
                })}

              {/* Speed Trap Radar Pins */}
              {layers.radars &&
                SPEED_TRAPS.map((st) => {
                  const sUV = worldToMapUV(st.x, st.z);
                  const best = speedTrapRecords[st.id] ?? 0;
                  const hit = best >= st.targetKmh;
                  const isMarked = waypoint?.kind === 'custom' && waypoint.id === `radar-${st.id}`;
                  return (
                    <button
                      key={st.id}
                      onClick={(e) => {
                        e.stopPropagation();
                        if (isMarked) {
                          onSetWaypoint(null);
                        } else {
                          onSetWaypoint({
                            kind: 'custom',
                            id: `radar-${st.id}`,
                            label: `${st.name} (Meta: ${st.targetKmh} km/h)`,
                            x: st.x,
                            z: st.z,
                            color: hit ? '#10b981' : '#06b6d4',
                          });
                        }
                      }}
                      title={`${st.name} — ${best > 0 ? `Recorde: ${best} km/h` : `Meta: ${st.targetKmh} km/h`}`}
                      className={`absolute flex h-[16px] w-[16px] sm:h-[18px] sm:w-[18px] items-center justify-center rounded-full border-[1.5px] shadow-md cursor-pointer z-10 ${
                        isMarked
                          ? 'border-white bg-cyan-300 text-slate-950 ring-2 ring-cyan-300/75 z-20'
                          : hit
                          ? 'border-white/85 bg-emerald-500 text-slate-950'
                          : 'border-white/90 bg-cyan-500 text-slate-950'
                      }`}
                      style={{
                        left: `${sUV.u * pinXScale}%`,
                        top: `${sUV.v * 100}%`,
                        transform: `translate(-50%, -50%) scale(${(isMarked ? 1.25 : 1) * pinScale})`,
                      }}
                    >
                      <Gauge className="h-2.5 w-2.5" />
                    </button>
                  );
                })}

              {/* Pursuit Breaker Pins */}
              {layers.breakers &&
                PURSUIT_BREAKERS.map((pb) => {
                  const pUV = worldToMapUV(pb.x, pb.z);
                  const isMarked = waypoint?.kind === 'custom' && waypoint.id === `pb-${pb.id}`;
                  return (
                    <button
                      key={pb.id}
                      onClick={(e) => {
                        e.stopPropagation();
                        if (isMarked) {
                          onSetWaypoint(null);
                        } else {
                          onSetWaypoint({
                            kind: 'custom',
                            id: `pb-${pb.id}`,
                            label: `${pb.name} (Pursuit Breaker)`,
                            x: pb.x,
                            z: pb.z,
                            color: '#ef4444',
                          });
                        }
                      }}
                      title={`${pb.name} — Derrube na fuga para destruir viaturas próximas`}
                      className={`absolute flex h-[16px] w-[16px] sm:h-[18px] sm:w-[18px] items-center justify-center rounded-sm border-[1.5px] bg-red-600 text-white shadow-md cursor-pointer z-10 ${
                        isMarked ? 'border-white ring-2 ring-red-300/80 z-20' : 'border-yellow-300'
                      }`}
                      style={{
                        left: `${pUV.u * pinXScale}%`,
                        top: `${pUV.v * 100}%`,
                        transform: `translate(-50%, -50%) rotate(45deg) scale(${(isMarked ? 1.25 : 1) * pinScale})`,
                      }}
                    >
                      <ShieldAlert className="h-2.5 w-2.5 -rotate-45" />
                    </button>
                  );
                })}

              {/* Live Player Position Pin */}
              <div
                className="pointer-events-none absolute z-20"
                style={{
                  left: `${playerUV.u * pinXScale}%`,
                  top: `${playerUV.v * 100}%`,
                  transform: `translate(-50%, -50%) scale(${pinScale})`,
                }}
              >
                <div className="h-3 w-3 rounded-full border-[1.5px] border-white bg-sky-400 shadow-[0_0_0_3px_rgba(56,189,248,0.4)]" />
              </div>
              </div>
            </div>
          </div>

        </div>
        <div className={`${tab === 'filters' ? 'flex' : 'hidden'} custom-scroll min-h-0 flex-1 flex-col gap-3 overflow-y-auto p-1`}>
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" onClick={showEssentialLayers} className="min-h-[40px] rounded-lg bg-amber-500 px-3 text-xs font-bold text-slate-950">Essenciais</button>
            <button type="button" onClick={() => setAllLayers(true)} className="min-h-[40px] rounded-lg border border-white/15 px-3 text-xs text-white">Mostrar todas</button>
            <button type="button" onClick={() => setAllLayers(false)} className="min-h-[40px] rounded-lg border border-white/15 px-3 text-xs text-white">Ocultar todas</button>
          </div>
          {/* Category Layer Visibility Toggles */}
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">

            {LAYER_META.map((layer) => {
              const on = layers[layer.key];
              return (
                <button
                  key={layer.key}
                  type="button"
                  onClick={() => toggleLayer(layer.key)}
                  aria-pressed={on}
                  className={`flex min-h-[42px] items-center gap-2 rounded-md border px-3 py-2 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    on
                      ? 'border-white/20 bg-white/10 text-slate-100 hover:bg-white/15'
                      : 'border-white/5 bg-transparent text-slate-500 hover:text-slate-300'
                  }`}
                >
                  <span
                    className={`inline-block h-2 w-2 rounded-full ${on ? '' : 'opacity-30'}`}
                    style={{ backgroundColor: layer.dot }}
                  />
                  <span>{layer.label}</span>
                  {on ? (
                    <Eye className="h-2.5 w-2.5 text-slate-300" />
                  ) : (
                    <EyeOff className="h-2.5 w-2.5 text-slate-500" />
                  )}
                </button>
              );
            })}

          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-[11px] text-slate-400">
            <span className="flex items-center gap-1.5">
              <MapPin className="h-3.5 w-3.5 text-sky-400" />
              Rampas:{' '}
              <strong className="font-mono-nums text-orange-300">
                {jumpedRampIds.length}/{STUNT_RAMPS.length}
              </strong>{' '}
              · Outdoors:{' '}
              <strong className="font-mono-nums text-rose-300">
                {smashedBillboardIds.length}/{SMASH_BILLBOARDS.length}
              </strong>{' '}
              · Radares:{' '}
              <strong className="font-mono-nums text-cyan-300">
                {Object.keys(speedTrapRecords).length}/{SPEED_TRAPS.length}
              </strong>
              {bestJumpMeters > 0 && (
                <>
                  {' '}
                  · Recorde: <strong className="font-mono-nums text-amber-300">{bestJumpMeters} m</strong>
                </>
              )}{' '}
              · Coletáveis:{' '}
              <strong className="font-mono-nums text-emerald-300">{collectiblesFound}</strong>
            </span>
            {waypoint && (
              <button
                onClick={() => onSetWaypoint(null)}
                className="flex items-center gap-1 rounded border border-sky-400/40 bg-sky-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-sky-300 hover:bg-sky-500/25 cursor-pointer"
              >
                <X className="h-3 w-3" />
                Limpar Rota
              </button>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2.5 text-xs text-slate-300">
              <span className="flex items-center gap-1">
                <span className="inline-block h-2 w-2 rounded-xs bg-[#9f873c]" /> Residencial
              </span>
              <span className="flex items-center gap-1">
                <span className="inline-block h-2 w-2 rounded-xs bg-[#386299]" /> Negócios
              </span>
              <span className="flex items-center gap-1">
                <span className="inline-block h-2 w-2 rounded-xs bg-[#9a5430]" /> Histórico
              </span>
              <span className="flex items-center gap-1">
                <span className="inline-block h-2 w-2 rounded-xs bg-[#6e4a8c]" /> Industrial
              </span>
              <span className="flex items-center gap-1">
                <span className="inline-block h-2 w-2 rounded-xs bg-[#a87449]" /> Terra
              </span>
            </div>
        </div>

        {tab === 'vehicles' && (
          <section className="custom-scroll min-h-0 flex-1 overflow-y-auto p-1" aria-label="Fichas de veículos disponíveis">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-display text-sm font-bold text-fuchsia-300">Veículopédia · {vehicleTokens.length} fichas no mundo</h3>
              <button type="button" className="min-h-[40px] rounded-lg border border-fuchsia-400/40 px-3 text-xs font-bold text-fuchsia-200" onClick={() => {
                if (!layers.collectibles) toggleLayer('collectibles');
                resetZoom();
                setTab('map');
              }}>Exibir no mapa</button>
            </div>
            {vehicleTokens.length === 0 ? (
              <p className="text-sm text-slate-300">Nenhuma ficha de clássico pendente.</p>
            ) : (
              <div className="grid grid-cols-1 gap-2 min-[520px]:grid-cols-2 lg:grid-cols-3">
                {vehicleTokens.map(col => (
                  <button key={col.id} type="button" className="flex min-h-[48px] min-w-0 items-center gap-2 rounded-lg border border-white/15 bg-white/5 p-2 text-left" onClick={() => {
                    if (!layers.collectibles) toggleLayer('collectibles');
                    onSetWaypoint({ kind: 'custom', id: col.id, label: col.vehicleName ?? col.label, x: col.x, z: col.z, color: '#d946ef' });
                    resetZoom();
                    setTab('map');
                  }}>
                    <Car className="h-5 w-5 shrink-0 text-fuchsia-400" />
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-bold text-slate-100">{col.vehicleName ?? col.label}</div>
                      <div className="text-[10px] text-slate-400">{Math.round(Math.hypot(col.x - playerX, col.z - playerZ))} m</div>
                    </div>
                    <Navigation className="h-4 w-4 shrink-0 text-sky-300" aria-label="Marcar GPS" />
                  </button>
                ))}
              </div>
            )}
          </section>
        )}

        {/* Events: independent scroll, with the map header/close button always visible. */}
        <div className={`${tab === 'events' ? 'flex' : 'hidden'} min-h-0 flex-1 flex-col gap-1.5`}>
          <div className="flex min-h-0 flex-1 flex-col">
            {/* City / Intercity Filter Chips */}
            <div className="custom-scroll mb-2.5 flex items-center gap-1 overflow-x-auto pb-1">
              {FILTERS.map((f) => (
                <button
                  key={f.id}
                  onClick={() => setFilter(f.id)}
                  className={`min-h-[30px] shrink-0 rounded px-2.5 py-1 text-[11px] font-semibold whitespace-nowrap cursor-pointer ${
                    filter === f.id
                      ? 'bg-amber-500 text-slate-950'
                      : 'bg-white/6 text-slate-300 hover:bg-white/12 hover:text-white'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>

            <div className="custom-scroll grid min-h-0 flex-1 content-start grid-cols-1 gap-2 overflow-y-auto pr-1 sm:grid-cols-2 lg:grid-cols-3">
              {filter === 'racers'
                ? CITY_RACERS.map((racer) => {
                    const wonLens = defeatedRacers[racer.id] ?? [];
                    const isMarked = waypoint?.kind === 'racer' && waypoint.id === racer.id;
                    return (
                      <div
                        key={racer.id}
                        className={`rounded-lg border p-2.5 transition-colors ${
                          isMarked
                            ? 'border-sky-400 bg-sky-500/12'
                            : 'border-white/10 bg-white/4 hover:border-amber-400/50'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex min-w-0 items-center gap-2">
                            <span
                              className="h-2.5 w-2.5 shrink-0 rotate-45 rounded-[2px]"
                              style={{ backgroundColor: wonLens.length > 0 ? '#10b981' : racer.accentColor }}
                            />
                            <span className="truncate text-xs font-bold text-white">
                              {racer.name} <span className="text-amber-400">"{racer.nickname}"</span>
                            </span>
                          </div>
                          <span className="shrink-0 text-[10px] font-semibold text-slate-400">
                            {racer.difficulty}
                          </span>
                        </div>
                        <div className="mt-0.5 text-[11px] text-slate-400">
                          {racer.cityName} · {racer.specialty}
                          {wonLens.includes(racer.championshipLength)
                            ? ` · Vencido (${racer.championshipLength} corridas)`
                            : ` · ${racer.championshipLength} corridas exclusivas`}
                        </div>
                        <div className="mt-2 flex gap-1.5">
                          <button
                            onClick={() => {
                              const livePos = getLiveRacerPos(racer);
                              onSetWaypoint(
                                isMarked
                                  ? null
                                  : {
                                      kind: 'racer',
                                      id: racer.id,
                                      label: `${racer.name} "${racer.nickname}"`,
                                      x: livePos.x,
                                      z: livePos.z,
                                      color: racer.accentColor,
                                    }
                              );
                            }}
                            className={`flex min-h-[36px] flex-1 items-center justify-center gap-1 rounded py-1.5 text-xs font-bold cursor-pointer ${
                              isMarked
                                ? 'bg-sky-400 text-slate-950'
                                : 'bg-amber-500 text-slate-950 hover:bg-amber-400'
                            }`}
                          >
                            <MapPin className="h-3.5 w-3.5" />
                            {isMarked ? 'Marcado' : 'Marcar'}
                          </button>
                          <button
                            onClick={() => onChallengeRacer(racer)}
                            className="flex min-h-[36px] items-center gap-1 rounded border border-white/15 px-2.5 py-1.5 text-xs font-semibold text-white hover:border-amber-400/60 cursor-pointer"
                          >
                            <Trophy className="h-3.5 w-3.5 text-amber-400" />
                            Desafiar
                          </button>
                          <button
                            onClick={() => onTeleportToRacer(racer.id)}
                            title="Ir direto"
                            className="flex min-h-[36px] items-center gap-1 rounded border border-white/15 px-2.5 py-1.5 text-xs text-slate-200 hover:border-white/30 cursor-pointer"
                          >
                            <Navigation className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })
                : filteredEvents.map((ev) => {
                    const won = wonEvents.includes(ev.id);
                    const isMarked = waypoint?.kind === 'event' && waypoint.id === ev.id;
                    return (
                      <div
                        key={ev.id}
                        onMouseEnter={() => setHoveredEventId(ev.id)}
                        onMouseLeave={() => setHoveredEventId(null)}
                        className={`rounded-lg border p-2.5 transition-colors ${
                          isMarked
                            ? 'border-sky-400 bg-sky-500/12'
                            : hoveredEventId === ev.id
                            ? 'border-amber-400 bg-amber-500/10'
                            : 'border-white/10 bg-white/4 hover:border-amber-400/50'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="truncate text-xs font-bold text-white">{ev.name}</span>
                          <span className="font-mono-nums shrink-0 text-[11px] font-semibold text-amber-400">
                            R$ {ev.reward.toLocaleString('pt-BR')}
                          </span>
                        </div>
                        <div className="mt-0.5 text-[11px] text-slate-400">
                          {ev.city} · {ev.type === 'Off-Road' ? 'Rallye (Off-Road)' : ev.type} · {ev.difficulty}
                          {won ? ' · Vencido' : ''}
                        </div>
                        <div className="mt-2 flex gap-1.5">
                          <button
                            onClick={() =>
                              onSetWaypoint(
                                isMarked
                                  ? null
                                  : {
                                      kind: 'event',
                                      id: ev.id,
                                      label: ev.name,
                                      x: ev.mapPos.x,
                                      z: ev.mapPos.z,
                                      color: '#38bdf8',
                                    }
                              )
                            }
                            className={`flex min-h-[36px] flex-1 items-center justify-center gap-1 rounded py-1.5 text-xs font-bold cursor-pointer ${
                              isMarked
                                ? 'bg-sky-400 text-slate-950'
                                : 'bg-amber-500 text-slate-950 hover:bg-amber-400'
                            }`}
                          >
                            <MapPin className="h-3.5 w-3.5" />
                            {isMarked ? 'Marcado' : 'Marcar'}
                          </button>
                          <button
                            onClick={() => onStartRace(ev.id)}
                            className="min-h-[36px] rounded border border-white/15 bg-white/5 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-white/10 cursor-pointer"
                          >
                            Correr
                          </button>
                          <button
                            onClick={() => onTeleport(ev.mapPos.x, ev.mapPos.z)}
                            title="Ir direto"
                            className="flex min-h-[36px] items-center gap-1 rounded border border-white/15 px-2.5 py-1.5 text-xs text-slate-200 hover:border-white/30 cursor-pointer"
                          >
                            <Navigation className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
            </div>
          </div>

          <div className="grid shrink-0 grid-cols-3 gap-1.5 border-t border-white/10 pt-1.5">
            <button
              onClick={() => {
                onSetWaypoint({
                  kind: 'custom',
                  id: dealership.id,
                  label: dealership.name,
                  x: dealership.pos.x,
                  z: dealership.pos.z,
                  color: '#38bdf8',
                });
              }}
              className="flex min-h-[44px] flex-col items-center justify-center rounded-lg border border-sky-500/40 bg-sky-500/15 px-1.5 py-1.5 text-[11px] font-semibold text-sky-300 hover:bg-sky-500/25 cursor-pointer leading-tight"
            >
              <span>Concessionária</span>
              <span className="text-[9px] font-normal text-sky-200/75">Aramar</span>
            </button>
            <button
              onClick={() => {
                onSetWaypoint({
                  kind: 'custom',
                  id: garage.id,
                  label: garage.name,
                  x: garage.pos.x,
                  z: garage.pos.z,
                  color: '#10b981',
                });
              }}
              className="flex min-h-[44px] flex-col items-center justify-center rounded-lg border border-emerald-500/40 bg-emerald-500/15 px-1.5 py-1.5 text-[11px] font-semibold text-emerald-300 hover:bg-emerald-500/25 cursor-pointer leading-tight"
            >
              <span>Oficina</span>
              <span className="text-[9px] font-normal text-emerald-200/75">S. Jerônimo</span>
            </button>
            <button
              onClick={() => onTeleport(ORLA_SPAWN.x, ORLA_SPAWN.z)}
              className="flex min-h-[44px] flex-col items-center justify-center rounded-lg border border-cyan-500/40 bg-cyan-500/15 px-1.5 py-1.5 text-[11px] font-semibold text-cyan-200 hover:bg-cyan-500/25 cursor-pointer leading-tight"
            >
              <span>Orla</span>
              <span className="text-[9px] font-normal text-cyan-100/75">Aramar</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
