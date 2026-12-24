// The state of every room of a floor, and each change from one to the next: a
// sealed room is unseen until a door of it opens, on hold behind the Curtain until
// a contestant walks in, live until its last monster is dead, and then cleared.
// A safe room is always safe.

import { roomAtWorld } from '../world/dungeon.js';
import { doorBox } from './interactables.js';

const CLEAR_OF_DOOR = 0.7;
const HOLD_REACH = 3;
const CLEAR_MP_FRACTION = 0.25;
/** The way into the room, by which end of its corridor a door is on. */
const INWARD = Object.freeze({
  west: Object.freeze({ x: -1, z: 0 }),
  east: Object.freeze({ x: 1, z: 0 }),
  north: Object.freeze({ x: 0, z: -1 }),
  south: Object.freeze({ x: 0, z: 1 }),
});

const gapBetween = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

export class RoomSystem {
  constructor({ game, combat, collision, events }) {
    this.game = game;
    this.combat = combat;
    this.collision = collision;
    this.events = events;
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
    this.rooms = (dungeon?.rooms ?? []).map(({ id, kind }) => ({
      id,
      kind,
      state: kind === 'safe' ? 'safe' : 'unseen',
      seen: id === dungeon.startRoomId,
      noEscape: id === dungeon.exitRoomId, // It stands in for the boss's room.
      entryDoorId: null,
    }));
    this.game.rooms = this.rooms;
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

  /** Show the room, and hang a Curtain in the doorway of one that has not been fought in. */
  #onDoorOpened({ doorId, roomId }) {
    const room = this.byId(roomId);
    room.seen = true;
    if (room.state !== 'unseen' && room.state !== 'hold') return;
    if (this.curtains.has(doorId)) return; // Shut and opened again on hold.
    const door = this.interactables.doors.find(({ id }) => id === doorId);
    this.curtains.set(doorId, this.collision.add({
      ...doorBox(door), tag: 'curtain', stops: ['effect', 'monster'],
    }));
    if (room.state === 'hold') return;
    room.state = 'hold';
    this.events.emit('roomOnHold', { roomId, doorId });
  }

  /**
   * Make every room on hold that a contestant has walked into live. Runs right
   * after the bodies move, so nobody is inside for a step before it starts.
   *
   * The first living contestant in is enough, and shuts the others out until the
   * room is cleared. The Live design names this as a rule co-op must decide on:
   * whether a room should wait for everyone, or let the rest follow. Two more things
   * go with it. If those inside die while someone is outside, the room stays live and
   * barred, and nobody can get in: the death task must settle that. And a live room's
   * monsters may choose a target who is outside the door.
   */
  updateCrossings(contestants) {
    for (const contestant of contestants) {
      const room = contestant.body.alive ? this.roomAt(contestant.body) : null;
      if (room?.state === 'hold') this.#goLive(room, contestant, contestants);
    }
  }

  #goLive(room, { id, body }, contestants) {
    room.state = 'live';
    room.entryDoorId = this.#nearestCurtain(body, room.id).id;
    for (const door of this.#doorsOf(room.id)) {
      this.collision.remove(this.curtains.get(door.id));
      this.curtains.delete(door.id);
    }
    this.interactables.barRoom(room.id);
    for (const contestant of contestants) this.#standClear(contestant.body, room);
    this.enemies.release(room.id);
    this.events.emit('roomLive', { roomId: room.id, id });
  }

  /** Put a body the shutting doors would catch well inside the room, or back in the corridor. */
  #standClear(body, room) {
    let { x, z } = body;
    for (const door of this.roomAt(body) === room ? this.#doorsOf(room.id) : []) {
      const inward = INWARD[door.side];
      const depth = (x - door.x) * inward.x + (z - door.z) * inward.z;
      const aside = Math.abs((x - door.x) * inward.z + (z - door.z) * inward.x);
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
   */
  updateClears(contestants) {
    for (const room of this.rooms) {
      if (room.state !== 'live' || this.#isOccupied(room.id)) continue;
      room.state = 'cleared';
      this.interactables.openRoom(room.id);
      for (const { body } of contestants) {
        if (body.alive) body.mp = Math.min(body.maxMp, body.mp + Math.ceil(body.maxMp * CLEAR_MP_FRACTION));
      }
      this.events.emit('roomCleared', { roomId: room.id });
    }
  }

  /** Whether a room has a living monster, or one about to appear. */
  #isOccupied(roomId) {
    const { enemies, pendingSpawns } = this.enemies;
    return [...enemies.values()].some((monster) => monster.alive && monster.roomId === roomId)
      || pendingSpawns.some(({ opts }) => opts.roomId === roomId);
  }

  /** The rooms as plain data; the Curtains by the doors they hang in, as the colliders are in the floor's. */
  snapshot() {
    return structuredClone({ rooms: this.rooms, curtains: [...this.curtains.keys()] });
  }
}
