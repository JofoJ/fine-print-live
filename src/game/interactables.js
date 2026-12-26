// Doors, chests, people, signs and stairs triggers. Pure simulation logic: colliders
// and events only, so the view layer and tests can inspect plain state.

import { roomAtWorld } from '../world/dungeon.js';
import { hasStatus } from './statuses.js';

/** How far off Interact works on each kind of thing, to its centre. */
const REACH = Object.freeze({ door: 2.2, chest: 1.7, station: 2.0, person: 1.8, sign: 1.6, offer: 1.5 });
/** How much further off than that a contestant may drift before a speaker stops. */
const EARSHOT = 0.6;
const DOOR_SECONDS = 0.35;

function clampStep(dt) {
  return Math.max(0, Math.min(Number.isFinite(dt) ? dt : 0, 0.1));
}

/** The box a door fills when it is shut. */
export function doorBox({ x, z, orientation, width }) {
  const vertical = orientation === 'vertical';
  return { type: 'box', x, z, halfX: vertical ? 0.18 : width / 2, halfZ: vertical ? width / 2 : 0.18 };
}

export class InteractableSystem {
  constructor({ dungeon, collision, events, plans }) {
    this.dungeon = dungeon;
    this.collision = collision;
    this.events = events;
    this.fixture = !dungeon;
    this.doors = [];
    this.chests = [];
    this.stations = [];
    this.speakers = []; // people and signs: { kind, id, name, lines, roomId, x, z, facing }
    this.reading = {}; // contestant id -> { id, line } of the speaker they are listening to
    this.offers = []; // one to be taken by each contestant: { id, gearId, addendum, skillId or redraw, roomId, x, z, takenBy }, and with `desk` read there and taken by command, `from` a sponsor or null
    this.stairs = null;
    this.eventCounts = {};
    this.lastEvent = null;

    if (!dungeon) return;

    const lockedDoor = dungeon.doors.find((door) => door.roomId === dungeon.exitRoomId) ?? null;
    for (const door of dungeon.doors) {
      const open = door.way === 'in' || door.roomId === dungeon.startRoomId;
      const entity = {
        id: door.id,
        kind: 'door',
        corridorId: door.corridorId,
        roomId: door.roomId,
        side: door.side,
        x: door.x,
        z: door.z,
        orientation: door.orientation,
        width: door.width,
        locked: door === lockedDoor,
        barred: door.way === 'out', // Shut for a fight: Interact does not open it.
        state: open ? 'open' : door === lockedDoor ? 'locked' : 'closed',
        openProgress: open ? 1 : 0,
        collider: null, // It has one whenever it is shut.
        ...(door.way && { way: door.way }), // Of a chamber: 'in', or 'out' to the next one.
        ...(door.way === 'out' && { contract: door.contract }), // which of the season's contracts it is signed for by
      };
      if (!open) this.#addDoorBlocker(entity);
      this.doors.push(entity);
    }

    this.speakers = (dungeon.speakers ?? []).map((speaker) => ({ ...speaker, lines: [...speaker.lines] }));

    const planList = plans ? [...plans.values()] : [];
    let chestId = 0;
    for (const plan of planList) {
      for (const slot of plan.chestSlots) {
        const chest = {
          id: chestId,
          kind: 'chest',
          roomId: plan.roomId,
          x: slot.x,
          z: slot.z,
          rotation: slot.rotation ?? 0,
          loot: slot.loot ?? null, // What a drawn floor says it holds.
          sealed: dungeon.rooms[plan.roomId].kind === 'sealed', // Until its room is cleared.
          opened: false,
          state: 'closed',
          openProgress: 0,
          collider: null,
        };
        chestId += 1;
        chest.collider = collision.add({
          type: 'circle',
          x: chest.x,
          z: chest.z,
          radius: 0.55,
          tag: 'chest',
        });
        this.chests.push(chest);
      }
    }

    this.stations = planList.flatMap(({ roomId, stations = [] }) => (
      stations.map(({ kind, x, z }) => ({ kind: 'station', station: kind, roomId, x, z }))));

    const exitPlan = planList.find((plan) => plan.roomId === dungeon.exitRoomId);
    if (exitPlan?.stairsSlot) {
      this.stairs = {
        kind: 'stairs',
        x: exitPlan.stairsSlot.x,
        z: exitPlan.stairsSlot.z,
        radius: 1.0,
        ready: false, // Whether stepping on them ends the floor.
        inside: false,
        waiting: false, // Some are on them and the rest are not.
        triggeredCount: 0,
      };
    }
  }

