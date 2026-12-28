import { createServer } from 'node:http';
import { mkdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { expect } from 'playwright/test';

import { createApp } from '../../server/app.js';
import { openDb } from '../../server/db.js';
import { attachPlay } from '../../server/play.js';
import { worldsForPlay } from '../../server/worlds.js';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
export const BUILT_FILE = path.join(ROOT, 'dist', 'fine-print-live.html');
export const ARTIFACTS = path.join(ROOT, 'artifacts');
export const SCREENSHOTS = path.join(ARTIFACTS, 'screenshots');

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
};

export function fileUrl() {
  return pathToFileURL(BUILT_FILE).href;
}

export function fixtureUrl(seed = 'fixture') {
  return `${fileUrl()}?fixture=test-room&seed=${encodeURIComponent(seed)}`;
}

/**
 * Attach console, page-error, request, and network diagnostics to a page.
 * Call before navigating.
 */
export function attachDiagnostics(page) {
  const diag = {
    consoleErrors: [],
    consoleWarnings: [],
    pageErrors: [],
    requests: [],
    externalRequests: [],
    failedRequests: [],
    allowedOrigins: [],
  };

  page.on('console', (message) => {
    const text = `${message.type()}: ${message.text()}`;
    if (message.type() === 'error') diag.consoleErrors.push(text);
    else if (message.type() === 'warning') diag.consoleWarnings.push(text);
  });

  page.on('pageerror', (error) => {
    diag.pageErrors.push(error.stack || error.message || String(error));
  });

  page.on('request', (request) => {
    const url = request.url();
    diag.requests.push(url);
    if (!/^https?:/i.test(url)) return;
    const allowed = diag.allowedOrigins.some((origin) => url.startsWith(origin));
    if (!allowed) diag.externalRequests.push(url);
  });

  page.on('requestfailed', (request) => {
    const failure = request.failure();
    diag.failedRequests.push(`${request.url()} — ${failure ? failure.errorText : 'unknown failure'}`);
  });

  return diag;
}

export function assertClean(diag) {
  expect(diag.pageErrors, 'page errors').toEqual([]);
  expect(diag.consoleErrors, 'console errors').toEqual([]);
  expect(diag.failedRequests, 'failed requests').toEqual([]);
  expect(diag.externalRequests, 'external requests').toEqual([]);
}

function withParam(url, param) {
  return `${url}${url.includes('?') ? '&' : '?'}${param}`;
}

/** As `assertClean`, for a test that has a request refused: Chromium logs that as a console error. */
export function assertCleanBut(diag, status) {
  const refusal = `status of ${status}`;
  expect(diag.consoleErrors.some((text) => text.includes(refusal)), `a ${status} was provoked`).toBe(true);
  assertClean({ ...diag, consoleErrors: diag.consoleErrors.filter((text) => !text.includes(refusal)) });
}

/** The bot is off by default; ask for it with `ai: true`. */
function withAiQuery(url, ai) {
  return ai ? withParam(url, 'ai=1') : url;
}

/** The floor is not open as the page loads: its shaders come first, behind a line of words. */
const floorOpened = (page) => page.waitForFunction(() => Boolean(window.__game) && document.getElementById('screens').hidden);

/**
 * Straight onto the floor as a guest: a file has no server to sign in to. `map` is
 * 'generated', which has the plain rooms and monsters most tests are about, or 'office'.
 */
export async function openFile(page, { query = '', ai = false, map = 'generated' } = {}) {
  const diag = attachDiagnostics(page);
  await page.goto(withAiQuery(withParam(withParam(`${fileUrl()}${query}`, 'guest=1'), `floor=${map}`), ai), { waitUntil: 'load' });
  await floorOpened(page);
  return diag;
}

/**
 * `loadout` is what the address bar takes: skill ids with commas, empty for an empty slot.
 * `query` is the rest of the address, as `&name=value`.
 */
export async function openTestRoom(page, { seed = 'fixture', ai = false, loadout = null, query = '' } = {}) {
  const diag = attachDiagnostics(page);
  const url = loadout === null ? fixtureUrl(seed) : `${fixtureUrl(seed)}&loadout=${loadout}`;
  await page.goto(withAiQuery(`${url}${query}`, ai), { waitUntil: 'load' });
  await floorOpened(page);
  return diag;
}

