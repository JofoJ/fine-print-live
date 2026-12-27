// Floor 5, "Departures": a starport where every ship has been delayed since it opened. Two of
// its rooms have moving walkways, which carry whoever stands on them, on either side.
//
//   k  check-in desk (3 by 1)    q  queue rope                z  seats, bolted down (2 by 1)
//   a  body scanner (2 by 2)     u  luggage scanner (3 by 1)  t  duty-free shelf
//   n  plant, hydroponic         g  departures board (3 by 1) v  telescope
//   m  model of somewhere (2 by 2)  c  the carousel (8 by 3)  i  luggage trolley
//   h  cargo pod (2 by 2)        j  fuel tank                 y  floodlight
//   r  the pad (11 by 11)        l  light pillar
//   e f  walkways, east and west (18 by 2)
//   N O R W  the belts round the carousel
//
// Any other mark is a key of OBJECTS, and stands on a tile of floor. What is `low` stops
// whoever walks and nothing that flies. What `carries` stops nobody.

import { DEPARTURES_THEME } from '../themes.js';
import { drawnFloor } from './drawnFloor.js';

const ROOMS = Object.freeze([
  {
    name: 'Check-In', x: 2, z: 20, role: 'start', style: 'checkIn',
    rows: [
      '1b.T.$....L.P...2',
      '.................',
      '.................',
      '...k__....k__....',
      '.................',
      'C................',
      '.................',
      '..qqqq.....qqqq..',
      '.................',
      '..z_..n...n..z_..',
      '.................',
      'l...............l',
    ],
  },
  {
    name: 'Security', x: 24, z: 19, style: 'security',
    monsters: ['carry_on', 'scanner_drone', 'carry_on', 'unattended_bag'],
    loot: { gold: 150, items: { frag_grenade: 1, healing_potion: 1 } },
    rows: [
      'l...............l',
      '.................',
      '..qqqq.....qqqq..',
      '.................',
      '.....a_...a_.....',
      '.....__...__.....',
      '.................',
      '....*...*...*....',
      '.................',
      '..u__.......u__..',
      '.................',
      '....*.......*....',
      'lX..............l',
    ],
  },
  {
    name: 'Duty-Free', x: 25, z: 3, style: 'dutyFree', rank: 1,
    monsters: ['grey_tourist', 'gate_agent', 'grey_tourist'],
    loot: { gold: 200, items: { panacea: 1 }, gear: ['returned_jetpack'] },
    rows: [
      'tttttt...tttttt',
      '...............',
      '...*.......*...',
      '...............',
      '..ttt.....ttt..',
      '...............',
      '.......*.......',
      '...............',
      '..ttt.....ttt..',
      '...............',
      '...............',
      'l.............X',
    ],
  },
  {
    name: 'The Concourse', x: 46, z: 19, style: 'concourse',
    monsters: ['gate_agent', 'carry_on', 'jet_lag', 'carry_on', 'unattended_bag'],
    loot: { gold: 170, items: { stim_injector: 1, healing_potion: 1 }, gear: ['spare_planets'] },
    rows: [
      'l......................l',
      '........................',
      '...e_________________...',
      '...__________________...',
      '........................',
      '......*.....*......*....',
      '........................',
      '...f_________________...',
      '...__________________...',
      '........................',
      '..*.....*.......*.....*.',
      'lX...n............n....l',
    ],
  },
  {
    name: 'The Observation Deck', x: 50, z: 2, style: 'openDeck', rank: 2,
    monsters: ['jet_lag', 'grey_tourist', 'jet_lag', 'scanner_drone'],
    loot: { gold: 260, items: { decoy_hologram: 1, panacea: 1 }, gear: ['overpacked_vest'] },
    rows: [
      'l...............l',
      '.v......m_.....v.',
      '........__.......',
      '...*.........*...',
      '.................',
      '.v.............v.',
      '......*...*......',
      '.................',
      '..z_.........z_..',
      '.................',
      '.................',
      'X...............l',
    ],
  },
  {
    name: 'Baggage Claim', x: 48, z: 36, style: 'baggage',
    monsters: ['carry_on', 'unattended_bag', 'cargo_loader', 'carry_on', 'unattended_bag'],
    loot: { gold: 200, items: { travel_meteor: 1, healing_potion: 1 } },
    rows: [
      'l..................l',
      '.*................*.',
      '....................',
      '....N_________O_....',
      '....____________....',
      '....W_c_________....',
      '....____________....',
      '....____________....',
      '....__R_________....',
      '....____________....',
      '....................',
      '..*......*.......*..',
      'lX..i..........i...l',
    ],
  },
  {
    name: 'The Transit Lounge', x: 73, z: 37, role: 'safe', style: 'lounge',
    rows: [
      '3b.T.$.L.P.l',
      '............',
      '............',
      '........z_..',
      '............',
      '............',
      '.n.......D..',
      '....z_......',
      '............',
      'l..........l',
    ],
  },
  {
    name: 'Gate 41, Delayed', x: 26, z: 37, style: 'gate',
    monsters: ['gate_agent', 'cargo_loader', 'gate_agent', 'unattended_bag', 'jet_lag'],
    loot: { gold: 220, items: { pocket_storm: 1, stim_injector: 1 }, gear: ['optional_boots'] },
    rows: [
      'l......g__......l',
      '.................',
      '..z_z_.....z_z_..',
      '.................',
      '....*...*...*....',
      '.................',
      '..z_z_.....z_z_..',
      '.................',
      '....*.......*....',
      '.................',
      '..z_z_.....z_z_..',
      'lX..............l',
    ],
  },
  {
    name: 'Customs', x: 2, z: 36, role: 'key', style: 'customs', monsters: ['customs_officer'],
    loot: { gold: 290, items: { phoenix_feather: 1 }, gear: ['next_week_clock'] },
    rows: [
      'l.................l',
      '..u__.........u__..',
      '...................',
      '.qqq...........qqq.',
      '...................',
      '.........*.........',
      '...................',
      '......*.....*......',
      '...................',
      '.qqq...........qqq.',
      '..h_...........h_..',
      '..__...........__..',
      'lX................l',
    ],
  },
  {
    name: 'The Launch Pad', x: 1, z: 54, role: 'exit', style: 'pad',
    monsters: ['carry_on', 'autopilot', 'carry_on'],
    loot: { gold: 400, items: {} },
    rows: [
      '###................###',
      '#j..................j#',
      '#..........E.........#',
      '......................',
      '.....r................',
      '......................',
      '......................',
      '......................',
      '..y...............y...',
      '..........*...........',
      '......*........*......',
      '......................',
      '......................',
      '..........*...........',
      '......................',
      '......................',
      '#....................#',
      '#j.X................j#',
      '###................###',
    ],
  },
]);

