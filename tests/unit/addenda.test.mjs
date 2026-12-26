import test from 'node:test';
import assert from 'node:assert/strict';

import { RNG } from '../../src/core/rng.js';
import { changeSheet } from '../../src/game/contestants.js';
import { CLASSES } from '../../src/game/content/index.js';
import { ADDENDA, ADDENDUM_SLOTS, ADDENDUM_SPONSORS, RARITIES, readAddendum } from '../../src/game/content/live/addenda.js';
import { SPONSORS } from '../../src/game/content/live/sponsors.js';
import { derive } from '../../src/game/derive.js';
import { fullLook } from '../../src/game/looks.js';
import { objectiveFacts, objectiveOf } from '../../src/game/objective.js';
import { SEASON_CLASSES, seasonContestant } from '../../src/game/season.js';
import { drawAddenda, drawUpgrades, rollRarity } from '../../src/game/seasonRewards.js';
import { newSheet } from '../../src/game/sheet.js';
import { createSim } from '../../src/game/sim.js';
import { hasStatus } from '../../src/game/statuses.js';
import { changeWords } from '../../src/shell/deskWords.js';
import {
  dummyAt, joinAt, killMonsters, local, monstersIn, openRoom, practiceSim, press, stepFor, takeOffer, withLoadout,
} from './helpers.mjs';

const held = (id, rarity = 0) => ({ [ADDENDA[id].slot]: { id, rarity } });
const signFor = (me, addenda) => changeSheet(me.body.ctx, me, { ...me.sheet, addenda: { ...me.sheet.addenda, ...addenda } });

/** An open room with a contestant who holds one Addendum, or none, and what happens in it. */
function holder(id, rarity = 0, { slots = null, sheet = {} } = {}) {
  const sim = practiceSim();
  openRoom(sim);
  const me = local(sim);
  if (slots) withLoadout(sim, slots);
  changeSheet(me.body.ctx, me, { ...me.sheet, ...sheet, addenda: id ? held(id, rarity) : {} });
  const seen = { gearWentOff: [], hit: [] };
  for (const [type, list] of Object.entries(seen)) sim.game.events.on(type, (event) => list.push(event));
  return { sim, me, went: seen.gearWentOff, hits: seen.hit };
}
const each = (id, check) => RARITIES.forEach((_, rarity) => check(rarity, ADDENDA[id].perks[rarity]));
/** Swing until the third one lands, and a little longer. */
function swingThrice(sim) {
  let third = false;
  sim.game.events.on('hit', ({ comboStep }) => { third ||= comboStep === 2; });
  for (let i = 0; i < 400 && !third; i += 1) {
    press(sim, 'attackPressed');
    sim.game.step();
  }
  assert.ok(third, 'the third swing landed');
  stepFor(sim, 0.4);
}
const near = (value, wanted, within = 0.1) => assert.ok(Math.abs(value - wanted) <= within, `${value} is not ${wanted}`);

/** A season's first room as the fight begins, for a contestant who holds one Addendum. */
function entering(id, rarity, cls = 'bouncer') {
  const contestant = seasonContestant({ name: 'Pat', race: 'human', look: fullLook({ body: 0, color: 0 }), cls });
  const sim = createSim({ seed: 'opening', map: 'season', contestant });
  signFor(local(sim), id ? held(id, rarity) : {});
  const went = [];
  sim.game.events.on('gearWentOff', (event) => went.push(event));
  return { sim, me: local(sim), went, foes: () => monstersIn(sim, 0) };
}

