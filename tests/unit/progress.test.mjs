import test from 'node:test';
import assert from 'node:assert/strict';

import { SKILLS } from '../../src/game/content/index.js';
import { awardXp, changeSheet } from '../../src/game/contestants.js';
import { equip } from '../../src/game/sheet.js';
import { createSim } from '../../src/game/sim.js';
import { hashSim, snapshotSim } from '../../src/game/stateHash.js';
import { swingsFor } from '../../src/game/swings.js';
import {
  dummyAt, enterRoom, killMonsters, local, openDoorOf, openRoom, practiceSim, press, stepFor,
} from './helpers.mjs';

const LOOK = { body: 1, color: 2 };
const EVENTS = ['levelUp', 'skillLearned', 'skillLevelUp', 'loadoutChanged', 'commandRejected', 'skillCancelled'];

/** A practice room with a picked contestant, what it says, and a way to send a command. */
function setup(picked = {}, { sandbox = true } = {}) {
  const sim = practiceSim({ sandbox, contestant: { name: 'Marlow', race: 'human', look: LOOK, ...picked } });
  openRoom(sim);
  for (const dummy of sim.combat.targets.values()) sim.combat.removeTarget(dummy.id);
  const me = local(sim);
  const seen = [];
  for (const type of EVENTS) sim.game.events.on(type, (payload) => seen.push({ event: type, ...payload }));
  const command = (value) => {
    me.intent.command = value;
    sim.game.step();
  };
  const bars = () => [me.body.hp, me.body.maxHp, me.body.mp, me.body.maxMp, me.body.stamina, me.body.maxStamina];
  return { sim, me, body: me.body, seen, command, bars };
}

/** Cast a slot from the origin, facing +z, with nothing cooling and nothing short; then let it play out. */
function castFromStart(sim, slot, seconds = 1) {
  const { body, cooldowns } = local(sim);
  for (const id of Object.keys(cooldowns)) delete cooldowns[id];
  body.setPosition(0, 0, 0);
  body.stamina = body.maxStamina;
  body.mp = body.maxMp;
  press(sim, 'skillPressed', slot);
  stepFor(sim, seconds);
}

// ---- Who a contestant is ---------------------------------------------------------

test('a contestant is a sheet and what follows from it', () => {
  const { me, body } = setup({ race: 'gargoyle', level: 4, gear: ['support_rock'] });
  assert.deepEqual(['stats', 'known', 'loadout', 'race'].filter((key) => key in me), []);
  assert.deepEqual([me.sheet.race, me.sheet.level, me.sheet.unspent], ['gargoyle', 4, 9]);
  assert.deepEqual(me.derived.stats, { brawn: 7, reflex: 3, grit: 10, smarts: 5, charm: 5 });
  assert.deepEqual(body.stats, me.derived.stats);
  assert.deepEqual([body.level, body.hp, body.maxHp], [4, 116, 116], '30 + 6 x 10 + 4 x 4, and 10 from the rock');
});

test('each starter race starts with the bars of its stats', () => {
  const rows = {
    human: [70, 36, 36],
    mallrat: [58, 32, 28],
    gargoyle: [88, 32, 48],
    mothfolk: [58, 44, 28],
    bog_goblin: [76, 40, 40],
  };
  for (const [race, [hp, mp, stamina]] of Object.entries(rows)) {
    assert.deepEqual(setup({ race }).bars(), [hp, hp, mp, mp, stamina, stamina], race);
  }
});

test('a swing is worth what the race makes it', () => {
  for (const [race, damage] of [['gargoyle', 13], ['human', 11]]) {
    const { sim } = setup({ race });
    const dummy = dummyAt(sim, 0, 1);
    press(sim, 'attackPressed');
    stepFor(sim, 0.3);
    assert.equal(600 - dummy.hp, damage, race);
  }
});

test('a perk reaches the body', () => {
  const gargoyle = setup({ race: 'gargoyle' });
  const { combat } = gargoyle.sim;
  assert.equal(combat.hurt(gargoyle.body, { amount: 20, type: 'blunt', x: 0, z: 1 }).damage, 10);
  assert.equal(combat.applyStatus(gargoyle.body, 'bleeding', 5), false);

  const moth = setup({ race: 'mothfolk' });
  assert.equal(moth.sim.combat.hurt(moth.body, { amount: 20, type: 'fire', x: 0, z: 1 }).damage, 30);
  moth.body.hurtInvuln = 0;
  moth.body.flinchTime = 0;
  const before = moth.body.stamina;
  press(moth.sim, 'dodgePressed');
  moth.sim.game.step();
  assert.equal(before - moth.body.stamina, 7, 'Reflex 7 pays 9 without the perk');
});

