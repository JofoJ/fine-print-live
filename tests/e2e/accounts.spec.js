import { test as base, expect as baseExpect } from 'playwright/test';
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

// Chromium draws in software here, so on a busy machine one frame or one screenshot can take seconds.
const expect = baseExpect.configure({ timeout: 20_000 });
base.describe.configure({ timeout: 90_000 });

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

/** From Worlds Under Contract, where a sign-in and a reload lead, to Contestants on File. */
async function toContestants(page) {
  await expect(screen(page, 'worlds')).toBeVisible();
  await ui(page, 'new-world').click();
}

async function createAccount(page) {
  await enter(page, 'create-account');
  await toContestants(page);
  await expect(screen(page, 'roster')).toBeVisible();
}

async function createMarlow(page) {
  await ui(page, 'new-contestant').click();
  await page.locator('button[data-race=mothfolk]').click();
  await ui(page, 'next').click();
  await page.locator('input[name=name]').fill('Marlow');
  await ui(page, 'create').click();
  await expect(ui(page, 'contestant')).toHaveCount(1);
}

/** Straight to the server, as the signed-in player. The page does not know until it lists them. */
function putOnFile(page, names) {
  return page.evaluate(async (all) => {
    const authorization = `Bearer ${localStorage['fine-print-live.token']}`;
    for (const name of all) {
      const response = await fetch('/api/contestants', {
        method: 'POST', headers: { authorization },
        body: JSON.stringify({ name, race: 'human', look: { body: 0, color: 0 } }),
      });
      await response.json();
    }
  }, names);
}

const EIGHT = Array.from({ length: 8 }, (_, n) => `Number ${n + 1}`);
const fileRow = (page, name) => ui(page, 'contestant').filter({ hasText: name });

const preview = (page) => page.locator('canvas[data-ui=preview]');
const portraits = (page) => page.locator('img[data-ui=portrait]');
const shown = (page) => preview(page).evaluate(({ dataset }) => ({ race: dataset.race, look: JSON.parse(dataset.look) }));
const picture = async (locator) => decodePng(await locator.screenshot());
/** The backdrop behind a model is all dark and comes to about 70 of 255; skin and steel are bright. */
const MODEL_CONTRAST = 120;
/** How many samples differ by more than an eye can see. A graphics card may dither a soft backdrop by a level or two of 255. */
const changed = (a, b) => a.data.reduce((count, value, i) => count + (Math.abs(value - b.data[i]) > 4 ? 1 : 0), 0);
const contrast = (image) => {
  const { min, max } = imageLumaStats(image);
  return max - min;
};
/** The model comes in a moment after its screen, once its shaders are built. Gives its picture. */
async function modelIn(page) {
  let seen;
  await expect.poll(async () => contrast(seen = await picture(preview(page)))).toBeGreaterThan(MODEL_CONTRAST);
  return seen;
}

/**
 * The contrast in the middle of the floor's own canvas, read just after a frame is drawn on it. A
 * screenshot would wait for whole frames, and would count what the HUD draws on top.
 */
const floorContrast = (page) => page.evaluate(() => new Promise((resolve) => {
  requestAnimationFrame(() => {
    const game = document.getElementById('game');
    const [width, height] = [160, 90];
    const middle = new OffscreenCanvas(width, height).getContext('2d');
    middle.drawImage(game, (game.width - width) / 2, (game.height - height) / 2, width, height, 0, 0, width, height);
    const { data } = middle.getImageData(0, 0, width, height);
    let [min, max] = [255, 0];
    for (let at = 0; at < data.length; at += 4) {
      const luma = 0.2126 * data[at] + 0.7152 * data[at + 1] + 0.0722 * data[at + 2];
      min = Math.min(min, luma);
      max = Math.max(max, luma);
    }
    resolve(max - min);
  });
}));

