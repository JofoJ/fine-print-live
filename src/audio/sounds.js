// What each thing in the game sounds like, as data: a function of the event that gives the
// layers for the audio system to play together. A layer is a tone, or `noise` through a
// filter; a `gain` of 0.3 is a solid hit. What a fight is made of, so a swing, a hit, a kill
// and a combo, is told apart by weapon, damage type and weight. Skills have their own file.

const semitones = (root, steps) => root * 2 ** (steps / 12);
const noise = (filterType, freq, rest) => ({ noise: true, filterType, freq, ...rest });

/** Notes one after another, the last one held. */
function notes(freqs, { gap = 0.09, gain = 0.12, type = 'triangle', hold = 0.4 } = {}) {
  return freqs.map((freq, i) => ({
    pan: 0, type, freq, gain, delay: i * gap, duration: i === freqs.length - 1 ? hold : gap * 1.6,
  }));
}

// ---- Swings ------------------------------------------------------------------------

/** The air each kind of weapon moves. A monster's swing is the plain one. */
const SWINGS = {
  fists: (heavy) => [noise('bandpass', heavy ? 620 : 820, { endFreq: 260, q: 1.1, duration: heavy ? 0.15 : 0.09, gain: heavy ? 0.16 : 0.11 })],
  blade: (heavy) => [
    noise('bandpass', heavy ? 1900 : 2500, { endFreq: heavy ? 600 : 900, q: 1.8, duration: heavy ? 0.2 : 0.13, gain: heavy ? 0.2 : 0.15 }),
    { type: 'triangle', freq: heavy ? 2300 : 2900, endFreq: heavy ? 1500 : 2100, duration: 0.09, gain: 0.022 },
  ],
  heavy: (heavy) => [
    noise('bandpass', heavy ? 420 : 520, { endFreq: 130, q: 1.2, duration: heavy ? 0.34 : 0.25, gain: heavy ? 0.3 : 0.23, attack: 0.05 }),
    { type: 'sine', freq: heavy ? 95 : 115, endFreq: 48, duration: heavy ? 0.28 : 0.2, gain: 0.12, attack: 0.05 },
  ],
  spear: (heavy) => [noise('bandpass', 1300, { endFreq: heavy ? 3600 : 3000, q: 2.4, duration: heavy ? 0.15 : 0.1, gain: heavy ? 0.22 : 0.17 })],
  plain: (heavy) => [noise('bandpass', heavy ? 700 : 950, { endFreq: 320, q: 1.4, duration: heavy ? 0.2 : 0.14, gain: heavy ? 0.17 : 0.13 })],
};

/** A swing that landed is only its air: the hit is heard on its own. */
export const swingSound = (kind, heavy) => (SWINGS[kind] ?? SWINGS.plain)(heavy);

const swingShot = ({ heavy }) => [
  { type: 'triangle', freq: heavy ? 520 : 720, endFreq: heavy ? 180 : 300, duration: heavy ? 0.16 : 0.1, gain: heavy ? 0.17 : 0.13 },
  noise('bandpass', 1700, { endFreq: 700, q: 1.3, duration: 0.09, gain: 0.09 }),
];

// ---- Hits --------------------------------------------------------------------------

/** What each damage type adds to the thump of a hit, and how much of the thump it has. */
const TYPES = {
  blunt: { thump: 1, layers: [noise('lowpass', 1100, { endFreq: 300, duration: 0.09, gain: 0.2 })] },
  sharp: {
    thump: 0.7,
    layers: [
      noise('highpass', 2600, { endFreq: 5200, duration: 0.07, gain: 0.17 }),
      { type: 'triangle', freq: 1150, endFreq: 420, duration: 0.06, gain: 0.08 },
    ],
  },
  fire: { thump: 0.65, layers: [noise('lowpass', 600, { endFreq: 2400, duration: 0.2, gain: 0.24, attack: 0.02 })] },
  shock: {
    thump: 0.45,
    layers: [
      { type: 'square', freq: 1900, endFreq: 240, duration: 0.07, gain: 0.07 },
      noise('highpass', 3200, { duration: 0.11, gain: 0.15 }),
    ],
  },
  toxic: {
    thump: 0.5,
    layers: [
      { type: 'sine', freq: 190, endFreq: 420, duration: 0.11, gain: 0.17 },
      noise('bandpass', 700, { endFreq: 350, q: 1.5, duration: 0.12, gain: 0.13 }),
    ],
  },
  emotional: {
    thump: 0.4,
    layers: [
      { type: 'sine', freq: 440, endFreq: 415, duration: 0.24, gain: 0.11 },
      { type: 'sine', freq: 466, endFreq: 415, duration: 0.24, gain: 0.09 },
    ],
  },
};

