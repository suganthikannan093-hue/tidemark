import { describe, expect, it } from 'vitest';
import type { Point } from '../engine';
import {
  SHED_HEIGHT,
  SHED_WIDTH,
  applyShedReview,
  createMemoryStore,
  listShed,
  readShedReviewValues,
  reviewShedStencil,
  shedReviewForm,
  shedReviewOptionLabel,
  stencilIdFor,
  submitShedStencil,
  weekMonday,
} from './index';

const FRIDAY = '2026-12-04';
const alice = { userId: 't2_alice', username: 'alice' };
const bob = { userId: 't2_bob', username: 'bob' };
const MARK_A: Point[] = [
  { x: 3, y: 7 },
  { x: 4, y: 7 },
  { x: 5, y: 7 },
  { x: 4, y: 6 },
  { x: 4, y: 5 },
];
const MARK_B: Point[] = [
  { x: 1, y: 7 },
  { x: 2, y: 7 },
  { x: 1, y: 6 },
  { x: 2, y: 6 },
  { x: 2, y: 5 },
  { x: 3, y: 5 },
];

async function hangTwo(store: ReturnType<typeof createMemoryStore>) {
  await submitShedStencil(store, {
    today: FRIDAY,
    player: alice,
    width: SHED_WIDTH,
    height: SHED_HEIGHT,
    shape: MARK_A,
    now: 1,
  });
  await submitShedStencil(store, {
    today: FRIDAY,
    player: bob,
    width: SHED_WIDTH,
    height: SHED_HEIGHT,
    shape: MARK_B,
    now: 2,
  });
  const week = weekMonday(FRIDAY);
  return {
    aliceId: stencilIdFor(week, alice.userId),
    bobId: stencilIdFor(week, bob.userId),
  };
}

describe('shed review form', () => {
  it('returns nothing when the shed is empty', () => {
    expect(shedReviewForm([])).toBeUndefined();
  });

  it('lists hung and taken-down marks and reads select values as strings or arrays', async () => {
    const store = createMemoryStore();
    const { aliceId, bobId } = await hangTwo(store);
    await reviewShedStencil(store, {
      today: FRIDAY,
      stencilId: bobId,
      action: 'reject',
      isModerator: true,
    });
    const listed = await listShed(store, {
      today: FRIDAY,
      player: undefined,
      isModerator: true,
    });
    const form = shedReviewForm(listed.stencils);
    expect(form).toBeDefined();
    if (!form) return;
    expect(form.title).toBe('Review the Stencil Shed');
    expect(form.fields[0]?.name).toBe('stencilId');
    const options = form.fields[0]?.options ?? [];
    expect(options.map((o) => o.value).sort()).toEqual([aliceId, bobId].sort());
    expect(options.some((o) => o.label.includes('taken down'))).toBe(true);
    expect(options.some((o) => o.label.includes('hanging'))).toBe(true);
    expect(shedReviewOptionLabel(listed.stencils.find((s) => s.id === bobId)!)).toMatch(
      /u\/bob.*taken down/
    );

    expect(readShedReviewValues({ stencilId: aliceId, action: 'reject' })).toEqual({
      ok: true,
      stencilId: aliceId,
      action: 'reject',
    });
    expect(readShedReviewValues({ stencilId: [bobId], action: ['restore'] })).toEqual({
      ok: true,
      stencilId: bobId,
      action: 'restore',
    });
    expect(readShedReviewValues({ stencilId: aliceId, action: 'nope' }).ok).toBe(false);
    expect(readShedReviewValues({}).ok).toBe(false);
  });

  it('takes a mark down and restores it from form values, and leaves a mark unchanged', async () => {
    const store = createMemoryStore();
    const { aliceId, bobId } = await hangTwo(store);

    const left = await applyShedReview(store, {
      today: FRIDAY,
      values: { stencilId: aliceId, action: 'leave' },
      isModerator: true,
    });
    expect(left.status).toBe('ok');
    expect(left.stencils.find((s) => s.id === aliceId)?.rejected).toBeFalsy();

    const taken = await applyShedReview(store, {
      today: FRIDAY,
      values: { stencilId: [aliceId], action: ['reject'] },
      isModerator: true,
    });
    expect(taken.status).toBe('ok');
    expect(taken.message).toMatch(/Took down u\/alice/);
    expect(taken.stencils.find((s) => s.id === aliceId)?.rejected).toBe(true);

    const already = await applyShedReview(store, {
      today: FRIDAY,
      values: { stencilId: aliceId, action: 'reject' },
      isModerator: true,
    });
    expect(already.status).toBe('ok');
    expect(already.message).toMatch(/already taken down/);

    const hanging = await applyShedReview(store, {
      today: FRIDAY,
      values: { stencilId: bobId, action: 'restore' },
      isModerator: true,
    });
    expect(hanging.status).toBe('ok');
    expect(hanging.message).toMatch(/already hanging/);

    const restored = await applyShedReview(store, {
      today: FRIDAY,
      values: { stencilId: aliceId, action: 'restore' },
      isModerator: true,
    });
    expect(restored.status).toBe('ok');
    expect(restored.message).toMatch(/Restored u\/alice/);
    expect(restored.stencils.find((s) => s.id === aliceId)?.rejected).toBeFalsy();

    const publicList = await listShed(store, {
      today: FRIDAY,
      player: bob,
      isModerator: false,
    });
    expect(publicList.stencils.map((s) => s.username).sort()).toEqual(['alice', 'bob']);
  });

  it('rejects a stranger and a missing mark', async () => {
    const store = createMemoryStore();
    const { aliceId } = await hangTwo(store);
    const stranger = await applyShedReview(store, {
      today: FRIDAY,
      values: { stencilId: aliceId, action: 'reject' },
      isModerator: false,
    });
    expect(stranger).toMatchObject({ status: 'error', stencils: [] });
    const missing = await applyShedReview(store, {
      today: FRIDAY,
      values: { stencilId: 'mmissing', action: 'reject' },
      isModerator: true,
    });
    expect(missing.status).toBe('error');
    expect(missing.message).toMatch(/no longer in the shed/);
  });
});
