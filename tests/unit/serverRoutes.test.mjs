import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { once } from 'node:events';
import {
  chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, utimesSync,
  writeFileSync,
} from 'node:fs';
import { createServer, get } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { inspect } from 'node:util';
import { brotliDecompressSync } from 'node:zlib';

import { SESSION_TTL_MS, login, register } from '../../server/accounts.js';
import { STATUS_OF, createApp } from '../../server/app.js';
import { openDb } from '../../server/db.js';
import { split } from '../../server/page.js';
import { createThrottle } from '../../server/throttle.js';
import { contentMark } from '../../src/game/contentMark.js';
import { buildMark } from '../../src/net/buildMark.js';

const ROOT = join(import.meta.dirname, '..', '..');
const PASSWORD = 'correct horse';
const LOOK = {
  body: 1, skin: 5, hair: 2, hairColor: 3, hat: 4, top: 1, color: 2, legs: 6, extra: 3, accent: 7,
};
const CREDENTIALS_REQUIRED = { error: 'invalid', message: 'Username and password are required.' };
const BAD_TOKEN = { error: 'bad_token', message: 'Sign in again.' };
const NOT_FOUND = { error: 'not_found', message: 'No such route.' };
const RATE_LIMITED = { error: 'rate_limited', message: 'Too many attempts. Try again in a minute.' };

async function start(t, { pagePath = null, db = openDb() } = {}) {
  const clock = { now: 1_800_000_000_000 };
  const server = createServer(createApp({ db, pagePath, now: () => clock.now }));
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => { server.closeAllConnections(); server.close(); });
  const base = `http://127.0.0.1:${server.address().port}`;

  /** A string body is sent as it is, anything else as JSON. */
  async function call(method, path, { body, token, headers = {} } = {}) {
    const response = await fetch(base + path, {
      method,
      headers: { ...headers, ...(token && { authorization: `Bearer ${token}` }) },
      body: body === undefined || typeof body === 'string' ? body : JSON.stringify(body),
    });
    const text = await response.text();
    const type = response.headers.get('content-type');
    return {
      status: response.status,
      headers: response.headers,
      body: type?.startsWith('application/json') && text ? JSON.parse(text) : text,
    };
  }

  async function signUp(username = 'jake') {
    const result = await call('POST', '/api/register', { body: { username, password: PASSWORD } });
    assert.equal(result.status, 201, result.body.message);
    return result.body.token;
  }

  const signIn = (password, { username = 'jake', from } = {}) => call('POST', '/api/login', {
    body: { username, password },
    headers: from ? { 'x-forwarded-for': from } : {},
  });

  return { base, call, signUp, signIn, clock, db };
}

function tempFolder(t) {
  const folder = mkdtempSync(join(tmpdir(), 'fpl-routes-'));
  t.after(() => rmSync(folder, { recursive: true, force: true }));
  return folder;
}

function assertAnswer(result, status, body) {
  assert.equal(result.status, status);
  assert.deepEqual(result.body, body);
}

test('health answers', async (t) => {
  const { call } = await start(t);
  assertAnswer(await call('GET', '/api/health'), 200, { ok: true });
});

test('registering gives a token that lists no contestants', async (t) => {
  const { call } = await start(t);
  const made = await call('POST', '/api/register', { body: { username: 'jake', password: PASSWORD } });
  assert.equal(made.status, 201);
  assert.match(made.body.token, /^[0-9a-f]{64}$/);
  assert.equal(made.body.username, 'jake');
  assertAnswer(await call('GET', '/api/contestants', { token: made.body.token }),
    200, { username: 'jake', contestants: [] });
});

test('registering refuses a taken name, a bad one and a missing one', async (t) => {
  const { call, signUp } = await start(t);
  await signUp();
  const register_ = (body) => call('POST', '/api/register', { body });
  assertAnswer(await register_({ username: 'JAKE', password: PASSWORD }),
    409, { error: 'username_taken', message: 'That username is already taken.' });
  assertAnswer(await register_({ username: 'ab', password: PASSWORD }),
    400, { error: 'invalid', message: 'Username must be 3–20 letters, digits or underscores.' });
  assertAnswer(await register_({ username: 5 }), 400, CREDENTIALS_REQUIRED);
  assertAnswer(await register_({ username: 'other' }), 400, CREDENTIALS_REQUIRED);
});

test('signing in does not say which half was wrong', async (t) => {
  const { signUp, signIn, call } = await start(t);
  await signUp();
  const good = await signIn(PASSWORD);
  assert.equal(good.status, 200);
  assert.match(good.body.token, /^[0-9a-f]{64}$/);
  assert.equal(good.body.username, 'jake');
  const wrong = await signIn('wrong horse');
  const unknown = await signIn(PASSWORD, { username: 'nobody' });
  assertAnswer(wrong, 401, { error: 'bad_credentials', message: 'Wrong username or password.' });
  assertAnswer(unknown, 401, wrong.body);
  assertAnswer(await call('POST', '/api/login', { body: { username: 'jake', password: 5 } }),
    400, CREDENTIALS_REQUIRED);
});

