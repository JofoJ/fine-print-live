import test from 'node:test';
import assert from 'node:assert/strict';
import { changeSheet } from '../../src/game/contestants.js';
import { GEAR, ITEMS } from '../../src/game/content/index.js';
import { SPONSORS } from '../../src/game/content/live/sponsors.js';
import { newSheet } from '../../src/game/sheet.js';
import { createSim } from '../../src/game/sim.js';
import {
  deliveryTier, dropSponsor, favorFor, favorNeeded, liveDropOf, signSponsor, sponsorSlots, withOffers,
} from '../../src/game/sponsors.js';
import { hashSim } from '../../src/game/stateHash.js';
import { enterRoom, local, monstersIn, settle, standAtStation, stepFor } from './helpers.mjs';

const IDS = Object.keys(SPONSORS);
const seeds = { runSeed: 'court', contestantId: 'c1' };
const officeSim = (seed = 'sponsors') => createSim({ seed, map: 'office' });
const roomNamed = (sim, name) => sim.floor.dungeon.rooms.find((room) => room.name === name).id;
const listen = (sim, type) => {
  const heard = [];
  sim.game.events.on(type, (payload) => heard.push(payload));
  return heard;
};
const edit = (sim, changes) => {
  const me = local(sim);
  changeSheet(me.body.ctx, me, { ...me.sheet, ...changes });
};
const signed = (...ids) => ids.map((id) => ({ id, favor: 0, deliveries: 0 }));
/** In a live room that cannot hurt the contestant, backed by these sponsors, in front of this many. */
function inRoom({ sponsors = [], viewers = 1000, name = 'Open Plan', gold = 0 } = {}) {
  const sim = officeSim();
  const me = local(sim);
  const roomId = roomNamed(sim, name);
  enterRoom(sim, roomId);
  me.body.hurtInvuln = 1e6;
  edit(sim, { sponsors: signed(...sponsors), gold });
  me.audience.viewers = viewers;
  return { sim, me, roomId, monsters: monstersIn(sim, roomId) };
}
const strike = (sim, target, amount) => sim.combat.hurt(target, {
  amount, type: 'blunt', source: local(sim).body, x: target.x, z: target.z, bypassGuard: true, flat: true,
});
const interest = (sim) => local(sim).sheet.interest;

test('eight sponsors, each complete, with words that fit and gifts that exist', () => {
  assert.equal(IDS.length, 8);
  assert.equal(new Set(Object.values(SPONSORS).map(({ like }) => like)).size, 8);
  const strong = { brawn: 9, reflex: 9, grit: 9, smarts: 9, charm: 9 };
  const weak = { brawn: 3, reflex: 3, grit: 3, smarts: 3, charm: 3 };
  for (const [id, sponsor] of Object.entries(SPONSORS)) {
    assert.equal(sponsor.id, id);
    assert.ok(sponsor.name.length <= 26, sponsor.name);
    for (const gift of sponsor.shelf) {
      for (const { kind, itemId, gearId, amount } of gift) {
        if (kind === 'item') assert.ok(ITEMS[itemId].live, itemId);
        else if (kind === 'gear') assert.ok(GEAR[gearId].live, gearId);
        else assert.ok(amount > 0);
      }
    }
    for (const stats of [strong, weak]) {
      const { itemId } = liveDropOf(id, stats);
      assert.match(ITEMS[itemId].use, /^(restorative|gadget)$/);
      const { needs } = ITEMS[itemId];
      assert.ok(!needs || stats[needs.stat] >= needs.min, `${id} throws something of use to anyone`);
    }
  }
});

test('places open at 150, 500 and 1,500', () => {
  assert.deepEqual([0, 149, 150, 499, 500, 1500, 9000].map(sponsorSlots), [0, 0, 1, 1, 2, 3, 3]);
});

test('three offers: the one most interested, and two by the seed', () => {
  const sheet = { ...newSheet(), subscribers: 150, interest: { vex: 4, murn: 2 } };
  assert.equal(withOffers({ ...sheet, subscribers: 149 }, seeds), null);
  const { offers } = withOffers(sheet, seeds);
  assert.equal(offers.length, 3);
  assert.deepEqual(offers[0], { id: 'vex', liked: true });
  assert.deepEqual(offers.slice(1).map(({ liked }) => liked), [false, false]);
  assert.equal(new Set(offers.map(({ id }) => id)).size, 3);
  assert.deepEqual(withOffers(sheet, seeds).offers, offers, 'the same run offers the same');
  const met = new Set(Array.from({ length: 30 }, (_, n) => withOffers(sheet, { ...seeds, runSeed: `r${n}` }).offers)
    .flat().map(({ id }) => id));
  assert.equal(met.size, 8, 'and other runs meet them all');
  assert.equal(withOffers({ ...sheet, offers }, seeds), null, 'three at a time');
  const often = { ...sheet, interest: { ossuary: 5, vex: 4 } };
  assert.equal(withOffers(often, seeds).offers[0].id, 'vex', 'what is done less often counts for more');
  assert.ok(withOffers({ ...sheet, interest: {} }, seeds).offers.every(({ liked }) => !liked), 'nobody has seen anything');
});