/** On to the look and the name, as a race. */
async function dress(page, race = 'human') {
  await page.locator(`button[data-race=${race}]`).click();
  await ui(page, 'next').click();
}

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
  await expect(ui(page, 'play')).toBeFocused();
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
  await expect(card).toContainText('Drawn to the Light');
  await expect(card).toContainText('The catchFire hurts more.');
  await expect(card).toContainText('Starts with Budget Fireball.');
  await expect(card).toContainText('Clause: “Ah, Mothfolk.');
  await expect(card).not.toContainText('Benefit pending');
  await ui(page, 'next').click();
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
  expect(contestant.loadout[2]).toBe('hot_coffee');
  assertClean(diag);
});

test('coming back, signing out and signing in again', async ({ page, server, diag }) => {
  await page.goto(`${server.origin}/`);
  await createAccount(page);
  await createMarlow(page);
  await ui(page, 'sign-here').click();
  await floorStarted(page);

  await page.reload();
  await toContestants(page);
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
  await toContestants(page);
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
  await ui(page, 'next').click();
  await expect(ui(page, 'race-message')).toHaveText('Pick a race.');

  await page.locator('button[data-race=human]').click();
  await ui(page, 'next').click();
  await page.locator('input[name=name]').fill('Mar-low');
  await page.locator('input[name=name]').press('Enter');
  await expect(message(page)).toHaveText('Contestant name must be 1–16 letters, digits or spaces.');

  await ui(page, 'change-race').click();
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
  await ui(page, 'next').click();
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
  expect([width, height]).toEqual([300, 410]);
  const plain = await shown(page);
  expect(plain.race).toBe('');
  expect(Object.keys(plain.look)).toHaveLength(10);
  const human = await modelIn(page);

  await page.locator('button[data-race=gargoyle]').click();
  await ui(page, 'next').click();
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
  const before = await modelIn(page);
  await expect.poll(async () => meanAbsDiff(before, await picture(preview(page)))).toBeGreaterThan(1);
  expect(changed(before, await picture(preview(page)))).toBeGreaterThan(1000);

  await page.emulateMedia({ reducedMotion: 'reduce' });
  await ui(page, 'back').click();
  await ui(page, 'new-contestant').click();
  const still = await modelIn(page);
  await page.waitForTimeout(500);
  expect(changed(still, await picture(preview(page)))).toBe(0);
  // Standing still, it still changes with the race and the look.
  await dress(page);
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
  await ui(page, 'next').click();
  await page.locator('input[name=name]').fill('Pip');
  await ui(page, 'create').click();
  await expect(portraits(page)).toHaveCount(2);
  for (const each of await portraits(page).all()) {
    await expect(each).toBeVisible();
    // The name is beside it.
    await expect(each).toHaveAttribute('alt', '');
    await expect(each).toHaveAttribute('src', /^data:/); // It comes in once the screen is up.
    expect(await each.evaluate((img) => img.decode().then(() => img.naturalWidth))).toBeGreaterThan(0);
    expect(contrast(await picture(each))).toBeGreaterThan(MODEL_CONTRAST);
  }
  const [marlow, pip] = await portraits(page).evaluateAll((all) => all.map(({ src }) => src));
  expect(marlow).toMatch(/^data:image\/png/);
  expect(marlow).not.toBe(pip);

  await page.reload();
  await toContestants(page);
  await expect(portraits(page)).toHaveCount(2);
  await expect(portraits(page).first()).toHaveAttribute('src', marlow);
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
  await toContestants(page);
  await expect(portraits(page)).toHaveCount(1);
  await ui(page, 'new-contestant').click();
  await modelIn(page);
  expect(await contextsLost(page)).toEqual([false]);

  await ui(page, 'back').click();
  await ui(page, 'pick').click();
  await ui(page, 'sign-here').click();
  await floorStarted(page);
  expect(await contextsLost(page)).toEqual([true, false]);
  const { hasWebGL2, rect, innerWidth, innerHeight } = await canvasInfo(page);
  expect(hasWebGL2).toBe(true);
  expect([rect.width, rect.height]).toEqual([innerWidth, innerHeight]);
  await expect(page.locator('#screens')).toBeHidden();
  await expect.poll(() => floorContrast(page)).toBeGreaterThan(60);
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
  await dress(page);
  await page.locator('[data-part=hat][data-choice="6"]').click();
  await ui(page, 'surprise').click();
  await ui(page, 'change-race').click();
  await ui(page, 'back').click();
  await createMarlow(page);
  await expect(page.locator('#screens img')).toHaveCount(0);
  await expect(ui(page, 'sign-here')).toBeEnabled();
  assertClean(diag);
});

