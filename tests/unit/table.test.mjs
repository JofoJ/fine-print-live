import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createServer } from 'node:http';

import { attachPlay } from '../../server/play.js';
import { createIntent } from '../../src/core/intent.js';
import { createTable, relayUrl } from '../../src/net/table.js';
import { packInput, packIntent, readInput } from '../../src/net/wire.js';

const LOOK = { body: 1, color: 2 };
const FRAME = packIntent(createIntent());
const input = (first, count) => packInput({ first, at: first, lead: 0, peak: 0, frames: Array(count).fill(FRAME) });

async function relay(t) {
  const server = createServer();
  const play = attachPlay(server);
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const { port } = server.address();
  t.after(() => { play.close(); server.closeAllConnections(); server.close(); });
  class Socket extends WebSocket {
    constructor(url) { super(url, { headers: { origin: `http://127.0.0.1:${port}` } }); }
  }
  /** A table and what it has said so far: `until(type)` gives the first of that kind not yet given. */
  return (name) => {
    const heard = [];
    const wake = new Set();
    const note = (type) => (value) => { heard.push([type, value]); for (const each of wake) each(); };
    const on = Object.fromEntries(['seated', 'lobby', 'start', 'refused', 'lost'].map((type) => [type, note(type)]));
    const table = createTable({
      url: relayUrl({ protocol: 'http:', host: `127.0.0.1:${port}` }), build: 'b1', me: { name, race: null, look: LOOK }, on, Socket,
    });
    t.after(() => table.leave());
    return {
      table,
      heard: note('game'),
      until: (type) => new Promise((resolve, reject) => {
        const late = setTimeout(() => reject(new Error(`No ${type}`)), 5000);
        const look = () => {
          const at = heard.findIndex(([each]) => each === type);
          if (at < 0) return;
          clearTimeout(late);
          wake.delete(look);
          resolve(heard.splice(at, 1)[0][1]);
        };
        wake.add(look);
        look();
      }),
    };
  };
}

test('where the relay is', () => {
  assert.equal(relayUrl({ protocol: 'https:', host: 'a.example' }), 'wss://a.example/api/play');
  assert.equal(relayUrl({ protocol: 'http:', host: 'localhost:1' }), 'ws://localhost:1/api/play');
  assert.equal(relayUrl({ protocol: 'file:', host: '' }), null);
});

test('the lobby measures the way to the relay and back: the least of its pings, and none of those in play', (t) => {
  t.mock.timers.enable({ apis: ['setInterval'] });
  let at = 0;
  let socket;
  class Socket {
    readyState = 0;
    pings = 0;
    constructor() { socket = this; }
    send(text) { if (text === '{"t":"ping"}') this.pings += 1; }
    close() {}
  }
  const table = createTable({ url: 'ws://a.example', build: 'b1', me: {}, on: {}, Socket, now: () => at });
  t.after(() => table.leave());
  const hear = (message) => socket.onmessage({ data: JSON.stringify(message) });
  const pong = (after) => { at += after; hear({ t: 'pong' }); };
  table.host();
  t.mock.timers.tick(2000); // Not open yet, so this one never goes out.
  assert.equal(table.roundTrip(), null);
  socket.readyState = 1;
  socket.onopen();
  hear({ t: 'seated', code: 'AAAAA', seat: 0, key: 'k' });
  assert.equal(socket.pings, 1, 'one at once, for a friend who is quick to press Ready');
  pong(1100);
  assert.equal(table.roundTrip(), 1100);
  t.mock.timers.tick(2000);
  pong(130);
  t.mock.timers.tick(2000);
  at += 100;
  t.mock.timers.tick(2000);
  pong(60); // This is the answer to the first of the two.
  assert.equal(table.roundTrip(), 130);
  pong(90);
  assert.equal(table.roundTrip(), 130);
  hear({ t: 'pong' }); // One that nobody asked for.
  hear({ t: 'start' });
  t.mock.timers.tick(2000);
  pong(5);
  assert.equal(table.roundTrip(), 130);
});

test('two sit down, play, and one whose connection drops gets what it missed', async (t) => {
  const page = await relay(t);
  const [ana, ben] = [page('Ana'), page('Ben')];
  ana.table.host();
  const { code } = await ana.until('seated');
  ben.table.join(code);
  await ben.until('seated');
  ana.table.ready(true);
  ben.table.ready(true);
  const [first, second] = await Promise.all([ana.until('start'), ben.until('start')]);
  assert.equal(first.seed, second.seed);

  ana.table.send(input(1, 3)); // Before the other's floor is up.
  let have = 0;
  const plays = (who, framesAfter) => ({ have: () => (who === ben ? have : 0), framesAfter, hear: who.heard });
  ana.table.play(plays(ana, () => []));
  ben.table.play(plays(ben, (tick) => [input(tick + 1, 5 - tick)]));
  assert.equal(readInput(await ben.until('game')).frames.length, 3);
  have = 3;

  ben.table.drop();
  assert.equal((await ana.until('game')).t, 'away');
  while (!ben.table.isLost()) await new Promise(setImmediate); // The relay may hear of it first.
  ana.table.send(input(4, 2));
  const missed = readInput(await ben.until('game'));
  assert.deepEqual([missed.first, missed.frames.length], [4, 2]);
  assert.equal(ben.table.isLost(), false);
  assert.equal((await ana.until('game')).t, 'back');
  assert.equal(readInput(await ana.until('game')).frames.length, 5, 'and sends what it had sent into the dark');

  ben.table.leave();
  assert.deepEqual(await ana.until('game'), { t: 'left', tick: 6 });
});

test('a wrong code is refused, and a server that is not there is said to be lost', async (t) => {
  const page = await relay(t);
  const ana = page('Ana');
  ana.table.join('AAAAA');
  assert.match(await ana.until('refused'), /\w/);
  const lost = new Promise((resolve) => {
    createTable({ url: 'ws://127.0.0.1:1/api/play', build: 'b1', me: {}, on: { lost: resolve } }).join('AAAAA');
  });
  assert.match(await lost, /cannot be reached/);
});
