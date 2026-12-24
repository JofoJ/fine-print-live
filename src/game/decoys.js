// The Illusionist's trade: likenesses of a contestant that monsters would rather hit. A
// decoy is a target on the contestants' side. It has no Health to lose: the first hit on
// it, or the end of its time, and it bursts among whoever is round it.

import { resolveAttack } from './attacks.js';
import { lastFit } from './shapes.js';
import { STATUS_IDS } from './statuses.js';

const RADIUS = 0.3;
const BURST_SHAPE = Object.freeze({ kind: 'circle', radius: 2.2, range: 0 });
/** How near a monster must be to a decoy to be taken in by it. */
export const FOOLED_WITHIN = 9;

export const isDecoy = ({ kind }) => kind === 'decoy';

export function decoysOf(combat) {
  return [...combat.targets.values()].filter(isDecoy);
}

/** Stand `count` decoys in a ring round a point, for `seconds`, each with the record of its burst. */
export function spawnDecoys({ game, combat, collision, events }, caster, { count, seconds, spread = 0, burst }, { from, skillId }) {
  const contestant = game.contestants.find(({ body }) => body === caster);
  for (let i = 0; i < count; i += 1) {
    const angle = caster.facing + (i * Math.PI * 2) / count;
    const wish = { x: from.x + Math.sin(angle) * spread, z: from.z + Math.cos(angle) * spread };
    const { x, z } = lastFit(collision, from, wish, RADIUS);
    const id = `decoy-${combat.nextTargetId}`;
    combat.nextTargetId += 1;
    const decoy = {
      id, kind: 'decoy', side: 'contestant', ownerId: contestant.id, name: null, stats: {}, x, z, radius: RADIUS,
      hp: 1, maxHp: 1, alive: true, vx: 0, vz: 0, hitFlash: 0, stagger: 0, deadTimer: 0, lastHitBy: null,
      statuses: {}, slowed: 0, regen: null, weak: [], resist: [], immune: [...STATUS_IDS],
      facing: spread > 0 ? angle : caster.facing,
      left: seconds, struck: false, skillId, burst: structuredClone(burst),
    };
    combat.targets.set(id, decoy);
    events?.emit('decoySpawned', { id, ownerId: contestant.id, x, z, skillId });
  }
}

/** Count every decoy down, and burst those that were hit or have run out. */
export function updateDecoys(ctx, dt) {
  for (const decoy of decoysOf(ctx.combat)) {
    decoy.left -= dt;
    if (!decoy.struck && decoy.left > 0) continue;
    ctx.combat.removeTarget(decoy.id);
    const { id, x, z, skillId, ownerId, burst, facing } = decoy;
    ctx.events?.emit('decoyBurst', { id, ownerId, x, z, skillId, radius: BURST_SHAPE.radius });
    const source = ctx.combat.byId(ownerId);
    if (!source) continue;
    const record = {
      id: skillId, hits: 'foes', heavy: false, hitPause: 0.04, shake: 0.25, aoe: true, shape: BURST_SHAPE, effects: burst,
    };
    resolveAttack(ctx, { source, record, origin: { x, z }, facing });
  }
}
