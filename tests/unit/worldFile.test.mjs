import test from 'node:test';
import assert from 'node:assert/strict';

import { fullLook } from '../../src/game/looks.js';
import { newSheet } from '../../src/game/sheet.js';
import { newWorld } from '../../src/game/worldSave.js';
import { createLastSave } from '../../src/shell/lastSave.js';
import { createWorldFile } from '../../src/shell/worldFile.js';
import { FLOORS } from '../../src/world/floors/index.js';

const OFFLINE = { ok: false, error: 'offline', message: 'The server cannot be reached.' };
const LAST = Math.max(...Object.keys(FLOORS).map(Number));
const MAGS = { id: 4, name: 'Mags' };

const WAIT = { ok: false, error: 'wait', message: 'The last of that run has not reached the server yet.' };
const NEVER_CAME = { ok: false, error: 'wait', message: 'The last of that run never reached the server. Go in again to go on without it.' };

/**
 * A server with worlds of its own. `script` says how each call goes: 'ok', 'lost' (done, not heard), 'down' or 'wait'.
 * `saves` has the number on file at each look, for a member.
 */
function fakeApi(script, visit, time, saves) {
  const calls = [];
  const ended = [];
  const server = [];
  const afters = [];
  function answer(call, act) {
    calls.push(call);
    const how = script.shift();
    if (how === 'down') return OFFLINE;
    if (how === 'wait') return WAIT;
    const value = act();
    return how === 'lost' ? OFFLINE : { ok: true, value };
  }
  return {
    calls,
    ended,
    server,
    afters,
    listWorlds: async () => answer('list', () => ({ username: 'jake', worlds: structuredClone(server) })),
    createWorld: async ({ seed }) => answer('create', () => {
      const code = `CODE${server.length}`;
      server.unshift({ code, seed: seed || '20418', me: { name: 'Mags' } });
      return { code };
    }),
    leaveWorld: async () => answer('leave', () => ({})),
    enterWorld: async (code, { after } = {}) => {
      afters.push(after);
      time.now += time.asking;
      return answer('enter', () => structuredClone(visit));
    },
    lookUpWorld: async (code) => {
      time.now += time.asking;
      return answer('look', () => ({ code, member: saves.length > 0, ...(saves.length > 0 && { saves: saves.shift() }) }));
    },
    endVisit: async (sent) => { ended.push(sent); return { ok: true, value: {} }; },
  };
}

