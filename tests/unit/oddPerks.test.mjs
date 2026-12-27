import test from 'node:test';
import assert from 'node:assert/strict';

import { GEAR, PERKS } from '../../src/game/content/index.js';
import { FORMATS, ODD_KEYS } from '../../src/game/content/live/formats.js';
import { changeSheet } from '../../src/game/contestants.js';
import { decoysOf } from '../../src/game/decoyTargets.js';
import { derive } from '../../src/game/derive.js';
import { addGear, newSheet, wearNew } from '../../src/game/sheet.js';
import { hashSim } from '../../src/game/stateHash.js';
import { dealFormats, milestonesOf, pickPerk } from '../../src/game/subscriberPerks.js';
import { waitingFor } from '../../src/render/hud/stationSigns.js';
import { dummyAt, local, openRoom, practiceSim, press, stepFor } from './helpers.mjs';

const PIECES = ['occupied_boots', 'undertow_sandals', 'used_orrery', 'megaphone_helm', 'ceremonial_cuffs'];

/** An open room with a contestant that has these perks and wears this gear. */
function playing({ perks = [], gear = [], sheet = {}, options = {} } = {}) {
  const sim = practiceSim(options);
  openRoom(sim);
  const me = local(sim);
  const worn = gear.reduce((so, id) => wearNew(addGear(so, id), id, { swap: true }).sheet, { ...me.sheet, ...sheet });
  changeSheet(me.body.ctx, me, { ...worn, subscriberPerks: perks });
  const hits = [];
  sim.game.events.on('hit', (hit) => hits.push(hit));
  return { sim, me, hits };
}
const cast = (sim, id = 'c1') => sim.game.events.emit('skillCast', { id, skillId: 'stapler', slot: 0, x: 0, z: 0 });
const strike = (sim, me, target, amount = 20) => sim.combat.hurt(target, { amount, type: 'blunt', source: me.body, x: 0, z: 0, bypassGuard: true });

test('every one is live, short enough to show, and does something oddPerks.js knows', () => {
  for (const id of [...Object.keys(FORMATS), ...PIECES.map((gear) => GEAR[gear].perk)]) {
    assert.ok(PERKS[id].live && PERKS[id].name.length <= 26, id);
    assert.equal(Object.keys(PERKS[id]).filter((key) => ODD_KEYS.includes(key)).length, 1, id);
  }
});

test('three milestones also offer a Format Change, a different one at each, dealt from the run', () => {
  const deals = ['a', 'b', 'c', 'd', 'e', 'f'].map((seed) => dealFormats(seed, 'c1'));
  for (const deal of deals) {
    const [first, none, second, third, last] = deal;
    assert.deepEqual([none, last], [null, null]);
    assert.equal(new Set([first, second, third].filter((id) => Object.hasOwn(FORMATS, id))).size, 3);
  }
  assert.ok(new Set(deals.map(([first]) => first)).size > 1);
  assert.deepEqual(dealFormats('a', 'c1'), deals[0]);
  const { me } = playing();
  assert.deepEqual(me.sheet.formats, dealFormats(practiceSim().game.runSeed, 'c1'));
  const sheet = { ...newSheet(), subscribers: 150, formats: deals[0] };
  assert.equal(milestonesOf(sheet)[0].perks.length, 3);
  const { sheet: picked } = pickPerk(sheet, deals[0][0]);
  assert.equal(milestonesOf(picked)[0].picked, deals[0][0]);
  assert.equal(pickPerk(picked, 'tip_jar').reason, 'picked');
  assert.equal(pickPerk(sheet, deals[0][2]).reason, 'not_yet');
  assert.deepEqual(waitingFor(picked).cot, [], 'nothing waits once it is picked');
});

test('Contact Sport hits each foe a roll goes through, once, and takes a second off for each', () => {
  const { sim, me, hits } = playing({ perks: ['contact_sport'] });
  const [near, far] = [dummyAt(sim, 0, 1.2, 5000), dummyAt(sim, 0, 2.2, 5000)];
  const aside = dummyAt(sim, 3, 1.2, 5000);
  me.cooldowns.stapler = 5;
  me.intent.moveZ = 1;
  press(sim, 'dodgePressed');
  stepFor(sim, 0.1);
  stepFor(sim, 0.4);
  assert.deepEqual(hits.map(({ targetId }) => targetId).toSorted(), [near.id, far.id].toSorted());
  assert.equal(aside.hp, 5000);
  assert.ok(me.cooldowns.stapler < 3);
});

