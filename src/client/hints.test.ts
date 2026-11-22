import { describe, expect, it } from 'vitest';
import { HINT_STEPS, shouldShowHints } from './hints';

describe('first-play hints', () => {
  it('has three short steps that name the mark, the shovel, and the tide', () => {
    expect(HINT_STEPS).toHaveLength(3);
    expect(HINT_STEPS.map((step) => step.title)).toEqual([
      "Today's mark",
      'Dig or raise',
      'Call the tide',
    ]);
    for (const step of HINT_STEPS) {
      expect(step.body.length).toBeGreaterThan(20);
      expect(step.body.length).toBeLessThan(280);
    }
  });

  it('shows on a fresh today post, and not once dismissed or already official', () => {
    expect(
      shouldShowHints({ dismissed: false, official: false, isToday: true })
    ).toBe(true);
    expect(
      shouldShowHints({ dismissed: true, official: false, isToday: true })
    ).toBe(false);
    expect(
      shouldShowHints({ dismissed: false, official: true, isToday: true })
    ).toBe(false);
    expect(
      shouldShowHints({ dismissed: false, official: false, isToday: false })
    ).toBe(false);
  });

  it('can be forced on, even on an archive post', () => {
    expect(
      shouldShowHints({
        dismissed: true,
        official: true,
        isToday: false,
        force: true,
      })
    ).toBe(true);
  });
});
