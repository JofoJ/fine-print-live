import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { inspect } from 'node:util';

import { accountForToken, register } from '../../server/accounts.js';
import { MAX_SAVE_BYTES } from '../../server/app.js';
import { openDb } from '../../server/db.js';
import { createRooms } from '../../server/rooms.js';
import { addContestant } from '../../server/roster.js';
import {
  createWorld, endVisit, enterWorld, joinWorld, leaveWorld, saveVisit, worldsForPlay,
} from '../../server/worlds.js';
import { contentMark } from '../../src/game/contentMark.js';
import { BEN, start } from './playHelpers.mjs';

const NOT_YOURS = { t: 'refused', error: 'no_game', message: 'No world of yours has that code.' };

/** An account with one contestant. `username` is never the contestant's name. */
async function person(db, name, now = Date.now()) {
  const { value } = await register(db, { username: `${name}_account`, password: 'correct horse' }, now);
  const { id } = accountForToken(db, value.token, now);
  const contestant = addContestant(db, id, { name, race: 'human', look: { body: 0, color: 0 } }, now).value.id;
  return { id, token: value.token, contestant };
}

/** A world that Ben made and Ana and Dov have joined, so that their numbers are not the order they sit down in. */
async function members(db) {
  const [ana, ben, dov] = [await person(db, 'Ana'), await person(db, 'Ben'), await person(db, 'Dov')];
  const { code } = createWorld(db, ben.id, { contestant: ben.contestant, seed: '7' }, Date.now()).value;
  for (const { id, contestant } of [ana, dov]) assert.equal(joinWorld(db, id, { code, contestant }, Date.now()).ok, true);
  return { ana, ben, dov, code };
}

const hello = ({ token }, code, more = {}) => ({ t: 'table', code, token, build: 'b1', mark: contentMark(), ...more });

/** Worlds that let in any account, a sign-in being its own number. `more` goes into the save, or throws. */
const worldsWith = (more = () => ({})) => ({
  seat: (token) => ({ accountId: token, me: BEN }),
  enter: (code) => ({ code, key: 'k', world: { seed: '7', ...more() }, members: [] }),
});

/** The relay over a real database. `entered` has the accounts of each visit that was asked for. */
async function relay(t, options = {}) {
  const db = openDb();
  const people = await members(db);
  const real = worldsForPlay({ db });
  const entered = [];
  const worlds = { ...real, enter: (code, ids) => { entered.push(ids); return real.enter(code, ids); } };
  const server = await start(t, { worlds, ...options });
  const { page, play: { rooms } } = server;

  /** What one page is told when it is turned away. */
  async function refusal(message) {
    const each = await page();
    each.send(message);
    return each.until('refused');
  }

  async function sit(who, more) {
    const each = await page();
    each.send(hello(who, people.code, more));
    return { ...each, seated: await each.until('seated') };
  }

  async function both() {
    const a = await sit(people.ana);
    const b = await sit(people.ben);
    await a.until('lobby'); // Ana alone, and then the two of them.
    await Promise.all([a.until('lobby'), b.until('lobby')]);
    return { a, b };
  }

  async function playing() {
    const { a, b } = await both();
    for (const each of [a, b]) each.send({ t: 'ready', on: true });
    return { a, b, starts: await Promise.all([a.until('start'), b.until('start')]) };
  }

  return { ...server, ...people, db, rooms, entered, refusal, sit, both, playing };
}

test('two members meet at the table and start from one save', async (t) => {
  const { db, ana, ben, code, rooms, playing } = await relay(t);
  const visit = enterWorld(db, ben.id, { code, mark: contentMark() }, Date.now()).value;
  const save = { world: { ...visit.world, saves: 1, rooms: ['Suggestions'] }, members: [] };
  assert.equal(endVisit(db, ben.id, { code, key: visit.key, save }, Date.now()).ok, true);

  const { starts: [a, b] } = await playing();
  assert.deepEqual(a.world, b.world);
  assert.deepEqual([a.seat, b.seat], [0, 1]);
  assert.deepEqual([a.seed, b.seed], ['7', '7']);
  assert.deepEqual(Object.keys(a.world).sort(), ['code', 'key', 'members', 'world']);
  assert.equal(a.world.code, code);
  assert.deepEqual(a.world.world.rooms, ['Suggestions']);
  assert.deepEqual(a.world.members.map(({ name, number }) => [name, number]), [['Ana', 2], ['Ben', 1]]); // by seat
  assert.deepEqual(a.players.map((each) => [each.name, Object.keys(each)]), [
    ['Ana', ['name', 'race', 'look']], ['Ben', ['name', 'race', 'look']],
  ]);
  for (const [i, { id }] of [ana, ben].entries()) {
    const next = { ...save, world: { ...save.world, saves: 2 + i } };
    assert.equal(saveVisit(db, id, { code, key: a.world.key, save: next }, Date.now()).ok, true);
  }
  assert.equal(rooms.size(), 1);
});

