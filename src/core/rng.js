// Deterministic seedable random numbers for dungeon generation, AI variation,
// and repeatable tests. All functions are pure and usable from Node and browser.

export function hashSeed(seed) {
  const text = String(seed ?? '');
  let hash = 2166136261 >>> 0;
  for (let i = 0; i < text.length; i += 1) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  hash ^= hash >>> 16;
  hash = Math.imul(hash, 0x85ebca6b);
  hash ^= hash >>> 13;
  hash = Math.imul(hash, 0xc2b2ae35);
  hash ^= hash >>> 16;
  return (hash >>> 0) || 0x9e3779b9;
}

export function normalizeSeed(seed) {
  if (typeof seed === 'number' && Number.isFinite(seed)) {
    return (Math.trunc(seed) >>> 0) || 0x9e3779b9;
  }
  if (seed === undefined || seed === null || seed === '') {
    return hashSeed('torchlight-depths');
  }
  return hashSeed(seed);
}

export function deriveSeed(baseSeed, ...parts) {
  let seed = normalizeSeed(baseSeed);
  for (const part of parts) {
    seed = hashSeed(`${seed}:${String(part)}`);
  }
  return seed;
}

export function randomSeed() {
  if (typeof globalThis.crypto?.getRandomValues === 'function') {
    const buffer = new Uint32Array(1);
    globalThis.crypto.getRandomValues(buffer);
    return (buffer[0] >>> 0) || 0x9e3779b9;
  }
  return ((Date.now() ^ Math.floor(Math.random() * 0xffffffff)) >>> 0) || 0x9e3779b9;
}

export class RNG {
  constructor(seed) {
    this.seed = normalizeSeed(seed);
    this.state = this.seed;
  }

  /** Uniform float in [0, 1). */
  next() {
    this.state = (this.state + 0x6d2b79f5) >>> 0;
    let value = this.state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  }

  float(min = 0, max = 1) {
    if (max < min) [min, max] = [max, min];
    return min + (max - min) * this.next();
  }

  /** Integer in [min, max], inclusive. */
  int(min, max) {
    const lo = Math.ceil(Math.min(min, max));
    const hi = Math.floor(Math.max(min, max));
    return lo + Math.floor(this.next() * (hi - lo + 1));
  }

  chance(probability) {
    return this.next() < probability;
  }

  pick(items) {
    if (!items || items.length === 0) return undefined;
    return items[this.int(0, items.length - 1)];
  }

  /** Fisher-Yates shuffle; returns a new array and leaves the input untouched. */
  shuffle(items) {
    const copy = Array.from(items);
    for (let i = copy.length - 1; i > 0; i -= 1) {
      const j = this.int(0, i);
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }

  /** A new independent stream derived from this seed and the current state. */
  fork(label = 'fork') {
    return new RNG(hashSeed(`${this.seed}:${this.state}:${label}`));
  }

  snapshot() {
    return { seed: this.seed, state: this.state };
  }
}
