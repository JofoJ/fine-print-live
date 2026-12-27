// Two members of one saved world: the table where they meet, and the floor they start on together.

import { test as base, expect as baseExpect } from 'playwright/test';
import { contentMark } from '../../src/game/contentMark.js';
import { FLOORS } from '../../src/world/floors/index.js';
import { assertClean, attachDiagnostics, soon, soonTogether, startGameServer } from './helpers.js';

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

/**
 * As `assertClean`, for a page that was sent on from the table's address to the world's. It goes the moment its script
 * runs, and a browser may then call off its request for the page it leaves, though all of it has come.
 */
function assertCleanSentOn({ diag }, code) {
  const isLeftPage = (failed) => failed.endsWith(`/?table=${code} — net::ERR_ABORTED`);
  expect(diag.failedRequests.filter(isLeftPage).length).toBeLessThan(2);
  assertClean({ ...diag, failedRequests: diag.failedRequests.filter((failed) => !isLeftPage(failed)) });
}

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
  assertClean(ana.diag);
  assertCleanSentOn(ben, code);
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
    assertCleanSentOn(page, code);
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

// ---- Saved for two, and parting ---------------------------------------------------

const filing = (page) => ui(page, 'filing');
const banner = (page) => ui(page, 'duo');
const lostCard = (page) => ui(page, 'world-lost');
const tickOf = async (page) => (await stateOf(page)).tick;
const FRIEND_HAS_IT = 'Your friend carried on in this world. Nothing more is saved here.';
const APART = 'Nothing more is saved until one of you carries on.';

const savesOnFile = ({ db }, code) => JSON.parse(db.prepare('SELECT save FROM worlds WHERE code = ?').get(code).save);
const sheetOnFile = ({ db }, code, number) => JSON.parse(db.prepare(`SELECT m.sheet FROM world_members m
  JOIN worlds w ON w.id = m.world_id WHERE w.code = ? AND m.number = ?`).get(code, number).sheet);
const goldOnFile = (server, code) => [1, 2].map((number) => sheetOnFile(server, code, number)?.gold);
/** The accounts whose visit it is, by name. */
const inside = ({ db }, code) => JSON.parse(db.prepare('SELECT visit_accounts FROM worlds WHERE code = ?').get(code).visit_accounts ?? '[]')
  .map((id) => db.prepare('SELECT username FROM accounts WHERE id = ?').get(id).username);

/** Both to the table of a world, and onto its floor. */
async function meetAt(server, code, pages) {
  for (const page of pages) await page.goto(`${server.origin}/?table=${code}`);
  await bothSeated(pages, [/^Ana/, /^Ben/]);
  await bothReady(pages);
  await bothOnTheFloor(pages);
}

/** Ana and Ben on the floor of one world, with the first room cleared and gold of their own, all of it on file. `ready(pages)` runs before they meet. */
async function inTogether(server, open, ready = async () => {}) {
  const { code, people } = await worldOf(server, 'Ana', 'Ben');
  const pages = [await open('', people[0]), await open('', people[1])];
  await ready(pages);
  await meetAt(server, code, pages);
  await soonTogether(pages, { cleared: [1], sheets: { c1: { gold: 11 }, c2: { gold: 22 } } });
  await expect.poll(() => goldOnFile(server, code)).toEqual([11, 22]);
  return { code, people, pages };
}

/**
 * What a page asks of its visit from now on: [what, the numbers of the members in the save]. The server may have
 * answered a call before it is in here, so after a look in the database it is polled for.
 */
function visitCalls(page) {
  const calls = [];
  page.on('request', (request) => {
    const [, what] = /\/api\/worlds\/(save|claim|end)$/.exec(request.url()) ?? [];
    if (what) calls.push([what, ...(request.postDataJSON().save?.members.map(({ number }) => number) ?? [])]);
  });
  return calls;
}

/** The claim and what came after it, or nothing yet. */
function sinceClaim(calls) {
  const at = calls.findIndex(([what]) => what === 'claim');
  return at < 0 ? [] : calls.slice(at);
}

/** The kinds of question the browser has asked before leaving a page. Each is answered with yes. */
function questions(page) {
  const asked = [];
  page.on('dialog', async (dialog) => {
    asked.push(dialog.type());
    await dialog.accept();
  });
  return asked;
}

/** Every call of this kind about a visit, 'save' or 'end', waits at the server until the function this gives is called. */
function holdCalls({ http }, what) {
  let letGo;
  const held = new Promise((resolve) => { letGo = resolve; });
  const [handle] = http.listeners('request');
  http.removeListener('request', handle);
  http.on('request', async (req, res) => {
    if (req.url === `/api/worlds/${what}`) await held;
    handle(req, res);
  });
  return letGo;
}

