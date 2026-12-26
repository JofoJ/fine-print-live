// The music of Floor 12, in the way of songs.js, which hands over its `piece`: the tune that Lesser Haven has
// always had, in a major key for once. It is on brass, which belonged to the show, played by people who found
// the instruments: one of them comes in late, and the tuba has been told that it is a plough. Her second in
// possession has a march. The Receiver has the tune as well, in the minor and in tune, as he has received it.

const HOLD_CHORDS = 'D D Bm Bm Em Em A7 A7 D D Bm F#m Em D A7 A7 G G D7 D7 C C G G Em Em D D A7 A7 D D';
// Floor 15 has it too, in the dark.
export const HOLD_TUNE = `A4:1 D5:1 F#5:1 | E5:.5 F#5:.5 D5:2 | D5:1 F#5:1 B5:1 | A5:.5 B5:.5 F#5:2
  | G5:1 B5:1 D6:1 | C#6:.5 B5:.5 G5:2 | A5:1 G5:1 E5:1 | C#5:3
  | A4:1 D5:1 F#5:1 | A5:2 F#5:1 | D6:2 B5:1 | C#6:2 A5:1
  | B5:1 G5:1 D5:1 | F#5:2 D5:1 | E5:1 G5:1 C#5:1 | A4:2 r:1
  | D5:1 G5:1 B5:1 | A5:.5 B5:.5 G5:2 | A5:1 F#5:1 D5:1 | C6:.5 B5:.5 A5:2
  | G5:1 C6:1 E6:1 | D6:.5 E6:.5 C6:2 | B5:1 D6:1 G5:1 | G5:2 r:1
  | D5:1 G5:1 B5:1 | A5:.5 B5:.5 G5:2 | F#5:1 A5:1 D6:1 | A5:3
  | G5:1 E5:1 C#5:1 | E5:1 G5:1 A5:1 | F#5:1 E5:.5 D5:.5 A4:1 | D5:2 r:1`;
/** Whoever is late: the end of a line, after everybody else has got there. */
const LATE = `r:3 | r:2.5 D5:.5 | r:3 | r:2.5 F#5:.5 | r:3 | r:3 | r:3 | r:1 C#5:.5 E5:.5 A4:1
  | r:3 | r:2.5 F#5:.5 | r:3 | r:2.5 A5:.5 | r:3 | r:3 | r:3 | r:2 A4:1
  | r:3 | r:2.5 G5:.5 | r:3 | r:2.5 A5:.5 | r:3 | r:2.5 C6:.5 | r:3 | r:2 G5:1
  | r:3 | r:2.5 G5:.5 | r:3 | r:1 A5:.5 F#5:.5 A5:1 | r:3 | r:3 | r:3 | r:2 D5:1`;

const MARCH_CHORDS = 'Em Em C B7 Em G Am B7 Em Em C B7 Am Em B7 B7 G D Em B7 Am Em B7 Em';
const MARCH_TUNE = `E5:.75 E5:.25 G5:1 B5:1 G5:1 | F#5:.5 G5:.5 F#5:.5 E5:.5 B4:2 | C5:.75 C5:.25 E5:1 G5:1 E5:1 | D#5:1 F#5:1 B4:2
  | E5:.75 E5:.25 G5:1 B5:1 E6:1 | D6:1.5 C6:.5 B5:1 G5:1 | A5:.5 B5:.5 C6:1 A5:1 E5:1 | F#5:2 r:2
  | E5:.75 E5:.25 G5:1 B5:1 G5:1 | F#5:.5 G5:.5 F#5:.5 E5:.5 B4:2 | C5:.75 C5:.25 E5:1 G5:1 C6:1 | B5:1 A5:1 F#5:1 D#5:1
  | A5:1.5 B5:.5 C6:1 A5:1 | G5:1.5 A5:.5 B5:1 E5:1 | F#5:1 D#5:1 F#5:1 A5:1 | B5:2 r:2
  | D5:.75 D5:.25 G5:1 B5:1 D6:1 | A5:1.5 F#5:.5 D5:2 | E5:.75 E5:.25 G5:1 B5:1 G5:1 | F#5:1 A5:1 B5:2
  | C6:.75 B5:.25 A5:1 E5:1 A5:1 | B5:.75 A5:.25 G5:1 E5:1 G5:1 | F#5:.5 E5:.5 D#5:1 F#5:1 A5:1 | E5:2 r:2`;

