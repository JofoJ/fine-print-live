// Small pictures for the batch that draws a fight: a gavel, a seal, a ticket, a note. Each is
// drawn here in dots, and all of them go in one texture. `#` is the colour it is thrown in,
// `+` that colour lit, `o` the same in shade, and a dot is nothing.

import * as THREE from 'three';
import { PIXEL_FONT } from './pixelFont.js';

/** The dots along one side of a picture. The small ones are drawn at two for one. */
export const CELL = 24;
const ROW = 8; // pictures in a row of the texture

const ART = {
  gavel: [
    '............', 'ooooooo.....', 'o++++#o.....', 'ooooooo.....', '.o++#o......', '.o++#ooooooo',
    '.o++#o++++#o', '.o++#ooooooo', '.o++#o......', 'ooooooo.....', 'o++++#o.....', 'ooooooo.....',
  ],
  blackCard: [
    '..oooooooo..', '..o++++++o..', '..o++oo++o..', '..o+oooo+o..', '..oooooooo..', '..oooooooo..',
    '..o+o++o+o..', '..o++oo++o..', '..o+oooo+o..', '..o++++++o..', '..oooooooo..', '............',
  ],
  redCard: [
    '..oooooooo..', '..o++++++o..', '..o++##++o..', '..o+####+o..', '..o######o..', '..o######o..',
    '..o+####+o..', '..o++##++o..', '..o++++++o..', '..o++++++o..', '..oooooooo..', '............',
  ],
  seal: [
    '...oo.oo.oo.', '.oo##o##o#o.', '.o##+++##o..', 'o##+oooo+#o.', '.o+o#++#o+#o', 'o#+o+oo+o+o.',
    'o#+o+oo+o+#o', '.o+o#++#o+o.', 'o##+oooo+#o.', '.o##++++##o.', '.o#o##o##oo.', '..oo.oo.oo..',
  ],
  stamp: [
    '....oooo....', '...o+++#o...', '...o++##o...', '...o+###o...', '....o+#o....', '....o+#o....',
    '...oo+#oo...', '..o++++##o..', '.o++++####o.', '.o########o.', '.oooooooooo.', '..########..',
  ],
  paddle: [
    '..oooooooo..', '.o++++++++o.', '.o+#o##o#+o.', '.o+oo#o#o+o.', '.o+#o#o#o+o.', '.o+#o#o#o+o.',
    '.o+ooo#o#+o.', '.o++++++++o.', '..oooooooo..', '.....##.....', '.....##.....', '.....##.....',
  ],
  page: [
    '.ooooooooo..', '.o++++++ooo.', '.o+oooo+o+oo', '.o++++++oooo', '.o+ooooo+++o', '.o+++++++++o',
    '.o+ooooooo+o', '.o+++++++++o', '.o+oooo+##+o', '.o++++++##+o', '.o+++++++++o', '.ooooooooooo',
  ],
  eye: [
    '............', '....oooo....', '..oo++++oo..', '.o++o##o++o.', 'o++o#oo#o++o', 'o++##oo+#++o',
    'o++o#oo#o++o', '.o++o##o++o.', '..oo++++oo..', '....oooo....', '............', '............',
  ],
  note: [
    '....oooooooo', '....o+####+o', '....o######o', '....oooooo#o', '....o....o#o', '....o....o#o',
    '....o....o#o', '.oooo.oooo#o', 'o+##oo+###o.', 'o###oo###o..', '.ooo..ooo...', '............',
  ],
  heart: [
    '..oo....oo..', '.o##o..o##o.', 'o++##oo###o.', 'o+#######o#o', 'o#########o.', '.o#######o..',
    '..o#####o...', '...o###o....', '....o#o.....', '.....o......', '............', '............',
  ],
  cross: [
    '....oooo....', '....o++o....', '....o+#o....', '.oooo+#oooo.', '.o++++####o.', '.o+######.o.',
    '.oooo##oooo.', '....o##o....', '....o##o....', '....o##o....', '....oooo....', '............',
  ],
  pill: [
    '............', '......oooo..', '.....o++##o.', '....o++###o.', '...o+++##oo.', '..ooo+#ooo..',
    '.o##oooo....', '.o###oo.....', '.o####o.....', '..o##o......', '...oo.......', '............',
  ],
  flask: [
    '....oooo....', '....o++o....', '.....oo.....', '....o++o....', '....o++o....', '...o+++oo...',
    '..o++####o..', '.o+#######o.', '.o#+##+###o.', '.o####+###o.', '..oooooooo..', '............',
  ],
  skull: [
    '...oooooo...', '..o++++++o..', '.o+++++++#o.', '.o+oo++oo#o.', '.o+oo++oo#o.', '.o+++oo++#o.',
    '..o++++++o..', '...o+o+oo...', '...o+o+oo...', '....ooooo...', '............', '............',
  ],
  dagger: [
    '..........oo', '.........o+o', '........o+#o', '.......o+#o.', '......o+#o..', '.o...o+#o...',
    '.oo.o+#o....', '..oo+#o.....', '...oooo.....', '..oo.ooo....', '.oo.........', 'oo..........',
  ],
  hand: [
    '.....oo.oo..', '..oo+oo+o+o.', '.o+o+oo+o+oo', '.o+o+oo+o+o+', '.o+o+oo+o+o+', '.o+o+++++++o',
    'oo++++++++#o', '+o+++++++##o', 'o++++++++#o.', '.o++++++##o.', '..o++++##o..', '...oooooo...',
  ],
  brick: [
    'oooooooooooo', 'o++++o+++++o', 'o+###o+####o', 'o####o#####o', 'oooooooooooo', 'o+++++++o++o',
    'o+######o+#o', 'o#######o##o', 'oooooooooooo', 'o+++o++++++o', 'o###o######o', 'oooooooooooo',
  ],
  gear: [
    '.....oo.....', '.oo.o++o.oo.', '.o+oo++oo#o.', '..o+++++#o..', '.oo+oooo#oo.', 'o+++o..o###o',
    'o+++o..o###o', '.oo+oooo#oo.', '..o++###oo..', '.o#oo##oo#o.', '.oo.o##o.oo.', '.....oo.....',
  ],
  hazard: [
    '....oo......', '....o+o.....', '....o++o....', 'oooooo++o...', '++++++++#o..', '+########o..',
    '########o...', 'oooooo#o....', '....o#o.....', '....oo......', '............', '............',
  ],
  hexagon: [
    '.....oo.....', '...oo++oo...', '.oo+....+oo.', 'o+........+o', 'o+...++...+o', 'o+..+..+..+o',
    'o+..+..+..+o', 'o+...++...+o', 'o+........+o', '.oo+....+oo.', '...oo++oo...', '.....oo.....',
  ],
  spade: [
    '.....oo.....', '....o++o....', '...o+##o....', '..o+####o...', '.o+######o..', 'o+########o.',
    'o#########o.', '.o##oo##oo..', '..oo.oo.....', '....o##o....', '...oooooo...', '............',
  ],
  diamond: [
    '.....oo.....', '....o++o....', '...o+++#o...', '..o+++##o...', '.o+++###oo..', 'o+++#####o..',
    '.o++####o...', '..o+###o....', '...o##o.....', '....oo......', '............', '............',
  ],
  petal: [
    '............', '.......ooo..', '.....oo+++o.', '....o++++#o.', '...o++++##o.', '..o++++##o..',
    '..o+++##o...', '..o++##o....', '...ooo......', '..o.........', '............', '............',
  ],
  star: [
    '.....oo.....', '.....++.....', '....o++o....', 'oooo+++#oooo', 'o++++++####o', '.oo++++##oo.',
    '...o++##o...', '..o++####o..', '..o+#oo##o..', '.o+oo..oo#o.', '.oo......oo.', '............',
  ],
  feather: [
    '..........oo', '.......oo++o', '.....oo+++#o', '....o++++#o.', '...o+++o#o..', '..o+++o##o..',
    '..o++o##o...', '..o+o##o....', '..oo#oo.....', '.o.oo.......', 'o...........', '............',
  ],
  buoy: [
    '...oooooo...', '..o++##++o..', '.o+++##+++o.', 'o+++oooo+++o', 'o##oo..oo##o', 'o##o....o##o',
    'o##o....o##o', 'o##oo..oo##o', 'o+++oooo+++o', '.o+++##+++o.', '..o++##++o..', '...oooooo...',
  ],
  camera: [
    '............', '...oooo.....', '.ooo++oooooo', '.o+++++++++o', '.o++ooo++o+o', '.o+o++#o+++o',
    '.o+o+##o+##o', '.o+o###o###o', '.o##ooo####o', '.oooooooooo.', '............', '............',
  ],
  chart: [
    '........oooo', '........o++o', '........o++o', '....oooo#++o', '....o++o#++o', '....o++o#++o',
    'oooo#++o#++o', 'o++o#++o#++o', 'o++o#++o#++o', 'o##o###o###o', 'oooooooooooo', '............',
  ],
  lock: [
    '...oooooo...', '..o++++#oo..', '..o+oooo#o..', '..o+o..o#o..', '..o+o..o#o..', '.oooooooooo.',
    '.o++++++##o.', '.o+++oo+##o.', '.o+++oo+##o.', '.o++++++##o.', '.o########o.', '.oooooooooo.',
  ],
  ticket: [
    '............', '............', 'ooooooooooo.', 'o+++o+++++o.', 'o+++++++++o.', '.o++o+###+o.',
    '.o++o+###+o.', 'o+++++++++o.', 'o+++o+++++o.', 'ooooooooooo.', '............', '............',
  ],
  memo: [
    'oooooooooooo', 'o++++++++++o', 'o+oooooo+++o', 'o++++++++++o', 'o+oooooooo+o', 'o++++++++++o',
    'o+ooooo++++o', 'o+++++++++oo', 'o++++++++o#o', 'o#######o#o.', 'ooooooooooo.', '............',
  ],
  spiral: [
    '...oooooo...', '..o++++++o..', '.o++oooo++o.', 'o++o....o++o', 'o+o..oo..o+o', 'o+o.o++o.o+o',
    'o+o.o+oo.o+o', 'o+o..o+++o+.', 'o++o..ooo++o', '.o++ooooo+o.', '..o+++++oo..', '...ooooo....',
  ],
  arrow: [
    '......o.....', '......oo....', '......o+o...', 'ooooooo++o..', 'o+++++++++o.', 'o##########o',
    'o#########o.', 'ooooooo##o..', '......o#o...', '......oo....', '......o.....', '............',
  ],
  slice: [
    '............', '....oooo....', '..oo++++oo..', '.o++++++++o.', '.o+oo++oo+o.', 'o++oo++oo++o',
    'o++++++++++o', 'o##########o', '.o########o.', '..oo####oo..', '....oooo....', '............',
  ],
  button: [
    '............', '...oooooo...', '..o++++++o..', '.o++++++##o.', '.o+oo##oo#o.', '.o+oo##oo#o.',
    '.o+######.o.', '.o+oo##oo#o.', '.o+oo##oo#o.', '..o######o..', '...oooooo...', '............',
  ],
  spring: [
    '..oooooooo..', '..o++++++o..', '..oooooo#o..', '..o+++++o...', '..o#oooooo..', '...o+++++o..',
    '..oooooo#o..', '..o+++++o...', '..o#oooooo..', '...o+++++o..', '..oooooo#o..', '..oooooooo..',
  ],
  leaf: [
    '.........ooo', '......ooo++o', '....oo++o+o.', '...o+++o++o.', '..o+++o++#o.', '..o++o++#o..',
    '..o+o++##o..', '..oo+###o...', '..o+oooo....', '.o+o........', 'oo..........', '............',
  ],
  shard: [
    '......oo....', '.....o+o....', '.....o++o...', '....o+++o...', '....o++#o...', '...o+++#o...',
    '...o++##o...', '..o++###o...', '..o+####o...', '.o+###oo....', '.oooo.......', '............',
  ],
  bone: [
    '.oo.........', 'o++oo.......', 'o+++o.......', '.o+++o......', 'oo++++o.....', '...o+++o....',
    '....o+++oo..', '.....o++++oo', '......o+++#o', '.......o##o.', '.......o##o.', '........oo..',
  ],
};

