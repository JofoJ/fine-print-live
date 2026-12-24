import test from 'node:test';
import assert from 'node:assert/strict';

import { fullLook } from '../../src/game/looks.js';
import { createAccountFile } from '../../src/shell/accountFile.js';

const OFFLINE = { ok: false, error: 'offline', message: 'The server cannot be reached.' };
const MARLOW = { name: 'Marlow', race: 'mothfolk', look: fullLook({ hat: 3 }) };

/** A server with contestants of its own. `script` says how each call goes: 'ok', 'lost' (done, not heard) or 'down'. */
function fakeApi(script, held = []) {
  const calls = [];
  const server = [...held];
  let nextId = 100;
  function answer(call, act) {
    calls.push(call);
    const how = script.shift();
    if (how === 'down') return OFFLINE;
    const value = act();
    return how === 'lost' ? OFFLINE : { ok: true, value };
  }
  return {
    calls,
    server,
    listContestants: async () => answer('list', () => ({ username: 'jake', contestants: structuredClone(server) })),
    createContestant: async (choices) => answer('create', () => {
      server.push({ id: nextId += 1, ...choices });
      return structuredClone(server.at(-1));
    }),
  };
}

const names = ({ contestants }) => contestants.map(({ name }) => name);

async function open(script, held) {
  const api = fakeApi(['ok', ...script], held);
  const file = createAccountFile(api);
  assert.equal((await file.load()).ok, true);
  return { api, file };
}

test('a contestant that is made is on file, and the list is not asked for again', async () => {
  const { api, file } = await open(['ok']);
  assert.equal(file.username, 'jake');
  const made = await file.add(MARLOW);
  assert.equal(made.value.name, 'Marlow');
  assert.deepEqual(names(file), ['Marlow']);
  assert.deepEqual(api.calls, ['list', 'create']);
});

test('a contestant whose answer was lost is found, not made twice', async () => {
  const { api, file } = await open(['lost', 'ok']);
  assert.deepEqual(await file.add(MARLOW), OFFLINE);
  const made = await file.add(MARLOW);
  assert.deepEqual(made, { ok: true, value: api.server[0] });
  assert.equal(api.server.length, 1);
  assert.deepEqual(names(file), ['Marlow']);
  assert.deepEqual(api.calls, ['list', 'create', 'list']);
});

test('a contestant that never arrived is sent again', async () => {
  const { api, file } = await open(['down', 'ok', 'ok', 'ok']);
  await file.add(MARLOW);
  assert.equal((await file.add(MARLOW)).ok, true);
  assert.equal(api.server.length, 1);
  // The doubt is over, so the next one goes straight out.
  await file.add({ ...MARLOW, name: 'Pip' });
  assert.deepEqual(api.calls, ['list', 'create', 'list', 'create', 'create']);
});

test('nothing is sent while the list cannot be read', async () => {
  const { api, file } = await open(['lost', 'down', 'down', 'ok']);
  for (let press = 0; press < 3; press += 1) assert.deepEqual(await file.add(MARLOW), OFFLINE);
  assert.equal((await file.add(MARLOW)).ok, true);
  assert.equal(api.server.length, 1);
  assert.deepEqual(api.calls, ['list', 'create', 'list', 'list', 'list']);
});

test('a twin that was on file before is not mistaken for the lost one', async () => {
  const { api, file } = await open(['down', 'ok', 'ok'], [{ id: 1, ...MARLOW }]);
  await file.add(MARLOW);
  const made = await file.add(MARLOW);
  assert.notEqual(made.value.id, 1);
  assert.equal(api.server.length, 2);
});

test('only the same name, race and look is the lost one', async () => {
  const others = [{ name: 'Pip' }, { race: 'human' }, { look: fullLook({ hat: 4 }) }];
  for (const change of others) {
    const { api, file } = await open(['lost', 'ok', 'ok']);
    await file.add(MARLOW);
    const made = await file.add({ ...MARLOW, ...change });
    assert.equal(made.value.id, api.server[1].id);
    assert.equal(file.contestants.length, 2);
  }
});

test('a refusal is passed on and leaves no doubt', async () => {
  const refusal = { ok: false, error: 'contestant_limit', message: 'That account already has 8 contestants.' };
  const { api, file } = await open(['ok']);
  const { createContestant } = api;
  api.createContestant = async () => refusal;
  assert.deepEqual(await file.add(MARLOW), refusal);
  api.createContestant = createContestant;
  await file.add(MARLOW);
  assert.deepEqual(api.calls, ['list', 'create']);
});