test('a race\'s own class can be read to the end before the race is chosen', async ({ page, server, diag }) => {
  await openNewContestant(page, server);
  await page.locator('button[data-race=overdue_ghost]').click();
  await ui(page, 'own-tree').click();
  const tree = page.locator('[data-tree=process_server]');
  await expect(tree.locator('[data-tree-skill]')).toHaveCount(8);
  await expect(tree.locator('[data-perk]')).toHaveCount(2);
  await page.keyboard.press('Escape');
  await expect(tree).toHaveCount(0);
  await page.locator('button[data-race=mothfolk]').click();
  await expect(ui(page, 'own-tree')).toHaveCount(0);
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
    await expect(ui(page, 'next')).toBeInViewport({ ratio: 1 });
  }
  await ui(page, 'next').click();
  await expect(ui(page, 'create')).toBeInViewport({ ratio: 1 });
  assertClean(diag);
});

test('on a phone the model stays in sight as far as the last row', async ({ page, server, diag }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await openNewContestant(page, server);
  await dress(page);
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
  await toContestants(page);
  await expect(screen(page, 'roster')).toBeVisible();

  await ui(page, 'new-contestant').click();
  await page.locator('button[data-race=mothfolk]').click();
  await ui(page, 'next').click();
  await page.locator('input[name=name]').fill('Marlow');
  await ui(page, 'create').dblclick();
  await expect(ui(page, 'contestant')).toHaveCount(1);
  await expect(ui(page, 'used')).toHaveText('1 of 8 used');
  await page.reload();
  await toContestants(page);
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
  await toContestants(page);
  await expect(screen(page, 'roster')).toBeVisible();
  assertClean(diag);
});

test('eight contestants are the most', async ({ page, server, diag }) => {
  await page.goto(`${server.origin}/`);
  await createAccount(page);
  await putOnFile(page, EIGHT);
  await page.reload();
  await toContestants(page);
  await expect(ui(page, 'used')).toHaveText('8 of 8 used');
  await expect(ui(page, 'new-contestant')).toBeDisabled();
  assertClean(diag);
});

test('Sign here is in reach with eight on file, and Enter in the seed field presses it', async ({ page, server, diag }) => {
  await page.goto(`${server.origin}/`);
  await createAccount(page);
  await putOnFile(page, EIGHT);
  for (const size of [{ width: 1280, height: 720 }, { width: 375, height: 812 }]) {
    await page.setViewportSize(size);
    await page.reload();
    await toContestants(page);
    await expect(ui(page, 'contestant')).toHaveCount(8);
    await expect(ui(page, 'sign-here')).toBeInViewport({ ratio: 1 });
    await expect(page.getByLabel('Seed')).toBeInViewport({ ratio: 1 });
    // The last row can still be brought out from under the bar.
    await ui(page, 'pick').last().focus();
    const [row, bar] = await Promise.all([ui(page, 'contestant').last(), page.locator('.signing')].map((each) => each.boundingBox()));
    expect(row.y + row.height).toBeLessThanOrEqual(bar.y);
  }

  // With nobody picked, Enter does nothing.
  await page.getByLabel('Seed').fill('abc');
  await page.getByLabel('Seed').press('Enter');
  await expect(screen(page, 'roster')).toBeVisible();
  await ui(page, 'pick').first().click();
  await page.getByLabel('Seed').press('Enter');
  await floorStarted(page);
  expect(await page.evaluate(() => window.__game.telemetry().runSeed)).toBe(normalizeSeed('abc'));
  assertClean(diag);
});