test('signing gives a gift at once, and dropping one closes the door on it for good', () => {
  let sheet = withOffers({ ...newSheet(), subscribers: 500, interest: { murn: 1 } }, seeds);
  assert.equal(signSponsor(sheet, IDS.find((id) => !sheet.offers.some((offer) => offer.id === id)), seeds).reason, 'none');
  for (const id of ['nobody', null, {}, '__proto__']) assert.equal(signSponsor(sheet, id, seeds).reason, 'no_such');
  const done = signSponsor(sheet, 'murn', seeds);
  assert.ok(done.gift.length > 0);
  assert.deepEqual(done.sheet.sponsors, signed('murn'));
  assert.equal(done.sheet.offers.length, 3, 'a second place is free');
  assert.ok(!done.sheet.offers.some(({ id }) => id === 'murn'));
  sheet = signSponsor(done.sheet, done.sheet.offers[0].id, seeds).sheet;
  assert.deepEqual([sheet.sponsors.length, sheet.offers], [2, []]);
  assert.equal(dropSponsor(sheet, 'nobody', seeds).reason, 'no_such');
  sheet = dropSponsor(sheet, 'murn', seeds).sheet;
  assert.equal(dropSponsor(sheet, 'murn', seeds).reason, 'none');
  assert.deepEqual([sheet.sponsors.length, sheet.dropped, sheet.offers.length], [1, ['murn'], 3]);
  for (let n = 0; n < 40; n += 1) {
    const again = withOffers({ ...sheet, offers: [], offersDrawn: n }, seeds);
    assert.ok(!again.offers.some(({ id }) => id === 'murn' || id === sheet.sponsors[0].id));
  }
});

test('contracts are signed and ended at a mail slot', () => {
  const sim = officeSim();
  const me = local(sim);
  const heard = Object.fromEntries(['commandRejected', 'sponsorSigned', 'sponsorDropped', 'sponsorOffer'].map((type) => [type, listen(sim, type)]));
  edit(sim, withOffers({ ...me.sheet, subscribers: 150 }, seeds));
  const { id } = me.sheet.offers[0];
  const ask = (type, sponsorId) => {
    me.intent.command = { type, sponsorId };
    sim.game.step();
  };
  standAtStation(sim, 'mail', 3);
  ask('signSponsor', id);
  assert.equal(heard.commandRejected.at(-1).reason, 'away');
  standAtStation(sim, 'mail');
  ask('signSponsor', id);
  assert.equal(heard.sponsorSigned[0].sponsorId, id);
  assert.deepEqual([me.sheet.sponsors, heard.sponsorOffer], [signed(id), []]);
  ask('dropSponsor', id);
  assert.deepEqual(heard.sponsorDropped, [{ id: 'c1', sponsorId: id }]);
  assert.deepEqual(heard.sponsorOffer[0].offers, me.sheet.offers);
});

test('a room that pays past 150 brings the first three contracts', () => {
  const { sim, me, monsters } = inRoom({ name: 'Cubicle Farm, Row A' });
  edit(sim, { subscribers: 149 });
  const offered = listen(sim, 'sponsorOffer');
  for (const monster of monsters) strike(sim, monster, monster.hp);
  assert.equal(offered.length, 0);
  settle(sim);
  assert.deepEqual(offered, [{ id: 'c1', offers: me.sheet.offers }]);
});

