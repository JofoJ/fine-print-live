// Floor 1, "Orientation": an abandoned office, drawn by hand. What the marks have in
// common with every drawn floor is in drawnFloor.js. The office's own:
//
//   d  desk        f  filing cabinet
//   t  table       k  copier
//   c  partition   p  plant
//   w  water cooler   l  floor lamp
//   g  manager's desk             o  sofa (2 by 1)
//   x  boxes of files             j  mail cart
//   a  the atrium tree (3 by 3)   r  the progress board (2 by 1)
//   e  a lift (2 by 1)            z  a framed poster
//
// A lift, a board and a poster hang on the wall north of their tile and take up no floor. F is the
// fire stairs' gate, and G the two of the service corridor.
//
// Any other mark is a key of OBJECTS, and stands on a tile of floor.

import { OFFICE_THEME } from '../themes.js';
import { drawnFloor } from './drawnFloor.js';

const ROWS = Object.freeze([
  '#######################################################################',
  '#.T.$.L.P1.wl#######l...p...l...w#######X..........l.#######l........p#',
  '#............#pr_2l"..cc.cc.cc...#lo_wp"..cc.cc.cc...#l,3,p"..c....c..#',
  '#b...........#,,,,,"..dd.dd.dd...#,,,,,"..dd.dd.dd...#,,,,,"..........#',
  '#.......dD...#,,,,,"....*....*...#,,,,,"....*....*...#,,,,,".....*....#',
  '#.......d....,,,,,,,.............,,,,,,,.............,,,,,,,......*...#',
  '#............,,,,,,,......*......,,,,,,,......*......,,,,,,,..........#',
  '#l...........#,,,,,"...*.........",,,,,"...*.....*...",,,,,".....*....#',
  '#...dd..dd...#,,,,,"..dd.dd.dd...",,,,,"..dd.dd.dd..."x,,,,"..c....c..#',
  '#l..........X#x,,,x"..cc.cc.cc..l"j,,,x"..cc.cc.cc..l"x,,,,"..........#',
  '######,,############.............#######w............#,,,,,#p.......Xl#',
  '####l,,,##############################################,,,,l############',
  '####,,,,##############################################p,,,,############',
  '####FFFF##############################################,,,,,############',
  '####,,,,##############################################",,""############',
  '####l,,,#l..........l#########.kk..kk....w######l............w#########',
  '####,,,,"............"pe_r_e_"............######..............#########',
  '####,,,,"............",,,,,,,"...*....*..."pzl,".dd........dd.#########',
  '####x,,,"...*tttt*...",,,,,,,"............",,,,".dd........dd.#########',
  '####x,,,"....tttt....,,,,,,,,,............,,,,,,....*....*....#########',
  '####,,,,"....tttt....,,,,,,,,,............,,,,,,......*.......#########',
  '####,,,,"...*....*...",,,,,,,".....B......",,,,"....*....*....#########',
  '####,,,,"............",,,,,,,"..*......*..",H,,".dd........dd.#########',
  '####,,,,#............"x,,,,,,"ff..........",,,x".dd..*..*..dd.#########',
  '####,,,j#X..........w#x,,,,,j#X....kk...l.#l,,x"..............#########',
  '####l,,,##############,,,,,,,###################w............l#########',
  '####,,,,##############,,,,,,,##########################################',
  '####,,,,p#############,,,,,,,##########################################',
  '####,,,,,#############l,,,,,w##########################################',
  '####x,,,,#.b.T.$.L.V.#,,,a__,4,5l#l....ttt....p######p..........l######',
  '####x,,,,#...........#,,,___,,,,,".............#lzo_#..dd....dd..######',
  '####,,,,,#P..........#,,,___,,,,,".d.......d...",,,,"............######',
  '####,,,,,#..tt.......#,,,,,,,,,,,".d..*....d...",,,,"....*...*...######',
  '####,,,,,,...........,,,,,,,,,,,,,.............,,,,,,............######',
  '####,,,,,,...........,,,,,,,,,,,,,......S......,,,,,,............######',
  '####,,,,,#..tt...tt..#,,,,,,,,,,,".......*.....",,,,"..*.....*...######',
  '####,o_,l#...........#,,,,,,,,,,,"...*.....*...",,,,"............######',
  '##########...........#,,,o_,,,,,,".d...S...d...",,,,".dd......dd.######',
  '##########w.........l#,,p,,,,l,,,#.d.......d..X#x,,p#............######',
  '######################,,######GGG#w...........l######l..........w######',
  '#################l..........l#,,,#########################,,###########',
  '#################............#,,,xx,,,,l,,,,,,,xl,,####,,,,,,,l########',
  '#################.ff......ff.#,,,,,,,,,,,,,,,,,,,,,####,,,,,,M,########',
  '#################............#,,,,,,x,,,,,,j,,,,,,,####,,,,,,,,########',
  '#################.ff.*..*.ff.###################,,#####,o_,,o_,########',
  '#################............##l....p...p....l##GG#####""",,"""########',
  '#################.ff.*..*.ff.##...............##,,##l............p#####',
  '#################............##..E............#lz,p#..............#####',
  '#################.ff......ff.##...............#,,,,#..............#####',
  '#################..........X.##...g...*.......#,,,,#..c........c..#####',
  '###############################...g..*........,,,,,,..c........c..#####',
  '###############################...g..*........,,,,,,......*..*....#####',
  '###############################...g...*.......#,,,,#..............#####',
  '###############################...............#,,,,#.......*......#####',
  '###############################...............#l,,p#..c........c..#####',
  '###############################.X.............######..............#####',
  '###############################l....p...l....w######p............l#####',
  '#######################################################################',
]);

