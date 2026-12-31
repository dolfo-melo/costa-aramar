import { useMemo } from 'react';
import { Check, Flag, Navigation, Trophy, X } from 'lucide-react';
import {
  getChampionshipBonus,
  resolveChampionshipEvents,
  type ChampionshipLength,
  type ChampionshipState,
  type CityRacer,
} from '../game/championshipsData';
import { getVehicleById } from '../game/vehiclesData';

interface RacerChallengeModalProps {
  racer: CityRacer;
  defeatedLengths: ChampionshipLength[];
  activeChampionship: ChampionshipState | null;
  onStartChampionship: (racer: CityRacer, length: ChampionshipLength) => void;
  onResumeActive: () => void;
  onTeleportToRacer?: () => void;
  onClose: () => void;
}

export function RacerChallengeModal({
  racer,
  defeatedLengths,
  activeChampionship,
  onStartChampionship,
  onResumeActive,
  onTeleportToRacer,
  onClose,
}: RacerChallengeModalProps) {
  const selectedLength = racer.championshipLength;
  const spec = useMemo(() => getVehicleById(racer.vehicleId), [racer.vehicleId]);
  const events = useMemo(
    () => resolveChampionshipEvents(racer, selectedLength),
    [racer, selectedLength]
  );
  const bonus = getChampionshipBonus(racer, selectedLength);
  const alreadyWon = defeatedLengths.includes(selectedLength);
  const isSameActive = activeChampionship && !activeChampionship.completed && activeChampionship.racerId === racer.id;
  const hasOtherActive = activeChampionship && !activeChampionship.completed && activeChampionship.racerId !== racer.id;

  const diffClass =
    racer.difficulty === 'Difícil'
      ? 'border-red-400/50 bg-red-500/15 text-red-300'
      : racer.difficulty === 'Médio'
      ? 'border-amber-400/50 bg-amber-500/15 text-amber-300'
      : 'border-emerald-400/50 bg-emerald-500/15 text-emerald-300';

  return (
    <div className="phone-modal-overlay fixed inset-0 z-30 flex items-center justify-center bg-black/75 p-3 pt-safe pb-safe sm:p-4">
      <div className="phone-scroll-panel custom-scroll max-h-[92dvh] w-full max-w-lg overflow-y-auto rounded-xl border border-white/15 bg-[#0a0d12] p-4 shadow-2xl sm:p-5">
        {/* Header */}
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className="inline-block h-2.5 w-2.5 shrink-0 rotate-45 rounded-[2px]"
                style={{ backgroundColor: racer.accentColor }}
              />
              <span className="text-[11px] font-semibold uppercase tracking-widest text-slate-400">
                {racer.cityName} · {racer.specialty}
              </span>
              <span className={`rounded border px-1.5 py-0.5 text-[10px] font-bold ${diffClass}`}>
                {racer.difficulty}
              </span>
            </div>
            <h2 className="font-display mt-1 text-xl font-bold italic text-white sm:text-2xl">
              {racer.name}{' '}
              <span style={{ color: racer.accentColor }}>"{racer.nickname}"</span>
            </h2>
            <p className="mt-0.5 text-xs text-slate-400">
              {spec.brandName} {spec.name} · {racer.championshipName}
            </p>
          </div>
          <button
            onClick={onClose}
            aria-label="Fechar desafio"
            className="flex min-h-[40px] min-w-[40px] shrink-0 items-center justify-center rounded-lg border border-white/15 text-slate-300 hover:border-white/30 hover:text-white cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Quote */}
        <p className="mt-3 rounded-lg border border-white/8 bg-white/4 px-3 py-2 text-xs italic text-slate-200">
          "{racer.quote}"
        </p>

        {/* Active championship warning */}
        {(isSameActive || hasOtherActive) && (
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-500/35 bg-amber-500/10 px-3 py-2 text-xs text-amber-200">
            <span className="min-w-0">
              {isSameActive
                ? `Em andamento: Etapa ${activeChampionship.currentRound + 1}/${activeChampionship.length}`
                : `Substitui campeonato atual (${activeChampionship.championshipName})`}
            </span>
            <button
              onClick={onResumeActive}
              className="shrink-0 rounded bg-amber-500 px-2.5 py-1 text-[11px] font-bold text-slate-950 hover:bg-amber-400 cursor-pointer"
            >
              Continuar Atual
            </button>
          </div>
        )}

        {/* Fixed Championship Summary for this Racer */}
        <div className="mt-4 flex items-center justify-between gap-3 rounded-lg border border-amber-400/45 bg-amber-500/12 px-3.5 py-3">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 flex-col items-center justify-center rounded-lg border border-amber-400/50 bg-[#0a0d12]/80">
              <span className="font-display font-mono-nums text-lg font-bold leading-none text-amber-300">
                {selectedLength}
              </span>
              <span className="text-[9px] font-semibold uppercase tracking-wide text-slate-400">
                Etapas
              </span>
            </div>
            <div>
              <div className="flex items-center gap-1.5 text-xs font-bold text-white">
                <span>Campeonato Exclusivo · {racer.cityName}</span>
                {alreadyWon && (
                  <span
                    title="Campeonato vencido"
                    className="flex h-4 w-4 items-center justify-center rounded-full bg-emerald-500 text-slate-950"
                  >
                    <Check className="h-2.5 w-2.5 stroke-[3]" />
                  </span>
                )}
              </div>
              <p className="text-[11px] text-slate-300">
                {selectedLength} corridas únicas na região · Pontos: 10 · 6 · 4 · 2
              </p>
            </div>
          </div>
          <div className="text-right shrink-0">
            <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">Bônus</div>
            <div className="font-mono-nums text-sm font-bold text-emerald-400">
              +R$ {bonus.toLocaleString('pt-BR')}
            </div>
          </div>
        </div>

        {/* Track Schedule Preview */}
        <div className="mt-4">
          <div className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Etapas ({events.length})
          </div>
          <div className="custom-scroll max-h-40 space-y-1 overflow-y-auto rounded-lg border border-white/10 bg-black/30 p-2">
            {events.map((ev, idx) => (
              <div
                key={ev.id}
                className="flex items-center justify-between gap-2 rounded px-2 py-1 text-xs text-slate-300"
              >
                <div className="flex min-w-0 items-center gap-2">
                  <span className="font-mono-nums w-5 shrink-0 text-[11px] font-bold text-amber-400">
                    {idx + 1}.
                  </span>
                  <span className="truncate font-medium text-white">{ev.name}</span>
                </div>
                <span className="shrink-0 text-[10px] text-slate-400">
                  {ev.type === 'Off-Road' ? 'Rallye' : ev.type}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Rivals Summary */}
        <div className="mt-3 flex flex-wrap items-center gap-1.5 text-[11px] text-slate-400">
          <span>Rivais:</span>
          <span className="font-semibold text-white">{racer.nickname}</span>
          <span>·</span>
          <span>{racer.crew[0].name}</span>
          <span>·</span>
          <span>{racer.crew[1].name}</span>
        </div>

        {/* CTA Footer */}
        <div className="mt-4 flex flex-wrap gap-2">
          <button
            onClick={() => onStartChampionship(racer, selectedLength)}
            className="flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-lg bg-amber-500 px-4 py-2.5 text-xs font-bold text-slate-950 hover:bg-amber-400 cursor-pointer sm:text-sm"
          >
            <Trophy className="h-4 w-4" />
            Iniciar ({selectedLength} Corridas · +R$ {bonus.toLocaleString('pt-BR')})
          </button>
          {onTeleportToRacer && (
            <button
              onClick={onTeleportToRacer}
              title="Ir até o corredor"
              className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-3 py-2.5 text-xs font-semibold text-slate-200 hover:bg-white/10 cursor-pointer"
            >
              <Navigation className="h-4 w-4" />
              Ir
            </button>
          )}
          <button
            onClick={onClose}
            className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg border border-white/15 px-3 py-2.5 text-xs font-semibold text-slate-300 hover:text-white cursor-pointer"
          >
            <Flag className="h-3.5 w-3.5 hidden sm:inline" />
            Voltar
          </button>
        </div>
      </div>
    </div>
  );
}
