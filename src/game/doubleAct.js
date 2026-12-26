// The rule of the Warm-Up Act, the boss of Floor 15's key room: two people, one microphone and one bar of Health. Whoever
// has the microphone is the act, and nothing touches them; the other can be hit. They throw it from one to the other and
// finish each other's lines, and while it is in the air anybody can hit it: then it lies on the floor, nobody is the act,
// and both can be hit until one of them has picked it up.
//
// `act` of the first one's kind says how: `partner` is who walks on with them, `holds` the seconds one of them keeps it in
// the first half and in the second, `flight` those it is in the air, `lost` those it lies on the floor, and `dazed`
// those they stand there for when it is hit away.
//
// What there is of it is plain data on the first of them: `mic`, { at: 'first' | 'second' | 'air' | 'floor', to, left, of, x, z,
// fromX, fromZ }, `pool`, the Health the two had as it was last looked at, and `whole`, the most they had then. `other` is the id each has of the other. The
// second one is sent in as the room goes live, is worth nothing, and falls with the first.
//
// Who is told of what: `micThrown`, `micCaught`, `micDropped` and `micFetched`, each with where.

import { LIVE_MONSTERS } from './content/live/monsters.js';

/** How big the microphone is to whoever swings at it, and the share of its way it has to have gone first. */
export const MIC_RADIUS = 0.6;
const OUT_OF_HAND = 0.12;
/** Seconds after it is caught before the line it was thrown for. */
const CATCHES = 0.2;
const EPSILON = 1e-6;

const ruleOf = ({ kind }) => LIVE_MONSTERS[kind]?.act;
const gapBetween = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

/** What a new one of a kind keeps for this, or nothing for anybody else. */
export const actOf = ({ act }) => {
  if (!act) return {};
  return act.second ? { other: null } : { other: null, pool: null, whole: null, mic: { at: 'first', to: 'second', left: act.holds[0], of: act.holds[0], x: 0, z: 0, fromX: 0, fromZ: 0 } };
};

/** The first of the two, given either, or null for anybody else. */
export function firstOf(enemies, enemy) {
  if (enemy.mic) return enemy;
  return enemy.other ? enemies.get(enemy.other) ?? null : null;
}

/** Whether one of the act has the microphone. Never true of anybody else. */
export function hasMic(enemies, enemy) {
  const first = firstOf(enemies, enemy);
  return Boolean(first?.mic) && first.mic.at === (first === enemy ? 'first' : 'second');
}

/** What whoever has the microphone does about a hit on its way in: nothing comes of it. For combat.js. */
export const waveOff = (den, enemy) => (hasMic(den.enemies, enemy) ? { blocked: true } : null);

function tell({ events }, name, { id, kind, roomId }, more) {
  events?.emit(name, { enemyId: id, kind, roomId, ...more });
}

/** Have the second one on, and see that the two know of each other. False while there is only one. */
function meet(den, first) {
  if (first.other) return den.enemies.get(first.other)?.alive ?? false;
  const { partner } = ruleOf(first);
  const second = [...den.enemies.values()].find(({ kind, alive, other, roomId }) => kind === partner && alive && !other && roomId === first.roomId);
  if (!second) {
    if (first.pool === null) den.sendIn(first, partner, 1);
    first.pool = first.hp;
    return false;
  }
  Object.assign(second, { other: first.id, hp: first.hp, maxHp: first.maxHp });
  Object.assign(first, { other: second.id, pool: first.hp, whole: first.maxHp });
  tell(den.ctx, 'actMeets', first, { other: second.id, x: second.x, z: second.z });
  return true;
}

/** What either has lost, both have. */
function share(first, second) {
  // Whoever leaves the game takes some of it with them: party.js. That is nobody's blow, and both have shrunk by it.
  if (first.maxHp !== first.whole) {
    Object.assign(first, { whole: first.maxHp, pool: first.hp });
    Object.assign(second, { maxHp: first.maxHp, hp: first.hp });
    return;
  }
  const left = Math.max(0, first.pool - Math.max(0, first.pool - first.hp) - Math.max(0, first.pool - second.hp));
  Object.assign(first, { hp: left, pool: left });
  second.hp = left;
}

