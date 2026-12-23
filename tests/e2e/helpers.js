import { createServer } from 'node:http';
import { mkdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { expect } from 'playwright/test';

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

/** The bot is off by default; ask for it with `ai: true`. */
function withAiQuery(query, ai) {
  if (!ai) return query;
  return `${query}${query.includes('?') ? '&' : '?'}ai=1`;
}

export async function openFile(page, { query = '', ai = false } = {}) {
  const diag = attachDiagnostics(page);
  await page.goto(`${fileUrl()}${withAiQuery(query, ai)}`, { waitUntil: 'load' });
  return diag;
}

/** `loadout` is what the address bar takes: skill ids with commas, empty for an empty slot. */
export async function openTestRoom(page, { seed = 'fixture', ai = false, loadout = null } = {}) {
  const diag = attachDiagnostics(page);
  const url = loadout === null ? fixtureUrl(seed) : `${fixtureUrl(seed)}&loadout=${loadout}`;
  await page.goto(withAiQuery(url, ai), { waitUntil: 'load' });
  return diag;
}

export async function openHttp(page) {
  const server = await startStaticServer();
  const diag = attachDiagnostics(page);
  diag.allowedOrigins.push(server.origin);
  await page.goto(server.url, { waitUntil: 'load' });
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

  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolve);
  });

  const { port } = server.address();
  const origin = `http://127.0.0.1:${port}`;
  return {
    origin,
    url: `${origin}/${path.basename(BUILT_FILE)}`,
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

/** What the HUD says, one string per line of text. */
export function visibleText(page) {
  return page.evaluate(() => window.__game.telemetry().hud.visibleText);
}

/** The skill bar, one entry per slot: { slot, id, key, name, cooldown, dim, hovered }. */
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