test('five wrong sign-ins block that address for a minute', async (t) => {
  const { signUp, signIn, clock } = await start(t);
  await signUp();
  for (let i = 0; i < 5; i += 1) assert.equal((await signIn('wrong horse')).status, 401);
  assertAnswer(await signIn(PASSWORD), 429, RATE_LIMITED);
  assert.equal((await signIn(PASSWORD, { from: '203.0.113.9' })).status, 200);
  clock.now += 59_999;
  assert.equal((await signIn(PASSWORD)).status, 429);
  clock.now += 1;
  assert.equal((await signIn(PASSWORD)).status, 200);
});

test('the address is the first one forwarded', async (t) => {
  const { signUp, signIn } = await start(t);
  await signUp();
  for (let i = 0; i < 5; i += 1) await signIn('wrong horse', { from: '203.0.113.9, 10.0.0.1' });
  assert.equal((await signIn(PASSWORD, { from: '203.0.113.9, 10.0.0.2' })).status, 429);
  assert.equal((await signIn(PASSWORD)).status, 200);
});

test('an address made up for each guess does not buy more than 20 guesses at one account', async (t) => {
  const { signUp, signIn, clock } = await start(t);
  await signUp();
  for (let i = 0; i < 20; i += 1) {
    assert.equal((await signIn('wrong horse', { from: `203.0.113.${i}`, username: i % 2 ? 'jake' : 'JAKE' })).status, 401);
  }
  assertAnswer(await signIn(PASSWORD, { from: '203.0.113.99' }), 429, RATE_LIMITED);
  clock.now += 60_000;
  assert.equal((await signIn(PASSWORD, { from: '203.0.113.99' })).status, 200);
});

test('the server makes at most 30 accounts a minute', async (t) => {
  const { call, signUp, clock } = await start(t);
  for (let i = 0; i < 30; i += 1) await signUp(`player${i}`);
  const register = () => call('POST', '/api/register', { body: { username: 'late', password: PASSWORD } });
  assertAnswer(await register(), 429, RATE_LIMITED);
  clock.now += 60_000;
  assert.equal((await register()).status, 201);
});

test('a sign-in that works leaves the failures before it', async (t) => {
  const { signUp, signIn } = await start(t);
  await signUp();
  await signUp('other');
  for (let i = 0; i < 4; i += 1) assert.equal((await signIn('wrong horse')).status, 401);
  assert.equal((await signIn(PASSWORD, { username: 'other' })).status, 200);
  assert.equal((await signIn('wrong horse')).status, 401);
  assertAnswer(await signIn(PASSWORD, { username: 'other' }), 429, RATE_LIMITED);
});

test('sign-ins that work are never held against the address', async (t) => {
  const { signUp, signIn } = await start(t);
  await signUp();
  for (let i = 0; i < 10; i += 1) assert.equal((await signIn(PASSWORD)).status, 200);
});

test('wrong sign-ins sent at once are counted before any is checked', async (t) => {
  const { signUp, signIn } = await start(t);
  await signUp();
  const results = await Promise.all(Array.from({ length: 20 }, () => signIn('wrong horse')));
  const statuses = results.map(({ status }) => status);
  assert.ok(statuses.filter((status) => status === 401).length <= 5, String(statuses));
  assert.ok(statuses.every((status) => status === 401 || status === 429), String(statuses));
});

test('the throttle keeps no key whose failures have all aged out', () => {
  const throttle = createThrottle({ limit: 2, windowMs: 100 });
  for (let i = 0; i < 50; i += 1) throttle.fail(`address ${i}`, 0);
  throttle.fail('again', 0);
  throttle.fail('again', 60);
  assert.equal(throttle.size(), 51);
  assert.equal(throttle.blocked('someone else', 100), false);
  assert.equal(throttle.size(), 1);
  assert.equal(throttle.blocked('again', 100), false);
  throttle.fail('again', 100);
  assert.equal(throttle.blocked('again', 100), true);
  throttle.fail('later', 200);
  assert.equal(throttle.size(), 1);
  throttle.forgive('later', 200);
  assert.equal(throttle.size(), 0);
});

test('the throttle forgives one failure and keeps the others', () => {
  const throttle = createThrottle({ limit: 2, windowMs: 100 });
  throttle.fail('address', 0);
  throttle.fail('address', 10);
  throttle.fail('address', 10);
  throttle.forgive('address', 10);
  assert.equal(throttle.blocked('address', 20), true);
  throttle.forgive('address', 10);
  assert.equal(throttle.blocked('address', 20), false);
  assert.equal(throttle.size(), 1);
  throttle.forgive('address', 5);
  throttle.forgive('nobody', 0);
  assert.equal(throttle.size(), 1);
});

test('a key whose latest failure was forgiven still ages out on time', () => {
  const throttle = createThrottle({ windowMs: 100 });
  throttle.fail('first', 0);
  throttle.fail('second', 50);
  throttle.fail('first', 90);
  throttle.forgive('first', 90);
  throttle.blocked('second', 110);
  assert.equal(throttle.size(), 1);
});

test('an old key that failed again does not keep newer stale ones', () => {
  const throttle = createThrottle({ windowMs: 100 });
  throttle.fail('first', 0);
  throttle.fail('second', 10);
  throttle.fail('first', 90);
  throttle.blocked('first', 150);
  assert.equal(throttle.size(), 1);
});