/** Each room: where it is in ROWS, who is in it, and what its crate holds. A room's id is its place here. */
const ROOMS = Object.freeze([
  {
    name: 'Entrance Lobby', style: 'lobby', x: 1, z: 1, width: 12, depth: 9, role: 'start',
    loot: { gold: 10, items: { healing_potion: 1, throwing_knife: 1, bottled_puddle: 1 } },
  },
  { name: 'Cubicle Farm, Row A', style: 'cubicles', x: 20, z: 1, width: 13, depth: 10, monsters: ['intern', 'intern', 'intern'] },
  {
    name: 'Cubicle Farm, Row B', style: 'cubicles', x: 40, z: 1, width: 13, depth: 10, monsters: ['intern', 'intern', 'intern', 'poster'],
    loot: { gold: 25, items: { focus_tonic: 1, gumption_elixir: 1, hate_mail: 1, explosive_rune: 1 } },
  },
  {
    name: 'Suggestions', style: 'meeting', x: 60, z: 1, width: 10, depth: 10, rank: 1, monsters: ['suggestion_box'],
    loot: { gold: 15, items: { healing_potion: 1, warding_chalk: 1 } },
  },
  {
    name: 'Open Plan', style: 'openPlan', x: 48, z: 15, width: 14, depth: 11,
    monsters: ['reply_all', 'reply_all', 'intern', 'intern', 'poster'],
  },
  {
    name: 'Copy Room', style: 'copyRoom', x: 30, z: 15, width: 12, depth: 10, monsters: ['shredder', 'chair'],
    loot: { gold: 15, items: { green_vial: 1, energy_drink: 1 } },
  },
  {
    name: 'Conference Room B', style: 'meeting', x: 9, z: 15, width: 12, depth: 10, rank: 1,
    monsters: ['icebreaker', 'fun_coordinator', 'icebreaker'],
    loot: { gold: 20, items: { focus_tonic: 1, gumption_elixir: 1 } },
  },
  { name: 'Break Room', style: 'breakRoom', x: 10, z: 29, width: 11, depth: 10, role: 'safe' },
  {
    name: 'Records, Sub-Level', style: 'records', x: 17, z: 40, width: 12, depth: 10, rank: 2, dark: true,
    monsters: ['discrepancy', 'auditor', 'discrepancy'],
    loot: { gold: 35, items: { panacea: 1, decoy_hologram: 1, fruit_basket: 1 } },
  },
  {
    name: 'Executive Wing, South', style: 'executive', x: 34, z: 29, width: 13, depth: 11, monsters: ['shredder', 'chair', 'toner_wraith'],
    loot: { gold: 40, items: { smoke_pellet: 1, panacea: 1, explosive_rune: 1 } },
  },
  {
    name: 'Executive Wing, North', style: 'executive', x: 53, z: 29, width: 12, depth: 11,
    monsters: ['toner_wraith', 'reply_all', 'reply_all'],
  },
  {
    name: 'The Performance Review', style: 'openPlan', x: 52, z: 46, width: 14, depth: 11, role: 'key',
    monsters: ['performance_review'],
  },
  {
    name: 'The Corner Office', style: 'corner', x: 31, z: 45, width: 15, depth: 12, role: 'exit',
    monsters: ['executive_assistant', 'regional_manager', 'executive_assistant'],
    loot: { gold: 60, items: {} },
  },
]);

