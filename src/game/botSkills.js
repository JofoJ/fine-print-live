// Which skill the bot presses, and where it points it. It reads the same record a
// player reads the text of, so a new skill needs nothing here. It never asks which
// class or which skill it is.

import { canPay } from './costs.js';
import { countersignFor } from './countersign.js';
import { skillById } from './skills.js';

const IN_A_FIGHT = 5; // metres to the nearest enemy
const HURT_ENOUGH = 0.65; // of maximum Health, to spend a turn on a heal
const SPARE_HEALTH = 0.45; // of maximum Health, to pay in it

/** How far off a target can be and still be reached. */
function reachOf({ shape, trail }) {
  if (shape.kind === 'circle') return shape.range > 0 ? shape.range : (shape.radius ?? 0) * 0.85;
  if (shape.kind === 'dash') return shape.distance;
  if (shape.kind === 'wave') return shape.radius * 0.8;
  if (shape.kind === 'projectile') return shape.range * 0.8;
  return shape.range ?? trail?.radius ?? IN_A_FIGHT;
}

const has = ({ effects }, kind) => effects.some((effect) => effect.kind === kind);

/** Whether a skill is worth pressing now, with the nearest enemy `gap` metres off. */
function worthIt(record, body, gap) {
  const share = body.hp / body.maxHp;
  if (record.hits === 'downed') return false;
  if (record.pays === 'hp' && share < SPARE_HEALTH) return false;
  if (record.hits === 'foes') return gap <= reachOf(record);
  if (gap > IN_A_FIGHT) return false;
  const mendsOnly = has(record, 'heal') && !record.also && !record.shape.duration;
  return !mendsOnly || share < HURT_ENOUGH;
}

/** The slot of the skill to press among these four, and its record, or null. With `signed`, only of those that would be Countersigned. */
function bestOf(slots, contestant, gap, lastUse, signed = false) {
  let best = null;
  slots.forEach((id, slot) => {
    const record = id && skillById(id);
    if (!record?.live || contestant.cooldowns[id] > 0 || !canPay(record, contestant) || !worthIt(record, contestant.body, gap)) return;
    if (signed && !countersignFor(contestant, record)) return;
    if (!best || (lastUse[slot] ?? -1) < (lastUse[best.slot] ?? -1)) best = { slot, record };
  });
  return best;
}

/**
 * The slot to press and the spot to aim at, `{ swap: true }` when only the other bar has
 * something to press, or null. `lastUse` is slot -> when it was
 * last pressed: of the skills worth pressing the one left longest goes next.
 */
export function chooseSkill(contestant, enemies, lastUse) {
  const { body, sheet } = contestant;
  if (contestant.cast || !body.alive) return null;
  let nearest = null;
  let gap = Infinity;
  for (const enemy of enemies) {
    const away = Math.hypot(enemy.x - body.x, enemy.z - body.z) - enemy.radius;
    if (away < gap) [nearest, gap] = [enemy, away];
  }
  if (!nearest) return null;
  // With a glow on its hands it answers with the other contract, if it has to swap for it too.
  const answer = contestant.countersign ? bestOf(sheet.loadout, contestant, gap, lastUse, true) : null;
  if (!answer && contestant.countersign && bestOf(sheet.spare, contestant, gap, {}, true)) return { swap: true };
  const best = answer ?? bestOf(sheet.loadout, contestant, gap, lastUse);
  if (!best) return bestOf(sheet.spare, contestant, gap, {}) ? { swap: true } : null;
  const spot = best.record.hits === 'allies' ? body : nearest;
  return { slot: best.slot, x: spot.x, z: spot.z };
}