/** The page's line to the relay, from its next load on. The function this gives cuts it, for good. */
async function relayLine(page) {
  let isCut = false;
  let drop = () => {};
  await page.routeWebSocket('**/api/play', (socket) => {
    if (isCut) {
      socket.close({ code: 4000 });
      return;
    }
    const relay = socket.connectToServer();
    drop = () => {
      relay.close({ code: 4000 }); // Not 1000, which gives up the seat.
      socket.close({ code: 4000 });
    };
  });
  return () => {
    isCut = true;
    drop();
  };
}

async function leaveByPause(page) {
  await page.keyboard.press('Escape');
  await ui(page, 'leave').click();
}

test('one leaves by the pause card, what the other does next is saved, and both come back to it', async ({ server, open }) => {
  const { code, pages } = await inTogether(server, open);
  const [ana, ben] = pages;
  const calls = pages.map(visitCalls);
  const answerEnds = holdCalls(server, 'end');
  const asked = questions(ben);
  await leaveByPause(ben);
  await expect(filing(ben)).toHaveText('Filing');
  // His page waits for its answer, and the floor does not.
  const ticks = await Promise.all(pages.map(tickOf));
  for (const [i, page] of pages.entries()) await expect.poll(() => tickOf(page)).toBeGreaterThan(ticks[i] + 20);
  expect((await stateOf(ana)).contestants).toHaveLength(2);
  answerEnds();
  await expect(ui(ben, 'world')).toContainText('1 room cleared');
  expect(asked).toEqual([]);
  // The step that saves for both comes first, and nothing of his own making after it.
  expect(calls[1].at(-2)).toEqual(['save', 1, 2]);
  expect(calls[1].at(-1)[0]).toBe('end');

  await expect(banner(ana)).toContainText('Ben has left', { timeout: 40_000 });
  await expect.poll(() => inside(server, code)).toEqual(['ana_account']);
  await expect.poll(() => sinceClaim(calls[0])[0]).toEqual(['claim']);
  await expect(filing(ana)).toHaveText('Filed');
  await clearRoom(ana, 2);
  await expect.poll(() => savesOnFile(server, code).rooms.length).toBe(2);
  await expect.poll(() => sinceClaim(calls[0]).length).toBeGreaterThan(2);
  for (const call of sinceClaim(calls[0]).slice(1)) expect(call).toEqual(['save', 1]);

  await ana.reload();
  await expect(ui(ana, 'world')).toContainText('2 rooms cleared');
  await ui(ana, 'go-in').click();
  await bothOnTheFloor([ana]);
  expect((await clearedRooms(ana)).slice(0, 2)).toEqual([1, 2]);
  await leaveByPause(ana);
  await expect(ui(ana, 'world')).toBeVisible();

  // Each has the sheet of the last save they were in.
  const [hers, his] = goldOnFile(server, code);
  expect(his).toBe(22);
  await meetAt(server, code, pages);
  for (const page of pages) {
    expect((await stateOf(page)).contestants.map(({ name, gold }) => [name, gold])).toEqual([['Ana', hers], ['Ben', 22]]);
    expect((await clearedRooms(page)).slice(0, 2)).toEqual([1, 2]);
    expect(page.diag.pageErrors).toEqual([]);
  }
});

test('one closes the tab in a fight: the visit is the other’s at once, and the save comes when the fight is over', async ({ server, open }) => {
  const { code, pages } = await inTogether(server, open);
  const [ana, ben] = pages;
  const { cx: x, cz: z } = await ana.evaluate(() => window.__game.telemetry().world.dungeon.rooms[2]);
  const tough = { gold: 12, stats: { ...(await stateOf(ana)).contestants[0].stats, grit: 500 } };
  const calls = visitCalls(ana);
  // His gold comes on the tick on which the room goes live: that is the last save he is in.
  await soonTogether(pages, { doors: true, sheets: { c1: tough } }, { places: { c1: { x, z } }, sheets: { c2: { gold: 33 } } });
  for (const page of pages) await expect.poll(() => roomsAre(page, 'live')).toEqual([2]);
  await expect.poll(() => goldOnFile(server, code)).toEqual([12, 33]);
  const { saves } = savesOnFile(server, code);
  await ben.close();
  await expect.poll(() => inside(server, code), { timeout: 40_000 }).toEqual(['ana_account']);
  await ana.waitForTimeout(1000);
  expect(await roomsAre(ana, 'live')).toEqual([2]);
  await expect.poll(() => sinceClaim(calls)).toEqual([['claim']]);
  expect(savesOnFile(server, code).saves).toBe(saves);

  await soon(ana, { finish: true });
  await expect.poll(() => savesOnFile(server, code).rooms.length).toBe(2);
  await expect.poll(() => sinceClaim(calls)[1]).toEqual(['save', 1]);
  await expect(filing(ana)).toHaveText('Filed');
  expect(sheetOnFile(server, code, 2).gold).toBe(33);
  expect(ana.diag.pageErrors).toEqual([]);
});

