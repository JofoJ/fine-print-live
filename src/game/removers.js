// What the Receiver's removers of Floor 12 do besides their moves: the traits that
// content/live/monsters.js lists as `tags`, `carries`, `queues`, `bows` and `turns`. What each keeps is
// plain data on its monster: `tagged`, `load`, `waiting` and `turned`. possession.js has the lots.

import { changeSheet } from './contestants.js';
import { LIVE_MONSTERS, moveOf } from './content/live/monsters.js';
import { brightest } from './larder.js';
import { addItem, countOf, spendItem } from './pack.js';
import { canReach, inRect } from './shapes.js';

/** A field with less than this left to it is not worth lifting. */
const WORTH_LIFTING = 0.8;
const STEPS_UP = 0.7; // Seconds between being next and doing something about it.
const CALLED = 0.15; // Whoever comes for a tag is hastened for as long as it is there, and this much longer.
/** A machine hits monsters this many times as hard as contestants: they have that much more Health. */
const TURNED_BLOW = 4;

const alliesOf = (enemies, enemy) => [...enemies.values()].filter((other) => (
  other !== enemy && other.alive && !other.held && other.roomId === enemy.roomId));

/** What a new monster of a kind keeps for these traits, or nothing for a kind that has none. */
export function mannersOf({ tags, carries, queues, turns }) {
  return {
    ...(tags && { tagged: null }), // { id, left }: whom it has tagged, and for how long yet
    ...(carries && { load: null }), // { itemId, ownerId } or { zone }
    ...(queues && { waiting: false }),
    ...(turns && { turned: 0 }), // Seconds it is still on the contestants' side.
  };
}

// ---- Whom a monster goes for -------------------------------------------------

/** The contestants a monster picks its target from: those it may fight, or fewer. Each is { id, body }. */
export function soughtBy({ enemies }, enemy, contestants) {
  if (enemy.turned > 0) return foesOfTurned(enemies, enemy).map((body) => ({ id: body.id, body }));
  if (enemy.statuses.taunted) return contestants;
  if (enemy.post) {
    const on = contestants.filter(({ body }) => !body.dead && inRect(enemy.post.lot, body));
    return on.length > 0 ? on : contestants;
  }
  if (LIVE_MONSTERS[enemy.kind]?.drawn) return brightest(enemy, contestants);
  for (const { tagged, alive, held, roomId } of enemies.values()) {
    if (!tagged || !alive || held || roomId !== enemy.roomId) continue;
    const found = contestants.find(({ id, body }) => id === tagged.id && !body.dead);
    if (found) return [found];
  }
  return contestants;
}

const foesOfTurned = (enemies, enemy) => alliesOf(enemies, enemy).filter((other) => other.side !== enemy.side && other.aggro && !other.ebbed);

// ---- One step ----------------------------------------------------------------

function stepTag({ enemies }, enemy, step) {
  if (!enemy.tagged) return;
  enemy.tagged.left -= step;
  if (enemy.tagged.left <= 0) enemy.tagged = null;
  else for (const other of alliesOf(enemies, enemy)) other.hastened = Math.max(other.hastened ?? 0, CALLED);
}

/** Whether it is not its turn: as many of its kind come forward as there are contestants to see to. One with a post waits for somebody to step on it. */
function hasToWait({ enemies, contestants }, enemy) {
  const about = contestants.filter(({ body }) => !body.dead);
  if (enemy.post) return !about.some(({ body }) => inRect(enemy.post.lot, body));
  let before = 0;
  for (const other of enemies.values()) {
    if (other === enemy) return before >= Math.max(1, about.length);
    if (other.kind === enemy.kind && other.alive && !other.held && !other.post && other.roomId === enemy.roomId) before += 1;
  }
  return false;
}

function stepQueue(den, enemy) {
  const waited = enemy.waiting;
  enemy.waiting = hasToWait(den, enemy);
  if (!waited || enemy.waiting) return;
  enemy.attackCooldown = Math.max(enemy.attackCooldown, STEPS_UP);
  den.ctx.events?.emit('nextUp', { enemyId: enemy.id, kind: enemy.kind, x: enemy.x, z: enemy.z });
}

/** One step of the traits of an awake monster, whatever else it is doing. */
export function stepManners(den, enemy, step) {
  const { tags, queues } = LIVE_MONSTERS[enemy.kind];
  if (tags) stepTag(den, enemy, step);
  if (queues) stepQueue(den, enemy);
  if (enemy.turned > 0) {
    enemy.turned = Math.max(0, enemy.turned - step);
    // With nobody left to read to it is the show's again, so that its room can be cleared.
    if (enemy.turned === 0 || foesOfTurned(den.enemies, enemy).length === 0) turnBack(den.ctx, enemy);
  }
}

/** Who stands before one that waits in line, or null for one that waits at a post. */
export function aheadOf({ enemies }, enemy) {
  let ahead = null;
  for (const other of enemies.values()) {
    if (other === enemy) break;
    if (other.kind === enemy.kind && other.alive && !other.held && !other.post && other.roomId === enemy.roomId) ahead = other;
  }
  return enemy.post ? null : ahead;
}

// ---- What a blow does --------------------------------------------------------

