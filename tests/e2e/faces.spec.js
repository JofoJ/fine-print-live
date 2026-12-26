// The faces on the screens, which are drawn after the screen is up.
import { test, expect as baseExpect } from 'playwright/test';
import { REEL_BUILDS } from '../../src/shell/reelBuilds.js';
import { RACE_IDS } from '../../src/game/races.js';
import { assertClean, attachDiagnostics, fileUrl, startGameServer } from './helpers.js';

const expect = baseExpect.configure({ timeout: 20_000 });
test.describe.configure({ timeout: 90_000 });
test.use({ viewport: { width: 1280, height: 720 } });

const ui = (page, name) => page.locator(`[data-ui="${name}"]`);
const FACES = '#screens .races img, #screens .builds img, #screens .contestants img';
const filled = (page) => page.locator(FACES).evaluateAll((all) => all.filter(({ src, naturalWidth }) => src && naturalWidth > 0).length);

/** `window.taken` counts the pictures. `window.empty` is where everything stood on each new screen before it had a face. */
async function watch(page) {
  await page.addInitScript((faces) => {
    window.taken = 0;
    window.empty = [];
    window.places = () => [...document.querySelectorAll('#screens section *')].filter((each) => !each.closest('[data-ui=rundown]')).map((each) => {
      const { x, y, width, height } = each.getBoundingClientRect();
      return [each.tagName, x, y, width, height].join(' ');
    });
    const { toDataURL } = HTMLCanvasElement.prototype;
    HTMLCanvasElement.prototype.toDataURL = function counted(...given) {
      if (this.dataset.ui === 'preview') window.taken += 1;
      return toDataURL.apply(this, given);
    };
    let last = null;
    new MutationObserver(() => {
      const section = document.querySelector('#screens section');
      if (section === last) return;
      last = section;
      const all = [...document.querySelectorAll(faces)];
      if (all.length > 0) window.empty.push({ faces: all.filter(({ src }) => src).length, places: window.places() });
    }).observe(document, { childList: true, subtree: true });
  }, FACES);
}

for (const [name, open, count] of [['New Contestant', 'play', RACE_IDS.length], ['the reel', 'reel', REEL_BUILDS.length]]) {
  test(`the faces of ${name} come in after it, and nothing moves`, async ({ page }) => {
    const diag = attachDiagnostics(page);
    await watch(page);
    await page.goto(fileUrl());
    await ui(page, open).click();
    await expect.poll(() => filled(page)).toBe(count);
    const { empty: [empty], places, taken } = await page.evaluate(() => ({ empty: window.empty, places: window.places(), taken: window.taken }));
    expect(empty.faces).toBe(0);
    expect(places).toEqual(empty.places);
    expect(taken).toBe(count);
    assertClean(diag);
  });
}

test('the faces of Contestants on File come in after it, and nothing moves', async ({ page }) => {
  const server = await startGameServer(); // Its database is in memory.
  try {
    const diag = attachDiagnostics(page);
    diag.allowedOrigins.push(server.origin);
    await watch(page);
    await page.goto(`${server.origin}/`);
    await page.locator('input[name=username]').fill('faces_test');
    await page.locator('input[name=password]').fill('correct horse');
    await ui(page, 'create-account').click();
    await expect(ui(page, 'new-world')).toBeVisible();
    await page.evaluate(async (races) => {
      const headers = { authorization: `Bearer ${localStorage['fine-print-live.token']}` };
      for (const race of races) await (await fetch('/api/contestants', { method: 'POST', headers, body: JSON.stringify({ name: race.slice(0, 5), race, look: { body: 0, color: 0 } }) })).json();
    }, RACE_IDS.slice(0, 4));
    await page.reload();
    await ui(page, 'new-world').click();
    await expect.poll(() => filled(page)).toBe(4);
    const { empty: [empty], places } = await page.evaluate(() => ({ empty: window.empty, places: window.places() }));
    expect(empty.faces).toBe(0);
    expect(places).toEqual(empty.places);
    assertClean(diag);
  } finally {
    await server.close();
  }
});

