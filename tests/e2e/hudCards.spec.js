import { test as base, expect as baseExpect } from 'playwright/test';
import { assertClean, attachDiagnostics, openFile, openTestRoom, startGameServer, visibleText } from './helpers.js';
import { reelPlaces } from '../../src/shell/reelBuilds.js';
import { CLASSES } from '../../src/game/content/index.js';
import { FLOORS } from '../../src/world/floors/index.js';

const LAST = Math.max(...Object.keys(FLOORS).map(Number));
const lastBoss = reelPlaces().find(({ floor, startAt }) => floor === LAST && startAt === 'boss').name;

const expect = baseExpect.configure({ timeout: 20_000 });
base.describe.configure({ timeout: 90_000 });

const test = base.extend({
  server: async ({}, use) => {
    const server = await startGameServer();
    await use(server);
    await server.close();
  },
});

const ui = (page, name) => page.locator(`[data-ui="${name}"]`);
const readout = (page) => page.evaluate(() => window.__game.telemetry().ui);
const floorOf = (page) => page.evaluate(() => ({ gameState: window.__game.state().gameState, floor: window.__game.state().floorNumber }));

/** Stand on the stairs of a floor with nobody left on it, until the card comes up. */
const finishFloor = (page) => page.evaluate(() => {
  const { act, telemetry } = window.__game;
  act('testClearEnemies');
  act('testOpenAllDoors');
  const { x, z } = telemetry().interactables.stairs;
  act('testPlaceHero', { x: x + 1.3, z });
  act('advance', { seconds: 0.1 });
  act('testPlaceHero', { x, z });
  act('advance', { seconds: 5 });
});

test('the floor has a name, and the strip shows the level and the belt', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  const diag = await openFile(page, { query: '?seed=strip&floor=2', map: 'office' });
  await expect(ui(page, 'floor-title')).toContainText('The Lido Deck');
  const { strip } = await readout(page);
  expect(strip).toMatchObject({ level: 'Level 1', className: 'Unsigned' });
  expect(strip.belt[0]).toBe('Q 2');
  await expect(ui(page, 'floor-title')).toBeHidden();
  assertClean(diag);
});

test('the strip has room for the name of every class, alone and with another, at any level and size', async ({ page }) => {
  const diag = await openFile(page, { query: '?seed=strip', map: 'office' });
  const classes = Object.values(CLASSES).filter(({ live }) => live).map(({ id }) => id);
  expect(classes).toHaveLength(24);
  for (const large of [false, true]) {
    await page.evaluate((on) => document.documentElement.classList.toggle('large-text', on), large);
    for (const [width, height] of [[375, 812], [768, 1024], [1024, 600], [1280, 720], [1920, 1080]]) {
      await page.setViewportSize({ width, height });
      const wrong = await page.evaluate(async (ids) => {
        const drawn = () => new Promise((done) => { requestAnimationFrame(() => requestAnimationFrame(done)); });
        const strip = document.querySelector('#xp');
        /** Where the words themselves are, which may be wider than the box that holds them. */
        const words = (node) => {
          const range = document.createRange();
          range.selectNodeContents(node);
          return range.getBoundingClientRect();
        };
        const found = [];
        await drawn();
        // Every name in either place at the widest level, and then all else that the strip can say beside one of them.
        const cases = [
          ...ids.flatMap((cls, i) => [null, ids[(i + 1) % ids.length]].map((second) => [99, cls, second, 0])),
          ...[9, 44, 99].flatMap((level) => [null, ids[0]].flatMap((second) => [0, 12].map((unspent) => [level, ids[1], second, unspent]))),
        ];
        for (const [level, cls, second, unspent] of cases) {
          window.__game.act('testShow', { sheet: { level, cls, second, unspent, xp: level * 29 } });
          await drawn();
          const box = strip.getBoundingClientRect();
          const said = [...strip.children].filter((node) => node.offsetParent && node.textContent).map(words);
          const parts = [...said, words(document.querySelector('#level b'))];
          const isOut = said.some(({ left, right }) => left < box.left || right > box.right) || box.left < 0 || box.right > window.innerWidth;
          const isOver = parts.some((a, at) => parts.slice(at + 1).some((b) => a.right > b.left + 1 && b.right > a.left + 1 && a.bottom > b.top + 2 && b.bottom > a.top + 2));
          if (parts.length < 2 || isOut || isOver) found.push(`${level} ${cls} ${second} ${unspent}`);
        }
        return found;
      }, classes);
      expect(wrong, `${width} x ${height}${large ? ', large text' : ''}`).toEqual([]);
    }
  }
  assertClean(diag);
});

