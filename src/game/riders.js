// The rules of riders, the terms the show attaches to an ordinary monster: which rooms of
// a floor have one, and what each does. content/live/riders.js describes them. What a rider
// keeps is on its monster: `rider` its id, `coverIn`, `renewIn` and `taken`.

import { RNG, deriveSeed } from '../core/rng.js';
import { changeSheet } from './contestants.js';
import { LIVE_MONSTERS } from './content/live/monsters.js';
import { RIDER_IDS, RIDER_TUNING, ridersFrom } from './content/live/riders.js';
import { hasStatus } from './statuses.js';

/** Nobody's first fight has one. */
const FIRST_ROOM = Object.freeze({ floor: 1, roomId: 1 });

/** Whether a kind may have this rider: not one whose point it would spoil, or that could never use it. */
export function mayRide(kind, rider) {
  const live = LIVE_MONSTERS[kind];
  if (!live || live.boss) return false;
  if (rider === 'duplicate') return !live.splits;
  if (rider === 'repossessor') return live.speed > 0;
  return true;
}

/** The posts of a room whose monsters may have some rider. */
const postsOf = ({ monsters }) => monsters.map((kind, i) => ({ kind, i })).filter(({ kind }) => RIDER_IDS.some((id) => mayRide(kind, id)));

/** These two are about the others in the room, so there have to be some. */
const NEEDS_COMPANY = Object.freeze(['underwriter', 'insurance']);
const fits = ({ monsters }, kind, rider) => mayRide(kind, rider) && (!NEEDS_COMPANY.includes(rider) || monsters.length > 1);

/**
 * Which monsters of a floor have a rider in this run, as a Map: room id -> { post, rider }.
 * `rooms` are the drawn floor's. The same run seed gives the same ones, however often it is asked.
 */
export function ridersOf(runSeed, floor, rooms) {
  const rng = new RNG(deriveSeed(runSeed, 'riders', floor));
  const open = rooms.filter(({ id, kind, role, rank, monsters }) => (
    kind === 'sealed' && role === 'combat' && !rank && monsters?.length > 1
      && !(floor === FIRST_ROOM.floor && id === FIRST_ROOM.roomId)));
  const count = rng.int(...(RIDER_TUNING.rooms[floor] ?? [0, 0]));
  const riders = rng.shuffle(ridersFrom(floor));
  const found = new Map();
  for (const room of rng.shuffle([...open]).slice(0, count)) {
    const { kind, i } = rng.pick(postsOf(room));
    const at = riders.findIndex((rider) => fits(room, kind, rider));
    if (at < 0) continue;
    found.set(room.id, { post: i, rider: riders.splice(at, 1)[0] });
  }
  return found;
}

/** Riders of this floor for up to `count` of these monsters that have none, each a different one: [{ monster, rider }]. */
export function drawRiders(rng, monsters, count, floor) {
  const riders = rng.shuffle(ridersFrom(floor));
  const drawn = [];
  for (const monster of rng.shuffle(monsters.filter(({ rider }) => !rider))) {
    if (drawn.length === count) break;
    const at = riders.findIndex((rider) => fits({ monsters }, monster.kind, rider));
    if (at >= 0) drawn.push({ monster, rider: riders.splice(at, 1)[0] });
  }
  return drawn;
}

/** Attach a rider to a monster that is there already. */
export function attachRider(monster, rider) {
  const maxHp = Math.round(monster.maxHp * RIDER_TUNING.health);
  Object.assign(monster, { rider, hp: monster.hp + maxHp - monster.maxHp, maxHp });
}

const others = (enemies, enemy) => [...enemies.values()].filter((other) => (
  other !== enemy && other.alive && !other.held && other.roomId === enemy.roomId));

/** What a Severance Package leaves: a circle that goes off after a moment, on whoever is in it. */
function blastOf(enemy, damageTo) {
  const { radius, delay } = RIDER_TUNING.blast;
  return {
    id: 'severance', name: 'Severance Package', hits: damageTo === 'monster' ? 'allies' : 'foes', heavy: true, hitPause: 0.05, shake: 0.35,
    shape: { kind: 'circle', range: 0, radius, delay },
    effects: [
      { kind: 'damage', type: 'fire', amount: blastDamage(enemy, damageTo), flat: true },
      ...(damageTo === 'monster' ? [] : [{ kind: 'knockback', force: 6 }]),
    ],
  };
}

function blastDamage({ level }, damageTo) {
  const { base, perLevel, toMonsters } = RIDER_TUNING.blast;
  return Math.round((base + perLevel * level) * (damageTo === 'monster' ? toMonsters : 1));
}