test('createSim refuses what it cannot make', () => {
  const make = (picked) => () => practiceSim({ contestant: { name: 'Ok', race: 'human', look: LOOK, ...picked } });
  const refused = [
    { race: 'animatronic' }, { cls: 'dog_walker' }, { cls: 'constructor' }, { cls: ['electrician'] },
    { level: 0 }, { level: 51 }, { level: 1.5 }, { level: '3' }, { level: null },
    { gear: 'support_rock' }, { gear: null }, { gear: { support_rock: 1 } },
  ];
  for (const picked of refused) assert.throws(make(picked), TypeError, JSON.stringify(picked));
  assert.equal(local(make({ level: 50 })()).sheet.level, 50);
  assert.deepEqual(local(make({ gear: ['nothing', '__proto__', ['support_rock'], 'support_rock'] })()).sheet.gear,
    { support_rock: 1 });
});

test('a sandbox given a race knows only what it has earned, and a guest knows every skill', () => {
  const { me } = setup({ race: 'mothfolk' });
  assert.deepEqual(me.derived.known, ['stapler', 'walk_it_off', 'hot_coffee']);
  assert.deepEqual(me.sheet.loadout, ['stapler', 'walk_it_off', 'hot_coffee', null]);
  for (const picked of [{ level: 4 }, { gear: ['support_rock'] }]) {
    assert.ok(setup({ race: null, ...picked }).me.derived.known.length < 5, JSON.stringify(picked));
  }
  const guest = setup({ race: null }).me;
  assert.equal(guest.derived.known.length, Object.values(SKILLS).filter(({ live }) => live).length);
  assert.deepEqual(guest.sheet.loadout, ['hot_coffee', 'localized_weather', 'extension_cord', 'stapler']);
});

test('a sandbox command for a skill the sheet does not know teaches it', () => {
  const { me, seen, command } = setup();
  command({ type: 'setLoadout', slots: ['phase_step', null, 'stapler', null] });
  assert.deepEqual(me.sheet.loadout, ['phase_step', null, 'stapler', null]);
  assert.deepEqual(me.sheet.skills, { stapler: 0, walk_it_off: 0, phase_step: 0 });
  assert.deepEqual(seen, [{ event: 'loadoutChanged', id: 'c1', loadout: ['phase_step', null, 'stapler', null] }]);
  command({ type: 'setLoadout', slots: ['fire_drill', 'fire_drill', null, null] });
  assert.equal(seen.at(-1).event, 'commandRejected');
  assert.equal('fire_drill' in me.sheet.skills, false, 'a refused command teaches nothing');
});

test('a skill known through gear is not taught', () => {
  const { me, command } = setup({ gear: ['tide_staff'] });
  command({ type: 'setLoadout', slots: ['damp_smite', null, null, null] });
  assert.deepEqual(me.sheet.loadout, ['damp_smite', null, null, null]);
  assert.equal('damp_smite' in me.sheet.skills, false);
});

// ---- XP ----------------------------------------------------------------------------

test('XP is raised by the perk, and a level fills the bars', () => {
  const { sim, me, body, seen, bars } = setup({}, { sandbox: false });
  body.hp = 1;
  body.mp = 0;
  body.stamina = 2;
  awardXp(body.ctx, me, 28);
  assert.deepEqual([me.sheet.level, me.sheet.xp, me.sheet.unspent], [2, 1, 3]);
  assert.deepEqual(bars(), [74, 74, 38, 38, 38, 38]);
  assert.deepEqual(seen, [{ event: 'levelUp', id: 'c1', level: 2, gained: 1 }]);
  body.hp = 5;
  awardXp(body.ctx, me, 10);
  assert.deepEqual([me.sheet.xp, body.hp], [12, 5], 'no level, no filling');
  assert.equal(sim.game.gameState, 'playing');
});

