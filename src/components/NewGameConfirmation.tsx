import { useEffect, useRef } from 'react';

interface NewGameConfirmationProps {
  credits: number;
  vehicleCount: number;
  winCount: number;
  onCancel: () => void;
  onConfirm: () => void;
}

export function NewGameConfirmation({ credits, vehicleCount, winCount, onCancel, onConfirm }: NewGameConfirmationProps) {
  const cancelRef = useRef<HTMLButtonElement>(null);
  const confirmRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const previous = document.activeElement;
    cancelRef.current?.focus();
    return () => {
      if (previous instanceof HTMLElement && previous.isConnected) previous.focus();
    };
  }, []);

  return (
    <div className="new-game-overlay fixed inset-0 z-30">
      <section
        className="new-game-dialog"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="new-game-title"
        aria-describedby="new-game-warning"
        onKeyDown={(event) => {
          if (event.key === 'Escape') {
            event.preventDefault();
            event.stopPropagation();
            onCancel();
          } else if (event.key === 'Tab') {
            event.preventDefault();
            if (document.activeElement === cancelRef.current) confirmRef.current?.focus();
            else cancelRef.current?.focus();
          }
        }}
      >
        <header>
          <h2 id="new-game-title" className="font-display">Iniciar novo jogo?</h2>
        </header>
        <div className="new-game-body custom-scroll">
          <p id="new-game-warning">Seu progresso salvo será apagado e a introdução será reiniciada. Esta ação não pode ser desfeita.</p>
          <dl className="new-game-stats">
            <div><dt>Saldo atual</dt><dd className="font-mono-nums">R$ {credits.toLocaleString('pt-BR')}</dd></div>
            <div><dt>Veículos</dt><dd>{vehicleCount}</dd></div>
            <div><dt>Vitórias</dt><dd>{winCount}</dd></div>
          </dl>
        </div>
        <footer className="new-game-actions">
          <button type="button" ref={cancelRef} onClick={onCancel}>Cancelar</button>
          <button type="button" ref={confirmRef} onClick={onConfirm}>Reiniciar save</button>
        </footer>
      </section>
    </div>
  );
}
