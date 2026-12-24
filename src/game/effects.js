// What an attack does to whom it reaches: `applyEffects` runs a record's effects
// on one target, and `castLanded` runs what is the caster's once a cast has
// landed. `ctx` is the sim's { game, combat, events, collision, fields }.

import { cancelCast } from './castState.js';
import { contestantOf } from './contestants.js';
import { interruptWindup } from './enemies.js';
import { hasten, slow } from './pace.js';
import { damageOf, gritFactor, healOf, modsOf } from './power.js';
import { hasStatus } from './statuses.js';

const BEHIND_COSINE = Math.cos(Math.PI / 3);
/** The shapes a guard can stop. A zone or a projectile in play has no shape, and goes past one. */
const MELEE_SHAPES = Object.freeze(['arc', 'dash']);

/**
 * Whether a hit comes from within 60 degrees of directly behind the way the target
 * faces: from where the source stands, or for a field's source, which stands
 * nowhere, from where the effect comes from.
 */
function isBehind(source, from, target) {
  if (!source || !Number.isFinite(target.facing)) return false;
  const at = Number.isFinite(source.x) ? source : from;
  const dx = at.x - target.x;
  const dz = at.z - target.z;
  const distance = Math.hypot(dx, dz);
  if (distance <= 1e-6) return false;
  return (dx * Math.sin(target.facing) + dz * Math.cos(target.facing)) / distance <= -BEHIND_COSINE;
}

/** Stop what a target is winding up for, be it a monster's attack or a contestant's cast. */
function interrupt(game, target) {
  interruptWindup(target);
  const contestant = contestantOf(game, target);
  if (contestant?.cast?.phase === 'windup') cancelCast(contestant);
}

/** What a record does to each of its targets. Effects `to: 'self'` are `castLanded`'s. */
function onTargets(record) {
  return record.effects.filter(({ to }) => to !== 'self');
}

const STUFFED_SECONDS = 6;

/**
 * Fill bars by fixed amounts: more from one whose perks say so, half for a target still
 * Stuffed from the last. It leaves its target Stuffed.
 */
export function restore({ game, combat, events }, { source, target, effect }) {
  const mult = (contestantOf(game, source)?.derived.itemMult ?? 1) * (hasStatus(target, 'stuffed') ? 0.5 : 1);
  const before = { hp: target.hp, mp: target.mp ?? 0, stamina: target.stamina ?? 0 };
  combat.heal(target, effect.hp * mult);
  if (target.maxMp) target.mp = Math.min(target.maxMp, target.mp + Math.round(effect.mp * mult));
  if (target.maxStamina) target.stamina = Math.min(target.maxStamina, target.stamina + Math.round(effect.sp * mult));
  combat.applyStatus(target, 'stuffed', STUFFED_SECONDS, { source });
  events?.emit('restored', {
    targetId: target.id,
    hp: target.hp - before.hp,
    mp: (target.mp ?? 0) - before.mp,
    stamina: (target.stamina ?? 0) - before.stamina,
  });
}

/** Get everyone out of the live room a target is in. */
function escape({ game, rooms, fields }, target) {
  const room = rooms.fightOf(target);
  if (!room || room.noEscape) return;
  fields.clear();
  rooms.backOut(room.id, game.contestants);
}

/** Hastened: time off the cooldowns of a contestant at once, or a quicker monster for so long. */
function quicken({ game, events }, target, seconds) {
  const contestant = contestantOf(game, target);
  if (contestant) hasten(contestant, seconds);
  else if (target.isEnemy) target.hastened = Math.max(target.hastened ?? 0, seconds);
  events?.emit('hastened', { id: target.id, seconds });
}

/**
 * Run a record's effects on one target, in order. Returns what `combat.hurt` said
 * of its damage: null if the hit did not land, and { damage: 0 } if it deals none.
 * Effects after a hit that was blocked, did not land or killed are skipped, and
 * all of them on a monster that is `held`, whose room is not live yet. A
 * `flat` damage effect has the source's statuses worked into its amount already.
 * Potency is that of the skill cast; a field names it `skillId`.
 */