test('levels teach skills, which take the empty slots', () => {
  const { me, body, seen } = setup({ race: 'gargoyle' });
  awardXp(body.ctx, me, 180);
  assert.equal(me.sheet.level, 4);
  assert.deepEqual(me.sheet.loadout, ['stapler', 'walk_it_off', 'shield_bash', 'make_a_scene']);
  assert.deepEqual(seen, [
    { event: 'loadoutChanged', id: 'c1', loadout: ['stapler', 'walk_it_off', 'shield_bash', 'make_a_scene'] },
    { event: 'levelUp', id: 'c1', level: 4, gained: 3 },
    { event: 'skillLearned', id: 'c1', skillId: 'make_a_scene' },
  ]);
});

test('a dead contestant gains levels and stays dead', () => {
  const { sim, me, body } = setup({}, { sandbox: false });
  sim.combat.hurt(body, { amount: 999, type: 'blunt', x: 0, z: 1 });
  awardXp(body.ctx, me, 100);
  assert.deepEqual([me.sheet.level, body.dead, body.hp, body.maxHp], [3, true, 0, 78]);
});

test('an award of nothing, or of no number, changes nothing', () => {
  const { me, body, seen } = setup();
  const before = structuredClone(me.sheet);
  for (const amount of [0, -5, NaN, Infinity, 1e300]) awardXp(body.ctx, me, amount);
  assert.deepEqual(me.sheet, before);
  assert.deepEqual(seen, []);
});

test('a new start on the floor keeps the sheet', () => {
  const { sim, me, body, bars } = setup();
  awardXp(body.ctx, me, 100);
  const sheet = structuredClone(me.sheet);
  body.hp = 3;
  sim.restartFloor();
  assert.deepEqual(me.sheet, sheet);
  assert.deepEqual(bars(), [78, 78, 40, 40, 40, 40]);
});

// ---- Uses --------------------------------------------------------------------------

const uses = (me, id) => me.sheet.skills[id];

test('a skill that lands four times over goes up a level, and says so once', () => {
  const { sim, me, body, seen } = setup({ race: null });
  dummyAt(sim, 0, 1.5);
  for (let i = 0; i < 3; i += 1) castFromStart(sim, 3);
  assert.deepEqual([uses(me, 'stapler'), me.derived.skillLevels.stapler, seen], [3, 1, []]);
  castFromStart(sim, 3);
  assert.deepEqual([uses(me, 'stapler'), me.derived.skillLevels.stapler], [4, 2]);
  assert.equal(body.mods.potency.stapler, 1.05);
  castFromStart(sim, 3);
  assert.deepEqual(seen, [{ event: 'skillLevelUp', id: 'c1', skillId: 'stapler', level: 2 }]);
});

test('one cast is one use, however much it hits and however often it lands', () => {
  const scene = setup({ race: null });
  const { sim, me, command } = scene;
  command({ type: 'setLoadout', slots: ['make_a_scene', 'localized_weather', null, null] });
  Object.assign(me.intent, { hasAim: true, aimX: 0, aimZ: 2 });
  const dummies = [dummyAt(sim, -0.5, 2), dummyAt(sim, 0.5, 2), dummyAt(sim, 0, 2.5)];
  const hits = [];
  sim.game.events.on('effectsLanded', (landed) => hits.push([landed.skillId, landed.hits]));
  castFromStart(sim, 0);
  assert.equal(uses(me, 'make_a_scene'), 1);
  castFromStart(sim, 1, 7);
  assert.equal(uses(me, 'localized_weather'), 1);
  assert.deepEqual(hits, [['make_a_scene', 3], ['localized_weather', 3]]);
  assert.ok(dummies.every(({ statuses }) => statuses.soaked), 'the rain fell on them all');
  assert.equal(sim.fields.zones.length, 0, 'the rain is over');
});

test('a miss is no use, and neither is a basic attack', () => {
  const { sim, me } = setup({ race: null });
  castFromStart(sim, 3);
  assert.equal(uses(me, 'stapler'), 0);
  dummyAt(sim, 0, 1);
  press(sim, 'attackPressed');
  stepFor(sim, 1);
  assert.equal(me.sheet.skills.attack, undefined);
});

