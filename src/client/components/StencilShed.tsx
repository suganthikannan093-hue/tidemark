import { useMemo, useState } from 'react';
import type { ShedResponse, ShedStencil } from '../../shared/api';
import {
  SHED_HEIGHT,
  SHED_WIDTH,
  shedMarkAsStencil,
} from '../../shared/service';
import { validateUgc, type Point } from '../../shared/engine';
import { MiniMark } from './BeachBoard';
import { ShellIcon } from './CoastlineSheet';

export type StencilShedProps = {
  shed: ShedResponse | undefined;
  loading: boolean;
  onSubmit: (shape: Point[]) => void;
  submitting: boolean;
  onShell: (stencilId: string) => void;
  onReview: (stencilId: string, action: 'reject' | 'restore') => void;
  onClose: () => void;
  /** Opened from the moderator review menu: put take-down/restore first. */
  reviewMode?: boolean;
};

export function StencilShed({
  shed,
  loading,
  onSubmit,
  submitting,
  onShell,
  onReview,
  onClose,
  reviewMode,
}: StencilShedProps) {
  return (
    <div className="sheet-backdrop" role="presentation" onClick={onClose}>
      <section
        className="sheet shed-sheet"
        role="dialog"
        aria-modal="true"
        aria-label="Stencil Shed"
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
        <h2>Stencil Shed</h2>
        <p className="sheet-note">
          Draw a mark. The server solver hangs only the ones the tide can
          actually paint. The most-shelled mark of the week becomes Saturday&apos;s
          community tide, and Sunday&apos;s spring tide.
        </p>
        {loading && !shed ? <p className="sheet-note">Opening the shed…</p> : null}
        {shed ? (
          <>
            {reviewMode && shed.isModerator ? (
              <div className="shed-review">
                <h3 className="sheet-sub">
                  Marks to review{' '}
                  <span>
                    {shed.stencils.filter((mark) => mark.rejected).length} taken
                    down
                  </span>
                </h3>
                <p className="sheet-note">
                  Take down a mark to hide it from the gallery and the weekend
                  tide. Restore it if it should hang again.
                </p>
              </div>
            ) : null}
            {reviewMode ? null : (
              <MarkEditor
                canSubmit={shed.canSubmit}
                submitted={shed.submitted}
                submitting={submitting}
                onSubmit={onSubmit}
              />
            )}
            <p className="shell-purse" aria-live="polite">
              {shed.stencils.length} mark{shed.stencils.length === 1 ? '' : 's'} this
              week
              {shed.canSubmit || shed.submitted
                ? ` · ${shed.shellsLeft} shell${shed.shellsLeft === 1 ? '' : 's'} left to give`
                : ' · new marks open again on Monday'}
            </p>
            {shed.stencils.length === 0 ? (
              <p className="sheet-note">
                {reviewMode
                  ? 'Nothing to review this week. The hooks are empty.'
                  : 'The hooks are empty. Hang the first mark of the week.'}
              </p>
            ) : null}
            <ul className="stamps shed-stamps">
              {shed.stencils.map((mark) => (
                <ShedRow
                  key={mark.id}
                  mark={mark}
                  shellsLeft={shed.shellsLeft}
                  isModerator={shed.isModerator}
                  onShell={onShell}
                  onReview={onReview}
                />
              ))}
            </ul>
            {reviewMode ? (
              <MarkEditor
                canSubmit={shed.canSubmit}
                submitted={shed.submitted}
                submitting={submitting}
                onSubmit={onSubmit}
              />
            ) : null}
          </>
        ) : null}
      </section>
    </div>
  );
}

