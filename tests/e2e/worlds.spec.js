// Worlds Under Contract: the list of saved worlds, and the way from it to the floor and back.

import { test as base, expect as baseExpect } from 'playwright/test';
import { normalizeSeed } from '../../src/core/rng.js';
import { newSheet } from '../../src/game/sheet.js';
import { PAD_BUTTONS } from '../../src/input/pad.js';
import { FLOORS } from '../../src/world/floors/index.js';
import { assertClean, assertCleanBut, attachDiagnostics, fakePad, soon, startGameServer } from './helpers.js';

const expect = baseExpect.configure({ timeout: 20_000 });
base.describe.configure({ timeout: 120_000 });

const LAST = Math.max(...Object.keys(FLOORS).map(Number));
/** Until a save that failed is sent again (worldKeeper.js). The page's clock is put on by it, not waited for. */
const RETRY_MS = 10_000;
const PASSWORD = 'correct horse';
const CODE = /^[ABCDEFGHJKMNPQRSTVWXYZ23456789]{6}$/;

/** `open()` gives a page in a browser of its own, with its diagnostics on `page.diag`. */
const test = base.extend({
  server: async ({}, use) => {
    const server = await startGameServer();
    await use(server);
    await server.close();
  },
  open: async ({ browser, server }, use) => {
    const contexts = [];
    await use(async (query = '', { viewport = { width: 1280, height: 720 }, ...options } = {}) => {
      const context = await browser.newContext({ viewport, ...options });
      contexts.push(context);
      const page = await context.newPage();
      page.diag = attachDiagnostics(page);
      page.diag.allowedOrigins.push(server.origin);
      await page.goto(`${server.origin}/${query}`);
      return page;
    });
    await Promise.all(contexts.map((context) => context.close()));
  },
});

const ui = (page, name) => page.locator(`[data-ui="${name}"]`);
const screen = (page, name) => page.locator(`#screens section[data-screen="${name}"]`);
const message = (page) => ui(page, 'message');
const floorStarted = (page) => page.waitForFunction(() => Boolean(window.__game));
const count = ({ db }, table) => db.prepare(`SELECT COUNT(*) AS n FROM ${table}`).get().n;

async function enter(page, button, username) {
  await page.locator('input[name=username]').fill(username);
  await page.locator('input[name=password]').fill(PASSWORD);
  await ui(page, button).click();
}

async function createAccount(page, username) {
  await enter(page, 'create-account', username);
  await expect(screen(page, 'worlds')).toBeVisible();
}

async function createContestant(page, name) {
  await ui(page, 'new-contestant').click();
  await page.locator('button[data-race=mothfolk]').click();
  await ui(page, 'next').click();
  await page.locator('input[name=name]').fill(name);
  await ui(page, 'create').click();
  await expect(ui(page, 'pick')).toHaveAttribute('aria-pressed', 'true');
}

/** Straight to the server, as the signed-in player. */
const ask = (page, path, body) => page.evaluate(async ([to, sent]) => {
  const response = await fetch(`/api${to}`, {
    method: 'POST', headers: { authorization: `Bearer ${localStorage['fine-print-live.token']}` }, body: JSON.stringify(sent),
  });
  return response.json();
}, [path, body]);

/** An account with a contestant and a world for each seed, the last first. Gives their codes. */
async function withWorlds(page, username, name, seeds) {
  await createAccount(page, username);
  const { contestant } = await ask(page, '/contestants', { name, race: 'human', look: { body: 0, color: 0 } });
  const codes = [];
  for (const seed of seeds) codes.push((await ask(page, '/worlds', { contestant: contestant.id, seed })).code);
  await page.reload();
  await expect(ui(page, 'world')).toHaveCount(seeds.length);
  return codes;
}

/** Writes over what is on file for a world. */
function store({ db }, code, changes) {
  const { save } = db.prepare('SELECT save FROM worlds WHERE code = ?').get(code);
  db.prepare('UPDATE worlds SET save = ? WHERE code = ?').run(JSON.stringify({ ...JSON.parse(save), ...changes }), code);
}

/** Puts a sheet on file for the first member of a world: a new one, but for `changes`. */
function storeSheet({ db }, code, changes) {
  db.prepare('UPDATE world_members SET sheet = ? WHERE number = 1 AND world_id = (SELECT id FROM worlds WHERE code = ?)')
    .run(JSON.stringify({ ...newSheet('human'), ...changes }), code);
}

// ---- On the floor ---------------------------------------------------------------

const act = (page, name, args) => page.evaluate(([what, given]) => window.__game.act(what, given), [name, args]);
const stateOf = (page) => page.evaluate(() => window.__game.state());
const sheetOf = async (page) => {
  const { level, xp, gold, items, belt, gear, equipped, stats, loadout, spare, bar } = (await stateOf(page)).contestants[0];
  return { level, xp, gold, items, belt, gear, equipped, stats, loadout, spare, bar };
};
const roomsAre = async (page, wanted) => (await stateOf(page)).rooms.filter(({ state }) => state === wanted).map(({ id }) => id);
const clearedRooms = (page) => roomsAre(page, 'cleared');
const stateOfRoom = async (page, roomId) => (await stateOf(page)).rooms.find(({ id }) => id === roomId).state;
const tickOf = async (page) => (await stateOf(page)).tick;
const filing = (page) => ui(page, 'filing');
const goldOnFile = ({ db }, code) => JSON.parse(db.prepare(`SELECT m.sheet FROM world_members m
  JOIN worlds w ON w.id = m.world_id WHERE w.code = ?`).get(code).sheet).gold;
const NOT_FILED = 'The last of this run could not be filed. Everything before it is safe.';

/** Answers the browser's own question whether to leave, and gives the kinds of question asked so far. */
function questions(page, answer = 'accept') {
  const asked = [];
  page.on('dialog', async (dialog) => {
    asked.push(dialog.type());
    await dialog[answer]();
  });
  return asked;
}

/** In a world whose server is gone, with a save that could not be sent, and the pause card up. Gives the code. */
async function inWorldNotFiled(page) {
  const code = await inWorld(page);
  await expect(filing(page)).toHaveText('Filed');
  await page.route('**/api/worlds/{save,end}', (route) => route.abort());
  await act(page, 'testSetGold', { gold: 33 });
  await expect(filing(page)).toHaveText('Not filed. Trying again.');
  await page.keyboard.press('Escape');
  await expect(ui(page, 'pause')).toBeVisible();
  return code;
}

/** The server hears of the end of a visit once it has told a page to wait. Playwright's routes miss it: a page sends it as it closes. */
function holdEnds({ http }) {
  let letGo;
  const toldToWait = new Promise((resolve) => { letGo = resolve; });
  const [handle] = http.listeners('request');
  http.removeListener('request', handle);
  http.on('request', async (req, res) => {
    if (req.url === '/api/worlds/enter') res.on('finish', () => { if (res.statusCode === 409) letGo(); });
    if (req.url === '/api/worlds/end') await toldToWait;
    handle(req, res);
  });
}

const savesOnFile = ({ db }, code) => JSON.parse(db.prepare('SELECT save FROM worlds WHERE code = ?').get(code).save);

// The list stays in the page while a game is on, hidden: whoever is back on it can see it.

/** From the list onto the floor. */
async function goIn(page, code) {
  await page.locator(`[data-code="${code}"] [data-ui=go-in]`).click();
  await floorStarted(page);
}

/** An account with one world, and in it. Gives its code. */
async function inWorld(page, name = 'Mags') {
  const [code] = await withWorlds(page, 'mags', name, ['7']);
  await goIn(page, code);
  return code;
}

/** Into the middle of a room, which starts its fight. */
async function startFight(page, roomId) {
  await act(page, 'testOpenAllDoors');
  const { cx: x, cz: z } = await page.evaluate((id) => window.__game.telemetry().world.dungeon.rooms[id], roomId);
  await soon(page, { places: { c1: { x, z } } });
  await expect.poll(() => stateOfRoom(page, roomId)).toBe('live');
}

