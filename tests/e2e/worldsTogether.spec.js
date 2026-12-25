// Two members of one saved world: the table where they meet, and the floor they start on together.

import { test as base, expect as baseExpect } from 'playwright/test';
import { contentMark } from '../../src/game/contentMark.js';
import { FLOORS } from '../../src/world/floors/index.js';
import { assertClean, attachDiagnostics, soon, startGameServer } from './helpers.js';

const expect = baseExpect.configure({ timeout: 20_000 });
base.describe.configure({ timeout: 240_000 });
base.use({ actionTimeout: 20_000 });

const PASSWORD = 'correct horse';
const TOKEN_KEY = 'fine-print-live.token';
const LAST = Math.max(...Object.keys(FLOORS).map(Number));

/** `open(query, person)` gives a page in a browser of its own, signed in as `person` if there is one. */
const test = base.extend({
  server: async ({}, use) => {
    const server = await startGameServer();
    await use(server);
    await server.close();
  },
  open: async ({ browser, server }, use) => {
    const contexts = [];
    await use(async (query = '', person = null, options = {}) => {
      const localStorage = person ? [{ name: TOKEN_KEY, value: person.token }] : [];
      const context = await browser.newContext({
        viewport: { width: 800, height: 450 }, // Small, as both pages draw at once.
        storageState: { cookies: [], origins: [{ origin: server.origin, localStorage }] },
        ...options,
      });
      contexts.push(context);
      return openPage(context, server, query);
    });
    await Promise.all(contexts.map((context) => context.close()));
  },
});

/**
 * `page.went` has the query of every address the page has had, and `page.faults` each error in its console but those
 * of a save that the other page had sent first. The text does not say which request was refused; its place does.
 */
async function openPage(context, server, query = '') {
  const page = await context.newPage();
  page.diag = attachDiagnostics(page);
  page.diag.allowedOrigins.push(server.origin);
  page.went = [];
  page.faults = [];
  page.on('console', (said) => {
    const isLateSave = said.location().url === `${server.origin}/api/worlds/save` && said.text().includes('status of 409');
    if (said.type() === 'error' && !isLateSave) page.faults.push(`${said.text()} (${said.location().url})`);
  });
  page.on('framenavigated', (frame) => { if (frame === page.mainFrame()) page.went.push(new URL(frame.url()).search); });
  await page.goto(`${server.origin}/${query}`);
  return page;
}

const ui = (page, name) => page.locator(`[data-ui="${name}"]`);
const screen = (page, name) => page.locator(`#screens section[data-screen="${name}"]`);
const message = (page) => ui(page, 'message');
const act = (page, name, args) => page.evaluate(([what, given]) => window.__game.act(what, given), [name, args]);
const stateOf = (page) => page.evaluate(() => window.__game.state());
const roomsAre = async (page, wanted) => (await stateOf(page)).rooms.filter(({ state }) => state === wanted).map(({ id }) => id);
const clearedRooms = (page) => roomsAre(page, 'cleared');
const visitOn = ({ db }, code) => db.prepare('SELECT visit_key FROM worlds WHERE code = ?').get(code).visit_key;

/** As `assertClean`, for a page that has been on a floor for two: both save, and the second of each is refused. */
const assertCleanFloor = ({ diag, faults }) => assertClean({ ...diag, consoleErrors: faults });

async function ask(server, path, body, token) {
  const response = await fetch(`${server.origin}/api${path}`, {
    method: 'POST', headers: token ? { authorization: `Bearer ${token}` } : {}, body: JSON.stringify(body),
  });
  const answer = await response.json();
  if (!response.ok) throw new Error(answer.message);
  return answer;
}

/** Somebody with an account and one contestant: { username, token, contestant }. */
async function person(server, name) {
  const username = `${name.toLowerCase()}_account`;
  const { token } = await ask(server, '/register', { username, password: PASSWORD });
  const { contestant } = await ask(server, '/contestants', { name, race: 'human', look: { body: 0, color: 0 } }, token);
  return { username, token, contestant: contestant.id };
}

const join = (server, code, { token, contestant }) => ask(server, '/worlds/join', { code, contestant }, token);

/** People who have all signed one world, made by the first: { code, people }. */
async function worldOf(server, ...names) {
  const people = [];
  for (const name of names) people.push(await person(server, name));
  const [first, ...others] = people;
  const { code } = await ask(server, '/worlds', { contestant: first.contestant, seed: '7' }, first.token);
  for (const each of others) await join(server, code, each);
  return { code, people };
}

