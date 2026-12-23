// Attacks as data. A record says what an attack costs, how long it takes, the
// shape it covers and the effects it has; `resolveAttack` turns one into hits,
// whoever the source is. `ctx` is the sim's { game, combat, events, collision, fields }.

import { deepFreeze } from '../core/freeze.js';
import { cancelCast } from './casting.js';
import { interruptWindup } from './enemies.js';
import { aimPoint, inArc, inCircle } from './shapes.js';

const BEHIND_COSINE = Math.cos(Math.PI / 3);

function basicAttack({ id, name, times: [windup, active, recovery], range, arcHalf, base, scale, force, ...rest }) {
  return deepFreeze({
    id,
    name,
    pays: null,
    cost: 0,
    cooldown: 0,
    windup,
    active,
    recovery,
    rooted: true,
    shape: { kind: 'arc', range, arcHalf },
    effects: [
      { kind: 'damage', type: 'sharp', base, stat: 'brawn', scale },
      { kind: 'knockback', force },
    ],
    hits: 'foes',
    heavy: false,
    ...rest,
  });
}

/** The three swings of the basic attack, in the order they chain. */
export const BASIC_ATTACK = Object.freeze([
  basicAttack({
    id: 'slash', name: 'Slash', times: [0.09, 0.11, 0.17], range: 1.55, arcHalf: Math.PI * 0.38,
    base: 2, scale: 1.6, force: 2.3, hitPause: 0.05, shake: 0.2,
  }),
  basicAttack({
    id: 'backhand', name: 'Backhand', times: [0.08, 0.11, 0.19], range: 1.55, arcHalf: Math.PI * 0.42,
    base: 2, scale: 1.6, force: 2.4, hitPause: 0.055, shake: 0.22,
  }),
  basicAttack({
    id: 'finisher', name: 'Finisher', times: [0.11, 0.14, 0.28], range: 1.75, arcHalf: Math.PI * 0.5,
    base: 4, scale: 3.2, force: 4.4, hitPause: 0.09, shake: 0.38, heavy: true,
  }),
]);

export function damageOf(effect, source) {
  return effect.base + (effect.scale ?? 0) * (source?.stats?.[effect.stat] ?? 0);
}

/** Whether the source stands within 60 degrees of directly behind the way the target faces. */
function isBehind(source, target) {
  if (!source || !Number.isFinite(target.facing)) return false;
  const dx = source.x - target.x;
  const dz = source.z - target.z;
  const distance = Math.hypot(dx, dz);
  if (distance <= 1e-6) return false;
  return (dx * Math.sin(target.facing) + dz * Math.cos(target.facing)) / distance <= -BEHIND_COSINE;
}

/** Stop what a target is winding up for, be it a monster's attack or a contestant's cast. */
function interrupt(game, target) {
  interruptWindup(target);
  const contestant = game?.contestants.find(({ body }) => body === target);
  if (contestant?.cast?.phase === 'windup') cancelCast(contestant);
}

/**
 * Run a record's effects on one target, in order. Returns what `combat.hurt` said
 * of its damage: null if the hit did not land, and { damage: 0 } if it deals none.
 * Effects after a hit that was blocked, did not land or killed are skipped.
 */
export function applyEffects({ game, combat }, { source, target, record, from, comboStep = null }) {
  let result = { damage: 0 };
  for (const effect of record.effects) {
    switch (effect.kind) {
      case 'damage': {
        const factor = isBehind(source, target) ? effect.behind ?? 1 : 1;
        result = combat.hurt(target, {
          amount: damageOf(effect, source) * factor,
          type: effect.type,
          source,
          x: from.x,
          z: from.z,
          knockback: record.effects.find(({ kind }) => kind === 'knockback')?.force ?? 0,
          heavy: record.heavy,
          comboStep,
          hitPause: record.hitPause,
          shake: record.shake,
        });
        if (!result || result.blocked || result.killed) return result;
        break;
      }
      case 'knockback': // The damage effect's hit carries it.
        break;
      case 'status':
        if (effect.id === 'burning' && result.noBurning) break;
        combat.applyStatus(target, effect.id, effect.seconds, {
          amount: effect.amount ?? 0, sourceId: source?.id ?? null,
        });
        break;
      case 'heal':
        if (!effect.seconds) target.hp = Math.min(target.maxHp, target.hp + effect.amount);
        break;
      case 'interrupt':
        interrupt(game, target);
        break;
      default:
        throw new TypeError(`No such effect: ${effect.kind}`);
    }
  }
  return result;
}

/** What a shape covers: the point its hits come from, and the test for being in it. */
function areaOf(shape, { source, origin, facing, aim }) {
  switch (shape.kind) {
    case 'arc':
    case 'cone':
      return { from: origin, reaches: (target) => inArc(origin, facing, shape.range, shape.arcHalf, target) };
    case 'circle': {
      const intent = aim && { hasAim: true, aimX: aim.x, aimZ: aim.z };
      const from = aimPoint(origin, facing, intent, shape.range);
      return { from, reaches: (target) => inCircle(from, shape.radius, target) };
    }
    case 'self':
      return { from: origin, reaches: (target) => target === source };
    default:
      throw new TypeError(`No such shape: ${shape.kind}`);
  }
}

function mayHit(hits, source, target) {
  if (hits === 'all') return true;
  if (hits === 'self') return target === source;
  return target.side !== source?.side;
}

/**
 * Resolve a record once, from `origin` along `facing`; a shape with a range lands
 * at `aim`, or that far ahead without one. Returns the result for each combatant
 * it landed on. An arc is a swing, and says whether it hit anything.
 */
export function resolveAttack(ctx, { source, record, origin, facing, aim = null, comboStep = null }) {
  const { from, reaches } = areaOf(record.shape, { source, origin, facing, aim });
  const results = ctx.combat.combatants()
    .filter((target) => mayHit(record.hits, source, target) && reaches(target))
    .map((target) => applyEffects(ctx, { source, target, record, from, comboStep }))
    .filter((result) => result !== null);

  if (record.shape.kind === 'arc') {
    const swing = {
      sourceId: source?.id ?? null,
      side: source?.side ?? null,
      x: origin.x,
      z: origin.z,
      facing,
      comboStep,
      heavy: record.heavy,
    };
    if (results.length > 0) {
      const blocked = results.filter((result) => result.blocked).length;
      ctx.events?.emit('swingHit', { hits: results.length - blocked, blocked, ...swing });
    } else {
      ctx.events?.emit('swingMiss', swing);
    }
  }
  return results;
}
