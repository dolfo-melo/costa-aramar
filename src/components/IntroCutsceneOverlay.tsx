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
    <div className="intro-cinematic fixed inset-0 z-20 pointer-events-none">
      <header className="intro-cinematic-top pointer-events-auto">
        <div className="intro-cinematic-scene">
          <span title={chapter.tag}>{chapter.tag}</span>
          <span className="font-mono-nums">Cena {safeIdx + 1}/{INTRO_CUTSCENE_CHAPTERS.length}</span>
        </div>
        <div className="intro-cinematic-actions">
          <button type="button" onClick={() => (isLast ? onSkip() : onJumpScene(safeIdx + 1))}>
            <SkipForward aria-hidden="true" />
            <span>{isLast ? 'Finalizar' : 'Próxima'}</span>
          </button>
          <button type="button" onClick={onSkip}>
            <FastForward aria-hidden="true" />
            <span>Pular Intro</span>
          </button>
        </div>
      </header>

      {/* A dedicated track reserves space for the unobstructed 3D scene. */}
      <div className="intro-cinematic-view" aria-hidden="true" />

      <footer className="intro-cinematic-bottom pointer-events-auto">
        <div className="intro-cinematic-copy">
          <div className="intro-cinematic-heading">
            <div title={chapter.subtitle}>{chapter.subtitle}</div>
            <h2 className="font-display" title={chapter.title}>{chapter.title}</h2>
          </div>
          <p title={chapter.description}>{chapter.description}</p>
        </div>
        <nav className="intro-cinematic-timeline" aria-label="Cenas da introdução">
          {INTRO_CUTSCENE_CHAPTERS.map((ch, idx) => {
            const fill = idx < safeIdx ? 100 : idx === safeIdx ? Math.round(Math.max(0, Math.min(1, sceneProgress)) * 100) : 0;
            return (
              <button
                type="button"
                key={ch.id}
                onClick={() => onJumpScene(idx)}
                title={ch.title}
                aria-label={`Cena ${idx + 1}: ${ch.title}`}
                aria-current={idx === safeIdx ? 'step' : undefined}
              >
                <span className="intro-cinematic-track" aria-hidden="true">
                  <span style={{ width: `${fill}%` }} />
                </span>
              </button>
            );
          })}
        </nav>
      </footer>
    </div>
  );
}