async function signIn(page, username) {
  await page.locator('input[name=username]').fill(username);
  await page.locator('input[name=password]').fill(PASSWORD);
  await ui(page, 'sign-in').click();
}

const bothSeated = async (pages, names) => {
  for (const page of pages) await expect(ui(page, 'seat')).toHaveText(names);
};

async function bothReady(pages) {
  for (const page of pages) await ui(page, 'ready').click();
}

const bothOnTheFloor = (pages) => Promise.all(pages.map(
  (page) => page.waitForFunction(() => window.__game?.state().tick > 30, null, { timeout: 60_000 }),
));

async function clearRoom(page, roomId) {
  const stateOfRoom = async () => (await stateOf(page)).rooms.find(({ id }) => id === roomId).state;
  await act(page, 'testOpenAllDoors');
  const { cx: x, cz: z } = await page.evaluate((id) => window.__game.telemetry().world.dungeon.rooms[id], roomId);
  await soon(page, { places: { c1: { x, z } } });
  await expect.poll(stateOfRoom).toBe('live');
  await soon(page, { finish: true });
  await expect.poll(stateOfRoom).toBe('cleared');
}

test('two members sit down and start in the same world', async ({ server, open }) => {
  const { code, people } = await worldOf(server, 'Ana', 'Ben');
  const ana = await open('', people[0]);
  await ui(ana, 'go-in').click();
  await bothOnTheFloor([ana]);
  await clearRoom(ana, 1);
  await expect(ui(ana, 'filing')).toHaveText('Filed');
  await ana.keyboard.press('Escape');
  await ui(ana, 'leave').click();
  await expect(ui(ana, 'world')).toContainText('1 room cleared');

  await ui(ana, 'with-friend').click();
  await expect(ui(ana, 'code')).toHaveText(code);
  await expect(ana.locator('input[name=link]')).toHaveValue(`${server.origin}/?world=${code}`);
  await expect(screen(ana, 'table')).not.toContainText('saved');
  expect(ana.url()).toBe(`${server.origin}/?table=${code}`);
  const ben = await open(`?world=${code}`, people[1]);
  const pages = [ana, ben];
  await bothSeated(pages, [/^Ana/, /^Ben/]);
  expect(ben.url()).toBe(`${server.origin}/?table=${code}`);

  await bothReady(pages);
  await bothOnTheFloor(pages);
  for (const page of pages) {
    expect(await clearedRooms(page)).toContain(1);
    const { contestants, runSeed } = await stateOf(page);
    expect(contestants.map(({ name }) => name)).toEqual(['Ana', 'Ben']);
    expect(runSeed).toBe((await stateOf(ana)).runSeed);
    expect(page.url()).toBe(`${server.origin}/`);
    expect(await page.evaluate(() => /native code/.test(String(Math.sin)))).toBe(false);
  }
  await expect.poll(async () => {
    const [a, b] = await Promise.all(pages.map((page) => page.evaluate(() => window.__game.telemetry().duo.hashes)));
    const shared = Object.keys(a).filter((tick) => tick in b);
    return shared.length > 0 && shared.every((tick) => a[tick] === b[tick]);
  }).toBe(true);

  // Neither the visit's key nor a sign-in is where somebody could come across it.
  const key = visitOn(server, code);
  for (const [i, page] of pages.entries()) {
    const kept = await page.evaluate(() => JSON.stringify([{ ...sessionStorage }, window.location.href, window.history.state, window.__game.telemetry()]));
    const seen = [kept, ...page.diag.requests, ...page.went, ...page.diag.consoleErrors, ...page.diag.consoleWarnings];
    expect(seen.filter((text) => text.includes(key) || text.includes(people[i].token))).toEqual([]);
    // The sign-in alone is stored for the next visit.
    const stored = await page.evaluate(() => ({ ...localStorage }));
    expect(stored[TOKEN_KEY]).toBe(people[i].token);
    expect(JSON.stringify(stored)).not.toContain(key);
  }

  // A reload is a way out: to the list, and not to an empty table.
  await ana.reload();
  await expect(ui(ana, 'world')).toContainText('with Ben');
  expect(ana.url()).toBe(`${server.origin}/`);
  for (const page of pages) assertCleanFloor(page);
});