function MarkEditor({
  canSubmit,
  submitted,
  submitting,
  onSubmit,
}: {
  canSubmit: boolean;
  submitted: boolean;
  submitting: boolean;
  onSubmit: (shape: Point[]) => void;
}) {
  const [wet, setWet] = useState(() => Array<boolean>(SHED_WIDTH * SHED_HEIGHT).fill(false));

  const shape = useMemo(() => {
    const points: Point[] = [];
    wet.forEach((on, i) => {
      if (on) {
        points.push({ x: i % SHED_WIDTH, y: Math.floor(i / SHED_WIDTH) });
      }
    });
    return points;
  }, [wet]);

  const check = useMemo(
    () =>
      shape.length === 0
        ? undefined
        : validateUgc({ width: SHED_WIDTH, height: SHED_HEIGHT, shape }),
    [shape]
  );

  if (submitted) {
    return (
      <p className="sheet-note shed-editor-note">
        Your mark is hanging in this week&apos;s shed. Leave shells on the ones you
        hope will become the weekend tide.
      </p>
    );
  }
  if (!canSubmit) {
    return (
      <p className="sheet-note shed-editor-note">
        The shed takes new marks Monday to Friday. Shell the ones you like so
        they can become the weekend tide.
      </p>
    );
  }

  const toggle = (index: number) => {
    setWet((prev) => {
      const next = prev.slice();
      next[index] = !next[index];
      return next;
    });
  };

  return (
    <div className="shed-editor">
      <p className="plaque-label">Your mark</p>
      <div
        className="shed-grid"
        style={{ gridTemplateColumns: `repeat(${SHED_WIDTH}, 1fr)` }}
        role="grid"
        aria-label="Draw a mark. The bottom row touches the sea."
      >
        {wet.map((on, i) => {
          const y = Math.floor(i / SHED_WIDTH);
          const x = i % SHED_WIDTH;
          return (
            <button
              key={i}
              type="button"
              role="gridcell"
              aria-label={`${on ? 'Wet' : 'Dry'} cell ${x + 1}, row ${y + 1}${
                y === SHED_HEIGHT - 1 ? ', sea edge' : ''
              }`}
              aria-pressed={on}
              className={on ? 'shed-cell on' : 'shed-cell'}
              onClick={() => toggle(i)}
            />
          );
        })}
      </div>
      <p className="shed-sea-label">The sea comes in along this edge</p>
      <p className="shed-check" aria-live="polite">
        {check === undefined
          ? 'Tap cells to draw a shape the tide can reach from the sea.'
          : check.ok
            ? `The solver can paint this mark · par ${check.par}`
            : check.reason}
      </p>
      <button
        type="button"
        className="share-btn shed-submit"
        disabled={!check?.ok || submitting}
        onClick={() => onSubmit(shape)}
      >
        {submitting ? 'Hanging the mark…' : 'Hang this mark in the shed'}
      </button>
    </div>
  );
}

function ShedRow({
  mark,
  shellsLeft,
  isModerator,
  onShell,
  onReview,
}: {
  mark: ShedStencil;
  shellsLeft: number;
  isModerator: boolean;
  onShell: (id: string) => void;
  onReview: (id: string, action: 'reject' | 'restore') => void;
}) {
  const stencil = shedMarkAsStencil(mark);
  return (
    <li className={mark.mine ? 'stamp mine' : 'stamp'}>
      <MiniMark stencil={stencil} cell={7} />
      <div className="stamp-meta">
        <span className="stamp-name">
          {mark.mine ? 'You' : `u/${mark.username}`}
          {mark.featured ? ' · weekend tide' : ''}
          {mark.rejected ? ' · taken down' : ''}
        </span>
        <span className="stamp-score">par {mark.par}</span>
      </div>
      <div className="shed-row-actions">
        <button
          type="button"
          className={mark.shelledByMe ? 'shell-btn given' : 'shell-btn'}
          disabled={
            mark.mine || mark.shelledByMe || mark.rejected || shellsLeft === 0
          }
          aria-label={
            mark.mine
              ? `Your mark has ${mark.shells} shells`
              : `Leave a shell for u/${mark.username}, ${mark.shells} so far`
          }
          onClick={() => onShell(mark.id)}
        >
          <ShellIcon />
          <span>{mark.shells}</span>
        </button>
        {isModerator ? (
          <button
            type="button"
            className="shed-mod-btn"
            onClick={() => onReview(mark.id, mark.rejected ? 'restore' : 'reject')}
          >
            {mark.rejected ? 'Restore' : 'Take down'}
          </button>
        ) : null}
      </div>
    </li>
  );
}
