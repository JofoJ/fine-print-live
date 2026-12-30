// The music of Floor 15, in the way of songs.js, which hands over its `piece`: two tunes at once. Lesser Haven has
// the one it has always had, on strings, low, and No Strings have theirs, which is very catchy, over the top of it.
// They were written to be played together, bar by bar: a note of one that is held is never a semitone or a tritone
// from what the other has (tests/unit/bookedSongs.test.mjs works it out). While theirs is a long way off, it is
// somebody whistling. The layer `guest` is theirs in the room: it joins whatever is playing while a star of theirs
// is there (scene.js).
//
// No Strings have no strings. Nothing of theirs is played on `strings` or on a `pluck`, and so at half Health, when
// the Other Host gives away the lights, what comes in under his number is the village.

const BOOKED_CHORDS = 'F F Dm Dm Gm Gm C7 C7 F F Dm Am Gm F C7 C7 Bb Bb F7 F7 Eb Eb Bb Bb Gm Gm F F C7 C7 F F';
/** From Floor 12's key to this one, and an octave down: under theirs all the way. */
const DOWN = -9;
/** Where a line stops, there is room to clap twice. Everybody does. */
const STRINGLESS_TUNE = `C6:2 A5:1 | C6:.5 D6:.5 C6:.5 A5:.5 F5:1 | D6:2 A5:1 | A5:.5 D6:.5 C6:.5 A5:.5 F5:1
  | Bb5:2 D6:1 | C6:.5 D6:.5 Bb5:.5 G5:.5 D5:1 | G5:2 C6:1 | E5:.5 G5:.5 C6:1 r:1
  | C6:2 A5:1 | C6:.5 D6:.5 C6:.5 A5:.5 F5:1 | D6:2 A5:1 | C6:.5 D6:.5 C6:.5 A5:.5 E5:1
  | Bb5:2 D6:1 | C6:.5 D6:.5 C6:.5 A5:.5 F5:1 | G5:2 C6:1 | E5:.5 G5:.5 C6:1 r:1
  | D6:1.5 F5:.5 Bb5:1 | r:1 F5:.5 Bb5:.5 D6:1 | C6:1.5 F5:.5 A5:1 | r:1 F5:.5 A5:.5 C6:1
  | Bb5:1.5 G5:.5 Bb5:1 | r:1 Eb5:.5 G5:.5 Bb5:1 | D6:1.5 C6:.5 Bb5:1 | F5:.5 Bb5:.5 D6:1 r:1
  | Bb5:2 D6:1 | A5:.5 Bb5:.5 D6:.5 Bb5:.5 G5:1 | C6:2 A5:1 | C6:.5 D6:.5 C6:.5 A5:.5 F5:1
  | G5:2 C6:1 | C6:.5 D6:.5 Bb5:.5 G5:.5 E5:1 | F5:1 C6:.5 A5:.5 C6:1 | C6:.5 A5:.5 F5:1 r:1`;
/** Seven bars, and the one with the clapping. */
const lines = (bar, stop) => [...Array(7).fill(bar), stop];

/** A beat of a waltz, as a beat of a show number: the off-beats swing, and the last beat of the bar has two. */
const swung = (at) => (at > 2 ? 2 * at - 2 : Math.floor(at) + (at % 1 ? 2 / 3 : 0));
/** A waltz in four. Both tunes go through it, so what fits in three fits in four. */
const inFour = (tune) => tune.split('|').map((bar) => {
  let at = 0;
  return bar.trim().split(/\s+/).map((token) => {
    const [name, beats] = token.split(':');
    const from = at;
    at += Number(beats);
    return `${name}:${swung(at) - swung(from)}`;
  }).join(' ');
}).join(' | ');

