import { useCallback, useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { ChevronLeft, ChevronRight, ChevronUp, Flame, Octagon } from 'lucide-react';
import { RearViewButton } from './RearViewButton';

export type TouchActionKey = 'throttle' | 'brake' | 'drift' | 'nitro';

interface TouchControlsProps {
  isPortrait: boolean;
  isTablet: boolean;
  speedKmh: number;
  gear: number;
  rpmNorm: number;
  nitro: number;
  playerHealth?: number;
  isBoosting: boolean;
  isDrifting: boolean;
  touchActive: Record<TouchActionKey, boolean>;
  onTouchAction: (key: TouchActionKey, active: boolean) => void;
  onSteerAxisChange: (axis: number | null) => void;
  rearViewActive: boolean;
  onRearViewChange: (active: boolean) => void;
}

/**
 * Ergonomic multi-touch mobile cockpit:
 * - Separate, well-spaced ESQ / DIR steering buttons (smooth slide-between + multi-touch safe)
 * - DRIFT placed comfortably on the left flank, NOS on the right flank (no cramped 4-button cluster!)
 * - Large, physically separated FREIO / RÉ and ACEL pedals
 * - Works reliably in BOTH Portrait (vertical) and Landscape (horizontal) on phones & tablets / Capacitor WebView
 */
export function TouchControls({
  isPortrait,
  isTablet,
  speedKmh,
  gear,
  rpmNorm,
  nitro,
  playerHealth = 100,
  isBoosting,
  isDrifting,
  touchActive,
  onTouchAction,
  onSteerAxisChange,
  rearViewActive,
  onRearViewChange,
}: TouchControlsProps) {
  // Each finger owns one action. Pointer capture and a window safety net cover slides and cancellations.
  const steerPointersRef = useRef<Map<number, 'left' | 'right'>>(new Map());
  const actionPointersRef = useRef<Record<TouchActionKey, Set<number>>>({
    throttle: new Set(),
    brake: new Set(),
    drift: new Set(),
    nitro: new Set(),
  });
  const steerZoneRef = useRef<HTMLDivElement | null>(null);
  const [steerUi, setSteerUi] = useState(0); // +1 = Left, -1 = Right, 0 = Center

  const syncSteerAxis = useCallback(() => {
    let hasLeft = false;
    let hasRight = false;
    steerPointersRef.current.forEach((dir) => {
      if (dir === 'left') hasLeft = true;
      else hasRight = true;
    });
    if (hasLeft && !hasRight) {
      setSteerUi(1);
      onSteerAxisChange(1);
    } else if (hasRight && !hasLeft) {
      setSteerUi(-1);
      onSteerAxisChange(-1);
    } else if (hasLeft && hasRight) {
      // Most recent touch wins when opposing directions are pressed briefly
      const entries = Array.from(steerPointersRef.current.values());
      const last = entries[entries.length - 1];
      const axis = last === 'left' ? 1 : -1;
      setSteerUi(axis);
      onSteerAxisChange(axis);
    } else {
      setSteerUi(0);
      onSteerAxisChange(null);
    }
  }, [onSteerAxisChange]);

  const releaseAll = useCallback(() => {
    steerPointersRef.current.clear();
    setSteerUi(0);
    onSteerAxisChange(null);
    (Object.keys(actionPointersRef.current) as TouchActionKey[]).forEach((k) => {
      if (actionPointersRef.current[k].size > 0) {
        actionPointersRef.current[k].clear();
        onTouchAction(k, false);
      }
    });
  }, [onSteerAxisChange, onTouchAction]);

  // Clean up stuck inputs on app backgrounding, orientation switch, or lost focus
  useEffect(() => {
    const onVisibility = () => {
      if (document.hidden) releaseAll();
    };
    window.addEventListener('blur', releaseAll);
    window.addEventListener('orientationchange', releaseAll);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('blur', releaseAll);
      window.removeEventListener('orientationchange', releaseAll);
      document.removeEventListener('visibilitychange', onVisibility);
      releaseAll();
    };
  }, [releaseAll]);

  // Classify a steering pointer by screen X inside the steering cluster (enables effortless thumb slide ESQ <-> DIR)
  const dirFromClientX = useCallback((clientX: number): 'left' | 'right' => {
    const el = steerZoneRef.current;
    if (!el) return 'left';
    const rect = el.getBoundingClientRect();
    const mid = rect.left + rect.width * 0.5;
    return clientX < mid ? 'left' : 'right';
  }, []);

  const handleSteerDown = (dir: 'left' | 'right') => (e: ReactPointerEvent<HTMLButtonElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* window safety net */ }
    steerPointersRef.current.set(e.pointerId, dir);
    syncSteerAxis();
  };

  const handleSteerZoneMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!steerPointersRef.current.has(e.pointerId)) return;
    e.preventDefault();
    const nextDir = dirFromClientX(e.clientX);
    if (steerPointersRef.current.get(e.pointerId) !== nextDir) {
      steerPointersRef.current.set(e.pointerId, nextDir);
      syncSteerAxis();
    }
  };

  const handleSteerPointerEnd = (e: ReactPointerEvent<HTMLElement>) => {
    if (!steerPointersRef.current.has(e.pointerId)) return;
    e.preventDefault();
    steerPointersRef.current.delete(e.pointerId);
    syncSteerAxis();
  };

  const releaseActionPointer = useCallback((pointerId: number) => {
    (Object.keys(actionPointersRef.current) as TouchActionKey[]).forEach((key) => {
      const set = actionPointersRef.current[key];
      if (set.delete(pointerId) && set.size === 0) onTouchAction(key, false);
    });
  }, [onTouchAction]);

  const assignActionPointer = useCallback((key: TouchActionKey, pointerId: number) => {
    if (actionPointersRef.current[key].has(pointerId)) return;
    releaseActionPointer(pointerId);
    const set = actionPointersRef.current[key];
    const wasEmpty = set.size === 0;
    set.add(pointerId);
    if (wasEmpty) onTouchAction(key, true);
  }, [onTouchAction, releaseActionPointer]);

  // Global capture-phase safety net: works even outside the original button.
  // A thumb may slide directly between the three right-hand pedals while the
  // other fingers continue steering/accelerating independently.
  useEffect(() => {
    const onWindowPointerEnd = (e: PointerEvent) => {
      if (steerPointersRef.current.delete(e.pointerId)) syncSteerAxis();
      releaseActionPointer(e.pointerId);
    };
    const onWindowPointerMove = (e: PointerEvent) => {
      if (isPortrait) return;
      const keys = ['throttle', 'brake', 'drift'] as const;
      if (!keys.some((key) => actionPointersRef.current[key].has(e.pointerId))) return;
      const element = document.elementFromPoint(e.clientX, e.clientY)?.closest('[data-touch-action]');
      const next = element?.getAttribute('data-touch-action');
      if (next === 'throttle' || next === 'brake' || next === 'drift') {
        assignActionPointer(next, e.pointerId);
      }
    };
    window.addEventListener('pointerup', onWindowPointerEnd, true);
    window.addEventListener('pointercancel', onWindowPointerEnd, true);
    window.addEventListener('pointermove', onWindowPointerMove, true);
    return () => {
      window.removeEventListener('pointerup', onWindowPointerEnd, true);
      window.removeEventListener('pointercancel', onWindowPointerEnd, true);
      window.removeEventListener('pointermove', onWindowPointerMove, true);
    };
  }, [assignActionPointer, isPortrait, releaseActionPointer, syncSteerAxis]);

  const bindPedal = (key: TouchActionKey) => ({
    'data-touch-action': key,
    onPointerDown: (e: ReactPointerEvent<HTMLButtonElement>) => {
      e.preventDefault();
      e.stopPropagation();
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* window safety net */ }
      assignActionPointer(key, e.pointerId);
    },
    onPointerUp: (e: ReactPointerEvent<HTMLButtonElement>) => {
      e.preventDefault();
      releaseActionPointer(e.pointerId);
    },
    onPointerCancel: (e: ReactPointerEvent<HTMLButtonElement>) => releaseActionPointer(e.pointerId),
    onLostPointerCapture: (e: ReactPointerEvent<HTMLButtonElement>) => releaseActionPointer(e.pointerId),
    onContextMenu: (e: React.MouseEvent<HTMLButtonElement>) => e.preventDefault(),
  });

  const leftActive = steerUi > 0.08;
  const rightActive = steerUi < -0.08;

  // Generous thumb targets on tablets; compact & unobstructed on phones (portrait & landscape)
  const steerBtnClass = isPortrait
    ? isTablet
      ? 'h-[86px] w-[104px]'
      : 'h-[62px] w-[58px] min-[390px]:h-[66px] min-[390px]:w-[66px]'
    : isTablet
    ? 'h-[84px] w-[96px]'
    : 'h-[clamp(58px,18dvh,78px)] w-[clamp(58px,11vw,86px)]';

  const accelBtnClass = isPortrait
    ? isTablet
      ? 'h-[92px] w-[106px]'
      : 'h-[68px] w-[64px] min-[390px]:h-[72px] min-[390px]:w-[70px]'
    : isTablet
    ? 'h-[88px] w-[104px]'
    : 'h-[clamp(70px,23dvh,100px)] w-[clamp(76px,14vw,108px)]';

  const brakeBtnClass = isPortrait
    ? isTablet
      ? 'h-[78px] w-[90px]'
      : 'h-[58px] w-[56px] min-[390px]:h-[62px] min-[390px]:w-[62px]'
    : isTablet
    ? 'h-[76px] w-[90px]'
    : 'h-[clamp(62px,20dvh,88px)] w-[clamp(68px,12vw,92px)]';

  const sideActionClass = isTablet
    ? 'h-[50px] min-w-[104px] text-xs'
    : isPortrait
    ? 'h-[36px] min-w-[72px] text-[10px]'
    : 'h-[clamp(44px,13dvh,58px)] min-w-[96px] text-xs';

  return (
    <div className={`touch-deck pointer-events-none flex w-full flex-col ${isTablet ? 'gap-3' : 'gap-2'}`}>
      {/* Portrait Mode: Compact centered telemetry strip cleanly separated ABOVE the controls */}
      {isPortrait && (
        <div
          className={`mx-auto flex w-full items-center justify-between gap-2.5 rounded-xl border border-white/15 bg-[#0a0d12]/84 shadow-xl backdrop-blur-sm ${
            isTablet ? 'max-w-[420px] px-3.5 py-2' : 'max-w-[292px] px-2.5 py-1.5'
          }`}
        >
          <div className="flex items-baseline gap-1">
            <span
              className={`font-display font-mono-nums font-bold italic leading-none text-white ${
                isTablet ? 'text-3xl' : 'text-xl'
              }`}
            >
              {String(speedKmh).padStart(3, '0')}
            </span>
            <span className="text-[9px] font-medium text-slate-400">KM/H</span>
            <span className={`font-display font-mono-nums ml-0.5 font-bold text-amber-400 ${isTablet ? 'text-base' : 'text-xs'}`}>
              {gear === 0 ? 'R' : `${gear}ª`}
            </span>
          </div>

          <div className={`flex min-w-[102px] flex-1 flex-col ${isTablet ? 'max-w-[190px] gap-1' : 'max-w-[152px] gap-0.5'}`}>
            <div className="h-1 w-full overflow-hidden rounded-full bg-white/10">
              <div
                className={`h-full transition-all duration-75 ${rpmNorm > 0.86 ? 'bg-red-500' : 'bg-amber-400'}`}
                style={{ width: `${Math.round(rpmNorm * 100)}%` }}
              />
            </div>
            <div className="flex items-center gap-1">
              <span className="text-[8px] font-semibold text-sky-400">NOS</span>
              <div className="h-1 flex-1 overflow-hidden rounded-full bg-white/10">
                <div
                  className={`h-full transition-all duration-75 ${isBoosting ? 'bg-sky-300' : 'bg-sky-500'}`}
                  style={{ width: `${nitro}%` }}
                />
              </div>
              <span className="font-mono-nums w-5 text-right text-[8px] text-slate-300">{nitro}</span>
            </div>
            <div className="flex items-center gap-1">
              <span
                className={`text-[8px] font-semibold ${
                  playerHealth > 60
                    ? 'text-emerald-400'
                    : playerHealth > 25
                    ? 'text-amber-400'
                    : 'text-red-500 animate-pulse'
                }`}
              >
                HP
              </span>
              <div className="h-1 flex-1 overflow-hidden rounded-full bg-white/10">
                <div
                  className={`h-full transition-all duration-150 ${
                    playerHealth > 60
                      ? 'bg-emerald-500'
                      : playerHealth > 25
                      ? 'bg-amber-400'
                      : 'bg-red-500'
                  }`}
                  style={{ width: `${playerHealth}%` }}
                />
              </div>
              <span className="font-mono-nums w-5 text-right text-[8px] text-slate-300">
                {playerHealth}%
              </span>
            </div>
          </div>
        </div>
      )}

      {/* Dual-Hand Control Deck: Generous separation between ALL buttons, never crammed */}
      <div className="touch-deck-row relative flex w-full items-end justify-between gap-3 min-[390px]:gap-5">
        {/* LEFT HAND: NOS comfortably above + separated ESQ / DIR buttons */}
        <div className={`touch-left pointer-events-auto flex flex-col items-start touch-none select-none ${isTablet ? 'gap-3.5' : 'gap-2'}`}>
          <div className="flex items-end gap-2">
          <button
            type="button"
            aria-label="Nitro"
            {...bindPedal('nitro')}
            className={`${sideActionClass} flex touch-none select-none items-center justify-center gap-1.5 rounded-xl border px-4 font-bold tracking-wide shadow-lg transition-transform duration-75 active:scale-95 ${
              touchActive.nitro || isBoosting
                ? 'border-sky-300 bg-sky-400 text-slate-950'
                : 'border-sky-400/60 bg-sky-500/25 text-sky-200'
            }`}
          >
            <Flame className="h-4 w-4" />
            NOS
          </button>
          <RearViewButton cockpit active={rearViewActive} onChange={onRearViewChange} />
          </div>

          <div
            ref={steerZoneRef}
            onPointerMove={handleSteerZoneMove}
            onPointerUp={handleSteerPointerEnd}
            onPointerCancel={handleSteerPointerEnd}
            onContextMenu={(e) => e.preventDefault()}
            className="flex touch-none select-none items-center gap-3 min-[390px]:gap-3.5"
          >
            <button
              type="button"
              aria-label="Virar à esquerda"
              onPointerDown={handleSteerDown('left')}
              onPointerUp={handleSteerPointerEnd}
              onPointerCancel={handleSteerPointerEnd}
              onLostPointerCapture={handleSteerPointerEnd}
              onContextMenu={(e) => e.preventDefault()}
              className={`${steerBtnClass} flex flex-col touch-none select-none items-center justify-center rounded-2xl border shadow-xl transition-transform duration-75 active:scale-95 ${
                leftActive
                  ? 'border-amber-300 bg-amber-500/45 text-white'
                  : 'border-white/24 bg-[#0a0d12]/88 text-slate-100'
              }`}
            >
              <ChevronLeft className={`h-8 w-8 ${leftActive ? 'text-amber-200 scale-110' : 'text-white/90'}`} />
              <span className="text-[10px] font-bold tracking-wide">ESQ</span>
            </button>

            <button
              type="button"
              aria-label="Virar à direita"
              onPointerDown={handleSteerDown('right')}
              onPointerUp={handleSteerPointerEnd}
              onPointerCancel={handleSteerPointerEnd}
              onLostPointerCapture={handleSteerPointerEnd}
              onContextMenu={(e) => e.preventDefault()}
              className={`${steerBtnClass} flex flex-col touch-none select-none items-center justify-center rounded-2xl border shadow-xl transition-transform duration-75 active:scale-95 ${
                rightActive
                  ? 'border-amber-300 bg-amber-500/45 text-white'
                  : 'border-white/24 bg-[#0a0d12]/88 text-slate-100'
              }`}
            >
              <ChevronRight className={`h-8 w-8 ${rightActive ? 'text-amber-200 scale-110' : 'text-white/90'}`} />
              <span className="text-[10px] font-bold tracking-wide">DIR</span>
            </button>
          </div>
        </div>

        {/* CENTER (Phone Landscape ONLY): ultra-compact telemetry pill so right side stays low & road stays open */}
        {!isPortrait && !isTablet && (
          <div className="touch-speedo pointer-events-none flex min-w-0 items-center gap-2 rounded-xl border border-white/15 bg-[#0a0d12]/82 px-2.5 py-1.5 shadow-lg backdrop-blur-sm max-[565px]:absolute max-[565px]:left-1/2 max-[565px]:top-0 max-[565px]:-translate-x-1/2">
            <div className="flex items-baseline gap-1">
              <span className="font-display font-mono-nums text-lg font-bold italic leading-none text-white">
                {String(speedKmh).padStart(3, '0')}
              </span>
              <span className="text-[8px] font-medium text-slate-400">KM/H</span>
              <span className="font-display font-mono-nums ml-0.5 text-xs font-bold text-amber-400">
                {gear === 0 ? 'R' : `${gear}ª`}
              </span>
            </div>
            <div className="flex w-16 flex-col gap-1">
              <div className="h-1 w-full overflow-hidden rounded-full bg-white/10">
                <div
                  className={`h-full transition-all duration-75 ${rpmNorm > 0.86 ? 'bg-red-500' : 'bg-amber-400'}`}
                  style={{ width: `${Math.round(rpmNorm * 100)}%` }}
                />
              </div>
              <div className="flex gap-1">
                <div className="h-1 flex-1 overflow-hidden rounded-full bg-white/10">
                  <div
                    className={`h-full transition-all duration-75 ${isBoosting ? 'bg-sky-300' : 'bg-sky-500'}`}
                    style={{ width: `${nitro}%` }}
                  />
                </div>
                <div className="h-1 flex-1 overflow-hidden rounded-full bg-white/10">
                  <div
                    className={`h-full transition-all duration-150 ${
                      playerHealth > 60 ? 'bg-emerald-500' : playerHealth > 25 ? 'bg-amber-400' : 'bg-red-500'
                    }`}
                    style={{ width: `${playerHealth}%` }}
                  />
                </div>
              </div>
            </div>
          </div>
        )}

        {/* RIGHT HAND: Tablet Speedo (if wide tablet) + DRIFT cleanly above + separated FREIO / ACEL pedals */}
        <div className={`touch-right pointer-events-auto flex flex-col items-end touch-none select-none ${isTablet ? 'gap-3.5' : 'gap-2'}`}>
          {!isPortrait && isTablet && (
            <div className="w-[168px] rounded-xl border border-white/15 bg-[#0a0d12]/86 px-3 py-1.5 shadow-xl backdrop-blur-sm sm:w-[200px]">
              <div className="flex items-baseline justify-between">
                <div className="font-display font-mono-nums text-2xl font-bold italic leading-none text-white sm:text-3xl">
                  {String(speedKmh).padStart(3, '0')}
                </div>
                <div className="flex items-baseline gap-1.5">
                  <span className="text-[9px] font-medium text-slate-400">KM/H</span>
                  <span className="font-display font-mono-nums text-xs font-bold text-amber-400 sm:text-sm">
                    {gear === 0 ? 'R' : `${gear}ª`}
                  </span>
                </div>
              </div>
              <div className="mt-1 flex gap-1.5">
                <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/10">
                  <div
                    className={`h-full transition-all duration-75 ${rpmNorm > 0.86 ? 'bg-red-500' : 'bg-amber-400'}`}
                    style={{ width: `${Math.round(rpmNorm * 100)}%` }}
                  />
                </div>
                <div className="h-1.5 w-12 overflow-hidden rounded-full bg-white/10">
                  <div
                    className={`h-full transition-all duration-75 ${isBoosting ? 'bg-sky-300' : 'bg-sky-500'}`}
                    style={{ width: `${nitro}%` }}
                  />
                </div>
              </div>
            </div>
          )}

          <button
            type="button"
            aria-label="Freio de mão / Drift"
            {...bindPedal('drift')}
            className={`${sideActionClass} flex touch-none select-none items-center justify-center rounded-xl border px-4 font-bold tracking-wide shadow-lg transition-transform duration-75 active:scale-95 ${
              touchActive.drift || isDrifting
                ? 'border-amber-200 bg-amber-500/65 text-white ring-2 ring-amber-400/60'
                : 'border-white/22 bg-[#0a0d12]/88 text-slate-100'
            }`}
          >
            DRIFT
          </button>

          <div className="flex touch-none select-none items-end gap-3 min-[390px]:gap-3.5">
            <button
              type="button"
              aria-label="Freio e Ré"
              {...bindPedal('brake')}
              className={`${brakeBtnClass} flex flex-col touch-none select-none items-center justify-center gap-0.5 rounded-2xl border font-bold shadow-xl transition-transform duration-75 active:scale-95 ${
                touchActive.brake
                  ? 'border-red-300 bg-red-600/90 text-white ring-2 ring-red-400/60'
                  : 'border-red-400/40 bg-[#0a0d12]/90 text-red-100'
              }`}
            >
              <Octagon className="h-4 w-4 text-red-400" />
              <span className="text-[11px] font-bold tracking-wide">FREIO</span>
              <span className="text-[9px] font-medium text-slate-400">RÉ</span>
            </button>

            <button
              type="button"
              aria-label="Acelerar"
              {...bindPedal('throttle')}
              className={`${accelBtnClass} flex flex-col touch-none select-none items-center justify-center gap-0.5 rounded-2xl border font-bold shadow-xl transition-transform duration-75 active:scale-95 ${
                touchActive.throttle
                  ? 'border-amber-100 bg-amber-200 text-slate-950 ring-2 ring-amber-300/60'
                  : 'border-amber-400/80 bg-amber-500/95 text-slate-950'
              }`}
            >
              <ChevronUp className="h-6 w-6 stroke-[2.75]" />
              <span className="text-xs font-extrabold tracking-wide">ACEL</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