export async function openHttp(page) {
  const server = await startStaticServer();
  const diag = attachDiagnostics(page);
  diag.allowedOrigins.push(server.origin);
  await page.goto(withParam(server.url, 'guest=1'), { waitUntil: 'load' });
  await floorOpened(page);
  return { diag, server };
}

/**
 * Minimal static file server for the build output folder. Used by tests that
 * need a real HTTP origin (audio, fetch, or relative-path behavior).
 */
export async function startStaticServer() {
  const server = createServer(async (request, response) => {
    try {
      const url = new URL(request.url, 'http://127.0.0.1');
      let relative = decodeURIComponent(url.pathname);
      if (relative === '/') relative = `/${path.basename(BUILT_FILE)}`;
      const root = path.dirname(BUILT_FILE);
      const filePath = path.resolve(root, `.${relative}`);
      if (filePath !== root && !filePath.startsWith(`${root}${path.sep}`)) {
        response.writeHead(403, { 'content-type': 'text/plain; charset=utf-8' });
        response.end('forbidden');
        return;
      }
      const data = await readFile(filePath);
      response.writeHead(200, {
        'content-type': MIME[path.extname(filePath)] || 'application/octet-stream',
        'cache-control': 'no-store',
      });
      response.end(data);
    } catch {
      response.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' });
      response.end('not found');
    }
  });

  const { origin, close } = await listen(server);
  return { origin, url: `${origin}/${path.basename(BUILT_FILE)}`, close };
}

/**
 * The real server on a free port, with a database that lives as long as it does. `db` is that database, and `play` the relay.
 * `edge` sees each request first, as the host does, and gives true for one that it has dealt with itself.
 */
export async function startGameServer({ pagePath = BUILT_FILE, edge = () => false } = {}) {
  const db = openDb();
  const app = createApp({ db, pagePath, hasTable: (code) => play.rooms.hasTable(code) });
  const server = createServer((request, response) => edge(request, response) || app(request, response));
  const play = attachPlay(server, { worlds: worldsForPlay({ db }) });
  const listening = await listen(server);
  return { db, play, http: server, ...listening, close: () => { play.close(); return listening.close(); } };
}

async function listen(server) {
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolve);
  });
  return {
    origin: `http://127.0.0.1:${server.address().port}`,
    close: () => new Promise((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
    }),
  };
}

export async function captureScreenshot(page, name) {
  await mkdir(SCREENSHOTS, { recursive: true });
  const file = path.join(SCREENSHOTS, name);
  const buffer = await page.screenshot({ path: file });
  return { buffer, file };
}

export async function saveScreenshot(page, name) {
  const { file } = await captureScreenshot(page, name);
  return file;
}

/** Make a change on a page some ticks from now, as `testAtTick` has it. */
export const soon = (page, change) => page.evaluate((given) => {
  const { act, state } = window.__game;
  const done = act('testAtTick', { tick: state().tick + 5, ...given });
  if (!done.ok) throw new Error(done.error);
}, change);

/**
 * Make changes on every page of one game, each 40 ticks after the last, and wait until all are made. A page
 * that is asked too late refuses, and a change that only some pages make takes their games apart. So how far
 * the ticks go on while the pages are asked something says how far ahead to ask, and only what all of them
 * refused is asked again.
 */
export async function soonTogether(pages, ...changes) {
  const latest = async () => Math.max(...await Promise.all(pages.map((page) => page.evaluate(() => window.__game.state().tick))));
  let refused = [];
  for (let tries = 0; tries < 3; tries += 1) {
    const before = await latest();
    const now = await latest();
    const from = now + 90 + 3 * (now - before);
    const timed = changes.map((change, i) => ({ tick: from + i * 40, ...change }));
    // A page takes them all or none: where it is not too late for the first it is not for the rest.
    const answers = await Promise.all(pages.map((page) => page.evaluate((all) => {
      for (const change of all) {
        const done = window.__game.act('testAtTick', change);
        if (!done.ok) return done.error;
      }
      return null;
    }, timed)));
    refused = answers.filter((error) => error !== null);
    if (refused.length === 0) {
      const last = timed.at(-1).tick;
      await Promise.all(pages.map((page) => page.waitForFunction((tick) => window.__game.state().tick > tick, last, { timeout: 90_000 })));
      return;
    }
    if (refused.length < pages.length) break;
  }
  throw new Error(`A change was refused by ${refused.length} of ${pages.length} pages: ${refused.join('; ')}`);
}

