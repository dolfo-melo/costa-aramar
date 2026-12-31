import { useEffect, useRef, useState } from 'react';

interface ScreenLoadingOverlayProps {
  title: string;
  subtitle: string;
  tip?: string;
  durationMs?: number;
  onComplete: () => void;
}

export function ScreenLoadingOverlay({
  title,
  subtitle,
  tip = 'Dica: use o botão de pausa para ajustar o jogo ou reiniciar uma corrida.',
  durationMs = 2000,
  onComplete,
}: ScreenLoadingOverlayProps) {
  const [progress, setProgress] = useState(12);
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  useEffect(() => {
    const start = performance.now();
    let done = false;
    let rafId = 0;

    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / durationMs);
      const eased = 1 - Math.pow(1 - t, 2);
      setProgress(Math.round(12 + eased * 88));
      if (t < 1) {
        rafId = requestAnimationFrame(tick);
      } else if (!done) {
        done = true;
        onCompleteRef.current();
      }
    };
    rafId = requestAnimationFrame(tick);

    return () => cancelAnimationFrame(rafId);
  }, [durationMs]);

  return (
    <div className="screen-loading fixed inset-0 z-40 flex items-center justify-center bg-[#060912] p-5 pt-safe pb-safe text-white">
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 opacity-25"
        style={{
          backgroundImage:
            'repeating-linear-gradient(-24deg, rgba(245,158,11,0.08) 0px, rgba(245,158,11,0.08) 2px, transparent 2px, transparent 28px)',
        }}
      />

      <div className="screen-loading-card relative z-10 w-full max-w-lg rounded-xl border border-white/15 bg-[#090d16] p-6 shadow-2xl">
        <div className="text-[11px] font-semibold text-amber-400">{subtitle}</div>
        <h2 className="font-display mt-1 text-2xl font-bold italic text-white sm:text-3xl">{title}</h2>

        <div className="mt-5">
          <div className="mb-1.5 flex items-center justify-between text-xs text-slate-300">
            <span>Carregando...</span>
            <span className="font-mono-nums font-bold text-amber-400">{progress}%</span>
          </div>
          <div className="h-2 w-full overflow-hidden rounded-sm bg-white/10">
            <div
              className="h-full bg-gradient-to-r from-amber-500 via-yellow-400 to-sky-400 transition-[width] duration-75"
              style={{ width: `${progress}%` }}
            />
          </div>
        </div>

        <p className="mt-4 text-xs leading-relaxed text-slate-400">{tip}</p>
      </div>
    </div>
  );
}
