import { test as base, expect } from 'playwright/test';
import { normalizeSeed } from '../../src/core/rng.js';
import {
  assertClean,
  assertCleanBut,
  attachDiagnostics,
  canvasInfo,
  startGameServer,
  startStaticServer,
} from './helpers.js';
import { decodePng, imageLumaStats, meanAbsDiff } from './image.js';

// A throwaway account: each test has its own server, whose database is in memory.
const USERNAME = 'jake_test';
const PASSWORD = 'correct horse';

const test = base.extend({
  server: async ({}, use) => {
    const server = await startGameServer();
    await use(server);
    await server.close();
  },
  diag: async ({ page, server }, use) => {
    const diag = attachDiagnostics(page);
    diag.allowedOrigins.push(server.origin);
    await use(diag);
  },
});

const ui = (page, name) => page.locator(`[data-ui="${name}"]`);
const screen = (page, name) => page.locator(`#screens section[data-screen="${name}"]`);
const message = (page) => ui(page, 'message');
const floorStarted = (page) => page.waitForFunction(() => Boolean(window.__game));
const hasFloor = (page) => page.evaluate(() => Boolean(window.__game));

async function enter(page, button, { username = USERNAME, password = PASSWORD } = {}) {
  await page.locator('input[name=username]').fill(username);
  await page.locator('input[name=password]').fill(password);
  await ui(page, button).click();
}

async function createAccount(page) {
  await enter(page, 'create-account');
  await expect(screen(page, 'roster')).toBeVisible();
}

async function createMarlow(page) {
  await ui(page, 'new-contestant').click();
  await page.locator('button[data-race=mothfolk]').click();
  await page.locator('input[name=name]').fill('Marlow');
  await ui(page, 'create').click();
  await expect(ui(page, 'contestant')).toHaveCount(1);
}

const preview = (page) => page.locator('canvas[data-ui=preview]');
const portraits = (page) => page.locator('img[data-ui=portrait]');
const shown = (page) => preview(page).evaluate(({ dataset }) => ({ race: dataset.race, look: JSON.parse(dataset.look) }));
const picture = async (locator) => decodePng(await locator.screenshot());
/** The backdrop behind a model is all dark and comes to about 70 of 255; skin and steel are bright. */
const MODEL_CONTRAST = 120;
const contrast = (image) => {
  const { min, max } = imageLumaStats(image);
  return max - min;
};

async function openNewContestant(page, server) {
  await page.goto(`${server.origin}/`);
  await createAccount(page);
  await ui(page, 'new-contestant').click();
}

/** Keeps every canvas a WebGL context is made for, in order, in `window.drawn`. */
function watchContexts(page) {
  return page.addInitScript(() => {
    window.drawn = [];
    const { getContext } = HTMLCanvasElement.prototype;
    HTMLCanvasElement.prototype.getContext = function watched(kind, ...rest) {
      const context = getContext.call(this, kind, ...rest);
      if (context && kind.startsWith('webgl') && !window.drawn.includes(context)) window.drawn.push(context);
      return context;
    };
  });
}

/** For each context made so far, whether it has been given up. */
const contextsLost = (page) => page.evaluate(() => window.drawn.map((context) => context.isContextLost()));

