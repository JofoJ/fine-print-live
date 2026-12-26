// What the three machines of Lesser Haven do, for whoever has them: the show's own, left behind on
// Floor 9 and put to work by the towns. Whose each is follows from who holds its green (holding.js),
// and one that nobody has started does nothing for anybody.
//
//              while it is held                       in the last fight, held          lost
//   weather    whoever rests at its cot is Refreshed  soaks whoever is sent for         a downpour that soaks
//   spot       shows who is in every place (tend())   dazzles the boss now and then     a glare that slows
//              and turns an Autocue as a fight begins
//   crane      goes between the towns that are held   sets down cover at each quarter   a load that is dropped
//
// What each has done yet in the last fight is `game.holding.last`: { roomId, bossId, dazzleIn, quarters,
// turn, due }, where `due` has the seconds until each lost machine works. It starts over with the fight.

import { MACHINE_TUNING } from './content/live/holding.js';
import { LIVE_MONSTERS } from './content/live/monsters.js';
import { setDown, stopsOf } from './coach.js';
import { sideOfMachine } from './holding.js';
import { turnOver } from './removers.js';

const EPSILON = 1e-6;
/** How much room a line of washing needs at its middle and near its ends, and between it and anybody. */
const LINE_NEEDS = Object.freeze({ radius: 0.3, ends: 1.3, body: 0.35 });

export class MachineSystem {
  constructor(ctx) {
    this.ctx = ctx;
    const { events } = ctx;
    const over = ({ roomId }) => { if (this.#last?.roomId === roomId) this.ctx.game.holding.last = null; };
    events.on('roomLive', ({ roomId }) => {
      if (!this.ctx.game.holding) return;
      this.#begin(roomId);
      this.#wake();
      this.#turnRound(roomId);
    });
    for (const type of ['roomReset', 'roomCleared', 'escaped']) events.on(type, over);
    events.on('enemySpawned', (spawned) => this.#soak(spawned));
  }

  get #last() {
    return this.ctx.game.holding?.last ?? null;
  }

  #isHeld(machine) {
    return sideOfMachine(this.ctx.game.holding, machine) === 'contestants';
  }

  /** A machine has done something in the last fight, at a spot: `by` is whose it is. */
  #worked(machine, by, { x, z }, extra = {}) {
    this.ctx.events.emit('machineWorked', { machine, by, x, z, ...extra });
  }

  // ---- While it is held --------------------------------------------------------

  /** After a rest at a cot: the Weather keeps the rain off the Lower Town at night. */
  rested({ id }, roomId) {
    const { events, game: { holding } } = this.ctx;
    const green = holding?.greens.find((each) => each.townRoomId === roomId);
    if (green?.machine !== 'weather' || green.state !== 'held' || holding.refreshed.includes(id)) return;
    holding.refreshed = [...holding.refreshed, id].sort();
    events.emit('refreshed', { id });
  }

