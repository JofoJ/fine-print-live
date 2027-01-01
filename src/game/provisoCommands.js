// Provisos in the game: a level owes one, and a command picks it, once the room is clear. See provisos.js.

import { deriveSeed } from '../core/rng.js';
import { changeSheet } from './contestants.js';
import { oweProvisos, provisoById, takeProviso } from './provisos.js';

/** Each contestant's own, in each run, so that two who level up together are not offered the same by rule. */
const seedOf = ({ game }, { id }) => deriveSeed(game.runSeed, 'provisos', game.season.run, id);

/** Whether a contestant has one to pick, and may now: never in a fight. */
export function mayPick({ rooms }, { body, sheet }) {
  return Boolean(sheet.provisos?.offer) && body.alive && !rooms.isLive(body);
}

/** Owe a contestant for levels it has gained. */
export function payLevels(ctx, contestant, levels) {
  changeSheet(ctx, contestant, oweProvisos(contestant.sheet, levels, seedOf(ctx, contestant)));
}

export const PROVISO_COMMANDS = {
  pickProviso: (ctx, contestant, { provisoId }) => {
    if (!contestant.sheet.provisos?.offer) return 'none';
    if (ctx.rooms.isLive(contestant.body)) return 'live';
    if (contestant.cast) return 'casting';
    const sheet = takeProviso(contestant.sheet, provisoId, seedOf(ctx, contestant));
    if (!sheet) return 'not_offered';
    changeSheet(ctx, contestant, sheet);
    ctx.events.emit('provisoTaken', { id: contestant.id, provisoId, skillId: provisoById(provisoId).skillId });
    return null;
  },
};
