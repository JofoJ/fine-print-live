// Casting: what a contestant's skill presses do. A cast is plain data on the
// contestant and runs through three phases, landing on the first step of the
// active one; a record with `strikes` lands at each of those
// times after it. A dash makes the active phase last as long as it moves, and
// lands where it ends. A leap moves the body over the whole active phase and
// lands as that ends. While a cast lasts, `body.hold` and `body.castPose` tell
// the body how far it may move and how it looks.

import { aimAgain, isShot } from './aiming.js';
import {
  advanceDash, castPoint, landLeap, reachesDowned, resolveAttack,
} from './attacks.js';
import { cancelCast, inTheAir, letGo } from './castState.js';
import { BELT_KEYS, itemById, itemRefusal, recordById, useUp } from './items.js';
import { CARRYING, ECHO_SECONDS } from './classPerks.js';
import { changeSheet } from './contestants.js';
import { canPay, pay } from './costs.js';
import { countersignFor, fadeGlow, signCast } from './countersign.js';
import { hasten, rechargeOf, strikePaceOf } from './pace.js';
import { modsOf } from './power.js';
import { skillById } from './skills.js';

const PHASES = Object.freeze(['windup', 'active', 'recovery']);
// Nine steps of 1/60 do not add up to exactly 0.15.
const EPSILON = 1e-6;
/** What a perk for variety takes off every cooldown for a skill that is not the last one again. */
const VARIETY_SECONDS = 1;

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

function resolveCast(ctx, contestant, record, strike = null) {
  const { body, cast } = contestant;
  cast.resolved = true;
  if (cast.itemId) useUp(ctx, contestant, cast.itemId, cast.slot);
  if (cast.targetId) { // Who shoots and who is shot may both have moved since the cast began.
    cast.facing = aimAgain(ctx, { source: body, record, facing: cast.facing, targetId: cast.targetId });
    cast.aim = castPoint(ctx, { source: body, record, origin: body, facing: cast.facing });
    if (body.hold === 'rooted') body.facing = cast.facing;
  }
  if (!strike && record.shape.kind !== 'leap') signCast(ctx, contestant, record);
  if (contestant.cast !== cast) return;
  resolveAttack(ctx, {
    source: body, record, origin: { x: body.x, z: body.z }, facing: cast.facing, aim: cast.aim, castId: cast.castId,
    state: cast, strike, targetId: cast.targetId ?? null,
  });
  if (cast.dash || cast.leap || strike) return;
  landBeside(ctx, body, cast, record);
  signCast(ctx, contestant, record, { arrived: true });
}

