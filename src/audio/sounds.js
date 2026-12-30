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
  flail: (heavy) => [
    noise('bandpass', 360, { endFreq: heavy ? 1100 : 900, q: 1.3, duration: heavy ? 0.36 : 0.3, gain: heavy ? 0.27 : 0.22, attack: 0.08 }),
    { type: 'square', freq: heavy ? 2100 : 2400, endFreq: 1700, duration: 0.05, gain: 0.014 },
  ],
  twin: (heavy) => [0, 0.06].map((delay) => (
    noise('bandpass', heavy ? 2900 : 3400, { endFreq: heavy ? 1300 : 1700, q: 2.2, duration: 0.06, gain: heavy ? 0.17 : 0.13, delay }))),
  lash: (heavy) => [
    noise('bandpass', 700, { endFreq: 3800, q: 2, duration: heavy ? 0.2 : 0.13, gain: 0.13, attack: 0.04 }),
    noise('highpass', 4200, { duration: 0.03, gain: heavy ? 0.24 : 0.19, delay: heavy ? 0.13 : 0.09 }),
  ],
  quake: (heavy) => [
    noise('bandpass', 330, { endFreq: 95, q: 1.1, duration: heavy ? 0.4 : 0.3, gain: heavy ? 0.32 : 0.25, attack: 0.07 }),
    { type: 'sine', freq: heavy ? 78 : 98, endFreq: 36, duration: heavy ? 0.4 : 0.24, gain: heavy ? 0.2 : 0.13, attack: 0.05 },
  ],
  plain: (heavy) => [noise('bandpass', heavy ? 700 : 950, { endFreq: 320, q: 1.4, duration: heavy ? 0.2 : 0.14, gain: heavy ? 0.17 : 0.13 })],
};

/** A swing that landed is only its air: the hit is heard on its own. */
export const swingSound = (kind, heavy) => (SWINGS[kind] ?? SWINGS.plain)(heavy);