test('in the office a skill is a use in a live room, and nowhere else', () => {
  const sim = createSim({ seed: 'uses', map: 'office' });
  const me = local(sim);
  let landed = 0;
  sim.game.events.on('effectsLanded', () => { landed += 1; });
  /** Walk It Off, which lands on its caster with no foe near. Whether it landed, and the uses so far. */
  const cast = () => {
    const before = landed;
    for (const id of Object.keys(me.cooldowns)) delete me.cooldowns[id];
    me.body.refreshBars({ fill: true });
    press(sim, 'skillPressed', me.sheet.loadout.indexOf('walk_it_off'));
    for (let i = 0; i < 60; i += 1) sim.game.step();
    return [landed - before, uses(me, 'walk_it_off')];
  };
  const { id } = sim.floor.dungeon.rooms.find(({ kind }) => kind === 'sealed');

  assert.deepEqual(cast(), [1, 0], 'in the lobby');
  openDoorOf(sim, id);
  assert.deepEqual([sim.rooms.roomAt(me.body), sim.rooms.byId(id).state], [null, 'hold']);
  assert.deepEqual(cast(), [1, 0], 'in the corridor, at a room on hold');
  enterRoom(sim, id);
  assert.deepEqual(cast(), [1, 1], 'in the live room');
  while (sim.rooms.byId(id).state !== 'cleared') {
    killMonsters(sim, id);
    sim.game.step();
  }
  assert.deepEqual(cast(), [1, 1], 'once it is cleared');
});

test('the practice room is a live room', () => {
  const { sim, me } = setup({}, { sandbox: false });
  dummyAt(sim, 0, 1.5);
  castFromStart(sim, 0);
  assert.equal(uses(me, 'stapler'), 1);
});

// ---- Gear --------------------------------------------------------------------------

test('gear put on and taken off moves a bar as far as its maximum', () => {
  const { body, command, bars } = setup({ gear: ['support_rock'] });
  command({ type: 'equip', slot: 'trinket1', gearId: null });
  assert.deepEqual(bars().slice(0, 2), [70, 70]);
  body.hp = 40;
  command({ type: 'equip', slot: 'trinket1', gearId: 'support_rock' });
  assert.deepEqual(bars().slice(0, 2), [56, 86]);
  command({ type: 'equip', slot: 'trinket1', gearId: null });
  assert.deepEqual(bars().slice(0, 2), [40, 70]);
});

test('taking gear off leaves a living body 1 Health at least', () => {
  const { body, command } = setup({ gear: ['support_rock'] });
  body.hp = 10;
  command({ type: 'equip', slot: 'trinket1', gearId: null });
  assert.equal(body.hp, 1);
});

/** A practice room wearing these trinkets or robe, and a way to take one off and put it back. */
function wearing(...gear) {
  const scene = setup({ gear });
  const slotOf = (gearId) => Object.entries(scene.me.sheet.equipped).find(([, id]) => id === gearId)?.[0];
  const slots = Object.fromEntries(gear.map((id) => [id, slotOf(id)]));
  const off = (slot) => scene.command({ type: 'equip', slot, gearId: null });
  const on = (slot, gearId) => scene.command({ type: 'equip', slot, gearId });
  return { ...scene, slot: slots[gear[0]], off, on };
}

/** Each bar with a piece that raises it, and what a sandbox gives it back in the step of a command. */
const SWAPS = [
  { bar: 'hp', gearId: 'support_rock', floor: 1, perStep: 0 },
  { bar: 'mp', gearId: 'starweave_robe', floor: 0, perStep: 6 / 60 },
  { bar: 'stamina', gearId: 'spare_lung', floor: 0, perStep: 0 },
];

const near = (actual, expected, label) => assert.ok(Math.abs(actual - expected) < 1e-9, `${label}: ${actual}, not ${expected}`);

test('taking gear off and putting it back gives a bar nothing, however often', () => {
  for (const { bar, gearId, floor, perStep } of SWAPS) {
    for (const above of [0, 3]) {
      const { body, slot, off, on } = wearing(gearId);
      body[bar] = floor + above;
      body.staminaIdle = 0; // no Stamina comes back for a while
      for (let swap = 1; swap <= 10; swap += 1) {
        off(slot);
        on(slot, gearId);
        near(body[bar], floor + above + perStep * 2 * swap, `${bar} from ${floor + above}, swap ${swap}`);
      }
    }
  }
});

