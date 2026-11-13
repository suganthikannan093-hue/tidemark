/** A grid coordinate. Origin is the top-left: x grows east, y grows south toward the sea. */
export type Point = {
  x: number;
  y: number;
};

export type CellHeight = 'low' | 'high';

export type CellKind = 'sand' | 'rock';

export type BeachCell = {
  x: number;
  y: number;
  kind: CellKind;
  /** Ignored for rocks, which always block the tide. */
  height: CellHeight;
};

export type Beach = {
  width: number;
  height: number;
  /** Row-major, index = y * width + x. The last row (y = height - 1) touches the sea. */
  cells: BeachCell[];
};

export type Stencil = {
  width: number;
  height: number;
  /** True if this cell must be wet after the tide. Length is width * height. */
  wet: boolean[];
};

export type ShovelAction = 'dig' | 'raise';

export type Move = {
  x: number;
  y: number;
  action: ShovelAction;
};

export type Tool = ShovelAction;

export type WeekdayName =
  | 'sunday'
  | 'monday'
  | 'tuesday'
  | 'wednesday'
  | 'thursday'
  | 'friday'
  | 'saturday';

export type IntRange = {
  min: number;
  max: number;
};

export type DifficultyConfig = {
  name: WeekdayName;
  width: number;
  height: number;
  target: IntRange;
  fills: IntRange;
  decoys: IntRange;
  isolated: IntRange;
  rocks: IntRange;
  slack: number;
  par: IntRange;
};

export type Puzzle = {
  date: string;
  weekday: WeekdayName;
  weekdayIndex: number;
  beach: Beach;
  stencil: Stencil;
  par: number;
  budget: number;
  /** An optimal shovel sequence, for tests and (later) hints. */
  solution: Move[];
};

export type TideResult = {
  wet: boolean[];
  matches: boolean;
  extra: Point[];
  missing: Point[];
  /** BFS distance from the sea for every wet cell, used to animate the flood. */
  distance: number[];
};

export type CertifyOk = {
  ok: true;
  solvable: true;
  par: number;
  moves: Move[];
};

export type CertifyFail = {
  ok: false;
  solvable: false;
  reason: string;
};

export type CertifyResult = CertifyOk | CertifyFail;

export type UgcAccept = {
  ok: true;
  reason: 'valid';
  par: number;
  beach: Beach;
  stencil: Stencil;
  solution: Move[];
};

export type UgcReject = {
  ok: false;
  reason: string;
};

export type UgcValidation = UgcAccept | UgcReject;

export type GenerateOptions = {
  /** Rocks inherited from yesterday's top coastline stamp. */
  heritageRocks?: Point[];
  /** Override the weekday difficulty table (tests). */
  difficulty?: DifficultyConfig;
};

export type StarCount = 0 | 1 | 2 | 3;
