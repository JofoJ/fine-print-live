// The music of Floors 4 to 6, in the way of songs.js, which hands over its `piece`.

/** A library after closing: small bells on tiptoe, in case somebody is still in. */
const LIBRARY_CHORDS = 'Em Em C C Am Am B7 B7 Em Em G G Am C B7 Em';
const LIBRARY_TUNE = `E5:.5 r:.5 G5:.5 r:.5 B5:1 A5:.5 G5:.5 | F#5:.5 r:.5 E5:.5 r:.5 B4:2 | C5:.5 r:.5 E5:.5 r:.5 G5:1 F#5:.5 E5:.5 | D5:.5 r:.5 C5:.5 r:.5 G4:2
  | A4:.5 r:.5 C5:.5 r:.5 E5:1 D5:.5 C5:.5 | E5:.5 r:.5 A5:.5 r:.5 C6:2 | B5:.5 A5:.5 F#5:.5 D#5:.5 B4:1 D#5:1 | F#5:2 r:2
  | E5:.5 r:.5 G5:.5 r:.5 B5:1 D6:1 | E6:.5 D6:.5 B5:.5 G5:.5 E5:2 | D5:.5 r:.5 G5:.5 r:.5 B5:1 A5:.5 G5:.5 | A5:.5 B5:.5 A5:.5 G5:.5 D5:2
  | C6:.5 B5:.5 A5:.5 E5:.5 C5:1 E5:1 | G5:.5 F#5:.5 E5:.5 C5:.5 G4:1 E5:1 | D#5:.5 F#5:.5 A5:.5 B5:.5 D#6:1 C6:.5 A5:.5 | B5:.5 G5:.5 E5:1 r:2`;

/** A departure lounge: the three notes before an announcement, which never comes. */
const LOUNGE_CHORDS = 'Fmaj7 Fmaj7 Dm7 Dm7 Gm7 Gm7 C7 C7 Am7 D7 Gm7 C7 Fmaj7 Bb6 C7 Fmaj7';
const LOUNGE_TUNE = `A5:1 F5:1 C5:1.5 D5:.5 | E5:2 r:2 | F5:1 D5:1 A4:1.5 C5:.5 | D5:2 r:2
  | D5:.5 F5:1 G5:1 F5:.5 D5:1 | Bb5:1.5 A5:.5 G5:2 | E5:.5 G5:1 Bb5:1 G5:.5 E5:1 | C5:2 r:2
  | C6:1 A5:1 E5:1.5 G5:.5 | F#5:1 A5:1 C6:2 | Bb5:1.5 A5:.5 G5:1 D5:1 | E5:1.5 F5:.5 G5:1 Bb5:1
  | A5:1 F5:1 C6:1.5 A5:.5 | G5:1 F5:1 D5:1.5 F5:.5 | E5:.5 F5:.5 G5:.5 A5:.5 Bb5:1 E5:1 | F5:2 r:2`;

/** A procession for people who have been told where to stand. */
const ESTATE_CHORDS = 'D A D G D A A7 D Bm F#m G D Em A7 D D';
const ESTATE_TUNE = `D5:1 F#5:.5 G5:.5 A5:1.5 F#5:.5 | E5:1 C#5:.5 D5:.5 E5:2 | F#5:1 A5:.5 B5:.5 D6:1.5 A5:.5 | B5:1 G5:.5 A5:.5 B5:2
  | A5:.5 G5:.5 F#5:.5 E5:.5 D5:1 F#5:1 | E5:.5 F#5:.5 E5:.5 D5:.5 C#5:1 A4:1 | G5:1 E5:.5 F#5:.5 G5:.5 F#5:.5 E5:.5 C#5:.5 | D5:3 r:1
  | B5:1 D6:.5 C#6:.5 B5:1 F#5:1 | A5:1 C#6:.5 B5:.5 A5:2 | G5:1 B5:.5 A5:.5 G5:1 D5:1 | F#5:1 A5:.5 G5:.5 F#5:2
  | E5:.5 F#5:.5 G5:.5 A5:.5 B5:1 G5:1 | C#6:1 B5:.5 A5:.5 G5:1 E5:1 | F#5:.5 G5:.5 A5:.5 B5:.5 A5:.5 G5:.5 F#5:.5 E5:.5 | D5:2 r:2`;

const QUARTERS = [0, 1, 2, 3];

