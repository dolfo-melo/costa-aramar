import { useEffect, useState, type ReactNode } from 'react';
import { Capacitor } from '@capacitor/core';
import { readTextureQuality, writeTextureQuality, type TextureQuality } from '../game/textureQuality';
import {
  Car,
  CloudFog,
  Flag,
  Gamepad2,
  Home,
  Images,
  Map as MapIcon,
  Maximize,
  Minimize,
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
  const [tab, setTab] = useState<'game' | 'places' | 'settings'>('game');
  const [textureQuality, setTextureQuality] = useState(readTextureQuality);
  const [textureMessage, setTextureMessage] = useState('');
  const [fullscreen, setFullscreen] = useState(() => Boolean(document.fullscreenElement));
  const [fullscreenMessage, setFullscreenMessage] = useState('');
  useEffect(() => {
    const sync = () => setFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', sync);
    return () => document.removeEventListener('fullscreenchange', sync);
  }, []);
  const changeQuality = (quality: TextureQuality) => {
    if (writeTextureQuality(quality)) {
      setTextureQuality(quality);
      setTextureMessage('Aplicada na próxima abertura do jogo.');
    } else setTextureMessage('Não foi possível salvar esta preferência.');
  };
  const toggleFullscreen = async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
      setFullscreenMessage('');
    } catch { setFullscreenMessage('Tela cheia indisponível neste navegador.'); }
  };
  const timeLabel = timeOfDay === 'sunset' ? 'Entardecer' : timeOfDay === 'day' ? 'Dia' : 'Noite';
  const fogLabel = fogLevel === 'dense' ? 'Densa' : fogLevel === 'light' ? 'Leve' : 'Média';

  const option = (label: string, icon: ReactNode, action?: () => void, detail?: string, pressed?: boolean) => (
    <button type="button" onClick={action} disabled={!action} aria-pressed={pressed}
      className={`flex min-h-[48px] min-w-0 items-center gap-2 rounded-lg border px-3 py-2 text-left text-xs font-semibold text-white ${pressed ? 'border-amber-400/60 bg-amber-500/15' : 'border-white/15 bg-white/5 hover:bg-white/10'} disabled:opacity-50`}>
      <span className="shrink-0 text-amber-300">{icon}</span>
      <span className="min-w-0 flex-1">
        <span className="block">{label}</span>
        {detail && <span className="mt-0.5 block text-[10px] font-normal text-slate-400">{detail}</span>}
      </span>
    </button>
  );

  return (
    <div className="map-modal-overlay fixed inset-0 z-30 flex items-center justify-center bg-black/78">
      <div className="pause-tab-panel flex max-h-full w-full max-w-2xl min-h-0 flex-col gap-2 overflow-hidden rounded-xl border border-white/15 bg-[#090d16] p-3 shadow-2xl sm:p-4">
        <header className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-2">
          <div className="min-w-0">
            <div className="truncate text-[11px] font-semibold text-amber-400">{race ? `${race.type} · ${race.eventName} (${race.position}º/${race.totalRacers})` : `Modo Livre · ${currentCity}`}</div>
            <h2 className="font-display text-xl font-bold italic text-white sm:text-2xl">Jogo Pausado</h2>
          </div>
          <nav aria-label="Menu de pausa" className="flex items-center gap-1">
            {([{id:'game',label:'Jogo'},{id:'places',label:'Locais'},{id:'settings',label:'Ajustes'}] as const).map(item => (
              <button type="button" key={item.id} aria-pressed={tab === item.id} onClick={() => setTab(item.id)}
                className={`min-h-[40px] rounded-lg px-3 text-xs font-bold ${tab === item.id ? 'bg-amber-500 text-slate-950' : 'bg-white/6 text-slate-300'}`}>
                {item.label}
              </button>
            ))}
          </nav>
        </header>
        <div className="custom-scroll min-h-0 flex-1 overflow-y-auto">
          {tab === 'game' && (
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {race && option('Reiniciar corrida', <RotateCcw size={17} />, onRestartRace)}
              {race && option('Abandonar corrida', <Flag size={17} />, onExitRace)}
              {option('Mapa e eventos', <MapIcon size={17} />, onOpenMap)}
              {option('Rádio', <RadioIcon size={17} />, onOpenRadio)}
              {option('Menu principal', <Home size={17} />, onBackToMainMenu)}
            </div>
          )}
          {tab === 'places' && (
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {option('Garagem', <Wrench size={17} />, onOpenGarage)}
              {option('Concessionária', <Car size={17} />, onOpenDealership)}
              {option('Mapa e eventos', <MapIcon size={17} />, onOpenMap)}
              {onOpenGallery && option('Galeria de panoramas', <Images size={17} />, onOpenGallery)}
            </div>
          )}
          {tab === 'settings' && (
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {option('Horário', timeOfDay === 'day' ? <Sun size={17} /> : timeOfDay === 'sunset' ? <Sunset size={17} /> : <Moon size={17} />, onCycleTime, timeLabel)}
              {option('Neblina', <CloudFog size={17} />, onCycleFog, fogLabel)}
              {option('Clima dinâmico', <RotateCcw size={17} />, onToggleDynamicWeather, dynamicWeather ? 'Automático' : 'Fixo', dynamicWeather)}
              {option('Som do jogo', audioOn ? <Volume2 size={17} /> : <VolumeX size={17} />, onToggleAudio, audioOn ? 'Ligado' : 'Mudo', audioOn)}
              {option('Controles de toque', <Gamepad2 size={17} />, onToggleTouch, showTouchHud ? 'Ligado' : 'Teclado', showTouchHud)}
              {option('Modelos GLB', <Car size={17} />, onToggleExperimentalVehicleModels, experimentalVehicleModels ? 'Ativos · Brisa e Cheva' : 'Desativados', experimentalVehicleModels)}
              {!Capacitor.isNativePlatform() && document.fullscreenEnabled &&
                option(fullscreen ? 'Sair da tela cheia' : 'Tela cheia', fullscreen ? <Minimize size={17} /> : <Maximize size={17} />, toggleFullscreen, fullscreenMessage || 'Ocultar barras no navegador', fullscreen)}
              <fieldset className="col-span-full min-w-0 rounded-lg border border-white/15 bg-white/5 p-2">
                <legend className="px-1 text-xs font-semibold text-white">Texturas do mapa</legend>
                <div className="grid grid-cols-3 gap-1">
                  {([{value:'auto',label:'Auto'},{value:'512',label:'512 px'},{value:'256',label:'256 px'}] as const).map(item => (
                    <button key={item.value} type="button" aria-pressed={textureQuality === item.value}
                      onClick={() => changeQuality(item.value)}
                      className={`min-h-[40px] rounded-md text-xs font-semibold ${textureQuality === item.value ? 'bg-amber-500 text-slate-950' : 'bg-white/10 text-slate-200'}`}>
                      {item.label}
                    </button>
                  ))}
                </div>
                <p role="status" className="mt-1 text-[10px] text-slate-400">{textureMessage || '512 px recomendado; 256 px se houver travamentos. Requer nova abertura.'}</p>
              </fieldset>
            </div>
          )}
        </div>
        <button onClick={onResume} className="font-display flex min-h-[44px] shrink-0 items-center justify-center gap-2 rounded-lg bg-amber-500 px-4 text-sm font-bold text-slate-950">
          <Play className="h-4 w-4 fill-slate-950" /> Continuar
        </button>
      </div>
    </div>
  );
}
