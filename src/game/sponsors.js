// Sponsors: who courts a contestant, what pleases them, and what they send for it.
// Contracts and favor are on the sheet, so a death and a new floor keep them. What has
// been seen in this floor's rooms, and what is in the air, is this system's own.
// `docs/superpowers/specs/2026-12-23-audience-and-sponsors-design.md` has the why.

import { RNG, deriveSeed } from '../core/rng.js';
import { changeSheet } from './contestants.js';
import { ITEMS, PERKS } from './content/index.js';
import { SPONSORS } from './content/live/sponsors.js';
import { applyEffects } from './effects.js';
import { addItem, countOf } from './pack.js';
import { MAX_PARCELS, grantParcel, unpackAll } from './parcels.js';
import { shelfOf } from './sponsorShelf.js';

/** The subscribers that open each place for a sponsor. */
export const SLOTS_AT = Object.freeze([150, 500, 1500]);
const OFFERS = 3;
/** Of one sponsor, in one room, for interest and for favor alike. */
const LIKES_PER_ROOM = 5;
const VIEWERS_PER_FAVOR = 1000;
const FAVOR = Object.freeze({ least: 0.5, most: 3, first: 3, next: 6 });
const SPONSOR_TIERS = Object.freeze(['priority', 'express', 'certified']);
const LIKED = Object.freeze({ hurt: 0.15, desperate: 0.5, healed: 0.05, bigHit: 1 / 3, crowd: 2, goldEach: 50 });

const DROP = Object.freeze({ health: 0.3, viewers: 1500, seconds: 0.9, settle: 0.25, reach: 1.1, blast: 3.2, push: 7 });
/** What a crate does where it lands, besides pushing. It hurts nobody. */
const LANDING = Object.freeze({
  id: 'live_drop', hits: 'foes', effects: Object.freeze([{ kind: 'interrupt' }, { kind: 'slow', seconds: 1.5 }]),
});

/** How many sponsors a following can have: 0 to 3. */
export function sponsorSlots(subscribers) {
  return SLOTS_AT.filter((at) => subscribers >= at).length;
}

/** How many a contestant may sign: what its following is good for, and what a perk adds. */
export const slotsOf = ({ subscribers, subscriberPerks }) => sponsorSlots(subscribers)
  + subscriberPerks.reduce((sum, id) => sum + (PERKS[id]?.moreSponsors ?? 0), 0);

/** The favor a sponsor's next delivery takes. */
export function favorNeeded({ deliveries }) {
  return deliveries === 0 ? FAVOR.first : FAVOR.next;
}

/** The favor in one thing a sponsor likes, in front of this many. Its own `worth` multiplies it. */
export function favorFor(viewers) {
  return Math.min(FAVOR.most, Math.max(FAVOR.least, viewers / VIEWERS_PER_FAVOR));
}

/** Deliveries take turns: something off the shelf, then a Sponsor Parcel, each better up to Certified. */
export function deliveryTier(deliveries) {
  if (deliveries % 2 === 0) return 'standard';
  return SPONSOR_TIERS[Math.min((deliveries - 1) / 2, SPONSOR_TIERS.length - 1)];
}

/** The sheet with offers on it if a place is free and there are none, or null when nothing changes. */
export function withOffers(sheet, { runSeed, contestantId }) {
  if (sheet.offers.length || sheet.sponsors.length >= slotsOf(sheet)) return null;
  const gone = [...sheet.sponsors.map(({ id }) => id), ...sheet.dropped];
  const rng = new RNG(deriveSeed(runSeed, 'offers', contestantId, sheet.offersDrawn));
  const left = rng.shuffle(Object.keys(SPONSORS).filter((id) => !gone.includes(id)));
  if (left.length === 0) return null;
  const interest = (id) => (sheet.interest[id] ?? 0) * SPONSORS[id].worth;
  const keenest = left.reduce((best, id) => (interest(id) > interest(best) ? id : best));
  const offers = [keenest, ...left.filter((id) => id !== keenest)].slice(0, OFFERS)
    .map((id) => ({ id, liked: id === keenest && interest(id) > 0 }));
  return { ...sheet, offers, offersDrawn: sheet.offersDrawn + 1 };
}

/** Hand out a gift from the shelf: { sheet, contents }. */
function withGift(sheet, sponsorId, { runSeed, contestantId }) {
  const rng = new RNG(deriveSeed(runSeed, 'gift', contestantId, sponsorId));
  return unpackAll(sheet, shelfOf(rng, sponsorId));
}

