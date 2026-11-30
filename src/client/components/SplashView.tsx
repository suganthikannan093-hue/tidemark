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
  const cta = official ? 'Walk the beach again' : init && !init.isToday ? 'Play this old tide' : 'Open the beach';

  return (
    <div className="splash">
      <div className="splash-card">
        <h1 className="wordmark">Tidemark</h1>
        <p className="splash-lead">Dig a few channels. Call the tide. Let the sea draw today&apos;s mark.</p>
        <MiniMark stencil={puzzle.stencil} cell={8} />
        <p className="date-chip">
          {init?.special
            ? `${init.special.label} · ${weekdayLabel(puzzle.date, puzzle.weekday)} · par ${puzzle.par}`
            : `${weekdayLabel(puzzle.date, puzzle.weekday)} · par ${puzzle.par}`}
        </p>
        <p className="splash-stats">
          {official
            ? `You drew it in ${official.moves} · ${init?.streak ?? 0}-day streak`
            : players > 0
              ? `${players} on the beach today · ${init?.stats.onPar ?? 0} on par`
              : 'Be the first on the beach today'}
        </p>
        <button type="button" className="play-btn" onClick={onPlay}>
          {cta}
        </button>
      </div>
    </div>
  );
}
