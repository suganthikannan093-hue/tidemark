import type { Move, Point, Puzzle, StarCount } from './engine';

/** A rock carried into today's beach from yesterday's most-shelled stamp. */
export type HeritageRock = Point & {
  from: string;
  shells: number;
  sourceDate: string;
};

export type OfficialResult = {
  date: string;
  moves: number;
  par: number;
  stars: StarCount;
  /** How many times the player called the tide before it matched. */
  tides: number;
  matched: true;
};

export type CommunityStats = {
  players: number;
  onPar: number;
  /** Shovel counts and how many official tides used each. Sorted by moves. */
  histogram: { moves: number; count: number }[];
};

export type InitResponse = {
  type: 'init';
  postId: string;
  username: string;
  /** The date of the puzzle in this post. */
  date: string;
  /** Today's UTC date on the server. */
  today: string;
  /** Only today's post accepts official tides; older posts are archive practice. */
  isToday: boolean;
  /** The solution is stripped before it leaves the server. */
  puzzle: Puzzle;
  heritage?: HeritageRock;
  official?: OfficialResult;
  streak: number;
  bestStreak: number;
  shared: boolean;
  stats: CommunityStats;
  special?: TideSpecial;
  isModerator?: boolean;
  /** Open this sheet on load (moderator review deep-link, or preview). */
  openSheet?: 'coast' | 'shed';
};

export type CommitRequest = {
  date: string;
  moves: Move[];
  tides: number;
};

export type CommitResponse =
  | {
      type: 'commit';
      status: 'accepted' | 'already';
      result: OfficialResult;
      streak: number;
      bestStreak: number;
      stats: CommunityStats;
    }
  | {
      type: 'commit';
      status: 'rejected';
      message: string;
    };

export type ShareCommentRequest = {
  date: string;
};

export type ShareCommentResponse =
  | { type: 'share'; status: 'ok'; text: string }
  | { type: 'share'; status: 'error'; message: string };

export type CoastlineStamp = {
  id: string;
  username: string;
  stars: StarCount;
  moves: number;
  tides: number;
  /** The player's shovel strokes, drawn on the shared beach. */
  strokes: Move[];
  shells: number;
  mine: boolean;
  shelledByMe: boolean;
};

export type CoastlineResponse = {
  type: 'coastline';
  date: string;
  stamps: CoastlineStamp[];
  shellsLeft: number;
  total: number;
};

export type ShellRequest = {
  date: string;
  stampId: string;
};

export type ShellResponse =
  | { type: 'shell'; status: 'ok'; stampId: string; shells: number; shellsLeft: number }
  | { type: 'shell'; status: 'error'; message: string };

export type ErrorResponse = {
  status: 'error';
  message: string;
};

/** Saturday community tide or Sunday spring tide metadata, frozen with the puzzle. */
export type TideSpecial = {
  kind: 'community' | 'spring';
  label: string;
  /** Username of the player whose shed mark became the weekend tide. */
  author?: string;
};

export type ShedStencil = {
  id: string;
  username: string;
  width: number;
  height: number;
  shape: Point[];
  par: number;
  shells: number;
  mine: boolean;
  shelledByMe: boolean;
  featured: boolean;
  rejected?: boolean;
};

export type ShedResponse = {
  type: 'shed';
  week: string;
  today: string;
  canSubmit: boolean;
  submitted: boolean;
  shellsLeft: number;
  stencils: ShedStencil[];
  isModerator: boolean;
};

export type SubmitShedRequest = {
  width: number;
  height: number;
  shape: Point[];
};

export type SubmitShedResponse =
  | { type: 'shed-submit'; status: 'ok'; stencil: ShedStencil }
  | { type: 'shed-submit'; status: 'error'; message: string };

export type ShedShellRequest = {
  stencilId: string;
};

export type ReviewShedRequest = {
  stencilId: string;
  action: 'reject' | 'restore';
};

export type ReviewShedResponse =
  | { type: 'shed-review'; status: 'ok'; stencilId: string; action: 'reject' | 'restore' }
  | { type: 'shed-review'; status: 'error'; message: string };
