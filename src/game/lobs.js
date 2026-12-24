// The command that throws an item through the Curtain.

import { applySheet } from './contestants.js';
import { spendItem } from './pack.js';
import { lobProblem } from './placed.js';

export const LOB_COMMANDS = {
  /** From within 3 m of the doorway of a room on hold. It lands, and is used up, at once. */
  lob: (ctx, contestant, { itemId, x, z }) => {
    const problem = lobProblem(ctx, contestant, { itemId, x, z });
    if (problem) return problem;
    const { room, door } = ctx.rooms.onHoldNear(contestant.body);
    if (!ctx.game.sandbox) applySheet(ctx, contestant, spendItem(contestant.sheet, itemId));
    ctx.placed.place({
      itemId, roomId: room.id, ownerId: contestant.id, x, z, along: door.orientation === 'vertical' ? 'z' : 'x',
    });
    return null;
  },
};
