// When the bot throws a gravity switch: gravity.js. It goes by who is left to fight. A kind may be
// `softer` 'light' or 'heavy', the way up its room has to be for a blow to do it more, and each counts for
// its way by the Health it has left. The switch goes over when that says so plainly, and is near.

import { LIVE_MONSTERS } from './content/live/monsters.js';
import { isDown } from './gravity.js';

/** How far the bot goes out of its way to a switch, in metres: a second and a bit at a run. */
const NEAR = 9;
/** By what share of all the Health left one way has to be the better: so it does not go to and fro. */
const PLAINLY = 0.2;
/** And by how much, in monsters as big as these are: to go there costs a few blows, which a fight as good as over will not give back. */
const WORTH_IT = 0.9;

/** Which way up the room is better for whoever fights these monsters, or null if it is much the same. */
export function betterWay(monsters) {
  let light = 0;
  let all = 0;
  let size = 0;
  for (const { kind, hp, maxHp } of monsters) {
    const { softer = null } = LIVE_MONSTERS[kind] ?? {};
    all += hp;
    size += maxHp / monsters.length;
    if (softer) light += softer === 'light' ? hp : -hp;
  }
  if (all === 0 || Math.abs(light) < Math.max(all * PLAINLY, size * WORTH_IT)) return null;
  return light > 0 ? 'light' : 'heavy';
}

/**
 * The switch that it is worth going to now, or null. `way` is how the bot plays it: 'weigh' as above, or for a
 * measure 'leave', 'light' or 'heavy', whoever is there.
 */
export function switchWorth({ switches }, roomId, body, monsters, way = 'weigh') {
  const each = switches.find((other) => other.roomId === roomId);
  if (!each || each.lock > 0 || way === 'leave' || monsters.length === 0) return null;
  const wanted = way === 'weigh' ? betterWay(monsters) : way;
  if (wanted === null || (wanted === 'light') === isDown(each)) return null;
  return way !== 'weigh' || Math.hypot(each.x - body.x, each.z - body.z) <= NEAR ? each : null;
}
