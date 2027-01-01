// What the HUD keeps between frames, read back from a canvas that draws nothing.

import test from 'node:test';
import assert from 'node:assert/strict';

import { Hud } from '../../src/render/hud.js';
import { drawSeason } from '../../src/game/season.js';
import { createSim } from '../../src/game/sim.js';
import { local, practiceSim } from './helpers.mjs';

test('a new run clears a running flash of the skill bar', () => {
  const sim = practiceSim();
  const canvas = { width: 1280, height: 720, getContext: () => ({}) };
  const hud = new Hud({ canvas, game: sim.game, isHidden: () => false });
  const flashes = () => hud.getInfo().skills.map(({ flash }) => flash);

  sim.game.events.emit('hastened', { id: local(sim).id, seconds: 1 });
  assert.deepEqual(flashes(), [0.4, 0.4, 0, 0]);
  sim.game.events.emit('runStarted', { seed: sim.game.runSeed });
  assert.deepEqual(flashes(), [0, 0, 0, 0]);
});

/** A canvas context that keeps every rectangle filled on it, text included, as [left, top, right, bottom]. */
function recorder() {
  const filled = [];
  const fillRect = (x, y, width, height) => filled.push([x, y, x + width, y + height]);
  const createRadialGradient = () => ({ addColorStop() {} });
  const createLinearGradient = createRadialGradient;
  const nothing = () => {};
  const ctx = new Proxy({ fillRect, createRadialGradient, createLinearGradient }, { get: (own, key) => own[key] ?? nothing });
  return { ctx, filled };
}
const meet = (a, b) => a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1];

// The two sizes the browser tests play at, and a phone held upright.
for (const [width, height] of [[1280, 720], [640, 360], [375, 812]]) {
  test(`at ${width} x ${height} the audience shares the screen with everything else`, () => {
    const sim = createSim({ seed: 'hud', map: 'office' });
    const { game } = sim;
    const me = local(sim);
    const { ctx, filled } = recorder();
    const canvas = { clientWidth: width, clientHeight: height, getContext: () => ctx };
    let pointer = null;
    const hud = new Hud({ canvas, game, isHidden: () => false, pointer: () => pointer });
    // What the audience drew in a frame, and what everything else did, but for what covers the whole screen.
    const drawAudience = hud.audience.draw.bind(hud.audience);
    let range = null;
    hud.audience.draw = (...args) => {
      const from = filled.length;
      const box = drawAudience(...args);
      range = [from, filled.length];
      return box;
    };
    const frame = (what, { quiet = false } = {}) => {
      filled.length = 0;
      hud.render();
      const audience = filled.slice(...range);
      const rest = [...filled.slice(0, range[0]), ...filled.slice(range[1])]
        .filter(([left, , right]) => left > 0 || right < width);
      assert.ok(rest.length > 0, what);
      assert.equal(audience.length === 0, quiet, `${what}: the corner is used only while there is something to say`);
      assert.ok(audience.every(([left, , right]) => left >= 0 && right <= width), `${what}: off the screen`);
      const over = rest.filter((one) => audience.some((other) => meet(one, other)));
      assert.deepEqual(over, [], `${what}: under or over the audience`);
    };

    frame('the title', { quiet: true });
    // As much as there can be to say: a following of 18 floors, statuses, a boss, a combo, a toast and a named skill.
    Object.assign(me.audience, { viewers: 54321, subscribers: 74999, pending: 1234 });
    Object.assign(game, { tick: 600, time: 10 });
    for (const kind of ['first', 'death', 'overkill']) {
      game.tick += 1;
      game.events.emit('highlight', { id: me.id, kind, gained: 1234 });
    }
    for (const id of ['demoralized', 'burning', 'soaked']) sim.combat.applyStatus(me.body, id, 12);
    game.boss = { name: 'The Regional Manager', hp: 300, maxHp: 360, x: 0, z: 0 };
    game.events.emit('combo', { name: 'Kicked While Down' });
    game.events.emit('hastened', { id: me.id, seconds: 1 });
    me.derived.skillLevels.stapler = 9;
    const [slot] = hud.getInfo().skillSlots;
    pointer = { x: slot.x + 2, y: slot.y + 2 };
    const { audience, skills, visibleText } = hud.getInfo();
    assert.deepEqual([audience.highlights.length, skills[0].hovered, skills[0].flash > 0], [3, true, true]);
    assert.ok(visibleText.some((text) => text.endsWith('\u00b7 9')), 'the level is on the nameplate');
    frame('a fight');

    // A season's crowd and its dares, which no boss is ever there for.
    game.boss = null;
    game.season = { ...drawSeason('hud', 1), vote: { lean: -0.6 }, dare: { id: 'dodge', count: 1, time: 0, state: 'open' } };
    const season = hud.getInfo().audience;
    assert.equal(season.crowd.lean, -0.6);
    assert.deepEqual(season.dare.map(({ text }) => text), ['VEX HALLORAN DARES YOU', 'DODGE THROUGH 2 ATTACKS 1/2', '+50% ENCORE']);
    frame('a vote and a dare');
    Object.assign(game.season, { vote: null, verdict: 'crowd_favorite', dare: { ...game.season.dare, state: 'met' } });
    game.events.emit('dareMet', {});
    assert.equal(hud.getInfo().audience.crowd.text, 'NEXT FIGHT: CROWD FAVORITE');
    assert.deepEqual(hud.getInfo().audience.dare.map(({ text }) => text), ['DARE MET', '+50% ENCORE']);
    frame('what was voted for, and a dare met');
  });
}

test('the practice room shows no audience, sandbox or not', () => {
  for (const sandbox of [false, true]) {
    const sim = practiceSim({ sandbox });
    const { ctx } = recorder();
    const hud = new Hud({ canvas: { clientWidth: 1280, clientHeight: 720, getContext: () => ctx }, game: sim.game, isHidden: () => false });
    hud.render();
    const { audience, visibleText } = hud.getInfo();
    assert.equal(audience, null);
    assert.ok(!visibleText.some((text) => /VIEWERS|SUBSCRIBERS/.test(text)));
  }
});