test('Billable Swings takes time off for each foe a swing lands on, and none for a skill', () => {
  const { sim, me } = playing({ perks: ['billable_swings'] });
  dummyAt(sim, 0, 1.2, 5000);
  me.cooldowns.stapler = 10;
  strike(sim, me, [...sim.combat.targets.values()].at(-1));
  assert.equal(me.cooldowns.stapler, 10);
  press(sim, 'attackPressed');
  stepFor(sim, 0.5);
  assert.ok(me.cooldowns.stapler < 9.65 && me.cooldowns.stapler > 9, String(me.cooldowns.stapler));
});

test('a One-Trick Contract favours the first key, whatever is on it', () => {
  const loadout = ['stapler', 'pep_talk', null, null];
  const sheet = { skills: { stapler: 0, pep_talk: 0 }, loadout };
  const { sim, me } = playing({ perks: ['one_trick_contract'], sheet });
  const plain = derive({ ...me.sheet, subscriberPerks: [] }).mods.potency;
  const { potency } = me.derived.mods;
  assert.equal(potency.stapler, plain.stapler * 1.4);
  assert.equal(potency.pep_talk, plain.pep_talk);
  Object.assign(me.cooldowns, { stapler: 5, pep_talk: 5 });
  stepFor(sim, 1);
  assert.ok(Math.abs(me.cooldowns.stapler - 3) < 0.05 && Math.abs(me.cooldowns.pep_talk - 4.5) < 0.05, JSON.stringify(me.cooldowns));
  stepFor(sim, 3);
  assert.equal(me.cooldowns.stapler, 0);
});

test('the trick stays the first bar\'s, whichever bar is at hand', () => {
  const sheet = { skills: { stapler: 0, pep_talk: 0 }, loadout: ['stapler', null, null, null], spare: ['pep_talk', null, null, null] };
  const { sim, me } = playing({ perks: ['one_trick_contract'], sheet });
  const { stapler, pep_talk: other } = me.derived.mods.potency;
  press(sim, 'swapPressed');
  stepFor(sim, 0.1);
  assert.equal(me.sheet.bar, 1);
  assert.deepEqual([me.derived.mods.potency.stapler, me.derived.mods.potency.pep_talk], [stapler, other]);
});

test('One-Trick Contract holds nothing up for a trick that hits nobody, or for no trick', () => {
  for (const first of ['pep_talk', null]) {
    const sheet = { skills: { stapler: 0, pep_talk: 0 }, loadout: [first, 'stapler', null, null] };
    const { sim, me } = playing({ perks: ['one_trick_contract'], sheet });
    Object.assign(me.cooldowns, { stapler: 5, pep_talk: 5 });
    stepFor(sim, 1);
    assert.ok(Math.abs(me.cooldowns.stapler - 4) < 0.05, `${first}: ${me.cooldowns.stapler}`);
    assert.ok(Math.abs(me.cooldowns.pep_talk - (first ? 3 : 4)) < 0.05);
  }
});

test('a One-Trick Contract does not make the cooldowns of somebody who is down grow', () => {
  const sheet = { skills: { stapler: 0, walk_it_off: 0 }, loadout: ['stapler', 'walk_it_off', null, null] };
  const { sim, me } = playing({ perks: ['one_trick_contract'], sheet });
  me.cooldowns.walk_it_off = 5;
  me.body.dead = true;
  stepFor(sim, 1);
  assert.equal(me.cooldowns.walk_it_off, 5);
});

test('Standing Engagement pays after a second of standing, swinging or not, and ends with a step', () => {
  const { sim, me } = playing({ perks: ['standing_engagement'] });
  const dummy = dummyAt(sim, 0, 3, 5000);
  stepFor(sim, 0.5);
  const plain = strike(sim, me, dummy).damage;
  stepFor(sim, 0.6);
  press(sim, 'attackPressed');
  stepFor(sim, 0.2);
  assert.equal(strike(sim, me, dummy).damage, Math.round(plain * 1.35));
  stepFor(sim, 1);
  me.intent.moveX = 1;
  stepFor(sim, 0.2);
  assert.equal(strike(sim, me, dummy).damage, plain);
});

test('Pay Per Cast takes gold and pays for three seconds, and does neither without gold', () => {
  const { sim, me } = playing({ perks: ['pay_per_cast'], sheet: { gold: 5 } });
  const dummy = dummyAt(sim, 0, 3, 5000);
  const plain = strike(sim, me, dummy).damage;
  cast(sim);
  assert.equal(me.sheet.gold, 1);
  assert.equal(strike(sim, me, dummy).damage, Math.round(plain * 1.3));
  stepFor(sim, 3.1);
  cast(sim);
  assert.equal(me.sheet.gold, 1);
  assert.equal(strike(sim, me, dummy).damage, plain);
});

