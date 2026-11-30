import { Hono } from 'hono';
import type { UiResponse } from '@devvit/web/shared';
import { applyShedReview, listShed, shedReviewForm } from '../../shared/service';
import { utcToday } from '../../shared/engine';
import { currentPlayer, isCurrentModerator } from '../core/auth';
import { redisStore } from '../core/redisStore';

export const forms = new Hono();

export const SHED_REVIEW_FORM_NAME = 'shedReviewForm';

export async function shedReviewFormResponse(): Promise<UiResponse> {
  const player = await currentPlayer();
  const isModerator = await isCurrentModerator(player?.username);
  if (!isModerator) {
    return { showToast: 'Only moderators can review the Stencil Shed.' };
  }
  const today = utcToday();
  const listed = await listShed(redisStore, {
    today,
    player,
    isModerator: true,
  });
  const form = shedReviewForm(listed.stencils);
  if (!form) {
    console.log('shed review form: nothing to review');
    return { showToast: 'The Stencil Shed is empty this week. Nothing to review.' };
  }
  console.log(`shed review form opened with ${listed.stencils.length} mark(s)`);
  return {
    showForm: {
      name: SHED_REVIEW_FORM_NAME,
      form,
    },
  };
}

forms.post('/shed-review', async (c) => {
  try {
    const player = await currentPlayer();
    const isModerator = await isCurrentModerator(player?.username);
    const values = await c.req.json<Record<string, unknown>>().catch(() => ({}));
    const today = utcToday();
    const result = await applyShedReview(redisStore, {
      today,
      values,
      isModerator,
    });
    console.log(`shed review form submit: ${result.message}`);
    const form = shedReviewForm(result.stencils);
    const body: UiResponse = {
      showToast: {
        text: result.message,
        appearance: result.status === 'ok' ? 'success' : 'neutral',
      },
    };
    if (form) {
      body.showForm = { name: SHED_REVIEW_FORM_NAME, form };
    }
    return c.json<UiResponse>(body, result.status === 'ok' ? 200 : 400);
  } catch (error) {
    console.error(`Error applying a shed review: ${error}`);
    return c.json<UiResponse>(
      { showToast: 'Could not update the Stencil Shed.' },
      400
    );
  }
});
