import { Eye, EyeOff, Pause, Play, ZoomIn, ZoomOut } from 'lucide-react';
import type { GarageCameraPreset } from '../game/engine';

interface ShowroomCameraBarProps {
  activePreset: GarageCameraPreset | null;
  autoSpin: boolean;
  inspectMode: boolean;
  compact?: boolean;
  onSelectPreset: (preset: GarageCameraPreset) => void;
  onZoom: (delta: number) => void;
  onToggleAutoSpin: () => void;
  onToggleInspect: () => void;
}

const PRESETS: Array<{ id: GarageCameraPreset; label: string }> = [
  { id: 'hero', label: '3/4' },
  { id: 'front', label: 'Frente' },
  { id: 'side', label: 'Lado' },
  { id: 'rear', label: 'Traseira' },
];

export function ShowroomCameraBar({
  activePreset,
  autoSpin,
  inspectMode,
  compact = false,
  onSelectPreset,
  onZoom,
  onToggleAutoSpin,
  onToggleInspect,
}: ShowroomCameraBarProps) {
  return (
    <div className="pointer-events-auto inline-flex max-w-full flex-wrap items-center gap-1 rounded-lg border border-white/15 bg-[#0a0d12]/82 p-1 backdrop-blur-sm shadow-xl">
      {PRESETS.map((p) => {
        const active = activePreset === p.id;
        return (
          <button
            key={p.id}
            type="button"
            onClick={() => onSelectPreset(p.id)}
            className={`min-h-[36px] rounded-md px-2.5 py-1 text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer sm:px-3 sm:text-xs ${
              active
                ? 'bg-amber-500 text-slate-950'
                : 'text-slate-200 hover:bg-white/10 hover:text-white'
            }`}
          >
            {p.label}
          </button>
        );
      })}

      <span aria-hidden="true" className="mx-0.5 h-5 w-px bg-white/15" />

      <button
        type="button"
        onClick={() => onZoom(-0.75)}
        title="Aproximar câmera"
        aria-label="Aproximar câmera"
        className="flex h-9 w-9 items-center justify-center rounded-md text-slate-200 transition-colors hover:bg-white/10 hover:text-white cursor-pointer shrink-0"
      >
        <ZoomIn className="h-4 w-4" />
      </button>
      <button
        type="button"
        onClick={() => onZoom(0.75)}
        title="Afastar câmera"
        aria-label="Afastar câmera"
        className="flex h-9 w-9 items-center justify-center rounded-md text-slate-200 transition-colors hover:bg-white/10 hover:text-white cursor-pointer shrink-0"
      >
        <ZoomOut className="h-4 w-4" />
      </button>

      <button
        type="button"
        onClick={onToggleAutoSpin}
        title={autoSpin ? 'Pausar rotação automática' : 'Girar veículo automaticamente'}
        aria-label={autoSpin ? 'Pausar rotação' : 'Girar veículo'}
        className={`flex min-h-[36px] items-center gap-1 rounded-md px-2.5 py-1 text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer sm:text-xs ${
          autoSpin
            ? 'bg-white/12 text-amber-300 hover:bg-white/18'
            : 'text-slate-300 hover:bg-white/10 hover:text-white'
        }`}
      >
        {autoSpin ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
        {!compact && <span>{autoSpin ? 'Girando' : 'Girar'}</span>}
      </button>

      <button
        type="button"
        onClick={onToggleInspect}
        title={inspectMode ? 'Mostrar menu de opções' : 'Ocultar menu para ver veículo'}
        className={`flex min-h-[36px] items-center gap-1.5 rounded-md px-2.5 py-1 text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer sm:text-xs ${
          inspectMode
            ? 'bg-amber-500 text-slate-950 hover:bg-amber-400'
            : 'border border-white/15 bg-white/6 text-white hover:border-amber-400/60 hover:text-amber-300'
        }`}
      >
        {inspectMode ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
        <span>{inspectMode ? 'Menu' : compact ? 'Ver' : 'Ver Carro'}</span>
      </button>
    </div>
  );
}