test('a code is read however it is typed', async (t) => {
  const { ana, ben, code, page } = await relay(t);
  const typed = ` ${code.slice(0, 3)}-${code.slice(3)} `.toLowerCase();
  const [a, b] = [await page(), await page()];
  a.send(hello(ana, typed));
  assert.equal((await a.until('seated')).code, code);
  b.send(hello(ben, code));
  assert.equal((await b.until('seated')).seat, 1);
});

test('a bad sign-in, a wrong code and one who is no member are refused alike', async (t) => {
  const { db, ana, code, rooms, refusal, sit } = await relay(t);
  const eve = await person(db, 'Eve');
  const asked = [
    hello({ token: 'nope' }, code), hello({}, code), hello(ana, 'AAAAAA'), hello(ana, 'AAAAA'), hello(eve, code),
    // Nor does a stranger hear that their page is an old one, or another version than the one at the table.
    hello(eve, code, { mark: 'old' }), hello(eve, code, { build: 'b2' }), hello(eve, code, { build: null }),
  ];
  for (const message of asked) assert.deepEqual(await refusal(message), NOT_YOURS);
  assert.equal(rooms.size(), 0);
  await sit(ana);
  for (const message of asked) assert.deepEqual(await refusal(message), NOT_YOURS);
});

test('the same account twice is refused, and so is a third', async (t) => {
  const { ana, dov, code, refusal, sit, both } = await relay(t);
  const first = await sit(ana);
  const refused = await refusal(hello(ana, code));
  assert.equal(refused.error, 'taken');
  assert.equal(refused.message, 'You are at that table already. Close the other page, or wait a minute.');
  first.send({ t: 'leave' });
  await both();
  assert.equal((await refusal(hello(dov, code))).error, 'taken');
});

test('another build is refused and no visit is opened', async (t) => {
  const { ana, ben, code, entered, refusal, sit } = await relay(t);
  const first = await sit(ana);
  first.send({ t: 'ready', on: true });
  const refused = await refusal(hello(ben, code, { build: 'b2' }));
  assert.equal(refused.error, 'build');
  assert.equal(entered.length, 0);
});

test('a page of another version than the server is told to reload', async (t) => {
  const { ana, code, rooms, refusal } = await relay(t);
  for (const mark of ['old', undefined, { toString: 1 }]) {
    assert.deepEqual(await refusal(hello(ana, code, { mark })), { t: 'refused', error: 'newer', message: 'Reload the page to go in.' });
  }
  assert.equal(rooms.size(), 0);
});

test('a world in use: both are told by whom, stay seated, and may try again', async (t) => {
  const { db, dov, code, both } = await relay(t);
  const visit = enterWorld(db, dov.id, { code, mark: contentMark() }, Date.now()).value;
  const { a, b } = await both();
  a.send({ t: 'ready', on: true });
  await Promise.all([a.until('lobby'), b.until('lobby')]);
  b.send({ t: 'ready', on: true });
  for (const each of [a, b]) {
    const told = await each.next();
    assert.equal(told.t, 'problem');
    assert.match(told.message, /^Dov is in there now/);
    const lobby = await each.next();
    assert.equal(lobby.t, 'lobby');
    assert.equal(lobby.players.length, 2);
    assert.equal(lobby.players.every(({ ready }) => !ready), true);
  }
  assert.equal(endVisit(db, dov.id, { code, key: visit.key }, Date.now()).ok, true);
  for (const each of [a, b]) each.send({ t: 'ready', on: true });
  const [first, second] = await Promise.all([a.until('start'), b.until('start')]);
  assert.equal(first.world.key, second.world.key);
});