test('contestants need a live token', async (t) => {
  const { call, signUp, clock } = await start(t);
  const token = await signUp();
  assertAnswer(await call('GET', '/api/contestants'), 401, BAD_TOKEN);
  assertAnswer(await call('GET', '/api/contestants', { token: 'nope' }), 401, BAD_TOKEN);
  assertAnswer(await call('POST', '/api/contestants', { body: {} }), 401, BAD_TOKEN);
  clock.now += SESSION_TTL_MS;
  assertAnswer(await call('GET', '/api/contestants', { token }), 401, BAD_TOKEN);
});

test('signing out ends the token, and needs none', async (t) => {
  const { call, signUp } = await start(t);
  const token = await signUp();
  assertAnswer(await call('POST', '/api/logout', { token }), 200, { ok: true });
  assertAnswer(await call('GET', '/api/contestants', { token }), 401, BAD_TOKEN);
  assertAnswer(await call('POST', '/api/logout'), 200, { ok: true });
  assertAnswer(await call('POST', '/api/logout', { token: 'nope' }), 200, { ok: true });
});

test('contestants are made, listed, limited and private', async (t) => {
  const { call, signUp } = await start(t);
  const token = await signUp();
  const add = (name) => call('POST', '/api/contestants', {
    token, body: { name, race: 'human', look: LOOK },
  });
  const first = await add('Ada');
  assert.equal(first.status, 201);
  assert.equal(first.body.contestant.name, 'Ada');
  assert.equal(first.body.contestant.race, 'human');
  assert.deepEqual(first.body.contestant.look, LOOK);
  assertAnswer(await call('GET', '/api/contestants', { token }),
    200, { username: 'jake', contestants: [first.body.contestant] });
  for (let i = 2; i <= 8; i += 1) assert.equal((await add(`Ada ${i}`)).status, 201);
  assertAnswer(await add('Ada 9'),
    409, { error: 'contestant_limit', message: 'That account already has 8 contestants.' });
  const other = await signUp('other');
  assertAnswer(await call('GET', '/api/contestants', { token: other }),
    200, { username: 'other', contestants: [] });
});

test('a bad body is refused and the server carries on', async (t) => {
  const { call, signUp } = await start(t);
  const token = await signUp();
  const cases = [
    ['not json', 400, { error: 'invalid', message: 'Request body must be valid JSON.' }],
    ['', 400, { error: 'invalid', message: 'Request body must be valid JSON.' }],
    ['[1]', 400, { error: 'invalid', message: 'Request body must be a JSON object.' }],
    ['null', 400, { error: 'invalid', message: 'Request body must be a JSON object.' }],
    ['x'.repeat(11_000), 413, { error: 'too_large', message: 'Request body is too large.' }],
    [JSON.stringify({ name: 'A', race: '__proto__', look: { body: 0, color: 0 } }),
      400, { error: 'invalid', message: 'Pick a race.' }],
  ];
  for (const [body, status, answer] of cases) {
    assertAnswer(await call('POST', '/api/contestants', { token, body }), status, answer);
    assert.equal((await call('GET', '/api/health')).status, 200);
  }
});

test('a body of exactly 10240 bytes is read', async (t) => {
  const { call } = await start(t);
  const body = JSON.stringify({ username: 'jake', password: PASSWORD }).padEnd(10_240, ' ');
  assert.equal((await call('POST', '/api/register', { body })).status, 201);
  assert.equal((await call('POST', '/api/login', { body: `${body} ` })).status, 413);
});

test('anything else is not a route', async (t) => {
  const { call } = await start(t);
  assertAnswer(await call('GET', '/nope'), 404, NOT_FOUND);
  assertAnswer(await call('DELETE', '/api/contestants'), 404, NOT_FOUND);
});

test('a page with no script in it is served as it is on disk, with or without a query', async (t) => {
  const pagePath = join(tempFolder(t), 'page.html');
  writeFileSync(pagePath, '<p>hi</p>');
  const { call } = await start(t, { pagePath });
  for (const path of ['/', '/fine-print-live.html', '/?guest=1']) {
    const page = await call('GET', path);
    assertAnswer(page, 200, '<p>hi</p>');
    assert.equal(page.headers.get('content-type'), 'text/html; charset=utf-8');
    assert.equal(page.headers.get('cache-control'), 'no-cache');
  }
  const head = await call('HEAD', '/');
  assert.equal(head.status, 200);
  assert.equal(head.headers.get('content-type'), 'text/html; charset=utf-8');
  writeFileSync(pagePath, '<p>new</p>');
  assertAnswer(await call('GET', '/'), 200, '<p>new</p>');
  rmSync(pagePath);
  assertAnswer(await call('GET', '/'), 404, NOT_FOUND);
});

