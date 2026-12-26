// Floor 12's rule: the towns are the contestants' to hold, and they are come for. It is the turf war
// of Floor 7 turned about. A floor has it if its rooms name what they `holds`; on any other
// `game.holding` is null and nothing here does anything.
//
// It is `game.holding`, plain data:
//   greens    { id, roomId, town, townRoomId, machine, state, hands }: `state` is 'new' until it is won,
//             then 'held', or 'lost' while the Receiver has it. `hands` are the neighbours who would hold it
//   notice    { greens, left, stood, at, both, posts } while a Notice of Possession is out, or null.
//             `greens` are the two rooms it names and `left` the seconds to answer it in. `stood` is how long
//             somebody has been on each of them. `at` is the one the movers have come to, or null, `both`
//             whether the other was stood on as they came, and `posts` where they came to
//   served    which notice was the last, of the three: the next is the one that is owed by then, so that
//             whoever wins the country first goes without those before it
//   due       whether something has been won since the last one: that is what brings the next
//   refreshed the ids of those who have slept in dry weather and not fought since
//   last      what the machines have done yet in the last fight, while it is on: machines.js

import { RNG, deriveSeed } from '../core/rng.js';
import { HELD_TOWNS, HOLDING_MONSTERS, HOLDING_TUNING } from './content/live/holding.js';
import { hasRecord, slugOf } from './record.js';

const EPSILON = 1e-6;

/** The greens of a floor as it draws them, or null for a floor with none. */
export function newHolding(dungeon) {
  const rooms = dungeon?.rooms ?? [];
  const greens = rooms.filter(({ holds }) => holds);
  if (greens.length === 0) return null;
  return {
    greens: greens.map(({ id, name, holds: { town, machine } }) => ({
      id: slugOf(name), roomId: id, town, townRoomId: rooms.find((room) => room.name === HELD_TOWNS[town].name).id, machine, state: 'new', hands: 0,
    })),
    notice: null,
    served: 0,
    due: false,
    refreshed: [],
    last: null,
  };
}

export const greenAt = (holding, roomId) => holding?.greens.find((green) => green.roomId === roomId) ?? null;

/** How many hands hold a green by themselves, for the notice that is out, or was last. */
export const handsNeeded = ({ served }) => HOLDING_TUNING.needed[Math.max(1, served) - 1];

/** Whether the neighbours would hold a green by themselves. */
export const isManned = (holding, { hands }) => hands >= handsNeeded(holding);

/** Whose a machine is: 'contestants', 'receiver', or null for one that nobody has started. */
export function sideOfMachine(holding, machine) {
  const state = holding?.greens.find((green) => green.machine === machine)?.state;
  return { held: 'contestants', lost: 'receiver' }[state] ?? null;
}

/**
 * Who is on a green in place of those it is drawn with, as { kinds, posts }, or null: the movers that
 * have come to it, or whoever keeps it from the contestants. `posts` are which posts they stand at.
 */
export function comersTo(holding, roomId) {
  const green = greenAt(holding, roomId);
  if (!green) return null;
  const { movers, more, holdouts } = HOLDING_MONSTERS;
  const { notice } = holding;
  if (notice?.at === roomId) return { kinds: notice.both ? [...movers, more] : movers, posts: notice.posts };
  return green.state === 'lost' ? { kinds: holdouts, posts: null } : null;
}

/** What a notice says, for whoever draws it: { left, greens: [{ roomId, name, town, machine, hands, manned, at }] }, or null. */
export function noticeCard({ holding }, dungeon) {
  if (!holding?.notice) return null;
  const { greens, left, at } = holding.notice;
  return {
    left,
    greens: greens.map((roomId) => {
      const green = greenAt(holding, roomId);
      return {
        roomId, name: dungeon.rooms[roomId].name, town: HELD_TOWNS[green.town].name, machine: green.machine, hands: green.hands, manned: isManned(holding, green), at: at === roomId,
      };
    }),
  };
}

