// Floor 15's rule: the running order. Another show has the country booked for the same night, and the two take its places
// by turns. A floor has it if its rooms name an `act`; on any other `game.billing` is null and nothing here does anything.
//
// It is `game.billing`, plain data:
//   places  { id, roomId, act, headliner, by }: `by` is 'open', 'ours' or 'theirs'
//   van     { at, to }: the place they took last, or null while they have none, and the one they go to next, or null
//           when none is open. It stands at `to` and waits there
//   out     how many turns their crew still misses
//   turn    how many places the contestants have won
//   on      the fight in a place, while there is one: { roomId, booked, of, star }. `booked` is whether both shows are in it,
//           `of` how many were there as it began, and `star` the id of who has walked on, or null
//   last    what the headliners have done yet in the last fight, while it is on: headliners.js
//
// A turn is one place won, and it is over on the step the place is cleared: `takeTurn`, which knows nothing of rooms or
// fights and is played through in every order by tests/unit/billing.test.mjs. What holds after each turn:
//   A place of ours is never lost again. So any place that is not ours can be won, there are more than are
//   needed, and the last door can always be opened.
//   The van is on its way to an open place as long as there is one, whoever is standing where.
// docs/ARCHITECTURE.md, "Double Booked", says what comes of each odd case.

import { RNG, deriveSeed } from '../core/rng.js';
import { BILLING_TUNING, BOOKED_CREW } from './content/live/billing.js';
import { slugOf } from './record.js';

/** The places of a floor as it draws them, or null for a floor with none. The van has not been sent yet: `sendVan`. */
export function newBilling(dungeon) {
  const places = (dungeon?.rooms ?? []).filter(({ act }) => act);
  if (places.length === 0) return null;
  return {
    places: places.map(({ id, name, act }) => ({ id: slugOf(name), roomId: id, act: act.id, headliner: Boolean(act.headliner), by: 'open' })),
    van: { at: null, to: null },
    out: 0,
    turn: 0,
    on: null,
    last: null,
  };
}

export const placeAt = (billing, roomId) => billing?.places.find((place) => place.roomId === roomId) ?? null;

/** How many places are the contestants'. */
export const placesWon = ({ places }) => places.filter(({ by }) => by === 'ours').length;

/** Whether enough places are won for the last door. Always, on a floor without a running order. */
export const isBillFull = (billing) => !billing || placesWon(billing) >= BILLING_TUNING.needed;

/** Whether both shows would be in a place: the van waits at it with a crew that is not put out. */
export const isDoubleBooked = (billing, roomId) => billing.van.to === roomId && billing.out === 0;

/** Who has a headliner in the last fight: 'ours', 'theirs', or null for one that nobody has. */
export function sideOfAct(billing, act) {
  const by = billing?.places.find((place) => place.headliner && place.act === act)?.by;
  return by === 'open' ? null : by ?? null;
}

const gapBetween = (a, b) => (a.cx - b.cx) ** 2 + (a.cz - b.cz) ** 2;

/** The open place nearest to where they took the last one, or to their stage while they have none: the first drawn of two that are as near. */
function nextOpen({ places, van }, { rooms, exitRoomId }) {
  const from = rooms[van.at ?? exitRoomId];
  return places.filter(({ by }) => by === 'open')
    .reduce((best, { roomId }) => (best !== null && gapBetween(from, rooms[best]) <= gapBetween(from, rooms[roomId]) ? best : roomId), null);
}

/** Send the van to where it goes next, and give what there is to say of it: nothing if it is there already. */
export function sendVan(billing, dungeon) {
  const { van } = billing;
  const from = van.to;
  van.to = nextOpen(billing, dungeon);
  return van.to === null || van.to === from ? [] : [['vanSent', { from, to: van.to }], ['vanWaits', { roomId: van.to }]];
}

/**
 * The contestants have won a place, and it is the other show's turn. Changes the state, and gives what has happened, in
 * order, as [name, payload]. `isStoodOn` says whether a contestant is in a room: nobody has a place taken from under them.
 */