test('a browser that has the page is told so, however its tag comes back, and any other gets it whole', async (t) => {
  const pagePath = join(tempFolder(t), 'page.html');
  writeFileSync(pagePath, '<p>one é</p>');
  const { call } = await start(t, { pagePath });
  const first = await call('GET', '/');
  const etag = first.headers.get('etag');
  assert.match(etag, /^W\/"[0-9a-f]{32}"$/);
  const strong = etag.slice(2);
  const ask = (tag, method = 'GET') => call(method, '/?sign=new', { headers: { 'if-none-match': tag } });

  // An edge may weaken a tag or make it strong, and a browser may send several.
  for (const tag of [etag, strong, `"other", ${etag}`, `W/"other",${strong} , "more"`, '*']) {
    for (const method of ['GET', 'HEAD']) {
      const kept = await ask(tag, method);
      assert.deepEqual([kept.status, kept.body], [304, ''], tag);
      assert.equal(kept.headers.get('etag'), etag);
      assert.equal(kept.headers.get('cache-control'), 'no-cache');
      assert.equal(kept.headers.get('content-security-policy'), "frame-ancestors 'none'");
      assert.equal(kept.headers.get('x-content-type-options'), 'nosniff');
    }
  }
  // An edge may strip it, too. Whatever is not this page's tag gets the page.
  for (const tag of ['', '"other"', 'W/""', strong.slice(1, -1), strong.slice(0, -2), 'garbage, "', etag.toUpperCase()]) {
    assertAnswer(await ask(tag), 200, first.body);
  }

  // A new build shows at once, to whoever has the old one, and without a restart.
  writeFileSync(pagePath, '<p>two</p>');
  const second = await ask(etag);
  assertAnswer(second, 200, '<p>two</p>');
  assert.notEqual(second.headers.get('etag'), etag);
  writeFileSync(pagePath, '<p>one é</p>');
  assert.equal((await ask(etag)).status, 304);
});

test('the page is read once for everybody, until there is a new one', async (t) => {
  const pagePath = join(tempFolder(t), 'page.html');
  const when = new Date(1_700_000_000_000);
  writeFileSync(pagePath, '<p>one</p>');
  utimesSync(pagePath, when, when);
  const { call } = await start(t, { pagePath });
  assertAnswer(await call('GET', '/'), 200, '<p>one</p>');
  // As long, and as old, as the page that was read: only a second reading could tell them apart.
  writeFileSync(pagePath, '<p>two</p>');
  utimesSync(pagePath, when, when);
  assertAnswer(await call('GET', '/'), 200, '<p>one</p>');
  utimesSync(pagePath, when, new Date());
  assertAnswer(await call('GET', '/'), 200, '<p>two</p>');
});

test('a page that could not be read is read again the next time', async (t) => {
  t.mock.method(console, 'error', () => {});
  const pagePath = join(tempFolder(t), 'page.html');
  mkdirSync(pagePath);
  const { call } = await start(t, { pagePath });
  for (let i = 0; i < 2; i += 1) assert.equal((await call('GET', '/')).status, 500);
  rmSync(pagePath, { recursive: true });
  assertAnswer(await call('GET', '/'), 404, NOT_FOUND);
  writeFileSync(pagePath, '<p>back</p>');
  assertAnswer(await call('GET', '/'), 200, '<p>back</p>');
});

const SCRIPT = 'game("é <script>");'.repeat(20);
const BUILT = `<head><title>T</title><style>p{}</style></head><body><p>é</p><script>${SCRIPT}</script>\n</body>`;

/** What is sent, as it is on the wire: `fetch` would undo the compression. */
const raw = (base, path, headers = {}) => new Promise((resolve, reject) => {
  get(base + path, { headers }, (response) => {
    const parts = [];
    response.on('data', (part) => parts.push(part)).on('error', reject)
      .on('end', () => resolve({ status: response.statusCode, headers: response.headers, body: Buffer.concat(parts) }));
  }).on('error', reject);
});

async function startBuilt(t, html = BUILT) {
  const pagePath = join(tempFolder(t), 'page.html');
  writeFileSync(pagePath, html);
  const { call, base } = await start(t, { pagePath });
  const page = await call('GET', '/');
  return { call, base, pagePath, page, path: /"(\/app\.[0-9a-f]{32}\.js)"/.exec(page.body)?.[1] };
}

test('the page\'s script has an address of its own, where it is kept for good', async (t) => {
  const { call, page, path } = await startBuilt(t);
  assert.ok(page.body.startsWith('<head><script defer src="/app.'));
  // Two pages of one build have to agree on which it is, though one has the script in it and the other has not.
  assert.ok(page.body.includes(` data-build="${buildMark(SCRIPT)}" `));
  assert.ok(page.body.endsWith('</script>\n  <title>T</title><style>p{}</style></head><body><p>é</p>\n</body>'));
  assert.ok(!page.body.includes('game('));
  assert.equal(page.headers.get('cache-control'), 'no-cache');
  const script = await call('GET', path);
  assertAnswer(script, 200, SCRIPT);
  assert.equal(script.headers.get('cache-control'), 'public, max-age=31536000, immutable');
  assert.equal(script.headers.get('content-type'), 'text/javascript; charset=utf-8');
  assert.equal(script.headers.get('x-content-type-options'), 'nosniff');
  for (const at of ['/app.js', '/app.0123456789abcdef0123456789abcdef.js', `${path}x`, `/x${path}`, path.toUpperCase()]) {
    const answer = await call('GET', at);
    assertAnswer(answer, 404, NOT_FOUND);
    assert.equal(answer.headers.get('cache-control'), 'no-store');
  }
  assertAnswer(await call('POST', path), 404, NOT_FOUND);
});

