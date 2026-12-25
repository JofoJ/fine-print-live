import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createServer } from 'node:http';
import { connect } from 'node:net';

import { createIntent } from '../../src/core/intent.js';
import { packHash, packInput, packIntent, readInput } from '../../src/net/wire.js';
import { attachPlay, originAllowed } from '../../server/play.js';
import { createRooms, readCode } from '../../server/rooms.js';

const LOOK = { body: 1, color: 2 };
const ANA = { name: 'Ana', race: 'mothfolk', look: LOOK };
const BEN = { name: 'Ben', race: null, look: LOOK };
const KEY = 'dGhlIHNhbXBsZSBub25jZQ==';

async function start(t, options = {}) {
  const server = createServer((req, res) => res.end('page'));
  const play = attachPlay(server, options);
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const { port } = server.address();
  t.after(() => { play.close(); server.closeAllConnections(); server.close(); });

  /** A page's end: `next()` gives each message in turn. */
  async function page({ origin = `http://127.0.0.1:${port}`, headers = {} } = {}) {
    const socket = new WebSocket(`ws://127.0.0.1:${port}/api/play`, { headers: { origin, ...headers } });
    const waiting = [];
    const heard = [];
    const hear = (message) => (waiting.length ? waiting.shift()(message) : heard.push(message));
    socket.addEventListener('message', ({ data }) => hear(data[0] === '{' ? JSON.parse(data) : data));
    const closed = new Promise((resolve) => { socket.addEventListener('close', ({ code }) => resolve(code)); });
    await new Promise((resolve) => {
      for (const type of ['open', 'close', 'error']) socket.addEventListener(type, resolve);
    });
    return {
      socket,
      closed,
      opened: socket.readyState === WebSocket.OPEN,
      send: (message) => socket.send(typeof message === 'string' ? message : JSON.stringify(message)),
      next: () => (heard.length ? Promise.resolve(heard.shift()) : new Promise((resolve, reject) => {
        waiting.push(resolve);
        setTimeout(() => reject(new Error('Nothing came')), 2000).unref();
      })),
      async until(type) {
        for (;;) {
          const message = await this.next();
          if (message.t === type || (typeof message === 'string' && message[0] === type)) return message;
        }
      },
      heard,
    };
  }

  async function pair() {
    const ana = await page();
    ana.send({ t: 'host', me: ANA, build: 'b1' });
    const { code, key } = await ana.until('seated');
    const ben = await page();
    ben.send({ t: 'join', code: code.toLowerCase(), me: BEN, build: 'b1' });
    const seated = await ben.until('seated');
    return { ana, ben, code, keys: [key, seated.key] };
  }

  async function playing() {
    const both = await pair();
    both.ana.send({ t: 'ready', on: true });
    both.ben.send({ t: 'ready', on: true });
    const starts = await Promise.all([both.ana.until('start'), both.ben.until('start')]);
    return { ...both, starts };
  }

  /** Raw bytes on a socket, for what no browser sends. Gives everything that came back. */
  async function raw(...parts) {
    const socket = connect(port, '127.0.0.1');
    socket.write('GET /api/play HTTP/1.1\r\nHost: localhost\r\nOrigin: http://localhost\r\nUpgrade: websocket\r\n'
      + `Connection: keep-alive, Upgrade\r\nSec-WebSocket-Version: 13\r\nSec-WebSocket-Key: ${KEY}\r\n\r\n`);
    await once(socket, 'data');
    const chunks = [];
    socket.on('data', (chunk) => chunks.push(chunk));
    for (const part of parts) {
      socket.write(part);
      await new Promise((resolve) => { setTimeout(resolve, 5); });
    }
    await Promise.race([once(socket, 'close'), new Promise((resolve) => { setTimeout(resolve, 100); })]);
    socket.destroy();
    return Buffer.concat(chunks);
  }

  return { play, port, page, pair, playing, raw };
}

const run = (first, frames, more = {}) => packInput({ first, at: first, lead: 0, peak: 0, frames, ...more });
const frame = (moveX) => packIntent({ ...createIntent(), moveX });