/** What a status does as it ticks is hardly heard. */
const TICK = [noise('lowpass', 700, { duration: 0.06, gain: 0.05 })];

export function hitSound({ type, heavy = false, crit = false, dot = false }) {
  if (dot) return TICK;
  const { thump, layers } = TYPES[type] ?? TYPES.blunt;
  const weight = heavy ? 1.35 : 1;
  return [
    { type: 'triangle', freq: heavy ? 165 : 215, endFreq: heavy ? 48 : 75, duration: heavy ? 0.2 : 0.12, gain: 0.3 * thump * weight },
    ...layers.map((layer) => ({ ...layer, gain: layer.gain * weight })),
    ...(crit ? [
      { type: 'triangle', freq: 1900, endFreq: 2750, duration: 0.16, gain: 0.13 },
      { type: 'sine', freq: 90, endFreq: 42, duration: 0.24, gain: 0.32 },
    ] : []),
  ];
}

/** A kill: something gives way, and then a small rise that says it counted. */
export function killSound({ boss = false, overkill = false, heavy = false }) {
  if (boss) {
    return [
      { type: 'sine', freq: 120, endFreq: 30, duration: 1.1, gain: 0.55 },
      noise('lowpass', 2600, { endFreq: 160, duration: 0.9, gain: 0.4 }),
      ...[220, 277, 330, 440].map((freq, i) => ({ type: 'triangle', freq, duration: 1.3, gain: 0.1, delay: 0.12 + i * 0.03, attack: 0.02 })),
    ];
  }
  const big = heavy || overkill;
  return [
    { type: 'triangle', freq: big ? 150 : 185, endFreq: 40, duration: big ? 0.3 : 0.2, gain: big ? 0.42 : 0.34 },
    noise('lowpass', big ? 2600 : 1900, { endFreq: 260, duration: big ? 0.24 : 0.16, gain: big ? 0.32 : 0.25 }),
    { type: 'triangle', freq: 520, endFreq: 1040, duration: 0.09, gain: 0.08, delay: 0.05 },
    ...(overkill ? [
      { type: 'sine', freq: 78, endFreq: 28, duration: 0.55, gain: 0.45 },
      noise('highpass', 1800, { endFreq: 5200, duration: 0.32, gain: 0.13, delay: 0.03 }),
      { type: 'triangle', freq: 1040, endFreq: 1560, duration: 0.2, gain: 0.08, delay: 0.12 },
    ] : []),
  ];
}

/** The two things that met in each combo, by what they sound like. */
const REACTIONS = {
  conducted: [{ type: 'square', freq: 2600, endFreq: 180, duration: 0.2, gain: 0.07 }, noise('highpass', 2600, { duration: 0.28, gain: 0.2 })],
  steamed: [noise('highpass', 1500, { endFreq: 5500, duration: 0.5, gain: 0.24, attack: 0.03 })],
  flare_up: [noise('lowpass', 400, { endFreq: 3800, duration: 0.42, gain: 0.36, attack: 0.05 })],
  reopened: [noise('highpass', 3000, { endFreq: 6500, duration: 0.09, gain: 0.2 }), noise('highpass', 2400, { endFreq: 5200, duration: 0.1, gain: 0.17, delay: 0.08 })],
  kicked_while_down: [{ type: 'triangle', freq: 130, endFreq: 36, duration: 0.3, gain: 0.45 }],
  piling_on: [{ type: 'sine', freq: 622, endFreq: 466, duration: 0.42, gain: 0.13 }, { type: 'sine', freq: 659, endFreq: 466, duration: 0.42, gain: 0.1 }],
  infected: [{ type: 'sine', freq: 150, endFreq: 560, duration: 0.26, gain: 0.2 }],
  overdose: [{ type: 'sine', freq: 140, endFreq: 700, duration: 0.2, gain: 0.18 }, { type: 'sine', freq: 180, endFreq: 900, duration: 0.2, gain: 0.14, delay: 0.1 }],
};

