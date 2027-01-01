import { useEffect, useMemo, useRef } from 'react';
import type { MinimapActor } from '../game/engine';
import { MINIMAP_VIEW, minimapVisibleCrop } from '../game/minimapViewport';
import {
  CITY_BLOCKS,
  ROAD_NETWORK,
  RURAL_HOMESTEADS,
  WORLD_BOUNDS,
  getTerrainHeightAt,
  isBeachSandAt,
  isWaterAt,
  type Vec2,
  type ZoneType,
} from '../game/worldLayout';

const ZONE_BLOCK_FILL: Record<ZoneType, string> = {
  residential: '#9f873c',
  business: '#386299',
  historical: '#9a5430',
  industrial: '#6e4a8c',
};

const BAKE_SCALE = 0.34; // px per world meter (~1122x768 for 3300x2260 world)

let cachedWorldCanvas: HTMLCanvasElement | undefined;

export function buildStaticWorldCanvas(): HTMLCanvasElement {
  if (cachedWorldCanvas) return cachedWorldCanvas;
  const worldW = WORLD_BOUNDS.maxX - WORLD_BOUNDS.minX;
  const worldD = WORLD_BOUNDS.maxZ - WORLD_BOUNDS.minZ;
  const cw = Math.ceil(worldW * BAKE_SCALE);
  const ch = Math.ceil(worldD * BAKE_SCALE);

  const off = document.createElement('canvas');
  off.width = cw;
  off.height = ch;
  const ctx = off.getContext('2d')!;

  const toMapX = (wx: number) => (wx - WORLD_BOUNDS.minX) * BAKE_SCALE;
  const toMapY = (wz: number) => (wz - WORLD_BOUNDS.minZ) * BAKE_SCALE;

  // 1. Sample exact Water, Land, and Background Mountains via direct ImageData buffer (~20x faster)
  const imgData = ctx.createImageData(cw, ch);
  const buf32 = new Uint32Array(imgData.data.buffer);
  const packColor = (r: number, g: number, b: number) => ((255 << 24) | (b << 16) | (g << 8) | r) >>> 0;
  const colWater = packColor(0x0e, 0x3c, 0x59);
  const colSand = packColor(0xb8, 0x9f, 0x66);
  const colHigh = packColor(0x3b, 0x4d, 0x34);
  const colMid = packColor(0x2d, 0x40, 0x2c);
  const colLow = packColor(0x20, 0x33, 0x26);

  const cell = 2;
  for (let py = 0; py < ch; py += cell) {
    const wz = WORLD_BOUNDS.minZ + (py + cell * 0.5) / BAKE_SCALE;
    const rowOffset = py * cw;
    const hasNextRow = py + 1 < ch;
    for (let px = 0; px < cw; px += cell) {
      const wx = WORLD_BOUNDS.minX + (px + cell * 0.5) / BAKE_SCALE;
      let col: number;
      if (isWaterAt(wx, wz)) {
        col = colWater;
      } else if (isBeachSandAt(wx, wz)) {
        col = colSand;
      } else {
        const h = getTerrainHeightAt(wx, wz);
        col = h > 18 ? colHigh : h > 4 ? colMid : colLow;
      }
      const idx = rowOffset + px;
      const hasNextCol = px + 1 < cw;
      buf32[idx] = col;
      if (hasNextCol) buf32[idx + 1] = col;
      if (hasNextRow) {
        buf32[idx + cw] = col;
        if (hasNextCol) buf32[idx + cw + 1] = col;
      }
    }
  }
  ctx.putImageData(imgData, 0, 0);

  // 2. Draw exact street-bounded CITY_BLOCKS ("Quarteirões") tinted by Zoning!
  CITY_BLOCKS.forEach((b) => {
    const x = toMapX(b.cx - b.width * 0.5);
    const y = toMapY(b.cz - b.depth * 0.5);
    const bw = b.width * BAKE_SCALE;
    const bh = b.depth * BAKE_SCALE;
    ctx.fillStyle = ZONE_BLOCK_FILL[b.zone];
    ctx.fillRect(x, y, bw, bh);
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.48)';
    ctx.lineWidth = 0.8;
    ctx.strokeRect(x, y, bw, bh);
  });

  // 3. Draw ALL Roads (local collateral streets, secondary, primary, bridges, highway) 1:1 with 3D ribbons!
  const drawPass = (tierFilter: (t: string) => boolean, isOutline: boolean) => {
    ROAD_NETWORK.forEach((road) => {
      if (!tierFilter(road.tier)) return;
      const pts = road.smoothPoints;
      if (pts.length < 2) return;
      ctx.beginPath();
      pts.forEach((p, idx) => {
        const mx = toMapX(p.x);
        const my = toMapY(p.z);
        if (idx === 0) ctx.moveTo(mx, my);
        else ctx.lineTo(mx, my);
      });
      if (road.closed) ctx.closePath();

      if (isOutline) {
        ctx.strokeStyle = road.isBridge
          ? '#cbd5e1'
          : road.surface === 'racetrack'
          ? '#ef4444'
          : road.surface === 'dirt'
          ? '#2a1b10'
          : '#0b1017';
        ctx.lineWidth = Math.max(2.4, road.width * BAKE_SCALE + (road.surface === 'racetrack' ? 2.4 : 1.6));
      } else {
        ctx.strokeStyle =
          road.surface === 'highway'
            ? '#f59e0b'
            : road.surface === 'racetrack'
            ? '#1e293b'
            : road.surface === 'runway'
            ? '#64748b'
            : road.surface === 'cobble'
            ? '#d98a52'
            : road.surface === 'dirt'
            ? '#a87449'
            : road.tier === 'local'
            ? '#94a3b8'
            : '#e2e8f0';
        ctx.lineWidth = Math.max(1.8, road.width * BAKE_SCALE);
      }
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      ctx.stroke();
    });
  };

  // Layer order: dirt trails -> local collateral streets -> secondary -> primary -> runway -> racetrack -> highway
  drawPass((t) => t === 'dirt', true);
  drawPass((t) => t === 'dirt', false);
  drawPass((t) => t === 'local', true);
  drawPass((t) => t === 'local', false);
  drawPass((t) => t === 'secondary', true);
  drawPass((t) => t === 'secondary', false);
  drawPass((t) => t === 'primary' || t === 'runway', true);
  drawPass((t) => t === 'primary' || t === 'runway', false);
  drawPass((t) => t === 'racetrack', true);
  drawPass((t) => t === 'racetrack', false);
  drawPass((t) => t === 'highway', true);
  drawPass((t) => t === 'highway', false);

  // 4. Rural homestead, barn & hillside chapel footprints
  RURAL_HOMESTEADS.forEach((h) => {
    const cx = toMapX(h.x);
    const cy = toMapY(h.z);
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(-h.yaw);
    if (h.style === 'barn') {
      ctx.fillStyle = '#b91c1c';
      ctx.fillRect(-2.9, -2.2, 5.8, 4.4);
    } else if (h.style === 'chapel') {
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(-2.1, -2.6, 4.2, 5.2);
    } else {
      ctx.fillStyle = '#c2653c';
      ctx.fillRect(-2.2, -1.8, 4.4, 3.6);
    }
    ctx.strokeStyle = '#291a10';
    ctx.lineWidth = 0.7;
    if (h.style === 'barn') ctx.strokeRect(-2.9, -2.2, 5.8, 4.4);
    else if (h.style === 'chapel') {
      ctx.strokeRect(-2.1, -2.6, 4.2, 5.2);
      ctx.fillStyle = '#f59e0b';
      ctx.fillRect(-0.8, -0.8, 1.6, 1.6);
    } else ctx.strokeRect(-2.2, -1.8, 4.4, 3.6);
    ctx.restore();
  });

  cachedWorldCanvas = off;
  return off;
}