export const holdingSongs = (piece, { HOME_CHORDS, HOME_TUNE }) => () => ({
  floor: piece({ bpm: 134, beats: 3, chords: HOLD_CHORDS }, {
    calm: {
      level: 0.062,
      by: (layer) => layer
        .tune('brass', 0.14, HOLD_TUNE, { shift: -12 })
        .tune('horn', 0.09, LATE, { shift: -12 })
        .tune('glock', 0.05, HOLD_TUNE)
        .comp('organ', 0.03, 57, [[1, 0.4], [2, 0.4]])
        .bass('bass', 0.3, 33, [[0, 0.8, 0]], [[0, 0.8, 5]])
        .drum('brush', 0.08, 'x.o.o.'),
    },
    live: {
      level: 0.078,
      by: (layer) => layer
        .run('marimba', 0.16, 57, 0.5, [0, 2, 1, 3, 2, 4])
        .bass('bass', 0.3, 45, [[0, 0.4, 0], [1, 0.4, 5], [2, 0.4, 8]])
        .drum('kick', 0.5, 'x.....x.....', 'x.....x...x.')
        .drum('snare', 0.24, '....x...x...', '....x...x.oo')
        // A pan lid, and the other pan lid.
        .drum('bell', 0.07, '....x.......', '........x...')
        .drum('shaker', 0.13, 'xoxoxoxoxoxo'),
    },
    heat: {
      level: 0.056,
      by: (layer) => layer
        .comp('brass', 0.07, 57, [[1, 0.3], [2, 0.3]], [[0, 0.3], [1.5, 0.3], [2.5, 0.3]])
        .run('strings', 0.06, 69, 0.5, [0, 1, 2, 3, 2, 1])
        .drum('tumba', 0.22, 'x..x.x', 'x.xx.x'),
    },
  }),
  // The Receiver: Floor 9's own notes, very slightly faster than is polite.
  boss: piece({ bpm: 176, beats: 3, chords: HOME_CHORDS }, {
    boss: {
      level: 0.12,
      by: (layer) => layer
        .tune('strings', 0.17, HOME_TUNE)
        .tune('brass', 0.15, HOME_TUNE, { shift: -12 })
        .run('keys', 0.09, 69, 0.5, [0, 1, 2, 3, 2, 1])
        .comp('strings', 0.06, 53, [[1, 0.35], [2, 0.35]])
        .bass('bass', 0.42, 33, [[0, 0.8, 0], [1, 0.4, 5], [2, 0.4, 5]])
        .drum('kick', 0.58, 'x.....', 'x....x')
        .drum('snare', 0.25, '..x.x.', '..x.xo')
        // Each page, as it is turned.
        .drum('brush', 0.2, 'x.....', '......')
        .one('horn', 0.19, 'D2', 0, 5.6).one('horn', 0.17, 'F2', 48, 5.6)
        .strike('crash', 0.26, 0).strike('crash', 0.26, 48),
    },
    last: {
      level: 0.088,
      by: (layer) => layer
        .comp('choir', 0.12, 57, [[0, 2.8]])
        .run('glock', 0.15, 74, 0.5, [0, 3, 1, 4, 2, 3])
        .drum('kick', 0.36, '...x..')
        .drum('tick', 0.17, 'xxxxxx')
        .drum('hat', 0.14, 'x.xxx.'),
    },
  }),
  // The other boss of the floor, by its kind.
  second_in_possession: piece({ bpm: 168, chords: MARCH_CHORDS }, {
    boss: {
      level: 0.12,
      by: (layer) => layer
        .tune('brass', 0.22, MARCH_TUNE)
        .tune('horn', 0.13, MARCH_TUNE, { shift: -12 })
        .comp('organ', 0.06, 52, [[1, 0.35], [3, 0.35]])
        .bass('bass', 0.42, 33, [[0, 0.7, 0], [1, 0.4, 5], [2, 0.7, 0], [3, 0.4, 5]])
        .drum('kick', 0.58, 'x...x...x...x...')
        // One boot, and then the other.
        .drum('snare', 0.3, '..x...x...x.x.xo', '..x...x...x.xoxo')
        .drum('tumba', 0.18, 'x.......x.......')
        .strike('crash', 0.28, 0).strike('crash', 0.28, 48),
    },
    last: {
      level: 0.086,
      by: (layer) => layer
        .comp('choir', 0.11, 52, [[0, 3.7]])
        .run('marimba', 0.16, 64, 0.25, [0, 2, 1, 3, 2, 4, 3, 1])
        .drum('kick', 0.36, '..x...x...x...x.')
        .drum('hat', 0.15, 'xoxoxoxoxoxoxoxo'),
    },
  }),
});