/** Every combo ends on the same three notes up, so that one is known for a combo whatever it was. */
export const comboSound = (id) => [
  ...(REACTIONS[id] ?? []),
  ...[0, 7, 12].map((steps, i) => ({ type: 'triangle', freq: semitones(587, steps), duration: i === 2 ? 0.3 : 0.1, gain: 0.13, delay: 0.03 + i * 0.055 })),
];

// ---- Everything else, by its event -------------------------------------------------

const dodge = () => [noise('bandpass', 600, { endFreq: 260, q: 1.1, duration: 0.22, gain: 0.14 })];
const torch = () => [noise('bandpass', 820, { endFreq: 420, q: 1.2, duration: 0.16, gain: 0.1 })];
const zap = () => [
  noise('highpass', 1500, { duration: 0.1, gain: 0.16 }),
  { type: 'square', freq: 760, endFreq: 280, duration: 0.1, gain: 0.07 },
];

const WINDUPS = {
  rat: [{ type: 'square', freq: 980, endFreq: 1420, duration: 0.12, gain: 0.07 }],
  slime: [{ type: 'sine', freq: 190, endFreq: 290, duration: 0.18, gain: 0.1 }],
};

export const SOUNDS = Object.freeze({
  footstep: ({ speedFraction }) => {
    const gain = 0.075 + Math.max(0.25, Math.min(1, Number(speedFraction) || 0.6)) * 0.055;
    return [
      noise('bandpass', 210, { q: 1.1, duration: 0.07, gain }),
      { freq: 92, endFreq: 58, duration: 0.06, gain: gain * 0.6 },
    ];
  },
  swingShot,
  dodge,
  torchSweep: torch,
  torchRecoil: torch,
  trapTriggered: zap,
  blocked: () => [
    { type: 'square', freq: 520, endFreq: 360, duration: 0.09, gain: 0.1 },
    noise('highpass', 1800, { q: 0.8, duration: 0.08, gain: 0.12 }),
  ],
  guardBroken: () => [
    { type: 'sawtooth', freq: 240, endFreq: 70, duration: 0.26, gain: 0.2 },
    noise('bandpass', 1400, { duration: 0.18, gain: 0.2 }),
  ],
  contestantHit: ({ dot }) => (dot ? [noise('lowpass', 520, { duration: 0.1, gain: 0.08 })] : [
    noise('lowpass', 620, { endFreq: 240, duration: 0.17, gain: 0.32 }),
    { freq: 105, endFreq: 46, duration: 0.22, gain: 0.34 },
    { type: 'square', freq: 175, endFreq: 120, duration: 0.09, gain: 0.05 },
  ]),
  enemyWindup: ({ kind }) => WINDUPS[kind] ?? [
    { type: 'triangle', freq: 190, endFreq: 140, duration: 0.2, gain: 0.1 },
    noise('bandpass', 620, { q: 1, duration: 0.14, gain: 0.06 }),
  ],
  enemySwing: ({ hit, kind }) => [
    noise('bandpass', kind === 'rat' ? 1500 : 520, { endFreq: 240, q: 1.2, duration: 0.14, gain: hit ? 0.14 : 0.09 }),
  ],
  slimeHop: () => [{ freq: 210, endFreq: 340, duration: 0.12, gain: 0.08 }],
  slimeSplit: () => [
    noise('bandpass', 420, { endFreq: 180, duration: 0.22, gain: 0.18 }),
    { freq: 280, endFreq: 120, duration: 0.18, gain: 0.1 },
  ],
  bossWindup: () => [
    { type: 'sawtooth', freq: 84, endFreq: 60, duration: 0.34, gain: 0.16 },
    noise('lowpass', 420, { q: 0.7, duration: 0.3, gain: 0.12 }),
  ],
  bossPhase: () => [
    { type: 'sawtooth', freq: 130, endFreq: 44, duration: 0.8, gain: 0.24 },
    { type: 'sawtooth', freq: 137, endFreq: 46, duration: 0.8, gain: 0.18 },
    noise('bandpass', 900, { endFreq: 220, q: 0.8, duration: 0.7, gain: 0.3 }),
  ],
  contestantDied: () => [
    { type: 'sawtooth', freq: 240, endFreq: 52, duration: 0.85, gain: 0.2 },
    noise('lowpass', 480, { q: 0.7, duration: 0.6, gain: 0.2 }),
  ],

  // The room.
  roomLive: () => [
    { pan: 0, type: 'triangle', freq: 98, endFreq: 49, duration: 0.5, gain: 0.34 },
    noise('bandpass', 300, { pan: 0, endFreq: 2600, q: 1.1, duration: 0.45, gain: 0.16, attack: 0.3 }),
  ],
  roomCleared: () => notes([392, 523, 659, 784], { gap: 0.1, gain: 0.13, hold: 0.6 }),
  floorCleared: () => notes([523, 659, 784, 1047, 784, 1047], { gap: 0.13, gain: 0.14, hold: 0.9 }),
  chestOpened: () => [
    noise('bandpass', 420, { endFreq: 240, q: 1.1, duration: 0.26, gain: 0.16 }),
    { type: 'triangle', freq: 130, endFreq: 88, duration: 0.2, gain: 0.14 },
  ],
  coinCollected: () => [
    { freq: 1180, endFreq: 1620, duration: 0.09, gain: 0.1 },
    { type: 'triangle', freq: 1760, duration: 0.07, gain: 0.06, delay: 0.035 },
  ],
  itemPicked: () => [{ freq: 520, endFreq: 760, duration: 0.12, gain: 0.09 }],
  itemStarted: () => [
    { freq: 240, endFreq: 180, duration: 0.16, gain: 0.1 },
    noise('bandpass', 520, { q: 1.2, duration: 0.14, gain: 0.08 }),
  ],
  restored: () => [{ freq: 660, endFreq: 990, duration: 0.2, gain: 0.09 }],
  keyCollected: () => [{ freq: 880, duration: 0.14, gain: 0.1 }, { freq: 1320, duration: 0.18, gain: 0.09, delay: 0.07 }],
  keySpawned: () => [{ freq: 880, duration: 0.14, gain: 0.1 }, { freq: 1320, duration: 0.18, gain: 0.09, delay: 0.07 }],
  doorOpened: () => [noise('bandpass', 360, { endFreq: 190, q: 1.2, duration: 0.22, gain: 0.11 })],
  doorUnlocked: () => [
    { type: 'triangle', freq: 420, endFreq: 620, duration: 0.12, gain: 0.12 },
    { freq: 840, duration: 0.2, gain: 0.08, delay: 0.08 },
  ],
  doorLocked: () => [{ type: 'square', freq: 160, endFreq: 110, duration: 0.12, gain: 0.12 }],
  stairsReached: () => [
    { freq: 520, endFreq: 210, duration: 0.34, gain: 0.12 },
    noise('lowpass', 600, { q: 0.7, duration: 0.28, gain: 0.08 }),
  ],

  // What a contestant is given.
  levelUp: () => [
    ...notes([392, 523, 659, 784, 1047], { gap: 0.075, gain: 0.15, hold: 0.7 }),
    { pan: 0, freq: 131, endFreq: 262, duration: 0.45, gain: 0.2 },
    noise('highpass', 4000, { pan: 0, endFreq: 8000, duration: 0.7, gain: 0.05, attack: 0.3, delay: 0.2 }),
  ],
  gearFound: () => [
    { pan: 0, type: 'triangle', freq: 1175, duration: 0.5, gain: 0.12 },
    { pan: 0, type: 'triangle', freq: 1760, duration: 0.6, gain: 0.1, delay: 0.08 },
    { pan: 0, freq: 2349, duration: 0.5, gain: 0.05, delay: 0.16 },
    noise('highpass', 3500, { pan: 0, duration: 0.06, gain: 0.14 }),
  ],
  // The crowd of a season: how it voted, what it sent, and a sponsor's dare.
  voteClosed: ({ side }) => notes(side === 'help' ? [523, 659, 784] : [392, 330, 262], { gap: 0.09, gain: 0.11, hold: 0.4 }),
  crowdActed: ({ side }) => (side === 'help' ? notes([784, 988, 1175], { gap: 0.05, gain: 0.12, hold: 0.5 }) : [
    { pan: 0, type: 'square', freq: 150, endFreq: 82, duration: 0.7, gain: 0.1, attack: 0.03 },
    { pan: 0, type: 'square', freq: 159, endFreq: 87, duration: 0.7, gain: 0.08, attack: 0.03 },
  ]),
  dareMade: () => notes([880, 880, 1175], { gap: 0.1, gain: 0.08, hold: 0.2 }),
  dareMet: () => notes([784, 1047, 1319, 1568], { gap: 0.06, gain: 0.12, hold: 0.5 }),
  // An Encore: it is full, it begins, and each blow of it.
  encoreReady: () => [
    ...notes([659, 880, 1109, 1319], { gap: 0.07, gain: 0.12, hold: 0.6 }),
    noise('highpass', 5000, { pan: 0, endFreq: 9000, duration: 0.6, gain: 0.04, attack: 0.3 }),
  ],
  encoreBegan: () => [
    ...[0, 7, 12, 16].map((steps) => ({ type: 'triangle', freq: semitones(196, steps), endFreq: semitones(392, steps), duration: 0.35, gain: 0.11, attack: 0.15 })),
    noise('bandpass', 400, { endFreq: 4200, q: 0.9, duration: 0.32, gain: 0.2, attack: 0.25 }),
  ],
  encoreLanded: ({ act }) => ({
    lightning: [
      noise('highpass', 1800, { duration: 0.3, gain: 0.3 }),
      { type: 'square', freq: 1700, endFreq: 120, duration: 0.18, gain: 0.1 },
      { type: 'sine', freq: 90, endFreq: 34, duration: 0.6, gain: 0.34 },
    ],
    verdict: [
      { type: 'triangle', freq: 220, endFreq: 208, duration: 0.7, gain: 0.2 },
      { type: 'square', freq: 880, endFreq: 830, duration: 0.25, gain: 0.05 },
      noise('lowpass', 700, { endFreq: 160, duration: 0.2, gain: 0.26 }),
    ],
    curtain: [
      noise('highpass', 2600, { endFreq: 6400, duration: 0.09, gain: 0.2 }),
      { type: 'triangle', freq: 1500, endFreq: 520, duration: 0.08, gain: 0.1 },
    ],
    shells: [
      { type: 'triangle', freq: 120, endFreq: 36, duration: 0.3, gain: 0.3 },
      noise('lowpass', 900, { endFreq: 240, q: 0.7, duration: 0.24, gain: 0.2 }),
    ],
  }[act] ?? [
    { type: 'sine', freq: 110, endFreq: 30, duration: 0.7, gain: 0.42 },
    noise('lowpass', 1400, { endFreq: 180, q: 0.7, duration: 0.5, gain: 0.3 }),
  ]),
  // Set down, and then a tick of the fuse.
  crateLeft: () => [
    { type: 'triangle', freq: 150, endFreq: 80, duration: 0.09, gain: 0.16 },
    noise('bandpass', 1800, { endFreq: 2600, duration: 0.3, gain: 0.05 }),
  ],
  encoreRefused: () => [{ type: 'square', freq: 170, endFreq: 120, duration: 0.1, gain: 0.08 }],
  milestoneReached: () => notes([523, 659, 784, 1047]),
  sponsorOffer: () => notes([587, 880]),
  sponsorSigned: () => notes([440, 554, 659, 880]),
  sponsorDelivery: () => notes([784, 988]),
  parcelGranted: () => notes([659, 784]),
  // Only the paper: the panel shows what is in it one at a time, and each has its own sound.
  parcelOpened: () => [
    noise('bandpass', 1500, { pan: 0, endFreq: 4200, q: 0.8, duration: 0.24, gain: 0.2 }),
    noise('bandpass', 2600, { pan: 0, endFreq: 1200, q: 0.8, duration: 0.14, gain: 0.14, delay: 0.17 }),
  ],
  liveDropTaken: () => notes([784, 1175]),
  liveDrop: ({ seconds }) => [{ freq: 1500, endFreq: 260, duration: seconds, gain: 0.12, attack: 0.1 }],
  liveDropLanded: () => [
    { type: 'triangle', freq: 130, endFreq: 40, duration: 0.35, gain: 0.34 },
    noise('lowpass', 700, { q: 0.7, duration: 0.3, gain: 0.24 }),
  ],
});

