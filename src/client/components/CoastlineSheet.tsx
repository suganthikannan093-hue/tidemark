import type { CoastlineResponse } from '../../shared/api';
import type { Puzzle } from '../../shared/engine';
import { MiniBeach } from './MiniBeach';

export type CoastlineSheetProps = {
  puzzle: Puzzle;
  coast: CoastlineResponse | undefined;
  loading: boolean;
  canShell: boolean;
  onShell: (stampId: string) => void;
  onClose: () => void;
};

export function CoastlineSheet({ puzzle, coast, loading, canShell, onShell, onClose }: CoastlineSheetProps) {
  return (
    <div className="sheet-backdrop" role="presentation" onClick={onClose}>
      <section
        className="sheet coast-sheet"
        role="dialog"
        aria-modal="true"
        aria-label="Today's coastline"
        onClick={(event) => event.stopPropagation()}
      >
        <button type="button" className="sheet-close" aria-label="Back to the beach" onClick={onClose}>
          ×
        </button>
        <h2>Today&apos;s coastline</h2>
        <p className="sheet-note">
          Every official tide leaves its stamp here: the strokes that drew the mark. Leave a shell on the
          ones you like. The most-shelled stamp leaves a rock on tomorrow&apos;s beach.
        </p>
        {coast ? (
          <p className="shell-purse" aria-live="polite">
            {coast.total} stamp{coast.total === 1 ? '' : 's'} ·{' '}
            {canShell ? (
              <>
                <strong>{coast.shellsLeft}</strong> shell{coast.shellsLeft === 1 ? '' : 's'} left to give
              </>
            ) : (
              'draw today\u2019s mark to give shells'
            )}
          </p>
        ) : null}
        {loading && !coast ? <p className="sheet-note">Walking the shore…</p> : null}
        {coast && coast.stamps.length === 0 ? (
          <p className="sheet-note">No stamps yet. The first official tide starts the coastline.</p>
        ) : null}
        <ul className="stamps">
          {coast?.stamps.map((stamp) => (
            <li key={stamp.id} className={stamp.mine ? 'stamp mine' : 'stamp'}>
              <MiniBeach puzzle={puzzle} strokes={stamp.strokes} cell={8} />
              <div className="stamp-meta">
                <span className="stamp-name">{stamp.mine ? 'You' : `u/${stamp.username}`}</span>
                <span className="stamp-score">
                  {'\u2726'.repeat(stamp.stars)}
                  {'\u2727'.repeat(3 - stamp.stars)} · {stamp.moves} shovels
                  {stamp.tides === 1 ? ' · first tide' : ''}
                </span>
              </div>
              <button
                type="button"
                className={stamp.shelledByMe ? 'shell-btn given' : 'shell-btn'}
                disabled={!canShell || stamp.mine || stamp.shelledByMe || (coast.shellsLeft === 0)}
                aria-label={
                  stamp.mine
                    ? `Your stamp has ${stamp.shells} shells`
                    : `Leave a shell for u/${stamp.username}, ${stamp.shells} so far`
                }
                onClick={() => onShell(stamp.id)}
              >
                <ShellIcon />
                <span>{stamp.shells}</span>
              </button>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

export function ShellIcon() {
  return (
    <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
      <path
        d="M12 3c-4.6 0-8 3.7-8 8.2 0 2.4 1 4.4 2.5 5.8L12 21l5.5-4c1.5-1.4 2.5-3.4 2.5-5.8C20 6.7 16.6 3 12 3z"
        fill="currentColor"
        opacity="0.9"
      />
      <path
        d="M12 5v14M8 6.5 10 18M16 6.5 14 18M5.5 9.5 8.5 16.5M18.5 9.5 15.5 16.5"
        stroke="rgba(42,28,18,0.45)"
        strokeWidth="1"
        fill="none"
      />
    </svg>
  );
}
