import { useEffect, useRef } from 'react';
import { ArrowDownToLine } from 'lucide-react';

interface RearViewButtonProps {
  active: boolean;
  onChange: (active: boolean) => void;
  cockpit?: boolean;
}

/** One held pointer owns this control. Releasing it leaves steering and
 * pedals untouched, including when another finger is accelerating. */
export function RearViewButton({ active, onChange, cockpit = false }: RearViewButtonProps) {
  const pointer = useRef<number | null>(null);
  const keyboard = useRef(false);

  useEffect(() => {
    const release = () => {
      if (pointer.current === null && !keyboard.current) return;
      pointer.current = null;
      keyboard.current = false;
      onChange(false);
    };
    const endPointer = (event: PointerEvent) => {
      if (event.pointerId === pointer.current) release();
    };
    window.addEventListener('pointerup', endPointer, true);
    window.addEventListener('pointercancel', endPointer, true);
    window.addEventListener('blur', release);
    window.addEventListener('orientationchange', release);
    return () => {
      window.removeEventListener('pointerup', endPointer, true);
      window.removeEventListener('pointercancel', endPointer, true);
      window.removeEventListener('blur', release);
      window.removeEventListener('orientationchange', release);
      release();
    };
  }, [onChange]);

  return (
    <button
      type="button"
      aria-label="Segure para olhar para trás"
      title="Olhar para trás (segure V)"
      aria-pressed={active}
      onPointerDown={e => {
        if (pointer.current !== null || (e.pointerType === 'mouse' && e.button !== 0)) return;
        e.preventDefault();
        e.stopPropagation();
        pointer.current = e.pointerId;
        try { e.currentTarget.setPointerCapture(e.pointerId); } catch {}
        onChange(true);
      }}
      onLostPointerCapture={e => {
        if (pointer.current !== e.pointerId) return;
        pointer.current = null;
        onChange(false);
      }}
      onContextMenu={e => e.preventDefault()}
      onKeyDown={e => {
        if ((e.code === 'Space' || e.code === 'Enter') && !e.repeat) {
          e.preventDefault();
          e.stopPropagation();
          keyboard.current = true;
          onChange(true);
        }
      }}
      onKeyUp={e => {
        if ((e.code === 'Space' || e.code === 'Enter') && keyboard.current) {
          e.preventDefault();
          e.stopPropagation();
          keyboard.current = false;
          onChange(false);
        }
      }}
      onBlur={() => {
        if (!keyboard.current) return;
        keyboard.current = false;
        onChange(false);
      }}
      className={`rear-view-button pointer-events-auto flex shrink-0 touch-none select-none items-center justify-center rounded-xl border font-bold cursor-pointer
        ${cockpit ? 'min-h-[44px] min-w-[58px] gap-1.5 px-2.5 text-[10px]' : 'h-9 w-9'}
        ${active ? 'border-amber-300 bg-amber-500/45 text-amber-100' : 'border-sky-400/40 bg-[#0a0d12]/90 text-sky-200'}`}
    >
      <ArrowDownToLine className={cockpit ? 'h-4 w-4' : 'h-3.5 w-3.5'} />
      {cockpit && <span>TRÁS</span>}
    </button>
  );
}