/** A class signed: its own note, with a chord built on it and something shutting for good. */
export const signedSound = (note) => [
  ...[0, 4, 7, 12].map((steps, i) => ({
    pan: 0, type: 'triangle', freq: semitones(note * 2, steps), duration: i === 3 ? 0.9 : 0.5, gain: 0.14, delay: 0.1 + i * 0.1,
  })),
  { pan: 0, type: 'triangle', freq: 110, endFreq: 38, duration: 0.5, gain: 0.42 },
  noise('lowpass', 900, { pan: 0, endFreq: 200, duration: 0.3, gain: 0.22 }),
];

/** A roar as loud as `force`, from 0 to 1, and a few people in it who whistle. */
export const cheerSound = (force) => [
  noise('bandpass', 620, { pan: 0, endFreq: 1150, q: 0.7, duration: 0.7 + 0.7 * force, gain: 0.3 * force, attack: 0.18 }),
  noise('bandpass', 1900, { pan: 0, endFreq: 2600, q: 1.2, duration: 0.5 + 0.5 * force, gain: 0.1 * force, attack: 0.12, delay: 0.06 }),
  ...(force > 0.6 ? [{ pan: 0.4, freq: 1700, endFreq: 2500, duration: 0.32, gain: 0.035, delay: 0.16, attack: 0.05 }] : []),
];

