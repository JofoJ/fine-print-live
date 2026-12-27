// The belt: what the restorative and the gadget keys do. Using an item is a cast, run by
// casting.js like a skill's; this file says when one may start and what it uses up.

import { houseOf } from './house.js';
import { countersignById } from './content/live/countersigns.js';
import { ODD_RECORDS } from './content/live/oddRecords.js';
import { reachesDowned, targetsFor } from './attacks.js';
import { changeSheet, contestantOf } from './contestants.js';
import { ITEMS, liveRecord } from './content/index.js';
import { countOf, spendItem } from './pack.js';
import { inCircle } from './shapes.js';
import { skillById } from './skills.js';
import { KEPT_BY_CLEANSE } from './statuses.js';

export const BELT_KEYS = Object.freeze([['restorative', 'restorativePressed'], ['gadget', 'gadgetPressed']]);

/** A live item's record, or null. */
export function itemById(id) {
  return liveRecord(ITEMS, id);
}

/** What an attack is made with: the record of a skill, of an item, or a countersign. No two share an id. */
export function recordById(id) {
  return skillById(id) ?? itemById(id) ?? (Object.hasOwn(ODD_RECORDS, id) ? ODD_RECORDS[id] : countersignById(id));
}

/** The effect of a record of this kind, or null. */
const has = (record, kind) => record.effects.find((effect) => effect.kind === kind) ?? null;

/** Whether an effect would do a target any good now. A status that comes with it does not count. */
function helps({ game }, effect, target) {
  switch (effect.kind) {
    case 'restore':
      return (effect.hp > 0 && target.hp < target.maxHp && houseOf(game).healing)
        || (effect.mp > 0 && target.mp < target.maxMp)
        || (effect.sp > 0 && target.stamina < target.maxStamina);
    case 'cleanse':
      return Object.keys(target.statuses).some((id) => !KEPT_BY_CLEANSE.includes(id));
    case 'hasten':
      return Object.values(contestantOf(game, target)?.cooldowns ?? {}).some((left) => left > 0);
    default:
      return false;
  }
}

/** Whether a restorative would change anything for anyone it reaches. */
function wouldHelp(ctx, record, body) {
  const reached = record.hits === 'self' ? [body]
    : targetsFor(ctx.combat, record.hits, body).filter((target) => inCircle(body, record.shape.radius, target));
  return reached.some((target) => record.effects.some((effect) => helps(ctx, effect, target)));
}

/** Why what is on this side of the belt cannot be used now, or null. */
export function itemRefusal(ctx, contestant, slot, { busy = false } = {}) {
  const { body, derived, sheet } = contestant;
  const record = itemById(sheet.belt[slot]);
  if (!record || countOf(sheet.items, record.id) === 0) return 'empty';
  if (record.needs && derived.stats[record.needs.stat] < record.needs.min) return 'needs';
  if (busy || body.taken || contestant.cast) return 'busy';
  if (record.hits === 'downed') {
    return reachesDowned(ctx, { source: body, record, origin: body, facing: body.facing }) ? null : 'nobody';
  }
  if (has(record, 'escape')) {
    const room = ctx.rooms.fightOf(body);
    if (!room) return 'not_live';
    if (room.noEscape) return 'no_escape';
  }
  if (slot !== 'restorative' || wouldHelp(ctx, record, body)) return null;
  return houseOf(ctx.game).healing ? 'full' : 'no_refunds';
}

/**
 * Take one out of the pack as it takes effect, whatever it hits. A perk may save it, by
 * chance, and in a sandbox nothing runs out.
 */
export function useUp(ctx, contestant, itemId, slot) {
  const { game, events } = ctx;
  const { itemSave = 0 } = contestant.derived;
  const saved = itemSave > 0 && game.rng.chance(itemSave);
  const sheet = saved || game.sandbox ? null : spendItem(contestant.sheet, itemId);
  if (sheet) changeSheet(ctx, contestant, sheet);
  events.emit('itemUsed', { id: contestant.id, itemId, slot, saved, x: contestant.body.x, z: contestant.body.z });
}
