export type {
  Beach,
  BeachCell,
  CellHeight,
  CellKind,
  CertifyFail,
  CertifyOk,
  CertifyResult,
  DifficultyConfig,
  GenerateOptions,
  IntRange,
  Move,
  Point,
  Puzzle,
  ShovelAction,
  StarCount,
  Stencil,
  TideResult,
  Tool,
  UgcAccept,
  UgcReject,
  UgcValidation,
  WeekdayName,
} from './types';

export { rngFromSeed, rngInt, rngPick, rngRange, rngShuffle } from './prng';
export type { Rng } from './prng';

export {
  CARDINALS,
  DATE_PATTERN,
  cellAt,
  cloneBeach,
  countTrue,
  emptyWetMask,
  fingerprintBeach,
  fingerprintStencil,
  idx,
  inBounds,
  isBlocked,
  isDateString,
  isLowSand,
  makeBeach,
  maskToPoints,
  masksEqual,
  neighbors4,
  pointsToMask,
  samePoints,
  setHeight,
  stencilFromPoints,
  stencilPoints,
  touchesSea,
  weekdayIndex,
  utcToday,
} from './grid';

export {
  compareTide,
  floodTide,
  isRealizableStencil,
  simulateTide,
  tideMatches,
} from './flood';

export {
  WEEKDAY_DIFFICULTY,
  difficultyForDate,
  weekdayName,
  weekdayNames,
} from './difficulty';

export {
  applyMove,
  applyMoves,
  certifyPuzzle,
  exhaustivePar,
  tryShovel,
} from './solver';

export { starCount } from './stars';
export { generatePuzzle, generatePuzzleOrThrow } from './generator';
export { validateUgc } from './validator';
export type { UgcShapeInput } from './validator';
export { formatResultCard, puzzleSummary, renderStencilArt } from './card';
export { SHAPE_TEMPLATES } from './shapes';
