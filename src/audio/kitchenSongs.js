// The music of Floor 14, in the way of songs.js, which hands over its `piece`: what the Cook hums over the stove.
// It has a lilt, and it goes on through a fight, since she has no idea that there is one. All of it is played on
// what is in a kitchen. The Mouse in Residence has five beats to the bar: three thrusts, and two steps back. Second
// Helping's comes to a proper end, and then there is more of it.
//
// Nothing here is under 80 Hz: no kick, and no bass lower than E2. All that there is down there is the Cook, so that
// her steps are heard under anything. They fall 0.65 s apart, and no beat here does, nor does every other one.

/** A bar of nothing, as a tune, so many times. */
const rest = (bars, beats) => `r:${beats} | `.repeat(bars);
const bars = (count, ...what) => Array.from({ length: count }, (_, i) => what[i % what.length]);

// Eight bars, four of wondering, four of remembering how it goes, and four to finish. In the last she tastes it.
const STOVE_CHORDS = 'G6 E7 A7 D7 G6 B7 C6 D7 Em7 A7 C6 Cm6 G6 E7 A7 D7 C6 Cm6 G6 D7';
const STOVE_TUNE = `B4:.67 A#4:.33 B4:1 D5:1.67 B4:.33 | G#4:1 B4:.67 G#4:.33 E4:2 | G4:.67 F#4:.33 G4:1 C#5:1.67 A4:.33 | F#4:1 A4:.67 F#4:.33 D4:1 r:1
  | B4:.67 A#4:.33 B4:1 E5:1.67 D5:.33 | D#5:1 B4:.67 A4:.33 F#4:2 | G4:.67 A4:.33 C5:1 E5:.67 D5:.33 C5:1 | A4:1 F#4:.67 E4:.33 D4:1 r:1
  | E5:1.67 D5:.33 B4:2 | E5:.67 D#5:.33 E5:1 C#5:2 | E5:1.67 D5:.33 C5:1 A4:1 | Eb5:.67 D5:.33 C5:1 A4:1 r:1
  | B4:.67 A#4:.33 B4:1 D5:1.67 B4:.33 | G#4:.67 A4:.33 B4:1 D5:1 B4:1 | C#5:.67 C5:.33 C#5:1 E5:1 C#5:1 | C5:1 A4:.67 F#4:.33 D4:1 F#4:1
  | G4:.67 F#4:.33 G4:1 C5:1 E5:1 | Eb5:1 C5:.67 A4:.33 G4:2 | B4:.67 D5:.33 E5:1 D5:.67 B4:.33 G4:1 | r:4`;
/** The bass, once somebody is running. It walks, and never the same way twice. */
const STOVE_WALK = `G2:1 B2:1 D3:1 E3:1 | E2:1 G#2:1 B2:1 D3:1 | A2:1 C#3:1 E3:1 G3:1 | D3:1 C3:1 A2:1 F#2:1
  | G2:1 D3:1 E3:1 D3:1 | B2:1 F#2:1 A2:1 B2:1 | C3:1 E3:1 G3:1 E3:1 | D3:1 A2:1 F#2:1 D3:1
  | E2:1 G2:1 B2:1 D3:1 | A2:1 C#3:1 E3:1 C#3:1 | C3:1 A2:1 G2:1 E2:1 | C3:1 A2:1 G2:1 Eb3:1
  | G2:1 D3:1 B2:1 G2:1 | E2:1 B2:1 D3:1 G#2:1 | A2:1 E3:1 C#3:1 A2:1 | D3:1 A2:1 C3:1 F#2:1
  | C3:1 G2:1 E2:1 G2:1 | C3:1 Eb3:1 C3:1 A2:1 | G2:1 B2:1 D3:1 G3:1 | D3:1 C3:1 A2:1 F#2:1`;
/** What the pans say in the gaps. */
const STOVE_ANSWER = `r:4 | r:2.67 E5:.33 G#5:.67 B5:.33 | r:4 | r:2.67 A5:.33 F#5:.67 D5:.33
  | r:4 | r:2.67 B4:.33 D#5:.67 F#5:.33 | r:4 | r:2.67 C5:.33 A5:.67 F#5:.33
  | r:2 G5:.67 E5:.33 B4:1 | r:2 G5:.67 E5:.33 A4:1 | r:2 G5:.67 E5:.33 C5:1 | r:2 G5:.67 Eb5:.33 C5:1
  | r:4 | r:2.67 E5:.33 G#5:.67 B5:.33 | r:4 | r:2.67 A5:.33 F#5:.67 D5:.33
  | r:2 A5:.67 G5:.33 E5:1 | r:2 A5:.67 G5:.33 Eb5:1 | r:4 | D5:.67 F#5:.33 A5:1 C6:.67 A5:.33 F#5:1`;

