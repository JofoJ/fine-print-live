// What an engine without a browser round it lacks, and the exact `Math` if it was asked for.

import * as exactMath from '../../src/net/exactMath.js';

/** What every engine must round the same, by the language's own rules. */
export const SAFE = Object.freeze(['abs', 'sqrt', 'floor', 'ceil', 'round', 'trunc', 'min', 'max', 'sign', 'imul', 'fround', 'clz32']);

/** For plain data, which is all the rules copy: keys in their order, and typed arrays. */
function copy(value) {
  if (value === null || typeof value !== 'object') {
    if (typeof value === 'function') throw new TypeError('A function cannot be copied');
    return value;
  }
  if (Array.isArray(value)) return value.map(copy);
  if (ArrayBuffer.isView(value)) return value.slice();
  if (value instanceof Map) return new Map([...value].map(copy));
  if (value instanceof Set) return new Set([...value].map(copy));
  return Object.fromEntries(Object.entries(value).map(([key, each]) => [key, copy(each)]));
}

globalThis.structuredClone ??= copy;
if (globalThis.ENGINE_JOB.exact) {
  exactMath.installExactMath();
  // Whatever is left of the engine's own may not be reached at all.
  for (const name of Object.getOwnPropertyNames(Math)) {
    if (typeof Math[name] !== 'function' || SAFE.includes(name) || Math[name] === exactMath[name]) continue;
    Math[name] = () => { throw new Error(`Math.${name} is the engine's own: add it to exactMath.js`); };
  }
}