test('the whole page is there to fall back on, byte for byte, and has none of the loading in it', async (t) => {
  const { call, page } = await startBuilt(t);
  for (const at of ['/?whole=1', '/?join=K7PXM&whole=1', '/fine-print-live.html?whole=1']) {
    const whole = await call('GET', at);
    assertAnswer(whole, 200, BUILT);
    assert.equal(whole.headers.get('cache-control'), 'no-cache');
    assert.notEqual(whole.headers.get('etag'), page.headers.get('etag'));
  }
});

test('a page that is not built as expected is only sent whole', async (t) => {
  assert.notEqual(split(Buffer.from(BUILT)), null);
  const odd = [
    '', '<p>hi</p>',
    BUILT.replace('<title>', '<TITLE>'),
    BUILT.replace('<script>', '<script type="module">'),
    BUILT.replace('</script>', ''),
    BUILT.replace('</body>', '<script>more()</script></body>'),
    `<script>first()</script>${BUILT}`,
    '</script><title>T</title><script>',
  ];
  for (const html of odd) assert.equal(split(Buffer.from(html)), null, html);
  const { page } = await startBuilt(t, odd.at(-3));
  assertAnswer(page, 200, odd.at(-3));
});

test('page and script go out compressed to whoever takes that, and plain to anybody else', async (t) => {
  const { base, path } = await startBuilt(t);
  const plain = { '/': (await raw(base, '/')).body, [path]: Buffer.from(SCRIPT) };
  for (const at of Object.keys(plain)) {
    let answer;
    // Compressed as the page is read, and sent plain until then.
    do answer = await raw(base, at, { 'accept-encoding': 'br' }); while (!answer.headers['content-encoding']);
    for (const accept of ['br', 'gzip, br', 'gzip, deflate, br, zstd', 'BR;q=1.0', 'gzip;q=1, br;q=0.5']) {
      answer = await raw(base, at, { 'accept-encoding': accept });
      assert.equal(answer.headers['content-encoding'], 'br', accept);
      assert.deepEqual(brotliDecompressSync(answer.body), plain[at], accept);
      assert.equal(answer.headers.vary, 'accept-encoding');
    }
    for (const accept of ['', 'gzip', 'identity', '*', 'br;q=0', 'br; q=0.000', 'gzip, br;q=0.0', 'brotli', 'xbr']) {
      answer = await raw(base, at, { 'accept-encoding': accept });
      assert.equal(answer.headers['content-encoding'], undefined, accept);
      assert.deepEqual(answer.body, plain[at], accept);
      assert.equal(answer.headers.vary, 'accept-encoding');
    }
  }
  // The way out is as simple as it can be: the host's edge compresses it, as it always has.
  const whole = await raw(base, '/?whole=1', { 'accept-encoding': 'br' });
  assert.equal(whole.headers['content-encoding'], undefined);
  assert.deepEqual(whole.body, Buffer.from(BUILT));
});

test('after a new build the old script is gone, and the new page names the new one', async (t) => {
  const { call, pagePath, path } = await startBuilt(t);
  writeFileSync(pagePath, BUILT.replace('game', 'second'));
  assertAnswer(await call('GET', path), 404, NOT_FOUND);
  const next = /"(\/app\.[0-9a-f]{32}\.js)"/.exec((await call('GET', '/')).body)[1];
  assert.notEqual(next, path);
  assert.equal((await call('GET', next)).body, SCRIPT.replace('game', 'second'));
});

test('no answer but the page is kept, none is guessed at, and the page is not framed', async (t) => {
  const pagePath = join(tempFolder(t), 'page.html');
  writeFileSync(pagePath, '<p>hi</p>');
  const { call, signUp, db } = await start(t, { pagePath });
  const token = await signUp();
  const page = await call('GET', '/');
  assert.equal(page.headers.get('content-security-policy'), "frame-ancestors 'none'");

  t.mock.method(console, 'error', () => {});
  const answers = [
    page,
    await call('GET', '/api/health'),
    await call('GET', '/api/contestants', { token }),
    await call('GET', '/api/contestants'),
    await call('GET', '/api/nope'),
    await call('GET', '/nope'),
  ];
  db.exec('DROP TABLE contestants');
  answers.push(await call('GET', '/api/contestants', { token }));
  assert.deepEqual(answers.map(({ status }) => status), [200, 200, 200, 401, 404, 404, 500]);
  for (const { headers } of answers) assert.equal(headers.get('x-content-type-options'), 'nosniff');
  // The page is the same for everybody, and is asked for again each time. Nothing else is kept at all.
  assert.deepEqual(answers.map(({ headers }) => headers.get('cache-control')),
    ['no-cache', ...Array(answers.length - 1).fill('no-store')]);
});

test('Vercel serves the page itself, so it sends the page\'s headers too', () => {
  const { headers } = JSON.parse(readFileSync(join(ROOT, 'vercel.json'), 'utf8'));
  assert.deepEqual(headers, [{
    source: '/(.*)',
    headers: [
      { key: 'x-content-type-options', value: 'nosniff' },
      { key: 'content-security-policy', value: "frame-ancestors 'none'" },
    ],
  }]);
});

