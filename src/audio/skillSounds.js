// What a skill sounds like as it is cast, as data: a few layers for the audio system to
// play. The damage type gives the voice, the shape its movement, and each class has a
// note of its own, so that a class is heard as well as seen.

import { CLASSES } from '../game/content/index.js';

const LOWEST = 130.8;
const SCALE = [0, 3, 5, 7, 10]; // five notes that go together whichever sound at once
const FAST = ['dash', 'leap', 'blink', 'shadow'];
/** The MP or Stamina from which a skill is one of the big ones. */
const BIG_COST = 20;

const semitones = (root, steps) => root * 2 ** (steps / 12);

/** The note a class is known by. A skill of no class has the lowest. */
export function noteOf(cls) {
  const at = Math.max(0, Object.keys(CLASSES).indexOf(cls));
  return semitones(LOWEST, SCALE[at % 5] + 12 * (Math.floor(at / 5) % 3));
}

/** The voice of each damage type. */
const VOICES = {
  fire: (note) => [
    { noise: true, filterType: 'lowpass', freq: 420, endFreq: 1500, duration: 0.34, gain: 0.2, attack: 0.05 },
    { type: 'sawtooth', freq: note, endFreq: note / 2, duration: 0.24, gain: 0.07 },
  ],
  shock: (note) => [
    { type: 'square', freq: note * 6, endFreq: note, duration: 0.09, gain: 0.08 },
    { noise: true, filterType: 'highpass', freq: 2600, duration: 0.12, gain: 0.12 },
  ],
  toxic: (note) => [
    { type: 'sine', freq: note * 1.5, endFreq: note * 2.6, duration: 0.16, gain: 0.14 },
    { type: 'sine', freq: note, endFreq: note * 2, duration: 0.14, gain: 0.11, delay: 0.09 },
  ],
  emotional: (note) => [
    { type: 'sine', freq: note * 2, endFreq: note * 1.9, duration: 0.36, gain: 0.12, attack: 0.04 },
    { type: 'sine', freq: semitones(note * 2, 3), endFreq: semitones(note * 2, 2), duration: 0.36, gain: 0.1, attack: 0.06 },
  ],
  sharp: (note) => [
    { noise: true, filterType: 'highpass', freq: 2800, endFreq: 6200, duration: 0.1, gain: 0.15 },
    { type: 'triangle', freq: note * 7, endFreq: note * 4, duration: 0.1, gain: 0.07 },
  ],
  blunt: (note) => [
    { type: 'triangle', freq: note, endFreq: note / 3, duration: 0.2, gain: 0.22 },
    { noise: true, filterType: 'lowpass', freq: 720, endFreq: 220, duration: 0.14, gain: 0.16 },
  ],
};

/** A skill that hurts nobody rises, on its class's own chord. */
const KIND_VOICE = (note) => [0, 7, 12].map((steps, i) => ({
  type: 'sine', freq: semitones(note * 2, steps), duration: 0.26, gain: 0.1, delay: i * 0.055, attack: 0.02,
}));

function movement(shape, note) {
  if (FAST.includes(shape.kind)) {
    return [{ noise: true, filterType: 'bandpass', freq: 380, endFreq: 2400, q: 1.6, duration: 0.15, gain: 0.16 }];
  }
  if (shape.kind === 'wave' || shape.wall) {
    return [{ type: 'sine', freq: note * 0.8, endFreq: 38, duration: 0.5, gain: 0.24, attack: 0.03 }];
  }
  if (shape.kind === 'beam') return [{ type: 'sawtooth', freq: note * 3, endFreq: note * 2.8, duration: 0.22, gain: 0.06 }];
  if (shape.duration) return [{ type: 'triangle', freq: note, endFreq: note * 1.01, duration: 0.6, gain: 0.08, attack: 0.15 }];
  return [];
}

/** The layers of one skill's cast. */
export function castSound(skill) {
  const note = noteOf(skill.cls);
  const type = skill.effects.find(({ kind }) => kind === 'damage')?.type;
  const voice = (VOICES[type] ?? (type ? VOICES.emotional : KIND_VOICE))(note);
  const big = skill.cost >= BIG_COST
    ? [{ type: 'sawtooth', freq: note / 2, endFreq: note, duration: 0.55, gain: 0.12, attack: 0.2 }]
    : [];
  return [...movement(skill.shape, note), ...voice, ...big];
}

/** Why a skill was refused, as two short notes: the same twice for time, falling for a price. */
export function refusedSound(reason) {
  const second = reason === 'cooldown' ? 196 : 131;
  return [
    { type: 'square', freq: 196, duration: 0.05, gain: 0.05 },
    { type: 'square', freq: second, duration: 0.07, gain: 0.05, delay: 0.07 },
  ];
}

/** The other four skills are at hand: a catch turning over, up for the second bar and down for the first. */
export function swapSound(bar) {
  const [from, to] = bar === 1 ? [520, 780] : [780, 520];
  return [
    { type: 'triangle', freq: from, duration: 0.05, gain: 0.09 },
    { type: 'triangle', freq: to, duration: 0.09, gain: 0.1, delay: 0.045 },
  ];
}
