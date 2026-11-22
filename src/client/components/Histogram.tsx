import type { CommunityStats } from '../../shared/api';

export type HistogramProps = {
  stats: CommunityStats;
  par: number;
  mine?: number | undefined;
};

/** How everyone's official tides spread across shovel counts today. */
export function Histogram({ stats, par, mine }: HistogramProps) {
  if (stats.players === 0) {
    return <p className="hist-empty">You are the first on the beach today.</p>;
  }
  const max = stats.histogram.reduce((m, row) => Math.max(m, row.count), 1);
  return (
    <div className="hist" role="img" aria-label={`${stats.players} players today, ${stats.onPar} on par`}>
      {stats.histogram.map((row) => (
        <div key={row.moves} className={row.moves === mine ? 'hist-row mine' : 'hist-row'}>
          <span className="hist-label">
            {row.moves}
            {row.moves === par ? <em> par</em> : null}
          </span>
          <span className="hist-track">
            <span className="hist-bar" style={{ width: `${Math.max(8, (row.count / max) * 100)}%` }}>
              {row.count}
            </span>
          </span>
        </div>
      ))}
    </div>
  );
}