test('with no page there is nothing at the root', async (t) => {
  const { call } = await start(t);
  assertAnswer(await call('GET', '/'), 404, NOT_FOUND);
});

test('a failure inside is logged and not told to the client', async (t) => {
  const logged = t.mock.method(console, 'error', () => {});
  const { call, db } = await start(t);
  db.exec('DROP TABLE accounts');
  assertAnswer(await call('POST', '/api/login', { body: { username: 'jake', password: PASSWORD } }),
    500, { error: 'server_error', message: 'Something went wrong.' });
  assert.equal(logged.mock.callCount(), 1);
  assert.match(String(logged.mock.calls[0].arguments[0]), /accounts/);
});

test('the database waits for another program that is writing', () => {
  assert.equal(openDb().prepare('PRAGMA busy_timeout').get().timeout, 5000);
});

test('the program makes a private folder, drops old sign-ins and logs no secrets', async (t) => {
  const folder = join(tempFolder(t), 'data');
  const env = { ...process.env, PORT: '0', DB_PATH: join(folder, 'live.db') };

  async function run() {
    const child = spawn(process.execPath, ['server/index.js'], { cwd: ROOT, env });
    t.after(() => child.kill());
    let output = '';
    child.stdout.on('data', (chunk) => { output += chunk; });
    const until = async (pattern) => {
      while (!pattern.test(output)) await once(child.stdout, 'data');
      return output.match(pattern);
    };
    const [, port] = await until(/localhost:(\d+)\n/);
    const stop = async () => { child.kill(); await once(child, 'exit'); };
    return { base: `http://127.0.0.1:${port}`, until, stop, output: () => output };
  }

  const first = await run();
  assert.equal(statSync(folder).mode & 0o777, 0o700);
  const db = openDb(env.DB_PATH);
  t.after(() => db.close());
  await register(db, { username: 'jake', password: PASSWORD }, Date.now() - SESSION_TTL_MS - 1000);
  await login(db, { username: 'jake', password: PASSWORD }, Date.now());

  const response = await fetch(`${first.base}/api/contestants?password=secret`, {
    headers: { authorization: 'Bearer hush' },
  });
  assert.equal(response.status, 401);
  await first.until(/GET \/api\/contestants 401\n/);
  assert.doesNotMatch(first.output(), /secret|hush/);
  await first.stop();

  const second = await run();
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM sessions').get().n, 1);
  await second.stop();
});

test('the database is private even in a folder that is open to others', async (t) => {
  const folder = join(tempFolder(t), 'disk');
  mkdirSync(folder);
  chmodSync(folder, 0o755);
  const env = { ...process.env, PORT: '0', DB_PATH: join(folder, 'live.db') };
  // The usual umask, whatever the one these tests are run with.
  const child = spawn('/bin/sh', ['-c', 'umask 022; exec "$0" server/index.js', process.execPath], { cwd: ROOT, env });
  t.after(() => child.kill());
  await once(child.stdout, 'data');
  const files = readdirSync(folder);
  assert.ok(files.includes('live.db'));
  for (const file of files) assert.equal((statSync(join(folder, file)).mode & 0o777).toString(8), '600', file);
  child.kill();
  await once(child, 'exit');
});

function reset(args, { input = '', path }) {
  return spawnSync(process.execPath, ['server/reset-password.js', ...args], {
    cwd: ROOT, input, encoding: 'utf8', env: { ...process.env, DB_PATH: path },
  });
}

test('the reset script takes the new password from stdin and never prints it', async (t) => {
  const path = join(tempFolder(t), 'live.db');
  const db = openDb(path);
  t.after(() => db.close());
  await register(db, { username: 'jake', password: PASSWORD }, 0);

  const usage = reset([], { path });
  assert.equal(usage.status, 1);
  assert.match(usage.stderr, /Usage: node server\/reset-password\.js <username>/);

  const extra = reset(['jake', 'battery staple'], { path });
  assert.equal(extra.status, 1);
  assert.doesNotMatch(extra.stdout + extra.stderr, /battery/);

  const short = reset(['jake'], { input: 'short\n', path });
  assert.equal(short.status, 1);
  assert.match(short.stderr, /Password must be 8–72 characters\./);
  assert.doesNotMatch(short.stdout + short.stderr, /short\b/);

  const nobody = reset(['nobody'], { input: 'battery staple\n', path });
  assert.equal(nobody.status, 1);
  assert.match(nobody.stderr, /No account named nobody\./);
  assert.doesNotMatch(nobody.stdout + nobody.stderr, /battery/);

  const done = reset(['JAKE'], { input: 'battery staple\n', path });
  assert.equal(done.status, 0, done.stderr);
  assert.match(done.stdout, /Password changed for JAKE\./);
  assert.doesNotMatch(done.stdout + done.stderr, /battery/);
  assert.equal((await login(db, { username: 'jake', password: 'battery staple' }, 0)).ok, true);
});

test('the reset script makes no database where there is none', (t) => {
  const path = join(tempFolder(t), 'missing', 'live.db');
  const result = reset(['jake'], { input: 'battery staple\n', path });
  assert.equal(result.status, 1);
  assert.match(result.stderr, /No database at /);
  assert.equal(existsSync(path), false);
});

