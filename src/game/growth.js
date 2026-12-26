// Floor 13's rule: the garden closes over whatever no lamp reaches. A floor has it if its drawing gives
// `lamps`; on any other `game.growth` is null and nothing here does anything.
//
// It is `game.growth`, plain data:
//   lamps   { id, roomId, x, z, reach, lit, bed, turn }: `roomId` is null in a hall, `bed` names the bed of the
//           last room that a lamp there stands by, or is null, and `turn` is which was lit after which
//   turns   how many have been lit, for that
//   rooms   { id, x, z, width, depth, crept } of each room that is fought in and has a lamp: `crept` is the
//           seconds growth has had to come in from its walls, or null while nobody is fighting there
//   halls   { id, x, z, width, depth, left } of each stretch of hall, by its corridor's id: `left` is the seconds until
//           it has grown over, 0 once it has, and null if nobody has been and left, or a lamp in it is lit
//   cut     { roomId, x, z, left }, what fire has cleared, the oldest first
//   hurt    the id of a plant -> the seconds until it can mend again
//   dazed   the id of a plant -> the seconds until a lamp can dazzle it again
//   mends   the id of a plant -> the seconds it has stood in growth since it last mended
//
// Growth is all ground that is crept over, or in a hall that has grown, and that no lit lamp and no cut reaches.
// It is no wall. No collider comes or goes with it and nobody is moved by it: it is a pace, and food and cover for plants.
// So there is nowhere that it can shut anybody in.
//
// There is power in a room for as many lamps as there are contestants, and to light one more puts out the oldest.
// Those by a bed are on a line of their own. A room that is won has all of its lamps for good, and the bed that is
// called after it in the last room is lit from the start.
//
// Nothing that grows here has seen a lamp in four hundred years: one that a contestant lights in a fight dazzles every
// plant it reaches, once in a while each. So it is something to lure them to.
//
// All but the lamps of the halls follows from which rooms are won, so those are what a save holds.

import { LIVE_MONSTERS } from './content/live/monsters.js';

/** How far a lamp reaches, in metres, unless it is drawn with a `reach` of its own. */
export const LAMP_REACH = 4.5;
/** The seconds growth takes to come in from the walls to the middle of a room. */
export const CREEP_SECONDS = 6;
/** And those a hall takes to grow over, once the last contestant has left it. */
export const HALL_SECONDS = 10;
/** The share of their pace that a contestant walks at in growth. With a Slow it is the lower of the two, and never both. */
export const GROWN_PACE = Object.freeze({ room: 0.8, hall: 0.7 });
/** What fire clears: how far round, for how long, and how many at once. Fire this near to where it burned already is the same one. */
export const CUT = Object.freeze({ radius: 2, seconds: 8, most: 12, same: 1 });
/** What a plant gets back in growth each second, as a share of its Health, and how long a blow puts that off. */
export const MEND = Object.freeze({ share: 0.015, after: 2 });
/** What a plant that stands in growth takes of a blow or a skill, the leaves having the rest. What ticks is not a blow. */
export const LEAF_COVER = 2 / 3;
/** How long a lamp that is lit stuns the plants it reaches, and how long after that none can do it to them again. */
export const DAZZLE = Object.freeze({ seconds: 2.5, again: 10 });
/** How far apart, at the most, along a cone of fire what it clears lies. */
const CONE_STEP = 2.5;
const EPSILON = 1e-6;

const isIn = ({ x, z, width, depth }, px, pz) => px >= x && px < x + width && pz >= z && pz < z + depth;
const gapTo = (a, x, z) => Math.hypot(a.x - x, a.z - z);
const boxOf = ({ id, x, z, width, depth }) => ({ id, x, z, width, depth });
/** Whether two stretches of hall run into each other. */
const adjoin = (a, b) => a.x <= b.x + b.width && b.x <= a.x + a.width && a.z <= b.z + b.depth && b.z <= a.z + a.depth;
/** Whether what a record does is fire. */
const burns = ({ effects = [] }) => effects.some(({ kind, type, id }) => (kind === 'damage' && type === 'fire') || (kind === 'status' && id === 'burning'));

