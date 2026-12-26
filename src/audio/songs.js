// The music, as notes. Each floor has two pieces: the floor's own tune with a faster layer
// for a live room and one more for a crowded one, and the boss's with one more for its
// second half. A boss with a piece of its own has it under its kind. A floor's tune may have a layer `guest` too, for
// somebody else's band. All layers of a piece are the same length and start together, so any can come and go.

import { backstageSongs } from './backstageSongs.js';
import { blocksSongs } from './blocksSongs.js';
import { bookedSongs } from './bookedSongs.js';
import { HOME_CHORDS, HOME_TUNE, evictionSongs } from './evictionSongs.js';
import { glasshouseSongs } from './glasshouseSongs.js';
import { HOLD_TUNE, holdingSongs } from './holdingSongs.js';
import { kitchenSongs } from './kitchenSongs.js';
import { lateSongs } from './lateSongs.js';
import { orbitSongs } from './orbitSongs.js';
import { undertowSongs } from './undertowSongs.js';

const LETTERS = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const BENDS = { '#': 1, b: -1 };
const QUALITIES = {
  '': [0, 4, 7], 6: [0, 4, 7, 9], 7: [0, 4, 7, 10], maj7: [0, 4, 7, 11],
  m: [0, 3, 7], m6: [0, 3, 7, 9], m7: [0, 3, 7, 10],
};

const step = (name) => LETTERS[name[0]] + (BENDS[name[1]] ?? 0);