const HALLS = Object.freeze([
  { x: 19, z: 25, rows: [',,,,,', ',,,,,', '##K##'] },
  { x: 31, z: 15, rows: [',,#', ',,4', ',,,', ',,#'] },
  { x: 41, z: 24, rows: [',,,,,', ',,,,,'] },
  { x: 57, z: 14, rows: [',,#', ',,5', ',,,', ',,#', ',,#'] },
  { x: 57, z: 31, rows: [',,#', ',,#', ',,V', ',,#', ',,#'] },
  { x: 68, z: 41, rows: [',,,,,', ',,,,,'] },
  { x: 43, z: 41, rows: [',,,,,', ',,,,,'] },
  { x: 21, z: 41, rows: [',,,,,', ',,,,,', '##M##'] },
  { x: 11, z: 49, rows: [',,', ',,', ',,', ',,', ',,'] },
]);

const OBJECTS = Object.freeze({
  b: { kind: 'station', station: 'cot' },
  T: { kind: 'station', station: 'bank' },
  $: { kind: 'station', station: 'shop' },
  L: { kind: 'station', station: 'locker' },
  P: { kind: 'station', station: 'mail' },
  C: { kind: 'station', station: 'careers' },
  E: { kind: 'stairs' },
  1: {
    kind: 'sign', id: 'f5_sign_board', name: 'Departures Board',
    lines: [
      'ALL FLIGHTS: DELAYED. Reason: the previous flight. Previous flight: DELAYED. Reason: see above.',
      'Passengers are reminded that time spent waiting does not count toward their life.',
    ],
  },
  2: {
    kind: 'sign', id: 'f5_sign_safety', name: 'Safety Notice',
    lines: [
      'IF YOU SEE A BAG THAT IS WALKING, do not let it catch up. It goes off wherever it stops.',
      'It has no loyalty. Passengers have had good results stopping it next to somebody else.',
    ],
  },
  3: {
    kind: 'sign', id: 'f5_sign_lounge', name: 'Lounge Rules',
    lines: ['THIS LOUNGE IS FOR PLATINUM MEMBERS and anybody who is being chased.'],
  },
  4: {
    kind: 'sign', id: 'f5_sign_duty', name: 'Duty-Free',
    lines: [
      'DUTY-FREE. No tax, no returns, no duty of care.',
      'Visitors who wish to be photographed should stand still. Visitors who do not should not.',
    ],
  },
  5: {
    kind: 'sign', id: 'f5_sign_deck', name: 'Observation Deck',
    lines: [
      'OBSERVATION DECK. The stars are real. The railing is an artist\'s impression.',
      'What was over there a moment ago may be over there again shortly. Please mind both.',
    ],
  },
  K: {
    kind: 'person', id: 'f5_pilot', name: 'The Delayed Pilot', facing: Math.PI,
    lines: [
      "I'm your captain. I've been your captain for thirty-one years. We'll be boarding any minute now.",
      'Those drones are touchy. One good knock with something blunt and they forget what they were scanning.',
    ],
  },
  V: {
    kind: 'person', id: 'f5_frequent_flyer', name: 'The Frequent Flyer', facing: -Math.PI / 2,
    lines: [
      "Two million miles, all of them on that walkway. It goes east. I've never seen it arrive.",
      "You can fight on the belts. So can they. It's all about who's facing the right way when it matters.",
    ],
  },
  D: {
    kind: 'person', id: 'f5_support_alien', name: 'Emotional Support Alien', facing: -Math.PI / 2,
    lines: [
      "I'm certified. You're doing very well. You are leaking a little, but you're doing very well.",
      "The Loader rusts if you get anything toxic on it. I'm not saying that to be mean. I'm saying it supportively.",
    ],
  },
  M: {
    kind: 'person', id: 'f5_information', name: 'Information, Allegedly', facing: Math.PI, fixed: true,
    lines: [
      'WELCOME. YOUR QUESTION IS IMPORTANT. YOU ARE NUMBER NINE HUNDRED IN A LINE OF ONE.',
      'THE AUTOPILOT HAS A KNOWN FAULT. THE APPROVED REPAIR IS TO HIT IT. IF IT SAYS BRACE, STAND BESIDE IT.',
    ],
  },
});

