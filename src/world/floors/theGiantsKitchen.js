// Floor 14, "The Giant's Kitchen": you are an inch high, and it is nearly dinner. It belongs to a giant who has
// no idea that there is a show on, or a you.
//
// It is one long worktop that goes round three sides of the kitchen in a horseshoe, with the table in the
// middle of it and the tiles a long way down in between. On each side are a wide hall along the front, by the
// edge, and a narrow one behind, the shelf. So there are two ways to every room but the last two: from the
// front, and from the shelf. A washing line joins the two ends, so that the horseshoe is a ring.
//
//              The Dresser, Top Shelf
//   ===== the shelf ==================================================
//   The Cookery Books | The Draining Board     | The Hob | The Fruit Bowl
//   The Cutlery Drawer|   The Dinner Table               | The Cold Shelf
//   The Spice Rack    |                                  | The Tea Caddy
//   The Bread Bin     ===== the washing line =====
//
// The Dresser is shut until any four of the seven rooms that are fought in are won. Its shutter hangs at the
// shelf, three metres short of its door, so that nobody can reach past the one to open the other.
//
// `covers` is what src/game/cook.js goes by, { id, roomId, x, z, radius, type }: what one can get under when the
// Cook looks in. They are no wall. `boards` are where she puts back whoever is in the open, { roomId, x, z, radius }:
// one in the middle of every room that is fought in. `rings` are the Hob's, { id, roomId, x, z, radius }, for
// src/game/hobRings.js. `pools` are the puddles of the Draining Board, which Soak: src/game/tide.js.
//
//   Covers, 3 by 3, no wall:  c  a cup   o  a colander   e  a lettuce leaf   y  a sieve
//                             h  a cheese dish   n  a napkin, folded   k  a book, open and face down
//   O  the chopping board (6 by 6), no wall      R  a ring of the hob (4 by 4), no wall
//   l  a birthday candle              j )  spice jars (3 by 1)          q  a pepper mill (2 by 2)
//   u  pepper (2 by 2), no wall       v  the divider of a drawer (4 by 1)
//   s !  a spoon (3 by 1)             f [  a fork (3 by 1)              i  a knife (3 by 1)
//   g  an orange (3 by 3)             a  an apple (2 by 2)              x  plums (2 by 2)
//   z  a banana (3 by 1)              Y  a pile of books (3 by 2)       Q  books, standing (3 by 1)
//   W  a recipe card (3 by 1)         w  a puddle (4 by 3), no wall     t  a plate rack (4 by 1)
//   V  a sponge (3 by 1)              m  a milk jug (2 by 2)            d  butter (3 by 2)
//   D  cheese (3 by 2)                F ]  the best plates (3 by 1)     I  a sugar bowl (2 by 2)
//   r  a cotton reel (2 by 2)         p <  a matchbox (2 by 1)          >  a salt cellar (2 by 2)
//   ^  a crust (3 by 2)               ?  a clothes peg (2 by 1)         Z  the blackboard (3 by 1)
//   On the table: | the fork (2 by 9)  ; the knife (2 by 10)  / the spoon (7 by 2)  " the glass (3 by 3)
//                 ~ the candle (2 by 2)  } a napkin in its ring (6 by 2)
//   On the ground, no wall:  :  crumbs (2 by 2)   = {  a tea towel (4 by 3)   - (  string (5 by 1)   7  the bread knife
//
// Any other mark is a key of OBJECTS, and stands on a tile of floor. Of two marks for one thing the second is the
// same thing turned to lie north and south. What is `low` stops whoever walks, or is thrown, and nothing that flies.

import { KITCHEN_THEME } from '../themes.js';
import { drawnFloor } from './drawnFloor.js';

/**
 * STAND-INS. The kitchen's own monsters are made in another part (kitchenMonsters.js). Until they are here each
 * has somebody of Floor 13's in its place. To let the real ones in, make this table empty: nothing else here
 * names a monster of another floor.
 */
export const STAND_INS = Object.freeze({
  knighted_silverfish: 'the_pruner',
  larder_moth: 'the_dimmer',
  loose_peppercorn: 'delayed_bulb',
  unset_jelly: 'heavy_can',
  unattached_lid: 'full_snapdragon',
  bitter_gingerbread: 'nodding_poppy',
  overworked_whisk: 'the_climber',
  resident_mouse: 'head_gardener',
  second_helping: 'the_perennial',
});
const served = (...kinds) => kinds.map((kind) => STAND_INS[kind] ?? kind);

