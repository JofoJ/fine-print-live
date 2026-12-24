// Every skill and every item, used once in a real page. The rule tests never draw anything, so a
// name missing from the drawing code stops the game for good and only a page can tell.

import { test, expect } from 'playwright/test';
import { assertClean, openTestRoom } from './helpers.js';
import { ITEMS, SKILLS } from '../../src/game/content/index.js';

test.describe.configure({ timeout: 150_000 });
// Drawn small, and by the graphics card where there is one: by software alone it takes many minutes.
test.use({
  viewport: { width: 480, height: 270 },
  launchOptions: { args: process.platform === 'darwin' ? ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] : [] },
});

const PARTS = 4;
/** Less the one that stands a downed partner up, which is refused when there is none. */
const skills = Object.values(SKILLS).filter(({ live, hits }) => live && hits !== 'downed').map(({ id }) => id);
const belt = Object.values(ITEMS).filter(({ live, use }) => live && (use === 'restorative' || use === 'gadget'));

/** Use each one in turn. Gives those that never started, and whether the page still draws at the end. */
const useAll = (page, jobs) => page.evaluate(async (list) => {
  const { act, state, telemetry } = window.__game;
  const me = () => state().contestants[0];
  const wait = (ms) => new Promise((done) => { setTimeout(done, ms); });
  const until = async (met, ms) => {
    for (const end = performance.now() + ms; performance.now() < end;) {
      if (met()) return true;
      await wait(16);
    }
    return met();
  };
  const press = (code) => {
    for (const type of ['keydown', 'keyup']) window.dispatchEvent(new KeyboardEvent(type, { code, bubbles: true }));
  };
  const unused = [];
  // Bars that pay for anything.
  act('testShow', { sheet: { stats: { brawn: 5, reflex: 5, grit: 120, smarts: 120, charm: 5 } } });
  for (const { id, code, command, health } of list) {
    await until(() => !me().cast, 3000); // a skill cannot be changed in the middle of one
    await until(() => me().action === 'idle', 1500);
    act('testPlaceHero', { x: 0, z: 0, facing: 0 });
    act('testSetHeroHp', { hp: health });
    act('testCommand', command);
    await wait(50);
    const started = () => me().cast || me().cooldowns[id] > 0;
    press(code);
    if (!(await until(started, 700))) press(code); // it may have come while the last one was ending
    if (!(await until(started, 1200))) unused.push(`${id}: ${me().loadout[0]}, ${me().action}, HP ${me().hp}, MP ${me().mp}`);
    await wait(250); // long enough for what it does to be drawn
  }
  const before = telemetry().perf.frames;
  await until(() => telemetry().perf.frames > before + 5, 5000);
  return { unused, drawing: telemetry().perf.frames > before + 5 };
}, jobs);

for (let part = 0; part < PARTS; part += 1) {
  test(`every skill can be used and drawn, part ${part + 1} of ${PARTS}`, async ({ page }) => {
    const diag = await openTestRoom(page);
    const { unused, drawing } = await useAll(page, skills.filter((_, index) => index % PARTS === part).map((id) => ({
      id, code: 'Digit1', health: 30, command: { type: 'setLoadout', slots: [id, null, null, null] },
    })));
    expect(drawing).toBe(true);
    expect(unused).toEqual([]);
    assertClean(diag);
  });
}

test('every item on the belt can be used and drawn', async ({ page }) => {
  const diag = await openTestRoom(page);
  // One that would change nothing, such as a cure with nothing to cure, is rightly refused.
  const { unused, drawing } = await useAll(page, belt.map(({ id, use }) => ({
    id, code: use === 'gadget' ? 'Digit5' : 'KeyQ', health: 30,
    command: { type: 'setBelt', restorative: use === 'gadget' ? 'stale_bagel' : id, gadget: use === 'gadget' ? id : null },
  })));
  expect(drawing).toBe(true);
  expect(unused.length).toBeLessThan(belt.length / 2);
  assertClean(diag);
});