test('all eight sponsors have one Addendum for each slot and three Endorsements, in three rarities that each say their number', () => {
  assert.equal(Object.keys(ADDENDA).length, 64);
  assert.deepEqual([...ADDENDUM_SPONSORS].sort(), Object.keys(SPONSORS).sort());
  for (const sponsor of ADDENDUM_SPONSORS) {
    const { short, theme, deals } = SPONSORS[sponsor];
    assert.ok(short.length <= 15 && theme.length <= 26 && deals.endsWith('.'), 'it fits on a door');
    const own = Object.values(ADDENDA).filter((one) => one.sponsor === sponsor);
    assert.deepEqual(own.filter(({ endorsement }) => !endorsement).map(({ slot }) => slot), Object.keys(ADDENDUM_SLOTS));
    assert.deepEqual(own.filter(({ endorsement }) => endorsement).map(({ id, slot }) => id === slot), [true, true, true]);
  }
  for (const [id, { name, perks, texts, aside }] of Object.entries(ADDENDA)) {
    assert.ok(name.length <= 22, id);
    assert.equal(perks.length, 3);
    assert.equal(new Set(texts).size, 3, `${id}: each rarity says something else`);
    assert.ok(texts.every((text) => /^[A-Z0-9].*\.$/.test(text) && !/NaN|undefined/.test(text)) && aside, id);
  }
});

test('a sheet without Addenda comes to what it did, and one with them holds one a slot', () => {
  const sheet = newSheet('human');
  assert.equal(sheet.addenda, undefined);
  assert.deepEqual(derive(sheet), derive({ ...sheet, addenda: {} }));
  const both = derive({ ...sheet, addenda: { ...held('second_opinion', 2), ...held('polite_absence', 1) } });
  near(both.mods.crit - derive(sheet).mods.crit, 0.23, 1e-9);
  assert.equal(both.mods.dodgeShield, 2.2);
});

test('Damp Handshake: the third hit leaves enemies Soaked for 4, 5 or 7 seconds', () => {
  each('damp_handshake', (rarity) => {
    const { sim } = holder('damp_handshake', rarity);
    const dummy = dummyAt(sim, 0, 1.2, 5000);
    for (let i = 0; i < 400 && !hasStatus(dummy, 'soaked'); i += 1) { press(sim, 'attackPressed'); sim.game.step(); }
    near(dummy.statuses.soaked.time, [4, 5, 7][rarity]);
  });
});

test('Loose Connection: each dodge leaves a burst of shock behind, stronger the rarer', () => {
  const dealt = RARITIES.map((_, rarity) => {
    const { sim, went, hits } = holder('loose_connection', rarity);
    dummyAt(sim, 0.8, 0, 5000);
    press(sim, 'dodgePressed');
    stepFor(sim, 0.3);
    assert.deepEqual(went.map(({ on, type, x, z }) => [on, type, x, z]), [['dodge', 'shock', 0, 0]]);
    return hits[0].damage;
  });
  near(dealt[1] / dealt[0], 1.4, 0.03);
  near(dealt[2] / dealt[0], 1.8, 0.03);
});

test('Billed by the Bolt: a skill also throws lightning at the 2, 3 or 4 nearest', () => {
  each('billed_by_the_bolt', (rarity) => {
    const { sim, went, hits } = holder('billed_by_the_bolt', rarity, { slots: ['halt_mortal', null, null, null] });
    for (let i = 0; i < 6; i += 1) dummyAt(sim, i * 1.8 - 4.5, 5, 5000);
    sim.game.events.emit('skillCast', { id: 'c1', skillId: 'halt_mortal', slot: 0, x: 0, z: 0 });
    stepFor(sim, 0.4);
    assert.equal(went[0].points.length, [2, 3, 4][rarity]);
    assert.ok(hits.every(({ type, damage }) => type === 'shock' && damage > 0));
  });
});