export class HoldingSystem {
  constructor(ctx) {
    this.ctx = ctx;
    const { events } = ctx;
    events.on('roomCleared', ({ roomId }) => { if (this.holding) this.#onCleared(roomId); });
    // Movers who beat everybody have the green, and so have those whom nobody came back for.
    events.on('roomReset', ({ roomId }) => { if (this.holding?.notice?.at === roomId) this.#decide('movers'); });
    // Whoever backs out of it has time to go back in.
    events.on('escaped', ({ roomId }) => {
      const notice = this.holding?.notice;
      if (notice?.at === roomId) notice.left = Math.max(notice.left, HOLDING_TUNING.grace);
    });
  }

  get holding() {
    return this.ctx.game.holding;
  }

  get #dungeon() {
    return this.ctx.rooms.dungeon;
  }

  /** Start on a floor, before anybody is put in its rooms. */
  load(dungeon) {
    this.ctx.game.holding = newHolding(dungeon);
  }

  /** See to all that follows from who holds what: the hands, the stations, and what the Follow Spot shows. */
  tend() {
    const { holding, ctx: { game, rooms } } = this;
    if (!holding) return;
    for (const green of holding.greens) {
      const helped = HELD_TOWNS[green.town].hands.filter(({ record }) => hasRecord(game, record)).length;
      const won = this.#dungeon.rooms.filter(({ id, helps }) => helps === green.town && rooms.byId(id).state === 'cleared').length;
      green.hands = Math.min(HOLDING_TUNING.most, helped + won);
    }
    const sealed = holding.greens.filter(({ state }) => state === 'lost').map(({ townRoomId }) => townRoomId);
    for (const station of rooms.interactables.stations) station.closed = sealed.includes(station.roomId);
    for (const contestant of game.contestants) if (sealed.includes(contestant.cotRoomId)) contestant.cotRoomId = null;
    const isLit = sideOfMachine(holding, 'spot') === 'contestants';
    for (const room of rooms.rooms) {
      if (room.kind !== 'sealed') continue;
      if (isLit && room.sighted === false) room.sighted = true;
      if (isLit && (room.state === 'unseen' || room.state === 'hold')) room.lit = true;
      else delete room.lit;
    }
  }

  #onCleared(roomId) {
    const { holding, ctx: { events } } = this;
    const green = greenAt(holding, roomId);
    const { helps } = this.#dungeon.rooms[roomId];
    if (roomId === this.#dungeon.exitRoomId) this.#callOff();
    else if (holding.notice?.at === roomId) {
      this.tend(); // The hands as they are now.
      this.#decide('contestants');
    } else if (green) {
      const isNew = green.state === 'new';
      green.state = 'held';
      holding.due = true;
      events.emit(isNew ? 'machineStarted' : 'greenRetaken', isNew ? { machine: green.machine, roomId } : { roomId });
    } else if (helps) holding.due = true;
    this.tend();
  }

  /** The floor is won, and nobody has any more to do with the towns. */
  #callOff() {
    const { holding, ctx: { placed, rooms } } = this;
    const at = holding.notice?.at ?? null;
    Object.assign(holding, { notice: null, due: false });
    if (at === null || rooms.byId(at).state === 'cleared') return;
    placed.giveBack(at);
    rooms.settle(at);
  }

  /**
   * One step, after the rooms have cleared. No time passes while anybody is in a fight, and nothing
   * is served then, so a notice can always be answered.
   */
  update(dt) {
    const { holding, ctx: { rooms } } = this;
    if (!holding || rooms.rooms.some(({ state }) => state === 'live')) return;
    if (holding.notice) this.#run(dt);
    else if (holding.due) this.#serve();
  }

  /** Whether a contestant, up or down, is on a green. */
  #isAnybodyOn(roomId) {
    const { rooms, game } = this.ctx;
    return game.contestants.some(({ body }) => rooms.roomAt(body)?.id === roomId);
  }

  /** Serve a notice, if one is owed and two greens are held with nobody on them. It names any two. */
  #serve() {
    const { holding, ctx: { events, game, rooms } } = this;
    const { after, seconds } = HOLDING_TUNING;
    const won = this.#dungeon.rooms.filter(({ id, helps }) => helps && rooms.byId(id).state === 'cleared').length;
    const owed = after.filter((count) => won >= count).length;
    if (holding.served >= owed) {
      holding.due = false;
      return;
    }
    const last = rooms.interactables.doors.find(({ roomId }) => roomId === this.#dungeon.exitRoomId);
    const open = holding.greens.filter(({ state, roomId }) => state === 'held' && !this.#isAnybodyOn(roomId)).map(({ roomId }) => roomId);
    if (!last.locked || open.length < 2) return;
    const rng = new RNG(deriveSeed(game.runSeed, 'notice', game.floorNumber, holding.served));
    const spared = open.length > 2 ? rng.pick(open) : null;
    const greens = open.filter((roomId) => roomId !== spared);
    Object.assign(holding, { served: owed, due: false });
    this.#putOut(greens);
    events.emit('noticeServed', { greens: [...greens], seconds });
  }

  #putOut(greens) {
    this.holding.notice = { greens, left: HOLDING_TUNING.seconds, stood: greens.map(() => 0), at: null, both: false, posts: null };
  }

  /** One step of a notice that is out. The movers come once everybody is on a green, or somebody has waited there long enough. */
  #run(dt) {
    const { holding: { notice }, ctx: { game, rooms } } = this;
    const { stand, wait } = HOLDING_TUNING;
    notice.left = Math.max(0, notice.left - dt);
    const isOver = notice.left <= EPSILON;
    if (notice.at !== null) { // They came, and whoever met them has backed out.
      if (isOver) rooms.reset(notice.at, false);
      return;
    }
    const up = game.contestants.filter(({ body }) => body.alive);
    const on = up.map(({ body }) => notice.greens.indexOf(rooms.roomAt(body)?.id ?? null));
    notice.stood = notice.stood.map((seconds, i) => (on.includes(i) ? seconds + dt : 0));
    const longest = Math.max(...notice.stood);
    if (longest === 0) {
      if (isOver) this.#decide('nobody');
      return;
    }
    const isReady = on.every((i) => i >= 0) && notice.stood.every((seconds) => seconds === 0 || seconds >= stand - EPSILON);
    if (isReady || isOver || longest >= wait - EPSILON) this.#come(notice.stood.indexOf(longest));
  }

