// Floor 14's rule: the Cook looks in, and puts whoever is in the open back on the board. A floor has it if its
// drawing gives `covers`; on any other `game.cook` is null and nothing here does anything.
//
// It is `game.cook`, plain data:
//   covers  { id, roomId, x, z, radius } of each thing that somebody can be under
//   boards  { roomId, x, z, radius } of the chopping board of each room that has a cover
//   fight   the clock of the room that is being fought in, or null: { roomId, left, looks, runs, served }. `left` is the
//           seconds until she looks in, `looks` how often she has in this fight, `runs` the id of a monster ->
//           the id of the cover it is making for or under, or null for one that has given it up, and `served` the ids
//           of the monsters that lie on the board with nobody put back among them, until they are awake
//   open    { roomId, left } for the moment that the door is open, and then null
//
// She comes on the clock alone: there is no chance in it, so whoever has counted once knows. Her steps are heard for
// STEPS_FOR seconds before. Then everybody who is seen, contestant or monster, is on the board at once and stunned,
// and whatever they were in the middle of is over. She takes no Health, and for as long as a contestant cannot do
// anything about it nor does anybody else. A boss is too big to be put anywhere, unless its kind is `boarded`.
// A contestant who is put down among monsters wakes them. If she has seen no contestant the room is served: they lie
// there for longer, and every blow does them more until they wake. That is what it is worth to be under something.
//
// A cover is no wall. Whoever has their middle inside its circle is under it. One monster fits under one, or two
// contestants: a monster does not go where a contestant is, and gives up a cover that somebody comes to. One that
// stands at somebody who is under something is not under it itself, however near it is.
//
// No fight is ever saved, so a save holds nothing of it.

import { cancelCast } from './castState.js';
import { LIVE_MONSTERS } from './content/live/monsters.js';
import { canReach, moverOf } from './shapes.js';
import { hasStatus } from './statuses.js';
import { isItsGround } from './strays.js';

/** The seconds of a fight before she looks in, and those between one time and the next. */
export const FIRST_LOOK = 12;
export const LOOK_EVERY = 16;
/** How long before it she is heard, and how long before it the light under the door goes across the floor. */
export const STEPS_FOR = 4;
export const LIGHT_FOR = 1;
/** When each of her steps falls, in seconds before she looks in. Each is louder than the one before. */
export const STEPS = Object.freeze([4, 3.35, 2.7, 2.05, 1.4, 0.75]);
/** How long the door is open, for the picture: what it does is done as it opens. */
export const DOOR_SECONDS = 0.9;
/** The seconds whoever is put back is stunned for: `served` is a monster's with no contestant among them. A kind may be `boarded` for a time of its own. */
export const PUT_BACK = Object.freeze({ contestant: 1, monster: 1.8, served: 4.5 });
/** How many times as much a blow does to a monster that is served. */
export const SOFTER = 1.4;
/** Nothing hits a contestant who is put back until so long after they can move again. */
export const SAFE_AFTER = 0.3;
/** How far a monster runs for cover, how much faster than it walks, and how near to its way a contestant is in it. */
export const SCUTTLE = Object.freeze({ reach: 7, pace: 1.35, way: 0.8 });
/** The board of a room whose drawing gives none: a circle of this radius in the middle of it. */
const BOARD_RADIUS = 1.8;
/** How far out from the middle of the board a body is set down, as shares of its radius, and then metres past its edge. */
const RINGS = Object.freeze([0.72, 1, 0.4, 0]);
const BEYOND = Object.freeze([0.6, 1.2, 1.8, 2.4, 3, 3.6]);
const WAYS = 24; // as many places round a ring
const APART = 0.06; // metres between two that are set down side by side
const EPSILON = 1e-6;

const gapBetween = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const facingTo = (from, to) => Math.atan2(to.x - from.x, to.z - from.z);

/** What she does on a floor as it is drawn, or null for a floor with nothing to be under. */
export function newCook(dungeon) {
  const covers = dungeon?.covers ?? [];
  if (covers.length === 0) return null;
  const drawn = dungeon.boards ?? [];
  const rooms = (dungeon.rooms ?? []).filter(({ id }) => covers.some(({ roomId }) => roomId === id) && !drawn.some(({ roomId }) => roomId === id));
  return {
    covers: covers.map(({ id, roomId = null, x, z, radius }) => ({ id, roomId, x, z, radius })),
    boards: [
      ...drawn.map(({ roomId = null, x, z, radius = BOARD_RADIUS }) => ({ roomId, x, z, radius })),
      ...rooms.map(({ id, cx, cz }) => ({ roomId: id, x: cx, z: cz, radius: BOARD_RADIUS })),
    ],
    fight: null,
    open: null,
  };
}