test('two games that come apart stop saving; one carries on and saves, and the other may play on unsaved', async ({ server, open }) => {
  const { code, pages } = await inTogether(server, open);
  const [ana, ben] = pages;
  await soon(ana, { sheets: { c1: { gold: 500 } } }); // On her page alone.
  for (const page of pages) await expect(banner(page)).toContainText(APART);
  const calls = pages.map(visitCalls);
  // A press that was on its way as the last word comes up chooses nothing.
  await ben.evaluate(() => {
    const card = document.getElementById('world-lost');
    new MutationObserver((_, watch) => {
      if (!card.open) return;
      watch.disconnect();
      window.__pressedAtOnce = true;
      for (const each of card.querySelectorAll('button')) each.click();
    }).observe(card, { attributes: true });
  });
  for (const page of pages) await expect(filing(page)).toHaveText('');
  const { saves } = savesOnFile(server, code);
  await soon(ana, { sheets: { c1: { gold: 501 } } });
  await soon(ben, { sheets: { c2: { gold: 77 } } });
  await ana.waitForTimeout(11_000);
  expect(calls).toEqual([[], []]);
  expect(savesOnFile(server, code).saves).toBe(saves);
  for (const page of pages) await expect(filing(page)).toHaveText('');

  // Ben is in the middle of something as he is told.
  const held = ['KeyD', 'Space', 'Enter'];
  for (const key of held) await ben.keyboard.down(key);
  await ui(ana, 'carry-on-alone').click();
  await expect(filing(ana)).toHaveText('Filed');
  await expect.poll(() => goldOnFile(server, code)[0]).toBe(501);
  expect(inside(server, code)).toEqual(['ana_account']);

  await expect(lostCard(ben)).toContainText(FRIEND_HAS_IT);
  await expect(ui(ben, 'world-lost-back')).toBeFocused();
  await expect(ui(ben, 'play-on-unsaved')).toBeVisible();
  const tick = await tickOf(ben);
  for (const key of held) await ben.keyboard.down(key); // Held, they repeat.
  for (const key of held) await ben.keyboard.up(key);
  for (const key of ['Escape', 'Escape']) await ben.keyboard.press(key);
  await ben.waitForTimeout(600);
  await expect(lostCard(ben)).toBeVisible();
  expect(await ben.evaluate(() => window.__pressedAtOnce)).toBe(true);
  expect(await tickOf(ben)).toBe(tick);

  await ben.keyboard.press('Tab');
  await expect(ui(ben, 'play-on-unsaved')).toBeFocused();
  await ben.keyboard.press('Space');
  await expect(lostCard(ben)).toBeHidden();
  await expect.poll(() => tickOf(ben)).toBeGreaterThan(tick + 20);
  expect(await ben.evaluate(() => window.__game.telemetry().input.keys)).toEqual([]);
  await expect(banner(ben)).not.toContainText('saved');
  const asked = questions(ben);
  calls[1].length = 0;
  await soon(ben, { sheets: { c2: { gold: 78 } } });
  await ben.waitForTimeout(6000);
  await expect(filing(ben)).toHaveText('Not saved');
  await expect(lostCard(ben)).toBeHidden();
  // Nothing says that leaving now would undo anything, as if the rest were kept.
  const { cx: x, cz: z } = await ben.evaluate(() => window.__game.telemetry().world.dungeon.rooms[2]);
  await soon(ben, { doors: true, sheets: { c2: { stats: { ...(await stateOf(ben)).contestants[0].stats, grit: 500 } } } });
  await soon(ben, { places: { c2: { x, z } } });
  await expect.poll(() => roomsAre(ben, 'live')).toEqual([2]);
  await ben.keyboard.press('Escape');
  await expect(ui(ben, 'leave')).toBeVisible();
  await expect(ui(ben, 'leave-undoes')).toBeHidden();
  await ui(ben, 'leave').click();
  await expect(ui(ben, 'world')).toBeVisible();
  expect(asked).toEqual([]);
  expect(calls[1]).toEqual([]);
  expect(goldOnFile(server, code)[1]).toBe(22);
  for (const page of pages) expect(page.diag.pageErrors).toEqual([]);
});

