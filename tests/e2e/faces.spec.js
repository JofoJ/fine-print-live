// The faces on the screens, which are drawn after the screen is up.
import { test, expect as baseExpect } from 'playwright/test';
import { REEL_BUILDS } from '../../src/shell/reelBuilds.js';
import { RACE_IDS } from '../../src/game/races.js';
import { assertClean, attachDiagnostics, fileUrl, startGameServer } from './helpers.js';

const expect = baseExpect.configure({ timeout: 20_000 });
test.describe.configure({ timeout: 90_000 });
test.use({ viewport: { width: 1280, height: 720 } });

const ui = (page, name) => page.locator(`[data-ui="${name}"]`);
const FACES = '#screens .play img, #screens .races img, #screens .builds img, #screens .contestants img';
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

/**
 * `window.shaders` counts what the small renderer does. With `hold` its shaders are not ready until `window.held` is
 * put off, and the page's clock stands at `window.at`: nobody's patience runs out because the computer is busy.
 * `without` is a browser that cannot say when one is ready.
 */
function watchShaders({ hold = false, without = false } = {}) {
  const COMPLETION_STATUS_KHR = 0x91B1;
  const gl = WebGL2RenderingContext.prototype;
  const { linkProgram, getProgramParameter, getExtension, drawElements, drawArrays } = gl;
  const isPreview = ({ canvas }) => canvas.dataset?.ui === 'preview';
  const now = performance.now.bind(performance);
  const seen = { linked: 0, polled: 0, drawn: 0 };
  Object.assign(window, { shaders: seen, held: hold, at: now() });
  performance.now = () => (window.held ? window.at : now());
  gl.linkProgram = function link(program) {
    if (isPreview(this)) seen.linked += 1;
    return linkProgram.call(this, program);
  };
  gl.getProgramParameter = function parameter(program, name) {
    if (name !== COMPLETION_STATUS_KHR || !isPreview(this)) return getProgramParameter.call(this, program, name);
    seen.polled += 1;
    return window.held ? false : getProgramParameter.call(this, program, name);
  };
  gl.getExtension = function extension(name) {
    return without && name === 'KHR_parallel_shader_compile' ? null : getExtension.call(this, name);
  };
  for (const [name, draw] of Object.entries({ drawElements, drawArrays })) {
    gl[name] = function drawn(...args) { if (isPreview(this)) seen.drawn += 1; return draw.apply(this, args); };
  }
  window.press = (name) => document.querySelector(`[data-ui="${name}"]`).click();
  /** So many frames, and what was done in them. */
  window.frames = async (count) => {
    for (let i = 0; i < count; i += 1) await new Promise((resolve) => requestAnimationFrame(() => setTimeout(resolve)));
    return { ...seen, taken: window.taken };
  };
}
const sources = (page) => page.locator(FACES).evaluateAll((all) => all.map(({ src }) => src));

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

for (const [name, query, count, other, answer] of [
  ['New Contestant', '', RACE_IDS.length, 'button[data-race=gargoyle]', '[data-ui=race-card]'],
  ['the reel', '?reel=1', REEL_BUILDS.length, `button[data-build="${REEL_BUILDS[1].id}"]`, '[data-ui=rundown]'],
]) {
  test(`${name} does not wait for a shader, and the model and the faces come in once it is built`, async ({ page }) => {
    const diag = attachDiagnostics(page);
    await watch(page);
    await page.addInitScript(watchShaders, { hold: true });
    await page.goto(`${fileUrl()}${query}`);
    await expect(ui(page, query ? 'roll' : 'play')).toBeVisible();
    const early = await page.evaluate(async ([opens, button, words]) => {
      if (opens) window.press('play');
      const { linked } = window.shaders; // by the press itself
      await window.frames(20);
      const before = document.querySelector(words).textContent;
      document.querySelector(button).click();
      const answered = document.querySelector(words).textContent !== before;
      const { drawn, taken } = await window.frames(10);
      window.stood = window.places();
      window.held = false;
      return { linked, answered, drawn, taken };
    }, [query === '', other, answer]);
    expect(early).toEqual({ linked: 2, answered: true, drawn: 0, taken: 0 });
    await expect.poll(() => filled(page)).toBe(count);
    const late = await page.evaluate(() => ({ ...window.shaders, places: window.places(), stood: window.stood }));
    expect(late.drawn).toBeGreaterThan(0);
    expect(late.linked, 'and no other shader is needed').toBe(2);
    expect(late.places).toEqual(late.stood);
    assertClean(diag);
  });
}

const remember = (page) => page.addInitScript(() => {
  localStorage.setItem('fine-print-live.walk-on', JSON.stringify({ name: 'Pip', race: 'gargoyle', look: { body: 0, color: 0 } }));
});

test('the first screen does not wait for the face of the last walk-on, and nothing moves as it comes in', async ({ page }) => {
  const diag = attachDiagnostics(page);
  await watch(page);
  await remember(page);
  await page.addInitScript(watchShaders, { hold: true });
  await page.goto(fileUrl());
  await expect(ui(page, 'play-again')).toContainText('Go on as Pip');
  const early = await page.evaluate(async () => {
    const { drawn, taken } = await window.frames(20);
    window.stood = window.places();
    window.held = false;
    return { drawn, taken };
  });
  expect(early).toEqual({ drawn: 0, taken: 0 });
  await expect.poll(() => filled(page)).toBe(1);
  const { stood, places, empty } = await page.evaluate(() => ({ stood: window.stood, places: window.places(), empty: window.empty[0] }));
  expect(empty).toEqual({ faces: 0, places: stood });
  expect(places).toEqual(stood);
  assertClean(diag);
});