/** What she does on the floor a game is on, or null. */
export const cookOf = (game) => game.cook ?? null;

/** What there is to be under in a room, each { id, roomId, x, z, radius }. */
export const coversOf = (cook, roomId) => (cook?.covers ?? []).filter((cover) => cover.roomId === roomId);

/** The chopping board of a room, or null. */
export const boardOf = (cook, roomId) => cook?.boards.find((board) => board.roomId === roomId) ?? null;

/** What a point of a room is under, or null for a point in the open. */
export const coverAt = (cook, roomId, x, z) => coversOf(cook, roomId).find((cover) => gapBetween(cover, { x, z }) <= cover.radius) ?? null;

/** Whether whoever stands at a point of a room is not seen. */
export const isCovered = (cook, roomId, x, z) => coverAt(cook, roomId, x, z) !== null;

/** The seconds until she looks into a room, once her steps are heard there, or null. */
export function comingIn(cook, roomId) {
  const fight = cook?.fight;
  return fight && fight.roomId === roomId && fight.left <= STEPS_FOR + EPSILON ? fight.left : null;
}

/** How many of her steps have fallen, with so many seconds to go. */
export const stepsBy = (left) => STEPS.filter((at) => left <= at + EPSILON).length;

export class CookSystem {
  /** `kinds` is the table that says who `scuttles`, and who is `boarded`. */
  constructor(ctx, { kinds = LIVE_MONSTERS } = {}) {
    this.ctx = ctx;
    this.kinds = kinds;
    this.isPractice = false;
  }

  get cook() {
    return this.ctx.game.cook;
  }

  /** Take a floor as it is drawn. With covers and no rooms it is for the practice room, which is then always being fought in. */
  load(dungeon) {
    this.ctx.game.cook = newCook(dungeon);
    this.isPractice = Boolean(this.cook) && !dungeon.rooms;
    if (this.isPractice && this.cook.boards.length === 0) {
      const { minX, maxX, minZ, maxZ } = this.ctx.collision.bounds;
      this.cook.boards.push({ roomId: null, x: (minX + maxX) / 2, z: (minZ + maxZ) / 2, radius: BOARD_RADIUS });
    }
  }

  // ---- A step -----------------------------------------------------------------

  /** After the contestants have moved and the fields have landed, and before the monsters act. */
  update(dt) {
    const { cook } = this;
    if (!cook) return;
    if (cook.open) cook.open.left -= dt;
    if (cook.open?.left <= EPSILON) cook.open = null;
    const roomId = this.#roomFought();
    if (roomId === undefined) {
      cook.fight = null;
      return;
    }
    if (cook.fight?.roomId !== roomId) cook.fight = { roomId, left: FIRST_LOOK, looks: 0, runs: {}, served: [] };
    const { fight } = cook;
    const before = fight.left;
    if (fight.served.length > 0) fight.served = fight.served.filter((id) => this.#isLying(id));
    fight.left -= dt;
    this.#tellSteps(fight, before);
    if (fight.left <= STEPS_FOR + EPSILON) this.#tendRuns(fight);
    if (fight.left > EPSILON) return;
    this.#lookIn(roomId);
    Object.assign(fight, { left: LOOK_EVERY, looks: fight.looks + 1, runs: {} });
  }

  /** The id of the room that is being fought in and has a cover, null for the practice room, or undefined. */
  #roomFought() {
    if (this.isPractice) return null;
    return this.ctx.rooms.rooms.find(({ id, state, encore }) => state === 'live' && !encore && coversOf(this.cook, id).length > 0)?.id;
  }

