import { reddit } from '@devvit/web/server';
import { generatePuzzle, puzzleSummary, utcToday } from '../../shared/engine';

export const createDailyPost = async (date: string = utcToday()) => {
  const puzzle = generatePuzzle(date);
  const title = `Tidemark · ${prettyDate(date)} — today's tide is in`;
  const post = await reddit.submitCustomPost({
    title,
    textFallback: {
      text: `${puzzleSummary(puzzle)}\n\nOpen the post to dig channels, raise dunes, and call the tide.`,
    },
  });
  return { post, puzzle };
};

function prettyDate(date: string): string {
  const year = Number(date.slice(0, 4));
  const month = Number(date.slice(5, 7));
  const day = Number(date.slice(8, 10));
  const utc = new Date(Date.UTC(year, month - 1, day));
  return new Intl.DateTimeFormat('en-GB', {
    weekday: 'long',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(utc);
}