const OBJECTS = Object.freeze({
  b: { kind: 'station', station: 'cot' },
  T: { kind: 'station', station: 'bank' },
  $: { kind: 'station', station: 'shop' },
  L: { kind: 'station', station: 'locker' },
  P: { kind: 'station', station: 'mail' },
  E: { kind: 'stairs' },
  F: { kind: 'gate', id: 'fire_stairs', name: 'Fire Stairs', opensWith: ['Copy Room'], says: 'fire_stairs' },
  G: { kind: 'gate', id: 'service_corridor', name: 'Service Corridor', opensWith: ['The Performance Review'], says: 'service_corridor' },
  1: {
    kind: 'sign', id: 'sign_lobby', name: 'Notice',
    lines: [
      'ORIENTATION. Attendance is mandatory and has already been taken.',
      'Bank, shop, locker and mail slot are on the wall behind you. Clause enjoys it when you do not use them.',
    ],
  },
  2: {
    kind: 'sign', id: 'sign_farm', name: 'Notice',
    lines: ['CUBICLE FARM. Interns are provided for your convenience. Do not feed them hope.'],
  },
  3: {
    kind: 'sign', id: 'sign_rated', name: 'Notice',
    lines: [
      'RATED DOORS. Entry is optional. The Show has rated what is behind each one and accepts no liability.',
      'The pay matches the rating. So does the damage. The door shuts behind you either way.',
    ],
  },
  4: {
    kind: 'sign', id: 'sign_break', name: 'Notice',
    lines: ['BREAK ROOM, WEST. Breaks are a privilege and are being recorded.'],
  },
  5: {
    kind: 'sign', id: 'sign_exec', name: 'Notice',
    lines: ['EXECUTIVE WING, EAST. Your review is scheduled. You were not consulted.'],
  },
  D: {
    kind: 'person', id: 'dot', name: 'Dot from Onboarding', facing: Math.PI,
    lines: [
      'I have been processing arrivals since before this building had floors. Do try to look surprised.',
      'Gold you carry is forfeited when you die. Gold in the bank is not. The window is behind you.',
      'Nothing out there moves until you walk through a door. After that, everything does.',
    ],
  },
  H: {
    kind: 'person', id: 'desmond', name: 'Desmond, in Hiding', facing: Math.PI,
    lines: [
      'I was promised college credit. I have since been promised a lot of things. None of them were credit.',
      'The posters cannot stand fire. Or scissors. Do not tell them I said so.',
      'The paper trimmer in the copy room has not stopped since the layoffs. Mind where it swings.',
    ],
  },
  V: {
    kind: 'person', id: 'vending', name: 'The Vending Machine', facing: 0, fixed: true,
    lines: [
      'I am out of everything, and I would like it noted that I am proud of that.',
      "The shop counter along the wall is open. Its approvals came through. Mine are still in somebody's tray.",
    ],
  },
  M: {
    kind: 'person', id: 'temp', name: 'A Temp', facing: -Math.PI / 2,
    lines: [
      'The Review hates heat. Fire, I mean. I have a lighter, but I am not authorized to offer it.',
      'The Manager does not take criticism well. Emotional damage works. Bring plenty.',
      'Bank your gold first. I am told the Manager has a non-refundable approach to the contents of your pockets.',
    ],
  },
});

const FURNITURE = Object.freeze({
  d: { type: 'desk' },
  t: { type: 'table' },
  c: { type: 'partition', joins: true },
  p: { type: 'plant' },
  // As wide as a plant is.
  l: { type: 'floorLamp', solid: { radius: 0.34 }, halo: { y: 1.7 } },
  g: { type: 'bossDesk', solid: { halfX: 0.5, halfZ: 0.5 } },
  w: { type: 'cooler' },
  f: { type: 'cabinet' },
  k: { type: 'copier' },
  o: { type: 'sofa', width: 2, depth: 1, solid: { halfX: 0.95, halfZ: 0.42 }, low: true },
  x: { type: 'fileBoxes', solid: { halfX: 0.42, halfZ: 0.42 }, low: true },
  j: { type: 'mailCart', solid: { halfX: 0.44, halfZ: 0.34 }, low: true },
  a: { type: 'atriumTree', width: 3, depth: 3, solid: { radius: 1.3 }, halo: { pool: 9 } },
  r: { type: 'progressBoard', width: 2, depth: 1 },
  e: { type: 'lift', width: 2, depth: 1 },
  z: { type: 'poster' },
});

/** The whole floor. The seed only says which posts the monsters start at. */
export const buildOrientation = drawnFloor({
  number: 1, theme: OFFICE_THEME, map: ROWS, rooms: ROOMS, objects: OBJECTS, furniture: FURNITURE,
});