test('two of whom one has left the world while seated are both told so', async (t) => {
  const { db, ana, code, both } = await relay(t);
  const { a, b } = await both();
  assert.equal(leaveWorld(db, ana.id, { code }, Date.now()).ok, true);
  a.send({ t: 'ready', on: true });
  await Promise.all([a.until('lobby'), b.until('lobby')]);
  b.send({ t: 'ready', on: true });
  for (const each of [a, b]) {
    assert.deepEqual(await each.next(), { t: 'problem', message: 'One of you has left that world.' });
    assert.deepEqual((await each.next()).players.map(({ ready }) => ready), [false, false]);
  }
});

test('a fault as they go in leaves nobody half in a game', async (t) => {
  t.mock.method(console, 'error', () => {});
  let failing = true;
  const { page, play } = await start(t, {
    worlds: worldsWith(() => {
      if (failing) throw new Error('disk full');
      return {};
    }),
  });
  const [a, b] = [await page(), await page()];
  a.send(hello({ token: 1 }, 'K7PXMR'));
  await a.until('seated');
  b.send(hello({ token: 2 }, 'K7PXMR'));
  await b.until('seated');
  a.send({ t: 'ready', on: true });
  await b.until('lobby');
  b.send({ t: 'ready', on: true });
  assert.equal((await a.until('problem')).message, 'Something went wrong.');
  assert.equal((await b.until('refused')).error, 'server_error');
  assert.equal(await b.closed, 1008);
  assert.equal(play.rooms.hasTable('K7PXMR'), true);
  failing = false;
  const again = await page();
  again.send(hello({ token: 2 }, 'K7PXMR'));
  await again.until('seated');
  a.send({ t: 'ready', on: true });
  again.send({ t: 'ready', on: true });
  assert.deepEqual((await a.until('start')).world, (await again.until('start')).world);
});

test('no visit is opened for one who is ready when the other has gone', async (t) => {
  const { db, ana, code, entered, sit, both } = await relay(t);
  const { a, b } = await both();
  a.send({ t: 'ready', on: true });
  assert.equal((await b.until('lobby')).players[0].ready, true);
  a.socket.close(4000); // Dropped, and not a goodbye.
  assert.equal((await b.until('lobby')).players[0], null);
  b.send({ t: 'ready', on: true });
  assert.deepEqual((await b.until('lobby')).players.map((each) => each?.ready ?? null), [null, true]);
  assert.equal(entered.length, 0);
  assert.equal(db.prepare('SELECT visit_key FROM worlds WHERE code = ?').get(code).visit_key, null);
  const back = await sit(ana);
  back.send({ t: 'ready', on: true });
  assert.equal((await back.until('start')).world.key, (await b.until('start')).world.key);
  assert.equal(entered.length, 1);
});

test('one whose connection drops at the start leaves the other in the game', () => {
  let at = 0;
  const rooms = createRooms({ now: () => at, worlds: worldsWith() });
  const link = () => ({ said: [], send(text) { this.said.push(JSON.parse(text)); }, close() {} });
  const [a, b] = [link(), link()];
  a.send = (text) => { if (JSON.parse(text).t === 'start') rooms.gone(a, { clean: false }); };
  rooms.receive(a, JSON.stringify(hello({ token: 1 }, 'K7PXMR')));
  rooms.receive(b, JSON.stringify(hello({ token: 2 }, 'K7PXMR')));
  rooms.receive(a, '{"t":"ready","on":true}');
  rooms.receive(b, '{"t":"ready","on":true}');
  assert.equal(b.said.at(-1).t, 'start');
  at = 21_000;
  rooms.sweep();
  assert.deepEqual(b.said.at(-1), { t: 'left', tick: 1 });
});

test('a dropped page takes its seat back by the world\'s code', async (t) => {
  const { page, code, playing } = await relay(t);
  const { a, b } = await playing();
  a.socket.close(4000);
  await b.until('away');
  const back = await page();
  back.send({ t: 'resume', code, key: a.seated.key, have: 0 });
  assert.equal((await back.until('resumed')).t, 'resumed');
  await b.until('back');
});

