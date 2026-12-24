// Casting: what a contestant's skill presses and loadout command do. A cast is
// plain data on the contestant and runs through three phases, landing on the
// first step of the active one; a record with `strikes` lands at each of those
// times after it. A dash makes the active phase last as long as it moves, and
// lands where it ends. A leap moves the body over the whole active phase and
// lands as that ends. While a cast lasts, `body.hold` and `body.castPose` tell
// the body how far it may move and how it looks.

import { roomAtWorld } from '../world/dungeon.js';
import { advanceDash, castPoint, landLeap, reachesDowned, resolveAttack } from './attacks.js';
import { lastFit } from './shapes.js';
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

/** Where a leap has got to, on its line. */
function inTheAir({ fromX, fromZ, x, z, share }) {
  return { x: fromX + (x - fromX) * share, z: fromZ + (z - fromZ) * share };
}

/** Drop a cast in progress. Its cost and its cooldown stay. A leap comes down at the last spot on its line that fits. */
export function cancelCast(contestant) {
  if (!contestant.cast) return;
  const { skillId, phase, leap } = contestant.cast;
  if (leap) {
    const { body } = contestant;
    const spot = lastFit(body.collision, { x: leap.fromX, z: leap.fromZ }, inTheAir(leap), body.radius);
    body.moveTo(spot.x, spot.z);
  }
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
  // A dash and a leap move the body themselves, so it stands still for the Intent.
  body.hold = cast.dash || cast.leap || (record.rooted && cast.phase === 'windup') ? 'rooted' : 'free';
  body.castPose = {
    castKind: record.pays === 'mp' ? 'spell' : 'physical',
    castProgress: Math.min(1, (before + Math.min(cast.time, record[cast.phase])) / total),
    ...(cast.leap && { leap: cast.leap.share }),
  };
}

function resolveCast(ctx, { body, cast }, record, strike = null) {
  cast.resolved = true;
  resolveAttack(ctx, {
    source: body, record, origin: { x: body.x, z: body.z }, facing: cast.facing, aim: cast.aim, castId: cast.castId,
    state: cast, strike,
  });
}

/** Land the strikes that are due, `since` seconds after the active phase began. */
function landStrikes(ctx, contestant, record, since) {
  const { cast } = contestant;
  while (contestant.cast === cast && cast.strikes < record.strikes.length
    && since >= record.strikes[cast.strikes] - EPSILON) {
    cast.strikes += 1;
    resolveCast(ctx, contestant, record, cast.strikes - 1);
  }
}

/** Carry the body along its leap, as far as the active phase has gone. */
function fly({ body, cast }, record) {
  cast.leap.share = Math.min(1, cast.time / record.active);
  const { x, z } = inTheAir(cast.leap);
  body.moveTo(x, z);
}

/** Put a leaping body down at the leap's end, and land it there. */
function comeDown(ctx, { body, cast }, record) {
  body.moveTo(cast.leap.x, cast.leap.z);
  cast.leap = null;
  landLeap(ctx, { source: body, record, state: cast });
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
  if (cast.leap) fly(contestant, record);
  if (record.strikes && cast.phase !== 'windup') {
    landStrikes(ctx, contestant, record, (cast.phase === 'recovery' ? record.active : 0) + cast.time);
    if (contestant.cast !== cast) return;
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
      if (record.strikes) landStrikes(ctx, contestant, record, cast.time);
      else resolveCast(ctx, contestant, record);
      if (contestant.cast !== cast) return; // It killed its own caster.
      if (cast.dash) break;
    } else if (cast.leap) {
      comeDown(ctx, contestant, record);
      if (contestant.cast !== cast) return;
    }
  }
  holdBody(contestant, record);
}

/**
 * Whether a contestant is where a fight is still to be had: a room that has the
 * monsters it was loaded with. Anywhere in a sandbox; a floor with no dungeon has
 * no rooms.
 */
export function inLiveRoom({ game, floor }, { body }) {
  if (game.sandbox) return true;
  const room = floor?.dungeon ? roomAtWorld(floor.dungeon, body.x, body.z) : null;
  return room !== null && floor.roomsToClear.includes(room.id);
}

/** Why a slot cannot be cast now, or null once its cost is paid. */
function refusal(ctx, contestant, record, dt) {
  const { body, cast, cooldowns, intent } = contestant;
  if (!record) return 'empty';
  if (cooldowns[record.id] > 0) return 'cooldown';
  if (cast || body.busy) return 'busy';
  if (intent.dodgePressed && body.canRollWithin(dt)) return 'busy'; // A roll beats a skill, if it can start.
  if (record.hits === 'downed' && !reachesDowned(ctx, {
    source: body, record, origin: body, facing: body.moveFacing(intent),
  })) return 'nobody';
  if (record.needs === 'live_room' && !inLiveRoom(ctx, contestant)) return 'not_live';
  return body.spend(record.pays, record.cost) ? null : 'cost';
}

function tryCast(ctx, contestant, slot, dt) {
  const { id, body, intent } = contestant;
  const skillId = contestant.loadout[slot];
  const record = skillById(skillId);
  const reason = refusal(ctx, contestant, record, dt);
  if (reason) {
    ctx.events.emit('skillFailed', { id, skillId, slot, reason });
    return;
  }
  contestant.cooldowns[skillId] = record.cooldown;
  body.faceMove(intent);
  const aim = castPoint(ctx, { source: body, record, origin: body, facing: body.facing });
  const castId = ctx.game.nextCastId;
  ctx.game.nextCastId += 1;
  contestant.cast = {
    skillId, slot, phase: 'windup', time: 0, facing: body.facing, aim, resolved: false, castId,
    ...(record.strikes && { strikes: 0 }),
  };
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
