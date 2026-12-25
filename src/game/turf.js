// The turf war of a floor that gangs hold: who has each block, what taking one opens, the raids
// to take one back, and what is left of the gangs for the boss. A floor has one if its rooms name
// a `gang`; on any other `game.turf` is null and nothing here does anything.
//
// The war is `game.turf`, plain data:
//   blocks   { roomId, gang, home, holder, holdouts }: `home` is a leader's, `holder` 'gang' or
//            'contestants', and `holdouts` whether it was lost again, and is kept by a crew.
//            A leader's has `near` too, the blocks that each cost him a guard while they are held,
//            and `losses`, how often he has beaten everybody. A save lets those go.
//   gangs    by id, { broken, raids }: whether its leader is beaten, and the raids it has left
//   unsealed whether the last room's door may open. Once it may, it always may
//   raid     { gang, roomId, left } while a block is disputed, or null
//   losses   how often everybody was beaten in the last room. A save lets it go
//   clock    seconds until the next raid may be called
//   called   how many raids there have been
//   over     whether the boss is beaten

import { RNG, deriveSeed } from '../core/rng.js';
import { GANGS, TURF_TUNING } from './content/live/gangs.js';

/** How near the middle of a doorway somebody stands who would be caught in it. */
const IN_DOORWAY = 1.3;
const EPSILON = 1e-6;

/** The blocks a leader is guarded from: the others of his gang, and those an alley joins to his. */
function nearTo({ corridors, rooms }, { id, gang }) {
  const nextDoor = corridors.filter(({ rooms: joined }) => joined.includes(id)).flatMap(({ rooms: joined }) => joined);
  return rooms.filter((room) => room.gang && room.id !== id && (room.gang === gang || nextDoor.includes(room.id))).map((room) => room.id);
}

/** The blocks of a floor as it draws them, or null for a floor with none. */
export function newTurf(dungeon) {
  const held = (dungeon?.rooms ?? []).filter(({ gang }) => gang);
  if (held.length === 0) return null;
  return {
    blocks: held.map((room) => ({
      roomId: room.id, gang: room.gang, home: room.role === 'home', holder: 'gang', holdouts: false,
      ...(room.role === 'home' && { near: nearTo(dungeon, room), losses: 0 }),
    })),
    gangs: Object.fromEntries([...new Set(held.map(({ gang }) => gang))].map((id) => [id, { broken: false, raids: TURF_TUNING.raids }])),
    unsealed: false,
    losses: 0,
    raid: null,
    clock: TURF_TUNING.first,
    called: 0,
    over: false,
  };
}

export function blockOf(turf, roomId) {
  return turf?.blocks.find((block) => block.roomId === roomId) ?? null;
}

export function heldBlocks(turf) {
  return turf.blocks.filter(({ holder }) => holder === 'contestants');
}

/** The blocks near a leader's that are not held, each of which would cost him a guard. */
const stillGuarding = (turf, { near }) => near.filter((roomId) => blockOf(turf, roomId).holder === 'gang');

/**
 * For whoever keeps losing to the boss or a leader who still has guards to lose: { roomId, blocks },
 * those to take first, and whose guard it costs: a leader's room, or null for the boss. Null if nobody does.
 */
export function adviceOn(turf) {
  if (turf.losses >= TURF_TUNING.advised) {
    // A leader's block that was lost again is no use: his gang is broken already.
    const blocks = turf.blocks.filter(({ home, gang, holdouts }) => home && !holdouts && !turf.gangs[gang].broken).map(({ roomId }) => roomId);
    if (blocks.length > 0) return { roomId: null, blocks };
  }
  if (turf.unsealed) return null; // They need not beat any leader now.
  const [hardest] = turf.blocks.filter((block) => block.home && block.holder === 'gang' && !block.holdouts
    && block.losses >= TURF_TUNING.advised && stillGuarding(turf, block).length > 0).sort((a, b) => b.losses - a.losses || a.roomId - b.roomId);
  return hardest ? { roomId: hardest.roomId, blocks: stillGuarding(turf, hardest) } : null;
}

/** Whether a block's stall and its alleys are the contestants' to use now. */
export function isSettled(turf, roomId) {
  return blockOf(turf, roomId)?.holder === 'contestants' && turf.raid?.roomId !== roomId;
}

/** What a shop takes off its prices, as a share: a stall in a block does, for whoever it is that holds the block. */
export function stallOff(turf, station) {
  return blockOf(turf, station?.roomId) ? TURF_TUNING.off : 0;
}

/** Who is in a room, as kinds of monster: those of the drawing, unless the war has changed it. */
export function crewOf(turf, room) {
  if (!turf) return room.monsters;
  if (turf.raid?.roomId === room.id) return GANGS[turf.raid.gang].raid;
  const block = blockOf(turf, room.id);
  if (block?.holdouts) return GANGS[block.gang].holdouts;
  // He is the first on the list, and stays whatever is held. The last to be named are the first to go.
  if (block?.home) return room.monsters.slice(0, Math.max(1, room.monsters.length - block.near.length + stillGuarding(turf, block).length));
  if (room.role !== 'exit') return room.monsters;
  return [...room.monsters, ...Object.entries(turf.gangs).filter(([, { broken }]) => !broken).map(([id]) => GANGS[id].bodyguard)];
}

