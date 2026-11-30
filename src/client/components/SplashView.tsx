import { useEffect, useState, type MouseEvent } from 'react';
import type { InitResponse } from '../../shared/api';
import type { Puzzle } from '../../shared/engine';
import { MiniMark } from './BeachBoard';
import { weekdayLabel } from '../hooks/useGame';

export type SplashViewProps = {
  /** Shown until (or unless) the server answers. */
  fallbackPuzzle: Puzzle;
  load?: () => Promise<InitResponse>;
  onPlay: (event: MouseEvent<HTMLButtonElement>) => void;
};

export function SplashView({ fallbackPuzzle, load, onPlay }: SplashViewProps) {
  const [init, setInit] = useState<InitResponse | undefined>();
  useEffect(() => {
    if (!load) return;
    let cancelled = false;
    load()
      .then((res) => {
        if (!cancelled) setInit(res);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [load]);

  const puzzle = init?.puzzle ?? fallbackPuzzle;
  const players = init?.stats.players ?? 0;
  const official = init?.official;
  const archived = Boolean(init && !init.isToday);
  const cta = official ? 'Walk the beach again' : archived ? 'Play this archived tide' : 'Open the beach';
  const lead = archived
    ? 'This is an archived tide. Dig a few channels and call the sea — just for practice.'
    : 'Dig a few channels. Call the tide. Let the sea draw today’s mark.';
  const statsLine = official
    ? `You drew it in ${official.moves} · ${init?.streak ?? 0}-day streak`
    : players > 0
      ? archived
        ? `${players} walked this beach · ${init?.stats.onPar ?? 0} on par`
        : `${players} on the beach today · ${init?.stats.onPar ?? 0} on par`
      : archived
        ? 'An archived tide · no stamps were left'
        : 'Be the first on the beach today';

  return (
    <div className="splash">
      <div className="splash-card">
        <h1 className="wordmark">Tidemark</h1>
        <p className="splash-lead">{lead}</p>
        <MiniMark stencil={puzzle.stencil} cell={8} />
        <p className="date-chip">
          {init?.special
            ? `${init.special.label} · ${weekdayLabel(puzzle.date, puzzle.weekday)} · par ${puzzle.par}`
            : `${weekdayLabel(puzzle.date, puzzle.weekday)} · par ${puzzle.par}`}
        </p>
        {archived ? <p className="splash-archive">Archived tide</p> : null}
        <p className="splash-stats">
          {statsLine}
        </p>
        <button type="button" className="play-btn" onClick={onPlay}>
          {cta}
        </button>
      </div>
    </div>
  );
}