/** The growth of a floor as it is drawn, or null for a floor with no lamps. */
export function newGrowth(dungeon) {
  const lamps = dungeon?.lamps ?? [];
  if (lamps.length === 0) return null;
  const hasLamp = (id) => lamps.some(({ roomId }) => roomId === id);
  return {
    lamps: lamps.map(({ id, roomId = null, x, z, reach = LAMP_REACH, bed = null }) => ({
      id, roomId, x, z, reach, lit: false, bed, turn: 0,
    })),
    turns: 0,
    rooms: (dungeon.rooms ?? []).filter(({ id, kind }) => kind === 'sealed' && hasLamp(id)).map((room) => ({ ...boxOf(room), crept: null })),
    halls: (dungeon.corridors ?? []).map((hall) => ({ ...boxOf(hall), left: null })),
    cut: [],
    hurt: {},
    dazed: {},
    mends: {},
  };
}

/** The growth of the floor a game is on, or null. */
export const growthOf = (game) => game.growth ?? null;

/** The lamps of a room, or with null those of the halls. */
export const lampsOf = (growth, roomId) => (growth?.lamps ?? []).filter((lamp) => lamp.roomId === roomId);

/** The stretch of hall a point is in, or null. */
export const hallAt = (growth, x, z) => growth?.halls.find((hall) => isIn(hall, x, z)) ?? null;

/** How far in from its walls growth has come in a room, in metres: all the way is to the middle. */
export const creptIn = ({ width, depth, crept }) => ((crept ?? 0) / CREEP_SECONDS) * (Math.min(width, depth) / 2);

function isCreptOver(room, x, z) {
  if (!(room.crept > 0)) return false;
  return Math.min(x - room.x, room.x + room.width - x, z - room.z, room.z + room.depth - z) <= creptIn(room) + EPSILON;
}

/** Whether a point of a room, or with null of a hall, is grown over now. */
export function isGrown(growth, roomId, x, z) {
  if (!growth) return false;
  const room = growth.rooms.find(({ id }) => id === roomId);
  if (room ? !isCreptOver(room, x, z) : roomId !== null || hallAt(growth, x, z)?.left !== 0) return false;
  return !growth.lamps.some((lamp) => lamp.lit && lamp.roomId === roomId && gapTo(lamp, x, z) <= lamp.reach)
    && !growth.cut.some((each) => each.roomId === roomId && gapTo(each, x, z) <= CUT.radius);
}

