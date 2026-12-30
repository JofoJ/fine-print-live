// The sponsors' crests and the Parcels: 16x16 pixel grids like the item icons. `M` is the
// first colour given, `T` the second, `S` the first in shade, and `k` ink.

const SIZE = 16;
const ART = Object.freeze({
  flask: ['................', '.....TTTTTT.....', '......TTTT......', '......T..T......', '......T..T......', '......T..T......', '.....TT..TT.....', '.....T....T.....', '....TT....TT....', '....TMMMMMMT....', '...TMMTMMMMMT...', '...TMTMMMMSMT...', '..TMMMMMTMSSMT..', '..TMMMMMMSSSMT..', '...TTTTTTTTTT...', '................'],
  skull: ['................', '....TTTTTTTT....', '...TTTTTTTTTT...', '..TTTTTTTTTTTT..', '..TTTTTTTTTTTT..', '..TTkkTTTTkkTT..', '..TkkkkTTkkkkT..', '..TkkkkTTkkkkT..', '..TTkkTkkTkkTT..', '...TTTTkkTTTT...', '....TTTTTTTT....', '....TkTkTkTT....', '....TkTkTkTT....', '.....TTTTTT.....', '................', '................'],
  ring: ['................', '.....TTTTTT.....', '...TTTMMMMTTT...', '..TTMMMMMMMMTT..', '..TMMMTTTTMMMT..', '.TTMMTTkkTTMMTT.', '.TMMTTkkkkTTMMT.', '.TMMTkkkkkkTMMT.', '.TMMTkkkkkkTMMT.', '.TMMTTkkkkTTMMT.', '.TTMMTTkkTTMMTT.', '..TMMMTTTTMMMT..', '..TTMMMMMMMMTT..', '...TTTMMMMTTT...', '.....TTTTTT.....', '................'],
  blade: ['................', '............TT..', '...........TTT..', '..........TTT...', '.........TTT....', '........TTT.....', '.......TTT......', '......TTT.......', '..M..TTT........', '..MMTTT.........', '...MMT..........', '...MMMM.........', '..SMMMMM........', '.SSS.MM.........', '.SS.............', '................'],
  cannon: ['................', '..........TTT...', '........TTTTTT..', '......TTMMMTTT..', '....TTMMMMMMTT..', '...TMMMMMMMMT...', '..TMMMMMMMST....', '..TMMMMMSST.....', '..TSMMSSTT......', '...TTTTT........', '....kkkk........', '...kTTTTk.......', '...kTkkTk.......', '...kTTTTk.......', '....kkkk........', '................'],
  bolt: ['................', '.........TTTT...', '........TMMT....', '.......TMMT.....', '......TMMT......', '.....TMMT.......', '....TMMMTTTT....', '...TMMMMMMMT....', '...TTTTMMMT.....', '......TMMT......', '.....TMMT.......', '.....TMT........', '....TMT.........', '....TT..........', '....T...........', '................'],
  crate: ['................', '................', '..TTTTTTTTTTTT..', '..TMMMMMMMMMMT..', '..TTTTTTTTTTTT..', '..TSMMMMMMMMST..', '..TMSMMMMMMSMT..', '..TMMSMMMMSMMT..', '..TMMMSMMSMMMT..', '..TMMMMSSMMMMT..', '..TMMMSMMSMMMT..', '..TMMSMMMMSMMT..', '..TTTTTTTTTTTT..', '..TMMMMMMMMMMT..', '..TTTTTTTTTTTT..', '................'],
  coin: ['................', '.....TTTTTT.....', '...TTMMMMMMTT...', '..TMMMMTTMMMMT..', '..TMMTTTTTTMMT..', '.TMMTTMTTMMMMMT.', '.TMMTTMTTMMMMMT.', '.TMMMTTTTTTMMMT.', '.TMMMMMTTMTTMMT.', '.TMMMMMTTMTTMMT.', '..TMMTTTTTTMST..', '..TMMMMTTMMSST..', '...TTMMMMSSTT...', '.....TTTTTT.....', '................', '................'],
  parcel: ['................', '......T..T......', '.....T.TT.T.....', '......TTTT......', '.MMMMMMTTMMMMMM.', '.MMMMMMTTMMMMMM.', '.SSSSSSTTSSSSSS.', '..MMMMMTTMMMMM..', '..MMMMMTTMMMMM..', '..MMMMMTTMMMMM..', '..TTTTTTTTTTTT..', '..MMMMMTTMMMMM..', '..MMMMMTTMMMMS..', '..MMMMMTTMMMSS..', '..SSSSSTTSSSSS..', '................'],
  parcelOpen: ['................', '.MM..........MM.', '..MMM......MMM..', '...SMM....MMS...', '....SS....SS....', '..kkkkkkkkkkkk..', '..SkkkkkkkkkkS..', '..MMMMMTTMMMMM..', '..MMMMMTTMMMMM..', '..MMMMMTTMMMMM..', '..TTTTTTTTTTTT..', '..MMMMMTTMMMMM..', '..MMMMMTTMMMMS..', '..MMMMMTTMMMSS..', '..SSSSSTTSSSSS..', '................'],
});
export const CRESTS = Object.freeze(Object.keys(ART).filter((name) => !name.startsWith('parcel')));

/** A Parcel's paper and its ribbon, by tier. */
const PAPERS = Object.freeze({
  crumpled: ['#8a7458', '#5b4a38'], standard: ['#b98d58', '#e8dcc0'], priority: ['#4f8f4a', '#f1ead8'],
  express: ['#3f74c8', '#ffd24a'], certified: ['#8a4fc0', '#ffe0a8'], notarized: ['#c0392b', '#ffd24a'],
});

/** A colour as CSS has it, from a number or a string. */
export const cssColor = (color) => (typeof color === 'number' ? `#${color.toString(16).padStart(6, '0')}` : color);

const channels = (color) => [1, 3, 5].map((at) => parseInt(color.slice(at, at + 2), 16));
const shade = (color) => `#${channels(color).map((each) => Math.round(each * 0.68).toString(16).padStart(2, '0')).join('')}`;

function paint(ctx, art, main, trim, scale) {
  const inks = { M: main, T: trim, S: shade(main), k: '#120e14' };
  ART[art].forEach((row, y) => [...row].forEach((letter, x) => {
    if (letter === '.') return;
    ctx.fillStyle = inks[letter];
    ctx.fillRect(x * scale, y * scale, scale, scale);
  }));
}

/** Fills `SIZE * scale` pixels each way with a sponsor's crest on its own ground. */
export function drawCrest(ctx, { crest, colors }, scale) {
  const main = cssColor(colors.main);
  ctx.fillStyle = shade(shade(main));
  ctx.fillRect(0, 0, SIZE * scale, SIZE * scale);
  paint(ctx, Object.hasOwn(ART, crest) ? crest : 'coin', main, cssColor(colors.trim), scale);
}

export function drawParcel(ctx, tier, scale, { open = false } = {}) {
  const [main, trim] = PAPERS[tier] ?? PAPERS.standard;
  paint(ctx, open ? 'parcelOpen' : 'parcel', main, trim, scale);
}