/** A word in letters of the HUD, with a frame: what a stamp leaves. */
function stampArt(word) {
  const letters = [...word].map((letter) => PIXEL_FONT[letter]);
  const line = (row) => letters.map((art) => art[row].slice(0, 5).replaceAll('1', '+').replaceAll('0', '.')).join('.');
  const wide = word.length * 6 - 1;
  const [bar, gap] = ['#'.repeat(wide), '.'.repeat(wide)];
  return [bar, gap, ...Array.from({ length: 7 }, (_, row) => line(row)), gap, bar];
}

for (const word of ['SOLD', 'VOID', 'PAID']) ART[word] = stampArt(word);

export const GLYPHS = Object.freeze(Object.fromEntries(Object.keys(ART).map((name, i) => [name, i])));
export const GLYPH_ROWS = Math.ceil(Object.keys(ART).length / ROW);
export const GLYPH_COLUMNS = ROW;

/** How much of its colour each dot has, from the art. */
const TONES = Object.freeze({ '#': 170, '+': 255, o: 70 });

/** The texture's bytes: red is the tone of a dot, and nothing where there is none. The first row is at the bottom. */
export function drawGlyphs() {
  const width = CELL * ROW;
  const height = CELL * GLYPH_ROWS;
  const data = new Uint8Array(width * height);
  Object.values(ART).forEach((art, index) => {
    const wide = Math.max(...art.map((line) => line.length));
    const by = Math.max(1, Math.floor(CELL / Math.max(wide, art.length)));
    const [left, top] = [Math.floor((CELL - wide * by) / 2), Math.floor((CELL - art.length * by) / 2)];
    const cell = { x: (index % ROW) * CELL, y: Math.floor(index / ROW) * CELL };
    art.forEach((line, row) => [...line].forEach((mark, column) => {
      if (!TONES[mark]) return;
      for (let i = 0; i < by * by; i += 1) {
        const x = cell.x + left + column * by + (i % by);
        const y = cell.y + CELL - 1 - (top + row * by + Math.floor(i / by));
        data[y * width + x] = TONES[mark];
      }
    }));
  });
  return { data, width, height };
}

export function glyphTexture() {
  const { data, width, height } = drawGlyphs();
  const texture = new THREE.DataTexture(data, width, height, THREE.RedFormat);
  texture.unpackAlignment = 1;
  texture.needsUpdate = true; // near is nearest by default, as dots should be
  return texture;
}