/** Holds back every end of a visit until a world has been looked up twice more. */
function holdEnds({ http }) {
  let letGo;
  const lookedTwice = new Promise((resolve) => { letGo = resolve; });
  let looks = 0;
  const [handle] = http.listeners('request');
  http.removeListener('request', handle);
  http.on('request', async (req, res) => {
    if (req.url === '/api/worlds/look') res.on('finish', () => { looks += 1; if (looks === 2) letGo(); });
    if (req.url === '/api/worlds/end') await lookedTwice;
    handle(req, res);
  });
}

test('the way from a run alone to the table waits for the last save of that run', async ({ server, open }) => {
  const { code, people } = await worldOf(server, 'Ana', 'Ben');
  const ana = await open('', people[0]);
  await ui(ana, 'go-in').click();
  await bothOnTheFloor([ana]);
  await expect(ui(ana, 'filing')).toHaveText('Filed'); // The next is not for 5 seconds.
  holdEnds(server);
  await act(ana, 'testSetGold', { gold: 33 });
  await ana.reload();
  await ui(ana, 'with-friend').click();
  await expect(ana.getByRole('status')).toHaveText('Finding you both a table…');
  await expect(ui(ana, 'seat').first()).toHaveText(/^Ana/);
  const pages = [ana, await open(`?table=${code}`, people[1])];
  await bothSeated(pages, [/^Ana/, /^Ben/]);
  await bothReady(pages);
  await bothOnTheFloor(pages);
  for (const page of pages) {
    expect((await stateOf(page)).contestants.map(({ gold }) => gold)).toEqual([33, 0]);
    assertCleanFloor(page);
  }
});

/** What makes a floor fail as it opens, by when it does. */
const FAULTS = {
  'before its visit has a keeper': () => {
    const { getContext } = HTMLCanvasElement.prototype;
    HTMLCanvasElement.prototype.getContext = function get(kind, ...rest) {
      return kind.startsWith('webgl') ? null : getContext.call(this, kind, ...rest);
    };
  },
  'with a keeper and nothing to show its state': () => {
    window.ResizeObserver = class { constructor() { throw new Error('no observer'); } };
  },
  'with all it needs to close by itself': () => {
    const { getElementById } = Document.prototype;
    Document.prototype.getElementById = function get(id) {
      if (id === 'sound-hint' && getElementById.call(this, 'world-lost')) throw new Error('late');
      return getElementById.call(this, id);
    };
  },
};

/** Counts what the server is asked: Playwright does not hear of a request made as its page goes. */
function countAsked({ http }) {
  const asked = { end: 0, keep: 0 };
  http.on('request', ({ url }) => { asked[url.split('/').at(-1)] += 1; });
  return asked;
}

for (const [when, spoil] of Object.entries(FAULTS)) {
  test(`a floor that fails ${when} ends the visit once, and the friend can go in`, async ({ server, open }) => {
    const { code, people } = await worldOf(server, 'Ana', 'Ben');
    const ana = await open('', people[0]);
    await ana.clock.install();
    await ana.addInitScript(spoil);
    await ana.reload();
    const asked = countAsked(server);
    await ui(ana, 'go-in').click();
    await expect(ana.getByRole('alert')).toContainText('The floor failed to open.');
    await expect.poll(() => visitOn(server, code)).toBe(null);

    const ben = await open('', people[1]);
    await ui(ben, 'go-in').click();
    await bothOnTheFloor([ben]);
    const key = visitOn(server, code);
    // Ana's page stays open, and says no word for a visit that is over.
    await ana.clock.runFor(95_000);
    await ana.waitForTimeout(300);
    expect(asked).toMatchObject({ end: 1, keep: 0 });
    await ana.close({ runBeforeUnload: true });
    await ben.waitForTimeout(500);
    expect(asked).toMatchObject({ end: 1, keep: 0 });
    expect(visitOn(server, code)).toBe(key);
    expect(ana.diag.pageErrors).toEqual([]);
    // Nor does the keeper look for the floor's screens, which may not be there.
    expect(ana.faults.filter((text) => !/WebGL|no observer|late/.test(text))).toEqual([]);
    assertClean(ben.diag);
  });
}

