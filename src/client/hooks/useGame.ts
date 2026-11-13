import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  applyMove,
  cloneBeach,
  formatResultCard,
  generatePuzzle,
  isDateString,
  simulateTide,
  starCount,
  tryShovel,
  utcToday,
  type Beach,
  type Move,
  type Puzzle,
  type StarCount,
  type TideResult,
  type Tool,
} from '../../shared/engine';

const STORAGE_PREFIX = 'tidemark:official:';

export type Phase = 'edit' | 'flowing' | 'settled';

export type OfficialLocal = {
  date: string;
  moves: number;
  par: number;
  stars: StarCount;
  matched: true;
};

type Session = {
  date: string;
  autoSolve: boolean;
  beach: Beach;
  history: Beach[];
  moves: Move[];
  phase: Phase;
  tide: TideResult | null;
  status: string;
  official: OfficialLocal | undefined;
  copied: boolean;
};

function readOfficial(date: string): OfficialLocal | undefined {
  if (typeof localStorage === 'undefined') {
    return undefined;
  }
  try {
    const raw = localStorage.getItem(STORAGE_PREFIX + date);
    if (!raw) {
      return undefined;
    }
    return JSON.parse(raw) as OfficialLocal;
  } catch {
    return undefined;
  }
}

function writeOfficial(result: OfficialLocal): void {
  if (typeof localStorage === 'undefined') {
    return;
  }
  localStorage.setItem(STORAGE_PREFIX + result.date, JSON.stringify(result));
}

function parseDateParam(): string | undefined {
  if (typeof window === 'undefined') {
    return undefined;
  }
  const value = new URLSearchParams(window.location.search).get('date');
  if (value && isDateString(value)) {
    return value;
  }
  return undefined;
}

function freshSession(puzzle: Puzzle, autoSolve: boolean): Session {
  let beach = cloneBeach(puzzle.beach);
  let moves: Move[] = [];
  if (autoSolve) {
    for (const move of puzzle.solution) {
      beach = applyMove(beach, move);
    }
    moves = puzzle.solution.map((move) => ({ x: move.x, y: move.y, action: move.action }));
  }
  return {
    date: puzzle.date,
    autoSolve,
    beach,
    history: [],
    moves,
    phase: 'edit',
    tide: null,
    status: '',
    official: readOfficial(puzzle.date),
    copied: false,
  };
}

export type GameOptions = {
  date?: string;
  /** Apply the optimal solution immediately (preview / screenshots). */
  autoSolve?: boolean;
};

export function useGame(options: GameOptions = {}) {
  const date = options.date ?? parseDateParam() ?? utcToday();
  const autoSolve = options.autoSolve === true;
  const puzzle: Puzzle = useMemo(() => generatePuzzle(date), [date]);

  const [session, setSession] = useState<Session>(() => freshSession(puzzle, autoSolve));
  const [tool, setTool] = useState<Tool>('dig');
  const [showGhost, setShowGhost] = useState(false);
  const flowTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  let current = session;
  if (session.date !== puzzle.date || session.autoSolve !== autoSolve) {
    current = freshSession(puzzle, autoSolve);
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
      if (prev.phase !== 'edit' || prev.history.length === 0) {
        return prev;
      }
      const previous = prev.history[prev.history.length - 1];
      if (!previous) {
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
    setSession(freshSession(puzzle, false));
  }, [puzzle]);

  const recede = useCallback(() => {
    if (flowTimer.current) {
      clearTimeout(flowTimer.current);
    }
    setSession((prev) => ({
      ...prev,
      phase: 'edit',
      tide: null,
      status: 'The sea recedes. Try another cut.',
    }));
  }, []);

  const callTide = useCallback(() => {
    setSession((prev) => {
      if (prev.phase === 'flowing') {
        return prev;
      }
      const result = simulateTide(prev.beach, puzzle.stencil);
      const maxDist = result.distance.reduce((max, d) => Math.max(max, d), 0);
      const duration = Math.min(1600, 420 + maxDist * 90);
      if (flowTimer.current) {
        clearTimeout(flowTimer.current);
      }
      flowTimer.current = setTimeout(() => {
        setSession((later) => {
          if (later.phase !== 'flowing') {
            return later;
          }
          const matched = later.tide?.matches === true;
          const missSpill = later.tide?.extra.length ?? 0;
          const missDry = later.tide?.missing.length ?? 0;
          const status = matched
            ? later.moves.length <= puzzle.par
              ? 'The sea drew the mark, on par.'
              : 'The sea drew the mark.'
            : `The tide missed — ${missSpill} spill${missSpill === 1 ? '' : 's'}, ${missDry} still dry.`;
          return { ...later, phase: 'settled', status };
        });
      }, duration);
      return {
        ...prev,
        tide: result,
        phase: 'flowing',
        status: 'The tide is coming in…',
      };
    });
  }, [puzzle.par, puzzle.stencil]);

  const commitOfficial = useCallback(() => {
    setSession((prev) => {
      if (!prev.tide?.matches || prev.official) {
        return prev;
      }
      if (prev.moves.length > puzzle.budget) {
        return prev;
      }
      const stars = starCount(prev.moves.length, puzzle.par, puzzle.budget, true);
      const official: OfficialLocal = {
        date: puzzle.date,
        moves: prev.moves.length,
        par: puzzle.par,
        stars,
        matched: true,
      };
      writeOfficial(official);
      return { ...prev, official, status: "Today's tide is committed." };
    });
  }, [puzzle.budget, puzzle.date, puzzle.par]);

  const card = useMemo(() => {
    if (!current.tide?.matches) {
      return undefined;
    }
    return formatResultCard({
      date: puzzle.date,
      moves: current.moves.length,
      par: puzzle.par,
      budget: puzzle.budget,
      matched: true,
      stencil: puzzle.stencil,
      practice: current.official === undefined,
    });
  }, [
    current.moves.length,
    current.official,
    current.tide,
    puzzle.budget,
    puzzle.date,
    puzzle.par,
    puzzle.stencil,
  ]);

  const shareText = useCallback(async () => {
    const text = card?.text;
    if (!text) {
      return false;
    }
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(text);
        setSession((prev) => ({
          ...prev,
          copied: true,
          status: 'Result copied. On Reddit, “Share as a comment” will post it as you.',
        }));
        return true;
      }
    } catch {
      // fall through
    }
    setSession((prev) => ({ ...prev, status: 'Copy is unavailable in this browser.' }));
    return false;
  }, [card]);

  return {
    date,
    puzzle,
    beach: current.beach,
    tool,
    setTool,
    moves: current.moves,
    shovelsLeft,
    phase: current.phase,
    tide: current.tide,
    showGhost,
    setShowGhost,
    official: current.official,
    status: current.status,
    copied: current.copied,
    card,
    canEdit,
    shovel,
    undo,
    reset,
    recede,
    callTide,
    commitOfficial,
    shareText,
  } as const;
}

export function weekdayLabel(date: string, weekday: string): string {
  const day = Number(date.slice(8, 10));
  const month = Number(date.slice(5, 7));
  const months = [
    'Jan',
    'Feb',
    'Mar',
    'Apr',
    'May',
    'Jun',
    'Jul',
    'Aug',
    'Sep',
    'Oct',
    'Nov',
    'Dec',
  ];
  const monthName = months[month - 1] ?? '';
  const pretty = weekday.charAt(0).toUpperCase() + weekday.slice(1);
  return `${pretty} ${day} ${monthName}`;
}