test('what the floor cuts off comes out of the next rise', () => {
  const { body, slot, off, on, bars } = wearing('support_rock');
  body.hp = 10;
  off(slot);
  assert.deepEqual([...bars().slice(0, 2), body.owed.hp], [1, 70, 7]);
  on(slot, 'support_rock');
  assert.deepEqual([...bars().slice(0, 2), body.owed.hp], [10, 86, 0]);
});

test('Stamina got back while the gear is off is kept, and no more', () => {
  const { sim, body, slot, off, on } = wearing('spare_lung');
  body.stamina = 0;
  off(slot);
  stepFor(sim, 1);
  const got = body.stamina;
  assert.ok(got > 1 && got < 12, `${got}`);
  on(slot, 'spare_lung');
  near(body.stamina, got + 14 / 60, 'what was got back, and one more step of it');
});

test('a bar cut off twice before it rises owes both', () => {
  const { body, off, on, bars } = wearing('support_rock', 'support_rock');
  body.hp = 5;
  off('trinket1');
  off('trinket2');
  assert.deepEqual([...bars().slice(0, 2), body.owed.hp], [1, 70, 28]);
  on('trinket1', 'support_rock');
  assert.deepEqual([...bars().slice(0, 2), body.owed.hp], [1, 86, 12]);
  on('trinket2', 'support_rock');
  assert.deepEqual([...bars().slice(0, 2), body.owed.hp], [5, 102, 0]);
});

test('a fill clears what a bar owes', () => {
  const { me, body, slot, off, on } = wearing('support_rock');
  body.hp = 1;
  off(slot);
  assert.equal(body.owed.hp, 16);
  awardXp(body.ctx, me, 100); // two levels, which fill the bars
  assert.deepEqual(body.owed, { hp: 0, mp: 0, stamina: 0 });
  body.hp = 5;
  on(slot, 'support_rock');
  assert.equal(body.hp, 5 + 16);
});

test('a bar filled while the gear is off still owes', () => {
  const run = (swap) => {
    const { sim, body, slot, off, on, bars } = wearing('support_rock');
    body.hp = 10;
    if (swap) off(slot);
    sim.combat.heal(body, 69);
    if (swap) on(slot, 'support_rock');
    return bars().slice(0, 2);
  };
  assert.deepEqual(run(false), [79, 86]);
  assert.deepEqual(run(true), [79, 86]);
});

test('a bar that refills by itself while the gear is off never passes a twin that does not swap', () => {
  for (const { bar, gearId } of SWAPS.filter(({ bar: name }) => name !== 'hp')) {
    const [swapper, twin] = [wearing(gearId), wearing(gearId)];
    for (const { body } of [swapper, twin]) {
      body[bar] = 0;
      body.staminaIdle = 0;
    }
    let step = 0;
    const both = (value) => {
      swapper.command(value);
      twin.sim.game.step();
      step += 1;
      const [mine, theirs] = [swapper.body[bar], twin.body[bar]];
      assert.ok(mine <= theirs + 1e-9, `${bar} at step ${step}: ${mine} beside ${theirs}`);
    };
    both({ type: 'equip', slot: swapper.slot, gearId: null });
    const lower = bar === 'mp' ? swapper.body.maxMp : swapper.body.maxStamina;
    while (swapper.body[bar] < lower && step < 900) both(null);
    assert.equal(swapper.body[bar], lower, `${bar} never filled`);
    // Put back the moment the lower maximum is full, while the twin is still filling.
    assert.ok(twin.body[bar] < twin.body[bar === 'mp' ? 'maxMp' : 'maxStamina']);
    both({ type: 'equip', slot: swapper.slot, gearId });
    for (let i = 0; i < 300; i += 1) both(null);
  }
});

test('the dead owe nothing and stay at 0 Health', () => {
  const { sim, me, body, slot } = wearing('support_rock');
  sim.combat.hurt(body, { amount: 999, type: 'blunt', x: 0, z: 1 });
  const rock = me.sheet;
  changeSheet(body.ctx, me, equip(me.sheet, slot, null));
  assert.deepEqual([body.hp, body.owed], [0, { hp: 0, mp: 0, stamina: 0 }]);
  changeSheet(body.ctx, me, rock);
  assert.deepEqual([body.hp, body.maxHp, body.owed.hp], [0, 86, 0]);
});

