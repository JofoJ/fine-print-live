// The music of Floor 8, in the way of songs.js, which hands over its `piece`: a show that is going on
// without you, on the other side of the cloth. A tune on tiptoe, a clock, and a band that comes in when it is cued.

const WINGS_CHORDS = 'Dm Dm Gm Gm Bb Bb A7 A7 Dm F Gm Bb Dm A7 Dm A7';
const WINGS_TUNE = `D5:.5 r:.5 F5:.5 r:.5 A5:1 G#5:.5 A5:.5 | F5:.5 r:.5 D5:.5 r:.5 A4:2 | G4:.5 r:.5 Bb4:.5 r:.5 D5:1 C#5:.5 D5:.5 | Bb4:.5 r:.5 G4:.5 r:.5 D5:2
  | F5:.5 r:.5 D5:.5 r:.5 Bb5:1 A5:.5 F5:.5 | G5:.5 F5:.5 D5:.5 r:.5 Bb4:2 | C#5:.5 r:.5 E5:.5 r:.5 G5:1 F5:.5 E5:.5 | A5:1.5 G5:.5 E5:1 C#5:1
  | D5:.5 r:.5 F5:.5 r:.5 A5:1 D6:1 | C6:.5 A5:.5 F5:.5 r:.5 C5:1 F5:1 | Bb5:.5 A5:.5 G5:.5 r:.5 D5:1 G5:1 | F5:.5 D5:.5 Bb4:.5 r:.5 F5:1 D5:1
  | A5:1.5 F5:.5 D5:1 F5:1 | E5:.5 F5:.5 E5:.5 C#5:.5 A4:1 E5:1 | D5:.5 r:.5 A4:.5 r:.5 D5:.5 r:1.5 | r:2 A4:.5 C#5:.5 E5:.5 G5:.5`;

const QUARTERS = [0, 1, 2, 3];

export const backstageSongs = (piece) => () => ({
  floor: piece({ bpm: 112, chords: WINGS_CHORDS }, {
    calm: {
      level: 0.07,
      by: (layer) => layer
        .tune('glock', 0.12, WINGS_TUNE)
        .comp('strings', 0.045, 57, [[0, 0.35], [2, 0.35]])
        .bass('bass', 0.3, 38, [[0, 0.45, 0], [2, 0.45, 5]])
        .drum('rim', 0.09, 'x...x...x...x...')
        .drum('hat', 0.04, '..x...x...x...x.'),
    },
    live: {
      level: 0.085,
      by: (layer) => layer
        .comp('organ', 0.08, 57, [[0.5, 0.3], [1.5, 0.3], [2.5, 0.3], [3.5, 0.3]])
        .bass('bass', 0.38, 38, [[0, 0.4, 0], [1, 0.4, 5], [2, 0.4, 0], [3, 0.4, 5], [3.5, 0.3, 8]])
        .drum('kick', 0.46, 'x.......x.......', 'x.......x.....x.')
        .drum('snare', 0.24, '....x.......x...', '....x.......x.oo')
        .drum('hat', 0.12, 'x.x.x.x.x.x.x.x.'),
    },
    heat: {
      level: 0.062,
      by: (layer) => layer
        .tune('brass', 0.1, WINGS_TUNE, { shift: -12 })
        .run('strings', 0.06, 69, 0.5, [0, 2, 1, 3])
        .drum('tumba', 0.2, 'x..x..x.x..x..x.'),
    },
  }),
  boss: piece({ bpm: 148, chords: WINGS_CHORDS }, {
    boss: {
      level: 0.12,
      by: (layer) => layer
        .tune('brass', 0.2, WINGS_TUNE, { shift: -12 })
        .comp('organ', 0.09, 57, [[0.5, 0.25], [1.5, 0.25], [2.5, 0.25], [3.5, 0.25]])
        .bass('bass', 0.42, 38, QUARTERS.flatMap((at) => [[at, 0.3, at % 2 ? 5 : 0], [at + 0.5, 0.2, 0]]))
        .drum('kick', 0.58, 'x...x...x...x...', 'x...x...x..xx...')
        .drum('snare', 0.28, '..x...x...x...x.', '..x...x...x.x.xx')
        .drum('hat', 0.13, 'x.x.x.x.x.x.x.x.')
        .strike('crash', 0.28, 0).strike('crash', 0.28, 32),
    },
    last: {
      level: 0.088,
      by: (layer) => layer
        .tune('glock', 0.16, WINGS_TUNE, { shift: 12 })
        .comp('choir', 0.11, 57, [[0, 3.8]])
        .run('strings', 0.1, 69, 0.25, [0, 2, 1, 2])
        .drum('hat', 0.15, 'xoxoxoxoxoxoxoxo')
        .drum('tumba', 0.24, 'x..x..x.x..x..xx'),
    },
  }),
});
