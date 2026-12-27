// The music of Floor 13, in the way of songs.js, which hands over its `piece`: a slow song for a garden that
// nobody has walked in for four hundred years. It rocks in six, on rubbed glass, over the one note that the
// ship has hummed all that time. The Head Gardener has a small neat dance, with an apology at the end of the
// line. The Perennial's tune ends, and comes up again somewhere else.

// A beat is a sixth of a bar. The last bar does not come home: it goes round to the first.
const GARDEN_CHORDS = 'Eb Gm Cm7 Ab Eb Db Ab Bb Cm Gm Ab Eb Fm7 Db Eb Bb';
const GARDEN_TUNE = `G4:2 Bb4:1 F5:2 Eb5:1 | D5:3 Bb4:2 r:1 | G4:2 Bb4:1 G5:2 F5:1 | Eb5:3 C5:3
  | Bb4:2 Eb5:1 Bb5:2 G5:1 | Ab5:3 F5:2 Eb5:1 | C5:2 Eb5:1 Ab5:2 G5:1 | F5:4 r:2
  | G5:2 C6:1 Bb5:2 G5:1 | F5:2 D5:1 Bb4:3 | C5:2 Eb5:1 G5:2 Eb5:1 | F5:1 Eb5:1 Bb4:1 G4:3
  | Ab4:2 C5:1 Eb5:2 F5:1 | Ab5:2 F5:1 Db5:3 | G4:2 Bb4:1 F5:2 Eb5:1 | D5:3 r:3`;
/** The ship. It is on the same note under every chord. */
const HUM = Array(16).fill('Bb2:6').join(' | ');

const TIDY_CHORDS = 'Gm D7 Gm Gm Cm Gm D7 D7 Gm D7 Gm G7 Cm Gm D7 Gm Bb F Bb Eb Cm Gm D7 D7';
/** Every note is cut off short, and each line ends on a sigh: it is so sorry. */
const TIDY_TUNE = `D5:.5 r:.5 G5:.5 r:.5 Bb5:.5 A5:.5 G5:1 | A5:.5 r:.5 F#5:.5 r:.5 D5:1 r:1 | Bb4:.5 r:.5 D5:.5 r:.5 G5:.5 F5:.5 D5:1 | Eb5:.5 D5:1.5 r:2
  | C5:.5 r:.5 Eb5:.5 r:.5 G5:.5 F5:.5 Eb5:1 | D5:.5 r:.5 Bb4:.5 r:.5 G4:1 r:1 | F#4:.5 A4:.5 C5:.5 D5:.5 F#5:.5 r:.5 A5:.5 r:.5 | Bb5:.5 A5:1.5 r:2
  | D5:.5 r:.5 G5:.5 r:.5 Bb5:.5 A5:.5 G5:1 | A5:.5 r:.5 F#5:.5 r:.5 D5:.5 F#5:.5 A5:1 | G5:.5 r:.5 Bb5:.5 r:.5 D6:.5 C6:.5 Bb5:1 | Ab5:.5 G5:1.5 r:2
  | Eb5:.5 r:.5 G5:.5 r:.5 C6:.5 Bb5:.5 G5:1 | D5:.5 r:.5 G5:.5 r:.5 Bb5:1 r:1 | A5:.5 F#5:.5 D5:.5 C5:.5 A4:.5 r:.5 F#4:.5 r:.5 | G4:.5 r:.5 D5:.5 r:.5 G5:.5 r:1.5
  | F5:1 D5:.5 r:.5 Bb4:.5 C5:.5 D5:1 | C5:1 A4:.5 r:.5 F4:.5 G4:.5 A4:1 | Bb4:.5 r:.5 D5:.5 r:.5 F5:.5 G5:.5 Bb5:1 | Ab5:.5 G5:1.5 r:2
  | C6:1 G5:.5 r:.5 Eb5:.5 F5:.5 G5:1 | Bb5:1 G5:.5 r:.5 D5:.5 Eb5:.5 D5:1 | C5:.5 r:.5 D5:.5 r:.5 F#5:.5 A5:.5 C6:1 | Bb5:.5 A5:.5 r:1 F#5:.5 r:.5 D5:.5 r:.5`;