const COLD = 0xbfeaff;
const AMBER = 0xffb648;
/** A little slower than a slow walk. */
const PACE = 1.5;
const belt = (width, depth, x, z) => ({ type: 'walkway', width, depth, carries: { x: x * PACE, z: z * PACE } });

const FURNITURE = Object.freeze({
  k: { type: 'checkInDesk', width: 3, depth: 1, solid: { halfX: 1.42, halfZ: 0.44 }, low: true, light: { color: COLD, intensity: 16, distance: 7, y: 1.7 } },
  q: { type: 'queueRope', joins: true, solid: { halfX: 0.5, halfZ: 0.12 }, low: true },
  z: { type: 'boltedSeats', width: 2, depth: 1, solid: { halfX: 0.95, halfZ: 0.4 }, low: true },
  a: { type: 'bodyScanner', width: 2, depth: 2, solid: { radius: 0.82 }, light: { color: 0x6fe8ff, intensity: 16, distance: 6, y: 1.4 } },
  u: { type: 'luggageScanner', width: 3, depth: 1, solid: { halfX: 1.42, halfZ: 0.46 }, low: true },
  t: { type: 'dutyShelf', joins: true, solid: { halfX: 0.5, halfZ: 0.26 }, light: { color: AMBER, intensity: 5, distance: 4, y: 1.6 } },
  n: { type: 'spacePlant', solid: { radius: 0.4 }, low: true, light: { color: 0xa0ffb0, intensity: 8, distance: 5, y: 1.3 } },
  g: { type: 'departuresBoard', width: 3, depth: 1, solid: { halfX: 1.4, halfZ: 0.3 }, light: { color: AMBER, intensity: 22, distance: 8, y: 1.6 } },
  v: { type: 'telescope', solid: { radius: 0.36 }, low: true },
  m: { type: 'planetModel', width: 2, depth: 2, solid: { radius: 0.8 }, light: { color: 0xc8a0ff, intensity: 24, distance: 9, y: 1.6 } },
  c: { type: 'baggageBelt', width: 8, depth: 3, solid: { halfX: 4, halfZ: 1.5 }, low: true, light: { color: AMBER, intensity: 30, distance: 10, y: 2.4 } },
  i: { type: 'luggageTrolley', solid: { radius: 0.42 }, low: true },
  h: { type: 'cargoPod', width: 2, depth: 2, solid: { halfX: 0.92, halfZ: 0.92 } },
  j: { type: 'fuelTank', solid: { radius: 0.44 } },
  y: { type: 'floodlight', solid: { radius: 0.34 }, light: { color: COLD, intensity: 40, distance: 13, y: 3 } },
  r: { type: 'launchPad', width: 11, depth: 11, light: { color: 0xa8dcff, intensity: 120, distance: 20, y: 5.5 } },
  l: { type: 'lightPillar', solid: { radius: 0.24 }, light: { color: COLD, intensity: 34, distance: 12, y: 2.1 } },
  e: belt(18, 2, 1, 0),
  f: belt(18, 2, -1, 0),
  N: belt(10, 2, 1, 0),
  O: belt(2, 5, 0, 1),
  R: belt(10, 2, -1, 0),
  W: belt(2, 5, 0, -1),
});

/** The whole floor. The seed only says which posts the monsters start at. */
export const buildDepartures = drawnFloor({
  number: 5, theme: DEPARTURES_THEME, rooms: ROOMS, halls: HALLS, objects: OBJECTS, furniture: FURNITURE,
});