test('a relay without worlds refuses a table', async (t) => {
  const { page } = await start(t);
  const each = await page();
  each.send(hello({ token: 'x' }, 'K7PXMR'));
  const refused = await each.until('refused');
  assert.equal(refused.error, 'no_game');
  assert.deepEqual(refused, NOT_YOURS);
});

test('nobody joins a saved world\'s table by its code alone', async (t) => {
  const { ana, code, refusal, sit } = await relay(t);
  await sit(ana);
  const refused = await refusal({ t: 'join', code, me: BEN, build: 'b1' });
  assert.deepEqual([refused.error, refused.message], ['no_game', 'No game has that code. It may have ended.']);
});

test('a table is there to join while it has an empty chair and has not started', async (t) => {
  const { ana, ben, code, page, rooms, sit } = await relay(t);
  assert.equal(rooms.hasTable(code), false);
  const a = await sit(ana);
  assert.equal(rooms.hasTable(code), true);
  const b = await sit(ben);
  assert.equal(rooms.hasTable(code), false);
  for (const each of [a, b]) each.send({ t: 'ready', on: true });
  await Promise.all([a.until('start'), b.until('start')]);
  b.send({ t: 'leave' });
  await a.until('left');
  assert.equal(rooms.hasTable(code), false); // The empty chair is of a game under way.
  const host = await page();
  host.send({ t: 'host', me: BEN, build: 'b1' });
  assert.equal(rooms.hasTable((await host.until('seated')).code), false); // Nor is a game without accounts one.
  for (const none of ['AAAAAA', null, undefined]) assert.equal(rooms.hasTable(none), false);
});

test('tables count as games, and wrong codes are counted', async (t) => {
  const { ana, code, page, refusal } = await relay(t, { limits: { wrongCodes: 2 } });
  const each = await page();
  for (const expected of ['no_game', 'no_game', 'rate_limited']) {
    each.send(hello(ana, 'AAAAAA'));
    assert.equal((await each.until('refused')).error, expected);
  }
  assert.equal((await refusal(hello(ana, code))).error, 'rate_limited');
  // Written another way, each is still what it is.
  for (const type of ['table', 'join', 'resume']) {
    for (const text of [`{"t" : "${type}","code":"AAAAAA"}`, `{"code":"AAAAAA","\\u0074":"${type}"}`]) {
      assert.equal((await refusal(text)).error, 'rate_limited', text);
    }
  }
  each.send({ t: 'ping', inner: { t: 'join' } }); // Nor is another held back for what it holds.
  await each.until('pong');

  const db = openDb();
  const people = await members(db);
  const full = await start(t, { rooms: createRooms({ limits: { games: 1 }, worlds: worldsForPlay({ db }) }) });
  const host = await full.page();
  host.send({ t: 'host', me: BEN, build: 'b1' });
  await host.until('seated');
  const late = await full.page();
  late.send(hello(people.ana, people.code));
  assert.equal((await late.until('refused')).error, 'full');
});

test('two at a world whose visit is over 64 KB get the same whole start', async (t) => {
  const { db, ana, ben, code, playing } = await relay(t);
  const pad = 'x'.repeat(30_000);
  // Neither save is that long, but the world and each sheet may be from different ones.
  for (const [i, { id }] of [ana, ben, ben].entries()) {
    const { key, world, members: [me] } = enterWorld(db, id, { code, mark: contentMark() }, Date.now()).value;
    const sheets = i < 2 ? [{ number: me.number, sheet: { ...me.sheet, seen: [pad] } }] : [];
    const save = { world: { ...world, saves: i + 1, rooms: i < 2 ? [] : [pad] }, members: sheets };
    assert.ok(JSON.stringify({ code, key, save }).length < MAX_SAVE_BYTES);
    assert.equal(endVisit(db, id, { code, key, save }, Date.now()).ok, true);
  }
  const { starts: [a, b] } = await playing();
  assert.ok(JSON.stringify(a).length > 65_535);
  assert.deepEqual({ ...a, seat: 1 }, b);
  assert.deepEqual(a.world.world.rooms, [pad]);
  assert.deepEqual(a.world.members.map(({ sheet }) => sheet.seen), [[pad], [pad]]);
});

