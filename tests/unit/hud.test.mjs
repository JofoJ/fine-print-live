// What the HUD keeps between frames, read back from a canvas that draws nothing.

import test from 'node:test';
import assert from 'node:assert/strict';

import { comfort } from '../../src/render/comfort.js';
import { Hud } from '../../src/render/hud.js';
import { drawSeason } from '../../src/game/season.js';
import { drawTideDial } from '../../src/render/hud/tideDial.js';
import { changeSheet } from '../../src/game/contestants.js';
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

// The same, the widths either side of where it says less, and one wide enough for the largest scale.
for (const [width, height] of [[1280, 720], [640, 360], [375, 812], [500, 700], [530, 700], [629, 700], [630, 700], [790, 500], [1600, 700]]) {
  for (const large of [false, true]) {
    test(`at ${width} x ${height} the tide's dial is clear of everything else, ${large ? 'in large text' : 'in plain text'}`, (t) => {
      t.after(() => { comfort.large = false; });
      comfort.large = large;
      const sim = createSim({ seed: 'hud', map: 'office' });
      const { game } = sim;
      const me = local(sim);
      const { ctx, filled } = recorder();
      const hud = new Hud({ canvas: { clientWidth: width, clientHeight: height, getContext: () => ctx }, game, isHidden: () => false });
      const draw = () => { filled.length = 0; hud.render(); return [...filled]; };
      Object.assign(me.audience, { viewers: 54321, subscribers: 74999, pending: 1234 });
      Object.assign(game, { tick: 600, time: 10 });
      game.gold = 99999;
      me.sheet.banked = 99999;
      for (const kind of ['first', 'death', 'overkill']) {
        game.tick += 1;
        game.events.emit('highlight', { id: me.id, kind, gained: 1234 });
      }
      for (const id of ['demoralized', 'burning', 'soaked']) sim.combat.applyStatus(me.body, id, 12);
      game.boss = { name: 'The High Tide', hp: 300, maxHp: 360, x: 0, z: 0 };
      game.events.emit('combo', { name: 'Kicked While Down' });
      assert.equal(hud.getInfo().tide, null);
      draw();
      assert.equal(hud.dialBottom, 0);
      for (const [phase, clock] of [['low', 23.2], ['rising', 4], ['high', 21.6], ['falling', 2]]) {
        game.tide = { phase, clock };
        const drawn = draw();
        const { tide, visibleText } = hud.getInfo();
        assert.ok(tide.endsWith(` ${Math.ceil(clock)}`) && visibleText.includes(tide), tide);
        const panel = drawn.find(([left, , , bottom]) => left === 8 && bottom === hud.dialBottom);
        assert.ok(panel && panel[2] < width, 'the dial is drawn, and on the screen');
        // What meets its panel is what the dial draws by itself, and nothing more.
        const alone = recorder();
        drawTideDial(alone.ctx, game.tide, { left: 8, top: panel[1], width, scale: hud.lastLayout.dialScale, pad: 8, time: game.time });
        const here = drawn.filter((one) => meet(one, panel) && (one[0] > 0 || one[2] < width));
        assert.deepEqual(here, alone.filled, `${tide}: something runs into it`);
      }
    });
  }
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

/** The HUD of a contestant with One-Trick Contract, `loadout` on the first bar and `spare` on the other, all cooling. */
function oneTrick({ perks = ['one_trick_contract'], loadout = ['stapler', 'walk_it_off', null, null], spare = [null, null, null, null], width = 1280, height = 720 } = {}) {
  const sim = practiceSim();
  const me = local(sim);
  changeSheet(me.body.ctx, me, { ...me.sheet, skills: { stapler: 0, walk_it_off: 0 }, loadout, spare, subscriberPerks: perks });
  Object.assign(me.cooldowns, { stapler: 5, walk_it_off: 5 });
  const { ctx, filled } = recorder();
  const at = { pointer: null };
  const hud = new Hud({ canvas: { clientWidth: width, clientHeight: height, getContext: () => ctx }, game: sim.game, isHidden: () => false, pointer: () => at.pointer });
  const pointTo = ({ x, y }) => { at.pointer = { x: x + 2, y: y + 2 }; };
  return { me, hud, filled, pointTo, paces: () => hud.getInfo().skills.map(({ pace }) => pace) };
}

test('a cooling skill says when a perk makes it come back slower or faster', () => {
  const { me, hud, paces } = oneTrick();
  assert.deepEqual(paces(), ['X2', '1/2', null, null]);
  assert.ok(['X2', '1/2'].every((text) => hud.getInfo().visibleText.includes(text)));
  me.cooldowns.walk_it_off = 0;
  assert.deepEqual(paces(), ['X2', null, null, null], 'nothing is slow about a skill that is ready');
});

test('no skill says so without the perk, or held up by a trick that hits nobody', () => {
  assert.deepEqual(oneTrick({ perks: [] }).paces(), [null, null, null, null]);
  assert.deepEqual(oneTrick({ loadout: ['walk_it_off', 'stapler', null, null] }).paces(), ['X2', null, null, null]);
});

test('a skill under the mouse names the perk that changes its pace, cooling or not, on either bar', () => {
  const { me, hud, pointTo } = oneTrick();
  const [, second] = hud.getInfo().skillSlots;
  assert.ok(!hud.getInfo().visibleText.includes('ONE-TRICK CONTRACT: 1/2 SPEED'));
  pointTo(second);
  assert.ok(hud.getInfo().visibleText.includes('ONE-TRICK CONTRACT: 1/2 SPEED'));
  me.cooldowns.walk_it_off = 0;
  assert.ok(hud.getInfo().visibleText.includes('ONE-TRICK CONTRACT: 1/2 SPEED'));

  const other = oneTrick({ loadout: ['stapler', null, null, null], spare: ['walk_it_off', null, null, null] });
  other.hud.render();
  const [slot] = other.hud.skillBar.spare(other.hud.game.state(), other.hud.lastLayout).slots;
  other.pointTo(slot);
  assert.ok(other.hud.getInfo().visibleText.includes('ONE-TRICK CONTRACT: 1/2 SPEED'));
});

for (const [width, height] of [[1280, 720], [640, 360], [375, 812]]) {
  test(`at ${width} x ${height} what a perk does to a skill stays on the screen`, () => {
    const { hud, filled, pointTo } = oneTrick({ width, height });
    for (const slot of hud.getInfo().skillSlots.slice(0, 2)) {
      pointTo(slot);
      filled.length = 0;
      hud.render();
      const over = filled.filter(([left, , right]) => (left < 0 || right > width) && !(left <= 0 && right >= width));
      assert.deepEqual(over, []);
    }
  });
}