interface MinimapProps {
  playerX: number;
  playerZ: number;
  playerHeading: number;
  actors: MinimapActor[];
  routePoints?: Vec2[];
  routeClosed?: boolean;
  waypointRoute?: Vec2[];
  compact?: boolean;
  onClickMap: () => void;
}

export function Minimap({
  playerX,
  playerZ,
  playerHeading,
  actors,
  routePoints,
  routeClosed = false,
  waypointRoute,
  compact = false,
  onClickMap,
}: MinimapProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const staticMap = useMemo(() => buildStaticWorldCanvas(), []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const { width: w, height: h, pixelRatio, scale: viewScale } = MINIMAP_VIEW;
    ctx.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);

    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = '#0e3c59';
    ctx.fillRect(0, 0, w, h);

    ctx.save();
    ctx.translate(w / 2, h / 2);

    const toLocal = (wx: number, wz: number) => ({
      x: (wx - playerX) * viewScale,
      y: (wz - playerZ) * viewScale,
    });

    // Blit exact pre-baked 1:1 world map (water, land, hills, blocks, all streets, bridges)
    const ratio = viewScale / BAKE_SCALE;
    const drawX = (WORLD_BOUNDS.minX - playerX) * viewScale;
    const drawY = (WORLD_BOUNDS.minZ - playerZ) * viewScale;
    const crop = minimapVisibleCrop(staticMap.width, staticMap.height, drawX, drawY, ratio);
    if (crop) {
      const { sx, sy, sw, sh, dx, dy, dw, dh } = crop;
      ctx.drawImage(staticMap, sx, sy, sw, sh, dx, dy, dw, dh);
    }

    // Draw exact road-following active race route (never cuts across blocks!)
    if (routePoints && routePoints.length > 1) {
      ctx.save();
      ctx.beginPath();
      routePoints.forEach((p, idx) => {
        const lp = toLocal(p.x, p.z);
        if (idx === 0) ctx.moveTo(lp.x, lp.y);
        else ctx.lineTo(lp.x, lp.y);
      });
      if (routeClosed) ctx.closePath();
      // High-contrast casing + bright yellow centerline
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.8)';
      ctx.lineWidth = 5.4;
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      ctx.stroke();

      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 3.0;
      ctx.stroke();
      ctx.restore();
    }

    // Draw road-following blue GPS waypoint route (matching yellow race route styling)
    const wpActor = actors.find((a) => a.kind === 'waypoint');
    if (waypointRoute && waypointRoute.length > 1) {
      ctx.save();
      ctx.beginPath();
      waypointRoute.forEach((p, idx) => {
        const lp = toLocal(p.x, p.z);
        if (idx === 0) ctx.moveTo(lp.x, lp.y);
        else ctx.lineTo(lp.x, lp.y);
      });
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.8)';
      ctx.lineWidth = 5.2;
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      ctx.stroke();

      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 2.8;
      ctx.stroke();
      ctx.restore();
    } else if (wpActor) {
      // Fallback dashed straight line if no road route is cached yet
      const lp = toLocal(wpActor.x, wpActor.z);
      ctx.save();
      ctx.setLineDash([5, 4]);
      ctx.strokeStyle = wpActor.color ?? '#38bdf8';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(lp.x, lp.y);
      ctx.stroke();
      ctx.restore();
    }

    // Draw actors
    actors.forEach((a) => {
      if (a.kind === 'player') return;
      const lp = toLocal(a.x, a.z);
      if (a.kind === 'waypoint') {
        const pad = 10;
        const maxX = w / 2 - pad;
        const maxY = h / 2 - pad;
        const inside = Math.abs(lp.x) <= maxX && Math.abs(lp.y) <= maxY;
        const wpCol = a.color ?? '#38bdf8';
        if (inside) {
          ctx.save();
          ctx.translate(lp.x, lp.y);
          ctx.fillStyle = 'rgba(56, 189, 248, 0.25)';
          ctx.beginPath();
          ctx.arc(0, 0, 10, 0, Math.PI * 2);
          ctx.fill();
          ctx.rotate(Math.PI / 4);
          ctx.fillStyle = wpCol;
          ctx.fillRect(-5, -5, 10, 10);
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 1.6;
          ctx.strokeRect(-5, -5, 10, 10);
          ctx.restore();
        } else {
          // Clamped directional arrow on minimap border pointing toward waypoint
          const scale = Math.min(maxX / Math.max(1e-3, Math.abs(lp.x)), maxY / Math.max(1e-3, Math.abs(lp.y)));
          const ex = lp.x * scale;
          const ey = lp.y * scale;
          const ang = Math.atan2(lp.y, lp.x);
          ctx.save();
          ctx.translate(ex, ey);
          ctx.rotate(ang);
          ctx.fillStyle = wpCol;
          ctx.beginPath();
          ctx.moveTo(7, 0);
          ctx.lineTo(-5, -5);
          ctx.lineTo(-2.5, 0);
          ctx.lineTo(-5, 5);
          ctx.closePath();
          ctx.fill();
          ctx.strokeStyle = '#090b0f';
          ctx.lineWidth = 1.2;
          ctx.stroke();
          ctx.restore();
        }
        return;
      }
      if (Math.abs(lp.x) > w / 2 + 8 || Math.abs(lp.y) > h / 2 + 8) return;

      if (a.kind === 'traffic') {
        ctx.fillStyle = 'rgba(226,232,240,0.75)';
        ctx.fillRect(lp.x - 1.5, lp.y - 1.5, 3, 3);
      } else if (a.kind === 'garage') {
        ctx.fillStyle = '#10b981';
        ctx.fillRect(lp.x - 3.8, lp.y - 3.8, 7.6, 7.6);
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 1.1;
        ctx.strokeRect(lp.x - 3.8, lp.y - 3.8, 7.6, 7.6);
      } else if (a.kind === 'dealership') {
        ctx.fillStyle = '#38bdf8';
        ctx.fillRect(lp.x - 3.8, lp.y - 3.8, 7.6, 7.6);
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 1.1;
        ctx.strokeRect(lp.x - 3.8, lp.y - 3.8, 7.6, 7.6);
      } else if (a.kind === 'gas') {
        ctx.fillStyle = '#f59e0b';
        ctx.fillRect(lp.x - 4, lp.y - 4, 8, 8);
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.1;
        ctx.strokeRect(lp.x - 4, lp.y - 4, 8, 8);
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(lp.x - 1.5, lp.y - 2, 3, 4);
      } else if (a.kind === 'start') {
        ctx.fillStyle = '#f8fafc';
        ctx.fillRect(lp.x - 4, lp.y - 4, 8, 8);
        ctx.fillStyle = '#090b0f';
        ctx.fillRect(lp.x - 4, lp.y - 4, 4, 4);
        ctx.fillRect(lp.x, lp.y, 4, 4);
      } else if (a.kind === 'event') {
        ctx.fillStyle = '#f59e0b';
        ctx.beginPath();
        ctx.arc(lp.x, lp.y, 4, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 1.2;
        ctx.stroke();
      } else if (a.kind === 'city-racer') {
        ctx.save();
        ctx.translate(lp.x, lp.y);
        ctx.rotate(Math.PI / 4);
        ctx.fillStyle = a.color ?? '#f59e0b';
        ctx.fillRect(-4.2, -4.2, 8.4, 8.4);
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.4;
        ctx.strokeRect(-4.2, -4.2, 8.4, 8.4);
        ctx.restore();
      } else if (a.kind === 'next-checkpoint') {
        ctx.fillStyle = '#38bdf8';
        ctx.beginPath();
        ctx.arc(lp.x, lp.y, 4.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 1.2;
        ctx.stroke();
      } else if (a.kind === 'checkpoint') {
        if (Number.isFinite(a.heading)) {
          ctx.save();
          ctx.translate(lp.x, lp.y);
          ctx.rotate(-a.heading + Math.PI);
          ctx.fillStyle = '#38bdf8';
          ctx.beginPath();
          ctx.moveTo(0, -13.5);
          ctx.lineTo(5, -5.5);
          ctx.lineTo(-5, -5.5);
          ctx.closePath();
          ctx.fill();
          ctx.strokeStyle = '#090b0f';
          ctx.lineWidth = 1.2;
          ctx.stroke();
          ctx.restore();
        }
        ctx.fillStyle = '#fbbf24';
        ctx.beginPath();
        ctx.arc(lp.x, lp.y, 6, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.6;
        ctx.stroke();
      } else if (a.kind === 'rival') {
        ctx.fillStyle = '#38bdf8';
        ctx.beginPath();
        ctx.arc(lp.x, lp.y, 4.2, 0, Math.PI * 2);
        ctx.fill();
      } else if (a.kind === 'police-patrol') {
        ctx.fillStyle = Math.floor(performance.now() / 420) % 2 === 0 ? '#60a5fa' : '#f87171';
        ctx.beginPath();
        ctx.arc(lp.x, lp.y, 3.6, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 1.1;
        ctx.stroke();
      } else if (a.kind === 'police') {
        ctx.fillStyle = Math.floor(performance.now() / 160) % 2 === 0 ? '#ef4444' : '#3b82f6';
        ctx.beginPath();
        ctx.arc(lp.x, lp.y, 4.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.1;
        ctx.stroke();
      }
    });

    // Player heading arrow
    ctx.rotate(-playerHeading + Math.PI);
    ctx.fillStyle = '#f59e0b';
    ctx.beginPath();
    ctx.moveTo(0, -7);
    ctx.lineTo(5, 6);
    ctx.lineTo(0, 3);
    ctx.lineTo(-5, 6);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#090b0f';
    ctx.lineWidth = 1.3;
    ctx.stroke();

    ctx.restore();
  }, [playerX, playerZ, playerHeading, actors, routePoints, routeClosed, waypointRoute, staticMap]);

  return (
    <button
      onClick={onClickMap}
      title="Abrir mapa de Costa de Aramar (M)"
      aria-label="Abrir mapa de Costa de Aramar"
      className={`minimap-button group relative block overflow-hidden rounded-lg border border-white/15 bg-[#0a0d12]/90 shadow-lg cursor-pointer touch-none ${compact ? 'minimap-compact' : ''}`}
    >
      <div className="relative">
        <canvas
          ref={canvasRef}
          width={MINIMAP_VIEW.width * MINIMAP_VIEW.pixelRatio}
          height={MINIMAP_VIEW.height * MINIMAP_VIEW.pixelRatio}
          className="minimap-canvas block"
        />
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute top-0.5 left-1/2 -translate-x-1/2 flex items-center gap-0.5 rounded border border-white/20 bg-[#090d14]/85 shadow-sm ${
            compact ? 'px-1 py-0' : 'px-1.5 py-0.5 top-1'
          }`}
        >
          <span
            className={
              compact
                ? 'h-0 w-0 border-x-[3px] border-b-[4.5px] border-x-transparent border-b-red-500'
                : 'h-0 w-0 border-x-[4px] border-b-[6px] border-x-transparent border-b-red-500'
            }
          />
          <span
            className={`font-mono-nums leading-none font-bold tracking-wider text-white ${
              compact ? 'text-[8px]' : 'text-[9px] sm:text-[10px]'
            }`}
          >
            N
          </span>
        </div>
      </div>
      <div className="minimap-footer flex items-center justify-between border-t border-white/10 px-2 py-0.5 font-medium text-slate-300">
        <span className="truncate">
          {routePoints ? 'Traçado' : waypointRoute && waypointRoute.length > 1 ? 'Rota GPS' : 'Mapa'}
        </span>
        {!compact && <span className="font-mono-nums text-amber-400">M</span>}
      </div>
    </button>
  );
}