  #tellSteps({ roomId, left }, before) {
    const { events } = this.ctx;
    const [was, now] = [stepsBy(before), stepsBy(left)];
    if (now > 0 && was === 0) events.emit('cookComes', { roomId, seconds: left });
    for (let step = was; step < now; step += 1) events.emit('cookSteps', { roomId, step: step + 1, of: STEPS.length, seconds: left });
  }

  // ---- She looks in ------------------------------------------------------------

  /** The monsters of a room that are there to be seen, or hidden: not the dead, nor whoever lies where they fell, nor who is away or not in the fight yet. */
  #monstersIn(roomId) {
    return [...this.ctx.combat.targets.values()].filter((target) => target.isEnemy && (roomId === null || target.roomId === roomId)
      && target.alive && !target.held && !target.ebbed && !(target.downFor > 0));
  }

  /** The contestants on their feet who are in the fight. */
  #contestantsIn(roomId) {
    const { game, rooms } = this.ctx;
    return game.contestants.filter(({ body }) => !body.dead && (roomId === null || rooms.fightOf(body)?.id === roomId));
  }

  #canBeMoved({ kind, boss }) {
    return !boss || this.kinds[kind]?.boarded > 0;
  }

  /** The door opens: everybody in the open is put back on the board. */
  #lookIn(roomId) {
    const { cook, ctx } = this;
    const [contestants, monsters] = [this.#contestantsIn(roomId), this.#monstersIn(roomId)];
    const coverOf = ({ x, z }) => coverAt(cook, roomId, x, z)?.id ?? null;
    const theirs = contestants.map(({ body }) => coverOf(body));
    const isOut = (monster) => coverOf(monster) === null || theirs.includes(coverOf(monster));
    const caught = [
      ...contestants.filter(({ body }) => coverOf(body) === null).map((contestant) => ({ contestant, body: contestant.body })),
      ...monsters.filter((monster) => isOut(monster) && this.#canBeMoved(monster)).map((monster) => ({ body: monster })),
    ];
    // Whatever they were doing is over before anybody is moved: a leap comes down where it was.
    for (const { contestant, body } of caught) {
      if (contestant) cancelCast(contestant);
      else this.#stop(body);
    }
    const taken = [...contestants.map(({ body }) => body), ...monsters].filter((body) => !caught.some((each) => each.body === body))
      .map(({ x, z, radius }) => ({ x, z, radius }));
    const isServed = !caught.some(({ contestant }) => contestant);
    const moved = caught.map(({ contestant, body }, i) => {
      const from = { fromX: body.x, fromZ: body.z };
      const spot = this.#placeFor(body, boardOf(cook, roomId), (i / caught.length) * Math.PI * 2, taken) ?? { x: body.x, z: body.z };
      taken.push({ ...spot, radius: body.radius });
      if (contestant) this.#putContestant(contestant, spot, boardOf(cook, roomId));
      else this.#putMonster(body, spot, boardOf(cook, roomId), isServed ? PUT_BACK.served : PUT_BACK.monster);
      return { id: body.id, ...from, x: body.x, z: body.z };
    });
    cook.fight.served = isServed ? caught.map(({ body }) => body.id).filter((id) => this.#isLying(id)) : [];
    cook.open = { roomId, left: DOOR_SECONDS };
    ctx.events.emit('cookLooks', { roomId, caught: moved.map(({ id }) => id), moved });
  }

  /**
   * Where on the board a body is set down, starting from its own place in the ring: on free ground of the room that can
   * be seen from the middle of the board, clear of whoever is there. If the board is full, beside it. Null if there is nowhere.
   */
  #placeFor(body, board, turn, taken) {
    const { collision, rooms } = this.ctx;
    const as = moverOf(body);
    const fits = (spot) => collision.isFree(spot.x, spot.z, body.radius, { as }) && collision.hasFloor(spot.x, spot.z)
      && (board.roomId === null || rooms.roomAt(spot)?.id === board.roomId) && canReach(collision, board, spot)
      && taken.every((other) => gapBetween(other, spot) >= other.radius + body.radius + APART);
    for (const out of [...RINGS.map((share) => share * board.radius), ...BEYOND.map((past) => board.radius + past)]) {
      for (let i = 0; i < (out > 0 ? WAYS : 1); i += 1) {
        // To one side and the other of where it would be, further each time.
        const angle = turn + (Math.ceil(i / 2) * (i % 2 === 0 ? 1 : -1) * Math.PI * 2) / WAYS;
        const spot = { x: board.x + Math.sin(angle) * out, z: board.z + Math.cos(angle) * out };
        if (fits(spot)) return spot;
      }
    }
    return null;
  }

  /** End what a monster is in the middle of, and what goes with it: a move, a run, what it was about to do next, and what it draws others to it with. */
  #stop(enemy) {
    Object.assign(enemy, {
      state: enemy.kind === 'rat' ? 'circle' : 'chase', stateTime: 0, attack: null, telegraph: 0, telegraphRadius: 0, swingProgress: 0, guarding: false, moveSpeed: 0, hopTime: 0, retreatTimer: 0, vx: 0, vz: 0,
      ...(this.kinds[enemy.kind] && { move: null, allyId: null, charge: null, sweep: null, queued: null, borrowed: null, breakAt: null, braced: false, follows: false }),
    });
    this.ctx.fields.letGo(enemy.id);
  }

  #putMonster(enemy, { x, z }, board, seconds) {
    Object.assign(enemy, { x, z, facing: facingTo({ x, z }, board), path: null, repathTimer: 0, strayed: 0 });
    if (isItsGround(this.ctx, enemy, enemy)) enemy.footing = { x, z };
    this.ctx.combat.applyStatus(enemy, 'stunned', this.kinds[enemy.kind]?.boarded ?? seconds);
  }

  #putContestant({ id, body }, { x, z }, board) {
    const { hurtInvuln, dodgeCooldown } = body;
    const { gravity } = this.ctx.game;
    if (gravity) delete gravity.adrift[id];
    body.setPosition(x, z, facingTo({ x, z }, board));
    Object.assign(body, { hurtInvuln, dodgeCooldown }); // It is no way to have either of them sooner.
    this.ctx.combat.applyStatus(body, 'stunned', PUT_BACK.contestant);
    body.slipAway(PUT_BACK.contestant + SAFE_AFTER);
  }

  #isLying(id) {
    const target = this.ctx.combat.byId(id);
    return Boolean(target?.alive) && hasStatus(target, 'stunned');
  }

  /** What a blow does to somebody, times this: one of combat's terms. */
  softerOf(target) {
    return target && this.cook?.fight?.served.includes(target.id) ? SOFTER : 1;
  }

  // ---- Who runs for cover --------------------------------------------------------

  /** Give each monster that knows what the steps mean a cover to make for, and take it from whoever has lost it. */
  #tendRuns(fight) {
    const { cook, kinds } = this;
    const { roomId, runs } = fight;
    const monsters = this.#monstersIn(roomId).filter(({ kind }) => kinds[kind]?.scuttles);
    for (const id of Object.keys(runs)) if (!monsters.some((monster) => monster.id === id)) delete runs[id];
    if (monsters.length === 0) return;
    const bodies = this.#contestantsIn(roomId).map(({ body }) => body);
    const covers = coversOf(cook, roomId).filter((cover) => !bodies.some((body) => gapBetween(body, cover) <= cover.radius));
    for (const monster of monsters) {
      if (runs[monster.id] === null || covers.some(({ id }) => id === runs[monster.id])) continue;
      runs[monster.id] = this.#coverFor(monster, covers, bodies, fight)?.id ?? null;
    }
  }

  /** The nearest cover that nobody has, that a monster can be under in time, and that no contestant is in the way of. */
  #coverFor(monster, covers, bodies, { left, runs }) {
    const pace = this.kinds[monster.kind].speed * SCUTTLE.pace;
    const wayTo = (cover) => Math.max(0, gapBetween(monster, cover) - cover.radius * 0.5);
    return covers.filter((cover) => !Object.values(runs).includes(cover.id) && wayTo(cover) <= Math.min(SCUTTLE.reach, pace * left * 0.85)
      && !bodies.some((body) => isBetween(monster, cover, body)))
      .reduce((best, cover) => (best && wayTo(best) <= wayTo(cover) ? best : cover), null);
  }

  /** Where a monster is running to now, { x, z, radius, pace }, or null: monsterBrain.js asks before it lets it do anything else. */
  refugeOf({ id, kind }) {
    const fight = this.cook?.fight;
    const coverId = fight?.runs[id] ?? null;
    if (coverId === null) return null;
    const { x, z, radius } = this.cook.covers.find((cover) => cover.id === coverId);
    return { x, z, radius, pace: this.kinds[kind].speed * SCUTTLE.pace };
  }
}

/** Whether somebody stands in the way from one place to another. */
function isBetween(from, to, body) {
  const [dx, dz] = [to.x - from.x, to.z - from.z];
  const along = Math.max(0, Math.min(1, ((body.x - from.x) * dx + (body.z - from.z) * dz) / Math.max(EPSILON, dx * dx + dz * dz)));
  return gapBetween(body, { x: from.x + dx * along, z: from.z + dz * along }) < SCUTTLE.way + body.radius;
}