for (const [when, spoil] of Object.entries(FAULTS)) {
  test(`a floor for two that fails on one page ${when} lets go of the friend and of the visit`, async ({ server, open }) => {
    const { code, people } = await worldOf(server, 'Ana', 'Ben');
    const ana = await open('', people[0]);
    await ana.addInitScript(spoil);
    await ana.goto(`${server.origin}/?table=${code}`);
    const ben = await open(`?table=${code}`, people[1]);
    await bothSeated([ana, ben], [/^Ana/, /^Ben/]);
    await bothReady([ana, ben]);
    await expect(ana.getByRole('alert')).toContainText('The floor failed to open.');
    await expect(ui(ben, 'duo')).toContainText('Ana has left the show.');
    expect(ana.diag.requests.filter((url) => url.endsWith('/end'))).toHaveLength(1);
    expect(ana.diag.pageErrors).toEqual([]);

    await ben.keyboard.press('Escape');
    await ui(ben, 'leave').click();
    await expect(ui(ben, 'world')).toHaveCount(1);
    expect(visitOn(server, code)).toBe(null);
    // On a page that can draw, they both go in.
    const again = [await openPage(ana.context(), server, `?table=${code}`), ben];
    await ui(ben, 'with-friend').click();
    await bothSeated(again, [/^Ana/, /^Ben/]);
    await bothReady(again);
    await bothOnTheFloor(again);
    for (const page of again) assertCleanFloor(page);
  });
}

test('a member who comes signed out is led through the sign-in to the table, and may leave it', async ({ server, open }) => {
  const { code, people } = await worldOf(server, 'Ana', 'Ben');
  const ana = await open(`?table=${code}`, people[0]);
  await expect(ui(ana, 'table-status')).toHaveText('Waiting for a friend to sign.');
  await expect(ui(ana, 'ready')).toBeDisabled();
  await ana.reload(); // Before the start it is the same table again.
  await expect(ui(ana, 'seat')).toHaveText([/^Ana/, 'An empty chair']);

  const ben = await open(`?table=${code}`);
  await expect(screen(ben, 'sign-in')).toContainText('You are invited into a friend’s world.');
  expect(ben.url()).toBe(`${server.origin}/`);
  await signIn(ben, people[1].username);
  await bothSeated([ana, ben], [/^Ana/, /^Ben/]);
  // Each address once.
  expect(ben.went).toEqual([`?table=${code}`, `?world=${code}`, '', `?table=${code}`]);

  await ui(ben, 'leave-table').click();
  await expect(ui(ben, 'world')).toHaveCount(1);
  expect(ben.url()).toBe(`${server.origin}/`);
  await expect(ui(ana, 'seat')).toHaveText([/^Ana/, 'An empty chair']);
  // With nobody at the table the link shows the world on the list, as it did.
  await ui(ana, 'leave-table').click();
  await expect(ui(ana, 'world')).toHaveCount(1);
  await ben.goto(`${server.origin}/?world=${code}`);
  await expect(ui(ben, 'world')).toBeFocused();
  for (const page of [ana, ben]) assertClean(page.diag);
});

test('the browser’s Back leads from the list to a table that works', async ({ server, open }) => {
  const { code, people } = await worldOf(server, 'Ana', 'Ben');
  const ana = await open('', people[0]);
  await ui(ana, 'with-friend').click();
  await expect(ui(ana, 'seat').first()).toHaveText(/^Ana/);
  await ui(ana, 'leave-table').click();
  await expect(ui(ana, 'world')).toHaveCount(1);
  await ana.goBack();
  expect(ana.url()).toBe(`${server.origin}/?table=${code}`);
  await expect(ui(ana, 'seat')).toHaveText([/^Ana/, 'An empty chair']);
  const ben = await open(`?table=${code}`, people[1]);
  await bothSeated([ana, ben], [/^Ana/, /^Ben/]);
  // Which world it is stays in view, though the friend needs no asking any more.
  for (const page of [ana, ben]) {
    await expect(page.locator('.invite')).toBeHidden();
    await expect(ui(page, 'table-world')).toHaveText(`Orientation · code ${code}`);
    await ui(page, 'ready').click();
  }
  await bothOnTheFloor([ana, ben]);
  for (const page of [ana, ben]) assertCleanFloor(page);
});

test('a friend who signs for the world by the link lands at the table that is open', async ({ server, open }) => {
  const { code, people: [first] } = await worldOf(server, 'Ana');
  const ana = await open('', first);
  await ui(ana, 'with-friend').click();
  const link = await ana.locator('input[name=link]').inputValue();
  const { username } = await person(server, 'Ben');
  const ben = await open(new URL(link).search);
  await signIn(ben, username);
  await expect(ui(ben, 'joining')).toContainText('You are joining Ana');
  await ui(ben, 'pick').click();
  await ui(ben, 'sign-here').click();
  await bothSeated([ana, ben], [/^Ana/, /^Ben/]);
  await expect(ana.locator('.invite')).toBeHidden();
  expect(ben.url()).toBe(`${server.origin}/?table=${code}`);
  // Nobody has gone in, alone or otherwise.
  expect(ben.diag.requests.filter((url) => url.endsWith('/enter'))).toEqual([]);
  for (const page of [ana, ben]) assertClean(page.diag);
});

