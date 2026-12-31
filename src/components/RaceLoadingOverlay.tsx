import { useEffect, useMemo, useRef, useState } from 'react';
import { Flag, MapPin, Play, Trophy } from 'lucide-react';
import { computeEffectiveStats, getVehicleTopSpeedKmh, type VehicleConfig, type VehicleSpec } from '../game/vehiclesData';
import type { RaceEvent, Vec2 } from '../game/worldLayout';

interface RaceLoadingOverlayProps {
  event: RaceEvent;
  vehicleSpec: VehicleSpec;
  vehicleConfig: VehicleConfig;
  carPhotoUrl: string | null;
  onComplete: () => void;
  phoneCompact?: boolean;
}

function computeRouteDistanceMeters(pts: Vec2[], closed: boolean): number {
  if (pts.length < 2) return 0;
  let total = 0;
  for (let i = 1; i < pts.length; i++) {
    total += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z);
  }
  if (closed) {
    total += Math.hypot(pts[0].x - pts[pts.length - 1].x, pts[0].z - pts[pts.length - 1].z);
  }
  return total;
}

export function RaceLoadingOverlay({
  event,
  vehicleSpec,
  vehicleConfig,
  carPhotoUrl,
  phoneCompact = false,
  onComplete,
}: RaceLoadingOverlayProps) {
  const [progress, setProgress] = useState(6);
  const finishRef = useRef<() => void>(() => {});
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  // Smooth MC3 loading bar progression (~1.75s) then launches countdown cleanly
  useEffect(() => {
    const start = performance.now();
    const duration = 2000;
    let done = false;
    let rafId = 0;
    let autoTimer = 0;

    const finish = () => {
      if (done) return;
      done = true;
      onCompleteRef.current();
    };

    finishRef.current = finish;
    const tick = (now: number) => {
      const elapsed = now - start;
      // Non-linear ease for realistic asset/grid streaming feel
      const t = Math.min(1, elapsed / duration);
      const eased = 1 - Math.pow(1 - t, 2.2);
      const pct = Math.round(6 + eased * 94);
      setProgress(pct);
      if (t < 1) {
        rafId = requestAnimationFrame(tick);
      } else if (!done) {
        autoTimer = window.setTimeout(finish, 280);
      }
    };
    rafId = requestAnimationFrame(tick);

    const onKey = (e: KeyboardEvent) => {
      if ((e.code === 'Enter' || e.code === 'Space') && !done) {
        e.preventDefault();
        window.clearTimeout(autoTimer);
        finish();
      }
    };
    window.addEventListener('keydown', onKey);

    return () => {
      done = true;
      cancelAnimationFrame(rafId);
      window.clearTimeout(autoTimer);
      window.removeEventListener('keydown', onKey);
    };
  }, []);

  const effectiveStats = useMemo(
    () => computeEffectiveStats(vehicleSpec, vehicleConfig),
    [vehicleSpec, vehicleConfig]
  );
  const topSpeedKmh = useMemo(
    () => Math.round(getVehicleTopSpeedKmh(vehicleSpec, effectiveStats.vel)),
    [vehicleSpec, effectiveStats.vel]
  );

  const totalCheckpoints = event.closed
    ? event.checkpoints.length * event.laps
    : event.type === 'Arrancada'
    ? Math.max(1, event.checkpoints.length - 1)
    : event.checkpoints.length;

  const circuitPreview = useMemo(() => {
    const pts = event.routePath.length >= 2 ? event.routePath : event.checkpoints;
    let minX = Infinity;
    let maxX = -Infinity;
    let minZ = Infinity;
    let maxZ = -Infinity;
    pts.forEach((p) => {
      if (p.x < minX) minX = p.x;
      if (p.x > maxX) maxX = p.x;
      if (p.z < minZ) minZ = p.z;
      if (p.z > maxZ) maxZ = p.z;
    });

    const w = 320;
    const h = 210;
    const pad = 28;
    const spanX = Math.max(40, maxX - minX);
    const spanZ = Math.max(40, maxZ - minZ);
    const scale = Math.min((w - pad * 2) / spanX, (h - pad * 2) / spanZ);
    const offX = (w - spanX * scale) * 0.5;
    const offY = (h - spanZ * scale) * 0.5;

    const project = (p: Vec2) => ({
      x: offX + (p.x - minX) * scale,
      y: offY + (p.z - minZ) * scale,
    });

    const projectedPts = pts.map(project);
    const pathD =
      projectedPts.map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ') +
      (event.closed ? ' Z' : '');

    const projectedCps = event.checkpoints.map(project);
    const startPt = projectedCps[0] ?? projectedPts[0];
    const endPt = projectedCps[projectedCps.length - 1] ?? projectedPts[projectedPts.length - 1];
    const p1 = projectedPts[Math.min(projectedPts.length - 1, 2)] ?? endPt;
    const dirAngleDeg = (Math.atan2(p1.y - startPt.y, p1.x - startPt.x) * 180) / Math.PI;
    const lapLengthM = computeRouteDistanceMeters(pts, event.closed);
    const totalLengthM = lapLengthM * (event.closed ? event.laps : 1);

    return {
      pathD,
      projectedCps,
      startPt,
      endPt,
      dirAngleDeg,
      totalLengthM,
    };
  }, [event]);

  const statusText =
    progress < 35
      ? 'Carregando traçado e checkpoints...'
      : progress < 72
      ? 'Preparando adversários no grid...'
      : progress < 98
      ? 'Aquecendo pneus e telemetria...'
      : 'Pista liberada!';

  const lengthLabel =
    circuitPreview.totalLengthM >= 1000
      ? `${(circuitPreview.totalLengthM / 1000).toFixed(2)} km`
      : `${Math.round(circuitPreview.totalLengthM)} m`;

  return (
    <div className={`race-loading fixed inset-0 z-35 flex flex-col justify-between overflow-y-auto bg-[#060912] p-3 pt-safe pb-safe text-white sm:p-6 md:p-8 ${phoneCompact ? 'race-loading-phone' : ''}`}>
      {/* Midnight Club 3 Urban Speed-Line Backdrop */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 opacity-30"
        style={{
          backgroundImage:
            'repeating-linear-gradient(-24deg, rgba(245,158,11,0.08) 0px, rgba(245,158,11,0.08) 2px, transparent 2px, transparent 28px), radial-gradient(circle at 18% 22%, rgba(56,189,248,0.18), transparent 45%), radial-gradient(circle at 82% 76%, rgba(245,158,11,0.16), transparent 45%)',
        }}
      />

      <div className="race-loading-shell relative z-10 mx-auto flex w-full max-w-6xl flex-1 flex-col justify-between gap-4 sm:gap-6">
        {/* TOP HEADER: Race Title + Key Metadata */}
        <header className="race-loading-header flex flex-col justify-between gap-3 border-b border-white/15 pb-3 sm:flex-row sm:items-end sm:pb-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold tracking-[0.2em] text-amber-400 uppercase sm:text-xs">
              <span>{event.type === 'Off-Road' ? 'Rallye · Off-Road' : event.type}</span>
              <span className="text-slate-500">/</span>
              <span className="text-sky-300">{event.city}</span>
              <span className="text-slate-500">/</span>
              <span className="text-slate-300">{event.difficulty}</span>
            </div>
            <h1 className="font-display mt-1 text-2xl font-bold italic tracking-tight text-white sm:text-4xl md:text-5xl">
              {event.name}
            </h1>
            <p className="mt-1 max-w-2xl text-xs text-slate-300 sm:text-sm">{event.description}</p>
          </div>

          <div className="race-loading-metrics grid shrink-0 grid-cols-4 gap-3 border-t border-white/10 pt-2.5 sm:gap-5 sm:border-t-0 sm:border-l sm:pl-6 sm:pt-0">
            <div>
              <div className="text-[10px] font-semibold tracking-wider text-slate-400 uppercase">Voltas</div>
              <div className="font-display font-mono-nums text-lg font-bold text-white sm:text-2xl">
                {event.laps}
              </div>
            </div>
            <div>
              <div className="text-[10px] font-semibold tracking-wider text-slate-400 uppercase">Checkpoints</div>
              <div className="font-display font-mono-nums text-lg font-bold text-sky-300 sm:text-2xl">
                {totalCheckpoints}
              </div>
            </div>
            <div>
              <div className="text-[10px] font-semibold tracking-wider text-slate-400 uppercase">Distância</div>
              <div className="font-display font-mono-nums text-lg font-bold text-slate-100 sm:text-2xl">
                {lengthLabel}
              </div>
            </div>
            <div>
              <div className="text-[10px] font-semibold tracking-wider text-slate-400 uppercase">1º Lugar</div>
              <div className="font-display font-mono-nums text-lg font-bold text-emerald-400 sm:text-2xl">
                R$ {event.reward.toLocaleString('pt-BR')}
              </div>
            </div>
          </div>
        </header>

        {/* CENTER SPLIT: Player Car Photo (MC3 DUB Bay) + Circuit Layout Blueprint */}
        <div className="race-loading-center grid flex-1 grid-cols-1 items-stretch gap-4 lg:grid-cols-[1.25fr_1fr] lg:gap-6">
          {/* LEFT: Player Vehicle Photo Frame */}
          <div className="race-loading-car relative flex flex-col justify-between overflow-hidden rounded-xl border border-white/15 bg-[#0a0f1d] shadow-2xl">
            {/* Corner brackets */}
            <div className="pointer-events-none absolute top-2.5 left-2.5 z-10 h-4 w-4 border-t-2 border-l-2 border-amber-400" />
            <div className="pointer-events-none absolute top-2.5 right-2.5 z-10 h-4 w-4 border-t-2 border-r-2 border-sky-400" />

            <div className="race-loading-photo relative aspect-video w-full overflow-hidden bg-[#080c17]">
              {carPhotoUrl ? (
                <img
                  src={carPhotoUrl}
                  alt={`${vehicleSpec.brandName} ${vehicleSpec.name}`}
                  className="block h-full w-full object-contain"
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-[#0e172a] via-[#090d18] to-[#1a1322] p-6">
                  <svg viewBox="0 0 320 120" className="w-full max-w-sm drop-shadow-[0_12px_20px_rgba(0,0,0,0.7)]">
                    <ellipse cx="160" cy="100" rx="124" ry="10" fill="rgba(0,0,0,0.55)" />
                    <path
                      d="M36 78 L52 54 L106 38 L186 36 L246 54 L286 64 L290 82 L34 82 Z"
                      fill={vehicleConfig.paintColor}
                      stroke="#f8fafc"
                      strokeOpacity="0.35"
                      strokeWidth="2"
                    />
                    <path d="M108 42 L180 41 L222 55 L92 55 Z" fill="#0f172a" />
                    <circle cx="86" cy="84" r="20" fill="#0b0f17" stroke="#94a3b8" strokeWidth="4" />
                    <circle cx="234" cy="84" r="20" fill="#0b0f17" stroke="#94a3b8" strokeWidth="4" />
                  </svg>
                </div>
              )}
              <div className="pointer-events-none absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-[#0a0f1d] via-[#0a0f1d]/65 to-transparent" />
            </div>

            <div className="race-loading-car-data relative z-10 -mt-10 flex flex-wrap items-end justify-between gap-3 px-4 pb-4 sm:px-5 sm:pb-5">
              <div>
                <div className="text-[10px] font-bold tracking-[0.18em] text-amber-400 uppercase">
                  Seu Veículo no Grid · {vehicleSpec.category}
                </div>
                <div className="font-display text-xl font-bold italic text-white sm:text-2xl">
                  {vehicleSpec.brandName} {vehicleSpec.name}
                </div>
              </div>
              <div className="flex items-center gap-4 text-xs text-slate-300">
                <div>
                  <span className="text-slate-400">Máx. </span>
                  <span className="font-mono-nums font-bold text-white">{topSpeedKmh} km/h</span>
                </div>
                <div>
                  <span className="text-slate-400">Acel. </span>
                  <span className="font-mono-nums font-bold text-sky-300">{effectiveStats.ace}</span>
                </div>
                <div>
                  <span className="text-slate-400">Ader. </span>
                  <span className="font-mono-nums font-bold text-amber-300">{effectiveStats.ade}</span>
                </div>
              </div>
            </div>
          </div>

          {/* RIGHT: Circuit Layout Diagram */}
          <div className="race-loading-track flex flex-col justify-between rounded-xl border border-white/15 bg-[#0a0f1d] p-4 shadow-2xl sm:p-5">
            <div className="flex items-center justify-between gap-2 border-b border-white/10 pb-2.5">
              <div className="flex items-center gap-2">
                <MapPin className="h-4 w-4 text-amber-400" />
                <span className="font-display text-sm font-bold tracking-wide uppercase text-white">
                  Traçado do Circuito
                </span>
              </div>
              <span className="font-mono-nums text-[11px] font-semibold text-sky-300">
                {event.type === 'Arrancada'
                  ? 'Câmera 2D Lado a Lado'
                  : event.type === 'Off-Road'
                  ? 'Estágio de Rallye · Navegador'
                  : event.closed
                  ? 'Circuito Fechado'
                  : 'Ponto a Ponto'}
              </span>
            </div>

            <div className="race-loading-diagram my-3 flex flex-1 items-center justify-center rounded-lg border border-white/10 bg-[#060912] p-2">
              <svg viewBox="0 0 320 210" className="h-full max-h-[210px] w-full">
                {/* Technical Grid */}
                <defs>
                  <pattern id="mc3-grid" width="32" height="32" patternUnits="userSpaceOnUse">
                    <path d="M 32 0 L 0 0 0 32" fill="none" stroke="rgba(148,163,184,0.09)" strokeWidth="1" />
                  </pattern>
                </defs>
                <rect width="320" height="210" fill="url(#mc3-grid)" />

                {/* Track Road Casing & Highlighted Racing Line */}
                <path
                  d={circuitPreview.pathD}
                  fill="none"
                  stroke="#1e293b"
                  strokeWidth="12"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <path
                  d={circuitPreview.pathD}
                  fill="none"
                  stroke="#f59e0b"
                  strokeWidth="4.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />

                {/* Checkpoint Nodes */}
                {circuitPreview.projectedCps.map((cp, idx) => (
                  <circle
                    key={idx}
                    cx={cp.x}
                    cy={cp.y}
                    r={idx === 0 ? 5.5 : 3.2}
                    fill={idx === 0 ? '#f8fafc' : '#38bdf8'}
                    stroke="#060912"
                    strokeWidth="1.5"
                  />
                ))}

                {/* Start Direction Chevron */}
                <g
                  transform={`translate(${circuitPreview.startPt.x}, ${circuitPreview.startPt.y}) rotate(${circuitPreview.dirAngleDeg})`}
                >
                  <polygon points="15,0 5,-5 7,0 5,5" fill="#fde047" stroke="#060912" strokeWidth="1" />
                </g>

                {/* Finish Flag Pin on Open Courses */}
                {!event.closed && (
                  <circle
                    cx={circuitPreview.endPt.x}
                    cy={circuitPreview.endPt.y}
                    r="6"
                    fill="#10b981"
                    stroke="#f8fafc"
                    strokeWidth="2"
                  />
                )}
              </svg>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-300">
              <div className="flex items-center gap-3">
                <span className="flex items-center gap-1.5">
                  <span className="inline-block h-2.5 w-2.5 rounded-full border border-[#060912] bg-white" />
                  Largada
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="inline-block h-2 w-2 rounded-full bg-sky-400" />
                  Checkpoints
                </span>
                {!event.closed && (
                  <span className="flex items-center gap-1.5">
                    <span className="inline-block h-2.5 w-2.5 rounded-full border border-white bg-emerald-500" />
                    Chegada
                  </span>
                )}
              </div>
              <span className="flex items-center gap-1 text-amber-300">
                <Trophy className="h-3.5 w-3.5" />
                3 Rivais
              </span>
            </div>
          </div>
        </div>

        {/* BOTTOM LOADING PROGRESS BAR + CONTINUE BUTTON */}
        <footer className="race-loading-footer border-t border-white/15 pt-3 sm:pt-4">
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
            <div className="min-w-0 flex-1">
              <div className="mb-1.5 flex items-center justify-between text-xs">
                <span className="flex items-center gap-2 font-semibold text-slate-200">
                  <Flag className="h-3.5 w-3.5 text-amber-400" />
                  {statusText}
                </span>
                <span className="font-mono-nums font-bold text-amber-400">{progress}%</span>
              </div>
              <div className="h-2.5 w-full overflow-hidden rounded-sm border border-white/15 bg-white/8">
                <div
                  className="h-full bg-gradient-to-r from-amber-500 via-yellow-400 to-sky-400 transition-[width] duration-75"
                  style={{ width: `${progress}%` }}
                />
              </div>
            </div>

            <button
              onClick={() => finishRef.current()}
              className="font-display flex min-h-[44px] shrink-0 items-center justify-center gap-2 rounded-lg bg-amber-500 px-6 py-2.5 text-sm font-bold tracking-wide text-slate-950 shadow-lg hover:bg-amber-400 cursor-pointer whitespace-nowrap"
            >
              <Play className="h-4 w-4 fill-slate-950" />
              {progress >= 100 ? 'Ir para a Largada' : 'Pular Loading'}
            </button>
          </div>
        </footer>
      </div>
    </div>
  );
}
