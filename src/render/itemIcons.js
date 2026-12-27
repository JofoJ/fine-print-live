// Pictures for what is carried and worn: 16x16 pixel grids like the skill icons, one for
// each sort of thing, in the colours of the one it stands for. `A` is an icon's own
// colour, `B` its shade and `C` its light. The other letters are the skill icons' palette.

import { ITEMS, GEAR, hasId } from '../game/content/index.js';
import { ICON_PALETTE, ICON_SIZE } from './skillIcons.js';

const SHAPES = Object.freeze({
  food: ['................', '................', '....AAAAAAA.....', '...ACCAAAAAA....', '..ACAAAAAAAAA...', '..AAAAkkkAAAA...', '.AAAAk...kAAAA..', '.AAAk.....kAAA..', '.AAAk.....kAAB..', '.AAAAk...kAAAB..', '..AAAAkkkAAAB...', '..BAAAAAAAABB...', '...BBAAAAABB....', '....BBBBBBB.....', '................', '................'],
  bottle: ['................', '......tttt......', '......tttt......', '......wwww......', '......w..w......', '......w..w......', '.....w....w.....', '....w......w....', '...wAAAAAAAAw...', '...wACAAAAAAw...', '...wCCAAAAABw...', '...wCAAAAAABw...', '...wAAAAAABBw...', '....wBBBBBBw....', '.....wwwwww.....', '................'],
  can: ['................', '.....ssssss.....', '....swwwwwws....', '....ssssssss....', '....AAAAAAAA....', '....ACAAAAAB....', '....ACAwwAAB....', '....ACwwAAAB....', '....ACAwwAAB....', '....ACAAwwAB....', '....ACAwwAAB....', '....ACAAAAAB....', '....AAAAAAAA....', '....ssssssss....', '.....dddddd.....', '................'],
  vial: ['................', '.........ww.....', '........wwww....', '.......wwwww....', '........www.....', '.......w.w......', '......w..w......', '.....w..w.......', '....wAACw.......', '...wAACAw.......', '..wAAAAw........', '..wABAw.........', '..wBBw..........', '...ww...........', '................', '................'],
  feather: ['................', '............AA..', '..........AACA..', '.........AACAA..', '.......AAACAA...', '......AAACAAB...', '.....AAACAAB....', '....AAACAAAB....', '....AACAABB.....', '...AACAABB......', '...ACABBB.......', '...CABB.........', '..C.............', '.C..............', '.C..............', '................'],
  bomb: ['................', '..........yy....', '.........o..y...', '........t.......', '.......tt.......', '.....ssss.......', '....AAAAAAA.....', '...AACCAAAAA....', '..AACCAAAAAAB...', '..AACAAAAAAAB...', '..AAAAAAAAAAB...', '..AAAAAAAAABB...', '...AAAAAAABB....', '....BAAABBB.....', '......BBB.......', '................'],
  blade: ['................', '............ww..', '...........wsw..', '..........wsw...', '.........wsw....', '........wsw.....', '.......wsw......', '......wsw.......', '..e..wsw........', '...ewsw.........', '....ew..........', '...A.e..........', '..A...e.........', '.B..............', '................', '................'],
  box: ['................', '................', '...AAAAAAAAAA...', '..AACCCCCCCCAA..', '..AAAAAAAAAAAA..', '..kkkkkkkkkkkk..', '..AACAAAAAAABB..', '..AACAAyyAAABB..', '..AACAAyyAAABB..', '..AAAAAAAAAABB..', '..AAAAAAAAAABB..', '..AAAAAAAAAABB..', '..BBBBBBBBBBBB..', '...k........k...', '................', '................'],
  plate: ['................', '................', '................', '......AAAA......', '....AACCCCAA....', '..AACC....CCAA..', '.AACC..yy..CCAA.', '.AAC..yyyy..CAA.', '.AACC..yy..CCAA.', '.BBACC....CCABB.', '..BBAACCCCAABB..', '....BBAAAABB....', '......BBBB......', '................', '................', '................'],
  rune: ['................', '.....dddddd.....', '....dsssssddd...', '...dssAAssssd...', '...dsAsssAssdd..', '..dssAssAsssdd..', '..dsssAAssssdd..', '..dsssAsAsssdd..', '..dssAsssAssdd..', '..dssAsssAssdd..', '...dssAAAsssd...', '...ddssssssdd...', '....dddddddd....', '.....dddddd.....', '................', '................'],
  cloud: ['................', '................', '......CCCC......', '....CCAAAACC....', '...CAAAAAAAACC..', '..CAAAAAAAAAAA..', '..AAAAAAAAAAAB..', '..BAAAAAAAAABB..', '...BBBBBBBBBB...', '................', '...c...c...c....', '..c...c...c.....', '....c...c...c...', '...c...c...c....', '................', '................'],
  page: ['................', '...wwwwwwww.....', '...wwwwwwwsw....', '...wAAAAAwssw...', '...wwwwwwwwww...', '...wAAAAAAAww...', '...wwwwwwwwww...', '...wAAAAAAAww...', '...wwwwwwwwww...', '...wAAAAwwwww...', '...wwwwwwwwww...', '...wwwwwBBBww...', '...wwwwwBBBww...', '...wwwwwwwwww...', '................', '................'],
  video: ['................', '................', '.kkkkkkkkkkkkkk.', '.kAAAAAAAAAAAAk.', '.kAwwwwwwwwwwAk.', '.kAwwwwwwwwwwAk.', '.kAAAAAAAAAAAAk.', '.kAAddddddddAAk.', '.kAdwwkddkwwdAk.', '.kAdwwkddkwwdAk.', '.kAAddddddddAAk.', '.kBBBBBBBBBBBBk.', '.kkkkkkkkkkkkkk.', '................', '................', '................'],
  flag: ['................', '..e.............', '..eAAAAAAAAA....', '..eACCAAAAAAAA..', '..eACAAAyAAAAA..', '..eAAAAyyyAAAB..', '..eAAAAAyAAABB..', '..eAAAAAAAAAB...', '..eBAAAAABBB....', '..eBBBBBB.......', '..e.............', '..e.............', '..e.............', '..t.............', '..t.............', '................'],
  gem: ['................', '................', '....AAAAAAAA....', '...ACCAAAAAAB...', '..ACCAAAAAAABB..', '.kkkkkkkkkkkkkk.', '..ACAAAAAAAABB..', '...ACAAAAAABB...', '....ACAAAABB....', '.....ACAABB.....', '......AABB......', '.......AB.......', '................', '................', '................', '................'],
  ring: ['................', '......CCC.......', '.....CAAAB......', '......AAB.......', '.....eeeee......', '....ee...ee.....', '...ee.....ee....', '..ee.......ee...', '..e.........e...', '..e.........e...', '..ee.......ee...', '...ee.....ee....', '....eee.eee.....', '......eee.......', '................', '................'],
  helm: ['................', '.....AAAAAA.....', '...AAACCAAAAB...', '..AAACAAAAAABB..', '..AACAAAAAAABB..', '..AAAAAAAAAABB..', '..AAAAAAAAAABB..', '..AkkkkAkkkkBB..', '..AkkkkAkkkkBB..', '..AAAAkAkAAABB..', '..AAAAkAkAABBB..', '..AAAA...AAABB..', '..AAA.....ABBB..', '...B.......BB...', '................', '................'],
  armor: ['................', '...AA......AA...', '..AAAA....AAAB..', '.AAAAAAAAAAAABB.', '.AAACAAAAAAABBB.', '.AA.ACAAAAAB.BB.', '....ACAyyAAB....', '....ACyyyyAB....', '....ACAyyAAB....', '....AAAAAAAB....', '....eeeeeeee....', '....AAAAAAAB....', '....AAAABAAB....', '....BBBB.BBB....', '................', '................'],
  boots: ['................', '...AAAA.........', '...ACAB.........', '...ACAB.AAAA....', '...ACAB.ACAB....', '...ACAB.ACAB....', '...AAAB.ACAB....', '...AAAAAACAB....', '...AAAAABAAB....', '...BBBBBBAAAAA..', '...kkkkkkAAAAAA.', '........BBBBBBB.', '........kkkkkkk.', '................', '................', '................'],
  fists: ['................', '................', '...AA.AA.AA.....', '..ACAACAACAAA...', '..AAAAAAAAACA...', '..eeeeeeeeeAA...', '..eyeeyeeyeAB...', '..eeeeeeeeeAB...', '..AAAAAAAAAAB...', '..BAAAAAAAABB...', '...BAAAAAABB....', '....BAAAABB.....', '....AAAAAAB.....', '....BBBBBBB.....', '................', '................'],
  heavy: ['................', '.....AAAAAAAA...', '....ACCAAAAAAB..', '....ACAAAAAAAB..', '....AAAAAAAAAB..', '....BAAAAAAABB..', '.....BBttBBBB...', '.......tt.......', '......tt........', '......tt........', '.....tt.........', '.....tt.........', '....tt..........', '....ee..........', '................', '................'],
  spear: ['................', '............AA..', '..........AACA..', '..........ACAB..', '.........AAAB...', '.........eAB....', '........tee.....', '.......t........', '......t.........', '.....t..........', '....t...........', '...t............', '..t.............', '.t..............', '................', '................'],
  wand: ['................', '..........y.....', '.......y.AAA.y..', '........ACCAA...', '.......yACAAB...', '........AAABB.y.', '.......e.BBB....', '......te..y.....', '.....tt.........', '....tt..........', '...tt...........', '..tt............', '.tt.............', '.e..............', '................', '................'],
  flail: ['................', '.........A.A....', '........AACAA...', '.......AACCAAB..', '........ACAAB...', '.......AAAAABB..', '.........ABB....', '........e.B.....', '........e.......', '.......e........', '......tt........', '.....tt.........', '....tt..........', '...tt...........', '...e............', '................'],
  twin: ['................', '..ww.......ww...', '..wsw.....wsw...', '...wsw...wsw....', '...wsw...wsw....', '....wsw.wsw.....', '....wsw.wsw.....', '.....wswsw......', '......eAe.......', '.....AAAAA......', '....AA...AA.....', '...AC.....AB....', '...A.......B....', '...AB.....BB....', '....BB...BB.....', '................'],
  disc: ['................', '.....CCCCCC.....', '...CCAAAAAACC...', '..CAAwwwwwwAAB..', '..CAwwssssswAB..', '.CAwwssssssswAB.', '.CAwsssAAssswAB.', '.CAwssACCAsswAB.', '.CAwssAAAAsswAB.', '.CAwsssAAssswAB.', '.CAwwssssssswAB.', '..CAwwsssswwAB..', '..BAAwwwwwwABB..', '...BBAAAAABBB...', '.....BBBBBB.....', '................'],
  lash: ['................', '.......CCCCC....', '.....CAA...AAB..', '....CA.......AB.', '....A.........A.', '....A...AAA...A.', '....BA.A...A.AB.', '.....BA....AAB..', '...........AB...', '..........AB....', '........tAB.....', '.......tt.......', '......tt........', '.....tt.........', '....ee..........', '................'],
  maul: ['................', '..AAAAAAAAAAAA..', '..ACCAAyAAAAAB..', '..ACAAAyyAAAAB..', '..AAAAAAyAAAAB..', '..AAAAAAyyAABB..', '..BBBBBBBBBBBB..', '.......tt.......', '.......tt.......', '.......tt.......', '.......tt.......', '.......tt.......', '.......tt.......', '...y...ee...y...', '.yy.yy....yy.yy.', '................'],
  scatter: ['................', '..........y..y..', '.......AA....y..', '......ACAA.y....', '......AACAA...y.', '.......AACAA.y..', '......eeAAAB....', '.....eeeeAB.....', '....eeeeB.......', '...tteee........', '..ttt.e.........', '..tt..e.........', '.tt.............', '.t..............', '................', '................'],
  heart: ['................', '................', '...AAA...AAA....', '..ACCAA.AAAAA...', '.ACCAAAAAAAAAB..', '.ACAAAAAAAAAAB..', '.AAAAAAAAAAAAB..', '.BAAAAAAAAAABB..', '..BAAAAAAAABB...', '...BAAAAAABB....', '....BAAAABB.....', '.....BAABB......', '......BBB.......', '................', '................', '................'],
});

