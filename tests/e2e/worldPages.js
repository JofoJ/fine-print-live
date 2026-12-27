// A saved world in the browser, for somebody alone or for two at its table: made on whatever floor a test is
// about, opened, left and opened again.

import { expect as baseExpect } from 'playwright/test';
import { sheetAtLevel } from '../../src/game/sheet.js';
import { assertClean, attachDiagnostics } from './helpers.js';

const expect = baseExpect.configure({ timeout: 30_000 });
const PASSWORD = 'correct horse';
const NAMES = ['Ana', 'Ben'];

export const ui = (page, name) => page.locator(`[data-ui="${name}"]`);
export const stateOf = (page) => page.evaluate(() => window.__game.state());
export const roomIs = (page, id, state) => expect.poll(async () => (await stateOf(page)).rooms.find((room) => room.id === id).state).toBe(state);
const onTheFloor = (pages) => Promise.all(pages.map((page) => page.waitForFunction(() => window.__game?.state().tick > 30, null, { timeout: 60_000 })));

async function ask(server, path, body, token) {
  const response = await fetch(`${server.origin}/api${path}`, {
    method: 'POST', headers: token ? { authorization: `Bearer ${token}` } : {}, body: JSON.stringify(body),
  });
  const answer = await response.json();
  if (!response.ok) throw new Error(answer.message);
  return answer;
}

/** A world on a floor, for a member with each of `classes` at a level: { code, tokens }. */
export async function worldAt(server, { floor, level, classes }) {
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
  server.db.prepare('UPDATE worlds SET save = ? WHERE code = ?').run(JSON.stringify({ ...JSON.parse(save), floor, saves: 1 }), code);
  for (const [i, cls] of classes.entries()) {
    const sheet = sheetAtLevel({ race: 'human', cls, level });
    // Whoever falls would be back at the start. With nothing on the other bar, what is taught goes there.
    server.db.prepare('UPDATE world_members SET sheet = ? WHERE number = ? AND world_id = (SELECT id FROM worlds WHERE code = ?)')
      .run(JSON.stringify({ ...sheet, stats: { ...sheet.stats, grit: 900, smarts: 900 }, unspent: 0, spare: sheet.spare.map(() => null) }), i + 1, code);
  }
  return { code, tokens: members.map(({ token }) => token) };
}

/** A page for each member, signed in. */
export async function openPages(browser, server, tokens, query, viewport) {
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
export async function goIn(pages, { paused = false } = {}) {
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

/** Out to the list, one after the other, and in again. */
export async function leaveAndReturn(pages) {
  for (const page of pages) {
    await page.bringToFront();
    await page.keyboard.press('Escape');
    await ui(page, 'leave').click();
    await expect(ui(page, 'world')).toHaveCount(1);
  }
  if (pages.length > 1) {
    for (const [i, page] of pages.entries()) {
      await ui(page, 'with-friend').click();
      await expect(ui(page, 'seat').nth(i)).toHaveText(new RegExp(`^${NAMES[i]}`));
    }
  }
  await goIn(pages);
}

/** Nothing went wrong on a page, but for what `openPages` lets pass. */
export const assertPageClean = (page) => assertClean({ ...page.diag, consoleErrors: page.faults });
