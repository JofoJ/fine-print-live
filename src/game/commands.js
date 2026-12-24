// The commands of an Intent that change a sheet: the four slots, stat points and
// gear. All are checked and applied here, and a refused one changes nothing.

import { SKILL_SLOTS } from '../core/intent.js';
import { changeSheet } from './contestants.js';
import { allocateStats, equip, setLoadout, teachSkill } from './sheet.js';
import { skillById } from './skills.js';

/** Whether points may be spent and gear changed: only where one practises, until there are safe rooms. */
export function mayPrepare(game) {
  return game.sandbox;
}

/** The sheet with these four slots, or null. In a sandbox, a live skill it does not know is taught first. */
function slotted(game, { sheet, derived, cast }, slots) {
  if (cast || !Array.isArray(slots) || slots.length !== SKILL_SLOTS) return null;
  let taught = sheet;
  if (game.sandbox) {
    // A skill that gear gives is known already, and stays off the sheet.
    for (const id of slots) {
      if (skillById(id) && !derived.known.includes(id)) taught = teachSkill(taught, id).sheet;
    }
  }
  return setLoadout(taught, slots);
}

/** By type: the new sheet and the skills it has newly learned, or null when the command is refused. */
const COMMANDS = {
  setLoadout: (game, contestant, { slots }) => {
    const sheet = slotted(game, contestant, slots);
    return sheet && { sheet, learned: [] };
  },
  spendPoints: (game, { sheet }, { points }) => (mayPrepare(game) ? allocateStats(sheet, points) : null),
  equip: (game, { sheet }, { slot, gearId }) => {
    const next = mayPrepare(game) ? equip(sheet, slot, gearId) : null;
    return next && { sheet: next, learned: [] };
  },
};
const TYPES = Object.freeze(Object.keys(COMMANDS));

export function applyCommand(ctx, contestant) {
  const { game, events } = ctx;
  const { id, intent } = contestant;
  const type = intent.command?.type;
  if (!TYPES.includes(type)) return;
  const done = COMMANDS[type](game, contestant, intent.command);
  if (!done) {
    events.emit('commandRejected', { id, type });
    return;
  }
  const before = contestant.sheet.loadout;
  changeSheet(ctx, contestant, done.sheet);
  // Gear can empty a slot and a point can teach a skill into one, as well as a new set of slots.
  const { loadout } = done.sheet;
  if (type === 'setLoadout' || loadout.some((skillId, slot) => skillId !== before[slot])) {
    events.emit('loadoutChanged', { id, loadout: [...loadout] });
  }
  // A skill taught for a slot was not earned, and is not announced.
  for (const skillId of done.learned) events.emit('skillLearned', { id, skillId });
}