/** { sheet, gift }, or { reason }. */
export function signSponsor(sheet, sponsorId, seeds) {
  if (typeof sponsorId !== 'string' || !Object.hasOwn(SPONSORS, sponsorId)) return { reason: 'no_such' };
  if (!sheet.offers.some(({ id }) => id === sponsorId)) return { reason: 'none' };
  if (sheet.sponsors.length >= slotsOf(sheet)) return { reason: 'no_slot' };
  const signed = {
    ...sheet, offers: [], sponsors: [...sheet.sponsors, { id: sponsorId, favor: 0, deliveries: 0 }],
  };
  const { sheet: given, contents } = withGift(signed, sponsorId, seeds);
  return { sheet: withOffers(given, seeds) ?? given, gift: contents };
}

/** { sheet }, or { reason }. A sponsor let go never comes back, and three others call. */
export function dropSponsor(sheet, sponsorId, seeds) {
  if (typeof sponsorId !== 'string' || !Object.hasOwn(SPONSORS, sponsorId)) return { reason: 'no_such' };
  if (!sheet.sponsors.some(({ id }) => id === sponsorId)) return { reason: 'none' };
  const next = {
    ...sheet, sponsors: sheet.sponsors.filter(({ id }) => id !== sponsorId), dropped: [...sheet.dropped, sponsorId],
  };
  return { sheet: withOffers(next, seeds) ?? next };
}

/** What a sponsor would throw to someone with these stats: { kind: 'item', itemId, count }, or null. */
export function liveDropOf(sponsorId, stats) {
  const { drops, dropCount = 1 } = SPONSORS[sponsorId];
  const itemId = drops.find((id) => {
    const { live, needs } = ITEMS[id];
    return live && (!needs || stats[needs.stat] >= needs.min);
  });
  return itemId ? { kind: 'item', itemId, count: dropCount } : null;
}