for (const { what, column, value, reason } of [
  { what: 'a race the page does not know', column: 'race', value: 'elf', reason: 'The Show’s catalog has no such race.' },
  { what: 'a hat the page does not know', column: 'look', value: '{"body":0,"color":0,"hat":99}', reason: 'The Show’s catalog has no such look.' },
  { what: 'a top color the page does not know', column: 'look', value: '{"body":0,"color":20}', reason: 'The Show’s catalog has no such look.' },
]) {
  test(`${what} spoils one row and no other`, async ({ page, server, diag }) => {
    await page.goto(`${server.origin}/`);
    await createAccount(page);
    await putOnFile(page, ['Oddity', 'Marlow']);
    server.db.prepare(`UPDATE contestants SET ${column} = ? WHERE name = 'Oddity'`).run(value);

    async function expectOneGoodRow() {
      await expect(ui(page, 'contestant')).toHaveCount(2);
      const odd = fileRow(page, 'Oddity');
      await expect(odd).toContainText(reason);
      await expect(odd.locator('img')).toHaveCount(0);
      await expect(odd.locator('[data-ui=pick]')).toBeDisabled();
      await expect(fileRow(page, 'Marlow').locator('img')).toHaveCount(1);
      await expect(page.locator('[data-ui=pick][aria-pressed=true]')).toHaveCount(0);
      await expect(ui(page, 'sign-here')).toBeDisabled();
    }
    await page.reload();
    await toContestants(page);
    await expectOneGoodRow();
    await ui(page, 'sign-out').click();
    await enter(page, 'sign-in');
    await toContestants(page);
    await expectOneGoodRow();

    // The whole of a good row picks it; a spoiled one takes no click anywhere.
    await fileRow(page, 'Oddity').click({ position: { x: 40, y: 20 } });
    await expect(ui(page, 'sign-here')).toBeDisabled();
    await fileRow(page, 'Marlow').click({ position: { x: 40, y: 20 } });
    await ui(page, 'sign-here').click();
    await floorStarted(page);
    const [contestant] = await page.evaluate(() => window.__game.state().contestants);
    expect(contestant.name).toBe('Marlow');
    assertClean(diag);
  });
}

test('a made contestant the page cannot draw is on file and is not picked', async ({ page, server, diag }) => {
  await page.goto(`${server.origin}/`);
  await createAccount(page);
  await page.route('**/api/contestants', async (route) => {
    const response = await route.fetch();
    const { contestant } = await response.json();
    await route.fulfill({ response, json: { contestant: { ...contestant, race: 'elf' } } });
  });
  await createMarlow(page);
  await expect(message(page)).toHaveText('Marlow is on file.');
  await expect(ui(page, 'pick')).toBeDisabled();
  await expect(ui(page, 'sign-here')).toBeDisabled();
  assertClean(diag);
});

test('a portrait that fails leaves its row without a picture', async ({ page, server, diag }) => {
  await page.addInitScript(() => {
    window.failures = 0;
    HTMLCanvasElement.prototype.toDataURL = () => { window.failures += 1; throw new Error('no picture'); };
  });
  await page.goto(`${server.origin}/`);
  await createAccount(page);
  await createMarlow(page);
  await expect(portraits(page)).toHaveCount(0);
  await expect(ui(page, 'sign-here')).toBeEnabled();
  expect(await page.evaluate(() => window.failures)).toBeGreaterThan(0);

  // The half-made portrait is cleared away: the model has its canvas to itself again.
  await ui(page, 'new-contestant').click();
  expect(await preview(page).evaluate(({ width, height }) => [width, height])).toEqual([300, 410]);
  await modelIn(page);
  expect(diag.consoleErrors.every((text) => text.includes('no picture')), String(diag.consoleErrors)).toBe(true);
  assertClean({ ...diag, consoleErrors: [] });
});

/** One answer of the list goes wrong, and the next is the server's own. */
const spoilOneList = (page, answer, list = 'contestants') => page.route(`**/api/${list}`, (route) => route.fulfill(answer), { times: 1 });

