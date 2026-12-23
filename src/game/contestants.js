import { createIntent } from '../core/intent.js';

/** One entry of `game.contestants`: who it is, what it wants, where it stands. */
export function createContestant({ id, body }) {
  return { id, intent: createIntent(), body };
}