export class SponsorSystem {
  constructor({ ctx, audience }) {
    Object.assign(this, { ctx, audience });
    this.nextDropId = 1;
    this.#forgetFloor();
    const { events } = ctx;
    events.on('floorChanged', () => this.#forgetFloor());
    // The next chamber's room has the same number, and may be liked as often again.
    events.on('chamberChanged', () => { this.seen = {}; this.drops = []; });
    events.on('hit', (hit) => this.#onHit(hit));
    events.on('kill', (kill) => this.#onKill(kill));
    events.on('combo', (combo) => this.#onCombo(combo));
    events.on('evaded', ({ id }) => this.#like(this.#byId(id), 'dodge'));
    events.on('contestantHit', (hit) => this.#onHurt(hit));
    events.on('heal', (heal) => this.#onHeal(heal));
    events.on('contestantDied', ({ id }) => this.#giveBackBelt(this.#byId(id)));
    events.on('roomWon', (won) => this.#onWon(won));
    events.on('subscribersGained', ({ id }) => this.#court(this.#byId(id)));
    events.on('contestantLeft', ({ id }) => this.#forgetContestant(id));
  }

  #forgetFloor() {
    this.seen = {}; // "contestant room sponsor" -> how often it has been pleased there
    this.thrown = []; // "contestant sponsor" for each live drop of this floor
    this.dropRooms = []; // "contestant room" for each room one has fallen in
    this.drops = []; // { id, contestantId, sponsorId, entry, x, z, left }: `left` is the fall, and below 0 how long it has lain
    this.lent = {}; // contestant id -> { slot, was, itemId }: a belt a drop has taken over
  }

  /** What was thrown to one who has left goes with them: nobody else can pick it up. */
  #forgetContestant(id) {
    this.drops = this.drops.filter(({ contestantId }) => contestantId !== id);
    delete this.lent[id];
  }

  #byId(id) {
    return this.ctx.game.contestants.find((contestant) => contestant.id === id) ?? null;
  }

  #seeds({ id }) {
    return { runSeed: this.ctx.game.runSeed, contestantId: id };
  }

  /** A contestant did something of this kind in a live room: every sponsor that likes it takes note. */
  #like(contestant, like, times = 1, room = contestant && this.audience.liveRoomOf(contestant)) {
    if (!contestant || !room) return;
    for (const { id, like: wanted, worth } of Object.values(SPONSORS)) {
      if (wanted !== like || contestant.sheet.dropped.includes(id)) continue;
      const key = `${contestant.id} ${room.id} ${id}`;
      const counted = Math.min(times, LIKES_PER_ROOM - (this.seen[key] ?? 0));
      if (counted <= 0) continue;
      this.seen[key] = (this.seen[key] ?? 0) + counted;
      const { sheet, audience } = contestant;
      const favor = counted * worth * favorFor(audience.viewers) * contestant.derived.favorMult;
      changeSheet(this.ctx, contestant, {
        ...sheet,
        interest: { ...sheet.interest, [id]: (sheet.interest[id] ?? 0) + counted },
        sponsors: sheet.sponsors.map((entry) => (entry.id === id ? { ...entry, favor: entry.favor + favor } : entry)),
      });
      if (sheet.sponsors.some((entry) => entry.id === id)) {
        this.ctx.events.emit('sponsorPleased', { id: contestant.id, sponsorId: id, favor });
      }
    }
  }

  /** Told before a kill clears the monster's ailments. A tick of one of them pleases nobody as a hit. */
  #onHit({ sourceId, targetId, damage, killed, dot }) {
    const contestant = this.#byId(sourceId);
    const monster = contestant && this.ctx.combat.byId(targetId);
    if (!monster?.isEnemy || monster.unpaid) return;
    if (!dot && damage >= monster.maxHp * LIKED.bigHit) this.#like(contestant, 'big_hit');
    if (killed && Object.keys(monster.statuses).length) this.#like(contestant, 'chemistry');
  }

  #onKill({ sourceId, targetId, overkill, unpaid }) {
    const contestant = this.#byId(sourceId);
    const room = contestant && this.audience.liveRoomOf(contestant);
    if (!room || unpaid) return;
    if (overkill) this.#like(contestant, 'overkill');
    if (contestant.body.hp < contestant.body.maxHp * LIKED.desperate) this.#like(contestant, 'desperate');
    const others = [...this.ctx.rooms.enemies.enemies.values()]
      .filter((monster) => monster.alive && monster.roomId === room.id && monster.id !== targetId);
    if (others.length >= LIKED.crowd) this.#like(contestant, 'crowd');
  }

  #onCombo({ sourceId }) {
    this.#like(this.#byId(sourceId), 'chemistry');
  }

  /** Healing in a fight, by any means. One that goes on for a while counts as it starts, if there is something to heal. */
  #onHeal({ targetId, amount }) {
    const contestant = this.#byId(targetId);
    if (!contestant || amount < contestant.body.maxHp * LIKED.healed) return;
    const { hp, maxHp, regen } = contestant.body;
    if (hp < maxHp || !regen) this.#like(contestant, 'desperate');
  }

  #onHurt({ id, damage, dot, killed }) {
    const contestant = this.#byId(id);
    if (!dot && !killed && damage >= contestant.body.maxHp * LIKED.hurt) this.#like(contestant, 'survive');
  }

  #onWon({ id, roomId }) {
    const contestant = this.#byId(id);
    this.#like(contestant, 'carry_gold', Math.floor(contestant.sheet.gold / LIKED.goldEach), { id: roomId });
    this.#giveBackBelt(contestant);
    for (const { id: sponsorId } of contestant.sheet.sponsors) this.#deliver(contestant, sponsorId);
  }