async function clearRoom(page, roomId) {
  await startFight(page, roomId);
  await soon(page, { finish: true });
  await expect.poll(() => stateOfRoom(page, roomId)).toBe('cleared');
}

/** Onto the stairs, with nobody left alive on the floor. */
async function takeTheStairs(page) {
  const { stairs, exit } = await page.evaluate(() => {
    const { interactables, world } = window.__game.telemetry();
    return { stairs: interactables.stairs, exit: world.dungeon.exitRoomId };
  });
  await soon(page, { cleared: [exit], places: { c1: { x: stairs.x + 3, z: stairs.z } } });
  await expect.poll(() => stateOfRoom(page, exit)).toBe('cleared');
  await soon(page, { places: { c1: { x: stairs.x, z: stairs.z } } });
  await expect.poll(async () => (await stateOf(page)).gameState).toBe('results');
}

/** Presses the button of the last word, which takes no press for its first half second. */
async function pressLastWord(page) {
  await expect(ui(page, 'world-lost-back')).toBeVisible();
  await page.waitForTimeout(500);
  await ui(page, 'world-lost-back').click();
}

const signOutElsewhere = ({ db }) => db.exec('DELETE FROM sessions');

test('a new account sees its worlds, makes one, and finds it on the list again', async ({ server, open }) => {
  const page = await open();
  await createAccount(page, 'mags');
  await expect(page.getByRole('heading', { name: 'WORLDS UNDER CONTRACT' })).toBeFocused();
  await expect(ui(page, 'signed-in-as')).toHaveText('signed in as mags');
  await expect(ui(page, 'world')).toHaveCount(0);
  await expect(page.getByText('No worlds are under contract. The Show finds this hard to believe.')).toBeVisible();

  await ui(page, 'new-world').click();
  await expect(page.getByRole('heading', { name: 'CONTESTANTS ON FILE' })).toBeFocused();
  await createContestant(page, 'Marlow');
  await page.getByLabel('Seed').fill('abc');
  const answered = page.waitForResponse('**/api/worlds/enter');
  await ui(page, 'sign-here').click();
  const { key } = await (await answered).json();
  await floorStarted(page);
  expect(await page.evaluate(() => window.__game.telemetry().runSeed)).toBe(normalizeSeed('abc'));
  expect(await page.evaluate(() => window.__game.state().contestants[0])).toMatchObject({ name: 'Marlow', race: 'mothfolk' });

  // The visit's key is a secret.
  const kept = await page.evaluate(() => JSON.stringify([{ ...localStorage }, { ...sessionStorage }, window.location.href, window.history.state]));
  expect([kept, ...page.diag.requests].filter((text) => text.includes(key))).toEqual([]);

  await page.goto(`${server.origin}/`);
  await expect(ui(page, 'world')).toHaveCount(1);
  await expect(ui(page, 'world')).toContainText('Orientation');
  await expect(ui(page, 'world')).toContainText('Floor 1 · 0 rooms cleared');
  await expect(ui(page, 'world')).toContainText('Marlow, level 1 · alone');
  await expect(ui(page, 'world')).toContainText('seed abc');
  expect(await ui(page, 'world').getAttribute('data-code')).toMatch(CODE);

  await ui(page, 'go-in').click();
  await floorStarted(page);
  expect(count(server, 'worlds')).toBe(1);
  assertClean(page.diag);
});

test('a friend joins by the link, after signing in, and both see the other', async ({ server, open }) => {
  const ana = await open('', { permissions: ['clipboard-read', 'clipboard-write'] });
  const [code] = await withWorlds(ana, 'ana_account', 'Ana', ['7']);
  await ui(ana, 'copy-world').click();
  await expect(ui(ana, 'copy-world')).toHaveText('Copied');
  const link = await ana.evaluate(() => navigator.clipboard.readText());
  expect(link).toBe(`${server.origin}/?world=${code}`);

  const ben = await open(new URL(link).search);
  await expect(screen(ben, 'sign-in')).toContainText('needs an account');
  await expect(ben.locator('input[name=username]')).toBeFocused();
  expect(ben.url()).toBe(`${server.origin}/`);
  await enter(ben, 'create-account', 'ben_account');
  await expect(screen(ben, 'roster')).toBeVisible();
  await expect(ui(ben, 'joining')).toContainText('Ana');
  await expect(ui(ben, 'joining')).toContainText('Floor 1, Orientation');
  await expect(ui(ben, 'joining')).toContainText('Two of you can go in together.');
  await expect(ben.getByLabel('Seed')).toHaveCount(0);
  await createContestant(ben, 'Ben');
  await expect(ui(ben, 'joining')).toBeVisible();
  await ui(ben, 'sign-here').click();
  await floorStarted(ben);

  await ben.goto(`${server.origin}/`);
  await ana.reload();
  await expect(ui(ana, 'world')).toContainText('with Ben');
  await expect(ui(ben, 'world')).toContainText('with Ana');
  await expect(ana.locator('#screens')).not.toContainText('ben_account');
  await expect(ben.locator('#screens')).not.toContainText('ana_account');
  for (const page of [ana, ben]) assertClean(page.diag);
});

test('a wrong code says so and keeps what was typed', async ({ server, open }) => {
  const page = await open();
  await createAccount(page, 'mags');
  await ui(page, 'world-code').fill('ZZZ');
  await ui(page, 'join-world').click();
  await expect(message(page)).toHaveText('A code is 6 letters and numbers.');
  expect(page.diag.requests.filter((url) => url.endsWith('/look'))).toEqual([]);

  await ui(page, 'world-code').fill('ZZZZZZ');
  await ui(page, 'world-code').press('Enter');
  await expect(message(page)).toHaveText('No world has that code.');
  await expect(page.locator('[data-ui=world-code]')).toHaveValue('ZZZZZZ');

  // The same by a link.
  await page.goto(`${server.origin}/?world=yyyyyy`);
  await expect(message(page)).toHaveText('No world has that code.');
  await expect(ui(page, 'world-code')).toHaveValue('yyyyyy');
  await expect(ui(page, 'world-code')).toBeFocused();
  assertCleanBut(page.diag, 404);
});

test('a member who gives the code is shown the world on the list', async ({ server, open }) => {
  const page = await open();
  const [first] = await withWorlds(page, 'mags', 'Mags', ['1', '2']);
  const row = page.locator(`[data-code="${first}"]`);
  await expect(ui(page, 'world').nth(1)).toHaveAttribute('data-code', first);
  await ui(page, 'world-code').fill(`${first.slice(0, 3).toLowerCase()} ${first.slice(3).toLowerCase()}`);
  await ui(page, 'join-world').click();
  await expect(row).toBeFocused();
  await page.goto(`${server.origin}/?world=${first}`);
  await expect(row).toBeFocused();
  expect(page.url()).toBe(`${server.origin}/`);
  assertClean(page.diag);
});

test('a finished world offers its seed again and no way in', async ({ server, open }) => {
  const page = await open();
  const [code] = await withWorlds(page, 'mags', 'Mags', ['7']);
  store(server, code, { floor: LAST, finished: true });
  await page.reload();
  await expect(ui(page, 'world')).toContainText(FLOORS[LAST].name);
  await expect(ui(page, 'world')).toContainText('Finished');
  await expect(ui(page, 'go-in')).toHaveCount(0);
  await expect(ui(page, 'copy-world')).toHaveCount(0);
  await ui(page, 'same-seed').click();
  await expect(page.locator('input[name=seed]')).toHaveValue('7');
  // It was asked for once: a new world has a seed of its own.
  await ui(page, 'back').click();
  await ui(page, 'new-world').click();
  await expect(page.locator('input[name=seed]')).toHaveValue('');
  assertClean(page.diag);
});

