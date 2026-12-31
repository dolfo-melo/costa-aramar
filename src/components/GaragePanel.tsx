import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BarChart3, Car, Check, ChevronLeft, Eye, Play, RotateCw, ShoppingCart, Wrench, X } from 'lucide-react';
import type { GarageCameraPreset, GarageFraming } from '../game/engine';
import {
  CUSTOMIZATION_PRICES,
  NEON_OPTIONS,
  PAINT_SWATCHES,
  RIM_COLORS,
  UPGRADE_COSTS,
  VEHICLES,
  computeCustomizationDelta,
  computeEffectiveStats,
  createDefaultConfig,
  getVehicleTopSpeedKmh,
  type BodyKitStyle,
  type DecalStyle,
  type LightColor,
  type PaintFinish,
  type RimStyle,
  type SpoilerStyle,
  type VehicleConfig,
  type VehicleSpec,
} from '../game/vehiclesData';
import { ShowroomCameraBar } from './ShowroomCameraBar';
import { StatBars } from './StatBars';

type GarageTab = 'pintura' | 'carroceria' | 'rodas' | 'aero' | 'adesivos' | 'iluminacao' | 'performance';
type GarageMode = 'vehicles' | 'customize';

interface GaragePanelProps {
  spec: VehicleSpec;
  config: VehicleConfig;
  ownedIds: string[];
  configs: Record<string, VehicleConfig>;
  credits: number;
  isSideLayout: boolean;
  compactHeight: boolean;
  autoSpin: boolean;
  onSelectVehicle: (spec: VehicleSpec) => void;
  onPreviewConfig: (preview: VehicleConfig) => void;
  onUpdateConfig: (next: VehicleConfig, cost?: number, label?: string) => void;
  onCameraPreset: (preset: GarageCameraPreset) => void;
  onZoom: (delta: number) => void;
  onToggleAutoSpin: () => void;
  onFramingChange: (framing: GarageFraming) => void;
  onClose: () => void;
}

const TABS: Array<{ id: GarageTab; label: string; preset: GarageCameraPreset }> = [
  { id: 'pintura', label: 'Pintura', preset: 'hero' },
  { id: 'carroceria', label: 'Carroceria', preset: 'front' },
  { id: 'rodas', label: 'Rodas', preset: 'side' },
  { id: 'aero', label: 'Aero', preset: 'rear' },
  { id: 'adesivos', label: 'Adesivos', preset: 'top34' },
  { id: 'iluminacao', label: 'Luzes & Neon', preset: 'lights' },
  { id: 'performance', label: 'Motor', preset: 'hero' },
];