test('an account, a contestant, and the floor', async ({ page, server, diag }) => {
  await page.goto(`${server.origin}/`);
  await expect(screen(page, 'sign-in')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'FINE PRINT: LIVE' })).toBeVisible();
  await expect(page.getByLabel('Username')).toBeFocused();
  expect(await hasFloor(page)).toBe(false);

  await createAccount(page);
  await expect(page.getByRole('heading', { name: 'CONTESTANTS ON FILE' })).toBeFocused();
  await expect(ui(page, 'signed-in-as')).toHaveText('signed in as jake_test');
  await expect(ui(page, 'used')).toHaveText('0 of 8 used');
  await expect(ui(page, 'sign-here')).toBeDisabled();

  await ui(page, 'new-contestant').click();
  await expect(page.getByRole('heading', { name: 'NEW CONTESTANT' })).toBeFocused();
  await expect(page.locator('button[data-race][aria-pressed=true]')).toHaveCount(0);
  await page.locator('button[data-race=mothfolk]').click();
  await expect(page.locator('button[data-race=mothfolk]')).toHaveAttribute('aria-pressed', 'true');
  const card = ui(page, 'race-card');
  expect(await card.textContent()).toContain('Smarts +3  Reflex +2  Grit −1');
  await expect(card).toContainText('Perk — Drawn to the Light: ');
  await expect(card).toContainText('Starts with Budget Fireball.');
  await expect(card).toContainText('Clause: “Ah, Mothfolk.');
  await expect(card).not.toContainText('Benefit pending');
  await page.locator('[data-part=hat][data-choice="3"]').click();
  await page.locator('[data-part=color][data-choice="5"]').click();
  await page.locator('[data-part=body][data-choice="1"]').click();
  await page.locator('input[name=name]').fill('Marlow');
  await ui(page, 'create').click();

  await expect(ui(page, 'contestant')).toHaveCount(1);
  await expect(ui(page, 'contestant')).toContainText('Marlow · Mothfolk');
  await expect(ui(page, 'used')).toHaveText('1 of 8 used');
  await expect(ui(page, 'pick')).toHaveAttribute('aria-pressed', 'true');
  await ui(page, 'pick').click();
  await expect(ui(page, 'pick')).toHaveAttribute('aria-pressed', 'true');
  expect(await hasFloor(page)).toBe(false);

  await ui(page, 'sign-here').click();
  await floorStarted(page);
  await expect(page.locator('#screens')).toBeHidden();
  const [contestant] = await page.evaluate(() => window.__game.state().contestants);
  expect(contestant).toMatchObject({
    name: 'Marlow', race: 'mothfolk', look: { hat: 3, color: 5, body: 1, hair: 0 }, stats: { smarts: 8 },
  });
  expect(contestant.loadout[2]).toBe('budget-fireball');
  assertClean(diag);
});

test('coming back, signing out and signing in again', async ({ page, server, diag }) => {
  await page.goto(`${server.origin}/`);
  await createAccount(page);
  await createMarlow(page);
  await ui(page, 'sign-here').click();
  await floorStarted(page);

  await page.reload();
  await expect(ui(page, 'contestant')).toContainText('Marlow · Mothfolk');
  await expect(screen(page, 'sign-in')).toHaveCount(0);
  await expect(ui(page, 'sign-here')).toBeDisabled();

  await ui(page, 'sign-out').click();
  await expect(screen(page, 'sign-in')).toBeVisible();
  await enter(page, 'sign-in', { password: 'wrong horse' });
  await expect(message(page)).toHaveText('Wrong username or password.');

  // Enter does what the Sign in button does.
  await page.locator('input[name=password]').fill(PASSWORD);
  await page.locator('input[name=password]').press('Enter');
  await expect(ui(page, 'contestant')).toContainText('Marlow · Mothfolk');
  assertCleanBut(diag, 401);
});

test('signing out does not wait for the server', async ({ page, server, diag }) => {
  await page.goto(`${server.origin}/`);
  await createAccount(page);
  let answer;
  await page.route('**/api/logout', (route) => { answer = () => route.continue(); });
  await ui(page, 'sign-out').click();
  await expect(screen(page, 'sign-in')).toBeVisible();
  await expect.poll(() => typeof answer).toBe('function');
  const answered = page.waitForResponse('**/api/logout');
  await answer();
  await answered;
  assertClean(diag);
});

test('the seed in the address fills the field and runs the floor', async ({ page, server, diag }) => {
  await page.goto(`${server.origin}/?seed=abc`);
  await createAccount(page);
  await expect(page.getByLabel('Seed')).toHaveValue('abc');
  await createMarlow(page);
  await expect(page.getByLabel('Seed')).toHaveValue('abc');
  await ui(page, 'sign-here').click();
  await floorStarted(page);
  // The game keeps a seed's number, not its text.
  expect(await page.evaluate(() => window.__game.telemetry().runSeed)).toBe(normalizeSeed('abc'));
  assertClean(diag);
});