  /** The movers come to the green that has been stood on longest, as far as they can get from whoever is there. */
  #come(i) {
    const { holding: { notice }, ctx: { events, game, rooms } } = this;
    const roomId = notice.greens[i];
    const there = game.contestants.map(({ body }) => body).filter((body) => body.alive && rooms.roomAt(body)?.id === roomId);
    const posts = rooms.enemies.plans.get(roomId).spawnSlots
      .map(({ x, z }, post) => ({ post, gap: Math.min(...there.map((body) => Math.hypot(body.x - x, body.z - z))) }))
      .sort((a, b) => b.gap - a.gap || a.post - b.post).map(({ post }) => post);
    Object.assign(notice, { at: roomId, both: notice.stood.every((seconds) => seconds > 0), posts });
    rooms.dispute(roomId);
    events.emit('noticeAnswered', { roomId });
  }

  /** The end of a notice. `by` is who has the green that was fought for, if one was; the other goes by who stood there, or by its hands. */
  #decide(by) {
    const { holding, ctx: { events, rooms } } = this;
    const { greens, at, both } = holding.notice;
    // What was won while it was out brings no other on its heels: the next thing won does.
    Object.assign(holding, { notice: null, due: false });
    for (const green of greens.map((roomId) => greenAt(holding, roomId))) {
      const { roomId } = green;
      const holder = roomId === at ? by : at !== null && both ? 'contestants' : isManned(holding, green) ? 'neighbours' : 'movers';
      if (holder !== 'movers') {
        events.emit('greenHeld', { roomId, by: holder });
        continue;
      }
      green.state = 'lost';
      if (rooms.byId(roomId).state === 'cleared') rooms.dispute(roomId);
      else rooms.refill(roomId);
      events.emit('greenLost', { roomId });
    }
    this.tend();
  }

  /**
   * What a save keeps, as plain data by a room's name; null where there is none. A notice keeps the
   * two it names and nothing else: whoever comes back has the whole time again, and nobody has come yet.
   */
  record() {
    const { holding } = this;
    if (!holding) return null;
    const nameOf = (roomId) => this.#dungeon.rooms[roomId].name;
    return {
      greens: holding.greens.map(({ roomId, state }) => ({ room: nameOf(roomId), state })),
      served: holding.served,
      due: holding.due,
      notice: holding.notice && holding.notice.greens.map(nameOf),
    };
  }

  /**
   * Put it back on a floor as it was built, with no event. Rooms, stations and hands all follow from who
   * holds what. A room the floor does not have is left out, and a notice that names one is dropped.
   */
  restore(saved) {
    const { holding, ctx: { rooms } } = this;
    if (!holding) return;
    const greenOf = (name) => holding.greens.find(({ roomId }) => this.#dungeon.rooms[roomId].name === name);
    for (const { room, state } of saved?.greens ?? []) {
      const green = greenOf(room);
      if (!green) continue;
      green.state = state;
      if (state === 'held') rooms.settle(green.roomId);
      if (state !== 'lost') continue;
      rooms.byId(green.roomId).clears = 1;
      rooms.refill(green.roomId);
    }
    // From a world with no word of this: a green that was won is held.
    if (!saved) for (const green of holding.greens) if (rooms.byId(green.roomId).state === 'cleared') green.state = 'held';
    if (saved) {
      Object.assign(holding, { served: saved.served, due: saved.due });
      const named = (saved.notice ?? []).map(greenOf);
      const isOver = rooms.byId(this.#dungeon.exitRoomId).state === 'cleared';
      if (named.length === 2 && !isOver && named.every((green) => green?.state === 'held')) this.#putOut(named.map(({ roomId }) => roomId));
    }
    this.tend();
  }

  /** As it stands at the boss's door, for a start there: every town held. */
  winForStart() {
    this.restore({ ...this.record(), greens: this.record().greens.map(({ room }) => ({ room, state: 'held' })), served: HOLDING_TUNING.after.length });
  }
}
