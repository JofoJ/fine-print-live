// Every function of `Math` the rules may use, over many inputs, as the bits of the results.

import { RNG } from '../../src/core/rng.js';

const view = new DataView(new ArrayBuffer(8));
const bits = (value) => {
  view.setFloat64(0, value);
  return (view.getUint32(0).toString(16).padStart(8, '0') + view.getUint32(4).toString(16).padStart(8, '0'));
};

/** What each function is given, from three random numbers a call: a size, a small one and a share. */
export const FUNCTIONS = {
  sin: (a) => Math.sin(a),
  cos: (a) => Math.cos(a),
  tan: (a) => Math.tan(a),
  atan: (a) => Math.atan(a),
  atan2: (a, b) => Math.atan2(a, b),
  asin: (a, b, c) => Math.asin(c * 2 - 1),
  acos: (a, b, c) => Math.acos(c * 2 - 1),
  exp: (a, b, c) => Math.exp(c * 45 - 40),
  log: (a) => Math.log(Math.abs(a) + 1e-9),
  pow: (a, b, c) => Math.pow(Math.abs(a), c * 5 - 2),
  'pow 2': (a) => Math.pow(a, 2),
  '** 2': (a) => a ** 2,
  '** 0.5': (a) => Math.abs(a) ** 0.5,
  hypot: (a, b) => Math.hypot(a, b),
  'hypot of 3': (a, b, c) => Math.hypot(a, b, c),
  // The language says exactly what these give, so they are here to be sure of it.
  sqrt: (a) => Math.sqrt(Math.abs(a)),
  round: (a, b) => Math.round(a) + Math.round(Math.trunc(b) + 0.5) + Math.round(-0.5) + Math.round(0.49999999999999994),
  'max and min': (a, b, c) => Math.max(a, b, c) - Math.min(a, b, c) + Math.sign(b) * Math.abs(c),
  imul: (a, b) => Math.imul(a * 1e5, b * 1e5),
  '%': (a, b) => a % b,
  'text and back': (a, b, c) => Number(String(a)) + Number(b.toFixed(4)) + Number(c.toFixed(3)),
  toFixed: (a, b) => Number(b.toFixed(6).split('').reverse().join('').replace(/^\.|\.$|-/g, '')),
  'Float32Array': (a) => new Float32Array([a])[0],
};

export function mathsJob({ calls = 4000, only = Object.keys(FUNCTIONS) }) {
  return Object.fromEntries(only.map((name) => {
    const rng = new RNG(`maths ${name}`);
    const found = [];
    for (let i = 0; i < calls; i += 1) {
      const a = rng.float(-1, 1) * [1, 10, 100, 1e-3, 1e4, 7][i % 6];
      found.push(bits(FUNCTIONS[name](a, rng.float(-20, 20), rng.next())));
    }
    return [name, found.join(' ')];
  }));
}