/** What the panels ask for by name. */
export const UI_SOUNDS = Object.freeze({
  press: () => [{ pan: 0, type: 'triangle', freq: 640, endFreq: 520, duration: 0.05, gain: 0.08 }],
  open: () => [noise('bandpass', 700, { pan: 0, endFreq: 1900, q: 0.9, duration: 0.13, gain: 0.1 })],
  close: () => [noise('bandpass', 1700, { pan: 0, endFreq: 600, q: 0.9, duration: 0.11, gain: 0.08 })],
  refused: () => [
    { pan: 0, type: 'square', freq: 196, duration: 0.06, gain: 0.05 },
    { pan: 0, type: 'square', freq: 147, duration: 0.09, gain: 0.05, delay: 0.08 },
  ],
  slot: () => [
    noise('highpass', 2400, { pan: 0, duration: 0.03, gain: 0.12 }),
    { pan: 0, type: 'triangle', freq: 330, endFreq: 440, duration: 0.09, gain: 0.12, delay: 0.02 },
  ],
  stamp: () => [
    { pan: 0, type: 'triangle', freq: 150, endFreq: 45, duration: 0.17, gain: 0.36 },
    noise('lowpass', 1300, { pan: 0, duration: 0.07, gain: 0.24 }),
  ],
  coins: () => [1180, 1480, 1320, 1760].map((freq, i) => ({ pan: 0, freq, endFreq: freq * 1.25, duration: 0.09, gain: 0.08, delay: i * 0.045 })),
  pen: () => [0, 0.1, 0.17, 0.3].map((delay, i) => (
    noise('bandpass', 3200 + 500 * (i % 2), { pan: 0, endFreq: 4300, q: 1.6, duration: 0.09, gain: 0.09, delay, attack: 0.02 }))),
  cheer: () => cheerSound(0.8),
  parcel: () => [0, 0.09, 0.19].map((delay) => noise('bandpass', 520, { pan: 0, endFreq: 900, q: 1, duration: 0.08, gain: 0.16, delay })),
  prize: () => notes([784, 1175], { gap: 0.06, gain: 0.12, hold: 0.25 }),
  jackpot: () => [...notes([523, 659, 784, 1047, 1319], { gap: 0.08, gain: 0.15, hold: 0.9 }), ...cheerSound(0.7)],
});
