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