/** 'Bb4' as a number: 60 is C4. */
export function midiOf(name) {
  const [, letter, octave] = /^([A-G][#b]?)(\d)$/.exec(name);
  return 12 * (Number(octave) + 1) + step(letter);
}

/** 'Gm7' as its root and the notes it is made of, each from 0 to 11. */
export function chordOf(name) {
  const [, letter, quality] = /^([A-G][#b]?)(.*)$/.exec(name);
  const root = (step(letter) + 12) % 12;
  return { root, notes: QUALITIES[quality].map((up) => (root + up) % 12) };
}

const words = (text) => text.trim().split(/\s+/);
/** The lowest note of this class that is not under `low`. */
const above = (low, cls) => low + ((((cls - low) % 12) + 12) % 12);
const voicing = (chord, low) => chord.notes.map((cls) => above(low, cls)).sort((a, b) => a - b);

/** One layer being written: every method adds notes, in beats from the start. */
class Layer {
  constructor(chords, beats) {
    this.chords = words(chords).map(chordOf);
    this.beats = beats;
    this.notes = [];
  }

  /** A melody: bars split by |, each `note:beats`, and r for a rest. */
  tune(voice, gain, text, { shift = 0 } = {}) {
    text.split('|').forEach((bar, i) => {
      let at = i * this.beats;
      for (const token of words(bar)) {
        const [name, length] = token.split(':');
        const beats = Number(length);
        if (name !== 'r') this.notes.push({ at, beats: beats * 0.92, midi: midiOf(name) + shift, voice, gain });
        at += beats;
      }
      if (Math.abs(at - (i + 1) * this.beats) > 1e-9) throw new Error(`Bar ${i + 1} is not ${this.beats} beats: ${bar}`);
    });
    return this;
  }

  /** The chord of each bar, struck at these [beat, length]s. Several rhythms take turns, bar by bar. */
  comp(voice, gain, low, ...rhythms) {
    this.chords.forEach((chord, bar) => {
      for (const [at, beats] of rhythms[bar % rhythms.length]) {
        for (const midi of voicing(chord, low)) this.notes.push({ at: bar * this.beats + at, beats, midi, voice, gain });
      }
    });
    return this;
  }

  /** The bass: [beat, length, which], where 0 is the root, 5 the chord's fifth and 8 the octave. */
  bass(voice, gain, low, pattern) {
    this.chords.forEach((chord, bar) => {
      const root = above(low, chord.root);
      const heights = { 0: root, 5: above(root, chord.notes[2]), 8: root + 12 };
      for (const [at, beats, which] of pattern) {
        this.notes.push({ at: bar * this.beats + at, beats, midi: heights[which], voice, gain });
      }
    });
    return this;
  }

  /** The chord's notes one after another, `length` beats each, in this order from the lowest. */
  run(voice, gain, low, length, order) {
    this.chords.forEach((chord, bar) => {
      const notes = voicing(chord, low);
      const ladder = [...notes, ...notes.map((midi) => midi + 12)];
      for (let i = 0; i * length < this.beats - 1e-9; i += 1) {
        this.notes.push({ at: bar * this.beats + i * length, beats: length * 0.9, midi: ladder[order[i % order.length]], voice, gain });
      }
    });
    return this;
  }

  /** A drum: x is a hit, o a soft one, spread evenly over the bar. Several patterns take turns. */
  drum(kind, gain, ...patterns) {
    this.chords.forEach((_, bar) => {
      const pattern = patterns[bar % patterns.length];
      [...pattern].forEach((mark, i) => {
        if (mark === '.') return;
        this.notes.push({ at: (bar + i / pattern.length) * this.beats, drum: kind, gain: mark === 'o' ? gain * 0.5 : gain });
      });
    });
    return this;
  }

  /** One drum hit at a beat of the whole loop. */
  strike(kind, gain, at) {
    this.notes.push({ at, drum: kind, gain });
    return this;
  }

  /** One note at a beat of the whole loop. */
  one(voice, gain, name, at, beats) {
    this.notes.push({ at, beats, midi: midiOf(name), voice, gain });
    return this;
  }
}

/** A piece: its layers' notes in seconds. A layer's `level` is how loud it is, as a root mean square. */
function piece({ bpm, beats = 4, chords }, layers) {
  const second = 60 / bpm;
  const written = Object.entries(layers).map(([name, { level, by }]) => {
    const layer = new Layer(chords, beats);
    by(layer);
    const notes = layer.notes.map(({ at, beats: length, ...note }) => (
      length ? { ...note, start: at * second, seconds: length * second } : { ...note, start: at * second }));
    return [name, { level, notes }];
  });
  return { bpm, beats, chords, seconds: words(chords).length * beats * second, layers: Object.fromEntries(written) };
}

const EIGHTHS = [0, 0.5, 1, 1.5, 2, 2.5, 3, 3.5];

// ---- Floor 1: what an office plays to people on hold -------------------------------

const office = () => ({
  floor: piece({ bpm: 104, chords: 'Fmaj7 Fmaj7 Gm7 C7 Am7 D7 Gm7 C7 Bbmaj7 Bbm6 Am7 D7 Gm7 C7 Fmaj7 C7' }, {
    calm: {
      level: 0.075,
      by: (layer) => layer
        .tune('vibes', 0.34, `A4:1.5 G4:.5 A4:1 C5:1 | E5:2 r:.5 D5:.5 C5:1 | Bb4:1.5 A4:.5 Bb4:1 D5:1 | G4:3 r:1
          | C5:1.5 B4:.5 C5:1 E5:1 | F#5:2 r:.5 E5:.5 D5:1 | D5:1.5 C5:.5 Bb4:1 A4:1 | G4:2 E4:1 r:1
          | D5:1.5 C5:.5 D5:1 F5:1 | Db5:2 r:.5 C5:.5 Bb4:1 | C5:1.5 B4:.5 C5:1 E5:1 | A4:2 r:.5 F#4:.5 A4:1
          | Bb4:1.5 A4:.5 G4:1 Bb4:1 | E4:1 G4:1 Bb4:1 D5:1 | C5:3 r:1 | r:4`)
        .comp('keys', 0.075, 53, [[0, 0.4], [1.5, 0.4], [3, 0.8]], [[1, 0.4], [2.5, 0.9]])
        .bass('bass', 0.3, 29, [[0, 1.3, 0], [1.5, 0.4, 5], [2, 1.3, 5], [3.5, 0.4, 0]])
        .drum('shaker', 0.07, 'xoxoxoxo')
        .drum('rim', 0.08, 'x..x..x.', '..x.x...')
        // The lift has arrived. Nobody gets in.
        .one('glock', 0.16, 'E6', 62, 0.9).one('glock', 0.16, 'C6', 63, 0.9),
    },
    live: {
      level: 0.085,
      by: (layer) => layer
        .run('marimba', 0.2, 65, 0.25, [0, 2, 1, 3, 2, 4, 3, 1])
        .bass('bass', 0.24, 41, EIGHTHS.map((at, i) => [at, 0.35, i % 4 === 3 ? 5 : 0]))
        .drum('kick', 0.5, 'x...x...x...x...')
        .drum('snare', 0.24, '....x.......x..o')
        .drum('hat', 0.14, 'x.xox.xox.xox.xo'),
    },
    heat: {
      level: 0.06,
      by: (layer) => layer
        .comp('strings', 0.06, 57, [[0, 3.8]])
        .comp('brass', 0.07, 58, [[1.5, 0.3], [3.5, 0.3]], [[0, 0.3], [1.5, 0.3], [2.5, 0.3]])
        .drum('snare', 0.2, 'o..oo..oo..oo.oo')
        .drum('tick', 0.14, 'x.xxx.xxx.xxx.xx'),
    },
  }),
  boss: piece({ bpm: 138, chords: 'Dm Dm Bb A7 Dm C Bb A7 Gm Dm Bb F Gm Dm A7 A7' }, {
    boss: {
      level: 0.12,
      by: (layer) => layer
        .tune('brass', 0.26, `A4:.75 G4:.25 A4:1 D5:2 | r:.5 E5:.5 F5:1 E5:1 D5:1 | D5:.75 C5:.25 D5:1 F5:2 | E5:2 C#5:1 r:1
          | A4:.75 G4:.25 A4:1 D5:2 | r:.5 E5:.5 G5:1 E5:1 C5:1 | F5:.75 E5:.25 D5:1 Bb4:2 | C#5:1 E5:1 A5:1 r:1
          | Bb5:1.5 A5:.5 G5:1 D5:1 | A5:1.5 G5:.5 F5:1 D5:1 | D5:.75 C5:.25 D5:1 F5:1 Bb5:1 | A5:2 F5:1 r:1
          | G5:.75 F5:.25 G5:1 Bb5:2 | F5:.75 E5:.25 F5:1 A5:2 | E5:1 G5:1 C#5:1 E5:1 | A5:2 r:2`)
        .comp('strings', 0.07, 50, [[0, 3.8]])
        .bass('bass', 0.34, 33, EIGHTHS.map((at, i) => [at, 0.4, [0, 0, 8, 0, 0, 8, 0, 5][i]]))
        .drum('kick', 0.6, 'x.....x.x.......', 'x.....x.x..x....')
        .drum('snare', 0.36, '....x.......x...', '....x.......x.oo')
        // Somebody is typing all this up.
        .drum('tick', 0.16, 'xoxxoxxoxoxxxoxo')
        .strike('crash', 0.3, 0).strike('crash', 0.3, 32),
    },
    last: {
      level: 0.085,
      by: (layer) => layer
        .comp('choir', 0.12, 62, [[0, 3.9]])
        .run('marimba', 0.18, 69, 0.25, [0, 1, 2, 3, 2, 1, 2, 4])
        .drum('kick', 0.42, 'x.x.x.x.x.x.x.x.')
        .drum('hat', 0.16, 'xxxxxxxxxxxxxxxx'),
    },
  }),
});

// ---- Floor 2: the band on the pool deck, on the last night of a long contract ------

const ship = () => ({
  floor: piece({ bpm: 92, chords: 'C6 C6 Dm7 G7 Dm7 G7 C6 A7 Fmaj7 Fm6 C6 A7 Dm7 G7 C6 G7' }, {
    calm: {
      level: 0.075,
      by: (layer) => layer
        .tune('pan', 0.34, `E4:1 G4:1 A4:.5 G4:1.5 | E5:1.5 D5:.5 C5:2 | D5:1 C5:.5 A4:1.5 F4:1 | B4:3 r:1
          | F4:1 A4:1 C5:.5 A4:1.5 | F5:1.5 E5:.5 D5:2 | E5:1 D5:.5 C5:1.5 G4:1 | C#5:3 r:1
          | A4:1 C5:1 E5:.5 C5:1.5 | Ab4:1 C5:1 D5:.5 C5:1.5 | G4:1 C5:1 E5:.5 G5:1.5 | E5:1.5 C#5:.5 A4:2
          | F5:1 E5:.5 D5:1.5 A4:1 | G4:1 B4:1 D5:.5 F5:1.5 | E5:1 D5:.5 C5:2.5 | r:4`)
        .comp('lounge', 0.05, 52, [[0, 3.6]])
        .bass('bass', 0.3, 31, [[0, 1.4, 0], [1.5, 0.45, 5], [2, 0.9, 8], [3, 0.9, 5]])
        .drum('brush', 0.13, 'x.xoxoxo')
        .drum('conga', 0.13, '......xx')
        .drum('rim', 0.06, '...x..x.'),
    },
    live: {
      level: 0.085,
      by: (layer) => layer
        .run('keys', 0.2, 64, 0.5, [0, 3, 1, 4, 2, 3, 1, 4])
        .bass('bass', 0.26, 43, [[0, 0.6, 0], [0.75, 0.6, 5], [1.5, 0.45, 8], [2, 0.6, 0], [2.75, 0.6, 5], [3.5, 0.45, 8]])
        .drum('kick', 0.44, 'x...x...x...x...')
        .drum('conga', 0.26, '..x...xx..x...xx')
        .drum('tumba', 0.26, '...x......x.x...')
        .drum('bell', 0.1, 'x...x.x...x.x...')
        .drum('shaker', 0.16, 'xoxoxoxoxoxoxoxo'),
    },
    heat: {
      level: 0.06,
      by: (layer) => layer
        .comp('brass', 0.07, 57, [[0, 0.3], [1.5, 0.3], [3, 0.3]], [[0.5, 0.3], [2, 0.7]])
        .run('pan', 0.16, 69, 0.25, [0, 1, 2, 1, 3, 2, 4, 2])
        .drum('snare', 0.18, '....x..o....x.oo')
        .drum('kick', 0.3, '..x...x...x...x.'),
    },
  }),
  boss: piece({ bpm: 144, chords: 'Am Am F E7 Am G F E7 Dm Am E7 Am Dm Am E7 E7' }, {
    boss: {
      level: 0.12,
      by: (layer) => layer
        .tune('brass', 0.24, `A4:1.5 C5:.5 E5:1 A5:1 | G5:.5 F5:.5 E5:2 r:1 | F5:1.5 E5:.5 C5:1 A4:1 | B4:1 G#4:1 E4:1 r:1
          | A4:1.5 C5:.5 E5:1 A5:1 | B5:1.5 G5:.5 D5:2 | C6:1 A5:1 F5:1 C5:1 | B4:1 E5:1 G#5:2
          | A5:1.5 F5:.5 D5:2 | E5:1.5 C5:.5 A4:2 | B4:1 D5:1 G#4:1 B4:1 | C5:3 r:1
          | F5:.5 E5:.5 D5:1 A5:2 | E5:.5 D5:.5 C5:1 A5:2 | G#5:1 B5:1 E5:1 D5:1 | E5:3 r:1`)
        .comp('lounge', 0.08, 52, [[0.5, 0.35], [1.5, 0.35], [2.5, 0.35], [3.5, 0.35]])
        .bass('bass', 0.34, 33, [0, 1, 2, 3].flatMap((at) => [[at, 0.4, 0], [at + 0.5, 0.2, 0], [at + 0.75, 0.2, at % 2 ? 5 : 8]]))
        .drum('kick', 0.6, 'x...x...x...x...')
        .drum('snare', 0.3, '....x..o....x.oo')
        .drum('conga', 0.2, '..x..x....x..xx.')
        // The ship's own horn. It is not part of the band.
        .one('horn', 0.2, 'A2', 0, 3.4).one('horn', 0.15, 'E3', 0, 3.4)
        .one('horn', 0.22, 'D2', 32, 3.4).one('horn', 0.16, 'A2', 32, 3.4),
    },
    last: {
      level: 0.085,
      by: (layer) => layer
        .comp('choir', 0.12, 60, [[0, 3.9]])
        .run('pan', 0.18, 69, 0.25, [0, 2, 1, 3, 2, 4, 3, 1])
        .drum('bell', 0.13, 'x.x.x.x.x.x.x.x.')
        .drum('shaker', 0.2, 'xxxxxxxxxxxxxxxx')
        .drum('kick', 0.4, '..x...x...x...x.'),
    },
  }),
});

// ---- Floor 3: a fairground organ that was tuned once -------------------------------

const FAIR_CHORDS = 'Dm Dm A7 A7 A7 A7 Dm Dm D7 D7 Gm Gm Dm A7 Dm Dm F F C7 C7 C7 C7 F F Gm Gm Dm Dm E7 E7 A7 A7';
const FAIR_TUNE = `A4:1 D5:1 F5:1 | E5:.5 F5:.5 E5:.5 D5:.5 C#5:.5 D5:.5 | E5:2 C#5:1 | A4:3
  | A4:1 C#5:1 E5:1 | Bb5:.5 A5:.5 G5:.5 F5:.5 E5:.5 C#5:.5 | D5:2 F5:1 | D5:2 r:1
  | F#5:1 A5:1 C6:1 | Bb5:.5 A5:.5 F#5:.5 A5:.5 D5:1 | Bb5:2 G5:1 | D5:3
  | F5:1 E5:.5 D5:.5 A4:1 | C#5:1 E5:1 G5:1 | F5:1 D5:1 A4:1 | D5:2 r:1
  | C5:1 F5:1 A5:1 | G5:.5 A5:.5 G5:.5 F5:.5 E5:.5 F5:.5 | G5:2 E5:1 | C5:3
  | E5:1 G5:1 Bb5:1 | A5:.5 Bb5:.5 A5:.5 G5:.5 F#5:.5 G5:.5 | A5:2 F5:1 | C5:2 r:1
  | D5:1 G5:1 Bb5:1 | A5:.5 G5:.5 F#5:.5 G5:.5 D5:1 | F5:1 A5:1 D6:1 | A5:3
  | G#5:1 B5:1 D6:1 | C6:.5 B5:.5 A5:.5 G#5:.5 F5:.5 E5:.5 | C#5:1 E5:1 G5:1 | A4:2 r:1`;

const fair = () => ({
  floor: piece({ bpm: 150, beats: 3, chords: FAIR_CHORDS }, {
    calm: {
      level: 0.07,
      by: (layer) => layer
        .tune('organ', 0.24, FAIR_TUNE)
        .comp('organ', 0.05, 53, [[1, 0.45], [2, 0.45]])
        .bass('bass', 0.36, 33, [[0, 0.9, 0]])
        .drum('brush', 0.1, '.xx'),
    },
    live: {
      level: 0.085,
      by: (layer) => layer
        .run('glock', 0.16, 74, 0.5, [0, 1, 2, 3, 2, 1])
        .bass('bass', 0.26, 45, [[0, 0.4, 0], [1, 0.4, 5], [2, 0.4, 8]])
        .drum('kick', 0.5, 'x.....x.....', 'x...x...x...')
        .drum('snare', 0.24, '....x.o.x.oo')
        .drum('hat', 0.14, 'x.xx.xx.xx.x'),
    },
    heat: {
      level: 0.06,
      by: (layer) => layer
        .comp('choir', 0.07, 57, [[0, 2.8]])
        .comp('brass', 0.08, 57, [[0, 0.35]], [[1, 0.35], [2, 0.35]])
        .drum('snare', 0.18, 'o.oooo', 'x.o.oo')
        .drum('kick', 0.3, '...x..'),
    },
  }),
  boss: piece({ bpm: 204, beats: 3, chords: FAIR_CHORDS }, {
    boss: {
      level: 0.12,
      by: (layer) => layer
        .tune('organ', 0.24, FAIR_TUNE)
        .tune('brass', 0.12, FAIR_TUNE, { shift: -12 })
        .comp('organ', 0.07, 53, [[1, 0.5], [2, 0.5]])
        .bass('bass', 0.42, 33, [[0, 0.8, 0], [1, 0.4, 5], [2, 0.4, 5]])
        .drum('kick', 0.6, 'x.....', 'x...x.')
        .drum('snare', 0.26, '..x.x.', '..x.xo')
        .strike('crash', 0.3, 0).strike('crash', 0.3, 48),
    },
    last: {
      level: 0.085,
      by: (layer) => layer
        .comp('choir', 0.12, 62, [[0, 2.9]])
        .run('glock', 0.2, 74, 0.5, [0, 2, 1, 3, 2, 4])
        .drum('hat', 0.2, 'xxxxxx')
        .drum('kick', 0.4, 'x.x.x.'),
    },
  }),
});

const late = lateSongs(piece);
const FLOORS = { 1: office, 2: ship, 3: fair, 4: late[4], 5: late[5], 6: late[6], 7: blocksSongs(piece), 8: backstageSongs(piece), 9: evictionSongs(piece), 10: undertowSongs(piece), 11: orbitSongs(piece), 12: holdingSongs(piece, { HOME_CHORDS, HOME_TUNE }), 13: glasshouseSongs(piece), 14: kitchenSongs(piece), 15: bookedSongs(piece, { HOLD_TUNE }) };
export const SONG_FLOORS = Object.freeze(Object.keys(FLOORS).map(Number));

/** What sounds in each part of a floor: a piece, and which of its layers. */
export const PARTS = Object.freeze({
  calm: { piece: 'floor', layers: ['calm'] },
  live: { piece: 'floor', layers: ['calm', 'live'] },
  heat: { piece: 'floor', layers: ['calm', 'live', 'heat'] },
  boss: { piece: 'boss', layers: ['boss'] },
  last: { piece: 'boss', layers: ['boss', 'last'] },
});

const written = new Map();

/** Whether a boss of this kind has a piece of its own on a floor. */
export const hasOwnSong = (floor, kind) => Object.hasOwn(songsOf(floor), kind);

/** The music of a floor. One without its own has the office's: it is on hold everywhere. */
export function songsOf(floor) {
  const number = Object.hasOwn(FLOORS, floor) ? Number(floor) : 1;
  if (!written.has(number)) written.set(number, FLOORS[number]());
  return written.get(number);
}
