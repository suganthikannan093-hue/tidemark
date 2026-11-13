import type { Move, Point, Puzzle, StarCount } from './engine';

export type InitResponse = {
  type: 'init';
  postId: string;
  username: string;
  date: string;
  puzzle: Puzzle;
  alreadyCommitted: boolean;
  official?: OfficialResult;
  streak: number;
};

export type OfficialResult = {
  date: string;
  moves: number;
  par: number;
  stars: StarCount;
  matched: true;
};

export type CommitRequest = {
  date: string;
  moves: Move[];
};

export type CommitResponse =
  | {
      type: 'commit';
      status: 'accepted';
      result: OfficialResult;
      card: string;
    }
  | {
      type: 'commit';
      status: 'rejected';
      message: string;
    }
  | {
      type: 'commit';
      status: 'already';
      result: OfficialResult;
      card: string;
    };

export type ShareCommentRequest = {
  date: string;
  text: string;
};

export type ShareCommentResponse =
  | { type: 'share'; status: 'ok' }
  | { type: 'share'; status: 'error'; message: string };

export type CoastlineStamp = {
  id: string;
  username: string;
  stars: StarCount;
  moves: number;
  shells: number;
  wet: Point[];
};

export type CoastlineResponse = {
  type: 'coastline';
  date: string;
  stamps: CoastlineStamp[];
  heritageRocks: Point[];
};

export type ErrorResponse = {
  status: 'error';
  message: string;
};