test('a seed field left blank is a new seed, whatever the address says', async ({ page, server, diag }) => {
  await page.goto(`${server.origin}/?seed=abc`);
  await createAccount(page);
  await createMarlow(page);
  await page.getByLabel('Seed').fill('  ');
  await ui(page, 'sign-here').click();
  await floorStarted(page);
  const seed = await page.evaluate(() => window.__game.telemetry().runSeed);
  for (const old of ['abc', '', '  ']) expect(seed).not.toBe(normalizeSeed(old));
  assertClean(diag);
});

test('a contestant with no race or a bad name is not sent', async ({ page, server, diag }) => {
  await page.goto(`${server.origin}/`);
  await createAccount(page);
  await ui(page, 'new-contestant').click();
  await page.locator('input[name=name]').fill('Marlow');
  await ui(page, 'create').click();
  await expect(message(page)).toHaveText('Pick a race.');

  await page.locator('button[data-race=human]').click();
  await page.locator('input[name=name]').fill('Mar-low');
  await page.locator('input[name=name]').press('Enter');
  await expect(message(page)).toHaveText('Contestant name must be 1–16 letters, digits or spaces.');

  await ui(page, 'back').click();
  await expect(ui(page, 'used')).toHaveText('0 of 8 used');
  await expect(ui(page, 'contestant')).toHaveCount(0);
  // One GET, after the account was made.
  expect(diag.requests.filter((url) => url.endsWith('/api/contestants'))).toHaveLength(1);
  assertClean(diag);
});