test('each sponsor counts the one thing it likes', () => {
  const cases = {
    ossuary: ({ sim, monsters }) => strike(sim, monsters[0], monsters[0].hp * 2),
    brazen_choir: ({ sim, monsters }) => strike(sim, monsters[0], monsters[0].maxHp * 0.4),
    unit_7: ({ sim, monsters }) => strike(sim, monsters[0], monsters[0].hp),
    vex: ({ sim }) => sim.game.events.emit('evaded', { id: 'c1', sourceId: null, x: 0, z: 0 }),
    duchess: ({ sim, monsters }) => {
      sim.combat.applyStatus(monsters[0], 'soaked', 5, { source: local(sim).body });
      strike(sim, monsters[0], monsters[0].hp);
    },
    kindly_void: ({ sim, me }) => {
      me.body.hurtInvuln = 0;
      sim.combat.hurt(me.body, { amount: me.body.maxHp * 0.3, type: 'blunt', x: me.body.x + 1, z: me.body.z });
    },
    grubb: ({ sim, me, monsters }) => {
      me.body.hp = me.body.maxHp * 0.4;
      strike(sim, monsters[0], monsters[0].hp);
    },
  };
  for (const [id, does] of Object.entries(cases)) {
    const room = inRoom();
    assert.deepEqual(interest(room.sim), {});
    does(room);
    assert.equal(interest(room.sim)[id], 1, id);
  }
  const healed = inRoom();
  healed.sim.combat.heal(healed.me.body, 20, 4);
  assert.equal(interest(healed.sim).grubb, undefined, 'nothing to heal');
  healed.me.body.regen = null;
  healed.me.body.hp -= 20;
  healed.sim.combat.heal(healed.me.body, 1);
  assert.equal(interest(healed.sim).grubb, undefined, 'too little to see');
  healed.sim.combat.heal(healed.me.body, 10);
  assert.equal(interest(healed.sim).grubb, 1);
  for (const [gold, count] of [[49, undefined], [50, 1], [160, 3], [900, 5]]) {
    const { sim, monsters } = inRoom({ name: 'Cubicle Farm, Row A', gold });
    for (const monster of monsters) strike(sim, monster, monster.hp);
    settle(sim);
    assert.equal(interest(sim).murn, count, `${gold} gold`);
  }
});

test('nothing pleases a sponsor outside a live room, and in one it counts five times', () => {
  const sim = officeSim();
  for (let i = 0; i < 9; i += 1) sim.game.events.emit('evaded', { id: 'c1' });
  assert.deepEqual(interest(sim), {});
  const room = inRoom({ sponsors: ['vex'] });
  for (let i = 0; i < 9; i += 1) room.sim.game.events.emit('evaded', { id: 'c1' });
  assert.equal(interest(room.sim).vex, 5);
  assert.equal(room.me.sheet.sponsors[0].favor, 7.5, 'one a thousand watching, by what the like is worth');
});

test('favor is by the thousand watching, and 3 then 6 brings a delivery', () => {
  assert.deepEqual([0, 200, 1000, 2500, 90_000].map(favorFor), [0.5, 0.5, 1, 2.5, 3]);
  assert.deepEqual([0, 1, 7].map((deliveries) => favorNeeded({ deliveries })), [3, 6, 6]);
  assert.deepEqual([0, 1, 2, 3, 4, 5, 6, 7].map(deliveryTier), [
    'standard', 'priority', 'standard', 'express', 'standard', 'certified', 'standard', 'certified',
  ]);
});

test('deliveries come when the room is won, sealed, and what is left over is kept', () => {
  const { sim, me, monsters } = inRoom({ sponsors: ['vex'], name: 'Cubicle Farm, Row A' });
  edit(sim, { sponsors: [{ id: 'vex', favor: 10, deliveries: 0 }] });
  const sent = listen(sim, 'sponsorDelivery');
  stepFor(sim, 0.5);
  assert.deepEqual(sent, [], 'not in the fight');
  for (const monster of monsters) strike(sim, monster, monster.hp);
  settle(sim);
  assert.deepEqual(sent, [
    { id: 'c1', sponsorId: 'vex', parcelId: 'p1', tier: 'standard' }, { id: 'c1', sponsorId: 'vex', parcelId: 'p2', tier: 'priority' },
  ]);
  assert.deepEqual(me.sheet.parcels.map(({ from }) => from), ['vex', 'vex']);
  assert.deepEqual(me.sheet.sponsors, [{ id: 'vex', favor: 1, deliveries: 2 }]);
});

// ---- The live drop -----------------------------------------------------------

const inTrouble = (options) => {
  const room = inRoom({ sponsors: ['grubb', 'vex'], viewers: 5000, ...options });
  room.me.body.hp = room.me.body.maxHp * 0.25;
  return room;
};