/** What each does when its monster dies. */
const AT_DEATH = {
  underwriter({ ctx, enemies }, enemy) {
    for (const other of others(enemies, enemy)) {
      if (other.statuses.shielded?.sourceId === enemy.id) ctx.combat.removeStatus(other, 'shielded');
    }
  },
  duplicate({ sendIn }, enemy) {
    const { count, share } = RIDER_TUNING.copies;
    for (let i = 0; i < count; i += 1) {
      sendIn(enemy, enemy.kind, i % 2 === 0 ? 1 : -1, { hp: Math.max(1, Math.round(enemy.maxHp * share)), size: 'small' });
    }
  },
  insurance({ ctx, enemies }, enemy) {
    for (const other of others(enemies, enemy)) ctx.combat.heal(other, RIDER_TUNING.insurance.share * other.maxHp);
  },
  severance({ ctx }, enemy) {
    for (const side of ['contestant', 'monster']) {
      ctx.fields.spawnZone({ source: enemy, record: blastOf(enemy, side), x: enemy.x, z: enemy.z });
    }
  },
};

/** Listen for what riders answer to. `sendIn(enemy, kind, side, more)` is the EnemySystem's. Returns what stops it. */
export function installRiders({ events, enemies, sendIn, ctx }) {
  const heard = {
    hit({ targetId }) {
      const enemy = enemies.get(targetId);
      if (enemy?.rider === 'renewal') enemy.renewIn = RIDER_TUNING.renewal.wait;
    },
    kill({ targetId }) {
      const enemy = enemies.get(targetId);
      if (!enemy?.rider) return;
      AT_DEATH[enemy.rider]?.({ ctx, enemies, sendIn }, enemy);
      for (const { body } of ctx.game.contestants) {
        if (ctx.rooms.roomAt(body)?.id === enemy.roomId) ctx.combat.heal(body, RIDER_TUNING.mends * body.maxHp);
      }
    },
    contestantHit({ id, sourceId, dot }) {
      const enemy = enemies.get(sourceId);
      if (enemy?.rider !== 'repossessor' || !enemy.alive || dot) return;
      const contestant = ctx.game.contestants.find((entry) => entry.id === id);
      const { share, least } = RIDER_TUNING.taken;
      const amount = Math.min(contestant?.sheet.gold ?? 0, Math.max(least, Math.round((contestant?.sheet.gold ?? 0) * share)));
      if (amount <= 0) return;
      changeSheet(ctx, contestant, { ...contestant.sheet, gold: contestant.sheet.gold - amount });
      enemy.taken += amount;
      events.emit('repossessed', { id, enemyId: enemy.id, amount, x: enemy.x, z: enemy.z });
    },
  };
  for (const [name, hear] of Object.entries(heard)) events.on(name, hear);
  return () => {
    for (const [name, hear] of Object.entries(heard)) events.off(name, hear);
  };
}

/** One step of an awake monster's rider. */
export function updateRider({ ctx, enemies }, enemy, step) {
  if (enemy.rider === 'underwriter') {
    enemy.coverIn = Math.max(0, enemy.coverIn - step);
    if (enemy.coverIn > 0) return;
    enemy.coverIn = RIDER_TUNING.cover.again;
    for (const other of others(enemies, enemy)) {
      if (!hasStatus(other, 'shielded')) ctx.combat.applyStatus(other, 'shielded', RIDER_TUNING.cover.seconds, { source: enemy });
    }
  }
  if (enemy.rider === 'renewal') {
    enemy.renewIn = Math.max(0, enemy.renewIn - step);
    if (enemy.renewIn === 0 && enemy.hp < enemy.maxHp) {
      enemy.renewIn = RIDER_TUNING.renewal.every;
      ctx.combat.heal(enemy, RIDER_TUNING.renewal.share * enemy.maxHp);
    }
  }
  if (enemy.rider === 'penalty' && isRoused(enemy)) {
    enemy.hastened = Math.max(enemy.hastened, 0.5);
    enemy.attackCooldown = Math.max(0, enemy.attackCooldown - step * RIDER_TUNING.penalty.rush);
  }
}

/** Whether one on a Penalty Rate has been hurt enough to hurry. */
export const isRoused = ({ hp, maxHp }) => hp < maxHp * RIDER_TUNING.penalty.below;

/** What a dead monster's rider adds to what it was worth: gold it took, twice over, and something for the belt. */
export function riderPay(enemy, { rng, items }) {
  return { gold: enemy.taken * RIDER_TUNING.taken.back, itemId: rng.pick(items) };
}
