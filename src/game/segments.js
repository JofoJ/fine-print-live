// The rules of segments: which a run has, when its sign goes up, and how each is played,
// won and lost. content/live/segments.js describes them.
//
// One that is played shuts its room again, as `encore` (rooms.js): the room is live, but it
// is this system and not the last monster that ends it. Each has a clock that only runs down,
// so each ends, whatever its contestants do; what is left in the room then goes with it.
// Three are played here, and those that are not about a crowd, a mark or a light in plays/.

import { RNG, deriveSeed } from '../core/rng.js';
import { changeSheet } from './contestants.js';
import { LIVE_MONSTERS } from './content/live/monsters.js';
import { SEGMENTS, SEGMENT_IDS, SEGMENT_TUNING as TUNING, byFloor } from './content/live/segments.js';
import { gainGear } from './gearDrops.js';
import { leaningPiece, piecesOf } from './gearFit.js';
import { grantParcel } from './parcels.js';
import { PLAYS } from './plays/index.js';
import { attachRider, drawRiders } from './riders.js';

/** How many kinds a floor with no cast of its own sends. */
const EXTRAS = 3;
/** How a sign and a light look for a place: so far from the middle of the room, and from what lies there. */
const PLACE = Object.freeze({ reach: 5, step: 0.5, free: 0.7, clear: 2.4 });
const EPSILON = 1e-6;

const gapBetween = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

/**
 * What a run puts on, by floor: { id, after }, `after` which cleared room. No two floors have
 * the same, and at most one has a deal that is only signed, while there is another left: the
 * rest are played. After a floor by which all have been on, one that was on long enough ago is
 * played again. A floor that is added changes none before it.
 */
export function segmentsOf(runSeed, floors = TUNING.after) {
  const rng = new RNG(deriveSeed(runSeed, 'segments'));
  const played = rng.shuffle(SEGMENT_IDS.filter((id) => !SEGMENTS[id].deal));
  const deals = rng.shuffle(SEGMENT_IDS.filter((id) => SEGMENTS[id].deal));
  const dealOn = rng.pick([...TUNING.deals, null]);
  const drawn = Object.fromEntries(TUNING.first.map((floor) => (
    [floor, { id: (floor === dealOn ? deals : played).pop(), after: rng.int(...floors[floor]) }])).filter(([, { id }]) => id));
  for (const floor of Object.keys(floors).map(Number).sort((a, b) => a - b)) {
    if (TUNING.first.includes(floor)) continue;
    const own = new RNG(deriveSeed(runSeed, 'segments', floor));
    const wasOn = (id, since = 0) => Object.entries(drawn).some(([on, each]) => each.id === id && Number(on) > since);
    const fresh = SEGMENT_IDS.filter((id) => !wasOn(id));
    const left = fresh.length > 0 ? fresh : SEGMENT_IDS.filter((id) => !wasOn(id, floor - TUNING.rerun));
    const toPlay = left.filter((id) => !SEGMENTS[id].deal);
    if (left.length > 0) drawn[floor] = { id: own.pick(toPlay.length > 0 ? toPlay : left), after: own.int(...floors[floor]) };
  }
  return drawn;
}

/** Who may walk in on a floor whose rooms these are: its cast, or the smallest of the ordinary monsters in it. */
export function castOf(floor, rooms) {
  const cast = (TUNING.cast[floor] ?? []).filter((kind) => Object.hasOwn(LIVE_MONSTERS, kind));
  if (cast.length > 0) return cast;
  const kinds = [...new Set(rooms.flatMap(({ monsters }) => monsters ?? []))].filter((kind) => LIVE_MONSTERS[kind] && !LIVE_MONSTERS[kind].boss);
  return kinds.sort((a, b) => LIVE_MONSTERS[a].hp - LIVE_MONSTERS[b].hp || (a < b ? -1 : 1)).slice(0, EXTRAS);
}