const WORLD_ROUTES = ['look', 'join', 'leave', 'enter', 'keep', 'save', 'end'].map((name) => `/api/worlds/${name}`);
const NO_WORLD = { error: 'no_world', message: 'No world has that code.' };
const TOO_LARGE = { error: 'too_large', message: 'Request body is too large.' };
const NOBODYS = 'ZZZZZZ';

/** Signed in with one contestant, with a `post` to /api/worlds and an `enter` as that account. */
async function player({ call, signUp }, username = 'jake') {
  const token = await signUp(username);
  const made = await call('POST', '/api/contestants', { token, body: { name: 'Mags', race: 'human', look: LOOK } });
  const post = (route, body, { from } = {}) => call('POST', `/api/worlds${route}`, {
    token, body, headers: from ? { 'x-forwarded-for': from } : {},
  });
  const enter = (code) => post('/enter', { code, mark: contentMark() });
  return { token, contestant: made.body.contestant.id, post, enter };
}

/** A player in a visit to a world of their own, and the body that saves it. */
async function visiting(server) {
  const who = await player(server);
  const { code } = (await who.post('', { contestant: who.contestant, seed: '7' })).body;
  const visit = (await who.enter(code)).body;
  const saveBody = (saves) => ({
    code, key: visit.key, save: { world: { ...visit.world, saves }, members: [] },
  });
  return { ...who, code, visit, saveBody };
}

/** `body` padded to exactly `size` bytes with a part of the save that nothing reads. */
function paddedTo(size, body) {
  const bare = JSON.stringify({ ...body, save: { ...body.save, pad: '' } });
  return JSON.stringify({ ...body, save: { ...body.save, pad: 'x'.repeat(size - bare.length) } });
}

test('every world route needs a live token, and asks before it reads', async (t) => {
  const { call } = await start(t);
  assertAnswer(await call('GET', '/api/worlds'), 401, BAD_TOKEN);
  for (const path of ['/api/worlds', ...WORLD_ROUTES]) {
    assertAnswer(await call('POST', path, { body: {} }), 401, BAD_TOKEN);
    assertAnswer(await call('POST', path, { body: 'x'.repeat(40_000), token: 'nope' }), 401, BAD_TOKEN);
  }
});

test('a whole visit goes through over HTTP, and shows no username but the owner\'s', async (t) => {
  const server = await start(t);
  const jake = await player(server);
  const ben = await player(server, 'ben_account');
  const list = (who) => server.call('GET', '/api/worlds', { token: who.token });
  assertAnswer(await list(jake), 200, { username: 'jake', worlds: [] });

  const made = await jake.post('', { contestant: jake.contestant, seed: '7' });
  assert.equal(made.status, 201);
  const { code } = made.body;
  const looked = await ben.post('/look', { code });
  assertAnswer(looked, 200, { code, floor: 1, finished: false, names: ['Mags'], member: false });
  assertAnswer(await ben.post('/join', { code, contestant: ben.contestant }), 200, { code });

  const entered = await jake.enter(code);
  assert.equal(entered.status, 200);
  const { key, world } = entered.body;
  const shut = await ben.enter(code);
  assert.equal(shut.status, 409);
  assert.equal(shut.body.error, 'in_use');
  assertAnswer(await jake.post('/enter', { code, mark: 'old' }), 409, { error: 'newer', message: 'Reload the page to go in.' });
  assertAnswer(await jake.post('/keep', { code, key }), 200, {});
  assertAnswer(await jake.post('/save', { code, key, save: { world: { ...world, saves: 1 }, members: [] } }), 200, {});
  assertAnswer(await jake.post('/end', { code, key, save: { world: { ...world, saves: 2 }, members: [] } }), 200, {});
  assert.equal((await jake.post('/keep', { code, key })).body.error, 'replaced');

  const bens = await list(ben);
  assert.equal(bens.body.worlds[0].code, code);
  assert.doesNotMatch(JSON.stringify([looked.body, entered.body, shut.body]), /jake|ben_account/);
  assert.doesNotMatch(JSON.stringify(bens.body.worlds), /jake|ben_account/);
  assertAnswer(await ben.post('/leave', { code }), 200, {});
  assertAnswer(await list(ben), 200, { username: 'ben_account', worlds: [] });
  assertAnswer(await ben.enter(code), 404, NO_WORLD);
});

