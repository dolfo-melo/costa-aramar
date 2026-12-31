import { Check, Flag, Trophy, X } from 'lucide-react';
import { getChampionshipEventById, sortChampionshipStandings, type ChampionshipState } from '../game/championshipsData';

interface ChampionshipPanelProps {
  championship: ChampionshipState;
  onStartNextRound: () => void;
  onAbandon: () => void;
  onClose: () => void;
}

export function ChampionshipPanel({
  championship,
  onStartNextRound,
  onAbandon,
  onClose,
}: ChampionshipPanelProps) {
  const sorted = sortChampionshipStandings(championship.standings);
  const nextEventId = championship.eventIds[championship.currentRound];
  const nextEvent = getChampionshipEventById(nextEventId);
  const completedCount = championship.roundHistory.length;

  return (
    <div className="phone-modal-overlay fixed inset-0 z-30 flex items-center justify-center bg-black/75 p-3 pt-safe pb-safe sm:p-4">
      <div className="phone-scroll-panel custom-scroll max-h-[92dvh] w-full max-w-md overflow-y-auto rounded-xl border border-white/15 bg-[#0a0d12] p-4 shadow-2xl sm:p-5">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-widest text-amber-400">
              <Trophy className="h-3.5 w-3.5" />
              <span>{championship.cityName}</span>
            </div>
            <h2 className="font-display mt-0.5 text-xl font-bold italic text-white">
              {championship.championshipName}
            </h2>
            <p className="mt-0.5 text-xs text-slate-400">
              {championship.completed
                ? `Encerrado (${championship.length} corridas)`
                : `Etapa ${championship.currentRound + 1} de ${championship.length}`}{' '}
              · Bônus: R$ {championship.bonusReward.toLocaleString('pt-BR')}
            </p>
          </div>
          <button
            onClick={onClose}
            aria-label="Fechar campeonato"
            className="flex min-h-[40px] min-w-[40px] shrink-0 items-center justify-center rounded-lg border border-white/15 text-slate-300 hover:border-white/30 hover:text-white cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Standings */}
        <div className="mt-4">
          <div className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Classificação Geral
          </div>
          <div className="space-y-1 rounded-lg border border-white/10 bg-white/4 p-2">
            {sorted.map((s, idx) => (
              <div
                key={s.id}
                className={`flex items-center justify-between gap-2 rounded px-2.5 py-1.5 text-xs ${
                  s.isPlayer ? 'bg-amber-500/20 font-semibold text-white' : 'text-slate-300'
                }`}
              >
                <div className="flex min-w-0 items-center gap-2">
                  <span className="font-mono-nums w-5 shrink-0 font-bold text-amber-400">
                    {idx + 1}º
                  </span>
                  <span
                    className="h-2.5 w-2.5 shrink-0 rounded-full border border-white/30"
                    style={{ backgroundColor: s.color }}
                  />
                  <span className="truncate">
                    {s.isPlayer ? `Você (${s.vehicleName})` : s.name}
                  </span>
                </div>
                <div className="flex shrink-0 items-center gap-2.5 text-[11px]">
                  <span className="text-slate-400">{s.wins}V</span>
                  <span className="font-mono-nums w-12 text-right font-bold text-white">
                    {s.points} pts
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Schedule */}
        <div className="mt-4">
          <div className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Calendário ({completedCount}/{championship.length})
          </div>
          <div className="custom-scroll max-h-44 space-y-1 overflow-y-auto rounded-lg border border-white/10 bg-black/30 p-2">
            {championship.eventIds.map((evId, idx) => {
              const ev = getChampionshipEventById(evId);
              const res = championship.roundHistory.find((h) => h.round === idx + 1);
              const isCurrent = !championship.completed && idx === championship.currentRound;
              return (
                <div
                  key={`${evId}-${idx}`}
                  className={`flex items-center justify-between gap-2 rounded px-2 py-1 text-xs ${
                    isCurrent
                      ? 'bg-amber-500/15 text-amber-200'
                      : res
                      ? 'text-slate-400'
                      : 'text-slate-300'
                  }`}
                >
                  <div className="flex min-w-0 items-center gap-2">
                    <span className="font-mono-nums w-5 shrink-0 text-[11px] font-bold">
                      {res ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : `${idx + 1}.`}
                    </span>
                    <span className="truncate">{ev?.name ?? evId}</span>
                  </div>
                  <span className="font-mono-nums shrink-0 text-[10px]">
                    {res ? `${res.playerPos}º (+${res.pointsEarned})` : isCurrent ? 'Próxima' : ''}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Actions */}
        <div className="mt-4 flex flex-wrap gap-2">
          {!championship.completed && nextEvent && (
            <button
              onClick={onStartNextRound}
              className="flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-lg bg-amber-500 px-4 py-2.5 text-xs font-bold text-slate-950 hover:bg-amber-400 cursor-pointer"
            >
              <Flag className="h-4 w-4" />
              Correr Etapa {championship.currentRound + 1}
            </button>
          )}
          <button
            onClick={onAbandon}
            className="min-h-[44px] rounded-lg border border-red-400/30 bg-red-500/10 px-3 py-2.5 text-xs font-semibold text-red-300 hover:bg-red-500/20 cursor-pointer"
          >
            {championship.completed ? 'Encerrar' : 'Abandonar'}
          </button>
          <button
            onClick={onClose}
            className="min-h-[44px] rounded-lg border border-white/15 px-3 py-2.5 text-xs font-semibold text-slate-300 hover:text-white cursor-pointer"
          >
            Fechar
          </button>
        </div>
      </div>
    </div>
  );
}