const MOUSE_CHORDS = 'A A D E7 A F#m Bm E7 F#m C#m D E7 F#m B7 E7 E7 A D E7 A';
const MOUSE_TUNE = `A4:.5 r:.5 A4:.5 r:.5 A4:.5 r:.5 C#5:1 E5:1 | E5:1 D5:.5 C#5:.5 B4:.5 C#5:.5 A4:2 | D5:.5 r:.5 D5:.5 r:.5 D5:.5 r:.5 F#5:1 A5:1 | G#5:1 F#5:.5 E5:.5 D5:.5 E5:.5 B4:1 r:1
  | C#5:.5 r:.5 C#5:.5 r:.5 C#5:.5 r:.5 E5:1 A5:1 | A5:1 G#5:.5 F#5:.5 E5:.5 F#5:.5 C#5:2 | D5:.5 r:.5 D5:.5 r:.5 D5:.5 r:.5 F#5:1 D5:1 | B4:1 D5:.5 C#5:.5 B4:.5 G#4:.5 E4:1 r:1
  | C#5:2 A4:1 F#4:2 | E5:2 C#5:1 G#4:2 | F#5:2 D5:1 A4:2 | G#5:1.5 F#5:.5 E5:1 D5:1 B4:1
  | C#5:.5 r:.5 C#5:.5 r:.5 C#5:.5 r:.5 F#5:1 A5:1 | A5:1 F#5:.5 D#5:.5 B4:.5 D#5:.5 F#5:2 | E5:.5 r:.5 E5:.5 r:.5 E5:.5 r:.5 G#5:1 B5:1 | D6:1 B5:.5 G#5:.5 E5:1 r:2
  | A5:.5 r:.5 A5:.5 r:.5 A5:.5 r:.5 E5:1 C#5:1 | D5:1 F#5:.5 A5:.5 F#5:1 D5:2 | B4:.5 C#5:.5 D5:.5 E5:.5 G#5:1 E5:1 r:1 | A4:1 r:4`;

// Sixteen bars, which are dinner, and they end. The other eight are what was left of it, and are smaller and quicker.
const PIE_CHORDS = 'Fm Fm Db C7 Fm Ab Bbm C7 Db Ab Bbm C7 Fm Bbm C7 Fm Fm Db Ab C7 Fm Db Bbm C7';
const DINNER = 16;
const SECONDS = 8;
const DINNER_TUNE = `F4:1 F4:.67 G4:.33 Ab4:1 C5:1 | C5:.67 B4:.33 C5:1 Ab4:2 | F4:1 F4:.67 G4:.33 Ab4:1 Db5:1 | C5:1 Bb4:.67 G4:.33 E4:1 r:1
  | F4:1 F4:.67 G4:.33 Ab4:1 F5:1 | Eb5:.67 D5:.33 Eb5:1 C5:2 | Db5:1 Bb4:.67 Ab4:.33 F4:1 Bb4:1 | G4:1 E4:.67 G4:.33 C5:1 r:1
  | Ab4:.67 G4:.33 Ab4:1 F5:1.67 Db5:.33 | Eb5:1 C5:.67 Bb4:.33 Ab4:2 | F5:.67 E5:.33 F5:1 Db5:1 Bb4:1 | E5:1 C5:.67 Bb4:.33 G4:1 E4:1
  | C5:1 Ab4:.67 G4:.33 F4:2 | Db5:1 Bb4:.67 Ab4:.33 F4:2 | G4:.67 Ab4:.33 G4:1 E4:1 C4:1 | F4:1 r:3`;
const SECONDS_TUNE = `${rest(DINNER, 4)} F5:.33 r:.34 G5:.33 Ab5:.67 C6:.33 C6:.67 B5:.33 C6:1 | F5:.33 r:.34 G5:.33 Ab5:.67 Db6:.33 C6:.67 Ab5:.33 F5:1
  | Eb6:.67 D6:.33 Eb6:.67 C6:.33 Ab5:.67 C6:.33 Eb5:1 | E5:.67 G5:.33 Bb5:.67 C6:.33 G5:1 r:1
  | F5:.33 r:.34 G5:.33 Ab5:.67 C6:.33 F6:1 C6:1 | Db6:.67 C6:.33 Db6:.67 Ab5:.33 F5:1 Ab5:1
  | Bb5:.67 Ab5:.33 F5:.67 Db5:.33 Bb4:1 Db5:1 | C5:.67 E5:.33 G5:.67 Bb5:.33 C6:1 r:1`;