/** `asking` is how many milliseconds the server takes to answer each going in or look. */
async function open(script, visit = null, { asking = 0, saves = [] } = {}) {
  const time = { now: 1_000, asking };
  const api = fakeApi(['ok', ...script], visit, time, saves);
  const kept = new Map();
  const lastSave = createLastSave({ getItem: (key) => kept.get(key) ?? null, setItem: (key, value) => kept.set(key, value), removeItem: (key) => kept.delete(key) });
  const waits = [];
  const file = createWorldFile(api, { lastSave, wait: async (ms) => { waits.push(ms); time.now += ms; }, now: () => time.now });
  assert.equal((await file.load()).ok, true);
  return { api, file, lastSave, waits };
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

test('a last save that lands while the page asks again is waited for, and nothing is said', async () => {
  const { api, file, lastSave, waits } = await open(['wait', 'wait', 'ok'], visitOf());
  lastSave.remember('K7PXMR', 4);
  lastSave.remember('OTHERS', 9);
  assert.deepEqual(await file.enter('K7PXMR'), { ok: true, value: visitOf() });
  assert.deepEqual(api.afters, [4, 4, 4]);
  assert.deepEqual(waits, [500, 500]);
  assert.equal(lastSave.of('K7PXMR'), null);
  assert.equal(lastSave.of('OTHERS'), 9);
});

test('a last save that never lands is told of once, after 5 seconds, and the next press goes in without it', async () => {
  const { api, file, lastSave, waits } = await open([...Array(10).fill('wait'), 'ok'], visitOf());
  lastSave.remember('K7PXMR', 4);
  assert.deepEqual(await file.enter('K7PXMR'), NEVER_CAME);
  assert.deepEqual(waits, Array(10).fill(500));
  assert.deepEqual(api.afters, Array(10).fill(4));
  assert.equal((await file.enter('K7PXMR')).ok, true);
  assert.equal(api.afters.at(-1), null);
  assert.equal(waits.length, 10);
});

test('any other refusal ends the waiting, and the save is still asked for on the next press', async () => {
  const { api, file, lastSave } = await open(['wait', 'down', 'ok'], visitOf());
  lastSave.remember('K7PXMR', 4);
  assert.deepEqual(await file.enter('K7PXMR'), OFFLINE);
  assert.equal((await file.enter('K7PXMR')).ok, true);
  assert.deepEqual(api.afters, [4, 4, 4]);
});

test('the 5 seconds run from the first answer, and the time the server takes counts', async () => {
  const { api, file, lastSave } = await open(Array(3).fill('wait'), visitOf(), { asking: 2_000 });
  lastSave.remember('K7PXMR', 4);
  assert.deepEqual(await file.enter('K7PXMR'), NEVER_CAME);
  assert.equal(api.afters.length, 3); // The third is answered 5 s after the first.
});

test('a table is looked up once the last save has landed, and nobody else waits', async () => {
  const { file, lastSave, waits } = await open(Array(5).fill('ok'), null, { saves: [2, 3, 4, 4] });
  lastSave.remember('K7PXMR', 4);
  lastSave.remember('OTHERS', 9);
  assert.deepEqual(await file.lookUp('K7PXMR'), { ok: true, value: { code: 'K7PXMR', member: true, saves: 4 } });
  assert.deepEqual(waits, [500, 500]);
  assert.equal(lastSave.of('K7PXMR'), null);
  assert.equal((await file.lookUp('K7PXMR')).ok, true);
  // No member of it any more, who is told no number: that says nothing of the save.
  assert.deepEqual(await file.lookUp('OTHERS'), { ok: true, value: { code: 'OTHERS', member: false } });
  assert.equal(waits.length, 2);
  assert.equal(lastSave.of('OTHERS'), 9);
});

test('a code is looked up in its plain form, however it was typed, and its last save waited for', async () => {
  for (const typed of ['k7p-xmr', ' K7P XMR ', 'K7PXMR']) {
    const { file, lastSave, waits } = await open(['ok', 'ok'], null, { saves: [3, 4] });
    lastSave.remember('K7PXMR', 4);
    assert.equal((await file.lookUp(typed)).value.code, 'K7PXMR', typed);
    assert.deepEqual(waits, [500], typed);
    assert.equal(lastSave.of('K7PXMR'), null, typed);
  }
});

test('a last save that never lands keeps nobody from the table for longer than from going in', async () => {
  const { api, file, lastSave, waits } = await open(Array(12).fill('ok'), null, { saves: Array(12).fill(3) });
  lastSave.remember('K7PXMR', 4);
  assert.deepEqual(await file.lookUp('K7PXMR'), NEVER_CAME);
  assert.deepEqual(waits, Array(10).fill(500));
  assert.equal((await file.lookUp('K7PXMR')).ok, true);
  assert.equal(api.calls.filter((call) => call === 'look').length, 11);
});

test('a look that is refused is passed on, and the save is still waited for on the next', async () => {
  const { file, lastSave, waits } = await open(['ok', 'down', 'ok'], null, { saves: [3, 4] });
  lastSave.remember('K7PXMR', 4);
  assert.deepEqual(await file.lookUp('K7PXMR'), OFFLINE);
  assert.equal(lastSave.of('K7PXMR'), 4);
  assert.equal((await file.lookUp('K7PXMR')).ok, true);
  assert.deepEqual(waits, [500]);
});

test('a world that is left is not waited for if it is joined again, and one that is not left still is', async () => {
  const { file, lastSave } = await open(['down', 'ok']);
  lastSave.remember('K7PXMR', 4);
  assert.deepEqual(await file.leave('K7PXMR'), OFFLINE);
  assert.equal(lastSave.of('K7PXMR'), 4);
  assert.equal((await file.leave('K7PXMR')).ok, true);
  assert.equal(lastSave.of('K7PXMR'), null);
});