test('whoever is refused a chair is told why, may try again, and can go back to the list', async ({ server, open }) => {
  const { code, people: [first] } = await worldOf(server, 'Ana');
  const one = await open(`?table=${code}`, first);
  await expect(ui(one, 'seat').first()).toHaveText(/^Ana/);
  // The link leads on to the table, which has an empty chair, and there it ends.
  const two = await openPage(one.context(), server, `?world=${code}`);
  await expect(message(two)).toHaveText('You are at that table already. Close the other page, or wait a minute.');
  await expect(message(two)).toHaveRole('alert');
  await expect(ui(two, 'try-again')).toBeFocused();
  await two.waitForTimeout(500);
  expect(two.went).toEqual([`?world=${code}`, '', `?table=${code}`]);

  await one.close();
  await ui(two, 'try-again').click();
  await expect(ui(two, 'seat')).toHaveText([/^Ana/, 'An empty chair']);

  const three = await openPage(two.context(), server, `?table=${code}`);
  await expect(message(three)).toContainText('at that table already');
  await ui(three, 'back-to-worlds').click();
  await expect(ui(three, 'world')).toHaveCount(1);
  expect(three.went).toEqual([`?table=${code}`, '']);
  assertClean(two.diag);
});

test('a table that cannot be had says so', async ({ server, open }) => {
  const { code, people: [first] } = await worldOf(server, 'Ana');
  const page = await open('?table=ZZZZZZ', first);
  await expect(message(page)).toHaveText('No world has that code.');
  await expect(ui(page, 'try-again')).toHaveCount(0);
  await expect(ui(page, 'back-to-worlds')).toBeFocused();

  await page.route('**/api/worlds/look', (route) => route.fulfill({ status: 502, body: 'Bad gateway' }), { times: 1 });
  await page.goto(`${server.origin}/?table=${code}`);
  await expect(message(page)).toHaveText('The server cannot be reached.');
  await ui(page, 'try-again').click();
  await expect(ui(page, 'code')).toHaveText(code);

  // The relay does not know the sign-in that the server took a moment ago.
  await page.routeWebSocket('**/api/play', (socket) => {
    socket.onMessage((text) => {
      if (JSON.parse(text).t === 'table') socket.send(JSON.stringify({ t: 'refused', error: 'no_game', message: 'No world of yours has that code.' }));
    });
  });
  page.went.length = 0;
  await page.reload();
  await expect(message(page)).toHaveText('No world of yours has that code.');
  await page.waitForTimeout(500);
  expect(page.went).toEqual([`?table=${code}`]);
  expect(page.diag.pageErrors).toEqual([]);
});

test('two who cannot go in are told why, and may press Ready again', async ({ server, open }) => {
  const { code, people } = await worldOf(server, 'Ana', 'Ben', 'Dov');
  const { key } = await ask(server, '/worlds/enter', { code, mark: contentMark() }, people[2].token);
  const pages = [await open(`?table=${code}`, people[0]), await open(`?table=${code}`, people[1])];
  await bothSeated(pages, [/^Ana/, /^Ben/]);
  await bothReady(pages);
  for (const page of pages) {
    await expect(message(page)).toHaveText('Dov is in there now. One visit at a time.');
    await expect(ui(page, 'ready')).toHaveAttribute('aria-pressed', 'false');
    await expect(ui(page, 'table-status')).toContainText('Press Ready when you are.');
  }
  await ask(server, '/worlds/end', { code, key, save: null }, people[2].token);
  await ui(pages[0], 'ready').click();
  await expect(message(pages[0])).toHaveText('');
  await expect(ui(pages[0], 'table-status')).toHaveText('Waiting for Ben to be ready.');
  await ui(pages[1], 'ready').click();
  await bothOnTheFloor(pages);
  for (const page of pages) assertCleanFloor(page);
});

