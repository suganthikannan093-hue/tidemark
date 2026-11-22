import { useCallback, useEffect, useRef, useState } from 'react';
import {
  applyMove,
  cloneBeach,
  simulateTide,
  tryShovel,
  type Beach,
  type Move,
  type Puzzle,
  type TideResult,
  type Tool,
} from '../../shared/engine';

export type Phase = 'edit' | 'flowing' | 'settled';

type Session = {
  key: string;
  beach: Beach;
  history: Beach[];
  moves: Move[];
  phase: Phase;
  tide: TideResult | null;
  status: string;
  /** Times the tide was called today, kept across reloads. */
  tides: number;
};

const TIDES_PREFIX = 'tidemark:tides:';

function readTides(date: string): number {
  try {
    return parseInt(localStorage.getItem(TIDES_PREFIX + date) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function writeTides(date: string, tides: number): void {
  try {
    localStorage.setItem(TIDES_PREFIX + date, String(tides));
  } catch {
    // Storage can be unavailable inside some webviews.
  }
}

function freshSession(puzzle: Puzzle, presolve: readonly Move[] | undefined, key: string): Session {
  let beach = cloneBeach(puzzle.beach);
  const moves: Move[] = [];
  for (const move of presolve ?? []) {
    beach = applyMove(beach, move);
    moves.push({ x: move.x, y: move.y, action: move.action });
  }
  return {
    key,
    beach,
    history: [],
    moves,
    phase: 'edit',
    tide: null,
    status: '',
    tides: readTides(puzzle.date),
  };
}

export type Settled = { matched: boolean; moves: Move[]; tides: number };

export type GameOptions = {
  puzzle: Puzzle;
  /** Called once each time a tide finishes flowing. */
  onSettle?: (settled: Settled) => void;
  /** Strokes to apply immediately (preview screenshots only). */
  presolve?: readonly Move[];
};

export function useGame({ puzzle, presolve, onSettle }: GameOptions) {
  const onSettleRef = useRef(onSettle);
  useEffect(() => {
    onSettleRef.current = onSettle;
  }, [onSettle]);
  const key = `${puzzle.date}:${presolve?.length ?? 0}`;
  const [session, setSession] = useState<Session>(() => freshSession(puzzle, presolve, key));
  const [tool, setTool] = useState<Tool>('dig');
  const [showGhost, setShowGhost] = useState(false);
  const flowTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  let current = session;
  if (session.key !== key) {
    current = freshSession(puzzle, presolve, key);
    setSession(current);
  }

  useEffect(() => {
    return () => {
      if (flowTimer.current) {
        clearTimeout(flowTimer.current);
      }
    };
  }, []);

  const shovelsLeft = puzzle.budget - current.moves.length;
  const canEdit = current.phase === 'edit';

  const shovel = useCallback(
    (x: number, y: number) => {
      setSession((prev) => {
        if (prev.phase !== 'edit') {
          return prev;
        }
        const result = tryShovel(prev.beach, x, y, tool);
        if (!result.ok) {
          return { ...prev, status: result.reason };
        }
        if (prev.moves.length >= puzzle.budget) {
          return {
            ...prev,
            status: 'The shovel is worn down for today. Undo a stroke, or call the tide.',
          };
        }
        return {
          ...prev,
          history: [...prev.history, prev.beach],
          beach: result.beach,
          moves: [...prev.moves, result.move],
          status: '',
        };
      });
    },
    [puzzle.budget, tool]
  );

  const undo = useCallback(() => {
    setSession((prev) => {
      const previous = prev.history[prev.history.length - 1];
      if (prev.phase !== 'edit' || !previous) {
        return prev;
      }
      return {
        ...prev,
        beach: previous,
        history: prev.history.slice(0, -1),
        moves: prev.moves.slice(0, -1),
        status: '',
      };
    });
  }, []);

  const reset = useCallback(() => {
    if (flowTimer.current) {
      clearTimeout(flowTimer.current);
    }
    setSession((prev) => ({ ...freshSession(puzzle, undefined, prev.key), status: 'A fresh beach.' }));
  }, [puzzle]);

  const recede = useCallback(() => {
    if (flowTimer.current) {
      clearTimeout(flowTimer.current);
    }
    setSession((prev) => ({
      ...prev,
      phase: 'edit',
      tide: null,
      status: prev.tide?.matches ? 'The sea recedes. Dig for fun.' : 'The sea recedes. Try another cut.',
    }));
  }, []);

  const callTide = useCallback(() => {
    setSession((prev) => {
      if (prev.phase !== 'edit') {
        return prev;
      }
      const result = simulateTide(prev.beach, puzzle.stencil);
      const maxDist = result.distance.reduce((max, d) => Math.max(max, d), 0);
      const duration = Math.min(1700, 480 + maxDist * 90);
      const tides = prev.tides + 1;
      writeTides(puzzle.date, tides);
      if (flowTimer.current) {
        clearTimeout(flowTimer.current);
      }
      const settled: Settled = { matched: result.matches, moves: prev.moves, tides };
      flowTimer.current = setTimeout(() => {
        onSettleRef.current?.(settled);
        setSession((later) => {
          if (later.phase !== 'flowing') {
            return later;
          }
          const matched = later.tide?.matches === true;
          const spills = later.tide?.extra.length ?? 0;
          const dry = later.tide?.missing.length ?? 0;
          const status = matched
            ? later.moves.length <= puzzle.par
              ? 'The sea drew the mark, on par.'
              : 'The sea drew the mark.'
            : missMessage(spills, dry);
          return { ...later, phase: 'settled', status };
        });
      }, duration);
      return { ...prev, tide: result, phase: 'flowing', status: 'The tide is coming in\u2026', tides };
    });
  }, [puzzle.date, puzzle.par, puzzle.stencil]);

  return {
    puzzle,
    beach: current.beach,
    tool,
    setTool,
    moves: current.moves,
    shovelsLeft,
    phase: current.phase,
    tide: current.tide,
    tides: current.tides,
    showGhost,
    setShowGhost,
    status: current.status,
    canEdit,
    shovel,
    undo,
    reset,
    recede,
    callTide,
  } as const;
}

function missMessage(spills: number, dry: number): string {
  const parts: string[] = [];
  if (spills > 0) parts.push(`${spills} cell${spills === 1 ? '' : 's'} flooded past the mark`);
  if (dry > 0) parts.push(`${dry} still dry`);
  return `The tide missed: ${parts.join(', ')}.`;
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function weekdayLabel(date: string, weekday: string): string {
  const day = Number(date.slice(8, 10));
  const month = Number(date.slice(5, 7));
  const pretty = weekday.charAt(0).toUpperCase() + weekday.slice(1, 3);
  return `${pretty} ${day} ${MONTHS[month - 1] ?? ''}`;
}