test('the band shows the bars, the stats and the face, and names a picture under the mouse', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  const diag = await openFile(page, { query: '?seed=strip', map: 'office' });
  const band = async () => (await readout(page)).band;
  await expect.poll(async () => (await band()).face).toBe(true);
  expect(await band()).toMatchObject({
    vitals: ['64/64', 'ST 32', 'MP 32'],
    stats: { brawn: '5', reflex: '5', grit: '5', smarts: '5', charm: '5' },
    counters: { gold: '0', slain: '0', viewers: '200', subscribers: '0' },
    dial: { title: `Floor 1 of ${LAST}: Orientation`, lit: 1, of: LAST },
    tip: null,
  });
  await page.locator('[data-tally="grit"]').evaluate((node) => {
    const { x, y, width, height } = node.getBoundingClientRect();
    window.__at = [x + width / 2, y + height / 2];
  });
  await page.mouse.move(...await page.evaluate(() => window.__at));
  await expect(page.locator('#hud-tip')).toHaveText('Grit: More Health and Stamina');
  await page.mouse.move(640, 200);
  await expect(page.locator('#hud-tip')).toBeHidden();
  await page.evaluate(() => window.__game.act('testShow', { health: 0.2 }));
  await expect(page.locator('#vitals')).toHaveClass(/low/);
  assertClean(diag);
});

test('the practice room has the bars, and nothing of a show', async ({ page }) => {
  const diag = await openTestRoom(page, { seed: 'bare' });
  await expect(page.locator('#vitals')).toBeVisible();
  await expect(page.locator('#level')).toBeHidden();
  await expect(page.locator('#right-corner')).toBeHidden();
  assertClean(diag);
});

test('a skill pressed again too soon says so on its slot', async ({ page }) => {
  const diag = await openTestRoom(page, { seed: 'refused' });
  await page.evaluate(() => {
    window.__game.act('skill', { slot: 0 });
    window.__game.act('advance', { seconds: 1.5 });
    window.__game.act('skill', { slot: 0 });
    window.__game.act('advance', { seconds: 0.05 });
    window.__said = window.__game.telemetry().hud.visibleText;
  });
  expect(await page.evaluate(() => window.__said)).toContain('NOT YET');
  await expect.poll(() => visibleText(page)).not.toContain('NOT YET');
  assertClean(diag);
});

test('the card at the stairs goes down by its button', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  const diag = await openFile(page, { query: '?seed=card', map: 'office' });
  await finishFloor(page);
  await expect(ui(page, 'results')).toContainText('Next: Floor 2, The Lido Deck');
  await expect(ui(page, 'results-on')).toBeFocused();
  await ui(page, 'results-on').click();
  await expect.poll(() => floorOf(page)).toEqual({ gameState: 'playing', floor: 2 });
  await expect(ui(page, 'results')).toBeHidden();
  assertClean(diag);
});

test('the Career Fair opens by itself for whoever comes down unsigned, once, and one signs where one stands', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  const diag = await openFile(page, { query: '?seed=card', map: 'office' });
  await finishFloor(page);
  await expect(ui(page, 'results')).toContainText('Next: Floor 2');
  await expect(ui(page, 'results')).not.toContainText('Career Fair'); // Floor 2 has none.
  await page.keyboard.press('KeyE');
  await expect.poll(async () => (await floorOf(page)).floor).toBe(2);
  await finishFloor(page);
  await expect(ui(page, 'results')).toContainText('The Career Fair is downstairs');
  await page.keyboard.press('KeyE');
  await expect(page.locator('.contract')).toHaveCount(5);
  await page.keyboard.press('Escape');
  await expect(page.locator('.contract')).toHaveCount(0);
  await page.waitForTimeout(400);
  expect((await readout(page)).panel).toBe(null); // It asks once. The desk is still there.

  await openFile(page, { query: '?seed=card', map: '2' });
  await finishFloor(page);
  await page.keyboard.press('KeyE');
  await expect.poll(async () => (await floorOf(page)).floor).toBe(3);
  await page.locator('.contract.open [data-ui="sign"]').click();
  await page.locator('[data-ui="sign-here"]').click();
  await expect(page.locator('.ceremony.over')).toBeVisible();
  expect(await page.evaluate(() => window.__game.state().contestants[0].cls)).not.toBe(null);
  assertClean(diag);
});