test('in trouble with enough watching, the sponsor with the most favor throws something, once a room', () => {
  const { sim, me } = inTrouble();
  edit(sim, { sponsors: [{ id: 'grubb', favor: 1, deliveries: 0 }, { id: 'vex', favor: 2, deliveries: 0 }] });
  const thrown = listen(sim, 'liveDrop');
  const taken = listen(sim, 'liveDropTaken');
  sim.game.step();
  assert.equal(thrown.length, 1);
  assert.deepEqual([thrown[0].sponsorId, thrown[0].entry], ['vex', { kind: 'item', itemId: 'force_field', count: 1 }]);
  stepFor(sim, 0.5);
  assert.equal(taken.length, 0, 'still falling');
  stepFor(sim, 0.7);
  assert.equal(taken.length, 1);
  assert.equal(me.sheet.items.force_field, 1);
  assert.equal(me.sheet.belt.gadget, 'force_field', 'one key away');
  stepFor(sim, 1);
  assert.equal(thrown.length, 1);
});

test('the belt goes back once it is used, or the room is over', () => {
  for (const ending of ['used', 'won', 'died']) {
    const { sim, me, monsters } = inTrouble({ name: 'Cubicle Farm, Row A' });
    const was = me.sheet.belt.restorative;
    stepFor(sim, 1.3);
    assert.equal(me.sheet.belt.restorative, 'healing_potion');
    if (ending === 'used') edit(sim, { items: {} });
    if (ending === 'won') for (const monster of monsters) strike(sim, monster, monster.hp);
    if (ending === 'died') {
      me.body.hurtInvuln = 0;
      sim.combat.hurt(me.body, { amount: 9999, type: 'blunt', x: 0, z: 0 });
    }
    settle(sim);
    assert.equal(me.sheet.belt.restorative, was, ending);
  }
});

test('no drop for a small crowd, at good Health, out of a fight, or from the same sponsor twice', () => {
  const quiet = (change) => {
    const { sim, me } = inTrouble({ sponsors: ['grubb'] });
    const thrown = listen(sim, 'liveDrop');
    change({ sim, me });
    sim.game.step();
    return thrown.length;
  };
  assert.equal(quiet(() => {}), 1);
  assert.equal(quiet(({ me }) => { me.audience.viewers = 900; }), 0);
  assert.equal(quiet(({ me }) => { me.body.hp = me.body.maxHp * 0.5; }), 0);
  assert.equal(quiet(({ sim }) => edit(sim, { sponsors: [] })), 0);
  assert.equal(quiet(({ sim }) => { sim.sponsors.thrown.push('c1 grubb'); }), 0);
  assert.equal(quiet(({ sim, me }) => { sim.sponsors.dropRooms.push(`c1 ${me.audience.roomId ?? roomNamed(sim, 'Open Plan')}`); }), 0);
});

test('a crate lands hard: what is near is pushed off and stopped, and nobody is hurt', () => {
  const { sim, me, monsters } = inTrouble();
  const [near] = monsters.filter(({ boss }) => !boss);
  near.setPosition?.(me.body.x + 1.2, me.body.z);
  Object.assign(near, { x: me.body.x + 1.2, z: me.body.z });
  const { hp } = near;
  const landed = listen(sim, 'liveDropLanded');
  const gap = () => Math.hypot(near.x - me.body.x, near.z - me.body.z);
  sim.game.step();
  sim.sponsors.drops[0].left = 1e-6;
  sim.game.step();
  assert.equal(landed.length, 1);
  assert.ok(near.slowed > 0);
  assert.equal(near.hp, hp);
  const before = gap();
  stepFor(sim, 0.3);
  assert.ok(gap() > before + 0.3, `from ${before} to ${gap()}`);
});

test('a new floor forgets its rooms and keeps the contracts, and all of it is in the hash', () => {
  const { sim, me } = inTrouble();
  sim.game.step();
  assert.equal(sim.sponsors.drops.length, 1);
  let before = hashSim(sim);
  for (const change of [
    () => { sim.sponsors.nextDropId += 1; },
    () => { sim.sponsors.seen['c1 1 vex'] = 2; },
    () => { sim.sponsors.thrown.push('c1 x'); },
    () => { sim.sponsors.dropRooms.push('c1 9'); },
    () => { sim.sponsors.drops[0].left -= 0.1; },
    () => { sim.sponsors.lent.c1 = { slot: 'gadget', was: null, itemId: 'x' }; },
  ]) {
    change();
    const after = hashSim(sim);
    assert.notEqual(after, before);
    before = after;
  }
  sim.goToFloor(2);
  const { seen, thrown, dropRooms, drops, lent } = sim.sponsors;
  assert.deepEqual({ seen, thrown, dropRooms, drops, lent }, { seen: {}, thrown: [], dropRooms: [], drops: [], lent: {} });
  assert.deepEqual(me.sheet.sponsors.map(({ id }) => id), ['grubb', 'vex']);
});
