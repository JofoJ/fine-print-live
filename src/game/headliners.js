// What the three headliners of Double Booked do in the last fight, for whoever has them by then (billing.js). One that
// nobody has stays at home.
//
//           for the contestants                              for the other show, milder
//   flock   runs through the room and throws whoever it      the same, along a lane that is lit for longer first
//           meets
//   mill    turns half round with the boss on it, and sets   turns with a contestant on it, slower: there is time to
//           him down in the light                            walk off it
//   bean    drops a Healing Potion, twice                    drops confetti that Slows whoever stands in it
//
// All of it is drawn on the floor before anything comes of it. What they are at is `game.billing.last`: { roomId, bossId,
// due, turn, beans, run, round }. `due` has the seconds until each works again, `beans` how often the bean has dropped
// something for the contestants, `run` the lane that is lit before the flock comes, and `round` the floor that turns:
// { by, phase: 'lit' | 'turning', left, x, z, radius, spot }. It starts over with the fight.

import { HEADLINER_TUNING } from './content/live/billing.js';
import { LIVE_MONSTERS } from './content/live/monsters.js';
import { sideOfAct } from './billing.js';
import { isOnRevolve, turnedAbout } from './revolve.js';

const EPSILON = 1e-6;
const STEP = 0.5; // how finely the edge of a room is looked for
const CLEAR = 1; // how far inside it a lane begins and ends: a wall would stop the flock on its first step
const SIDES = Object.freeze({ ours: 'contestant', theirs: 'monster' });
/** The ways a lane may lie, one after another. */
const WAYS = Object.freeze([{ x: 1, z: 0 }, { x: 0, z: 1 }, { x: -1, z: 0 }, { x: 0, z: -1 }].map(Object.freeze));

export class HeadlinerSystem {
  constructor(ctx, { pickups }) {
    this.ctx = ctx;
    this.pickups = pickups;
    const { events } = ctx;
    events.on('roomLive', ({ roomId }) => { if (this.ctx.game.billing) this.#begin(roomId); });
    for (const type of ['roomReset', 'roomCleared', 'escaped']) events.on(type, ({ roomId }) => { if (this.#last?.roomId === roomId) this.ctx.game.billing.last = null; });
  }

  get #last() {
    return this.ctx.game.billing?.last ?? null;
  }

  #begin(roomId) {
    const { game, rooms } = this.ctx;
    const boss = roomId === rooms.dungeon.exitRoomId && [...rooms.enemies.enemies.values()].find((monster) => monster.boss && monster.roomId === roomId);
    if (!boss) return;
    const firstOf = (act) => HEADLINER_TUNING[act][sideOfAct(game.billing, act)]?.first ?? null;
    game.billing.last = { roomId, bossId: boss.id, due: { flock: firstOf('flock'), mill: firstOf('mill'), bean: firstOf('bean') }, turn: 0, beans: 0, run: null, round: null };
  }

  /** One has done something, at a spot. `seconds` is how long it is drawn before anything comes of it. */
  #worked(act, by, { x, z }, seconds = 0) {
    this.ctx.events.emit('headlinerWorked', { act, by, x, z, seconds });
  }

  #isHere(point) {
    return this.ctx.rooms.roomAt(point)?.id === this.#last.roomId;
  }

  /** The contestants who are in the last room and standing. */
  #there() {
    return this.ctx.game.contestants.map(({ body }) => body).filter((body) => body.alive && this.#isHere(body));
  }

  update(dt) {
    const last = this.#last;
    const boss = last && this.ctx.combat.byId(last.bossId);
    if (!boss?.alive) return;
    if (last.run) this.#run(dt);
    if (last.round) this.#turn(dt);
    this.#dropPotions(boss);
    const there = this.#there();
    // What he does at half Health, everybody gets to see.
    const { signature } = LIVE_MONSTERS[boss.kind];
    const isAtIt = (boss.move === signature && ['windup', 'swing'].includes(boss.state)) || boss.queued?.move === signature;
    for (const act of Object.keys(last.due)) {
      if (last.due[act] === null) continue;
      last.due[act] = Math.max(0, last.due[act] - dt);
      if (last.due[act] > EPSILON || there.length === 0 || isAtIt) continue;
      const by = sideOfAct(this.ctx.game.billing, act);
      const tuning = HEADLINER_TUNING[act][by];
      last.due[act] = tuning.again;
      const target = by === 'ours' ? boss : there[last.turn % there.length];
      if (act === 'flock') this.#lightLane(by, target, tuning);
      else if (act === 'mill') this.#lightRound(by, target, tuning);
      else this.#throwConfetti(target, tuning);
      last.turn += 1;
    }
  }

  /** Put a circle of a headliner's on the floor. */
  #mark(act, by, record, { x, z }, more = {}) {
    this.ctx.fields.spawnZone({ source: { id: act, side: SIDES[by] }, record, x, z, ...more });
  }

