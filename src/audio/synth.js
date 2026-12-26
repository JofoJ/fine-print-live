// A small synthesizer that writes music into plain arrays. It needs no Web Audio, so a
// test in Node hears exactly what a player does. A loop is drawn round its own end: what
// is still ringing when it stops is added to its beginning, so there is no seam to click.

export const RATE = 22_050;
const TABLE = 2048;
const TAU = Math.PI * 2;
/** Above this a partial would come back as a wrong note. */
const HIGHEST = 9500;
const QUIET = 0.0008;

export const frequencyOf = (midi) => 440 * 2 ** ((midi - 69) / 12);

/**
 * The instruments. Each is one or more parts that sound together: `partials` are how loud
 * each harmonic is, and the rest is its shape in seconds. `sustain` is the share it falls
 * to while held, `detune` the cents of each of its strings, `sag` how many cents a held
 * note droops, and `drift` how far out of tune one note may be against the next.
 */
export const VOICES = Object.freeze({
  vibes: [
    { partials: [1], attack: 0.004, decay: 0.9, sustain: 0, release: 0.25, tremolo: { rate: 5.2, depth: 0.25 } },
    { partials: [0, 0, 0, 0.35], attack: 0.002, decay: 0.09, sustain: 0, release: 0.05 },
  ],
  keys: [{ partials: [1, 0.35, 0.12, 0.05], attack: 0.005, decay: 0.5, sustain: 0.15, release: 0.09 }],
  bass: [{ partials: [1, 0.45, 0.2, 0.08], attack: 0.006, decay: 0.45, sustain: 0.3, release: 0.06 }],
  strings: [{ partials: [1, 0.5, 0.33, 0.22, 0.14, 0.08], attack: 0.14, decay: 1, sustain: 0.8, release: 0.3, detune: [-7, 7] }],
  marimba: [
    { partials: [1], attack: 0.002, decay: 0.16, sustain: 0, release: 0.05 },
    { partials: [0, 0, 0, 0.4], attack: 0.001, decay: 0.035, sustain: 0, release: 0.02 },
  ],
  pan: [
    { partials: [1, 0.5], attack: 0.006, decay: 0.45, sustain: 0.05, release: 0.2, sag: 28 },
    { partials: [0, 0, 0.4, 0.2], attack: 0.003, decay: 0.12, sustain: 0, release: 0.05 },
  ],
  lounge: [{
    partials: [1, 0.7, 0.4, 0, 0, 0.15], attack: 0.03, decay: 1, sustain: 0.8, release: 0.12,
    detune: [-5, 5], tremolo: { rate: 4.6, depth: 0.35 },
  }],
  organ: [{
    partials: [1, 0.75, 0.45, 0.4, 0.12, 0.2, 0, 0.16], attack: 0.018, decay: 1, sustain: 0.85, release: 0.05,
    detune: [-9, 8], drift: 24, vibrato: { rate: 6.1, cents: 9 },
  }],
  glock: [{ partials: [1, 0, 0.3], attack: 0.001, decay: 0.35, sustain: 0, release: 0.2 }],
  brass: [{
    partials: [1, 0.85, 0.7, 0.5, 0.36, 0.25, 0.17, 0.1], attack: 0.022, decay: 0.25, sustain: 0.6, release: 0.07,
    detune: [-6, 6], vibrato: { rate: 5.4, cents: 7 },
  }],
  choir: [{
    partials: [1, 0.6, 0.25, 0.1, 0.05], attack: 0.16, decay: 1, sustain: 0.9, release: 0.35, detune: [-11, 0, 12],
  }],
  // A wet finger, round and round the rim.
  glass: [{ partials: [1, 0.05, 0.22, 0, 0.05], attack: 0.07, decay: 1.2, sustain: 0.75, release: 0.5, detune: [-3, 3], tremolo: { rate: 3.1, depth: 0.3 } }],
  // A kitchen: somebody with her mouth shut, a string plucked on a box, a copper pan, a spoon on a glass, and a kettle.
  hum: [{ partials: [1, 0.42, 0.1, 0.03], attack: 0.07, decay: 1, sustain: 0.85, release: 0.14, drift: 9, vibrato: { rate: 5, cents: 14 } }],
  pluck: [
    { partials: [1, 0.6, 0.35, 0.2, 0.1], attack: 0.003, decay: 0.24, sustain: 0.05, release: 0.08 },
    { partials: [0, 0, 0, 0, 0.25, 0.2], attack: 0.001, decay: 0.03, sustain: 0, release: 0.02 },
  ],
  copper: [
    { partials: [1, 0.2, 0.3, 0, 0.14], attack: 0.002, decay: 0.26, sustain: 0.04, release: 0.12, detune: [-4, 5] },
    { partials: [0, 0, 0, 0, 0, 0.2, 0, 0.25], attack: 0.001, decay: 0.05, sustain: 0, release: 0.03 },
  ],
  spoon: [
    { partials: [1, 0, 0, 0.12], attack: 0.001, decay: 0.42, sustain: 0, release: 0.25, detune: [-2, 3] },
    { partials: [0, 0, 0, 0, 0.35], attack: 0.001, decay: 0.03, sustain: 0, release: 0.02 },
  ],
  kettle: [{ partials: [1, 0.06, 0.12], attack: 0.3, decay: 1, sustain: 0.9, release: 0.3, detune: [-9, 6], vibrato: { rate: 7.3, cents: 12 } }],
  // Somebody with a tune that will not leave them, and nothing in their hands.
  whistle: [{ partials: [1, 0.07, 0.03], attack: 0.035, decay: 1, sustain: 0.85, release: 0.09, drift: 6, vibrato: { rate: 5.6, cents: 14 } }],
  horn: [{ partials: [1, 0.9, 0.75, 0.6, 0.45, 0.35, 0.25, 0.2, 0.12], attack: 0.09, decay: 1, sustain: 0.9, release: 0.3, detune: [-8, 7] }],
});

