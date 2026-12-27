// What a bot sees to in a season's safe room before it goes on: its Parcels, the cot and the shop.

import { GEAR } from './content/index.js';
import { slotToImprove } from './botPerson.js';
import { itemById } from './items.js';
import { countOf } from './pack.js';
import { priceFor, shopStock } from './shop.js';
import { milestonesOf } from './subscriberPerks.js';

/** It stands this near a machine to use it. */
const AT = 1.6;
/** So many things to mend with are enough to carry. */
const HEALS = 3;
/** The least share of its Health missing that is worth the walk to the cot. */
const RESTS_BELOW = 0.95;

const mends = (id) => itemById(id)?.use === 'restorative' && itemById(id).effects.some(({ kind, hp }) => kind === 'restore' && hp > 0);

/** What it would buy with the gold it carries, as a command, or null: a piece to wear, and then something to mend with. */
function purchase({ runSeed, floorNumber, season }, contestant) {
  const { gold, items } = contestant.sheet;
  const stock = shopStock(floorNumber, { runSeed, contestant, season });
  const afforded = (table) => (id) => priceFor(contestant, table(id)) <= gold;
  const [gearId] = stock.gear.filter((id) => slotToImprove(contestant, id)).filter(afforded((id) => GEAR[id])).sort((a, b) => GEAR[b].price - GEAR[a].price);
  if (gearId) return { type: 'buy', gearId };
  const held = Object.keys(items).filter(mends).reduce((sum, id) => sum + countOf(items, id), 0);
  const itemId = held < HEALS ? stock.items.filter(mends).filter(afforded(itemById)).sort((a, b) => itemById(b).price - itemById(a).price)[0] : null;
  return itemId ? { type: 'buy', itemId } : null;
}

/** The perk of each milestone that helps most in a fight, which is what a bot picks. */
const PERKS = Object.freeze(['loyalty_discount', 'crowdfunded_vitality', 'front_row_seats', 'walk_on_music', 'renewed_for_a_season']);
const perkToPick = (sheet) => milestonesOf(sheet).find(({ reached, picked }) => reached && !picked)?.perks.find(({ id }) => PERKS.includes(id))?.id ?? null;

/**
 * The next thing to do, as { station, command }, or null when there is nothing. A rest has no command:
 * it is had by pressing Interact at the cot.
 */
function nextErrand(game, contestant) {
  const { body, sheet, id } = contestant;
  if (sheet.parcels.length > 0) return { station: 'mail', command: { type: 'openParcel', parcelId: sheet.parcels[0].id } };
  if (body.hp < body.maxHp * RESTS_BELOW && !game.season.rested.includes(id)) return { station: 'cot', command: null };
  const perkId = perkToPick(sheet);
  if (perkId) return { station: 'cot', command: { type: 'pickPerk', perkId } };
  const command = purchase(game, contestant);
  return command && { station: 'shop', command };
}

/** Where a bot goes next in a safe room, as a goal for ai.js, or null. `tried` says what it has given up on. */
export function errandGoal(game, stations, contestant, tried) {
  if (stations.length === 0) return null;
  const errand = nextErrand(game, contestant);
  const at = errand && stations.find(({ station }) => station === errand.station);
  if (!at || tried(`station:${at.station}`)) return null;
  return {
    goal: 'explore', reason: at.station, key: `station:${at.station}`,
    target: { kind: 'station', x: at.x, z: at.z, stop: 1.4, interact: errand.command === null },
  };
}

/** What it does where it stands, as a command, or null. */
export function errandCommand(game, stations, contestant) {
  if (stations.length === 0) return null;
  const errand = nextErrand(game, contestant);
  const isAt = ({ station, x, z }) => station === errand.station && Math.hypot(x - contestant.body.x, z - contestant.body.z) < AT;
  return errand && stations.some(isAt) ? errand.command : null;
}