test('the code of a finished world is no use to a stranger, and shows a member the world', async ({ server, open }) => {
  const ana = await open();
  const [code] = await withWorlds(ana, 'ana_account', 'Ana', ['7']);
  store(server, code, { floor: LAST, finished: true });
  const ben = await open();
  await createAccount(ben, 'ben_account');
  const typed = code.toLowerCase();
  await ui(ben, 'world-code').fill(typed);
  await ui(ben, 'join-world').click();
  await expect(message(ben)).toHaveText('That world is finished.');
  await expect(ui(ben, 'world-code')).toHaveValue(typed);
  await expect(screen(ben, 'worlds')).toBeVisible();

  await ben.goto(`${server.origin}/?world=${typed}`);
  await expect(message(ben)).toHaveText('That world is finished.');
  await expect(ui(ben, 'world-code')).toHaveValue(typed);
  await expect(ui(ben, 'world')).toHaveCount(0);
  // Nothing waits for the next sign-in.
  await ui(ben, 'sign-out').click();
  await expect(screen(ben, 'sign-in')).not.toContainText('needs an account');

  await ui(ana, 'world-code').fill(typed);
  await ui(ana, 'join-world').click();
  await expect(ui(ana, 'world')).toBeFocused();
  for (const page of [ana, ben]) assertClean(page.diag);
});

test('a world left somewhere else goes from the list when it is pressed', async ({ open }) => {
  const page = await open();
  const [first, second, third] = await withWorlds(page, 'mags', 'Mags', ['1', '2', '3']);
  const row = (code) => page.locator(`[data-code="${code}"]`);
  await ask(page, '/worlds/leave', { code: first });
  await row(first).locator('[data-ui=go-in]').click();
  await expect(message(page)).toHaveText('No world has that code.');
  await expect(row(first)).toHaveCount(0);
  await expect(ui(page, 'world')).toHaveCount(2);

  await ask(page, '/worlds/leave', { code: second });
  await row(second).locator('[data-ui=leave-world]').click();
  await row(second).locator('[data-ui=leave-world-sure]').click();
  await expect(row(second)).toHaveCount(0);
  await expect(message(page)).toHaveText('No world has that code.');
  await expect(row(third)).toHaveCount(1);
  assertCleanBut(page.diag, 404);
});

test('a world finished somewhere else says so, and its row is put right', async ({ server, open }) => {
  const page = await open();
  const [code] = await withWorlds(page, 'mags', 'Mags', ['7', '8']);
  store(server, code, { floor: LAST, finished: true });
  const row = page.locator(`[data-code="${code}"]`);
  await row.locator('[data-ui=go-in]').click();
  await expect(message(page)).toHaveText('That world is finished.');
  await expect(row).toContainText('Finished');
  await expect(row).toBeFocused();
  await expect(row.locator('[data-ui=go-in]')).toHaveCount(0);
  assertCleanBut(page.diag, 409);
});

test('a joining the server refuses says why', async ({ server, open }) => {
  const ana = await open();
  const [code] = await withWorlds(ana, 'ana_account', 'Ana', ['7']);
  const ben = await open();
  await createAccount(ben, 'ben_account');
  const { contestant } = await ask(ben, '/contestants', { name: 'Ben', race: 'human', look: { body: 0, color: 0 } });
  await ui(ben, 'world-code').fill(code);
  await ui(ben, 'join-world').click();
  await ui(ben, 'pick').click();
  server.db.prepare('DELETE FROM contestants WHERE id = ?').run(contestant.id);
  await ui(ben, 'sign-here').click();
  await expect(message(ben)).toHaveText('Pick one of your contestants.');
  await expect(ui(ben, 'joining')).toBeVisible();
  await expect(ui(ben, 'pick')).toHaveCount(0);
  assertCleanBut(ben.diag, 400);
});

test('a row is outlined when the page shows it, and not when it is clicked', async ({ open }) => {
  const page = await open();
  const [first] = await withWorlds(page, 'mags', 'Mags', ['1', '2']);
  const row = page.locator(`[data-code="${first}"]`);
  const outline = () => row.evaluate((node) => getComputedStyle(node).outlineStyle);
  await row.locator('.world-done').click();
  await expect(row).toBeFocused();
  expect(await outline()).toBe('none');
  for (const join of [() => ui(page, 'join-world').click(), () => ui(page, 'world-code').press('Enter')]) {
    await ui(page, 'world-code').fill(first);
    await join();
    await expect(row).toBeFocused();
    expect(await outline()).toBe('solid');
  }
});

test('leaving a world asks once', async ({ server, open }) => {
  const page = await open();
  await withWorlds(page, 'mags', 'Mags', ['7']);
  await ui(page, 'leave-world').dblclick(); // Must not be a yes.
  await expect(ui(page, 'world')).toHaveCount(1);
  await expect(ui(page, 'leave-world-sure')).toHaveCount(0);

  await ui(page, 'leave-world').click();
  await expect(ui(page, 'world')).toHaveCount(1);
  await expect(ui(page, 'world')).toContainText('Your progress in this world will be deleted');
  await ui(page, 'copy-world').click();
  await expect(ui(page, 'leave-world-sure')).toHaveCount(0);

  await ui(page, 'leave-world').click();
  await ui(page, 'leave-world-sure').click();
  await expect(ui(page, 'world')).toHaveCount(0);
  await expect(message(page)).toContainText('You have left');
  expect(count(server, 'worlds')).toBe(0);
  assertClean(page.diag);
});

test('the question before leaving a world closes on Escape, and when the focus leaves it', async ({ open }) => {
  const page = await open();
  const [first, second] = await withWorlds(page, 'mags', 'Mags', ['1', '2']);
  const row = (code) => page.locator(`[data-code="${code}"]`);
  const leave = row(second).locator('[data-ui=leave-world]');
  const sure = ui(page, 'leave-world-sure');
  await leave.click();
  await page.keyboard.press('Tab');
  await expect(sure).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(sure).toHaveCount(0);
  await expect(leave).toBeFocused();
  await expect(leave).toHaveAttribute('aria-expanded', 'false');

  await page.keyboard.press('Enter');
  await expect(sure).toBeVisible();
  await page.keyboard.press('Shift+Tab');
  await expect(row(second).locator('[data-ui=copy-world]')).toBeFocused();
  await expect(sure).toHaveCount(0);
  await page.keyboard.press('Tab');
  await page.keyboard.press('Enter');
  await page.keyboard.press('Tab');
  await expect(sure).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(row(first).locator('[data-ui=go-in]')).toBeFocused();
  await expect(sure).toHaveCount(0);

  // The rows below move up as it closes, and a click on one of them must land all the same.
  await leave.click();
  await row(first).locator('[data-ui=leave-world]').click();
  await expect(sure).toHaveCount(1);
  await expect(row(first).locator('[data-ui=leave-world-sure]')).toBeVisible();
  assertClean(page.diag);
});

test('a world in use says who is in there', async ({ open }) => {
  const ana = await open();
  const [code] = await withWorlds(ana, 'ana_account', 'Ana', ['7']);
  const ben = await open();
  await createAccount(ben, 'ben_account');
  const { contestant } = await ask(ben, '/contestants', { name: 'Ben', race: 'human', look: { body: 0, color: 0 } });
  await ask(ben, '/worlds/join', { code, contestant: contestant.id });
  await ben.reload();
  await expect(ui(ben, 'world')).not.toContainText('in there now');
  await ui(ana, 'go-in').click();
  await floorStarted(ana);

  await ui(ben, 'go-in').click();
  await expect(message(ben)).toHaveText('Ana is in there now. One visit at a time.');
  await expect(ui(ben, 'go-in')).toBeFocused();
  await ben.reload();
  await expect(ui(ben, 'world')).toContainText('Ana is in there now.');
  await expect(ui(ben, 'go-in')).toBeEnabled();
  assertClean(ana.diag);
  assertCleanBut(ben.diag, 409);
});