test('what the Duchess throws conducts through what she has Soaked, and no other burst sets off a combo', () => {
  const went = (id, press, soak) => {
    const { sim, hits } = holder(id, 0, { slots: ['halt_mortal', null, null, null] });
    const combos = [];
    sim.game.events.on('combo', ({ id: combo }) => combos.push(combo));
    const dummy = dummyAt(sim, 0.8, 0, 5000);
    if (soak) sim.combat.applyStatus(dummy, soak, 5);
    press(sim);
    stepFor(sim, 0.4);
    return { combos, damage: hits.find(({ type }) => type === 'shock' || type === 'blunt')?.damage };
  };
  const roll = (sim) => press(sim, 'dodgePressed');
  const cast = (sim) => sim.game.events.emit('skillCast', { id: 'c1', skillId: 'halt_mortal', slot: 0, x: 0, z: 0 });
  for (const [id, move] of [['loose_connection', roll], ['billed_by_the_bolt', cast]]) {
    const [dry, wet] = [went(id, move), went(id, move, 'soaked')];
    assert.deepEqual([dry.combos, wet.combos], [[], ['conducted']], id);
    near(wet.damage / dry.damage, 1.5, 0.05);
  }
  // One that only follows from a kill or a heal never does, or a room would go up on its own.
  for (const { perks, id } of Object.values(ADDENDA)) {
    for (const { triggers = [] } of perks) assert.ok(triggers.every(({ on, combos }) => !combos || ['dodge', 'cast'].includes(on)), id);
  }
});

test('Second Opinion: 12, 17 or 23 in a hundred hits are critical, for half as much again', () => {
  each('second_opinion', (rarity) => {
    const { sim, me, hits } = holder('second_opinion', rarity);
    const dummy = dummyAt(sim, 0, 1.2, 1e6);
    assert.equal(me.derived.mods.critMult, 1.5);
    for (let i = 0; i < 60 * 240; i += 1) {
      if (me.body.z > 4) me.body.setPosition(0, 0, 0); // Swings carry it forward, and push the dummy away.
      Object.assign(dummy, { x: me.body.x, z: me.body.z + 1.2 });
      press(sim, 'attackPressed');
      sim.game.step();
    }
    assert.ok(hits.length > 300, `${hits.length} hits`);
    near(hits.filter(({ crit }) => crit).length / hits.length, holder(null).me.derived.mods.crit + [0.12, 0.17, 0.23][rarity], 0.05);
  });
});

test('Missed Appointment: dodging through an attack takes 1, 1.5 or 2 seconds off cooldowns', () => {
  each('missed_appointment', (rarity) => {
    const { sim, me } = holder('missed_appointment', rarity);
    me.cooldowns.halt_mortal = 9;
    sim.game.events.emit('evaded', { id: 'c1', x: 0, z: 0 });
    near(me.cooldowns.halt_mortal, 9 - [1, 1.5, 2][rarity], 1e-6);
  });
});

test('First Impression: the first hit on each enemy is harder, and counts again after 5 seconds alone', () => {
  assert.deepEqual(RARITIES.map((_, rarity) => holder('first_impression', rarity).me.derived.mods.opener), [1.35, 1.5, 1.7]);
  // Landed by a swing, as any hit is.
  const first = (id) => {
    const { sim, hits } = holder(id, 2);
    dummyAt(sim, 0, 1.2, 1e6);
    const swing = () => {
      const before = hits.length;
      for (let i = 0; i < 200 && hits.length === before; i += 1) { press(sim, 'attackPressed'); sim.game.step(); }
      return hits.at(-1).damage;
    };
    const one = swing();
    stepFor(sim, 2);
    const two = swing();
    stepFor(sim, 5.5);
    return [one, two, swing()];
  };
  const [with1, with2, with3] = first('first_impression');
  const [plain] = first(null);
  near(with1 / plain, 1.7, 0.15);
  assert.ok(with2 < with1 * 0.8, 'the second is not');
  assert.ok(with3 > with2 * 1.4, 'left alone, the next is again');
});

test('Gentle Suggestion: the third hit pulls in everyone within 3, 4 or 5 metres, and nobody further', () => {
  each('gentle_suggestion', (rarity) => {
    const reach = [3, 4, 5][rarity];
    const { sim } = holder('gentle_suggestion', rarity);
    dummyAt(sim, 0, 1.2, 5000);
    const inside = dummyAt(sim, reach - 0.3, 0, 5000);
    const outside = dummyAt(sim, -(reach + 1.2), 0, 5000);
    swingThrice(sim);
    stepFor(sim, 0.4);
    assert.ok(inside.x < reach - 1, `pulled to ${inside.x}`);
    assert.equal(outside.x, -(reach + 1.2));
    assert.equal(inside.hp, 5000, 'and unhurt');
  });
});