/** The kettle has been on all this time. It is taken off for the end of dinner, and put on again. */
const KETTLE = `C6:4 | C6:4 | Db6:4 | E6:4 | F6:4 | Eb6:4 | F6:4 | E6:4 | F6:4 | Eb6:4 | Db6:4 | C6:4 | ${rest(4, 4)}
  C6:4 | Db6:4 | Eb6:4 | E6:4 | F6:4 | F6:4 | F6:4 | G6:4`;
/** Out of the top of it, one more each time. There is a rhyme. */
const BIRDS = [15, 31, 47].flatMap((at, i) => ['G5', 'Bb5', 'C6', 'E6'].slice(0, i + 2).map((name, k) => [name, at + k / 4]));
const letOut = (layer) => BIRDS.reduce((so, [name, at]) => so.one('spoon', 0.16, name, at, 0.22), layer);

/**
 * What lies under each bar of the pie: its root, fifth and octave, and three notes higher up. They are written as a tune,
 * because a bass and a run have one pattern for the whole of a piece, and these have to stop when dinner does.
 */
const UNDER = {
  Fm: ['F2', 'C3', 'F3', 'F4', 'Ab4', 'C5'], Db: ['Db3', 'Ab2', 'F3', 'F4', 'Ab4', 'Db5'], C7: ['C3', 'G2', 'E3', 'E4', 'G4', 'Bb4'],
  Ab: ['Ab2', 'Eb3', 'C3', 'Eb4', 'Ab4', 'C5'], Bbm: ['Bb2', 'F3', 'Db3', 'F4', 'Bb4', 'Db5'],
};
const spell = (figures) => PIE_CHORDS.split(' ').map((chord, bar) => figures[bar].replace(/\d(?=:)/g, (which) => UNDER[chord][which])).join(' | ');
const THIRDS = [':.33', ':.34', ':.33'];
/** Three to a beat, all the way through a bar, in this order. */
const boil = (order) => [...order].map((which, i) => which + THIRDS[i % 3]).join(' ');

/** Dinner's pattern, the same with more in it for the seconds, and a bar with one blow in it between them. */
const course = (first, end, second) => [...bars(DINNER - 1, ...first), end, ...bars(SECONDS, ...second)];