for (const [who, cutOff] of [['one', [1]], ['both', [0, 1]]]) {
  test(`the relay goes away under ${who}: one is saved, and the other is told`, async ({ server, open }) => {
    const cuts = [];
    const { code, pages } = await inTogether(server, open, async (all) => {
      for (const page of all) cuts.push(await relayLine(page));
    });
    for (const seat of cutOff) cuts[seat]();
    for (const seat of cutOff) await expect(banner(pages[seat])).toContainText('Your signal has dropped');
    // Whoever asks first has it. The relay keeps a seat for 20 seconds.
    await expect.poll(() => inside(server, code), { timeout: 40_000 }).toHaveLength(1);
    const winner = inside(server, code)[0] === 'ana_account' ? 0 : 1;
    const [saved, told] = [pages[winner], pages[1 - winner]];
    await expect(lostCard(told)).toContainText(FRIEND_HAS_IT);
    await expect(lostCard(saved)).toBeHidden();
    const id = `c${winner + 1}`;
    await soon(saved, { sheets: { [id]: { gold: 90 } } });
    await expect.poll(() => goldOnFile(server, code)[winner]).toBe(90);
    expect(goldOnFile(server, code)[1 - winner]).toBe([11, 22][1 - winner]);

    await told.waitForTimeout(500); // The card takes no press before.
    await ui(told, 'play-on-unsaved').click();
    await expect(filing(told)).toHaveText('Not saved');
    const tick = await tickOf(told);
    await expect.poll(() => tickOf(told)).toBeGreaterThan(tick + 20);
    await ui(told, 'world-lost-back').waitFor({ state: 'hidden' });
    for (const page of pages) expect(page.diag.pageErrors).toEqual([]);
  });
}

test('a friend who has left as the floor opens is not taken to be in there still', async ({ server, open }) => {
  const { code, people } = await worldOf(server, 'Ana', 'Ben');
  const pages = [await open('', people[0]), await open('', people[1])];
  const [ana, ben] = pages;
  // His page never hears of the start, so it has no key to end its part with.
  await ben.routeWebSocket('**/api/play', (socket) => {
    const relay = socket.connectToServer();
    relay.onMessage((text) => {
      if (JSON.parse(text).t === 'start') relay.send(JSON.stringify({ t: 'leave' }));
      else socket.send(text);
    });
  });
  for (const page of pages) await page.goto(`${server.origin}/?table=${code}`);
  await bothSeated(pages, [/^Ana/, /^Ben/]);
  await bothReady(pages);
  await bothOnTheFloor([ana]);
  expect((await stateOf(ana)).contestants.map(({ name }) => name)).toEqual(['Ana']);
  await expect.poll(() => inside(server, code)).toEqual(['ana_account']);
  await leaveByPause(ana);
  await expect(ui(ana, 'world')).toBeVisible();

  await ben.goto(`${server.origin}/`);
  await ui(ben, 'go-in').click();
  await bothOnTheFloor([ben]);
  for (const page of pages) expect(page.diag.pageErrors).toEqual([]);
});

/** Where to stand at the shop of the first floor's entrance. */
const atTheShop = (page) => page.evaluate(() => {
  const { interactables, world: { dungeon } } = window.__game.telemetry();
  const { x, z } = interactables.stations.find(({ station, roomId }) => station === 'shop' && roomId === dungeon.startRoomId);
  const { cx, cz } = dungeon.rooms[dungeon.startRoomId];
  const length = Math.hypot(cx - x, cz - z);
  return { x: x + (cx - x) / length, z: z + (cz - z) / length };
});

test('one buys something and presses Leave at once: it is on file', async ({ server, open }) => {
  const { code, pages } = await inTogether(server, open);
  const [ana, ben] = pages;
  await soonTogether(pages, { sheets: { c2: { gold: 300 } }, places: { c2: await atTheShop(ben) } });
  await expect.poll(() => goldOnFile(server, code)).toEqual([11, 300]);
  await ben.keyboard.press('Escape');
  await expect(ui(ben, 'leave')).toBeVisible();
  // In one turn of the page, so that no save of the five seconds comes between.
  await ben.evaluate(() => {
    window.__game.act('testCommand', { type: 'buy', itemId: 'stale_bagel' });
    document.querySelector('[data-ui="leave"]').click();
  });
  await expect(ui(ben, 'world')).toBeVisible();
  const { gold, items } = sheetOnFile(server, code, 2);
  expect(gold).toBeLessThan(300);
  expect(items.stale_bagel).toBeGreaterThan(0);
  await expect.poll(() => inside(server, code)).toEqual(['ana_account']);
  await expect.poll(async () => (await stateOf(ana)).contestants.length).toBe(1);
  await expect(filing(ana)).toHaveText('Filed');
  expect(sheetOnFile(server, code, 2)).toMatchObject({ gold, items });
  for (const page of pages) expect(page.diag.pageErrors).toEqual([]);
});

const NOT_FILED = 'The last of this run could not be filed. Everything before it is safe.';