test('Polite Absence: a dodge leaves you Shielded for 1.6, 2.2 or 3 seconds', () => {
  each('polite_absence', (rarity) => {
    const { sim, me } = holder('polite_absence', rarity);
    press(sim, 'dodgePressed');
    sim.game.step();
    const seconds = [1.6, 2.2, 3][rarity];
    stepFor(sim, seconds - 0.1);
    assert.ok(hasStatus(me.body, 'shielded'));
    stepFor(sim, 0.2);
    assert.ok(!hasStatus(me.body, 'shielded'));
  });
});

test('Sympathy Pains: after a hit lands on you, the next skill alone that strikes is harder', () => {
  const cast = (rarity, hurt) => {
    const { sim, me, hits } = holder('sympathy_pains', rarity, { slots: ['halt_mortal', 'cinder_bolt', null, null], sheet: { stats: { ...newSheet('human').stats } } });
    dummyAt(sim, 0, 1.4, 1e6);
    me.body.maxMp = 999;
    me.body.mp = 999;
    if (hurt) sim.combat.hurt(me.body, { amount: 3, type: 'blunt', x: 0, z: -1 });
    stepFor(sim, 1.2);
    const go = (slot) => {
      const before = hits.length;
      me.body.mp = 999;
      press(sim, 'skillPressed', slot);
      stepFor(sim, 1.5);
      assert.ok(hits.length > before, `slot ${slot} landed`);
      return hits[before].damage;
    };
    return [go(1), go(0), go(1)];
  };
  each('sympathy_pains', (rarity) => {
    const sore = cast(rarity, true);
    const fine = cast(rarity, false);
    near(sore[0] / fine[0], [1.4, 1.55, 1.75][rarity], 0.08);
    near(sore[1] / fine[1], 1, 0.08);
  });
});

test('Heavy Percussion: the third hit alone sets off one blast, stronger the rarer', () => {
  const dealt = RARITIES.map((_, rarity) => {
    const { sim, went, hits } = holder('heavy_percussion', rarity);
    dummyAt(sim, 0, 1.2, 5000);
    dummyAt(sim, 0.9, 1.2, 5000);
    swingThrice(sim);
    assert.deepEqual(went.map(({ on, type }) => [on, type]), [['third', 'blunt']], 'once, however many it hit');
    return hits.find(({ proc }) => proc).damage;
  });
  near(dealt[1] / dealt[0], 1.375, 0.04);
  near(dealt[2] / dealt[0], 1.875, 0.04);
});

test('Recoil: a dodge fires a cannon at your feet, once every 3 seconds', () => {
  const dealt = RARITIES.map((_, rarity) => {
    const { sim, me, went, hits } = holder('recoil', rarity);
    dummyAt(sim, 0.8, 0, 5000);
    const dodge = () => { me.body.stamina = me.body.maxStamina; press(sim, 'dodgePressed'); stepFor(sim, 1); };
    dodge();
    dodge();
    assert.equal(went.length, 1);
    stepFor(sim, 1.2);
    dodge();
    assert.equal(went.length, 2);
    return hits[0].damage;
  });
  near(dealt[2] / dealt[0], 1.75, 0.04);
});