const ROOMS = Object.freeze([
  {
    name: 'The Bread Bin', x: 9, z: 82, role: 'start', style: 'bread',
    rows: [
      '1b.T.$....L.P..l',
      '................',
      '................',
      '................',
      '................',
      '.......:_.......',
      '.......__...A...',
      '................',
      'C..^__...^__....',
      '...___...___.K..',
      'l......p_......l',
    ],
  },
  {
    name: 'The Spice Rack', x: 7, z: 62, style: 'spice',
    monsters: served('loose_peppercorn', 'loose_peppercorn', 'unattached_lid', 'loose_peppercorn', 'knighted_silverfish', 'loose_peppercorn'),
    loot: { gold: 440, items: { healing_potion: 1, frag_grenade: 1 } },
    rows: [
      'l............q_.....',
      '..j__..j__...__..j__',
      '....................',
      '.............e__....',
      '...y__...*...___....',
      '...___.*.....___.*..',
      '...___.O_____.......',
      '.......______..j__..',
      '.......______.......',
      '.....*.______.......',
      '.......______..*....',
      '.j__...______.......',
      '......*.............',
      '....u_...*..y__.j__.',
      '....__......___.....',
      '.....q_.....___.u_..',
      '.....__.........__..',
      'X...................',
    ],
  },
  {
    name: 'The Cutlery Drawer', x: 7, z: 46, style: 'drawer', dark: true,
    monsters: served('knighted_silverfish', 'overworked_whisk', 'larder_moth', 'knighted_silverfish', 'unattached_lid'),
    loot: { gold: 440, items: { stim_injector: 1, healing_potion: 1 } },
    rows: [
      '.v___.........v___..',
      '.............y__....',
      '...n__..*....___....',
      '...___.......___s__.',
      '...___.O_____......l',
      'l....*.______.*.....',
      '.......______.......',
      '.......______..*....',
      '.....*.______.......',
      '.i__...______......l',
      '.s__..*......n__....',
      '.............___....',
      '....v___..*..___v___',
      'X....l...f__........',
    ],
  },
  {
    name: 'The Cookery Books', x: 7, z: 26, style: 'books',
    monsters: served('larder_moth', 'knighted_silverfish', 'bitter_gingerbread', 'larder_moth', 'knighted_silverfish'),
    loot: { gold: 460, items: { panacea: 1, explosive_rune: 1 } },
    rows: [
      'Q__Q__.......Q__Q__l',
      '....................',
      '....................',
      '.Y__.........e__.Y__',
      '.___..*..*...___.___',
      '.............___....',
      '.......O_____.......',
      '..k__..______.*.....',
      '..___..______.......',
      '..___.*______.......',
      '.......______.......',
      '.......______..*....',
      '.............k__....',
      '...Y__..*....___....',
      '...___.....*.___....',
      '....................',
      '................W__.',
      'X...................',
    ],
  },
  {
    name: 'The Draining Board', x: 34, z: 26, style: 'sink',
    monsters: served('unset_jelly', 'unattached_lid', 'knighted_silverfish', 'overworked_whisk', 'larder_moth'),
    loot: { gold: 480, items: { panacea: 1, stim_injector: 1 } },
    rows: [
      'l....................l',
      '......t___..t___......',
      '......................',
      '..............c__.....',
      '....c__*....*.___.*...',
      '....___.......___.....',
      '....___.O_____........',
      '.w___...______..w___..',
      '.____...______..____..',
      '.____...______..____..',
      '........______.......X',
      '....c__*______.c__....',
      '....___........___....',
      '....___...*....___....',
      '.....w___.....*.......',
      '.....____....V__......',
      '.....____.............',
      '......................',
    ],
  },
  {
    name: 'The Hob', x: 57, z: 26, style: 'hob', rank: 1,
    monsters: served('overworked_whisk', 'unset_jelly', 'loose_peppercorn', 'unattached_lid', 'loose_peppercorn', 'bitter_gingerbread'),
    loot: { gold: 540, items: { phoenix_feather: 1, pocket_storm: 1 } },
    rows: [
      'l....................l',
      '..................o__.',
      '....R___..*...R______.',
      '....____......_______.',
      '....____...*..____....',
      '....____......____....',
      '..*.....O_____........',
      '...c__..______..y__...',
      '...___..______..___...',
      '...___..______..___...',
      '......*.______.*......',
      '..*.....______.....*..',
      '....R___......R___....',
      '....____......____....',
      '....____......____....',
      '....____...*..____....',
      '......................',
      'X....................l',
    ],
  },
  {
    name: 'The Fruit Bowl', x: 86, z: 26, style: 'bowl',
    monsters: served('larder_moth', 'unset_jelly', 'bitter_gingerbread', 'larder_moth', 'overworked_whisk'),
    loot: { gold: 460, items: { travel_meteor: 1, healing_potion: 1 } },
    rows: [
      '###.....g__......###',
      '##......___.......##',
      '#.......___....X...#',
      '....e__.....z__.....',
      '....___*....*.......',
      '..a____.........a_..',
      '..__...O_____...__..',
      '.......______.......',
      '.....*.______.*.....',
      '.......______.......',
      '.......______.......',
      '..x_...______...x_..',
      '..__..*......e____..',
      '.....o__.....___....',
      '.....___.*...___....',
      '#....___.g__.......#',
      '##.......___......##',
      '###......___.....###',
    ],
  },
  {
    name: 'The Cold Shelf', x: 86, z: 48, style: 'cold',
    monsters: served('unset_jelly', 'bitter_gingerbread', 'knighted_silverfish', 'unset_jelly', 'larder_moth'),
    loot: { gold: 460, items: { stasis_plate: 1, stim_injector: 1 } },
    rows: [
      'l...........m_.....X',
      '.d__........__......',
      '.___h__........m_...',
      '....___*...*...__...',
      '....___........D__..',
      '.......O_____..___..',
      '.......______.......',
      '.....*.______.......',
      '.......______.*.....',
      '.......______.......',
      '...e__.______.......',
      '...___.......h__...l',
      '...___..*....___D__.',
      '......*......______.',
      '.m_.........*.......',
      'l__.................',
    ],
  },
  {
    name: 'The Tea Caddy', x: 88, z: 67, role: 'safe', style: 'caddy',
    rows: [
      '3b.T.....$.L.P.l',
      '................',
      '................',
      '................',
      '................',
      '................',
      '....M...........',
      '.......I_...H...',
      '..r_p_.__.......',
      '..__........p_..',
      'l..............l',
    ],
  },
  {
    name: 'The Dresser, Top Shelf', x: 10, z: 2, role: 'key', style: 'dresser', monsters: served('resident_mouse'),
    loot: { gold: 700, items: { phoenix_feather: 1 } },
    rows: [
      '.F__.F__.F__.F__.l',
      '..................',
      'I_................',
      '__.......*...c__..',
      '.............___..',
      '......O_____.___..',
      '......______......',
      '......______......',
      '......______......',
      '......______......',
      '..c__.______......',
      '..___..........I_.',
      '..___..........__.',
      '..................',
      '..................',
      'l................X',
    ],
  },
  {
    name: 'The Dinner Table', x: 42, z: 55, role: 'exit', style: 'table', monsters: served('second_helping'),
    loot: { gold: 1020, items: {} },
    rows: [
      '#.........~_........"__....#',
      '....>_....__........___.....',
      '....__..............___.....',
      '.............../______......',
      '..............._______......',
      '............................',
      '....|_.c__....*...n__...;_..',
      '.l..__.___........___...__l.',
      '....__.___.O_____.___...__..',
      '....__.....______.......__..',
      '..X.__.....______.......__..',
      '....__.....______.....E.__..',
      '....__.....______.......__..',
      '....__.....______.......__..',
      '.l..__..e__......o__....__l.',
      '........___......___....__..',
      '........___......___........',
      '............................',
      '.}_____.....................',
      '.______...........^__.......',
      '..................___.......',
      '#..........................#',
    ],
  },
]);

