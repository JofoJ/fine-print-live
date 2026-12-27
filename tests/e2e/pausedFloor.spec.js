// A paused game stands still, so its floor is hardly drawn. It must never stay asleep, nor cost play a frame.
import { expect, test } from 'playwright/test';
import { assertClean, fakePad, openFile } from './helpers.js';

test.use({ hasTouch: true });

const paused = (page) => page.evaluate(() => window.__game.telemetry().ui.paused);

/** On Floor 1, with every draw call counted, and `window.__deaf` to keep every event from the page. */
async function open(page) {
  await page.addInitScript(() => {
    window.__draws = 0;
    for (const name of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced']) {
      const real = WebGL2RenderingContext.prototype[name];
      WebGL2RenderingContext.prototype[name] = function draw(...args) {
        window.__draws += 1;
        return real.apply(this, args);
      };
    }
    for (const type of ['keydown', 'pointerdown', 'pointermove', 'click', 'input', 'resize', 'focus', 'visibilitychange']) {
      window.addEventListener(type, (event) => { if (window.__deaf) event.stopImmediatePropagation(); }, true);
    }
    /** What `turns` refreshes of the screen brought: frames, draw calls, ticks and seconds. */
    window.__over = (turns) => new Promise((resolve) => {
      const read = () => [window.__game.telemetry().perf.frames, window.__draws, window.__game.state().tick, performance.now() / 1000];
      const from = read();
      let left = turns;
      const next = () => {
        left -= 1;
        if (left > 0) requestAnimationFrame(next);
        else resolve(read().map((value, at) => value - from[at]));
      };
      requestAnimationFrame(next);
    });
    /** From now on `window.__inARow` is the most refreshes in a row that were drawn. At rest that is one. */
    window.__watch = () => {
      window.__inARow = 0;
      let [last, row] = [window.__game.telemetry().perf.frames, 0];
      const look = () => {
        const { frames } = window.__game.telemetry().perf;
        row = frames > last ? row + 1 : 0;
        last = frames;
        window.__inARow = Math.max(window.__inARow, row);
        requestAnimationFrame(look);
      };
      requestAnimationFrame(look);
    };
  });
  const diag = await openFile(page, { query: '?seed=still', map: '1' });
  await expect.poll(() => page.evaluate(() => window.__game.telemetry().perf.frames)).toBeGreaterThan(5);
  return diag;
}

async function rest(page) {
  await page.keyboard.press('Escape');
  expect(await paused(page)).toBe(true);
  await page.waitForTimeout(1300);
}

const over = (page, turns) => page.evaluate((count) => window.__over(count), turns);
/** Whether `change` has the floor drawn as in play. Watched from before it: on a busy computer the second of that may be over by the time we ask. */
async function wakes(page, what, change) {
  await page.evaluate(() => window.__watch());
  await change();
  await expect.poll(() => page.evaluate(() => window.__inARow), { message: what, timeout: 5000 }).toBeGreaterThanOrEqual(3);
}
const marks = (page) => page.locator('#guide .goal').first().evaluate((goal) => getComputedStyle(goal).animationPlayState);

test('a paused floor is hardly drawn, and play is back at the next refresh by key, click, touch or script', async ({ page }) => {
  test.slow(); // four pauses, each waited out
  const diag = await open(page);
  const [, inPlay] = await over(page, 30);
  const ways = {
    key: () => page.keyboard.press('Escape'),
    click: () => page.locator('[data-ui=resume]').click(),
    touch: () => page.locator('[data-ui=resume]').tap(),
    script: () => page.evaluate(() => { // no event at all
      window.__deaf = true;
      const button = document.querySelector('[data-ui=resume]');
      button.remove();
      button.click();
    }),
  };
  for (const [name, resume] of Object.entries(ways)) {
    await rest(page);
    const [frames, draws, ticks, seconds] = await over(page, 60);
    expect(frames, name).toBeLessThanOrEqual(seconds + 2); // one a second, on a machine that may be slow to refresh
    expect(draws, name).toBeLessThan(inPlay);
    expect(ticks, name).toBe(0);
    expect(await marks(page), name).toBe('paused');
    await resume();
    expect(await paused(page), name).toBe(false);
    expect(await marks(page), name).toBe('running');
    const [drawn, , played] = await over(page, 30);
    expect(drawn, `${name}: each refresh is drawn`).toBeGreaterThanOrEqual(29);
    expect(played, name).toBeGreaterThan(0);
  }
  assertClean(diag);
});

test('a paused picture is drawn at once when something happens, and within a second when nobody says so', async ({ page }) => {
  test.slow();
  const diag = await open(page);
  await rest(page);
  const again = async (what, change) => {
    await page.waitForTimeout(1300);
    await wakes(page, what, change);
    expect(await paused(page), what).toBe(true);
  };
  await again('size', () => page.setViewportSize({ width: 1000, height: 600 }));
  await again('mouse', () => page.mouse.move(200, 300));
  await again('tab', () => page.evaluate(() => { document.dispatchEvent(new Event('visibilitychange', { bubbles: true })); }));
  await again('toast', () => page.keyboard.press('KeyN'));
  await again('graphics card', () => page.evaluate(async () => {
    const lose = document.getElementById('game').getContext('webgl2').getExtension('WEBGL_lose_context');
    lose.loseContext();
    await new Promise((resolve) => { setTimeout(resolve, 300); });
    const back = new Promise((resolve) => { document.getElementById('game').addEventListener('webglcontextrestored', resolve, { once: true }); });
    lose.restoreContext();
    await back;
  }));
  await page.evaluate(() => { window.__deaf = true; });
  await page.waitForTimeout(1300);
  const before = await page.evaluate(() => window.__draws);
  await expect.poll(() => page.evaluate(() => window.__draws), { timeout: 5000 }).toBeGreaterThan(before);
  expect(diag.pageErrors).toEqual([]);
});

