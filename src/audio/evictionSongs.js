// The music of Floor 9, in the way of songs.js, which hands over its `piece`: the waltz the fair
// had, six years on and slower, with most of the band sent home. It ends on a major chord, once.

// Lesser Haven's own. Floor 12 hands it to somebody else.
export const HOME_CHORDS = 'Dm Dm Bb Bb Gm Gm A7 A7 Dm Dm Bb F Gm Dm A7 A7 F F C7 C7 Bb Bb F F Gm Gm Dm Dm A7 A7 Dm D';
export const HOME_TUNE = `A4:1 D5:1 F5:1 | E5:.5 F5:.5 D5:2 | D5:1 F5:1 Bb5:1 | A5:.5 Bb5:.5 F5:2
  | G5:1 Bb5:1 D6:1 | C6:.5 Bb5:.5 G5:2 | A5:1 G5:1 E5:1 | C#5:3
  | A4:1 D5:1 F5:1 | A5:2 F5:1 | D6:2 Bb5:1 | C6:2 A5:1
  | Bb5:1 G5:1 D5:1 | F5:2 D5:1 | E5:1 G5:1 C#5:1 | A4:2 r:1
  | C5:1 F5:1 A5:1 | G5:.5 A5:.5 F5:2 | G5:1 E5:1 C5:1 | Bb5:.5 A5:.5 G5:2
  | F5:1 Bb5:1 D6:1 | C6:.5 D6:.5 Bb5:2 | A5:1 C6:1 F5:1 | F5:2 r:1
  | D5:1 G5:1 Bb5:1 | A5:.5 Bb5:.5 G5:2 | F5:1 A5:1 D6:1 | A5:3
  | G5:1 E5:1 C#5:1 | E5:1 G5:1 A5:1 | F5:1 E5:.5 D5:.5 A4:1 | D5:2 r:1`;

export const evictionSongs = (piece) => () => ({
  floor: piece({ bpm: 138, beats: 3, chords: HOME_CHORDS }, {
    calm: {
      level: 0.068,
      by: (layer) => layer
        .tune('glock', 0.15, HOME_TUNE)
        .comp('strings', 0.05, 53, [[0, 2.8]])
        .bass('bass', 0.3, 33, [[0, 0.9, 0]])
        .drum('brush', 0.07, '..x'),
    },
    live: {
      level: 0.085,
      by: (layer) => layer
        .run('keys', 0.15, 57, 0.5, [0, 1, 2, 3, 2, 1])
        .bass('bass', 0.3, 45, [[0, 0.4, 0], [1, 0.4, 5], [2, 0.4, 5]])
        .drum('kick', 0.5, 'x.....x.....', 'x.....x...x.')
        .drum('snare', 0.24, '....x...x.oo', 'x.oox.oox.oo')
        .drum('hat', 0.12, 'x.xx.xx.xx.x'),
    },
    heat: {
      level: 0.062,
      by: (layer) => layer
        .tune('brass', 0.1, HOME_TUNE, { shift: -12 })
        .comp('organ', 0.06, 57, [[1, 0.35], [2, 0.35]])
        .drum('tumba', 0.2, 'x..x.x'),
    },
  }),
  boss: piece({ bpm: 184, beats: 3, chords: HOME_CHORDS }, {
    boss: {
      level: 0.12,
      by: (layer) => layer
        .tune('brass', 0.22, HOME_TUNE)
        .tune('organ', 0.12, HOME_TUNE, { shift: -12 })
        .comp('strings', 0.07, 53, [[1, 0.45], [2, 0.45]])
        .bass('bass', 0.42, 33, [[0, 0.8, 0], [1, 0.4, 5], [2, 0.4, 8]])
        .drum('kick', 0.6, 'x.....', 'x..x..')
        .drum('snare', 0.27, '..x.x.', '..x.xx')
        .one('horn', 0.2, 'D2', 0, 5.6).one('horn', 0.18, 'F2', 48, 5.6)
        .strike('crash', 0.28, 0).strike('crash', 0.28, 48),
    },
    last: {
      level: 0.088,
      by: (layer) => layer
        .comp('choir', 0.13, 57, [[0, 2.8]])
        .run('glock', 0.17, 74, 0.5, [0, 2, 1, 3, 2, 4])
        .drum('bell', 0.12, 'x..')
        .drum('kick', 0.36, '...x..')
        .drum('hat', 0.15, 'x.xxx.'),
    },
  }),
});
