// Casting: what a contestant's skill presses and loadout command do. A cast is
// plain data on the contestant and runs through three phases, landing once, on
// the first step of the active one. A dash makes the active phase last as long as
// it moves, and lands where it ends. While a cast lasts, `body.hold` and
// `body.castPose` tell the body how far it may move and how it looks.

import { advanceDash, resolveAttack } from './attacks.js';
import { aimPoint } from './shapes.js';
import { skillById } from './skills.js';

const LOADOUT_SLOTS = 4;
const PHASES = Object.freeze(['windup', 'active', 'recovery']);
// Nine steps of 1/60 do not add up to exactly 0.15.
const EPSILON = 1e-6;

function letGo(contestant) {
  contestant.cast = null;
  contestant.body.hold = null;
  contestant.body.castPose = null;
}

/** Drop a cast in progress. Its cost and its cooldown stay. */
export function cancelCast(contestant) {
  if (!contestant.cast) return;
  const { skillId, phase } = contestant.cast;
  letGo(contestant);
  contestant.body.events?.emit('skillCancelled', { id: contestant.id, skillId, phase });
}

/** Forget every cast and cooldown, for a new start. */
export function clearCasting(contestant) {
  letGo(contestant);
  contestant.cooldowns = {};
}

function mayEquip(game, contestant, slots) {
  if (contestant.cast || !Array.isArray(slots) || slots.length !== LOADOUT_SLOTS) return false;
  const ids = [...slots].filter((id) => id !== null);
  if (new Set(ids).size !== ids.length) return false;
  return ids.every((id) => contestant.known.includes(id) || (game.sandbox && skillById(id) !== null));
}

function applyCommand({ game, events }, contestant) {
  const { id, intent } = contestant;
  if (intent.command?.type !== 'setLoadout') return;
  const { type, slots } = intent.command;
  if (!mayEquip(game, contestant, slots)) {
    events.emit('commandRejected', { id, type });
    return;
  }
  contestant.loadout = [...slots];
  events.emit('loadoutChanged', { id, loadout: [...slots] });
}

function countDown(cooldowns, dt) {
  for (const id of Object.keys(cooldowns)) {
    const left = cooldowns[id] - dt;
    cooldowns[id] = left > EPSILON ? left : 0;
  }
}

/** Tell the body how the cast holds it, and how far along it is. */
function holdBody({ body, cast }, record) {
  const total = record.windup + record.active + record.recovery;
  const before = PHASES.slice(0, PHASES.indexOf(cast.phase)).reduce((sum, phase) => sum + record[phase], 0);
  // A dash moves the body itself, so the body stands still for the Intent.
  body.hold = cast.dash || (record.rooted && cast.phase === 'windup') ? 'rooted' : 'free';
  body.castPose = {
    castKind: record.pays === 'mp' ? 'spell' : 'physical',
    castProgress: Math.min(1, (before + Math.min(cast.time, record[cast.phase])) / total),
  };
}

function resolveCast(ctx, { body, cast }, record) {
  cast.resolved = true;
  resolveAttack(ctx, {
    source: body, record, origin: { x: body.x, z: body.z }, facing: cast.facing, aim: cast.aim,
  });
}

/** Move a cast on by `dt`, through as many phases as that ends. */
function advanceCast(ctx, contestant, dt) {
  const { cast } = contestant;
  const record = skillById(cast.skillId);
  cast.time += dt;
  if (cast.dash) {
    const over = advanceDash(ctx, { source: contestant.body, record, dash: cast.dash, dt });
    if (contestant.cast !== cast) return;
    if (over) Object.assign(cast, { phase: 'recovery', time: 0, dash: null });
    holdBody(contestant, record);
    return;
  }
  while (cast.time >= record[cast.phase] - EPSILON) {
    cast.time = Math.max(0, cast.time - record[cast.phase]);
    const next = PHASES[PHASES.indexOf(cast.phase) + 1];
    if (!next) {
      letGo(contestant);
      return;
    }
    cast.phase = next;
    if (next === 'active') {
      resolveCast(ctx, contestant, record);
      if (contestant.cast !== cast) return; // It killed its own caster.
      if (cast.dash) break;
    }
  }
  holdBody(contestant, record);
}

/** Why a slot cannot be cast now, or null once its cost is paid. */
function refusal(contestant, record, dt) {
  const { body, cast, cooldowns, intent } = contestant;
  if (!record) return 'empty';
  if (cooldowns[record.id] > 0) return 'cooldown';
  if (cast || body.busy) return 'busy';
  if (intent.dodgePressed && body.canRollWithin(dt)) return 'busy'; // A roll beats a skill, if it can start.
  return body.spend(record.pays, record.cost) ? null : 'cost';
}

function tryCast(ctx, contestant, slot, dt) {
  const { id, body, intent } = contestant;
  const skillId = contestant.loadout[slot];
  const record = skillById(skillId);
  const reason = refusal(contestant, record, dt);
  if (reason) {
    ctx.events.emit('skillFailed', { id, skillId, slot, reason });
    return;
  }
  contestant.cooldowns[skillId] = record.cooldown;
  body.faceAim(intent);
  const { range, distance } = record.shape;
  const aim = aimPoint(body, body.facing, intent, range ?? distance ?? 0);
  contestant.cast = { skillId, slot, phase: 'windup', time: 0, facing: body.facing, aim, resolved: false };
  holdBody(contestant, record);
  ctx.events.emit('skillCast', { id, skillId, slot, x: body.x, z: body.z, aimX: aim.x, aimZ: aim.z });
}

/** One step of casting for every living contestant. Runs before the bodies move. */
export function updateCasting(ctx, contestants, dt) {
  for (const contestant of contestants) {
    const { body, intent } = contestant;
    if (!body.alive) continue;
    applyCommand(ctx, contestant);
    countDown(contestant.cooldowns, dt);
    const wasCasting = contestant.cast !== null;
    const slot = intent.skillPressed.indexOf(true);
    if (slot >= 0) tryCast(ctx, contestant, slot, dt); // Refused during a cast, even on its last step.
    if (!wasCasting) continue;
    if (body.busy) cancelCast(contestant);
    else advanceCast(ctx, contestant, dt);
  }
}
