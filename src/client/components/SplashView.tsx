import type { MouseEvent } from 'react';
import { MiniMark } from './BeachBoard';
import { weekdayLabel } from '../hooks/useGame';
import type { Puzzle } from '../../shared/engine';

export type SplashViewProps = {
  puzzle: Puzzle;
  onPlay: (event: MouseEvent<HTMLButtonElement>) => void;
};

export function SplashView({ puzzle, onPlay }: SplashViewProps) {
  return (
    <div className="splash">
      <div className="splash-card">
        <h1 className="wordmark">Tidemark</h1>
        <p className="splash-lead">
          Dig a few channels. Call the tide. Let the sea draw today&apos;s mark.
        </p>
        <MiniMark stencil={puzzle.stencil} cell={7} />
        <p className="date-chip" style={{ display: 'inline-block', marginBottom: 12 }}>
          {weekdayLabel(puzzle.date, puzzle.weekday)} · par {puzzle.par}
        </p>
        <button type="button" className="play-btn" onClick={onPlay}>
          Open the beach
        </button>
      </div>
    </div>
  );
}