export function applyEffects(ctx, {
  source, target, record, from, comboStep = null, effects = onTargets(record),
}) {
  const { game, combat, events } = ctx;
  if (target.held) return null;
  const skillId = record.skillId ?? record.id;
  const potency = modsOf(source).potency[skillId] ?? 1;
  let result = { damage: 0 };
  for (const effect of effects) {
    switch (effect.kind) {
      case 'damage': {
        const behind = isBehind(source, from, target) ? effect.behind ?? 1 : 1;
        const grit = (effect.grit ?? effect.amount === undefined) ? gritFactor(target) : 1;
        result = combat.hurt(target, {
          amount: damageOf(effect, { source, record }) * behind * grit,
          type: effect.type,
          source,
          x: from.x,
          z: from.z,
          knockback: effects.find(({ kind }) => kind === 'knockback')?.force ?? 0,
          heavy: record.heavy,
          bypassGuard: !MELEE_SHAPES.includes(record.shape?.kind),
          comboStep,
          hitPause: record.hitPause,
          shake: record.shake,
          flat: effect.flat ?? false,
        });
        if (!result || result.blocked || result.killed) return result;
        break;
      }
      case 'knockback': // The damage effect's hit carries it.
        break;
      case 'status':
        if (effect.id === 'burning' && result.noBurning) break;
        combat.applyStatus(target, effect.id, effect.seconds * (effect.id === 'stunned' ? 1 : potency), { source });
        break;
      case 'heal':
        combat.heal(target, healOf(effect, { source, skillId }), effect.seconds);
        break;
      case 'interrupt':
        interrupt(game, target);
        break;
      case 'hasten':
        quicken(ctx, target, effect.seconds * potency);
        break;
      case 'slow':
        slow(target, effect.seconds);
        events?.emit('slowed', { targetId: target.id, seconds: effect.seconds });
        break;
      case 'cleanse':
        combat.cleanse(target);
        break;
      case 'strip':
        combat.strip(target);
        break;
      case 'revive':
        combat.revive(target, effect.share);
        break;
      case 'restore':
        restore(ctx, { source, target, effect });
        break;
      case 'escape':
        escape(ctx, target);
        break;
      default:
        throw new TypeError(`No such effect: ${effect.kind}`);
    }
  }
  return result;
}

/** The targets whose hit landed, given each one's result: not null and not blocked. A kill counts. */
export function landedOn(targets, results) {
  return targets.filter((_, i) => results[i] !== null && !results[i].blocked);
}

/**
 * A cast has landed, on those in `struck`. `state` is what stays with the cast
 * while it can still land, the cast itself, a zone, a wave, a projectile or a dash: its
 * `castId`, null for what is no cast, and what it has done already.
 *
 * Effects `to: 'self'` are run once, on the caster, when the skill first lands,
 * hit or not; Hastened from a skill that hits foes waits for a foe to be hit.
 * `effectsLanded` is told once: for such a skill at its first hit on a foe, for
 * any other as it lands. Its `hits` counts everyone struck.
 */
export function castLanded(ctx, state, { source, record, struck }) {
  const atFoes = record.hits === 'foes' || record.hits === 'all';
  const tells = !state.reported && (!atFoes || struck.some(({ side }) => side !== source?.side));
  const due = record.effects.filter((effect) => effect.to === 'self'
    && (atFoes && effect.kind === 'hasten' ? tells : !state.landed));
  state.landed = true;
  const caster = ctx.combat.byId(source?.id);
  if (caster?.alive) {
    applyEffects(ctx, { source, target: caster, record, from: { x: caster.x, z: caster.z }, effects: due });
  }
  if (!tells) return;
  state.reported = true;
  if (state.castId === null) return;
  ctx.events?.emit('effectsLanded', {
    id: source.id, castId: state.castId, skillId: record.skillId ?? record.id, hits: struck.length,
  });
}