test('one leaves while the other fights: the pause card says what it costs, and the last word that it was not filed', async ({ server, open }) => {
  const { code, pages } = await inTogether(server, open);
  const [ana, ben] = pages;
  const { cx: x, cz: z } = await ana.evaluate(() => window.__game.telemetry().world.dungeon.rooms[2]);
  const tough = { gold: 12, stats: { ...(await stateOf(ana)).contestants[0].stats, grit: 500 } };
  const calls = visitCalls(ben);
  await ben.keyboard.press('Escape');
  await expect(ui(ben, 'leave')).toBeVisible();
  await expect(ui(ben, 'leave-undoes')).toBeHidden();
  // He has 5 seconds before he is brought in to her.
  await soonTogether(pages, { doors: true, sheets: { c1: tough } }, { places: { c1: { x, z } } }, { sheets: { c2: { gold: 77 } } });
  await expect(ui(ben, 'leave-undoes')).toHaveText('Leave now and what you did since the last save is lost.');
  await expect(ui(ben, 'leave')).toHaveAccessibleDescription('Leave now and what you did since the last save is lost.');
  await expect.poll(() => goldOnFile(server, code)).toEqual([12, 22]);
  const { saves } = savesOnFile(server, code);
  await ui(ben, 'leave').click();
  await expect(lostCard(ben)).toContainText(NOT_FILED);
  await expect(ui(ben, 'play-on-unsaved')).toBeHidden();
  // She does not wait for him to have read it.
  await expect(banner(ana)).toContainText('Ben has left');
  await expect.poll(() => inside(server, code)).toEqual(['ana_account']);
  await expect(banner(ben)).toBeHidden();
  expect(calls.at(-1)).toEqual(['end']);
  expect(savesOnFile(server, code).saves).toBe(saves);
  expect(goldOnFile(server, code)[1]).toBe(22);
  await ben.waitForTimeout(500);
  await ui(ben, 'world-lost-back').click();
  await expect(ui(ben, 'world')).toBeVisible();
  for (const page of pages) expect(page.diag.pageErrors).toEqual([]);
});

test('one leaves while the other’s page has stalled: the visit ends, and the card says what was not filed', async ({ server, open }) => {
  const { code, pages } = await inTogether(server, open);
  const [ana, ben] = pages;
  await ana.evaluate(() => { window.requestAnimationFrame = () => 0; });
  await expect(banner(ben)).toContainText('Waiting for Ana');
  await leaveByPause(ben);
  await expect(filing(ben)).toHaveText('Filing');
  await expect(lostCard(ben)).toContainText(NOT_FILED);
  await expect(ui(ben, 'play-on-unsaved')).toBeHidden();
  await expect.poll(() => inside(server, code)).toEqual(['ana_account']);
  await ben.waitForTimeout(500);
  await ui(ben, 'world-lost-back').click();
  await expect(ui(ben, 'world')).toBeVisible();
  expect(goldOnFile(server, code)).toEqual([11, 22]);
  for (const page of pages) expect(page.diag.pageErrors).toEqual([]);
});

test('one leaves with nothing new while the other fights: back to the list, with no last word', async ({ server, open }) => {
  const { code, pages } = await inTogether(server, open);
  const [ana, ben] = pages;
  const { cx: x, cz: z } = await ana.evaluate(() => window.__game.telemetry().world.dungeon.rooms[2]);
  const tough = { gold: 12, stats: { ...(await stateOf(ana)).contestants[0].stats, grit: 500 } };
  await ben.keyboard.press('Escape');
  await expect(ui(ben, 'leave')).toBeVisible();
  // Pressed by his own page: after 5 seconds he is brought in to her, which shuts the card, and a busy Mac needs longer.
  const pressed = ben.waitForFunction(() => {
    if (!window.__game.state().rooms.some(({ state }) => state === 'live')) return false;
    document.querySelector('[data-ui="leave"]').click();
    return true;
  });
  await soonTogether(pages, { doors: true, sheets: { c1: tough } }, { places: { c1: { x, z } } });
  await pressed;
  await expect(ui(ben, 'world')).toBeVisible();
  expect(goldOnFile(server, code)).toEqual([12, 22]);
  for (const page of pages) expect(page.diag.pageErrors).toEqual([]);
});

test('one whose world is lost on the way out is not offered to play on', async ({ server, open }) => {
  // The page gives its last save 2 seconds, and a busy Mac needs longer to lose him the world meanwhile.
  const { code, pages } = await inTogether(server, open, ([, ben]) => ben.addInitScript(() => {
    const { setTimeout } = window;
    window.setTimeout = (act, ms, ...given) => setTimeout(act, ms === 2000 ? 60_000 : ms, ...given);
  }));
  const [ana, ben] = pages;
  const calls = visitCalls(ben);
  const answerSaves = holdCalls(server, 'save');
  await soonTogether(pages, { sheets: { c2: { gold: 77 } } });
  await expect.poll(() => calls.some(([what]) => what === 'save')).toBe(true);
  // Her page has stalled, so his waits for the step that says he leaves.
  await ana.evaluate(() => { window.requestAnimationFrame = () => 0; });
  await expect(banner(ben)).toContainText('Waiting for Ana');
  await leaveByPause(ben);
  await expect(filing(ben)).toHaveText('Filing');
  server.db.prepare('UPDATE worlds SET visit_key = ? WHERE code = ?').run('x'.repeat(24), code);
  answerSaves();
  await expect(lostCard(ben)).toContainText(FRIEND_HAS_IT);
  expect(await ui(ben, 'play-on-unsaved').isVisible()).toBe(false);
  await ben.waitForTimeout(500);
  await ui(ben, 'world-lost-back').click();
  await expect(ui(ben, 'world')).toBeVisible();
  for (const page of pages) expect(page.diag.pageErrors).toEqual([]);
});

