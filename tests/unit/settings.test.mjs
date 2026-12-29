import assert from 'node:assert/strict';
import test from 'node:test';
import { SETTINGS, SHAKE_SCALE, allowed, createSettingsStore, sanitize, stepped } from '../../src/shell/settings.js';

function memoryStorage(initial = {}) {
  const data = { ...initial };
  return {
    data,
    getItem: (key) => (key in data ? data[key] : null),
    setItem: (key, value) => { data[key] = String(value); },
  };
}

test('every setting has a fallback the schema allows, and a shake choice has a scale', () => {
  for (const setting of SETTINGS) assert.equal(allowed(setting.key, setting.fallback), setting.fallback);
  const shake = SETTINGS.find(({ key }) => key === 'shake');
  for (const { value } of shake.choices) assert.equal(typeof SHAKE_SCALE[value], 'number');
});

test('what is read is sanitized: clamped onto a step, unknown keys dropped, bad values reset', () => {
  assert.deepEqual(sanitize({ volume: 147, ambience: '33', shake: 'wild', extra: 1 }), { volume: 100, ambience: 30, shake: 'full' });
  assert.deepEqual(sanitize({ volume: -5, ambience: Number.NaN, shake: 'off' }), { volume: 0, ambience: 100, shake: 'off' });
  assert.deepEqual(sanitize(null), sanitize({}));
});

test('a range steps and stops at its ends; a choice comes round', () => {
  assert.equal(stepped('volume', 100, 1), 100);
  assert.equal(stepped('volume', 100, -1), 90);
  assert.equal(stepped('volume', 0, -1), 0);
  assert.equal(stepped('shake', 'off', 1), 'full');
  assert.equal(stepped('shake', 'full', -1), 'off');
});

test('the store saves each change, reads it back, and survives a broken or missing store', () => {
  const storage = memoryStorage();
  const store = createSettingsStore(storage);
  const heard = [];
  store.subscribe((values) => heard.push(values.volume));
  store.set('volume', 40);
  store.set('volume', 40); // no change, no word
  assert.deepEqual(heard, [100, 40]);
  assert.equal(createSettingsStore(storage).get('volume'), 40);

  const garbled = createSettingsStore(memoryStorage({ 'fine-print-live.settings': '{not json' }));
  assert.deepEqual(garbled.all(), sanitize(null));

  const none = createSettingsStore(null);
  assert.equal(none.saved, false);
  assert.equal(none.set('shake', 'off'), 'off');

  const full = createSettingsStore({ getItem: () => null, setItem: () => { throw new Error('quota'); } });
  full.set('volume', 10);
  assert.equal(full.saved, false);
  assert.equal(full.get('volume'), 10);
});