export const lateSongs = (piece) => ({
  4: () => ({
    floor: piece({ bpm: 96, chords: LIBRARY_CHORDS }, {
      calm: {
        level: 0.065,
        by: (layer) => layer
          .tune('glock', 0.24, LIBRARY_TUNE)
          .comp('choir', 0.035, 52, [[0, 3.8]])
          .bass('bass', 0.3, 28, [[0, 0.9, 0], [2, 0.9, 5]])
          .drum('rim', 0.05, 'x.......', '....x...'),
      },
      live: {
        level: 0.082,
        by: (layer) => layer
          .run('organ', 0.09, 57, 0.25, [0, 2, 1, 2, 3, 2, 1, 2])
          .bass('bass', 0.3, 40, QUARTERS.flatMap((at) => [[at, 0.35, 0], [at + 0.5, 0.35, at % 2 ? 5 : 8]]))
          .drum('kick', 0.46, 'x.....x.x.......', 'x.....x...x.x...')
          .drum('snare', 0.2, '....x.......x..o')
          .drum('shaker', 0.13, 'xoxoxoxoxoxoxoxo'),
      },
      heat: {
        level: 0.06,
        by: (layer) => layer
          .tune('organ', 0.09, LIBRARY_TUNE, { shift: -12 })
          .comp('brass', 0.07, 52, [[0, 0.4], [2.5, 0.4]], [[1.5, 0.4], [3, 0.4]])
          .drum('tumba', 0.24, 'x..x..x.x..x..x.')
          .drum('snare', 0.14, '..o...o...o.oooo'),
      },
    }),
    boss: piece({ bpm: 138, chords: LIBRARY_CHORDS }, {
      boss: {
        level: 0.12,
        by: (layer) => layer
          .tune('organ', 0.2, LIBRARY_TUNE)
          .tune('glock', 0.12, LIBRARY_TUNE)
          .comp('choir', 0.07, 52, [[0, 3.8]])
          .bass('bass', 0.4, 28, [0, 0.5, 1, 1.5, 2, 2.5, 3, 3.5].map((at) => [at, 0.36, at === 1.5 || at === 3.5 ? 5 : 0]))
          .drum('kick', 0.6, 'x..x..x.x..x..x.')
          .drum('snare', 0.28, '....x.......x.oo')
          // The bell for closing.
          .one('horn', 0.18, 'E2', 0, 3.6).one('horn', 0.18, 'E2', 32, 3.6)
          .strike('crash', 0.26, 0).strike('crash', 0.26, 32),
      },
      last: {
        level: 0.085,
        by: (layer) => layer
          .run('glock', 0.15, 76, 0.25, [0, 1, 2, 3, 2, 1, 2, 1])
          .comp('brass', 0.1, 52, [[0, 0.5], [1.5, 0.5], [3, 0.5]])
          .drum('hat', 0.18, 'x.xxx.xxx.xxx.xx')
          .drum('kick', 0.4, '..x...x...x...xx'),
      },
    }),
  }),
  5: () => ({
    floor: piece({ bpm: 118, chords: LOUNGE_CHORDS }, {
      calm: {
        level: 0.07,
        by: (layer) => layer
          .tune('keys', 0.26, LOUNGE_TUNE)
          .comp('lounge', 0.05, 52, [[0, 1.4], [1.5, 0.4], [2.5, 1.2]])
          .bass('bass', 0.3, 29, [[0, 1.3, 0], [1.5, 0.4, 5], [2, 1.3, 5], [3.5, 0.4, 0]])
          .drum('rim', 0.08, 'x..x..x...x..x..'),
      },
      live: {
        level: 0.085,
        by: (layer) => layer
          .run('glock', 0.12, 65, 0.25, [0, 2, 1, 3, 2, 4, 3, 1])
          .bass('bass', 0.3, 41, QUARTERS.flatMap((at) => [[at + 0.25, 0.2, 0], [at + 0.5, 0.2, 8], [at + 0.75, 0.2, at % 2 ? 5 : 0]]))
          .drum('kick', 0.52, 'x...x...x...x...')
          .drum('snare', 0.2, '....x.......x...')
          .drum('hat', 0.13, 'o.xoo.xoo.xoo.xo')
          .drum('conga', 0.12, '...x..x....x..x.'),
      },
      heat: {
        level: 0.06,
        by: (layer) => layer
          .comp('brass', 0.07, 57, [[0.75, 0.3], [2.25, 0.3]], [[0.75, 0.3], [1.5, 0.3], [3.25, 0.3]])
          .drum('conga', 0.2, '..x..x.x..x..xx.')
          .drum('snare', 0.14, '.......o..o...oo'),
      },
    }),
    boss: piece({ bpm: 156, chords: LOUNGE_CHORDS }, {
      boss: {
        level: 0.12,
        by: (layer) => layer
          .tune('brass', 0.17, LOUNGE_TUNE)
          .tune('keys', 0.16, LOUNGE_TUNE, { shift: -12 })
          .comp('lounge', 0.07, 52, [[0.5, 0.3], [1.5, 0.3], [2.5, 0.3], [3.5, 0.3]])
          .bass('bass', 0.38, 29, QUARTERS.flatMap((at) => [[at, 0.3, 0], [at + 0.5, 0.3, 8]]))
          .drum('kick', 0.6, 'x...x...x...x.x.')
          .drum('snare', 0.28, '....x..o....x..o')
          .drum('hat', 0.13, 'x.xxx.xxx.xxx.xx')
          .strike('crash', 0.26, 0).strike('crash', 0.26, 32),
      },
      last: {
        level: 0.085,
        by: (layer) => layer
          .comp('choir', 0.11, 57, [[0, 3.8]])
          .run('glock', 0.17, 77, 0.25, [0, 1, 2, 4, 3, 2, 1, 2])
          .drum('kick', 0.4, '..x...x...x...x.')
          .drum('shaker', 0.2, 'xxxxxxxxxxxxxxxx'),
      },
    }),
  }),
  6: () => ({
    floor: piece({ bpm: 108, chords: ESTATE_CHORDS }, {
      calm: {
        level: 0.072,
        by: (layer) => layer
          .tune('organ', 0.17, ESTATE_TUNE)
          .comp('glock', 0.07, 62, [[0, 0.4], [1, 0.4], [2, 0.4], [3, 0.4]])
          .bass('bass', 0.32, 33, [[0, 0.9, 0], [2, 0.9, 5]])
          .drum('tumba', 0.12, 'x...x.x.'),
      },
      live: {
        level: 0.085,
        by: (layer) => layer
          .run('keys', 0.16, 57, 0.25, [0, 1, 2, 3, 4, 3, 2, 1])
          .bass('bass', 0.28, 45, QUARTERS.flatMap((at) => [[at, 0.4, at % 2 ? 5 : 0], [at + 0.5, 0.4, 8]]))
          .drum('kick', 0.48, 'x...x...x...x...')
          .drum('snare', 0.24, 'x.oox.oox.oox.xx'),
      },
      heat: {
        level: 0.062,
        by: (layer) => layer
          .tune('brass', 0.1, ESTATE_TUNE, { shift: -12 })
          .drum('kick', 0.3, '..x...x...x...x.')
          .drum('bell', 0.1, 'x...x...x...x...'),
      },
    }),
    boss: piece({ bpm: 148, chords: ESTATE_CHORDS }, {
      boss: {
        level: 0.12,
        by: (layer) => layer
          .tune('brass', 0.22, ESTATE_TUNE)
          .comp('organ', 0.07, 57, [[0, 0.8], [1, 0.8], [2, 0.8], [3, 0.8]])
          .bass('bass', 0.4, 33, QUARTERS.flatMap((at) => [[at, 0.4, 0], [at + 0.5, 0.2, 0], [at + 0.75, 0.2, at % 2 ? 5 : 8]]))
          .drum('kick', 0.6, 'x..xx...x..xx...')
          .drum('snare', 0.26, 'x.oox.oox.oox.xx')
          .one('horn', 0.2, 'D2', 0, 3.6).one('horn', 0.18, 'B2', 32, 3.6)
          .strike('crash', 0.28, 0).strike('crash', 0.28, 32),
      },
      last: {
        level: 0.088,
        by: (layer) => layer
          .comp('choir', 0.13, 62, [[0, 3.8]])
          .run('glock', 0.17, 74, 0.25, [0, 2, 1, 3, 2, 4, 3, 2])
          .drum('hat', 0.18, 'x.xxx.xxx.xxx.xx')
          .drum('tumba', 0.24, '..x..xx...x..xx.'),
      },
    }),
  }),
});
