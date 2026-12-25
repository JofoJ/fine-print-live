// What a boss's moments sound like, over the sounds its own events make: a call to order
// as it comes on, a crowd that takes sides, and at the end a fall, a chord and a full house.

import { cheerSound } from './sounds.js';

const chord = (freqs, more) => freqs.map((freq, i) => ({ pan: 0, type: 'triangle', freq, gain: 0.11, duration: 1.1, attack: 0.02, ...more, delay: (more?.delay ?? 0) + i * 0.02 }));
const drum = (delay, gain = 0.42) => [
  { pan: 0, type: 'sine', freq: 112, endFreq: 38, duration: 0.4, gain, delay },
  { pan: 0, noise: true, filterType: 'lowpass', freq: 900, endFreq: 160, q: 0.8, duration: 0.18, gain: gain * 0.4, delay },
];
const later = (layers, delay) => layers.map((layer) => ({ ...layer, delay: (layer.delay ?? 0) + delay }));

export const BOSS_SOUNDS = Object.freeze({
  // Two knocks, and a low chord that does not settle.
  enters: () => [...drum(0), ...drum(0.26), ...chord([110, 165, 233], { type: 'sawtooth', gain: 0.055, delay: 0.5, duration: 1.2 }), ...later(cheerSound(0.75), 0.55)],
  phase: () => later(cheerSound(0.6), 0.25),
  // It comes down as the picture does, and then the house does.
  defeated: () => [
    ...drum(1.25, 0.55),
    ...chord([262, 330, 392, 523], { delay: 1.35, duration: 1.6 }),
    ...chord([349, 440, 523, 698], { delay: 1.75, duration: 1.8, gain: 0.09 }),
    ...later(cheerSound(1), 1.3), ...later(cheerSound(1), 2.1), ...later(cheerSound(0.7), 3),
  ],
});
