import { Flag } from 'lucide-react';
import type { RallyPaceNote } from '../game/engine';

interface RallyPaceNoteHudProps {
  note: RallyPaceNote;
  compact?: boolean;
}

function TurnArrowSvg({
  direction,
  severity,
  className,
}: {
  direction: RallyPaceNote['direction'];
  severity: RallyPaceNote['severity'];
  className?: string;
}) {
  if (direction === 'finish') {
    return <Flag className={className} />;
  }
  if (direction === 'straight') {
    return (
      <svg viewBox="0 0 36 36" className={className} fill="none" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round">
        <path d="M18 30V7" />
        <path d="M11 14l7-7 7 7" />
      </svg>
    );
  }

  const mirror = direction === 'right' ? 'scale(-1, 1)' : undefined;
  // Path drawn for LEFT turn, mirrored horizontally for RIGHT
  let d = 'M22 30V18L11 8';
  let head = 'M11 16V8h8';
  if (severity === 5) {
    d = 'M21 30V18L13 8';
    head = 'M12 15l1-7 7 1';
  } else if (severity === 4) {
    d = 'M23 30V18c0-4-2-6-6-8L10 8';
    head = 'M15 4l-6 4 4 6';
  } else if (severity === 3) {
    d = 'M24 30V17c0-3-2-5-5-5H9';
    head = 'M14 7l-5 5 5 5';
  } else if (severity === 2) {
    d = 'M24 30V15c0-4-3-6-7-6l-8 5';
    head = 'M10 8l-2 7 7 1';
  } else if (severity === 1) {
    // Tight hairpin U-turn
    d = 'M25 30V13c0-5-4-7-8-7s-7 3-7 8v10';
    head = 'M6 19l4 6 5-5';
  }

  return (
    <svg viewBox="0 0 36 36" className={className} fill="none" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round">
      <g transform={mirror ? 'translate(36, 0) scale(-1, 1)' : undefined}>
        <path d={d} />
        <path d={head} />
      </g>
    </svg>
  );
}

export function RallyPaceNoteHud({ note, compact = false }: RallyPaceNoteHudProps) {
  const accentTone =
    note.direction === 'finish'
      ? 'border-emerald-400/70 text-emerald-300'
      : note.severity <= 2
      ? 'border-red-500/75 text-red-300'
      : note.severity <= 4
      ? 'border-orange-400/75 text-amber-300'
      : 'border-sky-400/60 text-sky-300';

  const arrowBoxBg =
    note.direction === 'finish'
      ? 'bg-emerald-500 text-slate-950'
      : note.severity <= 2
      ? 'bg-red-500 text-white'
      : note.severity <= 4
      ? 'bg-orange-500 text-slate-950'
      : 'bg-sky-400 text-slate-950';

  return (
    <div
      className={`pointer-events-none flex items-center rounded-lg border bg-[#0a0d12]/90 shadow-xl backdrop-blur-sm ${
        compact ? 'gap-1.5 px-2 py-1' : 'gap-2.5 px-2.5 py-1.5 sm:gap-3 sm:px-3.5 sm:py-2'
      } ${accentTone}`}
    >
      <div
        className={`flex shrink-0 items-center justify-center rounded-md ${
          compact ? 'h-7 w-7' : 'h-9 w-9 sm:h-10 sm:w-10'
        } ${arrowBoxBg}`}
      >
        <TurnArrowSvg
          direction={note.direction}
          severity={note.severity}
          className={compact ? 'h-5 w-5' : 'h-6 w-6'}
        />
      </div>

      <div className="min-w-0 text-left">
        <div className={`flex items-center gap-1 font-semibold text-slate-300 ${compact ? 'text-[9px]' : 'text-[10px]'}`}>
          <span className="text-orange-400">Rallye</span>
          {!compact && (
            <>
              <span aria-hidden="true" className="text-slate-500">·</span>
              <span className="truncate">{note.surfaceLabel}</span>
            </>
          )}
          {note.direction !== 'straight' && note.direction !== 'finish' && (
            <>
              <span aria-hidden="true" className="text-slate-500">·</span>
              <span className="font-mono-nums font-bold text-white">G{note.severity}</span>
            </>
          )}
        </div>
        <div className={`font-display truncate font-bold text-white leading-tight ${compact ? 'text-[11px]' : 'text-xs sm:text-sm'}`}>
          {note.callText}
        </div>
        {note.nextCallText && !compact && (
          <div className="truncate text-[10px] text-slate-400">
            Depois: {note.nextCallText}
          </div>
        )}
      </div>

      <div className={`shrink-0 border-l border-white/12 text-right ${compact ? 'pl-1.5' : 'pl-2 sm:pl-2.5'}`}>
        <div className="text-[8px] text-slate-400 uppercase leading-none">Em</div>
        <div className={`font-display font-mono-nums font-bold text-white leading-tight ${compact ? 'text-xs' : 'text-sm sm:text-base'}`}>
          {note.distanceM}m
        </div>
      </div>
    </div>
  );
}
