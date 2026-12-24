// Worlds Under Contract: the list of saved worlds, and the way from it to the floor and back.

import { test as base, expect as baseExpect } from 'playwright/test';
import { normalizeSeed } from '../../src/core/rng.js';
import { assertClean, assertCleanBut, attachDiagnostics, startGameServer } from './helpers.js';

const expect = baseExpect.configure({ timeout: 20_000 });
base.describe.configure({ timeout: 120_000 });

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
  store(server, code, { floor: 3, finished: true });
  await page.reload();
  await expect(ui(page, 'world')).toContainText('The Fairgrounds');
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
  store(server, code, { floor: 3, finished: true });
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
  store(server, odd, { floor: 9, rooms: ['a', 'b'] });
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
    await expect(row(odd)).toContainText('Floor 9');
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
