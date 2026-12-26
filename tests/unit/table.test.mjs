import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createServer } from 'node:http';

import { attachPlay } from '../../server/play.js';
import { Refused } from '../../server/rooms.js';
import { createIntent } from '../../src/core/intent.js';
import { contentMark } from '../../src/game/contentMark.js';
import { createTable, relayUrl } from '../../src/net/table.js';
import { packInput, packIntent, readInput } from '../../src/net/wire.js';

const LOOK = { body: 1, color: 2 };
const FRAME = packIntent(createIntent());
const input = (first, count) => packInput({ first, at: first, lead: 0, peak: 0, frames: Array(count).fill(FRAME) });

async function relay(t, options) {
  const server = createServer();
  const play = attachPlay(server, options);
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
    const on = Object.fromEntries(['seated', 'lobby', 'problem', 'start', 'refused', 'lost'].map((type) => [type, note(type)]));
    const table = createTable({
      url: relayUrl({ protocol: 'http:', host: `127.0.0.1:${port}` }), build: 'b1', me: { name, race: null, look: LOOK }, on, Socket,
    });
    t.after(() => table.leave());
    return {
      table,
      /** All that `refused` is given. */
      onRefused(hear) { on.refused = (...given) => hear(given); },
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
  t.after(() => { table.leave(); }); // Not waited for: no such socket says that it has closed.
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

  await ben.table.leave();
  assert.deepEqual(await ana.until('game'), { t: 'left', tick: 6 });
});

test('whoever leaves is told when the relay has heard it, and at once with no line to it', async () => {
  let line;
  class Socket {
    constructor() { Object.assign(this, { readyState: 1, sent: [] }); line = this; }
    send(text) { this.sent.push(JSON.parse(text)); }
    close(code) { this.sent.push(code); }
  }
  const table = createTable({ url: 'ws://a.example', build: 'b1', me: {}, on: {}, Socket });
  table.join('AAAAA');
  let isHeard = false;
  const goodbye = table.leave().then(() => { isHeard = true; });
  assert.deepEqual(line.sent, [{ t: 'leave' }, 1000]);
  await new Promise(setImmediate);
  assert.equal(isHeard, false);
  line.onclose();
  await goodbye;
  await table.leave();
  assert.equal(line.sent.length, 2);
});

test('a wrong code is refused, and a server that is not there is said to be lost', { timeout: 30_000 }, async (t) => {
  const page = await relay(t);
  const ana = page('Ana');
  ana.table.join('AAAAA');
  assert.match(await ana.until('refused'), /\w/);
  /** Node says only `error` of a server that is not there. A browser says `close` after it. */
  class Closing extends WebSocket {
    constructor(url) {
      super(url);
      this.addEventListener('error', () => this.dispatchEvent(new Event('close')));
    }
  }
  // Its clock stands still, so it hears this from the socket and not from the 8 seconds of silence below.
  const lost = new Promise((resolve) => {
    createTable({ url: 'ws://127.0.0.1:1/api/play', build: 'b1', me: {}, on: { lost: resolve }, Socket: Closing, now: () => 0 }).join('AAAAA');
  });
  assert.match(await lost, /cannot be reached/);
});

test('two at a saved world\'s table hear why they cannot go in, stay seated, and then go in', async (t) => {
  const asked = [];
  let busy = true;
  const world = { code: 'K7PXMR', key: 'k', world: { seed: '7' }, members: [] };
  const page = await relay(t, {
    worlds: {
      seat(token, code, mark) {
        asked.push([code, mark]);
        return { accountId: token, me: { name: token, race: null, look: LOOK } };
      },
      enter() {
        if (busy) throw new Refused('in_use', 'Dov is in there now. One visit at a time.');
        return world;
      },
    },
  });
  const pages = [page(), page()];
  const [ana, ben] = pages;
  ana.table.atWorld('K7PXMR', 'Ana');
  assert.equal((await ana.until('seated')).code, 'K7PXMR');
  ben.table.atWorld('K7PXMR', 'Ben');
  await ben.until('seated');
  assert.deepEqual(asked, [['K7PXMR', contentMark()], ['K7PXMR', contentMark()]]);

  for (const { table } of pages) table.ready(true);
  for (const each of pages) assert.equal(await each.until('problem'), 'Dov is in there now. One visit at a time.');
  busy = false;
  for (const { table } of pages) table.ready(true);
  for (const [seat, each] of pages.entries()) {
    const start = await each.until('start');
    assert.deepEqual([start.seat, start.seed, start.world], [seat, '7', world]);
  }

  // In play it comes back by the world's own code.
  ana.table.play({ have: () => 0, framesAfter: () => [], hear: ana.heard });
  ben.table.play({ have: () => 0, framesAfter: () => [], hear: ben.heard });
  ben.table.drop();
  assert.equal((await ana.until('game')).t, 'away');
  assert.equal((await ana.until('game')).t, 'back');
});

test('whoever is refused is told what kind of refusal it is', async (t) => {
  const page = await relay(t);
  const heard = await new Promise((resolve) => {
    const ana = page('Ana');
    ana.onRefused(resolve);
    ana.table.atWorld('K7PXMR', 'Ana');
  });
  assert.deepEqual(heard, ['No world of yours has that code.', 'no_game']);
});