/** The drums: how long, a tone that goes from `from` to `to`, and noise between two filters. */
export const DRUMS = Object.freeze({
  kick: { seconds: 0.2, from: 125, to: 44, tone: 1, noise: 0.06, low: 3000, high: 200, decay: 0.07 },
  snare: { seconds: 0.18, from: 210, to: 165, tone: 0.35, noise: 0.8, low: 7000, high: 900, decay: 0.05 },
  brush: { seconds: 0.16, from: 0, to: 0, tone: 0, noise: 0.7, low: 6000, high: 1800, decay: 0.05, attack: 0.02 },
  hat: { seconds: 0.05, from: 0, to: 0, tone: 0, noise: 0.8, low: 10_000, high: 6000, decay: 0.014 },
  shaker: { seconds: 0.07, from: 0, to: 0, tone: 0, noise: 0.7, low: 9000, high: 4200, decay: 0.022, attack: 0.012 },
  rim: { seconds: 0.05, from: 1750, to: 1650, tone: 0.8, noise: 0.1, low: 8000, high: 1000, decay: 0.011 },
  tick: { seconds: 0.03, from: 2900, to: 2500, tone: 0.4, noise: 0.6, low: 9000, high: 2500, decay: 0.006 },
  bell: { seconds: 0.09, from: 565, to: 560, tone: 0.8, noise: 0.05, low: 6000, high: 800, decay: 0.035, square: true },
  conga: { seconds: 0.18, from: 255, to: 205, tone: 1, noise: 0.08, low: 3000, high: 500, decay: 0.05 },
  tumba: { seconds: 0.22, from: 178, to: 145, tone: 1, noise: 0.06, low: 2500, high: 400, decay: 0.07 },
  drip: { seconds: 0.11, from: 760, to: 1500, tone: 0.9, noise: 0.02, low: 6000, high: 600, decay: 0.028 },
  // A copper pot and a wooden spoon, a knife on a board, and a lid put down.
  pot: { seconds: 0.26, from: 262, to: 186, tone: 1, noise: 0.12, low: 3200, high: 400, decay: 0.075 },
  board: { seconds: 0.07, from: 690, to: 450, tone: 0.9, noise: 0.4, low: 5200, high: 900, decay: 0.015 },
  lid: { seconds: 1.1, from: 1330, to: 1310, tone: 0.22, noise: 0.6, low: 8500, high: 2600, decay: 0.3, square: true },
  // A good many people, nearly together.
  clap: { seconds: 0.15, from: 0, to: 0, tone: 0, noise: 0.9, low: 4600, high: 900, decay: 0.03, attack: 0.007 },
  crash: { seconds: 1.3, from: 0, to: 0, tone: 0, noise: 0.8, low: 9500, high: 3200, decay: 0.38 },
});

const tables = new Map();

/** One turn of a wave with these harmonics, leaving out those too high to be heard as they are. */
function tableOf(partials, frequency) {
  const count = Math.min(partials.length, Math.max(1, Math.floor(HIGHEST / frequency)));
  const key = `${partials.join()}:${count}`;
  if (tables.has(key)) return tables.get(key);
  const table = new Float32Array(TABLE + 1);
  for (let k = 0; k < count; k += 1) {
    if (partials[k] === 0) continue;
    for (let i = 0; i <= TABLE; i += 1) table[i] += partials[k] * Math.sin((TAU * (k + 1) * i) / TABLE);
  }
  tables.set(key, table);
  return table;
}

/** White noise from its own little generator. The game's seeded ones are not for sound. */
export function noiseSource(seed = 0x1234567) {
  let state = seed >>> 0;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return (state / 0xffffffff) * 2 - 1;
  };
}

/** How far out of tune the nth note is, from -1 to 1. */
const waver = (n) => Math.sin(n * 2.399 + 0.6) * 0.7 + Math.sin(n * 5.1) * 0.3;