// The Warm-Up Act. One has the beginning of every line and the other the end of it, then it is the other way about,
// and from the third verse on they both know how it goes. Three times there is a drum for it.
const DUO_CHORDS = 'C E7 F Fm6 C A7 D7 G7 Am E7 F C D7 D7 G7 G7 C E7 F Fm6 C G7 C C';
const ONE_TUNE = `G4:.67 G4:.33 C5:1 E5:1 r:1 | r:4 | A4:.67 A4:.33 C5:1 F5:1 r:1 | r:4
  | G4:1 C5:1 r:2 | E5:1 C#5:1 r:2 | F#5:1 r:1 D5:1 r:1 | D5:1 r:3
  | r:4 | G#4:.67 B4:.33 D5:1 E5:1 r:1 | r:4 | E4:.67 G4:.33 C5:1 G4:1 r:1
  | F#4:1 A4:1 r:2 | C5:1 r:1 D5:1 r:1 | B4:2 D5:2 | G4:1 r:3
  | G4:.67 G4:.33 C5:1 E5:1 r:1 | G#4:.67 B4:.33 D5:1 B4:1 r:1 | A4:.67 A4:.33 C5:1 F5:1 r:1 | Ab4:.67 C5:.33 D5:1 C5:1 r:1
  | G4:1 r:1 C5:1 r:1 | F5:1 r:1 D5:1 r:1 | G4:1 C5:1 E5:1 r:1 | E5:1 r:3`;
const TWO_TUNE = `r:4 | E5:.67 D5:.33 B4:1 G#4:1 r:1 | r:4 | F5:.67 D5:.33 C5:1 Ab4:1 r:1
  | r:2 E5:1 G5:1 | r:2 G5:1 E5:1 | r:1 A5:1 r:1 F#5:1 | B5:1 r:3
  | C6:.67 B5:.33 A5:1 E5:1 r:1 | r:4 | A5:.67 G5:.33 F5:1 C5:1 r:1 | r:4
  | r:2 A5:1 F#5:1 | r:1 F#5:1 r:1 A5:1 | G5:2 F5:2 | B4:1 r:3
  | E5:.67 E5:.33 G5:1 C6:1 r:1 | E5:.67 G#5:.33 B5:1 G#5:1 r:1 | F5:.67 F5:.33 A5:1 C6:1 r:1 | F5:.67 Ab5:.33 F5:1 Ab5:1 r:1
  | r:1 E5:1 r:1 G5:1 | r:1 B5:1 r:1 F5:1 | E5:1 G5:1 C6:1 r:1 | C6:1 r:3`;
/** One, two, and the cymbal, once a joke is over. */
const JOKES = [28, 60, 92];
const drumFor = (layer) => JOKES.reduce((so, at) => so.strike('tumba', 0.5, at + 1.67).strike('snare', 0.36, at + 2).strike('kick', 0.5, at + 2.67).strike('crash', 0.24, at + 2.67), layer);

