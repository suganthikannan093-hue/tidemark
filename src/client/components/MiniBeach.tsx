import { idx, type Move, type Puzzle } from '../../shared/engine';

export type MiniBeachProps = {
  puzzle: Puzzle;
  strokes: readonly Move[];
  cell?: number;
};

/** A player's strokes drawn on the day's beach: the stamp on the coastline. */
export function MiniBeach({ puzzle, strokes, cell = 9 }: MiniBeachProps) {
  const { beach, stencil } = puzzle;
  const last = new Map<number, Move['action']>();
  for (const stroke of strokes) {
    last.set(idx(stroke.x, stroke.y, beach.width), stroke.action);
  }
  return (
    <div
      className="mini-beach"
      style={{ gridTemplateColumns: `repeat(${beach.width}, ${cell}px)` }}
      aria-hidden="true"
    >
      {beach.cells.map((c) => {
        const i = idx(c.x, c.y, beach.width);
        const stroke = last.get(i);
        const classes = [
          'mb',
          c.kind === 'rock' ? 'rock' : stencil.wet[i] ? 'wet' : 'sand',
          stroke ? `stroke-${stroke}` : '',
        ]
          .filter(Boolean)
          .join(' ');
        return <span key={i} className={classes} style={{ width: cell, height: cell }} />;
      })}
    </div>
  );
}