/**
 * How two pages may die, by who then has the visit. `answers` let the server hear what it has been sent. Two never close in
 * the same moment: whoever is there for a little longer hears that the other has left, and asks for the visit.
 */
const DEATHS = {
  'and the server heard nothing': async (server, pages) => {
    const answers = ['claim', 'end'].map((what) => holdCalls(server, what));
    await Promise.all(pages.map((page) => page.close()));
    return { has: ['ana_account', 'ben_account'], answers };
  },
  'the second with the visit to itself': async (server, [ana, ben], code) => {
    await ana.close();
    await expect.poll(() => inside(server, code), { timeout: 40_000 }).toEqual(['ben_account']);
    const answers = [holdCalls(server, 'end')];
    await ben.close();
    return { has: ['ben_account'], answers };
  },
};
for (const [how, die] of Object.entries(DEATHS)) {
  test(`two whose pages both died, ${how}, sit down again at once, and go in`, async ({ server, open }) => {
    const { code, people, pages } = await inTogether(server, open);
    const keyNow = () => server.db.prepare('SELECT visit_key FROM worlds WHERE code = ?').get(code).visit_key;
    const { has, answers } = await die(server, pages, code);
    const old = keyNow();
    const again = [await open('', people[0]), await open('', people[1])];
    await expect.poll(() => server.play.rooms.size(), { timeout: 40_000 }).toBe(0); // The relay keeps a seat for 20 seconds.
    expect([inside(server, code), keyNow()]).toEqual([has, old]);
    await meetAt(server, code, again);
    const key = keyNow();
    expect(key).not.toBe(old);
    for (const page of again) {
      expect((await stateOf(page)).contestants.map(({ name, gold }) => [name, gold])).toEqual([['Ana', 11], ['Ben', 22]]);
      expect(page.diag.pageErrors).toEqual([]);
    }
    for (const answer of answers) answer(); // Late, and under the old key.
    await again[0].waitForTimeout(500);
    expect([inside(server, code).length, keyNow()]).toEqual([2, key]);
  });
}

test('a page nobody looks at has the visit to itself as the other leaves, and is not told of a friend later', async ({ server, open }) => {
  const { code, people, pages } = await inTogether(server, open);
  const [ana, ben] = pages;
  const calls = visitCalls(ana);
  // As in a background tab: no more frames, and only its messages drive it.
  await ana.evaluate(() => {
    Object.defineProperty(document, 'hidden', { get: () => true });
    window.requestAnimationFrame = () => 0;
  });
  await leaveByPause(ben);
  await expect(ui(ben, 'world')).toBeVisible();
  await expect.poll(() => calls.filter(([what]) => what === 'claim').length, { timeout: 40_000 }).toBe(1);
  expect((await stateOf(ana)).contestants).toHaveLength(2); // It has taken no step without him.

  const phone = await open('', people[0]);
  await ui(phone, 'go-in').click();
  await bothOnTheFloor([phone]);
  await expect(lostCard(ana)).toContainText('This world was opened somewhere else.', { timeout: 60_000 }); // Asked every 30 seconds.
  await expect(lostCard(ana)).not.toContainText('friend');
  for (const page of [...pages, phone]) expect(page.diag.pageErrors).toEqual([]);
});

