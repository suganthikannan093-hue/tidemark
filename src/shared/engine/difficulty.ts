import { weekdayIndex } from './grid';
import type { DifficultyConfig, WeekdayName } from './types';

const WEEKDAY_NAMES: readonly WeekdayName[] = [
  'sunday',
  'monday',
  'tuesday',
  'wednesday',
  'thursday',
  'friday',
  'saturday',
];

/**
 * Weekday difficulty curve. Monday is a short first-tide; difficulty climbs
 * through Friday; the weekend boards are larger and tighter on budget.
 *
 * Daily puzzles are keyed by the UTC date so every player shares one tide.
 */
export const WEEKDAY_DIFFICULTY: Record<WeekdayName, DifficultyConfig> = {
  monday: {
    name: 'monday',
    width: 6,
    height: 7,
    target: { min: 8, max: 12 },
    fills: { min: 2, max: 3 },
    decoys: { min: 1, max: 2 },
    isolated: { min: 0, max: 2 },
    rocks: { min: 1, max: 2 },
    slack: 2,
    par: { min: 3, max: 6 },
  },
  tuesday: {
    name: 'tuesday',
    width: 7,
    height: 8,
    target: { min: 10, max: 16 },
    fills: { min: 3, max: 4 },
    decoys: { min: 2, max: 3 },
    isolated: { min: 1, max: 2 },
    rocks: { min: 2, max: 3 },
    slack: 2,
    par: { min: 5, max: 8 },
  },
  wednesday: {
    name: 'wednesday',
    width: 8,
    height: 8,
    target: { min: 12, max: 20 },
    fills: { min: 4, max: 5 },
    decoys: { min: 3, max: 4 },
    isolated: { min: 2, max: 3 },
    rocks: { min: 3, max: 4 },
    slack: 1,
    par: { min: 7, max: 10 },
  },
  thursday: {
    name: 'thursday',
    width: 8,
    height: 9,
    target: { min: 16, max: 24 },
    fills: { min: 5, max: 6 },
    decoys: { min: 4, max: 5 },
    isolated: { min: 2, max: 4 },
    rocks: { min: 3, max: 5 },
    slack: 1,
    par: { min: 9, max: 12 },
  },
  friday: {
    name: 'friday',
    width: 9,
    height: 9,
    target: { min: 18, max: 28 },
    fills: { min: 6, max: 8 },
    decoys: { min: 5, max: 6 },
    isolated: { min: 3, max: 5 },
    rocks: { min: 4, max: 6 },
    slack: 0,
    par: { min: 11, max: 15 },
  },
  saturday: {
    name: 'saturday',
    width: 9,
    height: 10,
    target: { min: 20, max: 32 },
    fills: { min: 6, max: 8 },
    decoys: { min: 5, max: 7 },
    isolated: { min: 3, max: 6 },
    rocks: { min: 5, max: 8 },
    slack: 0,
    par: { min: 11, max: 16 },
  },
  sunday: {
    name: 'sunday',
    width: 10,
    height: 10,
    target: { min: 22, max: 36 },
    fills: { min: 7, max: 10 },
    decoys: { min: 6, max: 8 },
    isolated: { min: 4, max: 6 },
    rocks: { min: 6, max: 10 },
    slack: 0,
    par: { min: 13, max: 18 },
  },
};

export function weekdayName(date: string): WeekdayName {
  const index = weekdayIndex(date);
  const name = WEEKDAY_NAMES[index];
  return name ?? 'monday';
}

export function difficultyForDate(date: string): DifficultyConfig {
  return WEEKDAY_DIFFICULTY[weekdayName(date)];
}

export function weekdayNames(): readonly WeekdayName[] {
  return WEEKDAY_NAMES;
}
