import {
  Car,
  CloudFog,
  Flag,
  Gamepad2,
  Home,
  Images,
  Map as MapIcon,
  Moon,
  Play,
  Radio as RadioIcon,
  RotateCcw,
  Sun,
  Sunset,
  Volume2,
  VolumeX,
  Wrench,
} from 'lucide-react';
import type { FogLevel, RaceHUDState, TimeOfDay } from '../game/engine';

interface PauseModalProps {
  currentCity: string;
  race: RaceHUDState | null;
  timeOfDay: TimeOfDay;
  fogLevel: FogLevel;
  dynamicWeather?: boolean;
  audioOn: boolean;
  showTouchHud: boolean;
  experimentalVehicleModels: boolean;
  onToggleExperimentalVehicleModels: () => void;
  onResume: () => void;
  onRestartRace: () => void;
  onExitRace: () => void;
  onOpenMap: () => void;
  onOpenGarage: () => void;
  onOpenDealership: () => void;
  onOpenRadio: () => void;
  onOpenGallery?: () => void;
  onCycleTime: () => void;
  onCycleFog: () => void;
  onToggleDynamicWeather?: () => void;
  onToggleAudio: () => void;
  onToggleTouch: () => void;
  onBackToMainMenu: () => void;
}

export function PauseModal({
  currentCity,
  race,
  timeOfDay,
  fogLevel,
  dynamicWeather = true,
  audioOn,
  showTouchHud,
  experimentalVehicleModels,
  onToggleExperimentalVehicleModels,
  onResume,
  onRestartRace,
  onExitRace,
  onOpenMap,
  onOpenGarage,
  onOpenDealership,
  onOpenRadio,
  onOpenGallery,
  onCycleTime,
  onCycleFog,
  onToggleDynamicWeather,
  onToggleAudio,
  onToggleTouch,
  onBackToMainMenu,
}: PauseModalProps) {
  const timeLabel = timeOfDay === 'sunset' ? 'Entardecer' : timeOfDay === 'day' ? 'Dia' : 'Noite';
  const fogLabel = fogLevel === 'dense' ? 'Densa' : fogLevel === 'light' ? 'Leve' : 'Média';

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/78 p-3 pt-safe pb-safe sm:p-4">
      <div className="custom-scroll max-h-[92dvh] w-full max-w-md overflow-y-auto rounded-xl border border-white/15 bg-[#090d16] p-5 shadow-2xl sm:p-6">
        {/* Header */}
        <div className="border-b border-white/10 pb-3">
          <div className="flex items-center gap-2 text-[11px] font-semibold text-amber-400">
            <span>{race ? race.type : 'Modo Livre'}</span>
            <span aria-hidden="true" className="text-slate-500">·</span>
            <span className="truncate text-slate-300">
              {race ? `${race.eventName} (${race.position}º/${race.totalRacers})` : currentCity}
            </span>
          </div>
          <h2 className="font-display mt-1 text-2xl font-bold italic text-white sm:text-3xl">
            Jogo Pausado
          </h2>
        </div>

        {/* Main Actions */}
        <div className="mt-4 space-y-2.5">
          <button
            onClick={onResume}
            className="font-display flex min-h-[46px] w-full items-center justify-center gap-2 rounded-lg bg-amber-500 px-4 py-2.5 text-base font-bold tracking-wide text-slate-950 hover:bg-amber-400 cursor-pointer whitespace-nowrap"
          >
            <Play className="h-4 w-4 fill-slate-950" />
            Continuar
          </button>

          {race && (
            <div className="grid grid-cols-2 gap-2">
              <button
                onClick={onRestartRace}
                className="flex min-h-[44px] items-center justify-center gap-2 rounded-lg border border-sky-400/50 bg-sky-500/15 px-3 py-2 text-xs font-bold text-sky-200 hover:bg-sky-500/25 cursor-pointer whitespace-nowrap"
              >
                <RotateCcw className="h-4 w-4 text-sky-300" />
                Reiniciar Corrida
              </button>
              <button
                onClick={onExitRace}
                className="flex min-h-[44px] items-center justify-center gap-2 rounded-lg border border-red-400/40 bg-red-500/12 px-3 py-2 text-xs font-semibold text-red-200 hover:bg-red-500/22 cursor-pointer whitespace-nowrap"
              >
                <Flag className="h-4 w-4 text-red-300" />
                Abandonar
              </button>
            </div>
          )}

          <div className="grid grid-cols-2 gap-2 pt-1">
            <button
              onClick={onOpenMap}
              className="flex min-h-[44px] items-center justify-center gap-2 rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-xs font-semibold text-white hover:border-amber-400/50 hover:bg-white/10 cursor-pointer whitespace-nowrap"
            >
              <MapIcon className="h-4 w-4 text-emerald-400" />
              Mapa &amp; Eventos
            </button>
            <button
              onClick={onOpenGarage}
              className="flex min-h-[44px] items-center justify-center gap-2 rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-xs font-semibold text-white hover:border-amber-400/50 hover:bg-white/10 cursor-pointer whitespace-nowrap"
            >
              <Wrench className="h-4 w-4 text-amber-400" />
              Garagem
            </button>
            <button
              onClick={onOpenDealership}
              className="flex min-h-[44px] items-center justify-center gap-2 rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-xs font-semibold text-white hover:border-amber-400/50 hover:bg-white/10 cursor-pointer whitespace-nowrap"
            >
              <Car className="h-4 w-4 text-sky-400" />
              Concessionária
            </button>
            <button
              onClick={onOpenRadio}
              className="flex min-h-[44px] items-center justify-center gap-2 rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-xs font-semibold text-white hover:border-amber-400/50 hover:bg-white/10 cursor-pointer whitespace-nowrap"
            >
              <RadioIcon className="h-4 w-4 text-amber-400" />
              Rádio
            </button>
          </div>
          {onOpenGallery && (
            <button
              onClick={onOpenGallery}
              className="flex min-h-[42px] w-full items-center justify-center gap-2 rounded-lg border border-amber-400/40 bg-amber-500/12 px-3 py-2 text-xs font-semibold text-amber-200 hover:border-amber-400/70 hover:bg-amber-500/20 cursor-pointer whitespace-nowrap"
            >
              <Images className="h-4 w-4 text-amber-300" />
              Galeria de Panoramas (Download)
            </button>
          )}
        </div>

        {/* Compact Quick Options */}
        <div className="mt-4 border-t border-white/10 pt-3.5">
          <div className="mb-2 text-[11px] font-semibold text-slate-400">Ajustes Rápidos</div>
          <div className="grid grid-cols-5 gap-1.5">
            <button
              onClick={onCycleTime}
              title="Alternar horário"
              className="flex min-h-[42px] flex-col items-center justify-center gap-0.5 rounded-lg border border-white/12 bg-white/4 px-1 py-1.5 text-[10px] font-medium text-slate-200 hover:border-amber-400/50 cursor-pointer"
            >
              {timeOfDay === 'sunset' ? (
                <Sunset className="h-3.5 w-3.5 text-amber-400" />
              ) : timeOfDay === 'day' ? (
                <Sun className="h-3.5 w-3.5 text-yellow-300" />
              ) : (
                <Moon className="h-3.5 w-3.5 text-sky-300" />
              )}
              <span className="truncate">{timeLabel}</span>
            </button>

            <button
              onClick={onCycleFog}
              title="Alternar neblina"
              className="flex min-h-[42px] flex-col items-center justify-center gap-0.5 rounded-lg border border-white/12 bg-white/4 px-1 py-1.5 text-[10px] font-medium text-slate-200 hover:border-amber-400/50 cursor-pointer"
            >
              <CloudFog className="h-3.5 w-3.5 text-sky-300" />
              <span className="truncate">{fogLabel}</span>
            </button>

            <button
              onClick={onToggleDynamicWeather}
              title="Ciclo dinâmico de dia, noite e neblina (6 min)"
              className={`flex min-h-[42px] flex-col items-center justify-center gap-0.5 rounded-lg border px-1 py-1.5 text-[10px] font-medium cursor-pointer ${
                dynamicWeather
                  ? 'border-amber-400/50 bg-amber-500/15 text-amber-200'
                  : 'border-white/12 bg-white/4 text-slate-400 hover:border-white/25'
              }`}
            >
              <RotateCcw className={`h-3.5 w-3.5 ${dynamicWeather ? 'text-amber-300' : 'text-slate-400'}`} />
              <span className="truncate">{dynamicWeather ? 'Clima Auto' : 'Fixo'}</span>
            </button>

            <button
              onClick={onToggleAudio}
              title="Som do jogo"
              className="flex min-h-[42px] flex-col items-center justify-center gap-0.5 rounded-lg border border-white/12 bg-white/4 px-1 py-1.5 text-[10px] font-medium text-slate-200 hover:border-amber-400/50 cursor-pointer"
            >
              {audioOn ? (
                <Volume2 className="h-3.5 w-3.5 text-emerald-400" />
              ) : (
                <VolumeX className="h-3.5 w-3.5 text-slate-400" />
              )}
              <span>{audioOn ? 'Som On' : 'Mudo'}</span>
            </button>

            <button
              onClick={onToggleTouch}
              title="Comandos na tela"
              className="flex min-h-[42px] flex-col items-center justify-center gap-0.5 rounded-lg border border-white/12 bg-white/4 px-1 py-1.5 text-[10px] font-medium text-slate-200 hover:border-amber-400/50 cursor-pointer"
            >
              <Gamepad2 className={`h-3.5 w-3.5 ${showTouchHud ? 'text-amber-400' : 'text-slate-400'}`} />
              <span>{showTouchHud ? 'Toque On' : 'Teclado'}</span>
            </button>
          </div>
        </div>

        <button
          type="button"
          aria-pressed={experimentalVehicleModels}
          onClick={onToggleExperimentalVehicleModels}
          className={`mt-3 flex min-h-[46px] w-full items-center justify-between gap-3 rounded-lg border px-3 py-2 text-left ${experimentalVehicleModels ? 'border-sky-400/60 bg-sky-500/15 text-sky-200' : 'border-white/12 bg-white/5 text-slate-300'}`}
        >
          <span>
            <span className="block text-xs font-semibold">Modelos GLB (experimental)</span>
            <span className="block text-[10px] text-slate-400">Brisa e Cheva SR · visual original dos arquivos</span>
          </span>
          <span className="text-xs font-bold">{experimentalVehicleModels ? 'Ativo' : 'Desativado'}</span>
        </button>

        {/* Exit to Main Menu */}
        <div className="mt-4 flex items-center justify-between gap-3 border-t border-white/10 pt-3.5">
          <button
            onClick={onBackToMainMenu}
            className="flex min-h-[42px] items-center gap-2 rounded-lg border border-white/15 px-3.5 py-2 text-xs font-semibold text-slate-200 hover:border-white/30 hover:text-white cursor-pointer whitespace-nowrap"
          >
            <Home className="h-3.5 w-3.5 text-slate-300" />
            Menu Principal
          </button>
          <span className="text-[11px] text-slate-400">Esc ou P para retomar</span>
        </div>
      </div>
    </div>
  );
}
