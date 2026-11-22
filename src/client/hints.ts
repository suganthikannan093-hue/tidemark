/** First-play onboarding. Dismissed state lives only on this device. */

export const HINTS_KEY = 'tidemark:hints:v1';

export type HintStep = {
  title: string;
  body: string;
};

export const HINT_STEPS: readonly HintStep[] = [
  {
    title: "Today's mark",
    body: 'The little chart is the shape the sea should leave. The wet sand has to match it exactly.',
  },
  {
    title: 'Dig or raise',
    body: 'Tap a dune to dig a channel, or switch to Raise to build one back. Rocks cannot be moved.',
  },
  {
    title: 'Call the tide',
    body: 'Hold chart traces the mark over the beach. When you are ready, call the tide — water floods up from the southern sea. Your first matching tide is your official result.',
  },
];

export function shouldShowHints(options: {
  dismissed: boolean;
  official: boolean;
  isToday: boolean;
  force?: boolean;
}): boolean {
  if (options.force) return true;
  return options.isToday && !options.dismissed && !options.official;
}

export function readHintsDismissed(): boolean {
  try {
    return localStorage.getItem(HINTS_KEY) === '1';
  } catch {
    return false;
  }
}

export function writeHintsDismissed(): void {
  try {
    localStorage.setItem(HINTS_KEY, '1');
  } catch {
    // Storage can be unavailable inside some webviews.
  }
}