/** What shuts the Dresser: any four of the others that are fought in. `at` is the shutter, across the way up to it. */
const PERMIT = Object.freeze({
  room: 'The Dresser, Top Shelf', id: 'dresser', says: 'dresser', needs: 4, at: Object.freeze({ x: 19, z: 21.5, orientation: 'horizontal', width: 2 }),
});

const across = (width, rows = 1) => Array.from({ length: rows }, () => ','.repeat(width));

const HALLS = Object.freeze([
  {
    name: 'The Shelf', x: 3, z: 22,
    rows: [
      ',,,,,=___,l,U,,,,,4,j__,l,,,Q__Q__,,l,,?_,,,,,,p_,l,j__,,,,,,l,,,,?_,,F__,,l,,,,=___,,j__,l,,F__,,f__,,,,,,',
      ',,,,,____,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,:_,,,,,,,,,,,,,,,,,,,,,,,,____,,,,:_,,,,,,,,,,,,,,,,,',
      ',,,,,____,,,,,,,,,,,,,,,,,p_,,,,,s__,,,,,,,,,,-____,,,__,s__,,,,,,,,,,,,i__,,,,,____,,,,__,,,,,,?_,,,l,,,,,',
    ],
  },
  {
    name: 'The Shelf, West', x: 3, z: 25,
    rows: [
      ',,,',
      ',,,',
      ',,,',
      'l,,',
      ',,,',
      ',,,',
      '),,',
      '_,,',
      '_,(',
      ',,_',
      '],_',
      '_,_',
      '_,_',
      ',,,',
      'l,,',
      ',,<',
      ',,_',
      '!,,',
      '_,,',
      '_,,',
      '{__',
      '___',
      '___',
      '___',
      ',,,',
      'l,,',
      ',,,',
      ',,,',
      ',,,',
      ',,,',
      ',,,',
      '[,,',
      '_,,',
      '_,,',
      ',,(',
      ',,_',
      'l,_',
      ',,_',
      ',,_',
      '),,',
      '_,,',
      '_:_',
      ',__',
      ',,,',
      ',,,',
      ',,,',
      ',,,',
      ',,,',
      ',,,',
      ',,,',
      'l,,',
      ',,<',
      ',,_',
      ',,,',
      '],,',
      '_,,',
      '_,,',
      ',,,',
      ',,,',
      ',,,',
      'l,,',
      ',,,',
      ',,,',
    ],
  },
  {
    name: 'The Shelf, East', x: 107, z: 25,
    rows: [
      ',,,',
      ',,,',
      ',,l',
      ',,,',
      ',,,',
      ',,)',
      ',,_',
      ',,_',
      ',,,',
      ',,,',
      ',,,',
      '(,,',
      '_,l',
      '_,]',
      '_,_',
      '_,_',
      '{__',
      '___',
      '___',
      '___',
      ',,,',
      ',,,',
      ',,,',
      ',,,',
      ',,l',
      '<,,',
      '_,,',
      ',,)',
      ',,_',
      ',,_',
      ',,,',
      ',,,',
      ',,,',
      ',,!',
      ',,_',
      ',,_',
      '(,l',
      '_,,',
      '_,,',
      '_,,',
      '_,[',
      ',,_',
      ':__',
      '__,',
      ',,,',
      ',,l',
      ',,,',
      ',,,',
    ],
  },
  {
    name: 'The Worktop', x: 33, z: 45,
    rows: [
      'l,,,,,,p_%,,,,,r_,l,,,,,,,,l,,f__,,,,@,,,r_,,,l',
      ',,=___,,,,,,,,,__,,,:_,,,,,,,,,,,,,,,,,,,__,,,,',
      ',,____,,,,,,,,,,,,,,__,,,,,,,,:_,,,,,,,,,,,,?_,',
      ',,____,,,,,,,,,,,,,,,,,,,,,,,,__,,,,,,,,,,,,,,,',
      ',,,,,,s__l,,,-____,,0,,,,?_,,,,,G,,,,,l,,i__,,,',
    ],
  },
  {
    name: 'The Worktop, West', x: 28, z: 34,
    rows: [
      ',,,,,',
      ',,,,(',
      ',,,,_',
      ',,p__',
      'l,,,_',
      ',,,,_',
      'r_,,,',
      '__,,,',
      ',,,,l',
      '!,,,,',
      '_,,,,',
      '_,,,,',
      ',,:_,',
      ',,__,',
      ',,,,,',
      ',,,,,',
      'l,,(,',
      ',,,_,',
      ',,,_,',
      ',,,_,',
      ',,,_,',
      'N,,,,',
      ',{__l',
      ',___,',
      '[___,',
      '____,',
      '_,,,,',
      ',,^__',
      ',,___',
      ',,,,,',
      ',,,,!',
      'l,,,_',
      ',,,,_',
      ',:_,,',
      '&__,,',
      ',,,,,',
      ',,,,l',
      ',,,,,',
      ',,,r_',
      ',,,__',
      ',,,,<',
      'Z__,_',
      ',,2,,',
      ',,,,,',
      ',,,,,',
      'l,,,,',
      ',,,,,',
      ',,,,,',
      '>_,,,',
      '__,,,',
      ',,:_l',
      ',,__,',
      ',,,,,',
      ',,,,,',
    ],
  },
  {
    name: 'The Worktop, East', x: 80, z: 34,
    rows: [
      ',,,,,',
      ',,,,,',
      ',,,,,',
      'r_,,,',
      '__,,,',
      ',,,,l',
      ',{__,',
      ',___,',
      'l___<',
      ',____',
      ',,,,,',
      ',,,,,',
      ',,,,,',
      ',,,,,',
      ',,,,,',
      ',,,,,',
      '(:_,l',
      '___,,',
      '_,,,,',
      '_,,,+',
      '_,,,,',
      ',,,,,',
      'l,,,,',
      ',,,,,',
      ',,,,!',
      '^__,_',
      '___,_',
      ',,,,,',
      ',,,,l',
      '!,,,,',
      '_,,,,',
      '_p_,,',
      ',,,,[',
      ',,,,_',
      'l,:__',
      ',,__,',
      '<,,,,',
      '_,,,,',
      ',,,,,',
      'r_,,,',
      '__,,,',
      ',,,,,',
      ',,,,l',
      ',,:_,',
      ',,__,',
      ',,,,,',
      ',,,,,',
      ',,,,,',
      ',,,,,',
    ],
  },
  {
    name: 'The Washing Line', x: 33, z: 80,
    rows: [
      ',,,l,,,,,=___,?_,s__,,J,l,,,p_,f__,,,i__,,,l,?_',
      ',,,,,,,,,____,,,,,,:_,,,,,,,,,,,,,,,,,,,:_,,,,,',
      ',,,,-________,l,,,,__,,,,-____,,,,,l,,,,__,,,,,',
    ],
  },
  {
    name: 'The Cold Way Through', x: 85, z: 45,
    rows: [
      ',,,l,,p_,,,-____,l,,,,',
      ',,,,,,,,,,,,,,,,,,,,,,',
    ],
  },
  {
    name: 'The Bread Knife', x: 55, z: 50,
    rows: [
      '7_',
      '__',
      '__',
      '__',
      '__',
    ],
  },
  { name: 'The Dresser Steps', x: 18, z: 18, rows: across(2, 4) },
  // The ways in. Those of the west, from the south up; then along the north; then down the east.
  { x: 6, z: 86, rows: across(3, 2) },
  { x: 25, z: 86, rows: across(3, 2) },
  { x: 16, z: 80, rows: across(2, 2) },
  { x: 6, z: 70, rows: across(1, 2) },
  { x: 27, z: 70, rows: across(1, 2) },
  { x: 6, z: 52, rows: across(1, 2) },
  { x: 27, z: 52, rows: across(1, 2) },
  { x: 16, z: 44, rows: across(2, 2) },
  { x: 16, z: 25, rows: across(2, 1) },
  { x: 27, z: 34, rows: across(1, 2) },
  { x: 44, z: 25, rows: across(2, 1) },
  { x: 44, z: 44, rows: across(2, 1) },
  { x: 67, z: 25, rows: across(2, 1) },
  { x: 67, z: 44, rows: across(2, 1) },
  { x: 85, z: 34, rows: across(1, 2) },
  { x: 106, z: 34, rows: across(1, 2) },
  { x: 94, z: 47, rows: across(2, 1) },
  { x: 85, z: 55, rows: across(1, 2) },
  { x: 106, z: 55, rows: across(1, 2) },
  { x: 94, z: 64, rows: across(2, 3) },
  { x: 85, z: 71, rows: across(3, 2) },
  { x: 104, z: 71, rows: across(3, 2) },
]);

