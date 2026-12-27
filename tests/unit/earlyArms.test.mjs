// How each kind of weapon that only Live has plays, swung by a contestant at dummies.

import test from 'node:test';
import assert from 'node:assert/strict';

import { changeSheet } from '../../src/game/contestants.js';
import { GEAR } from '../../src/game/content/index.js';
import { EARLY_WEAPONS } from '../../src/game/content/live/earlyArms.js';
import { addGear, equip, newSheet } from '../../src/game/sheet.js';
import { hashSim } from '../../src/game/stateHash.js';
import { gearLines, offerChanges } from '../../src/shell/panels/words.js';
import { local, openRoom, practiceSim, press } from './helpers.mjs';

/** The open room with this in hand at the origin, facing +z, and dummies that cannot be killed at these spots. */
function armed(gearId, spots) {
  const sim = practiceSim();
  openRoom(sim);
  const me = local(sim);
  changeSheet(me.body.ctx, me, equip(addGear(newSheet(), gearId), 'weapon', gearId));
  const dummies = spots.map(([x, z]) => sim.combat.byId(sim.combat.spawnDummy({ x, z, hp: 9000 }).id));
  const hits = [];
  sim.game.events.on('hit', ({ targetId, comboStep }) => hits.push({ at: dummies.findIndex(({ id }) => id === targetId), step: comboStep }));
  /** Swing up to the step given, with every dummy back in its place for the last, and wait until all has landed. */
  const swing = (step) => {
    for (let i = 0; i <= step; i += 1) {
      dummies.forEach((dummy, n) => Object.assign(dummy, { x: spots[n][0], z: spots[n][1], vx: 0, vz: 0 }));
      if (i === step) hits.length = 0;
      press(sim, 'attackPressed');
      sim.game.step();
      assert.equal(me.body.attack?.step, i);
      for (let tick = 0; tick < 200 && me.body.attack; tick += 1) sim.game.step();
    }
    for (let tick = 0; tick < 90; tick += 1) sim.game.step();
    return hits.map(({ at }) => at).sort();
  };
  return { sim, me, dummies, swing };
}

test('a flail hits whoever stands behind as well', () => {
  assert.deepEqual(armed('bell_flail', [[0, 1.3], [0, -1.3], [1.3, 0]]).swing(0), [0, 1, 2]);
  assert.deepEqual(armed('dull_dagger', [[0, 1.3], [0, -1.3], [1.3, 0]]).swing(0), [0]);
});

test('twin blades hit twice a swing', () => {
  assert.deepEqual(armed('paired_fangs', [[0, 1]]).swing(0), [0, 0]);
});

test('a disc hits a line of them on the way out, and again on the way back', () => {
  assert.deepEqual(armed('loyal_disc', [[0, 1.6], [0, 3.2]]).swing(0), [0, 0, 1, 1]);
});

test('a leash reaches further than a pike, and its third swing fetches', () => {
  const far = [[0, 2.9]];
  assert.deepEqual(armed('distant_pike', far).swing(0), []);
  const { me, swing, dummies: [dummy] } = armed('astral_leash', far);
  assert.deepEqual(swing(0), [0]);
  assert.deepEqual(swing(2), [0]);
  assert.ok(dummy.z - me.body.z < 1.3, `it is ${dummy.z - me.body.z} off`);
});

test('a maul\'s third hit is felt by whoever it missed, once', () => {
  const out = [[0, 4.4], [-1.9, -0.4]]; // By the third, three steps forward have been taken.
  const { swing } = armed('seismic_maul', out);
  assert.deepEqual(swing(0), []);
  assert.deepEqual(swing(2), [0, 1]);
});

test('a blunderbuss hits with more of its shots from close by', () => {
  const [near, far] = [1, 3.1].map((z) => armed('star_blunderbuss', [[0, z]]).swing(0).length);
  assert.ok(near > far && far >= 1, `${near} near, ${far} far`);
});

test('each new weapon swings the same twice from the same start', () => {
  for (const id of Object.keys(EARLY_WEAPONS)) {
    const [one, other] = [0, 1].map(() => {
      const { sim, swing } = armed(id, [[0, 1.2], [0.6, 2]]);
      swing(2);
      return hashSim(sim);
    });
    assert.equal(one, other, id);
  }
});

test('a weapon says what it is for in a line, and what it changes in reach and speed', () => {
  for (const id of Object.keys(EARLY_WEAPONS)) {
    assert.ok(GEAR[id].name.length <= 26, id);
    assert.doesNotMatch(gearLines(id)[0], /^Weapon/);
  }
  const by = (sheet, id) => Object.fromEntries(offerChanges(sheet, id).map(({ label, by: change }) => [label, change]));
  assert.equal(newSheet().gear.seismic_maul, undefined, 'it is on offer, not in the pack');
  const fists = by(newSheet(), 'seismic_maul');
  assert.ok(fists.Reach > 0 && fists.Speed < 0 && fists.Attack > 0, JSON.stringify(fists));
  const holding = equip(addGear(newSheet(), 'starter_club'), 'weapon', 'starter_club');
  const fangs = by(holding, 'paired_fangs');
  assert.ok(fangs.Reach < 0 && fangs.Speed > 50, JSON.stringify(fangs));
});
