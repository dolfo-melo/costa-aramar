import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BarChart3, ChevronLeft, Lock, RotateCw, Trophy } from 'lucide-react';
import type { GarageCameraPreset, GarageFraming } from '../game/engine';
import {
  MANUFACTURERS,
  VEHICLES,
  VEHICLE_CATEGORIES,
  getVehicleTopSpeedKmh,
  getVehicleUnlockHint,
  isVehicleUnlocked,
  type ManufacturerId,
  type VehicleCategory,
  type VehicleSpec,
} from '../game/vehiclesData';
import { ShowroomCameraBar } from './ShowroomCameraBar';
import { StatBars } from './StatBars';

interface DealershipPanelProps {
  credits: number;
  ownedIds: string[];
  unlockedVehicleIds?: string[];
  activeVehicleId: string;
  previewVehicle: VehicleSpec;
  isSideLayout: boolean;
  compactHeight: boolean;
  autoSpin: boolean;
  onSelectPreview: (spec: VehicleSpec) => void;
  onBuyOrEquip: (spec: VehicleSpec) => void;
  onCameraPreset: (preset: GarageCameraPreset) => void;
  onZoom: (delta: number) => void;
  onToggleAutoSpin: () => void;
  onFramingChange: (framing: GarageFraming) => void;
  onClose: () => void;
}