test('while the pause card is up for one of two, no panel opens over it', async ({ server, open }) => {
  const { code, people } = await worldOf(server, 'Ana', 'Ben');
  const world = { ...savesOnFile(server, code), floor: 3 }; // Where the Career Fair opens by itself.
  server.db.prepare('UPDATE worlds SET save = ? WHERE code = ?').run(JSON.stringify(world), code);
  const pages = [await open('', people[0]), await open('', people[1])];
  const [ana, ben] = pages;
  for (const page of pages) await page.goto(`${server.origin}/?table=${code}`);
  await bothSeated(pages, [/^Ana/, /^Ben/]);
  // Pressed by his own page: the fair opens 2.6 seconds in, and a busy Mac needs longer.
  const pressed = ben.waitForFunction(() => {
    if (!(window.__game?.state().tick > 5)) return false;
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Escape' }));
    return true;
  }, null, { timeout: 60_000 });
  await bothReady(pages);
  await pressed;
  const card = ui(ben, 'pause');
  const panel = ben.locator('.panel-frame');
  await expect(card).toContainText('Not paused');
  await expect(ana.locator('.panel-frame.careers')).toBeVisible();
  const later = async () => {
    const tick = await tickOf(ben);
    await expect.poll(() => tickOf(ben)).toBeGreaterThan(tick + 60);
  };
  await later();
  await expect(panel).toHaveCount(0);
  await expect(card).toBeVisible();
  // It has waited for him.
  await ben.keyboard.press('Escape');
  await expect(card).toBeHidden();
  await expect(ben.locator('.panel-frame.careers')).toBeVisible();
  await ben.keyboard.press('Escape');
  await expect(panel).toHaveCount(0);

  // The game hears the keys behind the card, and the desks do not open.
  const { x, z } = await ben.evaluate(() => window.__game.telemetry().interactables.stations.find(({ station }) => station === 'shop'));
  await soonTogether(pages, { places: { c2: { x, z: z + 0.8 } } });
  await ben.keyboard.press('Escape');
  await expect(card).toBeVisible();
  await ben.keyboard.press('KeyE');
  await later();
  await expect(panel).toHaveCount(0);
  await ben.keyboard.press('Escape');
  await expect(card).toBeHidden();
  await ben.keyboard.press('KeyE');
  await expect(ben.locator('.panel-frame.shop')).toBeVisible();
  for (const page of pages) expect(page.diag.pageErrors).toEqual([]);
});

test('once the friend has left, the pause card stops the clock, in a fight too', async ({ server, open }) => {
  const { pages } = await inTogether(server, open);
  const [ana, ben] = pages;
  const card = ana.locator('#pause');
  await ana.keyboard.press('Escape');
  await expect(card).toContainText('Not paused');
  await ben.close();
  await expect(card.locator('h2')).toHaveText('Paused', { timeout: 40_000 });
  await expect(card).not.toContainText('two of you');
  await expect(card).toHaveAttribute('aria-label', 'Paused');
  const standsStill = async () => {
    const tick = await tickOf(ana);
    await ana.waitForTimeout(700);
    expect(await tickOf(ana)).toBe(tick);
  };
  await standsStill();
  await ana.keyboard.press('Escape');
  const { cx: x, cz: z } = await ana.evaluate(() => window.__game.telemetry().world.dungeon.rooms[2]);
  await soon(ana, { doors: true });
  await soon(ana, { places: { c1: { x, z } } });
  await expect.poll(() => roomsAre(ana, 'live')).toEqual([2]);
  await ana.keyboard.press('Escape');
  await expect(ui(ana, 'leave-undoes')).toHaveText('Leave now and this room is done again.');
  await standsStill();
  await expect(card).toBeVisible();
  await ui(ana, 'leave').click();
  await expect(ui(ana, 'world')).toBeVisible();
  expect(ana.diag.pageErrors).toEqual([]);
});

test('on the last results card one goes back to the list, and then the other', async ({ server, open }) => {
  const { code, people } = await worldOf(server, 'Ana', 'Ben');
  const world = { ...savesOnFile(server, code), floor: LAST };
  server.db.prepare('UPDATE worlds SET save = ? WHERE code = ?').run(JSON.stringify(world), code);
  const pages = [await open('', people[0]), await open('', people[1])];
  const [ana, ben] = pages;
  await meetAt(server, code, pages);
  const { stairs, exit } = await ana.evaluate(() => {
    const { interactables, world: { dungeon } } = window.__game.telemetry();
    return { stairs: interactables.stairs, exit: dungeon.exitRoomId };
  });
  const by = (off) => ({ c1: { x: stairs.x + off - 0.3, z: stairs.z }, c2: { x: stairs.x + off + 0.3, z: stairs.z } });
  await soonTogether(pages, { cleared: [exit], places: by(3) }, { places: by(0) });
  for (const page of pages) await expect(ui(page, 'results')).toContainText('You got out');
  const calls = visitCalls(ana);
  await ben.keyboard.press('KeyE');
  await expect(ui(ben, 'world')).toContainText('Finished');
  await expect.poll(() => inside(server, code), { timeout: 40_000 }).toEqual(['ana_account']);
  await expect(ui(ana, 'results')).toBeVisible();
  await expect.poll(() => calls.some(([what, ...numbers]) => what === 'save' && numbers.length === 1)).toBe(true);
  await ana.keyboard.press('KeyE');
  await expect(ui(ana, 'world')).toContainText('Finished');
  for (const page of pages) expect(page.diag.pageErrors).toEqual([]);
});

// ---- The goodbye ------------------------------------------------------------------

