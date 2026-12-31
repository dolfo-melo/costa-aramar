import { ArrowDownToLine } from 'lucide-react';

interface RearViewButtonProps {
  active: boolean;
  onChange: (active: boolean) => void;
  cockpit?: boolean;
}

/** A persistent toggle instead of a momentary hold: even a very short touch
 * survives the tablet render interval, and a second finger works while driving. */
export function RearViewButton({ active, onChange, cockpit = false }: RearViewButtonProps) {
  return (
    <button
      type="button"
      aria-label={active ? 'Voltar à câmera normal' : 'Ativar visão traseira'}
      title={active ? 'Voltar à câmera normal' : 'Visão traseira (toque para alternar; V no teclado)'}
      aria-pressed={active}
      onPointerDown={e => {
        if (e.pointerType === 'mouse' && e.button !== 0) return;
        e.preventDefault();
        e.stopPropagation();
        // Touch click events may be suppressed for a non-primary pointer
        // when a second finger is already holding the accelerator.
        onChange(!active);
      }}
      onClick={e => {
        // Keyboard and assistive-technology activation has no pointerDown.
        // Don't toggle twice for a normal physical touch or mouse click.
        if (e.detail === 0) onChange(!active);
      }}
      onContextMenu={e => e.preventDefault()}
      className={`rear-view-button pointer-events-auto flex shrink-0 touch-none select-none items-center justify-center rounded-xl border font-bold cursor-pointer
        ${cockpit ? 'min-h-[44px] min-w-[58px] gap-1.5 px-2.5 text-[10px]' : 'h-9 w-9'}
        ${active ? 'border-amber-300 bg-amber-500/45 text-amber-100' : 'border-sky-400/40 bg-[#0a0d12]/90 text-sky-200'}`}
    >
      <ArrowDownToLine className={cockpit ? 'h-4 w-4' : 'h-3.5 w-3.5'} />
      {cockpit && <span>{active ? 'FRENTE' : 'TRÁS'}</span>}
    </button>
  );
}