function addPart(out, part, { start, seconds, midi, gain, index }) {
  const { partials, attack, decay, sustain, release, detune = [0], vibrato = null, tremolo = null, sag = 0, drift = 0 } = part;
  const hold = Math.max(attack, seconds);
  const total = Math.ceil((hold + release) * RATE);
  const attackFrames = Math.max(1, Math.round(attack * RATE));
  const holdFrames = Math.round(hold * RATE);
  const falling = Math.exp(-1 / (decay * RATE));
  const leaving = Math.exp(-4.6 / (release * RATE));
  const from = Math.round(start * RATE);
  const share = gain / detune.length;
  for (const cents of detune) {
    const tuned = frequencyOf(midi + (cents + drift * waver(index)) / 100);
    const table = tableOf(partials, tuned);
    const step = (tuned * TABLE) / RATE;
    // It may start anywhere in its wave: the attack starts from silence.
    let phase = (((index * 0.37 + cents * 0.013) % 1) + 1) % 1 * TABLE;
    let body = 1;
    let ending = 1;
    let bent = 1;
    let shake = 1;
    for (let i = 0; i < total; i += 1) {
      if ((i & 63) === 0) {
        const t = i / RATE;
        const wobble = vibrato ? vibrato.cents * Math.sin(TAU * vibrato.rate * t) * Math.min(1, t * 4) : 0;
        bent = 2 ** ((wobble - sag * Math.min(1, t / hold) ** 2) / 1200);
      }
      if (tremolo && (i & 15) === 0) shake = 1 - tremolo.depth * (0.5 - 0.5 * Math.cos((TAU * tremolo.rate * i) / RATE));
      let level = i < attackFrames ? i / attackFrames : sustain + (1 - sustain) * body;
      if (i >= attackFrames) body *= falling;
      if (i >= holdFrames) {
        ending *= leaving;
        level *= ending * (1 - (i - holdFrames) / (total - holdFrames));
      }
      if (i > attackFrames && level < QUIET) break;
      const at = phase | 0;
      const wave = table[at] + (table[at + 1] - table[at]) * (phase - at);
      out[(from + i) % out.length] += wave * level * shake * share;
      phase += step * bent;
      while (phase >= TABLE) phase -= TABLE;
    }
  }
}

const drumHits = new Map();

function drumHit(kind) {
  if (drumHits.has(kind)) return drumHits.get(kind);
  const { seconds, from, to, tone, noise, low, high, decay, attack = 0.001, square = false } = DRUMS[kind];
  const hit = new Float32Array(Math.ceil(seconds * RATE));
  const next = noiseSource(0x51ed + kind.length * 7919 + kind.charCodeAt(0));
  const lowBy = 1 - Math.exp((-TAU * low) / RATE);
  const highBy = 1 - Math.exp((-TAU * high) / RATE);
  let [smooth, slow, phase] = [0, 0, 0];
  for (let i = 0; i < hit.length; i += 1) {
    const t = i / RATE;
    smooth += (next() - smooth) * lowBy;
    slow += (smooth - slow) * highBy;
    phase += (TAU * (to + (from - to) * Math.exp(-t / 0.03))) / RATE;
    const wave = Math.sin(phase) + (square ? Math.sin(phase * 3) / 3 : 0);
    const level = Math.min(1, t / attack) * Math.exp(-t / decay) * (1 - i / hit.length);
    hit[i] = (tone * wave + noise * (smooth - slow)) * level;
  }
  drumHits.set(kind, hit);
  return hit;
}

function addNote(out, note, index) {
  if (note.drum) {
    const hit = drumHit(note.drum);
    const from = Math.round(note.start * RATE);
    for (let i = 0; i < hit.length; i += 1) out[(from + i) % out.length] += hit[i] * note.gain;
    return;
  }
  for (const part of VOICES[note.voice]) addPart(out, part, { ...note, index });
}

/** How loud an array is: its root mean square and its highest point. */
export function measure(data) {
  let [sum, peak] = [0, 0];
  for (const value of data) {
    sum += value * value;
    peak = Math.max(peak, Math.abs(value));
  }
  return { rms: Math.sqrt(sum / Math.max(1, data.length)), peak };
}

/**
 * Draw a loop a little at a time, so that a page can do it between two frames. `notes` are
 * { start, seconds, midi, voice, gain } or { start, drum, gain }, in seconds. The whole is
 * then set to a loudness of `rms`, or less if its highest point would pass `ceiling`.
 */
export function createLoop({ notes, seconds, rms, ceiling = 0.8 }) {
  const data = new Float32Array(Math.round(seconds * RATE));
  let next = 0;
  let done = false;
  return {
    data,
    get done() { return done; },
    /** Draw this many notes more. True once the loop is whole. */
    draw(count = Infinity) {
      for (let i = 0; i < count && next < notes.length; i += 1, next += 1) addNote(data, notes[next], next);
      if (next < notes.length || done) return done;
      const loud = measure(data);
      const factor = loud.rms > 0 ? Math.min(rms / loud.rms, ceiling / loud.peak) : 0;
      for (let i = 0; i < data.length; i += 1) data[i] *= factor;
      done = true;
      return done;
    },
  };
}