test('Twelve-Part Harmony: any skill that strikes may repeat at half strength, as often as it says', () => {
  for (const [cls, skills] of Object.entries({ bouncer: ['halt_mortal'], pyrotechnician: ['cinder_bolt', 'scatterflame'], stunt_double: ['blood_price', 'bonebreaker'] })) {
    assert.ok(skills.every((id) => CLASSES[cls].skills.includes(id)));
    for (const skill of skills) {
      const { sim, me, hits } = holder('twelve_part_harmony', 0, { slots: [skill, null, null, null] });
      assert.deepEqual([me.derived.mods.echo, me.derived.mods.echoAll], [0.15, true]);
      me.derived.mods.echo = 1; // so that it always does
      me.body.mods = me.derived.mods;
      dummyAt(sim, 0, 1.6, 1e6);
      let first = null; // how many had landed as it was said again
      sim.game.events.on('echoed', () => { first = hits.length; });
      me.body.maxMp = 999;
      me.body.mp = 999;
      press(sim, 'skillPressed', 0);
      stepFor(sim, 2);
      // The hit it is known by: not a tick or a splash, and without the combo that what it left may set off.
      const main = (some) => Math.max(...some.filter(({ dot }) => !dot).map(({ damage, combo }) => (combo ? damage / 1.5 : damage)));
      if (skill === 'scatterflame') assert.ok(hits.some(({ damage }) => damage === 3), 'its own land later');
      else near(main(hits.slice(first)) / main(hits.slice(0, first)), 0.5, 0.08);
    }
  }
  each('twelve_part_harmony', (rarity) => near(holder('twelve_part_harmony', rarity).me.derived.mods.echo, [0.15, 0.21, 0.28][rarity], 1e-9));
});

test('Weather Advisory: as a fight begins every enemy is Soaked for 6, 8 or 11 seconds', () => {
  each('weather_advisory', (rarity) => {
    const { sim, me, foes } = entering('weather_advisory', rarity);
    Object.assign(me.body, { hp: 5000, maxHp: 5000 });
    stepFor(sim, 0.9);
    assert.ok(foes().length >= 3 && foes().every((foe) => hasStatus(foe, 'soaked')));
    stepFor(sim, [6, 8, 11][rarity] - 0.6);
    assert.ok(foes().some((foe) => hasStatus(foe, 'soaked')));
    stepFor(sim, 1.6); // Every hit that lands stops the clock for a moment.
    assert.ok(foes().every((foe) => !hasStatus(foe, 'soaked')));
  });
});

test('Professional Entrance: the first 4, 5 or 7 seconds are quicker, on foot and in cooldowns', () => {
  each('professional_entrance', (rarity) => {
    const { sim, me } = entering('professional_entrance', rarity);
    sim.game.step();
    near(me.body.rush, [4, 5, 7][rarity], 0.05);
    me.cooldowns.halt_mortal = 9;
    stepFor(sim, 1);
    near(me.cooldowns.halt_mortal, 7, 0.1);
  });
});

test('Warm Welcome: as a fight begins everyone comes for you, and you are Shielded, for 5, 7 or 9 seconds', () => {
  each('warm_welcome', (rarity) => {
    const { sim, me, foes } = entering('warm_welcome', rarity);
    stepFor(sim, 0.9);
    const seconds = [5, 7, 9][rarity];
    near(me.body.statuses.shielded.time, seconds - 0.2);
    for (const foe of foes()) near(foe.statuses.taunted.time, seconds - 0.2);
  });
});

test('Opening Salvo: as a fight begins a shell lands on each of 2, 3 or 4 enemies, or on all there are', () => {
  each('opening_salvo', (rarity) => {
    const { sim, went, foes } = entering('opening_salvo', rarity);
    const start = foes();
    stepFor(sim, 1.4);
    assert.equal(went.length, Math.min(start.length, [2, 3, 4][rarity]));
    assert.ok(start.some((foe) => foe.hp < foe.maxHp || !foe.alive));
  });
});

test('an opening comes again in the next room', () => {
  const { sim, went, me } = entering('opening_salvo', 0);
  stepFor(sim, 1.4);
  const first = went.length;
  sim.game.season.leaving = { seconds: 0.01, contract: 0 };
  stepFor(sim, 0.1);
  assert.equal(sim.game.state().season.stop, 2);
  me.body.maxHp = 9999;
  me.body.hp = 9999;
  stepFor(sim, 1.4);
  assert.ok(went.length > first);
});