  /** Send all the favor has earned, as sealed Parcels. With no room for one, the favor waits. */
  #deliver(contestant, sponsorId) {
    for (;;) {
      const entry = contestant.sheet.sponsors.find(({ id }) => id === sponsorId);
      const needed = favorNeeded(entry);
      if (entry.favor < needed || contestant.sheet.parcels.length >= MAX_PARCELS) return;
      const tier = deliveryTier(entry.deliveries);
      const sent = { ...entry, favor: entry.favor - needed, deliveries: entry.deliveries + 1 };
      changeSheet(this.ctx, contestant, {
        ...contestant.sheet, sponsors: contestant.sheet.sponsors.map((each) => (each.id === sponsorId ? sent : each)),
      });
      const parcelId = grantParcel(this.ctx, contestant, tier, sponsorId);
      this.ctx.events.emit('sponsorDelivery', { id: contestant.id, sponsorId, parcelId, tier });
    }
  }

  #court(contestant) {
    if (this.ctx.game.season) return; // Its sponsors are behind its doors, and there is no mail.
    const sheet = withOffers(contestant.sheet, this.#seeds(contestant));
    if (!sheet) return;
    changeSheet(this.ctx, contestant, sheet);
    this.ctx.events.emit('sponsorOffer', { id: contestant.id, offers: sheet.offers });
  }

  /** One step: who needs something thrown, what is still falling, and who is standing at it. */
  update(dt) {
    for (const contestant of this.ctx.game.contestants) {
      this.#throwTo(contestant);
      const lent = this.lent[contestant.id];
      if (lent && countOf(contestant.sheet.items, lent.itemId) === 0) this.#giveBackBelt(contestant);
    }
    for (const drop of [...this.drops]) {
      const falling = drop.left > 0;
      drop.left = Math.max(-DROP.settle, drop.left - dt);
      if (falling && drop.left <= 0) this.#land(drop);
      if (drop.left <= -DROP.settle) this.#take(drop);
    }
  }

  #throwTo(contestant) {
    const { id, body, sheet, derived, audience } = contestant;
    if (!body.alive || body.hp >= body.maxHp * DROP.health || audience.viewers < DROP.viewers) return;
    const room = sheet.sponsors.length ? this.audience.liveRoomOf(contestant) : null;
    if (!room || this.dropRooms.includes(`${id} ${room.id}`)) return;
    const [best] = sheet.sponsors
      .map((entry) => ({ ...entry, entry: liveDropOf(entry.id, derived.stats) }))
      .filter((each) => each.entry && !this.thrown.includes(`${id} ${each.id}`))
      .sort((a, b) => b.favor - a.favor);
    if (!best) return;
    this.dropRooms.push(`${id} ${room.id}`);
    this.thrown.push(`${id} ${best.id}`);
    const drop = {
      id: `drop${this.nextDropId}`, contestantId: id, sponsorId: best.id, entry: best.entry, x: body.x, z: body.z, left: DROP.seconds,
    };
    this.nextDropId += 1;
    this.drops.push(drop);
    this.ctx.events.emit('liveDrop', {
      id, sponsorId: best.id, dropId: drop.id, entry: drop.entry, x: drop.x, z: drop.z, seconds: DROP.seconds,
    });
  }

  /** It comes down hard enough to give the contestant some air. */
  #land({ id: dropId, contestantId, sponsorId, x, z }) {
    const { body } = this.#byId(contestantId);
    for (const monster of this.ctx.rooms.enemies.enemies.values()) {
      const gap = Math.hypot(monster.x - x, monster.z - z);
      if (!monster.alive || monster.held || gap > DROP.blast) continue;
      applyEffects(this.ctx, { source: body, target: monster, record: LANDING, from: { x, z } });
      if (monster.boss || gap < 1e-6) continue;
      monster.vx += ((monster.x - x) / gap) * DROP.push;
      monster.vz += ((monster.z - z) / gap) * DROP.push;
    }
    this.ctx.events.emit('liveDropLanded', { id: contestantId, dropId, sponsorId, x, z });
  }

  /** The contestant it was thrown to picks it up by standing at it, ready on the belt if a fight is on. */
  #take(drop) {
    const contestant = this.#byId(drop.contestantId);
    const { id, body } = contestant;
    if (!body.alive || Math.hypot(body.x - drop.x, body.z - drop.z) > DROP.reach) return;
    const { itemId, count } = drop.entry;
    this.drops = this.drops.filter((each) => each !== drop);
    let { sheet } = contestant;
    for (let i = 0; i < count; i += 1) sheet = addItem(sheet, itemId).sheet;
    const slot = ITEMS[itemId].use;
    if (this.audience.liveRoomOf(contestant) && sheet.belt[slot] !== itemId) {
      this.lent[id] = { slot, was: sheet.belt[slot], itemId };
      sheet = { ...sheet, belt: { ...sheet.belt, [slot]: itemId } };
    }
    changeSheet(this.ctx, contestant, sheet);
    this.ctx.events.emit('liveDropTaken', { id, dropId: drop.id, sponsorId: drop.sponsorId, entry: drop.entry });
  }

  /** The belt as it was before a drop took a place on it, unless that place has been changed since. */
  #giveBackBelt({ id, sheet }) {
    const lent = this.lent[id];
    if (!lent) return;
    delete this.lent[id];
    if (sheet.belt[lent.slot] !== lent.itemId) return;
    changeSheet(this.ctx, this.#byId(id), { ...sheet, belt: { ...sheet.belt, [lent.slot]: lent.was } });
  }

  snapshot() {
    const { nextDropId, seen, thrown, dropRooms, drops, lent } = this;
    return structuredClone({ nextDropId, seen, thrown, dropRooms, drops, lent });
  }
}