test('Surprise me changes the look and leaves the race and name', async ({ page, server, diag }) => {
  await page.addInitScript(() => { Math.random = () => 0.99; });
  await page.goto(`${server.origin}/`);
  await createAccount(page);
  await ui(page, 'new-contestant').click();
  await expect(page.locator('[data-part][aria-pressed=true]')).toHaveCount(10);
  await expect(page.locator('[data-choice="0"][aria-pressed=true]')).toHaveCount(10);
  await page.locator('button[data-race=gargoyle]').click();
  await page.locator('input[name=name]').fill('Brick');
  await ui(page, 'surprise').click();
  await expect(page.locator('[data-part][aria-pressed=true]')).toHaveCount(10);
  await expect(page.locator('[data-part=hat][data-choice="7"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('[data-part=accent][data-choice="7"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('button[data-race=gargoyle]')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('input[name=name]')).toHaveValue('Brick');
  assertClean(diag);
});

test('the model on New Contestant follows the race and the look', async ({ page, server, diag }) => {
  await openNewContestant(page, server);
  await expect(preview(page)).toBeVisible();
  const { width, height } = await preview(page).boundingBox();
  expect([width, height]).toEqual([220, 300]);
  const plain = await shown(page);
  expect(plain.race).toBe('');
  expect(Object.keys(plain.look)).toHaveLength(10);
  const human = await picture(preview(page));
  expect(contrast(human)).toBeGreaterThan(MODEL_CONTRAST);

  await page.locator('button[data-race=gargoyle]').click();
  await page.locator('[data-part=hat][data-choice="6"]').click();
  const crowned = await shown(page);
  expect(crowned.race).toBe('gargoyle');
  expect(crowned.look).toEqual({ ...plain.look, hat: 6 });
  await expect.poll(async () => meanAbsDiff(human, await picture(preview(page)))).toBeGreaterThan(1);

  await page.evaluate(() => { Math.random = () => 0.99; });
  await ui(page, 'surprise').click();
  expect(await shown(page)).toMatchObject({ race: 'gargoyle', look: { body: 3, hat: 7, extra: 5, accent: 7 } });
  assertClean(diag);
});

test('the model turns, and stands still for someone who asks for less motion', async ({ page, server, diag }) => {
  await openNewContestant(page, server);
  const before = await picture(preview(page));
  await expect.poll(async () => meanAbsDiff(before, await picture(preview(page)))).toBeGreaterThan(1);

  await page.emulateMedia({ reducedMotion: 'reduce' });
  await ui(page, 'back').click();
  await ui(page, 'new-contestant').click();
  const still = await picture(preview(page));
  expect(contrast(still)).toBeGreaterThan(MODEL_CONTRAST);
  await page.waitForTimeout(500);
  expect(meanAbsDiff(still, await picture(preview(page)))).toBe(0);
  // Standing still, it still changes with the look.
  await page.locator('[data-part=hat][data-choice="3"]').click();
  await expect.poll(async () => meanAbsDiff(still, await picture(preview(page)))).toBeGreaterThan(0.5);
  assertClean(diag);
});

test('each contestant on file has a portrait of its own', async ({ page, server, diag }) => {
  await page.goto(`${server.origin}/`);
  await createAccount(page);
  await createMarlow(page);
  await ui(page, 'new-contestant').click();
  await page.locator('button[data-race=mallrat]').click();
  await page.locator('input[name=name]').fill('Pip');
  await ui(page, 'create').click();
  await expect(portraits(page)).toHaveCount(2);
  for (const each of await portraits(page).all()) {
    await expect(each).toBeVisible();
    // The name is beside it.
    await expect(each).toHaveAttribute('alt', '');
    expect(await each.evaluate((img) => img.decode().then(() => img.naturalWidth))).toBeGreaterThan(0);
    expect(contrast(await picture(each))).toBeGreaterThan(MODEL_CONTRAST);
  }
  const [marlow, pip] = await portraits(page).evaluateAll((all) => all.map(({ src }) => src));
  expect(marlow).toMatch(/^data:image\/png/);
  expect(marlow).not.toBe(pip);

  await page.reload();
  await expect(portraits(page)).toHaveCount(2);
  expect(await portraits(page).first().getAttribute('src')).toBe(marlow);
  assertClean(diag);
});

test('one renderer draws every model, and it is gone before the floor', async ({ page, server, diag }) => {
  await watchContexts(page);
  await page.goto(`${server.origin}/`);
  await createAccount(page);
  expect(await contextsLost(page), 'nothing to draw yet').toEqual([]);
  await createMarlow(page);
  await ui(page, 'new-contestant').click();
  await expect(preview(page)).toBeVisible();
  await ui(page, 'back').click();
  await ui(page, 'sign-out').click();
  await enter(page, 'sign-in');
  await expect(portraits(page)).toHaveCount(1);
  await ui(page, 'new-contestant').click();
  expect(contrast(await picture(preview(page)))).toBeGreaterThan(MODEL_CONTRAST);
  expect(await contextsLost(page)).toEqual([false]);

  await ui(page, 'back').click();
  await ui(page, 'pick').click();
  await ui(page, 'sign-here').click();
  await floorStarted(page);
  expect(await contextsLost(page)).toEqual([true, false]);
  const { hasWebGL2, rect, innerWidth, innerHeight } = await canvasInfo(page);
  expect(hasWebGL2).toBe(true);
  expect([rect.width, rect.height]).toEqual([innerWidth, innerHeight]);
  await expect.poll(async () => contrast(await picture(page.locator('#game')))).toBeGreaterThan(60);
  expect(diag.consoleWarnings.filter((text) => /context/i.test(text))).toEqual([]);
  assertClean(diag);
});

test('with no WebGL the screens work without the model and the portraits', async ({ page, server, diag }) => {
  await page.addInitScript(() => {
    const { getContext } = HTMLCanvasElement.prototype;
    HTMLCanvasElement.prototype.getContext = function without(kind, ...rest) {
      return kind.includes('webgl') ? null : getContext.call(this, kind, ...rest);
    };
  });
  await openNewContestant(page, server);
  await expect(page.locator('#screens canvas')).toHaveCount(0);
  await page.locator('[data-part=hat][data-choice="6"]').click();
  await ui(page, 'surprise').click();
  await ui(page, 'back').click();
  await createMarlow(page);
  await expect(page.locator('#screens img')).toHaveCount(0);
  await expect(ui(page, 'sign-here')).toBeEnabled();
  assertClean(diag);
});

test('New Contestant fits a small laptop without scrolling, whatever the race', async ({ page, server, diag }) => {
  await openNewContestant(page, server);
  for (const race of await page.locator('button[data-race]').all()) {
    await race.click();
    const spare = await page.evaluate(() => {
      const { clientHeight, scrollHeight } = document.getElementById('screens');
      return clientHeight - scrollHeight;
    });
    expect(spare, await race.textContent()).toBe(0);
    await expect(ui(page, 'create')).toBeInViewport({ ratio: 1 });
  }
  assertClean(diag);
});

test('on a phone the model stays in sight as far as the last row', async ({ page, server, diag }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await openNewContestant(page, server);
  await page.locator('[data-part=accent][data-choice="4"]').click();
  await expect(preview(page)).toBeInViewport({ ratio: 1 });
  const sideways = await page.evaluate(() => {
    const { clientWidth, scrollWidth } = document.getElementById('screens');
    return scrollWidth - clientWidth;
  });
  expect(sideways).toBe(0);
  assertClean(diag);
});

test('a button pressed twice acts once', async ({ page, server, diag }) => {
  await page.goto(`${server.origin}/`);
  await page.locator('input[name=username]').fill(USERNAME);
  await page.locator('input[name=password]').fill(PASSWORD);
  await ui(page, 'create-account').dblclick();
  await expect(screen(page, 'roster')).toBeVisible();

  await ui(page, 'new-contestant').click();
  await page.locator('button[data-race=mothfolk]').click();
  await page.locator('input[name=name]').fill('Marlow');
  await ui(page, 'create').dblclick();
  await expect(ui(page, 'contestant')).toHaveCount(1);
  await expect(ui(page, 'used')).toHaveText('1 of 8 used');
  await page.reload();
  await expect(ui(page, 'used')).toHaveText('1 of 8 used');
  assertClean(diag);
});

test('the second press of a double click does nothing on the screen that has just opened', async ({ page, server, diag }) => {
  await page.goto(`${server.origin}/`);
  await createAccount(page);
  const target = ui(page, 'new-contestant');
  const { x, y, width, height } = await target.boundingBox();
  await page.mouse.move(x + width / 2, y + height / 2);
  await page.mouse.down({ clickCount: 1 });
  await page.mouse.up({ clickCount: 1 });
  await expect(screen(page, 'new-contestant')).toBeVisible();
  // Put a button of the new screen where the pointer is, wherever the layout has them.
  await page.evaluate(() => {
    document.querySelector('button[data-race=human]').style.cssText = 'position: fixed; inset: 0; z-index: 99';
  });
  await page.mouse.down({ clickCount: 2 });
  await page.mouse.up({ clickCount: 2 });
  await expect(page.locator('button[data-race=human]')).toHaveAttribute('aria-pressed', 'false');
  await page.mouse.down({ clickCount: 1 });
  await page.mouse.up({ clickCount: 1 });
  await expect(page.locator('button[data-race=human]')).toHaveAttribute('aria-pressed', 'true');
  assertClean(diag);
});

test('buttons are off while a request is out', async ({ page, server, diag }) => {
  await page.goto(`${server.origin}/`);
  let answer;
  await page.route('**/api/register', (route) => { answer = () => route.continue(); });
  await enter(page, 'create-account');
  await expect(ui(page, 'create-account')).toBeDisabled();
  await expect(ui(page, 'sign-in')).toBeDisabled();
  await expect.poll(() => typeof answer).toBe('function');
  await answer();
  await expect(screen(page, 'roster')).toBeVisible();
  assertClean(diag);
});

test('eight contestants are the most', async ({ page, server, diag }) => {
  await page.goto(`${server.origin}/`);
  await createAccount(page);
  await page.evaluate(async () => {
    const authorization = `Bearer ${localStorage['fine-print-live.token']}`;
    for (let n = 1; n <= 8; n += 1) {
      const response = await fetch('/api/contestants', {
        method: 'POST', headers: { authorization },
        body: JSON.stringify({ name: `Number ${n}`, race: 'human', look: { body: 0, color: 0 } }),
      });
      await response.json();
    }
  });
  await page.reload();
  await expect(ui(page, 'used')).toHaveText('8 of 8 used');
  await expect(ui(page, 'new-contestant')).toBeDisabled();
  assertClean(diag);
});

test('a saved sign-in that is no longer good is dropped without a word', async ({ page, server, diag }) => {
  await page.goto(`${server.origin}/`);
  await page.evaluate(() => { localStorage['fine-print-live.token'] = 'garbage'; });
  await page.reload();
  await expect(screen(page, 'sign-in')).toBeVisible();
  await expect(message(page)).toHaveText('');
  expect(await page.evaluate(() => localStorage.getItem('fine-print-live.token'))).toBeNull();
  assertCleanBut(diag, 401);
});

test('a sign-in that ends while a contestant is being made goes back to Sign in', async ({ page, server, diag }) => {
  await page.goto(`${server.origin}/`);
  await createAccount(page);
  await page.evaluate(() => fetch('/api/logout', {
    method: 'POST', headers: { authorization: `Bearer ${localStorage['fine-print-live.token']}` },
  }).then((response) => response.json()));
  await ui(page, 'new-contestant').click();
  await page.locator('button[data-race=human]').click();
  await page.locator('input[name=name]').fill('Marlow');
  await ui(page, 'create').click();
  await expect(screen(page, 'sign-in')).toBeVisible();
  await expect(message(page)).toHaveText('Sign in again.');
  expect(await page.evaluate(() => localStorage.getItem('fine-print-live.token'))).toBeNull();
  assertCleanBut(diag, 401);
});

test('with no server, Sign in says so and can be tried again', async ({ page }) => {
  const server = await startStaticServer();
  const diag = attachDiagnostics(page);
  diag.allowedOrigins.push(server.origin);
  try {
    await page.goto(server.url);
    await expect(screen(page, 'sign-in')).toBeVisible();
    await enter(page, 'sign-in');
    await expect(message(page)).toHaveText('The server cannot be reached.');
    await expect(ui(page, 'sign-in')).toBeEnabled();
    await expect(ui(page, 'create-account')).toBeEnabled();

    // A saved sign-in is kept for when the server is back.
    await page.evaluate(() => { localStorage['fine-print-live.token'] = 'saved'; });
    await page.reload();
    await expect(message(page)).toHaveText('The server cannot be reached.');
    expect(await page.evaluate(() => localStorage['fine-print-live.token'])).toBe('saved');
    assertCleanBut(diag, 404);
  } finally {
    await server.close();
  }
});

test('a guest goes straight to the floor', async ({ page, server, diag }) => {
  await page.goto(`${server.origin}/?guest=1`);
  await floorStarted(page);
  await expect(page.locator('#screens')).toBeHidden();
  const [contestant] = await page.evaluate(() => window.__game.state().contestants);
  expect(contestant).toMatchObject({ name: 'Contestant', race: null });
  expect(diag.requests.filter((url) => new URL(url).pathname.startsWith('/api'))).toEqual([]);
  assertClean(diag);
});

test('a floor that cannot be drawn says so', async ({ page, server }) => {
  await page.addInitScript(() => { HTMLCanvasElement.prototype.getContext = () => null; });
  await page.goto(`${server.origin}/?guest=1`);
  await expect(page.locator('#screens').getByRole('alert')).toContainText('The floor failed to open.');
});

test('with storage blocked, the screens still work', async ({ page, server, diag }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, 'localStorage', { get() { throw new DOMException('blocked', 'SecurityError'); } });
  });
  await page.goto(`${server.origin}/`);
  await createAccount(page);
  await createMarlow(page);
  assertClean(diag);
});