export function DealershipPanel({
  credits,
  ownedIds,
  unlockedVehicleIds = [],
  activeVehicleId,
  previewVehicle,
  isSideLayout,
  compactHeight,
  autoSpin,
  onSelectPreview,
  onBuyOrEquip,
  onCameraPreset,
  onZoom,
  onToggleAutoSpin,
  onFramingChange,
  onClose,
}: DealershipPanelProps) {
  const [brandFilter, setBrandFilter] = useState<ManufacturerId | 'all'>('all');
  const [catFilter, setCatFilter] = useState<VehicleCategory | 'all'>('all');
  const [activePreset, setActivePreset] = useState<GarageCameraPreset | null>('hero');
  const [inspectMode, setInspectMode] = useState(false);
  const [showMobileStats, setShowMobileStats] = useState(false);

  const headerRef = useRef<HTMLDivElement | null>(null);
  const dockRef = useRef<HTMLDivElement | null>(null);
  const camBarRef = useRef<HTMLDivElement | null>(null);

  const filtered = useMemo(() => {
    return VEHICLES.filter((v) => {
      if (brandFilter !== 'all' && v.brand !== brandFilter) return false;
      if (catFilter !== 'all' && v.category !== catFilter) return false;
      return true;
    }).sort((a, b) => a.stats.geral - b.stats.geral);
  }, [brandFilter, catFilter]);

  const unlockedCount = useMemo(
    () => VEHICLES.filter((v) => isVehicleUnlocked(v, ownedIds, unlockedVehicleIds)).length,
    [ownedIds, unlockedVehicleIds]
  );

  const isOwned = ownedIds.includes(previewVehicle.id);
  const isUnlocked = isVehicleUnlocked(previewVehicle, ownedIds, unlockedVehicleIds);
  const previewUnlockHint = getVehicleUnlockHint(previewVehicle);
  const isActive = activeVehicleId === previewVehicle.id;
  const canAfford = credits >= previewVehicle.price;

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

  const handleSelectPreset = (preset: GarageCameraPreset) => {
    setActivePreset(preset);
    onCameraPreset(preset);
  };

  return (
    <div className={`showroom-overlay pointer-events-none fixed inset-0 z-20 ${isSideLayout && !inspectMode ? 'showroom-side' : ''}`}>
      {/* Top Bar */}
      <div
        ref={headerRef}
        className={`showroom-header pointer-events-none fixed left-0 top-0 z-30 flex items-start justify-between gap-2 p-3 pt-safe md:p-5 ${
          isSideLayout && !inspectMode ? 'right-[336px] sm:right-[388px] lg:right-[428px]' : 'right-0'
        }`}
      >
        <div className="pointer-events-auto flex min-w-0 items-center gap-2.5 sm:gap-3">
          <button
            type="button"
            onClick={onClose}
            className="flex min-h-[42px] items-center gap-1 rounded-lg border border-white/15 bg-[#0a0d12]/88 px-3 py-2 text-xs font-semibold text-slate-100 backdrop-blur-sm hover:border-amber-400/60 hover:text-amber-300 cursor-pointer whitespace-nowrap shrink-0"
          >
            <ChevronLeft className="h-4 w-4" />
            Voltar
          </button>
          <div className="min-w-0 rounded-lg border border-white/10 bg-[#0a0d12]/72 px-3 py-1.5 backdrop-blur-sm">
            <h2 className="font-display truncate text-sm font-bold text-white sm:text-lg">
              Concessionária
            </h2>
            <p className="truncate text-[10px] text-slate-300 sm:text-xs">
              Veículopédia: {unlockedCount}/{VEHICLES.length} · {MANUFACTURERS.length} fabricantes
            </p>
          </div>
        </div>
        <div className="pointer-events-auto shrink-0 rounded-lg border border-white/15 bg-[#0a0d12]/88 px-3 py-1.5 text-right backdrop-blur-sm sm:px-3.5">
          <div className="text-[10px] text-slate-400">Saldo</div>
          <div className="font-mono-nums text-xs font-bold text-amber-400 sm:text-sm">
            R$ {credits.toLocaleString('pt-BR')}
          </div>
        </div>
      </div>

      {/* Floating Camera Toolbar in Open 3D Stage */}
      <div
        ref={camBarRef}
        className={`showroom-camera pointer-events-none fixed z-30 flex flex-col gap-1.5 ${
          inspectMode
            ? 'inset-x-3 bottom-3 pb-safe items-center'
            : isSideLayout
            ? 'bottom-3 left-3 right-[336px] pb-safe sm:bottom-5 sm:left-5 sm:right-[388px] lg:right-[428px] items-start'
            : 'inset-x-3 bottom-[calc(44dvh+8px)] items-center'
        }`}
      >
        <ShowroomCameraBar
          activePreset={activePreset}
          autoSpin={autoSpin}
          inspectMode={inspectMode}
          compact={!isSideLayout || compactHeight}
          onSelectPreset={handleSelectPreset}
          onZoom={onZoom}
          onToggleAutoSpin={onToggleAutoSpin}
          onToggleInspect={() => setInspectMode((v) => !v)}
        />
        {isSideLayout && !compactHeight && (
          <div className="hidden items-center gap-1.5 rounded bg-[#0a0d12]/65 px-2.5 py-1 text-[11px] text-slate-300 backdrop-blur-sm md:inline-flex">
            <RotateCw className="h-3 w-3 text-amber-400" />
            <span>Arraste sobre o carro para girar · Scroll ou pinça para zoom</span>
          </div>
        )}
      </div>

      {/* Showroom Panel */}
      {!inspectMode && (
        <div
          ref={dockRef}
          className={
            isSideLayout
              ? 'showroom-dock pointer-events-auto fixed bottom-3 right-3 top-3 z-30 flex w-[316px] flex-col rounded-xl border border-white/15 bg-[#0a0d12]/92 shadow-2xl backdrop-blur-md sm:w-[368px] lg:w-[408px]'
              : 'pointer-events-auto fixed inset-x-2.5 bottom-2.5 z-30 flex max-h-[44dvh] flex-col rounded-xl border border-white/15 bg-[#0a0d12]/94 pb-safe shadow-2xl backdrop-blur-md'
          }
        >
          {/* Filters */}
          {isSideLayout ? (
            <div className="space-y-1.5 border-b border-white/10 p-3">
              <div className="custom-scroll flex items-center gap-1 overflow-x-auto pb-0.5">
                <button
                  type="button"
                  onClick={() => setBrandFilter('all')}
                  className={`min-h-[32px] rounded px-2.5 py-1 text-[11px] font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
                    brandFilter === 'all' ? 'bg-amber-500 text-slate-950' : 'bg-white/8 text-slate-300 hover:bg-white/15'
                  }`}
                >
                  Todas
                </button>
                {MANUFACTURERS.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setBrandFilter(m.id)}
                    className={`min-h-[32px] rounded px-2.5 py-1 text-[11px] font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
                      brandFilter === m.id ? 'bg-amber-500 text-slate-950' : 'bg-white/8 text-slate-300 hover:bg-white/15'
                    }`}
                  >
                    {m.name.split(' ')[0]}
                  </button>
                ))}
              </div>
              <div className="custom-scroll flex items-center gap-1 overflow-x-auto pb-0.5">
                <button
                  type="button"
                  onClick={() => setCatFilter('all')}
                  className={`min-h-[28px] rounded px-2 py-0.5 text-[11px] whitespace-nowrap shrink-0 cursor-pointer ${
                    catFilter === 'all' ? 'bg-white text-slate-950 font-semibold' : 'bg-white/5 text-slate-400 hover:text-white'
                  }`}
                >
                  Todas
                </button>
                {VEHICLE_CATEGORIES.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setCatFilter(c)}
                    className={`min-h-[28px] rounded px-2 py-0.5 text-[11px] whitespace-nowrap shrink-0 cursor-pointer ${
                      catFilter === c ? 'bg-white text-slate-950 font-semibold' : 'bg-white/5 text-slate-400 hover:text-white'
                    }`}
                  >
                    {c}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-1.5 border-b border-white/10 p-2.5">
              <select
                aria-label="Filtrar por fabricante"
                value={brandFilter}
                onChange={(e) => setBrandFilter(e.target.value as ManufacturerId | 'all')}
                className="min-h-[38px] rounded-md border border-white/15 bg-[#121722] px-2.5 text-xs font-medium text-white outline-none focus:border-amber-400"
              >
                <option value="all">Todas as Marcas</option>
                {MANUFACTURERS.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name}
                  </option>
                ))}
              </select>
              <select
                aria-label="Filtrar por categoria"
                value={catFilter}
                onChange={(e) => setCatFilter(e.target.value as VehicleCategory | 'all')}
                className="min-h-[38px] rounded-md border border-white/15 bg-[#121722] px-2.5 text-xs font-medium text-white outline-none focus:border-amber-400"
              >
                <option value="all">Todas Categorias</option>
                {VEHICLE_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Vehicle List */}
          <div
            className={
              isSideLayout
                ? 'custom-scroll flex-1 space-y-1.5 overflow-y-auto p-2.5 sm:p-3'
                : 'custom-scroll flex gap-2 overflow-x-auto px-2.5 py-2'
            }
          >
            {filtered.map((v) => {
              const selected = v.id === previewVehicle.id;
              const owned = ownedIds.includes(v.id);
              const unlocked = isVehicleUnlocked(v, ownedIds, unlockedVehicleIds);
              const isSportLocked = !unlocked && v.category === 'Esportivo';
              const active = v.id === activeVehicleId;
              return (
                <button
                  key={v.id}
                  type="button"
                  onClick={() => onSelectPreview(v)}
                  className={`rounded-lg border p-2.5 text-left transition-colors cursor-pointer ${
                    isSideLayout ? 'w-full' : 'w-40 shrink-0'
                  } ${
                    selected
                      ? 'border-amber-400 bg-amber-500/15'
                      : isSportLocked
                      ? 'border-amber-500/25 bg-white/[0.025] opacity-85 hover:border-amber-400/50'
                      : !unlocked
                      ? 'border-fuchsia-500/20 bg-white/[0.025] opacity-80 hover:border-fuchsia-400/45'
                      : 'border-white/10 bg-white/4 hover:border-white/25'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1.5">
                    <span className="flex min-w-0 items-center gap-1 truncate text-xs font-bold text-white">
                      {isSportLocked ? (
                        <Trophy className="h-3 w-3 shrink-0 text-amber-400" />
                      ) : !unlocked ? (
                        <Lock className="h-3 w-3 shrink-0 text-fuchsia-400" />
                      ) : null}
                      <span className="truncate">{v.name}</span>
                    </span>
                    <span className="font-mono-nums shrink-0 text-xs font-bold text-amber-400">{v.stats.geral}</span>
                  </div>
                  <div className="mt-0.5 flex items-center justify-between gap-2 text-[11px]">
                    <span className="truncate text-slate-400">
                      {v.brandName.split(' ')[0]} · {v.year} · {v.category}
                    </span>
                    <span
                      className={`font-mono-nums shrink-0 font-semibold ${
                        active
                          ? 'text-emerald-400'
                          : owned
                          ? 'text-sky-400'
                          : isSportLocked
                          ? 'text-amber-300'
                          : !unlocked
                          ? 'text-fuchsia-300'
                          : 'text-slate-200'
                      }`}
                    >
                      {active
                        ? 'Em uso'
                        : owned
                        ? 'Garagem'
                        : isSportLocked
                        ? 'Autódromo'
                        : !unlocked
                        ? 'Veículopédia'
                        : `R$ ${v.price.toLocaleString('pt-BR')}`}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Selected Car Specs & Action */}
          <div className="border-t border-white/10 bg-[#07090d]/75 p-2.5 sm:p-3.5">
            <div className="flex items-baseline justify-between gap-2">
              <div className="min-w-0">
                <div className="font-display truncate text-base font-bold leading-tight text-white sm:text-lg">
                  {previewVehicle.name}
                </div>
                <div className="truncate text-[11px] text-slate-400">
                  {previewVehicle.brandName} · insp. {previewVehicle.inspiration}
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-2 text-right">
                <div>
                  <div className="font-mono-nums text-xs font-bold text-amber-400">
                    {getVehicleTopSpeedKmh(previewVehicle)} km/h
                  </div>
                  <div className="text-[10px] font-medium text-slate-300">{previewVehicle.drivetrain}</div>
                </div>
                {(!isSideLayout || compactHeight) && (
                  <button
                    type="button"
                    onClick={() => setShowMobileStats((v) => !v)}
                    title="Ver estatísticas detalhadas"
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

            {((isSideLayout && !compactHeight) || showMobileStats) && (
              <div className="mt-2">
                <StatBars stats={previewVehicle.stats} compact />
              </div>
            )}

            <button
              type="button"
              onClick={() => onBuyOrEquip(previewVehicle)}
              disabled={isActive || (!isOwned && (!isUnlocked || !canAfford))}
              className={`mt-2.5 flex min-h-[42px] w-full items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-bold transition-colors whitespace-nowrap ${
                isActive
                  ? 'border border-emerald-500/40 bg-emerald-500/20 text-emerald-300'
                  : isOwned
                  ? 'bg-amber-500 text-slate-950 hover:bg-amber-400 cursor-pointer'
                  : !isUnlocked
                  ? previewUnlockHint.kind === 'sport_race'
                    ? 'border border-amber-500/40 bg-amber-500/12 text-amber-300 cursor-not-allowed'
                    : 'border border-fuchsia-500/35 bg-fuchsia-500/12 text-fuchsia-300 cursor-not-allowed'
                  : canAfford
                  ? 'bg-amber-500 text-slate-950 hover:bg-amber-400 cursor-pointer'
                  : 'bg-white/10 text-slate-500 cursor-not-allowed'
              }`}
            >
              {!isOwned && !isUnlocked && (
                previewUnlockHint.kind === 'sport_race' ? (
                  <Trophy className="h-3.5 w-3.5 shrink-0" />
                ) : (
                  <Lock className="h-3.5 w-3.5 shrink-0" />
                )
              )}
              {isActive
                ? 'Veículo Equipado'
                : isOwned
                ? 'Equipar Veículo'
                : !isUnlocked
                ? `Bloqueado · ${previewUnlockHint.label}`
                : canAfford
                ? `Comprar · R$ ${previewVehicle.price.toLocaleString('pt-BR')}`
                : `Saldo insuficiente (R$ ${previewVehicle.price.toLocaleString('pt-BR')})`}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
