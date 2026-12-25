// What a bot chooses in a season: a door, one of the Addenda laid out, and when to have its Encore.

import { ADDENDA } from './content/live/addenda.js';

/** The Addendum a bot takes of those laid out: for an empty slot if it can, and then the rarest. Null where they are not Addenda. */
export function pickAddendum(offers, { addenda = {} }) {
  const worth = ({ addendum: { id, rarity } }) => rarity + (addenda[ADDENDA[id].slot] ? 0 : 5);
  return offers.filter(({ addendum }) => addendum).reduce((best, offer) => (best && worth(best) >= worth(offer) ? best : offer), null);
}

/** A bot keeps its Encore for this many at once, or for a boss, or for when it is this hurt. */
const ENCORE = Object.freeze({ crowd: 3, hurt: 0.4 });

/** Whether a bot has its Encore now, with these monsters about. */
export function wantsEncore({ body, encore }, monsters) {
  const awake = monsters.filter(({ alive, held }) => alive && !held);
  return encore.charge >= 1 && !encore.act && awake.length > 0
    && (awake.length >= ENCORE.crowd || awake.some(({ boss }) => boss) || body.hp < body.maxHp * ENCORE.hurt);
}

/** Below this share of its Health a bot takes First Aid over gold. */
const MENDS_BELOW = 0.7;

/** Where to stand at a door of a season's room: its hall is a dead end, and no way to it. */
export function insideOf({ x, z, side }) {
  const [dx, dz] = { north: [0, -1], south: [0, 1], west: [-1, 0], east: [1, 0] }[side];
  return { x: x + dx * 0.8, z: z + dz * 0.8 };
}

/** The door out of a season's room that a bot signs for: First Aid if it is hurt, or else an Addendum, an Upgrade or the most gold. Null while they are barred. */
export function pickDoor(doors, { contracts }, body) {
  const open = doors.filter((door) => door.way === 'out' && door.collider && !door.barred);
  const worth = ({ contract }) => {
    const { kind, amount = 0 } = contracts[contract]?.reward ?? {};
    if (kind === 'first_aid') return body.hp < body.maxHp * MENDS_BELOW ? Infinity : 0;
    return { addendum: 2000, upgrade: 1000 }[kind] ?? amount;
  };
  return open.reduce((best, door) => (best && worth(best) >= worth(door) ? best : door), null);
}