export class SegmentSystem {
  constructor(ctx, { pickups, isDrawn }) {
    this.ctx = ctx;
    this.pickups = pickups;
    this.isDrawn = isDrawn;
    this.#startFloor();
    const { events } = ctx;
    events.on('floorChanged', () => this.#startFloor());
    events.on('runStarted', () => this.#startFloor());
    events.on('roomCleared', ({ roomId }) => this.#onCleared(roomId));
    events.on('roomLive', ({ roomId }) => this.#object(roomId));
    events.on('segmentChosen', ({ id }) => this.#choose(id));
    events.on('contestantHit', ({ id, dot }) => { if (!dot) this.#struck(id); });
    events.on('skillCast', ({ id }) => this.#struck(id));
    ctx.combat.terms.push((source, target) => this.#harder(source, target));
  }

  #startFloor() {
    this.cleared = 0;
    this.offered = false;
    this.now = null;
    this.signed = []; // who has signed Mutual Liability
    this.lien = null; // the owner of what was unclaimed: 'next', or the id of the room it has objected in
  }

  /** The one being played, on the game for whoever draws it: { id, roomId, x, z, phase, left, total, next, ...its own }. */
  get now() { return this.ctx.game.segment; }
  set now(segment) { this.ctx.game.segment = segment; }

  get #floor() { return this.ctx.game.floorNumber; }

  /** A generator of a part of this floor's segment, the same whenever it is asked for. */
  #rng(...parts) {
    return new RNG(deriveSeed(this.ctx.game.runSeed, 'segment', this.#floor, ...parts));
  }

  // ---- The sign ------------------------------------------------------------------

  #onCleared(roomId) {
    if (!this.isDrawn()) return;
    if (this.lien === roomId) this.lien = null;
    const { game } = this.ctx;
    if (!this.#counts(roomId)) return;
    this.cleared += 1;
    const drawn = segmentsOf(game.runSeed)[this.#floor];
    if (this.offered || !drawn || this.cleared < drawn.after) return;
    this.open(roomId, drawn.id);
  }

  /** Put the sign of a segment up in a cleared room. */
  open(roomId, id) {
    this.offered = true;
    this.#putUp(id, roomId, this.#place(roomId));
    this.ctx.events.emit('segmentOffered', { segment: id, roomId });
  }

  #putUp(id, roomId, { x, z }, closedTo = []) {
    this.ctx.rooms.interactables.sign = { id: 'sign', kind: 'sign-up', segment: id, roomId, x, z, closedTo, agreed: [] };
  }

  /**
   * Go on from a save, on a floor that is as it was, with no event: { offered, lien, signed, sign }, or
   * null where none was offered. A segment that keeps anything else past its end has to save it too.
   */
  restore(saved) {
    const { rooms } = this.ctx;
    const cleared = rooms.rooms.filter(({ id, state }) => state === 'cleared' && this.#counts(id)).map(({ id }) => id);
    this.cleared = cleared.length;
    if (!saved) return;
    const { offered, lien, signed, sign } = saved;
    Object.assign(this, { offered, lien: lien ? 'next' : null, signed });
    if (!sign || cleared.length === 0) return;
    // The floor may have been redrawn. An encore needs a room that was fought in.
    const roomId = cleared.includes(sign.roomId) ? sign.roomId : cleared[0];
    this.#putUp(sign.segment, roomId, this.#isOpen(sign, roomId) ? sign : this.#place(roomId), sign.closedTo);
  }

  /** Whether a room is one of those that a sign waits for, and may go up in. */
  #counts(roomId) {
    return this.ctx.rooms.dungeon.rooms[roomId].role === 'combat';
  }

  /** Whether a spot is floor of a room, off its traps, with space for a sign or a light. */
  #isOpen(spot, roomId) {
    const { rooms, collision } = this.ctx;
    return rooms.roomAt(spot)?.id === roomId && !rooms.enemies.navGrid.isHazardAt(spot.x, spot.z)
      && collision.isFree(spot.x, spot.z, PLACE.free, { as: 'contestant' });
  }

  /** The free spot nearest the middle of a room, off its traps and clear of the crates, machines and gear that are there. */
  #place(roomId) {
    const { rooms } = this.ctx;
    const { cx, cz } = rooms.dungeon.rooms[roomId];
    const { chests, offers, stations } = rooms.interactables;
    const things = [...chests, ...offers, ...stations].filter((thing) => thing.roomId === roomId);
    const steps = Math.round(PLACE.reach / PLACE.step);
    let best = null;
    for (const clear of [PLACE.clear, 0]) {
      for (let i = -steps; i <= steps; i += 1) {
        for (let j = -steps; j <= steps; j += 1) {
          const spot = { x: cx + i * PLACE.step, z: cz + j * PLACE.step };
          const gap = Math.hypot(spot.x - cx, spot.z - cz);
          if (best && gap >= best.gap) continue;
          if (things.some((thing) => gapBetween(thing, spot) < clear)) continue;
          if (this.#isOpen(spot, roomId)) best = { ...spot, gap };
        }
      }
      if (best) return { x: best.x, z: best.z };
    }
    return { x: cx, z: cz };
  }

  /** A press at the sign. With company it is a yes, or takes one back, and nothing is owed until everybody has said it. */
  #choose(id) {
    const { rooms, game: { contestants }, events } = this.ctx;
    const { sign } = rooms.interactables;
    if (!sign || this.now) return;
    if (contestants.length === 1 || SEGMENTS[sign.segment].each) {
      this.#start(id);
      return;
    }
    if (!contestants.find((contestant) => contestant.id === id)?.body.alive) return;
    const { segment, roomId, x, z } = sign;
    if (sign.agreed.includes(id)) {
      sign.agreed = sign.agreed.filter((other) => other !== id);
      events.emit('segmentWithdrawn', { id, segment, roomId });
      return;
    }
    // In the order of the list, whoever was first.
    sign.agreed = contestants.map((contestant) => contestant.id).filter((other) => other === id || sign.agreed.includes(other));
    if (sign.agreed.length === contestants.length) this.#start(id);
    else events.emit('segmentAgreed', { id, segment, roomId, room: rooms.dungeon.rooms[roomId].name, x, z });
  }

  /** A yes stands while whoever said it is up and by the sign. When somebody leaves the game, those left may all have said it. */
  #keepAgreed() {
    const { rooms, game: { contestants }, events } = this.ctx;
    const { sign } = rooms.interactables;
    if (!sign?.agreed.length) return;
    const { agreed, segment, roomId } = sign;
    sign.agreed = contestants.filter(({ id, body }) => agreed.includes(id) && body.alive && gapBetween(body, sign) <= TUNING.near).map(({ id }) => id);
    for (const id of agreed) if (!sign.agreed.includes(id)) events.emit('segmentWithdrawn', { id, segment, roomId });
    if (sign.agreed.length > 0 && sign.agreed.length === contestants.length) this.#start(sign.agreed[0]);
  }

  #start(contestantId) {
    const { rooms, game, events } = this.ctx;
    const { sign } = rooms.interactables;
    if (!sign || this.now) return;
    const { segment: id, roomId } = sign;
    const started = { segment: id, roomId, id: contestantId };
    if (id === 'liability') {
      sign.closedTo.push(contestantId);
      this.signed.push(contestantId);
      if (game.contestants.every((each) => this.signed.includes(each.id))) rooms.interactables.sign = null;
      events.emit('segmentStarted', started);
      return;
    }
    if (id === 'property') {
      rooms.interactables.sign = null;
      events.emit('segmentStarted', started);
      this.lien = 'next';
      this.#handOver();
      return;
    }
    // Said while its sign is up, its stakes are unpaid and its room is cleared: coming back begins it again from there.
    events.emit('roomGoingLive', { roomId });
    rooms.interactables.sign = null;
    this.now = { id, roomId, x: sign.x, z: sign.z, phase: 'ready', left: TUNING.ready, total: TUNING.ready, next: null, ...this.#setUp(id, roomId, { x: sign.x, z: sign.z }) };
    this.#mend();
    events.emit('segmentStarted', started);
    rooms.encore(roomId, game.contestants);
  }

  /** Medical is on the show: whoever takes part starts one, and ends one, with full Health. */
  #mend() {
    // In full for one whom healing does less for, too.
    for (const { body } of this.ctx.game.contestants) this.ctx.combat.heal(body, body.maxHp / (body.mods?.healTaken || 1));
  }

  // ---- Those that are over at once -------------------------------------------------

  #handOver() {
    const { game } = this.ctx;
    for (const contestant of game.contestants) {
      const gearId = leaningPiece(this.#rng('property', contestant.id), contestant.sheet, piecesOf(this.#floor, TUNING.property.rarity));
      if (gearId) gainGear(this.ctx, contestant, gearId, { from: 'property' });
      else grantParcel(this.ctx, contestant, TUNING.parcel, 'segment');
    }
  }

  /** The owner of what was unclaimed: riders for a room as it goes live, again if it has to be fought again. */
  #object(roomId) {
    if (this.lien === null) return;
    const { rooms, events } = this.ctx;
    const monsters = [...rooms.enemies.enemies.values()].filter((monster) => monster.alive && monster.roomId === roomId);
    const drawn = drawRiders(this.#rng('lien', roomId), monsters, TUNING.property.riders, this.ctx.game.floorNumber);
    if (drawn.length === 0) return; // A boss alone has its own terms: it waits for the room after.
    this.lien = roomId;
    for (const { monster, rider } of drawn) attachRider(monster, rider);
    events.emit('ridersAttached', { roomId, count: drawn.length });
  }

  /** What Mutual Liability makes of a hit: harder for each side of it that has signed. */
  #harder(source, target) {
    if (this.signed.length === 0) return 1;
    const { factor } = TUNING.liability;
    return (this.signed.includes(source?.id) ? factor : 1) * (this.signed.includes(target.id) ? factor : 1);
  }

  // ---- Those that are played ---------------------------------------------------------

  /** What a play is given: what it keeps, its numbers, and what it may ask of the show. */
  #stage(id, now) {
    return { ctx: this.ctx, now, tuning: TUNING[id], floor: this.#floor, rng: (...parts) => this.#rng(id, ...parts), send: (count) => this.#send(count) };
  }

  /** Somebody was hit, or used a skill. */
  #struck(id) {
    const { now } = this;
    if (now?.phase === 'on') PLAYS[now.id]?.struck?.(this.#stage(now.id, now), id);
  }

  #setUp(id, roomId, where) {
    const floor = this.#floor;
    if (id === 'wager') {
      const stakes = {};
      for (const contestant of this.ctx.game.contestants) {
        const { sheet } = contestant;
        const stake = Math.min(sheet.gold, byFloor(TUNING.wager.stake, floor));
        stakes[contestant.id] = stake;
        if (stake > 0) changeSheet(this.ctx, contestant, { ...sheet, gold: sheet.gold - stake });
      }
      return { stakes, sent: 0 };
    }
    if (id === 'marks') return { taken: 0, lit: 0, mark: null };
    if (PLAYS[id]) return PLAYS[id].setUp(this.#stage(id, { roomId, ...where }));
    return { spot: { ...this.#place(roomId), radius: TUNING.hold.radius }, held: 0, inside: false, sent: 0, waveIn: 0 };
  }

  /** One step. Runs after whatever can kill, and before the rooms are cleared. */
  update(dt) {
    if (!this.now) this.#keepAgreed();
    const { now } = this;
    if (!now) return;
    const room = this.ctx.rooms.byId(now.roomId);
    // A death or a way out has ended the encore already.
    if (!room?.encore) {
      this.#finish(false, { abandoned: true });
      return;
    }
    if (!room.barred) return; // Somebody is still outside: they are in, or brought in, within 5 seconds.
    now.left -= dt;
    this.#walkIn(dt);
    if (now.phase === 'ready') {
      // What walks in first is on its way as the clock starts.
      if (now.left <= TUNING.notice && now.sent === 0) this.#send(now.id === 'wager' ? byFloor(TUNING.wager.count, this.#floor) : byFloor(TUNING[now.id].wave, this.#floor));
      if (now.left > EPSILON) return;
      const total = now.id === 'marks' ? TUNING.marks.count * TUNING.marks.window : typeof TUNING[now.id].seconds === 'number' ? TUNING[now.id].seconds : byFloor(TUNING[now.id].seconds, this.#floor);
      Object.assign(now, { phase: 'on', left: total, total });
      if (now.id === 'marks') this.#light();
      this.ctx.events.emit('segmentOn', { segment: now.id, roomId: now.roomId });
      return;
    }
    if (PLAYS[now.id]) {
      const won = PLAYS[now.id].step(this.#stage(now.id, now), dt) ?? (now.left <= EPSILON ? false : null);
      if (won !== null) this.#finish(won);
      return;
    }
    if (now.id === 'wager') this.#wager();
    else if (now.id === 'hold') this.#hold(dt);
    else this.#marks(dt);
  }

  #monstersLeft() {
    const { enemies, pendingSpawns } = this.ctx.rooms.enemies;
    return this.now.next !== null || pendingSpawns.some(({ opts }) => opts.roomId === this.now.roomId)
      || [...enemies.values()].some((monster) => monster.alive && monster.roomId === this.now.roomId);
  }

  /** Light the spots where so many monsters walk in a moment from now: posts of the room, far from everybody. */
  #send(count) {
    const { now } = this;
    const { rooms, game } = this.ctx;
    const rng = this.#rng('cast', now.sent);
    const cast = castOf(this.#floor, rooms.dungeon.rooms);
    const near = (post) => Math.min(...game.contestants.filter(({ body }) => body.alive).map(({ body }) => gapBetween(body, post)));
    const posts = rng.shuffle([...rooms.enemies.plans.get(now.roomId).spawnSlots]).sort((a, b) => near(b) - near(a));
    const spots = Array.from({ length: count }, (_, i) => ({ x: posts[i % posts.length].x, z: posts[i % posts.length].z, kind: rng.pick(cast) }));
    now.sent += count;
    now.next = { in: TUNING.notice, spots };
  }

  #walkIn(dt) {
    const { next } = this.now;
    if (!next) return;
    next.in -= dt;
    if (next.in > EPSILON) return;
    this.ctx.rooms.enemies.walkIn(this.now.roomId, next.spots, this.#rng('walk', this.now.sent));
    this.now.next = null;
  }

  #wager() {
    if (!this.#monstersLeft()) this.#finish(true);
    else if (this.now.left <= EPSILON) this.#finish(false);
  }

  #hold(dt) {
    const { now } = this;
    const { need, wave, every, most } = TUNING.hold;
    now.inside = this.ctx.game.contestants.some(({ body }) => body.alive && gapBetween(body, now.spot) <= now.spot.radius);
    if (now.inside) now.held = Math.min(need, now.held + dt);
    if (now.held >= need - EPSILON) {
      this.#finish(true);
      return;
    }
    if (now.left <= EPSILON) {
      this.#finish(false);
      return;
    }
    now.waveIn += dt;
    if (now.waveIn < every || now.sent >= byFloor(most, this.#floor) || now.next) return;
    now.waveIn = 0;
    this.#send(byFloor(wave, this.#floor));
  }

  /** Light the next mark: on open floor, a short run from the one before, that can be walked to. */
  #light() {
    const { now } = this;
    const { rooms, collision, game } = this.ctx;
    const { window: total, radius, apart: [least, most] } = TUNING.marks;
    const { x, z, width, depth } = rooms.dungeon.rooms[now.roomId];
    const rng = this.#rng('mark', now.lit);
    const from = now.mark ?? game.contestants.find(({ body }) => body.alive)?.body ?? now;
    const { navGrid } = rooms.enemies;
    const spots = Array.from({ length: 60 }, () => ({ x: rng.float(x, x + width), z: rng.float(z, z + depth) }))
      .filter((spot) => rooms.roomAt(spot)?.id === now.roomId && !navGrid.isHazardAt(spot.x, spot.z) && collision.isFree(spot.x, spot.z, 0.7, { as: 'contestant' }));
    const isNear = (spot) => gapBetween(spot, from) >= least && gapBetween(spot, from) <= most;
    const spot = spots.find((each) => isNear(each) && navGrid.lineOfSight(from, each, { allowHazards: true }))
      ?? spots.find((each) => gapBetween(each, from) >= least / 2 && navGrid.lineOfSight(from, each, { allowHazards: true }))
      ?? { x: now.x, z: now.z };
    now.lit += 1;
    now.mark = { x: spot.x, z: spot.z, radius, left: total, total };
  }

  #marks(dt) {
    const { now } = this;
    const { count, misses, blast } = TUNING.marks;
    const { mark } = now;
    mark.left -= dt;
    const by = this.ctx.game.contestants.find(({ body }) => body.alive && gapBetween(body, mark) <= mark.radius);
    if (!by && mark.left > EPSILON) return;
    if (by) {
      now.taken += 1;
      this.ctx.events.emit('markHit', { id: by.id, x: mark.x, z: mark.z, taken: now.taken });
      this.ctx.fields.spawnZone({
        source: { id: 'segment', side: 'monster' }, x: mark.x, z: mark.z,
        record: {
          id: 'mark', name: SEGMENTS.marks.name, hits: 'foes', heavy: false, hitPause: 0, shake: 0.2,
          shape: { kind: 'circle', range: 0, radius: blast.radius, delay: blast.delay },
          effects: [{ kind: 'damage', type: 'fire', amount: byFloor(blast.damage, this.#floor), flat: true }],
        },
      });
    } else this.ctx.events.emit('markMissed', { x: mark.x, z: mark.z });
    if (now.lit >= count) this.#finish(now.taken >= count - misses);
    else this.#light();
  }

  /** The end of one, however it came: what is owed is paid, and the room is as it was. One that was `abandoned` pays nothing. */
  #finish(won, { abandoned = false } = {}) {
    const { now } = this;
    const { id, roomId, x, z, taken = 0 } = now;
    const { rooms, game, events } = this.ctx;
    const floor = this.#floor;
    const gold = abandoned ? 0 : {
      wager: won ? byFloor(TUNING.wager.stake, floor) * TUNING.wager.back : 0,
      marks: taken * byFloor(TUNING.marks.each, floor),
      hold: won ? byFloor(TUNING.hold.gold, floor) : 0,
    }[id] ?? PLAYS[id].gold(now, TUNING[id], floor);
    const parcel = won && id !== 'wager';
    if (!abandoned) this.#mend();
    this.now = null;
    if (rooms.byId(roomId)?.encore) rooms.endEncore(roomId);
    for (const contestant of game.contestants) {
      if (gold > 0) {
        const coins = Math.min(5, gold);
        const each = Math.floor(gold / coins);
        this.pickups.spawnCoins(x, z, coins - 1, { value: each, ownerId: contestant.id });
        this.pickups.spawnCoins(x, z, 1, { value: gold - each * (coins - 1), ownerId: contestant.id });
      }
      if (parcel) grantParcel(this.ctx, contestant, TUNING.parcel, 'segment');
    }
    events.emit('segmentOver', { segment: id, roomId, won, gold, parcel });
  }

  snapshot() {
    const { cleared, offered, signed, lien } = this;
    return structuredClone({ cleared, offered, signed, lien });
  }
}