/** What the HUD says, one string per line of text. */
export function visibleText(page) {
  return page.evaluate(() => window.__game.telemetry().hud.visibleText);
}

/** The skill bar, one entry per slot: { slot, id, key, name, level, cooldown, dim, hovered, flash }. */
export function skillBar(page) {
  return page.evaluate(() => window.__game.telemetry().hud.skills);
}

/** Where a point on the floor is drawn, in page pixels. */
export function floorToPage(page, x, z) {
  return page.evaluate((point) => {
    const { result } = window.__game.act('testProjectPoint', point);
    return { x: result.x * window.innerWidth, y: (1 - result.y) * window.innerHeight };
  }, { x, z });
}

export async function canvasInfo(page) {
  return page.evaluate(() => {
    const canvas = document.getElementById('game');
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    const context = canvas.getContext('webgl2');
    return {
      innerWidth: window.innerWidth,
      innerHeight: window.innerHeight,
      rect: { x: rect.x, y: rect.y, width: rect.width, height: rect.height },
      backingSize: { width: canvas.width, height: canvas.height },
      clientSize: { width: canvas.clientWidth, height: canvas.clientHeight },
      dpr: window.devicePixelRatio,
      hasWebGL2: Boolean(context),
    };
  });
}

/** A pad that is not there: `tap(n)` presses a button of it, and `tilt` moves its sticks. */
export async function fakePad(page, id = 'Xbox Wireless Controller (STANDARD GAMEPAD)') {
  await page.addInitScript((name) => {
    const pad = { id: name, mapping: 'standard', connected: true, axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) };
    window.__pad = pad;
    navigator.getGamepads = () => [pad];
  }, id);
  const frames = (count = 4) => page.evaluate((left) => new Promise((done) => {
    const next = () => { if (left > 0) { left -= 1; requestAnimationFrame(next); } else done(); };
    next();
  }), count);
  const hold = (button, pressed) => page.evaluate(([i, on]) => { window.__pad.buttons[i].pressed = on; }, [button, pressed]);
  const tilt = async (...axes) => { await page.evaluate((to) => { window.__pad.axes = to; }, axes); await frames(); };
  const tap = async (button) => { await hold(button, true); await frames(); await hold(button, false); await frames(); };
  return { tap, tilt, hold, frames };
}

/**
 * Runs in the page before the game, as an init script: notes in `__built` each shader program the game
 * has built in the middle of a frame, which stops it, with `__now`, which says what is on. Those that
 * src/render/shaderShelf.js has built ahead are between frames.
 */
