// Countersigned: how two classes on one contestant play together. A skill of either contract
// leaves a glow on its caster's hands, `contestant.countersign` { cls, time }. The next skill of
// the other contract pressed while it lasts carries the glowing class's countersign, which lands
// just before the skill's own effects, once a cast; and that skill leaves its own glow. Skills of
// no contract, those of gear, items and echoes take no part, and end nothing.
//
// Whether a cast carries one is settled as it is pressed (`cast.signing`), so a long wind-up
// loses nothing. The glow changes as the skill lands, so one that is broken off costs nothing.

import { AHEAD_HALF, foesOf, resolveAttack } from './attacks.js';
import { COUNTERSIGNS, COUNTERSIGN_REACH } from './content/live/countersigns.js';
import { canReach, inArc, inCircle } from './shapes.js';

export const GLOW_SECONDS = 4;
/** With nobody ahead, a foe this near is meant all the same. */
const NEAR = 4;
/** The shapes that carry their caster off: what is for the caster waits until it has arrived. */
const CARRYING = Object.freeze(['dash', 'blink', 'shadow']);
// Sixty steps of 1/60 do not add up to exactly 1.
const EPSILON = 1e-6;

/** Which of a sheet's two contracts a skill is under, or null: with one contract, none is. */
export function contractOf({ cls, second }, record) {
  return second && record?.cls && (record.cls === cls || record.cls === second) ? record.cls : null;
}

/** The class whose countersign this skill would carry if it were pressed now, or null. */
export function countersignFor({ countersign, sheet }, record) {
  if (!countersign) return null;
  const own = contractOf(sheet, record);
  return own && countersign.cls !== own ? countersign.cls : null;
}

/** Let the glow run down. */
export function fadeGlow(contestant, dt) {
  const glow = contestant.countersign;
  if (!glow) return;
  glow.time -= dt;
  if (glow.time <= EPSILON || !contestant.body.alive) contestant.countersign = null;
}

/** The foe a skill is meant for: the one it is shot at, or the nearest ahead, or anybody close by. */
function foeMeant({ combat, collision }, { body, cast }) {
  const inReach = foesOf(combat, body.side).filter((foe) => inCircle(body, COUNTERSIGN_REACH, foe) && canReach(collision, body, foe));
  const nearest = (foes) => foes.reduce((best, foe) => (
    best && Math.hypot(best.x - body.x, best.z - body.z) <= Math.hypot(foe.x - body.x, foe.z - body.z) ? best : foe), null);
  return inReach.find(({ id }) => id === cast.targetId)
    ?? nearest(inReach.filter((foe) => inArc(body, cast.facing, COUNTERSIGN_REACH, AHEAD_HALF, foe)))
    ?? nearest(inReach.filter((foe) => inCircle(body, NEAR, foe)));
}

function land(ctx, contestant, record, foe) {
  const { id, body, cast } = contestant;
  const note = COUNTERSIGNS[cast.signing];
  cast.signing = null; // First: what it does may end the cast.
  const { x, z } = foe ?? body;
  const results = resolveAttack(ctx, {
    source: body, record: note, origin: { x: body.x, z: body.z }, facing: cast.facing, aim: { x, z },
  });
  const landed = results.filter((result) => result && !result.blocked);
  ctx.events.emit('countersigned', {
    id, cls: note.cls, by: record.cls, skillId: record.id, x, z, fromX: body.x, fromZ: body.z, onFoe: foe !== null,
    hits: note.self ? 0 : landed.length, damage: landed.reduce((sum, { damage = 0 }) => sum + damage, 0),
  });
}

/**
 * A skill is landing. With `arrived` its caster is where the skill leaves it; before that, only what is
 * for a foe lands, and only if there is one. Safe to call at both moments.
 */
export function signCast(ctx, contestant, record, { arrived = !CARRYING.includes(record.shape.kind) } = {}) {
  const { sheet, cast, body } = contestant;
  const own = contractOf(sheet, record);
  if (!own || !cast || !body.alive) return;
  if (cast.signing) {
    const foe = COUNTERSIGNS[cast.signing].self ? null : foeMeant(ctx, contestant);
    if (foe || arrived) land(ctx, contestant, record, foe);
  }
  if (cast.glowed) return;
  cast.glowed = true;
  contestant.countersign = { cls: own, time: GLOW_SECONDS };
}