test('a dodge leaves an understudy where it began, and not twice at once', () => {
  const { sim } = playing({ gear: ['occupied_boots'] });
  const dummy = dummyAt(sim, 0.8, 0, 5000);
  press(sim, 'dodgePressed');
  stepFor(sim, 0.2);
  const [decoy] = decoysOf(sim.combat);
  assert.ok(Math.hypot(decoy.x, decoy.z) < 0.1);
  stepFor(sim, 1);
  press(sim, 'dodgePressed');
  stepFor(sim, 0.2);
  assert.equal(decoysOf(sim.combat).length, 1);
  stepFor(sim, 3);
  assert.equal(decoysOf(sim.combat).length, 0);
  assert.ok(dummy.hp < 5000, 'it bursts');
});

test('a dodge drags whoever is near to where it began', () => {
  const { sim } = playing({ gear: ['undertow_sandals'] });
  const dummy = dummyAt(sim, -3.5, 0, 5000);
  const away = dummyAt(sim, -7, 0, 5000);
  press(sim, 'dodgePressed');
  stepFor(sim, 1);
  assert.ok(Math.hypot(dummy.x, dummy.z) < 1.6, String(dummy.x));
  assert.equal(away.x, -7);
  assert.equal(dummy.hp, 5000);
});

test('a kill sets blades circling, one set for each contestant, and more kills keep them longer', () => {
  const { sim, me } = playing({ gear: ['used_orrery'] });
  const [first, second, third] = [dummyAt(sim, 5, 5, 1), dummyAt(sim, 5, -5, 1), dummyAt(sim, -5, 5, 1)];
  const beside = dummyAt(sim, 1.4, 0, 5000);
  strike(sim, me, first);
  assert.equal(sim.fields.zones.length, 1);
  strike(sim, me, second);
  strike(sim, me, third);
  assert.equal(sim.fields.zones.length, 1);
  assert.equal(sim.fields.zones[0].duration, 8);
  stepFor(sim, 7);
  assert.equal(sim.fields.zones.length, 1);
  assert.ok(beside.hp < 5000);
  stepFor(sim, 2);
  assert.equal(sim.fields.zones.length, 0);
});

test('the third swing, and only that, sends a wall of noise through everyone in line', () => {
  for (const weapon of ['dull_dagger', 'ooze_sprayer']) {
    const { sim, me } = playing({ gear: [weapon, 'megaphone_helm'] });
    const far = [dummyAt(sim, 0, 5.5, 5000), dummyAt(sim, 0, 7, 5000)];
    const sent = [];
    sim.game.events.on('projectileSpawned', ({ skillId }) => { if (skillId === 'carrying_voice') sent.push(me.body.attack?.step); });
    for (let i = 0; i < 400 && sent.length === 0; i += 1) {
      press(sim, 'attackPressed');
      sim.game.step();
    }
    assert.deepEqual(sent, [2], weapon);
    stepFor(sim, 1);
    assert.equal(sent.length, 1);
    assert.ok(far.every(({ hp }) => hp < 5000), weapon);
  }
});

test('joined foes share a fifth of a hit, three at most, and it stops there', () => {
  const { sim, me, hits } = playing({ gear: ['ceremonial_cuffs'] });
  const row = Array.from({ length: 5 }, (_, i) => dummyAt(sim, i * 2 - 4, 6, 5000));
  const alone = dummyAt(sim, 0, -6, 5000);
  for (const dummy of row) strike(sim, me, dummy);
  stepFor(sim, 0.2);
  hits.length = 0;
  strike(sim, me, row[0], 100);
  stepFor(sim, 0.5);
  const [own, ...shared] = hits;
  assert.equal(shared.length, 3);
  assert.ok(shared.every(({ damage, proc }) => proc && Math.abs(damage - own.damage / 5) <= 1));
  assert.equal(alone.hp, 5000);
  stepFor(sim, 4);
  hits.length = 0;
  strike(sim, me, row[0], 100);
  stepFor(sim, 0.2);
  assert.equal(hits.length, 1);
});

test('each contestant has its own, and two sims fed the same are the same', () => {
  const play = () => {
    const { sim, me } = playing({ perks: Object.keys(FORMATS), gear: PIECES, sheet: { gold: 50 }, options: { contestants: [null, null] } });
    const other = sim.game.contestants[1];
    for (let i = 0; i < 6; i += 1) dummyAt(sim, i - 3, 2, 120);
    for (let i = 0; i < 300; i += 1) {
      me.intent.moveX = Math.sin(i / 20);
      if (i % 50 === 0) press(sim, 'dodgePressed');
      if (i % 7 === 0) press(sim, 'attackPressed');
      if (i % 90 === 0) cast(sim);
      sim.game.step();
    }
    assert.deepEqual(other.derived.odd, {});
    assert.equal(sim.oddPerks.paid[other.id], undefined);
    return hashSim(sim);
  };
  assert.equal(play(), play());
});
