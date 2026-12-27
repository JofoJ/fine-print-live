// The two bars of four skills. `sheet.loadout` is the one at hand, `sheet.spare` the other
// and `sheet.bar` says which of the two is at hand. A swap exchanges the lists, so whatever
// reads the four skills at hand need not know that there are more.

import { changeSheet } from './contestants.js';

const isSkill = (held) => held?.field === 'skillPressed';

/**
 * Before anything reads the Intent this step. A swap is free and comes at once, in the middle
 * of a swing or a cast too. Only a skill pressed before it and still waiting goes first.
 */
export function answerSwap(ctx, contestant) {
  const { body, intent, held } = contestant;
  if (!body.alive) {
    contestant.swapWaiting = false;
    return;
  }
  if (intent.swapPressed) contestant.swapWaiting = !contestant.swapWaiting;
  if (!contestant.swapWaiting) return;
  if (isSkill(held) && !intent.skillPressed.includes(true)) return;
  contestant.swapWaiting = false;
  const { sheet } = contestant;
  if (sheet.spare.every((id) => id === null)) return;
  const bar = 1 - sheet.bar;
  changeSheet(ctx, contestant, { ...sheet, loadout: sheet.spare, spare: sheet.loadout, bar });
  ctx.events.emit('barSwapped', { id: contestant.id, bar });
}
