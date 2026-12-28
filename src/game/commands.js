// The commands of an Intent: every prep and safe-room choice. All are checked and
// carried out here, one a step for each contestant, and a refused one changes nothing.
//
// A command is type -> (ctx, contestant, command), which does it and returns null, or
// returns the reason it will not. Each system has its own in its own file and adds them
// to COMMANDS with one line. Such a file must not import this one.

import { SKILL_SLOTS } from '../core/intent.js';
import { BACKSTAGE_COMMANDS } from './backstage.js';
import { CAREER_COMMANDS } from './careers.js';
import { applySheet } from './contestants.js';
import { ITEMS, hasId } from './content/index.js';
import { LOB_COMMANDS } from './lobs.js';
import { PEOPLE_COMMANDS } from './people.js';
import { SAFE_ROOM_COMMANDS } from './safeRooms.js';
import { SHOW_COMMANDS } from './showCommands.js';
import { equip, setLoadout, teachSkill } from './sheet.js';
import { skillById } from './skills.js';

/** Why a contestant may not change what it brings to a fight now, or null. In a sandbox it always may. */
export function notPreparing({ game, rooms }, { body, cast }) {
  if (game.sandbox) return null;
  if (rooms.isLive(body)) return 'live';
  return cast ? 'casting' : null;
}

/** The sheet with these four at hand and, if given, these on the other bar; or null. In a sandbox, a live skill it does not know is taught first. */
function slotted(game, { sheet, derived }, slots, spare = sheet.spare) {
  if (![slots, spare].every((bar) => Array.isArray(bar) && bar.length === SKILL_SLOTS)) return null;
  let taught = sheet;
  if (game.sandbox) {
    // A skill that gear gives is known already, and stays off the sheet.
    for (const id of [...slots, ...spare]) {
      if (skillById(id) && !derived.known.includes(id)) taught = teachSkill(taught, id).sheet;
    }
  }
  return setLoadout(taught, slots, spare);
}

const PREP_COMMANDS = {
  setLoadout: (ctx, contestant, { slots, spare }) => {
    const refused = notPreparing(ctx, contestant) ?? (contestant.cast ? 'casting' : null);
    if (refused) return refused;
    const sheet = slotted(ctx.game, contestant, slots, spare);
    if (!sheet) return 'slots';
    applySheet(ctx, contestant, sheet, { always: true });
    return null;
  },
  equip: (ctx, contestant, { slot, gearId }) => {
    const refused = notPreparing(ctx, contestant);
    if (refused) return refused;
    const sheet = equip(contestant.sheet, slot, gearId);
    if (!sheet) return 'gear';
    applySheet(ctx, contestant, sheet);
    return null;
  },
  /** Both places of the belt at once; null empties one. An item it holds none of may wait there. */
  setBelt: (ctx, contestant, { restorative, gadget }) => {
    const refused = notPreparing(ctx, contestant);
    if (refused) return refused;
    const fits = (id, use) => id === null || (hasId(ITEMS, id) && ITEMS[id].use === use);
    if (!fits(restorative, 'restorative') || !fits(gadget, 'gadget')) return 'wrong_slot';
    applySheet(ctx, contestant, { ...contestant.sheet, belt: { restorative, gadget } });
    return null;
  },
};

const DESK_COMMANDS = {
  /** One of the things laid out for a cleared room of a season, by the id of its offer. */
  takeOffer: ({ rooms }, contestant, { offerId }) => rooms.interactables?.takeFromDesk(contestant, offerId) ?? null,
};

/** By type. One line for each system that has any. */
export const COMMANDS = Object.freeze({
  ...PREP_COMMANDS,
  ...SAFE_ROOM_COMMANDS,
  ...LOB_COMMANDS,
  ...SHOW_COMMANDS,
  ...CAREER_COMMANDS,
  ...DESK_COMMANDS,
  ...PEOPLE_COMMANDS,
  ...BACKSTAGE_COMMANDS,
});

/** Carry out the contestant's command, if it has one of these. The dead have none. */
export function runCommand(ctx, contestant) {
  const { id, body, intent } = contestant;
  const type = intent.command?.type;
  if (!body.alive || typeof type !== 'string' || !Object.hasOwn(COMMANDS, type)) return;
  const reason = COMMANDS[type](ctx, contestant, intent.command);
  if (reason) ctx.events.emit('commandRejected', { id, type, reason });
  else ctx.events.emit('commandDone', { id, type });
}