test('a seed the server would refuse is not sent', async ({ server, open }) => {
  const page = await open('?seed=a.b');
  await createAccount(page, 'mags');
  await ui(page, 'new-world').click();
  await createContestant(page, 'Mags');
  await ui(page, 'sign-here').click();
  await expect(message(page)).toHaveText('Seed must be 1–40 letters, digits, spaces, hyphens or underscores.');
  await expect(page.getByLabel('Seed')).toBeFocused();
  expect(count(server, 'worlds')).toBe(0);
  await page.getByLabel('Seed').fill(' a b ');
  await page.getByLabel('Seed').press('Enter');
  await floorStarted(page);
  expect(await page.evaluate(() => window.__game.telemetry().runSeed)).toBe(normalizeSeed('a b'));
  assertClean(page.diag);
});

test('a world this page cannot read is on the list, and is not made twice', async ({ server, open }) => {
  const page = await open();
  await createAccount(page, 'mags');
  await ui(page, 'new-world').click();
  await createContestant(page, 'Mags');
  await page.route('**/api/worlds/enter', async (route) => {
    const response = await route.fetch();
    const visit = await response.json();
    await route.fulfill({ response, json: { ...visit, world: { ...visit.world, floor: 99 } } });
  });
  const ended = page.waitForRequest('**/api/worlds/end');
  await ui(page, 'sign-here').click();
  await expect(message(page)).toHaveText('Reload the page to go in.');
  await expect(ui(page, 'world')).toBeFocused();
  expect((await ended).postDataJSON()).toMatchObject({ save: null });
  await expect.poll(() => server.db.prepare('SELECT visit_key FROM worlds').all()).toEqual([{ visit_key: null }]);
  expect(count(server, 'worlds')).toBe(1);
  expect(await page.evaluate(() => Boolean(window.__game))).toBe(false);
  assertClean(page.diag);
});

test('a code waits through a sign-in that was lost, until Back lets go of it', async ({ server, open }) => {
  const ana = await open();
  const [code] = await withWorlds(ana, 'ana_account', 'Ana', ['7']);
  const ben = await open();
  await createAccount(ben, 'ben_account');
  await ask(ben, '/contestants', { name: 'Ben', race: 'human', look: { body: 0, color: 0 } });
  await ui(ben, 'world-code').fill(code);
  await ui(ben, 'join-world').click();
  await expect(ui(ben, 'joining')).toBeVisible();
  await ui(ben, 'pick').click();
  signOutElsewhere(server);
  await ui(ben, 'sign-here').click();
  await expect(screen(ben, 'sign-in')).toBeVisible();
  await expect(message(ben)).toHaveText('Sign in again.');
  await enter(ben, 'sign-in', 'ben_account');
  await expect(ui(ben, 'joining')).toBeVisible();

  await ui(ben, 'back').click();
  await expect(screen(ben, 'worlds')).toBeVisible();
  await ui(ben, 'new-world').click();
  await expect(ben.getByLabel('Seed')).toBeVisible();
  await expect(ui(ben, 'joining')).toHaveCount(0);
  await ui(ben, 'sign-out').click();
  await expect(screen(ben, 'sign-in')).not.toContainText('needs an account');
  await enter(ben, 'sign-in', 'ben_account');
  await expect(screen(ben, 'worlds')).toBeVisible();
  assertCleanBut(ben.diag, 401);
});

test('a joining whose answer was lost is not done twice', async ({ open }) => {
  const ana = await open();
  const [code] = await withWorlds(ana, 'ana_account', 'Ana', ['7']);
  const ben = await open();
  await createAccount(ben, 'ben_account');
  await ask(ben, '/contestants', { name: 'Ben', race: 'human', look: { body: 0, color: 0 } });
  const badGateway = { status: 502, body: 'Bad gateway' };
  // A server that is out as the link is opened: the code waits.
  await ben.route('**/api/worlds/look', (route) => route.fulfill(badGateway), { times: 1 });
  await ben.goto(ana.url() + `?world=${code}`);
  await expect(screen(ben, 'try-again')).toBeVisible();
  await ui(ben, 'try-again').click();
  await expect(ui(ben, 'joining')).toBeVisible();

  await ben.route('**/api/worlds/join', async (route) => {
    await route.fetch();
    await route.fulfill(badGateway);
  }, { times: 1 });
  await ui(ben, 'pick').click();
  await ui(ben, 'sign-here').click();
  await expect(message(ben)).toHaveText('The server cannot be reached.');
  await expect(ui(ben, 'joining')).toBeVisible();
  await ui(ben, 'sign-here').click();
  await expect(ui(ben, 'world')).toBeFocused();
  await expect(ui(ben, 'world')).toContainText('Ben, level 1 · with Ana');
  expect(ben.diag.pageErrors).toEqual([]);
});

test('somebody with a link may play without an account, and nothing is sent', async ({ open }) => {
  const page = await open('?world=ZZZZZZ');
  await ui(page, 'play').click();
  await ui(page, 'back').click();
  await expect(screen(page, 'sign-in')).not.toContainText('needs an account');
  await ui(page, 'play').click();
  await page.locator('button[data-race=human]').click();
  await ui(page, 'next').click();
  await ui(page, 'create').click();
  await floorStarted(page);
  expect(page.diag.requests.filter((url) => url.includes('/api/'))).toEqual([]);
  assertClean(page.diag);
});

test('while a request is out no other is sent, and a failed one has its words', async ({ server, open }) => {
  const page = await open();
  await withWorlds(page, 'mags', 'Mags', ['7']);
  let answer = null;
  await page.route('**/api/worlds/enter', (route) => { answer = () => route.fulfill({ status: 502, body: 'Bad gateway' }); });
  await ui(page, 'go-in').click();
  await expect.poll(() => typeof answer).toBe('function');
  for (const name of ['go-in', 'leave-world', 'new-world', 'join-world']) await expect(ui(page, name)).toBeDisabled();
  await answer();
  await expect(message(page)).toHaveText('The server cannot be reached.');
  await expect(ui(page, 'go-in')).toBeEnabled();

  // The list itself: File Unavailable, and back.
  await page.route('**/api/worlds', (route) => route.fulfill({ status: 502, body: 'Bad gateway' }), { times: 1 });
  await page.reload();
  await expect(screen(page, 'try-again')).toBeVisible();
  await ui(page, 'try-again').click();
  await expect(ui(page, 'world')).toHaveCount(1);

  signOutElsewhere(server);
  await ui(page, 'leave-world').click();
  await ui(page, 'leave-world-sure').click();
  await expect(screen(page, 'sign-in')).toBeVisible();
  await expect(message(page)).toHaveText('Sign in again.');
  expect(count(server, 'worlds')).toBe(1);
  expect(page.diag.pageErrors).toEqual([]);
});

test('with no clipboard the link is there to copy by hand', async ({ server, open }) => {
  const page = await open();
  const [code] = await withWorlds(page, 'mags', 'Mags', ['7']);
  await page.evaluate(() => Object.defineProperty(navigator, 'clipboard', { value: undefined }));
  await ui(page, 'copy-world').click();
  await expect(ui(page, 'copy-world')).toHaveText('Press copy');
  await expect(ui(page, 'copy-world')).toHaveAccessibleName(new RegExp(`Press copy.*${code}`));
  await expect(page.locator('input[name=link]')).toHaveValue(`${server.origin}/?world=${code}`);
  expect(await page.evaluate(() => window.getSelection().toString() || document.activeElement.value)).toContain(code);
  assertClean(page.diag);
});