/** What each item is drawn as: a shape and a colour. Anything not here is a box. */
const ITEM_LOOKS = Object.freeze({
  stale_bagel: ['food', '#d8a45a'], energy_drink: ['can', '#4a8ee0'], vigor_tonic: ['can', '#5c9a3e'],
  smelling_salts: ['vial', '#d6a6f4'], motivational_mug: ['can', '#d6a060'], hole_punch: ['blade', '#6b7280'],
  toner_cartridge: ['box', '#4c4a58'], healing_potion: ['bottle', '#d2473a'], focus_tonic: ['bottle', '#4a8ee0'],
  panacea: ['bottle', '#f0ead8'], fan_mail: ['page', '#d86aa8'], recovery_gel: ['vial', '#5ed0b0'],
  healing_mist: ['cloud', '#e08a8a'], decon_mist: ['cloud', '#a6d8c8'], stim_injector: ['vial', '#ffd24a'],
  force_field: ['plate', '#5aa6ff'], smoke_pellet: ['cloud', '#8a8794'], phoenix_feather: ['feather', '#f0702c'],
  hourglass: ['bottle', '#e0c080'], throwing_knife: ['blade', '#8a5a34'], green_vial: ['vial', '#7cc43e'],
  hate_mail: ['page', '#c8402e'], canned_quagmire: ['can', '#7a6a3a'], stun_dart: ['spear', '#ffd24a'],
  dragon_sneeze: ['bottle', '#f08a2c'], pocket_storm: ['cloud', '#6a6e8c'], frag_grenade: ['bomb', '#5a6b3e'],
  shirt_cannon: ['bomb', '#c86a9a'], flashbang: ['bomb', '#d8d4c8'], gravity_marble: ['plate', '#7a4ac0'],
  travel_meteor: ['bomb', '#7a4a34'], rain_cloud: ['cloud', '#7f98b8'], mystery_nugget: ['food', '#b87a34'],
  slushie: ['can', '#3a9ae0'], funnel_cake: ['food', '#e8c070'], lemonade: ['bottle', '#f0e05a'],
  kettle_corn: ['box', '#e8d8a0'], first_aid_kit: ['heart', '#d2473a'], gumption_elixir: ['bottle', '#e08a2c'],
  canned_applause: ['can', '#e0b040'], halftime_oranges: ['food', '#f08a2c'], explosive_rune: ['rune', '#f0502c'],
  stasis_plate: ['plate', '#5ac8e0'], bottled_puddle: ['bottle', '#4a8ee0'], writ_of_second_guesses: ['page', '#9a5cd0'],
  decoy_hologram: ['gem', '#5ae0e0'], warding_chalk: ['rune', '#f0ead8'], summoning_circle: ['plate', '#c84ae0'],
  fruit_basket: ['food', '#8ac44a'], war_banner: ['flag', '#c8402e'],
});
const GEAR_SHAPES = Object.freeze({ head: 'helm', body: 'armor', feet: 'boots' });
const WEAPON_SHAPES = Object.freeze({
  fists: 'fists', blade: 'blade', heavy: 'heavy', spear: 'spear', ranged: 'wand', flail: 'flail', twin: 'twin',
  thrown: 'disc', lash: 'lash', quake: 'maul', scatter: 'scatter',
});
export const RARITY_COLORS = Object.freeze({ common: '#b9b2a4', uncommon: '#7fce5a', rare: '#5aa6ff', epic: '#c77dff' });