  /** A fight begins, and whoever slept well shows it. */
  #wake() {
    const { game: { contestants, holding }, combat } = this.ctx;
    for (const { id, body } of contestants) {
      if (!holding.refreshed.includes(id) || !body.alive) continue;
      for (const [status, seconds] of Object.entries(MACHINE_TUNING.rest)) combat.applyStatus(body, status, seconds);
      holding.refreshed = holding.refreshed.filter((other) => other !== id);
    }
  }

  /** One machine of the show's knows another: whatever in the room can be turned reads to its own side for a while. */
  #turnRound(roomId) {
    if (!this.#isHeld('spot')) return;
    for (const monster of this.ctx.rooms.enemies.enemies.values()) if (monster.roomId === roomId) turnOver(this.ctx, monster, MACHINE_TUNING.turns);
  }

  /** Take the crane's hook from one town to the next that is held, Lesser Haven being always one; or be told that it goes nowhere. */
  ride(contestant, roomId) {
    const { events, game: { holding }, rooms } = this.ctx;
    const { id } = contestant;
    const isOpen = (stop) => !holding.greens.some(({ townRoomId, state }) => townRoomId === stop.roomId && state !== 'held');
    const stops = stopsOf(rooms.dungeon, 'crane');
    const from = stops.findIndex((stop) => stop.roomId === roomId);
    const to = [...stops.slice(from + 1), ...stops.slice(0, from)].find(isOpen);
    if (!this.#isHeld('crane') || !to) {
      events.emit('craneRefused', { id, reason: this.#isHeld('crane') ? 'nowhere' : 'machine' });
      return;
    }
    setDown(contestant, to);
    events.emit('craneRode', { id, roomId: to.roomId });
  }

  // ---- In the last fight ---------------------------------------------------------

  #begin(roomId) {
    const { game, rooms } = this.ctx;
    const boss = roomId === rooms.dungeon.exitRoomId && [...rooms.enemies.enemies.values()].find((monster) => monster.boss && monster.roomId === roomId);
    if (!boss) return;
    game.holding.last = {
      roomId, bossId: boss.id, dazzleIn: MACHINE_TUNING.dazzles.first, quarters: 0, turn: 0,
      due: Object.fromEntries(Object.entries(MACHINE_TUNING.receiver).filter(([machine]) => sideOfMachine(game.holding, machine) === 'receiver').map(([machine, { first }]) => [machine, first])),
    };
  }

  /** It rains on whoever comes after the fight began. */
  #soak({ enemyId, roomId }) {
    if (this.#last?.roomId !== roomId || !this.#isHeld('weather')) return;
    const monster = this.ctx.combat.byId(enemyId);
    this.ctx.combat.applyStatus(monster, 'soaked', MACHINE_TUNING.soaks);
    this.#worked('weather', 'contestants', monster);
  }

  /** The contestants who are in the last room and standing. */
  #there() {
    const { game, rooms } = this.ctx;
    return game.contestants.map(({ body }) => body).filter((body) => body.alive && rooms.roomAt(body)?.id === this.#last.roomId);
  }

  update(dt) {
    const last = this.#last;
    const boss = last && this.ctx.combat.byId(last.bossId);
    if (!boss?.alive) return;
    if (this.#isHeld('spot')) this.#dazzle(boss, dt);
    if (this.#isHeld('crane')) this.#hangWashing(boss);
    for (const machine of Object.keys(last.due)) this.#workForReceiver(machine, boss, dt);
  }

  /** What it does at half Health, everybody gets to see. */
  #isAtIt(boss) {
    const { signature } = LIVE_MONSTERS[boss.kind];
    return (boss.move === signature && ['windup', 'swing'].includes(boss.state)) || boss.queued?.move === signature;
  }

  #dazzle(boss, dt) {
    const last = this.#last;
    const { again, seconds } = MACHINE_TUNING.dazzles;
    last.dazzleIn = Math.max(0, last.dazzleIn - dt);
    if (last.dazzleIn > EPSILON || this.#isAtIt(boss)) return;
    last.dazzleIn = again;
    this.ctx.combat.applyStatus(boss, 'stunned', seconds);
    this.#worked('spot', 'contestants', boss, { seconds });
  }

  #hangWashing(boss) {
    const last = this.#last;
    const { at } = MACHINE_TUNING.washing;
    while (last.quarters < at.length && boss.hp <= boss.maxHp * at[last.quarters]) {
      last.quarters += 1;
      const spot = this.#spotForLine(boss);
      if (!spot) continue;
      this.ctx.placed.place({ itemId: 'washing_line', roomId: last.roomId, ...spot });
      this.#worked('crane', 'contestants', spot);
    }
  }

  /** Between a contestant and the boss, across the way from one to the other: { x, z, along }, or null where there is no room for it. */
  #spotForLine(boss) {
    const { collision, combat, game, rooms } = this.ctx;
    const last = this.#last;
    const bodies = [...game.contestants.map(({ body }) => body), ...combat.combatants()].filter(({ alive }) => alive);
    const there = this.#there();
    for (const [i] of there.entries()) {
      const body = there[(i + last.turn) % there.length];
      const gap = Math.max(EPSILON, Math.hypot(boss.x - body.x, boss.z - body.z));
      const way = { x: (boss.x - body.x) / gap, z: (boss.z - body.z) / gap };
      const along = Math.abs(way.x) > Math.abs(way.z) ? 'z' : 'x';
      for (const away of MACHINE_TUNING.washing.away) {
        const x = body.x + way.x * away;
        const z = body.z + way.z * away;
        const points = [-1, 0, 1].map((side) => ({ x: x + (along === 'x' ? side * LINE_NEEDS.ends : 0), z: z + (along === 'z' ? side * LINE_NEEDS.ends : 0) }));
        const isFree = points.every((point) => rooms.roomAt(point)?.id === last.roomId && collision.isFree(point.x, point.z, LINE_NEEDS.radius, { as: 'monster' })
          && bodies.every((other) => Math.hypot(other.x - point.x, other.z - point.z) > other.radius + LINE_NEEDS.body));
        if (!isFree) continue;
        last.turn += 1;
        return { x, z, along };
      }
    }
    return null;
  }

  /** One that is lost: a circle where a contestant stands, and time to walk out of it. */
  #workForReceiver(machine, boss, dt) {
    const last = this.#last;
    last.due[machine] = Math.max(0, last.due[machine] - dt);
    const there = this.#there();
    if (last.due[machine] > EPSILON || there.length === 0 || this.#isAtIt(boss)) return;
    const { again, record } = MACHINE_TUNING.receiver[machine];
    last.due[machine] = again;
    const { x, z } = there[last.turn % there.length];
    last.turn += 1;
    this.ctx.fields.spawnZone({ source: { id: machine, side: 'monster' }, record, x, z });
    this.#worked(machine, 'receiver', { x, z }, { seconds: record.shape.delay });
  }
}