test('a server that is out for a moment does not sign anyone out', async ({ page, server, diag }) => {
  await page.goto(`${server.origin}/`);
  await createAccount(page);
  await putOnFile(page, ['Marlow']);
  await spoilOneList(page, { status: 502, body: 'Bad gateway' });
  await page.reload();
  await toContestants(page);
  await expect(screen(page, 'try-again')).toBeVisible();
  await expect(message(page)).toHaveText('The server cannot be reached.');
  await expect(ui(page, 'try-again')).toBeFocused();
  await ui(page, 'try-again').click();
  await expect(ui(page, 'contestant')).toContainText('Marlow');

  await spoilOneList(page, { status: 502, body: 'Bad gateway' });
  await page.reload();
  await toContestants(page);
  await ui(page, 'sign-out').click();
  await expect(screen(page, 'sign-in')).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem('fine-print-live.token'))).toBeNull();
  assertCleanBut(diag, 502);
});

test('an account that is made while the list fails is signed in, not told its name is taken', async ({ page, server, diag }) => {
  await page.goto(`${server.origin}/`);
  await spoilOneList(page, { status: 502, body: 'Bad gateway' }, 'worlds');
  await enter(page, 'create-account');
  await expect(screen(page, 'try-again')).toBeVisible();
  await ui(page, 'try-again').click();
  await expect(ui(page, 'signed-in-as')).toHaveText('signed in as jake_test');
  assertCleanBut(diag, 502);
});

test('a list that cannot be drawn can be tried again', async ({ page, server, diag }) => {
  await page.goto(`${server.origin}/`);
  await createAccount(page);
  const broken = { json: { username: USERNAME, contestants: [null] } };
  await spoilOneList(page, broken);
  await page.reload();
  await toContestants(page);
  await expect(message(page)).toHaveText('Something went wrong.');
  await spoilOneList(page, broken);
  await ui(page, 'try-again').click();
  await expect(ui(page, 'try-again')).toBeEnabled();
  await ui(page, 'try-again').click();
  await expect(ui(page, 'used')).toHaveText('0 of 8 used');
  expect(diag.pageErrors).toEqual([]);
  // The reason is in the console, once for each time.
  expect(diag.consoleErrors).toHaveLength(2);
});

test('a contestant whose answer was lost is not made twice', async ({ page, server, diag }) => {
  await openNewContestant(page, server);
  await page.locator('button[data-race=mothfolk]').click();
  await ui(page, 'next').click();
  await page.locator('input[name=name]').fill('Marlow');
  await page.route('**/api/contestants', async (route) => {
    await route.fetch();
    await route.fulfill({ status: 502, body: 'Bad gateway' });
  }, { times: 1 });
  await ui(page, 'create').click();
  await expect(message(page)).toHaveText('The server cannot be reached.');
  await ui(page, 'create').click();
  await expect(ui(page, 'contestant')).toHaveCount(1);
  await expect(message(page)).toHaveText('Marlow is on file.');
  await expect(ui(page, 'pick')).toHaveAttribute('aria-pressed', 'true');
  await page.reload();
  await toContestants(page);
  await expect(ui(page, 'used')).toHaveText('1 of 8 used');
  assertCleanBut(diag, 502);
});

test('the pick outlasts a contestant that could not be made', async ({ page, server, diag }) => {
  await page.goto(`${server.origin}/`);
  await createAccount(page);
  await createMarlow(page);
  await ui(page, 'new-contestant').click();
  await page.locator('button[data-race=human]').click();
  await ui(page, 'next').click();
  await page.locator('input[name=name]').fill('Pip');
  await page.route('**/api/contestants', (route) => (route.request().method() === 'POST'
    ? route.fulfill({ status: 502, body: 'Bad gateway' }) : route.continue()));
  // The second press reads the list again before it sends.
  for (let press = 0; press < 2; press += 1) {
    await ui(page, 'create').click();
    await expect(ui(page, 'create')).toBeEnabled();
    await expect(message(page)).toHaveText('The server cannot be reached.');
  }
  await ui(page, 'change-race').click();
  await ui(page, 'back').click();
  await expect(ui(page, 'pick')).toHaveAttribute('aria-pressed', 'true');
  await expect(ui(page, 'sign-here')).toBeEnabled();
  assertCleanBut(diag, 502);
});