test('the rarer ones come of doing what a sponsor likes, up to ten times over', () => {
  const share = (liked) => {
    const rng = new RNG(5);
    const counts = [0, 0, 0];
    for (let i = 0; i < 6000; i += 1) counts[rollRarity(rng, liked)] += 1;
    return counts.map((count) => count / 6000);
  };
  const [plain, some, most] = [0, 5, 10].map(share);
  near(plain[0], 0.7, 0.03);
  near(plain[2], 0.05, 0.02);
  near(some[2], 0.15, 0.03);
  near(most[2], 0.25, 0.03);
  near(most[0], 0.1, 0.03);
  assert.deepEqual(share(40), most);
});

test('a sponsor offers three of its own, and one that is held only rarer than it is', () => {
  const sheet = (addenda) => ({ interest: {}, addenda });
  for (let seed = 0; seed < 60; seed += 1) {
    const plain = drawAddenda(new RNG(seed), 'vex', [sheet({})]);
    assert.equal(plain.length, 3);
    assert.ok(plain.every(({ id }) => ADDENDA[id].sponsor === 'vex'));
    assert.equal(new Set(plain.map(({ id }) => id)).size, 3);
    for (const { id, rarity } of drawAddenda(new RNG(seed), 'vex', [sheet(held('second_opinion', 1))])) assert.ok(id !== 'second_opinion' || rarity === 2);
    assert.ok(drawAddenda(new RNG(seed), 'vex', [sheet(held('second_opinion', 2))]).every(({ id }) => id !== 'second_opinion'));
  }
  const some = sheet({ ...held('second_opinion', 0), ...held('recoil', 2), ...held('opening_salvo', 1) });
  assert.deepEqual(drawUpgrades(new RNG(1), [some]).sort((a, b) => a.rarity - b.rarity), [{ id: 'second_opinion', rarity: 1 }, { id: 'opening_salvo', rarity: 2 }]);
});

test('a cleared room lays out three, the doors wait for one to be taken, and it goes on the sheet', () => {
  const { sim, me } = entering(null, 0);
  signFor(me, held('recoil', 0));
  me.sheet = { ...me.sheet, interest: { vex: 4 } };
  sim.game.season.contract.reward = { kind: 'addendum', sponsor: 'vex' };
  sim.game.step();
  while (sim.rooms.byId(0).state !== 'cleared') { killMonsters(sim, 0); sim.game.step(); }
  const { interactables } = sim.floor;
  const { offers } = interactables;
  const outs = interactables.doors.filter(({ way }) => way === 'out');
  assert.equal(offers.length, 3);
  assert.equal(me.sheet.interest.vex, 0, 'what it liked is spent');
  assert.ok(outs.every(({ barred }) => barred));
  assert.equal(objectiveOf(objectiveFacts(sim)).text, 'Hear the offer from Vex Halloran');
  for (const { x, z, desk, from } of offers) assert.ok(desk && from === 'vex' && x === offers[0].x && z === offers[0].z && sim.collision.isFree(x, z, 0.4), 'on one desk, on free floor');
  const pick = offers.find(({ addendum }) => ADDENDA[addendum.id].slot === 'dodge') ?? offers[0];
  const { id, rarity } = pick.addendum;
  const opened = [];
  sim.game.events.on('deskOpened', (event) => opened.push(event));
  me.body.setPosition(pick.x + 9, pick.z);
  assert.equal(interactables.takeFromDesk(me, pick.id), 'away');
  me.body.setPosition(pick.x, pick.z);
  press(sim, 'interactPressed');
  sim.game.step();
  assert.deepEqual([opened, offers.length], [[{ id: 'c1', roomId: 0 }], 3], 'a press opens the desk and takes nothing');
  assert.equal(interactables.takeFromDesk(me, 'offer-0-second_opinion_of_nobody'), 'not_offered');
  takeOffer(sim, pick);
  assert.deepEqual(me.sheet.addenda[ADDENDA[id].slot], { id, rarity });
  assert.equal(interactables.offers.length, 0);
  assert.ok(outs.every(({ barred }) => !barred));
  assert.equal(objectiveOf(objectiveFacts(sim)).id, 'sign');
  assert.ok(me.derived.triggers.length + me.derived.mods.dodgeHaste + me.derived.mods.crit > 0, 'and works at once');
});

