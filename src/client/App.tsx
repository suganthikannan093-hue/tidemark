import { BeachBoard, MiniMark } from './components/BeachBoard';
import { ResultCard } from './components/ResultCard';
import { SeaWaves } from './components/SeaWaves';
import { useGame, weekdayLabel, type GameOptions } from './hooks/useGame';

export type GameAppProps = GameOptions & {
  username?: string;
  onShareComment?: (text: string) => Promise<boolean> | boolean;
};

export function GameApp({ username, onShareComment, ...options }: GameAppProps) {
  const game = useGame(options);
  const { puzzle, moves, shovelsLeft, official, tide, phase, card } = game;
  const overPar = moves.length > puzzle.par;
  const seaCaption =
    phase === 'flowing'
      ? 'The tide is coming in'
      : phase === 'settled' && tide?.matches
        ? 'The mark is drawn'
        : phase === 'settled'
          ? 'The tide missed the mark'
          : 'The southern sea';

  const handleShare = () => {
    void (async () => {
      if (card && onShareComment) {
        const posted = await onShareComment(card.text);
        if (posted) {
          return;
        }
      }
      await game.shareText();
    })();
  };

  const statusClass =
    phase === 'settled' && tide?.matches
      ? 'status-line match'
      : phase === 'settled'
        ? 'status-line miss'
        : 'status-line';

  return (
    <div className="tide-app">
      <header className="top-bar">
        <h1 className="wordmark">Tidemark</h1>
        <div className="date-chip" title={username ? `${weekdayLabel(puzzle.date, puzzle.weekday)} · ${username}` : weekdayLabel(puzzle.date, puzzle.weekday)}>
          {weekdayLabel(puzzle.date, puzzle.weekday)}
        </div>
      </header>

      <div className="plaque-row">
        <div className="plaque">
          <MiniMark stencil={puzzle.stencil} />
          <div>
            <p className="plaque-label">Today&apos;s mark</p>
            <div className="stats" style={{ textAlign: 'left' }}>
              <span>
                {puzzle.beach.width}×{puzzle.beach.height} beach
              </span>
            </div>
          </div>
        </div>
        <div className="plaque" style={{ flex: '0 0 auto', minWidth: 108 }}>
          <div className="stats">
            <span>
              Shovels{' '}
              <strong className={overPar ? 'par-over' : ''}>
                {moves.length}/{puzzle.budget}
              </strong>
            </span>
            <span>
              Par <strong className={moves.length <= puzzle.par ? 'par-met' : ''}>{puzzle.par}</strong>
            </span>
            <span>{shovelsLeft} left</span>
          </div>
        </div>
        <button
          type="button"
          className="ghost-toggle"
          aria-pressed={game.showGhost}
          onClick={() => game.setShowGhost(!game.showGhost)}
        >
          {game.showGhost ? 'Hide chart' : 'Hold chart'}
        </button>
      </div>

      <div className="board-wrap">
        <BeachBoard
          beach={game.beach}
          stencil={puzzle.stencil}
          tide={game.tide}
          phase={game.phase}
          showGhost={game.showGhost}
          onTap={game.shovel}
        />
        <SeaWaves caption={seaCaption} />
      </div>

      <div className="toolbar">
        <div className="tool-group" role="group" aria-label="Shovel">
          <button
            type="button"
            className="tool"
            aria-pressed={game.tool === 'dig'}
            onClick={() => game.setTool('dig')}
          >
            Dig
          </button>
          <button
            type="button"
            className="tool"
            aria-pressed={game.tool === 'raise'}
            onClick={() => game.setTool('raise')}
          >
            Raise
          </button>
        </div>
        <button type="button" className="ghost-btn" onClick={game.undo} disabled={!game.canEdit || moves.length === 0}>
          Undo
        </button>
        <button type="button" className="ghost-btn" onClick={game.reset}>
          Reset
        </button>
        {phase === 'settled' && !tide?.matches ? (
          <button type="button" className="tide-btn" onClick={game.recede}>
            Let the sea recede
          </button>
        ) : (
          <button
            type="button"
            className="tide-btn"
            onClick={game.callTide}
            disabled={phase === 'flowing'}
          >
            Call the tide
          </button>
        )}
      </div>

      <p className={statusClass}>{game.status}</p>

      {phase === 'settled' && tide?.matches && card && (
        <ResultCard
          title={official ? "Today's official tide" : 'The sea drew the mark'}
          stars={card.stars}
          body={card.text}
          official={false}
          alreadyOfficial={official !== undefined}
          onCommit={game.commitOfficial}
          onShare={handleShare}
          onPractice={game.recede}
          copied={game.copied}
        />
      )}

      {official && phase !== 'settled' && (
        <p className="status-line match">
          You have already committed today · {official.stars} star
          {official.stars === 1 ? '' : 's'} · {official.moves} shovels.
        </p>
      )}

      <div className="coast-strip">
        <strong>Community coastline</strong>
        Today&apos;s official stamps will gather here as a shared shore. A seashell
        left on yesterday&apos;s favourite mark becomes a rock in tomorrow&apos;s beach.
      </div>
    </div>
  );
}