/**
 * STAND-INS, as the monsters are. The people and the signs are made in another part (people/floor14.js). Each mark
 * here is where one of the eight is to stand, and each notice a sign. Put `personMark(id, { facing })` and the real
 * signs in their places, a mark for a mark.
 */
const somebody = (id, name, facing, line) => ({ kind: 'person', id: `f14_place_${id}`, name, facing, lines: [line] });
const notice = (id, name, lines, more = {}) => ({ kind: 'sign', id: `f14_sign_${id}`, name, lines, ...more });
const POST = Object.freeze({ post: true });

const OBJECTS = Object.freeze({
  b: { kind: 'station', station: 'cot' },
  T: { kind: 'station', station: 'bank' },
  $: { kind: 'station', station: 'shop' },
  L: { kind: 'station', station: 'locker' },
  P: { kind: 'station', station: 'mail' },
  C: { kind: 'station', station: 'careers' },
  E: { kind: 'stairs' },
  // The family of the bread bin, and the Breakfast Cook come up from the Glasshouse.
  A: somebody('family', 'Somebody by the Crust', 0, 'Mind the crumbs. We know where every one of them is.'),
  K: somebody('cook', 'Somebody With a Notebook', -Math.PI / 4, 'I have the breakfasts down. It is the dinners I came up for.'),
  // The spoon that has heard everything, in the first hall. The Cat, Off Duty, by the edge under the hob, with the well behind.
  N: somebody('spoon', 'Somebody Leaning', Math.PI / 2, 'I have been in everything. I do not repeat it.'),
  G: somebody('cat', 'Somebody by the Edge', 0, 'There is a cat. I would not call it a small one.'),
  // Half way over the washing line, the thimble. By the foot of the Dresser, whoever knows of the second plate.
  J: somebody('thimble', 'Somebody Under a Thimble', Math.PI / 4, 'I came in with the show. I did not go out with it.'),
  U: somebody('plate', 'Somebody by the Steps', Math.PI / 4, 'It is laid for one. It has been laid for one a long time.'),
  // And two in the Tea Caddy: the sugar mouse, and one more.
  M: somebody('sugar', 'Somebody Made of Sugar', Math.PI / 4, 'There is another mouse. We are not on terms.'),
  H: somebody('tea', 'Somebody by the Tea', -Math.PI / 2, 'It smells wonderful in here. It is the only thing it does.'),
  1: notice('arrival', 'Bread Bin Rules', ['PLEASE KEEP THE LID SHUT. This is not a matter of manners.']),
  2: notice('menu', 'The Menu', [
    'TODAY. Something from the draining board. Something with pepper. Something found in the drawer.',
    'Fruit. A page of the book. Something cold. Something off the hob.',
    'ANY FOUR COURSES, and the dresser is opened for the good plates.',
  ], POST),
  '&': notice('spice', 'The Spice Rack', ['IN ALPHABETICAL ORDER. The pepper has asked not to be.'], POST),
  '%': notice('sink', 'The Draining Board', ['LEFT TO DRY. Please do not put anything back wet, yourself included.'], POST),
  '@': notice('hob', 'The Hob', ['ONE RING AT A TIME IS HOT. It glows first. Take that as notice.'], POST),
  '+': notice('cold', 'The Cold Shelf', ['KEEPS FOR A WEEK. Contestants, rather less.'], POST),
  4: notice('dresser', 'The Best Plates', ['SHUT UNTIL FOUR COURSES HAVE BEEN SERVED. They are only for company.'], POST),
  0: notice('table', 'The Dinner Table', ['LAID FOR ONE. You are not the one.'], POST),
  3: notice('caddy', 'The Tea Caddy', ['HALFWAY. Somebody comes for tea at four, and always has.']),
});

