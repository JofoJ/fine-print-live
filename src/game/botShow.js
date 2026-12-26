// What the bot knows of Floor 15's crew and its two bosses: noStrings.js, doubleAct.js and otherHost.js. It swings at a parcel
// that lies near it, at the microphone while that is in the air, and at the Wheel when that is about to stop at something
// nobody wants. It leaves whoever has the microphone alone, and rolls out of a hug.

import { hasMic } from './doubleAct.js';
import { holderOf } from './noStrings.js';
import { WHEEL, canKnock, comesTo } from './otherHost.js';
import { propsNear } from './stageProps.js';

/** How far it goes for each, in metres. */
const NEAR = Object.freeze({ parcel: 3.2, mic: 3.4, wheel: 4 });
/** It leaves a parcel that is about to go off, and rolls instead. */
const TOO_LATE = 0.55;
/** How near it goes before it swings. */
export const PROP_STOP = 1.1;

function isWanted(enemy, { prop, piece }) {
  if (prop === 'parcel') return enemy.parcels.some(({ id, left }) => id === piece && left > TOO_LATE);
  return prop === 'mic' || (canKnock(enemy.show) && !WHEEL[comesTo(enemy.show.wheel)].good);
}

/** What to swing at now, { id, x, z }, or null. `way` is how the bot plays it: 'play' as above, or for a measure 'never'. */
export function propWorth(roomId, body, monsters, way = 'play') {
  if (way === 'never') return null;
  let best = null;
  for (const enemy of monsters) {
    if (!enemy.alive || enemy.held || (enemy.roomId ?? null) !== roomId) continue;
    for (const prop of propsNear(enemy)) {
      const gap = Math.hypot(prop.x - body.x, prop.z - body.z);
      if (gap <= NEAR[prop.prop] && (!best || gap < best.gap) && isWanted(enemy, prop)) best = { id: `${enemy.id}:${prop.piece}`, x: prop.x, z: prop.z, gap };
    }
  }
  return best && { id: best.id, x: best.x, z: best.z };
}

/** Those it is any use to hit: not whoever has the microphone. */
export function openOnes(system, enemies) {
  const all = system?.enemies;
  return all ? enemies.filter((enemy) => enemy.other === undefined || !hasMic(all, enemy)) : enemies;
}

/** Who has the bot in their arms, as something to roll away from, or null. */
export const hugOf = (system, body) => (system?.enemies ? holderOf(system.enemies, body.id) : null);