/** The next step back leaves the site: the page was opened from a blank one. */
async function expectBackLeaves(page) {
  await page.goBack();
  expect(page.url()).toBe('about:blank');
}

test('the browser goes back from New Contestant to Contestants on File', async ({ page, server, diag }) => {
  const address = `${server.origin}/?seed=abc`;
  await page.goto(address);
  await createAccount(page);
  await ui(page, 'new-contestant').click();
  await expect(screen(page, 'new-contestant')).toBeVisible();
  expect(page.url()).toBe(address);
  await page.goBack();
  await expect(screen(page, 'roster')).toBeVisible();
  expect(page.url()).toBe(address);
  await page.goForward();
  await expect(screen(page, 'new-contestant')).toBeVisible();

  // The Back button and creating take the same step, so none is left over.
  await ui(page, 'back').click();
  await expect(screen(page, 'roster')).toBeVisible();
  await createMarlow(page);
  await expect(message(page)).toHaveText('Marlow is on file.');
  expect(page.url()).toBe(address);
  await expectBackLeaves(page);
  assertClean(diag);
});

test('signing out and reloading leave no step behind', async ({ page, server, diag }) => {
  await openNewContestant(page, server);
  await page.reload();
  await toContestants(page);
  await expect(screen(page, 'roster')).toBeVisible();
  await ui(page, 'sign-out').click();
  await expect(screen(page, 'sign-in')).toBeVisible();
  // Forward was New Contestant, which is for the signed in.
  await page.goForward();
  await page.waitForFunction(() => window.history.state === null);
  await expect(screen(page, 'sign-in')).toBeVisible();
  await expectBackLeaves(page);
  assertClean(diag);
});

test('going back while a contestant is being made waits for the answer', async ({ page, server, diag }) => {
  await openNewContestant(page, server);
  await page.locator('button[data-race=mothfolk]').click();
  await ui(page, 'next').click();
  await page.locator('input[name=name]').fill('Marlow');
  let answer;
  await page.route('**/api/contestants', (route) => { answer = (how) => how(route); });
  await ui(page, 'create').click();
  await expect.poll(() => typeof answer).toBe('function');
  await page.goBack();
  await expect(screen(page, 'new-contestant')).toBeVisible();
  await answer((route) => route.continue());
  await expect(ui(page, 'contestant')).toHaveCount(1);
  await expect(message(page)).toHaveText('Marlow is on file.');

  answer = null;
  await ui(page, 'new-contestant').click();
  await page.locator('button[data-race=human]').click();
  await ui(page, 'next').click();
  await page.locator('input[name=name]').fill('Pip');
  await ui(page, 'create').click();
  await expect.poll(() => typeof answer).toBe('function');
  await page.goBack();
  await answer((route) => route.fulfill({ status: 502, body: 'Bad gateway' }));
  await expect(screen(page, 'roster')).toBeVisible();
  await expect(page.locator('[data-ui=message][role=alert]')).toHaveText('The server cannot be reached.');
  await expectBackLeaves(page);
  assertCleanBut(diag, 502);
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
  await ui(page, 'next').click();
  await page.locator('input[name=name]').fill('Marlow');
  await ui(page, 'create').click();
  await expect(screen(page, 'sign-in')).toBeVisible();
  await expect(message(page)).toHaveText('Sign in again.');
  expect(await page.evaluate(() => localStorage.getItem('fine-print-live.token'))).toBeNull();
  await expectBackLeaves(page);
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
    await expect(screen(page, 'try-again')).toBeVisible();
    await ui(page, 'try-again').click();
    await expect(ui(page, 'try-again')).toBeEnabled();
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