/** From its next load on, nothing this page sends as it goes arrives, nor the browser's own word that it has gone. */
async function goesSilently({ play: { rooms } }, page) {
  await page.addInitScript(() => {
    window.addEventListener('pagehide', (event) => event.stopImmediatePropagation(), true); // Before any of the game's.
  });
  const { gone } = rooms;
  rooms.gone = (link) => gone(link, { clean: false });
}
/** Long enough on a busy Mac, and far short of the 20 seconds for which the relay keeps a seat. */
const AT_ONCE = { timeout: 8000 };
async function signUpAs(page, name) {
  await page.locator('button[data-race=human]').click();
  await ui(page, 'next').click();
  await page.locator('input[name=name]').fill(name);
  await ui(page, 'create').click();
}
const headcount = async (page) => (await stateOf(page)).contestants.length;

test('one presses Leave and the page goes without a word: the friend has been told before', async ({ server, open }) => {
  const { code, pages } = await inTogether(server, open, ([, ben]) => goesSilently(server, ben));
  const [ana, ben] = pages;
  const calls = visitCalls(ben);
  await leaveByPause(ben);
  await expect(ui(ben, 'world')).toBeVisible();
  await expect.poll(() => headcount(ana), AT_ONCE).toBe(1);
  await expect.poll(() => inside(server, code), AT_ONCE).toEqual(['ana_account']);
  // The end of the visit was in before she could claim it.
  await expect(ui(ben, 'message')).toHaveText('');
  expect(calls.at(-1)[0]).toBe('end');
  for (const page of pages) expect(page.diag.pageErrors).toEqual([]);
});

test('one leaves and the relay does not answer: the page goes all the same, and says and saves nothing meanwhile', async ({ server, open }) => {
  const { pages } = await inTogether(server, open, ([, ben]) => ben.addInitScript(() => {
    WebSocket.prototype.close = () => { window.__closedAt = [window.__game?.state().tick, performance.now()]; };
  }));
  const [ana, ben] = pages;
  const calls = visitCalls(ben);
  await ben.evaluate(() => {
    const words = document.querySelector('[data-ui="duo"]');
    const look = () => {
      if (!window.__closedAt) return;
      const [tick, at] = window.__closedAt;
      const seen = JSON.parse(sessionStorage.getItem('seen') ?? '{"said":[]}');
      if (!words.hidden) seen.said.push(words.textContent);
      seen.ran = window.__game.state().tick - tick;
      seen.ms = performance.now() - at;
      sessionStorage.setItem('seen', JSON.stringify(seen));
    };
    setInterval(look, 10);
  });
  await leaveByPause(ben);
  await expect(ui(ben, 'world')).toBeVisible();
  const seen = await ben.evaluate(() => JSON.parse(sessionStorage.getItem('seen')));
  expect(seen).toMatchObject({ said: [], ran: 0 });
  expect(seen.ms).toBeGreaterThan(300); // It did wait.
  expect(calls.at(-1)[0]).toBe('end');
  await expect.poll(() => headcount(ana), AT_ONCE).toBe(1);
  for (const page of pages) expect(page.diag.pageErrors).toEqual([]);
});

test('two whose world is taken are both told, and whoever plays on unsaved does so alone', async ({ server, open }) => {
  const { code, pages } = await inTogether(server, open);
  const [ana, ben] = pages;
  server.db.prepare('UPDATE worlds SET visit_key = ? WHERE code = ?').run('x'.repeat(24), code);
  await soonTogether(pages, { sheets: { c2: { gold: 77 } } });
  for (const page of pages) await expect(lostCard(page)).toContainText(FRIEND_HAS_IT);
  await ben.waitForTimeout(500);
  await ui(ben, 'play-on-unsaved').click();
  await expect.poll(() => headcount(ben)).toBe(1);
  const tick = await tickOf(ben);
  await expect.poll(() => tickOf(ben)).toBeGreaterThan(tick + 20);
  await expect(filing(ben)).toHaveText('Not saved');
  await expect(lostCard(ana)).toBeVisible();
  for (const page of pages) expect(page.diag.pageErrors).toEqual([]);
});

test('one leaves a game by a code and the page goes without a word: the friend has been told before', async ({ server, open }) => {
  const pages = [await open('?play=friend')];
  const [ana] = pages;
  await ui(ana, 'start-table').click();
  await signUpAs(ana, 'Ana');
  const ben = await open(`?join=${await ui(ana, 'code').textContent()}`);
  pages.push(ben);
  await goesSilently(server, ben);
  await ben.reload();
  await signUpAs(ben, 'Ben');
  await bothReady(pages);
  await bothOnTheFloor(pages);
  await leaveByPause(ben);
  await expect(ui(ben, 'play-friend')).toBeVisible();
  expect(ben.url()).toBe(`${server.origin}/`);
  await expect.poll(() => headcount(ana), AT_ONCE).toBe(1);
  for (const page of pages) expect(page.diag.pageErrors).toEqual([]);
});