export function watchShaders() {
  window.__built = [];
  window.__now = 'the floor';
  let inFrame = false;
  const ask = window.requestAnimationFrame.bind(window);
  window.requestAnimationFrame = (draw) => ask((now) => {
    inFrame = true;
    try { draw(now); } finally { inFrame = false; }
  });
  const gl = WebGL2RenderingContext.prototype;
  const { attachShader, linkProgram, shaderSource } = gl;
  const sources = new WeakMap(); // of a shader, and of a program both of its own
  gl.shaderSource = function (shader, text) { sources.set(shader, text); return shaderSource.call(this, shader, text); };
  gl.attachShader = function (program, shader) {
    sources.set(program, `${sources.get(program) ?? ''}\n${sources.get(shader)}`);
    return attachShader.call(this, program, shader);
  };
  gl.linkProgram = function (program) {
    const text = sources.get(program);
    const word = (name) => new RegExp(`#define ${name} (\\w+)`).exec(text)?.[1] ?? '';
    const flags = ['USE_MAP', 'USE_BUMPMAP', 'USE_EMISSIVEMAP', 'USE_COLOR_ALPHA', 'USE_COLOR', 'USE_INSTANCING', 'USE_INSTANCING_COLOR', 'FLAT_SHADED', 'DOUBLE_SIDED', 'FLIP_SIDED', 'USE_ALPHATEST', 'OPAQUE', 'HAS_NORMAL']
      .filter((flag) => new RegExp(`#define ${flag}\\b`).test(text));
    if (/#if 4 > 0\s+(varying|in) vec3 vClipPosition/.test(text)) flags.push('CLIPPED');
    if (inFrame && this.canvas.id === 'game') window.__built.push(`${window.__now}: ${word('SHADER_TYPE')} ${word('SHADER_NAME')} ${flags.join(' ')}`);
    return linkProgram.call(this, program);
  };
}

/** Wait until all the shaders that are built ahead have been, and note only what comes after them. */
export async function shadersReady(page) {
  await page.waitForFunction(() => window.__game?.telemetry().render.shadersAhead === 0, null, { timeout: 60_000 });
  await page.evaluate(() => { window.__built = []; });
}

/** What stands Backstage: the marks, the desk and the clock by `station`, and the doors by who pays. */
export const backstageThings = (page) => page.evaluate(() => {
  const { interactables: { stations }, world: { dungeon: { doors } } } = window.__game.telemetry();
  const { contracts } = window.__game.state().season;
  return {
    stations, doors: doors.filter(({ way }) => way === 'out').map(({ x, z, contract }) => ({ x, z, sponsor: contracts[contract].reward.sponsor })),
  };
});

/** Stand before one of the things Backstage: a class's mark, 'file', 'clock' or a sponsor's door. */
export async function standAt(page, what) {
  const { stations, doors } = await backstageThings(page);
  const door = doors.find(({ sponsor }) => sponsor === what);
  const thing = door ?? stations.find(({ station, cls }) => (cls ?? station) === what);
  const [dx, dz] = ['file', 'clock'].includes(what) ? [1.1, 0] : [0, 1.2];
  await page.evaluate((at) => window.__game.act('testPlaceHero', at), { x: thing.x + dx, z: thing.z + dz });
}

/** From Backstage to the first room, as this class and with this sponsor. */
export async function goOn(page, { cls = 'bouncer', sponsor = 'duchess' } = {}) {
  await page.waitForFunction(() => window.__game?.state().season?.kind === 'backstage' && document.getElementById('ui'));
  if (await page.evaluate(() => window.__game.state().contestants[0].cls) !== cls) {
    await standAt(page, cls);
    await page.keyboard.press('KeyE');
    await page.waitForFunction((now) => window.__game.state().contestants[0].cls === now, cls);
  }
  await standAt(page, sponsor);
  await page.keyboard.press('KeyE');
  await page.waitForFunction(() => window.__game.state().season.stop === 1);
}

/**
 * Walk to within `reach` of a point as a player would: `steer(x, y)` leans to the right by `x` and up the screen by `y`, each
 * from -1 to 1, and is called with two noughts to stop.
 */
export async function walkTo(page, { x, z }, steer, reach = 1.3) {
  for (let i = 0; i < 200; i += 1) {
    const body = await page.evaluate(() => { const { x: bx, z: bz } = window.__game.state().contestants[0]; return { bx, bz }; });
    const [dx, dz] = [x - body.bx, z - body.bz];
    const gap = Math.hypot(dx, dz);
    if (gap <= reach) {
      await steer(0, 0);
      return;
    }
    await steer((dx - dz) / gap / Math.SQRT2, -(dx + dz) / gap / Math.SQRT2);
    await page.waitForTimeout(40);
  }
  await steer(0, 0);
  throw new Error(`never got to ${x}, ${z}`);
}

/** Steers with W, A, S and D. */
export function keySteering(page) {
  const down = new Set();
  return async (x, y) => {
    const wanted = new Set([x > 0.38 && 'KeyD', x < -0.38 && 'KeyA', y > 0.38 && 'KeyW', y < -0.38 && 'KeyS'].filter(Boolean));
    for (const code of [...down]) if (!wanted.has(code)) { await page.keyboard.up(code); down.delete(code); }
    for (const code of wanted) if (!down.has(code)) { await page.keyboard.down(code); down.add(code); }
  };
}