test('the finish names the boss that was beaten, and leads to the Highlight Reel', async ({ page }) => {
  await page.setViewportSize({ width: 960, height: 540 });
  await openFile(page, { query: '?seed=card', map: String(LAST) });
  await page.evaluate(() => {
    const { act, telemetry } = window.__game;
    act('testOpenAllDoors');
    const { x, z } = telemetry().interactables.stairs;
    act('testPlaceHero', { x: x + 1.6, z });
    act('advance', { seconds: 0.3 });
  });
  await finishFloor(page);
  await expect(ui(page, 'results')).toContainText(`${lastBoss}, beaten`);
  const { bottom } = await page.locator('.finish section').evaluate((node) => node.getBoundingClientRect().toJSON());
  expect(bottom).toBeLessThanOrEqual(540);
  await ui(page, 'results-reel').click();
  await expect(page.getByRole('heading', { name: 'THE HIGHLIGHT REEL' })).toBeVisible();
});

test('after the last floor Clause gives a verdict, and one press sends the same one again or somebody else', async ({ page, server }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  const diag = attachDiagnostics(page);
  diag.allowedOrigins.push(server.origin);
  await page.goto(`${server.origin}/?floor=${LAST}`);
  await ui(page, 'play').click();
  await page.locator('button[data-race=human]').click();
  await ui(page, 'next').click();
  await page.locator('input[name=name]').fill('Pip');
  await ui(page, 'create').click();
  await page.waitForFunction(() => Boolean(window.__game));
  await finishFloor(page);
  await expect(ui(page, 'results')).toContainText('You got out');
  await expect(ui(page, 'results')).toContainText('Clause finds Pip');
  await expect(page.locator('.finish .winner canvas')).toBeVisible();
  await expect(ui(page, 'results-reel')).toBeVisible();
  await page.keyboard.press('KeyE');
  await expect.poll(() => floorOf(page)).toMatchObject({ gameState: 'playing' });

  await finishFloor(page);
  // Going again starts at the top, so there may be a floor to go down to.
  const other = ui(page, 'results-new');
  for (let floor = 0; floor < LAST && !(await other.isVisible()); floor += 1) {
    await ui(page, 'results-on').click();
    await expect.poll(async () => (await floorOf(page)).gameState).toBe('playing');
    await finishFloor(page);
    await expect(ui(page, 'results-on')).toBeVisible();
  }
  await other.click();
  await expect(page.getByRole('heading', { name: 'NEW CONTESTANT' })).toBeVisible();
  assertClean(diag);
});

test('somebody new is told one key at a time, and each is gone once it has been pressed', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  const diag = await openFile(page, { query: '?seed=new', map: 'office' });
  await expect(ui(page, 'prompt')).toContainText('Walk');
  await page.keyboard.down('KeyS');
  await expect(ui(page, 'prompt')).toContainText('Swing');
  await page.keyboard.up('KeyS');
  await page.keyboard.press('KeyJ');
  await expect(ui(page, 'prompt')).toContainText('Dodge');
  await page.keyboard.press('Space');
  await expect(ui(page, 'prompt')).toBeHidden();
  assertClean(diag);
});

test('a machine says what it is and what E does, what waits there stays on the HUD, and red on the floor is explained', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  const diag = await openFile(page, { query: '?seed=new', map: '1' });
  const told = () => page.evaluate(() => {
    const { hud, ui: { strip, prompt } } = window.__game.telemetry();
    return { hint: hud.doorHint?.text ?? null, owed: strip.owed, prompt };
  });
  await page.evaluate(() => {
    const { act, telemetry } = window.__game;
    act('testShow', { sheet: { unspent: 3 } });
    const { x, z } = telemetry().interactables.stations.find(({ station }) => station === 'cot');
    act('testPlaceHero', { x: x + 0.9, z: z + 0.9 });
  });
  await expect.poll(told).toMatchObject({ hint: 'E  COT: REST, SPEND POINTS', owed: '3 points' });

  await page.evaluate(() => {
    const { act, state, telemetry } = window.__game;
    act('testOpenAllDoors');
    const { id } = state().rooms.find(({ kind }) => kind === 'sealed');
    const { cx, cz } = telemetry().world.dungeon.rooms.find((room) => room.id === id);
    act('testPlaceHero', { x: cx, z: cz });
  });
  await expect.poll(async () => (await told()).prompt, { timeout: 15_000 }).toContain('Red on the floor');
  await page.keyboard.press('Space');
  await expect.poll(async () => (await told()).prompt ?? '').not.toContain('Red on the floor');
  assertClean(diag);
});
