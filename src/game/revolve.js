// The revolves of a floor: rounds of floor with scenery stood on them that go round a quarter
// at a time, on cue, and so change which way is open. A floor has them if its drawing gives
// `revolves`; on any other `game.revolves` is empty and nothing here does anything.
//
// Whoever stands on one goes round with it, at the same pace as the scenery does, so nothing
// on it comes any nearer to anybody. What is on it keeps EDGE inside the rim and what is not
// keeps EDGE outside, which is wider than anybody: nobody can be caught between the two. There is
// always a way right round the outside, whatever the revolve is doing, so no turn can shut
// anybody in or part one contestant from another. tests/unit/revolve.test.mjs looks at every state.
//
// Each is plain data in `game.revolves`:
//   id, x, z, radius   where it is
//   roomId             the room it is in, or null in a passage
//   every              the seconds between one turn and the next cue
//   at                 which quarter it rests at, 0 to 3
//   phase              'rest', 'warned' or 'turning'
//   clock              the seconds left of that
//   angle              how far round it is now, in radians
//
// One in a room only turns while the room is fought in: what a clear lays out is not swept away.
// In a passage it always does. A room that is as nobody had ever opened it has its revolve back
// at the first quarter. What a save has to hold is what `record` gives: a cleared room keeps the
// quarter it stopped at, and the gold that lies on it lies where that quarter leaves room for it.

export const WARN_SECONDS = 2.4;
export const TURN_SECONDS = 3.6;
/** How far inside the rim all scenery is, and how far outside it all else: more than the radius of anybody. */
export const EDGE = 0.85;
export const QUARTER = Math.PI / 2;
const EPSILON = 1e-6;

/** Slow, quick, slow: how much of a turn is done when this share of its time is. */
const eased = (share) => share * share * (3 - 2 * share);

/** How far round one is, by its quarter and how much of a turn is left. */
const angleOf = ({ at, phase, clock }) => QUARTER * (at + (phase === 'turning' ? eased(1 - clock / TURN_SECONDS) : 0));

/** How far round one goes in a step that ends `seconds` from now, if it is in the middle of a turn. For pictures drawn ahead. */
export function turnIn(revolve, seconds, step) {
  if (revolve.phase !== 'turning') return 0;
  const at = (after) => angleOf({ ...revolve, clock: Math.max(0, revolve.clock - after) });
  return at(seconds) - at(seconds - step);
}

/** A point that has gone this far round another. */
export function turnedAbout({ x: cx, z: cz }, { x, z }, angle) {
  const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
  const [dx, dz] = [x - cx, z - cz];
  return { x: cx + dx * cos + dz * sin, z: cz - dx * sin + dz * cos };
}

/** Where a piece of scenery stands when its revolve is this far round: what its collider has. */
export function flatAt(revolve, { x, z }, angle) {
  return { ...turnedAbout(revolve, { x: revolve.x + x, z: revolve.z + z }, angle), rotation: angle };
}

/** The colliders of a revolve's scenery, this far round. */
export function flatColliders(revolve, angle = 0) {
  return revolve.flats.map((flat) => ({ type: 'box', halfX: flat.halfX, halfZ: flat.halfZ, tag: 'flat', ...flatAt(revolve, flat, angle) }));
}

/** Whether a point is on a revolve, or no further than `margin` off it. */
export const isOnRevolve = (revolve, { x, z }, margin = 0) => Math.hypot(x - revolve.x, z - revolve.z) < revolve.radius + margin;

/** The revolves of a floor as they start. */
export function newRevolves(dungeon) {
  return (dungeon?.revolves ?? []).map(({ id, roomId, x, z, radius, every }) => ({
    id, roomId, x, z, radius, every, at: 0, phase: 'rest', clock: every, angle: 0,
  }));
}