/** The colour with `by` added to red, green and blue, held to what a colour can be. */
function shade(color, by) {
  const channel = (at) => Math.max(0, Math.min(255, parseInt(color.slice(at, at + 2), 16) + by));
  return `rgb(${channel(1)},${channel(3)},${channel(5)})`;
}

/** { shape, color } for an item or a piece of gear. */
export function lookOf(id) {
  if (hasId(GEAR, id)) {
    const { kind, rarity, attack, name } = GEAR[id];
    const shape = kind === 'weapon' ? WEAPON_SHAPES[attack?.kind] ?? 'blade'
      : GEAR_SHAPES[kind] ?? (/ring/i.test(name) ? 'ring' : /battery|lung/i.test(name) ? 'heart' : 'gem');
    return { shape, color: RARITY_COLORS[rarity] };
  }
  if (Object.hasOwn(ITEM_LOOKS, id)) return { shape: ITEM_LOOKS[id][0], color: ITEM_LOOKS[id][1] };
  if (id.startsWith('video_')) return { shape: 'video', color: '#3a6a9a' };
  if (id.startsWith('missing_page')) return { shape: 'page', color: '#8a7a5a' };
  return { shape: hasId(ITEMS, id) ? 'box' : 'gem', color: '#8a5a34' };
}

/** Draw the icon with its corner at a point, `cell` pixels to one of its own. */
export function drawItemIcon(ctx, id, x, y, cell, { back = '#1c1a22', grey = false } = {}) {
  const { shape, color } = lookOf(id);
  const own = grey ? '#6f6b66' : color;
  const tints = { A: own, B: shade(own, -52), C: shade(own, 62) };
  ctx.fillStyle = back;
  ctx.fillRect(x, y, ICON_SIZE * cell, ICON_SIZE * cell);
  SHAPES[shape].forEach((row, r) => {
    for (let c = 0; c < ICON_SIZE; c += 1) {
      if (row[c] === '.') continue;
      ctx.fillStyle = tints[row[c]] ?? ICON_PALETTE[row[c]];
      ctx.fillRect(x + c * cell, y + r * cell, cell, cell);
    }
  });
}

export const ITEM_SHAPES = SHAPES;