const bodyAt = (first, second, at) => (at === 'first' ? first : second);

function hand(den, first, to, seconds, name) {
  const { mic } = first;
  Object.assign(mic, { at: to, to: to === 'first' ? 'second' : 'first', left: seconds, of: seconds });
  tell(den.ctx, name, first, { to, x: mic.x, z: mic.z });
}

/** One step of the microphone. */
function stepMic(den, first, second, step) {
  const { mic } = first;
  const { holds, flight } = ruleOf(first);
  const keeps = holds[first.phase - 1] ?? holds[0];
  mic.left = Math.max(0, mic.left - step);
  if (mic.at === 'air') {
    const to = bodyAt(first, second, mic.to);
    const along = 1 - mic.left / mic.of;
    Object.assign(mic, { x: mic.fromX + (to.x - mic.fromX) * along, z: mic.fromZ + (to.z - mic.fromZ) * along });
    if (mic.left > EPSILON) return;
    hand(den, first, mic.to, keeps, 'micCaught');
    // They finish the line that the other one began.
    const line = LIVE_MONSTERS[to.kind].moves.find((move) => move.mic);
    if (to.state === 'chase' && !to.queued) to.queued = { move: line.id, wait: CATCHES, near: false };
    return;
  }
  if (mic.at === 'floor') {
    if (mic.left > EPSILON) return;
    hand(den, first, gapBetween(mic, first) <= gapBetween(mic, second) ? 'first' : 'second', keeps, 'micFetched');
    return;
  }
  const holder = bodyAt(first, second, mic.at);
  Object.assign(mic, { x: holder.x, z: holder.z });
  // Not in the middle of a sentence.
  if (mic.left > EPSILON || !['chase', 'stagger'].includes(holder.state)) return;
  Object.assign(mic, { at: 'air', left: flight, of: flight, fromX: holder.x, fromZ: holder.z });
  const to = bodyAt(first, second, mic.to);
  tell(den.ctx, 'micThrown', first, { to: mic.to, x: holder.x, z: holder.z, toX: to.x, toZ: to.z, seconds: flight });
}

/** One step of the act, for the first of the two. */
export function stepAct(den, first, step) {
  if (!meet(den, first)) return;
  const second = den.enemies.get(first.other);
  share(first, second);
  if (first.hp <= 0) {
    // Both were hit at once, for more between them than there was.
    first.hp = 1;
    end(den.ctx, first, second.lastHitBy ?? first.lastHitBy);
    return;
  }
  const enraged = first.enraged || second.enraged;
  for (const each of [first, second]) Object.assign(each, { enraged, phase: Math.max(first.phase, second.phase) });
  stepMic(den, first, second, step);
}

/** Finish one of them off, on the account of whoever hit them last. */
function end({ combat }, body, by) {
  if (!body?.alive) return;
  combat.hurt(body, { amount: body.maxHp * 10, type: 'blunt', source: combat.byId(by), x: body.x, z: body.z, dot: true });
}

/** Whether the microphone is where it can be hit. */
export const isLoose = ({ mic }) => mic?.at === 'air' && 1 - mic.left / mic.of >= OUT_OF_HAND;

/** Somebody has hit it out of the air. */
export function knockDown(ctx, first, by) {
  if (!isLoose(first)) return;
  const { lost, dazed } = ruleOf(first);
  Object.assign(first.mic, { at: 'floor', left: lost, of: lost });
  for (const each of [first, ctx.combat.byId(first.other)]) if (each?.alive) ctx.combat.applyStatus(each, 'stunned', dazed);
  tell(ctx, 'micDropped', first, { by: by?.id ?? null, x: first.mic.x, z: first.mic.z });
}

/** One of the two is beaten, and that is the end of the act. */
export const hearAct = ({ ctx, enemies }) => ({
  kill({ targetId, by }) {
    const fallen = enemies.get(targetId);
    if (fallen?.other) end(ctx, enemies.get(fallen.other), by);
  },
});