export class GrowthSystem {
  /** `kinds` is the table that says who is a `plant`. */
  constructor(ctx, { kinds = LIVE_MONSTERS } = {}) {
    this.ctx = ctx;
    this.kinds = kinds;
    this.beds = []; // { bed, roomId } of each room that a bed is called after
    const { events } = ctx;
    events.on('roomCleared', ({ roomId }) => { if (this.growth) this.#onCleared(roomId); });
    events.on('statusApplied', ({ targetId, id }) => {
      const target = this.growth && id === 'burning' ? ctx.combat.byId(targetId) : null;
      if (target) this.cutAt(target);
    });
    events.on('hit', ({ targetId, kind, damage, dot, x, z }) => {
      if (!this.growth || !(damage > 0) || !this.kinds[kind]?.plant) return;
      this.growth.hurt[targetId] = MEND.after;
      if (!dot && this.coverOf(ctx.combat.byId(targetId)) < 1) events.emit('leavesTook', { targetId, roomId: this.#roomIdAt({ x, z }), x, z });
    });
    // Whatever they do in a hall that has grown over opens it: a swing, whether it meets anything or not, or a skill.
    events.on('torchSweep', ({ id, source }) => { if (source === 'sword') this.#openRound(id); });
    events.on('effectsLanded', ({ id }) => this.#openRound(id));
  }

  get growth() {
    return this.ctx.game.growth;
  }

  /**
   * Put the lamps of a floor up, as they were drawn. With lamps and no rooms it is for the practice room, which is then
   * one room, whose id is null, and is always being fought in.
   */
  load(dungeon) {
    const growth = newGrowth(dungeon);
    this.ctx.game.growth = growth;
    this.beds = (dungeon?.rooms ?? []).filter(({ bed }) => bed).map(({ id, bed }) => ({ bed, roomId: id }));
    if (!growth || dungeon.rooms) return;
    const { minX, maxX, minZ, maxZ } = this.ctx.collision.bounds;
    growth.rooms = [{ id: null, x: minX, z: minZ, width: maxX - minX, depth: maxZ - minZ, crept: 0 }];
  }

  // ---- What others ask --------------------------------------------------------

  /** The share of their pace that the ground lets a contestant walk at. */
  paceAt(body) {
    const { growth } = this;
    if (!growth) return 1;
    const roomId = this.#roomIdAt(body);
    if (!isGrown(growth, roomId, body.x, body.z)) return 1;
    return this.#roomOf(roomId) ? GROWN_PACE.room : GROWN_PACE.hall;
  }

  /** What a blow at this target is multiplied by, for combat.terms: less at a plant in growth. A boss is too big to be hidden by it. */
  coverOf(target) {
    if (!this.growth || !target || target.boss || !this.kinds[target.kind]?.plant) return 1;
    return isGrown(this.growth, this.#roomIdAt(target), target.x, target.z) ? LEAF_COVER : 1;
  }

  /** The lamps that Interact would light from a room, or with null from a hall, as interactables.js has them. */
  within(roomId) {
    if (!this.growth) return [];
    return lampsOf(this.growth, roomId).filter(({ lit }) => !lit && this.#mayChange(roomId))
      .map(({ id, x, z }) => ({ kind: 'lamp', id, roomId, x, z }));
  }

  #roomIdAt(point) {
    return this.ctx.rooms.roomAt(point)?.id ?? null;
  }

  #roomOf(roomId) {
    return this.growth.rooms.find(({ id }) => id === roomId) ?? null;
  }

  /** Whether a lamp there is anybody's to light: in a hall, or in a room while it is fought in. */
  #mayChange(roomId) {
    if (roomId === null) return true;
    const room = this.ctx.rooms.byId(roomId);
    return room?.state === 'live' && !room.encore;
  }

  /** The lamps that are on the power of a room now, the oldest first. */
  #onPower(roomId) {
    return lampsOf(this.growth, roomId).filter(({ lit, bed }) => lit && bed === null).sort((a, b) => a.turn - b.turn);
  }

  get #power() {
    return Math.max(1, this.ctx.game.contestants.length);
  }

  // ---- The lamps --------------------------------------------------------------

  /** Light a lamp. `by` is who does it, by their id, or null. Returns whether it was out, and is not any more. */
  light(lampId, by = null) {
    const lamp = this.growth?.lamps.find(({ id }) => id === lampId);
    if (!lamp || lamp.lit || !this.#mayChange(lamp.roomId)) return false;
    if (this.#isPowered(lamp)) this.#shed(lamp.roomId, this.#power - 1);
    this.#turnOn(lamp, by);
    if (by !== null) this.#dazzle(lamp);
    return true;
  }

  /** Whether this is a plant that a light would stun, as the bot asks as well: not a boss, nor one that is away or was dazzled just now. */
  canDazzle({ id, kind, alive, held, boss }) {
    return Boolean(this.kinds[kind]?.plant) && alive && !held && !boss && !(this.growth.dazed[id] > 0);
  }

  #dazzle({ id: lampId, roomId, x, z, reach }) {
    const { ctx: { combat, events }, growth } = this;
    const ids = [];
    for (const target of combat.targets.values()) {
      if ((target.roomId ?? null) !== roomId || gapTo(target, x, z) > reach || !this.canDazzle(target)) continue;
      combat.applyStatus(target, 'stunned', DAZZLE.seconds);
      growth.dazed[target.id] = DAZZLE.again;
      ids.push(target.id);
    }
    if (ids.length > 0) events.emit('plantsDazzled', { lampId, roomId, x, z, ids });
  }

  /** Put a lamp out, for whatever reason is given as `why`. One of a room that is won stays lit. Returns whether it went out. */
  putOut(lampId, why = null) {
    const lamp = this.growth?.lamps.find(({ id }) => id === lampId);
    if (!lamp?.lit || !this.#mayChange(lamp.roomId)) return false;
    lamp.lit = false;
    this.#emit('lampOut', lamp, { why });
    return true;
  }

  /** Whether a lamp takes some of the power that a room has: one in a hall does not, nor one by a bed. */
  #isPowered({ roomId, bed }) {
    return bed === null && this.#roomOf(roomId) !== null;
  }

  /** Put out the oldest of a room until there are no more than so many. */
  #shed(roomId, most) {
    const lit = this.#onPower(roomId);
    for (const { id } of lit.slice(0, Math.max(0, lit.length - most))) this.putOut(id, 'power');
  }

  #turnOn(lamp, by) {
    this.growth.turns += 1;
    Object.assign(lamp, { lit: true, turn: this.growth.turns });
    const hall = lamp.roomId === null ? hallAt(this.growth, lamp.x, lamp.z) : null;
    if (hall) hall.left = null;
    this.#emit('lampLit', lamp, { by });
  }

  #emit(name, { id, roomId, x, z, bed }, more) {
    this.ctx.events.emit(name, { lampId: id, roomId, x, z, bed, ...more });
  }

  /** Whether the room that a bed is called after is won. */
  #isWon(bed) {
    const { rooms } = this.ctx;
    return bed !== null && this.beds.some((each) => each.bed === bed && rooms.byId(each.roomId)?.state === 'cleared');
  }

  /** A room is won: it has its lamps back, and so has its bed. */
  #onCleared(roomId) {
    const { bed = null } = this.beds.find((each) => each.roomId === roomId) ?? {};
    for (const lamp of this.growth.lamps) {
      if (!lamp.lit && (lamp.roomId === roomId || (bed !== null && lamp.bed === bed))) this.#turnOn(lamp, null);
    }
  }