const FLAME = 0xffc878;
/** How far to a side a cover reaches: room for two contestants, and no more. */
export const COVER = 1.35;
/** And the chopping board: a ring of ten can be set down on it. */
export const BOARD = 2.5;
/** And a ring of the hob. */
export const RING = 1.9;
const cover = (type) => ({ type, width: 3, depth: 3, cover: true });
/** A thing that lies one way, and the same thing turned: its second mark is for the narrow halls behind. */
const lies = ({ width, depth, solid = null, ...piece }) => [
  { ...piece, width, depth, ...(solid && { solid }) },
  { ...piece, runs: 'z', width: depth, depth: width, ...(solid && { solid: { halfX: solid.halfZ, halfZ: solid.halfX } }) },
];
const [jars, jarsTurned] = lies({ type: 'spiceJars', width: 3, depth: 1, solid: { halfX: 1.42, halfZ: 0.4 } });
const [spoon, spoonTurned] = lies({ type: 'lyingSpoon', width: 3, depth: 1, solid: { halfX: 1.4, halfZ: 0.34 }, low: true });
const [fork, forkTurned] = lies({ type: 'lyingFork', width: 3, depth: 1, solid: { halfX: 1.4, halfZ: 0.3 }, low: true });
const [plates, platesTurned] = lies({ type: 'bestPlates', width: 3, depth: 1, solid: { halfX: 1.42, halfZ: 0.36 } });
const [matchbox, matchboxTurned] = lies({ type: 'matchbox', width: 2, depth: 1, solid: { halfX: 0.84, halfZ: 0.4 }, low: true });
const [towel, towelTurned] = lies({ type: 'teaTowel', width: 4, depth: 3 });
const [string, stringTurned] = lies({ type: 'looseString', width: 5, depth: 1 });