test('clear a room, close the page, come back: it is cleared, with the gold, the gear and the bar at hand', async ({ server, open }) => {
  const page = await open();
  const code = await inWorld(page);
  await expect(filing(page)).toHaveText(''); // Nothing has been filed yet.
  await clearRoom(page, 1);
  await expect(filing(page)).toHaveText('Filed');
  await expect(filing(page)).toHaveText('');
  await act(page, 'testShow', { sheet: { gold: 41, gear: { brass_knuckles: 1 }, spare: [null, 'walk_it_off', null, null] } });
  await page.keyboard.press('KeyR');
  await expect.poll(async () => (await sheetOf(page)).bar).toBe(1);
  await page.keyboard.press('Escape'); // So that nothing more is picked up.
  await expect(ui(page, 'pause')).toBeVisible();
  const before = await sheetOf(page);
  expect(before.gold).toBeGreaterThanOrEqual(41);
  expect(before.loadout).toEqual([null, 'walk_it_off', null, null]);

  const again = await page.context().newPage();
  again.diag = attachDiagnostics(again);
  again.diag.allowedOrigins.push(server.origin);
  await page.close();
  await again.goto(`${server.origin}/?floor=3&seed=other`);
  await expect(ui(again, 'world')).toContainText('1 room cleared');
  await goIn(again, code);
  expect(await clearedRooms(again)).toContain(1);
  expect(await sheetOf(again)).toEqual(before);
  // The world has a floor and a seed of its own, and whoever has been here knows the keys.
  expect(await stateOf(again)).toMatchObject({ floorNumber: 1, runSeed: normalizeSeed('7') });
  await expect(ui(again, 'prompt')).toBeHidden();
  assertClean(page.diag);
  assertClean(again.diag);
});

test('quit in a fight and that room is shut again', async ({ server, open }) => {
  const page = await open();
  const code = await inWorld(page);
  await clearRoom(page, 1);
  await expect(filing(page)).toHaveText('Filed');
  await startFight(page, 2);
  await page.goto(`${server.origin}/`);
  await goIn(page, code);
  expect(await stateOfRoom(page, 2)).toBe('unseen');
  expect(await clearedRooms(page)).toContain(1);
  assertClean(page.diag);
});

test('the pause card says that leaving a fight undoes it, and only in one', async ({ open }) => {
  const page = await open();
  await inWorld(page);
  const warning = ui(page, 'leave-undoes');
  await page.keyboard.press('Escape');
  await expect(ui(page, 'leave')).toBeVisible();
  await expect(warning).toBeHidden();
  await expect(ui(page, 'leave')).toHaveAccessibleDescription('');
  await page.keyboard.press('Escape');
  await startFight(page, 1);
  await page.keyboard.press('Escape');
  await expect(warning).toHaveText('Leave now and this room is done again.');
  await expect(ui(page, 'leave')).toHaveAccessibleDescription('Leave now and this room is done again.');
  // The card at its tallest, with the link to copy by hand.
  await page.evaluate(() => Object.defineProperty(navigator, 'clipboard', { value: undefined }));
  await page.locator('#pause [data-ui=copy-world]').click();
  await expect(page.locator('#pause input[name=link]')).toBeVisible();
  for (const size of SIZES) {
    await page.setViewportSize(size);
    for (const each of [ui(page, 'resume'), ui(page, 'leave'), warning]) await expect(each).toBeInViewport({ ratio: 1 });
  }
  await page.keyboard.press('Escape');
  await soon(page, { finish: true });
  await expect.poll(() => stateOfRoom(page, 1)).toBe('cleared');
  await page.keyboard.press('Escape');
  await expect(ui(page, 'leave')).toBeVisible();
  await expect(warning).toBeHidden();
  await expect(ui(page, 'leave')).toHaveAccessibleDescription('');
  await page.keyboard.press('Escape');

  // A Segment is in a room that stays cleared.
  await soon(page, { segment: { roomId: 2, id: 'wager' }, sheets: { c1: { gold: 50 } } });
  const signAt = () => page.evaluate(() => window.__game.telemetry().interactables.sign);
  await expect.poll(async () => (await signAt())?.roomId).toBe(2);
  const { x, z } = await signAt();
  await soon(page, { places: { c1: { x: x + 1, z } } });
  await expect(ui(page, 'segment-offer')).toBeVisible();
  await page.keyboard.press('KeyE');
  await expect.poll(() => stateOfRoom(page, 2)).toBe('live');
  await page.keyboard.press('Escape');
  await expect(warning).toHaveText('Leave now and this Segment is undone.');
  await expect(ui(page, 'leave')).toHaveAccessibleDescription('Leave now and this Segment is undone.');
  assertClean(page.diag);
});

test('the Career Fair opens for whoever comes back to it unsigned, and not for the signed', async ({ server, open }) => {
  const page = await open();
  const [signed, unsigned] = await withWorlds(page, 'mags', 'Mags', ['7', '8']);
  for (const code of [signed, unsigned]) store(server, code, { floor: 3, saves: 1 });
  storeSheet(server, signed, { level: 9, xp: 5, cls: 'bouncer' });
  storeSheet(server, unsigned, { level: 9, xp: 5 });
  await page.reload();
  await goIn(page, unsigned);
  await expect(page.locator('.panel-frame.careers')).toBeVisible();
  await page.goto(`${server.origin}/`);
  await goIn(page, signed);
  await expect.poll(() => page.evaluate(() => window.__game.state().time)).toBeGreaterThan(4);
  expect(await page.evaluate(() => window.__game.telemetry().ui.panel)).toBe(null);
  assertClean(page.diag);
});

test('a friend new to the game is taught the keys in a world that has been played, and its owner is not', async ({ server, open }) => {
  const ana = await open();
  const [code] = await withWorlds(ana, 'ana_account', 'Ana', ['7']);
  store(server, code, { saves: 3 });
  storeSheet(server, code, { level: 6, xp: 20 });
  const ben = await open();
  await createAccount(ben, 'ben_account');
  const { contestant } = await ask(ben, '/contestants', { name: 'Ben', race: 'human', look: { body: 0, color: 0 } });
  await ask(ben, '/worlds/join', { code, contestant: contestant.id });
  await ben.reload();
  // Whoever left before doing anything is as new as before.
  for (let visit = 1; visit <= 2; visit += 1) {
    await goIn(ben, code);
    expect((await sheetOf(ben)).level).toBe(5);
    await expect(ui(ben, 'prompt')).toContainText('Walk');
    await expect(filing(ben)).toHaveText('Filed');
    await ben.keyboard.press('Escape');
    await ui(ben, 'leave').click();
    await expect(ui(ben, 'world')).toBeVisible();
  }
  await goIn(ana, code);
  await expect.poll(() => tickOf(ana)).toBeGreaterThan(30);
  await expect(ui(ana, 'prompt')).toBeHidden();
  for (const page of [ana, ben]) assertClean(page.diag);
});

test('whoever comes back is told of the second bar when something is first on it, and not on the next visit', async ({ server, open }) => {
  const page = await open();
  const [code] = await withWorlds(page, 'mags', 'Mags', ['7']);
  store(server, code, { saves: 3 });
  storeSheet(server, code, { level: 6, xp: 20 });
  await page.reload();
  await goIn(page, code);
  await expect.poll(() => tickOf(page)).toBeGreaterThan(30);
  await expect(ui(page, 'prompt')).toBeHidden();
  const [first, ...rest] = (await stateOf(page)).contestants[0].loadout;
  expect(first).toBeTruthy();
  await act(page, 'testShow', { sheet: { loadout: [null, ...rest], spare: [first, null, null, null] } });
  await expect(ui(page, 'prompt')).toContainText('Swap to your other four skills');
  await expect(filing(page)).toHaveText('Filed');
  await expect(filing(page)).toHaveText('');
  await page.keyboard.press('Escape');
  await ui(page, 'leave').click();
  await expect(ui(page, 'world')).toBeVisible();
  await goIn(page, code);
  await expect.poll(() => tickOf(page)).toBeGreaterThan(30);
  await expect(ui(page, 'prompt')).toBeHidden();
  assertClean(page.diag);
});