test('every error a saved world can answer has its status', () => {
  // Without its comments, which speak of the shape of an answer too.
  const source = readFileSync(join(ROOT, 'server/worlds.js'), 'utf8').replace(/\/\/.*$/gm, '');
  const errors = [...source.matchAll(/\bfail\('(\w+)'/g)].map(([, error]) => error);
  // One built any other way would not be seen above.
  assert.equal(errors.length, source.match(/\bfail\(/g).length);
  assert.equal(source.match(/ok: false/g).length, 1);
  for (const error of errors) {
    assert.equal(STATUS_OF[error], { no_world: 404, invalid: 400 }[error] ?? 409, error);
  }
});

test('a save may be 64 KB and no more, and every other body 10 KB', async (t) => {
  const server = await start(t);
  const { post, saveBody } = await visiting(server);
  assertAnswer(await post('/save', paddedTo(40_000, saveBody(1))), 200, {});
  assertAnswer(await post('/save', paddedTo(64 * 1024, saveBody(2))), 200, {});
  assertAnswer(await post('/save', paddedTo(64 * 1024 + 1, saveBody(3))), 413, TOO_LARGE);
  assertAnswer(await post('/end', paddedTo(65 * 1024, saveBody(3))), 413, TOO_LARGE);
  assertAnswer(await post('/end', paddedTo(64 * 1024, saveBody(3))), 200, {});
  for (const route of ['', '/look', '/join', '/leave', '/enter', '/keep']) {
    assertAnswer(await post(route, 'x'.repeat(11_000)), 413, TOO_LARGE);
  }
});

test('the 21st wrong code in a minute is refused, and a right one is not counted', async (t) => {
  const server = await start(t);
  const { post, enter, code, contestant } = await visiting(server);
  const wrong = (i, from) => post(i % 2 ? '/join' : '/look', { code: NOBODYS, contestant }, { from });
  for (let i = 0; i < 19; i += 1) assertAnswer(await wrong(i), 404, NO_WORLD);
  // Right codes, whatever they are answered, and no_world from a route a stranger learns nothing by.
  for (let i = 0; i < 3; i += 1) {
    assert.equal((await post('/look', { code })).status, 200);
    assert.equal((await post('/join', { code, contestant })).status, 400);
    assert.equal((await enter(NOBODYS)).status, 404);
  }
  assertAnswer(await wrong(19), 404, NO_WORLD);
  assertAnswer(await wrong(20), 429, RATE_LIMITED);
  assertAnswer(await post('/look', { code }), 429, RATE_LIMITED);
  assertAnswer(await post('/join', { code, contestant }), 429, RATE_LIMITED);
  server.clock.now += 60_000;
  assert.equal((await post('/look', { code })).status, 200);
});

test('wrong codes are counted by account and by address, each on its own', async (t) => {
  const server = await start(t);
  const jake = await player(server);
  const ben = await player(server, 'ben_account');
  const third = await player(server, 'third');
  const guess = (who, from) => who.post('/look', { code: NOBODYS }, { from });

  // An address made up for each guess.
  for (let i = 0; i < 20; i += 1) assert.equal((await guess(jake, `203.0.113.${i}`)).status, 404);
  assertAnswer(await guess(jake, '203.0.113.99'), 429, RATE_LIMITED);
  assert.equal((await guess(ben, '203.0.113.99')).status, 404);

  // Another account for each guess.
  for (let i = 0; i < 20; i += 1) assert.equal((await guess(i % 2 ? ben : third, '198.51.100.1')).status, 404);
  assertAnswer(await guess(third, '198.51.100.1'), 429, RATE_LIMITED);
  assert.equal((await guess(third, '198.51.100.2')).status, 404);
});

test('a field that is missing or of the wrong type is refused, never a failure', async (t) => {
  const server = await start(t);
  const logged = t.mock.method(console, 'error', () => {});
  const { post, enter, code, contestant, saveBody } = await visiting(server);
  const odd = [undefined, null, 7, -1, 1.5, true, '', 'x'.repeat(9000), [], {}, ['a'], { length: 99 }];
  const answered = async (route, body) => {
    server.clock.now += 60_000; // So that no code is refused for the ones before it.
    const { status } = await post(route, body);
    assert.ok(status < 500, `${route} ${JSON.stringify(body).slice(0, 200)} gave ${status}`);
  };
  for (const value of odd) {
    await answered('', { contestant: value, seed: value });
    await answered('', { contestant, seed: value });
    for (const route of ['/look', '/join', '/leave', '/enter', '/keep', '/save', '/end']) {
      await answered(route, { code: value, contestant: value, key: value, save: value });
    }
    await answered('/join', { code, contestant: value });
    await answered('/enter', { code, mark: value });
    await answered('/keep', { code, key: value });
    // With the right key, to get as far as reading the save.
    for (const save of [value, { world: value, members: value }, { world: saveBody(1).save.world, members: [value] },
      { world: saveBody(1).save.world, members: [{ number: 1, sheet: value }] }]) {
      const { key } = (await enter(code)).body;
      await answered('/save', { code, key, save });
      await answered('/end', { code, key, save });
    }
  }
  assert.equal(logged.mock.callCount(), 0);
});

test('nothing written to the console holds a token or a key', async (t) => {
  const written = ['log', 'info', 'warn', 'error', 'debug'].map((name) => t.mock.method(console, name, () => {}));
  const server = await start(t);
  const { post, token, code, visit, saveBody } = await visiting(server);
  await post('/keep', { code, key: visit.key });
  await post('/save', saveBody(1));
  await post('/save', `${JSON.stringify(saveBody(2))}{`);
  server.db.exec('DROP TABLE world_members');
  assert.equal((await post('/end', saveBody(2))).status, 500);
  const output = written.flatMap((mock) => mock.mock.calls).map((each) => inspect(each.arguments, { depth: 9 })).join('\n');
  assert.match(output, /world_members/);
  assert.ok(!output.includes(token) && !output.includes(visit.key), output);
});