test('what Settings changes over a pause is behind the card at once: larger text, a key, the buttons of a pad', async ({ page }) => {
  test.slow();
  const pad = await fakePad(page);
  const diag = await open(page);
  const hud = () => page.evaluate(() => document.getElementById('hud').toDataURL());
  const again = async (what, change) => {
    await page.waitForTimeout(1300);
    const before = await hud();
    const [frames, , , seconds] = await over(page, 30);
    expect(frames, `${what}: at rest until then`).toBeLessThanOrEqual(seconds + 2);
    await wakes(page, what, change);
    const after = await hud();
    expect(after, what).not.toBe(before);
    await over(page, 30);
    expect(await hud(), `${what}: all of it, the first time`).toBe(after);
  };
  // Out of the page a button does its work, and no event of it is heard.
  const press = (name) => page.evaluate((ui) => {
    const button = document.querySelector(`[data-ui=${ui}]`);
    const next = button.nextSibling;
    const { parentNode } = button;
    button.remove();
    button.click();
    parentNode.insertBefore(button, next);
  }, name);
  await rest(page);
  await page.locator('#pause [data-ui=settings]').click();
  await again('large text', () => press('text-large'));
  await again('normal text', () => press('text-normal'));
  await page.locator('[data-bind=skill1-0]').click();
  await again('a key', () => page.keyboard.press('k'));
  await page.evaluate(() => { window.__deaf = true; });
  await again('a pad', () => pad.tap(10));
  expect(await paused(page)).toBe(true);
  assertClean(diag);
});

test('a view that fails in a pause stops nothing, and is drawn again when it can', async ({ page }) => {
  const diag = await open(page);
  await rest(page);
  await page.evaluate(() => {
    const { prototype } = CanvasRenderingContext2D;
    const real = prototype.fillRect;
    window.__mend = () => { prototype.fillRect = function count(...at) { window.__painted = true; return real.apply(this, at); }; };
    prototype.fillRect = () => { throw new Error('no paint'); };
  });
  await expect.poll(() => diag.pageErrors.length, { timeout: 5000 }).toBeGreaterThan(0);
  await page.evaluate(() => window.__mend());
  await expect.poll(() => page.evaluate(() => Boolean(window.__painted)), { timeout: 5000 }).toBe(true);
  await page.keyboard.press('Escape');
  expect((await over(page, 30))[2]).toBeGreaterThan(0);
  expect(diag.pageErrors.every((error) => error.includes('no paint'))).toBe(true);
});

test('the floor behind the results rests too, while its rules go on, and the stairs lead down at once', async ({ page }) => {
  const diag = await open(page);
  await page.evaluate(() => {
    const { act, telemetry } = window.__game;
    act('testClearEnemies');
    act('testOpenAllDoors');
    const { x, z } = telemetry().interactables.stairs;
    act('testPlaceHero', { x: x + 1.3, z });
    act('advance', { seconds: 0.1 });
    act('testPlaceHero', { x, z });
    act('advance', { seconds: 5 });
  });
  await expect(page.locator('[data-ui=results]')).toBeVisible();
  await page.waitForTimeout(1300);
  const [frames, , ticks, seconds] = await over(page, 60);
  expect(frames).toBeLessThanOrEqual(seconds + 2);
  expect(ticks).toBeGreaterThan(0);
  await page.keyboard.press('KeyE');
  await expect.poll(() => page.evaluate(() => window.__game.state().gameState)).toBe('playing');
  expect((await over(page, 30))[0]).toBeGreaterThanOrEqual(29);
  assertClean(diag);
});

for (const [width, height] of [[1280, 720], [800, 450], [375, 812]]) {
  test(`at ${width}x${height} every button of the pause card is in sight`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    const diag = await openFile(page, { query: '?seed=still', map: '1' });
    await page.keyboard.press('Escape');
    for (const name of ['resume', 'settings', 'leave']) await expect(page.locator(`#pause [data-ui="${name}"]`)).toBeInViewport({ ratio: 1 });
    assertClean(diag);
  });
}

test('in a window too low for the pause card, it scrolls to its last button', async ({ page }) => {
  await page.setViewportSize({ width: 800, height: 260 });
  const diag = await openFile(page, { query: '?seed=still', map: '1' });
  await page.keyboard.press('Escape');
  await page.mouse.move(400, 130);
  await page.mouse.wheel(0, 1000);
  await expect(page.locator('#pause [data-ui="leave"]')).toBeInViewport({ ratio: 1 });
  assertClean(diag);
});