test('a second tab takes the world, and the first says so', async ({ server, open }) => {
  const first = await open();
  const asked = questions(first);
  const code = await inWorld(first);
  await first.keyboard.press('Escape');
  await expect(ui(first, 'pause')).toBeVisible();
  await first.keyboard.press('Escape');

  const second = await first.context().newPage();
  second.diag = attachDiagnostics(second);
  second.diag.allowedOrigins.push(server.origin);
  await second.goto(`${server.origin}/`);
  await goIn(second, code);
  await first.bringToFront();
  await act(first, 'testSetGold', { gold: 9 });
  const card = ui(first, 'world-lost');
  await expect(card).toBeVisible();
  await expect(card).toContainText('This world was opened somewhere else. Nothing more is saved here.');
  await expect(ui(first, 'world-lost-back')).toBeFocused();
  await expect(filing(first)).toHaveText('');

  // The floor stands still, and no key gets past the card.
  const tick = await tickOf(first);
  for (const key of ['KeyD', 'KeyE', 'Tab', 'Escape', 'Escape', 'KeyM', 'KeyN', 'Space']) await first.keyboard.press(key);
  await first.mouse.click(300, 300);
  await first.waitForTimeout(500); // Nor does the card take a press for its first half second.
  expect(await tickOf(first)).toBe(tick);
  await expect(card).toBeVisible();
  await expect(ui(first, 'pause')).toBeHidden();
  await expect(ui(first, 'panel')).toHaveCount(0);

  await ui(first, 'world-lost-back').press('Enter');
  await expect(ui(first, 'world')).toBeVisible();
  expect(asked).toEqual([]);
  expect(first.diag.requests.filter((url) => url.endsWith('/end'))).toEqual([]);
  assertCleanBut(first.diag, 409);
  assertClean(second.diag);
});

/** In a world that the server says is somebody else's, as a save is sent once `ready` is done. The card is up. */
async function inWorldTaken(page, ready = async () => {}) {
  await page.route('**/api/worlds/save', async (route) => {
    await ready();
    await route.fulfill({ status: 409, json: { error: 'replaced', message: 'This world was opened somewhere else.' } });
  });
  await inWorld(page);
  await expect(ui(page, 'world-lost')).toBeVisible();
}

test('Space presses the button of the last word once it has been let go', async ({ open }) => {
  const page = await open();
  await inWorldTaken(page, () => page.keyboard.down('Space'));
  await page.keyboard.down('Space'); // Held, it repeats.
  await page.keyboard.up('Space');
  await page.waitForTimeout(500); // The card takes no press before.
  await expect(ui(page, 'world-lost')).toBeVisible();
  await page.keyboard.press('Space');
  await expect(ui(page, 'world')).toBeVisible();
});

test('the last word stands while a pad\'s attack is hammered, and takes a press once it has rested', async ({ open }) => {
  const page = await open();
  const pad = await fakePad(page);
  // From before the card comes up until well past the half second for which it takes no press at first.
  await inWorldTaken(page, () => page.evaluate((button) => {
    const { buttons } = window.__pad;
    let openAt = null;
    let presses = 0;
    window.__hammered = new Promise((done) => {
      const next = () => {
        buttons[button].pressed = !buttons[button].pressed;
        if (document.querySelector('#world-lost[open]')) {
          openAt ??= performance.now();
          if (buttons[button].pressed) presses += 1;
        }
        if (openAt === null || performance.now() < openAt + 1500) requestAnimationFrame(next);
        else { buttons[button].pressed = false; done(presses); }
      };
      next();
    });
  }, PAD_BUTTONS.attack));
  expect(await page.evaluate(() => window.__hammered)).toBeGreaterThan(3);
  await expect(ui(page, 'world-lost')).toBeVisible();
  await page.waitForTimeout(600);
  await pad.hold(PAD_BUTTONS.attack, true); // Not `tap`, as the page goes on this press.
  await expect(ui(page, 'world')).toBeVisible();
});

test('a last word that the browser closes comes back, and the floor stands still', async ({ open }) => {
  const page = await open();
  await inWorldTaken(page);
  const tick = await tickOf(page);
  // As Android's Back does the second time, whatever the page says to the first.
  await page.evaluate(() => document.getElementById('world-lost').close());
  await expect(ui(page, 'world-lost')).toBeVisible();
  await expect(ui(page, 'world-lost-back')).toBeFocused();
  await page.waitForTimeout(300);
  expect(await tickOf(page)).toBe(tick);
  await pressLastWord(page);
  await expect(ui(page, 'world')).toBeVisible();
});

test('the lost card covers the pause card', async ({ open }) => {
  const page = await open();
  await inWorldTaken(page, () => page.keyboard.press('Escape'));
  await expect(ui(page, 'pause')).toBeVisible();
  await expect(ui(page, 'world-lost-back')).toBeFocused();
  await pressLastWord(page);
  await expect(ui(page, 'world')).toBeVisible();
});

test('with the server gone the game goes on and says so, and files when it is back', async ({ server, open }) => {
  const page = await open();
  await page.clock.install();
  const code = await inWorld(page);
  await page.route('**/api/worlds/save', (route) => route.abort());
  await act(page, 'testSetGold', { gold: 33 });
  await expect(filing(page)).toHaveText('Not filed. Trying again.');
  const before = await tickOf(page);
  await page.waitForTimeout(500);
  await expect(filing(page)).toHaveText('Not filed. Trying again.'); // For as long as it is so.
  expect(await tickOf(page)).toBeGreaterThan(before);
  await page.unroute('**/api/worlds/save');
  await page.clock.fastForward(RETRY_MS);
  await expect(filing(page)).toHaveText('Filed');
  await expect(filing(page)).toHaveText('');
  expect(savesOnFile(server, code).saves).toBeGreaterThan(0);
  expect(page.diag.pageErrors).toEqual([]);
});

test('a sign-in lost on the floor and made again in another tab files what was done meanwhile', async ({ server, open }) => {
  const first = await open();
  await first.clock.install();
  const code = await inWorld(first);
  await expect(filing(first)).toHaveText('Filed');
  signOutElsewhere(server);
  await act(first, 'testSetGold', { gold: 33 });
  await expect(filing(first)).toHaveText('Not filed. Sign in again in another tab.');
  const second = await first.context().newPage();
  await second.goto(`${server.origin}/`);
  await enter(second, 'sign-in', 'mags');
  await expect(ui(second, 'world')).toHaveCount(1);
  await first.bringToFront();
  await first.clock.fastForward(RETRY_MS);
  await expect(filing(first)).toHaveText('Filed');
  await expect.poll(() => goldOnFile(server, code)).toBeGreaterThanOrEqual(33);
  assertCleanBut(first.diag, 401);
});

test('a screen reader hears of the first filing and of a change, not of each one', async ({ open }) => {
  const page = await open();
  await inWorld(page);
  await expect(filing(page)).toHaveRole('status');
  await expect(filing(page)).toHaveText('Filed');
  await expect(filing(page)).toHaveAttribute('aria-live', 'polite');
  await expect(filing(page)).toHaveText('');
  await act(page, 'testSetGold', { gold: 5 });
  await expect(filing(page)).toHaveText('Filed');
  await expect(filing(page)).toHaveAttribute('aria-live', 'off');
});

test('the pause card has the code and copies the link, with a clipboard or without', async ({ server, open }) => {
  const page = await open('', { permissions: ['clipboard-read', 'clipboard-write'] });
  const answered = page.waitForResponse('**/api/worlds/enter');
  const code = await inWorld(page);
  const { key } = await (await answered).json();
  await page.keyboard.press('Escape');
  await expect(ui(page, 'pause')).toContainText(code);
  await expect(ui(page, 'pause')).toContainText('Two of you can go in together.');
  const link = `${server.origin}/?world=${code}`;
  const copy = page.locator('#pause [data-ui=copy-world]');
  await copy.click();
  await expect(copy).toHaveText('Copied');
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(link);

  await page.keyboard.press('Escape');
  await page.keyboard.press('Escape');
  await expect(copy).toHaveText('Copy link');
  await page.evaluate(() => Object.defineProperty(navigator, 'clipboard', { value: undefined }));
  await copy.click();
  await expect(copy).toHaveText('Press copy');
  await expect(page.locator('#pause input[name=link]')).toHaveValue(link);
  await expect(page.locator('#pause input[name=link]')).toBeFocused();
  for (const size of SIZES) {
    await page.setViewportSize(size);
    for (const name of ['resume', 'leave']) await expect(ui(page, name)).toBeInViewport({ ratio: 1 });
  }

  // The visit's key is a secret on the floor too.
  const told = await page.evaluate(() => JSON.stringify([
    window.__game.state(), window.__game.telemetry(), { ...localStorage }, { ...sessionStorage }, window.location.href, document.body.innerHTML,
  ]));
  expect([told, ...page.diag.requests].filter((text) => text.includes(key))).toEqual([]);
  assertClean(page.diag);
});