export const bookedSongs = (piece, { HOLD_TUNE }) => () => ({
  floor: piece({ bpm: 132, beats: 3, chords: BOOKED_CHORDS }, {
    calm: {
      level: 0.062,
      by: (layer) => layer
        .tune('strings', 0.15, HOLD_TUNE, { shift: DOWN })
        // From over the hill.
        .tune('whistle', 0.055, STRINGLESS_TUNE)
        .comp('pluck', 0.055, 48, [[1, 0.5]], [[1, 0.4], [2, 0.4]])
        .bass('bass', 0.28, 33, [[0, 1.6, 0]])
        // Whatever sits in a hedge at night.
        .drum('shaker', 0.05, '....x.', '.x....'),
    },
    live: {
      level: 0.078,
      by: (layer) => layer
        .run('marimba', 0.16, 57, 0.5, [0, 1, 2, 3, 4, 2])
        .bass('bass', 0.32, 33, [[0, 0.7, 0], [1, 0.4, 5], [2, 0.4, 8]])
        .drum('kick', 0.5, 'x.....x.....', 'x.......x.x.')
        .drum('snare', 0.24, '....x...x...', '....x...x.oo')
        .drum('shaker', 0.2, 'xoxoxoxoxoxo'),
    },
    heat: {
      level: 0.055,
      by: (layer) => layer
        .comp('strings', 0.06, 53, [[0, 0.35], [1.5, 0.35]], [[1, 0.35], [2, 0.35]])
        .run('glock', 0.06, 72, 0.5, [0, 2, 1, 3, 2, 4])
        .drum('tumba', 0.24, 'x..x.x', 'x.xx.x'),
    },
    guest: {
      level: 0.07,
      by: (layer) => layer
        .tune('whistle', 0.2, STRINGLESS_TUNE)
        .tune('brass', 0.13, STRINGLESS_TUNE, { shift: -12 })
        .comp('organ', 0.035, 60, [[1, 0.3], [2, 0.3]])
        .drum('clap', 0.26, ...lines('..x.x.', '....xx'))
        .drum('bell', 0.05, 'x..'),
    },
  }),
  // The Other Host: the same tune, as it goes with the whole band and all the lamps. All of it is meant.
  boss: piece({ bpm: 184, chords: BOOKED_CHORDS }, {
    boss: {
      level: 0.12,
      by: (layer) => layer
        .tune('brass', 0.21, inFour(STRINGLESS_TUNE), { shift: -12 })
        .tune('whistle', 0.17, inFour(STRINGLESS_TUNE))
        .comp('lounge', 0.035, 57, [[0, 3.7]])
        .comp('organ', 0.05, 57, [[1, 0.3], [3, 0.3]], [[1, 0.3], [2.67, 0.3], [3, 0.3]])
        .bass('bass', 0.38, 33, [[0, 0.9, 0], [1, 0.9, 5], [2, 0.9, 8], [3, 0.9, 5]])
        .drum('kick', 0.52, 'x.....x.....', 'x.....x.x...')
        .drum('clap', 0.3, ...lines('...x.....x..', '...x..x.xx..'))
        .drum('hat', 0.16, 'x..x.xx..x.x')
        .strike('crash', 0.26, 0).strike('crash', 0.26, 64),
    },
    last: {
      level: 0.085,
      by: (layer) => layer
        // It is dark, and there turn out to be strings.
        .tune('strings', 0.19, inFour(HOLD_TUNE), { shift: DOWN })
        .comp('choir', 0.07, 53, [[0, 3.8]])
        // One lamp after another, looking for him.
        .run('glock', 0.09, 72, 1 / 3, [0, 1, 2, 3, 4, 5, 4, 3, 2, 1, 2, 1])
        .drum('tick', 0.2, 'x.xx.xx.xx.x')
        .drum('kick', 0.32, '...x.....x..'),
    },
  }),
  // The other boss of the floor, by its kind.
  the_warm_up: piece({ bpm: 170, chords: DUO_CHORDS }, {
    boss: {
      level: 0.115,
      by: (layer) => drumFor(layer)
        .tune('brass', 0.26, ONE_TUNE)
        .tune('pan', 0.34, TWO_TUNE)
        .tune('whistle', 0.1, TWO_TUNE)
        .comp('organ', 0.05, 55, [[1, 0.3], [3, 0.3]])
        .bass('bass', 0.36, 33, [[0, 0.8, 0], [2, 0.8, 5]])
        .drum('kick', 0.5, 'x.....x.....')
        .drum('brush', 0.2, '...x.....x..', '...x.x...x.x')
        .drum('hat', 0.12, 'x..x.xx..x.x'),
    },
    last: {
      level: 0.082,
      by: (layer) => layer
        // Faster feet.
        .run('marimba', 0.17, 67, 1 / 3, [0, 1, 2, 3, 2, 1, 4, 3, 2, 3, 2, 1])
        .comp('choir', 0.06, 55, [[0, 3.7]])
        .drum('clap', 0.2, '...x.....x..')
        .drum('bell', 0.09, 'x..x..x..x..')
        .drum('kick', 0.3, '...x.....x.x'),
    },
  }),
});
