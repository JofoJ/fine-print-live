// The revive on the belt that goes off by itself: a blow that would down its holder uses
// one up instead, once a live room.

import { BELT_KEYS, itemById } from './items.js';
import { changeSheet } from './contestants.js';
import { countOf, spendItem } from './pack.js';
import { DOT_SHARE } from './statuses.js';

const SAFE_SECONDS = 1; // Nothing but a status hurts one who has just stood up.

/** Have `combat` ask the belt before a contestant goes down. */
export function watchLastItem(ctx) {
  const { game, combat, events } = ctx;
  let used = null; // { id, itemId } between the question and the standing up, both within one `hurt`

  combat.lastStands.push((contestant) => {
    if (game.sandbox) return 0;
    const { id, sheet, body } = contestant;
    const [[slot]] = BELT_KEYS;
    const effect = itemById(sheet.belt[slot])?.effects.find(({ kind }) => kind === 'revive');
    if (!effect || countOf(sheet.items, sheet.belt[slot]) === 0) return 0;
    const room = ctx.rooms.fightOf(body);
    if (room?.revived.includes(id)) return 0;
    room?.revived.push(id);
    used = { id, itemId: sheet.belt[slot] };
    changeSheet(ctx, contestant, spendItem(sheet, used.itemId));
    return effect.share;
  });

  events.on('stoodUp', ({ id }) => {
    if (used?.id !== id) return; // A perk's doing.
    const { itemId } = used;
    used = null;
    const { body } = game.contestants.find((contestant) => contestant.id === id);
    for (const status of Object.keys(DOT_SHARE)) if (body.statuses[status]) combat.removeStatus(body, status);
    body.hurtInvuln = Math.max(body.hurtInvuln, SAFE_SECONDS);
    events.emit('reviveUsed', { id, itemId, x: body.x, z: body.z });
  });
}