  #emit(type, payload = {}) {
    this.eventCounts[type] = (this.eventCounts[type] ?? 0) + 1;
    this.lastEvent = { type, ...payload };
    this.events?.emit(type, payload);
  }

  #addDoorBlocker(door) {
    door.collider = this.collision.add({ ...doorBox(door), tag: 'door' });
  }

  #removeBlocker(entity) {
    if (entity?.collider) {
      this.collision.remove(entity.collider);
      entity.collider = null;
    }
  }

  /** Open a shut door, unlocking it if need be. It blocks nothing from this moment. */
  #openDoor(door) {
    const wasLocked = door.locked;
    door.locked = false;
    door.state = 'opening';
    this.#removeBlocker(door);
    // One contract is signed, and the rest are void.
    if (door.way === 'out') for (const other of this.doors) if (other !== door && other.way === 'out') other.barred = true;
    this.#emit(wasLocked ? 'doorUnlocked' : 'doorOpened', {
      doorId: door.id, roomId: door.roomId, x: door.x, z: door.z,
    });
  }

  #doorsOf(roomId) {
    return this.doors.filter((door) => door.roomId === roomId);
  }

  /** Shut every door of a room. Each blocks at once, and Interact opens it again. */
  shutRoom(roomId) {
    for (const door of this.#doorsOf(roomId)) {
      if (door.collider) continue;
      door.state = 'closing';
      this.#addDoorBlocker(door);
    }
  }

  /** Shut every door of a room, and bar it. */
  barRoom(roomId) {
    this.shutRoom(roomId);
    for (const door of this.#doorsOf(roomId)) door.barred = true;
  }

  /** Unbar a room and leave it shut, but for one door that then stands open. */
  unbarRoom(roomId, openDoorId = null) {
    this.shutRoom(roomId);
    for (const door of this.#doorsOf(roomId)) {
      door.barred = false;
      if (door.id !== openDoorId) continue;
      door.state = 'opening';
      this.#removeBlocker(door);
    }
  }

  /**
   * Unbar and open every door of a room, with no event for each, and unseal its crates. Of a
   * chamber's, the way in stays barred, and the ways out are left shut for Interact to open one.
   */
  openRoom(roomId) {
    for (const chest of this.chests) if (chest.roomId === roomId) chest.sealed = false;
    for (const door of this.#doorsOf(roomId)) {
      if (door.way === 'in') continue;
      door.barred = false;
      if (!door.collider || door.way) continue;
      door.locked = false;
      door.state = 'opening';
      this.#removeBlocker(door);
    }
  }

  /** Test/audit helper: every door that Interact could open, with the key, stands open. */
  openAllDoors() {
    for (const door of this.doors) {
      if (door.barred) continue;
      if (door.collider) this.#openDoor(door);
      door.state = 'open';
      door.openProgress = 1;
    }
    return this.getInfo();
  }

  /**
   * What a press from this body acts on now: the nearest thing in reach, or null. A
   * station has to be in the same room as the body, and gives way to a shut door.
   */
  #pressTarget(body) {
    if (body.dead || hasStatus(body, 'stunned')) return null;
    const { x, z } = body;
    let nearest = null;
    let gap = Infinity;
    const roomId = this.stations.length ? roomAtWorld(this.dungeon, x, z)?.id : null;
    const things = [
      ...this.doors.filter(({ collider }) => collider),
      ...this.chests.filter(({ opened }) => !opened),
      ...this.stations.filter((station) => station.roomId === roomId),
      ...this.speakers,
      ...this.offers.filter((offer) => !this.hasChosen(offer.roomId, body.id)),
    ];
    for (const thing of things) {
      const distance = Math.hypot(x - thing.x, z - thing.z);
      if (distance >= REACH[thing.kind] || distance >= gap) continue;
      if (nearest?.kind === 'door' && thing.kind === 'station') continue;
      nearest = thing;
      gap = distance;
    }
    return nearest;
  }

  /** Whatever a press from this body would act on now, or null. */
  thingInReach(body) {
    return this.#pressTarget(body);
  }

  /** The shut door a press from this body would try to open now, or null. A barred one opens to nobody. */
  doorInReach(body) {
    const thing = this.#pressTarget(body);
    return thing?.kind === 'door' && !thing.barred ? thing : null;
  }

  /** Lay out what the contestants may each take one of, as [{ gearId, x, z }], or with an `addendum` { id, rarity } or a `skillId` for the gear. */
  offer(roomId, choices) {
    this.offers.push(...choices.map((choice) => ({
      id: `offer-${roomId}-${choice.gearId ?? choice.skillId ?? choice.addendum?.id ?? 'redraw'}`, kind: 'offer', roomId, ...choice, takenBy: [],
    })));
  }

  /** Bar or unbar every way out of a chamber that is still shut. */
  barWaysOut(barred) {
    for (const door of this.doors) if (door.way === 'out' && door.collider) door.barred = barred;
  }

  /** Whether a contestant has taken its one from what a room offers. */
  hasChosen(roomId, contestantId) {
    return this.offers.some((offer) => offer.roomId === roomId && offer.takenBy.includes(contestantId));
  }

  /** Take away one kind of thing that a room offers, or all of it. */
  withdraw(roomId, test = () => true) {
    this.offers = this.offers.filter((offer) => offer.roomId !== roomId || !test(offer));
  }

  /** Take away what each room offers where `isDone` says so of those who have chosen, by id. */
  dropOffers(isDone) {
    const done = [...new Set(this.offers.map(({ roomId }) => roomId))].filter((roomId) => (
      isDone(this.offers.filter((offer) => offer.roomId === roomId).flatMap(({ takenBy }) => takenBy))));
    this.offers = this.offers.filter(({ roomId }) => !done.includes(roomId));
  }

  /** What is on offer that a press from this body would take, or null. */
  offerInReach(body) {
    const thing = this.#pressTarget(body);
    return thing?.kind === 'offer' ? thing : null;
  }

  #take(id, thing) {
    if (thing.redraw) {
      this.#emit('redrawAsked', { id, roomId: thing.roomId });
      return;
    }
    thing.takenBy.push(id);
    this.#emit('offerTaken', {
      id, roomId: thing.roomId, ...(thing.addendum ? { addendum: { ...thing.addendum } } : thing.skillId ? { skillId: thing.skillId } : { gearId: thing.gearId }),
    });
  }

  /** Everything on the desk that a press from this body would open, or nothing. */
  deskInReach(body) {
    const at = this.offerInReach(body);
    return at?.desk ? this.offers.filter((offer) => offer.desk && offer.roomId === at.roomId) : [];
  }

  /** Take one thing off the desk a contestant stands at, by its id: null, or why not. */
  takeFromDesk({ id, body }, offerId) {
    const desk = this.deskInReach(body);
    if (desk.length === 0) return 'away';
    const thing = desk.find((offer) => offer.id === offerId);
    if (!thing) return 'not_offered';
    this.#take(id, thing);
    return null;
  }

  /** The person or sign a press from this body would start, or null. */
  speakerInReach(body) {
    const thing = this.#pressTarget(body);
    return thing?.lines ? thing : null;
  }

  /** Do what a press asks of a door or a chest. */
  #use(thing, { hasKey, maySign }) {
    const { id, roomId, x, z } = thing;
    if (thing.kind === 'chest' && thing.sealed) {
      this.#emit('chestSealed', { chestId: id, roomId });
    } else if (thing.kind === 'chest') {
      thing.opened = true;
      thing.state = 'opening';
      this.#removeBlocker(thing);
      this.#emit('chestOpened', { chestId: id, roomId, x, z, ...(thing.loot && { loot: { ...thing.loot } }) });
    } else if (thing.kind === 'door') {
      if (thing.barred) this.#emit('doorBarred', { doorId: id, roomId });
      else if (thing.way === 'out' && !maySign(thing.contract)) this.#emit('signRefused', { doorId: id, contract: thing.contract });
      else if (thing.locked && !hasKey) this.#emit('doorLocked', { doorId: id, roomId, x, z });
      else this.#openDoor(thing);
    }
  }

  /** Go on to a speaker's next line for one contestant: from the first, to none after the last. */
  #listen(contestantId, speaker) {
    const current = this.reading[contestantId];
    const line = current?.id === speaker.id ? current.line + 1 : 0;
    if (line >= speaker.lines.length) {
      delete this.reading[contestantId];
      return;
    }
    this.reading[contestantId] = { id: speaker.id, line };
    this.#emit('lineSpoken', { contestantId, id: speaker.id, line });
  }

  /** The line a contestant is hearing or reading now, as { id, name, text, line, of }, or null. */
  readingOf(contestantId) {
    const current = this.reading[contestantId];
    if (!current) return null;
    const { id, name, lines } = this.speakers.find((speaker) => speaker.id === current.id);
    return { id, name, text: lines[current.line], line: current.line, of: lines.length };
  }

  /** Stop listening to whoever is out of earshot. */
  #dropLines(contestants) {
    for (const { id, body } of contestants) {
      const current = this.reading[id];
      if (!current) continue;
      const speaker = this.speakers.find((other) => other.id === current.id);
      const gap = Math.hypot(body.x - speaker.x, body.z - speaker.z);
      if (body.dead || gap > REACH[speaker.kind] + EARSHOT) delete this.reading[id];
    }
  }

  /**
   * `stairsOpen` is whether the stairs may work yet. Once they may, they wait until no
   * living contestant is on them, so that nobody leaves the floor by standing still.
   * `maySign` says whether what a season's door asks for its contract can be paid.
   */
  update(dt, contestants, { hasKey = false, stairsOpen = true, maySign = () => true } = {}) {
    if (this.fixture) return this.getInfo();
    const step = clampStep(dt);
    const living = contestants.filter(({ body }) => !body.dead);
    const near = (point, radius) => living.some(({ body }) => (
      Math.hypot(body.x - point.x, body.z - point.z) < radius));

    // One press does one thing, and two contestants at one door open it once.
    const pressed = contestants.filter(({ intent }) => intent.interactPressed);
    const targets = pressed.map(({ id, body }) => ({ id, thing: this.#pressTarget(body) }));
    for (const { id, thing } of targets) {
      if (thing?.lines) this.#listen(id, thing);
      if (thing?.kind === 'station') this.#emit('stationUsed', { id, roomId: thing.roomId, station: thing.station });
    }
    for (const { id, thing } of targets) {
      if (thing?.kind !== 'offer') continue;
      if (thing.desk) this.#emit('deskOpened', { id, roomId: thing.roomId });
      else this.#take(id, thing);
    }
    for (const thing of new Set(targets.map(({ thing: target }) => target))) {
      if (thing && !thing.lines && !['station', 'offer'].includes(thing.kind)) this.#use(thing, { hasKey, maySign });
    }
    this.#dropLines(contestants);

    for (const door of this.doors) {
      if (door.state === 'opening') {
        door.openProgress = Math.min(1, door.openProgress + step / DOOR_SECONDS);
        if (door.openProgress >= 1) door.state = 'open';
      } else if (door.state === 'closing') {
        door.openProgress = Math.max(0, door.openProgress - step / DOOR_SECONDS);
        if (door.openProgress <= 0) door.state = 'closed';
      }
    }

    for (const chest of this.chests) {
      if (chest.state !== 'opening') continue;
      chest.openProgress = Math.min(1, chest.openProgress + step / 0.32);
      if (chest.openProgress >= 1) chest.state = 'open';
    }

    if (this.stairs) {
      const occupied = near(this.stairs, this.stairs.radius);
      if (!stairsOpen) this.stairs.ready = false;
      else if (!occupied) this.stairs.ready = true;
      // They take everybody who is alive, or nobody.
      const inside = this.stairs.ready && occupied && contestants.every(({ body }) => (
        body.dead || Math.hypot(body.x - this.stairs.x, body.z - this.stairs.z) < this.stairs.radius));
      const waiting = this.stairs.ready && occupied && !inside;
      if (waiting && !this.stairs.waiting) this.#emit('stairsWaiting', { x: this.stairs.x, z: this.stairs.z });
      this.stairs.waiting = waiting;
      if (inside && !this.stairs.inside) {
        this.stairs.inside = true;
        this.stairs.triggeredCount += 1;
        this.#emit('stairsReached', { x: this.stairs.x, z: this.stairs.z });
      } else if (!inside) {
        this.stairs.inside = false;
      }
    }

    return this.getInfo();
  }

  /** Doors, chests and stairs as plain data; a collider becomes `blocking`. */
  snapshot() {
    const { dungeon, collision, events, doors, chests, ...state } = this;
    const plain = ({ collider, ...entity }) => ({ ...entity, blocking: Boolean(collider) });
    return structuredClone({ ...state, doors: doors.map(plain), chests: chests.map(plain) });
  }

  getInfo() {
    return {
      fixture: this.fixture,
      doors: this.doors.map((door) => ({
        id: door.id,
        roomId: door.roomId,
        corridorId: door.corridorId,
        side: door.side,
        x: door.x,
        z: door.z,
        orientation: door.orientation,
        width: door.width,
        locked: door.locked,
        barred: door.barred,
        state: door.state,
        openProgress: Number(door.openProgress.toFixed(4)),
        blocking: Boolean(door.collider),
      })),
      offers: this.offers.map(({ id, roomId, x, z, gearId = null, skillId = null, addendum = null, redraw = null, rerun = false, desk = false, from = null }) => ({ id, roomId, x, z, desk, from, gearId, skillId, addendum: addendum && { ...addendum }, redraw: redraw && { ...redraw }, rerun })),
      chests: this.chests.map((chest) => ({
        id: chest.id,
        roomId: chest.roomId,
        x: chest.x,
        z: chest.z,
        opened: chest.opened,
        state: chest.state,
        openProgress: Number(chest.openProgress.toFixed(4)),
        blocking: Boolean(chest.collider),
      })),
      stairs: this.stairs ? {
        x: this.stairs.x,
        z: this.stairs.z,
        radius: this.stairs.radius,
        inside: this.stairs.inside,
        triggeredCount: this.stairs.triggeredCount,
      } : null,
      eventCounts: { ...this.eventCounts },
      lastEvent: this.lastEvent ? { ...this.lastEvent } : null,
    };
  }
}
