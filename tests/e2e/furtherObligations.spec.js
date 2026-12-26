// The second contract in a saved world, from the desk on Floor 12 to the day after: signed, used, on file and back again.
// Once by somebody alone and once by two at the world's table.

import { test, expect as baseExpect } from 'playwright/test';
import { SKILLS } from '../../src/game/content/index.js';
import { SECOND_FLOOR, sheetAtLevel } from '../../src/game/sheet.js';
import { FLOORS } from '../../src/world/floors/index.js';
import { assertClean, attachDiagnostics, saveScreenshot, soonTogether, startGameServer } from './helpers.js';

const expect = baseExpect.configure({ timeout: 30_000 });
test.describe.configure({ timeout: 240_000 });
test.use({ actionTimeout: 20_000 });

const PASSWORD = 'correct horse';
const LEVEL = 51;
const NAMES = ['Ana', 'Ben'];

const ui = (page, name) => page.locator(`[data-ui="${name}"]`);
const stateOf = (page) => page.evaluate(() => window.__game.state());
const { rooms, exitRoomId } = FLOORS[SECOND_FLOOR].build({ seed: '7' });
const [fight, boss] = [rooms.find(({ name }) => name === 'The Turnip Barn'), rooms[exitRoomId]].map(({ id, cx: x, cz: z }) => ({ id, x, z }));
const roomIs = (page, id, state) => expect.poll(async () => (await stateOf(page)).rooms.find((room) => room.id === id).state).toBe(state);
const onTheFloor = (pages) => Promise.all(pages.map((page) => page.waitForFunction(() => window.__game?.state().tick > 30, null, { timeout: 60_000 })));

async function ask(server, path, body, token) {
  const response = await fetch(`${server.origin}/api${path}`, {
    method: 'POST', headers: token ? { authorization: `Bearer ${token}` } : {}, body: JSON.stringify(body),
  });
  const answer = await response.json();
  if (!response.ok) throw new Error(answer.message);
  return answer;
}

/** A world on the floor of the second desk, for a member with each of `classes`: { code, tokens }. */
async function worldFor(server, classes) {
  const members = [];
  for (const [i] of classes.entries()) {
    const name = NAMES[i];
    const { token } = await ask(server, '/register', { username: `${name.toLowerCase()}_account`, password: PASSWORD });
    const { contestant } = await ask(server, '/contestants', { name, race: 'human', look: { body: 0, color: 0 } }, token);
    members.push({ token, contestant: contestant.id });
  }
  const { code } = await ask(server, '/worlds', { contestant: members[0].contestant, seed: '7' }, members[0].token);
  if (members[1]) await ask(server, '/worlds/join', { code, contestant: members[1].contestant }, members[1].token);
  const { save } = server.db.prepare('SELECT save FROM worlds WHERE code = ?').get(code);
  server.db.prepare('UPDATE worlds SET save = ? WHERE code = ?').run(JSON.stringify({ ...JSON.parse(save), floor: SECOND_FLOOR, saves: 1 }), code);
  for (const [i, cls] of classes.entries()) {
    const sheet = sheetAtLevel({ race: 'human', cls, level: LEVEL });
    // Whoever falls would be back at the start. With nothing on the other bar, what is taught goes there.
    server.db.prepare('UPDATE world_members SET sheet = ? WHERE number = ? AND world_id = (SELECT id FROM worlds WHERE code = ?)')
      .run(JSON.stringify({ ...sheet, stats: { ...sheet.stats, grit: 900, smarts: 900 }, unspent: 0, spare: sheet.spare.map(() => null) }), i + 1, code);
  }
  return { code, tokens: members.map(({ token }) => token) };
}

