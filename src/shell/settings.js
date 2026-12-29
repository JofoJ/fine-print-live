// The player's settings: one schema, which the store, its defaults and the settings
// screen all read, so a saved value can only ever be an allowed one. They are the
// page's, not the rules': nothing here reaches the simulation.

const STORAGE_KEY = 'fine-print-live.settings';
const VERSION = 1;

const percent = (value) => `${value}%`;

/** Each setting: a range of whole steps, or one of a few choices. */
export const SETTINGS = Object.freeze([
  Object.freeze({
    key: 'volume', label: 'Volume', kind: 'range', min: 0, max: 100, step: 10, fallback: 100, format: percent,
  }),
  Object.freeze({
    key: 'ambience', label: 'Ambience', kind: 'range', min: 0, max: 100, step: 10, fallback: 100, format: percent,
  }),
  Object.freeze({
    key: 'shake',
    label: 'Screen shake',
    kind: 'choice',
    choices: Object.freeze([
      Object.freeze({ value: 'full', label: 'Full' }),
      Object.freeze({ value: 'reduced', label: 'Reduced' }),
      Object.freeze({ value: 'off', label: 'Off' }),
    ]),
    fallback: 'full',
  }),
]);

const byKey = Object.fromEntries(SETTINGS.map((setting) => [setting.key, setting]));

/** How much of the camera shake is kept, by the shake setting. */
export const SHAKE_SCALE = Object.freeze({ full: 1, reduced: 0.4, off: 0 });

/** The value as the schema allows it: clamped onto a step, or the fallback. */
export function allowed(key, value) {
  const setting = byKey[key];
  if (!setting) return undefined;
  if (setting.kind === 'range') {
    const number = Number(value);
    if (!Number.isFinite(number)) return setting.fallback;
    const stepped = Math.round((number - setting.min) / setting.step) * setting.step + setting.min;
    return Math.min(setting.max, Math.max(setting.min, stepped));
  }
  return setting.choices.some((choice) => choice.value === value) ? value : setting.fallback;
}

/** Every setting, from whatever was read: missing and unknown values become defaults. */
export function sanitize(raw) {
  const source = raw && typeof raw === 'object' ? raw : {};
  return Object.fromEntries(SETTINGS.map(({ key }) => [key, allowed(key, source[key])]));
}

/** The next value along, `direction` 1 or -1: a step of a range, or the next choice round. */
export function stepped(key, value, direction) {
  const setting = byKey[key];
  if (setting.kind === 'range') return allowed(key, value + direction * setting.step);
  const at = setting.choices.findIndex((choice) => choice.value === value);
  const count = setting.choices.length;
  return setting.choices[(at + direction + count) % count].value;
}

/** What the screen shows for a value. */
export function shown(key, value) {
  const setting = byKey[key];
  if (setting.kind === 'range') return setting.format(value);
  return setting.choices.find((choice) => choice.value === value)?.label ?? String(value);
}

/**
 * Read once, written on every change. `storage` is null where the browser blocks it: the
 * settings then last as long as the page, and `saved` says so.
 */
export function createSettingsStore(storage) {
  let values = sanitize(null);
  let saved = Boolean(storage);
  try {
    const text = storage?.getItem(STORAGE_KEY);
    if (text) values = sanitize(JSON.parse(text)?.values);
  } catch {
    values = sanitize(null);
  }
  const listeners = new Set();

  function write() {
    if (!storage) return;
    try {
      storage.setItem(STORAGE_KEY, JSON.stringify({ version: VERSION, values }));
      saved = true;
    } catch {
      saved = false;
    }
  }

  return {
    get: (key) => values[key],
    all: () => ({ ...values }),
    get saved() {
      return saved;
    },
    set(key, value) {
      const next = allowed(key, value);
      if (next === undefined || next === values[key]) return values[key];
      values = { ...values, [key]: next };
      write();
      for (const listener of listeners) listener({ ...values });
      return next;
    },
    /** Called now with the values, and again on every change. */
    subscribe(listener) {
      listeners.add(listener);
      listener({ ...values });
      return () => listeners.delete(listener);
    },
  };
}

/** The page's storage, or null where even naming it throws. */
export function pageStorage() {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}
