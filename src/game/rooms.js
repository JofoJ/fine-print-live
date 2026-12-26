// The state of every room of a floor, and each change from one to the next: a
// sealed room is unseen until a door of it opens, on hold behind the Curtain until
// a contestant walks in, live until its last monster is dead, and then cleared.
// A safe room is always safe.

import { roomAtWorld } from '../world/dungeon.js';
import { cancelCast } from './castState.js';
import { GOALS } from './content/live/goals.js';
import { doorBox } from './interactables.js';
import { createPay } from './roomPay.js';

const CLEAR_OF_DOOR = 0.7;
const HOLD_REACH = 3;
const CLEAR_MP_FRACTION = 0.25;
/** How long a live room waits for a living contestant who is outside it. */
const GATHER_SECONDS = 5;
/** How far inside the door one who is brought in stands, and how far apart two of them are. */
const BROUGHT_IN = Object.freeze({ depth: 1.2, apart: 0.7, safe: 1 });
const BACKED_OUT = 1; // How far outside the door a way out leaves everyone.
const EPSILON = 1e-6;
/** While a room is to be held: seconds between one more coming in and the next, and the fewest there may be at once. */
const ARRIVALS = Object.freeze({ every: 3.5, crowd: 3 });
/** The way into the room, by which end of its corridor a door is on. */
const INWARD = Object.freeze({
  west: Object.freeze({ x: -1, z: 0 }),
  east: Object.freeze({ x: 1, z: 0 }),
  north: Object.freeze({ x: 0, z: -1 }),
  south: Object.freeze({ x: 0, z: 1 }),
});

const gapBetween = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

/**
 * A chamber's goal as its room keeps it: { id }, and for one with a clock { left, next, crowd }, the seconds it
 * has to run, those until somebody else comes in, and how many may be in there at once.
 */
function goalOf({ goal = null, rooms } = {}) {
  if (!goal) return null;
  const { seconds } = GOALS[goal];
  return { id: goal, ...(seconds && { left: seconds, next: ARRIVALS.every, crowd: Math.max(ARRIVALS.crowd, rooms[0].monsters.length) }) };
}

export class RoomSystem {
  /** `guests` are the kinds that come in while a room is held, by floor. */
  constructor({ game, combat, collision, events, guests = {} }) {
    this.game = game;
    this.combat = combat;
    this.collision = collision;
    this.events = events;
    this.guestsOf = guests;
    this.dungeon = null;
    this.interactables = null;
    this.enemies = null;
    this.rooms = [];
    this.curtains = new Map(); // door id -> the collider that fills its doorway
    // At once, not on the next step: a blink would go through a doorway left bare for one.
    for (const type of ['doorOpened', 'doorUnlocked']) events.on(type, (door) => this.#onDoorOpened(door));
  }

  /** Start on a floor, once it is filled. One with no dungeon has no rooms. */
  load({ dungeon, interactables, enemies }) {
    Object.assign(this, { dungeon, interactables, enemies });
    this.curtains.clear();
    const chamber = Boolean(dungeon?.chamber); // Its way in stands open, so its room is on hold already.
    this.rooms = (dungeon?.rooms ?? []).map(({ id, kind }) => ({
      id,
      kind,
      state: kind === 'safe' ? 'safe' : chamber ? 'hold' : 'unseen',
      seen: chamber || id === dungeon.startRoomId,
      noEscape: chamber || id === dungeon.exitRoomId, // It stands in for the boss's room.
      entryDoorId: null,
      barred: false, // Live, with everyone who lives inside.
      gathering: null, // Seconds left until those outside a live room are brought in.
      later: [...(dungeon.later ?? [])], // The kinds of monster that come in once the rest are down.
      goal: goalOf(dungeon), // What it asks for besides that, or null.
      pay: createPay(), // What it holds for whoever clears it.
      revived: [], // The contestants who have been stood up in it once.
    }));
    this.game.rooms = this.rooms;
    if (!chamber) return;
    if (this.rooms[0].kind === 'safe') { // Nothing to clear: the way in shuts, and the ways out can be had at once.
      interactables.barRoom(0);
      interactables.barWaysOut(false);
    } else for (const door of interactables.doors) if (door.way === 'in') this.#hangCurtain(door);
  }

  byId(roomId) {
    return this.rooms.find(({ id }) => id === roomId) ?? null;
  }

  /** The room a point is in, or null in a corridor. */
  roomAt({ x, z }) {
    const room = this.dungeon && roomAtWorld(this.dungeon, x, z);
    return room ? this.byId(room.id) : null;
  }

  /** Whether a point is in a room nobody has opened, of which nothing is drawn. */
  inUnseenRoom(point) {
    return this.roomAt(point)?.seen === false;
  }

  /**
   * The live room a body is fighting in, or null. One pressed into its shut doorway is
   * out of the room's square, and still in the fight.
   */
  fightOf(body) {
    const room = this.roomAt(body);
    if (room?.state === 'live') return room;
    const door = (this.interactables?.doors ?? []).find((entry) => {
      if (this.byId(entry.roomId)?.state !== 'live') return false;
      const { depth, aside } = this.#within(entry, body);
      return depth > 0 && depth < CLEAR_OF_DOOR && aside <= entry.width / 2;
    });
    return door ? this.byId(door.roomId) : null;
  }

  /** How far a point is into the room from a door, and how far to one side of the door's middle. */
  #within(door, { x, z }) {
    const inward = INWARD[door.side];
    return {
      depth: (x - door.x) * inward.x + (z - door.z) * inward.z,
      aside: Math.abs((x - door.x) * inward.z + (z - door.z) * inward.x),
    };
  }