export const kitchenSongs = (piece) => () => ({
  floor: piece({ bpm: 112, chords: STOVE_CHORDS }, {
    calm: {
      level: 0.066,
      by: (layer) => layer
        .tune('hum', 0.25, STOVE_TUNE)
        .comp('marimba', 0.13, 55, ...bars(8, [[1, 0.3], [3, 0.3]], [[1, 0.3], [1.67, 0.3], [3, 0.3]]), ...bars(4, [[0, 0.3], [0.67, 0.3], [1.67, 0.3]]), ...bars(7, [[1, 0.3], [3, 0.3]], [[1, 0.3], [2.67, 0.3], [3, 0.3]]), [[0, 0.3]])
        .bass('pluck', 0.27, 40, [[0, 1.5, 0], [2, 1.2, 5], [3.67, 0.3, 0]])
        .drum('shaker', 0.36, ...bars(8, '...x.....x..'), ...bars(4, '............'), ...bars(8, '...x.....x.x'))
        // It wants salt.
        .one('spoon', 0.15, 'A5', 77, 0.8).one('spoon', 0.15, 'D6', 78, 1.6),
    },
    live: {
      level: 0.084,
      by: (layer) => layer
        // It has come to the boil.
        .run('marimba', 0.18, 62, 1 / 3, [0, 2, 1, 3, 2, 4, 3, 5, 4, 2, 3, 1])
        .tune('pluck', 0.25, STOVE_WALK)
        .drum('pot', 0.34, ...bars(8, 'x.....x..x..', 'x.....x....x'), ...bars(4, 'x..x..x..x..'), ...bars(8, 'x.....x..x..', 'x..x..x....x'))
        // Somebody is chopping something, on the board.
        .drum('board', 0.34, ...bars(8, '...x.....x..', '...x.....x.x'), ...bars(4, '...x..x..xxx'), ...bars(8, '...x.....x.x', '...x.x...x.x'))
        .drum('shaker', 0.5, 'x.ox.ox.ox.o'),
    },
    heat: {
      level: 0.06,
      by: (layer) => layer
        .tune('copper', 0.2, STOVE_ANSWER)
        // The oven.
        .comp('hum', 0.045, 55, [[0, 3.7]])
        .comp('copper', 0.045, 55, [[0, 0.25], [1.67, 0.25]], [[0.67, 0.25], [2, 0.25]])
        .drum('board', 0.15, 'xooxooxooxoo', 'xooxooxoxxox')
        .drum('pot', 0.13, '.....x.x....')
        .strike('lid', 0.2, 0).strike('lid', 0.2, 32).strike('lid', 0.2, 48),
    },
  }),
  // Second Helping.
  boss: piece({ bpm: 150, chords: PIE_CHORDS }, {
    boss: {
      level: 0.12,
      by: (layer) => letOut(layer)
        .tune('copper', 0.32, DINNER_TUNE)
        .tune('hum', 0.27, DINNER_TUNE, { shift: -12 })
        .tune('marimba', 0.26, SECONDS_TUNE)
        .tune('spoon', 0.15, SECONDS_TUNE)
        .comp('marimba', 0.11, 53, ...course([[[1, 0.3], [3, 0.3]], [[1, 0.3], [2.67, 0.3], [3, 0.3]]], [[0, 0.3]], [[[0.67, 0.25], [1.67, 0.25], [2.67, 0.25], [3.67, 0.25]]]))
        .tune('pluck', 0.3, spell(course(['0:.67 0:.33 1:1 0:.67 2:.33 1:1', '0:.67 0:.33 1:1 0:1 1:.67 2:.33'], '0:1 r:3', ['0:1 2:1 1:1 2:1', '0:1 1:1 2:1 1:1'])))
        .drum('pot', 0.31, ...course(['x.....x.....', 'x.....x.xx..'], 'x...........', ['x..x..x..x..', 'x..x..x.xx.x']))
        .drum('board', 0.28, ...course(['...x.....x..', '...x.....x.x'], '............', ['..xx.x..xx.x', '..xx.x..xxxx']))
        .drum('shaker', 0.5, ...course(['x.ox.ox.ox.o'], '............', ['xoxxoxxoxxox']))
        .strike('lid', 0.3, 0).strike('lid', 0.3, 32).strike('lid', 0.34, 64),
    },
    last: {
      level: 0.088,
      by: (layer) => layer
        .tune('kettle', 0.12, KETTLE)
        .tune('marimba', 0.13, spell(course([boil('345434543454')], '3:1 r:3', [boil('354345354345')])))
        .comp('copper', 0.055, 53, ...course([[[0, 0.3], [1.67, 0.3]], [[0.67, 0.3], [2.67, 0.3]]], [[0, 0.3]], [[[0, 0.3], [1.67, 0.3], [3, 0.3]]]))
        .drum('board', 0.13, ...course(['xooxooxooxoo'], 'x...........', ['xxoxxoxxoxxo']))
        .drum('pot', 0.1, ...course(['...x.....x..'], '............', ['.x..x..x....'])),
    },
  }),
  // The other boss of the floor, by its kind.
  resident_mouse: piece({ bpm: 164, beats: 5, chords: MOUSE_CHORDS }, {
    boss: {
      level: 0.108,
      by: (layer) => layer
        .tune('spoon', 0.2, MOUSE_TUNE)
        .tune('marimba', 0.22, MOUSE_TUNE, { shift: -12 })
        // He sings, while he does it.
        .tune('hum', 0.16, MOUSE_TUNE)
        .comp('marimba', 0.07, 57, ...bars(8, [[3, 0.3], [4, 0.3]]), ...bars(4, [[1, 0.3], [2, 0.3], [4, 0.3]]), ...bars(8, [[3, 0.3], [4, 0.3]], [[3, 0.3], [3.5, 0.3], [4.5, 0.3]]))
        .bass('pluck', 0.19, 40, [[0, 0.4, 0], [1, 0.4, 0], [2, 0.4, 0], [3, 0.8, 5], [4, 0.8, 8]])
        // One, two, three.
        .drum('board', 0.21, ...bars(8, 'x.x.x.....', 'x.x.x...oo'), ...bars(4, '..x.....x.'), ...bars(8, 'x.x.x...o.', 'x.x.x..ooo'))
        .drum('pot', 0.22, ...bars(8, 'x.....x...'), ...bars(4, 'x...x.....'), ...bars(8, 'x.....x...', 'x.....x.x.'))
        .drum('shaker', 0.5, 'x.xox.x.xo')
        .strike('lid', 0.24, 0).strike('lid', 0.24, 60),
    },
    last: {
      level: 0.078,
      by: (layer) => layer
        // The best plates, all the way along the shelf.
        .run('spoon', 0.07, 69, 0.5, [0, 1, 2, 3, 4, 5, 4, 3, 2, 1])
        .tune('copper', 0.12, MOUSE_TUNE)
        .comp('hum', 0.05, 57, [[0, 4.8]])
        .comp('copper', 0.04, 57, [[0.5, 0.25], [1.5, 0.25], [2.5, 0.25]], [[3.5, 0.25], [4.5, 0.25]])
        .drum('board', 0.13, 'xoxoxoxoxo')
        .drum('pot', 0.1, '.x.x...x..', '.x.x..x..x'),
    },
  }),
});
