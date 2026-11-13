import { maskToPoints } from './grid';
import { starCount } from './stars';
import type { Puzzle, StarCount, Stencil } from './types';

const STAR_GLYPH = '*';
const EMPTY_STAR = '-';
const WET = '#';
const DRY = '.';

export function formatResultCard(input: {
  date: string;
  moves: number;
  par: number;
  budget: number;
  matched: boolean;
  stencil: Stencil;
  practice?: boolean;
}): { text: string; stars: StarCount } {
  const stars = starCount(input.moves, input.par, input.budget, input.matched);
  const starLine = STAR_GLYPH.repeat(stars) + EMPTY_STAR.repeat(3 - stars);
  const mode = input.practice ? 'practice' : "today's tide";
  const outcome = input.matched
    ? `${input.moves} shovel${input.moves === 1 ? '' : 's'} · par ${input.par}`
    : 'the tide missed the mark';
  const art = renderStencilArt(input.stencil);
  const text = [
    `Tidemark · ${input.date}`,
    `${starLine}  ${outcome}`,
    `(${mode})`,
    '',
    art,
  ].join('\n');
  return { text, stars };
}

export function renderStencilArt(stencil: Stencil): string {
  const lines: string[] = [];
  for (let y = 0; y < stencil.height; y += 1) {
    let line = '';
    for (let x = 0; x < stencil.width; x += 1) {
      const wet = stencil.wet[y * stencil.width + x] === true;
      line += wet ? WET : DRY;
    }
    lines.push(line);
  }
  return lines.join('\n');
}

export function puzzleSummary(puzzle: Puzzle): string {
  const cells = maskToPoints(puzzle.stencil.wet, puzzle.stencil.width).length;
  return `Tidemark · ${puzzle.date} · ${puzzle.weekday} · ${puzzle.beach.width}×${puzzle.beach.height} · mark ${cells} · par ${puzzle.par} · budget ${puzzle.budget}`;
}