/** A page for each member, signed in. */
async function openPages(browser, server, tokens, query, viewport) {
  const pages = [];
  for (const [i, token] of tokens.entries()) { // One after the other, as they sit in the order they came.
    const context = await browser.newContext({ viewport, storageState: { cookies: [], origins: [{ origin: server.origin, localStorage: [{ name: 'fine-print-live.token', value: token }] }] } });
    const page = await context.newPage();
    page.diag = attachDiagnostics(page);
    page.diag.allowedOrigins.push(server.origin);
    // Both of two send every save, the last one with the end of the visit, and the second of each is refused.
    page.faults = [];
    page.on('console', (said) => {
      if (said.type() === 'error' && !(/\/api\/worlds\/(save|end)$/.test(said.location().url) && said.text().includes('status of 409'))) page.faults.push(`${said.text()} (${said.location().url})`);
    });
    await page.goto(`${server.origin}/${query}`);
    if (tokens.length > 1) await expect(ui(page, 'seat').nth(i)).toHaveText(new RegExp(`^${NAMES[i]}`));
    pages.push(page);
  }
  return pages;
}

/**
 * From the list or the table onto the floor. `paused` presses Escape on every page at its first step there: a
 * busy computer takes longer over a key from here than the Career Fair does to open.
 */
async function goIn(pages, { paused = false } = {}) {
  if (paused) {
    for (const page of pages) {
      await page.evaluate(() => {
        const timer = setInterval(() => {
          if (!(window.__game?.state().tick > 0)) return;
          clearInterval(timer);
          window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Escape', key: 'Escape', bubbles: true, cancelable: true }));
          window.dispatchEvent(new KeyboardEvent('keyup', { code: 'Escape', key: 'Escape', bubbles: true }));
        }, 10);
      });
    }
  }
  for (const page of pages) await ui(page, pages.length > 1 ? 'ready' : 'go-in').click();
  await onTheFloor(pages);
}