/** A page in play whose clock and sockets are the test's: `pass(ms)` lets time go by, and `sockets` are those it has made. */
function pageInPlay(t) {
  t.mock.timers.enable({ apis: ['setInterval', 'setTimeout'] });
  let time = 0;
  const sockets = [];
  class Socket {
    readyState = 0;
    sent = [];
    constructor() { sockets.push(this); }
    send(text) { if (text !== '{"t":"ping"}') this.sent.push(text[0] === '{' ? JSON.parse(text) : text); }
    open() { this.readyState = 1; this.onopen(); }
    hear(message) { this.onmessage({ data: typeof message === 'string' ? message : JSON.stringify(message) }); }
    end() { this.readyState = 3; this.onclose({ code: 1006 }); }
    close(code) { this.closed = code; this.readyState = 2; }
  }
  const table = createTable({ url: 'x', build: 'b1', me: {}, on: {}, Socket, now: () => time, random: () => 0.5 });
  t.after(() => { table.leave(); }); // Not waited for: no such socket says that it has closed.
  table.host();
  sockets[0].open();
  sockets[0].hear({ t: 'seated', code: 'ABCDE', seat: 0, key: 'k' });
  sockets[0].hear({ t: 'start' });
  const heard = [];
  table.play({ have: () => 7, framesAfter: (tick) => [`I${tick + 1}`], hear: (message) => heard.push(message) });
  sockets[0].sent.length = 0;
  return {
    table,
    sockets,
    heard,
    pass(ms, each = () => {}) {
      for (let gone = 0; gone < ms; gone += 50) {
        time += 50;
        t.mock.timers.tick(50);
        each();
      }
    },
    /** The computer sleeps: the clock goes on, and nothing runs. */
    sleep(ms) { time += ms; },
  };
}

const RESUME = { t: 'resume', code: 'ABCDE', key: 'k', have: 7 };

test('a closed line is made again at once, and one that had only just come back is not', (t) => {
  const { table, sockets, pass } = pageInPlay(t);
  sockets[0].end();
  assert.equal(sockets.length, 2);
  sockets[1].open();
  table.send('I9');
  assert.deepEqual(sockets[1].sent, [RESUME], 'nothing before the relay says what it has');
  sockets[1].hear({ t: 'resumed', have: 7 });
  table.send('I10');
  assert.deepEqual(sockets[1].sent, [RESUME, 'I8', 'I10']);
  pass(1500, () => sockets[1].hear('I1'));
  assert.equal(sockets.length, 2, 'and the try that waited is called off');
  sockets[1].end();
  assert.equal(sockets.length, 2, 'or a server that lets nobody stay would be asked without end');
  pass(950);
  assert.equal(sockets.length, 2);
  pass(50);
  assert.equal(sockets.length, 3);
});

test('the try made at once takes nothing from the one a second later, whatever becomes of it', (t) => {
  for (const become of ['hangs', 'fails', 'fails as the computer wakes', 'opens, and nothing comes']) {
    const { sockets, heard, pass, sleep } = pageInPlay(t);
    sockets[0].end();
    if (become === 'fails') sockets[1].end();
    if (become === 'opens, and nothing comes') sockets[1].open();
    if (become === 'fails as the computer wakes') {
      sleep(60_000);
      sockets[1].end();
    }
    pass(950);
    assert.equal(sockets.length, 2, become);
    pass(50);
    assert.equal(sockets.length, 3, become);
    if (become !== 'fails' && !/wakes/.test(become)) assert.equal(sockets[1].closed, 4000, 'one left hanging would hold up the next');
    sockets[2].open();
    assert.deepEqual(sockets[2].sent, [RESUME]);
    sockets[2].hear({ t: 'resumed', have: 7 });
    assert.deepEqual(heard, [], become);
    t.mock.timers.reset();
  }
});

test('a server that turns everybody away is asked once a second, not by all at the same moments, and in the end the page plays on alone', (t) => {
  const { sockets, heard, pass } = pageInPlay(t);
  let at = 0;
  const tries = [];
  const turnAway = () => { if (sockets.at(-1).readyState === 0) { tries.push(at); sockets.at(-1).end(); } };
  sockets[0].end();
  turnAway();
  pass(18_000, () => { at += 50; turnAway(); });
  assert.deepEqual(tries.slice(0, 5), [0, 1000, 1750, 2750, 3750]);
  assert.deepEqual(heard, []);
  pass(1000, () => { at += 50; turnAway(); });
  assert.deepEqual([tries.at(-1), heard], [18_750, [{ t: 'left', tick: null }]]);
});

test('a server that says nothing at all is given up after 8 seconds', (t) => {
  t.mock.timers.enable({ apis: ['setInterval', 'setTimeout'] });
  class Silent { constructor() { this.readyState = 0; } close() {} }
  let at = 0;
  let lost = null;
  createTable({ url: 'ws://silent/api/play', build: 'b1', me: {}, on: { lost: (words) => { lost = words; } }, Socket: Silent, now: () => at }).join('AAAAA');
  const pass = (seconds) => { for (let i = 0; i < seconds; i += 2) { at += 2000; t.mock.timers.tick(2000); } };
  pass(8);
  assert.equal(lost, null);
  pass(2);
  assert.match(lost, /cannot be reached/);
});