  isLive(body) {
    return this.fightOf(body) !== null;
  }

  /** In a live room, or on a floor with no rooms: the practice room. */
  countsAsLive(body) {
    return !this.dungeon || this.isLive(body);
  }

  /** The nearest doorway within 3 m that has a Curtain in it, as { room, door }, or null. */
  onHoldNear(body) {
    const door = this.#nearestCurtain(body);
    return door && gapBetween(door, body) <= HOLD_REACH ? { room: this.byId(door.roomId), door } : null;
  }

  #doorsOf(roomId) {
    return this.interactables.doors.filter((door) => door.roomId === roomId);
  }

  /** The door nearest a point that has a Curtain, of one room or of any; or null. */
  #nearestCurtain(point, roomId = null) {
    return (this.interactables?.doors ?? [])
      .filter((door) => this.curtains.has(door.id) && (roomId === null || door.roomId === roomId))
      .reduce((best, door) => (best && gapBetween(best, point) <= gapBetween(door, point) ? best : door), null);
  }

  #hangCurtain(door) {
    this.curtains.set(door.id, this.collision.add({
      ...doorBox(door), tag: 'curtain', stops: ['effect', 'monster'],
    }));
  }

  /** Show the room, and hang a Curtain in the doorway of one that has not been fought in. */
  #onDoorOpened({ doorId, roomId }) {
    const room = this.byId(roomId);
    room.seen = true;
    const isOpenFight = room.state === 'live' && !room.barred;
    if (room.state !== 'unseen' && room.state !== 'hold' && !isOpenFight) return;
    if (this.curtains.has(doorId)) return; // Shut and opened again on hold.
    const door = this.interactables.doors.find(({ id }) => id === doorId);
    this.#hangCurtain(door);
    if (room.state !== 'unseen') return;
    room.state = 'hold';
    this.events.emit('roomOnHold', { roomId, doorId });
  }

  /**
   * Make a room on hold that a contestant has walked into live, and see to the doors of
   * one that is. Runs right after the bodies move, so nobody is inside for a step before
   * it starts.
   *
   * The doors shut once every living contestant is in. Those who are not in 5 seconds
   * after the first, or after they last stood up or joined, are brought in, so nobody is
   * left outside a barred door. Until then the Curtains hang: contestants may come
   * through, monsters and what they throw may not. While one room is live no other starts.
   */
  updateCrossings(contestants, dt = 0) {
    for (const contestant of contestants) {
      if (this.rooms.some(({ state }) => state === 'live')) break;
      const room = contestant.body.alive ? this.roomAt(contestant.body) : null;
      if (room?.state === 'hold') this.#goLive(room, contestant, contestants);
    }
    for (const room of this.rooms) if (room.state === 'live') this.#gather(room, contestants, dt);
  }

  #goLive(room, { id, body }, contestants) {
    room.state = 'live';
    room.entryDoorId = this.#nearestCurtain(body, room.id).id;
    if (this.#outsideOf(room, contestants).length === 0) this.#bar(room, contestants);
    this.enemies.release(room.id);
    this.events.emit('roomLive', { roomId: room.id, id });
  }

  /** The living contestants who are not in a live room's fight. */
  #outsideOf(room, contestants) {
    return contestants.filter(({ body }) => body.alive && this.fightOf(body) !== room);
  }

  /** Wait for whoever is outside a live room, and then bring them in. */
  #gather(room, contestants, dt) {
    const outside = this.#outsideOf(room, contestants);
    if (outside.length > 0) {
      room.gathering = (room.gathering ?? GATHER_SECONDS) - dt;
      if (room.gathering > EPSILON) return;
      outside.forEach((contestant, i) => this.#bringIn(room, contestant, i));
    }
    room.gathering = null;
    if (!room.barred) this.#bar(room, contestants);
  }

  /** Shut and bar a live room, with everyone clear of its doors. */
  #bar(room, contestants) {
    room.barred = true;
    this.#dropCurtains(room.id);
    this.interactables.barRoom(room.id);
    for (const { body } of contestants) this.#standClear(body, room);
    this.events.emit('roomBarred', { roomId: room.id });
  }

  #dropCurtains(roomId) {
    for (const door of this.#doorsOf(roomId)) {
      if (!this.curtains.has(door.id)) continue;
      this.collision.remove(this.curtains.get(door.id));
      this.curtains.delete(door.id);
    }
  }

  /** A spot this far into a room from the door it was entered by, or out of it if below 0; the `i`th beside the first. */
  #spotByEntry(room, depth, i) {
    const door = this.interactables.doors.find(({ id }) => id === room.entryDoorId);
    const inward = INWARD[door.side];
    const aside = (i % 2 === 0 ? 1 : -1) * Math.ceil(i / 2) * BROUGHT_IN.apart;
    return {
      x: door.x + inward.x * depth + inward.z * aside,
      z: door.z + inward.z * depth + inward.x * aside,
      facing: Math.atan2(inward.x, inward.z) + (depth < 0 ? Math.PI : 0),
    };
  }

  /** Stand a contestant just inside the entry, safe for a moment, whatever it was doing. */
  #bringIn(room, contestant, i) {
    const { id, body } = contestant;
    cancelCast(contestant);
    const { x, z, facing } = this.#spotByEntry(room, BROUGHT_IN.depth, i);
    body.setPosition(x, z, facing);
    body.hurtInvuln = BROUGHT_IN.safe;
    this.events.emit('broughtIn', { id, roomId: room.id });
  }

  /** Take what a fight has made of a room away: its monsters are back at their posts, and it holds no pay. */
  #undo(room) {
    this.#dropCurtains(room.id);
    Object.assign(room, { barred: false, gathering: null, pay: createPay() });
    this.enemies.removeRoom(room.id);
    this.enemies.populateRoom(room.id);
  }

  /** Put a live room back as nobody had ever opened it. */
  reset(roomId) {
    const room = this.byId(roomId);
    this.#undo(room);
    Object.assign(room, { state: 'unseen', seen: false, entryDoorId: null, revived: [] });
    this.interactables.unbarRoom(roomId);
    this.events.emit('roomReset', { roomId });
  }

  /** The way out of a live room: everyone in it stands outside the door they came in by, and it is on hold again. */
  backOut(roomId, contestants) {
    const room = this.byId(roomId);
    const inside = contestants.filter(({ body }) => this.fightOf(body) === room || this.roomAt(body) === room);
    this.#undo(room);
    this.interactables.unbarRoom(roomId, room.entryDoorId);
    room.state = 'hold';
    this.#hangCurtain(this.interactables.doors.find(({ id }) => id === room.entryDoorId));
    inside.forEach((contestant, i) => {
      cancelCast(contestant);
      const { x, z, facing } = this.#spotByEntry(room, -BACKED_OUT, i);
      contestant.body.setPosition(x, z, facing);
      this.events.emit('escaped', { id: contestant.id, roomId });
    });
  }

  /** Put a body the shutting doors would catch well inside the room, or back in the corridor. */
  #standClear(body, room) {
    let { x, z } = body;
    for (const door of this.roomAt(body) === room ? this.#doorsOf(room.id) : []) {
      const inward = INWARD[door.side];
      const { depth, aside } = this.#within(door, { x, z });
      if (depth >= CLEAR_OF_DOOR || aside > door.width / 2) continue;
      x += inward.x * (CLEAR_OF_DOOR - depth);
      z += inward.z * (CLEAR_OF_DOOR - depth);
    }
    const spot = this.collision.resolveCircle(x, z, body.radius, { as: 'contestant' });
    body.moveTo(spot.x, spot.z);
  }

  /**
   * Clear every live room with nothing left to fight. Runs after everything in the
   * step that can kill, and only while someone lives: a trade of last blows clears nothing.
   * A room with more to come lets them in instead.
   */
  updateClears(contestants, dt = 0) {
    for (const room of this.rooms) {
      if (room.state !== 'live' || this.#isHeld(room, dt) || this.#isOccupied(room.id)) continue;
      if (room.later.length > 0) {
        this.enemies.admit(room.id, room.later);
        room.later = [];
        this.events.emit('waveArrived', { roomId: room.id });
        continue;
      }
      Object.assign(room, { state: 'cleared', barred: false, gathering: null });
      this.#dropCurtains(room.id);
      this.interactables.openRoom(room.id);
      for (const { body } of contestants) {
        if (body.alive) body.mp = Math.min(body.maxMp, body.mp + Math.ceil(body.maxMp * CLEAR_MP_FRACTION));
      }
      this.events.emit('roomCleared', { roomId: room.id });
    }
  }

  /** Whether a room is still to be held, which lets more in for as long as it is. Whoever is left at the end goes. */
  #isHeld(room, dt) {
    const { goal } = room;
    if (!goal?.left || !room.barred) return false;
    goal.left = Math.max(0, goal.left - dt);
    if (goal.left <= EPSILON) {
      goal.left = 0;
      this.enemies.dismiss(room.id);
      this.events.emit('groundHeld', { roomId: room.id });
      return false;
    }
    goal.next -= dt;
    if (goal.next <= 0) {
      goal.next = ARRIVALS.every;
      if (this.enemies.countIn(room.id) < goal.crowd) this.enemies.admitGuests(room.id, this.guests, 1, { unpaid: true });
    }
    return true;
  }

  /** Whether a room has a living monster, or one about to appear. */
  #isOccupied(roomId) {
    const { enemies, pendingSpawns } = this.enemies;
    return [...enemies.values()].some((monster) => monster.alive && monster.roomId === roomId)
      || pendingSpawns.some(({ opts }) => opts.roomId === roomId);
  }

  /** The rooms as plain data; the Curtains by the doors they hang in, as the colliders are in the floor's. */
  /** The kinds that come in on this floor. */
  get guests() {
    return this.guestsOf[this.game.floorNumber] ?? [];
  }

  snapshot() {
    return structuredClone({ rooms: this.rooms, curtains: [...this.curtains.keys()] });
  }
}