export function takeTurn(billing, dungeon, roomId, { isStoodOn = () => false } = {}) {
  const { van } = billing;
  const place = placeAt(billing, roomId);
  if (!place || place.by === 'ours') return [];
  const wasBooked = isDoubleBooked(billing, roomId);
  place.by = 'ours';
  billing.turn += 1;
  const said = [['actWon', { roomId, by: 'ours' }]];
  if (wasBooked) {
    billing.out = BILLING_TUNING.out;
    said.push(['crewPutOut', { turns: billing.out }]);
  } else if (billing.out > 0) billing.out -= 1;
  else if (van.to !== null && !isStoodOn(van.to)) {
    placeAt(billing, van.to).by = 'theirs';
    van.at = van.to;
    said.push(['actWon', { roomId: van.at, by: 'theirs' }]);
  }
  return [...said, ...sendVan(billing, dungeon)];
}

/** Which star a place has, by its number among them: the one who walks on there is the one who settles in if it is left to them. */
export function starOf(billing, roomId) {
  const { stars } = BOOKED_CREW;
  return stars[billing.places.findIndex((place) => place.roomId === roomId) % stars.length];
}

/** Who is in a place that is theirs, in place of those it is drawn with, or null: its star, and a crew. */
export const crewFor = (billing, roomId) => (placeAt(billing, roomId)?.by === 'theirs' ? [starOf(billing, roomId), ...BOOKED_CREW.crew] : null);