export class RevolveSystem {
  constructor(ctx, { pickups, sponsors = null }) {
    this.ctx = ctx;
    this.pickups = pickups;
    this.sponsors = sponsors; // whose live drops come down where somebody stood
    this.interactables = null; // whose offers, finds and sign are laid out as a room is cleared
    this.floor = null;
    this.drawn = new Map(); // revolve id -> what the floor's drawing says of it
    this.colliders = new Map(); // revolve id -> the colliders of its scenery, which are moved and never replaced
  }

  /** Stand the scenery of a floor up. Before its grid is made, which is made round it. */
  load(dungeon) {
    const { game, collision } = this.ctx;
    game.revolves = newRevolves(dungeon);
    this.drawn = new Map((dungeon?.revolves ?? []).map((revolve) => [revolve.id, revolve]));
    this.colliders = new Map([...this.drawn].map(([id, revolve]) => [id, flatColliders(revolve).map((flat) => collision.add(flat))]));
    this.navGrid = null;
    this.interactables = null;
  }

  /** The grid that the floor's monsters and its bot walk by, and what its rooms lay out. */
  useFloor(navGrid, interactables) {
    Object.assign(this, { navGrid, interactables });
  }

  /** Where a thing would lie with every revolve at its first quarter: the same however far round the one it lies on is. */
  unturned(thing) {
    const revolve = this.ctx.game.revolves.find((each) => isOnRevolve(each, thing));
    return revolve ? turnedAbout(revolve, thing, -revolve.angle) : thing;
  }

  /** What a save holds of the revolves of this floor, to a hundredth of a second. */
  record() {
    return this.ctx.game.revolves.map(({ id, at, phase, clock }) => ({ id, at, phase, clock: Math.round(clock * 100) / 100 }));
  }

  /**
   * Put them back as `record` gave them, with no event: after the floor's rooms are back, as one in a room
   * nobody has cleared goes to its first quarter. One that this floor does not have is passed over, and so
   * is what no revolve can be: that one stays as it was drawn.
   */
  restore(records) {
    for (const { id, at, phase, clock } of records) {
      const revolve = this.ctx.game.revolves.find((each) => each.id === id);
      const most = { rest: revolve?.every, warned: WARN_SECONDS, turning: TURN_SECONDS }[phase];
      if (!revolve || ![0, 1, 2, 3].includes(at) || !(clock >= 0 && clock <= most)) continue;
      Object.assign(revolve, { at, phase, clock });
      revolve.angle = angleOf(revolve);
      // As in a turn, the grid is of the quarter it is going to.
      this.#stand(revolve, (phase === 'turning' ? at + 1 : at) * QUARTER);
      this.#grid(revolve);
      this.#stand(revolve, revolve.angle);
    }
  }

  /** Begin the warning of a room's revolve now, if it is at rest. For a boss, who does not wait for the clock. */
  cue(roomId) {
    const revolve = this.ctx.game.revolves.find((each) => each.roomId === roomId);
    if (revolve?.phase === 'rest') this.#warn(revolve);
  }