test('two pages that cannot read the world do not start it, and end the visit', async ({ server, open }) => {
  const { code, people } = await worldOf(server, 'Ana', 'Ben');
  const pages = [await open('', people[0]), await open('', people[1])];
  for (const page of pages) {
    await page.routeWebSocket('**/api/play', (socket) => {
      const relay = socket.connectToServer();
      relay.onMessage((text) => {
        const said = JSON.parse(text);
        if (said.t === 'start') said.world.world.floor = 99;
        socket.send(JSON.stringify(said));
      });
    });
    await page.goto(`${server.origin}/?table=${code}`);
  }
  await bothSeated(pages, [/./, /./]);
  await bothReady(pages);
  for (const page of pages) await expect(message(page)).toHaveText('Reload the page to go in.');
  await expect.poll(() => visitOn(server, code)).toBe(null);
  for (const page of pages) expect(await page.evaluate(() => Boolean(window.__game))).toBe(false);
  // A newer page may have been put up, so here trying again is a reload.
  await pages[0].unrouteAll();
  const loaded = pages[0].waitForEvent('load');
  await ui(pages[0], 'try-again').click();
  await loaded;
  await expect(screen(pages[0], 'table')).toBeVisible();
});

test('a finished world has no table', async ({ server, open }) => {
  const { code, people: [first] } = await worldOf(server, 'Ana');
  const { save } = server.db.prepare('SELECT save FROM worlds WHERE code = ?').get(code);
  const page = await open('', first);
  await expect(ui(page, 'with-friend')).toHaveAccessibleName(`With a friend: Orientation, code ${code}`);
  server.db.prepare('UPDATE worlds SET save = ? WHERE code = ?')
    .run(JSON.stringify({ ...JSON.parse(save), floor: LAST, finished: true }), code);
  await page.reload();
  await expect(ui(page, 'world')).toContainText('Finished');
  await expect(ui(page, 'with-friend')).toHaveCount(0);
  await page.goto(`${server.origin}/?table=${code}`);
  await expect(message(page)).toHaveText('That world is finished.');
  await expect(ui(page, 'try-again')).toHaveCount(0);
  assertClean(page.diag);
});

const NO_STORAGE = {
  'blocked': () => Object.defineProperty(window, 'localStorage', { get() { throw new Error('blocked'); } }),
  'full': () => {
    const { setItem } = Storage.prototype;
    Storage.prototype.setItem = function set(...entry) {
      if (this === window.localStorage) throw new DOMException('full', 'QuotaExceededError');
      return setItem.apply(this, entry);
    };
  },
};
for (const [how, spoil] of Object.entries(NO_STORAGE)) {
  test(`with storage ${how} there is no table, as it would ask for a sign-in each time`, async ({ server, open }) => {
    const { code, people: [first, second] } = await worldOf(server, 'Ana', 'Ben');
    const ben = await open(`?table=${code}`, second); // So the link would lead to the table.
    await expect(ui(ben, 'seat').first()).toHaveText(/^Ben/);
    const page = await open();
    await page.addInitScript(spoil);
    page.went.length = 0;
    await page.goto(`${server.origin}/?table=${code}`);
    await signIn(page, first.username);
    await expect(ui(page, 'world')).toBeFocused();
    await expect(ui(page, 'go-in')).toBeVisible();
    await expect(ui(page, 'with-friend')).toHaveCount(0);
    expect(page.went).toEqual([`?table=${code}`, `?world=${code}`, '']);
    assertClean(page.diag);
  });
}

test('a sign-in that is gone from storage by the time of going is asked for again, and leads on to the table', async ({ server, open }) => {
  const { code, people: [first, second] } = await worldOf(server, 'Ana', 'Ben');
  const page = await open('', first);
  await expect(ui(page, 'with-friend')).toBeVisible();
  await page.evaluate(() => localStorage.clear());
  await ui(page, 'with-friend').click();
  await expect(message(page)).toHaveText('This browser no longer has your sign-in. Sign in again to sit down.');
  await expect(message(page)).toHaveRole('alert');
  await expect(screen(page, 'sign-in')).not.toContainText('You are invited');
  await expect(page.locator('input[name=username]')).toBeFocused();
  expect(page.went).toEqual(['']);

  const ben = await open(`?table=${code}`, second);
  await expect(ui(ben, 'seat').first()).toHaveText(/^Ben/);
  await signIn(page, first.username);
  await bothSeated([ben, page], [/^Ben/, /^Ana/]);
  expect(page.went).toEqual(['', `?table=${code}`]);
  for (const each of [page, ben]) assertClean(each.diag);
});