export class BillingSystem {
  constructor(ctx) {
    this.ctx = ctx;
    const { events } = ctx;
    events.on('roomLive', ({ roomId }) => { if (this.billing) this.#begin(roomId); });
    events.on('kill', ({ targetId }) => { if (this.billing?.on) this.#payBack(targetId); });
    events.on('roomCleared', ({ roomId }) => { if (this.billing) this.#onCleared(roomId); });
    // Whoever falls or walks out has lost the fight and nothing else: the place is as it was, and the van still there.
    for (const type of ['roomReset', 'escaped']) events.on(type, ({ roomId }) => { if (this.billing?.on?.roomId === roomId) this.billing.on = null; });
  }

  get billing() {
    return this.ctx.game.billing;
  }

  get #dungeon() {
    return this.ctx.rooms.dungeon;
  }

  /** Start on a floor, before anybody is put in its rooms. */
  load(dungeon) {
    const billing = newBilling(dungeon);
    if (billing) sendVan(billing, dungeon);
    this.ctx.game.billing = billing;
  }

  /** Whether the last door may be opened, by whoever has a key to it. */
  get opensLast() {
    return isBillFull(this.billing);
  }

  #monstersOf(roomId) {
    return [...this.ctx.rooms.enemies.enemies.values()].filter((monster) => monster.alive && monster.roomId === roomId);
  }

  /** How many are in a room, or about to be. */
  #countIn(roomId) {
    return this.#monstersOf(roomId).length + this.ctx.rooms.enemies.pendingSpawns.filter(({ opts }) => opts.roomId === roomId).length;
  }

  #begin(roomId) {
    const { billing } = this;
    const place = placeAt(billing, roomId);
    if (!place) return;
    billing.on = { roomId, booked: isDoubleBooked(billing, roomId), of: this.#countIn(roomId), star: null };
    if (place.by === 'theirs') billing.on.star = this.#monstersOf(roomId).find(({ kind }) => BOOKED_CREW.stars.includes(kind))?.id ?? null;
  }

  /** The star of a place that is won back pays more than its own gold, with the rest of what the room holds. */
  #payBack(targetId) {
    const { billing: { on, places }, ctx: { combat, rooms } } = this;
    if (on.star !== targetId || !places.some(({ roomId, by }) => roomId === on.roomId && by === 'theirs')) return;
    const { x, z } = combat.byId(targetId);
    rooms.byId(on.roomId).pay.gold.push({ x, z, amount: BILLING_TUNING.back });
  }

  /**
   * One step, before the rooms are looked at for who is left: a place that is double booked has its star even if all who
   * were there fell at one blow, and is not cleared without it.
   */
  update() {
    const on = this.billing?.on;
    if (!on?.booked || on.star !== null || this.#countIn(on.roomId) > Math.floor(on.of * BILLING_TUNING.walksOn)) return;
    const { ctx: { events, game, rooms }, billing: { turn } } = this;
    const { enemies } = rooms;
    const kind = starOf(this.billing, on.roomId);
    const there = game.contestants.map(({ body }) => body).filter(({ alive }) => alive);
    // As far as it can get from whoever is there: it has to be seen to walk on.
    const awayFrom = ({ x, z }) => Math.min(...there.map((body) => (body.x - x) ** 2 + (body.z - z) ** 2));
    const { x, z } = enemies.plans.get(on.roomId).spawnSlots.reduce((best, slot) => (awayFrom(best) >= awayFrom(slot) ? best : slot));
    const rng = new RNG(deriveSeed(game.runSeed, 'star', game.floorNumber, turn));
    [on.star] = enemies.walkIn(on.roomId, [{ kind, x, z }], rng, { unpaid: false, attackCooldown: BILLING_TUNING.entrance });
    events.emit('starEnters', { roomId: on.roomId, kind });
  }

  #onCleared(roomId) {
    const { billing, ctx: { events, game, rooms } } = this;
    billing.on = null;
    if (roomId === this.#dungeon.exitRoomId) return;
    const isStoodOn = (id) => game.contestants.some(({ body }) => rooms.roomAt(body)?.id === id);
    const said = takeTurn(billing, this.#dungeon, roomId, { isStoodOn });
    const taken = said.find(([name, { by }]) => name === 'actWon' && by === 'theirs');
    if (taken) rooms.refill(taken[1].roomId);
    for (const [name, payload] of said) events.emit(name, payload);
  }

  /** What a save keeps, as plain data by a room's name; null where there is none. No fight is saved, so nothing of one is. */
  record() {
    const { billing } = this;
    if (!billing) return null;
    const nameOf = (roomId) => (roomId === null ? null : this.#dungeon.rooms[roomId].name);
    const { places, van, out, turn } = billing;
    return { places: places.map(({ roomId, by }) => ({ room: nameOf(roomId), by })), van: { at: nameOf(van.at), to: nameOf(van.to) }, out, turn };
  }

  /**
   * Put it back on a floor as it was built, with no event, after its cleared rooms are open. A place that is cleared is
   * the contestants', whatever was written, and one that the floor does not have is left out. The van goes where it was
   * going if that is open, and if not where it would go from here.
   */
  restore(saved) {
    const { billing, ctx: { rooms } } = this;
    if (!billing) return;
    const placeOf = (name) => billing.places.find(({ roomId }) => this.#dungeon.rooms[roomId].name === name) ?? null;
    for (const place of billing.places) {
      const by = saved?.places.find(({ room }) => placeOf(room) === place)?.by ?? 'open';
      const isCleared = rooms.byId(place.roomId).state === 'cleared';
      place.by = by === 'ours' || isCleared ? 'ours' : by;
      if (place.by === 'ours' && !isCleared) rooms.settle(place.roomId);
      if (place.by === 'theirs') rooms.refill(place.roomId);
    }
    const [at, to] = [saved?.van.at, saved?.van.to].map((name) => placeOf(name));
    Object.assign(billing, {
      van: { at: at?.by === 'theirs' ? at.roomId : null, to: to?.by === 'open' ? to.roomId : null },
      out: Math.min(BILLING_TUNING.out, saved?.out ?? 0),
      turn: saved?.turn ?? placesWon(billing),
    });
    if (billing.van.to === null) sendVan(billing, this.#dungeon);
  }

  /** As it stands at the boss's door, for a start there: as it is for whoever took the nearest place each time, from the entrance. */
  winForStart() {
    const { rooms, startRoomId } = this.#dungeon;
    const { billing } = this;
    let here = rooms[startRoomId];
    while (!isBillFull(billing)) {
      const { roomId } = billing.places.filter(({ by }) => by !== 'ours').reduce((best, place) => (gapBetween(here, rooms[best.roomId]) <= gapBetween(here, rooms[place.roomId]) ? best : place));
      takeTurn(billing, this.#dungeon, roomId);
      here = rooms[roomId];
    }
    this.restore(this.record());
  }
}
