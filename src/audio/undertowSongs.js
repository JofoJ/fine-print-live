// The music of Floor 10, in the way of songs.js, which hands over its `piece`: a hymn for a town that
// went under and kept the service times. Slow and minor, with one bell off the beat. The sea has the
// town's own tune, louder. The Oracle has hers, in questions.

const TIDE_CHORDS = 'Am Am F F Dm Dm E7 E7 Am C F Dm Am E7 Am E7';
const TIDE_TUNE = `A4:2 C5:1 E5:1 | D5:1.5 C5:.5 A4:2 | C5:2 A4:1 F4:1 | G4:1.5 A4:.5 C5:2
  | D5:2 F5:1 A5:1 | G5:1.5 F5:.5 D5:2 | E5:1 D5:1 B4:2 | G#4:3 r:1
  | E5:2 A5:1.5 G5:.5 | G5:1 E5:1 C5:2 | A5:1.5 G5:.5 F5:1 C5:1 | D5:1 E5:.5 F5:.5 A4:2
  | C5:1.5 B4:.5 A4:1 E5:1 | D5:1 B4:1 G#4:1 E4:1 | A4:3 r:1 | r:4`;

const DIVE_CHORDS = 'Bm Bm G G Em Em F#7 F#7 Bm D G Em Bm F#7 Bm F#7';
const DIVE_TUNE = `B4:.5 D5:.5 F#5:1 r:.5 E5:.5 D5:1 | F#5:1.5 A5:.5 B5:1 r:1 | B5:.5 A5:.5 G5:1 r:.5 D5:.5 B4:1 | D5:1.5 E5:.5 G5:1 r:1
  | E5:.5 F#5:.5 G5:1 r:.5 B5:.5 G5:1 | B5:1.5 A5:.5 G5:1 r:1 | A#5:.5 C#6:.5 E6:1 r:.5 C#6:.5 A#5:1 | F#5:3 r:1
  | D6:.5 C#6:.5 B5:1 F#5:1 D5:1 | A5:1.5 B5:.5 D6:1 A5:1 | B5:.5 A5:.5 G5:1 D5:1 B4:1 | G5:1.5 F#5:.5 E5:1 B4:1
  | F#5:.5 E5:.5 D5:1 B4:1 F#5:1 | E5:1 C#5:1 A#4:1 C#5:1 | B4:.5 D5:.5 F#5:.5 B5:.5 D6:1 B5:1 | A#5:1 C#6:1 r:2`;

const QUARTERS = [0, 1, 2, 3];
const EIGHTHS = [0, 0.5, 1, 1.5, 2, 2.5, 3, 3.5];

export const undertowSongs = (piece) => () => ({
  floor: piece({ bpm: 88, chords: TIDE_CHORDS }, {
    calm: {
      level: 0.066,
      by: (layer) => layer
        .tune('vibes', 0.26, TIDE_TUNE)
        .comp('choir', 0.05, 52, [[0, 3.8]])
        .bass('bass', 0.3, 33, [[0, 1.8, 0], [2, 1.8, 5]])
        // Nobody has rung it. It is never on the beat.
        .bass('glock', 0.11, 76, [[1.5, 1.4, 0]]),
    },
    live: {
      level: 0.084,
      by: (layer) => layer
        .run('marimba', 0.16, 57, 0.25, [0, 2, 1, 3, 2, 4, 3, 1])
        .bass('bass', 0.34, 33, [[0, 0.7, 0], [1.5, 0.4, 0], [2, 0.7, 5], [3.5, 0.4, 8]])
        .drum('kick', 0.48, 'x.....x.x.......', 'x.....x.x.....x.')
        .drum('snare', 0.2, '....x.......x...', '....x.......x..o')
        .drum('shaker', 0.13, 'xoxoxoxoxoxoxoxo'),
    },
    heat: {
      level: 0.062,
      by: (layer) => layer
        .tune('organ', 0.09, TIDE_TUNE, { shift: -12 })
        .run('strings', 0.06, 69, 0.5, [0, 1, 2, 3, 4, 3, 2, 1])
        .drum('tumba', 0.24, 'x..x..x.x..x..x.'),
    },
  }),
  boss: piece({ bpm: 132, chords: TIDE_CHORDS }, {
    boss: {
      level: 0.12,
      by: (layer) => layer
        .tune('brass', 0.2, TIDE_TUNE)
        .tune('organ', 0.13, TIDE_TUNE, { shift: -12 })
        .comp('strings', 0.07, 57, [[0, 1.8], [2, 1.8]])
        // It comes in, and it goes out.
        .bass('bass', 0.4, 33, EIGHTHS.map((at, i) => [at, 0.4, [0, 0, 5, 8, 8, 5, 0, 0][i]]))
        .drum('kick', 0.6, 'x.....x.x.......', 'x.....x.x...x.x.')
        .drum('snare', 0.3, '....x.......x...', '....x.......x.oo')
        .drum('tumba', 0.2, 'x.xx..x.x.xx..x.')
        .one('horn', 0.2, 'A2', 0, 3.6).one('horn', 0.2, 'A2', 32, 3.6)
        .strike('crash', 0.3, 0).strike('crash', 0.3, 32),
    },
    last: {
      level: 0.088,
      by: (layer) => layer
        .comp('choir', 0.12, 57, [[0, 3.8]])
        .bass('glock', 0.14, 76, [[0.5, 0.4, 0], [1.5, 0.4, 5], [2.5, 0.4, 0], [3.5, 0.4, 5]])
        .run('marimba', 0.16, 69, 0.25, [0, 1, 2, 3, 4, 3, 2, 1])
        .drum('kick', 0.38, '..x...x...x...x.')
        .drum('hat', 0.15, 'xoxoxoxoxoxoxoxo'),
    },
  }),
  // The other boss of the floor, by its kind.
  diving_oracle: piece({ bpm: 120, chords: DIVE_CHORDS }, {
    boss: {
      level: 0.12,
      by: (layer) => layer
        .tune('vibes', 0.3, DIVE_TUNE)
        .tune('brass', 0.11, DIVE_TUNE, { shift: -12 })
        .comp('choir', 0.05, 54, [[0, 3.6]])
        .comp('organ', 0.06, 54, [[2.5, 0.3], [3.5, 0.3]])
        .bass('bass', 0.4, 33, QUARTERS.flatMap((at) => [[at, 0.4, at % 2 ? 5 : 0], [at + 0.5, 0.25, 0]]))
        .drum('kick', 0.56, 'x...x...x...x...')
        .drum('snare', 0.26, '....x.......x...', '....x..o....x.oo')
        // Breathing, inside a helmet.
        .drum('brush', 0.16, 'x.......o.......')
        .strike('crash', 0.26, 0).strike('crash', 0.26, 32),
    },
    last: {
      level: 0.086,
      by: (layer) => layer
        .run('glock', 0.14, 74, 0.25, [0, 2, 1, 3, 2, 4, 3, 1])
        .comp('strings', 0.08, 57, [[0, 0.3], [1.5, 0.3], [3, 0.3]])
        .drum('kick', 0.36, '..x...x...x...x.')
        .drum('hat', 0.15, 'xoxxxoxxxoxxxoxx'),
    },
  }),
});