/** What a blow is multiplied by, for combat.terms: more at one that waits its turn or is taking a bow, and more from a machine that has been turned. */
export function mannersFactor(combat, source, target) {
  const live = LIVE_MONSTERS[target.kind];
  let factor = 1;
  if (live?.queues && target.waiting) factor *= live.queues.softer;
  if (live?.bows && target.state === 'recover' && target.move === live.bows.move) factor *= live.bows.softer;
  if (source && target.side === 'monster' && combat.byId(source.id)?.turned > 0) factor *= TURNED_BLOW;
  return factor;
}

function takeGadget(ctx, enemy, contestant) {
  const { sheet } = contestant;
  const itemId = sheet.belt.gadget;
  if (enemy.load || !itemId || countOf(sheet.items, itemId) < 1) return;
  changeSheet(ctx, contestant, spendItem(sheet, itemId));
  enemy.load = { itemId, ownerId: contestant.id };
  ctx.events?.emit('carriedOff', { enemyId: enemy.id, id: contestant.id, itemId, x: enemy.x, z: enemy.z });
}

/** The field of its foes' nearest to a monster that it could pick up from where it is, or null. */
export function fieldToLift({ fields, collision }, enemy, { shape }) {
  if (enemy.load) return null;
  const gap = ({ x, z }) => Math.hypot(x - enemy.x, z - enemy.z);
  return fields.zones
    .filter((zone) => zone.side && zone.side !== enemy.side && !zone.follow && zone.time >= zone.delay
      && zone.duration + zone.delay - zone.time >= WORTH_LIFTING && gap(zone) <= shape.radius && canReach(collision, enemy, zone))
    .reduce((best, zone) => (best && gap(best) <= gap(zone) ? best : zone), null);
}

/** Pick a field up off the floor. Its time stands still while it is carried. */
export function liftField(ctx, enemy, move) {
  const zone = fieldToLift(ctx, enemy, move);
  if (!zone) return;
  ctx.fields.zones.splice(ctx.fields.zones.indexOf(zone), 1);
  enemy.load = { zone };
  ctx.events?.emit('carriedOff', { enemyId: enemy.id, id: zone.sourceId, skillId: zone.skillId, x: zone.x, z: zone.z });
}

/** Give what a monster carries back to whoever it is off, as when its room is set up again. */
export function giveBack(ctx, enemy) {
  const owner = enemy.alive && enemy.load?.itemId && ctx?.game?.contestants.find(({ id }) => id === enemy.load.ownerId);
  if (!owner) return;
  changeSheet(ctx, owner, addItem(owner.sheet, enemy.load.itemId).sheet);
  enemy.load = null;
}

/** The gadgets that monsters carry about which are off this contestant. */
export function carriedOff(enemies, contestantId) {
  return [...enemies.values()].filter(({ alive, load }) => alive && load?.itemId && load.ownerId === contestantId).map(({ load }) => load.itemId);
}

/** What the traits hear of what happens, for installTraits. */
export function hearManners({ ctx, enemies }) {
  return {
    contestantHit({ id, sourceId, dot }) {
      const enemy = enemies.get(sourceId);
      const live = LIVE_MONSTERS[enemy?.kind];
      if (!enemy?.alive || !live || dot) return;
      if (live.tags) {
        if (enemy.tagged?.id !== id) ctx.events.emit('tagged', { id, enemyId: enemy.id, x: enemy.x, z: enemy.z });
        enemy.tagged = { id, left: live.tags };
      }
      const contestant = live.carries && moveOf(enemy.kind, enemy.move)?.takes && ctx.game.contestants.find((entry) => entry.id === id);
      if (contestant) takeGadget(ctx, enemy, contestant);
    },
    /** A tag is on a string. It does not survive a roll. */
    dodge({ id }) {
      let had = false;
      for (const enemy of enemies.values()) {
        if (enemy.tagged?.id !== id) continue;
        enemy.tagged = null;
        had = true;
      }
      if (had) ctx.events.emit('tagLost', { id });
    },
    /** What it carried falls where it does. loot.js drops the gadget. */
    kill({ targetId }) {
      const enemy = enemies.get(targetId);
      if (enemy?.turned > 0) turnBack(ctx, enemy);
      if (!enemy?.load?.zone) return;
      ctx.fields.zones.push({ ...enemy.load.zone, x: enemy.x, z: enemy.z });
      enemy.load = null;
      ctx.events.emit('putDown', { enemyId: enemy.id, x: enemy.x, z: enemy.z });
    },
  };
}

// ---- A machine that changes sides ---------------------------------------------

/** Turn a machine of the show round to read to its own side for so many seconds. False for what cannot be turned. */
export function turnOver(ctx, enemy, seconds) {
  if (!enemy?.alive || enemy.held || !LIVE_MONSTERS[enemy.kind]?.turns) return false;
  const fresh = enemy.turned <= 0;
  enemy.turned = Math.max(enemy.turned, seconds);
  if (!fresh) return true;
  Object.assign(enemy, { side: 'contestant', state: 'chase', stateTime: 0, telegraph: 0, attack: null, queued: null, attackCooldown: STEPS_UP });
  ctx.events?.emit('turnedOver', { enemyId: enemy.id, kind: enemy.kind, seconds, x: enemy.x, z: enemy.z });
  return true;
}

function turnBack(ctx, enemy) {
  Object.assign(enemy, { side: 'monster', turned: 0 });
  if (enemy.alive) Object.assign(enemy, { state: 'chase', stateTime: 0, telegraph: 0, attack: null, queued: null, attackCooldown: STEPS_UP });
  ctx.events?.emit('turnedBack', { enemyId: enemy.id, kind: enemy.kind, x: enemy.x, z: enemy.z });
}
