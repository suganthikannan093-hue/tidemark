import type { CommunityStats, OfficialResult } from '../../shared/api';
import type { Puzzle } from '../../shared/engine';
import { streakFlairText } from '../../shared/service';
import { Histogram } from './Histogram';

export type ResultSheetProps = {
  puzzle: Puzzle;
  moves: number;
  official: OfficialResult | undefined;
  /** True when this match is a practice run after (or without) an official tide. */
  practice: boolean;
  archive: boolean;
  saving: boolean;
  streak: number;
  stats: CommunityStats;
  shared: boolean;
  sharing: boolean;
  shareLabel: string;
  onShare: () => void;
  onCoastline: () => void;
  onShed: () => void;
  onClose: () => void;
};

function Stars({ count }: { count: number }) {
  return (
    <div className="stars" aria-label={`${count} of 3 stars`}>
      {[0, 1, 2].map((i) => (
        <span
          key={i}
          className={i < count ? 'star on' : 'star'}
          style={{ animationDelay: `${i * 140}ms` }}
        >
          {i < count ? '\u2726' : '\u2727'}
        </span>
      ))}
    </div>
  );
}

export function ResultSheet(props: ResultSheetProps) {
  const { puzzle, official, practice, archive, saving, stats } = props;
  const headline = archive
    ? 'An old tide, redrawn'
    : practice
      ? 'Drawn again, just for fun'
      : 'The sea drew the mark';
  const shown = official && !practice ? official : undefined;
  const stars = shown?.stars ?? (props.moves <= puzzle.par ? 3 : 2);

  return (
    <div className="sheet-backdrop" role="presentation" onClick={props.onClose}>
      <section
        className="sheet result-sheet"
        role="dialog"
        aria-modal="true"
        aria-label={headline}
        onClick={(event) => event.stopPropagation()}
      >
        <button
          type="button"
          className="sheet-close"
          aria-label="Back to the beach"
          onClick={props.onClose}
        >
          ×
        </button>
        <h2>{headline}</h2>
        <Stars count={stars} />
        {shown ? (
          <p className="result-flair">{streakFlairText(props.streak)}</p>
        ) : null}
        <dl className="result-facts">
          <div>
            <dt>Shovels</dt>
            <dd>{shown?.moves ?? props.moves}</dd>
          </div>
          <div>
            <dt>Par</dt>
            <dd>{puzzle.par}</dd>
          </div>
          {shown ? (
            <div>
              <dt>Tide</dt>
              <dd>{shown.tides === 1 ? 'first' : `#${shown.tides}`}</dd>
            </div>
          ) : null}
          {!archive ? (
            <div>
              <dt>Streak</dt>
              <dd>{props.streak}</dd>
            </div>
          ) : null}
        </dl>

        {saving ? (
          <p className="sheet-note">Recording today&apos;s tide…</p>
        ) : null}
        {practice && official ? (
          <p className="sheet-note">
            Your official tide today: {official.moves} shovels, {official.stars}{' '}
            star
            {official.stars === 1 ? '' : 's'}. Practice runs don&apos;t change
            it.
          </p>
        ) : null}
        {archive ? (
          <p className="sheet-note">
            This tide has gone out. Today&apos;s tide is in the newest post.
          </p>
        ) : null}

        {!archive ? (
          <>
            <h3 className="sheet-sub">
              How the beach dug today{' '}
              <span>
                {stats.players} tide{stats.players === 1 ? '' : 's'}
              </span>
            </h3>
            <Histogram stats={stats} par={puzzle.par} mine={official?.moves} />
          </>
        ) : null}

        <div className="card-actions">
          {official && !archive ? (
            <button
              type="button"
              className="share-btn"
              onClick={props.onShare}
              disabled={props.shared || props.sharing}
            >
              {props.shareLabel}
            </button>
          ) : null}
          {!archive ? (
            <button
              type="button"
              className="coast-btn"
              onClick={props.onCoastline}
            >
              Walk the coastline
            </button>
          ) : null}
          <button type="button" className="shed-btn" onClick={props.onShed}>
            Visit the Stencil Shed
          </button>
          <button type="button" className="again-btn" onClick={props.onClose}>
            Back to the beach
          </button>
        </div>
      </section>
    </div>
  );
}


export function MissSheet({
  message,
  onTryAgain,
  onClose,
}: {
  message: string;
  onTryAgain: () => void;
  onClose: () => void;
}) {
  return (
    <div className="sheet-backdrop" role="presentation" onClick={onClose}>
      <section
        className="sheet result-sheet"
        role="dialog"
        aria-modal="true"
        aria-label="The tide missed the mark"
        onClick={(event) => event.stopPropagation()}
      >
        <button
          type="button"
          className="sheet-close"
          aria-label="Back to the beach"
          onClick={onClose}
        >
          ×
        </button>
        <h2>The tide missed the mark</h2>
        <p className="sheet-note">{message}</p>
        <p className="sheet-note">
          The official tide is recorded only when the sea matches. Recede and
          try another cut — daily games let you keep going until it lands.
        </p>
        <div className="card-actions">
          <button type="button" className="tide-btn" onClick={onTryAgain}>
            Try again
          </button>
          <button type="button" className="again-btn" onClick={onClose}>
            Stay on the beach
          </button>
        </div>
      </section>
    </div>
  );
}