function clientFrame(opcode, text, { fin = true, masked = true } = {}) {
  const payload = Buffer.from(text);
  const mask = Buffer.from([1, 2, 3, 4]);
  const length = payload.length < 126 ? [payload.length] : [126, payload.length >> 8, payload.length & 255];
  length[0] |= masked ? 0x80 : 0;
  const body = masked ? payload.map((byte, i) => byte ^ mask[i & 3]) : payload;
  return Buffer.concat([Buffer.from([(fin ? 0x80 : 0) | opcode, ...length]), masked ? mask : Buffer.alloc(0), body]);
}

test('two pages meet by a code, see each other, and start with one seed and both setups', async (t) => {
  const { pair } = await start(t);
  const { ana, ben, code } = await pair();
  assert.equal(readCode(code), code);
  const lobby = await ben.until('lobby');
  assert.deepEqual(lobby.players.map(({ name, race, ready }) => ({ name, race, ready })), [
    { name: 'Ana', race: 'mothfolk', ready: false }, { name: 'Ben', race: null, ready: false },
  ]);
  ana.send({ t: 'ready', on: true });
  assert.equal((await ben.until('lobby')).players[0].ready, true);
  ben.send({ t: 'ready', on: true });
  const [first, second] = await Promise.all([ana.until('start'), ben.until('start')]);
  assert.deepEqual([first.seat, second.seat], [0, 1]);
  assert.equal(first.seed, second.seed);
  assert.deepEqual(first.players, second.players);
  assert.deepEqual(Object.keys(first.players[0]), ['name', 'race', 'look']);
});

test('input goes to the other in order, once each, and nothing after a gap', async (t) => {
  const { playing } = await start(t);
  const { ana, ben } = await playing();
  ana.send(run(1, [frame(1), frame(0)]));
  ana.send(run(2, [frame(0), frame(-1)])); // Tick 2 again.
  assert.deepEqual(readInput(await ben.until('I')).frames, [frame(1), frame(0)]);
  const { first, frames } = readInput(await ben.until('I'));
  assert.deepEqual([first, frames], [3, [frame(-1)]]);
  ana.send(packHash(60, '0123abcd'));
  assert.equal(await ben.until('H'), 'H60|0123abcd');
  ana.send(run(9, [frame(0)]));
  assert.equal((await ana.until('refused')).error, 'invalid');
  assert.equal(await ana.closed, 1008);
});

test('one who leaves is gone at the tick after their last Intent, and an empty game is gone', async (t) => {
  const { playing, play } = await start(t);
  const { ana, ben } = await playing();
  ben.send(run(1, [frame(1), frame(1), frame(1)]));
  await ana.until('I');
  ben.socket.close(1000);
  assert.equal((await ana.until('left')).tick, 4);
  assert.equal(play.rooms.size(), 1);
  ana.send({ t: 'leave' });
  ana.send({ t: 'ping' });
  await ana.until('pong');
  assert.equal(play.rooms.size(), 0);
});

test('a dropped connection keeps its seat, and comes back to what it missed', async (t) => {
  const { playing, page } = await start(t);
  const { ana, ben, code, keys } = await playing();
  ben.send(run(1, [frame(1)]));
  await ana.until('I');
  ana.send(run(1, Array(50).fill(frame(1))));
  await ben.until('I');
  // A second connection with the seat's key takes it over, as after a drop the server has not noticed.
  const again = await page();
  again.send({ t: 'resume', code, key: keys[1], have: 20 });
  assert.equal((await again.until('resumed')).have, 1);
  const missed = readInput(await again.until('I'));
  assert.deepEqual([missed.first, missed.frames.length], [21, 30]);
  await ana.until('back');
  again.send(run(2, [frame(0)]));
  assert.equal(readInput(await ana.until('I')).first, 2);
  const thief = await page();
  thief.send({ t: 'resume', code, key: 'guess', have: 0 });
  assert.equal((await thief.until('refused')).error, 'no_game');
});