test('a message is framed whole on either side of each length its head can hold', async (t) => {
  let length = 0;
  const { page, raw } = await start(t, { worlds: worldsWith(() => ({ pad: 'x'.repeat(length) })) });
  const startOf = async () => {
    const pair = [await page(), await page()];
    for (const [i, each] of pair.entries()) {
      each.send(hello({ token: i }, 'K7PXMR'));
      await each.until('seated');
    }
    for (const each of pair) each.send({ t: 'ready', on: true });
    const texts = (await Promise.all(pair.map((each) => each.until('start')))).map((each) => JSON.stringify(each));
    for (const each of pair) each.socket.close(1000);
    await Promise.all(pair.map(({ closed }) => closed));
    return texts;
  };
  const empty = (await startOf())[0].length;
  for (const size of [65_535, 65_536, 65_537]) {
    length = size - empty;
    assert.deepEqual((await startOf()).map((text) => text.length), [size, size]);
  }
  // What a page may send is as short as ever.
  const refused = await raw(Buffer.from([0x81, 0xff, 0, 0, 0, 0, 0, 1, 0, 0]));
  assert.equal(refused.readUInt16BE(refused.indexOf(0x88) + 2), 1009);
});

test('no table message, right, wrong or misshapen, gets a sign-in logged or answered', async (t) => {
  const written = ['log', 'info', 'warn', 'error', 'debug'].map((name) => t.mock.method(console, name, () => {}));
  const { db, ana, code, page, sit } = await relay(t);
  const { token } = ana;
  const answers = [];
  const say = async (message) => {
    const each = await page();
    each.send(message);
    const answer = await each.until('refused');
    answers.push(answer);
    return answer.error;
  };
  const good = hello(ana, code);
  assert.equal(await say(`${JSON.stringify(good)}{`), 'invalid');
  assert.equal(await say(JSON.stringify([good])), 'invalid');
  for (const wrong of [{ token: { token } }, { token: [token] }, { code: { token } }, { code: token }, { code: null }]) {
    assert.equal(await say({ ...good, ...wrong }), 'no_game');
  }
  assert.equal(await say({ ...good, mark: { token } }), 'newer');
  for (const build of [null, { token }, token]) assert.equal(await say({ ...good, build }), 'invalid');
  assert.equal(written.flatMap(({ mock }) => mock.calls).length, 0);

  const first = await sit(ana);
  answers.push(first.seated, await first.until('lobby'));
  db.exec('DROP TABLE sessions');
  assert.equal(await say(good), 'server_error');
  const output = written.flatMap(({ mock }) => mock.calls).map((each) => inspect(each.arguments, { depth: 9 })).join('\n');
  assert.match(output, /sessions/);
  assert.ok(!output.includes(token), output);
  assert.ok(!JSON.stringify(answers).includes(token));
});

test('the program itself seats members, and says that a table is open', async (t) => {
  const folder = mkdtempSync(join(tmpdir(), 'fpl-table-'));
  t.after(() => rmSync(folder, { recursive: true, force: true }));
  const path = join(folder, 'live.db');
  const db = openDb(path);
  t.after(() => db.close());
  const { ana, ben, code } = await members(db);
  const child = spawn(process.execPath, ['server/index.js'], {
    cwd: join(import.meta.dirname, '..', '..'), env: { ...process.env, PORT: '0', DB_PATH: path },
  });
  t.after(() => child.kill());
  let output = '';
  for (const stream of [child.stdout, child.stderr]) stream.on('data', (chunk) => { output += chunk; });
  while (!/localhost:\d+\n/.test(output)) await once(child.stdout, 'data');
  const [, port] = output.match(/localhost:(\d+)\n/);
  const look = async () => (await fetch(`http://127.0.0.1:${port}/api/worlds/look`, {
    method: 'POST', headers: { authorization: `Bearer ${ben.token}` }, body: JSON.stringify({ code }),
  })).json();
  assert.equal((await look()).table, false);
  const socket = new WebSocket(`ws://127.0.0.1:${port}/api/play`, { headers: { origin: `http://127.0.0.1:${port}` } });
  t.after(() => socket.close());
  await once(socket, 'open');
  socket.send(JSON.stringify(hello(ana, code)));
  const [{ data }] = await once(socket, 'message');
  assert.equal(JSON.parse(data).t, 'seated');
  assert.equal((await look()).table, true);
  for (const { token } of [ana, ben]) assert.ok(!output.includes(token), output);
});
