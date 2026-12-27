// From the last press to the first picture of the floor. Shaders are counted and not timed: how long one takes
// is the machine's business, and one that is first asked for as it is drawn stops the page on any of them.

import { expect as baseExpect, test } from 'playwright/test';
import { assertClean, attachDiagnostics, fileUrl, openFile } from './helpers.js';

const expect = baseExpect.configure({ timeout: 30_000 });
test.describe.configure({ timeout: 90_000 });
test.use({ viewport: { width: 1280, height: 720 } });

/**
 * Before the page: counts the shaders the floor's canvas is asked for between frames (`early`), and writes down
 * those first asked for by the very frame that draws with them (`late`). `hold` has the browser say that none is
 * ready until `__held` is false, and `still` stops the page's clock until then, so that the floor's patience does
 * not run out on a slow machine. `without` hides the extension that says so. `fail` has asking between frames throw.
 */
function watchShaders({ hold = false, still = false, without = false, fail = false } = {}) {
  const COMPLETION_STATUS_KHR = 0x91B1;
  const gl = WebGL2RenderingContext.prototype;
  const { linkProgram, useProgram, shaderSource, attachShader, getProgramParameter, getExtension, drawElements, drawArrays } = gl;
  const texts = new WeakMap();
  const seen = { frames: 0, late: [], early: 0 };
  let drawing = false;
  let linked = new Set(); // by this frame
  let drew = false;
  window.__shaders = seen;
  window.__held = hold;
  if (still) {
    const now = performance.now.bind(performance);
    const at = now();
    performance.now = () => (window.__held ? at : now());
  }
  gl.shaderSource = function source(shader, text) { texts.set(shader, text); return shaderSource.call(this, shader, text); };
  gl.attachShader = function attach(program, shader) {
    texts.set(program, `${texts.get(program) ?? ''}${texts.get(shader)}`);
    return attachShader.call(this, program, shader);
  };
  gl.linkProgram = function link(program) {
    if (this.canvas.id === 'game') {
      if (drawing) linked.add(program);
      else {
        seen.early += 1;
        if (fail) throw new Error('no shader today');
      }
    }
    return linkProgram.call(this, program);
  };
  gl.useProgram = function use(program) {
    if (linked.delete(program)) {
      seen.late.push(texts.get(program).match(/#define (SHADER_NAME|USE_|DOUBLE|FLIP|NUM_)\w* ?\w*/g)?.join(' ').replaceAll('#define ', '') ?? '?');
    }
    return useProgram.call(this, program);
  };
  gl.getProgramParameter = function parameter(program, name) {
    if (name === COMPLETION_STATUS_KHR && window.__held && this.canvas.id === 'game') return false;
    return getProgramParameter.call(this, program, name);
  };
  gl.getExtension = function extension(name) {
    return without && name === 'KHR_parallel_shader_compile' ? null : getExtension.call(this, name);
  };
  for (const [name, draw] of Object.entries({ drawElements, drawArrays })) {
    gl[name] = function drawn(...args) { drew ||= this.canvas.id === 'game' && !this.isContextLost(); return draw.apply(this, args); };
  }
  const { requestAnimationFrame } = window;
  window.requestAnimationFrame = (callback) => requestAnimationFrame.call(window, (time) => {
    drawing = true;
    drew = false;
    linked = new Set();
    try { callback(time); } finally { drawing = false; }
    if (drew) seen.frames += 1;
  });
}

const shaders = (page) => page.evaluate(() => window.__shaders);
const framesDrawn = (page, count) => page.waitForFunction((many) => window.__shaders.frames >= many, count);
const note = (page) => page.locator('#screens .floor-note');

for (const [name, query] of [
  ['Orientation', { map: 'office' }], ['the Lido Deck', { map: '2' }], ['Lesser Haven', { map: '3' }],
  ['the Archive', { map: '4' }], ['Departures', { map: '5' }], ['the Gated Community', { map: '6' }],
  ['the Blocks', { map: '7' }], ['Backstage', { map: '8' }], ['the Eviction', { map: '9' }],
]) {
  test(`${name}, opened first, has every shader of its first pictures asked for before them`, async ({ page }) => {
    await page.addInitScript(watchShaders);
    const diag = await openFile(page, query);
    await framesDrawn(page, 5);
    const { early, late } = await shaders(page);
    expect(late).toEqual([]);
    expect(early).toBeGreaterThan(5);
    assertClean(diag);
  });
}

test('large text, fewer flashes and no shake need no other shader', async ({ page }) => {
  await page.addInitScript(watchShaders);
  await page.addInitScript(() => localStorage.setItem('fine-print-live.settings', JSON.stringify({ shake: 'off', flashes: 'reduced', text: 'large' })));
  const diag = await openFile(page, { map: '3' });
  await framesDrawn(page, 5);
  await expect(page.locator('html')).toHaveClass(/large-text/);
  expect((await shaders(page)).late).toEqual([]);
  assertClean(diag);
});

test('while the shaders are built there are words, and no time passes', async ({ page }) => {
  await page.addInitScript(watchShaders, { hold: true, still: true });
  const diag = attachDiagnostics(page);
  await page.goto(`${fileUrl()}?guest=1`);
  await expect(note(page)).toHaveText('Setting the floor. You agreed to wait.');
  await page.waitForFunction(() => window.__shaders.early > 5);
  await page.keyboard.press('KeyW'); // somebody who cannot wait
  await page.waitForTimeout(1000);
  expect(await page.evaluate(() => [window.__shaders.frames, window.__game.state().tick])).toEqual([0, 0]);
  await page.evaluate(() => { window.__held = false; });
  await framesDrawn(page, 2);
  await expect(note(page)).toBeHidden();
  assertClean(diag);
});

test('a browser that cannot say when a shader is ready is not kept waiting', async ({ page }) => {
  await page.addInitScript(watchShaders, { without: true });
  const diag = await openFile(page, { map: 'office' });
  await framesDrawn(page, 2);
  expect((await shaders(page)).early).toBe(0);
  assertClean(diag);
});

test('a browser that never says a shader is ready keeps nobody out', async ({ page }) => {
  await page.addInitScript(watchShaders, { hold: true });
  const diag = attachDiagnostics(page);
  await page.goto(`${fileUrl()}?guest=1`);
  await framesDrawn(page, 2);
  expect(await page.evaluate(() => window.__held)).toBe(true);
  await expect(note(page)).toBeHidden();
  assertClean(diag);
});

test('shaders that cannot be asked for ahead are asked for as they are drawn', async ({ page }) => {
  await page.addInitScript(watchShaders, { fail: true });
  const diag = await openFile(page, { map: 'office' });
  await framesDrawn(page, 2);
  await page.waitForFunction(() => window.__game.telemetry().render.shadersAhead === 0);
  await page.waitForTimeout(500); // and nobody goes on asking
  const { early, late } = await shaders(page);
  expect(early).toBe(2); // once for the floor, and once for what comes on in a fight
  expect(late.length).toBeGreaterThan(5);
  assertClean(diag);
});

test('a graphics card lost during the wait opens the floor, which is drawn once it is back', async ({ page }) => {
  await page.addInitScript(watchShaders, { hold: true, still: true });
  await page.goto(`${fileUrl()}?guest=1`);
  await page.waitForFunction(() => window.__shaders.early > 5);
  await page.evaluate(() => {
    window.__card = document.getElementById('game').getContext('webgl2').getExtension('WEBGL_lose_context');
    window.__card.loseContext();
  });
  await expect(note(page)).toBeHidden();
  expect((await shaders(page)).frames).toBe(0);
  await page.evaluate(() => { window.__held = false; window.__card.restoreContext(); });
  await framesDrawn(page, 2);
});