test('two connections for one seat: only the last one counts, and nothing is lost, doubled or ended by the other', () => {
  const rooms = createRooms({ now: () => 0 });
  const link = () => ({ said: [], closed: null, send(text) { this.said.push(text); }, close(code) { this.closed = code; rooms.gone(this, { clean: code === 1000 }); } });
  const [ana, ben] = [link(), link()];
  const say = (from, message) => rooms.receive(from, typeof message === 'string' ? message : JSON.stringify(message));
  say(ana, { t: 'host', me: ANA, build: 'b' });
  const { code, key } = JSON.parse(ana.said[0]);
  say(ben, { t: 'join', code, me: BEN, build: 'b' });
  for (const each of [ana, ben]) say(each, { t: 'ready', on: true });
  const got = () => ben.said.filter((text) => text[0] === 'I').map(readInput).flatMap(({ first, frames }) => frames.map((_, i) => first + i));
  say(ana, run(1, [frame(1), frame(1)]));

  // Both of Ana's new connections open, and each asks for the seat. What the first line sent is still under way.
  const [second, third] = [link(), link()];
  for (const each of [second, third]) say(each, { t: 'resume', code, key, have: 0 });
  assert.deepEqual([ana.closed, second.closed, third.closed], [1000, 1000, null], 'one connection holds a seat');
  for (const old of [ana, second]) assert.throws(() => say(old, run(3, [frame(0)])), { error: 'invalid' });
  assert.deepEqual(got(), [1, 2], 'an old line is not passed on');
  say(third, run(1, [frame(1), frame(1), frame(1), frame(1)]));
  assert.deepEqual(got(), [1, 2, 3, 4], 'and what it had sent already is not passed on twice');

  // The relay may hear only now that the old ones have ended, and in any way.
  const { length } = ben.said;
  rooms.gone(ana, { clean: false });
  rooms.gone(second, { clean: true });
  assert.equal(ben.said.length, length, 'nobody is told of it');
  say(ben, run(1, [frame(1)]));
  assert.equal(readInput(third.said.at(-1)).first, 1);
  assert.equal(rooms.size(), 1);
});

test('one who stays away is let go, and one who comes back to an empty stage is told', () => {
  let at = 0;
  const rooms = createRooms({ now: () => at });
  const link = () => ({ said: [], send(text) { this.said.push(text); }, close() {} });
  const last = ({ said }) => JSON.parse(said.at(-1));
  const [a, b] = [link(), link()];
  rooms.receive(a, JSON.stringify({ t: 'host', me: ANA, build: 'b' }));
  const { code, key } = JSON.parse(a.said[0]);
  rooms.receive(b, JSON.stringify({ t: 'join', code, me: BEN, build: 'b' }));
  rooms.receive(a, '{"t":"ready","on":true}');
  rooms.receive(b, '{"t":"ready","on":true}');
  rooms.receive(b, run(1, [frame(1), frame(1)]));
  rooms.gone(b, { clean: false });
  assert.equal(last(a).t, 'away');
  at = 19_000;
  rooms.sweep();
  assert.equal(last(a).t, 'away');
  rooms.gone(a, { clean: false });
  at = 21_000;
  rooms.sweep(); // Ben's twenty seconds are up while Ana is away too.
  const back = link();
  rooms.receive(back, JSON.stringify({ t: 'resume', code, key, have: 1 }));
  assert.deepEqual(back.said.map((text) => (text[0] === '{' ? JSON.parse(text).t : text[0])), ['resumed', 'I', 'left']);
  assert.equal(last(back).tick, 3);
  at += 5 * 60 * 60_000;
  rooms.sweep();
  assert.equal(rooms.size(), 0);
});