  // ---- The Flock ----------------------------------------------------------------

  /** A lane from one side of the room to the other, through whoever it is for. */
  #lightLane(by, target, { lit, mark }) {
    const last = this.#last;
    const way = WAYS[last.turn % WAYS.length];
    const edge = (sign) => {
      let away = 0;
      while (this.#isHere({ x: target.x + way.x * sign * (away + CLEAR), z: target.z + way.z * sign * (away + CLEAR) })) away += STEP;
      return away;
    };
    const behind = edge(-1);
    const length = behind + edge(1);
    const from = { x: target.x - way.x * behind, z: target.z - way.z * behind };
    last.run = { by, x: from.x, z: from.z, dirX: way.x, dirZ: way.z, length, left: lit };
    for (let along = 0; along <= length; along += HEADLINER_TUNING.flock.apart) {
      this.#mark('flock', by, mark, { x: from.x + way.x * along, z: from.z + way.z * along }, { harmless: by === 'ours' });
    }
    this.#worked('flock', by, from, lit);
  }

  #run(dt) {
    const last = this.#last;
    const { run } = last;
    run.left -= dt;
    if (run.left > EPSILON) return;
    last.run = null;
    const { by, x, z, dirX, dirZ, length } = run;
    const { record } = HEADLINER_TUNING.flock[by];
    this.ctx.fields.spawnProjectile({ source: { id: 'flock', side: SIDES[by] }, record: { ...record, shape: { ...record.shape, range: length } }, x, z, dirX, dirZ });
  }

  // ---- The Mill -----------------------------------------------------------------

  /** A round of floor with whoever it is for near its rim, toward the middle of the room, and the light on the far side of it. */
  #lightRound(by, target, { lit, record }) {
    const { rooms: { dungeon } } = this.ctx;
    const last = this.#last;
    const { cx, cz } = dungeon.rooms[last.roomId];
    const gap = Math.hypot(cx - target.x, cz - target.z);
    const way = gap > STEP ? { x: (cx - target.x) / gap, z: (cz - target.z) / gap } : WAYS[last.turn % WAYS.length];
    const { off, radius } = HEADLINER_TUNING.mill;
    const spot = { x: target.x + way.x * off * 2, z: target.z + way.z * off * 2 };
    last.round = { by, phase: 'lit', left: lit, x: target.x + way.x * off, z: target.z + way.z * off, radius, spot };
    this.#mark('mill', by, record, spot);
    this.#worked('mill', by, last.round, lit);
  }

  /** One step of it: whoever is on it goes round with it, whichever side they are on. */
  #turn(dt) {
    const last = this.#last;
    const { round } = last;
    const { turns } = HEADLINER_TUNING.mill[round.by];
    if (round.phase === 'lit') {
      round.left -= dt;
      if (round.left <= EPSILON) Object.assign(round, { phase: 'turning', left: turns });
      return;
    }
    const by = Math.PI * Math.min(dt, round.left) / turns;
    round.left -= dt;
    const { collision, combat } = this.ctx;
    for (const body of combat.combatants()) {
      if (!body.alive || !isOnRevolve(round, body) || !this.#isHere(body)) continue;
      const to = turnedAbout(round, body, by);
      const { x, z } = collision.resolveCircle(to.x, to.z, body.radius, { as: body.side });
      if (this.#isHere({ x, z })) Object.assign(body, { x, z });
    }
    if (round.left <= EPSILON) last.round = null;
  }

  // ---- The Big Bean -------------------------------------------------------------

  #dropPotions(boss) {
    const last = this.#last;
    const { at, itemId } = HEADLINER_TUNING.bean.ours;
    if (sideOfAct(this.ctx.game.billing, 'bean') !== 'ours') return;
    const there = this.#there();
    while (last.beans < at.length && boss.hp <= boss.maxHp * at[last.beans] && there.length > 0) {
      const { x, z } = there[last.beans % there.length];
      last.beans += 1;
      this.pickups.spawnItem(x, z, itemId);
      this.#worked('bean', 'ours', { x, z });
    }
  }

  #throwConfetti(target, { record }) {
    this.#mark('bean', 'theirs', record, target);
    this.#worked('bean', 'theirs', target, record.shape.delay);
  }
}