test('leaving by the pause card keeps the last gold picked up', async ({ open }) => {
  const page = await open();
  const asked = questions(page);
  const code = await inWorld(page);
  await expect(filing(page)).toHaveText('Filed');
  const { gold: had, x, z } = (await stateOf(page)).contestants[0];
  await act(page, 'testSpawnCoins', { x, z, count: 4 });
  await expect.poll(async () => (await sheetOf(page)).gold).toBeGreaterThan(had);
  await page.keyboard.press('Escape');
  await expect(ui(page, 'pause')).toBeVisible();
  const before = await sheetOf(page);
  await ui(page, 'leave').click();
  await expect(ui(page, 'world')).toBeVisible();
  expect(asked).toEqual([]);
  // Once by the button, and not again as the page went.
  expect(page.diag.requests.filter((url) => url.endsWith('/end'))).toHaveLength(1);
  await goIn(page, code);
  expect(await sheetOf(page)).toEqual(before);
  assertClean(page.diag);
});

test('a quick reload waits for the last save of the page before it', async ({ server, open }) => {
  const page = await open();
  await inWorld(page);
  await expect(filing(page)).toHaveText('Filed'); // The next is not for 5 seconds.
  holdEnds(server);
  await act(page, 'testSetGold', { gold: 33 });
  await page.reload();
  await ui(page, 'go-in').click();
  await floorStarted(page);
  expect((await sheetOf(page)).gold).toBe(33);
  assertCleanBut(page.diag, 409); // Each time it asks too soon.
});

test('leaving waits two seconds for a server that does not answer, and then says so', async ({ open }) => {
  const page = await open();
  const asked = questions(page);
  await inWorld(page);
  await expect(filing(page)).toHaveText('Filed');
  let answer;
  await page.route('**/api/worlds/end', (route) => { answer = () => route.continue(); });
  await page.keyboard.press('Escape');
  await ui(page, 'leave').click();
  await expect(filing(page)).toHaveText('Filing');
  for (const name of ['leave', 'resume']) await expect(ui(page, name)).toBeDisabled();
  await page.waitForTimeout(800);
  await expect(ui(page, 'world-lost')).toBeHidden();
  const tick = await tickOf(page);
  await expect(ui(page, 'world-lost')).toContainText(NOT_FILED, { timeout: 5000 });
  expect(await tickOf(page)).toBe(tick);
  // The answer was only late.
  await answer();
  await expect(ui(page, 'world')).toBeVisible();
  expect(asked).toEqual([]);
});

test('leaving while the server is gone says what was not filed, and its button goes to the list', async ({ open }) => {
  const page = await open();
  const asked = questions(page);
  await inWorld(page);
  await expect(filing(page)).toHaveText('Filed');
  await page.route('**/api/worlds/end', (route) => route.abort());
  await page.keyboard.press('Escape');
  await ui(page, 'leave').click();
  await expect(ui(page, 'world-lost')).toContainText(NOT_FILED);
  await expect(ui(page, 'world-lost')).not.toContainText('somewhere else');
  await expect(ui(page, 'world-lost-back')).toBeFocused();
  await pressLastWord(page);
  await expect(ui(page, 'world')).toBeVisible();
  expect(asked).toEqual([]);
});

test('leaving a world that was taken, or is gone, says so', async ({ server, open }) => {
  const page = await open();
  const code = await inWorld(page);
  for (const taken of [
    () => server.db.prepare('UPDATE worlds SET visit_key = ? WHERE code = ?').run('another', code),
    () => ask(page, '/worlds/leave', { code }),
  ]) {
    await expect(filing(page)).toHaveText('Filed');
    await page.keyboard.press('Escape');
    await expect(ui(page, 'pause')).toBeVisible();
    await taken();
    await ui(page, 'leave').click();
    await expect(ui(page, 'world-lost')).toContainText('This world was opened somewhere else. Nothing more is saved here.');
    await pressLastWord(page);
    await expect(screen(page, 'worlds')).toBeVisible();
    if (await ui(page, 'go-in').count() > 0) await goIn(page, code);
  }
  await expect(ui(page, 'world')).toHaveCount(0);
});

test('the browser asks before a page with a save not sent is left, the older ones too', async ({ open }) => {
  const page = await open();
  await page.clock.install();
  await inWorldNotFiled(page);
  // Older browsers go by `returnValue` alone.
  const asks = () => page.evaluate(() => {
    const event = document.createEvent('BeforeUnloadEvent');
    event.initEvent('beforeunload', false, true);
    window.dispatchEvent(event);
    return [event.defaultPrevented, event.returnValue !== ''];
  });
  expect(await asks()).toEqual([true, true]);
  // The next try is out, with no answer.
  await page.unroute('**/api/worlds/{save,end}');
  let answer;
  await page.route('**/api/worlds/save', (route) => { answer = () => route.continue(); }, { times: 1 });
  await page.clock.fastForward(RETRY_MS);
  await expect.poll(() => typeof answer).toBe('function');
  expect(await asks()).toEqual([true, true]);
  await expect(filing(page)).toHaveText('Not filed. Trying again.');
  const asked = questions(page, 'dismiss');
  await ui(page, 'leave').click();
  await expect.poll(() => asked).toEqual(['beforeunload']);
  await expect(ui(page, 'leave')).toBeEnabled();
  expect(page.diag.requests.filter((url) => url.endsWith('/end'))).toEqual([]);
  await answer();
  await expect(filing(page)).toHaveText('Filed');
  expect(await asks()).toEqual([false, false]);
});

test('leaving while a save fails is asked about, and whoever stays plays on', async ({ server, open }) => {
  const page = await open();
  await page.clock.install();
  const asked = questions(page, 'dismiss');
  const code = await inWorldNotFiled(page);
  await ui(page, 'leave').click();
  await expect.poll(() => asked).toEqual(['beforeunload']);
  await expect(ui(page, 'world-lost')).toBeHidden();
  await ui(page, 'resume').click();
  const before = await tickOf(page);
  await expect.poll(() => tickOf(page)).toBeGreaterThan(before + 30);
  expect(page.diag.requests.filter((url) => url.endsWith('/end'))).toEqual([]);

  await page.unroute('**/api/worlds/{save,end}');
  await page.clock.fastForward(RETRY_MS);
  await expect(filing(page)).toHaveText('Filed');
  expect(goldOnFile(server, code)).toBeGreaterThanOrEqual(33);
  await page.keyboard.press('Escape');
  await ui(page, 'leave').click();
  await expect(ui(page, 'world')).toBeVisible();
  expect(asked).toHaveLength(1); // All was filed by then.
});

test('leaving while a save fails goes to the list once the question is accepted', async ({ server, open }) => {
  const page = await open();
  const asked = questions(page);
  const code = await inWorldNotFiled(page);
  // The server is back before the next try, so what is sent as the page goes gets there.
  await page.unroute('**/api/worlds/{save,end}');
  await page.route('**/api/worlds/save', (route) => route.abort());
  expect(goldOnFile(server, code)).toBeLessThan(33);
  await ui(page, 'leave').click();
  await expect(ui(page, 'world')).toBeVisible();
  expect(asked).toEqual(['beforeunload']);
  await expect.poll(() => goldOnFile(server, code)).toBeGreaterThanOrEqual(33);
});

test('a page the browser kept is loaded afresh, as its visit has ended', async ({ open }) => {
  const page = await open();
  const asked = questions(page);
  await inWorldNotFiled(page);
  await page.evaluate(() => {
    for (const type of ['pagehide', 'pageshow']) window.dispatchEvent(new PageTransitionEvent(type, { persisted: true }));
  });
  await expect(ui(page, 'world')).toBeVisible();
  expect(asked).toEqual([]); // The question was for when it was left.
});

