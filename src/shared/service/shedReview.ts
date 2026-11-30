import type { ShedStencil } from '../api';
import { listShed, reviewShedStencil } from './shed';
import type { TideStore } from './store';

export type ShedReviewAction = 'reject' | 'restore' | 'leave';

export type ShedReviewFormField = {
  type: 'select';
  name: string;
  label: string;
  helpText?: string;
  required?: boolean;
  defaultValue?: string[];
  options: { label: string; value: string }[];
};

export type ShedReviewForm = {
  title: string;
  description: string;
  acceptLabel: string;
  cancelLabel: string;
  fields: ShedReviewFormField[];
};

export type ShedReviewValues = Record<string, unknown>;

/** Build a moderator form that lists hung and taken-down marks. */
export function shedReviewForm(stencils: readonly ShedStencil[]): ShedReviewForm | undefined {
  if (stencils.length === 0) {
    return undefined;
  }
  const options = stencils.map((mark) => ({
    label: shedReviewOptionLabel(mark),
    value: mark.id,
  }));
  const markField: ShedReviewFormField = {
    type: 'select',
    name: 'stencilId',
    label: 'Mark',
    required: true,
    options,
  };
  const first = stencils[0];
  if (first) {
    markField.defaultValue = [first.id];
  }
  return {
    title: 'Review the Stencil Shed',
    description:
      'Take down a mark to hide it from the gallery and the weekend tide. Restore it if it should hang again. This does not open the post.',
    acceptLabel: 'Apply',
    cancelLabel: 'Close',
    fields: [
      markField,
      {
        type: 'select',
        name: 'action',
        label: 'Action',
        required: true,
        defaultValue: ['leave'],
        helpText: 'Choose take down or restore, then apply. You can review another mark after.',
        options: [
          { label: 'Leave as it is', value: 'leave' },
          { label: 'Take down', value: 'reject' },
          { label: 'Restore', value: 'restore' },
        ],
      },
    ],
  };
}

export function shedReviewOptionLabel(mark: ShedStencil): string {
  const state = mark.rejected
    ? 'taken down'
    : mark.featured
      ? 'weekend tide'
      : 'hanging';
  const shells =
    mark.shells === 1 ? '1 shell' : `${mark.shells} shells`;
  return `u/${mark.username} · par ${mark.par} · ${shells} · ${state}`;
}

export function readShedReviewValues(
  values: ShedReviewValues
): { ok: true; stencilId: string; action: ShedReviewAction } | { ok: false; message: string } {
  const stencilId = firstString(values.stencilId);
  const action = firstString(values.action);
  if (!stencilId) {
    return { ok: false, message: 'Choose a mark to review.' };
  }
  if (action !== 'reject' && action !== 'restore' && action !== 'leave') {
    return { ok: false, message: 'Choose take down, restore, or leave as it is.' };
  }
  return { ok: true, stencilId, action };
}

/**
 * Apply a submitted review form. `leave` is a no-op. The returned stencil
 * list is the shed after the action, so the menu can show the form again.
 */
export async function applyShedReview(
  store: TideStore,
  input: {
    today: string;
    values: ShedReviewValues;
    isModerator: boolean;
  }
): Promise<{ status: 'ok' | 'error'; message: string; stencils: ShedStencil[] }> {
  const listed = async (): Promise<ShedStencil[]> =>
    (await listShed(store, { today: input.today, player: undefined, isModerator: true }))
      .stencils;

  if (!input.isModerator) {
    return {
      status: 'error',
      message: 'Only moderators can review the shed.',
      stencils: [],
    };
  }

  const parsed = readShedReviewValues(input.values);
  if (!parsed.ok) {
    return { status: 'error', message: parsed.message, stencils: await listed() };
  }

  const current = (await listed()).find((mark) => mark.id === parsed.stencilId);
  if (!current) {
    return {
      status: 'error',
      message: 'That mark is no longer in the shed.',
      stencils: await listed(),
    };
  }

  if (parsed.action === 'leave') {
    return {
      status: 'ok',
      message: `Left u/${current.username}'s mark as it is.`,
      stencils: await listed(),
    };
  }

  if (parsed.action === 'reject' && current.rejected) {
    return {
      status: 'ok',
      message: `u/${current.username}'s mark is already taken down.`,
      stencils: await listed(),
    };
  }
  if (parsed.action === 'restore' && !current.rejected) {
    return {
      status: 'ok',
      message: `u/${current.username}'s mark is already hanging.`,
      stencils: await listed(),
    };
  }

  const res = await reviewShedStencil(store, {
    today: input.today,
    stencilId: parsed.stencilId,
    action: parsed.action,
    isModerator: true,
  });
  const stencils = await listed();
  if (res.status !== 'ok') {
    return { status: 'error', message: res.message, stencils };
  }
  return {
    status: 'ok',
    message:
      parsed.action === 'reject'
        ? `Took down u/${current.username}'s mark.`
        : `Restored u/${current.username}'s mark.`,
    stencils,
  };
}

function firstString(value: unknown): string | undefined {
  if (typeof value === 'string' && value.length > 0) {
    return value;
  }
  if (Array.isArray(value) && typeof value[0] === 'string' && value[0].length > 0) {
    return value[0];
  }
  return undefined;
}
