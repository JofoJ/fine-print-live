import test from 'node:test';
import assert from 'node:assert/strict';

import { createLastSave } from '../../src/shell/lastSave.js';

function fakeStorage() {
  const map = new Map();
  return {
    map,
    getItem: (key) => map.get(key) ?? null,
    setItem: (key, value) => map.set(key, String(value)),
    removeItem: (key) => map.delete(key),
  };
}

test('the number outlasts the page, each world has its own, and forgetting one leaves the others', () => {
  const storage = fakeStorage();
  const closing = createLastSave(storage);
  closing.remember('ABCDEF', 7);
  closing.remember('GHJKMN', 0);
  const reloaded = createLastSave(storage);
  assert.equal(reloaded.of('ABCDEF'), 7);
  assert.equal(reloaded.of('GHJKMN'), 0);
  assert.equal(reloaded.of('PQRSTV'), null);
  reloaded.forget('ABCDEF', 7);
  assert.equal(reloaded.of('ABCDEF'), null);
  assert.equal(reloaded.of('GHJKMN'), 0);
});

test('only the very number is forgotten', () => {
  const lastSave = createLastSave(fakeStorage());
  lastSave.remember('ABCDEF', 7);
  for (const other of [6, 8, '7', null, undefined]) {
    lastSave.forget('ABCDEF', other);
    assert.equal(lastSave.of('ABCDEF'), 7, String(other));
  }
});

test('what is no number of a save is none', () => {
  const storage = fakeStorage();
  const lastSave = createLastSave(storage);
  lastSave.remember('ABCDEF', 7);
  const [key] = storage.map.keys();
  for (const odd of ['', 'seven', '1.5', 'null', '{}', '1e99']) {
    storage.map.set(key, odd);
    assert.equal(lastSave.of('ABCDEF'), null, odd);
  }
});

test('with storage blocked nothing is remembered, and nothing throws', () => {
  const blocked = () => { throw new Error('blocked'); };
  for (const storage of [null, { getItem: blocked, setItem: blocked, removeItem: blocked }]) {
    const lastSave = createLastSave(storage);
    lastSave.remember('ABCDEF', 7);
    assert.equal(lastSave.of('ABCDEF'), null);
    lastSave.forget('ABCDEF', 7);
  }
});