/** What a weapon that throws or shoots sounds like as it does, by its kind, where that is not a wand's. */
const REPORTS = {
  thrown: (heavy) => [0, 0.07, 0.14].map((delay, i) => (
    noise('bandpass', heavy ? 900 : 1200, { endFreq: heavy ? 1500 : 1900, q: 2.6, duration: 0.06, gain: 0.14 - i * 0.035, delay }))),
  scatter: (heavy) => [
    noise('lowpass', heavy ? 1500 : 2100, { endFreq: 240, duration: heavy ? 0.24 : 0.17, gain: heavy ? 0.32 : 0.25 }),
    { type: 'sine', freq: heavy ? 130 : 165, endFreq: 46, duration: heavy ? 0.2 : 0.14, gain: 0.2 },
  ],
};
const swingShot = ({ heavy, weapon }) => REPORTS[weapon]?.(heavy) ?? [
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

/** What a weapon adds as it lands: knuckles knock, a blade rings, a mallet is felt, a shaft clacks. Short, and under the rest. */
const LANDS = {
  fists: [noise('bandpass', 430, { endFreq: 210, q: 1.4, duration: 0.06, gain: 0.11 })],
  blade: [{ type: 'triangle', freq: 3150, endFreq: 2500, duration: 0.13, gain: 0.035 }, noise('highpass', 3600, { duration: 0.04, gain: 0.07 })],
  heavy: [{ type: 'sine', freq: 92, endFreq: 38, duration: 0.24, gain: 0.22 }, noise('lowpass', 380, { endFreq: 140, duration: 0.16, gain: 0.13 })],
  flail: [{ type: 'square', freq: 1500, endFreq: 900, duration: 0.04, gain: 0.03 }, { type: 'sine', freq: 130, endFreq: 60, duration: 0.14, gain: 0.16 }],
  twin: [noise('highpass', 4200, { duration: 0.025, gain: 0.07 })],
  lash: [noise('highpass', 3000, { duration: 0.035, gain: 0.13 }), { type: 'sine', freq: 880, endFreq: 440, duration: 0.09, gain: 0.04 }],
  quake: [{ type: 'sine', freq: 74, endFreq: 30, duration: 0.32, gain: 0.26 }, noise('lowpass', 300, { endFreq: 90, duration: 0.22, gain: 0.16 })],
  spear: [{ type: 'square', freq: 640, endFreq: 470, duration: 0.035, gain: 0.05 }, noise('bandpass', 2300, { q: 2, duration: 0.05, gain: 0.08 })],
};

/** What a status does as it ticks is hardly heard. */
const TICK = [noise('lowpass', 700, { duration: 0.06, gain: 0.05 })];

/** `weapon` is the kind of weapon a basic attack landed with, and nothing for a skill or a shot. */
export function hitSound({ type, heavy = false, crit = false, dot = false, weapon = null }) {
  if (dot) return TICK;
  const { thump, layers } = TYPES[type] ?? TYPES.blunt;
  const weight = heavy ? 1.35 : 1;
  return [
    { type: 'triangle', freq: heavy ? 165 : 215, endFreq: heavy ? 48 : 75, duration: heavy ? 0.2 : 0.12, gain: 0.3 * thump * weight },
    ...layers.map((layer) => ({ ...layer, gain: layer.gain * weight })),
    ...(LANDS[weapon] ?? []),
    ...(crit ? [
      { type: 'triangle', freq: 1900, endFreq: 2750, duration: 0.16, gain: 0.13 },
      { type: 'sine', freq: 90, endFreq: 42, duration: 0.24, gain: 0.32 },
    ] : []),
  ];
}

/** What a shot, or what is thrown, sounds like as it goes, by what it deals: under the weapon's own report. */
const FLIGHTS = {
  fire: [noise('lowpass', 500, { endFreq: 1700, duration: 0.2, gain: 0.13, attack: 0.02 })],
  shock: [noise('highpass', 2400, { duration: 0.08, gain: 0.08 }), { type: 'square', freq: 1300, endFreq: 520, duration: 0.07, gain: 0.03 }],
  toxic: [{ type: 'sine', freq: 340, endFreq: 190, duration: 0.12, gain: 0.09 }],
  emotional: [{ type: 'sine', freq: 660, endFreq: 520, duration: 0.18, gain: 0.07 }],
  sharp: [noise('bandpass', 2600, { endFreq: 1500, q: 2.2, duration: 0.12, gain: 0.11 })],
  blunt: [noise('bandpass', 760, { endFreq: 380, q: 1.2, duration: 0.15, gain: 0.11 })],
};
export const flightSound = (type) => FLIGHTS[type] ?? FLIGHTS.blunt;

/** One that goes off over a circle: a low push, and then what it is made of. */
export const blastSound = (type) => [
  { type: 'sine', freq: 135, endFreq: 40, duration: 0.32, gain: 0.26 },
  noise('lowpass', type === 'fire' ? 1500 : 900, { endFreq: 180, duration: 0.3, gain: 0.2 }),
  ...(type === 'blunt' ? [] : flightSound(type)),
];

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

const PLATE_NOTES = Object.freeze([262, 330, 392, 523]);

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
  bossPhase: ({ kind } = {}) => (kind === 'the_other_host' ? [
    // He gives away the ship's lights. They go out one after another, each with a clunk, and somebody goes "ooh".
    ...[0, 0.16, 0.3, 0.42].flatMap((delay, i) => [noise('lowpass', 1000, { endFreq: 130, duration: 0.11, gain: 0.26, delay }), { type: 'sine', freq: 880 - i * 160, endFreq: 440 - i * 80, duration: 0.3, gain: 0.06, delay }]),
    noise('bandpass', 620, { endFreq: 480, q: 1.4, duration: 1.1, gain: 0.14, attack: 0.3, delay: 0.5 }),
  ] : [
    { type: 'sawtooth', freq: 130, endFreq: 44, duration: 0.8, gain: 0.24 },
    { type: 'sawtooth', freq: 137, endFreq: 46, duration: 0.8, gain: 0.18 },
    noise('bandpass', 900, { endFreq: 220, q: 0.8, duration: 0.7, gain: 0.3 }),
  ]),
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
  // The turf war of a floor that gangs hold.
  blockTaken: () => notes([330, 415, 494, 659, 831], { gap: 0.09, gain: 0.14, hold: 0.7 }),
  gangBroken: () => [noise('lowpass', 900, { endFreq: 90, duration: 0.5, gain: 0.24 }), ...notes([659, 494, 330], { gap: 0.12, gain: 0.12, hold: 0.5 })],
  towerUnsealed: () => [
    { type: 'sawtooth', freq: 55, endFreq: 82, duration: 1.1, gain: 0.14, attack: 0.2 }, noise('lowpass', 240, { endFreq: 700, duration: 1, gain: 0.2, attack: 0.3 }), ...notes([440, 554, 659, 880], { gap: 0.14, gain: 0.12, hold: 0.8 }),
  ],
  raidCalled: () => [0, 0.34, 0.68].flatMap((delay) => [{ type: 'sawtooth', freq: 392, endFreq: 523, duration: 0.26, gain: 0.1, delay }, { type: 'square', freq: 196, endFreq: 262, duration: 0.26, gain: 0.05, delay }]),
  raidWon: () => notes([494, 659, 988], { gap: 0.1, gain: 0.14, hold: 0.6 }),
  blockLost: () => notes([392, 330, 262, 196], { gap: 0.14, gain: 0.13, hold: 0.5 }),
  // A revolve: a bell and a ratchet, then all that timber going round, then the stop.
  revolveWarned: () => [
    ...[0, 0.5, 0.95, 1.35, 1.7, 1.98, 2.2].map((delay) => noise('bandpass', 1500, { delay, q: 3, duration: 0.05, gain: 0.13 })), ...notes([880, 880], { gap: 0.22, gain: 0.08, hold: 0.4 }),
  ],
  revolveTurning: ({ seconds = 3.6 } = {}) => [
    noise('lowpass', 130, { endFreq: 260, duration: seconds, gain: 0.3, attack: 0.6 }), { type: 'sawtooth', freq: 41, endFreq: 55, duration: seconds, gain: 0.07, attack: 0.8 },
    ...[0.5, 1.2, 1.7, 2.3, 3].map((delay, i) => ({ type: 'triangle', freq: 190 + i * 23, endFreq: 150 + i * 18, duration: 0.22, gain: 0.035, delay })),
  ],
  revolveSet: () => [noise('lowpass', 420, { endFreq: 70, duration: 0.32, gain: 0.3 }), { type: 'sine', freq: 82, endFreq: 41, duration: 0.3, gain: 0.2 }],
  // The bells as the tide turns: down and slow with the sea behind them when it is coming in, up when it goes.
  tideTurning: ({ to } = {}) => [
    ...(to === 'high' ? [440, 330, 262, 220] : [262, 330, 440]).flatMap((freq, i) => [
      { pan: 0, type: 'sine', freq, duration: 1.7, gain: 0.13, delay: i * 0.55 }, { pan: 0, type: 'triangle', freq: freq * 2.4, duration: 0.6, gain: 0.04, delay: i * 0.55 },
    ]),
    noise('bandpass', to === 'high' ? 260 : 700, { pan: 0, endFreq: to === 'high' ? 760 : 220, q: 0.6, duration: to === 'high' ? 3.6 : 1.8, gain: 0.13, attack: to === 'high' ? 1.6 : 0.2 }),
  ],
  // A gravity switch: the lever goes over with a clunk, and all the air in the room goes up a third or down one.
  switchThrown: ({ light, seconds = 0.5 } = {}) => [
    noise('lowpass', 900, { endFreq: 140, duration: 0.12, gain: 0.34 }), { type: 'triangle', freq: 210, endFreq: 118, duration: 0.14, gain: 0.2 }, noise('bandpass', 2600, { q: 3, duration: 0.03, gain: 0.14, delay: 0.05 }),
    ...[0, 7].map((up) => ({ pan: 0, type: 'sine', freq: semitones(light ? 196 : 247, up), endFreq: semitones(light ? 247 : 196, up), duration: seconds + 0.45, gain: 0.085, attack: 0.1, delay: 0.05 })),
    noise('bandpass', light ? 420 : 1300, { pan: 0, endFreq: light ? 1300 : 420, q: 0.8, duration: seconds + 0.2, gain: 0.12, attack: 0.18 }),
  ],
  // It is that way now: everything that was loose is up, or has landed.
  gravitySet: ({ light } = {}) => (light
    ? [988, 1245].map((freq, i) => ({ type: 'sine', freq, duration: 0.6, gain: 0.04, attack: 0.08, delay: i * 0.05 }))
    : [0, 0.05, 0.085, 0.16].map((delay, i) => noise('lowpass', 520 - i * 70, { endFreq: 90, duration: 0.13, gain: 0.2 - i * 0.035, delay }))),
  switchHeld: () => [0, 0.09].map((delay) => noise('bandpass', 1500, { q: 4, duration: 0.04, gain: 0.15, delay })).concat({ type: 'square', freq: 174, duration: 0.2, gain: 0.045, delay: 0.1 }),
  // Somebody into a panel. It is thin, and there is nothing behind it.
  slammed: ({ into = 4, contestant } = {}) => {
    const hard = Math.min(1.5, 0.75 + into / 14);
    return [
      noise('lowpass', 1100, { endFreq: 110, duration: 0.16, gain: 0.32 * hard }), { type: 'sine', freq: contestant ? 128 : 104, endFreq: 46, duration: 0.24, gain: 0.26 * hard },
      ...[1, 1.63, 2.74].map((by, i) => ({ type: 'triangle', freq: 236 * by, endFreq: 228 * by, duration: 0.55 - i * 0.13, gain: (0.09 - i * 0.022) * hard })),
      noise('bandpass', 3100, { endFreq: 1900, q: 2.5, duration: 0.2, gain: 0.06 * hard, delay: 0.05 }),
    ];
  },
  // In a light room a blow goes on in the walls for a little.
  ringsOn: () => [{ type: 'sine', freq: 1175, endFreq: 1160, duration: 0.55, gain: 0.03, attack: 0.03, delay: 0.04 }, { type: 'sine', freq: 1760, duration: 0.38, gain: 0.014, attack: 0.03, delay: 0.06 }],
  // A lamp in what has grown: a striker, and then it is warm. Out, it ticks as it cools. Leaves burn, and leaves close.
  lampLit: () => [
    noise('bandpass', 2400, { q: 2, duration: 0.05, gain: 0.16 }), noise('lowpass', 500, { endFreq: 900, duration: 0.4, gain: 0.12, attack: 0.08, delay: 0.05 }),
    ...[330, 415, 494].map((freq, i) => ({ type: 'triangle', freq, duration: 0.8, gain: 0.07, attack: 0.06, delay: 0.06 + i * 0.05 })),
  ],
  // And whoever has never seen one draws in what it has for breath.
  plantsDazzled: () => [0, 0.07, 0.13].map((delay, i) => noise('bandpass', 1500 + i * 500, { endFreq: 700, q: 3, duration: 0.22, gain: 0.12, attack: 0.02, delay: 0.05 + delay })),
  lampOut: () => [{ type: 'triangle', freq: 330, endFreq: 165, duration: 0.35, gain: 0.09 }, ...[0.1, 0.24, 0.45].map((delay) => noise('bandpass', 3000, { q: 4, duration: 0.025, gain: 0.08, delay }))],
  growthCut: () => [0, 0.05, 0.12, 0.17, 0.26].map((delay, i) => noise('bandpass', 1700 + (i % 3) * 600, { q: 1.4, duration: 0.05, gain: 0.1, delay })),
  hallGrown: () => [0, 0.3, 0.55].map((delay) => noise('bandpass', 900, { endFreq: 1700, q: 0.8, duration: 0.45, gain: 0.07, attack: 0.15, delay })),
  // The food of the Giant's Kitchen. A crust gives, and a piece lands; it is swept up; and what nobody swept goes back in.
  pieceOff: () => [noise('bandpass', 1900, { endFreq: 800, q: 1.2, duration: 0.09, gain: 0.17 }), noise('lowpass', 420, { endFreq: 120, duration: 0.13, gain: 0.24, delay: 0.38 })],
  pieceCleared: () => [0, 0.05, 0.09].map((delay, i) => noise('bandpass', 2300 - i * 500, { q: 1.3, duration: 0.05, gain: 0.15, delay })).concat({ type: 'triangle', freq: 660, endFreq: 880, duration: 0.12, gain: 0.07, delay: 0.03 }),
  piecesBack: ({ count = 1 } = {}) => [...Array.from({ length: Math.min(5, count) }, (_, i) => ({ type: 'sine', freq: 210 + i * 45, endFreq: 420 + i * 60, duration: 0.13, gain: 0.16, delay: i * 0.08 })), noise('lowpass', 600, { endFreq: 180, duration: 0.25, gain: 0.18, delay: 0.1 })],
  // It falls in with a sigh. Then the dish begins to rattle.
  pieFell: () => [noise('lowpass', 900, { endFreq: 90, duration: 0.9, gain: 0.36 }), { type: 'triangle', freq: 220, endFreq: 82, duration: 1.1, gain: 0.16 }, ...[2.1, 2.5, 2.8, 3.05, 3.25, 3.42, 3.56, 3.68, 3.79, 3.88].map((delay, i) => noise('bandpass', 2600, { q: 5, duration: 0.03, gain: 0.07 + i * 0.012, delay }))],
  secondHelping: () => [noise('lowpass', 1300, { endFreq: 160, duration: 0.35, gain: 0.4 }), ...[131, 165, 196, 262].map((freq, i) => ({ type: 'sawtooth', freq, duration: 0.55, gain: 0.07, delay: 0.05 + i * 0.07 }))],
  // One peppercorn, struck hard. Something wet goes firm, and is wet again. A biscuit, snapped.
  sentOn: () => [noise('highpass', 2600, { duration: 0.035, gain: 0.2 }), { type: 'triangle', freq: 520, endFreq: 1180, duration: 0.18, gain: 0.12 }],
  jellySet: () => [noise('highpass', 3800, { duration: 0.18, gain: 0.1, attack: 0.06 }), ...[1319, 1760].map((freq, i) => ({ type: 'sine', freq, duration: 0.35, gain: 0.06, delay: 0.05 + i * 0.07 }))],
  jellyLoose: () => [0, 0.12, 0.22].map((delay, i) => ({ type: 'sine', freq: 190 - i * 20, endFreq: 260 - i * 30, duration: 0.11, gain: 0.13, delay })),
  cameOff: () => [noise('bandpass', 1500, { endFreq: 700, q: 1.5, duration: 0.06, gain: 0.28 }), noise('highpass', 3000, { duration: 0.03, gain: 0.12 })],
  // The Giant's Kitchen. A slipper as big as a room comes down in another one: the weight of it, the boards, and
  // what is on the shelves. Each is louder than the last, and nearer. The knock of the boards is for whoever has small
  // speakers, which have none of the rest of it, and the china is between two notes, so that it is in no key.
  cookSteps: ({ step = 1, of = 6 } = {}) => {
    const near = step / of;
    return [
      { pan: 0, type: 'sine', freq: 62 + 14 * near, endFreq: 30, duration: 0.34 + 0.1 * near, gain: 0.14 + 0.36 * near },
      noise('lowpass', 170 + 330 * near, { pan: 0, endFreq: 70, duration: 0.2, gain: 0.08 + 0.3 * near }),
      { pan: 0, type: 'triangle', freq: 330 + 50 * near, endFreq: 190, duration: 0.13 + 0.06 * near, gain: 0.06 + 0.28 * near },
      ...(step > 2 ? [2280, 3045].map((freq, i) => ({ pan: 0, type: 'triangle', freq, duration: 0.09, gain: 0.05 * near, delay: 0.07 + i * 0.045 })) : []),
    ];
  },
  // The latch, a door as tall as a church, the light, and it is shut again.
  cookLooks: () => [
    noise('bandpass', 1500, { pan: 0, q: 2, duration: 0.05, gain: 0.3 }), noise('lowpass', 900, { pan: 0, endFreq: 200, duration: 0.14, gain: 0.32, delay: 0.03 }),
    { pan: 0, type: 'sawtooth', freq: 88, endFreq: 176, duration: 0.42, gain: 0.09, attack: 0.08, delay: 0.06 }, ...[392, 494, 587].map((freq) => ({ pan: 0, type: 'triangle', freq, duration: 0.5, gain: 0.07, attack: 0.04, delay: 0.1 })),
    noise('lowpass', 420, { pan: 0, endFreq: 60, duration: 0.3, gain: 0.42, delay: 0.82 }), { pan: 0, type: 'sine', freq: 70, endFreq: 34, duration: 0.36, gain: 0.34, delay: 0.82 },
  ],
  // Holding Over. A Notice of Possession is served: three knocks, which are polite, and a page.
  noticeServed: () => [
    ...[0, 0.24, 0.48].flatMap((delay) => [noise('lowpass', 620, { pan: 0, endFreq: 130, duration: 0.11, gain: 0.34, delay }), { pan: 0, type: 'sine', freq: 176, endFreq: 128, duration: 0.12, gain: 0.2, delay }]),
    noise('highpass', 2600, { pan: 0, endFreq: 5200, duration: 0.3, gain: 0.07, attack: 0.1, delay: 0.82 }), ...[587, 466].map((freq, i) => ({ pan: 0, type: 'triangle', freq, duration: 0.7, gain: 0.12, delay: 1.05 + i * 0.26 })),
  ],
  // Somebody has come to the door.
  noticeAnswered: () => [...notes([440, 587], { gap: 0.12, gain: 0.12, hold: 0.35 }), noise('lowpass', 700, { endFreq: 160, duration: 0.14, gain: 0.2 })],
  // The lamps come up, one after another, and then the chord. The neighbours do it by themselves from further off, and cheer.
  greenHeld: ({ by } = {}) => (by === 'neighbours'
    ? [...notes([294, 370, 440], { gap: 0.13, gain: 0.09, hold: 0.7 }), noise('bandpass', 900, { endFreq: 1500, q: 0.7, duration: 1.1, gain: 0.08, attack: 0.25, delay: 0.3 })]
    : [...[0, 0.11, 0.22, 0.33].map((delay) => noise('bandpass', 1900, { q: 2.5, duration: 0.05, gain: 0.17, delay })), ...notes([294, 370, 440, 587, 740], { gap: 0.09, gain: 0.13, hold: 0.8 })]),
  // The ribbon is drawn round, the lamps go out, and there is a small bell, as in a shop.
  greenLost: () => [
    noise('bandpass', 1100, { endFreq: 3400, q: 1.6, duration: 0.7, gain: 0.13, attack: 0.3 }), ...[0.55, 0.7, 0.85].map((delay) => noise('lowpass', 800, { endFreq: 90, duration: 0.12, gain: 0.22, delay })),
    ...[440, 370, 277, 220].map((freq, i) => ({ type: 'triangle', freq, duration: 0.55, gain: 0.12, delay: 0.62 + i * 0.17 })), { type: 'sine', freq: 1865, duration: 0.9, gain: 0.05, delay: 1.4 },
  ],
  // Two snips, and it is theirs again.
  greenRetaken: () => [...[0, 0.16].flatMap((delay) => [noise('highpass', 3600, { duration: 0.035, gain: 0.2, delay }), noise('highpass', 5200, { duration: 0.03, gain: 0.15, delay: delay + 0.06 })]), ...notes([370, 440, 587, 740, 880], { gap: 0.08, gain: 0.13, hold: 0.7 }).map((note) => ({ ...note, delay: (note.delay ?? 0) + 0.3 }))],
  // Each of the three big machines, as somebody finds the switch.
  machineStarted: ({ machine } = {}) => ({
    // A kettle, then a chimney.
    weather: [noise('highpass', 1800, { endFreq: 3000, duration: 0.8, gain: 0.1, attack: 0.3 }), { type: 'sine', freq: 740, endFreq: 988, duration: 0.8, gain: 0.07, attack: 0.25 }, ...[0.9, 1.25, 1.55, 1.8].map((delay) => noise('lowpass', 520, { endFreq: 120, duration: 0.24, gain: 0.26, delay }))],
    // A clunk, and the arc catches.
    spot: [noise('lowpass', 900, { endFreq: 130, duration: 0.12, gain: 0.34 }), ...[0.2, 0.31, 0.38].map((delay) => noise('bandpass', 3800, { q: 1.5, duration: 0.05, gain: 0.17, delay })), { type: 'sawtooth', freq: 100, duration: 1.3, gain: 0.05, attack: 0.1, delay: 0.42 }, { type: 'sine', freq: 440, endFreq: 1175, duration: 1.1, gain: 0.08, attack: 0.3, delay: 0.42 }],
    // A ratchet, and a motor that has been asked to lift something.
    crane: [...[0, 0.09, 0.18, 0.27, 0.36, 0.45].map((delay) => noise('bandpass', 1500, { q: 4, duration: 0.035, gain: 0.17, delay })), { type: 'sawtooth', freq: 48, endFreq: 92, duration: 1.7, gain: 0.12, attack: 0.3, delay: 0.4 }, { type: 'triangle', freq: 310, endFreq: 196, duration: 0.4, gain: 0.07, attack: 0.1, delay: 1.7 }],
  }[machine] ?? [noise('lowpass', 900, { endFreq: 130, duration: 0.16, gain: 0.3 })]),
  // Double Booked, in the key of its music. A place is ours: the lanterns, and the first three notes of the village's
  // tune. Or it is theirs: a pop, five notes of the other one, and two claps.
  actWon: ({ by } = {}) => (by === 'theirs'
    ? [noise('highpass', 2200, { duration: 0.07, gain: 0.16 }), ...notes([1047, 1175, 1047, 880, 698], { type: 'sine', gap: 0.12, gain: 0.1, hold: 0.45 }), ...[0.72, 0.84].map((delay) => noise('bandpass', 1500, { q: 0.8, duration: 0.06, gain: 0.16, delay }))]
    : [...[0, 0.12].map((delay) => noise('bandpass', 2300, { q: 2, duration: 0.05, gain: 0.15, delay })), ...notes([523, 698, 880], { gap: 0.15, gain: 0.14, hold: 0.7 })]),
  // The same five notes, and they get as far as the third. Then a van door.
  crewPutOut: () => [...notes([1047, 1175, 1047], { type: 'sine', gap: 0.12, gain: 0.1, hold: 0.14 }), { pan: 0, type: 'sine', freq: 880, endFreq: 440, duration: 0.55, gain: 0.09, delay: 0.38 }, noise('lowpass', 700, { endFreq: 120, duration: 0.14, gain: 0.26, delay: 0.95 })],
  // It starts at the first try, and is glad to. Where it stops, it says so, twice.
  vanSent: () => [{ pan: 0, type: 'sawtooth', freq: 58, endFreq: 110, duration: 0.9, gain: 0.08, attack: 0.12 }, noise('lowpass', 320, { pan: 0, endFreq: 760, duration: 0.9, gain: 0.13, attack: 0.15 })],
  vanWaits: () => [[0, 0.09], [0.15, 0.26]].flatMap(([delay, duration]) => [698, 880].map((freq) => ({ pan: 0, type: 'square', freq, duration, gain: 0.032, delay }))),
  // A star walks on: the switch, the arc, a fanfare, and everybody is delighted. Its music is in the songs.
  starEnters: () => [
    noise('lowpass', 1000, { pan: 0, endFreq: 130, duration: 0.12, gain: 0.34 }), noise('bandpass', 3800, { pan: 0, q: 1.5, duration: 0.06, gain: 0.15, delay: 0.1 }),
    ...[0.2, 0.32].map((delay) => ({ pan: 0, type: 'sawtooth', freq: 523, duration: 0.1, gain: 0.07, attack: 0.012, delay })), ...[698, 880, 1047].map((freq) => ({ pan: 0, type: 'sawtooth', freq, duration: 0.8, gain: 0.055, attack: 0.02, delay: 0.46 })),
    ...cheerSound(0.7).map((layer) => ({ ...layer, delay: (layer.delay ?? 0) + 0.45 })),
  ],
  // A headliner in the last fight. Ours go up and theirs come down; then whose turn it is: a whistle to a flock, a
  // brake let off, or a lid.
  headlinerWorked: ({ act, by } = {}) => [
    ...(by === 'theirs' ? [1047, 880] : [523, 698]).map((freq, i) => ({ type: 'triangle', freq, duration: 0.14 + i * 0.16, gain: 0.09, delay: i * 0.09 })),
    ...({
      flock: [{ type: 'sine', freq: 1400, endFreq: 2100, duration: 0.14, gain: 0.07, delay: 0.2 }, { type: 'sine', freq: 2100, endFreq: 1250, duration: 0.22, gain: 0.07, delay: 0.36 }],
      mill: [0.18, 0.3, 0.4].map((delay) => noise('bandpass', 1500, { q: 3, duration: 0.05, gain: 0.15, delay })),
      bean: [noise('bandpass', 1900, { endFreq: 800, q: 1.4, duration: 0.07, gain: 0.2, delay: 0.16 })],
    }[act] ?? []),
  ],
  // And as it comes, when all of it has been drawn. The Flock says what it says at the same moment. The Mill goes
  // round. The Bean drops what it drops: something in a bottle, or a great deal of paper.
  headlinerComes: ({ act, by } = {}) => ({
    flock: [...[0, 0.13, 0.25, 0.38, 0.5].map((delay) => noise('lowpass', 520, { endFreq: 120, duration: 0.1, gain: 0.24, delay })), ...[311, 370].map((freq) => ({ type: 'sawtooth', freq, endFreq: freq * 0.86, duration: 0.42, gain: 0.05, attack: 0.03, delay: 0.1 }))],
    mill: [noise('lowpass', 150, { endFreq: 280, duration: by === 'theirs' ? 3.4 : 2, gain: 0.28, attack: 0.4 }), ...[0.4, 1, 1.6].map((delay, i) => ({ type: 'triangle', freq: 196 + i * 22, endFreq: 156 + i * 18, duration: 0.24, gain: 0.05, delay }))],
    bean: by === 'theirs'
      ? [noise('highpass', 1800, { duration: 0.09, gain: 0.2 }), noise('highpass', 4600, { endFreq: 6500, duration: 0.9, gain: 0.05, attack: 0.1, delay: 0.06 })]
      : [{ type: 'sine', freq: 290, endFreq: 640, duration: 0.13, gain: 0.16 }, ...notes([880, 1175], { gap: 0.08, gain: 0.07, hold: 0.3 })],
  }[act] ?? []),
  // What the Receiver's people do. A ticket gun, and a string drawn tight; and the string gone.
  tagged: () => [noise('highpass', 3200, { duration: 0.03, gain: 0.24 }), noise('lowpass', 900, { endFreq: 200, duration: 0.08, gain: 0.24, delay: 0.05 }), { type: 'triangle', freq: 392, endFreq: 830, duration: 0.24, gain: 0.12, delay: 0.09 }],
  tagLost: () => [noise('highpass', 4200, { duration: 0.04, gain: 0.16 }), { type: 'triangle', freq: 784, endFreq: 523, duration: 0.16, gain: 0.1, delay: 0.03 }],
  // Up and under an arm, and set down with care.
  carriedOff: () => [noise('bandpass', 620, { endFreq: 1500, q: 1, duration: 0.16, gain: 0.2 }), { type: 'triangle', freq: 494, endFreq: 330, duration: 0.3, gain: 0.13, delay: 0.1 }],
  putDown: () => [noise('lowpass', 640, { endFreq: 150, duration: 0.14, gain: 0.24 }), ...notes([330, 494], { gap: 0.08, gain: 0.09, hold: 0.2 })],
  // A board spun round on its stand, one way and the other.
  turnedOver: () => [...[0, 0.05, 0.11, 0.19].map((delay) => noise('bandpass', 1800, { q: 3, duration: 0.03, gain: 0.16, delay })), ...notes([523, 784], { gap: 0.1, gain: 0.1, hold: 0.25 })],
  turnedBack: () => [...[0, 0.08, 0.14, 0.18].map((delay) => noise('bandpass', 1300, { q: 3, duration: 0.03, gain: 0.14, delay })), ...notes([523, 392], { gap: 0.1, gain: 0.09, hold: 0.25 })],
  // A mallet on a stake, and a stake drawn.
  lotTaken: () => [0, 0.13].flatMap((delay) => [noise('lowpass', 1300, { endFreq: 190, duration: 0.08, gain: 0.26, delay }), { type: 'triangle', freq: 233, endFreq: 175, duration: 0.12, gain: 0.13, delay }]),
  lotRetaken: () => [noise('bandpass', 500, { endFreq: 1700, q: 1.2, duration: 0.16, gain: 0.2 }), ...notes([392, 523, 659], { gap: 0.06, gain: 0.11, hold: 0.25 })],
  // Mission Control's count, on a radio: a syllable for each number, by its own two notes, and at nothing a long low one.
  countSaid: ({ number = 1, loud } = {}) => {
    const by = loud ? 1 : 0.22;
    const [open, bright] = number === 0 ? [330, 820] : [300 + ((number * 5) % 7) * 62, 1050 + ((number * 3) % 5) * 210];
    const long = number === 0 ? 0.62 : 0.17;
    const fall = number === 0 ? 0.6 : 0.88;
    return [
      { pan: 0, type: 'sawtooth', freq: 118, endFreq: 118 * fall, duration: long, gain: 0.07 * by, attack: 0.02 }, { pan: 0, type: 'square', freq: open, endFreq: open * fall, duration: long, gain: 0.035 * by, attack: 0.02 },
      noise('bandpass', bright, { pan: 0, endFreq: bright * fall, q: 5, duration: long, gain: 0.11 * by, attack: 0.015 }), noise('highpass', 5200, { pan: 0, duration: long + 0.12, gain: 0.03 * by, attack: 0.03 }),
      ...(number > 0 && number <= 3 ? [{ pan: 0, type: 'sine', freq: 1046, duration: 0.1, gain: 0.07 * by, delay: long }] : []),
    ];
  },
  // A boss that keeps the tide's hours: under she goes, and up she comes.
  bossEbbed: () => [
    noise('lowpass', 1500, { endFreq: 160, q: 0.7, duration: 0.9, gain: 0.32 }), { type: 'sine', freq: 190, endFreq: 48, duration: 0.8, gain: 0.2 },
    ...[0.5, 0.68, 0.9].map((delay, i) => ({ type: 'sine', freq: 300 + i * 90, endFreq: 520 + i * 90, duration: 0.09, gain: 0.05, delay })),
  ],
  bossReturned: () => [
    noise('lowpass', 200, { endFreq: 2200, q: 0.7, duration: 0.7, gain: 0.36, attack: 0.25 }), noise('bandpass', 2400, { endFreq: 700, q: 0.8, duration: 0.8, gain: 0.16, delay: 0.42 }),
    { type: 'sawtooth', freq: 49, endFreq: 98, duration: 0.9, gain: 0.16, attack: 0.3 }, { type: 'sine', freq: 220, duration: 1.5, gain: 0.12, delay: 0.42 },
  ],
  // A boss that has another bed: down it goes in a sigh of leaves, something moves in the soil, and up it comes.
  bossWilted: () => [
    noise('bandpass', 1900, { endFreq: 420, q: 0.8, duration: 1.1, gain: 0.2, attack: 0.05 }), { type: 'triangle', freq: 330, endFreq: 82, duration: 1, gain: 0.16 }, noise('lowpass', 420, { endFreq: 90, duration: 0.5, gain: 0.26, delay: 0.55 }),
  ],
  bossStirs: () => [0, 0.16, 0.34].flatMap((delay, i) => [noise('lowpass', 380 + i * 120, { endFreq: 140, duration: 0.14, gain: 0.2, delay }), { type: 'sine', freq: 90 + i * 24, endFreq: 70, duration: 0.14, gain: 0.12, delay }]),
  bossRegrown: () => [
    noise('lowpass', 260, { endFreq: 1800, q: 0.7, duration: 0.45, gain: 0.32, attack: 0.12 }), { type: 'sawtooth', freq: 55, endFreq: 110, duration: 0.7, gain: 0.14, attack: 0.15 },
    ...[262, 330, 392, 523].map((freq, i) => ({ type: 'triangle', freq, duration: 0.7, gain: 0.08, attack: 0.03, delay: 0.3 + i * 0.07 })),
  ],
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
  /** A shutter, going up a slat at a time. */
  shortcutOpened: () => [
    ...Array.from({ length: 6 }, (_, i) => noise('bandpass', 520 + i * 60, { q: 2.4, duration: 0.07, gain: 0.12, delay: i * 0.11 })),
    { type: 'triangle', freq: 110, endFreq: 165, duration: 0.7, gain: 0.1 },
  ],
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
  // The plays the show puts on between fights. Each plate has a note of its own.
  boxTaken: () => [{ freq: 330, endFreq: 440, duration: 0.09, gain: 0.09 }],
  boxDropped: () => [noise('lowpass', 420, { endFreq: 160, duration: 0.14, gain: 0.2 })],
  boxDelivered: () => notes([523, 784], { gap: 0.07 }),
  rowsLit: () => [{ type: 'square', freq: 410, duration: 0.06, gain: 0.05 }],
  rowsLanded: ({ caught }) => [noise('bandpass', 900, { endFreq: 240, q: 1, duration: 0.18, gain: caught > 0 ? 0.26 : 0.15 })],
  runnerCaught: () => notes([784, 988, 1319], { gap: 0.05 }),
  plateLit: ({ plate }) => [{ type: 'triangle', freq: PLATE_NOTES[plate], duration: 0.34, gain: 0.16 }],
  plateRight: ({ plate }) => [{ type: 'triangle', freq: PLATE_NOTES[plate], duration: 0.2, gain: 0.16 }],
  plateWrong: () => [{ type: 'sawtooth', freq: 150, endFreq: 96, duration: 0.35, gain: 0.12 }],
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

/** The glowing class's note, answered by the other's, over a stamp coming down. */
export const countersignSound = (note, answer) => [
  { type: 'triangle', freq: note * 2, duration: 0.16, gain: 0.2 },
  { type: 'triangle', freq: note * 4, duration: 0.12, gain: 0.08 },
  { type: 'triangle', freq: answer * 2, duration: 0.34, gain: 0.2, delay: 0.09 },
  { type: 'sine', freq: answer * 4, duration: 0.4, gain: 0.07, delay: 0.09 },
  { type: 'sine', freq: 150, endFreq: 46, duration: 0.2, gain: 0.4 },
  noise('lowpass', 1100, { endFreq: 260, duration: 0.09, gain: 0.24 }),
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