const FURNITURE = Object.freeze({
  c: cover('upturnedCup'),
  o: cover('colander'),
  e: cover('lettuceLeaf'),
  y: cover('sieve'),
  h: cover('cheeseDish'),
  n: cover('foldedNapkin'),
  k: cover('openBook'),
  O: { type: 'choppingBoard', width: 6, depth: 6, board: true },
  R: { type: 'hobRing', width: 4, depth: 4, ring: true },
  l: { type: 'birthdayCandle', solid: { radius: 0.24 }, low: true, light: { color: FLAME, intensity: 30, distance: 12, y: 1.7 }, halo: { y: 1.3, pool: 5 } },
  j: jars,
  ')': jarsTurned,
  q: { type: 'pepperMill', width: 2, depth: 2, solid: { radius: 0.72 } },
  u: { type: 'spiltPepper', width: 2, depth: 2 },
  v: { type: 'drawerDivider', width: 4, depth: 1, solid: { halfX: 1.95, halfZ: 0.2 }, low: true },
  s: spoon,
  '!': spoonTurned,
  f: fork,
  '[': forkTurned,
  i: { type: 'lyingKnife', width: 3, depth: 1, solid: { halfX: 1.42, halfZ: 0.28 }, low: true },
  g: { type: 'bigOrange', width: 3, depth: 3, solid: { radius: 1.28 } },
  a: { type: 'bigApple', width: 2, depth: 2, solid: { radius: 0.82 } },
  x: { type: 'plumPile', width: 2, depth: 2, solid: { radius: 0.84 }, low: true },
  z: { type: 'bigBanana', width: 3, depth: 1, solid: { halfX: 1.3, halfZ: 0.36 }, low: true },
  Y: { type: 'cookeryPile', width: 3, depth: 2, solid: { halfX: 1.4, halfZ: 0.9 } },
  Q: { type: 'standingBooks', width: 3, depth: 1, solid: { halfX: 1.45, halfZ: 0.44 } },
  W: { type: 'recipeCard', width: 3, depth: 1, solid: { halfX: 1.3, halfZ: 0.3 }, low: true },
  w: { type: 'sinkPuddle', width: 4, depth: 3, pool: true },
  t: { type: 'plateRack', width: 4, depth: 1, solid: { halfX: 1.9, halfZ: 0.4 } },
  V: { type: 'bigSponge', width: 3, depth: 1, solid: { halfX: 1.3, halfZ: 0.42 }, low: true },
  m: { type: 'milkJug', width: 2, depth: 2, solid: { radius: 0.8 } },
  d: { type: 'butterPat', width: 3, depth: 2, solid: { halfX: 1.3, halfZ: 0.78 }, low: true },
  D: { type: 'cheeseWedge', width: 3, depth: 2, solid: { halfX: 1.3, halfZ: 0.8 }, low: true },
  F: plates,
  ']': platesTurned,
  I: { type: 'sugarBowl', width: 2, depth: 2, solid: { radius: 0.84 }, low: true },
  r: { type: 'cottonReel', width: 2, depth: 2, solid: { radius: 0.78 }, low: true },
  p: matchbox,
  '<': matchboxTurned,
  '>': { type: 'saltCellar', width: 2, depth: 2, solid: { radius: 0.68 } },
  '^': { type: 'breadCrust', width: 3, depth: 2, solid: { halfX: 1.3, halfZ: 0.76 }, low: true },
  '?': { type: 'clothesPeg', width: 2, depth: 1, solid: { halfX: 0.9, halfZ: 0.26 }, low: true },
  Z: { type: 'menuBoard', width: 3, depth: 1, solid: { halfX: 1.35, halfZ: 0.32 }, light: { color: FLAME, intensity: 18, distance: 8, y: 2.6 } },
  ':': { type: 'crumbs', width: 2, depth: 2 },
  '=': towel,
  '{': towelTurned,
  '-': string,
  '(': stringTurned,
  7: { type: 'breadKnife', width: 2, depth: 5 },
  '|': { type: 'tableFork', width: 2, depth: 9, solid: { halfX: 0.72, halfZ: 4.3 }, low: true },
  ';': { type: 'tableKnife', width: 2, depth: 10, solid: { halfX: 0.6, halfZ: 4.8 }, low: true },
  '/': { type: 'soupSpoon', width: 7, depth: 2, solid: { halfX: 3.3, halfZ: 0.72 }, low: true },
  '"': { type: 'waterGlass', width: 3, depth: 3, solid: { radius: 1.2 } },
  '~': { type: 'tableCandle', width: 2, depth: 2, solid: { radius: 0.85 }, light: { color: FLAME, intensity: 60, distance: 16, y: 4.6 } },
  '}': { type: 'rolledNapkin', width: 6, depth: 2, solid: { halfX: 2.8, halfZ: 0.72 }, low: true },
});

