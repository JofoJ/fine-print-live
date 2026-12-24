// How each material of render/madeOf.js sounds as it comes apart, under the thump of the
// kill. All of it is quiet: it says what broke, and a room has many to break.

const hiss = (filterType, freq, rest) => ({ noise: true, filterType, freq, ...rest });
/** The same small sound a few times, each a little on from the last. */
const several = (count, gap, make) => Array.from({ length: count }, (_, i) => ({ ...make(i), delay: 0.03 + i * gap }));

const rustle = (freq) => several(3, 0.07, (i) => hiss('highpass', freq + i * 500, { duration: 0.09, gain: 0.085, attack: 0.02 }));
const tinkle = (freqs) => several(freqs.length, 0.045, (i) => ({ type: 'triangle', freq: freqs[i], duration: 0.13, gain: 0.055 }));
const clank = several(3, 0.07, (i) => ({ type: 'square', freq: [1240, 910, 1510][i], endFreq: [1180, 880, 1450][i], duration: 0.08, gain: 0.03 }));
const splash = [hiss('bandpass', 900, { endFreq: 2400, q: 0.8, duration: 0.28, gain: 0.13, attack: 0.02 })];
const crack = several(2, 0.05, (i) => hiss('bandpass', 1500 - i * 500, { endFreq: 500, q: 1.4, duration: 0.07, gain: 0.15 }));

export const MADE_OF_SOUNDS = Object.freeze({
  cloth: [hiss('lowpass', 1300, { endFreq: 400, duration: 0.14, gain: 0.1 })],
  paper: rustle(2600),
  metal: clank,
  machine: [...clank, { type: 'sawtooth', freq: 640, endFreq: 70, duration: 0.42, gain: 0.05, delay: 0.05 }],
  plush: [hiss('lowpass', 700, { endFreq: 260, duration: 0.24, gain: 0.17, attack: 0.03 })],
  food: [{ type: 'sine', freq: 320, endFreq: 95, duration: 0.16, gain: 0.13 }, hiss('lowpass', 900, { endFreq: 300, duration: 0.16, gain: 0.12, delay: 0.04 })],
  ice: tinkle([1865, 2489, 2093, 3136]),
  ink: [{ type: 'sine', freq: 210, endFreq: 70, duration: 0.24, gain: 0.13 }, ...splash],
  wood: crack,
  glass: tinkle([2349, 3136, 2637, 3520, 2794]),
  stone: several(3, 0.08, (i) => ({ type: 'triangle', freq: 130 - i * 22, endFreq: 60, duration: 0.12, gain: 0.16 })),
  clay: [...crack, ...tinkle([1319, 1047])],
  leaves: rustle(3600),
  bones: several(5, 0.05, (i) => ({ type: 'triangle', freq: [740, 620, 830, 560, 690][i], duration: 0.045, gain: 0.09 })),
  water: splash,
  party: [...rustle(4200), ...tinkle([1047, 1319, 1568])],
  coins: tinkle([1976, 2637, 1976, 2637]),
  music: several(3, 0.09, (i) => ({ type: 'triangle', freq: [659, 554, 440][i], endFreq: [640, 530, 400][i], duration: 0.2, gain: 0.08 })),
  photos: [hiss('highpass', 3000, { duration: 0.04, gain: 0.14 }), ...rustle(2600)],
  luggage: [{ type: 'square', freq: 420, endFreq: 260, duration: 0.05, gain: 0.05 }, ...crack],
  magic: tinkle([1175, 1480, 1760, 2349]),
  fire: [hiss('lowpass', 500, { endFreq: 1900, duration: 0.32, gain: 0.14, attack: 0.03 })],
});