test('faces are drawn once: the next time New Contestant opens with all of them', async ({ page }) => {
  const diag = attachDiagnostics(page);
  await watch(page);
  await page.goto(fileUrl());
  await ui(page, 'play').click();
  await expect.poll(() => filled(page)).toBe(RACE_IDS.length);
  await ui(page, 'back').click();
  await ui(page, 'play').click();
  await expect.poll(() => page.evaluate(() => window.empty.length)).toBe(2);
  expect(await page.evaluate(() => [window.empty[1].faces, window.taken])).toEqual([RACE_IDS.length, RACE_IDS.length]);
  assertClean(diag);
});

test('a screen left before its faces are drawn leaves nothing behind, and the next one draws the rest', async ({ page }) => {
  const diag = attachDiagnostics(page);
  await watch(page);
  await page.goto(fileUrl());
  // There and back within one frame.
  await page.evaluate(async () => {
    const press = (name) => document.querySelector(`[data-ui="${name}"]`).click();
    press('play');
    press('back');
    while (document.querySelector('[data-ui=back]')) await new Promise((resolve) => setTimeout(resolve, 1));
  });
  await expect(ui(page, 'play')).toBeVisible();
  await page.evaluate(() => new Promise((resolve) => setTimeout(resolve, 500)));
  expect(await page.evaluate(() => window.taken)).toBeLessThan(RACE_IDS.length);
  await ui(page, 'play').click();
  await expect.poll(() => filled(page)).toBe(RACE_IDS.length);
  expect(await page.evaluate(() => window.taken)).toBe(RACE_IDS.length);
  assertClean(diag);
});

test('the reel goes to the floor before its faces are drawn', async ({ page }) => {
  const diag = attachDiagnostics(page);
  await watch(page);
  // Pressed by the page itself as soon as it is there: asked from here, a busy computer may have drawn every face by then.
  await page.addInitScript(() => {
    new MutationObserver((_, watcher) => {
      const roll = document.querySelector('[data-ui=roll]');
      if (!roll) return;
      watcher.disconnect();
      roll.click();
    }).observe(document, { childList: true, subtree: true });
  });
  await page.goto(`${fileUrl()}?reel=1`);
  await page.waitForFunction(() => Boolean(window.__game));
  expect(await page.evaluate(() => window.taken)).toBeLessThan(REEL_BUILDS.length);
  assertClean(diag);
});

test('a lost graphics card leaves the faces empty, and they are drawn once it is back', async ({ page }) => {
  await page.addInitScript(() => {
    const { getContext } = HTMLCanvasElement.prototype;
    HTMLCanvasElement.prototype.getContext = function watched(kind, ...rest) {
      const context = getContext.call(this, kind, ...rest);
      if (kind === 'webgl2') window.card = { context, off: context.getExtension('WEBGL_lose_context') };
      return context;
    };
  });
  await page.goto(fileUrl());
  await page.evaluate(() => {
    document.querySelector('[data-ui=play]').click();
    window.card.off.loseContext();
  });
  await expect(page.locator(FACES)).toHaveCount(RACE_IDS.length);
  await page.evaluate(() => new Promise((resolve) => setTimeout(resolve, 1000)));
  expect(await filled(page)).toBe(0);
  await expect(page.locator('button[data-race=human]')).toContainText('Human');

  await page.evaluate(() => window.card.off.restoreContext());
  await expect.poll(() => page.evaluate(() => window.card.context.isContextLost())).toBe(false);
  await ui(page, 'back').click();
  await ui(page, 'play').click();
  await expect.poll(() => filled(page)).toBe(RACE_IDS.length);
  // None of them is an empty picture.
  expect(await page.locator(FACES).evaluateAll((all) => all.map((image) => {
    const ctx = Object.assign(document.createElement('canvas'), { width: 96, height: 96 }).getContext('2d');
    ctx.drawImage(image, 0, 0, 96, 96);
    return ctx.getImageData(0, 0, 96, 96).data.some((value) => value > 0);
  }))).toEqual(RACE_IDS.map(() => true));
});