/** The dry places in a puddle, from the middle of it: two lids that were left there. The picture goes by these too. */
export const LIDS = Object.freeze([
  Object.freeze({ x: -0.95, z: 0.35, radius: 0.6 }), Object.freeze({ x: 0.9, z: -0.45, radius: 0.66 }),
]);

const drawn = drawnFloor({
  number: 14, theme: KITCHEN_THEME, rooms: ROOMS, halls: HALLS, objects: OBJECTS, furniture: FURNITURE,
});

/** The props of every room that have a certain field, as `say(prop, i, room)` puts each. */
const each = ({ rooms, plans }, field, say) => rooms.flatMap((room) => plans.get(room.id).props.filter((prop) => prop[field]).map((prop, i) => say(prop, i, room)));

/** The shutter of the Dresser, as a shortcut goes: src/game/shortcuts.js. */
function permitOf({ rooms, corridors }) {
  const { room, at, ...permit } = PERMIT;
  const { id: roomId } = rooms.find(({ name }) => name === room);
  const { id: corridorId } = corridors.find(({ x, z, width, depth }) => at.x > x && at.x < x + width && at.z > z && at.z < z + depth);
  const opensWith = rooms.filter(({ kind, role, id }) => kind === 'sealed' && role !== 'exit' && id !== roomId).map(({ id }) => id);
  return { ...permit, name: room, roomId, opensWith, doors: [{ ...at, corridorId }] };
}