export class TurfSystem {
  constructor(ctx) {
    this.ctx = ctx;
    const { events } = ctx;
    events.on('roomCleared', ({ roomId }) => this.#onCleared(roomId));
    // A raid that beat everybody has won, whether it was out of time or they were out of Health.
    events.on('roomReset', ({ roomId }) => this.#onReset(roomId));
  }

  get turf() {
    return this.ctx.game.turf;
  }

  /** Start on a floor, before anybody is put in its rooms. */
  load(dungeon) {
    this.ctx.game.turf = newTurf(dungeon);
  }

  /** Open the stalls of the blocks that are held, and shut the others. */
  tendStalls() {
    if (!this.turf) return;
    for (const station of this.ctx.rooms.interactables.stations) {
      if (blockOf(this.turf, station.roomId)) station.closed = !isSettled(this.turf, station.roomId);
    }
  }

  #onReset(roomId) {
    if (!this.turf) return;
    if (this.turf.raid?.roomId === roomId) this.#lose();
    else if (roomId === this.ctx.rooms.dungeon.exitRoomId) this.turf.losses += 1;
    else if (blockOf(this.turf, roomId)?.home) blockOf(this.turf, roomId).losses += 1;
  }

  #onCleared(roomId) {
    const { turf, ctx: { events, rooms } } = this;
    if (!turf) return;
    const block = blockOf(turf, roomId);
    if (roomId === rooms.dungeon.exitRoomId) {
      if (turf.raid) this.#callOff();
      turf.over = true;
      events.emit('warOver', { roomId });
    } else if (turf.raid?.roomId === roomId) {
      const { gang } = turf.raid;
      Object.assign(turf, { raid: null, clock: TURF_TUNING.every });
      events.emit('raidWon', { roomId, gang });
    } else if (block) this.#take(block);
    this.tendStalls();
  }

  #take(block) {
    const { turf, ctx: { events } } = this;
    const { roomId, gang, home, holdouts } = block;
    Object.assign(block, { holder: 'contestants', holdouts: false });
    const held = heldBlocks(turf).length;
    events.emit('blockTaken', { roomId, gang, held, needed: TURF_TUNING.needed });
    if (home && !holdouts) {
      turf.gangs[gang].broken = true;
      events.emit('gangBroken', { roomId, gang });
      if (turf.raid?.gang === gang) events.emit('raidWon', this.#callOff()); // Its raiders have nobody to raid for.
      this.#callGuards();
    }
    this.#tendGuards(roomId);
    if (held >= TURF_TUNING.needed) this.#unseal();
  }