test('a wrong code, a full game, another version and a bad setup are refused', async (t) => {
  const { pair, page } = await start(t);
  const { code } = await pair();
  const ask = async (message) => {
    const each = await page();
    each.send(message);
    return (await each.until('refused')).error;
  };
  assert.equal(await ask({ t: 'join', code: 'AAAAA', me: BEN, build: 'b1' }), 'no_game');
  assert.equal(await ask({ t: 'join', code: { x: 1 }, me: BEN, build: 'b1' }), 'no_game');
  assert.equal(await ask({ t: 'join', code, me: BEN, build: 'b1' }), 'taken');
  assert.equal(await ask({ t: 'host', me: { ...ANA, name: '<b>' }, build: 'b1' }), 'invalid');
  assert.equal(await ask({ t: 'host', me: { ...ANA, look: { body: 99, color: 0 } }, build: 'b1' }), 'invalid');
  assert.equal(await ask({ t: 'host', build: 'b1' }), 'invalid');
  assert.equal(await ask({ t: 'ready', on: true }), 'invalid');
  assert.equal(await ask({ t: 'constructor' }), 'invalid');
  assert.equal(await ask('I1|1|0|0\n0,0,0,0,0'), 'invalid');
  assert.equal(await ask('not json'), 'invalid');
  assert.equal(await ask('null'), 'invalid');
  const host = await page();
  host.send({ t: 'host', me: ANA, build: 'old' });
  const older = await host.until('seated');
  assert.equal(await ask({ t: 'join', code: older.code, me: BEN, build: 'new' }), 'build');
});

test('games, connections, wrong codes and messages all have a limit', async (t) => {
  const { page } = await start(t, {
    rooms: createRooms({ limits: { games: 1 } }), limits: { perAddress: 3, wrongCodes: 2, burst: 20, perSecond: 1 },
  });
  const [one, two, three] = [await page(), await page(), await page()];
  assert.equal((await page()).opened, false);
  one.send({ t: 'host', me: ANA, build: 'b' });
  await one.until('seated');
  two.send({ t: 'host', me: ANA, build: 'b' });
  assert.equal((await two.until('refused')).error, 'full');
  const wrong = { t: 'join', code: 'AAAAA', me: BEN, build: 'b' };
  for (const expected of ['no_game', 'no_game', 'rate_limited']) {
    two.send(wrong);
    assert.equal((await two.until('refused')).error, expected);
  }
  for (let i = 0; i < 30; i += 1) three.send({ t: 'ping' });
  assert.equal(await three.closed, 1008);
});

test('only this server\'s own page or one on this computer may connect', async (t) => {
  const { page, port } = await start(t);
  assert.equal((await page({ origin: 'https://elsewhere.example' })).opened, false);
  assert.equal((await page({ origin: 'http://localhost:5173' })).opened, true);
  assert.equal(originAllowed({ origin: 'https://game.example', host: 'game.example' }), true);
  assert.equal(originAllowed({ origin: 'https://localhost.example', host: 'game.example' }), false);
  assert.equal(originAllowed({ origin: 'null', host: 'game.example' }), false);
  assert.equal(originAllowed({ host: 'game.example' }), false);
  const plain = await fetch(`http://127.0.0.1:${port}/`);
  assert.equal(await plain.text(), 'page');
});

test('frames a browser would not send are refused, and a split one is put together', async (t) => {
  const { raw } = await start(t);
  const closeCode = (bytes) => {
    const at = bytes.indexOf(0x88);
    return at < 0 ? null : bytes.readUInt16BE(at + 2);
  };
  const ping = clientFrame(1, '{"t":"ping"}');
  assert.match((await raw(ping.subarray(0, 1), ping.subarray(1, 9), ping.subarray(9))).toString(), /pong/);
  assert.equal((await raw(Buffer.concat([ping, ping]))).toString().match(/pong/g).length, 2);
  assert.deepEqual([...await raw(clientFrame(9, 'hi'))], [0x8a, 2, 104, 105]);
  assert.equal(closeCode(await raw(clientFrame(1, 'x', { masked: false }))), 1002);
  assert.equal(closeCode(await raw(clientFrame(1, 'x', { fin: false }))), 1003);
  assert.equal(closeCode(await raw(clientFrame(2, 'x'))), 1003);
  assert.equal(closeCode(await raw(clientFrame(1, 'x'.repeat(5000)))), 1009);
  assert.equal(closeCode(await raw(clientFrame(1, Buffer.from([0xff, 0xfe])))), 1007);
  assert.equal(closeCode(await raw(clientFrame(9, 'x'.repeat(126)))), 1002);
  assert.equal(closeCode(await raw(clientFrame(8, Buffer.from([0x03, 0xe9])))), 1001);
});