/**
 * What is a giant's own size. Nobody touches any of it, and it hides nobody: the camera looks to the north and
 * west, so what is tall stands north or west of all the floor, and what is south or east of any is below it. The
 * worktop is what the rooms stand on, seen between them and where one has not been yet.
 */
const top = (x, z, width, depth) => ({ type: 'worktop', x: x + width / 2, z: z + depth / 2, width, depth });
const tiles = (x, z, more = {}) => ({ type: 'tiledWall', x, z, ...more });
/** Where the sun gets to, all of it through the one pane. Painted on the ground, over the halls. */
const sun = (x, z) => ({ type: 'sunPatch', x, z, halo: { pool: 11, glow: 'sunPatch' } });
const LANDMARKS = Object.freeze([
  top(1, 20, 110, 31), top(1, 51, 33, 43), top(79, 51, 32, 33), top(8, 0, 22, 20), top(66, 10, 20, 10),
  { type: 'sinkWindow', x: 48, z: 20.4 },
  tiles(63, 20), tiles(93, 20), tiles(107, 20),
  ...[32, 46, 60, 74, 88].map((z) => tiles(1.6, z, { runs: 'z' })),
  { type: 'greatKettle', x: 74, z: 16.6 },
  { type: 'utensilRail', x: 96, z: 20.2 },
  { type: 'dresserBack', x: 19, z: 0.4 },
  { type: 'dinnerTable', x: 56, z: 66 },
  { type: 'tableLamp', x: 49.4, z: 60 },
  { type: 'tuckedChair', x: 37.6, z: 66 },
  { type: 'tuckedChair', x: 75, z: 66 },
  ...[[29.5, 40], [29.5, 62], [29, 78], [40, 45.5], [57, 46], [73, 45.5], [82.5, 41], [82.5, 64], [48, 23.5], [17, 23.5], [97, 23.5], [4.5, 57], [108.5, 60]].map(([x, z]) => sun(x, z)),
].map((mark) => Object.freeze({ ...mark, ...(!mark.halo && { giant: true }) })));

/** The whole floor. The seed only says which posts the monsters start at. */
export function buildTheGiantsKitchen(options) {
  const dungeon = drawn(options);
  const spot = ({ id: roomId }, { x, z }) => ({ roomId, x, z });
  // A cover is no furniture, as a lamp of the Glasshouse is none: src/render/kitchenCovers.js draws each on its own.
  const plans = new Map([...dungeon.plans].map(([id, plan]) => [id, { ...plan, props: plan.props.filter((prop) => !prop.cover) }]));
  // The plate round the board of the last room, and the cloth it stands on: all of it flat, to whoever walks on it.
  const { cx, cz, width, depth } = dungeon.rooms[dungeon.exitRoomId];
  plans.get(dungeon.exitRoomId).props.push({ type: 'placeSetting', x: cx, z: cz, width, depth });
  return {
    ...dungeon,
    plans,
    halls: { ...dungeon.halls, props: [...dungeon.halls.props, ...LANDMARKS.map((mark) => ({ ...mark }))] },
    shortcuts: [...dungeon.shortcuts, permitOf(dungeon)],
    covers: each(dungeon, 'cover', (prop, i, room) => ({ id: `${room.name} ${i + 1}`, ...spot(room, prop), radius: COVER, type: prop.type })),
    boards: each(dungeon, 'board', (prop, i, room) => ({ ...spot(room, prop), radius: BOARD })),
    rings: each(dungeon, 'ring', (prop, i, room) => ({ id: `${room.name} ${i + 1}`, ...spot(room, prop), radius: RING })),
    pools: each(dungeon, 'pool', (prop, i, room) => ({
      ...spot(room, prop), width: prop.width, depth: prop.depth, leaves: LIDS.map((lid) => ({ x: prop.x + lid.x, z: prop.z + lid.z, radius: lid.radius })),
    })),
  };
}