/** Sign the contract that lies open, by its button. */
async function sign(page) {
  await page.bringToFront();
  await expect(page.locator('.panel-frame.careers')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Further Obligations' })).toBeVisible();
  await page.locator('.contract.open [data-ui=sign]').click();
  await expect(page.locator('[data-ui=sign-here]')).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(async () => {
    await page.keyboard.press('Enter');
    await expect(page.locator('.panel-frame.careers')).toHaveCount(0, { timeout: 1500 });
  }).toPass();
}

/** A skill of each contract by turns, each from the bar it is on, until the page has seen the glow of both. */
async function countersign(page, i, { cls, second }) {
  const glows = new Set();
  await page.bringToFront();
  const [mine, taught] = (({ loadout, spare }) => [loadout.findIndex((id) => SKILLS[id]?.cls === cls), spare.findIndex((id) => SKILLS[id]?.cls === second)])((await stateOf(page)).contestants[i]);
  await expect(async () => {
    for (const key of [`Digit${mine + 1}`, 'KeyR', `Digit${taught + 1}`, 'KeyR']) {
      await page.keyboard.press(key, { delay: 60 });
      await page.waitForTimeout(350);
      const glow = (await stateOf(page)).contestants[i].countersign;
      if (glow) glows.add(glow.cls);
    }
    expect([...glows].sort()).toEqual([cls, second].sort());
  }).toPass({ timeout: 60_000 });
}

for (const [who, classes] of [['somebody alone', ['lifeguard']], ['two together', ['lifeguard', 'bouncer']]]) {
  test(`a second contract is signed, used and kept by ${who}, past the boss and the way out and back`, async ({ browser }) => {
    const server = await startGameServer();
    const opened = [];
    try {
      const { code, tokens } = await worldFor(server, classes);
      const query = classes.length > 1 ? `?table=${code}` : '';
      const viewport = classes.length > 1 ? { width: 800, height: 450 } : { width: 1280, height: 720 };
      const pages = await openPages(browser, server, tokens, query, viewport);
      opened.push(...pages);
      await goIn(pages, { paused: classes.length > 1 });
      const contracts = async (page) => (await stateOf(page)).contestants.map(({ cls, second }) => ({ cls, second }));
      expect(await contracts(pages[0])).toEqual(classes.map((cls) => ({ cls, second: null })));

      // For two the clock runs on behind the pause card. Nothing opens over it, neither by itself nor at a press by the desk.
      if (classes.length > 1) {
        for (const page of pages) await expect(ui(page, 'pause')).toBeVisible();
        const { x, z } = await pages[0].evaluate(() => window.__game.telemetry().interactables.stations.find(({ station }) => station === 'careers'));
        await soonTogether(pages, { places: { c1: { x: x - 0.4, z: z + 1.2 }, c2: { x: x + 0.4, z: z + 1.2 } } });
        for (const page of pages) await expect.poll(async () => (await stateOf(page)).time).toBeGreaterThan(5);
        for (const page of pages) {
          await page.bringToFront();
          await page.keyboard.press('KeyE');
          await page.waitForTimeout(600);
          await expect(ui(page, 'pause')).toBeVisible();
          await expect(page.locator('.panel-frame')).toHaveCount(0);
          await page.keyboard.press('Escape');
        }
      }

      // The desk calls each of them by itself, and what it teaches is on a bar.
      for (const page of pages) await sign(page);
      for (const page of pages) await expect.poll(async () => (await contracts(page)).every(({ second }) => second !== null)).toBe(true);
      const signed = await contracts(pages[0]);
      for (const { cls, second } of signed) expect(cls).not.toBe(second);
      const sheets = (await stateOf(pages[0])).contestants;
      for (const [i, { second }] of signed.entries()) {
        expect(sheets[i].spare.filter((id) => id && SKILLS[id].cls === second), `what ${second} teaches`).toHaveLength(2);
      }

      const stood = ({ x, z }) => Object.fromEntries(classes.map((_, i) => [`c${i + 1}`, { x: x + i, z }]));
      await soonTogether(pages, { doors: true, places: stood(fight) });
      for (const page of pages) await roomIs(page, fight.id, 'live');
      for (const [i, page] of pages.entries()) await countersign(page, i, signed[i]);
      await saveScreenshot(pages[0], `further-obligations-${classes.length}.png`);
      await soonTogether(pages, { finish: true });
      for (const page of pages) await roomIs(page, fight.id, 'cleared');

      await soonTogether(pages, { places: stood(boss) });
      for (const page of pages) await roomIs(page, boss.id, 'live');
      await soonTogether(pages, { finish: true });
      for (const page of pages) await roomIs(page, boss.id, 'cleared');
      await expect(ui(pages[0], 'filing')).toHaveText('Filed');

      // Out, one after the other, and in again.
      for (const page of pages) {
        await page.bringToFront();
        await page.keyboard.press('Escape');
        await ui(page, 'leave').click();
        await expect(ui(page, 'world')).toHaveCount(1);
      }
      if (classes.length > 1) {
        for (const [i, page] of pages.entries()) {
          await ui(page, 'with-friend').click();
          await expect(ui(page, 'seat').nth(i)).toHaveText(new RegExp(`^${NAMES[i]}`));
        }
      }
      await goIn(pages);
      for (const page of pages) {
        const { contestants, floorNumber, rooms: found } = await stateOf(page);
        expect(floorNumber).toBe(SECOND_FLOOR);
        expect(contestants.map(({ cls, second }) => ({ cls, second }))).toEqual(signed);
        for (const [i, { spare, loadout }] of contestants.entries()) expect({ spare, loadout }).toEqual({ spare: sheets[i].spare, loadout: sheets[i].loadout });
        expect(found.filter(({ id }) => [fight.id, boss.id].includes(id)).map(({ state }) => state)).toEqual(['cleared', 'cleared']);
        await page.waitForTimeout(4000); // The desk calls nobody who has signed twice.
        await expect(page.locator('.panel-frame.careers')).toHaveCount(0);
        assertClean({ ...page.diag, consoleErrors: page.faults });
      }
    } finally {
      await Promise.all(opened.map((page) => page.context().close()));
      await server.close();
    }
  });
}