test('with two contestants the doors wait for both, or for whoever is left', () => {
  const { sim, me } = entering(null, 0);
  const other = joinAt(sim, 'c2', me.body.x, me.body.z);
  changeSheet(me.body.ctx, other, { ...me.sheet });
  sim.game.season.contract.reward = { kind: 'addendum', sponsor: 'duchess' };
  sim.game.step();
  while (sim.rooms.byId(0).state !== 'cleared') { killMonsters(sim, 0); sim.game.step(); }
  const { interactables } = sim.floor;
  const shut = () => interactables.doors.filter(({ way }) => way === 'out').every(({ barred }) => barred);
  const take = (contestant, offer) => takeOffer(sim, offer, contestant);
  const [first, second] = interactables.offers;
  take(me, first);
  assert.ok(shut() && interactables.offers.length > 0);
  take(other, second);
  assert.ok(!shut());
  assert.notDeepEqual(me.sheet.addenda, other.sheet.addenda);
});

test('an Upgrade raises one that is held, and gold comes where there is nothing to raise', () => {
  const clear = (addenda) => {
    const { sim, me } = entering(null, 0);
    signFor(me, addenda);
    sim.game.season.contract.reward = { kind: 'upgrade' };
    sim.game.step();
    while (sim.rooms.byId(0).state !== 'cleared') { killMonsters(sim, 0); sim.game.step(); }
    return { sim, me, offers: sim.floor.interactables.offers };
  };
  const { sim, me, offers } = clear(held('recoil', 1));
  assert.deepEqual(offers.map(({ addendum }) => addendum), [{ id: 'recoil', rarity: 2 }]);
  takeOffer(sim, offers[0]);
  assert.deepEqual(me.sheet.addenda, held('recoil', 2));
  const none = clear(held('recoil', 2));
  assert.equal(none.offers.length, 0);
  assert.equal(none.me.sheet.gold, 50);
  assert.ok(none.sim.floor.interactables.doors.some(({ way, barred }) => way === 'out' && !barred));
});

test('the desk says what becomes of what is held: a slot filled, a trade, or the numbers that go up', () => {
  const words = (addenda, id = 'recoil') => changeWords({ id, rarity: 1 }, addenda);
  assert.deepEqual(words({}), { tag: 'new', text: 'Fills your empty Dodge slot.' });
  assert.deepEqual(words({}, 'old_money'), { tag: 'new', text: 'Takes no slot. Adds to all you have.' });
  assert.deepEqual(words(held('polite_absence', 2)), { tag: 'swap', text: 'Replaces Polite Absence: Each dodge leaves you Shielded for 3 seconds.' });
  assert.deepEqual(words(held('recoil', 0)), { tag: 'raise', text: 'Yours is common. Goes from 200% to 270%.' });
  assert.equal(readAddendum({ id: 'recoil', rarity: 1 }).slot, 'Dodge');
});

test('every class can play a season with any sponsor for the first room', () => {
  for (const cls of Object.keys(SEASON_CLASSES)) {
    for (const sponsor of ADDENDUM_SPONSORS) {
      const contestant = seasonContestant({ name: 'Pat', race: 'human', look: fullLook({ body: 0, color: 0 }), cls });
      const sim = createSim({ seed: 'first', map: 'season', contestant, sponsor });
      assert.deepEqual(sim.game.season.contract.reward, { kind: 'addendum', sponsor });
    }
  }
});
