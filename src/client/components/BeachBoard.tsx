import { idx, type Beach, type Point, type Stencil, type TideResult } from '../../shared/engine';

export type BeachBoardProps = {
  beach: Beach;
  stencil: Stencil;
  tide: TideResult | null;
  phase: 'edit' | 'flowing' | 'settled';
  showGhost: boolean;
  /** Yesterday's community rock, if any. */
  heritage?: Point | undefined;
  onTap: (x: number, y: number) => void;
};

export function BeachBoard({
  beach,
  stencil,
  tide,
  phase,
  showGhost,
  heritage,
  onTap,
}: BeachBoardProps) {
  const wet = tide?.wet;
  const settled = phase === 'settled' || phase === 'flowing';

  return (
    <div
      className="board"
      style={{
        gridTemplateColumns: `repeat(${beach.width}, var(--cell))`,
        ['--cell' as string]: `clamp(26px, calc((min(100vw, 480px) - 56px) / ${beach.width}), 42px)`,
      }}
      role="grid"
      aria-label="Today's beach"
    >
      {beach.cells.map((cell) => {
        const i = idx(cell.x, cell.y, beach.width);
        const isMark = stencil.wet[i] === true;
        const isWet = settled && wet?.[i] === true;
        const isSpill = phase === 'settled' && tide?.extra.some((p) => p.x === cell.x && p.y === cell.y);
        const isThirsty =
          phase === 'settled' && tide?.missing.some((p) => p.x === cell.x && p.y === cell.y);
        const dist = tide?.distance[i] ?? -1;
        const isHeritage = heritage !== undefined && heritage.x === cell.x && heritage.y === cell.y;
        const classes = [
          'cell',
          cell.kind === 'rock' ? 'rock' : cell.height === 'low' ? 'channel' : 'dune',
          isWet ? 'wet' : '',
          isSpill ? 'spill' : '',
          isThirsty ? 'thirsty' : '',
          showGhost ? 'ghost-on' : '',
          isMark ? 'mark' : '',
          isHeritage ? 'heritage' : '',
        ]
          .filter(Boolean)
          .join(' ');

        const label = isHeritage
          ? 'Community rock, left by yesterday\u2019s favourite stamp'
          : describeCell(cell.kind, cell.height, isMark, isWet === true, isSpill === true);
        const delay = isWet && dist >= 0 ? `${dist * 90}ms` : '0ms';

        if (cell.kind === 'rock') {
          return (
            <span
              key={i}
              className={classes}
              role="gridcell"
              aria-label={label}
              title={label}
            />
          );
        }

        return (
          <button
            key={i}
            type="button"
            className={classes}
            role="gridcell"
            aria-label={label}
            title={label}
            style={{ animationDelay: delay }}
            onClick={() => onTap(cell.x, cell.y)}
          />
        );
      })}
    </div>
  );
}

function describeCell(
  kind: string,
  height: string,
  mark: boolean,
  wet: boolean,
  spill: boolean
): string {
  if (kind === 'rock') {
    return 'Rock, fixed';
  }
  const base = height === 'low' ? 'Channel' : 'Dune';
  if (spill) {
    return `${base}, the tide spilled here`;
  }
  if (wet) {
    return `${base}, wet`;
  }
  if (mark) {
    return `${base}, part of today's mark`;
  }
  return base;
}

export function MiniMark({ stencil, cell = 5 }: { stencil: Stencil; cell?: number }) {
  return (
    <div
      className="mini-mark"
      style={{
        gridTemplateColumns: `repeat(${stencil.width}, ${cell}px)`,
      }}
      aria-hidden="true"
    >
      {stencil.wet.map((on, i) => (
        <span key={i} className={on ? 'mini-cell on' : 'mini-cell'} />
      ))}
    </div>
  );
}

