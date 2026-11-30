import { useCallback, useEffect, useRef, useState } from 'react';
import type {
  CoastlineResponse,
  InitResponse,
  OfficialResult,
  ShedResponse,
} from '../shared/api';
import type { Move, Point } from '../shared/engine';
import { BeachBoard, MiniMark } from './components/BeachBoard';
import { CoastlineSheet, ShellIcon } from './components/CoastlineSheet';
import { HintCard } from './components/HintCard';
import { MissSheet, ResultSheet } from './components/ResultSheet';
import { StencilShed } from './components/StencilShed';
import { SeaWaves } from './components/SeaWaves';
import { useGame, weekdayLabel, type Settled } from './hooks/useGame';
import {
  readHintsDismissed,
  shouldShowHints,
  writeHintsDismissed,
} from './hints';
import { SHED_HEIGHT, SHED_WIDTH } from '../shared/service';
import { NoServerError, type TideClient } from './net/tideClient';

export type GameAppProps = {
  client: TideClient;
  /** Used when the first client cannot reach its server (opened outside Reddit). */
  fallback?: () => TideClient;
  /** Preview only: strokes to apply at load. */
  presolve?: readonly Move[];
  /** Preview only: open a sheet at load. */
  openSheet?: 'coast' | 'shed';
  /** Preview only: show first-play hints even if they were dismissed. */
  forceHints?: boolean;
};

type Boot =
  | { state: 'loading' }
  | { state: 'ready'; init: InitResponse; client: TideClient }
  | { state: 'error'; message: string };

export function GameApp({
  client,
  fallback,
  presolve,
  openSheet,
  forceHints,
}: GameAppProps) {
  const [boot, setBoot] = useState<Boot>({ state: 'loading' });

  useEffect(() => {
    let cancelled = false;
    const start = async () => {
      try {
        const init = await client.init();
        if (!cancelled) setBoot({ state: 'ready', init, client });
      } catch (error) {
        if (fallback && error instanceof NoServerError) {
          const local = fallback();
          try {
            const init = await local.init();
            if (!cancelled) setBoot({ state: 'ready', init, client: local });
            return;
          } catch {
            // fall through to the error screen
          }
        }
        if (!cancelled) {
          setBoot({
            state: 'error',
            message:
              error instanceof Error
                ? error.message
                : 'The tide chart would not load.',
          });
        }
      }
    };
    void start();
    return () => {
      cancelled = true;
    };
  }, [client, fallback]);

  if (boot.state === 'loading') {
    return (
      <div className="tide-app boot">
        <h1 className="wordmark">Tidemark</h1>
        <p className="boot-line">Reading the tide chart…</p>
      </div>
    );
  }
  if (boot.state === 'error') {
    return (
      <div className="tide-app boot">
        <h1 className="wordmark">Tidemark</h1>
        <p className="boot-line">{boot.message}</p>
      </div>
    );
  }
  return (
    <Beach
      init={boot.init}
      client={boot.client}
      {...(presolve ? { presolve } : {})}
      {...(openSheet ? { openSheet } : {})}
      {...(forceHints ? { forceHints } : {})}
    />
  );
}

type Sheet = 'none' | 'result' | 'miss' | 'coast' | 'shed';