test('what a bar owes is part of the state', () => {
  const { sim, body, slot, off } = wearing('support_rock');
  body.hp = 1;
  off(slot);
  assert.equal(snapshotSim(sim).game.contestants[0].body.owed.hp, 16);
  const hash = hashSim(sim);
  body.owed.hp = 0;
  assert.notEqual(hashSim(sim), hash);
});

test('a skill that gear gives goes with the gear, cast or cooling', () => {
  for (const wait of ['windup', 'cooling']) {
    const { sim, me, body, seen, command } = setup({ gear: ['tide_staff'] });
    command({ type: 'equip', slot: 'weapon', gearId: null });
    command({ type: 'equip', slot: 'weapon', gearId: 'tide_staff' });
    command({ type: 'setLoadout', slots: ['damp_smite', 'stapler', null, null] });
    press(sim, 'skillPressed', 0);
    sim.game.step();
    assert.equal(me.cast.skillId, 'damp_smite');
    if (wait === 'cooling') stepFor(sim, 1);
    seen.length = 0;
    command({ type: 'equip', slot: 'weapon', gearId: null });
    assert.deepEqual(me.sheet.loadout, [null, 'stapler', null, null]);
    assert.deepEqual([me.cast, body.hold, body.castPose], [null, null, null], wait);
    const cancelled = { event: 'skillCancelled', id: 'c1', skillId: 'damp_smite', phase: 'windup' };
    const changed = { event: 'loadoutChanged', id: 'c1', loadout: [null, 'stapler', null, null] };
    assert.deepEqual(seen, wait === 'windup' ? [cancelled, changed] : [changed]);
    assert.ok(me.cooldowns.damp_smite > 0);
    stepFor(sim, 10);
    assert.equal(me.cooldowns.damp_smite, 0);
    sim.game.state();
  }
});

test('a weapon changed in the pause after a swing gives its own next step', () => {
  const { sim, body, command } = setup({ gear: ['dull_dagger'] });
  command({ type: 'equip', slot: 'weapon', gearId: null });
  press(sim, 'attackPressed');
  sim.game.step();
  const fists = body.attack.record;
  command({ type: 'equip', slot: 'weapon', gearId: 'dull_dagger' });
  assert.equal(body.attack.record, fists, 'the swing under way goes on as it began');
  while (body.attack) sim.game.step();
  press(sim, 'attackPressed');
  sim.game.step();
  const blade = swingsFor({ kind: 'blade', type: 'sharp', stat: 'brawn', power: 1.02, pace: 0.85 });
  assert.equal(body.attack.step, 1);
  assert.equal(body.attack.record, blade[1]);
});

// ---- Commands ----------------------------------------------------------------------

test('spendPoints raises stats, and teaches what they earn', () => {
  const { me, body, seen, command } = setup({ level: 3 });
  command({ type: 'spendPoints', points: { brawn: 2 } });
  assert.deepEqual([me.sheet.unspent, me.sheet.stats.brawn, body.stats.brawn], [4, 7, 8]);
  assert.deepEqual(seen, [
    { event: 'loadoutChanged', id: 'c1', loadout: ['stapler', 'walk_it_off', 'gravity_assist', null] },
    { event: 'skillLearned', id: 'c1', skillId: 'gravity_assist' },
  ]);
});

test('spendPoints and equip may come during a cast', () => {
  const { sim, me, command } = setup({ level: 3, gear: ['support_rock'] });
  press(sim, 'skillPressed', 0);
  sim.game.step();
  command({ type: 'spendPoints', points: { grit: 1 } });
  command({ type: 'equip', slot: 'trinket1', gearId: null });
  assert.deepEqual([me.sheet.unspent, me.sheet.equipped, me.cast?.skillId], [5, {}, 'stapler']);
});

