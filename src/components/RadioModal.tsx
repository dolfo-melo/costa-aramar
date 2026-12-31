import { useRef, useState, type DragEvent } from 'react';
import {
  Music,
  Pause,
  Play,
  Plus,
  Radio,
  Shuffle,
  SkipBack,
  SkipForward,
  Trash2,
  Upload,
  Volume2,
  X,
} from 'lucide-react';
import type { RadioState, RadioStationId } from '../game/radio';

interface RadioModalProps {
  state: RadioState;
  onClose: () => void;
  onSetStation: (station: RadioStationId) => void;
  onTogglePlay: () => void;
  onPrev: () => void;
  onNext: () => void;
  onSetVolume: (vol: number) => void;
  onSelectGenerated: (idx: number) => void;
  onSelectCustom: (idx: number) => void;
  onAddFiles: (files: FileList | File[]) => void;
  onRemoveCustom: (id: string) => void;
}

function formatMb(bytes: number): string {
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function RadioModal({
  state,
  onClose,
  onSetStation,
  onTogglePlay,
  onPrev,
  onNext,
  onSetVolume,
  onSelectGenerated,
  onSelectCustom,
  onAddFiles,
  onRemoveCustom,
}: RadioModalProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [dragOver, setDragOver] = useState(false);

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragOver(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      onAddFiles(e.dataTransfer.files);
    }
  };

  return (
    <div className="phone-modal-overlay fixed inset-0 z-30 flex items-center justify-center bg-black/75 p-2 pt-safe pb-safe sm:p-5">
      <div className="radio-panel flex max-h-[92dvh] w-full max-w-2xl flex-col overflow-hidden rounded-xl border border-white/15 bg-[#0a0d12] shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-white/10 px-4 py-3 sm:px-5 sm:py-4">
          <div className="flex min-w-0 items-center gap-2.5">
            <Radio className="h-5 w-5 shrink-0 text-amber-400" />
            <div className="min-w-0">
              <h2 className="font-display truncate text-base font-bold text-white sm:text-lg">
                Rádio Automotiva
              </h2>
              <p className="truncate text-xs text-slate-400">
                Trilha oficial em ordem aleatória e rádio própria com suas músicas
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            aria-label="Fechar rádio"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-white/15 text-slate-300 hover:border-amber-400/60 hover:text-white cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Station Switcher */}
        <div className="border-b border-white/10 px-4 py-3 sm:px-5">
          <div className="grid grid-cols-2 gap-1.5 rounded-lg bg-white/5 p-1">
            <button
              onClick={() => onSetStation('aramar-fm')}
              className={`min-h-[40px] rounded-md px-3 py-2 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap sm:text-sm ${
                state.station === 'aramar-fm'
                  ? 'bg-amber-500 text-slate-950 shadow-sm'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              Aramar FM ({state.generatedTracks.length})
            </button>
            <button
              onClick={() => onSetStation('custom')}
              className={`min-h-[40px] rounded-md px-3 py-2 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap sm:text-sm ${
                state.station === 'custom'
                  ? 'bg-amber-500 text-slate-950 shadow-sm'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              Minha Rádio ({state.customTracks.length})
            </button>
          </div>
        </div>

        {/* Now Playing & Transport Controls */}
        <div className="border-b border-white/10 bg-white/[0.025] px-4 py-3.5 sm:px-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0">
              <div className="text-[11px] font-medium text-amber-400">
                {state.station === 'aramar-fm' ? 'Aramar FM' : 'Minha Rádio'}
                <span className="mx-1.5 text-slate-500">·</span>
                <span>{state.isPlaying && !state.globalMuted ? 'Tocando' : state.globalMuted ? 'Som mutado' : 'Pausada'}</span>
              </div>
              <div className="font-display mt-0.5 truncate text-base font-bold text-white sm:text-lg">
                {state.currentTitle}
              </div>
              <div className="truncate text-xs text-slate-400">{state.currentSubtitle}</div>
            </div>

            <div className="flex shrink-0 items-center justify-between gap-3 sm:justify-end">
              <div className="flex items-center gap-1.5">
                <button
                  onClick={onPrev}
                  aria-label="Faixa anterior"
                  className="flex h-10 w-10 items-center justify-center rounded-lg border border-white/15 bg-white/5 text-slate-200 hover:border-amber-400/60 hover:text-white cursor-pointer"
                >
                  <SkipBack className="h-4 w-4" />
                </button>
                <button
                  onClick={onTogglePlay}
                  aria-label={state.isPlaying ? 'Pausar' : 'Tocar'}
                  className="flex h-10 w-11 items-center justify-center rounded-lg bg-amber-500 text-slate-950 hover:bg-amber-400 cursor-pointer"
                >
                  {state.isPlaying ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
                </button>
                <button
                  onClick={onNext}
                  aria-label="Próxima faixa"
                  className="flex h-10 w-10 items-center justify-center rounded-lg border border-white/15 bg-white/5 text-slate-200 hover:border-amber-400/60 hover:text-white cursor-pointer"
                >
                  <SkipForward className="h-4 w-4" />
                </button>
              </div>

              <div className="flex items-center gap-2">
                <Volume2 className="h-4 w-4 text-slate-400" />
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={Math.round(state.volume * 100)}
                  onChange={(e) => onSetVolume(Number(e.target.value) / 100)}
                  aria-label="Volume da rádio"
                  className="h-1.5 w-20 accent-amber-500 cursor-pointer sm:w-24"
                />
                <span className="font-mono-nums w-8 text-right text-xs text-slate-300">
                  {Math.round(state.volume * 100)}%
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Station Playlist Content */}
        <div className="custom-scroll flex-1 overflow-y-auto p-4 sm:p-5">
          {state.station === 'aramar-fm' ? (
            <div className="space-y-2">
              <div className="mb-2 flex items-center justify-between text-xs text-slate-400">
                <span className="flex items-center gap-1.5">
                  <Shuffle className="h-3.5 w-3.5 text-amber-400" />
                  Reprodução aleatória sem repetição
                </span>
                <span className="font-mono-nums">{state.generatedTracks.length} faixas</span>
              </div>
              {state.generatedTracks.map((track, idx) => {
                const active = state.currentTrackId === track.id;
                return (
                  <button
                    key={track.id}
                    onClick={() => onSelectGenerated(idx)}
                    className={`flex w-full items-center justify-between gap-3 rounded-lg border px-3.5 py-3 text-left transition-colors cursor-pointer ${
                      active
                        ? 'border-amber-500/60 bg-amber-500/12 text-white'
                        : 'border-white/10 bg-white/[0.025] text-slate-200 hover:border-white/25 hover:bg-white/[0.05]'
                    }`}
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <span className="font-mono-nums w-5 shrink-0 text-xs font-semibold text-amber-400">
                        {String(idx + 1).padStart(2, '0')}
                      </span>
                      <div className="min-w-0">
                        <div className="truncate text-sm font-semibold text-white">{track.title}</div>
                        <div className="truncate text-xs text-slate-400">{track.genre}</div>
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-3">
                      {active && state.isPlaying ? (
                        <Pause className="h-4 w-4 text-amber-400" />
                      ) : (
                        <Play className="h-4 w-4 text-slate-400" />
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="space-y-4">
              {/* Upload / Drop Zone */}
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragOver(true);
                }}
                onDragLeave={() => setDragOver(false)}
                onDrop={handleDrop}
                className={`flex flex-col items-center justify-center gap-2.5 rounded-lg border border-dashed p-5 text-center transition-colors ${
                  dragOver
                    ? 'border-amber-400 bg-amber-500/10'
                    : 'border-white/20 bg-white/[0.02]'
                }`}
              >
                <Upload className="h-6 w-6 text-amber-400" />
                <div>
                  <div className="text-sm font-semibold text-white">
                    Adicione suas músicas à Minha Rádio
                  </div>
                  <div className="mt-0.5 text-xs text-slate-400">
                    Arraste arquivos MP3, WAV, OGG ou M4A aqui — ficam salvos no seu navegador
                  </div>
                </div>
                <input
                  ref={fileInputRef}
                  type="file"
                  multiple
                  accept="audio/*,.mp3,.wav,.ogg,.m4a,.flac,.aac,.webm"
                  onChange={(e) => {
                    if (e.target.files && e.target.files.length > 0) {
                      onAddFiles(e.target.files);
                      e.target.value = '';
                    }
                  }}
                  className="hidden"
                />
                <button
                  onClick={() => fileInputRef.current?.click()}
                  className="flex min-h-[40px] items-center gap-2 rounded-lg bg-amber-500 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-amber-400 cursor-pointer whitespace-nowrap"
                >
                  <Plus className="h-4 w-4" />
                  Escolher Arquivos de Áudio
                </button>
                {state.customError && (
                  <div className="text-xs font-medium text-red-400">{state.customError}</div>
                )}
              </div>

              {/* Saved User Tracks */}
              {state.customTracks.length === 0 ? (
                <div className="rounded-lg border border-white/10 bg-white/[0.02] px-4 py-6 text-center text-xs text-slate-400">
                  Nenhuma música adicionada ainda. Envie suas faixas favoritas acima para ouvir dirigindo por Costa de Aramar.
                </div>
              ) : (
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs text-slate-400">
                    <span>Sua lista salva</span>
                    <span className="font-mono-nums">{state.customTracks.length} faixas</span>
                  </div>
                  {state.customTracks.map((track, idx) => {
                    const active = state.currentTrackId === track.id;
                    return (
                      <div
                        key={track.id}
                        className={`flex items-center justify-between gap-2 rounded-lg border px-3 py-2.5 transition-colors ${
                          active
                            ? 'border-amber-500/60 bg-amber-500/12 text-white'
                            : 'border-white/10 bg-white/[0.025] text-slate-200 hover:border-white/25'
                        }`}
                      >
                        <button
                          onClick={() => onSelectCustom(idx)}
                          className="flex min-w-0 flex-1 items-center gap-3 text-left cursor-pointer"
                        >
                          <Music className={`h-4 w-4 shrink-0 ${active ? 'text-amber-400' : 'text-slate-400'}`} />
                          <div className="min-w-0">
                            <div className="truncate text-sm font-semibold text-white">{track.name}</div>
                            <div className="font-mono-nums text-xs text-slate-400">{formatMb(track.size)}</div>
                          </div>
                        </button>
                        <button
                          onClick={() => onRemoveCustom(track.id)}
                          aria-label={`Remover ${track.name}`}
                          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-slate-400 hover:bg-red-500/15 hover:text-red-400 cursor-pointer"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