function Beach({
  init,
  client,
  presolve,
  openSheet,
  forceHints,
}: {
  init: InitResponse;
  client: TideClient;
  presolve?: readonly Move[];
  openSheet?: 'coast' | 'shed';
  forceHints?: boolean;
}) {
  const [official, setOfficial] = useState<OfficialResult | undefined>(
    init.official
  );
  const [streak, setStreak] = useState(init.streak);
  const [stats, setStats] = useState(init.stats);
  const [shared, setShared] = useState(init.shared);
  const [sharing, setSharing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [practice, setPractice] = useState(false);
  const startSheet: Sheet =
    openSheet === 'coast' || init.openSheet === 'coast'
      ? 'coast'
      : openSheet === 'shed' || init.openSheet === 'shed'
        ? 'shed'
        : 'none';
  const [sheet, setSheet] = useState<Sheet>(startSheet);
  const [coast, setCoast] = useState<CoastlineResponse | undefined>();
  const [coastLoading, setCoastLoading] = useState(false);
  const [shed, setShed] = useState<ShedResponse | undefined>();
  const [shedLoading, setShedLoading] = useState(false);
  const [shedSubmitting, setShedSubmitting] = useState(false);
  const [toast, setToast] = useState<string | undefined>();
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [showHints, setShowHints] = useState(() =>
    shouldShowHints({
      dismissed: readHintsDismissed(),
      official: init.official !== undefined,
      isToday: init.isToday,
      ...(forceHints ? { force: true } : {}),
    })
  );

  const dismissHints = useCallback(() => {
    writeHintsDismissed();
    setShowHints(false);
  }, []);

  const say = useCallback((text: string) => {
    setToast(text);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(undefined), 2800);
  }, []);

  const puzzle = init.puzzle;
  const officialRef = useRef(official);
  useEffect(() => {
    officialRef.current = official;
  }, [official]);

  // When a tide settles on the mark: open the result, and record the first one officially.
  const onSettle = useCallback(
    (settled: Settled) => {
      if (!settled.matched) {
        setSheet('miss');
        return;
      }
      const alreadyOfficial = officialRef.current !== undefined;
      setPractice(alreadyOfficial);
      setSheet('result');
      if (!forceHints) setShowHints(false);
      if (alreadyOfficial || !init.isToday) return;
      setSaving(true);
      void client
        .commit(puzzle.date, settled.moves, settled.tides)
        .then((res) => {
          if (res.status === 'rejected') {
            say(res.message);
            return;
          }
          officialRef.current = res.result;
          setOfficial(res.result);
          setStreak(res.streak);
          setStats(res.stats);
        })
        .catch(() =>
          say(
            'Could not reach the harbour. Your tide was not recorded; try again.'
          )
        )
        .finally(() => setSaving(false));
    },
    [client, forceHints, init.isToday, puzzle.date, say]
  );

  const game = useGame(
    presolve ? { puzzle, presolve, onSettle } : { puzzle, onSettle }
  );
  const { moves, phase, tide } = game;

  const loadCoast = useCallback(async () => {
    setCoastLoading(true);
    try {
      setCoast(await client.coastline());
    } catch {
      say('The coastline is out of reach right now.');
    } finally {
      setCoastLoading(false);
    }
  }, [client, say]);

  const openCoast = useCallback(() => {
    setSheet('coast');
    void loadCoast();
  }, [loadCoast]);

  const loadShed = useCallback(async () => {
    setShedLoading(true);
    try {
      setShed(await client.shed());
    } catch {
      say('The Stencil Shed is out of reach right now.');
    } finally {
      setShedLoading(false);
    }
  }, [client, say]);

  const openShed = useCallback(() => {
    setSheet('shed');
    void loadShed();
  }, [loadShed]);

  useEffect(() => {
    if (startSheet === 'coast') {
      void client.coastline().then(setCoast, () => undefined);
    }
    if (startSheet === 'shed') {
      void client.shed().then(setShed, () => undefined);
    }
    // startSheet is fixed for this mount (preview query or mod review deep-link).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [client]);

  const share = useCallback(() => {
    setSharing(true);
    void client
      .share(puzzle.date)
      .then((res) => {
        if (res.status === 'ok') {
          setShared(true);
          say(
            client.mode === 'reddit'
              ? 'Posted to the comments as you.'
              : 'Result copied to your clipboard.'
          );
        } else {
          say(res.message);
        }
      })
      .catch(() => say('Sharing failed. Try again in a moment.'))
      .finally(() => setSharing(false));
  }, [client, puzzle.date, say]);

  const giveShell = useCallback(
    (stampId: string) => {
      void client
        .shell(puzzle.date, stampId)
        .then((res) => {
          if (res.status === 'error') {
            say(res.message);
            return;
          }
          setCoast((prev) =>
            prev
              ? {
                  ...prev,
                  shellsLeft: res.shellsLeft,
                  stamps: prev.stamps.map((s) =>
                    s.id === stampId
                      ? { ...s, shells: res.shells, shelledByMe: true }
                      : s
                  ),
                }
              : prev
          );
          say(
            res.shellsLeft > 0
              ? `Shell left. ${res.shellsLeft} to give.`
              : 'Last shell given for today.'
          );
        })
        .catch(() => say('The shell slipped away. Try again.'));
    },
    [client, puzzle.date, say]
  );

  const submitMark = useCallback(
    (shape: Point[]) => {
      setShedSubmitting(true);
      void client
        .submitShed(SHED_WIDTH, SHED_HEIGHT, shape)
        .then((res) => {
          if (res.status === 'error') {
            say(res.message);
            return;
          }
          say('The solver hung your mark in the shed.');
          void loadShed();
        })
        .catch(() => say('Could not hang the mark. Try again in a moment.'))
        .finally(() => setShedSubmitting(false));
    },
    [client, loadShed, say]
  );

  const giveShedShell = useCallback(
    (stencilId: string) => {
      void client
        .shedShell(stencilId)
        .then((res) => {
          if (res.status === 'error') {
            say(res.message);
            return;
          }
          setShed((prev) =>
            prev
              ? {
                  ...prev,
                  shellsLeft: res.shellsLeft,
                  stencils: prev.stencils.map((s) =>
                    s.id === stencilId
                      ? { ...s, shells: res.shells, shelledByMe: true }
                      : s
                  ),
                }
              : prev
          );
          say(
            res.shellsLeft > 0
              ? `Shell left. ${res.shellsLeft} to give this week.`
              : 'Last shed shell given for this week.'
          );
        })
        .catch(() => say('The shell slipped away. Try again.'));
    },
    [client, say]
  );

  const reviewMark = useCallback(
    (stencilId: string, action: 'reject' | 'restore') => {
      void client
        .reviewShed(stencilId, action)
        .then((res) => {
          if (res.status === 'error') {
            say(res.message);
            return;
          }
          say(action === 'reject' ? 'That mark was taken down.' : 'That mark is back in the shed.');
          void loadShed();
        })
        .catch(() => say('Could not update the shed. Try again.'));
    },
    [client, loadShed, say]
  );

  const overPar = moves.length > puzzle.par;
  const seaCaption =
    phase === 'flowing'
      ? 'The tide is coming in'
      : phase === 'settled' && tide?.matches
        ? 'The mark is drawn'
        : phase === 'settled'
          ? 'The tide missed the mark'
          : 'The sea is below';

  const firstVisit =
    !official && game.tides === 0 && moves.length === 0 && phase === 'edit';
  const status =
    game.status ||
    (firstVisit
      ? 'Tap a dune to dig a channel. The sea floods up through every connected channel.'
      : official && phase === 'edit'
        ? `${init.isToday ? 'Today\u2019s tide' : 'This tide'} is recorded: ${official.moves} shovels, ${official.stars} star${official.stars === 1 ? '' : 's'}.`
        : '');
  const statusClass =
    phase === 'settled' && tide?.matches
      ? 'status-line match'
      : phase === 'settled'
        ? 'status-line miss'
        : 'status-line';

  const shareLabel = shared
    ? client.mode === 'reddit'
      ? 'Shared in the comments'
      : 'Copied'
    : sharing
      ? 'Sharing…'
      : client.mode === 'reddit'
        ? 'Share as a comment'
        : 'Copy my result';

  return (
    <div className={init.special?.kind === 'spring' ? 'tide-app spring-tide' : 'tide-app'}>
      <header className="top-bar">
        <h1 className="wordmark">Tidemark</h1>
        <div className="chips">
          {streak > 0 ? (
            <span
              className="streak-chip"
              title={`Best streak: ${Math.max(streak, init.bestStreak)} days`}
            >
              <span className="streak-mark" aria-hidden="true">
                {'\u223F'}
              </span>
              Streak {streak}
            </span>
          ) : null}
          <span className="date-chip">
            {weekdayLabel(puzzle.date, puzzle.weekday)}
          </span>
        </div>
      </header>

      {!init.isToday ? (
        <p className="archive-banner">
          This tide went out on {weekdayLabel(puzzle.date, puzzle.weekday)}.
          Play it for fun; today&apos;s tide is in the newest post.
        </p>
      ) : null}

      {init.special ? (
        <p className={init.special.kind === 'spring' ? 'special-banner spring' : 'special-banner'}>
          {init.special.kind === 'spring'
            ? init.special.author
              ? `Spring tide · the community mark was drawn by u/${init.special.author}`
              : 'Sunday spring tide · the largest beach of the week'
            : init.special.author
              ? `Community tide · this mark was drawn by u/${init.special.author}`
              : 'Community tide · a mark from the Stencil Shed'}
        </p>
      ) : null}

      <div className="plaque-row">
        <div className="plaque">
          <MiniMark stencil={puzzle.stencil} />
          <div>
            <p className="plaque-label">
              {init.special?.kind === 'community'
                ? 'Community mark'
                : init.special?.kind === 'spring'
                  ? 'Spring tide'
                  : init.isToday
                  ? 'Today\u2019s mark'
                  : 'Archived mark'}
            </p>
            <p className="plaque-sub">Match it exactly</p>
          </div>
        </div>
        <div className="plaque shovel-plaque">
          <div className="stats">
            <span>
              Shovels{' '}
              <strong className={overPar ? 'par-over' : ''}>
                {moves.length}/{puzzle.budget}
              </strong>
            </span>
            <span>
              Par{' '}
              <strong className={moves.length <= puzzle.par ? 'par-met' : ''}>
                {puzzle.par}
              </strong>
            </span>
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

      {init.heritage ? (
        <p className="heritage-note">
          <ShellIcon /> The ringed rock was left by u/{init.heritage.from}
          &apos;s stamp yesterday ({init.heritage.shells} shell
          {init.heritage.shells === 1 ? '' : 's'}).
        </p>
      ) : null}

      {showHints ? <HintCard onDismiss={dismissHints} /> : null}

      <div className="board-wrap">
        <BeachBoard
          beach={game.beach}
          stencil={puzzle.stencil}
          tide={tide}
          phase={phase}
          showGhost={game.showGhost}
          heritage={init.heritage}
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
        <button
          type="button"
          className="ghost-btn"
          onClick={game.undo}
          disabled={!game.canEdit || moves.length === 0}
        >
          Undo
        </button>
        <button
          type="button"
          className="ghost-btn"
          onClick={game.reset}
          disabled={phase === 'flowing'}
        >
          Reset
        </button>
        {phase === 'settled' ? (
          <div className="tide-row">
            <button
              type="button"
              className="tide-btn secondary"
              onClick={game.recede}
            >
              Let the sea recede
            </button>
            {tide?.matches ? (
              <button
                type="button"
                className="tide-btn"
                onClick={() => setSheet('result')}
              >
                See result
              </button>
            ) : null}
          </div>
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

      <p className={statusClass} aria-live="polite">
        {status}
      </p>

      {init.isToday ? (
        <button type="button" className="coast-strip" onClick={openCoast}>
          <strong>Today&apos;s coastline</strong>
          <span>
            {stats.players === 0
              ? 'No stamps yet. Draw the mark to leave the first.'
              : `${stats.players} stamp${stats.players === 1 ? '' : 's'} on the shore · ${stats.onPar} on par`}
          </span>
        </button>
      ) : null}

      <button type="button" className="coast-strip shed-strip" onClick={openShed}>
        <strong>Stencil Shed</strong>
        <span>Draw a mark for the weekend tide, or shell the ones you like.</span>
      </button>

      {sheet === 'miss' ? (
        <MissSheet
          message={status || 'The tide missed the mark.'}
          onTryAgain={() => {
            game.recede();
            setSheet('none');
          }}
          onClose={() => setSheet('none')}
        />
      ) : null}
      {sheet === 'result' ? (
        <ResultSheet
          puzzle={puzzle}
          moves={moves.length}
          official={official}
          practice={practice}
          archive={!init.isToday}
          saving={saving}
          streak={streak}
          stats={stats}
          shared={shared}
          sharing={sharing}
          shareLabel={shareLabel}
          onShare={share}
          onCoastline={openCoast}
          onShed={openShed}
          onClose={() => setSheet('none')}
        />
      ) : null}
      {sheet === 'coast' ? (
        <CoastlineSheet
          puzzle={puzzle}
          coast={coast}
          loading={coastLoading}
          canShell={official !== undefined}
          onShell={giveShell}
          onClose={() => setSheet('none')}
        />
      ) : null}
      {sheet === 'shed' ? (
        <StencilShed
          shed={shed}
          loading={shedLoading}
          submitting={shedSubmitting}
          onSubmit={submitMark}
          onShell={giveShedShell}
          onReview={reviewMark}
          onClose={() => setSheet('none')}
          reviewMode={startSheet === 'shed' && init.isModerator === true}
        />
      ) : null}
      {toast ? (
        <div className={sheet !== 'none' ? 'toast toast-over-sheet' : 'toast'} role="status">
          {toast}
        </div>
      ) : null}
    </div>
  );
}