  /** Whether a revolve may start to turn: one in a passage always, and one in a room while it is fought in. */
  #isOn({ roomId }) {
    if (roomId === null) return true;
    const room = this.ctx.rooms.byId(roomId);
    return room.state === 'live' && !room.encore;
  }

  update(dt) {
    for (const revolve of this.ctx.game.revolves) {
      const room = revolve.roomId === null ? null : this.ctx.rooms.byId(revolve.roomId);
      if (room && (room.state === 'unseen' || room.state === 'hold')) {
        this.#putBack(revolve);
        continue;
      }
      if (revolve.phase === 'turning') {
        this.#turn(revolve, dt);
        continue;
      }
      if (!this.#isOn(revolve)) {
        Object.assign(revolve, { phase: 'rest', clock: revolve.every });
        continue;
      }
      revolve.clock -= dt;
      if (revolve.clock > EPSILON) continue;
      if (revolve.phase === 'rest') this.#warn(revolve);
      else this.#begin(revolve);
    }
  }

  #emit(name, { id, roomId, x, z, radius }, more = {}) {
    this.ctx.events?.emit(name, { revolveId: id, roomId, x, z, radius, ...more });
  }

  #warn(revolve) {
    Object.assign(revolve, { phase: 'warned', clock: WARN_SECONDS });
    this.#emit('revolveWarned', revolve, { seconds: WARN_SECONDS });
  }

  /** Off it goes. The grid is at once as it will be: a way that is about to shut is no way. */
  #begin(revolve) {
    Object.assign(revolve, { phase: 'turning', clock: TURN_SECONDS });
    this.#stand(revolve, (revolve.at + 1) * QUARTER);
    this.#grid(revolve);
    this.#stand(revolve, revolve.angle);
    this.#emit('revolveTurning', revolve, { seconds: TURN_SECONDS });
  }

  /** One step of a turn: the scenery and whoever is on it, by the same angle. */
  #turn(revolve, dt) {
    revolve.clock = Math.max(0, revolve.clock - dt);
    const isOver = revolve.clock <= EPSILON;
    const angle = isOver ? (revolve.at + 1) * QUARTER : angleOf(revolve);
    this.#carry(revolve, [...this.#standing(), ...this.#lying()], angle - revolve.angle);
    revolve.angle = angle;
    if (isOver) {
      revolve.at = (revolve.at + 1) % 4;
      Object.assign(revolve, { phase: 'rest', clock: revolve.every, angle: revolve.at * QUARTER });
    }
    this.#stand(revolve, revolve.angle);
    if (isOver) this.#emit('revolveSet', revolve, { at: revolve.at });
  }

  /** Everybody on the floor: the living, the fallen and decoys. */
  #standing() {
    const { game, combat } = this.ctx;
    return [...game.contestants.map(({ body }) => body), ...combat.targets.values()];
  }

  /** All that lies about on the floor to be taken, and the sign there is, if there is one. */
  #lying() {
    const { coins, items, key } = this.pickups;
    const { offers = [], finds = [], sign = null } = this.interactables ?? {};
    return [...coins, ...items, key, ...(this.sponsors?.drops ?? []), ...offers, ...finds, sign].filter(Boolean);
  }

  /** Take what is on a revolve round with it, each once. */
  #carry(revolve, things, by) {
    for (const thing of new Set(things)) if (isOnRevolve(revolve, thing)) Object.assign(thing, turnedAbout(revolve, thing, by));
  }

  #stand(revolve, angle) {
    const { flats } = this.drawn.get(revolve.id);
    this.colliders.get(revolve.id).forEach((collider, i) => Object.assign(collider, flatAt(revolve, flats[i], angle)));
  }

  /** Block and free the cells under it and round it, by where its scenery stands. */
  #grid({ x, z, radius }) {
    const { navGrid } = this;
    if (!navGrid) return;
    const from = navGrid.worldToCell(x - radius, z - radius);
    const to = navGrid.worldToCell(x + radius, z + radius);
    for (let iz = from.iz; iz <= to.iz; iz += 1) {
      for (let ix = from.ix; ix <= to.ix; ix += 1) {
        const middle = navGrid.cellToWorld(ix, iz);
        if (Math.hypot(middle.x - x, middle.z - z) > radius) continue;
        navGrid.setBlocked(ix, iz, !this.ctx.collision.isFree(middle.x, middle.z, navGrid.clearance, { as: 'monster' }));
      }
    }
  }

  /** At the first quarter again, with nobody there to see it: its room is shut. Its monsters are at their posts already. */
  #putBack(revolve) {
    if (revolve.at === 0 && revolve.phase === 'rest') {
      revolve.clock = revolve.every;
      return;
    }
    this.#carry(revolve, this.#lying(), -revolve.angle);
    Object.assign(revolve, { at: 0, phase: 'rest', clock: revolve.every, angle: 0 });
    this.#stand(revolve, 0);
    this.#grid(revolve);
  }
}