test('a command that is not allowed changes nothing and is refused', () => {
  const malformed = [
    { type: 'spendPoints' },
    { type: 'spendPoints', points: null },
    { type: 'spendPoints', points: 'brawn' },
    { type: 'spendPoints', points: [1] },
    { type: 'spendPoints', points: { luck: 1 } },
    { type: 'spendPoints', points: JSON.parse('{"__proto__": 1}') },
    { type: 'spendPoints', points: { brawn: 7 } },
    { type: 'equip' },
    { type: 'equip', slot: 'tail', gearId: 'support_rock' },
    { type: 'equip', slot: '__proto__', gearId: null },
    { type: 'equip', slot: ['trinket1'], gearId: null },
    { type: 'equip', slot: 'trinket2', gearId: '__proto__' },
    { type: 'equip', slot: 'trinket2', gearId: ['support_rock'] },
    { type: 'equip', slot: 'trinket2', gearId: 'ember_charm' },
    { type: 'equip', slot: 'trinket2' },
    { type: 'setLoadout' },
    { type: 'setLoadout', slots: 'stapler' },
    { type: 'setLoadout', slots: [['stapler'], null, null, null] },
    { type: 'setLoadout', slots: ['__proto__', null, null, null] },
    { type: 'setLoadout', slots: ['attack', null, null, null] },
    // Plain JSON that cannot be read as a string.
    { type: 'setLoadout', slots: [{ toString: 1, valueOf: 1 }, null, null, null] },
  ];
  const { me, seen, command } = setup({ level: 3, gear: ['support_rock'] });
  const before = structuredClone(me.sheet);
  for (const value of malformed) {
    seen.length = 0;
    command(value);
    const reason = { spendPoints: 'points', equip: 'gear', setLoadout: 'slots' }[value.type];
    assert.deepEqual(seen, [{ event: 'commandRejected', id: 'c1', type: value.type, reason }], JSON.stringify(value));
    assert.deepEqual(me.sheet, before, JSON.stringify(value));
  }
});

test('a slot that cannot be read as a string is refused once, and the game goes on', () => {
  const { sim, me, seen, command } = setup();
  command(JSON.parse('{"type":"setLoadout","slots":[{"toString":1,"valueOf":1},null,null,null]}'));
  const { tick } = sim.game;
  sim.game.step();
  assert.deepEqual(seen, [{ event: 'commandRejected', id: 'c1', type: 'setLoadout', reason: 'slots' }]);
  assert.deepEqual([sim.game.tick, me.intent.command], [tick + 1, null]);
});

test('outside a sandbox no points are spent away from a cot, and no gear changed during a cast', () => {
  const { sim, me, seen, command } = setup({ level: 3, gear: ['support_rock'] }, { sandbox: false });
  const before = structuredClone(me.sheet);
  command({ type: 'spendPoints', points: { brawn: 1 } });
  press(sim, 'skillPressed', 0);
  sim.game.step();
  command({ type: 'equip', slot: 'trinket1', gearId: null });
  assert.deepEqual(seen.map(({ event, type, reason }) => [event, type, reason]),
    [['commandRejected', 'spendPoints', 'away'], ['commandRejected', 'equip', 'casting']]);
  assert.deepEqual(me.sheet, before);
  stepFor(sim, 1);
  command({ type: 'equip', slot: 'trinket1', gearId: null });
  assert.deepEqual(me.sheet.equipped, {});
});

// ---- Gear while something is running ----------------------------------------------

test('gear that empties a slot says the loadout changed, and other gear does not', () => {
  const { me, seen, command } = setup({ gear: ['rain_whistle', 'support_rock'] });
  command({ type: 'equip', slot: 'trinket2', gearId: null });
  assert.deepEqual(seen, []);
  command({ type: 'setLoadout', slots: ['stapler', 'localized_weather', null, null] });
  seen.length = 0;
  command({ type: 'equip', slot: 'trinket1', gearId: null });
  assert.deepEqual(me.sheet.loadout, ['stapler', null, null, null]);
  assert.deepEqual(seen, [{ event: 'loadoutChanged', id: 'c1', loadout: ['stapler', null, null, null] }]);
});

test('gear taken off during a timed heal lowers the bar and leaves the heal running', () => {
  const { sim, body, command } = setup({ gear: ['gambeson'] });
  assert.equal(body.maxHp, 97);
  body.hp = 50;
  sim.combat.heal(body, 40, 4);
  stepFor(sim, 1);
  assert.equal(body.hp, 60);
  command({ type: 'equip', slot: 'body', gearId: null });
  assert.deepEqual([body.hp, body.maxHp], [33, 70]);
  stepFor(sim, 3);
  assert.deepEqual([body.hp, body.regen], [63, null]);

  // And it stops at the new maximum.
  command({ type: 'equip', slot: 'body', gearId: 'gambeson' });
  body.hp = 90;
  sim.combat.heal(body, 40, 4);
  command({ type: 'equip', slot: 'body', gearId: null });
  stepFor(sim, 4);
  assert.deepEqual([body.hp, body.maxHp, body.regen], [70, 70, null]);
});