test('where no face can be drawn, the words of the first screen stay where they are', async ({ page }) => {
  const diag = attachDiagnostics(page);
  await watch(page);
  await remember(page);
  await page.addInitScript(() => {
    const { getContext } = HTMLCanvasElement.prototype;
    HTMLCanvasElement.prototype.getContext = function without(kind, ...rest) {
      return kind.includes('webgl') ? null : getContext.call(this, kind, ...rest);
    };
  });
  await page.goto(fileUrl());
  await expect(page.locator('#screens .play .face')).toHaveCount(1);
  await expect(page.locator(FACES)).toHaveCount(0);
  const [before, after] = await page.evaluate(() => [window.empty[0].places.filter((each) => !each.startsWith('IMG')), window.places()]);
  expect(after).toEqual(before);
  assertClean(diag);
});

test('the last walk-on goes on before the face is drawn, and it is not drawn over the floor', async ({ page }) => {
  const diag = attachDiagnostics(page);
  await watch(page);
  await remember(page);
  await page.addInitScript(watchShaders);
  // Pressed by the page itself as soon as it is there, before its first frame.
  await page.addInitScript(() => {
    new MutationObserver((_, watcher) => {
      const again = document.querySelector('[data-ui=play-again]');
      if (!again) return;
      watcher.disconnect();
      again.click();
    }).observe(document, { childList: true, subtree: true });
  });
  await page.goto(fileUrl());
  await page.waitForFunction(() => Boolean(window.__game));
  expect(await page.evaluate(() => window.frames(5))).toMatchObject({ linked: 0, drawn: 0, taken: 0 });
  assertClean(diag);
});

test('a browser that cannot say when a shader is ready is not kept waiting, and draws the same faces', async ({ page, context }) => {
  const diag = attachDiagnostics(page);
  await page.addInitScript(watchShaders, { without: true });
  await page.goto(`${fileUrl()}?reel=1`);
  await expect.poll(() => filled(page)).toBe(REEL_BUILDS.length);
  expect(await page.evaluate(() => window.shaders.polled)).toBe(0);
  const other = await context.newPage();
  await other.addInitScript(watchShaders);
  await other.goto(`${fileUrl()}?reel=1`);
  await expect.poll(() => filled(other)).toBe(REEL_BUILDS.length);
  expect(await other.evaluate(() => window.shaders.polled)).toBeGreaterThan(0);
  expect(await sources(other)).toEqual(await sources(page));
  assertClean(diag);
});

test('a driver that never says a shader is ready is waited for five seconds', async ({ page }) => {
  const diag = attachDiagnostics(page);
  await page.addInitScript(watchShaders, { hold: true });
  await page.goto(fileUrl());
  await expect(ui(page, 'play')).toBeVisible();
  expect(await page.evaluate(async () => {
    window.press('play');
    window.at += 4900;
    const { drawn } = await window.frames(10);
    window.at += 101;
    return drawn;
  })).toBe(0);
  await expect.poll(() => filled(page)).toBe(RACE_IDS.length);
  expect(await page.evaluate(() => [window.held, window.shaders.drawn > 0])).toEqual([true, true]);
  assertClean(diag);
});

test('a screen left while its shaders are built asks no more, and the next one draws everything', async ({ page }) => {
  const diag = attachDiagnostics(page);
  await watch(page);
  await page.addInitScript(watchShaders, { hold: true });
  await page.goto(fileUrl());
  await expect(ui(page, 'play')).toBeVisible();
  const [some, more] = await page.evaluate(async () => {
    window.press('play');
    await window.frames(3);
    window.press('back');
    while (document.querySelector('[data-ui=back]')) await window.frames(1);
    const counts = [await window.frames(3), await window.frames(20)];
    window.press('play');
    await window.frames(3);
    window.held = false;
    return counts;
  });
  expect(some).toMatchObject({ linked: 2, drawn: 0, taken: 0 });
  expect(some.polled).toBeGreaterThan(0);
  expect(more).toEqual(some);
  await expect.poll(() => filled(page)).toBe(RACE_IDS.length);
  expect(await page.evaluate(() => [window.shaders.linked, window.taken])).toEqual([2, RACE_IDS.length]);
  assertClean(diag);
});

test('the reel goes to the floor while its shaders are built, and nothing of it goes on', async ({ page }) => {
  const diag = attachDiagnostics(page);
  await watch(page);
  await page.addInitScript(watchShaders, { hold: true });
  await page.goto(`${fileUrl()}?reel=1`);
  await expect(ui(page, 'roll')).toBeVisible();
  const [some, more] = await page.evaluate(async () => {
    await window.frames(3);
    window.press('roll');
    window.held = false; // the floor has a clock too
    return [await window.frames(3), await window.frames(20)];
  });
  expect(some).toMatchObject({ drawn: 0, taken: 0 });
  expect(more).toEqual(some);
  await page.waitForFunction(() => Boolean(window.__game));
  assertClean(diag);
});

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

for (const hold of [false, true]) test(`a graphics card lost ${hold ? 'while its shaders are built' : 'on the way in'} leaves the faces empty, and they are drawn once it is back`, async ({ page }) => {
  await page.addInitScript(watchShaders, { hold });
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
