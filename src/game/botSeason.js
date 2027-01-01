// What a bot chooses in a season: a door, one of the Addenda laid out, and when to have its Encore.

import { canPay } from './price.js';
import { typeOfClass } from './gearPowers.js';
import { addendumById } from './content/live/addenda.js';
import { LIVE_MONSTERS } from './content/live/monsters.js';

/** The Addendum a bot takes of those laid out: for an empty slot if it can, and then the rarest. If none has one, it swaps them where it may. Null where they are not Addenda. */
export function pickAddendum(offers, { addenda = {} }) {
  const worth = ({ addendum: { id, rarity } }) => rarity + (addenda[addendumById(id).slot] ? 0 : 5);
  const swap = offers.find(({ redraw }) => redraw);
  if (swap && offers.every(({ addendum }) => !addendum || worth({ addendum }) < 5)) return swap;
  return offers.filter(({ addendum }) => addendum).reduce((best, offer) => (best && worth(best) >= worth(offer) ? best : offer), null);
}

/** The Proviso a bot picks, as a command, or null. They are laid out by chance, so the first is as good as a toss. */
export const pickProviso = ({ provisos }) => (provisos?.offer ? { type: 'pickProviso', provisoId: provisos.offer[0] } : null);

/** A bot keeps its Encore for this many at once, or for a boss, or for when it is this hurt. */
const ENCORE = Object.freeze({ crowd: 3, hurt: 0.4 });

/** Whether a bot has its Encore now, with these monsters about. */
export function wantsEncore({ body, encore }, monsters) {
  const awake = monsters.filter(({ alive, held }) => alive && !held);
  return encore.charge >= 1 && !encore.act && awake.length > 0
    && (awake.length >= ENCORE.crowd || awake.some(({ boss }) => boss) || body.hp < body.maxHp * ENCORE.hurt);
}

/** Whoever a room's goal is about, for a bot to go for first, or null. */
export const starOf = (monsters) => monsters.find(({ kind }) => LIVE_MONSTERS[kind]?.errand || LIVE_MONSTERS[kind]?.revives) ?? null;

/** Below this share of its Health a bot takes First Aid over gold. */
const MENDS_BELOW = 0.7;

/** Where to stand at a door of a season's room: its hall is a dead end, and no way to it. */
export function insideOf({ x, z, side }) {
  const [dx, dz] = { north: [0, -1], south: [0, 1], west: [-1, 0], east: [1, 0] }[side];
  return { x: x + dx * 0.8, z: z + dz * 0.8 };
}

/** The share of its Health a bot wants before it signs for a clause, by what the clause costs one. Any other takes `least`. */
const NERVE = Object.freeze({ special_guest: 0.85, guests: 0.7, staggered: 0.6, hazards: 0.6, no_refunds: 0.6, wet_floor: 0.6, least: 0.4 });
/** The same for what else may be on a door: a rated group, a goal, and Health to pay. */
const HARDER = Object.freeze({ rated: 0.75, hold: 0.6, revive: 0.6, courier: 0, health: 0.85 });
/** What it wants of a door, against each other and against so much gold. */
const WORTH = Object.freeze({ addendum: 2000, coaching: 1800, upgrade: 1000, parcel: 60 });
/** What the better reward of a clause is worth to one, beside what the reward is worth. */
const FINE_PRINT = 500;

/** Whether a bot is up to what is behind it: never fire on a wet floor. */
function wouldSign({ clause = null, goal = null, price = null, rated = false }, contestant) {
  const { body, sheet } = contestant;
  const share = body.hp / body.maxHp;
  if (share < Math.max(rated ? HARDER.rated : 0, HARDER[goal] ?? 0, HARDER[price?.kind] ?? 0)) return false;
  if (clause === null) return true;
  if (clause === 'wet_floor' && typeOfClass(sheet.cls) === 'fire') return false;
  return body.hp >= body.maxHp * (NERVE[clause] ?? NERVE.least);
}

/**
 * The door out of a season's room that a bot signs for: First Aid if it is hurt, or else an Addendum, a
 * skill, an Upgrade or the most gold, and a better one if it feels up to what that takes. Never one it cannot pay
 * for. Null while they are barred.
 */
export function pickDoor(doors, { contracts }, contestant) {
  const { body } = contestant;
  const open = doors.filter((door) => door.way === 'out' && door.collider && !door.barred
    && canPay(contracts[door.contract]?.price ?? null, contestant));
  const worth = ({ contract }) => {
    const signed = contracts[contract] ?? {};
    const { reward: { kind, amount = 0 } = {}, premium = 0 } = signed;
    if (!wouldSign(signed, contestant)) return -1;
    const more = premium * FINE_PRINT;
    if (kind === 'first_aid') return body.hp < body.maxHp * MENDS_BELOW ? 9000 + more : 0;
    return (WORTH[kind] ?? amount) + more;
  };
  return open.reduce((best, door) => (best && worth(best) >= worth(door) ? best : door), null);
}