test('a zone outlives the gear that gave its skill', () => {
  const { sim, me, command } = setup({ gear: ['rain_whistle'] });
  const inside = dummyAt(sim, 0, 3);
  command({ type: 'setLoadout', slots: ['localized_weather', null, null, null] });
  castFromStart(sim, 0, 0.6);
  assert.equal(sim.fields.zones.length, 1);
  command({ type: 'equip', slot: 'trinket1', gearId: null });
  assert.deepEqual([me.derived.known.includes('localized_weather'), me.sheet.loadout[0]], [false, null]);
  sim.combat.removeStatus(inside, 'soaked');
  stepFor(sim, 1);
  assert.equal(sim.fields.zones.length, 1);
  assert.equal(Object.hasOwn(inside.statuses, 'soaked'), true, 'it rains still');
  stepFor(sim, 6);
  assert.equal(sim.fields.zones.length, 0);
});

test('the body holds its own copy of what the perks change', () => {
  const { me, body } = setup({ race: 'gargoyle' });
  assert.deepEqual(body.mods, me.derived.mods);
  assert.notEqual(body.mods, me.derived.mods);
  assert.notEqual(body.mods.dealt, me.derived.mods.dealt);
});

test('what a bar owes is forgotten at death', () => {
  const { sim, body, command } = setup({ gear: ['gambeson'] });
  body.hp = 10;
  command({ type: 'equip', slot: 'body', gearId: null });
  assert.deepEqual([body.hp, body.owed.hp], [1, 18]);
  sim.combat.hurt(body, { amount: 999, type: 'blunt', x: 0, z: 1 });
  assert.deepEqual(body.owed, { hp: 0, mp: 0, stamina: 0 });
});

// ---- State -------------------------------------------------------------------------

test('the state tells of the sheet', () => {
  const { sim } = setup({ level: 4, gear: ['tide_staff'] });
  const [entry] = sim.game.state().contestants;
  assert.deepEqual(
    [entry.race, entry.cls, entry.level, entry.xp, entry.unspent, entry.loadout],
    ['human', null, 4, 0, 9, ['stapler', 'walk_it_off', 'make_a_scene', null]],
  );
  assert.deepEqual(entry.known, ['stapler', 'walk_it_off', 'make_a_scene', 'damp_smite']);
  assert.deepEqual(entry.skillLevels, {
    attack: 1, stapler: 1, walk_it_off: 1, make_a_scene: 1, damp_smite: 1,
  });
});

test('a snapshot holds the whole sheet as plain data, and the hash notices it', () => {
  const { sim, me } = setup({ gear: ['support_rock'] });
  const [snap] = snapshotSim(sim).game.contestants;
  assert.deepEqual(snap.sheet, me.sheet);
  assert.notEqual(snap.sheet, me.sheet);
  assert.deepEqual(JSON.parse(JSON.stringify(snap)), snap);
  const hash = hashSim(sim);
  me.sheet = { ...me.sheet, gold: 5 };
  assert.notEqual(hashSim(sim), hash);
});

test('the same awards, uses and commands give the same state', () => {
  const run = () => {
    const { sim, me, body, command } = setup({ gear: ['support_rock'], level: 3 });
    dummyAt(sim, 0, 1.5);
    const hashes = [];
    for (let i = 0; i < 6; i += 1) {
      castFromStart(sim, 0);
      awardXp(body.ctx, me, 25);
      command({ type: 'spendPoints', points: { grit: 1 } });
      command({ type: 'equip', slot: 'trinket1', gearId: i % 2 ? 'support_rock' : null });
      hashes.push(hashSim(sim));
    }
    return hashes;
  };
  assert.deepEqual(run(), run());
});

test('createSim with no sandbox needs no contestant', () => {
  const me = local(createSim({ seed: 'bare' }));
  assert.deepEqual([me.sheet.race, me.sheet.level, me.sheet.loadout],
    [null, 1, ['stapler', 'walk_it_off', null, null]]);
});