export function GaragePanel({
  spec,
  config,
  ownedIds,
  configs,
  credits,
  isSideLayout,
  compactHeight,
  autoSpin,
  onSelectVehicle,
  onPreviewConfig,
  onUpdateConfig,
  onCameraPreset,
  onZoom,
  onToggleAutoSpin,
  onFramingChange,
  onClose,
}: GaragePanelProps) {
  const [garageMode, setGarageMode] = useState<GarageMode>('vehicles');
  const [tab, setTab] = useState<GarageTab>('pintura');
  const [activePreset, setActivePreset] = useState<GarageCameraPreset | null>('hero');
  const [inspectMode, setInspectMode] = useState(false);
  const [showMobileStats, setShowMobileStats] = useState(false);
  const [draftConfig, setDraftConfig] = useState<VehicleConfig>(config);

  const headerRef = useRef<HTMLDivElement | null>(null);
  const dockRef = useRef<HTMLDivElement | null>(null);
  const camBarRef = useRef<HTMLDivElement | null>(null);

  // Sync draft when switching vehicles
  useEffect(() => {
    setDraftConfig(config);
  }, [spec.id]);

  // Keep draft's engine upgrades aligned with saved config when upgrades are purchased
  useEffect(() => {
    setDraftConfig((prev) => ({
      ...prev,
      upgrades: config.upgrades,
    }));
  }, [config.upgrades]);

  const ownedVehicles = useMemo(
    () => VEHICLES.filter((v) => ownedIds.includes(v.id)),
    [ownedIds]
  );

  const delta = useMemo(() => computeCustomizationDelta(config, draftConfig), [config, draftConfig]);
  const hasPendingChanges = delta.items.length > 0;
  const canAffordPending = credits >= delta.totalCost;

  const updatePreview = (patch: Partial<VehicleConfig>) => {
    const next = { ...draftConfig, ...patch };
    setDraftConfig(next);
    onPreviewConfig(next);
  };

  const handleCancelPreview = () => {
    setDraftConfig(config);
    onPreviewConfig(config);
  };

  const handleConfirmPurchase = () => {
    if (!hasPendingChanges || !canAffordPending) return;
    const label =
      delta.items.length === 1
        ? `${delta.items[0].label} instalado`
        : `${delta.items.length} modificações instaladas`;
    onUpdateConfig(draftConfig, delta.totalCost, label);
  };

  const handleCloseGarage = () => {
    if (hasPendingChanges) {
      onPreviewConfig(config);
    }
    onClose();
  };

  const effective = computeEffectiveStats(spec, draftConfig);
  const stockTopKmh = getVehicleTopSpeedKmh(spec);
  const tunedTopKmh = getVehicleTopSpeedKmh(spec, effective.vel);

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
      const bottomInset = Math.max(0, Math.round(window.innerHeight - Math.min(dockRect.top, camBarRef.current?.getBoundingClientRect().top ?? dockRect.top) + 8));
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
  }, [reportFraming, garageMode, tab, showMobileStats]);

  const handleSelectTab = (nextTab: GarageTab) => {
    setTab(nextTab);
    setShowMobileStats(false);
    const meta = TABS.find((t) => t.id === nextTab);
    if (meta) {
      setActivePreset(meta.preset);
      onCameraPreset(meta.preset);
    }
  };

  const handleSelectPreset = (preset: GarageCameraPreset) => {
    setActivePreset(preset);
    onCameraPreset(preset);
  };

  const buyUpgrade = (key: keyof VehicleConfig['upgrades']) => {
    const level = config.upgrades[key];
    if (level >= 3) return;
    const cost = UPGRADE_COSTS[level + 1];
    if (credits < cost) return;
    // Apply mechanical upgrade only to the saved config (don't silently grant unpurchased visual previews!)
    onUpdateConfig(
      {
        ...config,
        upgrades: {
          ...config.upgrades,
          [key]: level + 1,
        },
      },
      cost,
      'Melhoria mecânica instalada'
    );
  };

  const formatPrice = (price: number) =>
    price <= 0 ? 'Grátis' : `R$ ${price.toLocaleString('pt-BR')}`;

  const activePaintName =
    PAINT_SWATCHES.find((s) => s.hex.toLowerCase() === draftConfig.paintColor.toLowerCase())?.name ?? 'Personalizada';
  const activeRimName =
    RIM_COLORS.find((r) => r.hex.toLowerCase() === draftConfig.rimColor.toLowerCase())?.name ?? 'Personalizada';
  const paintChanged = draftConfig.paintColor.toLowerCase() !== config.paintColor.toLowerCase();
  const rimColorChanged = draftConfig.rimColor.toLowerCase() !== config.rimColor.toLowerCase();

  const tabContent = (
    <div className="space-y-3">
      {tab === 'pintura' && (
        <div className="space-y-3">
          <div className="flex items-center justify-between text-xs">
            <span className="text-slate-400">
              Cor da carroceria ·{' '}
              <strong className="font-mono-nums text-amber-300">
                {paintChanged ? formatPrice(CUSTOMIZATION_PRICES.paintColor) : `Nova: ${formatPrice(CUSTOMIZATION_PRICES.paintColor)}`}
              </strong>
            </span>
            <span className="font-medium text-slate-200">{activePaintName}</span>
          </div>
          <div className="flex flex-wrap gap-2">
            {PAINT_SWATCHES.map((sw) => {
              const active = draftConfig.paintColor.toLowerCase() === sw.hex.toLowerCase();
              const installed = config.paintColor.toLowerCase() === sw.hex.toLowerCase();
              return (
                <button
                  key={sw.hex}
                  type="button"
                  onClick={() => updatePreview({ paintColor: sw.hex })}
                  title={`${sw.name} (${installed ? 'Instalada' : formatPrice(CUSTOMIZATION_PRICES.paintColor)})`}
                  aria-label={`Pintura ${sw.name}`}
                  className={`relative h-9 w-9 rounded-md border transition-transform hover:scale-105 cursor-pointer ${
                    active
                      ? installed
                        ? 'border-emerald-300 ring-2 ring-emerald-400/70 scale-105'
                        : 'border-white ring-2 ring-amber-400/80 scale-105'
                      : installed
                      ? 'border-emerald-400/80'
                      : 'border-white/20'
                  }`}
                  style={{ backgroundColor: sw.hex }}
                >
                  {active && <Check className="mx-auto h-3.5 w-3.5 text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.95)]" />}
                </button>
              );
            })}
          </div>
          <div className="space-y-1.5">
            <span className="block text-xs text-slate-400">Acabamento</span>
            <div className="grid grid-cols-4 gap-1.5">
              {(['metallic', 'gloss', 'pearl', 'matte'] as PaintFinish[]).map((f) => {
                const active = draftConfig.paintFinish === f;
                const installed = config.paintFinish === f;
                const price = CUSTOMIZATION_PRICES.paintFinish[f];
                return (
                  <button
                    key={f}
                    type="button"
                    onClick={() => updatePreview({ paintFinish: f })}
                    className={`flex min-h-[46px] flex-col items-center justify-center rounded-md px-1.5 py-1 text-[11px] font-medium cursor-pointer whitespace-nowrap border ${
                      active
                        ? installed
                          ? 'border-emerald-400 bg-emerald-500/20 text-white font-semibold'
                          : 'border-amber-400 bg-amber-500/20 text-white font-semibold'
                        : 'border-transparent bg-white/8 text-slate-300 hover:bg-white/15'
                    }`}
                  >
                    <span>{f === 'metallic' ? 'Metálico' : f === 'gloss' ? 'Brilho' : f === 'pearl' ? 'Pérola' : 'Fosco'}</span>
                    <span className={`font-mono-nums text-[9px] ${installed ? 'text-emerald-300' : 'text-amber-300'}`}>
                      {installed ? 'Atual' : formatPrice(price)}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {tab === 'carroceria' && (
        <div className="space-y-3">
          <div className={`grid gap-2 ${isSideLayout ? 'grid-cols-1 sm:grid-cols-3 lg:grid-cols-1' : 'grid-cols-3'}`}>
            {([
              { id: 'stock', label: 'Original', desc: 'Para-choques de fábrica' },
              { id: 'street', label: 'Street', desc: 'Saias e spoilers baixos (+CTR)' },
              { id: 'wide', label: 'Widebody', desc: 'Kit alargado pista (+ADE/EST)' },
            ] as Array<{ id: BodyKitStyle; label: string; desc: string }>).map((k) => {
              const active = draftConfig.bodyKit === k.id;
              const installed = config.bodyKit === k.id;
              const price = CUSTOMIZATION_PRICES.bodyKit[k.id];
              return (
                <button
                  key={k.id}
                  type="button"
                  onClick={() => updatePreview({ bodyKit: k.id })}
                  className={`rounded-lg border p-2.5 text-left transition-colors cursor-pointer ${
                    active
                      ? installed
                        ? 'border-emerald-400 bg-emerald-500/15 text-white'
                        : 'border-amber-400 bg-amber-500/15 text-white'
                      : 'border-white/10 bg-white/5 text-slate-300 hover:border-white/25'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold">{k.label}</span>
                    <span className={`font-mono-nums text-[10px] font-bold ${installed ? 'text-emerald-300' : 'text-amber-300'}`}>
                      {installed ? 'Instalado' : formatPrice(price)}
                    </span>
                  </div>
                  <div className="mt-0.5 text-[11px] text-slate-400">{k.desc}</div>
                </button>
              );
            })}
          </div>
          <div className="space-y-1 rounded-lg border border-white/10 bg-white/4 px-3 py-2">
            <div className="flex items-center justify-between text-[11px]">
              <span className="text-slate-300">Insulfilm</span>
              <span className={`font-mono-nums font-semibold ${Math.abs(draftConfig.windowTint - config.windowTint) > 0.01 ? 'text-amber-300' : 'text-emerald-300'}`}>
                {Math.abs(draftConfig.windowTint - config.windowTint) > 0.01
                  ? formatPrice(CUSTOMIZATION_PRICES.windowTint)
                  : 'Instalado'}
              </span>
            </div>
            <div className="flex items-center gap-3">
              <input
                type="range"
                min={0.35}
                max={0.94}
                step={0.05}
                value={draftConfig.windowTint}
                onChange={(e) => updatePreview({ windowTint: parseFloat(e.target.value) })}
                className="flex-1 accent-amber-500 cursor-pointer"
              />
              <span className="font-mono-nums w-9 text-right text-xs font-semibold text-amber-300">
                {Math.round(draftConfig.windowTint * 100)}%
              </span>
            </div>
          </div>
        </div>
      )}

      {tab === 'rodas' && (
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-2">
            {([
              { id: 'stock', label: 'Original' },
              { id: 'spoke5', label: '5 Raios' },
              { id: 'mesh', label: 'BBS Mesh' },
              { id: 'turbo', label: 'Turbo Fan' },
            ] as Array<{ id: RimStyle; label: string }>).map((r) => {
              const active = draftConfig.rimStyle === r.id;
              const installed = config.rimStyle === r.id;
              const price = CUSTOMIZATION_PRICES.rimStyle[r.id];
              return (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => updatePreview({ rimStyle: r.id })}
                  className={`flex min-h-[50px] flex-col items-start justify-center rounded-lg border px-2.5 py-1.5 text-left cursor-pointer ${
                    active
                      ? installed
                        ? 'border-emerald-400 bg-emerald-500/15 text-white'
                        : 'border-amber-400 bg-amber-500/15 text-white'
                      : 'border-white/10 bg-white/5 text-slate-300 hover:border-white/25'
                  }`}
                >
                  <span className="text-xs font-semibold">{r.label}</span>
                  <span className={`font-mono-nums text-[10px] font-bold ${installed ? 'text-emerald-300' : 'text-amber-300'}`}>
                    {installed ? 'Instalado' : formatPrice(price)}
                  </span>
                </button>
              );
            })}
          </div>
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-400">
                Cor do aro ·{' '}
                <strong className="font-mono-nums text-amber-300">
                  {rimColorChanged ? formatPrice(CUSTOMIZATION_PRICES.rimColor) : `Pintar: ${formatPrice(CUSTOMIZATION_PRICES.rimColor)}`}
                </strong>
              </span>
              <span className="font-medium text-slate-200">{activeRimName}</span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {RIM_COLORS.map((rc) => {
                const active = draftConfig.rimColor.toLowerCase() === rc.hex.toLowerCase();
                const installed = config.rimColor.toLowerCase() === rc.hex.toLowerCase();
                return (
                  <button
                    key={rc.hex}
                    type="button"
                    onClick={() => updatePreview({ rimColor: rc.hex })}
                    title={`${rc.name} (${installed ? 'Instalada' : formatPrice(CUSTOMIZATION_PRICES.rimColor)})`}
                    aria-label={`Aro ${rc.name}`}
                    className={`flex h-9 w-9 items-center justify-center rounded-full border cursor-pointer ${
                      active
                        ? installed
                          ? 'border-emerald-300 ring-2 ring-emerald-400/70 scale-105'
                          : 'border-white ring-2 ring-amber-400/80 scale-105'
                        : installed
                        ? 'border-emerald-400/80'
                        : 'border-white/25'
                    }`}
                    style={{ backgroundColor: rc.hex }}
                  >
                    {active && <Check className="h-3.5 w-3.5 text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.95)]" />}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {tab === 'aero' && (
        <div className="grid grid-cols-2 gap-2">
          {([
            { id: 'none', label: 'Sem Aerofólio', desc: 'Visual limpo' },
            { id: 'lip', label: 'Lip Traseiro', desc: '+1 CTR · +1 ADE' },
            { id: 'gt', label: 'Asa GT', desc: '+2 CTR · +4 EST' },
            { id: 'wing', label: 'Asa Dupla', desc: '+3 CTR · +6 EST' },
          ] as Array<{ id: SpoilerStyle; label: string; desc: string }>).map((sp) => {
            const active = draftConfig.spoiler === sp.id;
            const installed = config.spoiler === sp.id;
            const price = CUSTOMIZATION_PRICES.spoiler[sp.id];
            return (
              <button
                key={sp.id}
                type="button"
                onClick={() => updatePreview({ spoiler: sp.id })}
                className={`rounded-lg border p-2.5 text-left cursor-pointer ${
                  active
                    ? installed
                      ? 'border-emerald-400 bg-emerald-500/15 text-white'
                      : 'border-amber-400 bg-amber-500/15 text-white'
                    : 'border-white/10 bg-white/5 text-slate-300 hover:border-white/25'
                }`}
              >
                <div className="flex items-center justify-between gap-1.5">
                  <span className="truncate text-xs font-semibold">{sp.label}</span>
                  <span className={`font-mono-nums shrink-0 text-[10px] font-bold ${installed ? 'text-emerald-300' : 'text-amber-300'}`}>
                    {installed ? 'Atual' : formatPrice(price)}
                  </span>
                </div>
                <div className="mt-0.5 text-[11px] text-slate-400">{sp.desc}</div>
              </button>
            );
          })}
        </div>
      )}

      {tab === 'adesivos' && (
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-2">
            {([
              { id: 'none', label: 'Nenhum' },
              { id: 'stripe', label: 'Faixas Duplas' },
              { id: 'side', label: 'Faixa Lateral' },
              { id: 'number', label: 'Placa de Corrida' },
            ] as Array<{ id: DecalStyle; label: string }>).map((d) => {
              const active = draftConfig.decal === d.id;
              const installed = config.decal === d.id;
              const price = CUSTOMIZATION_PRICES.decal[d.id];
              return (
                <button
                  key={d.id}
                  type="button"
                  onClick={() => updatePreview({ decal: d.id })}
                  className={`flex min-h-[50px] flex-col items-start justify-center rounded-lg border px-2.5 py-1.5 text-left cursor-pointer ${
                    active
                      ? installed
                        ? 'border-emerald-400 bg-emerald-500/15 text-white'
                        : 'border-amber-400 bg-amber-500/15 text-white'
                      : 'border-white/10 bg-white/5 text-slate-300 hover:border-white/25'
                  }`}
                >
                  <span className="text-xs font-semibold">{d.label}</span>
                  <span className={`font-mono-nums text-[10px] font-bold ${installed ? 'text-emerald-300' : 'text-amber-300'}`}>
                    {installed ? 'Atual' : formatPrice(price)}
                  </span>
                </button>
              );
            })}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs text-slate-400">
              Cor do grafismo{' '}
              {draftConfig.decal !== 'none' && (
                <strong className="font-mono-nums text-amber-300">({formatPrice(CUSTOMIZATION_PRICES.decalColor)})</strong>
              )}
              :
            </span>
            {['#f8fafc', '#0f172a', '#f59e0b', '#ef4444', '#06b6d4', '#eab308'].map((hex) => {
              const active = draftConfig.decalColor === hex;
              const installed = config.decalColor === hex;
              return (
                <button
                  key={hex}
                  type="button"
                  onClick={() => updatePreview({ decalColor: hex })}
                  aria-label={`Cor do grafismo ${hex}`}
                  className={`flex h-8 w-8 items-center justify-center rounded-md border cursor-pointer ${
                    active
                      ? installed
                        ? 'border-emerald-300 ring-2 ring-emerald-400/70 scale-105'
                        : 'border-white ring-2 ring-amber-400/80 scale-105'
                      : 'border-white/20'
                  }`}
                  style={{ backgroundColor: hex }}
                >
                  {active && (
                    <Check className="h-3.5 w-3.5 text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.95)]" />
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {tab === 'iluminacao' && (
        <div className="space-y-3">
          <div className="space-y-1.5">
            <span className="block text-xs text-slate-400">Faróis</span>
            <div className="grid grid-cols-2 gap-1.5">
              {([
                { id: 'white', label: 'Halógeno' },
                { id: 'yellow', label: 'Amarelo' },
                { id: 'ice', label: 'Xenon Gelo' },
                { id: 'purple', label: 'Super LED' },
              ] as Array<{ id: LightColor; label: string }>).map((l) => {
                const active = draftConfig.headlightColor === l.id;
                const installed = config.headlightColor === l.id;
                const price = CUSTOMIZATION_PRICES.headlightColor[l.id];
                return (
                  <button
                    key={l.id}
                    type="button"
                    onClick={() => updatePreview({ headlightColor: l.id })}
                    className={`flex min-h-[46px] flex-col items-start justify-center rounded-md border px-2.5 py-1 text-left cursor-pointer ${
                      active
                        ? installed
                          ? 'border-emerald-400 bg-emerald-500/20 text-white font-semibold'
                          : 'border-amber-400 bg-amber-500/20 text-white font-semibold'
                        : 'border-transparent bg-white/8 text-slate-300 hover:bg-white/15'
                    }`}
                  >
                    <span className="text-xs font-semibold">{l.label}</span>
                    <span className={`font-mono-nums text-[10px] ${installed ? 'text-emerald-300' : 'text-amber-300'}`}>
                      {installed ? 'Atual' : formatPrice(price)}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-400">Neon inferior</span>
              <span className="font-mono-nums text-[10px] font-semibold text-amber-300">
                {formatPrice(CUSTOMIZATION_PRICES.neonColor)}
              </span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {NEON_OPTIONS.map((n) => {
                const active = draftConfig.neonColor === n.hex;
                const installed = config.neonColor === n.hex;
                return (
                  <button
                    key={n.hex}
                    type="button"
                    onClick={() => updatePreview({ neonColor: n.hex })}
                    className={`flex min-h-[38px] items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-medium cursor-pointer ${
                      active
                        ? installed
                          ? 'border-emerald-400 bg-emerald-500/15 text-white'
                          : 'border-amber-400 bg-amber-500/15 text-white'
                        : 'border-white/10 bg-white/5 text-slate-300 hover:bg-white/10'
                    }`}
                  >
                    {n.hex !== 'none' && (
                      <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: n.hex }} />
                    )}
                    <span>{n.name}</span>
                    {installed ? (
                      <span className="text-[9px] text-emerald-300">✓</span>
                    ) : n.hex === 'none' ? (
                      <span className="text-[9px] text-slate-400">Grátis</span>
                    ) : null}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {tab === 'performance' && (
        <div className={`grid gap-2 ${isSideLayout ? 'grid-cols-1' : 'grid-cols-2'}`}>
          {([
            { key: 'engine', label: 'Motor' },
            { key: 'turbo', label: 'Turbo / Injeção' },
            { key: 'transmission', label: 'Câmbio' },
            { key: 'suspension', label: 'Suspensão' },
            { key: 'brakes', label: 'Freios' },
          ] as Array<{ key: keyof VehicleConfig['upgrades']; label: string }>).map((u) => {
            const lvl = config.upgrades[u.key];
            const maxed = lvl >= 3;
            const cost = maxed ? 0 : UPGRADE_COSTS[lvl + 1];
            const canAfford = credits >= cost;
            return (
              <button
                key={u.key}
                type="button"
                onClick={() => buyUpgrade(u.key)}
                disabled={maxed || !canAfford}
                className={`flex items-center justify-between gap-2 rounded-lg border p-2.5 text-left transition-colors ${
                  maxed
                    ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300'
                    : canAfford
                    ? 'border-white/15 bg-white/5 text-slate-100 hover:border-amber-400 cursor-pointer'
                    : 'border-white/8 bg-white/3 text-slate-500 cursor-not-allowed'
                }`}
              >
                <div className="min-w-0 flex-1">
                  <div className="truncate text-xs font-semibold">{u.label}</div>
                  <div className="mt-1.5 flex gap-1">
                    {[1, 2, 3].map((s) => (
                      <span
                        key={s}
                        className={`h-1.5 flex-1 rounded-sm ${s <= lvl ? 'bg-amber-400' : 'bg-white/15'}`}
                      />
                    ))}
                  </div>
                </div>
                <div className="font-mono-nums shrink-0 text-right text-[11px] font-semibold">
                  {maxed ? 'Máximo' : `Est. ${lvl + 1} · R$ ${cost.toLocaleString('pt-BR')}`}
                </div>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );

  return (
    <div className={`showroom-overlay pointer-events-none fixed inset-0 z-20 ${isSideLayout && !inspectMode ? 'showroom-side' : ''}`}>
      {/* Top Bar: spans open 3D area on side-layout, full width on portrait */}
      <div
        ref={headerRef}
        className={`showroom-header pointer-events-none fixed left-0 top-0 z-30 flex items-start justify-between gap-2 p-3 pt-safe md:p-5 ${
          isSideLayout && !inspectMode ? 'right-[336px] sm:right-[376px] lg:right-[416px]' : 'right-0'
        }`}
      >
        <div className="pointer-events-auto flex min-w-0 items-center gap-2.5 sm:gap-3">
          <button
            type="button"
            onClick={handleCloseGarage}
            className="flex min-h-[42px] items-center gap-1.5 rounded-lg bg-amber-500 px-3.5 py-2 text-xs font-bold text-slate-950 shadow-lg transition-colors hover:bg-amber-400 cursor-pointer whitespace-nowrap shrink-0"
          >
            <ChevronLeft className="h-4 w-4" />
            <span>Continuar</span>
          </button>
          <div className="min-w-0 rounded-lg border border-white/10 bg-[#0a0d12]/72 px-3 py-1.5 backdrop-blur-sm">
            <h2 className="font-display truncate text-sm font-bold tracking-tight text-white sm:text-lg">
              {spec.brandName} {spec.name}
            </h2>
            <p className="truncate text-[10px] text-slate-300 sm:text-xs">
              {spec.category} · {spec.year} · {spec.drivetrain}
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

      {/* Floating 3D Inspection Camera Toolbar */}
      <div
        ref={camBarRef}
        className={`showroom-camera pointer-events-none fixed z-30 flex flex-col gap-1.5 ${
          inspectMode
            ? 'inset-x-3 bottom-3 pb-safe items-center'
            : isSideLayout
            ? 'bottom-3 left-3 right-[336px] pb-safe sm:bottom-5 sm:left-5 sm:right-[376px] lg:right-[416px] items-start'
            : 'inset-x-3 bottom-[calc(42dvh+8px)] items-center'
        }`}
      >
        {inspectMode && hasPendingChanges && (
          <div className="pointer-events-auto flex items-center gap-2 rounded-lg border border-amber-400/50 bg-[#0a0d12]/90 px-3 py-1.5 text-xs shadow-lg">
            <Eye className="h-3.5 w-3.5 text-amber-400 shrink-0" />
            <span className="text-slate-200">
              Prévia ({delta.items.length}) ·{' '}
              <strong className="font-mono-nums text-amber-300">{formatPrice(delta.totalCost)}</strong>
            </span>
            <button
              type="button"
              onClick={handleConfirmPurchase}
              disabled={!canAffordPending}
              className={`rounded-md px-2.5 py-1 text-[11px] font-bold transition-colors ${
                canAffordPending
                  ? 'bg-emerald-500 text-slate-950 hover:bg-emerald-400 cursor-pointer'
                  : 'bg-white/10 text-slate-500 cursor-not-allowed'
              }`}
            >
              Confirmar
            </button>
          </div>
        )}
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

      {/* Customization Panel: Right Dock on Desktop/Landscape, Compact Bottom Drawer on Portrait */}
      {!inspectMode && (
        <div
          ref={dockRef}
          className={
            isSideLayout
              ? 'showroom-dock pointer-events-auto fixed bottom-3 right-3 top-3 z-30 flex w-[312px] flex-col rounded-xl border border-white/15 bg-[#0a0d12]/92 shadow-2xl backdrop-blur-md sm:w-[352px] lg:w-[392px]'
              : 'pointer-events-auto fixed inset-x-2.5 bottom-2.5 z-30 flex max-h-[42dvh] flex-col rounded-xl border border-white/15 bg-[#0a0d12]/94 pb-safe shadow-2xl backdrop-blur-md'
          }
        >
          {/* Primary Garage Mode Switcher: Meus Veículos vs Personalizar */}
          <div className="border-b border-white/10 p-2.5 sm:p-3 space-y-2">
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => {
                  setGarageMode('vehicles');
                  setShowMobileStats(false);
                  setActivePreset('hero');
                  onCameraPreset('hero');
                }}
                className={`flex min-h-[38px] items-center justify-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                  garageMode === 'vehicles'
                    ? 'bg-amber-500 text-slate-950'
                    : 'bg-white/8 text-slate-200 hover:bg-white/15'
                }`}
              >
                <Car className="h-3.5 w-3.5 shrink-0" />
                <span>Meus Veículos ({ownedVehicles.length})</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setGarageMode('customize');
                  setShowMobileStats(false);
                }}
                className={`flex min-h-[38px] items-center justify-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                  garageMode === 'customize'
                    ? 'bg-amber-500 text-slate-950'
                    : 'bg-white/8 text-slate-200 hover:bg-white/15'
                }`}
              >
                <Wrench className="h-3.5 w-3.5 shrink-0" />
                <span>Personalizar</span>
              </button>
            </div>

            {garageMode === 'customize' && (
              <div className={isSideLayout ? 'flex flex-wrap gap-1.5' : 'custom-scroll flex items-center gap-1.5 overflow-x-auto pb-0.5'}>
                {TABS.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => handleSelectTab(t.id)}
                    className={`min-h-[34px] rounded-md px-2.5 py-1 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      tab === t.id && !showMobileStats
                        ? 'bg-white text-slate-950'
                        : 'bg-white/6 text-slate-300 hover:bg-white/12 hover:text-white'
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
                {!isSideLayout && (
                  <button
                    type="button"
                    onClick={() => setShowMobileStats((v) => !v)}
                    className={`ml-auto flex min-h-[34px] items-center gap-1 rounded-md px-2.5 py-1 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
                      showMobileStats
                        ? 'bg-sky-400 text-slate-950'
                        : 'border border-white/15 bg-white/6 text-sky-300'
                    }`}
                  >
                    <BarChart3 className="h-3.5 w-3.5" />
                    <span>{tunedTopKmh} km/h</span>
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Scrollable Body */}
          <div className="custom-scroll flex-1 overflow-y-auto p-3 sm:p-4">
            {garageMode === 'vehicles' ? (
              <div className="space-y-2">
                {ownedVehicles.map((v) => {
                  const vCfg = configs[v.id] ?? createDefaultConfig(v);
                  const vEff = computeEffectiveStats(v, vCfg);
                  const vTopKmh = getVehicleTopSpeedKmh(v, vEff.vel);
                  const isEquipped = v.id === spec.id;
                  return (
                    <button
                      key={v.id}
                      type="button"
                      onClick={() => onSelectVehicle(v)}
                      className={`flex w-full items-center justify-between gap-2.5 rounded-xl border p-2.5 text-left transition-colors cursor-pointer ${
                        isEquipped
                          ? 'border-amber-400 bg-amber-500/15 text-white'
                          : 'border-white/10 bg-white/5 text-slate-200 hover:border-white/25 hover:bg-white/8'
                      }`}
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        <span
                          className="h-7 w-7 shrink-0 rounded-lg border border-white/25 shadow-inner"
                          style={{ backgroundColor: vCfg.paintColor }}
                        />
                        <div className="min-w-0">
                          <div className="truncate text-xs font-bold text-white">
                            {v.brandName} {v.name}
                          </div>
                          <div className="truncate text-[11px] text-slate-400">
                            {v.category} · {v.drivetrain} · {vTopKmh} km/h
                          </div>
                        </div>
                      </div>
                      <div className="shrink-0 text-right">
                        {isEquipped ? (
                          <span className="inline-flex items-center gap-1 rounded-md bg-emerald-500/20 px-2 py-1 text-[10px] font-bold text-emerald-300">
                            <Check className="h-3 w-3" />
                            Equipado
                          </span>
                        ) : (
                          <span className="rounded-md bg-white/10 px-2 py-1 text-[10px] font-semibold text-slate-200">
                            Selecionar
                          </span>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            ) : !isSideLayout && showMobileStats ? (
              <div>
                <div className="mb-2 flex items-baseline justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-300">Desempenho Atual</span>
                  <span className="font-mono-nums text-xs font-bold text-amber-400">
                    {tunedTopKmh} km/h
                    {tunedTopKmh > stockTopKmh && (
                      <span className="ml-1 text-[10px] font-normal text-slate-400">({stockTopKmh})</span>
                    )}
                  </span>
                </div>
                <StatBars stats={effective} baseStats={spec.stats} compact />
              </div>
            ) : (
              tabContent
            )}
          </div>

          {/* Desktop / Landscape Live Stats Footer */}
          {isSideLayout && !compactHeight && (
            <div className="border-t border-white/10 bg-[#07090d]/70 p-3 sm:p-3.5">
              <div className="mb-2 flex items-baseline justify-between gap-2">
                <span className="text-xs font-semibold text-slate-300">Desempenho Atual</span>
                <span className="font-mono-nums text-xs font-bold text-amber-400">
                  {tunedTopKmh} km/h
                  {tunedTopKmh > stockTopKmh && (
                    <span className="ml-1 text-[10px] font-normal text-slate-400">({stockTopKmh})</span>
                  )}
                </span>
              </div>
              <StatBars stats={effective} baseStats={spec.stats} compact />
            </div>
          )}

          {/* Short Landscape Phone Compact Stats Strip */}
          {isSideLayout && compactHeight && (
            <div className="flex items-center justify-between border-t border-white/10 px-3 py-2 text-xs">
              <span className="text-slate-400">
                Geral <strong className="font-mono-nums text-white">{effective.geral}</strong> · Vel.{' '}
                <strong className="font-mono-nums text-amber-400">{tunedTopKmh} km/h</strong>
              </span>
              <span className="font-mono-nums text-[11px] text-slate-300">
                ACE {effective.ace} · CTR {effective.ctr} · ADE {effective.ade}
              </span>
            </div>
          )}

          {/* Live Preview Confirmation Bar */}
          {hasPendingChanges && (
            <div className="border-t border-amber-400/35 bg-amber-500/12 px-2.5 py-2 sm:px-3">
              <div className="flex items-center justify-between gap-2 text-[11px]">
                <div className="flex min-w-0 items-center gap-1.5">
                  <Eye className="h-3.5 w-3.5 shrink-0 text-amber-400" />
                  <span className="truncate font-semibold text-amber-100">
                    {delta.items.length === 1
                      ? delta.items[0].label
                      : `${delta.items.length} modificações em prévia`}
                  </span>
                </div>
                <span
                  className={`font-mono-nums shrink-0 font-bold ${
                    canAffordPending ? 'text-amber-300' : 'text-red-400'
                  }`}
                >
                  {formatPrice(delta.totalCost)}
                </span>
              </div>
              {delta.items.length > 1 && (
                <div className="mt-0.5 truncate text-[10px] text-slate-300">
                  {delta.items.map((it) => `${it.label} (${formatPrice(it.price)})`).join(' · ')}
                </div>
              )}
              <div className="mt-2 flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleCancelPreview}
                  className="flex min-h-[36px] items-center justify-center gap-1 rounded-lg border border-white/15 bg-white/8 px-3 py-1.5 text-xs font-semibold text-slate-200 transition-colors hover:bg-white/15 cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" />
                  <span>Cancelar</span>
                </button>
                <button
                  type="button"
                  onClick={handleConfirmPurchase}
                  disabled={!canAffordPending}
                  className={`flex min-h-[36px] flex-1 items-center justify-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition-colors ${
                    canAffordPending
                      ? 'bg-emerald-500 text-slate-950 hover:bg-emerald-400 cursor-pointer'
                      : 'bg-red-500/20 border border-red-400/30 text-red-300 cursor-not-allowed'
                  }`}
                >
                  <ShoppingCart className="h-3.5 w-3.5" />
                  <span>
                    {canAffordPending
                      ? delta.totalCost === 0
                        ? 'Confirmar (Grátis)'
                        : `Confirmar · ${formatPrice(delta.totalCost)}`
                      : 'Saldo insuficiente'}
                  </span>
                </button>
              </div>
            </div>
          )}

          {/* Bottom Action Row: Personalizar / Continuar */}
          <div className="flex items-center gap-2 border-t border-white/10 bg-[#07090d]/90 p-2.5 sm:p-3">
            {garageMode === 'vehicles' ? (
              <button
                type="button"
                onClick={() => setGarageMode('customize')}
                className="flex min-h-[40px] flex-1 items-center justify-center gap-1.5 rounded-lg border border-white/15 bg-white/8 px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-white/15 cursor-pointer"
              >
                <Wrench className="h-3.5 w-3.5 text-amber-400" />
                <span>Personalizar</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setGarageMode('vehicles');
                  setShowMobileStats(false);
                }}
                className="flex min-h-[40px] flex-1 items-center justify-center gap-1.5 rounded-lg border border-white/15 bg-white/8 px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-white/15 cursor-pointer"
              >
                <Car className="h-3.5 w-3.5 text-sky-400" />
                <span>Meus Veículos</span>
              </button>
            )}
            <button
              type="button"
              onClick={handleCloseGarage}
              className="flex min-h-[40px] flex-1 items-center justify-center gap-1.5 rounded-lg bg-amber-500 px-3 py-2 text-xs font-bold text-slate-950 transition-colors hover:bg-amber-400 cursor-pointer"
            >
              <Play className="h-3.5 w-3.5 fill-current" />
              <span>Continuar</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
