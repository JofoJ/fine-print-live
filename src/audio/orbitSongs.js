// The music of Floor 11, in the way of songs.js, which hands over its `piece`: something slow, over a
// pulse that is a second long but for a very little, so that it is never quite with the count. The boss
// at the desks has the same pulse in a hurry. Life Support breathes in for two bars and out for two.

const ORBIT_CHORDS = 'Cmaj7 Cmaj7 Am7 Am7 Fmaj7 Fmaj7 Fm6 Fm6 Cmaj7 Em Am7 D7 Fmaj7 Fm6 Cmaj7 G7';
const ORBIT_TUNE = `G4:3 E5:1 | D5:2 B4:2 | C5:3 B4:1 | A4:2 E5:2
  | A4:3 C5:1 | E5:2 C5:2 | D5:3 C5:1 | Ab4:3 r:1
  | E5:2 G5:2 | B5:2 G5:1 F#5:1 | A5:2 G5:1 E5:1 | F#5:2 D5:1 E5:1
  | C5:2 A4:1 C5:1 | D5:2 Ab4:1 F4:1 | G4:3 r:1 | r:4`;

const COUNT_CHORDS = 'Cm Cm Ab Ab Fm Fm G7 G7 Cm Eb Ab Fm Cm G7 Cm G7';
const COUNT_TUNE = `C5:1 C5:1 Eb5:1 G5:1 | G5:1.5 F5:.5 Eb5:2 | C5:1 C5:1 Eb5:1 Ab5:1 | Ab5:1.5 G5:.5 Eb5:2
  | C5:1 C5:1 F5:1 Ab5:1 | Ab5:1.5 G5:.5 F5:2 | B4:1 D5:1 F5:1 G5:1 | G5:3 r:1
  | Eb5:1 G5:1 C6:2 | Bb5:1 G5:1 Eb5:2 | C6:1 Ab5:1 Eb5:2 | Ab5:1 F5:1 C5:2
  | G5:1 Eb5:1 C5:1 D5:1 | D5:1 B4:1 G4:1 B4:1 | C5:1 C5:1 C5:1 r:1 | G4:.5 G4:.5 G4:.5 G4:.5 B4:1 D5:1`;

const BREATH_CHORDS = 'Dm Dm Gm Gm Bb Bb A7 A7 Dm F Gm Bb Dm A7 Dm A7';
const BREATH_TUNE = `D5:1.5 E5:.5 F5:2 | A5:3 r:1 | G5:1.5 F5:.5 D5:2 | Bb4:3 r:1
  | D5:1.5 F5:.5 Bb5:2 | A5:1 F5:1 D5:2 | C#5:1.5 E5:.5 G5:2 | E5:3 r:1
  | A5:1 F5:1 D5:1 F5:1 | C6:2 A5:2 | Bb5:1 G5:1 D5:1 G5:1 | F5:2 D5:2
  | D5:.5 E5:.5 F5:1 A5:2 | G5:1 E5:1 C#5:2 | D5:3 r:1 | E5:1 C#5:1 A4:2`;

const EIGHTHS = [0, 0.5, 1, 1.5, 2, 2.5, 3, 3.5];

export const orbitSongs = (piece) => () => ({
  floor: piece({ bpm: 118, chords: ORBIT_CHORDS }, {
    calm: {
      level: 0.066,
      by: (layer) => layer
        .tune('vibes', 0.24, ORBIT_TUNE)
        .comp('choir', 0.045, 55, [[0, 3.9]])
        // The pulse, which is a radio's, and what holds it up.
        .bass('glock', 0.09, 84, [[0, 0.3, 0], [2, 0.3, 0]])
        .bass('bass', 0.3, 33, [[0, 3.6, 0]])
        .drum('brush', 0.05, 'x.......x.......'),
    },
    live: {
      level: 0.084,
      by: (layer) => layer
        .run('keys', 0.13, 60, 0.5, [0, 2, 1, 3, 2, 5, 4, 3])
        .bass('bass', 0.34, 33, [[0, 0.8, 0], [1.5, 0.4, 0], [2, 0.8, 5], [3.5, 0.4, 8]])
        .drum('kick', 0.48, 'x.......x.x.....', 'x.......x.x...x.')
        .drum('snare', 0.18, '....x.......x...', '....x.......x..o')
        .drum('tick', 0.16, 'xoxoxoxoxoxoxoxo'),
    },
    heat: {
      level: 0.062,
      by: (layer) => layer
        .tune('lounge', 0.1, ORBIT_TUNE, { shift: -12 })
        .run('glock', 0.09, 72, 0.25, [0, 1, 2, 3, 4, 3, 2, 1])
        .drum('tumba', 0.22, 'x..x..x...x..x..'),
    },
  }),
  boss: piece({ bpm: 146, chords: COUNT_CHORDS }, {
    boss: {
      level: 0.12,
      by: (layer) => layer
        .tune('brass', 0.19, COUNT_TUNE)
        .tune('lounge', 0.1, COUNT_TUNE, { shift: -12 })
        .comp('strings', 0.07, 55, [[0, 1.8], [2, 1.8]])
        .bass('bass', 0.4, 33, EIGHTHS.map((at, i) => [at, 0.4, [0, 0, 0, 8, 0, 0, 5, 8][i]]))
        // Forty headsets, and the same pip in all of them.
        .bass('glock', 0.12, 84, [[0, 0.2, 0], [1, 0.2, 0], [2, 0.2, 0], [3, 0.2, 5]])
        .drum('kick', 0.6, 'x...x...x...x...', 'x...x...x...x.x.')
        .drum('snare', 0.28, '....x.......x...', '....x.......x.oo')
        .strike('crash', 0.3, 0).strike('crash', 0.3, 32),
    },
    last: {
      level: 0.088,
      by: (layer) => layer
        .comp('choir', 0.12, 55, [[0, 3.8]])
        .run('marimba', 0.17, 67, 0.25, [0, 1, 2, 3, 4, 3, 2, 1])
        .drum('tick', 0.24, 'xxxxxxxxxxxxxxxx')
        .drum('kick', 0.36, '..x...x...x...x.'),
    },
  }),
  // The other boss of the floor, by its kind.
  life_support: piece({ bpm: 142, chords: BREATH_CHORDS }, {
    boss: {
      level: 0.12,
      by: (layer) => layer
        .tune('organ', 0.16, BREATH_TUNE)
        .tune('vibes', 0.16, BREATH_TUNE, { shift: -12 })
        .comp('choir', 0.07, 53, [[0, 3.9]], [[0, 2.4]])
        .bass('bass', 0.4, 33, [[0, 1.4, 0], [1.5, 0.4, 0], [2, 0.9, 5], [3, 0.4, 0], [3.5, 0.4, 8]])
        .drum('kick', 0.58, 'x.....x.x.......', 'x.....x.x...x...')
        .drum('snare', 0.26, '....x.......x...', '....x..o....x..o')
        // In, and out.
        .drum('brush', 0.24, 'x.o.............', '........x.o.....')
        .strike('crash', 0.26, 0).strike('crash', 0.26, 32),
    },
    last: {
      level: 0.086,
      by: (layer) => layer
        .run('pan', 0.15, 62, 0.25, [0, 2, 1, 3, 2, 4, 3, 1])
        .comp('strings', 0.08, 57, [[0, 0.4], [1.5, 0.4], [3, 0.4]])
        .drum('kick', 0.36, '..x...x...x...x.')
        .drum('shaker', 0.15, 'xoxxxoxxxoxxxoxx'),
    },
  }),
});