  /** Set every lamp that follows from which rooms are won, with no event. In a room nobody is fighting in nothing is left of a fight. */
  tend() {
    const { growth, ctx: { rooms } } = this;
    if (!growth) return;
    for (const lamp of growth.lamps) {
      const room = lamp.roomId === null ? null : rooms.byId(lamp.roomId);
      if (!room || room.state === 'live') continue;
      const lit = room.state === 'safe' || room.state === 'cleared' || this.#isWon(lamp.bed);
      if (lit !== lamp.lit) Object.assign(lamp, { lit, turn: 0 });
    }
    for (const room of growth.rooms) if (room.id !== null && !this.#mayChange(room.id)) room.crept = null;
    if (growth.cut.length > 0) growth.cut = growth.cut.filter(({ roomId }) => roomId === null || this.#roomOf(roomId)?.crept !== null);
  }

  // ---- Fire -------------------------------------------------------------------

  /** Clear a circle round a point for a while. Where it was cleared a moment ago, that is longer. */
  cutAt({ x, z }) {
    const { growth } = this;
    if (!growth) return;
    const roomId = this.#roomIdAt({ x, z });
    const room = this.#roomOf(roomId);
    if (room ? room.crept === null : roomId !== null || hallAt(growth, x, z)?.left !== 0) return;
    const at = growth.cut.findIndex((each) => each.roomId === roomId && gapTo(each, x, z) <= CUT.same);
    if (at >= 0) {
      const [again] = growth.cut.splice(at, 1);
      growth.cut.push({ ...again, left: CUT.seconds });
      return;
    }
    growth.cut.push({ roomId, x, z, left: CUT.seconds });
    if (growth.cut.length > CUT.most) growth.cut.shift();
    this.ctx.events.emit('growthCut', { roomId, x, z });
  }

  /** What a field does to the ground as it lands: fire clears it. */
  underField(field) {
    if (this.growth && burns(field)) this.cutAt(field);
  }

  /** What a cone does to the ground it covers, whoever breathes it and whether it meets anybody: fire clears it all the way along. */
  underCone(record, origin, facing) {
    if (!this.growth || !burns(record)) return;
    const roomId = this.#roomIdAt(origin);
    const { range } = record.shape;
    const steps = Math.ceil(range / CONE_STEP);
    for (let i = 0; i < steps; i += 1) {
      const far = ((i + 0.5) * range) / steps;
      const at = { x: origin.x + Math.sin(facing) * far, z: origin.z + Math.cos(facing) * far };
      if (this.#roomIdAt(at) !== roomId) return;
      this.cutAt(at);
    }
  }

  // ---- The halls --------------------------------------------------------------

  /** Open the hall a contestant is in, if it has grown over, and what it runs into: a hall may be drawn in several stretches. */
  #openRound(contestantId) {
    const { growth, ctx: { game } } = this;
    if (!growth) return;
    const body = game.contestants.find(({ id }) => id === contestantId)?.body;
    const hall = body && this.#roomIdAt(body) === null ? hallAt(growth, body.x, body.z) : null;
    if (hall?.left !== 0) return;
    for (const each of growth.halls) if (each.left === 0 && adjoin(each, hall)) each.left = HALL_SECONDS;
    this.ctx.events.emit('growthCut', { roomId: null, x: body.x, z: body.z });
  }

  /** A hall has all of its time again for as long as anybody is in it, up or down. One that is lit does not grow. */
  #stepHalls(dt) {
    const { growth, ctx: { game, events } } = this;
    const lit = lampsOf(growth, null).filter((lamp) => lamp.lit);
    for (const hall of growth.halls) {
      if (hall.left === 0) continue; // Until somebody opens it, or a lamp of it is lit.
      if (lit.some(({ x, z }) => isIn(hall, x, z))) {
        hall.left = null;
        continue;
      }
      if (game.contestants.some(({ body }) => isIn(hall, body.x, body.z))) {
        hall.left = HALL_SECONDS;
        continue;
      }
      if (hall.left === null) continue;
      hall.left = hall.left - dt > EPSILON ? hall.left - dt : 0;
      if (hall.left === 0) events.emit('hallGrown', { corridorId: hall.id, x: hall.x + hall.width / 2, z: hall.z + hall.depth / 2 });
    }
  }

  // ---- A step -----------------------------------------------------------------

  /** After the contestants have moved and the fields have landed, and before the monsters act. */
  update(dt) {
    const { growth } = this;
    if (!growth) return;
    this.tend();
    for (const room of growth.rooms) {
      if (room.id !== null && !this.#mayChange(room.id)) continue;
      room.crept = Math.min(CREEP_SECONDS, (room.crept ?? 0) + dt);
      this.#shed(room.id, this.#power); // One of two may have left the show.
    }
    this.#stepHalls(dt);
    for (const each of growth.cut) each.left -= dt;
    if (growth.cut.some(({ left }) => left <= EPSILON)) growth.cut = growth.cut.filter(({ left }) => left > EPSILON);
    this.#mend(dt);
  }

  /** Give the plants in growth their Health back, a second's worth at a time, but for a boss and for whoever was hurt just now. */
  #mend(dt) {
    const { growth, ctx: { combat } } = this;
    for (const waits of [growth.hurt, growth.dazed]) {
      for (const id of Object.keys(waits)) {
        waits[id] -= dt;
        if (waits[id] <= EPSILON) delete waits[id];
      }
    }
    const mends = {};
    for (const target of combat.targets.values()) {
      const { id, kind, alive, held, boss, hp, maxHp, x, z, roomId = null } = target;
      if (!this.kinds[kind]?.plant || !alive || held || boss || hp >= maxHp || target.downFor > 0) continue;
      if (growth.hurt[id] > 0 || !isGrown(growth, roomId, x, z)) continue;
      mends[id] = (growth.mends[id] ?? 0) + dt;
      if (mends[id] < 1 - EPSILON) continue;
      mends[id] = 0;
      combat.heal(target, maxHp * MEND.share);
    }
    growth.mends = mends;
  }

  // ---- The save ---------------------------------------------------------------

  /** What a save holds: which lamps of the halls are lit, by name. */
  record() {
    return lampsOf(this.growth, null).filter(({ lit }) => lit).map(({ id }) => id);
  }

  /** Light them again, with no event: after the floor's rooms are back. One that this floor does not have is passed over. */
  restore(ids) {
    for (const lamp of lampsOf(this.growth, null)) if (ids.includes(lamp.id)) lamp.lit = true;
    this.tend();
  }
}