/** What it has wanted to say in each of those rests. */
const RUDE_TUNE = `r:4 | r:3 D4:.5 D4:.5 | r:4 | r:1.5 G4:.5 Bb4:.5 D5:.5 G5:1
  | r:4 | r:3 G4:.5 G4:.5 | r:4 | r:1.5 D4:.5 F#4:.5 A4:.5 D5:1
  | r:4 | r:3 D4:.5 D4:.5 | r:4 | r:1.5 G4:.5 B4:.5 D5:.5 F5:1
  | r:4 | r:3 G4:.5 G4:.5 | r:4 | r:2.5 G4:.5 G4:.5 G4:.5
  | r:4 | r:4 | r:4 | r:1.5 Eb4:.5 G4:.5 Bb4:.5 Eb5:1
  | r:4 | r:4 | r:4 | r:1 D4:.5 F#4:.5 A4:.5 C5:.5 D5:1`;

// Eight bars, which open as the garden's tune does, in the minor. They are written once and come up three
// times, each a minor third over the last: three beds.
const BLOOM_CHORDS = 'Cm Ab Fm Cm Ab Fm G7 Cm Ebm B Abm Ebm B Abm Bb7 Ebm F#m D Bm F#m D Bm C#7 F#m';
const BLOOM_TUNE = `Eb4:2 G4:1 D5:2 C5:1 | Ab4:2 C5:1 Eb5:3 | F5:2 Eb5:1 C5:2 Ab4:1 | G4:3 r:1 G4:1 C5:1
  | Eb5:2 C5:1 Ab5:2 G5:1 | F5:2 Ab5:1 G5:1 F5:1 C5:1 | D5:2 F5:1 B4:3 | C5:2 r:4`;
const BEDS = [0, 3, 6];
const BED_BARS = 8;
/** The tune in each bed in turn. */
const inEachBed = (layer, voice, gain, shift = 0) => BEDS.reduce((so, up, i) => (
  so.tune(voice, gain, 'r:6 | '.repeat(BED_BARS * i) + BLOOM_TUNE, { shift: shift + up })), layer);
/** Seven bars of this, and then the bar it is dead in. */
const untilItDies = (bar, dead) => [...Array(BED_BARS - 1).fill(bar), dead];

