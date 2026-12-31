import { useEffect, useRef } from 'react';
import { remainingLoadingMs } from '../game/loadingTiming';

interface SplashScreenProps {
  ready: boolean;
  onComplete: () => void;
}

/** Show for at least four seconds, and never reveal an unready engine. */
export function SplashScreen({ ready, onComplete }: SplashScreenProps) {
  const startedAt = useRef(performance.now());
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;
  useEffect(() => {
    if (!ready) return;
    const timer = window.setTimeout(() => onCompleteRef.current(), remainingLoadingMs(performance.now() - startedAt.current));
    return () => window.clearTimeout(timer);
  }, [ready]);

  return (
    <div className="brand-splash fixed inset-0 z-50" role="status" aria-live="polite">
      <div className="brand-splash-content">
        <div className="brand-splash-kicker">Costa de Aramar</div>
        <h1 className="font-display">Mancos e<br />Furiosos</h1>
        <div className="brand-splash-progress" aria-hidden="true"><span /></div>
        <p>{ready ? 'Bem-vindo à Costa de Aramar' : 'Preparando o mundo'}</p>
      </div>
    </div>
  );
}
