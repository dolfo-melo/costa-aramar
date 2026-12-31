import { useCallback, useEffect, useRef, useState } from 'react';
import { BarChart3, Check } from 'lucide-react';
import type { GarageCameraPreset, GarageFraming } from '../game/engine';
import {
  PAINT_SWATCHES,
  STARTER_BUDGET,
  getVehicleTopSpeedKmh,
  type VehicleSpec,
} from '../game/vehiclesData';
import { ShowroomCameraBar } from './ShowroomCameraBar';
import { StatBars } from './StatBars';

interface StarterSelectOverlayProps {
  choices: VehicleSpec[];
  selectedId: string;
  paintColor: string;
  isSideLayout: boolean;
  compactHeight: boolean;
  autoSpin: boolean;
  onSelectCar: (spec: VehicleSpec) => void;
  onSelectPaint: (hex: string) => void;
  onCameraPreset: (preset: GarageCameraPreset) => void;
  onZoom: (delta: number) => void;
  onToggleAutoSpin: () => void;
  onFramingChange: (framing: GarageFraming) => void;
  onConfirmPurchase: () => void;
}

const STARTER_PAINTS = PAINT_SWATCHES.slice(0, 7);

export function StarterSelectOverlay({
  choices,
  selectedId,
  paintColor,
  isSideLayout,
  compactHeight,
  autoSpin,
  onSelectCar,
  onSelectPaint,
  onCameraPreset,
  onZoom,
  onToggleAutoSpin,
  onFramingChange,
  onConfirmPurchase,
}: StarterSelectOverlayProps) {
  const [activePreset, setActivePreset] = useState<GarageCameraPreset | null>('hero');
  const [inspectMode, setInspectMode] = useState(false);
  const [showMobileStats, setShowMobileStats] = useState(false);

  const headerRef = useRef<HTMLDivElement | null>(null);
  const dockRef = useRef<HTMLDivElement | null>(null);
  const camBarRef = useRef<HTMLDivElement | null>(null);

  const selected = choices.find((c) => c.id === selectedId) ?? choices[0];

  const reportFraming = useCallback(() => {
    const headerH = headerRef.current ? headerRef.current.getBoundingClientRect().bottom + 6 : 64;
    const camBarH = camBarRef.current ? window.innerHeight - camBarRef.current.getBoundingClientRect().top + 8 : 56;
    if (inspectMode) {
      onFramingChange({
        leftPx: 0,
        rightPx: 0,
        topPx: Math.max(48, Math.round(headerH)),
        bottomPx: Math.max(52, Math.round(camBarH)),
      });
      return;
    }
    const dockRect = dockRef.current?.getBoundingClientRect();
    if (isSideLayout && dockRect) {
      const rightInset = Math.max(0, Math.round(window.innerWidth - dockRect.left + 12));
      onFramingChange({
        leftPx: 8,
        rightPx: rightInset,
        topPx: Math.max(48, Math.round(headerH)),
        bottomPx: Math.max(48, Math.round(camBarH)),
      });
    } else if (dockRect) {
      const bottomInset = Math.max(
        0,
        Math.round(
          window.innerHeight - Math.min(dockRect.top, camBarRef.current?.getBoundingClientRect().top ?? dockRect.top) + 8
        )
      );
      onFramingChange({
        leftPx: 4,
        rightPx: 4,
        topPx: Math.max(48, Math.round(headerH)),
        bottomPx: bottomInset,
      });
    }
  }, [inspectMode, isSideLayout, onFramingChange]);

  useEffect(() => {
    reportFraming();
    const ro = new ResizeObserver(() => reportFraming());
    if (headerRef.current) ro.observe(headerRef.current);
    if (dockRef.current) ro.observe(dockRef.current);
    if (camBarRef.current) ro.observe(camBarRef.current);
    window.addEventListener('resize', reportFraming);
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', reportFraming);
    };
  }, [reportFraming, showMobileStats]);

  if (!selected) return null;

  const remainingCredits = Math.max(0, STARTER_BUDGET - selected.price);
  const topSpeedKmh = getVehicleTopSpeedKmh(selected);

  return (
    <div className={`showroom-overlay pointer-events-none fixed inset-0 z-20 ${isSideLayout && !inspectMode ? 'showroom-side' : ''}`}>
      {/* Top Bar */}
      <div
        ref={headerRef}
        className={`showroom-header pointer-events-none fixed left-0 top-0 z-30 flex items-start justify-between gap-2 p-3 pt-safe md:p-5 ${
          isSideLayout && !inspectMode ? 'right-[336px] sm:right-[388px] lg:right-[428px]' : 'right-0'
        }`}
      >
        <div className="pointer-events-auto min-w-0 rounded-lg border border-white/10 bg-[#0a0d12]/78 px-3 py-1.5 backdrop-blur-sm">
          <div className="text-[10px] font-semibold tracking-wide text-amber-400 sm:text-[11px]">
            Início de Carreira · Costa de Aramar
          </div>
          <h2 className="font-display truncate text-base font-bold italic text-white sm:text-2xl">
            Compre seu Primeiro Carro
          </h2>
        </div>

        <div className="pointer-events-auto shrink-0 rounded-lg border border-white/15 bg-[#0a0d12]/88 px-3 py-1.5 text-right backdrop-blur-sm sm:px-3.5">
          <div className="text-[10px] text-slate-400">Orçamento Inicial</div>
          <div className="font-mono-nums text-xs font-bold text-amber-400 sm:text-sm">
            R$ {STARTER_BUDGET.toLocaleString('pt-BR')}
          </div>
        </div>
      </div>

      {/* Camera Inspection Toolbar */}
      <div
        ref={camBarRef}
        className={`showroom-camera pointer-events-none fixed z-30 flex flex-col gap-1.5 ${
          inspectMode
            ? 'inset-x-3 bottom-3 pb-safe items-center'
            : isSideLayout
            ? 'bottom-3 left-3 right-[336px] pb-safe sm:bottom-5 sm:left-5 sm:right-[388px] lg:right-[428px] items-start'
            : 'inset-x-3 bottom-[calc(45dvh+8px)] items-center'
        }`}
      >
        <ShowroomCameraBar
          activePreset={activePreset}
          autoSpin={autoSpin}
          inspectMode={inspectMode}
          compact={!isSideLayout || compactHeight}
          onSelectPreset={(p) => {
            setActivePreset(p);
            onCameraPreset(p);
          }}
          onZoom={onZoom}
          onToggleAutoSpin={onToggleAutoSpin}
          onToggleInspect={() => setInspectMode((v) => !v)}
        />
      </div>

      {/* Starter Car Selection Dock */}
      {!inspectMode && (
        <div
          ref={dockRef}
          className={
            isSideLayout
              ? 'showroom-dock pointer-events-auto fixed bottom-3 right-3 top-3 z-30 flex w-[316px] flex-col rounded-xl border border-white/15 bg-[#0a0d12]/94 shadow-2xl backdrop-blur-md sm:w-[368px] lg:w-[408px]'
              : 'pointer-events-auto fixed inset-x-2.5 bottom-2.5 z-30 flex max-h-[45dvh] flex-col rounded-xl border border-white/15 bg-[#0a0d12]/94 pb-safe shadow-2xl backdrop-blur-md'
          }
        >
          <div className="custom-scroll flex-1 space-y-2.5 overflow-y-auto p-3 sm:p-3.5">
            <div className={isSideLayout ? 'space-y-2' : 'grid grid-cols-3 gap-1.5'}>
              {choices.map((car) => {
                const isSelected = car.id === selected.id;
                const carTop = getVehicleTopSpeedKmh(car);
                const changeLeft = Math.max(0, STARTER_BUDGET - car.price);
                return (
                  <button
                    key={car.id}
                    type="button"
                    onClick={() => onSelectCar(car)}
                    className={`flex flex-col justify-between rounded-lg border p-2.5 text-left transition-colors cursor-pointer ${
                      isSelected
                        ? 'border-amber-400 bg-amber-500/15'
                        : 'border-white/12 bg-white/4 hover:border-white/30'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-1.5">
                      <div className="min-w-0">
                        <div className="truncate text-[10px] font-medium text-slate-400 sm:text-[11px]">
                          {car.brandName.split(' ')[0]} · {car.year}
                        </div>
                        <div className="font-display truncate text-xs font-bold text-white sm:text-base">
                          {car.name}
                        </div>
                      </div>
                      <span className="font-mono-nums shrink-0 text-xs font-bold text-amber-400 sm:text-sm">
                        {car.stats.geral}
                      </span>
                    </div>

                    <div className="mt-1.5 flex items-baseline justify-between gap-1 border-t border-white/10 pt-1.5 text-[10px] sm:text-[11px]">
                      <span className="font-mono-nums font-bold text-white">
                        R$ {car.price.toLocaleString('pt-BR')}
                      </span>
                      <span className="font-mono-nums text-emerald-400 hidden sm:inline">
                        Troco R$ {changeLeft.toLocaleString('pt-BR')}
                      </span>
                      <span className="font-mono-nums text-slate-400 sm:hidden">{carTop} km/h</span>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Paint Swatches */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-2">
              <span className="text-xs font-medium text-slate-300">Pintura de entrega</span>
              <div className="flex flex-wrap items-center gap-1.5">
                {STARTER_PAINTS.map((sw) => {
                  const active = paintColor.toLowerCase() === sw.hex.toLowerCase();
                  return (
                    <button
                      key={sw.hex}
                      type="button"
                      onClick={() => onSelectPaint(sw.hex)}
                      title={sw.name}
                      aria-label={`Pintura ${sw.name}`}
                      className={`flex h-7 w-7 items-center justify-center rounded-md border transition-transform cursor-pointer ${
                        active ? 'scale-110 border-white ring-2 ring-amber-400/70' : 'border-white/25 hover:scale-105'
                      }`}
                      style={{ backgroundColor: sw.hex }}
                    >
                      {active && <Check className="h-3.5 w-3.5 text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.95)]" />}
                    </button>
                  );
                })}
              </div>
            </div>

            {showMobileStats && !isSideLayout && (
              <div className="border-t border-white/10 pt-2">
                <StatBars stats={selected.stats} compact />
              </div>
            )}
          </div>

          {/* Selected Stats & Confirm */}
          <div className="border-t border-white/10 bg-[#07090d]/75 p-2.5 sm:p-3.5">
            <div className="flex items-baseline justify-between gap-2">
              <div className="min-w-0">
                <div className="font-display truncate text-sm font-bold text-white sm:text-base">
                  {selected.name} · <span className="text-emerald-400 font-mono-nums text-xs">Troco R$ {remainingCredits.toLocaleString('pt-BR')}</span>
                </div>
                <div className="truncate text-[10px] text-slate-400 sm:text-[11px]">
                  {selected.brandName} · insp. {selected.inspiration}
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-2 text-right">
                <div>
                  <div className="font-mono-nums text-xs font-bold text-amber-400">{topSpeedKmh} km/h</div>
                  <div className="text-[10px] text-slate-300">{selected.drivetrain}</div>
                </div>
                {(!isSideLayout || compactHeight) && (
                  <button
                    type="button"
                    onClick={() => setShowMobileStats((v) => !v)}
                    title="Ver estatísticas"
                    className={`flex h-9 w-9 items-center justify-center rounded-md border cursor-pointer ${
                      showMobileStats
                        ? 'border-sky-400 bg-sky-400/20 text-sky-300'
                        : 'border-white/15 bg-white/6 text-slate-200'
                    }`}
                  >
                    <BarChart3 className="h-4 w-4" />
                  </button>
                )}
              </div>
            </div>

            {((isSideLayout && !compactHeight) || (isSideLayout && showMobileStats)) && (
              <div className="mt-2">
                <StatBars stats={selected.stats} compact />
              </div>
            )}

            <button
              type="button"
              onClick={onConfirmPurchase}
              className="font-display mt-2.5 min-h-[44px] w-full rounded-lg bg-amber-500 px-3 py-2 text-xs font-bold text-slate-950 hover:bg-amber-400 cursor-pointer whitespace-nowrap sm:text-sm"
            >
              Comprar por R$ {selected.price.toLocaleString('pt-BR')} e Ir para a Pista
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
