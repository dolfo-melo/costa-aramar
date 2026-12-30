import type { VehicleStats } from '../game/vehiclesData';

interface StatBarsProps {
  stats: VehicleStats;
  baseStats?: VehicleStats;
  compact?: boolean;
}

const ROWS: Array<{ key: keyof VehicleStats; label: string }> = [
  { key: 'vel', label: 'Velocidade' },
  { key: 'ace', label: 'Aceleração' },
  { key: 'ctr', label: 'Controle' },
  { key: 'ade', label: 'Aderência' },
  { key: 'fre', label: 'Frenagem' },
  { key: 'est', label: 'Estabilidade' },
];

export function StatBars({ stats, baseStats, compact = false }: StatBarsProps) {
  return (
    <div className={compact ? 'space-y-1.5' : 'space-y-2'}>
      {ROWS.map((row) => {
        const val = stats[row.key];
        const base = baseStats ? baseStats[row.key] : val;
        const gain = val - base;
        return (
          <div key={row.key} className="flex items-center gap-2.5">
            <span className={`${compact ? 'w-18 text-[11px]' : 'w-22 text-xs'} shrink-0 text-slate-400`}>
              {row.label}
            </span>
            <div className="relative h-1.5 flex-1 overflow-hidden rounded-full bg-white/10">
              <div
                className="h-full rounded-full bg-slate-200 transition-all duration-150"
                style={{ width: `${Math.min(100, base)}%` }}
              />
              {gain > 0 && (
                <div
                  className="absolute top-0 h-full bg-amber-400 transition-all duration-150"
                  style={{ left: `${base}%`, width: `${Math.min(100 - base, gain)}%` }}
                />
              )}
            </div>
            <span className="font-mono-nums w-12 text-right text-xs font-semibold text-slate-100">
              {val}
              {gain > 0 && <span className="ml-0.5 text-[10px] text-amber-400">+{gain}</span>}
            </span>
          </div>
        );
      })}
      <div className="mt-2 flex items-baseline justify-between border-t border-white/10 pt-2">
        <span className="text-xs font-medium text-slate-300">Geral</span>
        <span className="font-display font-mono-nums text-xl font-bold text-amber-400">
          {stats.geral}
          {baseStats && stats.geral > baseStats.geral && (
            <span className="ml-1 text-xs font-semibold text-emerald-400">
              +{stats.geral - baseStats.geral}
            </span>
          )}
        </span>
      </div>
    </div>
  );
}