  /** A block has changed hands: see that each leader it is near has the guards he is due, unless he is being fought. */
  #tendGuards(changed) {
    const { turf, ctx: { events, rooms } } = this;
    for (const block of turf.blocks) {
      const { state } = rooms.byId(block.roomId);
      if (!block.home || block.holder !== 'gang' || block.holdouts || !block.near.includes(changed) || (state !== 'unseen' && state !== 'hold')) continue;
      rooms.refill(block.roomId);
      if (blockOf(turf, changed).holder === 'contestants') {
        events.emit('guardLeft', { roomId: block.roomId, gang: block.gang, left: crewOf(turf, rooms.dungeon.rooms[block.roomId]).length - 1 });
      }
    }
  }

  /** The raiders go home, and the block is as held as it was. Gives { roomId, gang } of the raid that was on. */
  #callOff() {
    const { turf, ctx: { rooms } } = this;
    const { roomId, gang } = turf.raid;
    Object.assign(turf, { raid: null, clock: TURF_TUNING.every });
    rooms.settle(roomId);
    return { roomId, gang };
  }

  /** The boss has with him who is still in business: see to it, unless he is being fought. */
  #callGuards() {
    const { rooms } = this.ctx;
    const { id, state } = rooms.byId(rooms.dungeon.exitRoomId);
    if (state === 'unseen' || state === 'hold') rooms.refill(id);
  }

  /** The last room's door may be opened from now on, whatever is lost. */
  #unseal() {
    if (this.turf.unsealed) return;
    const { roomId, x, z } = this.#openTower();
    this.ctx.events.emit('towerUnsealed', { roomId, x, z });
  }

  #openTower() {
    const { interactables, dungeon } = this.ctx.rooms;
    this.turf.unsealed = true;
    const door = interactables.doors.find(({ roomId }) => roomId === dungeon.exitRoomId);
    return door.locked ? Object.assign(door, { locked: false, state: 'closed' }) : door;
  }

  /**
   * One step, after the rooms have cleared. No time passes for a raid, called or to come, while
   * anybody is in a fight: so it can always be answered, and never finds them in the middle of one.
   */
  update(dt) {
    const { turf, ctx: { rooms } } = this;
    if (!turf || turf.over || rooms.rooms.some(({ state }) => state === 'live')) return;
    if (turf.raid) {
      turf.raid.left = Math.max(0, turf.raid.left - dt);
      if (turf.raid.left <= EPSILON && !this.#isAnybodyAt(turf.raid.roomId)) rooms.reset(turf.raid.roomId);
      return;
    }
    if (heldBlocks(turf).length === 0) return;
    turf.clock = Math.max(0, turf.clock - dt);
    if (turf.clock <= EPSILON) this.#callRaid();
  }

  /** Whether a contestant, up or down, is in a room or a doorway of it. One may be while another fights elsewhere: no second room goes live. */
  #isAnybodyAt(roomId) {
    const { rooms, game } = this.ctx;
    return game.contestants.some(({ body }) => rooms.roomAt(body)?.id === roomId
      || rooms.interactables.doors.some((door) => door.roomId === roomId && Math.hypot(body.x - door.x, body.z - door.z) < IN_DOORWAY));
  }

  /** Send a gang that is not broken to a block that is held and that nobody is in: one it had, if there is one. */
  #callRaid() {
    const { turf, ctx: { events, game, rooms } } = this;
    const open = heldBlocks(turf).filter(({ roomId }) => rooms.byId(roomId).state === 'cleared' && !this.#isAnybodyAt(roomId));
    const gangs = Object.keys(turf.gangs).filter((id) => !turf.gangs[id].broken && turf.gangs[id].raids > 0);
    if (open.length === 0 || gangs.length === 0) return;
    const rng = new RNG(deriveSeed(game.runSeed, 'raid', game.floorNumber, turf.called));
    const gang = rng.pick(gangs);
    const own = open.filter((block) => block.gang === gang);
    const { roomId } = rng.pick(own.length > 0 ? own : open);
    turf.gangs[gang].raids -= 1;
    turf.called += 1;
    turf.raid = { gang, roomId, left: TURF_TUNING.answer };
    rooms.dispute(roomId);
    this.tendStalls();
    events.emit('raidCalled', { roomId, gang, seconds: TURF_TUNING.answer });
  }

  /** The raiders keep the block, with a crew in it. Its room has been put back by now, with the raid still in it. */
  #lose() {
    const { turf, ctx: { events, rooms } } = this;
    const { gang, roomId } = turf.raid;
    Object.assign(blockOf(turf, roomId), { gang, holder: 'gang', holdouts: true });
    Object.assign(turf, { raid: null, clock: TURF_TUNING.every });
    rooms.refill(roomId);
    this.#tendGuards(roomId);
    this.tendStalls();
    events.emit('blockLost', { roomId, gang });
  }

  /**
   * What a save keeps of the war, as plain data by a room's name; null where there is none. A
   * block that is disputed is held, and the raid on it is spent. The clock is let go.
   */
  record() {
    const { turf, ctx: { rooms } } = this;
    if (!turf) return null;
    return {
      blocks: turf.blocks.map(({ roomId, gang, holder, holdouts }) => ({ room: rooms.dungeon.rooms[roomId].name, gang, holder, holdouts })),
      gangs: structuredClone(turf.gangs),
      unsealed: turf.unsealed,
      called: turf.called,
    };
  }

  /**
   * Put a war back on a floor as it was built, with no event: rooms, doors, stalls and who stands
   * by the boss all follow from who holds what. A room or a gang the floor does not have is left out.
   */
  restore({ blocks, gangs, unsealed, called }) {
    const { turf, ctx: { rooms } } = this;
    Object.assign(turf, { called, clock: TURF_TUNING.every, raid: null });
    for (const [id, { broken, raids }] of Object.entries(gangs)) if (Object.hasOwn(turf.gangs, id)) turf.gangs[id] = { broken, raids: Math.min(raids, TURF_TUNING.raids) };
    for (const { room, gang, holder, holdouts } of blocks) {
      const block = turf.blocks.find(({ roomId }) => rooms.dungeon.rooms[roomId].name === room);
      if (!block || !Object.hasOwn(turf.gangs, gang)) continue;
      Object.assign(block, { gang, holder, holdouts });
      if (holder === 'contestants') rooms.settle(block.roomId);
      else if (holdouts) {
        rooms.byId(block.roomId).clears = 1;
        rooms.refill(block.roomId);
      }
    }
    for (const { roomId, home, holder, holdouts } of turf.blocks) if (home && holder === 'gang' && !holdouts) rooms.refill(roomId);
    if (unsealed) this.#openTower();
    const last = rooms.byId(rooms.dungeon.exitRoomId);
    turf.over = last.state === 'cleared';
    if (!turf.over) rooms.refill(last.id);
    this.tendStalls();
  }

  /** The war as it stands at the boss's door, for a start there: every leader beaten, and enough blocks held. */
  winForStart() {
    const record = this.record();
    const isHome = Object.fromEntries(this.turf.blocks.map(({ roomId, home }) => [this.ctx.rooms.dungeon.rooms[roomId].name, home]));
    const held = [...record.blocks].sort((a, b) => isHome[b.room] - isHome[a.room]).slice(0, TURF_TUNING.needed);
    for (const block of held) {
      block.holder = 'contestants';
      if (isHome[block.room]) record.gangs[block.gang].broken = true;
    }
    this.restore({ ...record, unsealed: true });
  }
}
