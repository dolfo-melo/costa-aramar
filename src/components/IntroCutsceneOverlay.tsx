import { FastForward, SkipForward } from 'lucide-react';
import { INTRO_CUTSCENE_CHAPTERS } from '../game/cutsceneData';

interface IntroCutsceneOverlayProps {
  sceneIdx: number;
  sceneProgress: number;
  onJumpScene: (idx: number) => void;
  onSkip: () => void;
}

export function IntroCutsceneOverlay({
  sceneIdx,
  sceneProgress,
  onJumpScene,
  onSkip,
}: IntroCutsceneOverlayProps) {
  const safeIdx = Math.max(0, Math.min(INTRO_CUTSCENE_CHAPTERS.length - 1, sceneIdx));
  const chapter = INTRO_CUTSCENE_CHAPTERS[safeIdx];
  const isLast = safeIdx >= INTRO_CUTSCENE_CHAPTERS.length - 1;

  return (
    <div className="intro-cinematic pointer-events-none fixed inset-0 z-20 flex flex-col justify-between">
      {/* Top Letterbox Bar */}
      <div className="intro-cinematic-top pointer-events-auto flex items-center justify-between gap-3 border-b border-white/10 bg-[#060912]/90 px-4 py-2.5 pt-safe sm:px-6 sm:py-3">
        <div className="flex min-w-0 items-center gap-2 text-xs text-slate-300">
          <span className="font-semibold text-amber-400 whitespace-nowrap">{chapter.tag}</span>
          <span aria-hidden="true" className="text-slate-600">·</span>
          <span className="font-mono-nums truncate text-slate-400">
            Cena {safeIdx + 1}/{INTRO_CUTSCENE_CHAPTERS.length}
          </span>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <button
            onClick={() => (isLast ? onSkip() : onJumpScene(safeIdx + 1))}
            className="flex min-h-[40px] items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:border-amber-400/50 hover:text-white cursor-pointer whitespace-nowrap"
          >
            <SkipForward className="h-3.5 w-3.5 text-amber-400" />
            <span>{isLast ? 'Finalizar' : 'Próxima'}</span>
          </button>
          <button
            onClick={onSkip}
            className="flex min-h-[40px] items-center gap-1.5 rounded-lg bg-amber-500 px-3.5 py-1.5 text-xs font-bold text-slate-950 hover:bg-amber-400 cursor-pointer whitespace-nowrap"
          >
            <FastForward className="h-3.5 w-3.5 fill-slate-950" />
            <span>Pular Intro</span>
          </button>
        </div>
      </div>

      {/* Center 3D Viewport stays completely unobstructed */}
      <div className="intro-cinematic-view min-h-0 flex-1" />

      {/* Bottom Letterbox Bar */}
      <div className="intro-cinematic-bottom pointer-events-auto border-t border-white/10 bg-[#060912]/92 px-4 py-3.5 pb-safe sm:px-6 sm:py-4">
        <div className="mx-auto max-w-5xl">
          <div className="intro-cinematic-copy flex flex-col justify-between gap-1 sm:flex-row sm:items-end sm:gap-4">
            <div className="min-w-0">
              <div className="text-[11px] font-semibold tracking-wide text-amber-400 sm:text-xs">
                {chapter.subtitle}
              </div>
              <h2 className="font-display mt-0.5 text-xl font-bold italic text-white sm:text-3xl">
                {chapter.title}
              </h2>
            </div>
            <p className="max-w-xl text-xs leading-relaxed text-slate-300 sm:text-right sm:text-sm">
              {chapter.description}
            </p>
          </div>

          {/* Interactive 7-Chapter Timeline */}
          <div className="intro-cinematic-timeline mt-3 grid grid-cols-7 gap-1.5">
            {INTRO_CUTSCENE_CHAPTERS.map((ch, idx) => {
              const fill =
                idx < safeIdx ? 100 : idx === safeIdx ? Math.round(sceneProgress * 100) : 0;
              const isCurrent = idx === safeIdx;
              return (
                <button
                  key={ch.id}
                  onClick={() => onJumpScene(idx)}
                  title={ch.title}
                  className="group py-1.5 text-left cursor-pointer"
                >
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/12">
                    <div
                      className={`h-full transition-[width] duration-75 ${
                        isCurrent ? 'bg-amber-400' : 'bg-amber-500/70'
                      }`}
                      style={{ width: `${fill}%` }}
                    />
                  </div>
                  <div
                    className={`mt-1 hidden truncate text-[10px] sm:block ${
                      isCurrent
                        ? 'font-semibold text-amber-300'
                        : 'text-slate-500 group-hover:text-slate-300'
                    }`}
                  >
                    {ch.title.split(' · ')[0]}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
