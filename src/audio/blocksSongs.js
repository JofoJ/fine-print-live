// The music of Floor 7, in the way of songs.js, which hands over its `piece`: a city at night, seen
// from a car that is not on the ground. A slow tune, and a small machine under it that never stops.

const CITY_CHORDS = 'Am Am F F C C G G Am Am F F Dm Em F G';
const CITY_TUNE = `E5:1.5 A5:.5 G5:1 E5:1 | D5:.5 E5:1.5 r:2 | C5:1.5 F5:.5 E5:1 C5:1 | A4:3 r:1
  | G4:1.5 C5:.5 E5:1 G5:1 | F#5:.5 G5:1.5 E5:1 r:1 | D5:1.5 G5:.5 B5:1 A5:.5 G5:.5 | D5:3 r:1
  | A5:1.5 C6:.5 B5:1 A5:1 | G5:.5 A5:1.5 E5:2 | F5:1.5 A5:.5 C6:1 A5:1 | G5:.5 F5:1.5 C5:2
  | D5:1 F5:1 A5:1.5 F5:.5 | E5:1 G5:1 B5:1.5 G5:.5 | A5:1 G5:.5 F5:.5 E5:1 C5:1 | D5:2 B4:1 r:1`;

const QUARTERS = [0, 1, 2, 3];

export const blocksSongs = (piece) => () => ({
  floor: piece({ bpm: 104, chords: CITY_CHORDS }, {
    calm: {
      level: 0.07,
      by: (layer) => layer
        .tune('lounge', 0.15, CITY_TUNE)
        .comp('strings', 0.05, 57, [[0, 3.8]])
        .run('glock', 0.05, 69, 0.5, [0, 2, 1, 3, 2, 4, 3, 1])
        .bass('bass', 0.3, 33, [[0, 1.4, 0], [1.5, 0.4, 0], [2.5, 1.2, 5]])
        .drum('kick', 0.22, 'x.......x.......')
        .drum('rim', 0.07, '....x.......x...'),
    },
    live: {
      level: 0.085,
      by: (layer) => layer
        .run('organ', 0.08, 57, 0.25, [0, 1, 2, 3, 2, 1, 4, 2])
        .bass('bass', 0.36, 33, QUARTERS.flatMap((at) => [0, 0.25, 0.5, 0.75].map((by) => [at + by, 0.2, by === 0.5 ? 8 : 0])))
        .drum('kick', 0.5, 'x...x...x...x...')
        .drum('snare', 0.26, '....x.......x...', '....x.......x..o')
        .drum('hat', 0.13, '..x...x...x...x.'),
    },
    heat: {
      level: 0.062,
      by: (layer) => layer
        .comp('brass', 0.09, 57, [[0, 0.3], [0.75, 0.3], [1.5, 0.3]], [[2, 0.3], [2.75, 0.3], [3.5, 0.3]])
        .tune('strings', 0.08, CITY_TUNE, { shift: 12 })
        .drum('hat', 0.13, 'xxxxxxxxxxxxxxxx')
        .drum('tumba', 0.2, '...x..x....x..x.'),
    },
  }),
  boss: piece({ bpm: 142, chords: CITY_CHORDS }, {
    boss: {
      level: 0.12,
      by: (layer) => layer
        .tune('brass', 0.2, CITY_TUNE, { shift: -12 })
        .run('organ', 0.09, 57, 0.25, [0, 2, 1, 2])
        .bass('bass', 0.42, 33, QUARTERS.flatMap((at) => [[at, 0.22, 0], [at + 0.5, 0.22, 8], [at + 0.75, 0.2, 0]]))
        .drum('kick', 0.6, 'x...x...x...x.x.')
        .drum('snare', 0.28, '....x..o....x...', '....x..o....x.oo')
        .drum('hat', 0.14, '..x...x...x...x.')
        .strike('crash', 0.28, 0).strike('crash', 0.28, 32),
    },
    last: {
      level: 0.088,
      by: (layer) => layer
        .tune('organ', 0.12, CITY_TUNE)
        .comp('choir', 0.11, 57, [[0, 3.8]])
        .run('glock', 0.15, 69, 0.25, [0, 2, 4, 3, 2, 3, 1, 2])
        .drum('hat', 0.16, 'xoxoxoxoxoxoxoxo')
        .drum('kick', 0.28, '..x...x...x...x.'),
    },
  }),
});
