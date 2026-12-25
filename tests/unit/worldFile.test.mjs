import test from 'node:test';
import assert from 'node:assert/strict';

import { fullLook } from '../../src/game/looks.js';
import { newSheet } from '../../src/game/sheet.js';
import { newWorld } from '../../src/game/worldSave.js';
import { createWorldFile } from '../../src/shell/worldFile.js';
import { FLOORS } from '../../src/world/floors/index.js';

const OFFLINE = { ok: false, error: 'offline', message: 'The server cannot be reached.' };
const LAST = Math.max(...Object.keys(FLOORS).map(Number));
const MAGS = { id: 4, name: 'Mags' };

/** A server with worlds of its own. `script` says how each call goes: 'ok', 'lost' (done, not heard) or 'down'. */
function fakeApi(script, visit = null) {
  const calls = [];
  const ended = [];
  const server = [];
  function answer(call, act) {
    calls.push(call);
    const how = script.shift();
    if (how === 'down') return OFFLINE;
    const value = act();
    return how === 'lost' ? OFFLINE : { ok: true, value };
  }
  return {
    calls,
    ended,
    server,
    listWorlds: async () => answer('list', () => ({ username: 'jake', worlds: structuredClone(server) })),
    createWorld: async ({ seed }) => answer('create', () => {
      const code = `CODE${server.length}`;
      server.unshift({ code, seed: seed || '20418', me: { name: 'Mags' } });
      return { code };
    }),
    enterWorld: async () => answer('enter', () => structuredClone(visit)),
    endVisit: async (sent) => { ended.push(sent); return { ok: true, value: {} }; },
  };
}

async function open(script, visit) {
  const api = fakeApi(['ok', ...script], visit);
  const file = createWorldFile(api);
  assert.equal((await file.load()).ok, true);
  return { api, file };
}

test('a world whose answer was lost is found, not made twice', async () => {
  for (const seed of ['', '7']) {
    const { api, file } = await open(['lost', 'ok']);
    assert.deepEqual(await file.make({ contestant: MAGS, seed }), OFFLINE);
    assert.deepEqual(await file.make({ contestant: MAGS, seed }), { ok: true, value: { code: 'CODE0' } });
    assert.deepEqual(api.calls, ['list', 'create', 'list']);
  }
});

test('a world that never got there is made on the second press', async () => {
  const { api, file } = await open(['down', 'ok', 'ok']);
  assert.deepEqual(await file.make({ contestant: MAGS, seed: '7' }), OFFLINE);
  assert.equal((await file.make({ contestant: MAGS, seed: '7' })).ok, true);
  assert.equal(api.server.length, 1);
});

const visitOf = (changes = {}, member = {}) => ({
  code: 'K7PXMR', key: 'secret', local: 0, world: { ...newWorld('7'), ...changes },
  members: [{ number: 1, name: 'Mags', race: 'human', look: fullLook({}), sheet: newSheet('human'), ...member }],
});

test('a visit is given with its world and its sheets read', async () => {
  const { api, file } = await open(['ok'], visitOf({ items: [{ room: null, x: 0, z: 0, itemId: 'no_such_item' }] }));
  const { value } = await file.enter('K7PXMR');
  assert.deepEqual(value, visitOf());
  assert.deepEqual(api.ended, []);
});

test('a visit this page cannot read is ended, and the player told to reload', async () => {
  for (const [why, visit] of Object.entries({
    'a later version': visitOf({ v: 99 }),
    'a floor this page has not got': visitOf({ floor: LAST + 1 }),
    'a finished world with no further floor here': visitOf({ floor: LAST, finished: true }),
    'a race': visitOf({}, { race: 'elf' }),
    'a look': visitOf({}, { look: { body: 0, color: 0, hat: 99 } }),
    'a sheet': visitOf({}, { sheet: { ...newSheet('human'), level: 'two' } }),
    'nobody at the place given': { ...visitOf(), local: 1 },
    'no member at all': { ...visitOf(), members: [null] },
  })) {
    const { api, file } = await open(['ok'], visit);
    assert.deepEqual(await file.enter('K7PXMR'), { ok: false, error: 'newer', message: 'Reload the page to go in.' }, why);
    assert.deepEqual(api.ended, [{ code: 'K7PXMR', key: 'secret', save: null }], why);
  }
});

test('a finished world is let in where there is a further floor', async () => {
  const visit = visitOf({ floor: LAST - 1, finished: true });
  const { file } = await open(['ok'], visit);
  assert.deepEqual((await file.enter('K7PXMR')).value, visit);
});

test('a refusal is passed on as it came', async () => {
  const { file } = await open(['down']);
  assert.deepEqual(await file.enter('K7PXMR'), OFFLINE);
});