export const glasshouseSongs = (piece) => () => ({
  floor: piece({ bpm: 160, beats: 6, chords: GARDEN_CHORDS }, {
    calm: {
      level: 0.066,
      by: (layer) => layer
        .tune('glass', 0.2, GARDEN_TUNE)
        .tune('lounge', 0.07, HUM)
        .comp('strings', 0.04, 55, [[0, 5.6]])
        .bass('bass', 0.23, 33, [[0, 2.7, 0], [3, 2.7, 5]])
        // It drips. Five bars to the round, so that it is never twice in the same place.
        .drum('drip', 0.24, '.......x....', '............', '...x.....o..', '..........x.', '.o..........')
        .one('glock', 0.12, 'F6', 11.5, 0.5).one('glock', 0.12, 'Bb6', 46.5, 0.5)
        .one('glock', 0.12, 'F6', 93.5, 0.5).one('glock', 0.09, 'Bb5', 95, 0.5),
    },
    live: {
      level: 0.084,
      by: (layer) => layer
        // Water, in pots of different sizes.
        .run('pan', 0.13, 58, 0.5, [0, 2, 1, 3, 2, 4, 3, 5, 4, 2, 3, 1])
        .bass('bass', 0.34, 33, [[0, 0.9, 0], [2, 0.5, 0], [3, 0.9, 5], [5, 0.5, 8]])
        .drum('kick', 0.48, 'x.......x...', 'x....x..x...')
        .drum('snare', 0.2, '......x.....', '......x..o.o')
        .drum('shaker', 0.12, 'xooxooxooxoo'),
    },
    heat: {
      level: 0.06,
      by: (layer) => layer
        .tune('horn', 0.08, GARDEN_TUNE, { shift: -12 })
        .run('marimba', 0.12, 67, 0.5, [0, 1, 2, 3, 4, 5, 4, 3, 2, 3, 2, 1])
        .drum('tumba', 0.22, 'x..x..x..xx.', '..x..x..x.xx'),
    },
  }),
  // The Perennial.
  boss: piece({ bpm: 270, beats: 6, chords: BLOOM_CHORDS }, {
    boss: {
      level: 0.12,
      by: (layer) => inEachBed(inEachBed(layer, 'brass', 0.19), 'glass', 0.09, 12)
        .comp('strings', 0.07, 55, ...untilItDies([[0, 2.7], [3, 2.7]], [[0, 1.8]]))
        // The roots. They go on when the rest of it has stopped.
        .bass('bass', 0.4, 33, [[0, 0.9, 0], [2, 0.8, 0], [3, 0.9, 5], [5, 0.8, 8]])
        .drum('kick', 0.6, ...untilItDies('x...x.....x.', 'x...........'))
        .drum('snare', 0.28, ...untilItDies('......x....o', '............'))
        .drum('hat', 0.13, ...untilItDies('x.o.o.x.o.o.', '............'))
        // Something green in the next bed, in the next key.
        .one('glock', 0.12, 'Eb5', 45, 0.8).one('glock', 0.12, 'Gb5', 46, 0.8).one('glock', 0.12, 'Bb5', 47, 0.8)
        .one('glock', 0.12, 'F#5', 93, 0.8).one('glock', 0.12, 'A5', 94, 0.8).one('glock', 0.12, 'C#6', 95, 0.8)
        .one('glock', 0.12, 'C5', 141, 0.8).one('glock', 0.12, 'Eb5', 142, 0.8).one('glock', 0.12, 'G5', 143, 0.8)
        .one('horn', 0.2, 'C2', 0, 5.6).one('horn', 0.2, 'Eb2', 48, 5.6).one('horn', 0.2, 'F#2', 96, 5.6)
        .strike('crash', 0.28, 0).strike('crash', 0.28, 48).strike('crash', 0.28, 96),
    },
    last: {
      level: 0.088,
      by: (layer) => layer
        // These three do not die with it.
        .comp('choir', 0.12, 57, [[0, 5.7]])
        .run('glock', 0.13, 72, 1, [0, 2, 4, 3, 5, 1])
        .run('marimba', 0.13, 60, 0.5, [0, 1, 2, 3, 2, 1, 2, 3, 4, 3, 2, 1])
        .drum('kick', 0.36, ...untilItDies('......x.....', '............'))
        .drum('tumba', 0.22, ...untilItDies('x..x..x..xx.', '............')),
    },
  }),
  // The other boss of the floor, by its kind.
  head_gardener: piece({ bpm: 200, chords: TIDY_CHORDS }, {
    boss: {
      level: 0.12,
      by: (layer) => layer
        .tune('keys', 0.26, TIDY_TUNE)
        .tune('marimba', 0.2, TIDY_TUNE)
        .comp('keys', 0.08, 53, [[1, 0.3], [3, 0.3]])
        .bass('bass', 0.4, 33, [[0, 0.5, 0], [2, 0.5, 5]])
        .drum('kick', 0.54, 'x.......x.......', 'x.......x...x...')
        .drum('snare', 0.2, '....x.......x...')
        // The shears.
        .drum('tick', 0.24, 'x.x.....x.x.....', 'x.x.....x.x.x.x.')
        .strike('crash', 0.22, 0).strike('crash', 0.22, 64),
    },
    last: {
      level: 0.088,
      by: (layer) => layer
        .tune('brass', 0.32, RUDE_TUNE)
        .tune('horn', 0.1, TIDY_TUNE, { shift: -12 })
        .run('organ', 0.07, 57, 0.5, [0, 2, 1, 3, 2, 4, 3, 1])
        .drum('kick', 0.4, '....x.......x.x.')
        .drum('snare', 0.2, 'x.oox.oox.ooxoxo')
        .drum('tumba', 0.24, 'x..x..x.x..x..xx'),
    },
  }),
});