test('after the last floor E goes back to the list, where the world is finished', async ({ server, open }) => {
  const page = await open();
  const [code] = await withWorlds(page, 'mags', 'Mags', ['7']);
  store(server, code, { floor: LAST });
  storeSheet(server, code, { cls: 'bouncer' }); // Or the Career Fair would open.
  await page.reload();
  await goIn(page, code);
  await takeTheStairs(page);
  await expect(ui(page, 'results')).toContainText('You got out');
  await expect(ui(page, 'results')).toContainText('Subscribers');
  await expect(ui(page, 'results')).not.toContainText('Most watched'); // It would be of this visit alone.
  await expect(ui(page, 'results-on')).toHaveText('Back to your worlds E');
  await expect(ui(page, 'results-on')).toBeFocused();
  await expect(ui(page, 'results-new')).toHaveCount(0);
  await expect(ui(page, 'results-reel')).toBeVisible();
  await page.keyboard.press('KeyE');
  await expect(ui(page, 'world')).toBeVisible();
  await expect(ui(page, 'world')).toContainText('Finished');
  await expect(ui(page, 'go-in')).toHaveCount(0);
  assertClean(page.diag);
});

test('the way to the Highlight Reel files the last of a world too, or says that it could not', async ({ server, open }) => {
  const page = await open();
  const [code] = await withWorlds(page, 'mags', 'Mags', ['7']);
  const ends = () => page.diag.requests.filter((url) => url.endsWith('/end')).length;
  for (const gone of [true, false]) {
    store(server, code, { floor: LAST, finished: false });
    await page.reload();
    await goIn(page, code);
    await takeTheStairs(page);
    const before = ends();
    let answer;
    await page.route('**/api/worlds/end', (route) => { answer = () => (gone ? route.abort() : route.continue()); }, { times: 1 });
    await ui(page, 'results-reel').click();
    await expect.poll(() => typeof answer).toBe('function');
    for (const name of ['results-reel', 'results-on']) await expect(ui(page, name)).toBeDisabled();
    await answer();
    if (gone) {
      await expect(ui(page, 'world-lost')).toContainText(NOT_FILED);
      await pressLastWord(page);
      await expect(ui(page, 'world')).toBeVisible();
    } else {
      await expect(screen(page, 'reel')).toBeVisible();
    }
    expect(ends()).toBe(before + 1);
  }
  expect(page.diag.pageErrors).toEqual([]);
});

test('a floor with another below it leads there, and the world is saved at its entrance', async ({ server, open }) => {
  const page = await open();
  const code = await inWorld(page);
  await takeTheStairs(page);
  await expect(ui(page, 'results-on')).toHaveText('Take the stairs down E');
  await expect.poll(() => savesOnFile(server, code).floor).toBe(2);
  await page.keyboard.press('KeyE');
  await expect.poll(async () => (await stateOf(page)).floorNumber).toBe(2);
  assertClean(page.diag);
});

const SIZES = [{ width: 1280, height: 720 }, { width: 800, height: 450 }, { width: 375, height: 812 }];

/** Text that runs out of its row or over another part of it, as [code, part]. */
const spills = (page) => page.evaluate(() => {
  const wrong = [];
  const { clientWidth, scrollWidth } = document.getElementById('screens');
  if (scrollWidth > clientWidth) wrong.push(['screens', scrollWidth - clientWidth]);
  for (const row of document.querySelectorAll('[data-ui=world]')) {
    const box = row.getBoundingClientRect();
    const parts = [...row.querySelectorAll('strong, p, button, input')].map((part) => {
      const range = document.createRange();
      range.selectNodeContents(part);
      const text = part.matches('button, input') ? part.getBoundingClientRect() : range.getBoundingClientRect();
      return { part, text };
    });
    for (const { part, text } of parts) {
      if (text.left < box.left || text.right > box.right + 0.5 || text.bottom > box.bottom + 0.5) wrong.push([row.dataset.code, part.textContent]);
      for (const other of parts) {
        if (other.part === part) continue;
        const over = Math.min(text.right, other.text.right) - Math.max(text.left, other.text.left) > 1
          && Math.min(text.bottom, other.text.bottom) - Math.max(text.top, other.text.top) > 1;
        if (over) wrong.push([part.textContent, other.part.textContent]);
      }
    }
  }
  return wrong;
});

test('twenty worlds fit every size, whatever is in them', async ({ server, open }) => {
  const page = await open();
  const codes = await withWorlds(page, 'mags', 'Mags', Array.from({ length: 20 }, (_, n) => String(n)));
  const [long, odd, unread] = codes.slice(-3);
  store(server, long, { seed: 'W'.repeat(40), floor: 2, rooms: ['Reception'] });
  store(server, odd, { floor: 90, rooms: ['a', 'b'] }); // One that no server has.
  store(server, unread, { seed: 5, floor: 'two' });
  // Seven others in the longest world, with names longer than a contestant's can be.
  const { db } = server;
  const { id: worldId } = db.prepare('SELECT id FROM worlds WHERE code = ?').get(long);
  const look = JSON.stringify({ body: 0, color: 0 });
  for (let number = 2; number <= 8; number += 1) {
    const account = db.prepare('INSERT INTO accounts SELECT NULL, ?, password_hash, created_at FROM accounts LIMIT 1').run(`other_${number}`).lastInsertRowid;
    const contestant = db.prepare('INSERT INTO contestants (account_id, name, race, look, created_at) VALUES (?, ?, ?, ?, 0)')
      .run(account, `W${number}`.padEnd(26, 'W'), 'human', look).lastInsertRowid;
    db.prepare('INSERT INTO world_members (world_id, account_id, contestant_id, number, joined_at) VALUES (?, ?, ?, ?, 0)')
      .run(worldId, account, contestant, number);
  }
  for (const size of SIZES) {
    await page.setViewportSize(size);
    await page.reload();
    await expect(ui(page, 'world')).toHaveCount(20);
    const row = (code) => page.locator(`[data-code="${code}"]`);
    await expect(row(long)).toContainText('The Lido Deck');
    await expect(row(long)).toContainText('1 room cleared');
    await expect(row(odd)).toContainText('Floor 90');
    await expect(row(odd)).toContainText('2 rooms cleared');
    await expect(row(unread)).not.toContainText('seed');
    await expect(row(unread)).not.toContainText('Floor');
    await row(long).locator('[data-ui=leave-world]').click();
    expect(await spills(page), `${size.width} by ${size.height}`).toEqual([]);

    // What a press on the first row is told is in sight.
    await ui(page, 'world-code').fill('ZZZZZZ');
    await row(odd).locator('[data-ui=go-in]').click();
    await expect(message(page)).toHaveText('Reload the page to go in.');
    await expect(message(page)).toBeInViewport({ ratio: 1 });
    // The last row can be brought out from under the bar.
    await ui(page, 'leave-world').last().focus();
    const [last, bar] = await Promise.all([ui(page, 'leave-world').last(), page.locator('.signing')].map((each) => each.boundingBox()));
    expect(last.y + last.height).toBeLessThanOrEqual(bar.y);
  }
  const labels = await page.locator('[data-ui=world] button').evaluateAll((all) => all.map((each) => each.getAttribute('aria-label')));
  expect(new Set(labels).size).toBe(labels.length);
  assertCleanBut(page.diag, 409);
});

test('The Season is a button away for whoever is signed in, and the worlds are as they were on the way back', async ({ open, server }) => {
  const page = await open();
  await withWorlds(page, 'seasoned', 'Ondine', ['before-season']);
  await page.reload();
  await expect(screen(page, 'worlds')).toBeVisible();
  const worlds = count(server, 'worlds');
  await ui(page, 'season').click();
  await expect(page).toHaveURL(/[?&]season=1/);
  await expect(screen(page, 'worlds')).toHaveCount(0);
  await page.goBack();
  await expect(screen(page, 'worlds')).toBeVisible();
  expect(count(server, 'worlds')).toBe(worlds);
  assertClean(page.diag);
});