/** Land what a skill does beside its own effects, for the other side say: where its caster is now, or at the aim. */
function landBeside(ctx, body, { facing, aim, fromX, fromZ }, record) {
  const { also } = record;
  if (!also || !body.alive) return;
  const origin = also.at === 'start' ? { x: fromX, z: fromZ } : { x: body.x, z: body.z };
  resolveAttack(ctx, { source: body, record: also, origin, facing: body.facing ?? facing, aim: also.at === 'aim' ? aim : null });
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
function comeDown(ctx, contestant, record) {
  const { body, cast } = contestant;
  body.moveTo(cast.leap.x, cast.leap.z);
  cast.leap = null;
  signCast(ctx, contestant, record);
  landLeap(ctx, { source: body, record, state: cast });
  landBeside(ctx, body, cast, record);
}

/** Move a cast on by `dt`, through as many phases as that ends. */
function advanceCast(ctx, contestant, dt) {
  const { cast } = contestant;
  const record = recordById(cast.itemId ?? cast.skillId);
  cast.time += dt;
  if (cast.dash) {
    const over = advanceDash(ctx, { source: contestant.body, record, dash: cast.dash, dt });
    if (contestant.cast !== cast) return;
    if (over) {
      Object.assign(cast, { phase: 'recovery', time: 0, dash: null });
      landBeside(ctx, contestant.body, cast, record);
      signCast(ctx, contestant, record, { arrived: true });
    }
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

/** Whether a contestant is where there is a fight to be had: a live room, or anywhere in a sandbox. */
export function inLiveRoom({ game, rooms }, { body }) {
  return game.sandbox || rooms.countsAsLive(body);
}

/** Why a slot cannot be cast now, or null once its cost is paid. */
function refusal(ctx, contestant, record, dt) {
  const { body, cast, cooldowns, intent } = contestant;
  if (!record) return 'empty';
  if (cooldowns[record.id] > 0) return 'cooldown';
  if (cast || body.taken) return 'busy';
  if (intent.dodgePressed && body.canRollWithin(dt)) return 'busy'; // A roll beats a skill, if it can start.
  if (record.hits === 'downed' && !reachesDowned(ctx, {
    source: body, record, origin: body, facing: body.moveFacing(intent),
  })) return 'nobody';
  if (record.needs === 'live_room' && !inLiveRoom(ctx, contestant)) return 'not_live';
  if (!canPay(record, contestant)) return 'cost';
  payFor(ctx, contestant, record);
  return null;
}

/** Take a skill's cost and start its cooldown, unless this one is free. A perk may hurry the others along. */
function payFor(ctx, contestant, record) {
  const { id, body, sheet, cooldowns } = contestant;
  const { freeCast, variety } = modsOf(body);
  if (freeCast > 0 && ctx.combat.rng?.chance(freeCast)) {
    ctx.events.emit('freeCast', { id, skillId: record.id, x: body.x, z: body.z });
    return;
  }
  pay(record, contestant, (gold) => {
    changeSheet(ctx, contestant, { ...sheet, gold: sheet.gold - gold });
  });
  if (variety && contestant.lastSkill && contestant.lastSkill !== record.id) hasten(contestant, VARIETY_SECONDS);
  contestant.lastSkill = record.id;
  cooldowns[record.id] = record.cooldown;
}

/** Whether a skill can be done over where it is: one that is done to enemies, and does not carry its caster off. */
export const canRepeat = (record) => record.hits === 'foes' && !CARRYING.includes(record.shape.kind);

/** Whether a skill may be said twice: such a one, aimed at a single enemy. With `all`, any that strikes. */
function mayEcho(record, all) {
  return all ? record.hits === 'foes' : !record.aoe && canRepeat(record);
}

function tryCast(ctx, contestant, slot, dt) {
  const { id, body, intent } = contestant;
  const skillId = contestant.sheet.loadout[slot];
  const record = skillById(skillId);
  const reason = refusal(ctx, contestant, record, dt);
  if (reason) {
    ctx.events.emit('skillFailed', { id, skillId, slot, reason });
    return;
  }
  body.endSwing();
  const targetId = body.faceShot(intent, record);
  const aim = castPoint(ctx, { source: body, record, origin: body, facing: body.facing });
  const castId = ctx.game.nextCastId;
  const signing = countersignFor(contestant, record);
  ctx.game.nextCastId += 1;
  contestant.cast = {
    skillId, itemId: null, slot, phase: 'windup', time: 0, facing: body.facing, aim, resolved: false, castId,
    fromX: body.x, fromZ: body.z,
    ...(isShot(record) && { targetId }), // the foe a shot is meant for
    ...(record.strikes && { strikes: 0 }),
    ...(signing && { signing }), // the class whose countersign it carries
  };
  // A grudge goes into the first skill that can carry it, and is that skill's until the next one.
  if (record.hits === 'foes') Object.assign(body, { grudgeSkill: body.grudge ? skillId : null, grudge: false });
  const { echo, echoAll } = modsOf(body);
  if (echo > 0 && mayEcho(record, echoAll) && ctx.combat.rng?.chance(echo)) {
    const carried = CARRYING.includes(record.shape.kind) ? record.active : 0; // It lands first.
    contestant.echo = { skillId, facing: body.facing, aim, time: record.windup + carried + ECHO_SECONDS };
  }
  holdBody(contestant, record);
  ctx.events.emit('skillCast', { id, skillId, slot, x: body.x, z: body.z, aimX: aim.x, aimZ: aim.z });
}

/** Start using what is on one side of the belt, or say why not. It is used up when it takes effect. */
function tryItem(ctx, contestant, slot, dt) {
  const { id, body, intent, sheet } = contestant;
  const itemId = sheet.belt[slot];
  const reason = itemRefusal(ctx, contestant, slot, { busy: intent.dodgePressed && body.canRollWithin(dt) });
  if (reason) {
    ctx.events.emit('itemFailed', { id, itemId, slot, reason });
    return;
  }
  const record = itemById(itemId);
  body.endSwing();
  const targetId = body.faceShot(intent, record);
  const aim = castPoint(ctx, { source: body, record, origin: body, facing: body.facing });
  contestant.cast = {
    skillId: null, itemId, slot, phase: 'windup', time: 0, facing: body.facing, aim, resolved: false, castId: null,
    ...(isShot(record) && { targetId }),
  };
  holdBody(contestant, record);
  ctx.events.emit('itemStarted', { id, itemId, slot, x: body.x, z: body.z, aimX: aim.x, aimZ: aim.z });
}

/** Take a step off every living contestant's cooldowns, and do nothing else. */
export function coolDown(contestants, dt) {
  for (const { body, cooldowns } of contestants) if (body.alive) countDown(cooldowns, dt * rechargeOf(body));
}

/** One step of casting for every living contestant. Runs before the bodies move. */
export function updateCasting(ctx, contestants, dt) {
  for (const contestant of contestants) {
    const { body, intent } = contestant;
    fadeGlow(contestant, dt);
    if (!body.alive) continue;
    countDown(contestant.cooldowns, dt * rechargeOf(body));
    const wasCasting = contestant.cast !== null;
    const slot = intent.skillPressed.indexOf(true);
    if (slot >= 0) tryCast(ctx, contestant, slot, dt); // Refused during a cast, even on its last step.
    for (const [belt, pressed] of BELT_KEYS) if (intent[pressed]) tryItem(ctx, contestant, belt, dt);
    if (!wasCasting) continue;
    if (body.busy) cancelCast(contestant);
    else advanceCast(ctx, contestant, dt * strikePaceOf(body));
  }
}
